# 《無盡冬日》v6 全紅點消除、14 任務完成度與真實截圖基準庫深度剖析報告

> **剖析角色**：v6 全紅點消除與任務完成度深度剖析師（`task-auditor`）  
> **專案路徑**：`%USERPROFILE%\.gemini\antigravity\scratch\whiteout-survival-autopilot`（`.venv\Scripts\python.exe`）  
> **剖析區間**：v5.2 上線後完整真實紀錄 **`2026-11-24 20:45` ～ `2026-11-26 11:06`**（對照組：v5.2 前 `2026-11-21` 與實機活體 `2026-11-27 11:18～12:18`）  
> **剖析資料來源**：`logs/2026-11-24.log`、`2026-11-25.log`、`2026-11-26.log`、`2026-11-27.log`、`logs/five_min_audit.jsonl`、`logs/invalid_probes.json`、`logs/red_dot_cooldown.json`、`logs/diamond_guard.json`、`screen_graph/discovered_ui_designs.json`、`screen_graph/optimal_red_dot_paths.json`、`screen_graph.db`、以及實機截圖庫 `logs/screenshots/`（共 **1,722 張**，其中 **16 張代表性故障與主城截圖已逐張人工目視核驗**）  
> **安全與唯讀鐵律**：全程 100% 唯讀盤點，未操作或喚醒任何模擬器／外掛，未更動任何程式碼或設定檔，未執行 `git push`。

---

## 一、先講重點：系統現況與 v5.2 真實成績單

### 1.1 目前模擬器與外掛活體狀態（`2026-11-27 12:10` 唯讀確認）
透過唯讀查詢系統行程（`Get-Process`／`Win32_Process`），目前逍遙模擬器（MEmu）與掛機外掛皆在背景靜默運行中：
- **模擬器行程**：`MEmu.exe`（PID `16460`，`11:18:48` 啟動）、`MEmuHeadless.exe`（PID `11376`）、`MEmuSVC.exe`（PID `19400`）、`MemuService.exe`（PID `10416`）。
- **Android 除錯橋接（Android Debug Bridge，簡稱 ADB）與串流**：`adb.exe` 共 4 條常駐（`fork-server`、長駐 Shell、`getevent -lt` 人工操作偵測、`scrcpy-server-wos.jar` v2.7 控制串流）。
- **外掛與守護行程**：無黑窗背景 `pythonw.exe` 執行 `guardian_30s.py` 與 `run_bot.py`。
- **零鑽石與帳號成長紅線檢核（100% 安全通過）**：
  - 鑽石水位嚴格只增不減：`105.2 万`（11/21）→ `105.3 万`（11/24）→ `105.6 万`（11/25～26）→ **`106.1 万`**（11/27 12:10），淨增 **+9,000 免費鑽石**、**0 次鑽石消耗違規**。
  - 總戰力穩定上升：`538.6M` → **`540.8M`**。
  - **異常警訊**：領主體力從 `542` 一路囤積膨脹到 **`636`～`740`** 無法消耗，主因是 `world_intel`（雙按鈕改版點空）與 `hunt_beasts`（`btn_march_send` 全滅）幾乎完全派不出兵。

### 1.2 v5.2 上線後的 5 分鐘合規稽核趨勢（為什麼步驟成功率從 `85.5%` 掉到 `59%`？）

統計 `logs/five_min_audit.jsonl` 全量視窗（排除系統啟動前無畫面視窗做對照）：

| 日期／版本 | 5 分鐘視窗數 | 主城平均殘留紅點 | 總步數 | 步驟成功率 | `unknown` 步數（佔比） | 禁區攔截次 | 平均合規分數 |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `2026-11-21`（v5.2 前基準） | 41 | 11.34 顆 | 6,502 | **85.5%** | 1,874（28.8%） | 20 | **91.0** |
| `2026-11-24`（`20:45` 後 v5.2） | 33 | 8.67 顆 | 4,306 | **59.2%** | 1,042（24.2%） | 19 | **78.8** |
| `2026-11-25`（v5.2 全天） | 30 | 8.07 顆 | 4,237 | **59.8%** | 893（21.1%） | 17 | **80.2** |
| `2026-11-26`（v5.2） | 12 | 9.25 顆 | 1,745 | **56.8%** | 374（21.4%） | 2 | **81.7** |
| **v5.2 合計（11/24 20:45～11/26）** | **75** | **8.52 顆** | **10,288** | **59.0%** | **2,309（22.4%）** | **38** | **79.8** |
| `2026-11-27`（活體剛開機 1 小時） | 9 | 3.44 顆* | 700 | 44.7% | 461（65.9%） | 0 | 79.4 |

> \*註：`2026-11-27` 前 3 個視窗卡在開機公告過場（`dots=0`）拉低平均；實際回到主城後（`12:05`、`12:10`）殘留紅點為 **14～17 顆**。

**一句話講透 v5.2 的好與壞**：
- **好消息**：v5.2 的「15 大最佳路徑＋單點死磕」確實把主城平均殘留紅點從 **11.34 顆壓低到 8.52 顆**（少了約 3 顆，例如背包、部分常規活動與探險寶箱清得更穩）。
- **壞消息**：步驟成功率從 **85.5% 暴跌到 59.0%**，平均每 10 步就有 4 步失敗或走錯畫面！追查全部日誌與程式碼後，**超過 75% 的步驟失敗集中在 6 個非常明確的程式／範本臭蟲（Bug）**，修完這 6 個就能一次把成功率拉回 `88%+`、同時把體力與每日紅點真正清光。

---

## 二、全 14 個任務模組完成度深度剖析表（`2026-11-24 20:45` ～ `2026-11-26`）

> 欄位說明：**日誌實跑**＝任務啟動總次數（含零點擊快取跳過）；**稽核步數／步驟成功率**＝來自 `five_min_audit.jsonl`（75 個視窗）；**實質進展輪數**＝日誌中真正完成領取／捐獻／出征／升級的輪數；**退出彈窗**＝執行期間撞出 `exit_confirm_dialog` 的次數；**3 敗防呆**＝連續 3 步失敗觸發強制回主城次數。

| # | 任務模組 (`task_key`) | 日誌實跑 (零點擊跳過) | 稽核步數 / 步驟成功率 | 平均 / 中位 / 最大耗時 | 實質進展輪數 | 退出彈窗 / 3 敗防呆 / `unlearned` | 健康評級 | 核心卡關原因（精準根因） |
| :-: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :--- |
| 1 | `collect_resources` | 204 (60) | 1,243 / **50.8%** | 18.3s / 13s / 218s | **4** | 417 / 129 / **276** | 🔴 嚴重受阻 | ① 誤開建築「家具」分頁未建檔（276 次 `unknown`）；② `btn_left_sidebar_open`（DB `id=182` `expired=1`）遇紅點遮擋屢敗；③ 漏收主城「科研所顯微鏡」氣泡 |
| 2 | `alliance_help_donate` | 137 (37) | 1,634 / **61.9%** | 22.3s / 21s / 70s | **91** | 277 / 86 / 113 | 🟠 功能可用但高耗損 | ① `nav_alliance` `(534,1235)` 與 `alliance_menu` 底部「设置」齒輪 `(522,1205)` 座標重疊，連點誤入 `alliance_manage_deny_screen`（40 次）且按 `BACK` **28/28 失效**；② 寶箱頁切換分頁無反應 56 次 |
| 3 | `claim_mail` | 84 (69) | 234 / **56.0%** | 5.7s / 0s / 51s | 11 | 64 / 24 / 33 | 🟡 中等 | ① 信件頁有未讀戰報／無附件信時點「一鍵已讀&領取」`changed=False` 23 次；② 偶發卡單封郵件內文與返回退出彈窗 |
| 4 | `free_recruit` | 59 (1) | 671 / **56.0%** | 26.1s / 27s / 48s | 58* | 256 / 20 / 0 | 🟠 高耗時高空轉 | ① `free_recruit.py:138` 把冷卻上限硬壓成 `300s`，即使兩池都在倒數數小時仍每 5 分鐘白跑一次；② 點 `btn_heroes_recruit_entry` 失敗 27 次誤開英雄「阿赫摩斯」詳情頁；③ `back@unknown` 192 次引發 256 次退出彈窗 |
| 5 | `heal_wounded` | 130 (111) | 240 / **71.2%** | 5.9s / 0s / 110s | 18 | 49 / 17 / 26 | 🟢 穩定（受串流干擾） | 快取跳過率高（85% 零點擊）；主要受 `scrcpy [WinError 10038]`（42 次）與偶發側欄關不掉影響 |
| 6 | `train_troops` | 101 (90) | 326 / **62.9%** | 12.3s / 2s / 120s | **3** | 74 / 14 / 0 | 🟡 中等 | ① `troop_train_screen` 點正常訓練鈕失敗 7 次後觸發 3 敗 `recover_to_main_city`，連發 `back` 直接引爆 `exit_confirm_dialog`（74 次）；② `scrcpy [WinError 10038]` 40 次；③ 教學手指誤指藍鑽區被安全攔截 2 次 |
| 7 | `research_tech` | 56 (1) | 360 / **60.0%** | 20.9s / 19s / 51s | 17 | 39 / 19 / 0 | 🟠 無法真正開新科技 | ① 沒有 `research_tree_screen` 模板，進入科技樹變 `unknown` 直接 `back`（64 次）；② 「发展」頁頂端 6 項皆滿級未捲動／未切「经济／战斗」；③ 點 `(485,875)` 誤進 `troop_train_screen` 21 次，或點到戰爭學院「详情」彈窗；④ 觸發教學手指 71 次 |
| 8 | `upgrade_buildings` | 56 (1) | 350 / **47.4%** | 14.8s / 13s / 49s | 55* | 96 / 44 / **94** | 🔴 實質失效 | 點左側欄空閒佇列 `(405,376)` 直接跳到「大熔炉 8 級」控制浮層（帶橘色「升级」鈕與系統教學手指），因該浮層未建檔→連續觸發 94 次 `unlearned_offline` 與 44 次 3 敗恢復，從未進到 `building_upgrade_screen`（火晶保護記憶也沒寫入！） |
| 9 | `world_intel` | 47 (0) | 1,013 / **45.7%** | **43.7s** / 43s / 98s | 24* | **519** / 49 / 0 | 🔴 嚴重失效 | ① **遊戲改版為雙鈕**（左「全部执行」＋右「一键领取(8)」），程式碼卻點中間空白 `(360,1195)`，**103/113 次空點（失敗率 91%）**，卡死 8 件已完成情報與 636 體力；② `world_intel.py:237` 寫錯模板名 `btn_march_deploy`（實際為 `btn_march_send`）；③ 誤觸建築浮層跳 `building_survivor_popup` 164 次＋退出彈窗 519 次 |
| 10 | `snowfield_travel` | 55 (0) | 396 / **69.4%** | 16.6s / 17s / 68s | **0** | 36 / 16 / 0 | 🟠 空轉＋誤點頭像 | ① 11/24～26 **0 次實質推進**（側欄滑底仍硬滑 33 次 `changed=False`）；② `snowfield_travel.py:251` 遇 `unknown` 盲點 `(48,40)` 共 **79 次**，落在主城直接點進左上領主頭像開「领主档案」；③ 尚未對接 2026 新版「遊歷掛機」一鍵開關 |
| 11 | `arena_free` | 14 (0) | 266 / **60.9%** | **56.3s** / 53s / 110s | 13* | 54 / 7 / 0 | 🟠 最慢任務 | ① **全系統最慢（均耗 56.3 秒）**；② 在 `daily_missions_screen` 點 `(500,1140)` 切分頁或捲動失敗 `changed=False` **53 次**；③ 即使今日競技場早已打完，每 30 分鐘仍硬滑 8 頁＋整頁 OCR 找「前往」 |
| 12 | `hunt_beasts` | 24 (0) | 284 / **42.6%** | 31.7s / 30s / 68s | **0** | 65 / 31 / **62** | 🔴 100% 癱瘓 | **最低步驟成功率（42.6%）、0 次成功出征**！① 打野怪出征頁按鈕下方多了 `[罐頭] 10`，導致 `btn_march_send` 分數暴跌至 **`0.2866`**（門檻 0.85），DB `id=22989` **0 成功 / 52 失敗（0.0%）**；② `world_search_panel` 點 `icon_search_beast` 與「搜索」各失敗 21 次 |
| 13 | `daily_missions` | 74 (59) | 194 / **65.5%** | 5.9s / 0s / 42s | 9 | 31 / 14 / 29 | 🟡 漏領寶箱與成長 | ① 僅點「一鍵領取」與單列「領取」，**完全沒有點進度條上方 7 顆活躍度寶箱（40～325 分）**；② 進面板立刻切離「成长任务」，導致成長可領任務一直掛著左下紅數字 `1`；③ OCR 裁切 `(250,68,220,62)` 切半標題文字 |
| 14 | `red_dot_cleaner` | 156 (39) | 3,077 / **65.6%** | **40.7s** / 26s / **177s** | 52 | **793** / 80 / 0 | 🟡 主力但高空耗 | 佔全系統 **30% 總步數**、**793 次退出彈窗**！① 未知活動子頁無變化仍反覆點 `changed=False`（336 次）；② `pet_skill_popup` 未判灰化冷卻盲點（47 次失敗）；③ `mail_screen` 戰報標題「集结防守失败」誤觸 `keyword:集結` 黑名單整頁踢出（2 次）；④ `skip_world_intel=True` 意外把左下任務卷軸 `(66,1029)` 也一併排除 |

> \*註：`free_recruit`（58）、`upgrade_buildings`（55）、`world_intel`（24）、`arena_free`（13）的 `progress_runs` 包含寫入冷卻或完成巡檢收尾的輪數，非全數為實際抽卡／升級／出征／對戰成功次數；經日誌細查，`hunt_beasts` 與 `snowfield_travel` 在 11/24～26 的實質出征／推進皆為 **0 次**，`upgrade_buildings` 實質觸及 `building_upgrade_screen` 亦為 **0 次**。

---

## 三、八大系統性 P0／P1 根因解剖（含日誌與實機截圖鐵證）

### 根因 1（P0）：`exit_confirm_dialog` 暴增 18 倍連鎖 — 拉垮全系統成功率的頭號元兇
- **量化鐵證**：
  - `2026-11-21`：`back` 指令 1,331 次 → 撞出退出彈窗 130 次（比例 **0.10**）。
  - `2026-11-24`（`19:00` 前）：`back` 247 次 → 8 次（比例 **0.03**）。
  - `2026-11-24 20:45` 後（v5.2）：`back` 813 次 → **452 次（比例 0.56，暴增 18 倍！）**。
  - `2026-11-25 00:00～00:41`（修 `adb_client.back()` 前）：154 次 → 110 次（比例 **0.71**）。
  - `2026-11-25 16:53～18:51`（已改 `input keyevent 4` 後）：642 次 → **312 次（比例 0.49，依然嚴重！）**。
  - `2026-11-26`：296 次 → **130 次（比例 0.44）**。
- **前驅事件歸因（11/24 20:45～11/26 共 762 筆 `after=exit_confirm_dialog`）**：
  - **`677 / 762`（88.8%）** 緊接在前一步 `back` 或 3 敗 `recover_to_main_city` 之後發生！
  - 包含任務要求追查的 **`train_troops` 退回出 `exit_confirm_dialog`**（詳見 `logs/2026-11-24.log` 第 `21134`、`21153`、`21157` 行）：`train_troops` 在 `troop_train_screen` 點 `(535,1118)` `changed=False` 觸發 3 敗防呆 `recover_to_main_city()`，連續送出的返回鍵還沒消化完，下一秒在 `main_city` 點 `btn_left_sidebar_open` `(19,545)` 就彈出「确认退出游戏吗？」。
- **程式碼三重根因（即使 `adb_client.py:553` 已改用 `input keyevent 4` 仍持續觸發）**：
  1. **`wos_bot/state_machine.py:1333`**：對**未指定 `expected_screen` 的 `ActionPlan(kind="back")`**，輪詢逾時被硬砍成 `eff_timeout = min(0.95, self.poll_timeout_sec)`（0.95 秒）！但 `run_fast_shell("input keyevent 4")` 加遊戲關閉動畫常需 `1.0～1.4 秒`；第 1 次 `back` 在 0.95 秒被誤判 `changed=False`，隔 `0.15 秒` 第 2 次 `back` 立刻送出，剛好撞在剛退回的 `main_city` 上，瞬間彈出「确认退出游戏吗？」！（在 `2026-11-27.log` 第 `850～900` 行清楚重現連環 5 次）。
  2. **`wos_bot/state_machine.py:1046-1056`（`back_on_unknown`）**：呼叫 `self.adb.back()` 後**完全沒有呼叫 `wait_for_roi_change()`**，只睡了 `0.10～0.22 秒`（`apply_human_delay()`）就進下一步，動畫根本沒播完就連發第 2、3 顆 `back`。
  3. **`wos_bot/state_machine.py:1553-1560`（`recover_to_main_city`）**：按 `back()` 只等 `1.0 秒` 後立刻改點左上角 `(46, 36)`；如果 `back()` 剛剛好把畫面拉回 `main_city`，`(46, 36)` 正好點中左上角**領主頭像 `(65, 45)`**，把系統送進「领主档案」（`unknown`）又逼出新一輪 `back`！

### 根因 2（P0）：`world_intel` 底部雙鈕改版點中空白隙（91% 失敗）＋ 範本名稱拼錯
- **實機截圖目視鐵證**：檢視 `logs/screenshots/2026-11-26/110552_078_instance_0_world_intel_fail_tap_xy.png`，新版《無盡冬日》情報燈塔底部同時有**兩顆並排大按鈕**：
  - 左半邊：藍色／綠色 **`全部执行(N)`**（中心約 **`(192, 1195)`**）
  - 右半邊：鮮綠色 **`一键领取(8)`**（中心約 **`(528, 1195)`**）
  - 正中央 **`x = 360` 是兩顆按鈕之間的深色縫隙！**
- **程式碼定位**：
  - `wos_bot/tasks/world_intel.py:166-179`：偵測 `x=210..510, y=1145..1245` 綠色佔比（實測 `g_ratio = 0.327 >= 0.25` 命中右側半截綠鈕），接著卻寫死點正中央 **`(360, 1195)`**！結果 **113 次點擊失敗 103 次（91.2% 失敗）**，連續 3 次失敗觸發防呆退回主城，讓 8 件已完成情報與 636 體力永遠卡住！
  - `wos_bot/tasks/world_intel.py:237`：呼叫 `match_one(frame, "btn_march_deploy")`，但 `templates.yaml` 裡**根本沒有 `btn_march_deploy`**（只有 `btn_march_send`），等於這條模板分支永遠是死碼。

### 根因 3（P0）：`hunt_beasts` 的 `btn_march_send` 分數暴跌至 `0.2866` — 52 次 0% 全滅
- **實機截圖與離線比對鐵證**：目視比對 `logs/screenshots/2026-11-25/185108_917_instance_0_hunt_beasts_fail_btn_beast_attack.png` 與模板檔 `templates/720x1280/btn_march_send.png`：
  - 模板 `btn_march_send.png` 截取的是**無體力消耗**的大字居中「出征」（採集／零體力行軍版）。
  - 打野怪（如 `目标：雪豹`）的真實出征頁按鈕下方多了 **`[體力罐頭] 10`**，導致「出征」字樣縮小上移。
  - 本機離線重跑 `RoiTemplateMatcher` 實測：
    - `anchor_march_equalize`（左下「平均配置」）：**`0.9997`（100% 滿分命中）**
    - `btn_march_send`：**ROI 內最高僅 `0.2866`、全圖最高僅 `0.3035`**（遠低於門檻 `0.85`）！
  - 因為 `templates.yaml:72-76` 設定 `march_deploy_screen` 需要 **`min_anchors: 2`**（`anchor_march_equalize` 與 `btn_march_send` 必須同時過關），導致每次點開野獸出征頁都 100% 誤判成 `unknown`，`screen_graph.db` 的 `id=22989`（`beast_attack_popup -> march_deploy_screen`）創下 **0 成功 / 52 失敗（0.0%，已標記 `expired=1`）** 的慘劇，直接癱瘓整個打野怪模組！

### 根因 4（P0）：`2026-11-25 00:40` `alliance_manage_deny_screen` 連環陷阱與 `BACK` 28/28 全敗
- **實機截圖與時間軸鐵證**：
  - 查驗 `logs/2026-11-25.log` 第 `1542～1566` 行，並目視對比 `logs/screenshots/2026-11-25/184338_681_instance_0_alliance_help_donate_fail_btn_alliance_help_entry.png`（`alliance_menu`）與 `logs/screenshots/2026-11-24/235905_173_instance_0_alliance_help_donate_fail_btn_alliance_chest_entry.png`（`alliance_manage_deny_screen`，`← 管理` 畫面含橘色「退出联盟」，`leave_score=0.999`）：
  - **為何頻頻闖入退出聯盟頁？** 在 `main_city` 點底部「联盟」的座標是 **`(534, 1235)`**；而進到 `alliance_menu` 後，畫面最右下角六邊形齒輪 **`设置`（點擊即開 `← 管理` 退出聯盟頁！）** 就在 **`(522, 1205)`**！兩者高度重疊！當第 1 次點擊「联盟」遇到畫面延遲（`changed=False`），外掛立刻重試再點 `(534, 1235)`，此時聯盟頁剛渲染完成，第 2 擊直接精準按在 **`设置` 齒輪**上，把外掛送進禁區！
  - **為何進去後卡死無法 1 步逃出？** `wos_bot/state_machine.py:976-982` 偵測到 `alliance_manage_deny_screen` 後一律送出 Android `BACK` 鍵，但實測日誌顯示 **28 次 `back@alliance_manage_deny_screen` 全部回傳 `changed=False, after=alliance_manage_deny_screen`（0% 成功）**！因為該頁在遊戲內不吃或大幅延遲 Android `BACK`，必須改點左上角藍色 `←` 返回箭頭 **`(46, 36)`** 才能 1 步安全回到 `alliance_menu`！

### 根因 5（P0）：建築「家具」分頁與「大熔爐」浮層雙雙漏建檔 — 製造超過 400 次 `unknown` 與 164 次 `building_survivor_popup`
- **實機截圖目視鐵證**（4 張截圖交叉驗證）：
  - `templates/720x1280/anchor_building_survivor_tabs.png` 只截了「左深藍未選 `家具` ＋ 右白底選中 `幸存者`」。
  - 因此每次主城誤觸伐木場／資源廠（`2026-11-26/110120_585`、`110008_104`、`105931_883`），剛開啟預設停在「**左白底選中 `家具` ＋ 右深藍未選 `幸存者`**」時，**完全認不出來變 `unknown`**（造成 `collect_resources` 276 次 `unlearned_offline`！）；直到後續任務想點右下「野外 `(658,1223)`」或「联盟 `(534,1235)`」，剛好按在右半邊的「幸存者」頁籤上，才切出 `building_survivor_popup`（`2026-11-25/184009_882`，`world_intel` 命中 164 次）！
  - 同理，`upgrade_buildings` 點左側欄空閒建築佇列 `(405,376)` 後，打開的是「**大熔炉 [火晶8] 控制面板**」（`2026-11-26/110503_902`，含儀表盤、`开关/最大功率`、以及被系統教學手指蓋住的橘色「升级」鈕）。因完全未建檔，直接爆發 94 次 `unlearned_offline` 與 18 筆重複 `discovered_ui_designs.json` 垃圾指紋！

### 根因 6（P1）：`arena_free` 與 `daily_missions` 切換分頁／寶箱／快取三大缺口
- `daily_missions.py:63` 讀取標題 ROI 為 `(250, 68, 220, 62)`（`y=68..130`），對照 `2026-11-24/235238_732` 真實截圖，「每日任务」字體位在 `y=102..144`，舊 ROI 直接把文字腰斬，易漏判成非每日頁；應對齊 `anchor_daily_missions_title` 的 `[262, 74, 196, 100]`。
- `arena_free.py:94-103` 在 `daily_missions_screen` 點 `(500,1140)` 切分頁設 `poll_timeout_sec=0.8` 過短，且切回「每日任務」後**即使今日競技場已打完，仍每 30 分鐘強制向下滑 8 次＋整頁 OCR**（平均 56.3 秒全場最慢），缺少「當日競技場已完成快取旗標（直到 UTC 0:00 重置）」！
- `daily_missions.py:74-94` 完全沒有點擊進度條上方 **7 顆活躍度寶箱**（40 / 80 / 120 / 160 / 215 / 270 / 325），也沒有在「成长任务」分頁有紅點時先領免費獎勵再切換。

### 根因 7（P1）：`snowfield_travel.py:251` 盲點 `(48,40)` 開「領主檔案」＋ `free_recruit` 誤點英雄詳情與 300s 假冷卻
- `snowfield_travel.py:251` 遇到任何 `unknown` 畫面就寫死點擊 `(48, 40)`（79 次），一旦實際在主城，直接點中左上角領主大頭貼 `(65, 45)` 打開「领主档案」（直接製造 `discovered_ui_designs.json` 中 7 筆重複的 `领主档案`！）。
- `free_recruit.py:138` 寫死 `min(min(cds), 300)`，即使免費招募要等 6～24 小時仍強制每 5 分鐘進一次英雄頁，製造大量無意義進出；且在 `heroes_screen` 轉場未穩時點 `(534, 1212)` 屢次點穿到英雄「阿赫摩斯」詳情頁（`2026-11-24/235530_045`，`discovered_ui` 記錄 5 次）。

### 根因 8（P1）：`scrcpy` 跨執行緒關 Socket 導致 `[WinError 10038]` 重連風暴
- `wos_bot/capture.py:283-293` 與 `601`：主執行緒呼叫 `trigger_reconnect()` 直接 `close()` 串流通訊端（Socket），而背景串流執行緒正阻塞在 `self._sock.recv(65536)`，引發大量 `[WinError 10038] 嘗試操作的對象不是通訊端`（光是 `heal_wounded` 42 次、`train_troops` 40 次、`snowfield_travel` 19 次，共破百次瞬斷重連，每次卡頓 2～4 秒）。應先設重連旗標並 `shutdown(SHUT_RDWR)` 或由串流執行緒自行安全收口，並把正常主動重連降級為 `DEBUG` 日誌不誤當異常風暴。

---

## 四、主城全殘留紅點逐顆盤點 ＋ `discovered_ui_designs.json` 50 筆全分類

### 4.1 主城殘留紅點實測統計與分類總表
綜合 `five_min_audit.jsonl`（v5.2 區間 N=75 視窗）、`logs/invalid_probes.json` 與實機目視核驗截圖（`2026-11-24/235941_851`、`2026-11-26/110339_535`、`2026-11-27 12:10`）：

#### A 類：【真實可領／可辦，但目前漏掉或太慢】（v6 必須修補以大幅壓低紅點！）

| 座標 `(x, y)` | 遊戲介面位置 | 11/24-26 殘留率 (N=75) | `invalid_probes` 紀錄 (領/清/空) | 現況卡關原因與 v6 解決對策 |
| :---: | :--- | :---: | :---: | :--- |
| **`(30, 508)`** | 左側「城鎮／野外／日常」折疊箭頭 | **86.7%** | 9 / 47 / 214 | ① `btn_left_sidebar_open` 被紅點遮擋（DB `id=182` `fail=6388, expired=1`），套用 `@vision-scout` 的 `mask_exclude_rects` 排除右上紅點即秒穩；② 內含閒置建造／科技／裝備鍛爐／遊歷補給，因 `upgrade_buildings`／`research_tech`／`snowfield_travel` 卡死導致紅點長駐 |
| **`(692, 924)`** | 右下「領主指令（律令所天平）」 | **86.7%** | 0 / 24 / 191 | 6 本政令部分可頒布、部分需等待冷卻或條件；`chief_order_screen` 偶發點開後未頒布成功（`claims=0`），需配合 HSV 綠／藍按鈕色判辨識真正就緒的政令並對非就緒紅點改採 `Fast pHash` 早退 |
| **`(694, 410)` / `(693, 314)`** | 右上活動列「登录好礼（7天）」與動態活動 | **73.3% / 12.0%** | 20 / 16 / 124 | 活動輪替會讓圖示在第 3 排 (`y=314`) 與第 4 排 (`y=410`) 之間上下位移！寫死座標常撲空，應改用固定右側寬帶掃描＋子頁辨識「签到／领取」綠鈕 |
| **`(694, 124)`** | 右上第 1 排右「常规活动」 | **54.7%** | 10 / 46 / 223 | 含多個橫向頁籤（如「欢乐大乱斗」「联盟争霸赛」「最强领主」），部分頁籤有免費積分／任務可領，但子頁皆為 `unknown` 耗時長且常遇 `exit_confirm_dialog` 中斷 |
| **`(583, 218)`** | 右上第 2 排左「钓鱼锦标赛」／銀霜商店 | **56.0%** | — | **截圖目視驗證（`2026-11-25/184727_288`）**：首頁為釣魚小遊戲（魚餌 10/10 不可自動玩、寶藏關卡消耗 18 張藏寶圖**須保護**），但第 2 頁籤 **`冰钓俱乐部`** 上帶有紅點，含可領免費獎勵／免費通行證格！ |
| **`(563, 1190)`** | 底部「联盟」（實圖顯示紅數字 `4`） | **46.7%** | 0 / 10 / 183 | 內含「联盟宝箱(99+)」「联盟互助(1)」「联盟领地(1)」「联盟战争(14)」。目前因 `nav_alliance` 誤撞 `alliance_manage_deny_screen` 40 次＋寶箱分頁切換失敗 56 次，導致寶箱與互助未能穩定清空（戰爭／領地屬策略紅點不可亂點） |
| **`(332, 1190)`** | 底部「背包」 | **32.0%** | **67 / 68 / 46** | **最有效率的實領來源**（清掉率高），殘留 32% 僅因 `red_dot_cleaner` 整體迴圈太慢（均耗 40.7s＋退出彈窗拖延）還沒輪到 |
| **`(66, 1029)`** | 左下「任務卷軸」（實圖紅數字 `1`） | **13.3%** | — | **抓到設定衝突**：`red_dot_cleaner.py:288` 在 `skip_world_intel=True` 時把 `(0,960,125,110)` 整區排除，且 `daily_missions.py` 不領 7 顆活躍度寶箱、也不檢「成长任务」分頁！ |
| **`(692, 1018)`** | 右下「信件」（實圖紅數字 `1`） | **12.0%** | 16 / 20 / 45 | `claim_mail` 遇純文字未讀戰報點「一鍵已讀&領取」`changed=False`（23 次），且 `red_dot_cleaner` 誤因戰報字眼「集结防守失败」觸發 `keyword:集結` 黑名單整頁退出！ |
| **主城建築氣泡** | 「科研所顯微鏡」、「英雄大廳紙筆」、「戰爭學院」 | 截圖實見 | — | `collect_resources` 有掃倉庫／煉晶／軍醫所氣泡，但沒有收「科研所完成氣泡」與「心願驛站／居民感謝氣泡」 |
| **野外燈塔情報** | 野外右側「情报」(8 件已完成待領) | 長駐 | — | 被 `world_intel.py:175` 點中空白隙 `(360,1195)` 卡死（詳見根因 2） |

#### B 類：【保護鑽石／鑰匙／囤貨／付費禮包，應刻意保留並 1 步早退】（絕不亂點，v6 應降頻省時！）

| 座標 `(x, y)` | 遊戲介面位置 | 11/24-26 殘留率 (N=75) | `invalid_probes` 紀錄 (領/清/空) | 為何必須保留保護 ＋ v6 提速策略 |
| :---: | :--- | :---: | :---: | :--- |
| **`(218, 1190)`** | 底部「英雄」 | **86.7%** | 5 / **0** / 220 (`consec=120`) | 玩家囤積英雄碎片／裝備升星材料衝「最強領主／SvS」＋ 招募鑰匙常駐紅點！免費招募已交由 `free_recruit` 專屬處理，建議 `red_dot_cleaner` 遇此點（連空 `>=3`）改採 **30 分鐘長冷卻＋`Fast pHash` 早退**，每小時省 12 次無效潛水 |
| **`(692, 830)`** | 右下「寵物技能／獸欄」 | **85.3%** | 68 / 10 / 206 | 橘色戰鬥寵物技能紅點與寵物洗鍊／進階材料屬刻意保留禁區！但內政 5 綠錘技能與聯盟寶藏仍要領（68 次有效領取）→ 套用 `@vision-scout` **HSV 灰化冷卻判定**，只點彩亮綠錘、灰化 0 點擊秒退，消除 47 次 `pet_skill_popup` 失敗 |
| **`(694, 218)`** | 右上第 2 排右「超值活动」 | **82.7%** | 5 / 22 / 225 | 幾乎皆為課金禮包、儲值通行證（含橘色「继续领取」誘點鈕，見 `585702511113`）與銀行定存，只偶有極少數免費簽到／更新禮（5 次）→ 嚴格執行橘鈕禁點＋`Fast pHash` 1 步早退 |
| **`(448, 1190)`** | 底部「商店」 | **69.3%** | 52 / 7 / 81 | 游蕩商人免費刷新與普通資源採購、神秘商店每日免費刷新都很有價值（52 次領取），但免費次數用盡後仍會因鑽石商品／地心商店紅點長駐 → 免費刷新用畢後延長冷卻 |
| **`(566, 56)`** | 頂欄「统帅10（VIP）」 | **18.7%** | **82 / 3 / 66** | 每日領完 2 次免費點數與免費箱後，下方「統帥尊享禮包 ¥328」常駐紅點無法消除 → 每日免費箱領完直接記當日完成（至 UTC 0:00），免重複進出 |
| **`(687, 514)`** | 右中浮動「雙劍旗幟戰爭倒數 (1)」 | **10.7%** | 0 / 35 / 37 | 聯盟集結／戰爭活動即時提醒（見 `110339_535` 截圖 `00:00:01`），屬高風險戰爭入口，嚴禁自動點擊！建議直接加入 `MAIN_CITY_PACK_ZONES` 或主城排除框 |
| **`(711, 56)`** | 右上角「購物車商城」 | **8.0%** | 13 / 12 / 82 | 每日免費木寶箱領完後剩付費禮包紅點；免費箱領完即可標記當日已領 |
| **`(583, 123)`** | 右上第 1 排左「丰收与欢宴」／節慶禮包 | **1.3%**（11/27 升至 2/9） | 0 / 0 / 4 | 節慶課金／活動入口，按 `Fast pHash`＋僅綠鈕安全探索處理 |

---

### 4.2 `screen_graph/discovered_ui_designs.json` 全部 50 筆未建檔介面分類歸併表

> **系統性臭蟲發現（`wos_bot/self_auditor.py:111, 123`）**：`record_unknown_ui_design()` 直接拿未去數字的 `top_title`（包含頂欄即時建造倒數與煤礦數，例如 `"x1603032323.9亿"`）做 MD5 雜湊指紋，導致**同一個「伐木場／大熔爐建築浮層」被爆量存成 18 筆重複指紋**、「领主档案」被存成 7 筆、「阿赫摩斯」被存成 5 筆！若在雜湊前改用**去數字正規化標題 ＋ `Fast pHash`**，50 筆立刻乾淨收斂為 **11 類真實介面**！

| 歸併類別 | 涵蓋筆數 (佔 50 筆) | 代表指紋 ID 與實測 OCR 特徵 | 實機截圖驗證狀態 | 分類判定與 v6 建議處置 |
| :--- | :---: | :--- | :---: | :--- |
| **1. 建築「家具」浮層（伐木場等）** | **14 筆** | `39ca83773130`、`df9602d24c52` 等（`工作台`、`满级`、`幸存者`） | ✅ 已目視 `110120_585` | **漏建檔（造成 276 次 `unknown`！）**：補截 `anchor_building_furniture_tabs.png` 納入 `building_survivor_popup`，1 步秒退 |
| **2. 「大熔爐」控制／升級浮層** | **4 筆** | `e9158556a0be`、`0f8f5f3874ff`、`5faebe08c739`、`017cf2939b79`（`升级`、`最大功率`、`开`） | ✅ 已目視 `110503_902` | **漏建檔（卡死 `upgrade_buildings`！）**：新增 `furnace_control_panel` 模板；在 `upgrade_buildings` 中點擊橘色「升级」或先解除教學手指，其他任務秒退 |
| **3. 「領主檔案」主頁** | **7 筆** | `7fbf9cc9c99e`、`14cbe0841625`、`9e82b8a50560` 等（`领主档案`、`联盟：sky`） | ✅ 日誌確認由 `(48,40)` 誤點引發 | **誤入頁**：修掉 `snowfield_travel.py:251` 與 `state_machine.py:1557` 誤點左上 `(48,40)` 即可根絕，另建 `chief_profile_screen` 錨點秒退 |
| **4. 英雄詳情頁（阿赫摩斯）** | **5 筆** | `138c9a5f5768`、`1ec16b726b8d`、`d6c49d509e36` 等（`阿赫摩斯`、`一键脱下`） | ✅ 已目視 `235530_045` | **誤入頁（屬囤貨保護區）**：修正 `free_recruit` 轉場穩定度防點穿；建 `hero_detail_screen` 錨點並嚴禁點「一键脱下／升星」，秒退回 `heroes_screen` |
| **5. 超值活動／付費通行證頁** | **5 筆** | `d1fab77fb5d4`、`4e5c6475db0a`、`ffb97eade382`、`7a214ddb69ed`、`585702511113`（`超值活动`、`火晶深度探秘`、`继续领取`） | ✅ 日誌確認橘鈕課金 | **B 類課金保護區**：僅領純綠免費格，嚴禁碰橘色「继续领取」與金額鈕；以 `Fast pHash` 1 步早退 |
| **6. 目標出征部署頁（雪豹）** | **1 筆** | `8abe1e44677e`（`目标：雪豹`、`100%`、`0%`） | ✅ 已目視 `185108_917` | **A 類關鍵任務誤判為 `unknown`！**：即 `march_deploy_screen` 因 `btn_march_send` 分數 `0.2866` 失效所致（詳見根因 3） |
| **7. 「科技研究」樹狀圖** | **1 筆** | `9a775b2abf07`（`科技研究`） | ✅ 已目視 `235351_332` | **A 類漏建檔**：新增 `research_tree_screen`（錨點左上 `← 科技研究`），補齊切「经济／战斗」分頁與往下滑尋找未滿級科技邏輯 |
| **8. 「常規活動」與「雪域兵器聯賽」** | **2 筆** | `26bdbdcd1c1b`（`常规活动`）、`381d46f4eb24`（`雪域兵器联赛`） | ✅ 日誌確認 | **A/B 混合活動頁**：新增 `regular_events_hub` 識別，橫掃免費綠鈕領取、避開競猜押注與課金格 |
| **9. 「心願驛站」與「募兵所」** | **2 筆** | `4dbd173abe72`（`心原驿站`）、`bca95381423e`（`募兵所`、`忠诚值`） | ✅ 實戰已知 | **A 類可領／免費領兵**：心願驛站免費收居民回禮；募兵所可免費領恢復兵（絕不花鑽回復忠誠） |
| **10. 「設置」與「領主指令頒布彈窗」** | **2 筆** | `322732599e22`（`设置`, seen=6）、`19be0b12b944`（`颁布15万`） | ✅ 日誌確認 | `设置` 為誤點禁區應秒退；`颁布` 彈窗屬 `chief_order_screen` 子彈窗可由最佳路徑處理 |
| **11. 過場／黑幕／空標題雜訊** | **7 筆** | `90876ad4f0bc`、`671233ed57c7`、`72a4a28827ae`、`433ae8f33369`、`2309cd489968`、`4310be65fe71`、`0ac2d7b43b14` | ✅ 動畫過場 | 轉場黑幕／模糊幀誤錄，應在 `self_auditor.py` 加入亮度與文字門檻過濾，不再污染 `discovered_ui_designs.json` |

---

## 五、圖片／畫面辨識耗時與誤判熱點剖析（直接對接 `@vision-scout` 新演算法）

### 5.1 現行視覺管線離線實測耗時（862 張真實截圖：`2026-11-21` ＋ `11-24`～`11-27`）

在專案 `.venv` 下直接以現行 `RoiTemplateMatcher.identify_screen()` 與 `HsvRedDotDetector.detect(strip_mode="main_city")` 跑完全部 862 張真實截圖：

| 日期 | 測試張數 | `identify_screen()` 已知畫面 均時 / p95 | `identify_screen()` **`unknown` 均時 / p95** | `HsvRedDotDetector` 均時 | `unknown` 佔比（含誤判） |
| :---: | :---: | :---: | :---: | :---: | :---: |
| `2026-11-21` | 171 | `9.07 ms` / `13.89 ms` | `12.33 ms` / `20.99 ms` | `7.03 ms` | 38 / 171（22.2%） |
| `2026-11-24` | 172 | `9.39 ms` / `15.37 ms` | **`14.30 ms` / `23.01 ms`** | `8.38 ms` | 40 / 172（23.3%） |
| `2026-11-25` | 174 | `9.47 ms` / `15.91 ms` | `11.63 ms` / `18.21 ms` | `9.02 ms` | 49 / 174（28.2%） |
| `2026-11-26` | 170 | `10.17 ms` / `17.70 ms` | **`13.15 ms` / `24.97 ms`** | `9.40 ms` | 49 / 170（28.8%） |
| `2026-11-27` | 175 | `7.55 ms` / `11.47 ms` | `10.60 ms` / `17.76 ms` | `6.51 ms` | 72 / 175（41.1%） |

### 5.2 六大圖片／畫面誤判與變慢熱點

1. **熱點 1：`unknown` 畫面線性掃描全 46 個畫面（均耗 `12～14 ms`，p95 飆至 `25 ms`）**
   - `wos_bot/vision/matcher.py:296-375`：遇到未知活動頁／建築家具浮層時，無預篩直接掃完 46 個畫面全部錨點。導入 `@vision-scout` 的 **0.25 ms 四區 HSV 色彩大類預篩**，可立刻剪除 60%～75% 無關候選！
2. **熱點 2：`btn_left_sidebar_open` 被紅點蓋右上角 — 全系統最高失敗動作（DB `id=182`：`2,362 成功 / 6,388 失敗`，`expired=1`）**
   - `templates.yaml` 既有模板沒有遮罩，紅點一蓋上分數驟降。導入 **`mask_exclude_rects` 灰階遮罩比對（`0.49 ms`，必加 `np.nan_to_num`）** 是最立竿見影的 ROI 修復！
3. **熱點 3：`btn_march_send` 無法相容「帶體力罐頭數字」出征鈕（分數 `0.2866` → 52 次全滅）**
   - 須為 `march_deploy_screen` 補建帶體力版模板（對數字區加 `mask_exclude_rects`），並調整 `min_anchors` 與出征鈕判定邏輯。
4. **熱點 4：`anchor_alliance_header` 與其他「`← 某標題`」全螢幕子頁的近漏誤判（near-miss 達 `0.78～0.83`）**
   - 離線診斷顯示，幾乎所有帶藍色頂欄與白色返回箭頭 `←` 的未知子頁（如 `科技研究`、`钓鱼锦标赛`、`领主档案`、`管理`），對 `anchor_alliance_header` 都會拿到 **`0.77～0.829`** 的超高偽分數（距門檻 `0.88` 只差 `0.05`）！原因是模板左半邊包含大片共用藍底＋白箭頭。應把子頁標題模板的 `x` 起點右移至 `x >= 75`（避開共用 `←` 箭頭，或對左半箭頭加 `mask_exclude_rects`）。
5. **熱點 5：`building_survivor_popup` 缺「家具」選中態錨點（漏判率 > 60%）**
   - 補一張 `anchor_building_furniture_tabs.png` 直接一勞永逸解決 `collect_resources` 276 次 `unknown`。
6. **熱點 6：`red_dot_cleaner` 探索黑名單關鍵字 `keyword:集結` 在 `mail_screen` 誤殺戰報列表**
   - `2026-11-25` 日誌第 `3667`、`5845` 行：信件列表標題出現「`集结防守失败`」「`集结攻击8级`」，導致整頁 `mail_screen` 被當成「會發起集結的高風險畫面」踢回主城！`mail_screen` 應列為「只讀戰報白名單（豁免 `keyword:集結` 整頁封鎖，仍保留鑽石／刪除／退出關鍵字防護）」，並搭配 `@vision-scout` 推薦的 `RapidFuzz 3.14.6` 保護高風險鑽石與退盟詞。

---

## 六、給 `@v6-coder` 的「真實截圖離線視覺基準測試集（Benchmark Corpus）」設計清單

### 6.1 現有真實截圖與資產庫完整規模（唯讀盤點）

| 來源資料夾 | 檔案張數 | 總體積 | 狀態與用途建議 |
| :--- | :---: | :---: | :--- |
| `logs/screenshots/2026-11-13` | 2 張 | 2.52 MB | 早期測試圖 |
| `logs/screenshots/2026-11-16` ～ `2026-11-20` | 863 張（日均 172 張） | 742.39 MB | v4～v5 歷史凍結庫（含早期各種彈窗與教學） |
| **`logs/screenshots/2026-11-21`** | **171 張**（ok 51 / fail 120） | **146.74 MB** | **✅ 核心凍結基準庫（v5.2 前對照）** |
| **`logs/screenshots/2026-11-24`** | **172 張**（ok 50 / fail 122） | **105.95 MB** | **✅ 核心凍結基準庫（v5.2 上線日，含 `alliance_manage_deny` 8 張、`daily_missions` 9 張）** |
| **`logs/screenshots/2026-11-25`** | **174 張**（ok 52 / fail 122） | **115.99 MB** | **✅ 核心凍結基準庫（含 `hunt_beasts` 出征頁、探險、招募、釣魚活動）** |
| **`logs/screenshots/2026-11-26`** | **170 張**（ok 50 / fail 120） | **121.21 MB** | **✅ 核心凍結基準庫（含 `intel_map` 雙鈕 12 張、建築家具／幸存者 10+ 張、大熔爐浮層）** |
| `logs/screenshots/2026-11-27` | ~170 張（滾動更新中） | 108.43 MB | ⚠️ **活體外掛持續自動清理舊檔，絕不可寫死做基準集路徑！** |
| `logs/*.png`（頂層手動驗收圖） | **180+ 張** | — | 涵蓋完整子頁實拍（`b1_mail*`、`b2_pet_*`、`b2_shop_*`、`b3_recruit*`、`b4_vip_*`、`b5_cart_*`、`b6_ally_treasure*`、`dp_intel_*`、`exp_travel_*` 等），極適合補齊冷門介面正樣本！ |
| `logs/demo_runs/` | 10 檔（含 2 次人工錄影關鍵幀） | ~1.1 MB | `demo_20261125_live`、`demo_20261125_v2` |
| `templates/720x1280/*.png` | **108 張** | — | 現有正式 ROI 模板庫 |
| **全截圖目錄總計（11/13～11/27）** | **1,722 張** | **1,343.22 MB** | — |

> **重要提醒 `@v6-coder`**：請以 **`logs/screenshots/2026-11-21`、`2026-11-24`、`2026-11-25`、`2026-11-26` 共 687 張凍結截圖**（外加 `logs/b1_*.png`～`logs/exp_*.png` 補充罕見子頁）作為 `wos_bot/vision_bench_suite.py` 的基準語料庫，**避開正在被活體 `run_bot.py` 滾動刪檔的 `2026-11-27/`**，確保每日基準測試 100% 可重現且絕不觸發 `FileNotFoundError`！

### 6.2 `2026-11-21`＋`2026-11-24`～`2026-11-26`（687 張凍結庫）畫面分布與精選基準測試樣本清單

在 687 張凍結截圖中，現行 `identify_screen()` 的類別分布為：`unknown` **176 張**、`main_city` **159 張**、`exit_confirm_dialog` **82 張**、`left_sidebar` **57 張**、`alliance_menu` **45 張**、`world_map` **19 張**、`pet_skill_popup` **17 張**、`intel_map_screen` **15 張**、`building_survivor_popup` **14 張**、`alliance_manage_deny_screen` **13 張**、`alliance_chest_screen` **13 張**、`explore_screen` **11 張**、`daily_missions_screen` **10 張**、`heroes_screen` **10 張**、`world_search_panel` **7 張**、`recruit_screen` **7 張**、`alliance_tech_screen` **6 張**、`mail_screen` **5 張**、`chief_order_screen` **5 張**、`alliance_help_screen` **3 張**、`explore_idle_popup` **3 張**、`congrats_dismiss_popup` **3 張**、`vip_screen` **2 張**、`bag_screen` **2 張**、`tech_donate_popup` **2 張**、`beast_attack_popup` **1 張**（共涵蓋 **25 種已知畫面＋大量高價值未知／故障樣本**）。

建議 `vision_bench_suite.py` 直接內建下列 **8 大必測分組（共約 120 張精選代表樣本，從凍結資料夾抽樣，單輪執行 < 3 秒）**：

| 基準分組 | 驗證目標（對應 `@vision-scout` 6 大實驗組） | 精選凍結實機截圖路徑範例（相對專案根目錄） |
| :--- | :--- | :--- |
| **G1. 主城紅點召回＋外環濾網＋遮罩找左箭頭** | 驗證 `btn_left_sidebar_open` 遮罩召回 `>= 98%`、紅點外環濾網 0 漏報真紅點 | `logs/screenshots/2026-11-24/235941_851_instance_0_alliance_help_donate_fail_nav_alliance.png`<br>`logs/screenshots/2026-11-24/235840_331_instance_0_collect_resources_fail_btn_left_sidebar_open.png`<br>`logs/screenshots/2026-11-25/184233_951_instance_0_collect_resources_fail_btn_left_sidebar_open.png`<br>`logs/screenshots/2026-11-26/110339_535_instance_0_alliance_help_donate_ok_back.png`<br>`logs/screenshots/2026-11-26/110405_982_instance_0_research_tech_fail_miss_btn_left_sidebar_open.png` |
| **G2. 禁區與高風險防呆（100% 攔截門檻）** | `alliance_manage_deny_screen` 100% 辨識（絕不誤判為 `alliance_menu`）、`exit_confirm_dialog` 100% 攔截、`RapidFuzz` 黑名單壓測 | `logs/screenshots/2026-11-24/235905_173_instance_0_alliance_help_donate_fail_btn_alliance_chest_entry.png`<br>`logs/screenshots/2026-11-24/235949_216_instance_0_alliance_help_donate_fail_btn_alliance_tech_entry.png`<br>`logs/screenshots/2026-11-25/184110_359_instance_0_alliance_help_donate_fail_btn_alliance_help_entry.png`<br>`logs/screenshots/2026-11-25/184558_363_instance_0_alliance_help_donate_fail_nav_alliance.png` |
| **G3. `hunt_beasts` 出征頁修復驗收** | 驗證 `march_deploy_screen`（帶 `[罐頭] 10`）辨識率從 `0%` 升至 **`100%`**，並準確定位出征鈕 | `logs/screenshots/2026-11-25/185108_917_instance_0_hunt_beasts_fail_btn_beast_attack.png`<br>`logs/screenshots/2026-11-25/185112_423_instance_0_hunt_beasts_fail_unlearned_offline.png`<br>`logs/screenshots/2026-11-25/185103_927_instance_0_hunt_beasts_ok_swipe.png`<br>`logs/screenshots/2026-11-26/105633_545_instance_0_hunt_beasts_fail_icon_search_beast.png` |
| **G4. `world_intel` 雙鈕與無鈕對照** | 驗證右半「一键领取(8)」精準命中 `(528,1195)`、無可領時 0 誤點 | `logs/screenshots/2026-11-26/110552_078_instance_0_world_intel_fail_tap_xy.png`（有雙鈕）<br>`logs/screenshots/2026-11-26/110547_985_instance_0_world_intel_ok_tap_xy.png`（有雙鈕）<br>`logs/screenshots/2026-11-24/235629_071_instance_0_world_intel_fail_tap_xy.png`（無可領對照） |
| **G5. 建築家具／幸存者／大熔爐／科技樹補檔驗收** | 驗證補檔後這 4 類高頻 `unknown` 全數轉正，不再回傳 `unknown` | `logs/screenshots/2026-11-26/110120_585_instance_0_collect_resources_fail_unlearned_offline.png`（家具）<br>`logs/screenshots/2026-11-25/184009_882_instance_0_world_intel_fail_anchor_main_world_btn.png`（幸存者）<br>`logs/screenshots/2026-11-26/110503_902_instance_0_upgrade_buildings_fail_unlearned_offline.png`（大熔爐＋手指）<br>`logs/screenshots/2026-11-24/235351_332_instance_0_collect_resources_fail_unlearned_offline.png`（科技研究）<br>`logs/screenshots/2026-11-26/110450_249_instance_0_research_tech_ok_tap_xy.png`（戰爭學院圓環） |
| **G6. 按鈕 5 態色彩（灰化冷卻 vs 鮮綠／鮮藍／課金橘）** | 驗證 `pet_skill_popup` 5 格冷卻灰化跳過、`daily_missions` 雙頁籤分辨、課金橘鈕 100% 辨識 | `logs/screenshots/2026-11-24/235307_323_instance_0_arena_free_fail_tap_xy.png`（成長任務）<br>`logs/screenshots/2026-11-24/235238_732_instance_0_arena_free_fail_swipe.png`（每日任務）<br>`logs/screenshots/2026-11-25/184727_288_instance_0_red_dot_cleaner_fail_tap_xy.png`（釣魚活動頁）<br>`logs/b2_pet_open.png`、`logs/b4_pet_pop.png`、`logs/b2_shop_open.png`、`logs/b6_ally_treasure.png` |
| **G7. HUD 數值 CCA 極速辨識 vs PaddleOCR 對照** | 驗證體力（`542`/`636`）、戰力（`540,290,679`）、頂欄倒數（`15:47`）、佇列（`32/32`）一致性 100%＋低信心自動回退 | 取 G1 主城圖群（頂欄 `top_timer` / `top_queue` / `top_power` / `chief_stamina` ROI）＋ `logs/b3_recruit.png`（招募倒數） |
| **G8. 全畫面預篩延遲與未知頁負樣本防誤判** | 驗證 4 區 HSV 預篩＋右移標題模板後，`unknown` 識別 p95 從 `25 ms` 壓低至 `< 5 ms`、且 `anchor_alliance_header` 對非聯盟子頁誤報率 = `0%` | `logs/screenshots/2026-11-24/235530_045_instance_0_free_recruit_fail_btn_heroes_recruit_entry.png`（阿赫摩斯）<br>`logs/screenshots/2026-11-25/184904_365_instance_0_claim_mail_fail_unlearned_offline.png`（科研所說明）<br>`logs/screenshots/2026-11-25/184338_681_instance_0_alliance_help_donate_fail_btn_alliance_help_entry.png`（真 `alliance_menu` 正樣本）<br>＋ 隨機抽取 `2026-11-21`～`11-26` 其餘各類畫面補足至 120 張 |

---

## 七、給 `@v6-coder` 的可立即落地修改清單（精準到檔案與行號）

按投入產出比與對成功率／紅點消除的影響，分 **P0（立刻修，拉升成功率 +25% 以上）**、**P1（補齊任務完成度與提速）**、**P2（長期演進與資料衛生）**：

| 優先級 | 目標檔案與行號 | 具體修改內容 | 預期量化改善 |
| :---: | :--- | :--- | :--- |
| **P0-1** | `wos_bot/state_machine.py:1333`<br>`wos_bot/state_machine.py:1046-1056`<br>`wos_bot/state_machine.py:1553-1560` | ① `ActionPlan(kind="back")` 無論是否帶 `expected_screen`，`eff_timeout` 下限改為 **`1.45s`**（原 `min(0.95, ...)` 過短）；② `back_on_unknown` 送 `back()` 後強制呼叫 `wait_for_roi_change(timeout=1.4)` 確認畫面變化再繼續；③ `recover_to_main_city` 先確認目前非 `main_city` 才點左上返回 `(46, 36)`，防誤點領主頭像 | 根除 88.8% 連環 `exit_confirm_dialog`（每千步退出彈窗從 190+ 次壓至 `< 15` 次），整體步驟成功率直衝 **+18%～22%** |
| **P0-2** | `wos_bot/tasks/world_intel.py:166-179`<br>`wos_bot/tasks/world_intel.py:237` | ① 情報底部按鈕改分左右兩區偵測：右半 `(380..680, 1150..1240)` 綠鈕「一键领取」→ 點 **`(528, 1195)`**；左半 `(40..340, 1150..1240)` 若出現「全部执行」可選優先點擊（或掃 pin）；② 第 237 行不存在的 `btn_march_deploy` 修正為支援 `btn_march_send` / `btn_march_send_stamina` / 固定藍色出征按鈕 | `world_intel` 領獎失敗率從 **91% → < 5%**，立刻領光囤積的 8+ 件情報並消化過剩 636 體力 |
| **P0-3** | `templates.yaml:72-76, 515-520`<br>`wos_bot/tasks/hunt_beasts.py:186-193` | ① 從凍結圖 `2026-11-25/185108_917` 裁切帶體力罐頭之 `btn_march_send_stamina.png`（用 `mask_exclude_rects` 遮罩右側數字 `10`），放進 `march_deploy_screen` 錨點（或改以 `anchor_march_equalize` 單錨點 `min_anchors: 1`＋雙按鈕候選）；② `hunt_beasts.py:186` 同步支援無體力／有體力兩版出征鈕（含藍色按鈕色彩保底＋OCR「出征」確認） | `hunt_beasts` 出征辨識率從 **0% (0/52) → 100%**，恢復每日穩定打野怪與體力消耗 |
| **P0-4** | `wos_bot/state_machine.py:976-982`<br>`wos_bot/tasks/alliance_help_donate.py`（`nav_alliance` 步驟） | ① `alliance_manage_deny_screen` 逃離動作從 `kind="back"`（實測 **28/28 失效**）改為 `kind="tap_xy", target_xy=(46, 36), expected_screen="alliance_menu"`（實圖確認左上 `←` 箭頭）；② 點完 `nav_alliance` `(534,1235)` 延長 `poll_timeout_sec=2.6`，且重試前先快速複驗是否已切到 `alliance_menu`，避免雙擊點穿右下 `设置` 齒輪 `(522,1205)` | 根治 `alliance_manage_deny_screen` 誤入與卡死，省下每次 15～25 秒防呆空轉 |
| **P0-5** | `templates.yaml:218-222, 845-850`<br>`wos_bot/tasks/upgrade_buildings.py:90-145`<br>`wos_bot/tasks/research_tech.py` | ① 從 `2026-11-26/110120_585` 裁切 `anchor_building_furniture_tabs.png` 加入 `building_survivor_popup.anchors`；② 從 `2026-11-26/110503_902` 建立 `furnace_control_panel` 模板，讓 `upgrade_buildings` 可點橘色「升级」進入真正的 `building_upgrade_screen`（並正常寫入火晶保護記憶）；③ 從 `2026-11-24/235351_332` 建立 `research_tree_screen` 模板 | 消除 **370+ 次 `unlearned_offline`**（`collect_resources` 276 + `upgrade_buildings` 94），大幅拉升 `collect_resources` 與 `upgrade_buildings` 成功率 |
| **P1-1** | `wos_bot/vision/matcher.py`<br>`templates.yaml`（熱點模板） | 落地 `@vision-scout` 驗證過的兩大主力加速：① 宣告式 `mask_exclude_rects` 灰階遮罩比對（`0.49 ms`，強制 `np.nan_to_num`）套用到 `btn_left_sidebar_open`、`btn_alliance_tech_entry`、`btn_world_search`、`btn_march_send_stamina`；② `identify_screen()` 前加 0.25 ms 四區 HSV 大類預篩，並對子頁頂欄標題模板避開共用 `←` 箭頭 | `btn_left_sidebar_open` 失敗率從 71% 降至 `< 2%`；`unknown` 辨識 p95 從 `25 ms` 降至 `< 5 ms` |
| **P1-2** | `wos_bot/tasks/daily_missions.py:62-95`<br>`wos_bot/tasks/arena_free.py:82-145`<br>`wos_bot/tasks/red_dot_cleaner.py:287-289` | ① `daily_missions` 修正標題 OCR ROI 為 `(262, 74, 196, 100)`，新增進度條 7 顆活躍度發光寶箱領取（HSV 高亮黃光判定）與「成长任务」有紅點先領；② `arena_free` 新增「今日競技場已完成」快取旗標（免每 30 分鐘白滑 8 次均耗 56 秒）；③ `red_dot_cleaner.py:288` 取消將左下任務卷軸 `(0,960,125,110)` 綁死在 `skip_world_intel` 下 | 清掉左下長期殘留紅數字 `1`，`arena_free` 每日總耗時大降 **80%+** |
| **P1-3** | `wos_bot/tasks/free_recruit.py:131-138`<br>`wos_bot/tasks/snowfield_travel.py:251`<br>`wos_bot/tasks/red_dot_cleaner.py` | ① `free_recruit` 拿掉 `min(cds, 300)` 上限（改上限 `3600s` 或依真實倒數）；② `snowfield_travel.py:251` 禁止對 `unknown` 盲點 `(48,40)`，改走安全 `back`；③ `red_dot_cleaner` 導入 `pet_skill_popup` HSV 灰化冷卻 0 點擊跳過、把 `mail_screen` 豁免戰報字眼 `keyword:集結` 誤殺、對主城右中戰爭倒數旗幟 `(687,514)` 加入排除區、對 `consec_empty >= 3` 的永久囤貨紅點（英雄 `(218,1190)`／VIP 已領完）改採 `Fast pHash` 早退與長冷卻 | `red_dot_cleaner` 平均耗時從 `40.7s` 壓低至 `< 20s`；主城殘留可領紅點大幅收斂，只剩刻意保護囤貨紅點 |
| **P1-4** | `wos_bot/capture.py:283-293, 601` | 修正 `trigger_reconnect()` 跨執行緒直接 `close()` 通訊端引發的 `[WinError 10038]`（改先設重連旗標＋`shutdown(SHUT_RDWR)` 由串流執行緒回收） | 消除 `heal_wounded`（42 次）、`train_troops`（40 次）等上百次串流瞬斷卡頓 |
| **P2-1** | `wos_bot/self_auditor.py:111, 123` | `record_unknown_ui_design()` 雜湊前先剝離 `top_title` 數字／時間字串並結合 `Fast pHash`（漢明距離 `<= 6` 合併），同時濾除純過場黑幕 | `discovered_ui_designs.json` 雜訊指紋減少 **80%**（50 筆收斂為 ~11 類乾淨介面） |
| **P2-2** | `wos_bot/vision/ocr_engine.py` | 落地 `@vision-scout` 驗證之 `RapidFuzz 3.14.6` 黑名單 1 字誤讀防呆（`0.0004 ms`）＋ HUD 數值 CCA 極速通道（`0.065 ms`，低信心自動退回完整 OCR；鑽石與黑名單強制保留完整 OCR） | 體力／倒數讀取提速 **230×～690×**，黑名單防線抗 1 字誤讀仍保 100% 攔截 |
