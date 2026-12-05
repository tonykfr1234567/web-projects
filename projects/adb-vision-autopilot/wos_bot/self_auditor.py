"""每 5 分鐘規則合規自我稽核 ＋ 持續探索學習新介面設計引擎（wos_bot/self_auditor.py）。

對應使用者鐵律：
1. 每 5 分鐘（300 秒）自我檢查是否嚴格遵守所有規則：
   - 規則 A（零鑽石紅線）：即時 OCR 核對主城右上角鑽石水位，嚴禁減少；若異常掉數立即記 CRITICAL 並啟動保護。
   - 規則 B（5 分鐘全紅點必檢）：強制驗證所有紅點冷卻 <= 300 秒，稽核主城殘留紅點與消除進度。
   - 規則 C（非鑽石資源妥善利用）：檢核體力（情報燈塔／野怪／寵物尋寶）、遊歷補給、兵營練兵、科研、傷兵、煉晶、聯盟科技是否有效運作。
   - 規則 D（持續學習不同設計）：自動紀錄遇到的未知活動畫面指紋（標題 OCR、彩色按鈕、紅點座標）至 `screen_graph/discovered_ui_designs.json`，
     並在安全零鑽石邊界內持續蒸餾最短路徑至 `screen_graph/optimal_red_dot_paths.json`。
2. 每次 5 分鐘稽核結果落地寫入 `logs/five_min_audit.jsonl`，供每日技能蒸餾器彙整寫入 Skill。
"""

from __future__ import annotations

import hashlib
import json
import re
import time
from datetime import datetime
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np

from .path_optimizer import MAX_PATROL_COOLDOWN_SEC
from .vision.fast_features import fast_phash, hash_hamming
from .vision.red_dot import DEFAULT_EXCLUSION_ZONES, MAIN_CITY_PACK_ZONES, HsvRedDotDetector


def parse_cn_number(raw: str) -> Optional[int]:
    """將遊戲數值字串（如 '105.2万'、'538,424,511'、'538.614.921'、'680'）轉為精確整數。"""
    if not raw:
        return None
    s = raw.strip().replace(",", "").replace("，", "").replace(" ", "")
    m_wan = re.search(r"(\d+(?:\.\d+)?)\s*[万萬wW]", s)
    if m_wan:
        return int(round(float(m_wan.group(1)) * 10000.0))
    m_yi = re.search(r"(\d+(?:\.\d+)?)\s*[亿億]", s)
    if m_yi:
        return int(round(float(m_yi.group(1)) * 100000000.0))
    # 若 OCR 把千分位逗號誤讀成多個小數點（如 '538.614.921'），先合併點號再取整數
    if s.count(".") >= 2:
        s = s.replace(".", "")
    m_int = re.search(r"(\d+)", s)
    if m_int:
        return int(m_int.group(1))
    return None


class FiveMinuteSelfAuditor:
    """持續不中斷的 5 分鐘規則合規自檢器與未知介面設計自動紀錄器。"""

    def __init__(self, root_dir: Path, logger: Any) -> None:
        self.root_dir = Path(root_dir)
        self.log = logger
        self.audit_log_path = self.root_dir / "logs" / "five_min_audit.jsonl"
        self.diamond_guard_path = self.root_dir / "logs" / "diamond_guard.json"
        self.discovered_ui_path = self.root_dir / "screen_graph" / "discovered_ui_designs.json"
        self.detector = HsvRedDotDetector(
            exclusion_zones=list(DEFAULT_EXCLUSION_ZONES) + list(MAIN_CITY_PACK_ZONES)
        )
        self.last_audit_mono: float = 0.0
        self.audit_interval_sec: float = 300.0
        self._window_tasks: Dict[str, Dict[str, int]] = {}
        self._window_unknowns: int = 0
        self._window_deny_hits: int = 0
        self._guard_state: Dict[str, Any] = self._load_json(self.diamond_guard_path)
        self._discovered_ui: Dict[str, Any] = self._load_json(self.discovered_ui_path)

    @staticmethod
    def _load_json(path: Path) -> Dict[str, Any]:
        if not path.exists():
            return {}
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            return data if isinstance(data, dict) else {}
        except Exception:
            return {}

    @staticmethod
    def _save_json(path: Path, payload: Dict[str, Any]) -> None:
        try:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
        except Exception:
            pass

    def is_due(self) -> bool:
        return (time.perf_counter() - self.last_audit_mono) >= self.audit_interval_sec

    def record_task_outcomes(self, task_key: str, outcomes: List[Dict[str, Any]]) -> None:
        """累積 5 分鐘視窗內的任務成敗統計，用於每 5 分鐘自我驗收。"""
        st = self._window_tasks.setdefault(task_key, {"runs": 0, "steps": 0, "ok": 0, "fail": 0})
        st["runs"] += 1
        for o in outcomes:
            st["steps"] += 1
            if o.get("success"):
                st["ok"] += 1
            else:
                st["fail"] += 1
            if o.get("screen_after") == "unknown":
                self._window_unknowns += 1
            if o.get("screen_before") in ("alliance_manage_deny_screen", "player_city_popup", "diamond_donate_confirm_popup"):
                self._window_deny_hits += 1

    def record_unknown_ui_design(self, frame: np.ndarray, ocr: Any, task_hint: str = "") -> Optional[str]:
        """記錄新遇到的未知介面設計指紋（去數字正規化標題 ＋ Fast pHash 合併去重），濾除黑幕過場避免雜訊膨脹。"""
        if frame is None or frame.size == 0:
            return None
        try:
            # 過濾純黑／純白過場動畫幀，避免污染 discovered_ui_designs.json
            sample = frame[::16, ::16]
            if float(sample.mean()) < 26.0 or float(sample.std()) < 10.0:
                return None

            raw_top = ocr.normalize_zh(ocr.read_roi_text(frame, (70, 8, 420, 68), single_line=True).text).strip()
            raw_banner = ocr.normalize_zh(ocr.read_roi_text(frame, (18, 175, 420, 75), single_line=True).text).strip()
            # P2-1 修復：剝離即時倒數、煤礦／鑽石數字與雜訊標點，防止同一介面依時間膨脹成數十筆重複指紋！
            top_title = re.sub(r"[\d\.,:/\\xX亿万萬%+\-\s·\(\)（）]+", "", raw_top).strip()
            banner_title = re.sub(r"[\d\.,:/\\xX亿万萬%+\-\s·\(\)（）]+", "", raw_banner).strip()
            label = f"{top_title}|{banner_title}".strip("|")
            if len(label) < 2:
                return None

            ui_ph = fast_phash(frame)
            designs = self._discovered_ui.setdefault("designs", {})
            now_iso = datetime.now().strftime("%Y-%m-%d %H:%M:%S")

            # 先檢查是否與既有設計具相同正規化標題或 pHash 漢明距離 <= 6（直接合併計數不另建重複鍵）
            matched_uid: Optional[str] = None
            for exist_id, exist_rec in designs.items():
                ex_top = re.sub(r"[\d\.,:/\\xX亿万萬%+\-\s·\(\)（）]+", "", str(exist_rec.get("top_title", ""))).strip()
                ex_ban = re.sub(r"[\d\.,:/\\xX亿万萬%+\-\s·\(\)（）]+", "", str(exist_rec.get("banner_title", ""))).strip()
                ex_lbl = f"{ex_top}|{ex_ban}".strip("|")
                ex_ph = str(exist_rec.get("ui_phash", ""))
                if (ex_lbl and ex_lbl == label) or (ex_ph and hash_hamming(ex_ph, ui_ph) <= 6):
                    matched_uid = exist_id
                    break

            cboxes = ocr.find_colorful_button_boxes(frame, (20, 140, 680, 1120))[:8]
            btn_sigs: List[Dict[str, Any]] = []
            for bx, by, bw, bh in cboxes:
                txt = ocr.normalize_zh(ocr.read_roi_text(frame, (bx, by, bw, bh), single_line=True).text).strip()
                btn_sigs.append({"xy": [bx + bw // 2, by + bh // 2], "bbox": [bx, by, bw, bh], "text": txt})

            uid = matched_uid or hashlib.sha1(label.encode("utf-8")).hexdigest()[:12]
            rec = designs.get(uid)
            if rec is None:
                designs[uid] = {
                    "id": uid,
                    "top_title": top_title,
                    "banner_title": banner_title,
                    "ui_phash": ui_ph,
                    "first_seen": now_iso,
                    "last_seen": now_iso,
                    "seen_count": 1,
                    "task_hint": task_hint,
                    "buttons": btn_sigs,
                }
            else:
                rec["last_seen"] = now_iso
                rec["seen_count"] = int(rec.get("seen_count", 0)) + 1
                rec["ui_phash"] = ui_ph
                if btn_sigs:
                    rec["buttons"] = btn_sigs

            self._discovered_ui["updated_at"] = now_iso
            self._discovered_ui["total_designs"] = len(designs)
            self._save_json(self.discovered_ui_path, self._discovered_ui)
            return uid
        except Exception:
            return None

    def run_audit(self, fsm: Any, force: bool = False) -> Dict[str, Any]:
        """執行一次完整的每 5 分鐘規則合規自我檢查，回傳結構化稽核報告並寫入 five_min_audit.jsonl。"""
        self.last_audit_mono = time.perf_counter()
        now_iso = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        today_str = datetime.now().strftime("%Y-%m-%d")
        violations: List[str] = []
        recommendations: List[str] = []
        score = 100

        # 1) 取得目前主城畫面（若不在主城則盡量觀察現狀，不強制干擾正在執行的流程）
        obs = fsm.observe_screen(allow_vlm=False)
        frame = obs.snapshot.frame
        on_city = obs.screen_id == "main_city"

        dia_raw = ""
        dia_val: Optional[int] = None
        power_raw = ""
        power_val: Optional[int] = None
        stamina_val: Optional[int] = None
        city_dots: List[List[int]] = []

        if on_city:
            dia_raw = fsm.ocr.read_roi_text(frame, (575, 2, 110, 34), single_line=True).text.strip()
            dia_val = parse_cn_number(dia_raw)
            power_raw = fsm.ocr.read_roi_text(frame, (132, 42, 150, 36), single_line=True).text.strip()
            power_val = parse_cn_number(power_raw)
            prev_pow = self._guard_state.get("last_power")
            if power_val is not None and isinstance(prev_pow, int) and prev_pow > 1_000_000:
                if power_val > prev_pow * 2 or power_val < prev_pow // 2:
                    power_val = prev_pow
            stamina_val, _ = fsm.ocr.read_hud_integer(frame, (24, 96, 70, 28))
            dots, _ = self.detector.detect(frame, strip_mode="main_city")
            city_dots = [list(d.center) for d in sorted(dots, key=lambda c: (c.center[1], c.center[0]))]

            # 2) 規則 A：零鑽石紅線稽核（允許「万」顯示單位 ±2000 進位誤差，嚴防真正花費鑽石！）
            if dia_val is not None and dia_val >= 10000:
                day_base = self._guard_state.get("day_baselines", {}).get(today_str)
                prev_val = self._guard_state.get("last_diamonds")
                hwm = self._guard_state.get("high_water_mark", dia_val)

                if day_base is None:
                    self._guard_state.setdefault("day_baselines", {})[today_str] = dia_val
                    day_base = dia_val
                if prev_val is not None and dia_val < (int(prev_val) - 2000):
                    # v6.31/v6.33 單影格側欄淡出遮擋二次複檢（如 106.5万 首字被暫遮誤讀 06.5万）：先等 450ms，若仍為開頭零且戰力 N/A 再等 600ms 重讀一次，真掉鑽照常嚴格攔截！
                    for wait_retry in (0.45, 0.65):
                        time.sleep(wait_retry)
                        obs_re = fsm.observe_screen(allow_vlm=False)
                        if obs_re.screen_id == "main_city":
                            re_dia_raw = fsm.ocr.read_roi_text(obs_re.snapshot.frame, (575, 2, 110, 34), single_line=True).text.strip()
                            re_dia_val = parse_cn_number(re_dia_raw)
                            if re_dia_val is not None and re_dia_val >= 10000:
                                dia_raw, dia_val = re_dia_raw, re_dia_val
                            if power_val is None:
                                re_pow_raw = fsm.ocr.read_roi_text(obs_re.snapshot.frame, (132, 42, 150, 36), single_line=True).text.strip()
                                re_pow_val = parse_cn_number(re_pow_raw)
                                if re_pow_val is not None:
                                    power_raw, power_val = re_pow_raw, re_pow_val
                        if dia_val >= (int(prev_val) - 2000):
                            break
                is_truncated_zero = bool(dia_raw.startswith("0") and power_val is None and prev_val is not None and int(prev_val) >= 100000)
                if prev_val is not None and dia_val < (int(prev_val) - 2000) and not is_truncated_zero:
                    msg = f"CRITICAL_DIAMOND_DROP: 鑽石由 {prev_val} 降至 {dia_val} ({dia_raw})"
                    violations.append(msg)
                    score -= 45
                    self.log.error("[5分鐘合規自檢] %s", msg)
                elif is_truncated_zero:
                    self.log.info("[5分鐘合規自檢] 略過單影格遮擋截頭鑽石讀數 (%s, 戰力=N/A)，沿用前值 %s", dia_raw, prev_val)
                    dia_val = int(prev_val)
                    dia_raw = str(self._guard_state.get("last_diamonds_raw", dia_raw))
                if dia_val > int(hwm):
                    hwm = dia_val

                self._guard_state["last_diamonds"] = dia_val
                self._guard_state["last_diamonds_raw"] = dia_raw
                self._guard_state["high_water_mark"] = hwm
                self._guard_state["last_power"] = power_val
                self._guard_state["updated_at"] = now_iso
                self._save_json(self.diamond_guard_path, self._guard_state)

        # 3) 規則 B：驗證全部紅點冷卻時間 <= 300 秒（5 分鐘）
        clamped_cd = 0
        now_ts = time.time()
        for dk, rec in list(fsm.path_optimizer.red_dots.items()):
            cd = float(rec.get("cooldown_until", 0.0))
            if cd > now_ts + MAX_PATROL_COOLDOWN_SEC + 1.0:
                rec["cooldown_until"] = round(now_ts + MAX_PATROL_COOLDOWN_SEC, 2)
                clamped_cd += 1
        if clamped_cd > 0:
            fsm.path_optimizer._dirty = True
            fsm.path_optimizer.save()
            recommendations.append(f"自動校正 {clamped_cd} 筆超過 300 秒之紅點冷卻回 5 分鐘上限")

        # 4) 規則 C：統計過去 5 分鐘任務成敗與未知畫面率
        total_steps = sum(v["steps"] for v in self._window_tasks.values())
        total_ok = sum(v["ok"] for v in self._window_tasks.values())
        total_fail = sum(v["fail"] for v in self._window_tasks.values())
        success_rate = round((100.0 * total_ok / total_steps), 1) if total_steps > 0 else 100.0

        if total_steps >= 10 and success_rate < 65.0:
            score -= 15
            recommendations.append(f"最近 5 分鐘動作成功率偏低 ({success_rate}%)，建議檢視高失敗動作權重")
        if self._window_unknowns >= 8:
            score -= 10
            recommendations.append(f"最近 5 分鐘出現 {self._window_unknowns} 次未知畫面，已登錄新介面指紋待學習")
        if self._window_deny_hits > 0:
            recommendations.append(f"安全防線已攔截 {self._window_deny_hits} 次禁區畫面（退盟／鑽石確認／玩家城）")

        # 5) 規則 D：檢查非鑽石資源利用建議（高體力提醒情報燈塔）
        if stamina_val is not None and stamina_val >= 160:
            recommendations.append(f"領主體力充足 ({stamina_val})，將自動排程情報燈塔與野怪轉化為碎片與火晶")

        score = max(0, min(100, score))
        record = {
            "ts": now_iso,
            "date": today_str,
            "forced": force,
            "screen": obs.screen_id,
            "diamonds_raw": dia_raw,
            "diamonds_val": dia_val,
            "power_raw": power_raw,
            "power_val": power_val,
            "stamina": stamina_val,
            "main_city_red_dots_count": len(city_dots),
            "main_city_red_dots": city_dots,
            "window_tasks": self._window_tasks,
            "window_steps": total_steps,
            "window_success_rate_pct": success_rate,
            "window_unknowns": self._window_unknowns,
            "window_deny_intercepts": self._window_deny_hits,
            "clamped_cooldowns": clamped_cd,
            "discovered_ui_total": len((self._discovered_ui.get("designs") or {})),
            "rule_violations": violations,
            "recommendations": recommendations,
            "compliance_score": score,
        }

        try:
            self.audit_log_path.parent.mkdir(parents=True, exist_ok=True)
            with self.audit_log_path.open("a", encoding="utf-8") as fh:
                fh.write(json.dumps(record, ensure_ascii=False) + "\n")
        except Exception:
            pass

        self.log.info(
            "[5分鐘規則合規自檢] 分數=%d/100 | 鑽石=%s | 戰力=%s | 體力=%s | 主城紅點=%d | 近5分步驟=%d(成功率%.1f%%) | 違規=%d",
            score,
            dia_raw or "N/A",
            power_raw or "N/A",
            stamina_val if stamina_val is not None else "N/A",
            len(city_dots),
            total_steps,
            success_rate,
            len(violations),
        )

        # 重置 5 分鐘滾動視窗計數器
        self._window_tasks = {}
        self._window_unknowns = 0
        self._window_deny_hits = 0
        return record
