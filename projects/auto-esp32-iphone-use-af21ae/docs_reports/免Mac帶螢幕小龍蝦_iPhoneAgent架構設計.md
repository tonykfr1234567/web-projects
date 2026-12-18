# 免 Mac、免裝 iOS App：帶螢幕「小龍蝦版 iPhone Agent」架構設計指南

> [!IMPORTANT]
> **直接回答你最關心的問題**：
> **完全不需要 Mac 電腦編譯！** 只要你不打算在 iPhone 裡自己寫一支 iOS App，改做成你要的「桌上獨立帶螢幕小盒子（像小龍蝦那樣會跟你語音聊天、有螢幕顯示、又同時控制 iPhone）」，整個專案在 **Windows 或 Linux 就能從頭做到尾**，還順便甩掉 **Apple Developer 年費 99 美元、App Store 審核跟蘋果 30% 抽成**！

---

## 一、為什麼原本交接檔說要 Mac，現在卻不用了？

差別只在「**AI 大腦放在哪裡**」：

| 做法 | AI 大腦放哪 | 要不要寫 iOS App | 要不要 Mac 編譯 | 適合商用嗎 |
|---|---|---|---|---|
| **原本交接檔的方案** | 塞在 iPhone 裡的 App | 要 | **要**（自己買 Mac 或租 Codemagic 雲端 Mac） | 卡關多（要過 App Store 審核＋蘋果抽成） |
| **你現在要的「小龍蝦螢幕盒」方案** | 放在「桌上帶螢幕小盒子 ＋ 雲端伺服器」 | **完全不用！**（iPhone 只要開內建螢幕鏡像跟輔助觸控） | **完全不用！**（ESP32 韌體在 Windows／Linux 就能編譯燒錄） | **超適合商用！**（免審核、金鑰藏在雲端、自己收訂閱費不被蘋果抽成） |

- **驗證依據**：
  - `esp32-iphone-agent` 原專案本身就支援**免裝 iPhone App** 的運作模式（透過 `esp32agent` 命令列／背景服務，以 Wi-Fi 或藍牙直接連線板子抓螢幕與操控，來源：https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/cli/README.md ）。
  - ESP32-S3 韌體編譯與燒錄官方原生支援 Windows 與 Linux，完全不需要 macOS（來源：https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/get-started/windows-setup.html ）。

---

## 二、你要的「帶螢幕小龍蝦 iPhone Agent」怎麼運作？

把「跟你語音聊天＋螢幕顯示」和「看畫面操控 iPhone」拆成兩條同步運作的線，就像店裡有一個**櫃檯店員（陪你講話）**跟一個**內場小幫手（負責點手機）**：

```mermaid
flowchart TB
    USER["你對桌上的小盒子講話\n例如：幫我查明天台北天氣再傳 LINE 給老婆"]

    subgraph BOX["桌上的「小龍蝦」帶螢幕語音盒（免裝 iOS App）"]
        MIC["麥克風＋喇叭＋小螢幕\n（聽你講話、播語音回答、顯示表情與字幕）"]
        HID["ESP32-S3 模擬滑鼠鍵盤\n（透過藍牙或 USB 控制 iPhone）"]
        AP["AirPlay 螢幕接收器\n（收 iPhone 傳來的畫面）"]
    end

    subgraph CLOUD["你的雲端大腦伺服器（串付費版 Google Gemini）"]
        LIVE["櫃檯店員：Gemini Live API（gemini-3.8-live）\n即時語音陪你聊＋邊聊邊派任務給背景"]
        DEC["畫面解碼器（ffmpeg）\n把 H.264 影片在 5 毫秒內轉成圖片"]
        AGENT["內場小幫手：視覺代理（gemini-3.8-flash ＋ 3.5-flash-lite）\n看手機截圖、算座標、一步步點完回報"]
    end

    IPHONE["你的 iPhone（完全不用裝 App）\n開螢幕鏡像 ＋ 開輔助觸控"]

    USER -- "語音指令" --> MIC
    MIC <--> |"即時語音串流＋文字字幕"| LIVE
    LIVE -- "非同步派工（不中斷聊天）" --> AGENT
    IPHONE -- "AirPlay 螢幕鏡像（Wi-Fi）" --> AP
    AP -- "關鍵畫面（H.264）" --> DEC
    DEC -- "高清截圖（JPEG）" --> AGENT
    AGENT -- "點擊／打字指令" --> HID
    HID -- "藍牙／USB 滑鼠鍵盤動作" --> IPHONE
    AGENT -- "任務完成回報" --> LIVE
    LIVE -- "語音＋螢幕顯示：已經幫你傳完 LINE 囉！" --> MIC
```

> [!TIP]
> **為什麼體驗會跟小龍蝦一樣流暢？**
> Google 最新的 **Gemini Live API（`gemini-3.8-live`）** 支援 **非同步工具呼叫（Asynchronous Function Calling，`NON_BLOCKING`）**（來源：https://ai.google.dev/gemini-api/docs/live-tools ）。意思就是：你叫它操作手機時，它會立刻先開口回你「好喔，我現在幫你打開 LINE」，螢幕同步切出「操作中」動畫，同時在背景慢慢點手機；過程中你還能繼續跟它聊天或叫它停下來，做完它再主動開口向你匯報！

---

## 三、動手前必知的 1 個硬體大坑（別買錯晶片！）

很多人直覺以為「買一塊帶螢幕的 ESP32-S3 就能把所有事情全塞進去自己算」，**這會直接踩雷**：

- **硬體實查事實**：iPhone 透過 AirPlay 傳出來的畫面是 **H.264 壓縮影片**；但根據晶片原廠樂鑫（Espressif）官方技術文件，**ESP32-S3 沒有獨立的硬體 H.264 影片解碼器**，純靠軟體硬解只能跑到很低的解析度（約 320×240），根本看不清楚手機上的小字（來源：https://components.espressif.com/components/espressif/esp_h264 ）。
- **記憶體瓶頸**：如果同一顆 ESP32-S3 同時開「Wi-Fi 收 AirPlay 影片 ＋ 藍牙模擬滑鼠鍵盤 ＋ LCD 彩色螢幕動畫 ＋ 麥克風錄音 ＋ 喇叭播音 ＋ HTTPS 連雲端」，記憶體會非常緊繃甚至重開機。

**解決辦法很清楚**：不要叫 ESP32-S3 自己解影片！用下面 3 種真正跑得動的硬體架構之一就能完美解決。

---

## 四、3 種「0 Mac、0 iOS App」硬體架構比一比

| 比較項目 | 架構 A：單顆帶螢幕 ESP32-S3 ＋ 雲端解畫面 | 架構 B：雙晶片盒子（迷你 Linux 帶螢幕板 ＋ ESP32-S3 當手腳） | 架構 C：先用 Windows 跑螢幕原型 ＋ 1 塊台幣 250 元 ESP32-S3 裸板 |
|---|---|---|---|
| **單台硬體零件成本** | **最低**（約台幣 350～650 元） | 中等（約台幣 800～1,400 元） | **幾乎免花錢**（只買一塊約台幣 250 元板子） |
| **需要 Mac 嗎？** | 不用 | 不用 | 不用 |
| **需要裝 iOS App 嗎？** | 不用 | 不用 | 不用 |
| **H.264 影片誰來解？** | 你的雲端伺服器解（板子只傳幾十 KB 關鍵畫面） | 盒子裡的迷你 Linux（如樹莓派 Zero 2W）本地直接解 | 你現在這台 Windows 電腦本地直接解 |
| **螢幕能顯示什麼？** | 可愛表情、對話字幕、任務狀態 | 除了表情字幕，**還能即時預覽 iPhone 畫面**、跑 OpenClaw 小龍蝦完整工具 | 先做在電腦全螢幕視窗，驗證所有語音＋螢幕＋控機互動 |
| **開發難度與時間** | **較高**（要寫客製 ESP32 韌體，把語音、螢幕、AirPlay 擠進小記憶體不當機） | **快很多**（直接組裝現成 Linux 版 `esp32agent` ＋ 網頁螢幕 UI ＋ Gemini Live） | **最快（這週就能實測！）**，直接用現成程式驗證商業體驗 |
| **最適合階段** | 確定要量產賣幾千台時壓低硬體成本 | **最快做出能賣錢的精品商用桌寵盒（最推薦商用！）** | **還沒買任何硬體前，花最小代價先跑通驗證** |

> [!WARNING]
> **商用前別忘了前一份報告提過的兩件事**：
> 1. **開源授權**：只要用到原專案 `airplay/` 接收程式碼（源自 UxPlay），該段韌體或 Linux 接收元件就受 **GPL-3.0 授權**約束，商用賣出時須公開對應原始碼（來源：https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/hardware/hid_bridge/src/airplay/LICENSE-GPL.md ）。
> 2. **臺灣硬體認證**：未來真的要把實體小盒子在臺灣公開販售時，內含 Wi-Fi／藍牙模組的成品依法須具備 **臺灣 NCC 型式認證**（來源：https://www.ncc.gov.tw ）。

---

## 五、小學生也聽得懂的名詞對照表

| 專有名詞（英文） | 小學生聽得懂的解釋 |
|---|---|
| **H.264 影片壓縮（H.264 Video Codec）** | 把手機畫面打包縮小的「影片壓縮袋」；電腦拆開很快，但小顆的 ESP32 晶片力氣太小拆不動，要交給大電腦或雲端拆開看。 |
| **即時雙向語音介面（Gemini Live API）** | 像直接「打電話給 AI」一樣，你講話不用等它打完字，它會立刻用人聲回你，還能邊聊天邊做事。 |
| **非同步工具呼叫（Asynchronous Function Calling）** | 就像你跟店員點餐，店員不用呆站著等廚房炒完菜才理你，他會把單子丟進廚房（背景控手機），同時繼續跟你聊天。 |
| **藍牙人機介面裝置（Bluetooth HID）** | 讓 ESP32 偽裝成一支「無線藍牙滑鼠跟鍵盤」，連充電線都不用插就能隔空點 iPhone。 |
| **命令列控制程式（CLI，`esp32agent`）** | 不需要點花俏視窗、直接用文字指令就能幫你操作 ESP32 板子的遙控器程式，Windows 跟 Linux 都能跑。 |
| **物料清單成本（BOM Cost，Bill of Materials）** | 把一台機器裡面的晶片、螢幕、喇叭、外殼所有零件價錢加起來的「純材料成本」。 |

---

## 六、參考來源

1. `esp32-iphone-agent` 免裝 iOS App 的 `esp32agent` CLI 與藍牙／Wi-Fi 控機說明：https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/cli/README.md
2. `esp32-iphone-agent` 通訊協定與 `snap` 抓取 H.264 關鍵畫面規格：https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/docs/ble-protocol.md
3. 樂鑫官方 ESP32-S3 Windows 開發環境文件（無需 Mac）：https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/get-started/windows-setup.html
4. 樂鑫官方 `esp_h264` 元件說明（確認 ESP32-S3 無硬體 H.264 解碼）：https://components.espressif.com/components/espressif/esp_h264
5. Google Gemini Live API 即時語音與非同步工具呼叫（`gemini-3.8-live`、`NON_BLOCKING`）：https://ai.google.dev/gemini-api/docs/live-tools
6. 原專案 AirPlay 模組 GPL-3.0 授權聲明：https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/hardware/hid_bridge/src/airplay/LICENSE-GPL.md
7. 國家通訊傳播委員會（NCC）電信管制射頻器材規範：https://www.ncc.gov.tw
