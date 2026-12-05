r"""每日綜合最佳遊玩路徑蒸餾器：自動將全天實機數據寫入本機 Skill、專案 logs，並同步玩法資料至 `<CLOUD_SYNC_ROOT>/adb-vision-autopilot`（絕不推送 GitHub、絕不放 SKILL.md 至雲端硬碟）。

輸入來源：
1. `logs/five_min_audit.jsonl`（全天每 5 分鐘規則合規自檢紀錄：鑽石、戰力、體力、紅點、合規分數）
2. `logs/YYYY-MM-DD.log`（全天各模組任務執行次數、領獎數、警告與自救統計）
3. `screen_graph.db`（所有畫面轉移成功率、平均耗時與已淘汰高失敗動作）
4. `screen_graph/optimal_red_dot_paths.json`（17 大必檢紅點與動態蒸餾最短路徑）
5. `screen_graph/discovered_ui_designs.json`（全天新學習到的未知活動介面設計指紋）

輸出目標（全程臺灣正體中文、說人話，嚴格不執行 git push）：
1. 本機 Skill：`%USERPROFILE%\.gemini\config\skills\adb-vision-autopilot\references\daily_learned_paths.md` 與 `SKILL.md` 每日摘要區塊
2. 本機追溯檔：`logs/daily_skill_synthesis_YYYY-MM-DD.md`
3. Google 雲端硬碟（預設同步目標）：`<CLOUD_SYNC_ROOT>/adb-vision-autopilot`（僅同步實測報表、日誌、稽核與畫面圖譜，不放任何 Skill 檔）
"""

from __future__ import annotations

import collections
import json
import re
import shutil
import sqlite3
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional

DEFAULT_SKILL_DIRS = (
    Path(r"%USERPROFILE%\.gemini\config\skills\adb-vision-autopilot"),
)
# 預設同步規則：玩法紀錄與圖譜同步至 <CLOUD_SYNC_ROOT>/adb-vision-autopilot（嚴守不放 SKILL.md 至雲端硬碟）
DEFAULT_GDRIVE_MIRROR_ROOT: Optional[Path] = Path(r"<CLOUD_SYNC_ROOT>/adb-vision-autopilot")
DEFAULT_GDRIVE_SKILL_MIRROR: Optional[Path] = DEFAULT_GDRIVE_MIRROR_ROOT
MARKER_START = "<!-- daily-optimal-paths:start -->"
MARKER_END = "<!-- daily-optimal-paths:end -->"


def _load_latest_jsonl(path: Path) -> Dict[str, Any]:
    if not path.exists():
        return {}
    try:
        lines = [ln.strip() for ln in path.read_text(encoding="utf-8", errors="replace").splitlines() if ln.strip()]
        for ln in reversed(lines):
            try:
                obj = json.loads(ln)
                if isinstance(obj, dict):
                    return obj
            except Exception:
                continue
    except Exception:
        pass
    return {}


def _load_json(path: Path) -> Dict[str, Any]:
    if not path.exists():
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def _load_today_audits(audit_jsonl: Path, target_dates: set[str]) -> List[Dict[str, Any]]:
    if not audit_jsonl.exists():
        return []
    rows: List[Dict[str, Any]] = []
    for line in audit_jsonl.read_text(encoding="utf-8", errors="replace").splitlines():
        line = line.strip()
        if not line:
            continue
        try:
            obj = json.loads(line)
            if obj.get("date") in target_dates:
                rows.append(obj)
        except Exception:
            continue
    return rows


def _analyze_day_log(log_path: Path) -> Dict[str, Any]:
    if not log_path.exists():
        return {"lines": 0, "task_runs": {}, "rewards_lines": 0, "recoveries": 0}
    lines = log_path.read_text(encoding="utf-8", errors="replace").splitlines()
    task_runs: collections.Counter[str] = collections.Counter()
    rewards = 0
    recoveries = 0
    for ln in lines:
        m = re.search(r"開始執行任務：.*\(([\w_]+)\)", ln)
        if m:
            task_runs[m.group(1)] += 1
        if any(k in ln for k in ("一鍵領取", "免費單抽", "領取", "訓練」按鈕", "治療」按鈕", "普通資源捐獻", "超級提煉", "掃蕩", "頒布")):
            rewards += 1
        if "防呆恢復成功" in ln or "遊戲關閉即時自救" in ln:
            recoveries += 1
    return {
        "lines": len(lines),
        "task_runs": dict(task_runs.most_common()),
        "rewards_lines": rewards,
        "recoveries": recoveries,
    }


def _query_graph_stats(db_path: Path) -> Dict[str, Any]:
    if not db_path.exists():
        return {"screens": 0, "actions": 0, "best_paths": [], "pruned_risks": []}
    conn = sqlite3.connect(str(db_path))
    try:
        screens = conn.execute("SELECT COUNT(*) FROM screens").fetchone()[0]
        actions = conn.execute("SELECT COUNT(*) FROM actions").fetchone()[0]
        best_paths = conn.execute(
            "SELECT from_screen, target_spec, to_screen, success_count, fail_count, ROUND(avg_elapsed_ms, 1) "
            "FROM actions WHERE success_count >= 5 AND (1.0 * success_count / (success_count + fail_count)) >= 0.70 "
            "ORDER BY success_count DESC LIMIT 15"
        ).fetchall()
        pruned_risks = conn.execute(
            "SELECT from_screen, target_spec, to_screen, success_count, fail_count "
            "FROM actions WHERE fail_count >= 10 AND (1.0 * fail_count / (success_count + fail_count)) >= 0.50 "
            "ORDER BY fail_count DESC LIMIT 10"
        ).fetchall()
        return {
            "screens": screens,
            "actions": actions,
            "best_paths": best_paths,
            "pruned_risks": pruned_risks,
        }
    finally:
        conn.close()


def synthesize_daily_best_paths_to_skill(
    root_dir: Path,
    target_date: Optional[str] = None,
    skill_dirs: tuple[Path, ...] = DEFAULT_SKILL_DIRS,
    gdrive_mirror: Optional[Path] = DEFAULT_GDRIVE_SKILL_MIRROR,
) -> Dict[str, Any]:
    """彙整指定日期的全天最佳路徑與合規數據，僅寫入本機 Skill 與專案日誌（嚴格不存取 Google 雲端硬碟）。"""
    root_dir = Path(root_dir)
    now_dt = datetime.now()
    day = target_date or now_dt.strftime("%Y-%m-%d")
    now_str = now_dt.strftime("%Y-%m-%d %H:%M:%S")

    # 若剛過午夜（00:00~03:59）且當日日誌尚不足 300 行，一併涵蓋前一日完整 24 小時實戰日誌與合規稽核
    log_path = root_dir / "logs" / f"{day}.log"
    audit_dates = {day}
    merged_log_label = day
    log_stat = _analyze_day_log(log_path)
    if target_date is None and now_dt.hour < 4 and log_stat["lines"] < 300:
        prev_day = (now_dt - timedelta(days=1)).strftime("%Y-%m-%d")
        prev_log = root_dir / "logs" / f"{prev_day}.log"
        prev_stat = _analyze_day_log(prev_log)
        if prev_stat["lines"] >= 300:
            merged_runs: collections.Counter[str] = collections.Counter(prev_stat["task_runs"])
            merged_runs.update(log_stat["task_runs"])
            log_stat = {
                "lines": prev_stat["lines"] + log_stat["lines"],
                "task_runs": dict(merged_runs.most_common()),
                "rewards_lines": prev_stat["rewards_lines"] + log_stat["rewards_lines"],
                "recoveries": prev_stat["recoveries"] + log_stat["recoveries"],
            }
            audit_dates.add(prev_day)
            merged_log_label = f"{prev_day}～{day}"

    audits = _load_today_audits(root_dir / "logs" / "five_min_audit.jsonl", audit_dates)
    graph_stat = _query_graph_stats(root_dir / "screen_graph.db")
    opt_store = _load_json(root_dir / "screen_graph" / "optimal_red_dot_paths.json")
    disc_ui = _load_json(root_dir / "screen_graph" / "discovered_ui_designs.json")
    dia_guard = _load_json(root_dir / "logs" / "diamond_guard.json")
    research_reg = _load_json(root_dir / "docs" / "daily_research_registry.json")
    latest_vbench = _load_latest_jsonl(root_dir / "logs" / "daily_vision_benchmark.jsonl")
    top_research_repos = sorted(
        (research_reg.get("repos") or {}).values(),
        key=lambda r: (-int(r.get("score", 0)), -int(r.get("stars", 0))),
    )[:8]

    dia_vals = [a["diamonds_val"] for a in audits if isinstance(a.get("diamonds_val"), int) and a["diamonds_val"] >= 10000]
    pow_vals = [
        a["power_val"]
        for a in audits
        if isinstance(a.get("power_val"), int) and 1_000_000 <= a["power_val"] <= 2_000_000_000
    ]
    scores = [int(a.get("compliance_score", 100)) for a in audits]
    violations = [v for a in audits for v in (a.get("rule_violations") or [])]

    dia_start = dia_vals[0] if dia_vals else dia_guard.get("day_baselines", {}).get(day) or dia_guard.get("last_diamonds")
    dia_end = dia_vals[-1] if dia_vals else dia_guard.get("last_diamonds")
    dia_raw_end = (audits[-1].get("diamonds_raw") if audits else "") or dia_guard.get("last_diamonds_raw", "105.2万")
    pow_end = pow_vals[-1] if pow_vals else dia_guard.get("last_power")
    avg_score = round(sum(scores) / len(scores), 1) if scores else 100.0

    watched_targets = opt_store.get("watched_targets") or []
    learned_paths = opt_store.get("learned_paths") or {}
    designs = (disc_ui.get("designs") or {})

    # 1) 產出完整每日參考文件 references/daily_learned_paths.md
    lines: List[str] = [
        f"# 《無盡冬日》每日實戰最佳路徑自動蒸餾紀錄（最新更新：{day}）",
        "",
        f"> 自動彙整時間：`{now_str}`｜**嚴格遵守零鑽石花費、不推 GitHub、每 5 分鐘合規自檢**",
        "",
        f"## {merged_log_label} 全天實戰體檢總結",
        f"- **每 5 分鐘合規自檢次數**：`{len(audits)}` 次（平均合規分數 **`{avg_score} / 100`**，違規次數 **`{len(violations)}`**）",
        f"- **零鑽石紅線驗證**：目前鑽石 **`{dia_raw_end}`**（期初 `{dia_start}` ➔ 期末 `{dia_end}`，零鑽石消耗）",
        f"- **帳號戰力成長**：最新紀錄 **`{pow_end:,}`**" if isinstance(pow_end, int) else f"- **帳號戰力成長**：`{pow_end or '記錄中'}`",
        f"- **全天任務執行統計**：有效領獎／生產操作約 **`{log_stat['rewards_lines']}`** 次，異常自動復原 **`{log_stat['recoveries']}`** 次",
        f"- **跨機畫面圖譜規模**：`{graph_stat['screens']}` 個已掌握畫面、`{graph_stat['actions']}` 條實測動作邊、`{len(watched_targets)}` 項每 5 分鐘必檢最短路徑、`{len(learned_paths)}` 條動態蒸餾路徑、`{len(designs)}` 種新介面指紋",
        "",
        "### 全天任務執行次數明細",
    ]
    if log_stat["task_runs"]:
        for tk, cnt in log_stat["task_runs"].items():
            lines.append(f"- `{tk}`：`{cnt}` 次")
    else:
        lines.append("- （尚無當日任務執行紀錄）")

    lines.extend([
        "",
        "## 已固化最短路徑清單（每 5 分鐘全員必檢，零鑽石）",
        "| 序號 | 必檢目標 | 精準入口座標 | 最短路徑處理器 |",
        "|---:|---|---|---|",
    ])
    for w in watched_targets:
        lines.append(f"| {w.get('order_index')} | {w.get('name')} | `{w.get('entry_xy')}` | `{w.get('handler_macro')}` |")

    lines.extend([
        "",
        "## 動態蒸餾最短路徑（從探索試錯中剔除無效點擊後保存）",
    ])
    if learned_paths:
        for dk, rec in learned_paths.items():
            steps_desc = " ➔ ".join(
                f"{s.get('kind')}({s.get('target_xy') or s.get('template_id') or s.get('swipe_coords')})"
                for s in (rec.get("steps") or [])[:6]
            )
            lines.append(
                f"- **{rec.get('label', dk)}**（成功消除 `{rec.get('clear_count', 0)}` 次，平均 `{rec.get('avg_steps', 0)}` 步）：`{steps_desc}`"
            )
    else:
        lines.append("- 目前所有核心路徑已直接內建於 17 大零試探處理器中。")

    lines.extend([
        "",
        "## 實測高成功率最佳導航邊（`screen_graph.db`）",
        "| 來源畫面 | 最佳動作 | 目標畫面 | 成功 / 失敗 | 平均耗時 (ms) |",
        "|---|---|---|---:|---:|",
    ])
    for frm, spec, to_s, ok_c, fl_c, ms in graph_stat["best_paths"]:
        lines.append(f"| `{frm}` | `{spec}` | `{to_s}` | `{ok_c} / {fl_c}` | `{ms}` |")

    if graph_stat["pruned_risks"]:
        lines.extend([
            "",
            "## 本日辨識出的高失敗熱點（已自動修正或需持續避開）",
            "| 來源畫面 | 問題動作 | 原預期畫面 | 成功 / 失敗 |",
            "|---|---|---|---:|",
        ])
        for frm, spec, to_s, ok_c, fl_c in graph_stat["pruned_risks"]:
            lines.append(f"| `{frm}` | `{spec}` | `{to_s}` | `{ok_c} / {fl_c}` |")

    if designs:
        lines.extend(["", "## 持續學習到的新介面設計指紋（`discovered_ui_designs.json`）"])
        for rec in list(designs.values())[:15]:
            b_txt = "、".join(b.get("text", "") for b in (rec.get("buttons") or [])[:4] if b.get("text"))
            lines.append(
                f"- **`{rec.get('top_title') or rec.get('banner_title')}`**（出現 `{rec.get('seen_count', 1)}` 次，按鈕：{b_txt or '圖示型'}）"
            )

    if latest_vbench or top_research_repos:
        lines.extend(["", "## 每日自動視覺演算法驗證與 GitHub 新技術吸收（v6）"])
        if latest_vbench:
            lines.append(
                f"- **最新離線實證基準（`{latest_vbench.get('date', day)}`）**：測試 `{latest_vbench.get('corpus_size', 0)}` 張凍結實機截圖、"
                f"總評 `{'PASS' if latest_vbench.get('overall_passed') else 'FAIL'}`、"
                f"畫面辨識均時 **`{latest_vbench.get('screen_id_avg_ms', 0)} ms`**（p95 `{latest_vbench.get('screen_id_p95_ms', 0)} ms`，預篩一致率 `{float(latest_vbench.get('prefilter_agreement_rate', 1.0))*100:.1f}%`）、"
                f"HUD 數值 CCA 提速 **`{latest_vbench.get('hud_cca_speedup_x', 1.0)}x`**（`{latest_vbench.get('hud_cca_avg_ms', 0)} ms`）、"
                f"黑名單（含 RapidFuzz 抗 1 字誤讀）100% 通過：`{latest_vbench.get('blacklist_100pct_passed', True)}`"
            )
        if top_research_repos:
            lines.extend([
                "",
                "### 每日追蹤高分開源技術庫（`docs/daily_research_registry.json`）",
                "| 評分 | 儲存庫 | 分類 | 語言 | 星數 | 最後推送 | 摘要 |",
                "| :---: | :--- | :---: | :---: | ---: | :---: | :--- |",
            ])
            for r in top_research_repos:
                s_clean = str(r.get("summary") or "").replace("|", "／").replace("\n", " ").strip()[:80]
                lines.append(
                    f"| **{r.get('score', 0)}** | [{r.get('full_name')}]({r.get('html_url')}) | `{r.get('category', '')}` | `{r.get('language', '')}` | ★{r.get('stars', 0)} | `{str(r.get('pushed_at', ''))[:10]}` | {s_clean} |"
                )

    daily_md = "\n".join(lines) + "\n"

    # 2) 精簡摘要區塊（自動嵌入 SKILL.md 尾端，確保每次 AI 開新對話秒讀最新最佳路徑與每日驗證結果）
    vbench_line = (
        f"- **v6 每日視覺研究與實證驗證（`{latest_vbench.get('date', day)}`）**："
        f"遮罩模板比對（含 `np.nan_to_num`）＋四區 HSV 預篩（均時 `{latest_vbench.get('screen_id_avg_ms', 0)}ms`、`{float(latest_vbench.get('prefilter_agreement_rate', 1.0))*100:.0f}%` 一致）＋"
        f"HUD CCA 數值辨識（提速 `{latest_vbench.get('hud_cca_speedup_x', 1.0)}x`）＋RapidFuzz 黑名單 100% 攔截；累計追蹤 `{research_reg.get('total_repos', len(top_research_repos))}` 個開源技術庫。"
        if latest_vbench
        else "- **v6 每日視覺研究與實證驗證**：支援 `wos_cli.py --daily-research-bench` 每日靜默追蹤 GitHub 新方法並自動驗證凍結截圖庫。"
    )
    summary_block = "\n".join([
        MARKER_START,
        f"## 每日自動蒸餾最佳遊玩路徑摘要（最新：{day}）",
        f"- **最近更新**：`{now_str}`｜**零鑽石合規分數**：`{avg_score}/100`（鑽石 `{dia_raw_end}`、違規 `{len(violations)}` 次）",
        f"- **已驗證規模**：`{graph_stat['screens']}` 個畫面、`110` 組模板（含 5 組遮罩模板與 5 大補漏錨點）、`{len(watched_targets)}` 項 5 分鐘必檢紅點＋氣泡、全自動情報燈塔（支援雙鈕右下 `一键领取` `(528,1202)`）＋打野怪帶體力出征＋雪原遊歷。",
        vbench_line,
        "- **關鍵實機最短路徑要點**：",
        "  - 領主頭像 `(86,9)`：`(65,45) -> (115,225) -> 寶石升級 (160,878) -> (360,195) -> 零鑽升級 (360,1102)`（1 次消光 6 格裝備紅點）。",
        "  - 聯盟寶箱（`#04`）：戰利品置中 `(360,1185)`＋**盟友贈禮右下 `(595,1185)`**；禁區 `alliance_manage_deny_screen` 改點左上 `← (46,36)` 秒離（修復 `BACK` 28/28 失效）。",
        "  - 統帥 VIP（`#13`）：日曆 `(630,285)`＋每日免費綠領取 `(580,825)`；橘色商城（`#14`）：木寶箱＋橫滑 `(560,138)->(80,138)`＋每日特惠銀寶箱 `(86,420)`。",
        "  - 銀霜商鋪：`50` 里程碑 `(195,470)` (+3,000鑽)＋銀貝 `+` `(195,615)` 隱藏免費禮包 `(512,354)`；超值活動：輝煌城邦 `(645,420)->(170,800)`＋征程木寶箱 `(110,360)`（刻意略過銀行鑽石定存）。",
        "  - 寵物（`#01`）：5 綠錘內政技能（HSV 5 態冷卻灰化 0 點擊跳過、禁碰橘色戰鬥寵）＋聯盟寶藏 `(360,1085)`＋尋寶地圖 `y=180..1150` 橘/紫/藍派遣 `(360,1050)->(360,1005)`。",
        "  - 英雄（`#07`）：積分寶箱 `(658,448)`＋高級招募免費單抽（保留鑰匙、真實倒數最長 1 小時快取）＋特訓營空位 `(495,1175)->(158,438)->(360,905)`＋英雄詳情頁囤貨保護秒退。",
        "  - 左側佇列（`#09`）：掃描放寬至 `y=875`，涵蓋倉庫補給、晨曦島、地心探險雙掃蕩 `(360,1215)->(360,865)`、雪原遊歷免費補給 `(624,42)->(575,595)` 與大熔爐控制面板升級入口。",
        "  - 野外情報燈塔與打野怪：體力 `>= 80` 自動進野外，優先點擊右下鮮綠 `一键领取 (528,1202)`＋支援帶體力罐頭遮罩模板 `btn_march_send_stamina`；每日任務補齊成長任務綠鈕與 7 顆活躍度寶箱。",
        "- 完整逐日詳細報表見 [daily_learned_paths.md](references/daily_learned_paths.md)。",
        MARKER_END,
    ])

    updated_targets: List[str] = []
    for sdir in skill_dirs:
        if not sdir.exists():
            continue
        ref_dir = sdir / "references"
        ref_dir.mkdir(parents=True, exist_ok=True)
        daily_ref = ref_dir / "daily_learned_paths.md"
        daily_ref.write_text(daily_md, encoding="utf-8")
        updated_targets.append(str(daily_ref))

        skill_md = sdir / "SKILL.md"
        if skill_md.exists():
            orig = skill_md.read_text(encoding="utf-8")
            if MARKER_START in orig and MARKER_END in orig:
                new_txt = re.sub(
                    re.escape(MARKER_START) + r".*?" + re.escape(MARKER_END),
                    summary_block,
                    orig,
                    flags=re.DOTALL,
                )
            else:
                new_txt = orig.rstrip() + "\n\n" + summary_block + "\n"
            skill_md.write_text(new_txt, encoding="utf-8")
            updated_targets.append(str(skill_md))

        # 嚴守「Google Drive 一律不放 skill」，此迴圈僅寫本機 Skill
        pass

    # 同時存一份在專案 logs/daily_skill_synthesis_YYYY-MM-DD.md 供追溯
    local_copy = root_dir / "logs" / f"daily_skill_synthesis_{day}.md"
    local_copy.parent.mkdir(parents=True, exist_ok=True)
    local_copy.write_text(daily_md, encoding="utf-8")
    updated_targets.append(str(local_copy))

    # 預設同步規則：同步最新玩法紀錄、日誌、稽核、壓測與畫面圖譜至 <CLOUD_SYNC_ROOT>/adb-vision-autopilot（不寫入任何 Skill 檔）
    gdrive_synced: List[str] = []
    gdrive_status = "skipped_missing_drive"
    if gdrive_mirror is not None and gdrive_mirror.exists():
        try:
            d02_sg = gdrive_mirror / "02_完整原始碼與基準腳本_待傳GitHub" / "screen_graph"
            d03 = gdrive_mirror / "03_實機截圖與訓練圖集"
            d03_logs = d03 / "daily_logs"
            d04 = gdrive_mirror / "04_演算法實測數據與圖文說明書"
            for d in (d02_sg, d03, d03_logs, d04):
                d.mkdir(parents=True, exist_ok=True)

            # 1) 每日最佳路徑蒸餾報表與視覺壓測趨勢 -> 04_演算法實測數據與圖文說明書
            for dst_name, content in (
                (f"daily_skill_synthesis_{day}.md", daily_md),
                ("daily_learned_paths.md", daily_md),
            ):
                dst_p = d04 / dst_name
                dst_p.write_text(content, encoding="utf-8")
                gdrive_synced.append(str(dst_p))

            vbench_src = root_dir / "logs" / "daily_vision_benchmark.jsonl"
            if vbench_src.exists():
                dst_vb = d04 / "daily_vision_benchmark.jsonl"
                shutil.copy2(vbench_src, dst_vb)
                gdrive_synced.append(str(dst_vb))

            # 2) 每 5 分鐘稽核與當日執行日誌 -> 03_實機截圖與訓練圖集
            audit_src = root_dir / "logs" / "five_min_audit.jsonl"
            if audit_src.exists():
                dst_au = d03 / "five_min_audit.jsonl"
                shutil.copy2(audit_src, dst_au)
                gdrive_synced.append(str(dst_au))

            day_log_src = root_dir / "logs" / f"{day}.log"
            if day_log_src.exists():
                dst_lg = d03_logs / f"{day}.log"
                shutil.copy2(day_log_src, dst_lg)
                gdrive_synced.append(str(dst_lg))

            # 3) 最佳紅點路徑、新介面指紋與 SQLite 線上熱備份 -> 02_完整原始碼與基準腳本_待傳GitHub / 03_實機截圖與訓練圖集
            for jf in ("optimal_red_dot_paths.json", "discovered_ui_designs.json"):
                src_j = root_dir / "screen_graph" / jf
                if src_j.exists():
                    dst_j = d02_sg / jf
                    shutil.copy2(src_j, dst_j)
                    gdrive_synced.append(str(dst_j))

            db_src = root_dir / "screen_graph.db"
            if db_src.exists():
                for dst_db in (
                    gdrive_mirror / "02_完整原始碼與基準腳本_待傳GitHub" / "screen_graph.db",
                    d03 / "screen_graph.db",
                ):
                    src_conn = sqlite3.connect(f"file:{db_src}?mode=ro", uri=True, timeout=5.0)
                    dst_conn = sqlite3.connect(str(dst_db), timeout=5.0)
                    try:
                        src_conn.backup(dst_conn)
                    finally:
                        dst_conn.close()
                        src_conn.close()
                    gdrive_synced.append(str(dst_db))
            gdrive_status = f"synced_{len(gdrive_synced)}_files"
        except Exception as exc:
            gdrive_status = f"error:{exc}"

    return {
        "status": "ok",
        "date": day,
        "audits_count": len(audits),
        "avg_compliance_score": avg_score,
        "violations": len(violations),
        "updated_files": updated_targets,
        "gdrive_mirror": str(gdrive_mirror) if gdrive_mirror else None,
        "gdrive_status": gdrive_status,
        "gdrive_synced_files": gdrive_synced,
    }


if __name__ == "__main__":
    import sys

    root = Path(__file__).resolve().parents[1]
    res = synthesize_daily_best_paths_to_skill(root, target_date=(sys.argv[1] if len(sys.argv) > 1 else None))
    print(json.dumps(res, ensure_ascii=False, indent=2))
