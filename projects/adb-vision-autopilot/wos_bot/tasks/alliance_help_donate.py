"""每日任務模組：聯盟互助與聯盟科技資源捐獻（嚴格零鑽石防護）。

執行流程：
1. 從主城點擊底部「聯盟」（或先順手點懸浮互助氣泡）進入聯盟主選單。
2. 進入「聯盟互助」，若有綠色「全部幫助」按鈕則點擊一鍵幫助盟友，完成後返回聯盟主選單。
3. 進入「聯盟科技」，尋找官員推薦之綠色「大拇指」標章並點開該科技節點。
4. 在捐獻彈窗中雙重驗證（局部右側 ROI 模板比對 ＋ BGR 藍色像素驗證 ＋ 剩餘次數 OCR），
   嚴格只點擊右側藍色「資源捐獻」按鈕，絕不觸碰左側橘色鑽石按鈕！
5. 完成後依序返回主城。
"""

from __future__ import annotations

from ..state_machine import ActionPlan, GameStateMachine, ScreenObservation
from .base import TaskModule


class AllianceHelpDonateTask(TaskModule):
    """自動執行聯盟互助與聯盟科技資源捐獻。"""

    task_key = "alliance_help_donate"
    category = "daily"
    display_name = "聯盟幫助與科技捐獻"
    max_steps_per_run = 28

    def on_start(self, fsm: GameStateMachine) -> None:
        self._help_checked = False
        self._help_clicked = False
        self._chest_checked = False
        self._chest_gift_tab_checked = False
        self._chest_spoil_tab_checked = False
        self._chest_claims = 0
        self._tech_checked = False
        self._menu_wait_ticks = 0
        self._donations_done = 0
        self._max_donations = int(self.task_cfg.get("max_donations_per_run", 6))
        self.helped_allies = False
        self.donate_charges_before: int | None = None
        self.donate_charges_after: int | None = None

    def decide(self, obs: ScreenObservation, step_index: int) -> ActionPlan:
        assert self.fsm is not None
        frame = obs.snapshot.frame
        scr = obs.screen_id

        if scr == "world_map":
            return ActionPlan(
                kind="tap_template",
                template_id="btn_world_to_city",
                expected_screen="main_city",
                reason="從野外返回主城準備執行聯盟互助與捐獻",
                check_blacklist=False,
            )

        if scr == "main_city":
            import time as _time
            from ..city_cache import has_red_badge

            # 若剛才已確認資源捐獻冷卻中，且主城底部聯盟圖示無紅點徽章，0 點擊直接秒跳過！
            if (
                not self._help_checked
                and not self._tech_checked
                and _time.time() < self.fsm.city_cache.tech_donate_ready_at
                and not has_red_badge(frame, (535, 1166, 68, 48), min_pixels=12)
            ):
                return ActionPlan(
                    kind="done",
                    reason="聯盟無互助紅點且資源捐獻尚在恢復冷卻中，零點擊秒跳過",
                )
            if not self._help_checked or not self._tech_checked:
                if _time.time() < self.fsm.city_cache.tech_donate_ready_at:
                    self._tech_checked = True
                return ActionPlan(
                    kind="tap_template",
                    template_id="nav_alliance",
                    expected_screen="alliance_menu",
                    poll_timeout_sec=2.6,
                    reason="點擊主城底部「聯盟」進入聯盟主選單（延長等待防連點穿進右下設置齒輪）",
                    check_blacklist=False,
                )
            return ActionPlan(
                kind="done",
                reason=f"聯盟互助與捐獻完成 (helped={self.helped_allies}, donated={self._donations_done})",
            )

        if scr == "congrats_dismiss_popup":
            return ActionPlan(
                kind="tap_xy",
                target_xy=(360, 1135),
                reason="關閉聯盟寶箱獎勵展示彈窗",
                check_blacklist=False,
            )

        if scr == "alliance_menu":
            from ..city_cache import has_red_badge
            from ..vision.fast_features import fast_gray_std

            # 聯盟介面標題列比下方 8 顆功能按鈕早約 0.4 秒出現；必須等到任一主功能按鈕實際渲染就位再點擊，
            # 絕不在全藍空白載入動畫瞬間以保底座標盲點（防誤觸底排「設置」進入退出聯盟禁區或「聯盟資源兌換」彈窗）！
            m_help_btn = self.fsm.matcher.match_one(frame, "btn_alliance_help_entry")
            m_chest_btn = self.fsm.matcher.match_one(frame, "btn_alliance_chest_entry")
            m_tech_btn = self.fsm.matcher.match_one(frame, "btn_alliance_tech_entry")
            gray_grid_std = fast_gray_std(frame[580:980, 100:620])
            if not (m_help_btn.matched or m_chest_btn.matched or m_tech_btn.matched) and self._menu_wait_ticks < 3:
                self._menu_wait_ticks += 1
                return ActionPlan(
                    kind="wait",
                    poll_timeout_sec=0.45,
                    reason=f"等待聯盟主選單底部功能按鈕網格渲染就位 (gray_std={gray_grid_std:.1f}, tick={self._menu_wait_ticks})",
                    check_blacklist=False,
                )

            if not self._help_checked:
                if has_red_badge(frame, (635, 975, 78, 85), min_pixels=10):
                    if m_help_btn.matched:
                        return ActionPlan(
                            kind="tap_template",
                            template_id="btn_alliance_help_entry",
                            expected_screen="alliance_help_screen",
                            poll_timeout_sec=3.0,
                            reason="進入「聯盟互助」畫面一鍵幫助盟友（v6.67 延至 3.0s）",
                            check_blacklist=False,
                        )
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(516, 1064),
                        expected_screen="alliance_help_screen",
                        poll_timeout_sec=3.0,
                        reason="精準座標保底進入「聯盟互助」(516,1064) 一鍵幫助盟友（v6.67 延至 3.0s）",
                        check_blacklist=False,
                    )
                self._help_checked = True

            if not self._chest_checked:
                if has_red_badge(frame, (635, 575, 78, 85), min_pixels=10):
                    if m_chest_btn.matched:
                        return ActionPlan(
                            kind="tap_template",
                            template_id="btn_alliance_chest_entry",
                            expected_screen="alliance_chest_screen",
                            poll_timeout_sec=3.0,
                            reason="偵測到「聯盟寶箱」紅點，進入一鍵領取戰利品與盟友贈禮（v6.67 延至 3.0s）",
                            check_blacklist=False,
                        )
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(516, 668),
                        expected_screen="alliance_chest_screen",
                        poll_timeout_sec=3.0,
                        reason="精準座標保底進入「聯盟寶箱」(516,668) 領取戰利品與盟友贈禮（v6.67 延至 3.0s）",
                        check_blacklist=False,
                    )
                self._chest_checked = True

            if not self._tech_checked:
                if m_tech_btn.matched:
                    return ActionPlan(
                        kind="tap_template",
                        template_id="btn_alliance_tech_entry",
                        expected_screen="alliance_tech_screen",
                        poll_timeout_sec=2.8,
                        reason="進入「聯盟科技」畫面準備捐獻普通資源（v6.29 延長等待 2.8s 防科技樹拉取逾時）",
                        check_blacklist=False,
                    )
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(516, 932),
                    expected_screen="alliance_tech_screen",
                    poll_timeout_sec=2.8,
                    reason="精準座標保底進入「聯盟科技」(516,932) 準備捐獻普通資源（v6.29 延長等待 2.8s）",
                    check_blacklist=False,
                )
            return ActionPlan(
                kind="tap_xy",
                target_xy=(44, 36),
                expected_screen="main_city",
                poll_timeout_sec=3.5,
                reason="聯盟互助、寶箱與科技捐獻皆已完成，點左上返回箭頭 (44,36) 回主城（v6.67 居中對齊＋延至 3.5s 防 3D 主城載入慢重擊誤點領主頭像）",
                check_blacklist=False,
            )

        if scr == "alliance_chest_screen":
            import cv2
            import numpy as np
            from ..city_cache import has_red_badge
            from ..vision.fast_features import fast_color_excess_ratio

            # 1a) 檢查底部置中綠色「一鍵領取」按鈕（戰利品寶箱分頁 (215, 1138, 290, 92)）
            g_crop = frame[1138:1230, 215:505]
            g_ratio = fast_color_excess_ratio(g_crop, 1, 2, 30, 130)
            if g_ratio >= 0.25 and self._chest_claims < 12:
                self._chest_claims += 1
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 1185),
                    verify_roi=(40, 420, 640, 810),
                    reason="點擊聯盟寶箱「戰利品寶箱」底部置中綠色「一鍵領取」",
                    check_blacklist=False,
                )

            # 1b) 檢查底部右側綠色「一鍵領取」按鈕（盟友贈禮分頁因左側有匿名勾選框，按鈕右移至 (595, 1185)！）
            gr_crop = frame[1145:1230, 505:690]
            gr_ratio = fast_color_excess_ratio(gr_crop, 1, 2, 30, 130)
            if gr_ratio >= 0.25 and self._chest_claims < 12:
                self._chest_claims += 1
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(595, 1185),
                    verify_roi=(40, 420, 640, 810),
                    reason="點擊聯盟寶箱「盟友贈禮」右下綠色「一鍵領取」(595,1185)",
                    check_blacklist=False,
                )

            # 1c) v6.15 實圖修復 + v6.52 Benchmark AS2a：複用 bhsv 切片免二次 cvtColor＋TLS dst=＋早退（1,061.63->938.95ms 快 1.13x、0 誤差）
            if self._chest_claims < 12:
                ac_buf = getattr(self, "_ac_hsv_buf", None)
                if ac_buf is None:
                    ac_buf = (
                        np.empty((560, 160, 3), dtype=np.uint8),
                        np.empty((560, 160), dtype=np.uint8),
                        np.array([38, 100, 110], dtype=np.uint8),
                        np.array([82, 255, 255], dtype=np.uint8),
                        np.array([88, 135, 175], dtype=np.uint8),
                        np.array([108, 255, 255], dtype=np.uint8),
                    )
                    self._ac_hsv_buf = ac_buf
                bhsv, gmask, g_lo, g_hi, d_lo, d_hi = ac_buf
                cv2.cvtColor(frame[560:1120, 530:690], cv2.COLOR_BGR2HSV, dst=bhsv)
                cv2.inRange(bhsv, g_lo, g_hi, dst=gmask)
                green_rows = []
                if cv2.countNonZero(gmask) >= 120:
                    cnts, _ = cv2.findContours(gmask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
                    for c in cnts:
                        bx, by, bw, bh = cv2.boundingRect(c)
                        if bw >= 85 and bh >= 34:
                            dmask = gmask[by : by + bh, bx : bx + bw]
                            cv2.inRange(bhsv[by : by + bh, bx : bx + bw], d_lo, d_hi, dst=dmask)
                            if cv2.countNonZero(dmask) <= 6:
                                green_rows.append((530 + bx + bw // 2, 560 + by + bh // 2))
                if green_rows:
                    green_rows.sort(key=lambda pt: pt[1])
                    gx, gy = green_rows[0]
                    self._chest_claims += 1
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(gx, gy),
                        verify_roi=(max(520, gx - 75), max(555, gy - 32), 150, 64),
                        poll_timeout_sec=2.4,
                        reason=f"點擊聯盟寶箱列表綠色免費「領取」({gx},{gy})（第 {self._chest_claims}/12 次，v6.67 延至 2.4s 消除領取延遲假失敗）",
                        check_blacklist=False,
                    )

            # 2) v6.15 雙向分頁切換：左「戰利品寶箱」(195,368) ↔ 右「盟友贈禮」(535,368)，兩邊有紅點都不漏領！
            ls = cv2.sumElems(frame[350:392, 110:260])
            rs = cv2.sumElems(frame[350:392, 460:610])
            _tab_denom = float(42 * 150 * 3)
            left_tab_luma = (ls[0] + ls[1] + ls[2]) / _tab_denom
            right_tab_luma = (rs[0] + rs[1] + rs[2]) / _tab_denom
            if not self._chest_gift_tab_checked and left_tab_luma > right_tab_luma + 8.0 and has_red_badge(frame, (655, 325, 52, 42), min_pixels=8):
                self._chest_gift_tab_checked = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(535, 368),
                    verify_roi=(40, 320, 640, 910),
                    poll_timeout_sec=1.25,
                    reason="切換至聯盟寶箱「盟友贈禮」紅點分頁",
                    check_blacklist=False,
                )
            if not self._chest_spoil_tab_checked and right_tab_luma > left_tab_luma + 8.0 and has_red_badge(frame, (305, 325, 70, 42), min_pixels=8):
                self._chest_spoil_tab_checked = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(195, 368),
                    verify_roi=(40, 320, 640, 910),
                    poll_timeout_sec=1.25,
                    reason="切換至聯盟寶箱「戰利品寶箱」紅點分頁一鍵領取積存寶箱",
                    check_blacklist=False,
                )

            # 3) 若頂部大寶箱進度已滿或出現紅點，點擊領取 (360, 195)
            if has_red_badge(frame, (440, 110, 110, 90), min_pixels=10) and self._chest_claims < 13:
                self._chest_claims += 1
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(360, 195),
                    verify_roi=(180, 90, 360, 220),
                    reason="點擊聯盟寶箱頂部滿額大寶箱領取獎勵",
                    check_blacklist=False,
                )

            self._chest_checked = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(48, 44),
                expected_screen="alliance_menu",
                poll_timeout_sec=2.2,
                reason="聯盟寶箱已全數領取完畢，點左上「←」(48,44) 返回聯盟選單",
                check_blacklist=False,
            )

        if scr == "alliance_help_screen":
            if not self._help_clicked:
                m_help = self.fsm.matcher.match_one(frame, "btn_alliance_help_all")
                if m_help.matched:
                    self._help_clicked = True
                    self._help_checked = True
                    self.helped_allies = True
                    return ActionPlan(
                        kind="tap_template",
                        template_id="btn_alliance_help_all",
                        verify_roi=(40, 380, 640, 875),
                        poll_timeout_sec=2.8,
                        reason="點擊底部綠色「全部幫助」一鍵協助所有盟友（v6.67 延至 2.8s 消除網路延遲假失敗）",
                        check_blacklist=False,
                    )
            self._help_checked = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(44, 36),
                expected_screen="alliance_menu",
                poll_timeout_sec=3.0,
                reason="盟友互助已全數處理完畢，點左上「←」(44,36) 返回聯盟主選單（v6.67 延至 3.0s）",
                check_blacklist=False,
            )

        if scr == "alliance_tech_screen":
            if self._donations_done >= self._max_donations or self._tech_checked:
                self._tech_checked = True
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=(44, 36),
                    expected_screen="alliance_menu",
                    poll_timeout_sec=3.2,
                    reason="聯盟科技捐獻完成，點左上「←」(44,36) 返回聯盟主選單（v6.65 改準實圖箭頭正中防抖動右偏擦邊）",
                    check_blacklist=False,
                )

            m_thumb = self.fsm.matcher.match_one(frame, "icon_alliance_tech_thumb")
            if m_thumb.matched:
                # 綠色大拇指位於六角形科技圖示左上角，往右下偏移 (+45, +45) 即為科技節點正中央
                node_xy = (min(690, m_thumb.center[0] + 45), min(1220, m_thumb.center[1] + 45))
                return ActionPlan(
                    kind="tap_xy",
                    target_xy=node_xy,
                    expected_screen="tech_donate_popup",
                    poll_timeout_sec=3.0,
                    reason=f"點擊官員推薦大拇指科技節點 {node_xy}（v6.67 延至 3.0s 消除彈窗載入假逾時）",
                    check_blacklist=False,
                )

            # 若目前科技樹視野找不到大拇指標章，安全結束科技捐獻不亂點其他節點
            self._tech_checked = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(48, 44),
                expected_screen="alliance_menu",
                poll_timeout_sec=2.0,
                reason="目前視野未發現官員推薦標章，點左上「←」(48,44) 安全返回聯盟選單",
                check_blacklist=False,
            )

        if scr == "tech_donate_popup":
            # 讀取右側捐獻剩餘次數（例如「次數：18/25」）
            ratio, _ = self.fsm.ocr.read_ratio(frame, (420, 935, 220, 48))
            if ratio is not None:
                rem_charges = ratio[0]
                if self.donate_charges_before is None:
                    self.donate_charges_before = rem_charges
                self.donate_charges_after = rem_charges
                if rem_charges <= 0:
                    import time as _time

                    self.fsm.city_cache.tech_donate_ready_at = _time.time() + 1200.0
                    self._tech_checked = True
                    return ActionPlan(
                        kind="tap_xy",
                        target_xy=(638, 197),
                        expected_screen="alliance_tech_screen",
                        poll_timeout_sec=3.0,
                        reason="資源捐獻可用次數已為 0/25（設定 20 分鐘冷卻免空跑），點彈窗右上 X (638,197) 關閉彈窗（v6.63 精準居中＋延至 3.0s）",
                        check_blacklist=False,
                    )

            if self._donations_done < self._max_donations:
                m_don = self.fsm.matcher.match_one(frame, "btn_tech_donate_resource")
                if m_don.matched:
                    import cv2 as _cv2

                    cx, cy = m_don.center
                    # 取樣按鈕左側底色區塊（v6.30 Benchmark W3a：cv2.mean 取代 patch.mean 快 11.48x、誤差 7.1e-15），確保為藍色按鈕而非橘色鑽石鈕
                    patch = frame[max(0, cy - 12) : cy + 12, max(0, cx - 95) : max(1, cx - 55)]
                    b, g, r = _cv2.mean(patch)[:3] if patch.size > 0 else (0.0, 0.0, 0.0)
                    if cx >= 400 and (b - r) >= 60.0 and b >= 180.0:
                        self._donations_done += 1
                        return ActionPlan(
                            kind="tap_template",
                            template_id="btn_tech_donate_resource",
                            expected_screen="tech_donate_popup",
                            reason=f"點擊右側藍色普通資源捐獻鈕（第 {self._donations_done}/{self._max_donations} 次）",
                            check_blacklist=True,
                            blacklist_roi=(380, 985, 285, 110),
                        )

            self._tech_checked = True
            return ActionPlan(
                kind="tap_xy",
                target_xy=(638, 197),
                expected_screen="alliance_tech_screen",
                poll_timeout_sec=3.0,
                reason="已完成本輪科技資源捐獻，點彈窗右上 X (638,197) 關閉捐獻彈窗（v6.63 精準居中＋延至 3.0s）",
                check_blacklist=False,
            )

        if self.fsm.matcher.match_one(frame, "btn_universal_back_arrow").matched:
            return ActionPlan(
                kind="tap_xy",
                target_xy=(48, 44),
                poll_timeout_sec=1.8,
                reason=f"從未預期畫面 {scr} 點擊左上「←」(48,44) 安全返回（防活動頁攔截 BACK）",
                check_blacklist=False,
            )
        return ActionPlan(kind="back", reason=f"從未預期畫面 {scr} 安全返回", check_blacklist=False)
