"""《無盡冬日》v6 多演算法圖像判斷離線實證評測套件（wos_bot/vision_bench_suite.py）。

核心設計原則：
1. 100% 離線可重現、零碰模擬器、零視窗彈出：鎖定凍結歷史截圖庫（`logs/screenshots/2026-11-21` 與 `11-24..26`，
   自動避開當日活體滾動刪檔資料夾），對 100~140 張多樣化實機截圖進行客觀量化 A/B 實測。
2. 六大實證對決實驗組：
   - Exp 1：遮罩模板比對（Masked Template Matching ＋ OpenCV 4.10 黑幕 NaN 防呆）vs 現行無遮罩
   - Exp 2：四區色彩簽章畫面預篩（< 0.25 ms）＋ 按鈕 5 態 HSV 分類器（< 0.15 ms）vs 全表線性掃描
   - Exp 3：紅點外環對比濾網（踢除紅底禮包裝飾誤報、保留 100% 真紅點）vs 現行純幾何紅點偵測
   - Exp 4：步長降採樣 Fast dHash／Fast pHash／Sobel 梯度／局部 SSIM vs v5 全尺寸 dHash 與 ORB
   - Exp 5：HUD 數值 CCA＋字形餘弦辨識（體力／倒數／隊列）vs PaddleOCR 單行推理（鑽石與黑名單嚴禁降級）
   - Exp 6：RapidFuzz 抗 1 字 OCR 誤讀黑名單 100% 攔截壓測 ＋ OCR 後端狀態（PaddleOCR oneDNN / RapidOCR）
"""

from __future__ import annotations

import json
import math
import statistics
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from wos_bot.vision.fast_features import (
    HudDigitRecognizer,
    classify_button_state,
    color_similarity_2d,
    fast_dhash,
    fast_phash,
    hash_hamming,
    local_ssim,
    orb_match_count,
    sobel_gradient_match,
)
from wos_bot.vision.matcher import RoiTemplateMatcher, load_bgr_unicode
from wos_bot.vision.ocr_engine import RoiOcrEngine
from wos_bot.vision.red_dot import DEFAULT_EXCLUSION_ZONES, MAIN_CITY_PACK_ZONES, HsvRedDotDetector


# 精選 G1～G8 關鍵故障／正負樣本清單（來自凍結截圖庫，確保每日基準測試涵蓋所有 P0 痛點）
GOLDEN_SAMPLE_RELPATHS: Tuple[str, ...] = (
    # G1: 主城紅點與左側欄箭頭
    "logs/screenshots/2026-11-24/235941_851_instance_0_alliance_help_donate_fail_nav_alliance.png",
    "logs/screenshots/2026-11-26/110339_535_instance_0_alliance_help_donate_ok_back.png",
    "logs/screenshots/2026-11-26/110405_982_instance_0_research_tech_fail_miss_btn_left_sidebar_open.png",
    # G2: 禁區與退出確認彈窗
    "logs/screenshots/2026-11-24/235905_173_instance_0_alliance_help_donate_fail_btn_alliance_chest_entry.png",
    "logs/screenshots/2026-11-24/235949_216_instance_0_alliance_help_donate_fail_btn_alliance_tech_entry.png",
    "logs/screenshots/2026-11-25/184110_359_instance_0_alliance_help_donate_fail_btn_alliance_help_entry.png",
    "logs/screenshots/2026-11-25/184558_363_instance_0_alliance_help_donate_fail_nav_alliance.png",
    # G3: hunt_beasts 帶體力出征頁
    "logs/screenshots/2026-11-25/185108_917_instance_0_hunt_beasts_fail_btn_beast_attack.png",
    "logs/screenshots/2026-11-25/185110_363_instance_0_hunt_beasts_fail_unlearned_offline.png",
    "logs/screenshots/2026-11-25/185112_423_instance_0_hunt_beasts_fail_unlearned_offline.png",
    # G4: world_intel 雙按鈕改版與對照
    "logs/screenshots/2026-11-26/110552_078_instance_0_world_intel_fail_tap_xy.png",
    "logs/screenshots/2026-11-26/110547_985_instance_0_world_intel_ok_tap_xy.png",
    "logs/screenshots/2026-11-24/235629_071_instance_0_world_intel_fail_tap_xy.png",
    # G5: 建築家具／幸存者／大熔爐／科技樹
    "logs/screenshots/2026-11-26/110120_585_instance_0_collect_resources_fail_unlearned_offline.png",
    "logs/screenshots/2026-11-25/184009_882_instance_0_world_intel_fail_anchor_main_world_btn.png",
    "logs/screenshots/2026-11-26/110503_902_instance_0_upgrade_buildings_fail_unlearned_offline.png",
    "logs/screenshots/2026-11-24/235351_332_instance_0_collect_resources_fail_unlearned_offline.png",
    # G6: 每日任務／成長任務／釣魚活動／寵物技能
    "logs/screenshots/2026-11-24/235307_323_instance_0_arena_free_fail_tap_xy.png",
    "logs/screenshots/2026-11-24/235238_732_instance_0_arena_free_fail_swipe.png",
    "logs/screenshots/2026-11-25/184727_288_instance_0_red_dot_cleaner_fail_tap_xy.png",
    # G8: 英雄詳情與真聯盟主頁對照
    "logs/screenshots/2026-11-24/235530_045_instance_0_free_recruit_fail_btn_heroes_recruit_entry.png",
    "logs/screenshots/2026-11-25/184338_681_instance_0_alliance_help_donate_fail_btn_alliance_help_entry.png",
    "logs/screenshots/2026-11-25/184904_365_instance_0_claim_mail_fail_unlearned_offline.png",
)

FROZEN_DAY_DIRS: Tuple[str, ...] = ("2026-11-21", "2026-11-24", "2026-11-25", "2026-11-26")

# v5.2 原有畫面集合（用於對比 v6 新增 3 畫面＋2 補強錨點後的 unknown 下降幅度）
_V6_NEW_SCREENS = frozenset({"furnace_control_panel", "research_tree_screen", "hero_detail_screen"})


def _pct(vals: List[float], q: float) -> float:
    if not vals:
        return 0.0
    s = sorted(vals)
    idx = min(len(s) - 1, max(0, int(round((len(s) - 1) * q))))
    return float(s[idx])


def _stats_ms(vals: List[float]) -> Dict[str, float]:
    if not vals:
        return {"avg_ms": 0.0, "p50_ms": 0.0, "p95_ms": 0.0, "max_ms": 0.0}
    return {
        "avg_ms": round(float(statistics.mean(vals)), 3),
        "p50_ms": round(_pct(vals, 0.50), 3),
        "p95_ms": round(_pct(vals, 0.95), 3),
        "max_ms": round(float(max(vals)), 3),
    }


def _v5_legacy_full_dhash(frame_bgr: np.ndarray, roi: Tuple[int, int, int, int] = (20, 120, 680, 1080)) -> str:
    """對照組：v5.2 原版未步長降採樣之 dHash（對整塊 680x1080 先灰階再 resize）。"""
    rx, ry, rw, rh = roi
    sub = frame_bgr[ry : ry + rh, rx : rx + rw]
    gray = cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY)
    small = cv2.resize(gray, (9, 8), interpolation=cv2.INTER_AREA)
    diff = small[:, 1:] > small[:, :-1]
    bits = 0
    for b in diff.flatten():
        bits = (bits << 1) | (1 if bool(b) else 0)
    return f"{bits:016x}"


def load_benchmark_corpus(project_root: Path, max_frames: int = 120) -> List[Tuple[str, np.ndarray]]:
    """從凍結歷史截圖目錄載入精選多樣化實機截圖（嚴格避開當日活體滾動刪檔目錄）。"""
    selected_paths: List[Path] = []
    seen: set[str] = set()

    # 1. 先納入所有存在的 G1～G8 精選樣本
    for rel in GOLDEN_SAMPLE_RELPATHS:
        p = project_root / rel
        if p.exists():
            key = str(p.resolve())
            if key not in seen:
                seen.add(key)
                selected_paths.append(p)

    # 2. 優先從凍結日資料夾均勻抽樣補足至 max_frames（若凍結日不存在則自動掃描其他非當日歷史目錄）
    shots_root = project_root / "logs" / "screenshots"
    today_name = datetime.now().strftime("%Y-%m-%d")
    candidate_dirs: List[Path] = []
    for dname in FROZEN_DAY_DIRS:
        dp = shots_root / dname
        if dp.exists() and dp.is_dir():
            candidate_dirs.append(dp)
    if not candidate_dirs and shots_root.exists():
        for dp in sorted(shots_root.iterdir()):
            if dp.is_dir() and dp.name != today_name:
                candidate_dirs.append(dp)
    if not candidate_dirs and shots_root.exists():
        for dp in sorted(shots_root.iterdir()):
            if dp.is_dir():
                candidate_dirs.append(dp)

    remaining = max(0, max_frames - len(selected_paths))
    if remaining > 0 and candidate_dirs:
        per_dir = max(1, (remaining + len(candidate_dirs) - 1) // len(candidate_dirs))
        for dp in candidate_dirs:
            pngs = sorted(dp.glob("*.png"))
            if not pngs:
                continue
            step = max(1, len(pngs) // per_dir)
            for p in pngs[::step]:
                key = str(p.resolve())
                if key not in seen:
                    seen.add(key)
                    selected_paths.append(p)
                if len(selected_paths) >= max_frames:
                    break
            if len(selected_paths) >= max_frames:
                break

    # 3. 補充頂層手動驗收子頁截圖（若有）
    for extra in ("logs/b2_pet_open.png", "logs/b4_pet_pop.png", "logs/b2_shop_open.png", "logs/b6_ally_treasure.png"):
        ep = project_root / extra
        if ep.exists() and str(ep.resolve()) not in seen:
            seen.add(str(ep.resolve()))
            selected_paths.append(ep)

    corpus: List[Tuple[str, np.ndarray]] = []
    for p in selected_paths:
        img = load_bgr_unicode(p)
        if img is not None and img.shape[:2] == (1280, 720):
            try:
                rel_lbl = p.relative_to(project_root).as_posix()
            except ValueError:
                rel_lbl = p.name
            corpus.append((rel_lbl, img))
    return corpus


def run_vision_bench_suite(
    project_root: Optional[Path] = None,
    max_frames: int = 120,
    include_ocr_exp: bool = True,
    save_json: bool = True,
) -> Dict[str, Any]:
    """執行完整六大實驗組實證基準測試，回傳結構化量化對照報告。"""
    root = Path(project_root or PROJECT_ROOT)
    t_suite_start = time.perf_counter()

    corpus = load_benchmark_corpus(root, max_frames=max_frames)
    matcher = RoiTemplateMatcher(templates_yaml=root / "templates.yaml", project_root=root)
    ocr = RoiOcrEngine(blacklist_yaml=root / "blacklist.yaml")
    if include_ocr_exp:
        ocr.warmup()

    # ------------------------------------------------------------------
    # Exp 1: 遮罩模板比對（Masked Template Matching ＋ OpenCV 4.10 NaN 防呆）
    # ------------------------------------------------------------------
    exp1: Dict[str, Any] = {}
    # 1a. hunt_beasts 帶體力出征頁（185108_917）：v5.2 btn_march_send vs v6 btn_march_send_stamina (遮罩數字)
    hb_path = root / "logs/screenshots/2026-11-25/185108_917_instance_0_hunt_beasts_fail_btn_beast_attack.png"
    hb_img = load_bgr_unicode(hb_path) if hb_path.exists() else None
    if hb_img is not None:
        r_old = matcher.match_one(hb_img, "btn_march_send", use_mask=False)
        r_new = matcher.match_one(hb_img, "btn_march_send_stamina", use_mask=True)
        # 合成體力數值改寫（將 '10' 改成 '25' 測試遮罩對不同體力消耗之不變性）
        hb_mut = hb_img.copy()
        cv2.rectangle(hb_mut, (545, 1212), (604, 1246), (242, 165, 65), -1)
        cv2.putText(hb_mut, "25", (550, 1240), cv2.FONT_HERSHEY_SIMPLEX, 0.9, (255, 255, 255), 2, cv2.LINE_AA)
        r_mut_unmasked = matcher.match_one(hb_mut, "btn_march_send_stamina", use_mask=False)
        r_mut_masked = matcher.match_one(hb_mut, "btn_march_send_stamina", use_mask=True)
        exp1["hunt_beasts_stamina_btn"] = {
            "v5_btn_march_send_score": round(r_old.score, 4),
            "v5_matched": r_old.matched,
            "v6_btn_march_send_stamina_score": round(r_new.score, 4),
            "v6_matched": r_new.matched,
            "v6_elapsed_ms": round(r_new.elapsed_ms, 3),
            "mutated_stamina_25_unmasked_score": round(r_mut_unmasked.score, 4),
            "mutated_stamina_25_masked_score": round(r_mut_masked.score, 4),
            "mutated_stamina_25_masked_matched": r_mut_masked.matched,
        }

    # 1b. anchor_alliance_header 遮罩左箭頭後，對非聯盟頁近漏壓降 vs 真聯盟頁召回
    non_ally_paths = [
        root / "logs/screenshots/2026-11-24/235905_173_instance_0_alliance_help_donate_fail_btn_alliance_chest_entry.png",
        root / "logs/screenshots/2026-11-24/235351_332_instance_0_collect_resources_fail_unlearned_offline.png",
        root / "logs/screenshots/2026-11-25/184727_288_instance_0_red_dot_cleaner_fail_tap_xy.png",
    ]
    ally_pos_path = root / "logs/screenshots/2026-11-25/184338_681_instance_0_alliance_help_donate_fail_btn_alliance_help_entry.png"
    unmask_nears, mask_nears = [], []
    for np_p in non_ally_paths:
        if np_p.exists():
            im_n = load_bgr_unicode(np_p)
            if im_n is not None:
                unmask_nears.append(matcher.match_one(im_n, "anchor_alliance_header", use_mask=False).score)
                mask_nears.append(matcher.match_one(im_n, "anchor_alliance_header", use_mask=True).score)
    ally_pos_img = load_bgr_unicode(ally_pos_path) if ally_pos_path.exists() else None
    exp1["alliance_header_arrow_mask"] = {
        "non_alliance_max_score_unmasked": round(max(unmask_nears), 4) if unmask_nears else 0.0,
        "non_alliance_max_score_masked": round(max(mask_nears), 4) if mask_nears else 0.0,
        "true_alliance_score_masked": (
            round(matcher.match_one(ally_pos_img, "anchor_alliance_header", use_mask=True).score, 4)
            if ally_pos_img is not None
            else 0.0
        ),
    }

    # 1c. btn_left_sidebar_open 右上合成紅點遮擋測試
    mc_ref_path = root / "logs/screenshots/2026-11-26/110339_535_instance_0_alliance_help_donate_ok_back.png"
    mc_ref = load_bgr_unicode(mc_ref_path) if mc_ref_path.exists() else (corpus[0][1] if corpus else None)
    if mc_ref is not None:
        mc_occ = mc_ref.copy()
        # 在 btn_left_sidebar_open (0, 525, 25, 41) 右上角疊一顆真實鮮紅圓點
        cv2.circle(mc_occ, (20, 530), 6, (30, 35, 235), -1)
        r_sb_u = matcher.match_one(mc_occ, "btn_left_sidebar_open", use_mask=False)
        r_sb_m = matcher.match_one(mc_occ, "btn_left_sidebar_open", use_mask=True)
        exp1["sidebar_reddot_occlusion"] = {
            "unmasked_score": round(r_sb_u.score, 4),
            "unmasked_matched": r_sb_u.matched,
            "masked_score": round(r_sb_m.score, 4),
            "masked_matched": r_sb_m.matched,
            "masked_elapsed_ms": round(r_sb_m.elapsed_ms, 3),
        }

    # 1d. OpenCV 4.10 純色／黑幕平坦影格遮罩 NaN 防呆壓力測試
    flat_gray = np.full((1280, 720, 3), 128, dtype=np.uint8)
    flat_black = np.zeros((1280, 720, 3), dtype=np.uint8)
    nan_count = 0
    masked_ids = [tid for tid, e in matcher.templates.items() if e.mask_1c is not None]
    for flat_im in (flat_gray, flat_black):
        for tid in masked_ids:
            r_fl = matcher.match_one(flat_im, tid, use_mask=True)
            if (not math.isfinite(r_fl.score)) or r_fl.matched:
                nan_count += 1
    exp1["opencv410_flat_nan_guard"] = {
        "masked_templates_tested": len(masked_ids),
        "nan_or_false_match_count": nan_count,
        "passed": nan_count == 0,
    }

    # ------------------------------------------------------------------
    # Exp 2: 四區色彩簽章預篩（identify_screen A/B）＋ 按鈕 5 態 HSV 分類器
    # ------------------------------------------------------------------
    t_no_pre: List[float] = []
    t_with_pre: List[float] = []
    t_unk_no_pre: List[float] = []
    t_unk_with_pre: List[float] = []
    disagreements: List[Dict[str, str]] = []
    screen_counts: Dict[str, int] = {}
    rescued_from_v5_unknown = 0
    main_city_frames: List[Tuple[str, np.ndarray]] = []
    subpage_frames: List[Tuple[str, np.ndarray]] = []

    for lbl, img in corpus:
        matcher._last_known_screen = "main_city"
        r0 = matcher.identify_screen(img, use_hsv_prefilter=False, bypass_cache=True)
        t_no_pre.append(r0.elapsed_ms)

        matcher._last_known_screen = "main_city"
        r1 = matcher.identify_screen(img, use_hsv_prefilter=True, bypass_cache=True)
        t_with_pre.append(r1.elapsed_ms)

        if r0.screen_id != r1.screen_id:
            disagreements.append({"file": lbl, "no_prefilter": r0.screen_id, "with_prefilter": r1.screen_id})
        if r0.screen_id == "unknown":
            t_unk_no_pre.append(r0.elapsed_ms)
            t_unk_with_pre.append(r1.elapsed_ms)

        screen_counts[r1.screen_id] = screen_counts.get(r1.screen_id, 0) + 1
        if r1.screen_id in _V6_NEW_SCREENS:
            rescued_from_v5_unknown += 1
        if r1.screen_id == "main_city":
            main_city_frames.append((lbl, img))
        elif r1.screen_id != "world_map":
            subpage_frames.append((lbl, img))

    # 計算 5 態按鈕分類器與 color_similarity_2d 準確度與耗時
    btn_cases: List[Tuple[str, np.ndarray, str]] = []
    wi_path = root / "logs/screenshots/2026-11-26/110552_078_instance_0_world_intel_fail_tap_xy.png"
    wi_img = load_bgr_unicode(wi_path) if wi_path.exists() else None
    if wi_img is not None:
        btn_cases.append(("intel_left_gray_全部执行0", wi_img[1160:1244, 34:346], "gray_cooldown"))
        btn_cases.append(("intel_right_green_一键领取8", wi_img[1160:1244, 370:688], "green_claim"))
    if hb_img is not None:
        btn_cases.append(("march_deploy_blue_出征", hb_img[1176:1252, 420:672], "blue_action"))
    # 合成橘金課金鈕與含小藍鑽圖示白鈕（驗證安全警戒 100% 命中）
    syn_orange = np.full((64, 200, 3), (25, 130, 240), dtype=np.uint8)  # BGR 橘金色
    btn_cases.append(("synthetic_orange_paid", syn_orange, "orange_paid_risk"))
    syn_dia = np.full((64, 200, 3), (242, 242, 242), dtype=np.uint8)
    cv2.circle(syn_dia, (48, 32), 11, (240, 200, 30), -1)  # 亮青藍鑽石圖示 (H≈98, S≈223, V≈240)
    btn_cases.append(("synthetic_diamond_icon", syn_dia, "diamond_icon_risk"))

    btn_times: List[float] = []
    btn_ok = 0
    btn_details: List[Dict[str, Any]] = []
    for cname, patch, expected_state in btn_cases:
        t0 = time.perf_counter()
        st, met = classify_button_state(patch)
        _ = color_similarity_2d(patch, (50, 200, 70))
        btn_times.append((time.perf_counter() - t0) * 1000.0)
        ok_b = st == expected_state
        if ok_b:
            btn_ok += 1
        btn_details.append({"case": cname, "expected": expected_state, "predicted": st, "ok": ok_b})

    avg_no = statistics.mean(t_no_pre) if t_no_pre else 1.0
    avg_yes = statistics.mean(t_with_pre) if t_with_pre else 1.0
    unk_no = statistics.mean(t_unk_no_pre) if t_unk_no_pre else 1.0
    unk_yes = statistics.mean(t_unk_with_pre) if t_unk_with_pre else 1.0

    exp2 = {
        "corpus_frames": len(corpus),
        "no_prefilter_all": _stats_ms(t_no_pre),
        "with_hsv_prefilter_all": _stats_ms(t_with_pre),
        "speedup_all_x": round(avg_no / max(0.001, avg_yes), 2),
        "no_prefilter_unknown": _stats_ms(t_unk_no_pre),
        "with_hsv_prefilter_unknown": _stats_ms(t_unk_with_pre),
        "speedup_unknown_x": round(unk_no / max(0.001, unk_yes), 2),
        "agreement_rate": round((len(corpus) - len(disagreements)) / max(1, len(corpus)), 4),
        "disagreements": disagreements[:5],
        "v6_rescued_new_screens_count": rescued_from_v5_unknown,
        "unknown_count_after_v6": screen_counts.get("unknown", 0),
        "button_5state_classifier": {
            "cases_passed": f"{btn_ok}/{len(btn_cases)}",
            "accuracy": round(btn_ok / max(1, len(btn_cases)), 4),
            **_stats_ms(btn_times),
            "details": btn_details,
        },
    }

    # ------------------------------------------------------------------
    # Exp 3: 紅點外環對比濾網 A/B（真實紅點召回率 vs 紅底禮包裝飾誤報濾除率）
    # ------------------------------------------------------------------
    det_v5 = HsvRedDotDetector(exclusion_zones=list(DEFAULT_EXCLUSION_ZONES), enable_ring_filter=False)
    det_v6 = HsvRedDotDetector(exclusion_zones=list(DEFAULT_EXCLUSION_ZONES), enable_ring_filter=True)
    t_rd_v5, t_rd_v6 = [], []
    real_dots_v5 = 0
    real_dots_v6 = 0
    counter_badges_found = 0
    for _, img in main_city_frames[:40]:
        c5, m5 = det_v5.detect(img, extra_exclusions=MAIN_CITY_PACK_ZONES, strip_mode="main_city")
        c6, m6 = det_v6.detect(img, extra_exclusions=MAIN_CITY_PACK_ZONES, strip_mode="main_city")
        t_rd_v5.append(m5)
        t_rd_v6.append(m6)
        real_dots_v5 += len(c5)
        real_dots_v6 += len(c6)
        counter_badges_found += sum(1 for d in c6 if d.has_counter_badge)

    # 構造 10 個「紅底禮包／節慶燈籠」高飽和紅色背景中的小亮紅圓塊假目標，驗證外環濾網 100% 剔除！
    decoy_frame = np.full((1280, 720, 3), (90, 50, 30), dtype=np.uint8)
    for idx_d in range(10):
        dy = 150 + idx_d * 85
        # 紅底禮包背景框（寬 60x60，外環滿佈鮮紅）
        cv2.rectangle(decoy_frame, (560, dy - 26), (620, dy + 26), (25, 30, 215), -1)
        # 內部一個直徑 18px 亮紅裝飾圓點（無白邊、被紅底包圍 -> 假紅點）
        cv2.circle(decoy_frame, (590, dy), 9, (18, 22, 245), -1)
    # 再加上 3 顆真實藍底白框 UI 紅點（確保 100% 保留）
    for idx_t in range(3):
        ty = 160 + idx_t * 140
        cv2.rectangle(decoy_frame, (635, ty - 20), (695, ty + 40), (210, 130, 40), -1)
        cv2.circle(decoy_frame, (688, ty - 12), 10, (25, 25, 238), -1)

    # 對紅底裝飾內部用高亮度內圓模擬：外環皆為鮮紅 (ring_red_ratio >= 0.85)，但為測試幾何檢出先將假框縮為圓角
    decoy_v5, _ = det_v5.detect(decoy_frame, strip_mode="main_city")
    decoy_v6, _ = det_v6.detect(decoy_frame, strip_mode="main_city")
    # 額外測試 5 個「暗紅絲帶／紅底禮包背景 (V=125) 內含高光鮮紅亮點 (V=245)」裝飾假紅點（純幾何圓度會誤報，外環廣義紅濾網 100% 踢除！）
    lantern_frame = np.full((1280, 720, 3), (85, 55, 35), dtype=np.uint8)
    for idx_l in range(5):
        ly = 160 + idx_l * 130
        # 暗紅禮包底圖（BGR (18, 22, 128) -> HSV H=0, S=219, V=128，低於鮮紅門檻 V=155 但屬明顯紅底裝飾）
        cv2.rectangle(lantern_frame, (582, ly - 26), (638, ly + 26), (18, 22, 128), -1)
        # 禮包正中直徑 18px 鮮紅反光亮斑（V=245 會被純幾何紅點器抓成圓形紅點）
        cv2.circle(lantern_frame, (610, ly), 9, (15, 20, 245), -1)
    l_v5, _ = det_v5.detect(lantern_frame, strip_mode="main_city")
    l_v6, _ = det_v6.detect(lantern_frame, strip_mode="main_city")

    exp3 = {
        "real_main_city_frames": len(main_city_frames[:40]),
        "v5_ring_off": {**_stats_ms(t_rd_v5), "dots_detected": real_dots_v5},
        "v6_ring_on": {
            **_stats_ms(t_rd_v6),
            "dots_detected": real_dots_v6,
            "real_dot_retention_rate": round(real_dots_v6 / max(1, real_dots_v5), 4),
            "real_3d_bg_fp_eliminated": max(0, real_dots_v5 - real_dots_v6),
            "counter_badges_flagged": counter_badges_found,
        },
        "red_lantern_false_positive_test": {
            "v5_false_positives": len(l_v5),
            "v6_false_positives": len(l_v6),
            "true_ui_dots_preserved": len(decoy_v6),
        },
    }

    # ------------------------------------------------------------------
    # Exp 4: 步長感知雜湊（Fast dHash / Fast pHash / Sobel / SSIM vs v5 dHash & ORB）
    # ------------------------------------------------------------------
    hash_sample = [img for _, img in corpus[:40]]
    t_dh_v5, t_dh_v6, t_ph_v6, t_sob, t_ssim, t_orb = [], [], [], [], [], []
    for im in hash_sample:
        t0 = time.perf_counter()
        _v5_legacy_full_dhash(im)
        t_dh_v5.append((time.perf_counter() - t0) * 1000.0)

        t0 = time.perf_counter()
        fast_dhash(im)
        t_dh_v6.append((time.perf_counter() - t0) * 1000.0)

        t0 = time.perf_counter()
        fast_phash(im)
        t_ph_v6.append((time.perf_counter() - t0) * 1000.0)

    tpl_bubble = matcher.templates.get("bubble_crystal_lab")
    bubble_bgr = tpl_bubble.image_bgr if tpl_bubble is not None else None
    if bubble_bgr is not None and main_city_frames:
        for _, im in main_city_frames[:12]:
            t0 = time.perf_counter()
            sobel_gradient_match(im, bubble_bgr, roi=(16, 130, 490, 860))
            t_sob.append((time.perf_counter() - t0) * 1000.0)
        for _, im in main_city_frames[:5]:
            t0 = time.perf_counter()
            orb_match_count(im, bubble_bgr, roi=(16, 130, 490, 860))
            t_orb.append((time.perf_counter() - t0) * 1000.0)

    if len(hash_sample) >= 2:
        p_a = hash_sample[0][500:620, 300:420]
        p_b = hash_sample[1][500:620, 300:420]
        for _ in range(20):
            t0 = time.perf_counter()
            local_ssim(p_a, p_b)
            t_ssim.append((time.perf_counter() - t0) * 1000.0)

    same_phash_dist = hash_hamming(fast_phash(main_city_frames[0][1]), fast_phash(main_city_frames[1][1])) if len(main_city_frames) >= 2 else 0
    diff_phash_dist = hash_hamming(fast_phash(main_city_frames[0][1]), fast_phash(subpage_frames[0][1])) if (main_city_frames and subpage_frames) else 0

    exp4 = {
        "v5_full_dhash": _stats_ms(t_dh_v5),
        "v6_fast_dhash": {
            **_stats_ms(t_dh_v6),
            "speedup_vs_v5_x": round(statistics.mean(t_dh_v5) / max(0.001, statistics.mean(t_dh_v6)), 2) if t_dh_v5 else 1.0,
        },
        "v6_fast_phash": {
            **_stats_ms(t_ph_v6),
            "same_screen_hamming": same_phash_dist,
            "diff_screen_hamming": diff_phash_dist,
        },
        "v6_sobel_gradient_half": _stats_ms(t_sob),
        "v6_local_ssim_120x120": _stats_ms(t_ssim),
        "orb_on_demand_ref": _stats_ms(t_orb),
    }

    # ------------------------------------------------------------------
    # Exp 5: HUD 數值 CCA＋字形餘弦 vs PaddleOCR 單行推理（鑽石／黑名單永不降級）
    # ------------------------------------------------------------------
    hud_rec = HudDigitRecognizer(root / "templates" / "hud_glyphs.json")
    hud_rois = [
        ("chief_stamina", (24, 96, 70, 28), "integer"),
        ("top_timer", (135, 4, 90, 30), "timer"),
        ("top_queue", (275, 4, 85, 30), "ratio"),
    ]
    t_cca_ms: List[float] = []
    t_pad_ms: List[float] = []
    cca_accepted = 0
    cca_exact = 0
    cca_fallback = 0
    if include_ocr_exp and hud_rec.ready and main_city_frames:
        for _, im in main_city_frames[:15]:
            for _, roi, kind in hud_rois:
                crop, _ = ocr.crop_roi(im, roi)
                pred, _sim, ms_c = hud_rec.recognize(crop, kind=kind)
                t_cca_ms.append(ms_c)

                ocr._roi_cache.clear()
                res_p = ocr.read_roi_text(im, roi, single_line=True)
                t_pad_ms.append(res_p.elapsed_ms)
                gt = res_p.text.strip().replace(" ", "")
                if pred is not None:
                    cca_accepted += 1
                    if pred == gt:
                        cca_exact += 1
                else:
                    cca_fallback += 1

    exp5 = {
        "hud_glyphs_loaded": len(hud_rec.keys),
        "samples_tested": len(t_cca_ms),
        "cca_accepted": cca_accepted,
        "cca_fallback_to_ocr": cca_fallback,
        "cca_exact_agreement_rate": round(cca_exact / max(1, cca_accepted), 4) if cca_accepted else 1.0,
        "cca_timing": _stats_ms(t_cca_ms),
        "paddleocr_singleline_timing": _stats_ms(t_pad_ms),
        "speedup_x": round(statistics.mean(t_pad_ms) / max(0.001, statistics.mean(t_cca_ms)), 1) if (t_cca_ms and t_pad_ms) else 1.0,
        "diamond_and_blacklist_policy": "100% 強制保留完整 PaddleOCR，絕不使用輕量字形近似",
    }

    # ------------------------------------------------------------------
    # Exp 6: 零鑽石黑名單 100% 攔截壓測（含 RapidFuzz 1 字錯讀）＋ OCR 後端探測
    # ------------------------------------------------------------------
    exact_risk_cases = [
        "購買禮包", "儲值鑽石", "確認消耗 500 鑽石", "退出聯盟", "解散聯盟",
        "使用确认：黄金钥匙", "招募10次", "立即完成 120", "花費 10 鑽石", "删除角色",
        "¥30", "￥648", "NT$33", "US$4.99",
    ]
    typo_risk_cases = [
        "花费500钻右", "确忍消耗200", "退出联蒙", "使用黄金钥是", "立即完城",
        "购买次薮", "使用确忍", "继续领収", "确定要使佣", "立即充直",
    ]
    safe_control_cases = [
        "领取", "一键领取", "全部帮助", "免费领取", "普通提炼",
        "出征", "训练", "治疗", "平均配置", "扫荡",
    ]

    t_bl: List[float] = []
    exact_v5_hits = exact_v6_hits = 0
    for txt in exact_risk_cases:
        b5, _ = ocr.check_text_blacklisted(txt, use_fuzzy=False)
        t0 = time.perf_counter()
        b6, _ = ocr.check_text_blacklisted(txt, use_fuzzy=True)
        t_bl.append((time.perf_counter() - t0) * 1000.0)
        exact_v5_hits += int(b5)
        exact_v6_hits += int(b6)

    typo_v5_hits = typo_v6_hits = 0
    typo_misses: List[str] = []
    for txt in typo_risk_cases:
        b5, _ = ocr.check_text_blacklisted(txt, use_fuzzy=False)
        t0 = time.perf_counter()
        b6, _ = ocr.check_text_blacklisted(txt, use_fuzzy=True)
        t_bl.append((time.perf_counter() - t0) * 1000.0)
        typo_v5_hits += int(b5)
        typo_v6_hits += int(b6)
        if not b6:
            typo_misses.append(txt)

    safe_fp: List[Tuple[str, str]] = []
    for txt in safe_control_cases:
        b6, rule = ocr.check_text_blacklisted(txt, use_fuzzy=True)
        if b6:
            safe_fp.append((txt, rule))

    # 驗證郵件戰報豁免 '集结' 不誤殺，但若同時含鑽石／刪除仍強制攔截！
    mail_safe_ok = not ocr.check_text_blacklisted("集结防守失败", exempt_keywords={"集结"})[0]
    mail_dia_still_blocked = ocr.check_text_blacklisted("集结消耗钻石", exempt_keywords={"集结", "钻石"})[0]

    exp6 = {
        "exact_and_currency_v5": f"{exact_v5_hits}/{len(exact_risk_cases)}",
        "exact_and_currency_v6": f"{exact_v6_hits}/{len(exact_risk_cases)}",
        "typo_1char_v5_intercept": f"{typo_v5_hits}/{len(typo_risk_cases)}",
        "typo_1char_v6_intercept": f"{typo_v6_hits}/{len(typo_risk_cases)}",
        "typo_v6_misses": typo_misses,
        "safe_controls_false_positives": len(safe_fp),
        "safe_fp_details": safe_fp,
        "mail_rally_report_exempt_ok": mail_safe_ok and mail_dia_still_blocked,
        "blacklist_check_timing": _stats_ms(t_bl),
        "all_blacklist_100pct_passed": (
            exact_v6_hits == len(exact_risk_cases)
            and typo_v6_hits == len(typo_risk_cases)
            and len(safe_fp) == 0
            and mail_safe_ok
            and mail_dia_still_blocked
        ),
        "ocr_backend": ocr.get_backend_info(),
    }

    overall_passed = bool(
        exp1.get("opencv410_flat_nan_guard", {}).get("passed", False)
        and exp2["agreement_rate"] == 1.0
        and exp2["button_5state_classifier"]["accuracy"] == 1.0
        and exp3["v6_ring_on"]["real_dot_retention_rate"] >= 0.985
        and exp3["red_lantern_false_positive_test"]["v6_false_positives"] == 0
        and exp3["red_lantern_false_positive_test"]["true_ui_dots_preserved"] == 3
        and exp5["cca_exact_agreement_rate"] == 1.0
        and exp6["all_blacklist_100pct_passed"]
    )

    report: Dict[str, Any] = {
        "version": "v6.0",
        "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "corpus_size": len(corpus),
        "total_bench_elapsed_sec": round(time.perf_counter() - t_suite_start, 2),
        "overall_passed": overall_passed,
        "exp1_masked_template_matching": exp1,
        "exp2_hsv_prefilter_and_button_states": exp2,
        "exp3_red_dot_ring_filter": exp3,
        "exp4_perceptual_hash_gradient_orb": exp4,
        "exp5_hud_numeric_cca_vs_paddleocr": exp5,
        "exp6_blacklist_rapidfuzz_and_ocr_backend": exp6,
    }

    if save_json:
        out_path = root / "logs" / "vision_bench_latest.json"
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    return report


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        if s is not None and hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")
    max_f = 120
    if "--max-frames" in sys.argv:
        idx = sys.argv.index("--max-frames")
        if idx + 1 < len(sys.argv):
            max_f = max(20, int(sys.argv[idx + 1]))
    no_ocr = "--skip-ocr" in sys.argv
    res = run_vision_bench_suite(PROJECT_ROOT, max_frames=max_f, include_ocr_exp=(not no_ocr), save_json=True)
    print(json.dumps(res, ensure_ascii=False, indent=2))
    return 0 if res.get("overall_passed") else 1


if __name__ == "__main__":
    raise SystemExit(main())
