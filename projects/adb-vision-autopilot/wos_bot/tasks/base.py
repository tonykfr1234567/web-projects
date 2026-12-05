"""模組化遊戲任務基底類別（一個任務一個獨立檔案，由 config.yaml 控制開關與排程間隔）。"""

from __future__ import annotations

import time
from abc import ABC, abstractmethod
from typing import Any, Optional

from ..config_loader import PROJECT_ROOT
from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation, StepOutcome


class TaskModule(ABC):
    """所有每日／循環／活動任務的共通介面。"""

    task_key: str = "base_task"
    category: str = "daily"  # 'daily' | 'loop' | 'events'
    display_name: str = "未命名任務"
    max_steps_per_run: int = 16
    allow_decide_on_unknown: bool = False

    def __init__(self, config: dict[str, Any]) -> None:
        self.config = config
        cat_cfg = (config.get("tasks") or {}).get(self.category) or {}
        self.task_cfg: dict[str, Any] = cat_cfg.get(self.task_key) or {}
        self.enabled: bool = bool(self.task_cfg.get("enabled", True))
        self.interval_sec: float = float(self.task_cfg.get("interval_min", 30)) * 60.0
        self.last_run_mono: float = 0.0
        self.fsm: Optional[GameStateMachine] = None

    def is_due(self, now_mono: float | None = None) -> bool:
        if not self.enabled:
            return False
        now = time.perf_counter() if now_mono is None else now_mono
        if self.last_run_mono <= 0.0:
            return True
        return (now - self.last_run_mono) >= self.interval_sec

    def on_start(self, fsm: GameStateMachine) -> None:
        """每次排程啟動任務前重置單輪狀態旗標。"""

    def on_step_outcome(self, outcome: StepOutcome) -> None:
        """每步執行完畢後的回呼，供任務根據實際結果畫面更新內部進度。"""

    @abstractmethod
    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        """根據目前辨識出的畫面回傳下一步 ActionPlan；完成時回傳 ActionPlan(kind='done')。"""

    def run(self, fsm: GameStateMachine) -> list[StepOutcome]:
        """透過狀態機逐步執行任務直到回傳 done、達到步數上限或觸發緊急暫停。"""
        self.fsm = fsm
        self.on_start(fsm)
        outcomes: list[StepOutcome] = []
        human_window = float((self.config.get("general") or {}).get("idle_watchdog_sec", 30.0))
        stop_file = PROJECT_ROOT / "logs" / "STOP_PY_BOT"
        for idx in range(self.max_steps_per_run):
            if not fsm.dry_run and stop_file.exists():
                return outcomes
            if not fsm.dry_run and fsm.adb.is_human_operating(window_sec=human_window):
                fsm.log.info("[%s] 偵測到玩家正在手動操作遊戲，立即讓位暫停（待滿 %.0f 秒無人操作自動繼續）", self.task_key, human_window)
                return outcomes
            out = fsm.execute_step(
                task_name=self.task_key,
                decide_fn=lambda obs, i=idx: self.decide(obs, i),
                allow_decide_on_unknown=self.allow_decide_on_unknown,
            )
            self.on_step_outcome(out)
            outcomes.append(out)
            if out.paused_by_alert or out.action_kind == "done" or out.action_kind.startswith("dry_run:"):
                break
        self.last_run_mono = time.perf_counter()
        return outcomes
