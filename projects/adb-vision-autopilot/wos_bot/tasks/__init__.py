"""模組化任務套件（每個任務獨立一檔，由 config.yaml 開關並設定排程）。

完整涵蓋規格【一、4】全部每日、循環與活動共 13 個獨立任務模組。
"""

from .alliance_help_donate import AllianceHelpDonateTask
from .arena_free import ArenaFreeTask
from .base import TaskModule
from .claim_mail import ClaimMailTask
from .collect_resources import CollectResourcesTask
from .daily_missions import DailyMissionsTask
from .free_recruit import FreeRecruitTask
from .gather_resources import GatherResourcesTask
from .heal_wounded import HealWoundedTask
from .hunt_beasts import HuntBeastsTask
from .red_dot_cleaner import RedDotCleanerTask
from .research_tech import ResearchTechTask
from .snowfield_travel import SnowfieldTravelTask
from .train_troops import TrainTroopsTask
from .upgrade_buildings import UpgradeBuildingsTask
from .world_intel import WorldIntelTask

__all__ = [
    "TaskModule",
    # 每日任務 (daily)
    "CollectResourcesTask",
    "FreeRecruitTask",
    "AllianceHelpDonateTask",
    "ClaimMailTask",
    "DailyMissionsTask",
    "RedDotCleanerTask",
    # 循環任務 (loop)
    "GatherResourcesTask",
    "UpgradeBuildingsTask",
    "ResearchTechTask",
    "TrainTroopsTask",
    "HealWoundedTask",
    # 活動與資源運用任務 (events)
    "WorldIntelTask",
    "SnowfieldTravelTask",
    "HuntBeastsTask",
    "ArenaFreeTask",
]
