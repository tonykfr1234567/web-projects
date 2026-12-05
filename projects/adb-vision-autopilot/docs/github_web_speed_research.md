# 《無盡冬日》（Whiteout Survival）開源外掛技術與社群攻略提速深度研究報告

> **研究角色**：GitHub 開源外掛與網路攻略深度情報員（`github-scout`）  
> **適用專案**：`whiteout-survival-autopilot`（逍遙模擬器 MEmu `720×1280` / DPI `320`、`com.gof.china`）  
> **安全紅線**：全程維持 **100% 零鑽石消耗、零現金儲值、不碰銀行定存與戰鬥寵物技能、不退盟、每 5 分鐘（<= 300 秒）必檢紅點**。

---

## 一、先盤點我們已經做了哪些（絕不重複造輪子）

在提出新方案前，已實際檢閱專案內的 [README.md](../README.md)、[config.yaml](../config.yaml)、[adb_client.py](../wos_bot/adb_client.py)、[capture.py](../wos_bot/capture.py)、[state_machine.py](../wos_bot/state_machine.py)、[matcher.py](../wos_bot/vision/matcher.py)、[ocr_engine.py](../wos_bot/vision/ocr_engine.py)、[red_dot.py](../wos_bot/vision/red_dot.py)、[optimal_paths.py](../wos_bot/optimal_paths.py)、[city_cache.py](../wos_bot/city_cache.py)、[path_optimizer.py](../wos_bot/path_optimizer.py)、[logging_utils.py](../wos_bot/logging_utils.py) 與 [red_dot_cleaner.py](../wos_bot/tasks/red_dot_cleaner.py)。

### 已實作（表現已達水準，無須重複做）
- **高速視訊擷取**：`scrcpy-server.jar` v2.7 原始 H.264 串流 ＋ PyAV 最新影格解碼（取影格 `< 0.05 ms`，遠勝傳統 `adb screencap` 的 `314 ms`）。
- **常駐殼層連線**：`AdbClient.run_fast_shell()` 已建立常駐 `adb shell` 管線，省去每次起 `adb.exe` 程序的開銷。
- **局部模板與紅點裁剪**：
  - `RoiTemplateMatcher` 已做嚴格感興趣區域（Region of Interest，簡稱 **ROI**）裁切、S3 兩階段比對（灰階粗篩 → 三通道 BGR 驗證）與同影格 `identify_screen()` 微快取。
  - `HsvRedDotDetector` 已做雙階段色相飽和度明度（HSV）零模板偵測 ＋ R1 主城四邊欄裁剪（`MAIN_CITY_UI_STRIPS`）。
  - `RoiOcrEngine` 已做單行 `det=False` 通道與 C2 1/2 降採樣鮮豔按鈕預篩（`find_colorful_button_boxes()`）。
- **最佳路徑與快取基礎**：已內建 17 項主城核心紅點／氣泡巨集（`WATCHED_15_TARGETS`）、`CityStateCache` 側欄倒數共享、與 5 分鐘冷卻（`MAX_PATROL_COOLDOWN_SEC = 300s`）。

### 尚未實作、但藏著最大加速空間的 5 大破口
1. **觸控仍走高延遲的 `input tap / swipe / keyevent`**：`capture.py` 第 272 行雖然已推送 `scrcpy-server.jar` v2.7，卻寫死 `control=false`！導致 `adb_client.py` 每次點擊仍觸發 Android 端 `app_process` 啟動 Java `Input` 指令，單次點擊白白吃掉 **120～250 ms**。
2. **每步隱藏大量重複計算**：
   - `state_machine.py` 第 675 行 `check_connection_health()` **每一步**都起外部行程跑 `adb connect` ＋ `adb get-state`（平白耗掉 **60～140 ms/步**）。
   - 第 1037 行步驟結尾才剛做完 `observe_screen()`，下一步第 672 行又立刻重做一次 `observe_screen()`。
   - 未知活動子頁會無條件對中央大框跑 `check_disconnect_banner()`（`det=True`）＋ `detect_reward_modal()` 4 條 OCR（每次 **150～350 ms**）。
   - 子頁剛讀過按鈕文字，點擊前 `check_blacklist_in_roi()` 又無快取重跑一次 `det=True` OCR（**70～160 ms**）。
3. **光學字元辨識（Optical Character Recognition，簡稱 OCR）未開硬體指令集與批次推理**：`PaddleOCR` 初始化未顯式設定 `enable_mkldnn=True` 與 `rec_batch_num`；且 `_find_subscreen_free_claim()` 對多達 12 顆按鈕逐一串列呼叫 OCR。
4. **同步截圖寫磁碟阻塞主迴圈**：`state_machine.py` 第 1072 行每步都在主執行緒同步執行全圖 `720×1280` PNG 壓縮與寫檔（**25～55 ms/步**）。
5. **常駐假紅點每 5 分鐘重複深探 16 步**：尚未建立「視覺指紋快檢早退」與完整「假紅點／付費陷阱 0 點擊規則」，導致不可消除紅點持續吃掉巡檢步數。

---

## 二、GitHub 開源專案與底層自動化框架情蒐

### 1. 查證過的開源參考專案清單

| 專案名稱與連結 | 領域 | 可直接借鏡的關鍵提速技術 |
|---|---|---|
| **[Genymobile/scrcpy](https://github.com/Genymobile/scrcpy)** | Android 低延遲投屏與控制核心 | `scrcpy-server.jar` v2.7 內建雙向 `control` 通道（`ControlMessageReader.java` / `DesktopConnection.java`），直接呼叫 Android `InputManager.injectInputEvent()`，單次觸控／按鍵延遲 **< 5～12 ms**，免額外二進位檔。 |
| **[MaaXYZ/MaaFramework](https://github.com/MaaXYZ/MaaFramework)** | 新一代手遊黑盒自動化框架 | ① **`wait_freezes` 雙幀穩態確認**取代死板延遲；② **Batch OCR with cache** 批次推理＋區域快取；③ **感知雜湊（dHash / pHash）** 快速畫面比對；④ 灰階模板預轉換與共用（比三通道快 ~2.8 倍）。 |
| **[MaaAssistantArknights/MaaTouch](https://github.com/MaaAssistantArknights/MaaTouch)** | Android 原生高速觸控注入器 | 純 Android 原生實作 `minitouch` 協議，相容現代 Android 與各類模擬器，延遲 **< 10 ms**，可作 `scrcpy-control` 之外的第二高速備援。 |
| **[openstf/minitouch](https://github.com/openstf/minitouch)** | 經典底層多點觸控守護行程 | 直接向 `/dev/input/event*` 寫入事件，零 Java 行程啟動開銷（但 Android 10+ 權限相容性不如 `scrcpy-control` 與 `MaaTouch`）。 |
| **[LmeSzinc/AzurLaneAutoScript](https://github.com/LmeSzinc/AzurLaneAutoScript)** (`Alas`) | 業界標竿 Python 手遊自動化框架 | ① **`skip_first_screenshot` 影格復用機制**（消除相鄰步驟重複截圖與辨識）；② 嚴格的 `click_interval` 防連點節奏控管；③ `MaaTouch` / `minitouch` 無縫熱切換與 `stuck` 卡死自救。 |
| **[PaddlePaddle/PaddleOCR](https://github.com/PaddlePaddle/PaddleOCR)** | 本專案現用 OCR 引擎 | 透過 `enable_mkldnn=True`（Intel oneDNN CPU 加速）、調整 `cpu_threads` 與 `rec_batch_num`（預設 6 → 16～30），以及呼叫底層批次識別介面一次處理多個裁切按鈕，將串列 N 次推理壓成 1 次。 |
| **[RapidAI/RapidOCR](https://github.com/RapidAI/RapidOCR)** | ONNX Runtime 輕量級 PP-OCR 封裝 | 同樣載入 PP-OCRv4 模型但脫離龐大 PaddlePaddle 依賴；離線包體積大減且冷啟動極快（需注意在 x86 CPU 上調好 ONNX intra-op 執行緒數才能追平或超越開啟 oneDNN 的 PaddlePaddle）。 |
| **[Shederator/wosbot](https://github.com/Shederator/wosbot)** (`Frostguard`) | 《無盡冬日》開源桌面自動化機器人 | 明確建議將模擬器鎖定直向 `720×1280` / DPI `320`，並**關閉遊戲內動態飄雪、日夜切換與高畫質特效**，大幅減少畫面雜訊對辨識與差異偵測的干擾。 |
| **[batazor/whiteout-survival-autopilot](https://github.com/batazor/whiteout-survival-autopilot)** | Go + Python 微服務《無盡冬日》機器人 | 採用以存活時間（Time-To-Live，簡稱 **TTL**）為核心的任務排程器，將辨識與控制解耦，並以專屬標註管線（Label Studio）收斂未知畫面模板。 |
| **[AminulIslamSifat/whiteout-survival-bot](https://github.com/AminulIslamSifat/whiteout-survival-bot)** | 多帳號《無盡冬日》高速串流機器人 | 強調以高速視訊管線（串流取代輪詢截圖）支撐多開帳號巡檢，並保留標準 ADB 截圖作為降級備援。 |
| **[HuNiu-rgp/wosbot](https://github.com/HuNiu-rgp/wosbot)** | 《無盡冬日》ADB 日常腳本 | 整合日常領獎、採集、練兵、建築升級的多實例腳本結構。 |
| **[whiteout-project/bot](https://github.com/whiteout-project/bot)** | 《無盡冬日》開源社群／禮包碼機器人 | 補充遊戲外自動化（禮包碼自動兌換、官職預約提醒、活動倒數通知），與本專案遊戲內掛機互補。 |

### 2. Android 觸控注入延遲機制橫向評比（如何把 150～300 ms 壓到 < 20 ms）

| 觸控注入方式 | 底層原理 | 單次點擊延遲 | 在 MEmu 720×1280 適用度 | 本專案建議角色 |
|---|---|---:|---|---|
| 傳統 `adb shell input tap`（逐次開程序） | 每次新建 `adb.exe` ＋ Android 端 `app_process` 啟動 Java `Input` | `180～450 ms` | 高（最慢） | 已淘汰 |
| **常駐 `adb shell` ＋ `input tap`（本專案現況）** | 省去 Windows `adb.exe` 建立，但 Android 端每次仍 fork `app_process` | **`120～250 ms`** | 高（但仍是最大瓶頸） | 降級為第 3 層斷線保底 |
| **`scrcpy-server` v2.7 Control Socket（最推薦）** | 共用既有 `scrcpy-server.jar` 常駐行程，經本地 TCP 送 32-byte 二進位封包直打 `InputManager.injectInputEvent()` | **`2～8 ms`**（加 20ms 擬人按壓總計 ~25ms） | **極高（零新二進位依賴、免 Root、不干擾 `getevent` 真人觸控監聽）** | **第 1 首選主力** |
| `MaaTouch`（MAA 開源原生實作） | 常駐 Android 原生程式，走 `minitouch` 文字協議送事件給 `InputManager` | `5～15 ms` | 高（需額外推送約 50KB 檔案） | 第 2 層高速備援 |
| `minitouch` / 常駐 shell `sendevent` | 直接寫入 Linux `/dev/input/eventX` 核心事件節點 | `1～8 ms` | 中（需偵測正確 event 節點與座標系縮放，且會觸發 `getevent` 造成真人監聽誤判） | 不建議優先採用 |

---

## 三、《無盡冬日》網路實戰攻略：最短紅點路徑、一鍵領取與假紅點總整理

綜合 **Reddit (`r/whiteoutsurvival`)**、**巴哈姆特哈啦區**、**NGA 玩家社區**、**TapTap**、**17173 官方版本更新公告**與 **Whiteout Survival Handbook / Wiki** 攻略情報，針對「減少無效點擊步數」與「零鑽石安全」整理出實戰決策表：

### 1. 遊戲內「一鍵領取」與「最短跳轉路徑」補完清單

| 功能模組 | 社群實戰最速路徑 / 隱藏一鍵領取 | 對照本專案現況（`optimal_paths.py`）之再提速點 |
|---|---|---|
| **左側佇列總覽面板（`left_sidebar`）** | 一個入口串聯倉庫補給、生命之樹、地心探險、雪原遊歷、建築／三兵營／科技狀態。**Reddit 玩家反覆提醒的「隱藏捲動陷阱（Scroll-Down Secret）」**：未往下滑到底會漏掉排在地心探險或生命之樹下方的在線獎勵／設施入口，導致左側箭頭紅點一直消不掉！ | `img09_left_sidebar` 已有捲動旗標，建議**固定一次掃完頂部＋底部兩段並快取全項倒數**，同時把「倉庫補給 → 地心探險 → 雪原遊歷 → 晨曦島」全部在單次進側欄內依紅點／綠勾一次收割完畢，減少反覆進出主城。 |
| **地心探險（Labyrinth）** | 通關前 10 關後即解鎖**一鍵掃蕩**；直接從左側欄捷徑直達（比先找指揮部再點地心探險少 2 步），且別忘記順手點取掛機被動獎勵，避免紅點殘留。 | 本專案已走側欄進地心探險雙掃蕩 `(360, 1215)`，可補檢地心探險內掛機被動寶箱與商店免費分頁紅點，避免漏網。 |
| **寵物系統（聯盟寶藏 ＋ 尋寶 ＋ 技能）** | 官方更新已於「寵物盟友分享寶藏」實裝**「一鍵領取」**；內政 5 大綠錘寵物技能（如北極狼送體力、洞穴鬣狗建築加速、麝牛瞬收採集）與尋寶發光寶箱集中在右側「寵物腳印」單一入口。 | `img01_pet_skills_adv` 已覆蓋綠錘技能與聯盟寶藏，可將「聯盟寶藏一鍵領取」改以**綠鈕模板直接定位（< 1ms）**，免全頁 OCR 掃描。 |
| **聯盟（互助 ＋ 戰利品 ＋ 盟友贈禮 ＋ 科技）** | 進入聯盟後依序「聯盟互助全部幫助 → 聯盟寶箱（戰利品一鍵領取 ＋ 切換盟友贈禮右側一鍵領取）→ 聯盟科技推薦大拇指藍鈕純資源捐獻」。 | `img04_bottom_alliance` 已有完整順序；實戰上若**進聯盟主頁直接比對 3 個子入口右上角 0.2ms `has_red_badge()`**，沒紅點的子頁直接 0 點擊跳過（特別是寶箱頁與互助頁）。 |
| **郵件匣（Mail）** | 每個有紅點的分頁右下都有「一鍵已讀&領取」，一次清空整頁。 | 進郵件後只對**上方帶紅點的分頁標籤**切換並點一鍵已讀&領取，嚴守不碰左下「刪除所有已讀」。 |
| **限時活動 / 釣魚錦標賽 / 每日任務** | 官方多次版本更新已於釣魚錦標賽日常、心願小筑、活動里程碑等頁面加入底部大顆綠色**「一鍵領取 / 全部領取」**按鈕。 | 在 `_find_subscreen_free_claim()` 之前先跑「底部綠底大按鈕快速通道」：若頁面底部出現大顆鮮綠鈕，先只辨識該 1 顆按鈕，命中「一鍵領取」直接點擊，**一次跳過 5～12 顆單筆領取按鈕與 11 次 OCR**！ |
| **晨曦島（Daybreak Island）** | 透過港口或側欄進入後，核心免費紅點僅為**生命之樹收集結晶**與伐木營滿額；社群強調**切勿重複購買低階裝飾物**（全局加成只取唯一／最高階生效）。 | 進入晨曦島僅收取生命之樹結晶後立刻返回，不點進海島裝飾商店亂逛（省 4～8 步並零浪費結晶）。 |
| **燈塔情報（Lighthouse Intel）** | 每日 UTC `0:00 / 8:00 / 16:00` 刷新 3 次，完成後有「一鍵領取」；但部分聯盟在備戰活動期間會要求保留情報任務不領。 | 維持本專案現有優良隔離設計：`red_dot_cleaner` 預設 `skip_world_intel: true` 不誤碰野外燈塔，統一交由 `world_intel` 獨立任務依排程與體力門檻安全處理。 |

### 2. 社群公認「常駐假紅點／付費陷阱／抗紅點」0 點擊略過清單

國外 Reddit 社群甚至流行一句口號叫 **「Resist the Red Dot（忍住別點紅點）」**，加上巴哈姆特與 TapTap 玩家整理的「消不掉的假紅點重災區」，分成兩類處置原則：

| 假紅點／陷阱位置 | 社群查證成因 | 風險／浪費 | 外掛最佳處置策略（兼顧每 5 分鐘必檢） |
|---|---|---|---|
| **VIP 統帥頁下方尊享禮包區** | 課金禮包每日重置亮紅點 | 付費陷阱＋空轉 | **0 點擊排除**（固定只收頂部每日免費點數與免費寶箱即退）。 |
| **商城／購物車付費特惠分頁** | 達戰力／熔爐門檻觸發隱藏課金禮包未預覽、月卡／週卡提醒 | 付費陷阱＋空轉 | **只走 2 個固定免費點**（免費木寶箱 ＋ 橫滑每日特惠免費銀寶箱），其餘付費頁籤 0 點擊直接略過。 |
| **付費通行證橘色「繼續領取」鈕** | 領完免費格後出現橘色誘點鈕引導買戰令 | 課金風險 | 已於色彩與黑名單封鎖，列入**畫面級跳過條件**：領完免費綠鈕即刻結束該頁，不再探測橘鈕。 |
| **銀行（Bank）鑽石定存紅點** | 可存入鑽石賺利息時亮紅點 | 違反零鑽石紅線 | **永久 0 點擊排除**（絕不存入鑽石）。 |
| **英雄頁（升星／通用金碎／裝備強化／傳記）** | 玩家刻意為**最強領主／王國大戰（SvS）**囤積通用碎片與強化石，導致英雄按鈕常年掛紅點 | 誤燒囤貨＋每 5 分鐘空探 16 步 | 只執行「免費單抽（依 `free_recruit_ready_at` 倒數，冷卻中 0 點擊）＋積分寶箱＋特訓營空位」，**不進入個別英雄升星／裝備頁**。 |
| **領主頭像（裝備／寶石囤貨紅點）** | 強韌合金／拋光液／寶石材料足夠但刻意留著或未達目標時常駐紅點 | 每 5 分鐘空探 | 只做固定免費點讚與安全檢查；若進場首幀與 5 分鐘前**視覺指紋一致**，1 步秒退。 |
| **競技場剩餘次數紅點（每日任務／活動）** | 官方更新後只要還有未打的免費競技場次數，就會在日常／活動掛整天紅點（很多玩家會留到 UTC 重置前才衝榜） | 每天掛機反覆誤判空探 | 由獨立任務 `arena_free` 控管；`red_dot_cleaner` 遇到「每日任務僅剩未完成前往／競技場」時識別無「領取」綠鈕即刻秒退。 |
| **聯盟投票／調查／聯盟商店／聯盟戰爭／聊天 `New`** | R4/R5 建立的測試投票、聯盟商店可買道具、集結與聊天頻道未讀 | 誤點商店買東西或誤進戰爭頁 | 嚴格排除聯盟戰爭、據點爭奪、聯盟商店與聊天列（本專案已排除大部分，可再補排除聊天 `New` 徽章與投票彈窗）。 |
| **背包新道具紅點** | 僅代表剛入手加速／資源箱未點擊預覽（非獎勵過期） | 反覆進出浪費步數 | **低優先度／限 1 層快掃**：僅快速切過帶紅點分頁消紅點即退，絕不亂開屯貨寶箱或消耗鑰匙。 |

---

## 四、依提速幅度排序的 Top 8 可落地優化清單（給 `@speed-coder` 實作藍圖）

> 基準假設：單輪完整紅點巡檢約 **60～90 步**（含探索子頁與未知活動頁）。以下預估均在 **100% 維持零鑽石黑名單防護**與**每 5 分鐘必檢紅點**前提下計算。

---

### 🏆 Top 1：消除每步 4 大冗餘計算（心跳連線檢查 ＋ `skip_first_screenshot` 影格復用 ＋ ROI 指紋 OCR 快取 ＋ 暗幕彈窗濾網）
- **預估提速幅度**：**單步省 `150～450 ms`**｜**單輪紅點清理省 `12～32 秒`**（改動全為純 Python、零硬體協議風險，CP 值最高！）
- **開源依據**：`AzurLaneAutoScript (Alas)` 的 `skip_first_screenshot` 模式、`MaaFramework` 的 OCR 區域快取機制。
- **對應本專案熱點**：`wos_bot/state_machine.py`（L362–445、L474–483、L672–676、L923–925、L1037）、`wos_bot/vision/ocr_engine.py`（L185–235、L410–459）。
- **具體實作原理**：
  1. **心跳式 `check_connection_health()`（每步立省 `60～140 ms`）**：
     - 現行每步第 675 行無條件執行外部行程 `adb connect` ＋ `adb get-state`。
     - 改為：只要 `obs.snapshot.source == "scrcpy"` 且 `obs.snapshot.age_ms < 500` 且距上次 ADB 檢查 `< 15 秒`，直接 `return True`（`0.01 ms`）；僅在串流異常、超過 15 秒或步驟連敗時才叫外部 `adb`。
  2. **`skip_first_screenshot` 上步觀測結果直傳（省 `3～300 ms/步`）**：
     - `execute_step()` 第 1037 行已經算出 `latest_obs`，把它存入 `self._cached_next_obs`（含影格 `seq` 與時間戳）。
     - 下一步第 672 行進入 `observe_screen()` 時，若最新 `scrcpy` 影格 `seq == cached.snapshot.seq` 且距離 `< 120 ms`（或主城沒有新操作），直接復用 `cached`，徹底根除「步驟尾＋步驟頭對同一張圖連續跑兩次 Tier 2 OCR」！
  3. **ROI 像素指紋 OCR 快取（每步黑名單檢查從 `80～150 ms` → `< 0.1 ms`）**：
     - 在 `RoiOcrEngine.read_roi_text()` 加入小型 LRU 快取（容量 128、TTL 3.0 秒），快取鍵為 `(clamped_roi, use_single_line, blake2b(crop[::4, ::4].tobytes(), digest_size=8))`。
     - 因為 `_find_subscreen_free_claim()` 剛讀完按鈕 ROI，0.05 秒後 `execute_step()` 的黑名單閘門檢查同一按鈕只要像素一模一樣就直接命中快取；**只要按鈕任何像素有變（例如彈出鑽石確認窗）雜湊立刻改變、強制重跑 OCR，零安全折扣！**
  4. **0.3 ms「暗幕前置濾網」閘門（未知子頁免跑無效斷線／恭喜彈窗 OCR，省 `150～350 ms/次`）**：
     - 在 `observe_screen()` 進 Tier 2a（`check_disconnect_banner`）與 Tier 2b（`detect_reward_modal` 的 4 條恭喜獲得掃描）前，先檢查畫面四角樣本像素均值亮度：遊戲出現中央系統彈窗或「恭喜獲得」時，背景必有半透明黑幕（四角亮度明顯偏暗）或底部存在鮮豔按鈕。
     - 若畫面是明亮的正常活動子頁（無暗幕、無居中對話框邊界），跳過 4 條「恭喜獲得」OCR 掃描，並且將 `check_disconnect_banner()` 節流為「畫面連續靜止／連敗／暗幕時必檢」，把未知活動頁的 `observe_screen` 耗時從 **300+ ms 壓到 < 15 ms**！

---

### 🥈 Top 2：啟用既有 `scrcpy-server.jar` v2.7 Control Socket 二進位觸控／按鍵注入（取代 `adb shell input`）
- **預估提速幅度**：**單次點擊／返回從 `150～250 ms` → `< 5～12 ms`**（含 20ms 擬人按壓總計 ~25ms，**每步淨省 `125～220 ms`**）｜**單輪紅點清理省 `7.5～19.8 秒`**（全 13 項任務通吃提速！）
- **開源依據**：`Genymobile/scrcpy` v2.7 `ControlMessageReader.java` & `DesktopConnection.java`、`MaaAssistantArknights/MaaTouch`、`AzurLaneAutoScript`。
- **對應本專案熱點**：`wos_bot/capture.py`（L258–320）、`wos_bot/adb_client.py`（L466–521）。
- **具體實作原理（精準協議藍圖，零新增二進位檔）**：
  1. **雙 Socket 連線建立（`capture.py`）**：
     - 啟動 `scrcpy-server.jar` v2.7 時，將 `control=false` 改為 `control=true`（建議將 `raw_stream=true` 明確展開為 `send_device_meta=false`、`send_codec_meta=false`、`send_frame_meta=false`、`send_dummy_byte=false`，保留純 H.264 視訊解碼無需改動 PyAV 邏輯）。
     - 在 `tunnel_forward=true` 模式下，`DesktopConnection.open()` 依序接受第 1 條連線為 **video socket**、第 2 條連線為 **control socket**。連上第 1 條 video socket 後，立刻對同一個 `127.0.0.1:<local_port>` 建立第 2 條 TCP 連線（設 `TCP_NODELAY=1`）作為 `self._control_sock`，並啟動極輕量 daemon 執行緒持續 `recv(4096)` 丟棄裝置回傳的剪貼簿封包，防止雙向緩衝區滿溢。
  2. **v2.7 精確二進位封包格式（Big-Endian `>`）**：
     - **觸控事件 `SC_CONTROL_MSG_TYPE_INJECT_TOUCH_EVENT = 2`（嚴格 32 bytes）**：
       ```python
       # action: 0=ACTION_DOWN, 1=ACTION_UP, 2=ACTION_MOVE
       # pointer_id: 固定虛擬手指 ID（例如 0xFFFFFFFFFFFFFFFE 或 1）
       # pressure: DOWN/MOVE 填 0xFFFF，UP 填 0x0000
       pkt = struct.pack(
           ">BBQiiHHHII",
           2, action, 0xFFFFFFFFFFFFFFFE,
           int(x), int(y), 720, 1280,
           0xFFFF if action != 1 else 0x0000,
           0, 0,
       )
       ```
       - **點擊（Tap）**：送 `ACTION_DOWN` → `time.sleep(random.uniform(0.015, 0.032))`（真實手指觸壓時間）→ 送 `ACTION_UP`。
       - **滑動（Swipe）**：送 `ACTION_DOWN(x1, y1)` → 分 `steps = max(5, duration_ms // 20)` 段線性／微弧插值送 `ACTION_MOVE` → 送 `ACTION_UP(x2, y2)`（比 `input swipe` 更滑順、絕不脫飛）。
     - **返回鍵 `SC_CONTROL_MSG_TYPE_INJECT_KEYCODE = 0`（14 bytes）**：
       ```python
       # keycode=4 (KEYCODE_BACK), repeat=0, metastate=0
       down = struct.pack(">BBiii", 0, 0, 4, 0, 0)
       up   = struct.pack(">BBiii", 0, 1, 4, 0, 0)
       ```
  3. **三層無縫備援與真人防搶手相容**：
     - `AdbClient.tap / swipe / back` 優先呼叫掛載的 `stream.inject_touch / inject_back`；若 `control_sock` 剛好重連或未就緒，無縫退回原本的 `run_fast_shell("input ...")`。
     - 額外紅利：`scrcpy` 走 `InputManager.injectInputEvent()` 而非 `/dev/input/event*`，**完全不會觸發背景 `getevent -lt` 誤判為真人觸控**！

---

### 🥉 Top 3：常駐假紅點 0 點擊排除 ＋ 畫面視覺指紋「1 步快檢早退」（社群「抗紅點」策略落地）
- **預估提速幅度**：**每 5 分鐘巡檢直接砍掉 `20～55 步`無效潛入**｜**單輪紅點清理省 `10～25 秒`**
- **攻略與開源依據**：Reddit `r/whiteoutsurvival`「Resist the Red Dot」、巴哈姆特／TapTap 假紅點盤點、`MaaFramework` 感知雜湊（dHash）狀態比對。
- **對應本專案熱點**：`wos_bot/tasks/red_dot_cleaner.py`、`wos_bot/path_optimizer.py`。
- **具體實作原理**：
  1. **新增常駐假紅點／付費陷阱 0 點擊靜態清單**：
     - 確保 `deal_shop_cart`（固定只收 2 個免費寶箱，絕不橫滑掃遍課金頁）、`vip_screen` 下半部、`alliance_menu`（投票／聊天／商店／戰爭）、銀行定存紅點、`heroes_screen` 升星頁都不進通用深探迴圈。
  2. **子頁「快檢視覺指紋（`ui_layout_dhash`）」1 步早退機制**：
     - 當某顆主城紅點上次完整試探後確認「無免費可領、紅點無法消除（常駐假紅點）」並進入 300 秒冷卻時，順手存下該子頁首幀的 **16×16 灰階差值雜湊（dHash）＋ 頁內鮮豔按鈕數量／位置摘要**。
     - 5 分鐘後依法規重新點進該紅點複檢時：若首幀 `dhash` 漢明距離（Hamming Distance）`<= 4` 且鮮豔按鈕位置完全無新增 → 代表這 5 分鐘內伺服器沒有解鎖新獎勵或新活動，**立刻 1 步按返回退出（耗時 < 0.3 秒）**，不再浪費 `max_probe_per_dot = 16` 步把整頁重滑一遍！
     - 若指紋有變化（例如新活動開跑、新里程碑達標），才展開完整領獎與探索。既 **100% 遵守 5 分鐘必複檢承諾**，又把常駐假紅點開銷壓縮 90% 以上。

---

### Top 4：PaddleOCR 硬體加速（`enable_mkldnn`）＋ 單次批次按鈕推理（Batch Rec）＋ 白字筆畫預篩
- **預估提速幅度**：**多按鈕子頁掃描從 `250～750 ms` → `40～90 ms`**｜**單輪紅點清理省 `6～15 秒`**
- **開源依據**：`PaddlePaddle/PaddleOCR`（`enable_mkldnn=True`、`rec_batch_num`、`text_recognizer` 批次輸入）、`MaaFramework` Batch OCR、`RapidAI/RapidOCR` CPU 執行緒調優經驗。
- **對應本專案熱點**：`wos_bot/vision/ocr_engine.py`（L113–153、L363–409）、`wos_bot/tasks/red_dot_cleaner.py`（L312–355）。
- **具體實作原理**：
  1. **開啟 Intel oneDNN（MKL-DNN）並固定執行緒數**：
     - 在 `ocr_engine.py` `_ensure_engine()` 明確加入 `enable_mkldnn=True`、`cpu_threads=min(6, os.cpu_count() or 4)`、`rec_batch_num=16`（需由 `@live-verifier` 在本機 CPU 實測確認 oneDNN 穩定且更快，若遇異常則自動降級）。
  2. **白字筆畫像素閘門（Text-Pixel Gate，耗時 `< 0.1 ms/鈕`）**：
     - 《無盡冬日》免費領取按鈕（「領取」「一鍵領取」「免費」「簽到」「掃蕩」）文字皆為高亮度白字或極淺黃字（HSV `V >= 195, S <= 75`）。送進 OCR 前先計算該按鈕裁切內的白字像素佔比，若 `< 2.5%` 或 `> 50%`（代表是純圖片／獎勵圖示框／背景橫幅而非文字按鈕），直接踢出不跑 OCR。
  3. **多按鈕一次批次識別（Batch Rec）**：
     - `_find_subscreen_free_claim()` 先完成全部候選按鈕的藍鑽過濾、橘色課金鈕過濾與白字閘門，把剩下的 `K` 顆（例如 4～12 顆）單行按鈕裁切打包成 `list[np.ndarray]`，新增 `ocr.read_batch_single_line(crops)` 直接呼叫 `PaddleOCR` 內部 `eng.text_recognizer(padded_crops)` 一次前向傳播解出全部按鈕文字（若版本不支援內部屬性則自動退回原本迴圈），把 12 次引擎往返壓成 1 次！

---

### Top 5：自適應分層逾時 ＋ 降採樣雙幀穩態確認（`wait_freezes`）＋「恭喜獲得」快收
- **預估提速幅度**：**無效試探少等 `1.5 秒/次`、有效轉場早退 `150～450 ms/次`**｜**單輪省 `5～12 秒`**
- **開源依據**：`MaaFramework` 的 `wait_freezes`（動畫停穩早退）、`AzurLaneAutoScript` 的動態輪詢節拍。
- **對應本專案熱點**：`wos_bot/capture.py`（L157–199）、`wos_bot/state_machine.py`（L366–376、L865–877、L1025–1039）。
- **具體實作原理**：
  1. **1/16 降採樣極速變化偵測**：`wait_for_roi_change()` 比對 `before_frame` 與最新幀時，對整圖或大面積 ROI 使用 `frame[::4, ::4]` 降採樣做 `cv2.absdiff`，單次比對從 ~2.5 ms 降到 `< 0.15 ms`，同時允許將 `poll_interval_ms` 縮至 `12～15 ms`。
  2. **依動作類型分層設定 `poll_timeout_sec`**：
     - 單純按鈕領獎／關閉彈窗／點分頁：`0.75～0.95 秒`（點下去沒反應 0.8 秒就知道無效，不必傻等 2.4 秒！）。
     - 一般子頁進出與返回：`1.3 秒`。
     - 主城 ↔ 野外／晨曦島／重型場景切換：維持 `2.4～2.8 秒`。
  3. **雙幀穩態早退取代寫死等待**：
     - 取消 `observe_screen()` 第 374 行寫死的 `time.sleep(0.45)`；改為偵測到畫面開始變化後，連續檢查兩幀（間隔 `40 ms`）之間差異 `< 1.8`（表示 UI 淡入動畫已經停穩）立即回傳，通常 `80～140 ms` 就完成穩態確認！
  4. **分級擬人延遲**：連續領獎連點／關閉「恭喜獲得」彈窗時用輕快真人節奏（`0.05～0.12 s`），切大頁面維持正常節奏（`0.12～0.24 s`）。

---

### Top 6：遊戲內最短紅點路徑與「一鍵領取」優先捷徑補完 ＋ 遊戲內降噪設定
- **預估提速幅度**：**單輪直接省下 `8～22 步`多餘點擊**（約 **`4～12 秒`**），並提升主城／子頁畫面穩定度。
- **攻略與開源依據**：17173 官方更新公告、Reddit `r/whiteoutsurvival`、`Shederator/wosbot` / `batazor/whiteout-survival-autopilot` 模擬器設定規範。
- **對應本專案熱點**：`wos_bot/tasks/red_dot_cleaner.py`、`wos_bot/optimal_paths.py`、`templates.yaml`。
- **具體實作原理**：
  1. **「底部大顆鮮綠一鍵領取鈕」超車通道**：進入任何活動／任務／聯盟寶箱／寵物寶藏子頁，先只掃底部區域 `(140, 1000, 440, 260)` 有無寬度 `>= 170 px` 的亮綠色按鈕，命中單行 OCR 為「一鍵領取／全部領取」立刻點擊，直接跳過上半頁所有單筆按鈕掃描與多次單點。
  2. **子入口紅點預檢（`has_red_badge` 0.2 ms 秒判）**：在 `alliance_menu`（互助／寶箱／科技）、`mail_screen`（4～5 個分頁）、`heroes_screen` 內，進子頁前先以 `has_red_badge()` 掃描各分頁／卡片右上角，無紅點的子分頁直接 0 點擊跳過。
  3. **左側佇列欄一次捲底全清**：在 `img09_left_sidebar` 確實處理「捲動後露出」的後半段入口（防漏掉在線獎勵或地心探險下方紅點而反覆進出側欄）。
  4. **模擬器遊戲內視覺降噪建議（操作層零程式碼成本）**：依 `Shederator/wosbot` 實戰規範，在《無盡冬日》遊戲設定關閉高畫質特效／動態飄雪，可大幅降低 `main_city` 背景像素抖動、減少 H.264 關鍵影格位元率與誤判機率。

---

### Top 7：截圖編碼與磁碟寫入全面非同步化（Async Background Writer）＋ 輕量格式
- **預估提速幅度**：**主迴圈每步淨省 `25～55 ms`**｜**單輪紅點清理省 `2～5 秒`**（改動極小、零行為風險）。
- **開源依據**：高頻遊戲視覺機器人零阻塞日誌管線最佳實踐。
- **對應本專案熱點**：`wos_bot/logging_utils.py`（L71–123）、`wos_bot/state_machine.py`（L1072–1078）。
- **具體實作原理**：
  - 建立背景單執行緒佇列（`queue.Queue(maxsize=12)` ＋ `daemon=True` worker）：`save_task_screenshot()` 在主執行緒僅做 `frame_bgr.copy()`（`< 0.3 ms`）丟進佇列並立刻回傳目標路徑，不阻塞下一步動作。
  - 背景執行緒負責編碼、寫檔與 `_prune_old_screenshots()` 清理；且將 `cv2.imencode` 加上壓縮等級參數 `[cv2.IMWRITE_PNG_COMPRESSION, 1]`（壓縮速度比預設快 3～4 倍），或將一般成功截圖改存 `.jpg`（品質 82，編碼僅需 `3～5 ms`、檔案小 8 倍，也有利 Google Drive 同步！失敗與黑名單截圖則維持無損 PNG 以便排錯）。

---

### Top 8：同影格共享色彩空間快取（Gray / HSV）＋ `hint_screens` 狀態預測導引
- **預估提速幅度**：**每步省 `8～20 ms`**｜**單輪省 `1～2.5 秒`**，並顯著降低 24/7 背景常駐與多開時的 CPU 佔用。
- **開源依據**：`MaaFramework` 灰階預轉換共用、`AzurLaneAutoScript` 狀態機轉移預測。
- **對應本專案熱點**：`wos_bot/capture.py`（`FrameSnapshot`）、`wos_bot/vision/matcher.py`（L248、L285–320）、`wos_bot/vision/red_dot.py`（L112）、`wos_bot/city_cache.py`（L230）。
- **具體實作原理**：
  1. **延遲計算的同影格色彩快取**：在 `FrameSnapshot` 或輕量包裝器上提供按需快取的 `gray` 陣列（單次全圖 `cvtColor` 僅 `0.4 ms`，卻能省去 `identify_screen()` 掃 27 個畫面時對數十個小 ROI 重複呼叫 `cvtColor`），以及在 `main_city` 共用四邊欄與城內氣泡區的 HSV 切片。
  2. **傳入 `hint_screens` 給 `identify_screen()`**：`state_machine.py` 呼叫 `matcher.identify_screen(frame, hint_screens=...)` 時，主動傳入 `[上次 expected_screen, 上次 screen_id, "main_city"]`，在維持「`priority < 20` 緊急彈窗永遠最先檢查」的安全順序下，讓常規畫面第 1 次比對就命中（辨識延遲從 `3～8 ms` 再壓到 `< 1.0 ms`）。

---

## 五、總結預估與建議落地分批路線圖

### 預估累計加速效益（以單輪 60～90 步紅點巡檢推算）

| 批次 | 包含項目 | 預估單輪節省時間 | 實作風險 | 零鑽石紅線影響 |
|---|---|---:|---|---|
| **第 1 批（零協議風險、立竿見影）** | **Top 1**（去冗餘 ADB/OCR/雙觀測）＋ **Top 7**（非同步截圖）＋ **Top 5**（分層逾時＋降採樣早退） | **`19～49 秒`** | 極低 | **0 削弱**（像素變動強制重跑黑名單 OCR） |
| **第 2 批（底層觸控大躍進）** | **Top 2**（`scrcpy-server` v2.7 Control Socket 觸控／按鍵注入 ＋ 斷線降級保底） | **`7.5～20 秒`** | 低～中（需實機驗證 MEmu 座標與滑動） | **0 削弱**（保留 ±5px 偏移與黑名單閘門） |
| **第 3 批（OCR 批次＋遊戲攻略邏輯）** | **Top 3**（假紅點指紋 1 步快檢）＋ **Top 4**（oneDNN ＋ Batch Rec ＋ 白字預篩）＋ **Top 6 & 8**（一鍵領取超車＋共享快取） | **`21～54 秒`** | 低 | **0 削弱**（強化付費陷阱／SvS 囤貨隔離） |

> **整體預估**：三批全數落地並經 `@live-verifier` 實機壓測驗證後，單次點擊延遲將從 **~150–250 ms 壓至 < 25 ms**（不含擬人間隔可達 `< 10 ms`），整輪紅點清理平均耗時有望縮短 **55%～75%**（速度提升 **2.2～4 倍**），同時保持 0 鑽石消耗與每 5 分鐘完整巡檢保證。
