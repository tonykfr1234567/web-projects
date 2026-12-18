# 🦞 樂鑫 ESP32-S3-BOX-3B × Seeed XIAO ESP32S3 × Gemini 三核 iPhone Agent（圖文並茂使用說明書）

一套**免 Mac 電腦、免編譯 iOS App、免過 App Store 審核**的「帶螢幕語音小龍蝦 iPhone Agent」中樞系統！

---

## 一、確切淘寶官方賣場與要買的型號（照表買絕不買錯）

| 角色 | 淘寶官方賣場 | 確切型號 | 原廠料號（SKU） | 參考價（RMB） | 避坑提醒 |
|---|---|---|---|---|---|
| **板子 1：桌上語音螢幕主機** | **樂鑫科技官方店**<br>https://shop2217093834.taobao.com | **`ESP32-S3-BOX-3B`**（簡配基礎版，含主機＋DOCK＋線） | `ESP32-S3-BOX-3B` | 約 ¥299～349 | 核心與標準版 `BOX-3` 完全相同（2.4 吋觸控屏＋16MB PSRAM＋ES7210/ES8311 雙麥抗回音），少掉用不到的感測器板更划算 |
| **板子 2：iPhone 遙控小板** | **seeedstudio 企業店鋪**<br>https://shop123145485.taobao.com | **`Seeed Studio XIAO ESP32S3`**（純主板**基本款**，8MB PSRAM，未焊排針） | **`113991114`** | 約 ¥39～41 | ❌ **不要買 `Sense` 版或 `Plus` 版**！<br>✅ 盒內附的**棒狀天線一定要扣上去**！ |

---

## 二、兩塊板子怎麼連線？（n8n × Notion 風格硬體接線示意圖）

兩塊板子之間**不需要互相拉電線**，全部連進你家裡同一個 **2.4GHz Wi-Fi** 經由中樞電腦自動聯手合作：

![兩塊 ESP32 板子接線與無線連線示意圖](docs/images/01_雙板接線與無線連線示意圖.png)

---

## 三、整套系統運作邏輯（n8n × Notion 風格全自動工作流程圖）

![n8n × Notion 風格小龍蝦 iPhone Agent 全自動工作流程圖](docs/images/02_n8n_Notion風格_語音看畫面控iPhone全流程圖.png)

---

## 四、一鍵安裝與真實操作畫面（照 ①→⑤ 點完就通）

1. 雙擊 **`INSTALL.bat`**（自動檢查真正可用的 Python 3，沒裝自動幫裝，並安裝新版 `google-genai>=3.2.0` 與檢查 `ffmpeg`）。
2. 雙擊 **`RUN_TESTS.bat`**（確認 7 項自動化架構測試全數 `PASSED`）。
3. 雙擊 **`START.bat`** 自動開啟瀏覽器控制中心 `http://127.0.0.1:8765`，照下圖紅框 **① → ⑤** 操作：

![小龍蝦控制面板真實介面與五步驟紅框標註圖](docs/images/03_小龍蝦控制面板_實機操作標註圖.png)

- **①** 貼上你的 Google Gemini API Key（https://aistudio.google.com/apikey ）點 **「🧪 實測並匹配模型」**。
- **②** 確認 5 顆模型（`gemini-3.8-live`、`gemini-4-argon`、`gemini-3.8-flash`、`gemini-3.5-transcribe`、`gemini-3.8-flash-tts`）綠燈與反應毫秒數。
- **③** 點 **「📋 複製網址」** 填入樂鑫 `ESP32-S3-BOX-3B` 設定磁碟的 `Base_url`（已自動驗證 ≤ 63 字元，見 `firmware_guides/box3_config_example.ini`）。
- **④** 確認勾選「實時推送 iPhone 畫面給 AI 看」，按 **「🎙️ 開始即時語音通話」** 直接開口聊。
- **⑤** 硬體到貨前可點「📤 上傳真實 iPhone 截圖測試」先測；`Seeed XIAO` 到貨後按「📡 切實機模式（XIAO）」＋「🎯 校正游標」。

---

## 五、兩塊板子到貨後的一鍵開通指令（PowerShell 系統管理員）

1. 用 Chrome／Edge 打開 `https://manina.ai/install` 一鍵把韌體燒進 `Seeed XIAO ESP32S3`（先扣好棒狀天線！）。
2. 把 XIAO 插上 iPhone（或開藍牙接 5V 電源），打開 iPhone **控制中心 → 螢幕鏡像輸出 → `ESP32 Agent`** 以及 **設定 → 輔助使用 → 觸控 → 輔助觸控**。
3. 一次複製執行下方指令，打通防火牆與家中 Wi-Fi 近即時畫面：

```powershell
# 1. 放行 Windows 防火牆 8765 埠（讓樂鑫 BOX-3B 經區網連進中樞）
New-NetFirewallRule -DisplayName "ESP32-BOX3-Gemini-Hub-8765" -Direction Inbound -Protocol TCP -LocalPort 8765 -Profile Private -Action Allow

# 2. 安裝原專案免 App 控制工具 esp32agent 並與 Seeed XIAO 加密配對
irm https://raw.githubusercontent.com/onehumanbeing/esp32-iphone-agent/main/cli/install/install.ps1 | iex
esp32agent pair

# 3. 讓 Seeed XIAO 加入家裡 2.4GHz Wi-Fi（畫面近即時＋免耗手機行動數據；請換成你的帳號密碼）
esp32agent net join 你的2.4GHz_WiFi名稱 你的WiFi密碼

# 4. 執行一次游標校正
esp32agent calibrate
```

---

## 六、檔案清單

| 檔案／資料夾 | 功能 |
|---|---|
| `INSTALL.bat` / `START.bat` | 一鍵安裝與一鍵啟動控制中心 |
| `VERIFY_GEMINI_KEY.bat` / `RUN_TESTS.bat` | 一鍵實測 Gemini API Key 與跑 7 項架構驗證測試 |
| `docs/images/` | 3 張高解析度 n8n × Notion 風格圖解與真實介面標註圖 |
| `app/box3_openai_compat.py` | 樂鑫 `espressif/esp-box` 零改碼相容閘道（防 63 字元限制、防 6 秒逾時、語音核准高風險操作） |
| `app/live_session.py` | `gemini-3.8-live` 即時雙向語音＋每秒推送 iPhone 畫面＋上下文壓縮＋`NON_BLOCKING` 背景派工 |
| `app/vision_agent.py` | `gemini-3.8-flash`（高速點擊）＋ `gemini-4-argon`（旗艦破關）雙模型引擎＋安全閘門 |
| `app/iphone_bridge.py` | `Seeed XIAO` 橋接器（對接原專案 `esp32agent`＋非 ASCII 防呆＋模擬模式） |
| `firmware_guides/` | BOX-3 設定範本 `box3_config_example.ini` 與 Windows 引導腳本 `flash_xiao_windows.ps1` |

---

## 七、官方參考來源

1. 樂鑫科技官方淘寶店（`ESP32-S3-BOX-3B`）：https://shop2217093834.taobao.com
2. Seeed Studio 官方淘寶企業店（`XIAO ESP32S3` 基本款 SKU `113991114`）：https://shop123145485.taobao.com
3. Seeed XIAO ESP32S3 官方規格：https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/
4. 樂鑫官方 `espressif/esp-box` 原始碼：https://github.com/espressif/esp-box/blob/master/examples/chatgpt_demo/main/main.c
5. 原專案 `onehumanbeing/esp32-iphone-agent` 與 `esp32agent` CLI：https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/cli/README.md
6. Google Gemini Live API / 4 Argon / 3.8 Flash 官方文件：https://ai.google.dev/gemini-api/docs/live-api/session-management 、https://ai.google.dev/gemini-api/docs/models/gemini-4-argon 、https://ai.google.dev/gemini-api/docs/models/gemini-3.8-flash
