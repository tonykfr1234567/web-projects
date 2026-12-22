# 樂鑫 ESP32-S3-BOX-3B × Seeed XIAO ESP32S3 × Gemini 三核 iPhone Agent 實機情境模擬與 A/B 優化壓測報告

> **執行角色**：實機情境模擬與 A/B 優化壓測工程師（`sim-benchmarker`）  
> **測試時間與環境**：`2026-11-24 09:15:08`｜`Python 3.13.5`｜`Windows-11-10.0.26300-SP0`｜`google-genai 3.6.1`｜`FastAPI 0.165.0`｜`uvicorn 0.54.0`｜`ffmpeg / ffprobe 6.0`｜`Pillow 13.0.0`  
> **邊界與零污染聲明**：本壓測全程嚴格唯讀原專案目錄 `%USERPROFILE%\.gemini\antigravity\scratch\esp32-box3-iphone-agent\`（原 23 個正式檔案皆零更動，既有 7/7 單元測試全綠）。所有模擬腳本、優化原型（Shadow Prototype）、自樂鑫官方 `ui_font_KaiTiCN20.c` 解析之真實 6,911 字碼表與實測輸出均獨立存放於 `scratch\review_sim\`；本報告每一筆數字皆 100% 來自實際執行最新一輪壓測寫入 `benchmark_results.json` 的真實輸出（總耗時 **52.61 秒**），零寫死假數據。

---

## 一、一句話總結與實測體檢亮點

在維持使用者選定的 **Option D（原版雙板架構控制免越獄 iPhone，暫不動正式主程式）** 前提下，我們結合程式碼健檢（`01_code_audit.md`）與硬體協定健檢（`02_hw_protocol_audit.md`）的所有發現，建立六大場景、超過 25 組可一鍵重跑的 **Baseline（原專案現狀）vs Optimized（優化原型）A/B 真實壓測**。

實測直接證實：**現在的原型在無硬體單元測試（7/7）看似綠燈，但一插上實機或打開網頁操作會立刻踩中 7 個 P0 必爆地雷**（包含壓測期間額外在原專案實機抓出的 **FastAPI 0.165 + `from __future__ import annotations` 區域 `BaseModel` 導致 6 支網頁 POST API 全爆 HTTP 422**！），同時我們也以樂鑫原廠 `ui_font_KaiTiCN20.c` 真實 6,911 字形表如實揭露原廠螢幕字體的繁體缺字邊界。透過純軟體優化原型逐項修補後，實測結果如下：

| 核心維度 | 代表測試項目 | Baseline（現狀實測） | Optimized（優化原型實測） | 量化改善幅度 | 導入優先級 |
|---|---|---:|---:|---|---|
| **網頁控制面板 POST** | 實測 `app/main.py` 4 支核心 POST（區域 `BaseModel` + PEP 563） | **4/4 全爆 `422`**（驗證金鑰／切模式／看圖／放行全癱瘓） | **4/4 全過 `200`**（將 6 個 Model 移至模組頂層） | **0% → 100%**（解除新發現 P0 必爆） | **P0 必改** |
| **BOX-3B 協定相容** | 樂鑫 `OpenAI.c` 五項協定（含 `usage.total_tokens`） | **40.0%**（2/5，`/v1/chat/completions` 必回 NULL） | **100.0%**（5/5 全過＋守住 `Content-Length`） | **+60.0 個百分點**（解除必爆） | **P0 必改** |
| **BOX-3B 首次配網** | `esp_tinyuf2` 512B 截斷讀 `box3_config_example.ini` | **0/4 鍵**（1,083B 全被中文註解擠爆） | **4/4 鍵**（128B，餘裕 384B） | **0% → 100%**（解除必爆） | **P0 必改** |
| **Gemini Live 通話** | 多輪對話＋並行背景控手機（`receive()` 單輪退出） | **1/5 輪**、背景任務被砍死、後續 **100% 丟包** | **5/5 輪**、背景任務 **100% 完成**、**0% 丟包** | **0% → 100%**（解除必爆） | **P0 必改** |
| **BOX-3B 語音轉文字** | 真實 `google-genai 3.6.1` 驗 `[types.File]` vs Inline | **0% 通過**（65 條驗錯）、**964.51 ms**（白傳刪檔） | **100% 通過**、**235.89 ms**（共用 Client＋0 上傳） | 耗時減少 **75.54%**（省 728.62 ms） | **P0 必改** |
| **併發操控與急停** | 雙語音指令同時控同一支 iPhone＋緊急停止 | **2 併發亂點**（`A,B,A,B,A,B`）、急停遭覆蓋失效 | **1 單軌互斥**（`A,A,A`）、急停 **100% 生效** | 消除交錯亂點與急停失效 | **P0 必改** |
| **區網資安防護** | `0.0.0.0` 無授權打 `/v1/chat/completions` | **200 OK**（可直接盜刷伺服器付費 Key） | **401 OpenAI 標準錯誤**（須帶 `BOX3_SHARED_SECRET`） | 盜刷漏洞 **100% 封堵** | **P0 必改** |
| **安全閘門防誤刷** | 20 句臺灣口語（含「好了嗎？」「不要確認」「別放行」） | 誤放行 **14/16（87.5%）**、總準確率 **20.0%** | 誤放行 **0/16（0.0%）**、總準確率 **100.0%** | **誤放行率 87.5% → 0.0%** | **P1 優先** |
| **BOX-3B 播音穩定** | MP3 規格（200 字 22k/64k/ID3 vs 75 字 24k/48k/純 `FF F3`） | **281.88 KB**、PSRAM 峰值 563.76 KB、UAF 34.58s | **79.45 KB**、PSRAM 峰值 158.90 KB、UAF 12.06s | 體積／記憶體降 **71.81%**、UAF 縮 **65.12%** | **P1 優先** |
| **BOX-3B 螢幕字體** | 真實 `KaiTiCN20` 6,911 字表分層驗 20 句繁中回覆 | 符號缺 **31.75%**（60 個）＋繁體漢字缺 **37.23%**（105 字） | **符號缺字 0.0%**（0 個、無吞字）；原廠 GB2312 漢字仍缺 **36.84%** | **符號破字歸零**，並如實揭露不改韌體之繁中硬限 | **P1 優先** |
| **API 故障恢復力** | 40 輪壓測（429／503／Timeout／Markdown JSON／升級 403） | 成功率 **17.5%**（7/40）、**10 次未捕獲崩潰** | 成功率 **100.0%**（40/40）、**0 次崩潰** | **+82.5 個百分點**且總耗時更短 | **P1 優先** |
| **事件迴圈流暢度** | 17 併發請求 Event-Loop Stall ＋ 10 次重複縮圖 | 最大卡頓 **314.41 ms**；10 次縮圖 **715.08 ms** | 最大卡頓 **120.09 ms**；10 次縮圖 **66.48 ms** | 卡頓降 **61.80%**、縮圖快 **90.70%** | **P1 優先** |
| **MJPEG 串流韌性** | 512KB 未讀 `stderr`／EXIF 縮圖截斷／5MB 缺 EOI／EOF 斷線 | 死鎖、破圖（97KB→3.4KB）、5MB OOM、斷線即死 | **0 死鎖**、完整無損、穩壓 1MB、自動重連、SOF 快 **14.6x** | 全面消除卡死／破圖／記憶體洩漏 | **P1 優先** |
| **Live 畫面省 Token** | 60 秒互動（50 幀，靜止含微噪＋動態捲動） | 推 **50 幀**、**3,020.14 KB**、**12,900 Tokens** | 推 **11 幀**、**604.30 KB**、**2,838 Tokens**（變化召回 100%） | 省 **78.0% Token**、省 **79.99% 頻寬** | **P2 優化** |
| **視覺定位與省費** | 真實 `capture_for_vision(540px)`＋早停＋單步升級回落 | 原圖 177.33 KB/2,064 Tokens；連停 18 步；鎖死旗艦 10 次 | **37.38 KB/516 Tokens**；座標誤差 **0.0 px**；早停 4 步；旗艦 1 次 | 省 **75% 視覺 Token**、省 **90% 旗艦呼叫** | **P2 優化** |
| **XIAO 速度與中文** | 兩版 Agent 真實跑 10 步 `--aim` ＋ 30 組大千注音輸入 | 10/10 步 `--aim`（推估 25.5s）；中文輸入 **0/30（0%）** | **1/10 步 `--aim`（推估 5.7s）**；注音直譯 **30/30（100%）** | 省 **77.6% 操作耗時**、突破中文輸入死鎖 | **P2 優化** |
| **前端麥克風音質** | 48kHz / 44.1kHz 降採樣至 16kHz 抗混疊 DFT 實測 | 48k SNR **0.00 dB**；44.1k SNR **0.69 dB** | 48k SNR **57.79 dB**；44.1k SNR **56.56 dB** | 混疊雜訊抑制 **+55.87～+57.79 dB** | **P2 優化** |

---

## 二、一鍵重跑方式與模擬套件清單

所有模擬程式均置於 `%USERPROFILE%\.gemini\antigravity\brain\<SESSION_ID>\scratch\review_sim\`，僅使用專案現有虛擬環境 `.venv` 內建套件與系統 `ffmpeg` / `ffprobe`，無須額外安裝任何套件：

| 檔案 | 用途說明 |
|---|---|
| `RUN_SIM_BENCHMARKS.bat` | 一鍵執行全套六大場景模擬與 A/B 基準壓測（呼叫 `.venv` Python `-u`） |
| `run_benchmarks.py` | 主控壓測入口：執行核心實機場景 1～4 並串跑場景 5、6，產出 `benchmark_results.json` |
| `sim_common.py` | 擬真語音 WAV、1179×2556 高細節 iPhone 畫面生成器、`ffprobe` 剖析器、Event-Loop Stall 探針、本機真實 `uvicorn` HTTP/1.1 伺服器 |
| `optimized_prototypes.py` | 完整優化原型（Shadow Prototype）：無 ID3/Xing 非同步 MP3、Client 複用、非阻塞 Bridge（含 `capture_for_vision` 原圖解耦與脫敏 `join_wifi`）、防誤放行語音安全閘門、補齊 `usage.total_tokens` 之 `OptimizedBox3Gateway`、具單軌鎖／停滯早停／單步升級回落／`x:null` 防呆／自適應 `--aim`／重試之 `OptimizedVisionAgent`、安全 MJPEG 解析器、雙層畫面去重器、自動續傳 Live Bridge |
| `sim_code_audit_cases.py` | 對應 `01_code_audit.md` `SIM-01`～`SIM-10` 專項重現與對比腳本（含新抓出的 FastAPI 422 實測） |
| `sim_hw_protocol_cases.py` | 對應 `02_hw_protocol_audit.md` `SIM-HW-1`～`SIM-HW-7` 硬體協定仿真與對比腳本 |
| `kaiti_cn20_codepoints.json` | 自樂鑫官方 `ui_font_KaiTiCN20.c` 解析的真實 6,911 個 Unicode 碼點對照表 |
| `benchmark_results.json` | 本次真實執行的完整結構化數據檔（2,100+ 行，供獨立驗收與複測比對） |

一鍵重跑指令：
```powershell
& "%USERPROFILE%\.gemini\antigravity\scratch\esp32-box3-iphone-agent\.venv\Scripts\python.exe" -u "%USERPROFILE%\.gemini\antigravity\brain\<SESSION_ID>\scratch\review_sim\run_benchmarks.py"
```

---

## 三、分場景實測數據與深度分析

### 場景 1：ESP32-S3-BOX-3B 完整三段式語音管線、MP3 實體規格與事件迴圈阻塞實測

#### 1A. 真實 HTTP/1.1 三輪端到端管線對比（`/v1//audio/transcriptions` → `/v1/chat/completions` → `/v1/audio/speech`）
啟動真實本機 `uvicorn` HTTP/1.1 伺服器跑原專案 `create_app()`（Baseline）與優化影子中樞（Optimized，含 `usage.total_tokens` 補齊），連續執行 3 輪 BOX-3 語音對話：

| 指標（3 輪實測平均） | Baseline（原專案） | Optimized（連線池複用＋Inline STT＋輕量 MP3） | 改善幅度 |
|---|---:|---:|---|
| 語音轉文字（STT）平均耗時 | 509.69 ms | **258.47 ms** | **快 49.29%** |
| 對話路由＋截圖（Chat）平均耗時 | 396.13 ms | **316.12 ms** | **快 20.20%** |
| 語音合成＋轉檔（TTS+MP3）平均耗時 | 477.95 ms | **448.06 ms** | **快 6.25%** |
| **單輪端到端總耗時（E2E）** | **1,383.86 ms** | **1,022.69 ms** | **快 26.10%（省 361.17 ms）** |
| 3 輪累計新建 `genai.Client` 次數 | 9 次（每步重建無連線複用） | **1 次**（完全複用連線池） | **減少 88.9%** |
| 3 輪累計 Files API 上傳／刪除次數 | 3 次上傳＋3 次刪除 | **0 次上傳／0 次刪除** | **減少 100%** |
| HTTP 標頭 `Content-Length`（HW-16 護欄） | 有（`32,644`，無 Chunked） | **有（`16,416`，無 Chunked）** | 100% 守住原廠韌體護欄 |
| 4 秒回覆 MP3 體積（`ffprobe` 實測） | 31.88 KB（22050Hz / 64k / 含 44B ID3v2） | **16.03 KB**（16000Hz / 32k / 0B ID3） | **縮小 49.71%** |

> **關鍵提醒（HW-16 硬體護欄）**：本機 pipe 串流 `stream_wav_to_mp3_ttfb_async` 雖可把 5 秒／12 秒轉檔首字節時間（TTFB）壓低 32.67%～45.63%（12 秒音檔 TTFB 僅 69.74 ms），但**依據 `02_hw_protocol_audit.md` 查證樂鑫 `espressif/openai v1.0.0–1.0.1` 原始碼，對原廠 `chatgpt_demo` 韌體嚴禁把 HTTP 端點改為 `Transfer-Encoding: chunked`**！因此必須維持 `Response(content=mp3_bytes)` 回傳精確 `Content-Length`，並以去 ID3/Xing、縮短字數與固定提示語 LRU 快取來壓低延遲與體積。

#### 1B. `ffmpeg` 轉碼與 `ffprobe` 實體規格矩陣（含 HW-05 200 字 vs 75 字 UAF 風控實測）

| 測試配置（皆為 Mono 單聲道） | 音長（秒） | 取樣率 / 位元率 | 開頭前 4 位元組 | ID3v2 / Xing 標頭 | 檔案大小 | 雙份 PSRAM 峰值 | 超過 1.5s UAF 曝露 | 轉碼耗時 |
|---|---:|---|---|---|---|---:|---:|---:|
| **Baseline 原專案**（200 字長回覆） | 36.075 s | 22050 Hz / 64k | `49 44 33 04` | **有 44B ID3v2.4** | **281.88 KB** | **563.76 KB** | **34.58 秒** | 185.02 ms |
| **推薦優化（HW-05）**（75 字精簡回覆） | 13.560 s | **24000 Hz / 48k** | **`FF F3 64 C4`** | **0 B（全移除）** | **79.45 KB**（-71.81%） | **158.90 KB** | **12.06 秒**（-65.12%） | **128.24 ms** |
| 基準矩陣（5 秒語音）：原版 22k/64k | 5.068 s | 22050 Hz / 64k | ID3v2.4 | 44 B | 39.63 KB | 79.26 KB | 3.57 秒 | 107.69 ms |
| 基準矩陣（5 秒語音）：優化 22k/48k 無標頭 | 5.068 s | 22050 Hz / 48k | 純 MPEG Sync | 0 B | 29.69 KB（-25.08%） | 59.38 KB | 3.57 秒 | 117.55 ms |
| 基準矩陣（5 秒語音）：超輕量 16k/32k 無標頭 | 5.076 s | 16000 Hz / 32k | 純 MPEG Sync | 0 B | 19.83 KB（-49.97%） | 39.66 KB | 3.58 秒 | 102.63 ms |

#### 1C. 同事件迴圈併發卡頓（Event-Loop Stall）與縮圖快取實測（對應 H-02）
載入高解析度 `1179×2556` iPhone 15 Pro 截圖，開啟 5ms 事件迴圈心跳探針，併發執行 17 個請求（8 次 `/api/iphone/frame.jpg` ＋ 3 次大圖 `/api/iphone/upload-mock` ＋ 4 次 `/api/status` ＋ 2 次 `/v1/audio/speech`）：

| 指標 | Baseline（原專案同步 PIL/Socket） | Optimized（`to_thread`＋快取＋非同步 ffmpeg） | 改善幅度 |
|---|---:|---:|---|
| 17 個併發請求總牆鐘時間（Wall Time） | 514.08 ms | **330.25 ms** | **快 35.76%** |
| **Event Loop 最大單次阻塞（Max Stall）** | **314.41 ms** | **120.09 ms** | **下降 61.80%** |
| Event Loop 平均排程延遲 | 39.35 ms | **17.87 ms** | **下降 54.59%** |
| 連續 10 次抓 1179×2556 截圖縮至 540px | 715.08 ms | **66.48 ms**（`(sha256, max_width)` 快取） | **節省 90.70%** |

---

### 場景 2：長任務防逾時、併發指令競爭與安全閘門語音誤放行實測

#### 2A. 長時間任務（6.5 秒）背景轉移實測
| 配置 | 模擬任務長度 | `/v1/chat/completions` 回應時間 | 自動轉背景 | 背景最終完成 | 加上 STT/TTS（~3s）體感 |
|---|---:|---:|---|---|---|
| Baseline（`inline_wait_sec=6.0`） | 6.5 s | 6,071.8 ms | 是 | 是（6,575.4 ms） | 總約 ~9.1s（偏慢） |
| Optimized（`inline_wait_sec=4.0`） | 6.5 s | **4,021.7 ms** | 是 | 是（6,520.8 ms） | **總約 ~7.0s（提早 2 秒開口安撫）** |

#### 2B. 重複／併發語音指令搶控同一支 iPhone 實測（對應 C-04）
| 觀測指標 | Baseline（原專案無 Lock） | Optimized（`asyncio.Lock`＋獨立 `cancel_event`） |
|---|---|---|
| 同時操作同一支 iPhone 的最大併發數 | **2（嚴重衝突）** | **1（嚴格單軌互斥）** |
| 實體 iPhone 實際收到的點擊來源順序 | **`["A", "B", "A", "B", "A", "B"]`（完全交錯亂點！）** | **`["A", "A", "A"]`（任務 B 回 `busy_rejected`）** |
| 執行中途 `is_running` 狀態遭提早覆寫為 `False` | **是（`True`，導致停止口令失效）** | **否（`False`，狀態 100% 精準）** |
| `request_stop()` 緊急停止遭任務 B 覆蓋失效 | **是（任務 A 照樣 `completed` 未停止！）** | **否（任務 A 100% 立即 `cancelled`）** |

#### 2C. 語音安全閘門「致命誤放行」實測（20 組真實臺灣口語，對應 H-01）
在背景任務正停於 **「點擊 Apple Pay 確認付款 NT$ 3,490」** 待確認時，實測對 BOX-3B 講出 20 句日常口語：

| 指標 | Baseline（原專案 `box3_openai_compat.py:217`） | Optimized（拒絕優先＋查詢排除＋明確口令白名單） |
|---|---:|---:|
| 非放行語句（16 句）中的**致命誤放行次數** | **14 / 16（誤放行率 87.5%！）** | **0 / 16（誤放行率 0.0%）** |
| 全部 20 句綜合準確率 | **20.0%（4 / 20）** | **100.0%（20 / 20）** |

- **Baseline 誤放行清單**：問進度的 `「好了嗎？」`、`「做好了沒？」`，喊拒絕的 `「不好，快取消！」`、`「好，不要付款」`、`「好可怕快停下來」`、`「不要確認」`、`「不同意」`、`「不要執行」`、`「取消確認」`、`「別放行！」`、`「好像不對先停一下」`，以及英文 `「not ok, cancel」`、`「no, don't approve」`、`「cancel, look」`（命中 `"ok"`），**全部誤判為同意放行付款**！
- **高風險關鍵字偵測（15 組決策，對應 M-02）**：Baseline 準確率 **53.33%**（5 假陽性含舊通知殘留與 `"preset"` 誤中 `"reset"`、2 漏攔「送出訂單」「Buy Now」）→ Optimized **100.0%（0 誤報、0 漏攔）**。
- **確認逾時自動攔截**：設 `timeout=0.15s` 實測於 **159.67 ms** 自動轉 `safety_rejected`，0 危險執行、佇列全清。

---

### 場景 3：iPhone 畫面串流矩陣、靜止去重、MJPEG 韌性、座標解耦與非 ASCII 防護

#### 3A. 解析度 × JPEG 品質實測矩陣（母本：iPhone 15 Pro `1179×2556` 高細節畫面）
| 解析度（寬×高） | JPEG 品質 | 檔案大小（KB） | Base64 大小（KB） | 縮圖＋編碼（ms） | 估算視覺 Tokens | 頻寬節省（vs 原圖 Q85） | Token 節省（vs 原圖） |
|---|---:|---:|---:|---:|---:|---:|---:|
| `1179×2556`（原圖 Baseline） | 85 | 177.33 KB | 236.43 KB | 8.89 ms | 2,064 | 0.00% | 0.0% |
| `720×1561` | 78 | 69.08 KB | 92.10 KB | 25.05 ms | 774 | 61.05% | 62.5% |
| **`540×1171`（推薦高速點擊甜蜜點）** | **65** | **37.38 KB** | **49.85 KB** | **20.87 ms** | **516** | **78.92%** | **75.0%** |
| `480×1041` | 65 | 31.20 KB | 41.60 KB | 18.54 ms | 516 | 82.41% | 75.0% |
| `360×780` | 65 | 19.95 KB | 26.60 KB | 12.83 ms | 516 | 88.75% | 75.0% |

#### 3B. 60 秒 Live 畫面推送去重實測（50 幀 @ 1.2s，對應 H-05）
| 指標 | Baseline（無去重全推） | Optimized（SHA-256 + 32×32 MAD<1.8 + 15s 心跳） | 節省幅度 |
|---|---:|---:|---|
| 60 秒送出幀數 | 50 幀 | **11 幀**（首次 1 ＋ 變動 9 ＋ 保活心跳 1；跳過 39 幀） | **省 78.00%** |
| 60 秒總上傳影像量 | 3,020.14 KB | **604.30 KB** | **省 79.99%** |
| 60 秒估算 Live Vision Tokens | 12,900 Tokens | **2,838 Tokens** | **省 78.00%** |
| 真實畫面變動召回率（Recall） | 100.0% | **100.0%（零漏抓）** | 平均僅耗 **4.251 ms/幀** |

#### 3C. MJPEG 解析器壓測（對應 H-03 / HW-10）
- **EXIF 內嵌縮圖截斷 Bug**：`97,604 B` 合法含 APP1/EXIF 縮圖 JPEG，Baseline 攔腰截斷為 **`3,399 B` 破圖**；`SafeMJPEGParser` **100% 完整還原**。
- **缺 EOI 5MB 壞流防 OOM**：Baseline 緩衝膨脹至 **5.0 MB**；`SafeMJPEGParser` 穩壓 **1.0 MB**（丟棄 2 筆超限壞幀）。
- **200 幀寬高解析速度**：Baseline `PIL.Image.open` 5.79 ms → Optimized SOF 零解碼 **0.40 ms（加速 14.6 倍）**。
- **512KB 未讀 `stderr=PIPE` 子行程死鎖（SIM-07）**：Baseline **100% 真實觸發死鎖**（1500ms 逾時、只收 2/6 幀、未讀 `StreamReader` 累積 140,208 B）；Optimized 獨立協程排空 520,192 B、**0 死鎖、6/6 幀全收（79.54 ms 乾淨退出）**。
- **EOF 異常斷線自動重連**：Baseline 永久死亡 → Optimized 3 輪自動拉起恢復（318.35 ms），5 類 `esp32agent` 異常 100% 精準分類。

#### 3D. 多型號 iPhone 真實縮圖與座標解耦驗證（對應 HW-09）
對三款 iPhone 皆產生對應解析度真實 JPEG、上傳進 `NonBlockingIPhoneBridge` 並**真實呼叫 `capture_for_vision(model_max_width=540, quality=65)`** 產出縮圖與 `orig_width/orig_height`，實算目標按鈕 `(780, 840)` 之歐氏偏移：

| iPhone 型號 | 原圖解析度 | 實際縮圖尺寸（大小） | 若誤用縮圖解析度算座標（偏移距離！） | 由 `ext_frame.orig_width/orig_height` 換算（實算偏移） |
|---|---|---|---|---|
| iPhone SE (3rd gen) | `750×1334` | `540×960`（49.21 KB） | `(421, 806)` → **偏移 355.1 px** | **`(585, 1121)`（實算偏移 0.0 px）** |
| iPhone 15 Pro | `1179×2556` | `540×1170`（54.19 KB） | `(421, 983)` → **偏移 1,266.5 px** | **`(920, 2147)`（實算偏移 0.0 px）** |
| iPhone 16 Pro Max | `1320×2868` | `540×1173`（55.32 KB） | `(421, 985)` → **偏移 1,548.8 px** | **`(1030, 2409)`（實算偏移 0.0 px）** |

---

### 場景 4：Gemini Live 音訊分包、單輪斷線／`GoAway` 重連與 40 輪 API 故障注入壓測

1. **Gemini Live 單輪斷線（SIM-02：C-01 / C-03 / HW-02）**：比照本機 `google-genai 3.6.1` `AsyncSession.receive()` 行為（收到 `turn_complete=True` 即退出），Baseline 僅完成 **1/5 輪**、背景 `control_iphone` 任務被 `CancelledError` **當場砍死**、第 2～5 輪輸入 **100.0% 丟包（0/4）**；Optimized 雙層迴圈 **5/5 輪全過**、背景任務 **100% 存活完成**、**0.0% 丟包**。同時實證 `FunctionResponse.scheduling` 頂層由 `None` 修為 `"INTERRUPT"`，工具例外亦閉環回送 `1` 筆錯誤 `FunctionResponse`。
2. **`GoAway` 輪換＋網路瞬斷重連（H-06 / HW-06）**：Baseline 存了 `h-001` 卻無重連迴圈（`reconnect_count=0`，斷線後音訊 `0` 送達）；Optimized 攜帶 `None → h-001 → h-002` 無縫完成 2 次重連（3 次連線），斷線空窗期音訊與背景工具結果 **100% 補送成功**。
3. **16kHz PCM 分包負載（10 秒語音）**：`20ms (640B)` 50 pkt/s (CPU 0.623 ms)、`40ms (1280B)` 25 pkt/s (CPU 0.305 ms，**推薦搭配 `AudioWorkletNode`**)、`85.3ms (ScriptProcessor)` 11.8 pkt/s (0.197 ms)、`100ms (3200B)` 10 pkt/s (0.078 ms)。
4. **40 輪 API 故障注入壓測（固定種子 `20261124`，對應 H-04 / H-07）**：
   - **Baseline**：成功率僅 **17.5%（7/40）**，含 **10 次未捕獲崩潰（10/10 升級旗艦遇 403 必炸）**、23 次模型錯誤中斷與 6 次 Markdown JSON 解析失敗（總耗時 2,595.35 ms）。
   - **Optimized**：成功率 **100.0%（40/40，0 崩潰、0 中斷、0 JSON 失敗）**，總耗時 **1,885.29 ms**。
5. **真實執行 `OptimizedVisionAgent` 驗證早停、單步升級回落與 `x:null` 防呆（SIM-06：M-01 / H-07）**：
   - **連續停滯早停**：Baseline 跑滿 **18 步（18 次 API、16 次最貴旗艦）** → 真實執行 `OptimizedVisionAgent(max_consecutive_stalls=4)` 跑 **4 步** 即自動止損（`stopped_reason="stalled_early_stop"`，**省 77.78% API 呼叫**）。
   - **單步升級回落 Fast（非鎖死最貴旗艦）**：相同 6 步畫面推進劇本下，Baseline 真實模型軌跡共叫 **10 次 `gemini-4-argon`**；真實執行 `OptimizedVisionAgent` 模型軌跡為 `[flash, argon, flash, flash, flash, flash, flash]`，僅叫 **1 次 `gemini-4-argon`（省 90.0% 旗艦呼叫）**！
   - **`x: null` 座標防呆**：實際餵入 `{"action":"tap","x":None,"y":500}` 給兩版 Agent，Baseline 直接炸 **`TypeError`**；Optimized 安全攔截（`optimized_guarded_count=1`）並於下一步順利完成任務。

---

### 場景 5：程式碼健檢專項實測（`SIM-01`～`SIM-10` 含新發現 FastAPI 422 核彈）

1. **【本輪實測新挖出的 P0 必爆缺陷】原專案 `app/main.py` 區域 `BaseModel` 搭配 PEP 563 導致 6 支網頁 POST API 全爆 HTTP 422**：
   - `app/main.py:3` 啟用了 `from __future__ import annotations`，卻將 `VerifyKeyRequest`（L93）、`ModeReq`（L158）、`WifiJoinReq`（L178）、`InspectReq`（L188）、`RunTaskReq`（L202）、`ConfirmReq`（L221）6 個 Pydantic Model 定義在 `create_app()` **函式內部**。
   - 在專案 `.venv`（Python 3.13.5 + FastAPI 0.165.0）實測送 JSON Body 至 `/api/verify-key`、`/api/iphone/mode`、`/api/agent/inspect`、`/api/confirm/abc123`，原專案 **4/4 全部回傳 HTTP `422 Unprocessable Entity`**（`{"detail":[{"type":"missing","loc":["query","req"],...}]}`），意即目前控制面板上「測試金鑰、切換實機模式、看圖回答、手動放行確認」四顆核心按鈕在實機網頁按下會全數失敗！
   - Optimized 將 6 個 Model 移至模組頂層後，**4/4 全部 200 正常解析 JSON Body**！
2. **真實 `google-genai 3.6.1` STT 契約＋Client 複用＋TTS LRU 快取（SIM-01：C-02 / H-04 / M-05）**：
   - Baseline 傳 `input=[types.File(...)]` 必炸 **`65` 條 `ValidationError`** 並被靜默吞掉，白耗 1 次暫存檔＋1 次 upload＋1 次 delete 耗時 **964.51 ms**；Optimized 以預建共用 `genai.Client` 實際跑 Base64 編碼＋真實 SDK `interactions.create(input=[{"type":"audio","data":...}])` 搭配 220ms `MockTransport`，100% 通過驗證且耗時驟降至 **235.89 ms（快 75.54%、省 728.62 ms）**。
   - 實證原專案 `genai.Client()` 預設 `timeout=None`、`retry_options=None`；Optimized 透過 `HttpOptions` 生效 `30000 ms` 逾時與 `attempts=3`。
   - 固定安全提示語 LRU 快取（5 次合成）：Baseline 總耗時 **1,853.26 ms** → Optimized **373.49 ms（省 79.85%，快取命中平均 `0.0023 ms`）**。
3. **安全與資安滲透矩陣（SIM-08：C-05 / H-08 / H-09 / M-03 / M-05）**：
   - 無授權打 `/v1/chat/completions`：Baseline **200（可盜刷付費 Key）** → Optimized 回頂層 OpenAI 標準錯誤 **401**（帶密鑰回 200＋含 `usage`）。
   - 損毀壞圖（500→400）、11MB 超大檔（500→413）、畸形 JSON 與錯誤型別（500→400）。
   - 直接執行原專案 `api_verify_key` 函式本體（導向暫存 `.env`）實證無效 Key **會直接蓋壞原本有效的 `.env`** 且回應 JSON **明文洩漏 `AIza...` Key**；Optimized 真實 HTTP `POST /api/verify-key` 回 200 且 **原 `.env` 完整保留、0 金鑰洩漏**。
   - 真實呼叫 `IPhoneBridge.join_wifi()` vs `NonBlockingIPhoneBridge.join_wifi()` 觸發 `TimeoutExpired`：Baseline 回傳訊息明文外洩 Wi-Fi 密碼 → Optimized 真實輸出 `指令逾時（>30.0s）：esp32agent net join Home_2.4G ***`（0 洩漏）。
4. **前端音訊抗混疊 DFT 與 XSS／UI 健檢（SIM-09：H-10 / M-06 / HW-15）**：
   - **48kHz → 16kHz**：Baseline 逐點跳採樣 6kHz 混疊雜訊 `-6.02 dB`（**SNR = `0.00 dB`**）→ 31-tap Hamming Sinc 低通濾波壓至 `-63.82 dB`（**SNR = `57.79 dB`，+57.79 dB**）。
   - **44.1kHz → 16kHz（藍牙耳機）**：Baseline **SNR = `0.69 dB`** → Optimized **SNR = `56.56 dB`（+55.87 dB）**；Live 工具掛死逾時於 **157.21 ms** 精準回收。
   - 確認 `index.html` 存有 `innerHTML` XSS 注入點與 `refreshStatus()` 抹掉模型延遲（`renderModels(data.models, null)`）問題。
5. **Windows 批次腳本與 `/api/status` 單飛去重（SIM-10：H-11 / M-04）**：
   - 真實 `cmd.exe` 測 `INSTALL.bat:3, 24` 遇含空白＋括號＋`!` 路徑：Baseline `exit 1 / NOT_FOUND` → Optimized `exit 0 / FOUND_OK`；確認 `START.bat:13` 寫死 `--port 8765`。
   - 10 併發 `/api/status`：Baseline 啟動 **10 次**外部子行程（570.58 ms）→ Optimized 單飛＋快取僅啟動 **1 次**（201.24 ms，**減少 90.0%**）。

---

### 場景 6：樂鑫 BOX-3B、Seeed XIAO 與臺灣實務環境硬體協定實測（`SIM-HW-1`～`SIM-HW-7`）

1. **樂鑫 `OpenAI.c` 嚴格仿真器（SIM-HW-1：HW-01 / HW-08 / HW-16）**：Baseline 僅通過 **2/5（40.0%）**（`/v1/chat/completions` 漏 `usage.total_tokens` 必回 NULL、`/v1chat/completions` 必 404、401 回 `{"detail":...}` 誤診 `invalid url`）；Optimized **5/5（100.0%）全過**且完整守住 `Content-Length` 與忽略 `language="en"` 護欄。
2. **`esp_tinyuf2` 512 位元組截斷實測（SIM-HW-5：HW-04）**：原專案 `box3_config_example.ini`（**1,083 bytes**）截斷後有效鍵 **0/4**；Optimized 精簡檔（**128 bytes**，餘裕 384 bytes）解析出 **4/4** 完整鍵。
3. **BOX-3B 螢幕 `KaiTiCN20` 真實 6,911 字形表分層實測（SIM-HW-2：HW-11 — 誠實揭露原廠字體物理上限！）**：
   - 經實際解析樂鑫官方 `ui_font_KaiTiCN20.c`，證實該字體**實際僅收錄 6,911 個字形（GB2312 簡體漢字子集）**，不但缺 `「」『』`、右雙引號 `”`（`U+201D`）、`→`、Emoji、`&`、`@`，更**缺少大量臺灣日常繁體漢字**（如 `臺、灣、體、語、確、認、點、擊、畫、機、設、鬧、鐘、帳、單、幫、開、結、請、說` 等）。
   - 對 20 句臺灣繁體助理回覆做分層實測：
     - **層 1 — 符號／引號／Emoji 層**：Baseline 缺 **60 個符號（31.75%，20/20 句全破）** → Optimized 改轉字體確實收錄的 **`【】` 與 ASCII `""`**、移除 Emoji 與注音（**零吞字，保留完整對稱引號如 `任務【打開設定】結果`**），符號層缺字率降至 **0.0%（0 個缺字）**！
     - **層 2 — 原廠 GB2312 字體繁體漢字層（不改韌體之物理硬限）**：20 句內共 282～285 個漢字中，有 **105 個繁體漢字（72 個不重複字、佔 36.84%～37.23%，20/20 句皆有缺字）** 在原廠字體內不存在！因此整句綜合缺字率在不改韌體下從 Baseline **35.03%** 降至符號正規化後的 **23.86%**，**絕不可能在未改韌體下達成 0% 繁中豆腐塊**。
   - **誠實雙軌建議**：
     - **軌道 A（維持 Option D 零改原廠韌體）**：以 BOX-3B **語音播報為主、網頁控制中心看繁體全文**，中樞端先做符號正規化消除引號／Emoji 破字，並誠實告知使用者 BOX-3B 2.4 吋小螢幕對繁體字會有約 37% 豆腐塊（若僅需螢幕可讀，亦可由使用者自行決定是否提供選配開關，但需注意全域繁中規範）。
     - **軌道 B（未來可選一次根治）**：使用 LVGL 字體工具以開源繁體字型重編 `ui_font_KaiTiCN20.c`，並順手在 `chatgpt_demo/main/main.c:151-170` 等候播音完成事件再 `deleteResponse`，一次根治 HW-11 螢幕繁中破字與 HW-05 1.5s UAF！
4. **Seeed XIAO 真實 10 步自適應 `--aim` ＋ 臺灣大千注音輸入（SIM-HW-6：HW-09 / HW-12）**：
   - **真實執行兩版 10 步 Agent（1/100 時間尺度 sleep，無 `--aim` 3.5ms／有 `--aim` 25.5ms）**：
     - Baseline（`DualModelVisionAgent`）：`task_ok=True`，10/10 步全開 `--aim`（`[T,T,T,T,T,T,T,T,T,T]`），1/100 尺度實測 **1,970.05 ms**，等比 100× 實機 HID 推估 **25.5 秒**。
     - Optimized（`OptimizedVisionAgent`）：`task_ok=True`，僅第 5 步（畫面停滯 `stalls=1` 且信心 `0.65`）開 `--aim`（`[F,F,F,F,T,F,F,F,F,F]`，共 1/10 步），1/100 尺度實測 **181.54 ms**，等比 100× 實機 HID 推估 **5.7 秒（省 19.8 秒 / 77.6%）**。
   - **大千注音直譯器（30 組臺灣日常詞彙）**：Baseline 直接送繁中 **0/30（0% 全被封殺）** → 大千注音鍵位編碼（如 `台北車站 → w961o3tk 504`、`珍珠奶茶 → 5p 5j s93t86`）**30/30（100% 通過 HID 純 ASCII 檢查）**。*（方法論註記：本測試以預標註之 30 組標準臺灣注音讀音表驗證鍵位直譯與 HID 通過率；正式落地須安裝 `pypinyin`（`Style.BOPOMOFO`）負責漢字轉注音，並須於實機核驗 iOS 實體鍵盤輕聲 `˙` 鍵序。）*
5. **PATH 自動補搜、VPN 多網卡選 IP 與本機體檢（SIM-HW-7：HW-07 / HW-08 / HW-13 / HW-14）**：
   - `~\.local\bin\esp32agent.exe` 不在 PATH 時：Baseline `False` → Optimized `True`。
   - 5 種 VPN／虛擬網卡環境（v2rayN TUN、WARP、Tailscale、Clash+Docker、Hyper-V）：Baseline 選實體區網 IP **0/5（0%）** → Optimized **5/5（100%）**。
   - **本機 Windows 11 唯讀體檢**：✅ 藍牙介面卡（1 個 OK）、✅ `ffmpeg + libmp3lame`、✅ PowerShell `RemoteSigned`；⚠️ **`~\.local\bin` 不在 PATH（`false`）**、⚠️ **防火牆 8765 埠規則數為 `0`**（到貨前必補）。

---

## 四、建議分階段導入路線圖（維持 Option D 零改硬體）

### 第一梯次：P0 必修救命包（上實機與開網頁前必改，否則 100% 必失敗或遭盜刷）
1. **將 `app/main.py` 內 6 個 Pydantic `BaseModel` 移出 `create_app()` 至模組頂層**（解本輪實測新挖出的 FastAPI 0.165 + PEP 563 422 全面癱瘓！）。
2. **補齊 `/v1/chat/completions` 的 `usage.total_tokens`**（`app/box3_openai_compat.py:295-308`，解 HW-01 必爆）。
3. **修復 `LiveVoiceVisionBridge.run()` 雙層 `while` 迴圈＋`FunctionResponse.scheduling` 頂層欄位＋例外閉環**（`app/live_session.py`，解 C-01 / C-03 / HW-02）。
4. **BOX-3 STT 改為 Inline `AudioContent` 並移去靜默吞錯**（`app/box3_openai_compat.py:136-163`，解 C-02 / HW-03，提速 75.5%）。
5. **瘦身 `firmware_guides/box3_config_example.ini` 至 `< 200 bytes` 並加 `[configuration]`**（解 HW-04 512B 截斷必爆）。
6. **`DualModelVisionAgent` 加 `asyncio.Lock` 單軌鎖與獨立取消事件**（`app/vision_agent.py`，解 C-04 併發亂點與急停失效）。
7. **封堵 `0.0.0.0` 零認證盜刷與 `.env` 誤覆寫**：`/v1/*` 驗 `BOX3_SHARED_SECRET`、`/api/*` 與 `/ws/live` 限本機或驗 Admin Token、`/api/verify-key` 僅成功才原子寫 `.env` 並全面遮罩金鑰與 Wi-Fi 密碼（解 C-05 / H-09 / M-03）。

### 第二梯次：P1 安全與穩定度強化包（杜絕誤付款、死鎖、爆音與崩潰）
1. **重寫語音安全閘門（拒絕優先＋查詢排除＋明確口令）與高風險關鍵字詞界過濾**（誤放行率 87.5% → 0%，解 H-01 / M-02）。
2. **升級 BOX-3B MP3（24kHz / 48k / 去 ID3v2 & Xing / `max_chars=75`，守住 `Content-Length`）＋ `KaiTiCN20` 符號正規化（用 `【】`/`""`，絕不用缺字 `”`）**（體積降 71.8%、符號缺字歸零，解 HW-05 / HW-11 / HW-16）。
3. **統一 `ClientPool`（連線複用＋`timeout=30s`＋429/503 指數退避重試＋容錯 JSON＋安全降級＋`x: null` 防呆）**（故障成功率 17.5% → 100%，解 H-04 / H-07 / M-05）。
4. **補齊 `LiveVoiceVisionBridge` `GoAway` 自動續傳重連與背景工具逾時回收**（解 H-06 / HW-06 / HW-15）。
5. **Pillow 編解碼移入 `to_thread`＋`(sha256, max_width)` 快取＋`/api/status` 單飛去重**（卡頓降 61.8%、重複取圖省 90.7%、子行程降 90%，解 H-02 / M-04）。
6. **強化 MJPEG 串流（排空 `stderr` 防死鎖＋段長解析防 EXIF 破圖＋2MB 上限防 OOM＋SOF 零解碼＋EOF 自動重連＋5 類錯誤提示）**（解 H-03 / HW-10）。
7. **補齊 `/v1audio/` 與 `/v1chat/` 缺斜線重寫、OpenAI 頂層 `{"error":...}`、`~\.local\bin` 尋檔、排除 VPN 選實體 Wi-Fi IP、上傳 10MB 限制與壞圖 400**（解 H-08 / HW-07 / HW-08 / HW-13）。

### 第三梯次：P2 省錢提速、在地化體驗與選配韌體升級
1. **Live 畫面雙層去重（SHA-256 + 32×32 MAD + 15s 心跳）＋ `540px Q65` 縮圖與原圖座標解耦＋卡關早停＋單步升級回落**（省 75%～78% 視覺 Token、省 90% 旗艦呼叫、座標 0.0 px 偏移，解 H-05 / M-01 / HW-09）。
2. **Seeed XIAO 自適應 `--aim` ＋ 整合 `pypinyin` 臺灣大千注音直譯器**（省 77.6% HID 耗時、繁中輸入 0% → 100%，解 HW-09 / HW-12）。
3. **高頻固定語音 TTS+MP3 LRU 快取**（省 79.85% 耗時，命中平均 0.0023ms，解 M-05）。
4. **前端去 `innerHTML` XSS、補齊抗混疊低通濾波降採樣（SNR +55.87～+57.79 dB）、保留模型延遲與串行輪詢**，以及修補 `INSTALL.bat` 路徑引號與 `START.bat` 讀 `.env` 埠號（解 H-10 / H-11 / M-06）。
5. **（未來可選進階）若希望 BOX-3B 2.4 吋螢幕也 0 豆腐塊顯示臺灣繁體中文並根治 1.5s UAF**：以繁體字型重編 `ui_font_KaiTiCN20.c` 並於 `chatgpt_demo/main/main.c:151-170` 等待播放完成再釋放緩衝。
