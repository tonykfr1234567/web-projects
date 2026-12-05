"""多帳號／多模擬器實例（MEmu Multi-Instance）組裝與生命週期管理。

對應【一、8】：支援逍遙模擬器多開，每個實例擁有獨立的 adb_serial、scrcpy_local_port、日誌與狀態機。
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional

from .adb_client import AdbClient
from .capture import ScrcpyFrameStream
from .config_loader import PROJECT_ROOT, load_config
from .graph_sync import export_graph_to_dir, import_graph_from_dir
from .logging_utils import flush_screenshot_queue, setup_logger
from .notifier import LineNotifier
from .screen_graph import ScreenGraphDB
from .state_machine import GameStateMachine
from .vision.matcher import RoiTemplateMatcher
from .vision.ocr_engine import RoiOcrEngine
from .vision.vlm_client import VlmFallbackClient


@dataclass
class BotInstanceContext:
    name: str
    instance_cfg: dict[str, Any]
    config: dict[str, Any]
    logger: logging.Logger
    adb: AdbClient
    stream: ScrcpyFrameStream
    matcher: RoiTemplateMatcher
    ocr: RoiOcrEngine
    vlm: VlmFallbackClient
    notifier: LineNotifier
    graph_db: ScreenGraphDB
    fsm: GameStateMachine

    def start(self, enforce_resolution: bool = True, wait_first_frame_sec: float = 8.0) -> None:
        """啟動單一模擬器實例：檢查／自動啟動模擬器、檢查／自動修正 720x1280 (DPI 320)，並啟動 scrcpy 高速串流。"""
        connected = self.adb.connect()
        if not connected and not self.fsm.dry_run:
            connected = self.adb.ensure_emulator_running(wait_boot_sec=80.0)
        if not connected:
            raise RuntimeError(f"[{self.name}] 無法連上 ADB 序列埠 {self.adb.serial}")

        target_res = (self.config.get("emulator") or {}).get("target_resolution") or {}
        tw = int(target_res.get("width", 720))
        th = int(target_res.get("height", 1280))
        tdpi = int(target_res.get("dpi", 320))
        auto_fix = bool(target_res.get("auto_fix_on_start", True)) and enforce_resolution

        ok_res, spec = self.adb.ensure_resolution(
            target_w=tw,
            target_h=th,
            target_dpi=tdpi,
            auto_fix=auto_fix,
        )
        if not ok_res and enforce_resolution:
            raise RuntimeError(
                f"[{self.name}] 模擬器解析度為 {spec.width}x{spec.height} (DPI {spec.dpi})，"
                f"不符合目標 {tw}x{th} (DPI {tdpi})，已安全停止執行！"
            )

        # 重要：必須在啟動背景 PyAV (FFmpeg) 視訊解碼執行緒「之前」於主執行緒完成 PaddleOCR C++ 引擎初始化，
        # 避免 Windows DLL Loader Lock (DllMain) 與背景多執行緒解碼發生死鎖！
        self.ocr.warmup()
        self.stream.start(wait_first_frame_sec=wait_first_frame_sec)
        self.adb.start_human_touch_monitor()
        if not self.fsm.dry_run:
            self.fsm.ensure_game_open_and_enter_city(max_wait_sec=65.0)

    def stop(self) -> None:
        """乾淨釋放串流與常駐 ADB 連線，並自動將最新畫面流程圖匯出為逐畫面 JSON。"""
        try:
            export_graph_to_dir(
                graph_db=self.graph_db,
                out_dir=self.graph_db.root / "screen_graph",
                logger=self.logger,
            )
        except Exception as exc:
            self.logger.warning("[%s] 結束時自動匯出畫面流程圖 JSON 失敗：%s", self.name, exc)
        self.stream.stop()
        self.adb.close()
        self.graph_db.close()
        flush_screenshot_queue(timeout=2.0)


def build_instance_contexts(
    config: Optional[dict[str, Any]] = None,
    only_instance: Optional[str] = None,
    dry_run: bool = False,
    shared_ocr: Optional[RoiOcrEngine] = None,
    project_root: Optional[Path] = None,
) -> list[BotInstanceContext]:
    """依 config.yaml 的 instances 清單建立所有啟用中的實例上下文。"""
    root = project_root or PROJECT_ROOT
    cfg = config or load_config()
    emu_cfg = cfg.get("emulator") or {}
    stream_cfg = cfg.get("stream") or {}
    hum_cfg = cfg.get("humanize") or {}
    rec_cfg = cfg.get("recognition") or {}

    ocr_engine = shared_ocr or RoiOcrEngine(blacklist_yaml=root / "blacklist.yaml")
    gen_cfg = cfg.get("general") or {}
    shared_graph_db = ScreenGraphDB(
        db_path=root / "screen_graph.db",
        max_consecutive_failures=int(gen_cfg.get("max_consecutive_failures", 3)),
        project_root=root,
    )
    import_graph_from_dir(
        graph_db=shared_graph_db,
        in_dir=root / "screen_graph",
    )
    contexts: list[BotInstanceContext] = []

    for inst in cfg.get("instances") or []:
        name = str(inst.get("name", "instance_0"))
        if only_instance and name != only_instance:
            continue
        if not only_instance and not inst.get("enabled", False):
            continue

        logger = setup_logger(name)
        adb = AdbClient(
            adb_path=emu_cfg.get("adb_path", ""),
            memuc_path=emu_cfg.get("memuc_path", ""),
            serial=str(inst["adb_serial"]),
            memu_index=int(inst.get("memu_index", 0)),
            offset_px=int(hum_cfg.get("offset_px", 5)),
            delay_min_sec=float(hum_cfg.get("delay_min_sec", 0.3)),
            delay_max_sec=float(hum_cfg.get("delay_max_sec", 1.2)),
            logger=logger,
        )
        res_cfg = emu_cfg.get("target_resolution") or {}
        disp_size = (int(res_cfg.get("width", 720)), int(res_cfg.get("height", 1280)))
        stream = ScrcpyFrameStream(
            adb=adb,
            server_jar=root / str(stream_cfg.get("server_jar", "vendor/scrcpy/scrcpy-server.jar")),
            server_version=str(stream_cfg.get("server_version", "2.7")),
            local_port=int(inst.get("scrcpy_local_port", 27183)),
            max_fps=int(stream_cfg.get("max_fps", 60)),
            bit_rate=int(stream_cfg.get("bit_rate", 8_000_000)),
            repeat_previous_frame_ms=int(stream_cfg.get("repeat_previous_frame_ms", 100)),
            stale_timeout_ms=int(stream_cfg.get("stale_timeout_ms", 500)),
            enable_control=bool(stream_cfg.get("enable_control", True)),
            display_size=disp_size,
            logger=logger,
        )
        adb.attach_fast_input(stream)
        matcher = RoiTemplateMatcher(
            templates_yaml=root / "templates.yaml",
            default_threshold=float(rec_cfg.get("template_threshold", 0.85)),
            project_root=root,
            logger=logger,
        )
        shared_graph_db.bootstrap_from_templates_yaml(matcher)
        vlm = VlmFallbackClient(config=cfg, logger=logger)
        notifier = LineNotifier(config=cfg, instance_name=name, logger=logger)
        fsm = GameStateMachine(
            config=cfg,
            adb=adb,
            stream=stream,
            matcher=matcher,
            ocr=ocr_engine,
            vlm=vlm,
            notifier=notifier,
            instance_name=name,
            dry_run=dry_run,
            graph_db=shared_graph_db,
            logger=logger,
        )

        contexts.append(
            BotInstanceContext(
                name=name,
                instance_cfg=inst,
                config=cfg,
                logger=logger,
                adb=adb,
                stream=stream,
                matcher=matcher,
                ocr=ocr_engine,
                vlm=vlm,
                notifier=notifier,
                graph_db=shared_graph_db,
                fsm=fsm,
            )
        )

    return contexts
