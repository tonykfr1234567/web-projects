# 光影導師 AI Camera Coach v5.1 — 智慧攝影機位、擺姿骨架、光線測光與全參數引導 App

- **Android APK 直接下載（GitHub Release v5.1.0）**：**[ai-camera-coach-v5.1.apk](https://github.com/tonykfr1234567/ai-camera-coach/releases/tag/v5.1.0)**（已內建系統相簿上傳 `onShowFileChooser`、`MediaStore` 原生儲存成片至相簿 `Pictures/AICameraCoach` 與相機權限同意後自動恢復取景）
- **全球 5G／免安裝正式加密直連網址**：**https://ai-camera-coach.pages.dev**（iPhone Safari 與 Android Chrome 點開即可開啟相機與陀螺儀，點「分享 → 加入主畫面」即變身全螢幕無邊框相機 App）
- **核心成果與量化規格**：整合 **2 套視覺引擎**（本機端 `60fps` 零額度即時測光陀螺儀追蹤 ＋ 按需觸發的 Gemini `v1` 多模態大師診斷）、**7 套專業擴增實境（Augmented Reality，AR）構圖方案**、**8 組模特兒發光擺姿骨架模版**、**全套攝影機核心參數即時推算與控制**（光圈景深 `f/1.4~f/16`、焦段、曝光補償 EV、感光度 ISO、快門速度、白平衡色溫 WB、MF 峰值對焦、過曝斑馬紋、暖膚柔光補光環、對準自動倒數 3 秒快門）與 **雙軌跨平台架構**（PWA 免安裝網頁版 ＋ Android WebView APK 原生包裝版／Flutter `Camera2`／`AVFoundation` 硬體控參架構）。

![雙引擎與雙軌架構流程圖](./assets/architecture_flow_n8n_notion.svg)

---

## 一、GitHub 開源優化項目對照表

完整調研清單請參閱 [GITHUB_REFERENCES.md](./GITHUB_REFERENCES.md)，本版已吸收以下開源專案的設計精華：

| 開源參考專案 | 借鏡與優化內容 |
| :--- | :--- |
| `jellydn/ai-photo-coach` | 構圖即時引導卡片、拍後量化評分與 Gemini 多模態診斷互動流程 |
| `Aman451645/LumenFilm` | 電影膠片色調預設與白邊相框成片水印（真實 `mm / f/ / 快門 / ISO / EV / K`） |
| `OpenMotionFX/OpenCamera` | 專業手動參數控制艙邏輯（ISO、快門、EV、色溫 WB 與硬體約束回寫） |
| `Kenneth-Cho-InfoSec/Optics` | MF 峰值對焦邊緣偵測、高光過曝斑馬紋視覺提醒與等寬數字 `tabular-nums` 防抖動排版 |
| `Apparence-io/camera_awesome` | Android 原生權限請求、媒體儲存橋接與跨平台相機生命週期設計 |
| `slaycamera/composition-guides` | 7 套 AR 構圖導引線與 8 組發光擺姿骨架疊層 |

---

## 二、圖文並茂實機操作手法（5 張完整無裁切教學截圖）

### 步驟 1：主取景器全貌與 ①～⑤ 操作步驟總覽
![主取景器全貌與操作步驟總覽](./docs/guide_images/01_main_steps_annotated.png)
- **① 頂部工具列**：左上膠囊切換 AI 攝影師風格；右上依序開關 **語音口令**、**MF 峰值對焦**、**過曝斑馬紋**、**暖膚柔光補光環** 與 **模擬實景／上傳照片**。
- **② 中央毛玻璃機位卡片**：即時顯示構圖光影分數、RGB 直方圖、俯仰／水平角度與建議參數。
- **③ 構圖與擺姿快捷列**：切換構圖方案、循環 8 組擺姿骨架、開啟對準綠框自動 3 秒倒數自拍，或按 **`⚡ 一鍵套用`** 直接套用推薦值。
- **④ 底部 7 大參數控制艙**：點擊 `光圈 f/`、`曝光 EV`、`感光 ISO`、`快門 S`、`色溫 WB`、`色調` 或 `機位` 展開微調滑桿。
- **⑤ 底部快門列**：左下開啟拍後評分相簿、中央快門拍照、右下切換前後鏡頭。

### 步驟 2：機位對準綠框＋模特兒擺姿骨架＋MF 峰值對焦與暖膚補光環
![機位對準與峰值對焦操作手法](./docs/guide_images/02_pose_level_peaking.png)
- 開啟 **峰值對焦** 後，畫面合焦清晰邊緣會即時描出翡翠綠線，方便判斷主體是否準焦。
- 開啟 **暖膚補光環** 後，螢幕四周亮起柔光補光框，暗光或逆光人像可立即補亮膚色。
- 點擊 **擺姿** 循環切換 8 組半透明發光骨架模版，被攝者可直接照著站姿擺拍。

### 步驟 3：7 大參數微調與「✨ AI 大師」現場光影＋3 步擺姿診斷
![7 大參數微調與 AI 大師診斷](./docs/guide_images/03_pro_params_and_ai_master.png)
- 點擊底部任一參數格即可展開微調滑桿，或直接點擊吸附綠字「薦」最佳刻度。
- 按下 **「✨ AI 大師」** 進行按需多模態診斷，清楚說明現場光影 **前因（為何欠曝／過曝或角度偏高）→ 對策（參數調整建議）→ 3 步擺姿引導**。

### 步驟 4：拍後 4 維度評分卡＋一鍵複製參數＋大師精修白邊相框
![拍後 4 維度評分卡與大師精修](./docs/guide_images/04_post_shot_review_enhance.png)
- 拍照完成後自動計算 **機位、構圖、曝光、光影** 4 大維度分數。
- 可切換 **白邊相框水印** 與 **一鍵大師精修調色**，並支援一鍵複製原廠相機參數；在 Android APK 版中點擊下載會透過原生 `AndroidBridge` 直接存入手機相簿 `Pictures/AICameraCoach`。

### 步驟 5：全球 5G 直連與區網 HTTPS 雙條碼控制台
![全球 5G 直連與區網 HTTPS 雙條碼控制台](./docs/guide_images/05_dual_qr_console.png)
- 出門在外直接掃描左側 **Cloudflare Pages 正式網址（`https://ai-camera-coach.pages.dev`）** 或下載 **Android APK（`v5.1.0`）**。
- 無外網純區域網路環境下，雙擊 `INSTALL.bat` 啟動 `tools/https_lan_server.py`，即可掃描右側區網 HTTPS 條碼使用。

---

## 三、v5.1 Android APK 強化重點

1. **支援系統相簿選圖上傳（`onShowFileChooser`）**：在 APK WebView 內點擊上傳照片可直接開啟系統相簿選取圖片進行光影分析。
2. **原生 `MediaStore` 儲存成片至相簿（`@JavascriptInterface`）**：下載鍵偵測到 `window.AndroidBridge.saveImageToGallery` 時，直接將 JPEG 寫入 `Pictures/AICameraCoach` 並顯示提示 Toast（Android 9 以下相容 `WRITE_EXTERNAL_STORAGE`）。
3. **相機權限同意後自動恢復取景（`onRequestPermissionsResult`）**：首次開啟允許相機權限後自動呼叫 `window.__onCameraPermissionGranted()` 恢復即時鏡頭預覽，無須手動重開 App。

---

## 四、雙軌目錄結構說明

| 路徑 | 用途說明 |
| :--- | :--- |
| `./index.html`、`./css/`、`./js/`、`./sw.js` | **第一軌：PWA v5.1 跨平台智慧相機**（快取版本 `ai-camera-coach-v5.1`） |
| `./.github/workflows/build-apk.yml` | **Android APK 雲端自動化建置工作流**（產出 `ai-camera-coach-v5.1.apk`） |
| `./docs/guide_images/` | **5 張完整無裁切繁體中文操作教學截圖** |
| `./INSTALL.bat`、`./tools/https_lan_server.py` | **一鍵安裝與雙條碼控制台** |
| `./wrangler.jsonc` | **Cloudflare 零機密靜態部署設定** |
| `./native-flutter/` | **第二軌：Flutter 原生硬體控參完整架構** |
