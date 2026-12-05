"""《無盡冬日》狀態機骨架與多重防呆引擎。

核心鐵律（對應【一、3~7】、【二、4】、【三、6】、【四、6】）：
1. 先辨識畫面再決定動作，嚴禁盲點座標。
2. 點擊前通過黑名單 OCR 安全閘門（攔截購買、儲值、鑽石、退出聯盟等高風險字樣，命中即改按返回）。
3. 點擊後以 wait_for_roi_change() 輪詢最新 scrcpy 影格確認畫面變化（逾時預設 5 秒，禁止固定 sleep 乾等），擬人延遲（0.3~1.2 秒）獨立計算。
4. 連續失敗達 3 次自動執行返回主城恢復流程（若遇到「確認退出遊戲」彈窗自動點「取消」保護遊戲不關閉）。
5. 偵測到斷線或「其他裝置登入」立即暫停狀態機並透過 LineNotifier 發送 LINE 通知。
6. 支援 offline_mode（認不出畫面不呼叫 VLM，留存待學習截圖並按返回）與 dry_run（零點擊安全實測模式）。
"""

from __future__ import annotations

import logging
import re
import threading
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import TYPE_CHECKING, Any, Callable, Optional, Tuple

import cv2
import numpy as np

from .adb_client import AdbClient
from .capture import FrameSnapshot, ScrcpyFrameStream
from .city_cache import CityStateCache
from .config_loader import PROJECT_ROOT
from .logging_utils import save_task_screenshot
from .notifier import LineNotifier
from .path_optimizer import compute_ui_dhash, dhash_hamming
from .vision.fast_features import fast_color_excess_ratio
from .vision.matcher import MatchResult, RoiTemplateMatcher, ScreenMatch
from .vision.ocr_engine import RoiOcrEngine
from .vision.vlm_client import VlmDecision, VlmFallbackClient

if TYPE_CHECKING:
    from .explore import ScreenExplorer
    from .screen_graph import ScreenGraphDB


@dataclass
class ScreenObservation:
    snapshot: FrameSnapshot
    screen_id: str
    confidence: float
    tier_used: str  # 'tier1_template' | 'tier2_disconnect_ocr' | 'tier2_modal_ocr' | 'tier3_vlm' | 'unknown'
    matched_anchors: list[str] = field(default_factory=list)
    vlm_decision: Optional[VlmDecision] = None
    modal_button_xy: Optional[Tuple[int, int]] = None
    disconnect_reason: str = ""
    recognize_ms: float = 0.0


@dataclass
class ActionPlan:
    kind: str  # 'tap_template' | 'tap_xy' | 'swipe' | 'back' | 'done' | 'wait'
    reason: str = ""
    template_id: str = ""
    target_xy: Optional[Tuple[int, int]] = None
    swipe_coords: Optional[Tuple[int, int, int, int, int]] = None  # (x1, y1, x2, y2, duration_ms)
    verify_roi: Optional[Tuple[int, int, int, int]] = None
    expected_screen: str = ""
    check_blacklist: bool = True
    blacklist_roi: Optional[Tuple[int, int, int, int]] = None
    poll_timeout_sec: Optional[float] = None


@dataclass
class StepOutcome:
    success: bool
    screen_before: str
    screen_after: str
    action_kind: str
    detail: str
    blocked_by_blacklist: bool = False
    paused_by_alert: bool = False
    op_elapsed_ms: float = 0.0       # 不含擬人延遲之純操作＋變化確認耗時
    human_delay_ms: float = 0.0      # 獨立計算之擬人化延遲耗時
    screenshot_path: Optional[Path] = None


class GameStateMachine:
    """統籌三級視覺辨識、ADB 擬人控制、黑名單攔截與異常恢復的核心狀態機。"""

    def __init__(
        self,
        config: dict[str, Any],
        adb: AdbClient,
        stream: ScrcpyFrameStream,
        matcher: RoiTemplateMatcher,
        ocr: RoiOcrEngine,
        vlm: VlmFallbackClient,
        notifier: LineNotifier,
        instance_name: str = "instance_0",
        dry_run: bool = False,
        graph_db: Optional[ScreenGraphDB] = None,
        on_vlm_learned: Optional[Callable[[np.ndarray, VlmDecision], None]] = None,
        logger: Optional[logging.Logger] = None,
    ) -> None:
        self.config = config
        self.adb = adb
        self.stream = stream
        self.matcher = matcher
        self.ocr = ocr
        self.vlm = vlm
        self.notifier = notifier
        self.instance_name = instance_name
        self.dry_run = dry_run
        self.graph_db = graph_db
        self.on_vlm_learned = on_vlm_learned
        self.log = logger or logging.getLogger(f"wos_bot.fsm.{instance_name}")

        gen_cfg = config.get("general") or {}
        rec_cfg = config.get("recognition") or {}
        emu_cfg = config.get("emulator") or {}

        if graph_db is not None:
            from .explore import ScreenExplorer

            self.explorer: Optional[ScreenExplorer] = ScreenExplorer(
                enabled=bool(gen_cfg.get("explore_mode", False)),
                graph_db=graph_db,
                ocr=ocr,
                logger=self.log,
            )
        else:
            self.explorer = None

        self.offline_mode: bool = bool(gen_cfg.get("offline_mode", False))
        self.max_consecutive_failures: int = int(gen_cfg.get("max_consecutive_failures", 3))
        self.poll_timeout_sec: float = float(rec_cfg.get("poll_timeout_sec", 5.0))
        self.poll_interval_ms: float = float(rec_cfg.get("poll_interval_ms", 20.0))
        self.roi_diff_threshold: float = float(rec_cfg.get("roi_diff_threshold", 6.0))
        self.game_package: str = str(emu_cfg.get("game_package", "com.gof.china"))
        res_cfg = emu_cfg.get("target_resolution") or {}
        self.bounds: Tuple[int, int] = (int(res_cfg.get("width", 720)), int(res_cfg.get("height", 1280)))

        self.consecutive_failures: int = 0
        self.paused_due_to_alert: bool = False
        self.pause_reason: str = ""
        self.last_action_mono: float = time.perf_counter()
        self._last_adb_health_ok_mono: float = 0.0
        self._last_disconnect_ocr_mono: float = 0.0
        self._last_fg_check_mono: float = 0.0
        self._last_step_obs: Optional[ScreenObservation] = None
        self._last_hand_unlock_mono: float = 0.0
        # v6.36 遊戲凍結／ANR 偵測狀態（連 3 輪防呆失敗且畫面 >=45s 靜止 diff<1.5 且 dHash=0 時自動 force-stop 重開）
        self._frozen_recover_frame: Optional[np.ndarray] = None
        self._frozen_recover_streak: int = 0
        self._frozen_recover_since_mono: float = 0.0
        self._last_force_stop_mono: float = 0.0
        self.city_cache = CityStateCache()
        from .config_loader import PROJECT_ROOT
        from .path_optimizer import PathOptimizer

        self.root_dir = graph_db.root if graph_db is not None else PROJECT_ROOT
        self.path_optimizer = PathOptimizer(self.root_dir / "logs" / "invalid_probes.json")

    _UI_DIFF_TLS = threading.local()

    @classmethod
    def compute_ui_activity_diff(cls, prev_frame: np.ndarray, curr_frame: np.ndarray) -> float:
        """比對上下導覽列與中央標題列像素差異（避開主城飄雪／煙囪動態背景），判斷畫面是否有實際操作變化。"""
        if prev_frame is None or curr_frame is None or prev_frame.shape != curr_frame.shape:
            return 999.0
        h, w = curr_frame.shape[:2]
        # v6.48 Benchmark AO3b：連續 ROI1/ROI2 採零配置 cv2.norm(NORM_L1)＋非連續 ROI3 採 TLS 預配置 absdiff dst=（1,099.24->1,030.17ms 快 1.07x、誤差 2.84e-14）
        best = 0.0
        rw1, rh1 = min(w, 720), min(h, 110)
        if rw1 > 0 and rh1 > 0:
            v1 = cv2.norm(prev_frame[0:rh1, 0:rw1], curr_frame[0:rh1, 0:rw1], cv2.NORM_L1) / float(rw1 * rh1 * 3)
            if v1 > best:
                best = v1
        y2 = max(0, h - 125)
        rw2, rh2 = min(w, 720), min(h - y2, 125)
        if rw2 > 0 and rh2 > 0:
            v2 = cv2.norm(prev_frame[y2 : y2 + rh2, 0:rw2], curr_frame[y2 : y2 + rh2, 0:rw2], cv2.NORM_L1) / float(
                rw2 * rh2 * 3
            )
            if v2 > best:
                best = v2
        x3, y3 = min(w - 1, 120), min(h - 1, 180)
        rw3, rh3 = min(w - x3, 480), min(h - y3, 90)
        if rw3 > 0 and rh3 > 0:
            buf3 = getattr(cls._UI_DIFF_TLS, "buf3", None)
            if buf3 is None or buf3.shape != (rh3, rw3, 3):
                buf3 = np.empty((rh3, rw3, 3), dtype=np.uint8)
                cls._UI_DIFF_TLS.buf3 = buf3
            cv2.absdiff(prev_frame[y3 : y3 + rh3, x3 : x3 + rw3], curr_frame[y3 : y3 + rh3, x3 : x3 + rw3], dst=buf3)
            m3 = cv2.mean(buf3)
            v3 = (m3[0] + m3[1] + m3[2]) / 3.0
            if v3 > best:
                best = v3
        return best

    def ensure_game_open_and_enter_city(self, max_wait_sec: float = 65.0) -> bool:
        """若模擬器內《無盡冬日》被關閉或退回桌面，自動重新打開遊戲、等待載入完成並關閉開場彈窗直到進入主城。"""
        if self.dry_run:
            return True

        fg_before = ""
        try:
            fg_before = self.adb.get_foreground_package()
        except Exception:
            fg_before = ""

        was_closed = (fg_before != self.game_package)
        if not self.adb.ensure_game_running(self.game_package):
            # 第三層保底：若仍在 Android 桌面，用 OCR 尋找「無盡冬日」桌面圖示直接點擊啟動
            try:
                desk_frame = self.adb.screencap_bgr()
                boxes = self.ocr.detect_boxes_in_roi(desk_frame, (20, 120, 680, 900))
                for b in boxes:
                    nt = self.ocr.normalize_zh(b.text)
                    if "无尽冬日" in nt or "冬日" in nt:
                        ix, iy = b.center[0], max(80, b.center[1] - 52)
                        self.log.info("[自動開遊戲保底] 於模擬器桌面找到《無盡冬日》圖示文字 %s，點擊圖示 (%d, %d) 啟動！", b.center, ix, iy)
                        self.adb.tap(ix, iy, humanize_offset=False, humanize_delay=False, bounds=self.bounds)
                        time.sleep(4.0)
                        break
            except Exception as exc:
                self.log.warning("桌面圖示 OCR 保底啟動失敗：%s", exc)

            if self.adb.get_foreground_package() != self.game_package:
                return False

        if not was_closed:
            return True

        self.log.info("[自動重開遊戲] 已在模擬器內拉起《無盡冬日》，正在等待載入進度條與清理開場彈窗（最長 %.0f 秒）...", max_wait_sec)
        stop_file = PROJECT_ROOT / "logs" / "STOP_PY_BOT"
        t_start = time.perf_counter()
        deadline = t_start + max_wait_sec
        last_back_mono = 0.0
        last_fg_loop_mono = t_start
        relaunch_retries = 0

        while time.perf_counter() < deadline:
            if stop_file.exists():
                return False
            if self.adb.is_human_operating(window_sec=30.0):
                self.log.info("[自動重開遊戲] 偵測到真人手動觸控模擬器，交還控制權")
                return True

            # v6.36 冷啟動閃退快救：等待載入期間每 5 秒複查前景，若遊戲因 libhoudini 閃退回桌面不必白等 65 秒，立即重拉（最多 3 次）
            now_loop = time.perf_counter()
            if (now_loop - last_fg_loop_mono) >= 5.0:
                last_fg_loop_mono = now_loop
                try:
                    fg_loop = self.adb.get_foreground_package()
                except Exception:
                    fg_loop = ""
                if fg_loop and fg_loop != self.game_package:
                    if relaunch_retries < 3:
                        relaunch_retries += 1
                        self.log.warning(
                            "[v6.36 自動重開遊戲] 偵測到啟動中途退回前景 %r，不等滿 65 秒立即重新拉起《無盡冬日》(第 %d/3 次)！",
                            fg_loop,
                            relaunch_retries,
                        )
                        self.adb.launch_game_app(self.game_package)
                        t_start = time.perf_counter()
                        last_back_mono = t_start
                        last_fg_loop_mono = t_start
                        time.sleep(2.0)
                        continue
                    self.log.warning("[v6.36 自動重開遊戲] 連續 3 次重拉仍退回 %r，結束本輪等待交由外層恢復", fg_loop)
                    return False

            try:
                snap = self.stream.get_latest_snapshot(copy=True)
                frame = snap.frame
            except Exception:
                try:
                    frame = self.adb.screencap_bgr()
                except Exception:
                    time.sleep(1.5)
                    continue

            scr = self.matcher.identify_screen(frame)
            if scr.screen_id == "main_city":
                # 剛進主城後稍候 1.4 秒，確認沒有延遲跳出的登入公告／狂歡大促彈窗
                time.sleep(1.4)
                try:
                    f2 = self.stream.get_latest_snapshot(copy=True).frame
                except Exception:
                    f2 = frame
                scr2 = self.matcher.identify_screen(f2)
                if scr2.screen_id == "main_city":
                    self.consecutive_failures = 0
                    self._frozen_recover_streak = 0
                    self._frozen_recover_frame = None
                    self.city_cache.sidebar_scanned_at = 0.0
                    self.last_action_mono = time.perf_counter()
                    self.log.info("[自動重開遊戲成功]《無盡冬日》已載入完成並穩定回到主城，立即繼續遊玩與訓練！")
                    return True
                scr = scr2
                frame = f2

            if scr.screen_id == "world_map":
                city_m = self.matcher.match_one(frame, "btn_world_to_city")
                if city_m.matched:
                    self.adb.tap(city_m.center[0], city_m.center[1], bounds=self.bounds)
                continue

            if scr.screen_id == "promo_carnival_popup":
                close_m = self.matcher.match_one(frame, "btn_promo_close_x")
                if close_m.matched:
                    self.adb.tap(close_m.center[0], close_m.center[1], bounds=self.bounds)
                continue

            if scr.screen_id == "network_reconnect_dialog":
                rec_m = self.matcher.match_one(frame, "btn_net_reconnect")
                if rec_m.matched:
                    self.log.info("[自動重開遊戲] 偵測到「無網路」彈窗，自動點擊右側「重新連接」！")
                    self.adb.tap(rec_m.center[0], rec_m.center[1], bounds=self.bounds)
                continue

            if scr.screen_id == "exit_confirm_dialog":
                cancel_m = self.matcher.match_one(frame, "btn_exit_cancel")
                if cancel_m.matched:
                    self.adb.tap(cancel_m.center[0], cancel_m.center[1], bounds=self.bounds)
                continue

            is_disc, disc_kw, _ = self.ocr.check_disconnect_banner(frame)
            if is_disc and any(k in disc_kw for k in ("其他裝置", "其他设备")):
                self._trigger_emergency_pause("遊戲頂號警告", f"重開遊戲時偵測到：{disc_kw}", frame=frame)
                return False

            elapsed = time.perf_counter() - t_start
            # 啟動滿 15 秒後若仍在未知畫面，先檢查底部是否還在跑載入／登入進度條；若已載完（停在登入公告／活動彈窗），每 2.8 秒安全按返回鍵關閉彈窗
            if elapsed >= 15.0 and (time.perf_counter() - last_back_mono) >= 2.8:
                load_txt = self.ocr.normalize_zh(self.ocr.read_roi_text(frame, (80, 1060, 560, 200), single_line=False).text)
                if not any(k in load_txt for k in ("载入", "加载", "连接", "更新", "检查", "登录", "初始化", "%")):
                    self.log.info("[自動重開遊戲] 偵測到遊戲已載完但有開場公告／彈窗遮擋，按返回鍵安全關閉彈窗...")
                    self.adb.back(humanize_delay=False)
                    last_back_mono = time.perf_counter()

            time.sleep(1.2)

        return self.matcher.identify_screen(self.stream.get_latest_snapshot(copy=False).frame).screen_id == "main_city"

    def resume_after_idle(self) -> bool:
        """30 秒畫面無動作自動喚醒自救：若《無盡冬日》被關閉立即重開進主城，並解除非頂號之暫時斷線。"""
        if self.dry_run:
            return True
        self._last_step_obs = None
        if self.paused_due_to_alert:
            # 若是「其他裝置登入」則維持保護不搶號；若是暫時網路波動則自動重連繼續玩
            if any(k in self.pause_reason for k in ("其他裝置", "其他设备")):
                return False
            self.log.info("[30秒無動作守護] 自動解除暫時網路中斷鎖定（原原因：%s），準備重連繼續遊戲", self.pause_reason)
            self.paused_due_to_alert = False
            self.pause_reason = ""

        if not self.ensure_game_open_and_enter_city(max_wait_sec=65.0):
            return False

        try:
            obs = self.observe_screen(allow_vlm=False)
        except Exception as exc:
            self.log.warning("[60秒無動作守護] 觀測畫面失敗，嘗試重新啟動視訊串流：%s", exc)
            try:
                self.stream.stop()
                self.stream.start(wait_first_frame_sec=5.0)
                obs = self.observe_screen(allow_vlm=False)
            except Exception:
                return False

        if obs.screen_id == "network_reconnect_dialog":
            rec_m = self.matcher.match_one(obs.snapshot.frame, "btn_net_reconnect")
            if rec_m.matched:
                self.log.info("[30秒無動作守護] 偵測到「無網路」彈窗，自動點擊「重新連接」恢復連線！")
                self.adb.tap(rec_m.center[0], rec_m.center[1], bounds=self.bounds)
                self.last_action_mono = time.perf_counter()
                return True

        if obs.screen_id == "exit_confirm_dialog":
            cancel_m = self.matcher.match_one(obs.snapshot.frame, "btn_exit_cancel")
            if cancel_m.matched:
                self.adb.tap(cancel_m.center[0], cancel_m.center[1], bounds=self.bounds)
                self.last_action_mono = time.perf_counter()
                return True

        if obs.modal_button_xy is not None:
            self.adb.tap(obs.modal_button_xy[0], obs.modal_button_xy[1], bounds=self.bounds)
            self.last_action_mono = time.perf_counter()
            return True

        return True

    # -------------------- 1. 三級畫面狀態觀測 --------------------

    _CLOUD_HSV_LO = np.array([0, 0, 175], dtype=np.uint8)
    _CLOUD_HSV_HI = np.array([180, 55, 255], dtype=np.uint8)
    _CLOUD_TLS = threading.local()

    @classmethod
    def is_cloud_transition(cls, frame: np.ndarray) -> bool:
        """v6.48 Benchmark AO2a：連續記憶體降採樣＋TLS 預配置 (hsv, mask) 緩衝區 dst=（1,095.28->999.55ms 再快 1.10x、0 像素誤差）。"""
        if frame is None or frame.size == 0:
            return False
        fh, fw = frame.shape[:2]
        if fh < 160 or fw < 90:
            return False
        small = np.ascontiguousarray(frame[::8, ::8])
        sh, sw = small.shape[:2]
        bufs = getattr(cls._CLOUD_TLS, "bufs", None)
        if bufs is None or bufs[0].shape[:2] != (sh, sw):
            bufs = (np.empty((sh, sw, 3), dtype=np.uint8), np.empty((sh, sw), dtype=np.uint8))
            cls._CLOUD_TLS.bufs = bufs
        hsv, mask = bufs
        cv2.cvtColor(small, cv2.COLOR_BGR2HSV, dst=hsv)
        cv2.inRange(hsv, cls._CLOUD_HSV_LO, cls._CLOUD_HSV_HI, dst=mask)
        if cv2.countNonZero(mask) < int(0.85 * sh * sw):
            return False
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        gx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
        gy = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
        edge_mean = float(cv2.mean(cv2.magnitude(gx, gy))[0])
        return edge_mean <= 14.5

    @staticmethod
    def is_dark_transition(frame: np.ndarray) -> bool:
        """偵測 Unity 換場全黑／飄雪轉場過場幀（v6.58 Benchmark AY1a：cv2.sumElems 取代 cv2.mean，821.51->672.10ms 再快 1.22x、誤差 2.84e-14）。"""
        if frame is None or frame.size == 0:
            return False
        s = frame[::16, ::16]
        t = cv2.sumElems(s)
        return (t[0] + t[1] + t[2]) < (72.0 * s.shape[0] * s.shape[1])

    _TUTORIAL_GLOVE_TPL: Optional[np.ndarray] = None
    _TUTORIAL_GLOVE_GRAY_QTR: Optional[np.ndarray] = None
    _TUTORIAL_GLOVE_LOADED: bool = False
    _HAND_DIA_LO = np.array([94, 115, 140], dtype=np.uint8)
    _HAND_DIA_HI = np.array([112, 255, 255], dtype=np.uint8)

    @classmethod
    def _get_tutorial_glove_template(cls) -> Optional[np.ndarray]:
        if not cls._TUTORIAL_GLOVE_LOADED:
            cls._TUTORIAL_GLOVE_LOADED = True
            tpl_path = PROJECT_ROOT / "templates" / "720x1280" / "anchor_tutorial_hand_glove.png"
            if tpl_path.exists():
                raw = tpl_path.read_bytes()
                if raw:
                    tpl_bgr = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
                    cls._TUTORIAL_GLOVE_TPL = tpl_bgr
                    if tpl_bgr is not None and tpl_bgr.shape[0] >= 32 and tpl_bgr.shape[1] >= 32:
                        tg = cv2.cvtColor(tpl_bgr, cv2.COLOR_BGR2GRAY)
                        cls._TUTORIAL_GLOVE_GRAY_QTR = cv2.resize(
                            tg,
                            (tg.shape[1] // 4, tg.shape[0] // 4),
                            interpolation=cv2.INTER_AREA,
                        )
        return cls._TUTORIAL_GLOVE_TPL

    @classmethod
    def detect_main_city_tutorial_hand(cls, frame: np.ndarray) -> Optional[Tuple[int, int]]:
        """雙重精確偵測多階段教學棕色卡通手套遮罩（v6.48 Benchmark AO1b：0.25x 灰階粗金字塔 >=0.28 -> ±12px BGR 精驗 >=0.54 ＋ 棕輪廓 >=4800px）。

        實測 120 次呼叫由 69.15ms/次驟降至 4.03ms/次（提速 17.15x、0 漏判、0 誤報、0px 座標偏移）。
        """
        if frame is None or frame.size == 0:
            return None
        fh, fw = frame.shape[:2]
        if fw < 600 or fh < 900:
            return None

        rx, ry, rw, rh = (80, 220, 560, 720)
        sub = frame[ry : ry + rh, rx : rx + rw]

        glove_tpl = cls._get_tutorial_glove_template()
        if glove_tpl is None or sub.shape[0] < glove_tpl.shape[0] or sub.shape[1] < glove_tpl.shape[1]:
            return None

        gh, gw = glove_tpl.shape[:2]
        glove_qtr = cls._TUTORIAL_GLOVE_GRAY_QTR
        if glove_qtr is not None and (rw // 4) >= glove_qtr.shape[1] and (rh // 4) >= glove_qtr.shape[0]:
            sub_g = cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY)
            sub_q = cv2.resize(sub_g, (rw // 4, rh // 4), interpolation=cv2.INTER_AREA)
            cres = cv2.matchTemplate(sub_q, glove_qtr, cv2.TM_CCOEFF_NORMED)
            _, cmax, _, cloc = cv2.minMaxLoc(cres)
            if float(cmax) < 0.28:
                return None
            cx = int(cloc[0]) * 4
            cy = int(cloc[1]) * 4
            px0 = max(0, cx - 12)
            py0 = max(0, cy - 12)
            px1 = min(rw, cx + gw + 12)
            py1 = min(rh, cy + gh + 12)
            local_sub = sub[py0:py1, px0:px1]
            res = cv2.matchTemplate(local_sub, glove_tpl, cv2.TM_CCOEFF_NORMED)
            _, max_v, _, max_l = cv2.minMaxLoc(res)
            if float(max_v) < 0.54:
                return None
            gx = rx + px0 + int(max_l[0])
            gy = ry + py0 + int(max_l[1])
        else:
            res = cv2.matchTemplate(sub, glove_tpl, cv2.TM_CCOEFF_NORMED)
            _, max_v, _, max_l = cv2.minMaxLoc(res)
            if float(max_v) < 0.54:
                return None
            gx = rx + int(max_l[0])
            gy = ry + int(max_l[1])

        # 僅計算手套匹配框局部區域 (±16px) 的最大單一連通棕色輪廓（真實大手指 6656~8388px；正常建築 <= 1183px）
        # v6.55 Benchmark AV3a：模組常數＋TLS dst=＋countNonZero<4800 早退免 findContours（1,252.64->1,106.27ms 快 1.13x、0/9 差異）
        lx0 = max(0, gx - 16)
        ly0 = max(0, gy - 16)
        lx1 = min(fw, gx + gw + 16)
        ly1 = min(fh, gy + gh + 16)
        local_patch = frame[ly0:ly1, lx0:lx1]
        lh, lw = local_patch.shape[:2]
        brn_buf = getattr(cls._CLOUD_TLS, "brn_buf", None)
        if brn_buf is None or brn_buf[0].shape[0] < lh or brn_buf[0].shape[1] < lw:
            brn_buf = (
                np.empty((max(220, lh), max(220, lw), 3), dtype=np.uint8),
                np.empty((max(220, lh), max(220, lw)), dtype=np.uint8),
                np.array([5, 50, 65], dtype=np.uint8),
                np.array([24, 195, 235], dtype=np.uint8),
            )
            cls._CLOUD_TLS.brn_buf = brn_buf
        local_hsv = brn_buf[0][:lh, :lw]
        brown_mask = brn_buf[1][:lh, :lw]
        cv2.cvtColor(local_patch, cv2.COLOR_BGR2HSV, dst=local_hsv)
        cv2.inRange(local_hsv, brn_buf[2], brn_buf[3], dst=brown_mask)
        if cv2.countNonZero(brown_mask) < 4800:
            return None
        cnts, _ = cv2.findContours(brown_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        local_max_cnt = max((float(cv2.contourArea(c)) for c in cnts), default=0.0)
        if local_max_cnt < 4800.0:
            return None

        # 直接以卡通手套食指尖精準幾何偏移鎖定目標中心（第 1 段建築、第 2 段六角鈕、第 3 段信封封蠟全數正中紅心！）
        tx = max(100, min(600, gx + 10))
        ty = max(260, min(920, gy + gh + 2))
        return (tx, ty)

    def _try_dismiss_tutorial_hand_lock(self, frame: np.ndarray, task_name: str = "recover") -> bool:
        """多階段串連安全解除主城／子頁巨型教學引導手指鎖定（最多連解 6 段，每段必經黑名單與藍鑽驗證、100% 零鑽石風險）。"""
        if self.dry_run:
            return False
        now_m = time.perf_counter()
        if (now_m - self._last_hand_unlock_mono) < 2.5:
            return False

        cur_frame = frame
        any_unlocked = False

        for stage in range(1, 7):
            hand_xy = self.detect_main_city_tutorial_hand(cur_frame)
            if hand_xy is None:
                break

            # 點擊前必驗黑名單 ＋ 藍鑽圖示像素防線，確保目標按鈕不含任何鑽石／付費／付費通行證誘點！
            check_roi = self.ocr.roi_around_point(hand_xy[0], hand_xy[1], width=180, height=110, frame_size=self.bounds)
            blocked, rule, ocr_res = self.ocr.check_blacklist_in_roi(cur_frame, check_roi)
            norm_txt = self.ocr.normalize_zh(ocr_res.text)
            if not blocked and any(
                k in norm_txt
                for k in ("继续领取", "存储", "存入", "每日限购", "立即", "加速", "钥匙", "招募10", "使用确认", "花费")
            ):
                blocked, rule = True, "paid_pass_or_bank_or_consume"
            if not blocked:
                dx0 = max(0, hand_xy[0] - 55)
                dy0 = max(0, hand_xy[1] - 35)
                dx1 = min(self.bounds[0], hand_xy[0] + 55)
                dy1 = min(self.bounds[1], hand_xy[1] + 35)
                d_patch = cur_frame[dy0:dy1, dx0:dx1]
                if d_patch.size > 0:
                    d_hsv = cv2.cvtColor(d_patch, cv2.COLOR_BGR2HSV)
                    # v6.58 Benchmark AY3a：預配置模組常數 uint8 + cv2.countNonZero 取代 np.array + np.count_nonzero（1,459.36->1,326.51ms 快 1.10x、0 誤差）
                    dia_px = cv2.countNonZero(cv2.inRange(d_hsv, self._HAND_DIA_LO, self._HAND_DIA_HI))
                    total_px = max(1, d_patch.shape[0] * d_patch.shape[1])
                    blue_ratio = float(dia_px) / float(total_px)
                    # 小顆藍鑽圖示（💎）落在白／綠／黃／暗底按鈕上僅佔 20~480px（< 22%）；
                    # 整顆純亮藍功能六角按鈕（如盾兵營「訓練」、建築「升級」、科研「研究」）藍像素高達 2,000~4,000px（>= 22%），不應誤攔。
                    if 18 < dia_px < 480 and blue_ratio < 0.22:
                        blocked, rule = True, f"blue_diamond_icon({dia_px}px)"
                    elif blue_ratio >= 0.22 and re.search(r"\d{2,}", ocr_res.text):
                        if not any(safe_kw in norm_txt for safe_kw in ("训练", "升级", "研究", "详情", "前往")):
                            blocked, rule = True, f"blue_btn_with_digits({ocr_res.text})"
            if blocked:
                self.log.warning(
                    "[%s] 教學引導手指第 %d 段目標 %s 命中安全攔截(%s: %s)，取消點擊保護紅線！",
                    task_name,
                    stage,
                    hand_xy,
                    rule,
                    ocr_res.text,
                )
                self._last_hand_unlock_mono = time.perf_counter() + 20.0
                return any_unlocked

            self._last_hand_unlock_mono = time.perf_counter()
            self._last_step_obs = None
            self.log.warning(
                "[%s][防呆脫困] 偵測到教學引導手指第 %d 階段遮罩！點擊紅心目標 %s 解除鎖定...",
                task_name,
                stage,
                hand_xy,
            )
            before_dhash = compute_ui_dhash(cur_frame)
            self.adb.tap(hand_xy[0], hand_xy[1], humanize_offset=False, humanize_delay=False, bounds=self.bounds)
            self.last_action_mono = time.perf_counter()
            changed, _after_snap, _ = self.stream.wait_for_roi_change(
                before_frame=cur_frame,
                roi=None,
                diff_threshold=4.5,
                timeout_sec=1.6,
                poll_interval_ms=20.0,
            )
            any_unlocked = True
            # 等待 0.55 秒讓下一階段動畫穩定再檢；若剛切入 unknown 子頁且首幀未見下一段手指，再等 0.65 秒複檢一次（應對進頁延遲出現之第 3/4 段手指）
            time.sleep(0.55)
            cur_frame = self.stream.get_latest_snapshot(copy=True).frame
            if self.detect_main_city_tutorial_hand(cur_frame) is None:
                mid_scr = self.matcher.identify_screen(cur_frame, hint_screens=["main_city"]).screen_id
                if mid_scr == "unknown":
                    time.sleep(0.65)
                    cur_frame = self.stream.get_latest_snapshot(copy=True).frame
            if (not changed) and dhash_hamming(before_dhash, compute_ui_dhash(cur_frame)) <= 3:
                break

        if any_unlocked:
            # 若連解完畢後停留在心願驛站等子頁或對話彈窗，安全退回主城（攔截返回鍵則點左上返回箭頭）
            after_scr = self.matcher.identify_screen(cur_frame, hint_screens=["main_city"]).screen_id
            if after_scr != "main_city":
                before_back = cur_frame
                before_bh = compute_ui_dhash(before_back)
                self.adb.back(humanize_delay=False)
                self.stream.wait_for_roi_change(before_back, timeout_sec=0.95, poll_interval_ms=25.0)
                time.sleep(0.25)
                post_b = self.stream.get_latest_snapshot(copy=True).frame
                if dhash_hamming(before_bh, compute_ui_dhash(post_b)) <= 4:
                    self.adb.tap(46, 36, humanize_offset=False, humanize_delay=False, bounds=self.bounds)
                    self.stream.wait_for_roi_change(post_b, timeout_sec=1.0, poll_interval_ms=25.0)
                    time.sleep(0.25)
            self._last_step_obs = None
            self.log.info("[%s][防呆脫困] 多階段教學引導手指已安全解除並嘗試返回主城！", task_name)
        return any_unlocked

    def observe_screen(
        self,
        task_hint: str = "",
        allow_vlm: bool = True,
        hint_screens: Optional[list[str]] = None,
        check_disconnect_force: bool = False,
    ) -> ScreenObservation:
        """依序以 Tier 1 錨點模板 -> Tier 2 斷線/頂號 OCR -> Tier 3 VLM 辨識目前畫面。"""
        t0 = time.perf_counter()
        snap = self.stream.get_latest_snapshot(copy=True)
        # 若剛好處於主城<->野外雲霧或 Unity 全黑轉場動畫，輪詢最新影格等過場結束（最多 2.8 秒）
        saw_trans = False
        trans_deadline = time.perf_counter() + 4.2
        while (self.is_cloud_transition(snap.frame) or self.is_dark_transition(snap.frame)) and time.perf_counter() < trans_deadline:
            saw_trans = True
            time.sleep(0.06)
            snap = self.stream.get_latest_snapshot(copy=True)
        if saw_trans:
            # 雙幀穩態早退取代寫死 sleep(0.45)，動畫停穩即進辨識（通常 90~140ms）
            snap = self.stream.wait_until_stable(max_wait_sec=0.35, stable_diff=2.2, sample_interval_sec=0.045)
        frame = snap.frame
        frame_gray = snap.get_gray()

        # Tier 1：OpenCV 局部特徵小區塊（Anchors）比對（共用單次灰階＋馬可夫熱點）
        scr_match: ScreenMatch = self.matcher.identify_screen(
            frame,
            hint_screens=hint_screens,
            frame_gray=frame_gray,
        )
        if scr_match.known:
            # 僅在城內建設／練兵／傷兵任務主動開側欄時更新倒數快取，避免 red_dot_cleaner 與收合側欄白等 1.31 秒！
            if (
                scr_match.screen_id == "left_sidebar"
                and task_hint not in ("", "red_dot_cleaner", "self_train_graph", "self_train_explore")
                and not self.city_cache.sidebar_is_fresh(max_age_sec=45.0)
            ):
                self.city_cache.update_from_sidebar(frame, self.ocr)
            # 對應【三、7】：若先前由 VLM 學會的畫面其動作已連續失敗 3 次全數過期，自動退回 VLM 重新學習
            if (
                self.graph_db is not None
                and scr_match.screen_id.startswith("vlm_")
                and self.graph_db.has_only_expired_actions(scr_match.screen_id)
                and allow_vlm
                and not self.offline_mode
                and self.vlm.is_available()
            ):
                self.log.warning(
                    "畫面 %s 原有動作已連續失敗達 %d 次而過期，自動退回 VLM 重新學習",
                    scr_match.screen_id,
                    self.max_consecutive_failures,
                )
                vlm_re = self.vlm.analyze_unknown_screen(frame, task_hint=task_hint)
                if vlm_re is not None:
                    vlm_re.screen = scr_match.screen_id
                    learned_scr, _ = self.graph_db.learn_from_vlm(frame, vlm_re, self.matcher)
                    if self.on_vlm_learned is not None:
                        self.on_vlm_learned(frame, vlm_re)
                    return ScreenObservation(
                        snapshot=snap,
                        screen_id=learned_scr,
                        confidence=0.85,
                        tier_used="tier3_vlm",
                        matched_anchors=scr_match.matched_anchors,
                        vlm_decision=vlm_re,
                        recognize_ms=(time.perf_counter() - t0) * 1000.0,
                    )

            return ScreenObservation(
                snapshot=snap,
                screen_id=scr_match.screen_id,
                confidence=scr_match.confidence,
                tier_used="tier1_template",
                matched_anchors=scr_match.matched_anchors,
                recognize_ms=(time.perf_counter() - t0) * 1000.0,
            )

        # Tier 2a：未知畫面時以暗幕前置濾網＋節流保底檢查「其他裝置登入」或「網路連線中斷」
        # （連敗／非串流立即必檢；深色背景活動頁每 4 秒複核一次、明亮頁每 12 秒複核一次，徹底根除每步 647~1851ms 無效大框 det=True！）
        now_m = time.perf_counter()
        since_disc = now_m - self._last_disconnect_ocr_mono
        need_disc_ocr = (
            check_disconnect_force
            or self.consecutive_failures >= 1
            or snap.source != "scrcpy"
            or (since_disc >= 4.0 and self.ocr.has_dark_modal_backdrop(frame, corner_thresh=75.0))
            or since_disc >= 12.0
        )
        if need_disc_ocr:
            self._last_disconnect_ocr_mono = now_m
            is_disc, disc_kw, _ = self.ocr.check_disconnect_banner(frame)
            if is_disc:
                return ScreenObservation(
                    snapshot=snap,
                    screen_id="disconnect_alert",
                    confidence=1.0,
                    tier_used="tier2_disconnect_ocr",
                    disconnect_reason=disc_kw,
                    recognize_ms=(time.perf_counter() - t0) * 1000.0,
                )

        # Tier 2b：檢查是否為免費領獎彈窗（掛機收益領取／恭喜獲得）且無任何黑名單字樣
        modal_kind, modal_xy = self.ocr.detect_reward_modal(frame)
        if modal_kind:
            return ScreenObservation(
                snapshot=snap,
                screen_id=modal_kind,
                confidence=0.90,
                tier_used="tier2_modal_ocr",
                modal_button_xy=modal_xy,
                recognize_ms=(time.perf_counter() - t0) * 1000.0,
            )

        # Tier 3：前兩級都認不出畫面時，若非離線模式則呼叫 VLM API 並自動存入 screen_graph.db + templates.yaml
        if allow_vlm and not self.offline_mode and self.vlm.is_available():
            vlm_dec = self.vlm.analyze_unknown_screen(frame, task_hint=task_hint)
            if vlm_dec is not None:
                learned_scr = vlm_dec.screen
                if self.graph_db is not None:
                    learned_scr, _ = self.graph_db.learn_from_vlm(frame, vlm_dec, self.matcher)
                if self.on_vlm_learned is not None:
                    self.on_vlm_learned(frame, vlm_dec)
                return ScreenObservation(
                    snapshot=snap,
                    screen_id=learned_scr,
                    confidence=0.80,
                    tier_used="tier3_vlm",
                    vlm_decision=vlm_dec,
                    recognize_ms=(time.perf_counter() - t0) * 1000.0,
                )

        return ScreenObservation(
            snapshot=snap,
            screen_id="unknown",
            confidence=scr_match.confidence,
            tier_used="unknown",
            recognize_ms=(time.perf_counter() - t0) * 1000.0,
        )

    # -------------------- 2. 斷線與頂號緊急處置 --------------------

    def check_connection_health(self, obs: Optional[ScreenObservation] = None) -> bool:
        """心跳式連線與斷線／頂號檢查：scrcpy 串流新鮮且 20 秒內已驗證 ADB 時 0.01ms 秒過，遇頂號立即暫停。"""
        if obs is not None and obs.screen_id == "disconnect_alert":
            self._trigger_emergency_pause(
                event_type="遊戲斷線或頂號警告",
                reason=f"畫面偵測到關鍵字：「{obs.disconnect_reason}」",
                frame=obs.snapshot.frame,
            )
            return False

        now_m = time.perf_counter()
        stream_fresh = (
            obs is not None
            and obs.snapshot.source == "scrcpy"
            and obs.snapshot.age_ms < 800.0
        )
        if (
            stream_fresh
            and self.consecutive_failures == 0
            and self._last_adb_health_ok_mono > 0.0
            and (now_m - self._last_adb_health_ok_mono) < 20.0
        ):
            return True

        if not self.adb.connect():
            self._last_adb_health_ok_mono = 0.0
            self._trigger_emergency_pause(
                event_type="ADB 連線中斷",
                reason=f"無法連上模擬器 {self.adb.serial}",
                frame=obs.snapshot.frame if obs else None,
            )
            return False

        self._last_adb_health_ok_mono = now_m
        return True

    def _trigger_emergency_pause(
        self,
        event_type: str,
        reason: str,
        frame: Optional[np.ndarray] = None,
    ) -> None:
        self.paused_due_to_alert = True
        self.pause_reason = f"{event_type}：{reason}"
        shot = None
        if frame is not None:
            shot = save_task_screenshot(
                frame,
                task_name="emergency_pause",
                success=False,
                instance_name=self.instance_name,
                note="disconnect_or_login",
            )
        self.log.error("觸發緊急暫停！%s", self.pause_reason)
        self.notifier.send_alert(event_type=event_type, reason=reason, screenshot_path=shot)

    # -------------------- 3. 單步安全執行（黑名單檢查＋變化確認） --------------------

    @staticmethod
    def _format_target_spec(plan: ActionPlan, tap_xy: Optional[Tuple[int, int]]) -> str:
        """將 ActionPlan 正規化為寫入 screen_graph.db (actions 表) 的標準 target_spec 字串。"""
        if plan.kind == "tap_template" and plan.template_id:
            return f"tpl:{plan.template_id}"
        if plan.kind == "tap_xy" and tap_xy is not None:
            return f"xy:{int(tap_xy[0])},{int(tap_xy[1])}"
        if plan.kind == "swipe" and plan.swipe_coords is not None:
            x1, y1, x2, y2, dur = plan.swipe_coords
            return f"swipe:{x1},{y1},{x2},{y2},{dur}"
        if plan.kind == "back":
            return "back"
        return plan.kind

    @staticmethod
    def action_plan_from_target_spec(
        target_spec: str,
        to_screen: str = "",
        reason: str = "",
    ) -> ActionPlan:
        """將 screen_graph.db 的 target_spec 轉回可由狀態機執行的 ActionPlan。"""
        spec = target_spec.strip()
        exp = to_screen if to_screen not in ("", "unknown", "any_change") else ""
        if spec.startswith("tpl:"):
            tpl_id = spec[4:].strip()
            return ActionPlan(
                kind="tap_template",
                template_id=tpl_id,
                expected_screen=exp,
                reason=reason or f"流程圖點擊模板 {tpl_id}",
                check_blacklist=True,
            )
        m_xy = re.match(r"^xy:(\d+),(\d+)$", spec)
        if m_xy:
            return ActionPlan(
                kind="tap_xy",
                target_xy=(int(m_xy.group(1)), int(m_xy.group(2))),
                expected_screen=exp,
                reason=reason or f"流程圖點擊座標 {spec}",
                check_blacklist=True,
            )
        m_sw = re.match(r"^swipe:(-?\d+),(-?\d+),(-?\d+),(-?\d+),(\d+)$", spec)
        if m_sw:
            coords = (
                int(m_sw.group(1)),
                int(m_sw.group(2)),
                int(m_sw.group(3)),
                int(m_sw.group(4)),
                int(m_sw.group(5)),
            )
            return ActionPlan(
                kind="swipe",
                swipe_coords=coords,
                expected_screen=exp,
                reason=reason or f"流程圖滑動 {spec}",
                check_blacklist=False,
            )
        return ActionPlan(
            kind="back",
            expected_screen=exp,
            reason=reason or "流程圖返回上一頁",
            check_blacklist=False,
        )

    def execute_graph_step(
        self,
        task_name: str = "graph_auto",
        goal_screen: str = "",
        intent: str = "",
        fallback_decide_fn: Optional[Callable[[ScreenObservation], ActionPlan]] = None,
    ) -> StepOutcome:
        """對應規格【三、2, 5, 7】：依畫面查 actions 表選成功率最高動作 -> 驗證結果並更新計數（過期退回 VLM／可選探索模式）。"""
        if self.graph_db is None:
            raise RuntimeError("尚未掛載 ScreenGraphDB，無法執行 execute_graph_step()")

        def _decide_by_graph(obs: ScreenObservation) -> ActionPlan:
            assert self.graph_db is not None
            if goal_screen and obs.screen_id == goal_screen:
                return ActionPlan(kind="done", reason=f"已抵達流程圖目標畫面：{goal_screen}")

            best = self.graph_db.select_best_action(
                from_screen=obs.screen_id,
                to_screen=goal_screen or None,
                intent=intent or None,
            )
            if best is None and goal_screen:
                route = self.graph_db.find_best_route(obs.screen_id, goal_screen)
                if route:
                    best = route[0]

            if best is not None:
                return self.action_plan_from_target_spec(
                    target_spec=best.target_spec,
                    to_screen=best.to_screen,
                    reason=(
                        f"流程圖最優路徑：{obs.screen_id} --[{best.target_spec}]--> {best.to_screen} "
                        f"(成功率 {best.success_rate:.0%}, 成功 {best.success_count}/{best.total_runs})"
                    ),
                )

            # 若該畫面原本有記錄但皆已連敗 3 次過期 (expired=1)，退回 VLM 重新學習
            if (
                self.graph_db.has_only_expired_actions(obs.screen_id)
                and not self.offline_mode
                and self.vlm.is_available()
            ):
                self.log.warning("[%s] 畫面 %s 既有動作皆已過期 (expired=1)，呼叫 VLM 重新學習", task_name, obs.screen_id)
                vd = self.vlm.analyze_unknown_screen(obs.snapshot.frame, task_hint=goal_screen or task_name)
                if vd is not None:
                    re_spec = f"xy:{vd.x},{vd.y}" if vd.action == "tap" else "back"
                    self.graph_db.register_candidate_action(
                        from_screen=obs.screen_id,
                        target_spec=re_spec,
                        to_screen="any_change",
                        intent=intent or "vlm_relearn",
                    )
                    return self.action_plan_from_target_spec(
                        target_spec=re_spec,
                        reason=f"VLM 重新學習動作：{vd.reason}",
                    )

            # 若開啟 explore_mode=True，嘗試未記錄按鈕以擴充流程圖（嚴守黑名單）
            if self.explorer is not None and self.explorer.enabled:
                exp_plan = self.explorer.choose_explore_plan(obs.screen_id, obs.snapshot.frame)
                if exp_plan is not None:
                    return exp_plan

            if fallback_decide_fn is not None:
                return fallback_decide_fn(obs)

            return ActionPlan(
                kind="back",
                reason=f"畫面 {obs.screen_id} 尚無可用流程圖動作，安全按返回鍵",
                check_blacklist=False,
            )

        return self.execute_step(task_name=task_name, decide_fn=_decide_by_graph)

    def execute_step(
        self,
        task_name: str,
        decide_fn: Callable[[ScreenObservation], ActionPlan],
        allow_decide_on_unknown: bool = False,
    ) -> StepOutcome:
        """完整執行一次「辨識畫面 -> 狀態決策 -> 黑名單攔截 -> 擬人點擊 -> 輪詢畫面變化」循環。"""
        if self.paused_due_to_alert:
            return StepOutcome(
                success=False,
                screen_before="paused",
                screen_after="paused",
                action_kind="none",
                detail=self.pause_reason,
                paused_by_alert=True,
            )

        t_op_start = time.perf_counter()

        # Alas skip_first_screenshot 跨步影格復用：若上一步剛辨識完且最新串流影格未變化，直接沿用免重複 OCR！
        obs: Optional[ScreenObservation] = None
        cached_obs = self._last_step_obs
        self._last_step_obs = None
        if (
            cached_obs is not None
            and not self.dry_run
            and cached_obs.screen_id not in ("", "paused", "disconnect_alert", "left_sidebar")
        ):
            live_snap = self.stream.get_latest_snapshot(copy=False)
            if live_snap.source == "scrcpy" and (t_op_start - cached_obs.snapshot.timestamp_mono) < 0.38:
                if live_snap.seq == cached_obs.snapshot.seq:
                    obs = cached_obs
                else:
                    a_sub = live_snap.frame[::8, ::8]
                    b_sub = cached_obs.snapshot.frame[::8, ::8]
                    if a_sub.shape == b_sub.shape:
                        # v6.38 Benchmark AE1b：cv2.mean(cv2.absdiff) 取代 np.mean（3,667.65->3,223.19ms 快 1.14x、誤差 2.84e-14）
                        dm = cv2.mean(cv2.absdiff(a_sub, b_sub))
                        if ((dm[0] + dm[1] + dm[2]) * (1.0 / 3.0)) < 2.2:
                            obs = cached_obs

        if obs is None:
            obs = self.observe_screen(task_hint=task_name)

        # 優先檢查斷線或「其他裝置登入」（心跳快取省去每步雙外部 adb.exe）
        if not self.check_connection_health(obs):
            return StepOutcome(
                success=False,
                screen_before=obs.screen_id,
                screen_after="paused",
                action_kind="pause",
                detail=self.pause_reason,
                paused_by_alert=True,
                op_elapsed_ms=(time.perf_counter() - t_op_start) * 1000.0,
            )

        # 主城／未知子頁巨型教學引導手指遮罩即時自救（涵蓋心願驛站等跨頁多段教學，防止鎖死 UI 空轉）
        if obs.screen_id in ("main_city", "unknown") and not self.dry_run:
            if self.detect_main_city_tutorial_hand(obs.snapshot.frame) is not None:
                if self._try_dismiss_tutorial_hand_lock(obs.snapshot.frame, task_name=task_name):
                    obs = self.observe_screen(task_hint=task_name, hint_screens=["main_city"])

        # 若模擬器內《無盡冬日》被關閉或退回桌面（節流為每 6 秒或連敗時檢查，省去每步 dumpsys 60~120ms）
        if obs.screen_id == "unknown" and not self.dry_run:
            now_fg = time.perf_counter()
            if (
                (now_fg - self._last_fg_check_mono) >= 6.0
                or self.consecutive_failures >= 1
                or obs.snapshot.source != "scrcpy"
            ):
                self._last_fg_check_mono = now_fg
                try:
                    fg_now = self.adb.get_foreground_package()
                except Exception:
                    fg_now = self.game_package
                if fg_now and fg_now != self.game_package:
                    self.log.warning("[%s] 偵測到模擬器內《無盡冬日》已關閉（前景=%r），立即自動重新打開遊戲！", task_name, fg_now)
                    if self.ensure_game_open_and_enter_city(max_wait_sec=65.0):
                        obs = self.observe_screen(task_hint=task_name, hint_screens=["main_city"])

        # v6.16/v6.19 死鎖脫困：<0.1ms 四區色彩閘門＋嚴格白名單 OCR，精準處理「未保存防守小隊配置」與「神秘商店免費商品未購買」提示彈窗！
        _prompt_kind = (
            self._classify_prompt_confirm_dialog(obs.snapshot.frame)
            if (obs.screen_id == "unknown" and not self.dry_run)
            else ""
        )
        if _prompt_kind == "unsaved_exit":
            self.log.info("[%s] 偵測到「未保存配置，確定退出？」對話框，安全點擊右側藍色「確定」(512,788) 棄改脫困！", task_name)
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=(512, 788),
                verify_roi=(90, 410, 540, 420),
                poll_timeout_sec=1.6,
                reason="安全棄改退出「未保存的防守小隊配置」確認窗（點右側藍色確定，零鑽石風險）",
                check_blacklist=False,
            )
        elif _prompt_kind == "mystery_free_item":
            self.log.info("[%s] 偵測到神秘商店「當前還有免費商品未購買，是否繼續刷新？」提示窗，點左側橘色「取消」(208,788) 返回先領免費商品！", task_name)
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=(208, 788),
                verify_roi=(90, 410, 540, 420),
                poll_timeout_sec=1.6,
                reason="點左側橘色「取消」返回神秘商店領取免費商品（絕不浪費免費品、不卡 BACK）",
                check_blacklist=False,
            )
        # 內建全域彈窗保護：若遇到「無網路重新連接」、「確認退出遊戲嗎？」或「狂歡大促」課金彈窗，自動安全處理！
        elif obs.screen_id == "network_reconnect_dialog":
            self.log.info("[%s] 偵測到「無網路」瞬斷彈窗，自動點擊右側藍色「重新連接」恢復連線", task_name)
            plan = ActionPlan(
                kind="tap_template",
                template_id="btn_net_reconnect",
                reason="點擊無網路彈窗右側「重新連接」按鈕",
                check_blacklist=False,
            )
        elif obs.screen_id == "exit_confirm_dialog":
            self.log.info("[%s] 偵測到「確認退出遊戲」彈窗，自動優先點擊「取消」保護遊戲在線", task_name)
            cancel_m = self.matcher.match_one(obs.snapshot.frame, "btn_exit_cancel")
            cancel_xy = cancel_m.center if cancel_m.matched else (208, 788)
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=cancel_xy,
                verify_roi=(110, 480, 500, 380),
                poll_timeout_sec=1.4,
                reason="關閉退出遊戲確認視窗（點擊取消，限定彈窗區等淡出避免滲透誤觸下層頁面）",
                check_blacklist=False,
            )
        elif obs.screen_id == "promo_carnival_popup":
            self.log.info("[%s] 偵測到「狂歡大促」付費禮包彈窗，自動點擊右上角 X 安全關閉", task_name)
            plan = ActionPlan(
                kind="tap_template",
                template_id="btn_promo_close_x",
                reason="關閉付費促銷彈窗（點擊右上 X）",
                check_blacklist=False,
            )
        elif obs.screen_id == "alliance_manage_deny_screen":
            self.log.warning("[%s] 偵測到聯盟「管理（含退出聯盟）」禁區畫面，立即點擊左上返回箭頭 (48,44) 秒離（嚴禁觸碰任何項目）", task_name)
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=(48, 44),
                expected_screen="alliance_menu",
                poll_timeout_sec=2.2,
                reason="禁區保護：點擊左上藍色「←」(48,44) 秒離聯盟管理頁（實測 BACK 鍵 28/28 無效）",
                check_blacklist=False,
            )
        elif obs.screen_id == "building_survivor_popup":
            # v6.62 實圖熱修 (034410 / 014424_563)：家具／幸存者詳情頁點上方雪地 (360,220) 收合回主城，杜絕按 BACK 滲透彈出退出確認窗！
            self.log.info("[%s] 偵測到建築「家具／幸存者」詳情頁，點上方雪地 (360,220) 安全關閉（杜絕 BACK 觸發退出彈窗）", task_name)
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=(360, 220),
                expected_screen="main_city",
                poll_timeout_sec=2.4,
                reason="點擊上方雪地 (360,220) 關閉建築家具／幸存者詳情頁返回主城（v6.62 杜絕 BACK 彈出退出窗）",
                check_blacklist=False,
            )
        elif obs.screen_id == "furnace_control_panel" and task_name != "upgrade_buildings":
            self.log.info("[%s] 偵測到誤入「大熔爐」控制浮層，點主城上方安全雪地 (360,260) 關閉浮層（杜絕 BACK 觸發退出彈窗）", task_name)
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=(360, 260),
                expected_screen="main_city",
                poll_timeout_sec=2.0,
                reason="點擊上方雪地 (360,260) 關閉大熔爐控制浮層返回主城（避免 BACK 滲透彈出退出遊戲確認窗）",
                check_blacklist=False,
            )
        elif obs.screen_id == "hero_detail_screen":
            self.log.info("[%s] 偵測到英雄詳情頁（囤貨保護區，嚴禁點一鍵脫下或升星），立即點左上返回 (48,44)", task_name)
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=(48, 44),
                expected_screen="heroes_screen",
                poll_timeout_sec=2.0,
                reason="囤貨保護：點左上返回箭頭離開英雄詳情頁",
                check_blacklist=False,
            )
        elif obs.screen_id == "chief_profile_screen" and task_name != "red_dot_cleaner":
            self.log.info("[%s] 偵測到誤入「領主檔案」（BACK 鍵無效），立即點左上返回箭頭 (48,44) 退出", task_name)
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=(46, 38),
                expected_screen="main_city",
                poll_timeout_sec=3.8,
                reason="誤入領主檔案秒離：點左上藍色「←」(46,38) 正中並延至 3.8s 等 3D 主城載入完畢，杜絕連點穿透再進領主檔案（v6.64）",
                check_blacklist=False,
            )
        elif obs.screen_id == "settings_screen":
            self.log.info("[%s] 偵測到誤入「設定」頁面，立即點擊右上角 X (680,42) 秒離返回主城", task_name)
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=(680, 42),
                expected_screen="main_city",
                poll_timeout_sec=2.2,
                reason="誤入設定頁秒離：點擊右上角 X (680,42) 返回主城（杜絕 unknown 連發 BACK）",
                check_blacklist=False,
            )
        elif obs.screen_id == "labyrinth_map_screen" and task_name != "red_dot_cleaner":
            self.log.info("[%s] 偵測到非紅點任務誤入「地心探險」地圖，立即點左上返回箭頭 (46,42) 秒離", task_name)
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=(46, 42),
                expected_screen="main_city",
                poll_timeout_sec=2.2,
                reason="誤入地心探險秒離：點左上返回箭頭 (46,42) 返回主城",
                check_blacklist=False,
            )
        elif obs.screen_id == "research_tree_screen" and task_name != "research_tech":
            self.log.info("[%s] 偵測到非科研任務誤入「科技研究」樹狀圖，點左上返回 (46,42) 回主城", task_name)
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=(46, 42),
                expected_screen="main_city",
                poll_timeout_sec=1.8,
                reason="關閉科技研究樹狀圖返回主城",
                check_blacklist=False,
            )
        elif obs.screen_id == "player_city_popup":
            self.log.warning("[%s] 偵測到誤開其他玩家城池彈窗，立即按返回鍵關閉（嚴禁偵察或攻城）", task_name)
            plan = ActionPlan(
                kind="back",
                reason="關閉玩家城池彈窗（保護和平）",
                check_blacklist=False,
            )
        elif obs.screen_id == "diamond_donate_confirm_popup":
            self.log.info("[%s] 偵測到「是否花費10鑽石捐獻？」彈窗，立即點右上 X 安全關閉並設定 20 分鐘捐獻冷卻（零鑽石消耗）", task_name)
            self.city_cache.tech_donate_ready_at = time.time() + 1200.0
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=(635, 444),
                reason="關閉鑽石捐獻確認彈窗並標記資源捐獻冷卻",
                check_blacklist=False,
            )
        elif obs.screen_id == "labyrinth_progress_screen":
            self.log.info("[%s] 偵測到地心探險「查看進度」頁面，自動按返回鍵退回", task_name)
            plan = ActionPlan(
                kind="back",
                reason="從地心探險查看進度頁安全返回",
                check_blacklist=False,
            )
        elif obs.screen_id == "modal_claim_popup" and obs.modal_button_xy is not None:
            self.log.info("[%s] Tier 2 OCR 偵測到免費領獎彈窗，點擊安全「領取／確定」按鈕 %s", task_name, obs.modal_button_xy)
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=obs.modal_button_xy,
                reason="領取免費獎勵彈窗（Tier 2 OCR 定位）",
                check_blacklist=True,
            )
        elif obs.screen_id == "congrats_dismiss_popup":
            self.log.info("[%s] Tier 2 OCR 偵測到「恭喜獲得」獎勵展示彈窗，點擊下方空白處關閉（保留當前子頁面）", task_name)
            plan = ActionPlan(
                kind="tap_xy",
                target_xy=(360, 1135),
                reason="點擊空白處關閉恭喜獲得展示畫面",
                check_blacklist=False,
            )
        elif obs.screen_id == "unknown" and not allow_decide_on_unknown:
            # v6.8 淡入半透明過場防呆：先做一次極速穩態複檢 (<= 260ms)，救回剛切頁淡入中的已知畫面（如大熔爐半透明幀）！
            if not self.dry_run:
                settled_snap = self.stream.wait_until_stable(max_wait_sec=0.26, stable_diff=1.8, sample_interval_sec=0.045)
                re_scr = self.matcher.identify_screen(settled_snap.frame, frame_gray=settled_snap.get_gray())
                if re_scr.known:
                    obs = ScreenObservation(
                        snapshot=settled_snap,
                        screen_id=re_scr.screen_id,
                        confidence=re_scr.confidence,
                        tier_used="tier1_template",
                        matched_anchors=re_scr.matched_anchors,
                        recognize_ms=re_scr.elapsed_ms,
                    )
                    plan = decide_fn(obs)
                    return self._run_action_plan(task_name, obs, plan, t_op_start)

            # 嚴禁盲點未知畫面：記錄待補學截圖；若偵測到共用左上「←」返回箭頭（0/48 主城誤報）優先點擊箭頭（秒離不吃 BACK 的活動頁且不觸發退出彈窗！）
            note = "unlearned_offline" if self.offline_mode else "unknown_screen"
            shot = save_task_screenshot(
                obs.snapshot.frame,
                task_name=task_name,
                success=False,
                instance_name=self.instance_name,
                note=note,
            )
            back_arrow = self.matcher.match_one(obs.snapshot.frame, "btn_universal_back_arrow")
            if back_arrow.matched:
                self.log.warning(
                    "[%s] 無法辨識目前畫面 (tier=%s, offline=%s)，但命中左上共用「←」返回箭頭 (score=%.2f)！留存截圖 %s 並點箭頭安全退回",
                    task_name,
                    obs.tier_used,
                    self.offline_mode,
                    back_arrow.score,
                    shot.name if shot else "N/A",
                )
            else:
                self.log.warning(
                    "[%s] 無法辨識目前畫面 (tier=%s, offline=%s)，嚴禁盲點！已留存截圖 %s 並按返回鍵",
                    task_name,
                    obs.tier_used,
                    self.offline_mode,
                    shot.name if shot else "N/A",
                )
            if not self.dry_run:
                if back_arrow.matched:
                    self.adb.tap(
                        max(46, back_arrow.center[0]),
                        max(44, back_arrow.center[1]),
                        humanize_offset=True,
                        humanize_delay=False,
                        bounds=self.bounds,
                    )
                else:
                    self.adb.back(humanize_delay=False)
                # P0-1 + v6.60 熱修 (013806_870)：退頁後延長等待至 2.6s（原 1.45s 過短，3D 主城未載完即重擊左上箭頭穿透領主頭像進 chief_profile_screen）
                self.stream.wait_for_roi_change(
                    before_frame=obs.snapshot.frame,
                    roi=None,
                    diff_threshold=self.roi_diff_threshold,
                    timeout_sec=2.6,
                    poll_interval_ms=self.poll_interval_ms,
                )
                h_delay = self.adb.apply_human_delay() * 1000.0
            else:
                h_delay = 0.0
            self._record_failure(task_name)
            return StepOutcome(
                success=False,
                screen_before="unknown",
                screen_after=self.observe_screen(allow_vlm=False).screen_id if not self.dry_run else "unknown",
                action_kind="tap_back_arrow_on_unknown" if back_arrow.matched else "back_on_unknown",
                detail="未知畫面點擊左上返回箭頭安全退回" if back_arrow.matched else "未知畫面安全返回",
                op_elapsed_ms=(time.perf_counter() - t_op_start) * 1000.0 - h_delay,
                human_delay_ms=h_delay,
                screenshot_path=shot,
            )
        elif obs.tier_used == "tier3_vlm" and obs.vlm_decision is not None:
            # 由 VLM 提供未知畫面導引動作（仍強制經過黑名單 OCR 檢查！）
            vd = obs.vlm_decision
            if vd.action == "tap":
                plan = ActionPlan(
                    kind="tap_xy",
                    target_xy=(vd.x, vd.y),
                    reason=f"VLM 導引：{vd.reason}",
                    check_blacklist=True,
                )
            else:
                plan = ActionPlan(kind="back", reason=f"VLM 建議返回：{vd.reason}", check_blacklist=False)
        else:
            plan = decide_fn(obs)

        return self._run_action_plan(task_name, obs, plan, t_op_start)

    def _run_action_plan(
        self,
        task_name: str,
        obs: ScreenObservation,
        plan: ActionPlan,
        t_op_start: float,
    ) -> StepOutcome:
        before_frame = obs.snapshot.frame

        if plan.kind in ("done", "wait"):
            self.consecutive_failures = 0
            if plan.kind == "wait" and not self.dry_run:
                self._last_step_obs = None
                wait_s = min(3.0, float(plan.poll_timeout_sec or 0.6))
                if wait_s > 0.0:
                    time.sleep(wait_s)
            shot = save_task_screenshot(
                before_frame,
                task_name=task_name,
                success=True,
                instance_name=self.instance_name,
                note=plan.kind,
            )
            return StepOutcome(
                success=True,
                screen_before=obs.screen_id,
                screen_after=obs.screen_id,
                action_kind=plan.kind,
                detail=plan.reason or plan.kind,
                op_elapsed_ms=(time.perf_counter() - t_op_start) * 1000.0,
                screenshot_path=shot,
            )

        # 解析點擊座標與驗證 ROI
        tap_xy: Optional[Tuple[int, int]] = None
        bl_roi: Optional[Tuple[int, int, int, int]] = plan.blacklist_roi
        verify_roi: Optional[Tuple[int, int, int, int]] = plan.verify_roi

        if plan.kind == "tap_template":
            m: MatchResult = self.matcher.match_one(before_frame, plan.template_id)
            # 抗介面淡入動畫（Fade-in Micro-Settle）：剛切入新畫面若首幀未命中，微輪詢最多 260ms
            if not m.matched and not self.dry_run and (time.perf_counter() - self.last_action_mono) < 1.5:
                settle_deadline = time.perf_counter() + 0.26
                while time.perf_counter() < settle_deadline:
                    time.sleep(0.035)
                    live_snap = self.stream.get_latest_snapshot(copy=False)
                    m_retry = self.matcher.match_one(live_snap.frame, plan.template_id)
                    if m_retry.matched:
                        before_frame = live_snap.frame
                        m = m_retry
                        break
            if not m.matched:
                self.log.warning(
                    "[%s] 在畫面 %s 找不到目標模板 %s (score=%.3f)",
                    task_name,
                    obs.screen_id,
                    plan.template_id,
                    m.score,
                )
                shot = save_task_screenshot(
                    before_frame,
                    task_name=task_name,
                    success=False,
                    instance_name=self.instance_name,
                    note=f"miss_{plan.template_id}",
                )
                if not self.dry_run and self.graph_db is not None and obs.screen_id not in ("", "unknown", "paused"):
                    self.graph_db.record_transition(
                        from_screen=obs.screen_id,
                        target_spec=f"tpl:{plan.template_id}",
                        actual_after_screen=obs.screen_id,
                        step_succeeded=False,
                        expected_to_screen=plan.expected_screen,
                        intent=task_name,
                    )
                self._record_failure(task_name)
                return StepOutcome(
                    success=False,
                    screen_before=obs.screen_id,
                    screen_after=obs.screen_id,
                    action_kind=plan.kind,
                    detail=f"模板未命中：{plan.template_id} (score={m.score:.3f})",
                    op_elapsed_ms=(time.perf_counter() - t_op_start) * 1000.0,
                    screenshot_path=shot,
                )
            tap_xy = m.center
            if plan.template_id == "btn_left_sidebar_open":
                # v6.18 實圖修正 (074547)：白色 ▶ 抽屜耳寬僅 x=0..24，精準鎖在 x=17（執行處採 ±2px 精細偏移落於 x=15..19，不吃左邊緣亦不滑出右緣！）
                tap_xy = (17, tap_xy[1])
            if bl_roi is None:
                bl_roi = m.bbox

        elif plan.kind == "tap_xy":
            if plan.target_xy is None:
                raise ValueError("ActionPlan kind='tap_xy' 必須提供 target_xy")
            tap_xy = plan.target_xy
            if bl_roi is None:
                bl_roi = self.ocr.roi_around_point(tap_xy[0], tap_xy[1], frame_size=self.bounds)

        # 黑名單 OCR 安全閘門（點擊前必檢；郵件戰報標題豁免「集結」字眼誤殺，但鑽石／刪除／退盟等紅線絕不豁免）
        if tap_xy is not None and plan.check_blacklist and bl_roi is not None:
            mail_exempt = {"集结", "集結"} if obs.screen_id == "mail_screen" else None
            blocked, rule, ocr_res = self.ocr.check_blacklist_in_roi(before_frame, bl_roi, exempt_keywords=mail_exempt)
            if blocked:
                shot = save_task_screenshot(
                    before_frame,
                    task_name=task_name,
                    success=False,
                    instance_name=self.instance_name,
                    note="blacklist_blocked",
                )
                # v6.54 實圖熱修 (191320_768)：若已位於 main_city / world_map / left_sidebar（如主城彈出臨時集結氣泡遭黑名單攔截），
                # 嚴禁補按 Android BACK 以免觸發「確認退出遊戲」彈窗！僅在子畫面內被攔截時才按返回鍵退回安全層。
                need_back = obs.screen_id not in ("main_city", "world_map", "left_sidebar")
                self.log.warning(
                    "[%s] 安全黑名單攔截！目標座標 %s 讀到禁止字樣 '%s' (%s)，一律不點%s！",
                    task_name,
                    tap_xy,
                    ocr_res.text,
                    rule,
                    "並改按返回鍵" if need_back else "（主城／頂層畫面免按返回鍵防觸發退出彈窗）",
                )
                h_delay = 0.0
                if not self.dry_run and need_back:
                    self.adb.back(humanize_delay=False)
                    h_delay = self.adb.apply_human_delay() * 1000.0
                return StepOutcome(
                    success=False,
                    screen_before=obs.screen_id,
                    screen_after=(self.observe_screen(allow_vlm=False).screen_id if (not self.dry_run and need_back) else obs.screen_id),
                    action_kind="blacklist_back" if need_back else "blacklist_skip",
                    detail=f"命中黑名單({rule}): {ocr_res.text}",
                    blocked_by_blacklist=True,
                    op_elapsed_ms=(time.perf_counter() - t_op_start) * 1000.0 - h_delay,
                    human_delay_ms=h_delay,
                    screenshot_path=shot,
                )

        # Dry-run 演練模式：已完成辨識、定位與黑名單檢查，不送出真實 ADB 點擊
        if self.dry_run:
            op_ms = (time.perf_counter() - t_op_start) * 1000.0
            detail = f"[DRY-RUN 零點擊演練] 畫面={obs.screen_id} -> {plan.kind} target={tap_xy} ({plan.reason})"
            self.log.info("[%s] %s (純辨識決策耗時 %.2f ms)", task_name, detail, op_ms)
            shot = save_task_screenshot(
                before_frame,
                task_name=task_name,
                success=True,
                instance_name=self.instance_name,
                note="dry_run",
            )
            return StepOutcome(
                success=True,
                screen_before=obs.screen_id,
                screen_after=obs.screen_id,
                action_kind=f"dry_run:{plan.kind}",
                detail=detail,
                op_elapsed_ms=op_ms,
                human_delay_ms=0.0,
                screenshot_path=shot,
            )

        # 真實執行 ADB 動作（點擊不帶固定延遲，先輪詢畫面變化，再獨立施加擬人延遲）
        if tap_xy is not None:
            if plan.template_id == "btn_left_sidebar_open":
                import random as _rnd
                fine_x = max(15, min(19, tap_xy[0] + _rnd.randint(-2, 2)))
                fine_y = max(510, min(580, tap_xy[1] + _rnd.randint(-3, 3)))
                actual_xy = self.adb.tap(
                    fine_x,
                    fine_y,
                    humanize_offset=False,
                    humanize_delay=False,
                    bounds=self.bounds,
                )
            else:
                actual_xy = self.adb.tap(
                    tap_xy[0],
                    tap_xy[1],
                    humanize_offset=True,
                    humanize_delay=False,
                    bounds=self.bounds,
                )
            self.last_action_mono = time.perf_counter()
            self.log.info("[%s] 於畫面 %s 點擊 %s (原目標 %s)：%s", task_name, obs.screen_id, actual_xy, tap_xy, plan.reason)
        elif plan.kind == "swipe" and plan.swipe_coords is not None:
            x1, y1, x2, y2, dur = plan.swipe_coords
            self.adb.swipe(x1, y1, x2, y2, duration_ms=dur, humanize_offset=True, humanize_delay=False)
            self.last_action_mono = time.perf_counter()
            self.log.info("[%s] 於畫面 %s 滑動 (%d,%d)->(%d,%d)：%s", task_name, obs.screen_id, x1, y1, x2, y2, plan.reason)
        elif plan.kind == "back":
            if obs.screen_id == "left_sidebar":
                # 左側佇列總覽面板在主城疊層上，直接按 Android BACK 會彈出退出遊戲確認窗，改點右緣收合箭頭鈕
                close_m = self.matcher.match_one(before_frame, "btn_left_sidebar_close")
                close_xy = close_m.center if close_m.matched else (465, 537)
                self.adb.tap(close_xy[0], close_xy[1], humanize_offset=True, humanize_delay=False, bounds=self.bounds)
                self.last_action_mono = time.perf_counter()
                self.log.info("[%s] 於畫面 left_sidebar 點擊收合箭頭 %s 取代返回鍵：%s", task_name, close_xy, plan.reason)
            elif obs.screen_id == "world_map":
                # 野外世界地圖直接按 Android BACK 會彈出「確認退出遊戲」，一律改點右下「城鎮」按鈕返回主城
                city_m = self.matcher.match_one(before_frame, "btn_world_to_city")
                city_xy = city_m.center if city_m.matched else (659, 1218)
                self.adb.tap(city_xy[0], city_xy[1], humanize_offset=True, humanize_delay=False, bounds=self.bounds)
                self.last_action_mono = time.perf_counter()
                self.log.info("[%s] 於畫面 world_map 點擊右下「城鎮」%s 取代返回鍵：%s", task_name, city_xy, plan.reason)
            else:
                self.adb.back(humanize_delay=False)
                self.last_action_mono = time.perf_counter()
                self.log.info("[%s] 於畫面 %s 按下返回鍵：%s", task_name, obs.screen_id, plan.reason)
        else:
            raise ValueError(f"未支援的 ActionPlan: {plan}")

        # 輪詢最新 scrcpy 影格確認畫面已發生變化或抵達預期目標畫面（單目標錨點驗證 ~1.5ms ＋ 分層逾時）
        expected_pred = None
        main_city_ui_leave = False
        if plan.expected_screen:
            target_scr = plan.expected_screen
            src_scr = obs.screen_id
            # 若目標畫面錨點在點擊前就已同時命中（例如 left_sidebar 露出底部 main_city 導覽列、
            # 或 alliance_tech_screen 頂部「← 联盟」前綴命中 alliance_menu），必須同時確認來源疊層／子頁消失，
            # 絕不可在點擊後 50ms 提早假結束！
            need_leave_src = bool(
                src_scr
                and src_scr not in ("unknown", "paused", target_scr)
                and self.matcher.matches_screen(before_frame, target_scr)
            )
            _urgent_overlays = (
                "congrats_dismiss_popup",
                "diamond_donate_confirm_popup",
                "exit_confirm_dialog",
                "network_reconnect_dialog",
            )

            def _expected_or_overlay(f: np.ndarray) -> bool:
                if self.is_cloud_transition(f):
                    return False
                if self.matcher.matches_screen(f, target_scr):
                    if (not need_leave_src) or (not self.matcher.matches_screen(f, src_scr)):
                        return True
                for ov in _urgent_overlays:
                    if ov != target_scr and ov != src_scr and self.matcher.matches_screen(f, ov):
                        return True
                return False

            expected_pred = _expected_or_overlay
        elif (
            obs.screen_id == "main_city"
            and plan.kind in ("tap_xy", "tap_template")
            and plan.template_id != "btn_main_alliance_help_bubble"
            and verify_roi is None
            and tap_xy is not None
            and not (160 <= tap_xy[0] <= 560 and 380 <= tap_xy[1] <= 860)
        ):
            # 主城邊緣 UI 入口（常規／超值活動、商城、商店、頭像等）無固定 expected_screen 時，
            # 改用 ~1.5ms 錨點確認「真正離開 main_city」，徹底杜絕背景飄雪／市民浮字騙過 absdiff 造成的 1 步相位錯位！
            main_city_ui_leave = True
            expected_pred = lambda f: (not self.is_cloud_transition(f)) and (
                not self.matcher.matches_screen(f, "main_city")
            )

        # 分層逾時策略：野外雲霧轉場給足 3.2s 防假失敗、一般換頁／主城進子頁 2.0~2.2s（防聯盟／招募 1.7s 載入誤逾時重疊盲點）、頁內點擊／試探 0.95s 迅速早退！
        if plan.poll_timeout_sec is not None:
            eff_timeout = float(plan.poll_timeout_sec)
        elif (
            plan.expected_screen == "world_map"
            or obs.screen_id == "world_map"
            or plan.template_id in ("btn_world_to_city", "anchor_main_world_btn")
        ):
            eff_timeout = max(3.2, self.poll_timeout_sec)
        elif plan.expected_screen or main_city_ui_leave:
            eff_timeout = min(2.2, max(2.0, self.poll_timeout_sec))
        elif plan.kind == "back":
            # P0-1 修復：返回動作須涵蓋 input keyevent 4 + 視窗淡出時間 (>= 1.45s)，杜絕 0.95s 誤逾時連發返回撞出退出彈窗！
            eff_timeout = max(1.45, min(2.0, self.poll_timeout_sec))
        else:
            eff_timeout = min(0.95, self.poll_timeout_sec)

        changed, after_snap, _ = self.stream.wait_for_roi_change(
            before_frame=before_frame,
            roi=verify_roi,
            diff_threshold=self.roi_diff_threshold,
            predicate=expected_pred,
            timeout_sec=eff_timeout,
            poll_interval_ms=self.poll_interval_ms,
        )
        op_elapsed_ms = (time.perf_counter() - t_op_start) * 1000.0

        # 獨立施加擬人化延遲
        human_delay_ms = self.adb.apply_human_delay() * 1000.0
        hint_list = [h for h in (plan.expected_screen, obs.screen_id, "main_city") if h and h != "unknown"]
        latest_obs = self.observe_screen(allow_vlm=False, hint_screens=hint_list)
        after_screen = latest_obs.screen_id
        after_frame = latest_obs.snapshot.frame
        self._last_step_obs = latest_obs

        expected_ok = (not plan.expected_screen) or (after_screen == plan.expected_screen)
        # 允許返回動作（含左上返回箭頭／右上 X 點擊）合法退回上層有效主畫面（例如從野外誤入領主檔案／信件退回 world_map）
        if (
            not expected_ok
            and (
                plan.kind == "back"
                or (plan.kind == "tap_xy" and plan.expected_screen == "main_city" and after_screen == "world_map")
            )
            and after_screen in ("main_city", "world_map", "alliance_menu")
            and after_screen != obs.screen_id
        ):
            expected_ok = True
        if plan.expected_screen:
            step_ok = expected_ok
        else:
            # 未指定 expected_screen 時必須畫面實質變化或切換畫面 ID 才算成功，杜絕無效空點／未退頁返回鍵偽報 ok
            step_ok = bool(changed or (after_screen != obs.screen_id))
        was_noop = (not changed) and (after_screen == obs.screen_id)

        # 切頁防 Unity 入場淡入輸入鎖：確認發生真實換頁時，等畫面微動停穩（通常 140~280ms）再交給下一步點擊，
        # 以 ~0.2s 消除切入新頁後第 1 點吃鍵白燒 2.2s 逾時重試！
        if (
            not self.dry_run
            and step_ok
            and after_screen != obs.screen_id
            and after_screen not in ("", "unknown", "paused")
        ):
            settled_snap = self.stream.wait_until_stable(
                max_wait_sec=0.28,
                stable_diff=1.8,
                sample_interval_sec=0.045,
            )
            if self.matcher.matches_screen(settled_snap.frame, after_screen):
                after_frame = settled_snap.frame
                latest_obs = ScreenObservation(
                    snapshot=settled_snap,
                    screen_id=after_screen,
                    confidence=latest_obs.confidence,
                    tier_used=latest_obs.tier_used,
                    matched_anchors=latest_obs.matched_anchors,
                    modal_button_xy=latest_obs.modal_button_xy,
                )
            else:
                latest_obs = self.observe_screen(allow_vlm=False, hint_screens=hint_list)
                after_screen = latest_obs.screen_id
                after_frame = latest_obs.snapshot.frame
            self._last_step_obs = latest_obs

        # 若在未知畫面按 back 後仍停留在 unknown，比對前後幀 dHash（<= 4 代表實質未退頁，僅教學手指／局部動畫晃動騙過 absdiff）
        if (
            plan.kind == "back"
            and obs.screen_id == "unknown"
            and after_screen == "unknown"
            and dhash_hamming(compute_ui_dhash(before_frame), compute_ui_dhash(after_frame)) <= 4
        ):
            step_ok = False
            was_noop = True
            if self.detect_main_city_tutorial_hand(after_frame) is not None:
                self._try_dismiss_tutorial_hand_lock(after_frame, task_name=task_name)

        # 若在主城點擊邊欄／底部導覽鈕卻仍停留在 main_city 且中央存在教學大手指遮罩，
        # 防止動畫手套抖動騙過 absdiff 誤判成功 -> 標記失敗並立即觸發安全脫困！
        if (
            obs.screen_id == "main_city"
            and after_screen == "main_city"
            and tap_xy is not None
            and not (100 <= tap_xy[0] <= 600 and 260 <= tap_xy[1] <= 920)
            and self.detect_main_city_tutorial_hand(after_frame) is not None
        ):
            step_ok = False
            was_noop = True
            self._try_dismiss_tutorial_hand_lock(after_frame, task_name=task_name)

        # 自動將真實轉換結果、真實耗時與無效點擊計數寫入 screen_graph.db 與 path_optimizer
        if self.graph_db is not None and obs.screen_id not in ("", "unknown", "paused"):
            self.graph_db.record_transition(
                from_screen=obs.screen_id,
                target_spec=self._format_target_spec(plan, tap_xy),
                actual_after_screen=after_screen,
                step_succeeded=step_ok,
                expected_to_screen=plan.expected_screen,
                intent=task_name,
                elapsed_ms=op_elapsed_ms,
                was_noop=was_noop,
            )
        if plan.kind == "tap_xy" and tap_xy is not None:
            self.path_optimizer.record_tap_outcome(
                obs.screen_id,
                tap_xy,
                progressed=bool(changed or after_screen != obs.screen_id),
            )

        shot = save_task_screenshot(
            after_frame,
            task_name=task_name,
            success=step_ok,
            instance_name=self.instance_name,
            note=plan.template_id or plan.kind,
        )

        if step_ok:
            self.consecutive_failures = 0
            self._frozen_recover_streak = 0
            self._frozen_recover_frame = None
            return StepOutcome(
                success=True,
                screen_before=obs.screen_id,
                screen_after=after_screen,
                action_kind=plan.kind,
                detail=plan.reason,
                op_elapsed_ms=op_elapsed_ms,
                human_delay_ms=human_delay_ms,
                screenshot_path=shot,
            )

        self.log.warning(
            "[%s] 點擊後畫面未達預期變化 (changed=%s, after=%s, expected=%s)",
            task_name,
            changed,
            after_screen,
            plan.expected_screen or "any_change",
        )
        self._record_failure(task_name)
        return StepOutcome(
            success=False,
            screen_before=obs.screen_id,
            screen_after=after_screen,
            action_kind=plan.kind,
            detail=f"畫面未變化或未達預期 (changed={changed}, after={after_screen})",
            op_elapsed_ms=op_elapsed_ms,
            human_delay_ms=human_delay_ms,
            screenshot_path=shot,
        )

    def _classify_prompt_confirm_dialog(self, frame: np.ndarray) -> str:
        """<0.1ms 四區色彩前置閘門＋嚴格白名單 OCR：
        回傳 'unsaved_exit'（未保存防守小隊配置 -> 點確定棄改）或 'mystery_free_item'（神秘商店還有免費商品未購買 -> 點取消先領）或 ''。
        """
        if frame is None or frame.shape[0] < 900 or frame.shape[1] < 700:
            return ""
        # v6.25 Benchmark R1b：4 區單發 cv2.mean 取代 7 次 NumPy 通道均值（早退快 2.82x、全 4 區快 3.23x、0/40 差異）
        hb, _, hr, _ = cv2.mean(frame[415:470, 120:600])
        if not ((hb - hr) >= 45.0 and hb >= 145.0):
            return ""
        lb_b, _, lb_r, _ = cv2.mean(frame[755:820, 90:330])
        if not ((lb_r - lb_b) >= 75.0 and lb_r >= 175.0):
            return ""
        rb_b, _, rb_r, _ = cv2.mean(frame[755:820, 390:630])
        if not ((rb_b - rb_r) >= 55.0 and rb_b >= 170.0):
            return ""
        mb, mg, mr, _ = cv2.mean(frame[505:705, 90:630])
        if ((mb + mg + mr) / 3.0) < 155.0:
            return ""
        txt = self.ocr.normalize_zh(self.ocr.read_roi_text(frame, (85, 515, 550, 175), single_line=False).text)
        if not txt:
            return ""
        forbid = ("退出游戏", "钻石", "充值", "¥", "$", "消耗", "解散", "退出联盟", "迁移", "移民", "删除", "重置")
        if any(b in txt for b in forbid):
            return ""
        if ("免费商品" in txt and ("未购买" in txt or "刷新" in txt)):
            return "mystery_free_item"
        if "洗炼" in txt and ("替换" in txt or "属性" in txt):
            return "pet_refine_prompt"
        if "购买" in txt:
            return ""
        if ("未保存" in txt) or ("防守小队" in txt and "退出" in txt) or ("放弃" in txt and "配置" in txt):
            return "unsaved_exit"
        return ""

    def _is_unsaved_exit_confirm_dialog(self, frame: np.ndarray) -> bool:
        """相容舊呼叫介面：判斷是否為無風險棄改確認窗。"""
        return self._classify_prompt_confirm_dialog(frame) == "unsaved_exit"

    def _record_failure(self, task_name: str) -> None:
        """累計失敗次數；連續失敗達 3 次自動觸發返回主城防呆恢復。"""
        self.consecutive_failures += 1
        if self.consecutive_failures >= self.max_consecutive_failures:
            self.log.warning(
                "[%s] 連續失敗達 %d 次，觸發防呆機制：自動按返回鍵回到主城！",
                task_name,
                self.consecutive_failures,
            )
            if not self.dry_run:
                self.recover_to_main_city(max_attempts=5)
            self.consecutive_failures = 0

    def recover_to_main_city(self, max_attempts: int = 5) -> bool:
        """連續按返回鍵（或關閉退出確認彈窗／從野外切回主城／解除教學手指鎖定）以恢復至穩定主城狀態。"""
        if self.dry_run:
            return False

        self._last_step_obs = None
        time.sleep(0.25)
        for attempt in range(1, max_attempts + 1):
            obs = self.observe_screen(allow_vlm=False, hint_screens=["main_city"])
            if obs.screen_id == "main_city":
                if self.detect_main_city_tutorial_hand(obs.snapshot.frame) is not None:
                    self._try_dismiss_tutorial_hand_lock(obs.snapshot.frame, task_name="recover_to_main_city")
                    continue
                self.log.info("防呆恢復成功：已回到主城畫面（第 %d 次檢查）", attempt)
                self._frozen_recover_streak = 0
                self._frozen_recover_frame = None
                return True

            # v6.14 抗誤判修復：只有畫面為 unknown 時才查前景，且 dumpsys 短暫逾時回傳空字串 '' 時不誤判為遊戲關閉！
            if obs.screen_id == "unknown":
                try:
                    fg_rec = self.adb.get_foreground_package()
                except Exception:
                    fg_rec = self.game_package
                if fg_rec and fg_rec != self.game_package:
                    self.log.warning("[防呆恢復] 偵測到模擬器內《無盡冬日》已關閉（前景=%r），立即自動重新打開遊戲！", fg_rec)
                    if self.ensure_game_open_and_enter_city(max_wait_sec=65.0):
                        return True

            if obs.screen_id == "unknown" and self.detect_main_city_tutorial_hand(obs.snapshot.frame) is not None:
                if self._try_dismiss_tutorial_hand_lock(obs.snapshot.frame, task_name="recover_to_main_city"):
                    continue

            if obs.screen_id == "network_reconnect_dialog":
                rec_m = self.matcher.match_one(obs.snapshot.frame, "btn_net_reconnect")
                if rec_m.matched:
                    self.log.info("[防呆恢復] 偵測到「無網路」彈窗，自動點擊「重新連接」恢復連線！")
                    self.adb.tap(rec_m.center[0], rec_m.center[1], bounds=self.bounds)
                    time.sleep(1.5)
                    continue

            if obs.screen_id == "unknown":
                pk = self._classify_prompt_confirm_dialog(obs.snapshot.frame)
                if pk == "unsaved_exit":
                    self.log.info("[防呆恢復] 偵測到「未保存的防守小隊配置，確定退出？」對話框，點右側藍色「確定」(512,788) 棄改脫困！")
                    self.adb.tap(512, 788, bounds=self.bounds)
                    time.sleep(0.85)
                    continue
                if pk == "mystery_free_item":
                    self.log.info("[防呆恢復] 偵測到神秘商店「免費商品未購買」提示窗，點左側橘色「取消」(208,788) 脫困！")
                    self.adb.tap(208, 788, bounds=self.bounds)
                    time.sleep(0.85)
                    continue
                if pk == "pet_refine_prompt":
                    self.log.info("[防呆恢復] 偵測到寵物「洗炼提醒」居中確認彈窗（攔截返回鍵），點左側橘色「取消」(208,788) 零消耗安全脫困！")
                    self.adb.tap(208, 788, bounds=self.bounds)
                    time.sleep(0.85)
                    continue

            if obs.screen_id == "exit_confirm_dialog":
                cancel_match = self.matcher.match_one(obs.snapshot.frame, "btn_exit_cancel")
                cancel_xy = cancel_match.center if cancel_match.matched else (208, 788)
                self.adb.tap(cancel_xy[0], cancel_xy[1], bounds=self.bounds)
                time.sleep(0.55)
                continue

            if obs.screen_id == "chief_profile_screen":
                # v6.58+v6.65 實圖熱修：領主檔案攔截 Android BACK，直點實圖正中「←」(46,38) 並等 3.2s 乾淨返城！
                self.adb.tap(46, 38, bounds=self.bounds, humanize_delay=False)
                self.stream.wait_for_roi_change(obs.snapshot.frame, timeout_sec=3.2, poll_interval_ms=25.0)
                self.adb.apply_human_delay()
                continue

            if obs.screen_id in ("heroes_screen", "mail_screen", "alliance_menu", "bag_screen", "nomadic_shop_screen"):
                # v6.65 實圖根因修復：self_train_graph 返城離開頂層全螢幕子頁時，直點實圖正中「←」(44,36) 並等 3.2s，
                # 杜絕先按 BACK 逾時後再補點左上角而穿透主城領主頭像（誤入 chief_profile_screen）！
                self.adb.tap(44, 36, bounds=self.bounds, humanize_delay=False)
                self.stream.wait_for_roi_change(obs.snapshot.frame, timeout_sec=3.2, poll_interval_ms=25.0)
                self.adb.apply_human_delay()
                continue

            if obs.screen_id == "left_sidebar":
                close_m = self.matcher.match_one(obs.snapshot.frame, "btn_left_sidebar_close")
                close_xy = close_m.center if close_m.matched else (465, 537)
                self.adb.tap(close_xy[0], close_xy[1], bounds=self.bounds)
                continue

            if obs.screen_id == "world_map":
                city_btn = self.matcher.match_one(obs.snapshot.frame, "btn_world_to_city")
                if city_btn.matched:
                    self.adb.tap(city_btn.center[0], city_btn.center[1], bounds=self.bounds)
                    continue

            before = obs.snapshot.frame
            # v6.47 實圖修復 (123248_884 / 124624_096)：若重啟或防呆時停在 3D 獸欄（右下大橘色「尋寶」鈕，Android BACK 無效），
            # 直接點擊左上「←」(42,40) 1 步退回主城，杜絕 collect_resources 重複離線失敗！
            if (
                obs.screen_id == "unknown"
                and before is not None
                and before.shape[0] >= 1230
                and before.shape[1] >= 670
                and fast_color_excess_ratio(before[1135:1230, 525:670], 2, 0, 55, 150) >= 0.45
                and not self.matcher.matches_screen(before, "main_city")
            ):
                self.adb.tap(42, 40, bounds=self.bounds, humanize_delay=False)
                self.stream.wait_for_roi_change(before, timeout_sec=2.2, poll_interval_ms=25.0)
                self.adb.apply_human_delay()
                continue
            before_dh = compute_ui_dhash(before)
            self.adb.back(humanize_delay=False)
            # v6.58 實圖熱修：延長 BACK 後等 2.2s（原 1.45s 過短，self_train_graph 返城時 3D 主城未載完即補點左上角穿透誤開領主檔案）
            changed, _after_snap, _elapsed = self.stream.wait_for_roi_change(before, timeout_sec=2.2, poll_interval_ms=25.0)
            if changed and dhash_hamming(before_dh, compute_ui_dhash(_after_snap.frame)) <= 4:
                changed = False
            if not changed:
                # P0-1 + v6.58 修復：改點左上返回箭頭前若遇轉場幀先等 0.55s，再確認不在主城才點，杜絕誤觸領主頭像 (65,45)！
                chk_now = self.stream.get_latest_snapshot(copy=True).frame
                if self.is_dark_transition(chk_now) or self.is_cloud_transition(chk_now):
                    time.sleep(0.55)
                    chk_now = self.stream.get_latest_snapshot(copy=True).frame
                if self.matcher.matches_screen(chk_now, "main_city"):
                    self.log.info("防呆恢復成功：按返回後已回到主城（第 %d 次檢查，免點左上角）", attempt)
                    self._frozen_recover_streak = 0
                    self._frozen_recover_frame = None
                    return True
                # 許多新活動／小遊戲畫面會攔截 Android 返回鍵：改點左上角藍色「<-」返回箭頭 (46, 44)（避開 y<=35 頂邊死區）
                self.adb.tap(46, 44, bounds=self.bounds, humanize_delay=False)
                changed, _after_snap, _elapsed = self.stream.wait_for_roi_change(before, timeout_sec=1.6, poll_interval_ms=25.0)
                if changed and dhash_hamming(before_dh, compute_ui_dhash(_after_snap.frame)) <= 4:
                    changed = False
            if not changed and attempt >= 2:
                # 若連返回箭頭都被新手教學手指遮罩鎖定（如季節小遊戲第1次開啟），檢查非鑽石非現金之底部教學按鈕突破鎖定
                cboxes = self.ocr.find_colorful_button_boxes(before, (160, 1060, 400, 190))
                if cboxes:
                    bx, by, bw, bh = cboxes[0]
                    raw_t = self.ocr.read_roi_text(before, (bx, by, bw, bh), single_line=True).text
                    blocked_t, _ = self.ocr.check_text_blacklisted(raw_t)
                    if not blocked_t and not any(k in raw_t for k in ("¥", "$", "钻石", "购买", "充值")):
                        self.log.info("[防呆脫困] 偵測到新活動教學鎖定返回鍵，點擊安全引導鈕「%s」脫困", raw_t)
                        self.adb.tap(bx + bw // 2, by + bh // 2, bounds=self.bounds, humanize_delay=False)
                        time.sleep(1.0)
            self.adb.apply_human_delay()

        final_obs = self.observe_screen(allow_vlm=False, hint_screens=["main_city"])
        if final_obs.screen_id == "main_city":
            self._frozen_recover_streak = 0
            self._frozen_recover_frame = None
            return True

        # v6.37 全畫面遊戲凍結／ANR 兩段式偵測與自救：擴大至所有非主城畫面（含 vip_screen 等已知頁與 unknown）！
        # 連續 3 輪防呆失敗且逾 45 秒畫面靜止（diff < 1.5 兼容 H.264／PNG 量化差且 dHash=0）：
        # 第 1 段執行 am force-stop 重開遊戲；若模擬器本身／SurfaceFlinger／adbd 僵死導致重開失敗，自動升格第 2 段靜默重啟模擬器與串流！
        if final_obs.screen_id != "main_city" and not self.adb.is_human_operating(window_sec=30.0):
            cur_f = final_obs.snapshot.frame
            now_m = time.perf_counter()
            if (
                self._frozen_recover_frame is not None
                and cur_f is not None
                and cur_f.shape == self._frozen_recover_frame.shape
            ):
                dm = cv2.mean(cv2.absdiff(cur_f[::8, ::8], self._frozen_recover_frame[::8, ::8]))
                static_diff = (dm[0] + dm[1] + dm[2]) / 3.0
                same_dh = dhash_hamming(compute_ui_dhash(cur_f), compute_ui_dhash(self._frozen_recover_frame)) == 0
                if static_diff < 1.5 and same_dh:
                    self._frozen_recover_streak += 1
                    frozen_sec = now_m - self._frozen_recover_since_mono
                    if (
                        self._frozen_recover_streak >= 3
                        and frozen_sec >= 45.0
                        and (now_m - self._last_force_stop_mono) >= 180.0
                    ):
                        self._last_force_stop_mono = now_m
                        self._frozen_recover_streak = 0
                        self._frozen_recover_frame = None
                        self.log.warning(
                            "[v6.37 遊戲凍結／ANR 自動自救] 畫面 %s 連續多輪防呆失敗且逾 %.0f 秒靜止 (diff=%.3f)，立即執行第 1 段 am force-stop 重開遊戲回主城！",
                            final_obs.screen_id,
                            frozen_sec,
                            static_diff,
                        )
                        force_ok = True
                        try:
                            self.adb.run_adb(["shell", "am", "force-stop", self.game_package], timeout=6.0)
                        except Exception as exc:
                            force_ok = False
                            self.log.warning("[v6.37 遊戲凍結自救] am force-stop 異常（疑模擬器僵死）：%s", exc)
                        time.sleep(1.5)
                        if force_ok and self.ensure_game_open_and_enter_city(max_wait_sec=65.0):
                            return True
                        # 第 2 段升格自救：若單純 force-stop 仍無法回主城（例如 MEmu SurfaceFlinger／adbd 僵死），靜默重啟模擬器並重接串流！
                        self.log.warning(
                            "[v6.37 第 2 段模擬器凍結自救] 第 1 段重開遊戲未脫困，立即背景靜默重啟模擬器並重連視訊串流！"
                        )
                        try:
                            if self.adb._force_restart_broken_display_emulator():
                                self.stream.restart(wait_first_frame_sec=8.0)
                                return self.ensure_game_open_and_enter_city(max_wait_sec=75.0)
                        except Exception as rec_exc:
                            self.log.warning("[v6.37 第 2 段模擬器自救] 異常：%s", rec_exc)
                        return False
                else:
                    self._frozen_recover_frame = cur_f.copy()
                    self._frozen_recover_streak = 1
                    self._frozen_recover_since_mono = now_m
            elif cur_f is not None and cur_f.size > 0:
                self._frozen_recover_frame = cur_f.copy()
                self._frozen_recover_streak = 1
                self._frozen_recover_since_mono = now_m

        return False
