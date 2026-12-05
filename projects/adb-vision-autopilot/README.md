# 無盡冬日（Whiteout Survival）× 逍遙模擬器 24/7 自動駕駛總庫

> **專案儲存庫（`your-username/adb-vision-autopilot`）**：專為換新電腦「下載即跑、一鍵安裝」打造。內含全套已實戰驗證的 120 張遊戲比對小圖、24/7 無視窗背景自動駕駛腳本、以及新一代 Python 3.11 ＋ `scrcpy` 毫秒級視訊串流核心。

![新電腦換機一鍵部署三步驟](docs/images/01-new-pc-quickstart.svg)

---

## 一、換到新電腦怎麼一鍵安裝與繼續跑？

即使是一台**剛重灌好、完全沒裝過 Python 的全新 Windows 11 電腦**，也只需要 3 個步驟：

### 步驟 1：安裝逍遙模擬器（MEmu）並登入遊戲
1. 安裝**逍遙模擬器（MEmu）**（裝在 `C:\Program Files\Microvirt\MEmu` 或 `D:\Program Files\Microvirt\MEmu` 都可以，腳本會自動去 C／D／E／F 槽與系統登錄檔搜尋）。
2. 打開第一台模擬器（預設連線位址 `127.0.0.1:21503`），確認解析度設定符合下方第二節規格，安裝並登入《無盡冬日》（套件名 `com.gof.china`）。
   - **安全原則**：測試新功能時請一律先登入測試小號，確認無誤再換主帳號。

### 步驟 2：下載本私人儲存庫
在任意資料夾打開 PowerShell 或命令提示字元，把這個私人庫抓下來（路徑含有中文或方括號都能正常運作）：
```powershell
gh repo clone your-username/adb-vision-autopilot
cd whiteout-survival-autopilot
```

### 步驟 3：直接雙擊 `INSTALL.bat`（一鍵搞定所有環境並背景啟動）
滑鼠連點兩下資料夾裡的 **`INSTALL.bat`**，它會自動幫你做完 5 件事：
1. 自動找到這台電腦的逍遙模擬器（`adb.exe` 與 `memuc.exe`），如果模擬器還沒開會自動幫你啟動。
2. 如果新電腦沒有 Python，自動下載輕量工具鏈 `uv` 並在專案內建好獨立的 **Python 3.11 虛擬環境（`.venv`）**，不污染電腦環境。
3. 自動裝好 OpenCV、PyAV、NumPy、PyYAML 等視覺與串流套件。
4. 自動檢查內建的 **120 張 PNG 遊戲小圖**與 `vendor/scrcpy/scrcpy-server.jar` 是否完整，並測試 `scrcpy` 高速串流連線。
5. 以**完全無視窗模式**在背景啟動 24/7 自動駕駛（不會跳出任何黑色視窗打擾你打字或看影片，也不會觸發卡巴斯基防毒誤刪）。

---

## 二、模擬器解析度與每吋點數（DPI）硬性要求（必看！）

畫面比對靠的是固定尺寸小圖，**只要寬度、高度或每吋點數（Dots Per Inch，簡稱 DPI，決定按鈕與字體縮放比例）差一點點，程式就會認不出按鈕**。本專案內建兩套模式，請確認模擬器設定對應正確：

![逍遙模擬器解析度與 DPI 硬性要求設定圖解](docs/images/02-memu-resolution-settings.svg)

| 對照項目 | 模式 A：現有 24/7 穩定掛機版（`INSTALL.bat` 預設） | 模式 B：Python 3.11 ＋ `scrcpy` 高速串流版（新架構） |
|---|---|---|
| **適用情境** | 換新電腦想**馬上沿用現成 120 張小圖**繼續 24/7 清紅點 | 新一代模組化狀態機、三級辨識與自我學習流程圖 |
| **遊戲直向解析度** | **寬 `900` × 高 `1600`** | **寬 `720` × 高 `1280`**（16 的倍數，H.264 解碼零誤差） |
| **MEmu 內部顯示設定** | 平板預設 `1600 × 900`（進直向遊戲自動轉為 `900×1600`） | 自訂手機模式 `720 × 1280` |
| **每吋點數（DPI）** | **`300`** | **`320`** |
| **一鍵自動改好指令** | `.\switch_resolution.ps1 -Preset Legacy900x1600` | `.\switch_resolution.ps1 -Preset Py720x1280` |

### 怎麼手動看模擬器目前的解析度？
1. 點逍遙模擬器視窗右邊工具列的 **齒輪圖示「系統設定」** → 左側選 **「顯示」**。
2. 懶得手動改的話，直接在專案資料夾打開 PowerShell 執行上面表格裡的 `switch_resolution.ps1` 指令，它會自動透過 `memuc` 寫入設定並重開模擬器，20 秒就改好！

---

## 三、自動駕駛做了哪些事？哪些禁區絕對不碰？

以下為本機透過 `scrcpy` 無視窗視訊串流實機擷取之畫面說明（個人帳號與聯盟名稱均已於上傳前遮蔽）：

<p align="center">
  <img src="docs/images/03-live-game-annotated.png" width="460" alt="無盡冬日實機紅點偵測、禁區保護與 ROI 比對標註圖">
</p>

- **自動處理的免費日常**：
  - 雙階段紅點與寬型數字徽章（如 `聯盟 99+`、`郵件 21`）自動偵測點擊與返回。
  - **情報燈塔全自動清理**：每 15 分鐘主動切換野外世界地圖打開情報，一鍵領取並依序處理營救、探險、野獸出征（勝算紅字時自動平均配置補兵，仍打不過自動跳過保護體力）。
  - 左側快捷佇列面板巡檢、地心探險掃蕩、雪原遊歷免費補給與推進、寵物 4 大內政／體力／尋寶技能施放、寵物尋寶派遣、聯盟寶藏、銀行 1 天期鑽石定存循環、每日特惠免費銀寶箱、雪原商路貨車護送、傷兵治療與兵營訓練、晨曦島結晶收集、統帥免費禮包與倉庫 120 體力領取。
- **絕對不碰的安全紅線（內建禁區範本保護）**：
  - 任何會花鑽石、花台幣／人民幣儲值、消耗鑰匙的付費按鈕一律不點。
  - 絕不點：退出或解散聯盟、聯盟戰爭、聯盟爭霸賽、商店購買（聯盟商店／聯賽商店／海島商店商品）、隨機遷城與王國移民。
  - 純畫面辨識＋ADB 點擊（加 `±5px` 隨機偏移與 `0.3–1.2 秒` 擬人延遲），絕不讀寫遊戲記憶體、不改封包、不改遊戲檔案。

---

## 四、怎麼確認有沒有在跑？想暫停或開多帳號怎麼做？

![啟動後成功失敗檢查表與一鍵暫停指南](docs/images/04-verify-and-stop-guide.svg)

1. **成功判斷方式**：
   - 桌面上**完全不會跳出黑視窗**。
   - 打開資料夾內的 `logs\` 資料夾，看到最新的 `auto_日期_時間.md` 或 `YYYY-MM-DD.log` 行數每幾秒持續增加，就代表正在背景穩定巡檢。
2. **一鍵安全暫停**：
   - 想自己手動打活動時，直接雙擊資料夾內的 **`STOP_AUTOPILOT.bat`**（會在 `bridge\` 建立 `STOP` 標記檔），程式做完當下這一步就會乾淨停下。
   - 打完活動想恢復掛機，再雙擊一次 **`INSTALL.bat`** 即可。
3. **MEmu 多開支援**：
   - 在「逍遙多開管理器（MEmuConsole）」新增第 2 台模擬器後，第 2 台預設連接埠為 `127.0.0.1:21513`。
   - 打開 [config.yaml](config.yaml) 把 `instances` 底下的 `instance_1` 改為 `enabled: true`（擁有獨立的 `adb_serial: 127.0.0.1:21513` 與 `scrcpy_local_port: 27184`），或用 `python start_autopilot_bg.py --serial 127.0.0.1:21513` 即可多開獨立控制。
4. **機密金鑰設定（不進版控）**：
   - 如需開啟視覺語言模型（Vision-Language Model，簡稱 VLM，當畫面認不出來時幫你看圖判斷的 AI 模型）備援或 LINE 斷線通知，請把 [config.example.yaml](config.example.yaml) 複製成 `config.local.yaml` 再填入自己的金鑰（`.gitignore` 已強制排除 `config.local.yaml`，絕不會誤傳上網）。

---

## 五、Python 3.11 ＋ `scrcpy` 高速架構與實機測速數據

![Python 3.11 + scrcpy 架構圖](docs/stage1-architecture.svg)

執行 `.\.venv\Scripts\python.exe benchmark.py` 在 Windows 11（Workstation B）與逍遙模擬器（標準 `720×1280`、DPI `320`）實測結果如下：

| 實測項目（200 輪辨識／25 輪單步） | 平均值 | 中位數 (P50) | P95 | 最大值 | 規格目標 | 結果 |
|---|---:|---:|---:|---:|---|---|
| `scrcpy` 串流建連耗時與幀率 | `515.5 ms` / `55.1 FPS` | — | — | — | 無視窗即時串流 | **通過** |
| 影格新鮮度（距今毫秒） | `9.67 ms` | `10.03 ms` | `17.75 ms` | `21.76 ms` | `< 500 ms` | **通過** |
| 單次「取最新影格」 | `0.02 ms` | `0.01 ms` | `0.02 ms` | `0.11 ms` | 只拿最新一張 | **通過** |
| **單次「取影格＋3 個感興趣區域（ROI）辨識」** | **`18.03 ms`** | **`17.95 ms`** | **`19.77 ms`** | **`21.35 ms`** | **`< 100 ms`** | **通過（快 5.5 倍）** |
| **單步完整操作（不含擬人化延遲）** | **`164.94 ms`** | **`164.65 ms`** | **`190.66 ms`** | **`197.13 ms`** | **`< 300 ms` (0.3s)** | **通過** |
| 傳統 `adb screencap` 備援對照 | `314.49 ms` | `308.06 ms` | `347.24 ms` | `347.24 ms` | 斷線備援用 | 新串流快 **17.4 倍** |
| `>500ms` 逾時切換備援＋自動重連 | 實測觸發並於 `< 1 秒` 內自動恢復串流 | — | — | — | 卡住自動重連 | **通過** |

---

## 六、第 2 階段：模板框選工具、三級視覺辨識與防呆狀態機

![第 2 階段三級視覺辨識與防呆狀態機流程圖](docs/images/06-stage2-recognition-pipeline.svg)

### 1. 怎麼自己新增按鈕小圖？（雙擊 `CAPTURE_TEMPLATE.bat`）
1. 確認逍遙模擬器已切為 **`720×1280`（DPI `320`）** 並停在你想擷取的遊戲畫面。
2. 雙擊專案資料夾內的 **`CAPTURE_TEMPLATE.bat`**（唯一允許開啟視窗的互動工具，需要你手動框選時才開啟）。
3. 用滑鼠在左側遊戲畫面上**拖曳框選按鈕或圖示**：
   - **實線綠框**：會存成 `templates/720x1280/<代號>.png` 的模板小圖。
   - **虛線黃框**：自動外擴邊界（預設 `+24px`）並寫進 [templates.yaml](templates.yaml) 的局部搜尋區域 `roi: [x, y, w, h]`。
4. 填好英文代號（如 `btn_alliance_help`）與所屬畫面（如 `main_city`），按下 **「儲存模板並自動寫入 templates.yaml」** 即完成！

### 2. 第 2 階段實機測試數據與標註截圖（`tests/test_stage2_live.py`）

<p align="center">
  <img src="docs/images/05-stage2-recognition-verified.png" width="460" alt="第 2 階段 720x1280 局部 ROI 模板命中與 PaddleOCR 實測標註圖">
</p>

| 第 2 階段實測項目 | 實測數據 | 規格目標 | 結果 |
|---|---:|---|---|
| **第 1 級：OpenCV 畫面錨點辨識（`identify_screen`）** | 平均 **`3.06 ms`**（P95 `3.58 ms`，信心度 `1.000`） | 只比 1~2 個錨點 ROI、`< 100 ms` | **通過** |
| **第 2 級：光學字元辨識（PaddleOCR）單行數值 ROI** | 平均 **`76.44 ms`**（倒數 `73.8 ms`／隊列 `68.1 ms`／戰力 `75.1 ms`） | 只裁局部 ROI 讀數字、`< 100 ms` | **通過** |
| **黑名單按鈕攔截（[blacklist.yaml](blacklist.yaml)）** | `立即購買 ¥30`、`確認消耗 500 鑽石`、`退出聯盟` **100% 攔截轉返回** | 禁點課金／鑽石／退盟 | **通過** |
| **斷線／「其他裝置登入」偵測＋LINE 推播** | 自動識別頂號／斷線彈窗，立即暫停狀態機並觸發 `LineNotifier` | 異常暫停＋LINE 通知 | **通過** |
| **第 3 級：VLM 備援與 `offline_mode` 開關** | 支援 `openai_compatible` / `gemini` / `anthropic`；離線模式自動存圖按返回 | 廠商可切換、支援離線補學 | **通過** |

---

## 七、第 3 階段：三大模組化任務實機驗收（收資源＋聯盟幫助／捐獻＋派採集）

![第 3 階段三大模組化任務狀態機流程圖](docs/images/08-stage3-task-fsm-flow.svg)

### 1. 怎麼啟動或暫停 Python 模組化任務排程？
1. **常駐背景排程啟動**：直接雙擊資料夾內的 **`START_PY_BOT.bat`**（底層使用 `pythonw.exe` 完全無視窗執行，依 [config.yaml](config.yaml) 各任務的 `interval_min` 自動循環執行）。
2. **一鍵安全暫停**：雙擊 **`STOP_PY_BOT.bat`**（建立 `logs\STOP_PY_BOT` 訊號檔，做完當前步驟即在 1 秒內乾淨停機）。
3. **手動單輪測試指定任務**（PowerShell）：
   ```powershell
   .\.venv\Scripts\python.exe run_bot.py --once --tasks collect_resources,alliance_help_donate,gather_resources
   ```

### 2. 第 3 階段逍遙模擬器實機測試結果與證據截圖（`tests/test_stage3_live.py`）

<p align="center">
  <img src="docs/images/07-stage3-tasks-verified.png" width="520" alt="第 3 階段收資源、聯盟互助、科技純資源捐獻與野外煤礦採集實機驗收四格圖">
</p>

| 模組化任務檔案 | 實機驗收完成動作（`720×1280` / DPI `320`） | 安全與防呆驗證 | 結果 |
|---|---|---|---|
| [collect_resources.py](wos_bot/tasks/collect_resources.py) | 主城 → 探險 → 點擊「領取」開啟掛機收益 → 領取 `1.1萬` 鋼材與 `3.1萬` 英雄經驗 → 展開左側城鎮總覽領取「倉庫補給」→ 返回主城 | 嚴守聯盟公告絕不切換野外分頁碰燈塔情報；遇到未知疊層連敗 3 次實測自動觸發返回主城恢復 | **實測通過** |
| [alliance_help_donate.py](wos_bot/tasks/alliance_help_donate.py) | 主城 → 聯盟 → 聯盟互助點擊「全部幫助」（聯盟幣 `+20`）→ 聯盟科技定位綠色推薦大拇指 `👍` → 連續 3 次點擊右側藍色資源捐獻鈕（次數 `19→16`，科技進度 `145,560→146,040`）→ 返回主城 | 避開上方 `¥68.00` 月卡橫幅；右側局部 ROI ＋ 藍色像素差值雙重鎖，絕不碰左側橘色鑽石鈕 | **實測通過** |
| [gather_resources.py](wos_bot/tasks/gather_resources.py) | 主城 → 野外 → 搜索面板橫滑選取「煤礦」→ OCR 讀取等級自動搜尋近城滿礦（Lv.6 ＆ Lv.7 兩隊實測皆成功）→ 點擊「採集」→ 點擊「出征」派遣查理採集隊 → 點擊「城鎮」回主城 | 若附近無目標等級滿礦自動降一級重搜；誤點玩家城池自動觸發 `player_city_popup` 返回保護 | **實測通過** |
| **前後鑽石餘額硬性斷言** | 實測前 OCR 讀取：`103.7万`（`1,037,000`） → 三大任務全數跑完後 OCR 讀取：**`103.7万`（`1,037,000`）** | **鑽石消耗 = `0`（100% 零減少）** | **通過** |

---

## 八、第 4 階段：零模板通用紅點規則與自我學習畫面流程圖（`screen_graph.db`）

![第 4 階段自我學習畫面流程圖閉環與零模板通用紅點規則](docs/images/10-stage4-self-learning-flow.svg)

### 1. 怎麼查看目前學會了哪些畫面與路徑？（雙擊 `VIEW_GRAPH.bat`）
- **互動檢視**：直接雙擊專案資料夾內的 **`VIEW_GRAPH.bat`**，會自動讀取 `screen_graph.db` 產生離線互動式報表 `logs\screen_graph.html` 並用瀏覽器打開（點擊任一畫面卡片可高亮該畫面的所有進／出轉換路徑，也能用搜尋框篩選動作成功率與連敗紀錄）。
- **背景無頭匯出**（不跳出任何視窗）：
  ```powershell
  .\.venv\Scripts\python.exe graph_view.py
  ```

### 2. 第 4 階段逍遙模擬器實機測試結果與證據截圖（`tests/test_stage4_live.py`）

<p align="center">
  <img src="docs/images/09-stage4-reddot-and-graph.png" width="520" alt="第 4 階段 HSV 零模板紅點清理、screen_graph 最高成功率導航與黑名單攔截實測四格圖">
</p>

| 第 4 階段功能模組 | 實機驗收數據與運作細節（`720×1280` / DPI `320`） | 安全與防呆驗證 | 結果 |
|---|---|---|---|
| [red_dot.py](wos_bot/vision/red_dot.py) ＆ [red_dot_cleaner.py](wos_bot/tasks/red_dot_cleaner.py) | 雙階段色相飽和度明度（HSV）圓點＋跨白字寬型數字紅章（`99+`、`21`）偵測，**完全不存紅點模板**；單次掃描僅 **`3.8～12.0 ms`**，主城固定優先巡檢右上免費獎勵群（統帥免費寶箱、右上每日免費寶箱、秘寶獵人、常規活動、超值活動、登錄好禮）並支援子頁面「領取／免費／簽到／一鍵領取」文字按鈕自動領獎與頂部分頁橫滑；內建 5 分鐘跨輪冷卻記憶（`logs/red_dot_cooldown.json`），避免常駐公告紅點反覆吃光步數 | 擴展鄰域黑名單嚴格封鎖付費、鑽石與「立即完成」按鈕；排除主城中央熔爐火焰與野外燈塔情報入口；領主檔案與英雄頁限制 1 層不誤燒寶石／碎片材料 | **實測通過** |
| [screen_graph.py](wos_bot/screen_graph.py) | 關聯式資料庫（SQLite）`screens` 表（登記 **16 個畫面**與局部特徵錨點）＋ `actions` 表（實機累積 **78 次成功轉換**）；實測 `execute_graph_step(goal_screen='alliance_menu')` 自動選出 `100%` 成功率路徑 `tpl:nav_alliance` 導航到位並遞增計數 | `.gitignore` 已排除 `*.db` 不進版控；每次連線結束強制 `close()` 防檔案鎖定 | **實測通過** |
| **VLM 自我學習 ＆ 3 次連敗淘汰** | 未知畫面經 VLM 回傳後自動裁存 `templates/720x1280/` 錨點小圖並寫入 [templates.yaml](templates.yaml)，下次 Tier 1 直接以信心度 `1.000` 認出；同一動作連續失敗 **3 次** 自動標記 `expired=1` 並退回 VLM 重新學習 | 支援 `offline_mode=true` 離線模式（不呼叫 VLM，自動存圖按返回） | **實測通過** |
| [explore.py](wos_bot/explore.py) ＆ [blacklist.yaml](blacklist.yaml) | `explore_mode`（預設 `false`）嘗試未記錄按鈕前先掃描整頁文字；實測遇到 `確認消耗 500 鑽石` **100% 觸發黑名單攔截並改按返回鍵**；實測前後鑽石餘額維持 **`103.8万 -> 103.8万`** | 新增攔截「遷城、宣戰」關鍵字，保護高階聯盟幹部帳號安全 | **實測通過** |
| [graph_view.py](graph_view.py) ／ `VIEW_GRAPH.bat` | 一鍵把 `screen_graph.db` 匯出成免外網單檔 HTML（`logs/screen_graph.html`，約 `295 KB`，含內嵌特徵小圖縮圖與互動式有向流程圖） | 預設背景靜默輸出，不彈任何視窗 | **實測通過** |

---

## 九、第 5 階段：全 13 項模組化任務、跨電腦流程圖合併、rclone 雲端同步與免網路離線安裝包

![第 5 階段全套交付架構圖](docs/images/12-stage5-sync-and-offline-pack.svg)

### 1. 免 Python、免網路的新電腦離線安裝方式（`BUILD_OFFLINE.bat` ／ [build_offline.py](build_offline.py)）
如果你想把整個自動駕駛搬到一台**完全沒有網路、也沒有裝過 Python 的乾淨電腦**，直接雙擊專案資料夾內的 **`BUILD_OFFLINE.bat`**（底層以純 Python 執行 [build_offline.py](build_offline.py)，完全避開卡巴斯基對 PowerShell 隱藏參數的誤判）：
```powershell
.\.venv\Scripts\python.exe .\build_offline.py
```
它會在 `dist\` 資料夾自動生出兩份離線成品（內含 Python 3.11 執行環境、`adb.exe`、`scrcpy-server.jar`、PaddleOCR 中英文離線模型、81 組 720×1280 模板小圖與全部畫面流程圖 JSON）：
1. **免安裝資料夾**：`dist\WhiteoutSurvivalAutopilot\`（拷貝整包資料夾到新電腦，雙擊 `INSTALL_OFFLINE.bat` 自檢，再雙擊 `START_PY_BOT.bat` 即可透過 `wos_autopilot_bg.exe` 無視窗背景常駐）。
2. **單一離線安裝壓縮包**：`dist\WhiteoutSurvivalAutopilot_Portable.zip`（拿到新電腦解壓縮後雙擊 `START_PY_BOT.bat` 直接跑）。

### 1b. 「每 30 秒檢查自己與遊戲是否沒人操作，是的話繼續玩、繼續訓練」雙層全天候守護（[guardian_30s.py](guardian_30s.py) ＋ [scheduler.py](wos_bot/scheduler.py)）
- **開機登入自動接續（`HKCU\Software\Microsoft\Windows\CurrentVersion\Run\WhiteoutSurvivalAutopilot`）**：
  - 執行一鍵啟動時自動寫入目前使用者的登入啟動項（按下手動停止時自動移除）。即使電腦半夜或早上重開機，登入後也會自動喚醒守護程序、透過 `memuc start` 自動啟動逍遙模擬器、打開《無盡冬日》並恢復全天候遊玩與訓練。
- **第 1 層外部 30 秒自我守護（[guardian_30s.py](guardian_30s.py)）**：
  - 由 [launch_control.py](launch_control.py) 透過系統管理介面獨立建立不受視窗關閉影響的背景守護程序，每 **30 秒**檢查自動駕駛主程序（`logs/run_bot.pid`）是否在執行；若非手動按下停止且發現主程序未執行，立即自動重新拉起繼續玩與訓練。
- **第 2 層內部 30 秒無人操作檢查、真人觸控讓位與流程圖自我訓練（`general.idle_watchdog_sec: 30`、`auto_train_graph: true`）**：
  - 透過 [adb_client.py](wos_bot/adb_client.py) 背景監聽模擬器底層 `getevent -lt` 真實觸控事件（自動扣除機器人自身點擊時窗，零雪花／煙囪動畫誤判）：只要**真人用滑鼠點或滑動模擬器，機器人當下立即讓位 30 秒絕不搶手**。
  - **在主城看到任何建築懸浮氣泡（倉庫木寶箱、軍醫所傷兵、募兵所、燈塔、紀念碑、收兵氣泡）不必等滿 30 秒，1.5 秒內立刻喚醒秒點！**
  - **模擬器內《無盡冬日》被關閉時即時自動重開（`ensure_game_open_and_enter_city`）**：不論是剛啟動、執行任務途中閃退或退回模擬器桌面，系統於 `< 1.5 秒` 內偵測前景非 `com.gof.china`，立即透過三重保底（`monkey` 啟動 → 主活動 `am start` → 桌面「無盡冬日」圖示文字定位點擊）自動重新打開遊戲、等待載入進度條、安全關閉開場公告／促銷彈窗並回到主城繼續玩！
  - **只要遊戲連續 30 秒沒有人手動操作**，立即執行三件事：
    1. 檢查逍遙模擬器與《無盡冬日》是否在前景（閃退或斷線即自動拉起並點重連）。
    2. 強制喚醒巡檢與兵營任務群（清紅點、聯盟互助與純資源捐獻、收資源、治傷兵、盾／射／矛三兵營持續練兵、科研所科技研究）。
    3. 執行 1 輪安全畫面流程圖（`screen_graph`）自我訓練與匯出（輪替驗證安全目標畫面導航成功率並避開全部黑名單禁區），越跑越聰明！
- **跨夜 15 小時連續實機長跑紀錄（2026-11-12 18:47 ～ 2026-11-13 09:55）**：
  - 連續不間斷執行逾 **22,490 行日誌**：主城懸浮氣泡即時秒點 **228 次**、聯盟科技純資源捐獻 **98 次**、兵營自動收兵與續訓 **8 批**（烈日盾兵持續滿載訓練）、跨夜遊戲閃退／關閉自動重開回主城 **6 次（100% 自救成功）**、「無網路」瞬斷自動點擊重新連接 **5 次（100% 恢復）**；並內建跨午夜自動換日日誌（`DailyDateFileHandler`）與單日截圖環狀上限（成功保留最新 50 張、失敗保留最新 120 張），杜絕雲端同步資料夾暴增。

### 2. 兩台電腦怎麼同步自我學習畫面流程圖？（成功／失敗次數相加不覆蓋）
- `screen_graph.db` 本機資料庫已被 `.gitignore` 排除，不會產生二進位衝突。
- 程式**啟動時**會自動呼叫 [import_graph.py](import_graph.py) 讀取 `screen_graph/*.json`；**結束時**會自動呼叫 [export_graph.py](export_graph.py) 把每個畫面獨立存成一個 `screen_graph/<screen_id>.json`。
- 每個動作內建 `by_host` 主機分帳計數器：同一台電腦重開時不會重複灌水；**兩台不同電腦各自跑完合併時，成功次數與失敗次數會自動相加**（例如 A 電腦 `12 成 / 1 敗` ＋ B 電腦 `9 成 / 2 敗` ＝ 合併後 `21 成 / 3 敗`），絕不會互相覆蓋！

### 3. Google 雲端硬碟（rclone）每日日誌備份與本機 7 天自動清理
1. 複製 [config.example.yaml](config.example.yaml) 為 `config.local.yaml`，把 `rclone.enabled` 改為 `true`，並設定 `remote_path`（例如 `gdrive:Demo_Vision_Logs/workstation_b`）。
2. 雙擊 `SYNC_LOGS.bat`（或執行 `.\sync_logs_rclone.ps1 -RegisterScheduledTask` 註冊每日凌晨 `04:30` 無視窗自動排程），就會自動把 `logs/` 與截圖上傳到 Google Drive，並**自動刪除本機超過 7 天的舊 `.log` 與舊截圖資料夾**。

### 4. 第 5 階段逍遙模擬器實機驗收結果與證據截圖（`tests/test_stage5_live.py`）

<p align="center">
  <img src="docs/images/11-stage5-full-tasks-and-bundle.png" width="540" alt="第 5 階段免費招募、三兵營訓練、萬國競技場免費挑戰與安全回主城實機驗收四格圖">
</p>

| 分類 | 模組化任務檔案 | 實機驗收運作細節（由 [config.yaml](config.yaml) 開關與排程） | 安全與防呆驗證 | 結果 |
|---|---|---|---|---|
| **每日** | [collect_resources.py](wos_bot/tasks/collect_resources.py) ＆ [city_cache.py](wos_bot/city_cache.py) | **看到主城懸浮氣泡直接秒點**（倉庫木寶箱、募兵所老兵、軍醫所傷兵、燈塔英雄、紀念碑拼圖書與收兵氣泡，耗時 `< 3 ms`），並於單次展開左側面板時同步全部佇列倒數記憶，消除後續重複開關側欄 | 自動排除右側超值禮包區，35 秒同格座標冷卻防重按 | **實測通過** |
| **每日** | [claim_mail.py](wos_bot/tasks/claim_mail.py) | 先預檢主城信封紅點（無紅點 0 點擊秒跳過）；進入郵件後僅針對帶紅點分頁點擊「一鍵已讀&領取」快速返回 | 嚴禁觸碰左下「刪除所有已讀」，保留重要聯盟信件與戰報 | **實測通過** |
| **每日** | [free_recruit.py](wos_bot/tasks/free_recruit.py) | 綠底像素比對＋OCR 讀出「免費」雙重驗證單抽；自動記憶下次免費冷卻倒數，冷卻期間 0 點擊秒跳過 | 雙重鎖死黃色銀／金鑰匙「招募1次／10次」按鈕，零鑰匙消耗 | **實測通過** |
| **每日** | [daily_missions.py](wos_bot/tasks/daily_missions.py) | 預檢左下任務卷軸紅點（無紅點 0 點擊秒跳過）；自動識別「成長任務／每日任務」雙分頁並點擊綠色「一鍵領取」 | 絕不誤點未完成任務的「前往」按鈕，避免跳往付費頁面 | **實測通過** |
| **循環** | [upgrade_buildings.py](wos_bot/tasks/upgrade_buildings.py) | 讀取 [strategy.md](strategy.md) 大熔爐優先序，共享側欄快取（雙佇列忙碌或火晶保護記憶期間 0 點擊跳過） | 雙重攔截左側黃色「立即完成（鑽石）」；內建火晶保護不誤燒稀有精煉火晶 | **實測通過** |
| **循環** | [research_tech.py](wos_bot/tasks/research_tech.py) | 共享側欄倒數快取（科研所忙碌倒數中 0 點擊秒跳過；空閒時依發展優先啟動） | 嚴格攔截「立即研究」鑽石按鈕 | **實測通過** |
| **循環** | [train_troops.py](wos_bot/tasks/train_troops.py) | 依 `camp_priority`（盾兵 → 射手 → 矛兵）自動收兵並點擊右側藍色正常資源「訓練」鈕；三營忙碌時 0 點擊秒跳過 | [blacklist.yaml](blacklist.yaml) 硬性封鎖左側黃色「立即完成」鑽石鈕 | **實測通過** |
| **循環** | [heal_wounded.py](wos_bot/tasks/heal_wounded.py) | 主城看到軍醫所傷兵氣泡直接秒點進入治療面板，僅點右側藍色免費資源「治療」鈕；無傷兵時由快取 0 點擊跳過 | 嚴格攔截中間黃色「立即完成」鑽石鈕 | **實測通過** |
| **活動** | [hunt_beasts.py](wos_bot/tasks/hunt_beasts.py) | 主城左上 OCR 讀取領主體力罐頭數值，低於 `min_stamina` 立即跳過；充足時赴野外選取「野獸」搜尋定位 `beast_attack_popup` | 內建高體力屯體保護（備戰烈焰獠牙不誤燒體力）＋嚴禁碰燈塔情報 | **實測通過** |
| **活動** | [arena_free.py](wos_bot/tasks/arena_free.py) | 自動從成長任務切至每日任務捷徑直達萬國競技場 → 開啟挑戰列表 → OCR 讀取「今日剩餘挑戰次數 > 0」發起免費挑戰 | 嚴格避開右側「+」購買次數鈕（`購買次數` 已列入黑名單） | **實測通過** |

---

## 十、重要檔案清單

| 檔案／資料夾 | 用途說明 |
|---|---|
| `INSTALL.bat` ／ `install_new_pc.ps1` | **新電腦一鍵安裝與背景啟動總入口**（自動找模擬器、建 Python 3.11、安裝 PaddleOCR、檢查串流） |
| `BUILD_OFFLINE.bat` ／ [build_offline.py](build_offline.py) ／ [wos_cli.py](wos_cli.py) | **免 Python／免網路純 Python 離線打包工具**（產出免安裝資料夾 `dist\WhiteoutSurvivalAutopilot\` 與單一壓縮包 `WhiteoutSurvivalAutopilot_Portable.zip`） |
| `一鍵啟動自動繼續遊戲.bat` ／ `START_PY_BOT.bat` ／ [launch_control.py](launch_control.py) ／ [guardian_30s.py](guardian_30s.py) | **Python 13 項任務＋每 30 秒自我檢查無人操作即繼續玩與自我訓練背景啟動入口**（獨立脫離終端機工作物件啟動 `guardian_30s.py` 與主程序，並彈出 6 秒自動關閉之「啟動成功＋程序編號」桌面提示視窗） |
| `一鍵停止自動遊戲.bat` ／ `STOP_PY_BOT.bat` | **一鍵安全停止背景自動駕駛**（送出安全停止訊號並彈出「已停止」桌面提示視窗） |
| [export_graph.py](export_graph.py) ／ [import_graph.py](import_graph.py) | **跨電腦自我學習流程圖 JSON 匯出／無損合併工具**（成功與失敗次數自動相加不覆蓋） |
| `SYNC_LOGS.bat` ／ `sync_logs_rclone.ps1` | **Google Drive (`rclone`) 每日日誌截圖同步與本機 7 天自動清理腳本** |
| `VIEW_GRAPH.bat` ／ [graph_view.py](graph_view.py) | **自我學習畫面流程圖 HTML 匯出與檢視工具**（把 `screen_graph.db` 輸出為互動式流程圖網頁） |
| [run_bot.py](run_bot.py) ／ [scheduler.py](wos_bot/scheduler.py) | 多開模擬器並行任務排程入口（支援 `--once`、`--tasks`、`--dry-run`） |
| `CAPTURE_TEMPLATE.bat` ／ [template_tool.py](template_tool.py) | **720×1280 模板框選截取工具**（滑鼠框選自動存小圖並寫入 `templates.yaml` ROI；另支援 `--headless` 無頭模式） |
| `STOP_AUTOPILOT.bat` | **一鍵安全暫停**舊版背景自動駕駛 |
| `switch_resolution.ps1` | 一鍵切換模擬器解析度（`Legacy900x1600` ↔ `Py720x1280`）並自動重開 |
| `INSTALL_PY_BOT.bat` ／ `setup_py_bot.ps1` | 一鍵安裝／檢測 Python 3.11 視覺環境並執行 `scrcpy` 效能實測 |
| [config.yaml](config.yaml) ／ [config.example.yaml](config.example.yaml) | 多開實例、解析度、`explore_mode`、13 項任務排程與機密金鑰範本設定檔 |
| [templates.yaml](templates.yaml) ＆ `templates/720x1280/` | 720×1280 畫面錨點（27 個畫面）、按鈕與懸浮氣泡模板（81 組）及數值專用 OCR ROI 登記表 |
| [blacklist.yaml](blacklist.yaml) | 高風險按鈕關鍵字與金額正規表示式黑名單（購買、儲值、鑽石、立即完成、購買次數、偵察、集結、遷城、宣戰、退盟等） |
| [strategy.md](strategy.md) | 附真實查證來源網址的新手發展與「大熔爐優先」建築／科技／採集策略表 |
| `screen_graph/*.json` | 納入 Git 版控之逐畫面流程圖匯出檔（供多台電腦合併學習成果） |
| `wos_bot/tasks/` | 13 個獨立任務模組（每日 6 項、循環 5 項、活動 2 項，一任務一檔） |
| `wos_bot/` | Python 3.11 核心套件（`adb_client.py`、`capture.py`、`vision/`、`screen_graph.py`、`graph_sync.py`、`explore.py`、`state_machine.py`、`notifier.py`、`instance_runner.py`） |
| [benchmark.py](benchmark.py) ＆ `tests/` | 第 1～5 階段完整實機串流、三級辨識、全套任務與跨機同步驗收腳本 |
| `autopilot.ps1` ＆ `templates/` | 原有 24/7 狀態機自動駕駛與 120 張舊版小圖（完整保留未覆蓋） |
| `start_record.bat` ／ `record_bg.ps1` | 無視窗背景錄製手動點擊與畫面，供擴充新任務範本 |
