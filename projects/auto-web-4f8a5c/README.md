# AI 健身姿勢教練 v2（PWA ＋ Android 簽章離線 APK）

這是一套打開手機或電腦就能直接開練的**漸進式網頁應用程式（Progressive Web App，PWA：免逛商店、開網頁就能加入桌面且支援離線運作的應用）**，並在 v2 同步推出已簽章的 **Android 離線 APK（`AI-Fitness-Coach-v2.apk`）**。從「4 級處方與標準組數鎖定」、「開練前體態成果模擬」、「拍器材與 MediaPipe 33 點一歐元防抖骨架校正」，到「練後 Ghost Overlay 對齊拍照、雙折線體重與 PNG／CSV／PDF 匯出」，全程 100% 本機隱私零上傳。

> 📘 **完整圖文說明書**：
> - 🎬 [**《實操圖文說明書_真人示範版.md》**（AI 生成虛擬示範人物 × 真實相機 33 點骨架抓錯提醒 vs 修正達標 6 張實測圖解）](./實操圖文說明書_真人示範版.md)
> - 📖 [**《使用說明書.md》**（Android APK 安裝、相機權限與常見問題排錯）](./使用說明書.md)

![相機即時抓錯 vs 修正達標精華對照圖（AI 生成虛擬示範人物實測）](./assets/screenshots/real-demo-03c-wrong-vs-correct.png)

---

## 📱 Android APK 一鍵下載 ＆ 免開電腦 HTTPS 線上直連

- 📦 **Android 原生簽章離線 APK（v2.0.0 · 4.00 MB）**：
  [**`https://github.com/tonykfr1234567/ai-fitness-pose-coach/releases/download/v2.0.0/AI-Fitness-Coach-v2.apk`**](https://github.com/tonykfr1234567/ai-fitness-pose-coach/releases/download/v2.0.0/AI-Fitness-Coach-v2.apk)
  - SHA-256：`43f7d83c1f6b99c03dbc38b5906e92ce69a8331503da292107e4d328c5ccc187`（`apksigner verify` v1+v2+v3 三重簽章通過、`com.fitnesscoach.ai`、內建 `WebViewAssetLoader` 安全相機上下文與 `MediaStore.Downloads` 原生匯出橋接）。
- 🌐 **專屬 GitHub 公開庫（含 12 語文件與 Star History）**：
  [**`https://github.com/tonykfr1234567/ai-fitness-pose-coach`**](https://github.com/tonykfr1234567/ai-fitness-pose-coach)
- 🔗 **免開電腦 HTTPS 線上直連網址（iPhone Safari ／ Android Chrome）**：
  [**`https://tonykfr1234567.github.io/ai-fitness-pose-coach/`**](https://tonykfr1234567.github.io/ai-fitness-pose-coach/)

![手機掃碼直接開啟 AI 健身姿勢教練 HTTPS 安全網址](./assets/mobile-https-qrcode.svg)

---

## 一、重點成果與量化規格（前因 → 對策 → 後果）

- **4 級量化強度處方與標準組數鎖定（涵蓋 6 大類器材、9 項核心動作、4／8／12 週週期）**：
  - **前因**：獨自健身常憑感覺抓組數與重量，練太輕看不見成效、練過量又容易累積傷害。
  - **對策**：依身高體重自動計算**身體質量指數（BMI）**，對應 4 級**自覺運動強度（RPE 5–9.5）**與**單次最大肌力（1RM 55%–92%）**，搭配互動式**正／背面目標肌群發光 SVG 圖**與 **SVG 三圓環儀表**鎖定「標準組數 × 每組次數」。
  - **後果**：每次開練都有清楚的建議負重（kg）、組間休息秒數、預估熱量消耗與逐週預期體重曲線。

- **雙模式訓練前體態成果模擬（本機 `36×48` 雙線性網格離線雕塑 0 額度、照片 0 外傳）**：
  - **前因**：體態變化需要數週才明顯，初期缺乏目標容易放棄；把全身照傳上陌生網站又有外洩風險。
  - **對策**：預設以本機 `36×48` 雙線性變形網格依增肌／減脂預測量平滑預覽肩背擴展（`+2.0%～+7.5%`）與腰腹收緊（`-2.5%～-9.5%`）；進階用戶亦可選填自己的 Gemini API Key 切去雲端渲染，斷網自動無縫退回本機模式。
  - **後果**：第一天就能用左右滑桿預覽 `Before ↔ After`，照片 100% 留在本機記憶體。

- **MediaPipe 33 點一歐元防抖骨架校正（姿勢標準度 `≥ 70%` 才算有效次數）**：
  - **前因**：一般網頁骨架在靜止時容易亂抖、側拍遮擋會左右閃跳、動作做一半還誤算次數。
  - **對策**：整合**一歐元濾波器（One-Euro Filter）**、**雙側可見度加權自動擇優（`0.08` 遲滯防閃跳＋`< 0.50` 遮擋保留上幀）**與 **5 階段遲滯計次狀態機（`10°` 遲滯帶＋`650ms` 最短防抖）**，即時繪製 60 幀 **角度波形圖（Angle Sparkline）**與 **Tempo 三段節拍條**（離心 `57.1%` ＋ 底停 `14.3%` ＋ 向心 `28.6%` ＝ `100.0%`）。
  - **後果**：每一下動作都經過嚴格角度與對稱檢核，低於 `70%` 立即大字警示＋語音提醒修正。

- **練後 Ghost Overlay 對齊拍照 ＋ 三方 PNG 圖卡 ＋ CSV／PDF 匯出（互補百分比嚴格 = `100.0%`）**：
  - **前因**：每次自拍站距與角度不一難以判斷進步幅度，單日體重波動也容易造成誤判。
  - **對策**：練完自動跳轉步驟 ④ 疊加第一天半透明輪廓框拍照，輸入當日體重後自動產出 `1200px` 三欄式 PNG 對比圖卡、預期 vs. 實測雙折線體重圖，並支援一鍵匯出 **CSV** 與防跨頁切斷的 **PDF** 報告；全部互補百分比鎖定同一基準驗算等於 **`100.0%`**。
  - **後果**：每次訓練結束 30 秒就有視覺與數據雙重留證，APK 版透過 `MediaStore.Downloads` 直存手機 `Downloads`。

---

## 二、v2 四步驟編號操作手法實測截圖

### 步驟 ①：輸入身體數據、檢視目標肌群並鎖定標準組數
![步驟一編號操作手法圖](./assets/screenshots/guide-op-step1.png)

### 步驟 ②：取得訓練前基準照並用滑桿預覽模擬成果
![步驟二編號操作手法圖](./assets/screenshots/guide-op-step2.png)

### 步驟 ③：拍器材自動辨識、33 點防抖骨架糾正與即時角度波形
![步驟三編號操作手法圖](./assets/screenshots/guide-op-step3.png)

### 步驟 ④：Ghost Overlay 對齊拍照、體重驗收與 PNG／CSV／PDF 匯出
![步驟四編號操作手法圖](./assets/screenshots/guide-op-step4.png)

### 手機直向單手操作（440 × 956 @3x 零橫向溢位，底部固定拇指導覽列）
![手機版直向 OLED 暗黑介面截圖](./assets/screenshots/mobile-iphone16promax.png)

---

## 三、GitHub 參考專案與 v2 優化對照表

| GitHub 參考專案 | 實測星數 | 借鏡設計重點 | 本專案 v2 實際落地優化 |
| :--- | :---: | :--- | :--- |
| [`google-ai-edge/mediapipe`](https://github.com/google-ai-edge/mediapipe) | 38,479 ★ | BlazePose 33 點即時骨架 | `js/equipment-pose.js` 33 點關節角度與對稱度追蹤 |
| [`DuarteSantos8/openGym`](https://github.com/DuarteSantos8/openGym) | 28,389 ★ | 單手重訓與體重追蹤 | 手機端固定底部拇指導覽列（`<= 768px`）與雙線體重歷史 |
| [`tensorflow/tfjs-models`](https://github.com/tensorflow/tfjs-models) | 14,819 ★ | 姿態信心分數篩選 | 雙側可見度加權擇優＋ `< 0.50` 遮擋保留上幀 |
| [`Snouzy/workout-cool`](https://github.com/Snouzy/workout-cool) | 8,787 ★ | 暗黑卡片與快速組課表 | OLED `#050a14` 玻璃卡片、6 大器材快速晶片 |
| [`wger-project/wger`](https://github.com/wger-project/wger) | 7,494 ★ | 健身房專注模式與體態相簿 | 高對比大字 `tabular-nums` 儀表＋ Ghost Overlay 相簿 |
| [`ignisda/ryot`](https://github.com/ignisda/ryot) | 3,725 ★ | 暗色高密度數據儀表 | 三圓環儀表、雙曲線趨勢圖與 CSV／PDF 報表匯出 |
| [`yuhonas/free-exercise-db`](https://github.com/yuhonas/free-exercise-db) | 2,325 ★ | 主／次肌群結構定義 | 6 大器材／9 項動作 `primaryMuscles`／`secondaryMuscles` 標註 |
| [`OpenStrap/edge`](https://github.com/OpenStrap/edge) | 1,293 ★ | 負荷圓環與分區進度條 | 同心發光 SVG Activity Rings ＋ Tempo 三段節拍條 |
| [`yo-WASSUP/Good-GYM`](https://github.com/yo-WASSUP/Good-GYM) | 447 ★ | 即時姿勢回饋與計次 | 嚴格 `>= 70%` 有效計次閘門＋偏差角度語音提醒 |
| [`melihcolpan/MuscleMap`](https://github.com/melihcolpan/MuscleMap) | 324 ★ | 互動式人體目標肌群熱圖 | 正／背面雙向發光人體目標肌群 SVG |
| [`jaantollander/OneEuroFilter`](https://github.com/jaantollander/OneEuroFilter) | 308 ★ | 動態速度低延遲濾波 | 真實 `dt` 驅動的座標＋關節角雙層 One-Euro Filter |
| [`NgoQuocBao1010/Exercise-Correction`](https://github.com/NgoQuocBao1010/Exercise-Correction) | 129 ★ | 多動作錯誤姿勢偵測 | 5 階段遲滯計次狀態機（`10°` 遲滯＋ `650ms` 防抖） |

---

## 四、系統運作視覺流程圖

![AI 健身姿勢教練 PWA 四階段視覺流程圖](./assets/workflow-diagram.svg)

---

## 五、Windows 一鍵啟動與隱私說明

1. **Windows 雙擊啟動**：直接雙擊 `./INSTALL.bat`（自動檢查或透過 `winget` 安裝 Python 3.12 並開啟 `http://localhost:8765/`）。
2. **命令列參數**：`python ./installer/launch_server.py --no-browser --port 8765`（靜默啟動）或 `--lan`（區網連線）。
3. **100% 本機隱私**：所有照片、體重與訓練紀錄皆儲存在裝置本機 `IndexedDB`（`ai_fitness_coach_db`），無外部收集後台。
