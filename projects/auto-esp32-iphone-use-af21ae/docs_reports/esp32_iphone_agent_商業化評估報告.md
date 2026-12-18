# ESP32 控制 iPhone 商用化實查評估報告

這份報告直接把開源專案 `onehumanbeing/esp32-iphone-agent` 的最新原始碼、授權條款、蘋果官方規定、臺灣硬體法規跟 Google Gemini 最新定價全部查了一遍，幫你算清楚「從自己玩變成拿去賣錢」會撞到哪幾道牆，以及有哪些合法又賺得到錢的走法。

> [!IMPORTANT]
> **一句話結論**：這套方案**可以商用**，但**不能直接把 GitHub 專案打包拿去賣**。你至少要過 4 個關卡：**韌體 GPL-3.0 強制開源**、**蘋果 App Store 上架與 AirPlay 協定風險**、**臺灣賣無線硬體要有 NCC 認證**、**不能把自己的 Gemini 金鑰塞在 App 裡**。

---

## 一、先澄清一件事：沒有「GitHub Gemini API」，要用 Google Gemini API

你剛剛提到「github gemini api」，這邊先幫你確認兩個官方現況：

1. **GitHub Models 已經收掉了**：GitHub 以前提供開發者試跑各家 AI 模型的「GitHub Models」服務，官方已於 **2026 年 7 月 30 日永久關閉**，沒辦法再拿來商用（來源：https://docs.github.com/en/github-models ）。
2. **你真正要接的是 Google Gemini API**：透過 Google AI Studio 或 Google Cloud 申請金鑰，使用 Google 提供的「相容 OpenAI 格式」網址 `https://generativelanguage.googleapis.com/v1beta/openai/`，就能直接接進這套專案裡（來源：https://ai.google.dev/gemini-api/docs/openai ）。

---

## 二、商用架構長怎樣？（自己玩 vs. 正式賣給客戶）

```mermaid
flowchart LR
    subgraph USER["客戶手上的東西"]
        IP["iPhone 手機"]
        ESP["ESP32-S3 小板子\n（當眼睛收畫面＋當手點螢幕）"]
        APP["你的商用 iOS App\n（App Store 合法上架）"]
    end

    subgraph CLOUD["你的雲端後端（商用必備）"]
        API["代理伺服器\n（驗證會員、扣點數、藏住金鑰）"]
    end

    subgraph GOOGLE["Google 付費版 AI"]
        GM["Google Gemini API 付費方案\n（看截圖、決定下一步要點哪）"]
    end

    IP -- "螢幕鏡像（Wi-Fi）" --> ESP
    ESP -- "畫面資料（Wi-Fi／藍牙）" --> APP
    APP -- "送出截圖＋會員憑證" --> API
    API -- "用你的主金鑰呼叫（不外洩）" --> GM
    GM -- "回傳座標與動作" --> API
    API -- "回傳指令" --> APP
    APP -- "控制指令（藍牙）" --> ESP
    ESP -- "USB 或藍牙模擬滑鼠鍵盤" --> IP
```

---

## 三、商用必撞的 5 大關卡實查（全部附真實來源）

### 關卡 1：開源授權不是全都能閉源！ESP32 韌體是 GPL-3.0

我們直接讀了原專案（https://github.com/onehumanbeing/esp32-iphone-agent ）裡所有的授權檔案，抓到一個很關鍵的陷阱：

| 專案區塊 | 授權種類 | 白話解釋（小學生也聽得懂） | 商用要遵守什麼 |
|---|---|---|---|
| **iOS App 與其餘程式** | **MIT 授權**（[LICENSE](https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/LICENSE)） | 就像免費送你一包樂高積木，你可以拼成新玩具拿去賣，也不用公開你的組法，只要盒子上寫一聲「積木來自原作者」就好。 | 可改寫、可閉源賣錢；但必須保留原作者 `Copyright (c) 2026 Henry Yuan` 的版權聲明與授權檔（見 [NOTICE](https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/NOTICE)）。 |
| **ESP32 韌體（含 AirPlay 接收程式）** | **GPL-3.0 授權**（[LICENSE-GPL.md](https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/hardware/hid_bridge/src/airplay/LICENSE-GPL.md)） | 像一本規定「如果你拿我的食譜去開店賣便當，你改良後的新食譜也要免費印出來給客人看，還不能把便當盒鎖死不讓客人自己加菜」的規則書。 | **可以賣錢**，但因為裡面的 `airplay/` 移植自開源專案 UxPlay（https://github.com/FDH2/UxPlay ），整顆編出來的韌體都受 GPL-3.0 管轄（https://www.gnu.org/licenses/gpl-3.0.html ）。你**必須公開整個 ESP32 韌體原始碼**，也不能鎖機禁止買家重刷韌體。 |

> [!WARNING]
> **市場競爭提醒**：原作者 Henry Yuan 本人也正在把這個專案商用化，品牌叫 **Manina AI**（https://manina.ai ），已經在推自家隨插即用硬體預購，App 也送 App Store 審核中。如果你想直接賣一模一樣的通用版，會直接跟原作者撞車；建議鎖定**特定行業場景**（例如臺灣在地工具、電商／客服自動流程、長輩語音代操作）做出差異。

---

### 關卡 2：蘋果 App 發佈管道與 AirPlay 協定風險

#### (1) 不能拿 TestFlight 或 Ad Hoc 當正式產品賣
之前交接文件裡的「TestFlight／Ad Hoc」只適合自己用或內部測試，**商用完全不合法**：

| 發佈管道 | 給誰用 | 能不能正式賣給客戶？ | 官方來源 |
|---|---|---|---|
| **TestFlight** | 測試員 | **不行**。每版 90 天到期，限 Beta 測試。 | https://developer.apple.com/testflight/ |
| **Ad Hoc** | 指定測試機 | **不行**。一年鎖死最多 100 台手機編號（UDID），不能對外販售。 | https://developer.apple.com/distribute/ |
| **企業版（Enterprise）** | 大公司內部員工 | **嚴禁賣給外部客戶**，抓到會直接封掉開發者帳號。 | https://developer.apple.com/programs/enterprise/ |
| **App Store 公開上架** | 一般大眾（B2C） | **可以**。必須通過蘋果審核，數位訂閱功能原則須走蘋果內購。 | https://developer.apple.com/app-store/review/guidelines/ |
| **客製化 App（Custom Apps）** | 指定企業客戶（B2B） | **可以**。透過 Apple Business Manager 私下發給簽約公司，一樣要過審核，但不在公開商店露出。 | https://developer.apple.com/business/custom-apps/ |

#### (2) 好消息：原專案已把「私有介面」拿掉了
舊交接檔擔心原專案呼叫了蘋果禁止的「私有介面（Private API，蘋果不准外人碰的隱藏按鈕）」`suspend` 會害上架被拒。
我們實查最新 `main` 分支的 [AppDeparture.swift](https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/ios/IPhoneAgent/App/AppDeparture.swift) 發現：**作者已經改用 ESP32 硬體模擬「上滑回桌面／Home 鍵／Cmd+H」取代 `suspend`**，並且在 [Fastfile](https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/ios/fastlane/Fastfile) 加上商店版 AI 同意彈窗，代表通過蘋果指南第 2.5.1 條（僅限公開介面，https://developer.apple.com/app-store/review/guidelines/#software-requirements ）的機會大增。

#### (3) 最大技術隱患：未授權的 AirPlay 接收與 iOS 更新斷線風險
- 這套專案「看螢幕」靠的是逆向工程寫出來的 AirPlay 接收程式（`fairplay.c`）。
- 依蘋果官方規範，商用 AirPlay 硬體接收器屬於 **MFi 認證計畫（Made for iPhone/iPad/iPod）** 管轄範圍（https://mfi.apple.com/ ）。未經 MFi 授權就大量賣硬體，除了有法務風險，**更現實的風險是：哪天蘋果更新 iOS 改了 AirPlay 加密，你賣出去的板子會一夜之間全部看不到畫面**。
- 相對安全的是「手」的部分：ESP32 當 **USB 滑鼠鍵盤（USB HID）** 或新版 `v0.2.7` 支援的 **藍牙滑鼠鍵盤（Bluetooth HID）**，這屬於國際通用標準，不需要 MFi；而且藍牙模式讓舊款 Lightning 接頭 iPhone 不用再買昂貴轉接頭（板子另接電源即可）。

---

### 關卡 3：在臺灣賣 ESP32 硬體，沒過 NCC 會被罰錢

ESP32-S3 內建 Wi-Fi 和藍牙，在臺灣法律裡叫「電信管制射頻器材」。

- **法源**：臺灣《電信管理法》第 65、66 條與 NCC《電信管制射頻器材審驗管理辦法》（https://www.ncc.gov.tw 、https://law.moj.gov.tw ）。
- **規定**：
  - 自己從國外買 1～2 塊回來研究自用可以，但**只要公開販賣、蝦皮上架或賣給客戶，就一定要有臺灣 NCC 認證字號**，並在外盒與賣場放法定警語。
  - **無證販賣罰鍰**：新臺幣 **1 萬元～20 萬元**，器材還可能被沒入。
- **現況查核**：原本交接文件選的 Seeed Studio XIAO ESP32-S3 官方有美國 FCC（`Z4T-XIAOESP32S3`）、歐盟 CE、日本 TELEC 認證（https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/ ），但**沒有標配能讓你掛自己品牌在臺灣直接轉賣的成品 NCC 認證**。
- **合法解法有兩種**：
  1. **只賣軟體／服務，不賣硬體**：教客戶自己去合法通路買有臺灣 NCC 字號的開發板，再到你的網頁一鍵燒錄韌體（零硬體法規成本）。
  2. **要賣自有品牌硬體盒**：改用已取得臺灣 NCC 認證的樂鑫原廠無線模組（如 ESP32-S3-WROOM 系列），請認證實驗室走臺灣 NCC 型式認證（成品認證費用約數萬至十數萬台幣起，依結構與是否沿用模組認證而定）。

---

### 關卡 4：Gemini API 商用條款、金鑰安全與最新成本

1. **商用一定要開付費方案（Paid Tier），嚴禁用免費版**：
   - 依 Google《Gemini API 附加服務條款》（https://ai.google.dev/gemini-api/terms ）：
     - **免費方案**會把用戶傳上去的手機畫面截圖拿去給 Google 改善產品與訓練模型（客戶隱私會外洩！），而且不適合正式商轉。
     - **付費方案**不會把資料拿去訓練模型；另外條款規定服務不能針對 18 歲以下未成年人，且正式營運不可用標示 `Preview` 的預覽模型。
2. **金鑰絕不能寫死在 App 裡**：
   - 任何賣給客人的 App，只要把 API 金鑰包進去，懂一點技術的人 5 分鐘就能把金鑰拆出來盜刷。
   - **解法二選一**：要嘛「架一支輕量後端伺服器（例如 Cloudflare Workers）代打 Gemini API 並做會員扣點」；要嘛走 **BYOK（客戶自帶金鑰）** 模式，讓客戶自己去申請金鑰貼進 App。
3. **2026 年底最新 Gemini 模型價格與踩坑提醒**（來源：https://ai.google.dev/gemini-api/docs/pricing ）：
   - 舊交接檔寫的 `gemini-2.5-flash`／`2.5-pro` **已棄用**（2026/12/1 起會自動轉導新版模型）。
   - 目前最新商用推薦組合（這個專案「每點擊一步都要送一張截圖」，圖片輸入最吃錢，所以建議**規劃用強模型、點擊用超便宜輕量模型**）：

| 角色 | 推薦模型代碼 | 付費版價格（每 100 萬 Token，美元） | 說明 |
|---|---|---|---|
| **規劃大腦（Planner）** | `gemini-3.8-flash` | 輸入 **\$0.75**／輸出 **\$3.75**（2026/12/31 前優惠；2027 起為 \$1.50／\$7.50） | 適合長步驟推理與規劃 |
| **點擊手腳（Actor）** | `gemini-3.5-flash-lite` | 輸入 **\$0.30**／輸出 **\$2.50** | 圖片輸入超便宜、速度快，最適合高頻點擊 |

> [!CAUTION]
> **實作地雷提醒**：Google 官方文件（https://ai.google.dev/gemini-api/docs/whats-new-gemini-3.6 ）註明 Gemini 3.6／3.8 與 3.5 Flash-Lite 要求**移除舊參數**（例如 `temperature`、`top_p`、`top_k`）。接下來實測時要檢查原專案 iOS App 送出去的請求有沒有偷帶 `temperature`，有的話要改掉才會通。

---

## 四、4 條可行商業模式比較表

| 路線 | 怎麼賣錢 | 優點 | 要扛的門檻／成本 | 適合誰 |
|---|---|---|---|---|
| **路線 1：B2B 企業自動化專案**（最推薦先試水溫） | 幫公司／工作室做手機自動測試、客服代操、流程自動化，收建置費＋月維護費 | 客單價高；可用 Apple Custom Apps 或電腦端控管避開消費級審核與包裝；客戶可自備硬體免 NCC 零售壓力 | 需要跑企業客戶業務、針對客戶 App 調教提示詞（Prompt） | 想最快收到第一筆商用收入 |
| **路線 2：B2C App Store 訂閱制（純軟體＋客自備板子）** | 上架 App Store 賣月費／點數包，客戶自己買板子＋網頁一鍵刷韌體 | 零硬體庫存、免跑臺灣 NCC 硬體認證、全球都能賣 | 要架雲端計費後端、過 App Store 審核＋蘋果抽成（15%～30%）、要處理 AirPlay 被 iOS 更新弄斷的售後 | 想做規模化軟體產品 |
| **路線 3：軟硬整合自有品牌盒子** | 賣「設計好外殼、預刷韌體的硬體盒」＋ App 訂閱 | 用戶體驗最好、插上去就能用、定價空間高 | 門檻最高：臺灣 NCC 認證費、模具／備貨成本、**GPL-3.0 韌體必須公開源碼**、AirPlay 無 MFi 風險最大 | 有硬體團隊與資金預算 |
| **路線 4：先跑低成本原型驗證（MVP）再決定** | 先照原本計畫用 1 塊板子＋Codemagic 編譯＋Gemini 付費 API 實測 2 週 | 花不到台幣 5,000 元就能測出真實速度、成功率跟每次任務花幾毛錢，不白花冤枉錢 | 還不算正式商用上架，屬於開賣前體檢 | 還沒實際跑過實機、想先看效果 |

---

## 五、小學生也聽得懂的名詞對照表

| 專有名詞（英文） | 小學生聽得懂的解釋 |
|---|---|
| **開源授權（Open Source License）** | 作者貼在免費程式碼上的「使用規則書」，寫明你能不能拿去賣錢、改完要不要公開。 |
| **GPL-3.0 授權（GNU General Public License v3.0）** | 一種「你用了我的免費食譜去開店，你改出來的新食譜也要免費公開給客人，還不能上鎖」的強力共享規定。 |
| **MIT 授權（MIT License）** | 非常寬鬆的規則書：只要留著原作者名字，你要改、要拿去賣錢、不公開自己的程式都行。 |
| **應用程式介面（API，Application Programming Interface）** | 軟體之間互相點餐的「窗口」，你把手機畫面從窗口遞給 Gemini，它再從窗口回傳「要點哪裡」。 |
| **私有介面（Private API）** | 蘋果藏在系統裡只給自己人按的「員工專用按鈕」，外面的 App 偷按就會被 App Store 趕出去。 |
| **人機介面裝置（HID，Human Interface Device）** | 電腦跟手機都認得的「標準滑鼠和鍵盤語言」，插上去不用裝驅動就能動。 |
| **MFi 認證（Made for iPhone/iPad/iPod）** | 蘋果發的「官方正版周邊貼紙」，做 AirPlay 接收器這類蘋果獨家功能硬體通常要有這張通行證。 |
| **NCC 認證（國家通訊傳播委員會型式認證）** | 臺灣政府發給 Wi-Fi／藍牙產品的「電波安全執照」，沒拿到這張執照不能在臺灣賣無線硬體。 |
| **Token（詞元／計費單位）** | AI 算錢的「字數單位」，連傳一張手機截圖都會換算成好幾百個 Token 來計費。 |
| **BYOK（Bring Your Own Key，自帶金鑰）** | 像去自助烤肉店「客人自己帶肉來烤」，你只收軟體費，AI 帳單客人自己跟 Google 結算。 |

---

## 六、參考來源總整理

1. 原專案主頁、架構、藍牙 HID 與授權說明：https://github.com/onehumanbeing/esp32-iphone-agent
2. 原專案 MIT 授權檔與歸屬要求：https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/LICENSE 、https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/NOTICE
3. 原專案 ESP32 AirPlay 模組 GPL-3.0 聲明：https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/hardware/hid_bridge/src/airplay/LICENSE-GPL.md
4. GNU GPL-3.0 官方全文：https://www.gnu.org/licenses/gpl-3.0.html
5. 原專案改用硬體手勢取代私有 API 的實作（`AppDeparture.swift`）與商店打包檢查（`Fastfile`）：https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/ios/IPhoneAgent/App/AppDeparture.swift 、https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/ios/fastlane/Fastfile
6. 蘋果 App Store 審核指南（含 2.5.1 公開 API 與 3.1.1 內購規定）：https://developer.apple.com/app-store/review/guidelines/
7. 蘋果 App 發佈方式（TestFlight／Ad Hoc／Enterprise／Custom Apps）：https://developer.apple.com/distribute/ 、https://developer.apple.com/testflight/ 、https://developer.apple.com/programs/enterprise/ 、https://developer.apple.com/business/custom-apps/
8. 蘋果 MFi 硬體授權計畫：https://mfi.apple.com/
9. GitHub Models 停用公告：https://docs.github.com/en/github-models
10. Google Gemini API 相容 OpenAI 端點、服務條款、定價與 3.6/3.8 參數異動：https://ai.google.dev/gemini-api/docs/openai 、https://ai.google.dev/gemini-api/terms 、https://ai.google.dev/gemini-api/docs/pricing 、https://ai.google.dev/gemini-api/docs/whats-new-gemini-3.6
11. Seeed Studio XIAO ESP32-S3 硬體規格與認證文件：https://wiki.seeedstudio.com/xiao_esp32s3_getting_started/
12. 臺灣 NCC 電信管制射頻器材與《電信管理法》法規查詢：https://www.ncc.gov.tw 、https://law.moj.gov.tw
