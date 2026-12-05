"""載入並合併 config.yaml 與機密設定檔 config.local.yaml。"""

from __future__ import annotations

import sys
from copy import deepcopy
from pathlib import Path
from typing import Any

import yaml

# 相容一般 Python 原始碼執行與 PyInstaller 打包後之獨立執行檔 (.exe) 目錄定位
if getattr(sys, "frozen", False):
    PROJECT_ROOT = Path(sys.executable).resolve().parent
else:
    PROJECT_ROOT = Path(__file__).resolve().parent.parent


def _deep_merge(base: dict[str, Any], override: dict[str, Any]) -> dict[str, Any]:
    merged = deepcopy(base)
    for key, val in override.items():
        if isinstance(val, dict) and isinstance(merged.get(key), dict):
            merged[key] = _deep_merge(merged[key], val)
        else:
            merged[key] = deepcopy(val)
    return merged


def load_config(
    config_path: Path | None = None,
    local_config_path: Path | None = None,
) -> dict[str, Any]:
    """讀取主設定檔並自動疊加 config.local.yaml（若存在）。"""
    cfg_file = config_path or (PROJECT_ROOT / "config.yaml")
    local_file = local_config_path or (PROJECT_ROOT / "config.local.yaml")

    if not cfg_file.exists():
        raise FileNotFoundError(f"找不到主設定檔：{cfg_file}")

    base_cfg = yaml.safe_load(cfg_file.read_text(encoding="utf-8")) or {}
    if local_file.exists():
        local_cfg = yaml.safe_load(local_file.read_text(encoding="utf-8")) or {}
        return _deep_merge(base_cfg, local_cfg)
    return base_cfg
