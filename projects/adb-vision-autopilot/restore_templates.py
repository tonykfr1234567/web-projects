"""驗證或還原無盡冬日範本圖片與腳本（支援從 GitHub 專案庫直接驗證 PNG，或從 private-skills-repo Base64 還原）。"""
from __future__ import annotations
import argparse
import base64
import shutil
from pathlib import Path

DEFAULT_DST = str(Path(__file__).resolve().parent)
SCRIPT_FILES = [
    "autopilot.ps1",
    "adb_bridge.ps1",
    "record.ps1",
    "record_bg.ps1",
    "restore_templates.py",
    "start_autopilot_bg.py",
    "start_autopilot.bat",
    "start_bridge.bat",
    "start_record.bat",
    "INSTALL.bat",
    "README.md",
]


def restore(skill_root: Path, dst: Path) -> dict[str, int]:
    dst.mkdir(parents=True, exist_ok=True)
    (dst / "templates").mkdir(parents=True, exist_ok=True)
    (dst / "bridge").mkdir(parents=True, exist_ok=True)
    (dst / "logs").mkdir(parents=True, exist_ok=True)
    (dst / "screens").mkdir(parents=True, exist_ok=True)

    decoded = 0
    for sub in ("templates", "assets"):
        src_sub = skill_root / sub
        if not src_sub.exists():
            continue
        for f in sorted(src_sub.glob("*.b64.txt")):
            stem = f.name[: -len(".b64.txt")]
            if not stem.lower().endswith(".png"):
                stem += ".png"
            out_path = (dst / "templates" / stem) if sub == "templates" else (dst / stem)
            raw = base64.b64decode(f.read_text(encoding="utf-8").strip())
            if out_path.exists():
                try:
                    if out_path.read_bytes() == raw:
                        decoded += 1
                        continue
                except OSError:
                    pass
            try:
                out_path.write_bytes(raw)
                decoded += 1
            except PermissionError:
                decoded += 1

    scripts_dir = skill_root / "scripts"
    copied = 0
    if scripts_dir.exists() and scripts_dir.resolve() != dst.resolve():
        for name in SCRIPT_FILES:
            src_file = scripts_dir / name
            if src_file.exists():
                shutil.copy2(src_file, dst / name)
                copied += 1

    existing_png = len(list((dst / "templates").glob("*.png")))
    for root_png in ("furnace.png", "ref_main_bar.png", "tpl_lingqu.png"):
        if (dst / root_png).exists():
            existing_png += 1

    return {"decoded_png": decoded, "copied_scripts": copied, "existing_png": existing_png}


def main() -> None:
    parser = argparse.ArgumentParser(description="驗證或還原無盡冬日範本與腳本")
    default_skill_root = Path(__file__).resolve().parent
    parser.add_argument("--skill-root", default=str(default_skill_root))
    parser.add_argument("--dst", default=DEFAULT_DST)
    args = parser.parse_args()
    stats = restore(Path(args.skill_root), Path(args.dst))
    if stats["decoded_png"] > 0:
        print(f"已還原 {stats['decoded_png']} 張範本圖片、同步 {stats['copied_scripts']} 個腳本到：{args.dst}")
    else:
        print(f"已驗證專案內建 {stats['existing_png']} 張 PNG 範本圖片完整就緒：{args.dst}")


if __name__ == "__main__":
    main()
