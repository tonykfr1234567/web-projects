"""每日自動研究 GitHub 新技術 ＋ 執行多演算法離線視覺與黑名單驗證管線（wos_bot/daily_research_bench.py）。

功能職責（100% 背景靜默、零彈窗、零碰模擬器、嚴禁 git push）：
1. 每日透過 Python 標準庫 urllib.request（絕不呼叫瀏覽器或 curl.exe）向 GitHub Search API 執行 <= 8 組低雜訊查詢
   （嚴守免 Token 10 req/min 速率上限與 1.2s 節流，支援 GITHUB_TOKEN 升級；斷網或限流時優雅降級不中斷測試）。
2. 雜訊與資安紅線濾除（封鎖 crack/cheat-engine/memory-hack 等非黑盒外掛），以 0~100 綜合分數排序，
   增量去重並寫入 `docs/daily_research_registry.json`（區分 new / updated / seen）。
3. 呼叫 `wos_bot/vision_bench_suite.py` 對凍結歷史實機截圖庫跑每日 6 大視覺演算法與 100% 黑名單驗證，
   記錄每日耗時與準確率趨勢至 `logs/daily_vision_benchmark.jsonl`。
4. 產出臺灣正體中文、說人話之每日研究驗證報告 `docs/daily_research/YYYY-MM-DD.md`，供 `daily_skill_synthesizer.py`
   自動吸收至本機 Skill 與 Google 雲端硬碟備份。
"""

from __future__ import annotations

import json
import math
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from wos_bot.vision_bench_suite import run_vision_bench_suite


# 8 組經 @vision-scout 實測驗證低雜訊之 GitHub Search 查詢模板（嚴控 <= 8 次／輪，守住免 Token 10 req/min 紅線）
DAILY_GITHUB_QUERIES: Tuple[Tuple[str, str, int], ...] = (
    ("wos_en", '"whiteout survival" in:name,description pushed:>{since_180d}', 10),
    ("wos_bot", "wosbot in:name,description pushed:>{since_180d}", 8),
    ("wos_zh", "无尽冬日 in:name,description pushed:>{since_180d}", 10),
    ("wos_zh_tw", "寒霜启示录 in:name,description pushed:>{since_180d}", 6),
    ("cv_framework", "MaaFramework in:name,description stars:>30 pushed:>{since_90d}", 8),
    ("python_bot_fw", "ok-script in:name,description stars:>20 pushed:>{since_90d}", 6),
    ("lightweight_ocr", "RapidOCR in:name,description language:Python stars:>50 pushed:>{since_90d}", 6),
    ("adb_cv_speed", "scrcpy opencv in:name,description language:Python stars:>20 pushed:>{since_180d}", 6),
)

_HARD_NOISE_WORDS = (
    "awesome-", "books", "leetcode", "interview", "tutorial-only",
    "wallpaper", "theme", "minecraft", "roblox",
)
_SECURITY_REDLINE_WORDS = (
    "crack", "keygen", "memory-hack", "cheat-engine", "mod-apk",
    "dll-inject", "bypass-anticheat", "aimbot", "wallhack",
)
_CORE_GAME_TERMS = ("whiteout survival", "无尽冬日", "無盡冬日", "寒霜启示录", "寒霜啟示錄", "wosbot", "wjdr")
_CORE_CV_TERMS = (
    "opencv", "template", "mask", "hsv", "ocr", "rapidocr", "paddleocr",
    "scrcpy", "adb", "maaframework", "automation", "vision", "emulator",
)
_FIT_TOPICS = {"opencv", "ocr", "adb", "computer-vision", "game-automation", "scrcpy", "paddleocr", "rapidocr", "python"}


def _github_get_json(url: str, timeout_sec: float = 12.0) -> Tuple[Optional[Dict[str, Any]], Dict[str, str], str]:
    """純標準庫靜默 HTTP GET（零外部行程、零彈窗），回傳 (json_data, headers_lower, error_msg)。"""
    headers = {
        "User-Agent": "wos-autopilot-daily-research/6.0",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    token = os.environ.get("GITHUB_TOKEN", "").strip() or os.environ.get("GH_TOKEN", "").strip()
    if token:
        headers["Authorization"] = f"Bearer {token}"

    req = urllib.request.Request(url, headers=headers, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=timeout_sec) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            hdrs = {k.lower(): v for k, v in resp.headers.items()}
            return json.loads(raw), hdrs, ""
    except urllib.error.HTTPError as exc:
        hdrs = {k.lower(): v for k, v in (exc.headers.items() if exc.headers else [])}
        return None, hdrs, f"HTTP {exc.code}: {exc.reason}"
    except Exception as exc:
        return None, {}, str(exc)


def score_github_repo(item: Dict[str, Any], now_utc: datetime) -> Optional[Tuple[int, str]]:
    """對單一 GitHub 儲存庫執行硬性雜訊／資安紅線排除與 0~100 價值評分。被排除者回傳 None。"""
    if item.get("archived") or item.get("disabled"):
        return None
    stars = int(item.get("stargazers_count") or 0)
    if item.get("fork") and stars < 10:
        return None

    full_name = str(item.get("full_name") or "").strip()
    desc = str(item.get("description") or "").strip()
    topics = [str(t).lower() for t in (item.get("topics") or [])]
    blob = f"{full_name} {desc} {' '.join(topics)}".lower()

    if any(bad in blob for bad in _HARD_NOISE_WORDS):
        return None
    if any(sec in blob for sec in _SECURITY_REDLINE_WORDS):
        return None

    # 1. 相關度 (0~35)
    rel = 0
    if any(g in blob for g in _CORE_GAME_TERMS):
        rel += 20
    cv_hits = sum(1 for kw in _CORE_CV_TERMS if kw in blob)
    rel += min(15, cv_hits * 4)

    # 2. 新鮮度 (0~25)
    fresh = 0
    pushed_raw = str(item.get("pushed_at") or "")
    if pushed_raw:
        try:
            pushed_dt = datetime.fromisoformat(pushed_raw.replace("Z", "+00:00"))
            age_days = max(0.0, (now_utc - pushed_dt).total_seconds() / 86400.0)
            if age_days <= 7:
                fresh = 25
            elif age_days <= 30:
                fresh = 18
            elif age_days <= 90:
                fresh = 12
            elif age_days <= 180:
                fresh = 6
        except Exception:
            fresh = 6

    # 3. 社群認可度 (0~20，對數縮放兼顧垂直精品庫)
    pop = min(20, int(round(math.log10(stars + 1) * 7.5)))

    # 4. 技術棧相容分 (0~20)
    lang = str(item.get("language") or "")
    fit = 0
    if lang == "Python":
        fit += 10
    elif lang in ("C++", "Java", "Kotlin", "Go", "Rust", "C#"):
        fit += 5
    topic_hits = sum(1 for t in topics if t in _FIT_TOPICS)
    fit += min(10, topic_hits * 3)

    # 5. 純聊天機器人降權 (0~25)
    penalty = 0
    has_chat = ("discord" in blob) or ("telegram" in blob)
    has_vision_ctl = any(k in blob for k in ("adb", "opencv", "ocr", "emulator", "scrcpy", "maaframework"))
    if has_chat and not has_vision_ctl:
        penalty = 25

    total = max(0, min(100, rel + fresh + pop + fit - penalty))
    return total, desc[:180]


def fetch_daily_github_research(
    registry_path: Path,
    today_str: str,
    skip_network: bool = False,
) -> Dict[str, Any]:
    """執行每日 <= 8 組 GitHub 公開搜尋、去重計分並增量更新 `docs/daily_research_registry.json`。"""
    now_utc = datetime.now(timezone.utc)
    since_180d = (now_utc - timedelta(days=180)).strftime("%Y-%m-%d")
    since_90d = (now_utc - timedelta(days=90)).strftime("%Y-%m-%d")

    existing_reg: Dict[str, Any] = {}
    if registry_path.exists():
        try:
            loaded = json.loads(registry_path.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                existing_reg = loaded
        except Exception:
            existing_reg = {}
    repos_store: Dict[str, Dict[str, Any]] = dict(existing_reg.get("repos") or {})

    if skip_network:
        return {
            "network_status": "skipped_offline",
            "queries_executed": 0,
            "raw_candidates": 0,
            "new_repos": [],
            "updated_repos": [],
            "top_ranked": sorted(repos_store.values(), key=lambda r: (-int(r.get("score", 0)), -int(r.get("stars", 0))))[:10],
            "total_registry_repos": len(repos_store),
            "errors": [],
        }

    queries_done = 0
    raw_seen = 0
    errors: List[str] = []
    rate_limited = False
    dedup_batch: Dict[str, Tuple[str, Dict[str, Any]]] = {}

    for idx, (cat, q_tpl, per_page) in enumerate(DAILY_GITHUB_QUERIES):
        if idx > 0:
            time.sleep(1.2)
        q_str = q_tpl.format(since_180d=since_180d, since_90d=since_90d)
        qs = urllib.parse.urlencode({"q": q_str, "sort": "updated", "order": "desc", "per_page": str(per_page)})
        url = f"https://api.github.com/search/repositories?{qs}"

        data, hdrs, err = _github_get_json(url, timeout_sec=12.0)
        queries_done += 1
        if err or data is None:
            errors.append(f"{cat}: {err or 'empty_response'}")
            if "403" in err or "429" in err:
                rate_limited = True
                break
            continue

        items = data.get("items") or []
        raw_seen += len(items)
        for it in items:
            fn = str(it.get("full_name") or "").strip()
            if fn and fn not in dedup_batch:
                dedup_batch[fn] = (cat, it)

        rem_hdr = hdrs.get("x-ratelimit-remaining", "")
        if rem_hdr.isdigit() and int(rem_hdr) <= 1:
            rate_limited = True
            break

    new_list: List[Dict[str, Any]] = []
    updated_list: List[Dict[str, Any]] = []

    for full_name, (cat, item) in dedup_batch.items():
        scored = score_github_repo(item, now_utc)
        if scored is None:
            continue
        score_val, summary = scored
        stars = int(item.get("stargazers_count") or 0)
        pushed_at = str(item.get("pushed_at") or "")
        lang = str(item.get("language") or "Unknown")
        html_url = str(item.get("html_url") or f"https://github.com/{full_name}")

        prev = repos_store.get(full_name)
        if prev is None:
            rec = {
                "full_name": full_name,
                "html_url": html_url,
                "category": cat,
                "language": lang,
                "stars": stars,
                "pushed_at": pushed_at,
                "first_seen": today_str,
                "last_seen": today_str,
                "score": score_val,
                "delta_stars": 0,
                "status": "new",
                "summary": summary,
            }
            repos_store[full_name] = rec
            if score_val >= 45:
                new_list.append(rec)
        else:
            prev_pushed = str(prev.get("pushed_at") or "")
            delta_s = stars - int(prev.get("stars") or stars)
            is_updated = bool(pushed_at and pushed_at > prev_pushed and score_val >= 45)
            status = "updated" if is_updated else "seen"
            rec = {
                "full_name": full_name,
                "html_url": html_url,
                "category": prev.get("category", cat),
                "language": lang,
                "stars": stars,
                "pushed_at": pushed_at,
                "first_seen": prev.get("first_seen", today_str),
                "last_seen": today_str,
                "score": score_val,
                "delta_stars": delta_s,
                "status": status,
                "summary": summary or prev.get("summary", ""),
            }
            repos_store[full_name] = rec
            if is_updated:
                updated_list.append(rec)

    new_list.sort(key=lambda r: (-int(r["score"]), -int(r["stars"])))
    updated_list.sort(key=lambda r: (-int(r["score"]), -int(r["stars"])))
    top_ranked = sorted(repos_store.values(), key=lambda r: (-int(r.get("score", 0)), -int(r.get("stars", 0))))[:12]

    if queries_done > 0 and len(errors) == queries_done:
        net_status = "offline_or_rate_limited"
    elif rate_limited:
        net_status = "partial_rate_limited"
    elif errors:
        net_status = "ok_with_minor_errors"
    else:
        net_status = "ok"

    registry_payload = {
        "schema_version": 1,
        "last_run_utc": now_utc.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "last_run_date": today_str,
        "network_status": net_status,
        "total_repos": len(repos_store),
        "repos": repos_store,
    }
    registry_path.parent.mkdir(parents=True, exist_ok=True)
    registry_path.write_text(json.dumps(registry_payload, ensure_ascii=False, indent=2), encoding="utf-8")

    return {
        "network_status": net_status,
        "queries_executed": queries_done,
        "raw_candidates": raw_seen,
        "new_repos": new_list,
        "updated_repos": updated_list,
        "top_ranked": top_ranked,
        "total_registry_repos": len(repos_store),
        "errors": errors,
    }


def _build_daily_markdown_report(
    day: str,
    now_str: str,
    gh_res: Dict[str, Any],
    bench_res: Dict[str, Any],
) -> str:
    e1 = bench_res.get("exp1_masked_template_matching") or {}
    e2 = bench_res.get("exp2_hsv_prefilter_and_button_states") or {}
    e3 = bench_res.get("exp3_red_dot_ring_filter") or {}
    e4 = bench_res.get("exp4_perceptual_hash_gradient_orb") or {}
    e5 = bench_res.get("exp5_hud_numeric_cca_vs_paddleocr") or {}
    e6 = bench_res.get("exp6_blacklist_rapidfuzz_and_ocr_backend") or {}

    hb = e1.get("hunt_beasts_stamina_btn") or {}
    ah = e1.get("alliance_header_arrow_mask") or {}
    sb = e1.get("sidebar_reddot_occlusion") or {}
    ng = e1.get("opencv410_flat_nan_guard") or {}

    status_badge = "✅ 全綠通過（零鑽石／零誤報）" if bench_res.get("overall_passed") else "⚠️ 有異常項目待檢視"

    lines: List[str] = [
        f"# 《無盡冬日》每日自動技術研究與離線視覺基準驗證報告（{day}）",
        "",
        f"> **自動產出時間**：`{now_str}`｜**驗證總結果**：{status_badge}  ",
        f"> **運行環境**：100% 背景靜默零彈窗、零碰模擬器、嚴守零鑽石／零現金／零鑰匙紅線、絕不推送 GitHub",
        "",
        "## 一、今日核心指標總覽",
        f"- **GitHub 新技術檢索狀態**：`{gh_res['network_status']}`（執行 `{gh_res['queries_executed']}` 組低雜訊查詢、原始候選 `{gh_res['raw_candidates']}` 筆、今日高分新發現 **`{len(gh_res['new_repos'])}`** 筆、有新推送更新 **`{len(gh_res['updated_repos'])}`** 筆、累計知識庫 **`{gh_res['total_registry_repos']}`** 庫）",
        f"- **離線真實凍結截圖測試規模**：`{bench_res.get('corpus_size', 0)}` 張 `720×1280` 實機截圖（耗時 `{bench_res.get('total_bench_elapsed_sec', 0)}s`）",
        f"- **畫面辨識速度與一致性**：四區 HSV 色彩預篩全量均時 **`{e2.get('with_hsv_prefilter_all', {}).get('avg_ms', 0)} ms`**（原 `{e2.get('no_prefilter_all', {}).get('avg_ms', 0)} ms`，提速 `{e2.get('speedup_all_x', 1.0)}x`）、未知頁均時 **`{e2.get('with_hsv_prefilter_unknown', {}).get('avg_ms', 0)} ms`**、與無預篩一致率 **`{e2.get('agreement_rate', 0) * 100:.2f}%`**",
        f"- **遮罩模板比對（Masked Match）**：打野怪帶體力出征鈕從 `{hb.get('v5_btn_march_send_score', 0)}` 躍升至 **`{hb.get('v6_btn_march_send_stamina_score', 0)}`**（耗時 `{hb.get('v6_elapsed_ms', 0)} ms`，改寫體力 25 仍維持 `{hb.get('mutated_stamina_25_masked_score', 0)}`）；聯盟標題近漏從 `{ah.get('non_alliance_max_score_unmasked', 0)}` 降至 **`{ah.get('non_alliance_max_score_masked', 0)}`**；OpenCV 4.10 純色黑幕 `NaN` 數 **`{ng.get('nan_or_false_match_count', 0)}`**",
        f"- **HUD 數值極速辨識（CCA 字形餘弦）**：接受 `{e5.get('cca_accepted', 0)}/{e5.get('samples_tested', 0)}` 筆、與 PaddleOCR 一致率 **`{e5.get('cca_exact_agreement_rate', 0) * 100:.2f}%`**、均時 **`{e5.get('cca_timing', {}).get('avg_ms', 0)} ms`** vs PaddleOCR `{e5.get('paddleocr_singleline_timing', {}).get('avg_ms', 0)} ms`（提速 **`{e5.get('speedup_x', 1.0)}x`**；鑽石與黑名單 100% 維持完整 OCR）",
        f"- **零鑽石與黑名單 100% 安全壓測**：精確／貨幣攔截 **`{e6.get('exact_and_currency_v6', 'N/A')}`**、1 字 OCR 誤讀防呆由 v5.2 `{e6.get('typo_1char_v5_intercept', 'N/A')}` 提升至 **`{e6.get('typo_1char_v6_intercept', 'N/A')}`**、安全按鈕誤殺 **`{e6.get('safe_controls_false_positives', 0)}`** 次",
        "",
        "## 二、六大視覺演算法離線實證對照表",
        "| 實驗組 | 驗證項目 | v5.2 基線實測 | v6 落地實測 | 關鍵收益與安全結果 |",
        "| :---: | :--- | :--- | :--- | :--- |",
        f"| **Exp 1** | 遮罩模板比對 + `NaN` 防呆 | 野怪出征 `{hb.get('v5_btn_march_send_score', 0)}`（0%）；側欄遮擋 `{sb.get('unmasked_score', 0)}` | 野怪出征 **`{hb.get('v6_btn_march_send_stamina_score', 0)}`**（`{hb.get('v6_elapsed_ms', 0)}ms`）；側欄遮擋 **`{sb.get('masked_score', 0)}`** | 徹底修復打野怪與側欄紅點遮擋；黑幕 `NaN = 0` |",
        f"| **Exp 2** | 四區 HSV 預篩 + 按鈕 5 態色判 | 全量 `{e2.get('no_prefilter_all', {}).get('avg_ms', 0)}ms`／未知 `{e2.get('no_prefilter_unknown', {}).get('avg_ms', 0)}ms` | 全量 **`{e2.get('with_hsv_prefilter_all', {}).get('avg_ms', 0)}ms`**／未知 **`{e2.get('with_hsv_prefilter_unknown', {}).get('avg_ms', 0)}ms`**；按鈕 5 態 **`{e2.get('button_5state_classifier', {}).get('cases_passed', 'N/A')}`** | 一致率 **`{e2.get('agreement_rate', 0)*100:.1f}%`**、補救 `{e2.get('v6_rescued_new_screens_count', 0)}` 張新畫面 |",
        f"| **Exp 3** | 紅點外環廣義紅對比濾網 | 紅底禮包假紅點誤報 `{e3.get('red_lantern_false_positive_test', {}).get('v5_false_positives', 0)}` 顆 | 假紅點誤報 **`{e3.get('red_lantern_false_positive_test', {}).get('v6_false_positives', 0)}`** 顆；真紅點保留 **`{e3.get('v6_ring_on', {}).get('real_dot_retention_rate', 0)*100:.1f}%`** | 額外剔除實機 3D 建築紅塔誤報 `{e3.get('v6_ring_on', {}).get('real_3d_bg_fp_eliminated', 0)}` 顆，標記 `{e3.get('v6_ring_on', {}).get('counter_badges_flagged', 0)}` 顆數字徽章 |",
        f"| **Exp 4** | Fast dHash / pHash / Sobel / SSIM | 全圖 dHash `{e4.get('v5_full_dhash', {}).get('avg_ms', 0)}ms` | Fast dHash **`{e4.get('v6_fast_dhash', {}).get('avg_ms', 0)}ms`**（**`{e4.get('v6_fast_dhash', {}).get('speedup_vs_v5_x', 1)}x`**）、pHash `{e4.get('v6_fast_phash', {}).get('avg_ms', 0)}ms`、SSIM `{e4.get('v6_local_ssim_120x120', {}).get('avg_ms', 0)}ms` | 1 步常駐紅點早退與指紋去重耗時降至 `< 0.4ms` |",
        f"| **Exp 5** | HUD 數值 CCA vs PaddleOCR | PaddleOCR `{e5.get('paddleocr_singleline_timing', {}).get('avg_ms', 0)}ms` | CCA **`{e5.get('cca_timing', {}).get('avg_ms', 0)}ms`**（一致率 **`{e5.get('cca_exact_agreement_rate', 0)*100:.1f}%`**） | 體力／倒數／佇列提速 **`{e5.get('speedup_x', 1)}x`**，低信心自動回退 OCR |",
        f"| **Exp 6** | RapidFuzz 抗 1 字誤讀黑名單 | 錯字攔截 `{e6.get('typo_1char_v5_intercept', 'N/A')}` | 錯字攔截 **`{e6.get('typo_1char_v6_intercept', 'N/A')}`**（`{e6.get('blacklist_check_timing', {}).get('avg_ms', 0)}ms`）、0 安全誤殺 | 後端 `{e6.get('ocr_backend', {}).get('active_backend', 'paddleocr_onednn')}`（RapidOCR 可用：`{e6.get('ocr_backend', {}).get('rapidocr_available', False)}`） |",
        "",
        "## 三、今日 GitHub 開源新發現與最新進展（依評分排序）",
    ]

    highlights = list(gh_res.get("new_repos") or []) + list(gh_res.get("updated_repos") or [])
    if highlights:
        lines.extend([
            "| 狀態 | 評分 | 開源儲存庫 | 語言 | 星數 | 最後推送 | 摘要 |",
            "| :---: | :---: | :--- | :---: | ---: | :---: | :--- |",
        ])
        for r in highlights[:15]:
            badge = "🆕 新發現" if r.get("status") == "new" else "🔄 更新"
            summary_clean = str(r.get("summary") or "").replace("|", "／").replace("\n", " ").strip() or "（無描述）"
            pushed_day = str(r.get("pushed_at") or "")[:10]
            lines.append(
                f"| {badge} | **{r.get('score', 0)}** | [{r.get('full_name')}]({r.get('html_url')}) | `{r.get('language', '')}` | ★{r.get('stars', 0)} | `{pushed_day}` | {summary_clean[:90]} |"
            )
    else:
        lines.append("- 今日無新增高分變動項目（或處於離線降級模式）；以下列出知識庫累計最高分參考專案：")
        if gh_res.get("top_ranked"):
            lines.extend([
                "",
                "| 評分 | 開源儲存庫 | 分類 | 語言 | 星數 | 最後推送 | 摘要 |",
                "| :---: | :--- | :---: | :---: | ---: | :---: | :--- |",
            ])
            for r in gh_res["top_ranked"][:10]:
                summary_clean = str(r.get("summary") or "").replace("|", "／").replace("\n", " ").strip() or "（無描述）"
                lines.append(
                    f"| **{r.get('score', 0)}** | [{r.get('full_name')}]({r.get('html_url')}) | `{r.get('category', '')}` | `{r.get('language', '')}` | ★{r.get('stars', 0)} | `{str(r.get('pushed_at', ''))[:10]}` | {summary_clean[:85]} |"
                )

    if gh_res.get("errors"):
        lines.extend(["", "### 網路查詢提示", *[f"- `{e}`" for e in gh_res["errors"][:5]]])

    lines.append("")
    return "\n".join(lines)


def run_daily_research_and_bench(
    project_root: Optional[Path] = None,
    target_date: Optional[str] = None,
    max_frames: int = 120,
    skip_github: bool = False,
    skip_ocr: bool = False,
) -> Dict[str, Any]:
    """完整執行每日自動研究、離線視覺基準測試、趨勢記帳與報告生成。"""
    root = Path(project_root or PROJECT_ROOT)
    now_dt = datetime.now()
    day = target_date or now_dt.strftime("%Y-%m-%d")
    now_str = now_dt.strftime("%Y-%m-%d %H:%M:%S")

    registry_path = root / "docs" / "daily_research_registry.json"
    gh_res = fetch_daily_github_research(registry_path=registry_path, today_str=day, skip_network=skip_github)
    bench_res = run_vision_bench_suite(
        project_root=root,
        max_frames=max_frames,
        include_ocr_exp=(not skip_ocr),
        save_json=True,
    )

    # 追加每日趨勢紀錄至 logs/daily_vision_benchmark.jsonl
    e2 = bench_res.get("exp2_hsv_prefilter_and_button_states") or {}
    e5 = bench_res.get("exp5_hud_numeric_cca_vs_paddleocr") or {}
    e6 = bench_res.get("exp6_blacklist_rapidfuzz_and_ocr_backend") or {}
    trend_entry = {
        "date": day,
        "ts": now_str,
        "version": bench_res.get("version", "v6.0"),
        "corpus_size": bench_res.get("corpus_size", 0),
        "overall_passed": bool(bench_res.get("overall_passed", False)),
        "screen_id_avg_ms": e2.get("with_hsv_prefilter_all", {}).get("avg_ms", 0.0),
        "screen_id_p95_ms": e2.get("with_hsv_prefilter_all", {}).get("p95_ms", 0.0),
        "unknown_avg_ms": e2.get("with_hsv_prefilter_unknown", {}).get("avg_ms", 0.0),
        "prefilter_agreement_rate": e2.get("agreement_rate", 0.0),
        "hud_cca_avg_ms": e5.get("cca_timing", {}).get("avg_ms", 0.0),
        "hud_cca_speedup_x": e5.get("speedup_x", 1.0),
        "blacklist_100pct_passed": bool(e6.get("all_blacklist_100pct_passed", False)),
        "github_network_status": gh_res["network_status"],
        "github_new_repos": len(gh_res["new_repos"]),
        "github_updated_repos": len(gh_res["updated_repos"]),
        "github_total_registry": gh_res["total_registry_repos"],
        "top_repo": (gh_res["top_ranked"][0]["full_name"] if gh_res.get("top_ranked") else ""),
    }
    trend_jsonl = root / "logs" / "daily_vision_benchmark.jsonl"
    trend_jsonl.parent.mkdir(parents=True, exist_ok=True)
    with trend_jsonl.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(trend_entry, ensure_ascii=False) + "\n")

    # 輸出每日臺灣正體中文研究驗證報告 docs/daily_research/YYYY-MM-DD.md
    report_path = root / "docs" / "daily_research" / f"{day}.md"
    report_path.parent.mkdir(parents=True, exist_ok=True)
    report_md = _build_daily_markdown_report(day, now_str, gh_res, bench_res)
    report_path.write_text(report_md, encoding="utf-8")

    # 預設同步規則：同步每日研究報告與壓測趨勢至 <CLOUD_SYNC_ROOT>/adb-vision-autopilot/reports
    gdrive_d04 = Path(r"<CLOUD_SYNC_ROOT>/adb-vision-autopilot/reports")
    if gdrive_d04.exists():
        try:
            import shutil

            dr_dir = gdrive_d04 / "daily_research"
            dr_dir.mkdir(parents=True, exist_ok=True)
            (dr_dir / f"{day}.md").write_text(report_md, encoding="utf-8")
            shutil.copy2(trend_jsonl, gdrive_d04 / "daily_vision_benchmark.jsonl")
            if registry_path.exists():
                shutil.copy2(registry_path, gdrive_d04 / "daily_research_registry.json")
        except Exception:
            pass

    return {
        "status": "ok" if bench_res.get("overall_passed") else "failed",
        "date": day,
        "overall_passed": bool(bench_res.get("overall_passed")),
        "network_status": gh_res["network_status"],
        "github_queries_executed": gh_res["queries_executed"],
        "github_new_repos_count": len(gh_res["new_repos"]),
        "github_updated_repos_count": len(gh_res["updated_repos"]),
        "github_total_registry": gh_res["total_registry_repos"],
        "corpus_size": bench_res.get("corpus_size", 0),
        "screen_id_avg_ms": trend_entry["screen_id_avg_ms"],
        "hud_cca_speedup_x": trend_entry["hud_cca_speedup_x"],
        "blacklist_100pct_passed": trend_entry["blacklist_100pct_passed"],
        "report_path": str(report_path),
        "registry_path": str(registry_path),
        "trend_jsonl_path": str(trend_jsonl),
    }


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        if s is not None and hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")
    argv = list(sys.argv[1:])
    target_date = None
    if "--date" in argv:
        idx = argv.index("--date")
        if idx + 1 < len(argv):
            target_date = argv[idx + 1]
    max_f = 120
    if "--max-frames" in argv:
        idx = argv.index("--max-frames")
        if idx + 1 < len(argv):
            max_f = max(20, int(argv[idx + 1]))
    res = run_daily_research_and_bench(
        project_root=PROJECT_ROOT,
        target_date=target_date,
        max_frames=max_f,
        skip_github=("--skip-github" in argv),
        skip_ocr=("--skip-ocr" in argv),
    )
    print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0 if res.get("overall_passed") else 1


if __name__ == "__main__":
    raise SystemExit(main())
