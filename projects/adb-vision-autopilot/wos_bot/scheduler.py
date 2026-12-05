"""模組化任務排程器（支援單一實例與逍遙模擬器多開並行排程）。"""

from __future__ import annotations

import ctypes
import ctypes.wintypes as _wt
import os
import threading
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Optional

from .config_loader import PROJECT_ROOT
from .daily_skill_synthesizer import synthesize_daily_best_paths_to_skill
from .explore import ScreenExplorer
from .graph_sync import export_graph_to_dir
from .instance_runner import BotInstanceContext
from .self_auditor import FiveMinuteSelfAuditor
from .state_machine import ActionPlan
from .tasks import (
    AllianceHelpDonateTask,
    ArenaFreeTask,
    ClaimMailTask,
    CollectResourcesTask,
    DailyMissionsTask,
    FreeRecruitTask,
    GatherResourcesTask,
    HealWoundedTask,
    HuntBeastsTask,
    RedDotCleanerTask,
    ResearchTechTask,
    SnowfieldTravelTask,
    TaskModule,
    TrainTroopsTask,
    UpgradeBuildingsTask,
    WorldIntelTask,
)

STOP_SIGNAL_FILE = PROJECT_ROOT / "logs" / "STOP_PY_BOT"


def build_registered_tasks(config: dict[str, Any], only_tasks: Optional[list[str]] = None) -> list[TaskModule]:
    """依優先執行順序建立全部 15 個模組化任務（每日／循環／活動／情報／雪原遊歷）。"""
    all_tasks: list[TaskModule] = [
        # 1. 每日領獎與互助
        CollectResourcesTask(config),
        AllianceHelpDonateTask(config),
        ClaimMailTask(config),
        FreeRecruitTask(config),
        # 2. 城內循環建設與兵力生產（完成後可順帶解完每日任務再領獎）
        HealWoundedTask(config),
        TrainTroopsTask(config),
        ResearchTechTask(config),
        UpgradeBuildingsTask(config),
        # 3. 活動與非鑽石體力／遊歷資源妥善運用
        WorldIntelTask(config),
        SnowfieldTravelTask(config),
        ArenaFreeTask(config),
        HuntBeastsTask(config),
        GatherResourcesTask(config),
        # 4. 每日任務總結領取與通用紅點掃描收尾
        DailyMissionsTask(config),
        RedDotCleanerTask(config),
    ]
    if only_tasks:
        wanted = set(only_tasks)
        return [t for t in all_tasks if t.task_key in wanted]
    return [t for t in all_tasks if t.enabled]


class InstanceTaskScheduler:
    """管理單一 MEmu 模擬器實例的排程迴圈與「每 30 秒檢查是否無人操作 -> 繼續玩、繼續訓練」守護引擎。"""

    # 30 秒無人操作時強制喚醒巡檢與練兵的任務群（搭配 city_cache 忙碌佇列 0 點擊快取，不重開忙碌面板）
    _IDLE_WAKE_TASK_KEYS = frozenset(
        {
            "collect_resources",
            "alliance_help_donate",
            "claim_mail",
            "daily_missions",
            "heal_wounded",
            "train_troops",
            "research_tech",
            "upgrade_buildings",
            "world_intel",
            "snowfield_travel",
            "red_dot_cleaner",
        }
    )

    # 用於空檔自我訓練驗證 screen_graph 導航權重的安全無付費目標畫面輪替清單
    _SAFE_TRAIN_GOALS = (
        "alliance_menu",
        "heroes_screen",
        "mail_screen",
        "daily_missions_screen",
    )

    def __init__(
        self,
        ctx: BotInstanceContext,
        only_tasks: Optional[list[str]] = None,
        stop_file: Optional[Path] = None,
    ) -> None:
        self.ctx = ctx
        self.tasks = build_registered_tasks(ctx.config, only_tasks=only_tasks)
        self.stop_file = stop_file or STOP_SIGNAL_FILE
        self._stop_event = threading.Event()
        gen_cfg = ctx.config.get("general") or {}
        self.idle_watchdog_sec: float = float(gen_cfg.get("idle_watchdog_sec", 30.0))
        self.ui_activity_diff_threshold: float = float(gen_cfg.get("ui_activity_diff_threshold", 4.5))
        self.auto_train_graph: bool = bool(gen_cfg.get("auto_train_graph", True))
        self._train_round_idx: int = 0
        self.auditor = FiveMinuteSelfAuditor(root_dir=ctx.graph_db.root, logger=ctx.logger)
        self._last_synthesized_day: str = ""
        # 專供自我訓練使用的安全探索器（掃描範圍避開頂部鑽石禮包列、右側儲值活動欄與底部商城／聊天區）
        self._safe_trainer = ScreenExplorer(
            enabled=True,
            graph_db=ctx.graph_db,
            ocr=ctx.ocr,
            scan_roi=(32, 165, 450, 880),
            dedup_radius_px=40.0,
            logger=ctx.logger,
        )

    def stop(self) -> None:
        self._stop_event.set()

    def should_stop(self) -> bool:
        if self._stop_event.is_set() or self.stop_file.exists():
            return True
        if self.ctx.fsm.paused_due_to_alert:
            # 只有「其他裝置登入」才永久停機；一般瞬斷交由 30 秒守護自動恢復
            if any(k in self.ctx.fsm.pause_reason for k in ("其他裝置", "其他设备")):
                return True
        return False

    def force_wake_patrol_tasks(self) -> None:
        """重置巡檢與練兵任務排程計時，使排程器立即掃描主城氣泡、聯盟互助、紅點、傷兵與三兵營訓練。"""
        for task in self.tasks:
            if task.enabled and task.task_key in self._IDLE_WAKE_TASK_KEYS:
                task.last_run_mono = 0.0

    def run_once(self) -> dict[str, list[dict[str, Any]]]:
        """依序執行所有到期（或指定）任務一輪，若偵測到真人操作立即讓位。"""
        summary: dict[str, list[dict[str, Any]]] = {}
        for task in self.tasks:
            if self.should_stop():
                break
            if not self.ctx.fsm.dry_run and self.ctx.adb.is_human_operating(window_sec=self.idle_watchdog_sec):
                self.ctx.logger.info(
                    "[真人操作讓位] 偵測到玩家在最近 %.0f 秒內手動操作遊戲，暫停任務排程不搶手",
                    self.idle_watchdog_sec,
                )
                break
            if not task.is_due():
                continue
            self.ctx.logger.info("=== 開始執行任務：%s (%s) ===", task.display_name, task.task_key)
            outcomes = task.run(self.ctx.fsm)
            summary[task.task_key] = [
                {
                    "success": o.success,
                    "screen_before": o.screen_before,
                    "screen_after": o.screen_after,
                    "action_kind": o.action_kind,
                    "detail": o.detail,
                    "op_elapsed_ms": round(o.op_elapsed_ms, 2),
                    "human_delay_ms": round(o.human_delay_ms, 2),
                    "screenshot": str(o.screenshot_path) if o.screenshot_path else "",
                }
                for o in outcomes
            ]
            self.auditor.record_task_outcomes(task.task_key, summary[task.task_key])
            # 每項任務結束後若不在主城且無人手動操作，自動紀錄未知介面指紋並安全返回主城收尾
            if (
                not self.ctx.fsm.dry_run
                and not self.ctx.fsm.paused_due_to_alert
                and not self.ctx.adb.is_human_operating(window_sec=self.idle_watchdog_sec)
            ):
                obs_end = self.ctx.fsm.observe_screen(allow_vlm=False, hint_screens=["main_city"])
                if obs_end.screen_id == "unknown":
                    self.auditor.record_unknown_ui_design(obs_end.snapshot.frame, self.ctx.ocr, task_hint=task.task_key)
                if obs_end.screen_id != "main_city":
                    self.ctx.fsm.recover_to_main_city(max_attempts=5)
                # 每項任務回主城時即檢查 5 分鐘合規自檢是否到期，確保嚴格 <= 300 秒準時稽核！
                if self.auditor.is_due():
                    try:
                        self.auditor.run_audit(self.ctx.fsm)
                    except Exception as exc:
                        self.ctx.logger.warning("[5分鐘合規自檢] 執行異常（非致命）：%s", exc)
        # 若剛跑完一輪且已屆 5 分鐘合規自檢視窗，立即執行一次規則稽核
        if not self.ctx.fsm.dry_run and self.auditor.is_due():
            try:
                self.auditor.run_audit(self.ctx.fsm)
            except Exception as exc:
                self.ctx.logger.warning("[5分鐘合規自檢] 執行異常（非致命）：%s", exc)
        return summary

    def _run_self_training_cycle(self) -> None:
        """無人操作空檔執行 1 輪安全畫面流程圖（screen_graph）自我訓練與匯出，持續強化導航成功率與新按鈕認知。"""
        if not self.auto_train_graph or self.ctx.fsm.dry_run or self.should_stop():
            return
        if self.ctx.adb.is_human_operating(window_sec=self.idle_watchdog_sec):
            return

        goal_screen = self._SAFE_TRAIN_GOALS[self._train_round_idx % len(self._SAFE_TRAIN_GOALS)]
        self._train_round_idx += 1

        try:
            obs = self.ctx.fsm.observe_screen(allow_vlm=False)
            if obs.screen_id != "main_city":
                self.ctx.fsm.recover_to_main_city(max_attempts=4)
                obs = self.ctx.fsm.observe_screen(allow_vlm=False)
            if obs.screen_id != "main_city":
                return

            out = self.ctx.fsm.execute_graph_step(
                task_name="self_train_graph",
                goal_screen=goal_screen,
                fallback_decide_fn=lambda _o: ActionPlan(kind="done", reason="尚無已知導航路徑"),
            )
            if out.success and out.screen_after == goal_screen and not self.ctx.adb.is_human_operating(self.idle_watchdog_sec):
                sub_obs = self.ctx.fsm.observe_screen(allow_vlm=False)
                exp_plan = self._safe_trainer.choose_explore_plan(sub_obs.screen_id, sub_obs.snapshot.frame)
                if exp_plan is not None and exp_plan.kind == "tap_xy":
                    self.ctx.fsm.execute_step(
                        task_name="self_train_explore",
                        decide_fn=lambda _o, p=exp_plan: p,
                    )
                self.ctx.fsm.recover_to_main_city(max_attempts=4)
            elif out.screen_after != "main_city" and not self.ctx.adb.is_human_operating(self.idle_watchdog_sec):
                # v6.19 防髒畫面外洩：即使自我訓練步驟未成功抵達目標畫面，只要離開主城一律立即回城，避免下個任務 (collect_resources) 開場撞上 unknown/chief_profile
                self.ctx.fsm.recover_to_main_city(max_attempts=4)

            export_graph_to_dir(
                graph_db=self.ctx.graph_db,
                out_dir=self.ctx.graph_db.root / "screen_graph",
                logger=self.ctx.logger,
            )
            self.ctx.logger.info(
                "[自我訓練完成] 已完成目標畫面 %s 導航權重驗證與流程圖訓練匯出（第 %d 輪）",
                goal_screen,
                self._train_round_idx,
            )
        except Exception as exc:
            self.ctx.logger.warning("[自我訓練] 執行安全訓練步驟時發生非致命例外：%s", exc)
            try:
                self.ctx.fsm.recover_to_main_city(max_attempts=4)
            except Exception:
                pass

    def _maybe_run_daily_skill_synthesis(self) -> None:
        """每天自動綜合全天實機最佳路徑寫入本機 Skill 與 Google 雲端硬碟備份（絕不推送 GitHub）。"""
        now_dt = datetime.now()
        today_str = now_dt.strftime("%Y-%m-%d")
        # 每日 23:50 後或跨日首次尚未合成時執行一次
        should_run = (now_dt.hour == 23 and now_dt.minute >= 50 and self._last_synthesized_day != today_str) or (
            bool(self._last_synthesized_day) and self._last_synthesized_day != today_str
        )
        if not should_run:
            return
        target_day = self._last_synthesized_day if (self._last_synthesized_day and self._last_synthesized_day != today_str) else today_str
        try:
            res = synthesize_daily_best_paths_to_skill(self.ctx.graph_db.root, target_date=target_day)
            self._last_synthesized_day = today_str
            self.ctx.logger.info(
                "[每日技能最佳路徑蒸餾完成] 日期=%s，合規均分=%.1f，更新檔案=%d 個",
                res.get("date"),
                float(res.get("avg_compliance_score", 100.0)),
                len(res.get("updated_files") or []),
            )
        except Exception as exc:
            self.ctx.logger.warning("[每日技能蒸餾] 寫入 Skill 時發生非致命例外：%s", exc)

    def _check_private_commit_over_limit(self, limit_mb: float = 1550.0) -> bool:
        """v6.31/v6.49 24/7 長跑三段式動態記憶體保險絲（對齊 PaddleOCR 熱機常態 ~1,220 MB，杜絕 85 秒重啟抖動同時維持 0 OOM）：
        - 常態（Commit < 95.0% 且剩餘分頁 > 2.5 GB）：上限 1,550 MB（須運行滿 300s，除非超 1,800 MB）
        - 高壓（Commit >= 95.0% 或剩餘分頁 <= 2.5 GB）：收緊至 1,350 MB（須運行滿 180s，除非超 1,650 MB）
        - 臨界（Commit >= 97.0% 或剩餘分頁 <= 1.5 GB）：緊急收緊至 1,050 MB（立即安全回收防 OOM）
        """
        if os.name != "nt":
            return False
        try:
            class _PMC_EX(ctypes.Structure):
                _fields_ = [
                    ("cb", _wt.DWORD),
                    ("PageFaultCount", _wt.DWORD),
                    ("PeakWorkingSetSize", ctypes.c_size_t),
                    ("WorkingSetSize", ctypes.c_size_t),
                    ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                    ("PagefileUsage", ctypes.c_size_t),
                    ("PeakPagefileUsage", ctypes.c_size_t),
                    ("PrivateUsage", ctypes.c_size_t),
                ]

            class _MEMSTAT_EX(ctypes.Structure):
                _fields_ = [
                    ("dwLength", _wt.DWORD),
                    ("dwMemoryLoad", _wt.DWORD),
                    ("ullTotalPhys", ctypes.c_uint64),
                    ("ullAvailPhys", ctypes.c_uint64),
                    ("ullTotalPageFile", ctypes.c_uint64),
                    ("ullAvailPageFile", ctypes.c_uint64),
                    ("ullTotalVirtual", ctypes.c_uint64),
                    ("ullAvailVirtual", ctypes.c_uint64),
                    ("ullAvailExtendedVirtual", ctypes.c_uint64),
                ]

            k32 = ctypes.windll.kernel32
            k32.GetCurrentProcess.restype = ctypes.c_void_p
            eff_limit_mb = min(float(limit_mb), 1550.0)
            hard_limit_mb = 1800.0
            min_uptime_sec = 300.0
            sys_commit_pct = 0.0
            msx = _MEMSTAT_EX()
            msx.dwLength = ctypes.sizeof(msx)
            if k32.GlobalMemoryStatusEx(ctypes.byref(msx)) and msx.ullTotalPageFile > 0:
                avail_gb = msx.ullAvailPageFile / 1073741824.0
                sys_commit_pct = 100.0 * (msx.ullTotalPageFile - msx.ullAvailPageFile) / float(msx.ullTotalPageFile)
                if sys_commit_pct >= 97.0 or avail_gb <= 1.5:
                    eff_limit_mb = min(eff_limit_mb, 1050.0)
                    hard_limit_mb = 1050.0
                    min_uptime_sec = 0.0
                elif sys_commit_pct >= 95.0 or avail_gb <= 2.5:
                    eff_limit_mb = min(eff_limit_mb, 1350.0)
                    hard_limit_mb = 1650.0
                    min_uptime_sec = 180.0

            psapi = ctypes.windll.psapi
            psapi.GetProcessMemoryInfo.argtypes = [ctypes.c_void_p, ctypes.POINTER(_PMC_EX), _wt.DWORD]
            pmc = _PMC_EX()
            pmc.cb = ctypes.sizeof(pmc)
            if psapi.GetProcessMemoryInfo(k32.GetCurrentProcess(), ctypes.byref(pmc), pmc.cb):
                priv_mb = pmc.PrivateUsage / 1048576.0
                uptime_sec = time.perf_counter() - getattr(self, "_started_mono", 0.0)
                if priv_mb >= hard_limit_mb or (priv_mb >= eff_limit_mb and uptime_sec >= min_uptime_sec):
                    self.ctx.logger.warning(
                        "[v6.49 動態記憶體瘦身回收] 目前私有提交記憶體 %.1f MB 已達上限 (%.0f MB，全機 Commit=%.1f%%，運行 %.0fs)，於主城安全退出交由 30 秒守護靜默重啟回歸 ~380 MB！",
                        priv_mb,
                        eff_limit_mb,
                        sys_commit_pct,
                        uptime_sec,
                    )
                    self.stop()
                    return True
        except Exception:
            pass
        return False

    @staticmethod
    def _is_fatal_engine_error(exc: Exception) -> bool:
        err_low = str(exc).lower()
        return any(
            tok in err_low
            for tok in (
                "could not create a primitive",
                "cannot allocate memory",
                "unable to allocate",
                "alloc.cpp",
                "bad_alloc",
                "outofmemory",
                "out of memory",
                "winerror 1455",
                "分頁檔太小",
            )
        )

    def run_forever(self, idle_poll_sec: float = 1.5) -> None:
        """背景常駐循環排程：每 30 秒檢查無人操作自動接手、每 5 分鐘規則合規自檢、每日自動寫入最佳路徑至 Skill。"""
        self.ctx.logger.info(
            "排程器已啟動（實例=%s，無人操作自動接手秒數=%.0fs，自我訓練=%s，每5分合規稽核=啟用，啟用任務=%s）",
            self.ctx.name,
            self.idle_watchdog_sec,
            self.auto_train_graph,
            [t.task_key for t in self.tasks],
        )
        self._started_mono = time.perf_counter()
        last_watch_frame = None
        last_check_mono = time.perf_counter()
        human_yield_logged = False
        consec_adb_err = 0

        while not self.should_stop():
            if not self.ctx.fsm.paused_due_to_alert and not self.ctx.adb.is_human_operating(self.idle_watchdog_sec):
                human_yield_logged = False
                try:
                    executed = self.run_once()
                    consec_adb_err = 0
                    if executed:
                        last_check_mono = time.perf_counter()
                except Exception as exc:
                    consec_adb_err += 1
                    is_fatal_engine = self._is_fatal_engine_error(exc)
                    if is_fatal_engine or consec_adb_err >= 5 or self._check_private_commit_over_limit(limit_mb=1550.0):
                        self.ctx.logger.warning(
                            "[v6.35 致命引擎／連錯自動重生] 偵測到不可恢復之底層異常或連續失敗 %d 次 (%s)，立即乾淨結束交由 30 秒守護靜默重生！",
                            consec_adb_err,
                            exc,
                        )
                        self.stop()
                        break
                    wait_s = min(30.0, 5.0 * consec_adb_err)
                    self.ctx.logger.warning(
                        "[排程韌性自救] 單輪執行發生暫時性連線／逾時異常（第 %d 次，等待 %.0fs 後重連續跑）：%s",
                        consec_adb_err,
                        wait_s,
                        exc,
                    )
                    time.sleep(wait_s)
                    try:
                        if not self.ctx.adb.connect(timeout_sec=10.0):
                            self.ctx.adb.ensure_emulator_running(wait_boot_sec=45.0)
                        self.ctx.stream.restart(wait_first_frame_sec=8.0)
                    except Exception as rec_exc:
                        self.ctx.logger.warning("[排程韌性自救] 重連 ADB／scrcpy 串流失敗：%s", rec_exc)
                    continue

            # 每 5 分鐘規則合規自檢 ＋ 每日最佳路徑自動寫入 Skill ＋ v6.49 主城動態記憶體上限防禦回收
            if not self.ctx.fsm.dry_run and not self.ctx.adb.is_human_operating(self.idle_watchdog_sec):
                if self.auditor.is_due():
                    try:
                        self.auditor.run_audit(self.ctx.fsm)
                    except Exception as exc:
                        self.ctx.logger.warning("[5分鐘合規自檢] 執行異常（非致命）：%s", exc)
                self._maybe_run_daily_skill_synthesis()
                if self._check_private_commit_over_limit(limit_mb=1550.0):
                    break

            slept = 0.0
            while slept < idle_poll_sec and not self.should_stop():
                time.sleep(0.5)
                slept += 0.5

            if self.should_stop():
                break

            now = time.perf_counter()

            # 1) 檢查是否有真人正在手動操作模擬器（透過 getevent 真實觸控事件判斷）
            if self.ctx.adb.is_human_operating(window_sec=self.idle_watchdog_sec):
                rem = max(0.0, self.idle_watchdog_sec - self.ctx.adb.seconds_since_human_touch())
                if not human_yield_logged:
                    self.ctx.logger.info(
                        "[真人操作讓位] 偵測到玩家手動觸控遊戲，自動讓位不搶手（待無操作滿 %.0f 秒後自動繼續玩與訓練）",
                        rem,
                    )
                    human_yield_logged = True
                last_check_mono = now
                continue

            # 2) 無人操作期間：即時監看主城懸浮氣泡（看到圖像 1.5 秒內直接秒點，不必乾等 30 秒）
            try:
                snap = self.ctx.stream.get_latest_snapshot(copy=False)
                curr_frame = snap.frame
                if last_watch_frame is not None and (now - self.ctx.fsm.last_action_mono) > 2.5:
                    ui_diff = self.ctx.fsm.compute_ui_activity_diff(last_watch_frame, curr_frame)
                    if ui_diff >= 12.0 and not self.ctx.adb.is_human_operating(3.0):
                        pass
                last_watch_frame = curr_frame

                if not self.ctx.fsm.paused_due_to_alert:
                    scr = self.ctx.matcher.identify_screen(curr_frame)
                    if scr.screen_id == "main_city":
                        bubble = self.ctx.fsm.city_cache.detect_city_bubble(curr_frame, self.ctx.matcher)
                        if bubble is not None:
                            self.ctx.logger.info(
                                "[主城即時秒點] 偵測到懸浮氣泡 %s 位於 %s，立即喚醒點擊！",
                                bubble.label,
                                bubble.center,
                            )
                            for t in self.tasks:
                                if t.task_key in ("collect_resources", "heal_wounded", "train_troops"):
                                    t.last_run_mono = 0.0
                            continue
                    elif scr.screen_id == "unknown":
                        fg_pkg = self.ctx.adb.get_foreground_package()
                        if fg_pkg and fg_pkg != self.ctx.fsm.game_package:
                            self.ctx.logger.warning(
                                "[遊戲關閉即時自救] 偵測到模擬器前景為 %s（《無盡冬日》已關閉），立即自動重新打開遊戲！",
                                fg_pkg,
                            )
                            if self.ctx.fsm.ensure_game_open_and_enter_city(max_wait_sec=65.0):
                                self.force_wake_patrol_tasks()
                                last_check_mono = time.perf_counter()
                                continue
            except Exception as exc:
                self.ctx.logger.warning("[畫面監測] 擷取即時畫面異常（將於 30 秒自我檢查時自動重連）：%s", exc)

            # 3) 每 30 秒自我檢查：確認無人操作 -> 繼續玩、繼續練兵、繼續自我訓練！
            elapsed_since_check = now - max(last_check_mono, self.ctx.fsm.last_action_mono)
            if self.idle_watchdog_sec > 0 and elapsed_since_check >= self.idle_watchdog_sec:
                human_idle = self.ctx.adb.seconds_since_human_touch()
                self.ctx.logger.info(
                    "[30秒無人操作自我檢查] 遊戲已連續 %.1f 秒無人手動操作（距上次巡檢 %.1f 秒），立即繼續玩、繼續訓練！",
                    min(human_idle, 9999.0),
                    elapsed_since_check,
                )
                try:
                    if self.ctx.fsm.resume_after_idle():
                        self.force_wake_patrol_tasks()
                        self.run_once()
                        self._run_self_training_cycle()
                except Exception as exc:
                    if self._is_fatal_engine_error(exc) or self._check_private_commit_over_limit(limit_mb=1350.0):
                        self.ctx.logger.warning(
                            "[v6.41 30秒巡檢致命引擎重生] 偵測到底層記憶體／引擎損毀 (%s)，立即優雅結束交由守護靜默重生！",
                            exc,
                        )
                        self.stop()
                        break
                    self.ctx.logger.warning("[30秒巡檢] 執行異常（自動待命續跑）：%s", exc)
                last_check_mono = time.perf_counter()
                last_watch_frame = None

        self.ctx.logger.info("排程器已安全停止（實例=%s）", self.ctx.name)
