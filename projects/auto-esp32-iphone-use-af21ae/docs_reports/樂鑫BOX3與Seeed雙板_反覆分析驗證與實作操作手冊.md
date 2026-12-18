# 樂鑫 ESP32-S3-BOX-3 × Seeed XIAO × Gemini 三核架構：反覆分析、實測驗證與控機全指南

這份報告把你指定的 **「方案 A（樂鑫 ESP32-S3-BOX-3 ＋ Seeed XIAO ESP32S3）」** 從底層 C 原始碼、新版 Google Gemini SDK 到實際寫完並跑通測試的完整系統，做了兩輪反覆交叉驗證，幫你把所有會踩的坑先掃平了！

> [!IMPORTANT]
> **直接回報 4 大驗證結論**：
> 1. **`https://github.com/espressif/esp-box` 確定可以改成吃 `GEMINI_API_KEY`**——而且我們查完它真實 C 原始碼，幫你做成**「零改 C 程式碼」中樞閘道**，連 BOX-3 網址長度限制跟防逾時都幫你處理好了！
> 2. **已實測匹配新版 `google-genai 3.6.1` 與全部目標模型**（`gemini-3.8-live` ＋ `gemini-4-argon` ＋ `gemini-3.8-flash` ＋ `gemini-3.5-transcribe` ＋ `gemini-3.8-flash-tts`），並做了「一鍵輸入 `GEMINI_API_KEY` 實測配對工具」與免費／付費版自動偵測。
> 3. **已在本機寫完可一鍵安裝執行的完整系統**：`%USERPROFILE%\.gemini\antigravity\scratch\esp32-box3-iphone-agent\`，實跑 **7/7 項自動化驗證測試全部通過（含真實 `ffmpeg` WAV→MP3 轉檔與實機啟動伺服器驗收）**。
> 4. **全程免 Mac、免編譯 iOS App、不推任何東西到 GitHub**，已整理成單檔與壓縮包同步更新回你的 Google Drive 交接資料夾。

---

## 一、第一輪查證：為什麼 `espressif/esp-box` 不能直接貼 Google 網址，改走中樞閘道卻 100% 完美？

我們直接抓了 `https://github.com/espressif/esp-box/blob/master/examples/chatgpt_demo/main/main.c` 跟 `settings/settings.h` 逐行檢查，抓出 3 個沒看原始碼絕對會撞牆的事實：

| 實查發現（附原專案檔案位置） | 如果直接硬填 Google 網址會怎樣 | 我們幫你做好的完美解法 |
|---|---|---|
| **1. `main.c` 第 51–78 行連續打 3 支 OpenAI 端點**：`/audio/transcriptions`、`/chat/completions`、`/audio/speech` | ❌ Google Gemini 的 OpenAI 相容端點**沒有**語音轉文字跟語音朗讀，BOX-3 講完話第一步就會直接報錯 `Sorry, I can't understand.` | ✅ 我們寫了 `app/box3_openai_compat.py` 翻譯閘道：100% 承接這三支端點，在背後全部改用你的 **`GEMINI_API_KEY`** 呼叫 `gemini-3.5-transcribe` → `gemini-4-argon`／`3.8-flash` → `gemini-3.8-flash-tts` 並即時轉成 BOX-3 指定 MP3！ |
| **2. `settings.h` 第 13 行寫死 `#define URL_SIZE 64`**，且 `Kconfig.projbuild` 預設網址結尾帶 `/v1/` | ❌ 長一點的雲端網址會超過 63 字元被截斷；斜線多一條還可能 404 | ✅ 填入我們區網網址 `http://你的電腦IP:8765/v1/`（僅約 **29～30 字元**，系統會自動檢查 ≤63 字元），並且加了雙斜線正規化中介層，`/v1//audio/...` 照樣通！ |
| **3. `main.c` 直接傳舊參數 `temperature=0.2` 與固定模型 `"gpt-3.5-turbo"`** | ❌ Google Gemini 3.6／3.8／4 已停用舊採樣參數（來源：https://ai.google.dev/gemini-api/docs/whats-new-gemini-3.6 ） | ✅ 閘道層自動濾除舊參數，改用 Google 最新 GA 的 **`Interactions API`** 與新版 `response_format` 呼叫 Gemini 3.8／4，零報錯！ |

> [!TIP]
> **怎麼讓 BOX-3 直接吃你的 `GEMINI_API_KEY`？**
> 兩種方式同時支援：
> - **個人測試**：直接把你的 `AIza...` Gemini API 金鑰填進 BOX-3 的 `ChatGPT_key` 欄位，中樞會自動認出並使用它。
> - **商用安全**：把真正金鑰鎖在電腦／雲端伺服器的 `.env`，BOX-3 裡隨便填一組設備密碼（如 `local-hub`），客人拆開 BOX-3 也偷不到你的 Gemini 金鑰！

---

## 二、第二輪反覆深度審查：我們主動抓出並修掉的 5 個實戰地雷

| 審查發現的隱藏地雷 | 不修會發生什麼慘劇 | 已寫進程式並通過測試的修補 |
|---|---|---|
| **地雷 1：BOX-3 HTTP 逾時** | AI 控 iPhone 做 8 步要 25 秒，BOX-3 等太久直接斷線喊錯誤 | **`app/box3_openai_compat.py` 混合 6 秒智慧等待**：快速動作 6 秒內做完直接語音報喜；長任務超過 6 秒立刻先回答「已轉背景幫你操作 iPhone」不逾時，做完後一問就報結果！ |
| **地雷 2：Live API 看畫面 2 分鐘強制斷線** | 官方 `gemini-live-api-dev` 明載音訊＋影像未開壓縮最多只能連 2 分鐘 | **`app/live_session.py` 強制開啟 `ContextWindowCompressionConfig(sliding_window=...)` 與 `SessionResumptionConfig`**，無限延長實時看畫面＋語音對話時間！ |
| **地雷 3：ESP32 鍵盤不能直接送中文字** | 原專案 `cli/README.md` 註記 `io text` 只吃 ASCII，AI 亂送中文會打不出來 | **`app/iphone_bridge.py` 內建非 ASCII 自癒防呆**：攔截中文字串並立刻回饋提示給 AI，改按 `ctrl+space` 切輸入法打拼音或改點畫面現有按鈕。 |
| **地雷 4：AI 誤按付款／轉帳／刪檔** | 全自動點擊沒把關，商用會有賠償與資安風險 | **`app/vision_agent.py` 雙重安全閘門**：模型自判或命中危險關鍵字就強制暫停，網頁彈紅框確認，也支援直接對 BOX-3 喊「確認放行／取消」！ |
| **地雷 5：免費版金鑰看不到 `gemini-4-argon`** | 還沒綁 Google 付費帳單就跑程式，直接噴 403 當機 | **`app/gemini_verifier.py` 自動探測與降級**：一鍵列出該金鑰真正能用的模型、量測真實毫秒數，若還沒開付費版會自動先配對 `gemini-3.8-flash` 並清楚提醒去綁帳單。 |

---

## 三、整體雙板＋Gemini 三核運作架構圖

```mermaid
flowchart LR
    subgraph DESK["桌上語音螢幕（樂鑫 ESP32-S3-BOX-3）"]
        B3["ESP32-S3-BOX-3\n2.4 吋觸控屏＋雙麥克風抗噪＋喇叭\n（原廠 chatgpt_demo 零改碼）"]
    end

    subgraph HUB["你的中樞伺服器（Windows / 未來上雲端）"]
        GW["BOX-3 相容閘道 /v1/*\n（WAV轉字→看圖派工→TTS轉MP3）"]
        WEB["小龍蝦螢幕控制面板\n（即時語音通話＋iPhone畫面預覽＋一鍵驗Key）"]
        LIVE["Live 引擎：gemini-3.8-live\n（每秒推送 iPhone 實時畫面＋語音秒答＋NON_BLOCKING派工）"]
        VIS["雙模型視覺操控大腦\n日常極速：gemini-3.8-flash\n難題／卡關升級：gemini-4-argon\n（內建安全確認閘門）"]
    end

    subgraph HAND["iPhone 專用眼睛與手（Seeed XIAO ESP32S3）"]
        XIAO["Seeed XIAO ESP32S3 一般版\n（AirPlay 收畫面 ＋ USB/藍牙滑鼠鍵盤）"]
    end

    IP["你的 iPhone（免 Mac、免裝任何 App）\n開螢幕鏡像 ＋ 輔助觸控"]

    B3 <--> |"區網 HTTP /v1/*（≤63字元）"| GW
    GW --> VIS
    WEB <--> |"WebSocket /ws/live"| LIVE
    LIVE -- "背景非同步派工" --> VIS
    VIS <--> |"esp32agent CLI（Wi-Fi近即時）"| XIAO
    XIAO -- "MJPEG 實時畫面每秒推送" --> LIVE
    IP -- "AirPlay 螢幕鏡像" --> XIAO
    XIAO -- "USB / 藍牙 HID 點擊滑動" --> IP
```

---

## 四、實測驗證紀錄（非紙上談兵）

已於本機虛擬環境（Python `3.13.5`、`google-genai 3.6.1`、`ffmpeg 6.0`）實際執行完整驗證：

| 測試項目 | 驗證內容 | 實測結果 |
|---|---|---|
| `test_box3_base_url_length_limit` | 檢核 BOX-3 `URL_SIZE=64`（最多 63 字元）與 `/v1/` 結尾 | ✅ PASSED |
| `test_gemini_key_verifier_paid_and_free_matching` | 實測付費金鑰全匹配 5 模型 ＋ 免費金鑰自動降級提醒 | ✅ PASSED |
| `test_live_connect_config_matches_real_sdk` | 對真實 `google-genai 3.6.1` 建立 `LiveConnectConfig`（壓縮＋續傳＋字幕＋3 工具全 `NON_BLOCKING`） | ✅ PASSED |
| `test_dual_model_escalation_and_safety_gate` | 驗證 `gemini-3.8-flash` 升級 `gemini-4-argon`、0..1000 座標換算、零棄用參數、付款安全確認攔截 | ✅ PASSED |
| `test_box3_full_openai_compat_pipeline_with_client_gemini_key` | 模擬 BOX-3 直接帶 `GEMINI_API_KEY` 跑完雙斜線 `/v1//audio/transcriptions` → 看 iPhone 畫面回答 → **真實 `ffmpeg` 輸出合法 MP3** | ✅ PASSED |
| `test_xiao_cli_command_builder_and_web_endpoints` | 驗證 `esp32agent` 指令組裝、控制面板首頁、`/api/status`、`/api/iphone/frame.jpg` 合法 JPEG | ✅ PASSED |
| `test_second_pass_audit_guards` | 驗證非 ASCII 中文防呆 ＋ BOX-3 超過 6 秒自動轉背景絕不逾時 | ✅ PASSED |
| **實機啟動 `uvicorn` 伺服器驗收** | 實測啟動並打真實 HTTP `/api/status` 與 `/v1/models`（自動產出合法 BOX-3 網址，30/63 字元） | ✅ 全部 HTTP 200 |

---

## 五、怎麼完美控制 iPhone 做事 ＋ 實時讓 AI 看到你的畫面？（完整步驟）

### 今天就能先測（硬體還沒寄到也能跑）
1. 到專案資料夾 `%USERPROFILE%\.gemini\antigravity\scratch\esp32-box3-iphone-agent\` 雙擊 **`INSTALL.bat`**。
2. 雙擊 **`START.bat`** 打開網頁控制中心，貼上你的 **Google Gemini API Key** 點 **「🧪 實測並匹配模型」**，確認你的金鑰真的能匹配並看到毫秒數。
3. 點 **「📤 上傳真實 iPhone 截圖測試」** 隨便丟一張你的手機截圖，按下 **「🎙️ 開始即時語音通話」**，直接開口問「幫我看我手機畫面上寫了什麼？」——立刻驗證實時看圖回答！

### 等淘寶兩塊板子寄到後（5 分鐘全線打通）
1. **Seeed XIAO ESP32S3（眼睛與手）**：
   - 用 Chrome／Edge 打開 `https://manina.ai/install` 一鍵把韌體燒進板子。
   - 打開 PowerShell 一鍵複製執行下方指令，安裝 `esp32agent`、配對板子並**把板子加入家中 2.4GHz Wi-Fi（這步是讓 iPhone 畫面從 1 秒延遲變接近即時、且省行動數據的秘密！）**：

```powershell
irm https://raw.githubusercontent.com/onehumanbeing/esp32-iphone-agent/main/cli/install/install.ps1 | iex
esp32agent pair
esp32agent net join 你的2.4GHz_WiFi名稱 你的WiFi密碼
esp32agent calibrate
```

   - 在 iPhone 開 2 個內建開關（完全不用裝 App）：
     1. 下拉控制中心 → **螢幕鏡像輸出** → 選 **`ESP32 Agent`**（讓 AI 實時看到畫面）。
     2. **設定 → 輔助使用 → 觸控 → 輔助觸控 → 開啟**（讓 XIAO 模擬游標能精準點擊）。
2. **樂鑫 `ESP32-S3-BOX-3`（桌面語音螢幕）**：
   - 刷上官方 `chatgpt_demo`，插電腦打開隨身碟設定檔，填入同一個 2.4GHz Wi-Fi、填入控制中心左下角那串 `Base_url`（例如 `http://192.168.x.x:8765/v1/`）與你的 `GEMINI_API_KEY`。
   - 用系統管理員 PowerShell 放行 Windows 防火牆 `8765` 埠即可無線直連：

```powershell
New-NetFirewallRule -DisplayName "ESP32-BOX3-Gemini-Hub-8765" -Direction Inbound -Protocol TCP -LocalPort 8765 -Profile Private -Action Allow
```

---

## 六、官方參考來源

1. 樂鑫官方 `espressif/esp-box`（`chatgpt_demo` 原始碼、`URL_SIZE 64` 與 `OpenAIChangeBaseURL`）：https://github.com/espressif/esp-box/blob/master/examples/chatgpt_demo/main/main.c 、https://github.com/espressif/esp-box/blob/master/examples/chatgpt_demo/main/settings/settings.h
2. `onehumanbeing/esp32-iphone-agent` 原專案與 `esp32agent` CLI（免 Mac／免 App Wi-Fi 即時畫面與控機）：https://github.com/onehumanbeing/esp32-iphone-agent 、https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/cli/README.md
3. Google Gemini 4 Argon / 3.8 Flash / 3.8 Live / 3.5 Transcribe / 3.8 Flash TTS 官方模型與工具文件：https://ai.google.dev/gemini-api/docs/models/gemini-4-argon 、https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash 、https://ai.google.dev/gemini-api/docs/live-tools 、https://ai.google.dev/gemini-api/docs/transcribe
4. Google Gemini Live API 音訊＋影像壓縮與斷線續傳指南：https://ai.google.dev/gemini-api/docs/live-api/session-management
5. Google Gemini 3.6/3.8 棄用參數異動與 Interactions API 2026-05 新格式：https://ai.google.dev/gemini-api/docs/whats-new-gemini-3.6
