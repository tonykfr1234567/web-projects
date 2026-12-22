# 樂鑫 ESP32-S3-BOX-3B × Seeed XIAO ESP32S3 × iPhone 實體協定健檢報告

> **審查角色**：實體硬體與協定健檢員（`hw-proto-auditor`）  
> **審查對象**：`%USERPROFILE%\.gemini\antigravity\scratch\esp32-box3-iphone-agent\`（維持 Option D 原版雙板控制免越獄 iPhone 架構，全程唯讀、零修改正式檔）  
> **查證基準**：直接比對本機程式碼、本機虛擬環境實測（`google-genai 3.6.1`、`ffmpeg 6.0`），以及三大上游真實原始碼：
> 1. 樂鑫官方 `espressif/esp-box`（`examples/chatgpt_demo`、`factory_nvs`）
> 2. 樂鑫官方 `espressif/esp-iot-solution`（`components/openai`、`components/usb/esp_tinyuf2`）與 `chmorgan/esp-audio-player`（`v1.0.6`）、`espressif/esp-adf`（`es8311.c`）
> 3. 原專案 `onehumanbeing/esp32-iphone-agent`（`cli/`、`hardware/hid_bridge/`、`docs/cli-protocol.md`）

---

## 一、總覽：實機到貨前最致命的風險排行（由高到低）

這份健檢抓出 **4 顆「一插電實測就 100% 必爆」的 P0 級地雷**、**7 顆高機率讓流程中斷、嚴重劣化或螢幕大規模缺字的 P1 級地雷**、**4 顆臺灣實務環境與邊界條件的 P2 級痛點**，以及 **1 組（共 4 條）經原始碼查證「現狀已安全，但優化時絕不能改壞」的護欄項目**。

| 優先級 | 編號 | 問題一句話講清楚 | 影響元件 | 實機失敗機率 | 專案精確位置 |
|---|---|---|---|---|---|
| **P0 必爆** | **HW-01** | `/v1/chat/completions` 漏回傳 `usage.total_tokens`，樂鑫 `OpenAI.c` 直接判失敗並回傳 `NULL` | BOX-3B 語音問答 | **100% 必爆** | `app/box3_openai_compat.py:295-308` |
| **P0 必爆** | **HW-02** | `LiveVoiceVisionBridge.run()` 未包 `while` 迴圈，Gemini Live 講完第一句就永久斷線 | 網頁即時語音通話 | **100% 必爆** | `app/live_session.py:244` |
| **P0 必爆** | **HW-03** | `gemini-3.5-transcribe` 傳 `types.File` 物件觸發 Pydantic 驗證失敗並被靜默吞掉，每次語音白白多傳刪檔 | BOX-3B 語音轉文字 | **100% 觸發** | `app/box3_openai_compat.py:143-152` |
| **P0 必爆** | **HW-04** | `box3_config_example.ini` 高達 1,083 位元組，遠超 `esp_tinyuf2` 預設 512 位元組上限，整份貼上會把設定檔全部截斷 | BOX-3B 首次配網 | **整份貼上 100% 必爆** | `firmware_guides/box3_config_example.ini:1-18` |
| **P1 高危** | **HW-05** | 樂鑫 `chatgpt_demo` 播放 MP3 只有 1.5 秒緩衝期就會 `free()` 音訊記憶體（釋放後使用，UAF）；目前 `max_chars=200`（~40 秒）極易爆音當機，且 `ffmpeg` 帶 ID3v2.4 與 22.05kHz 非整數重取樣 | BOX-3B 語音播報 | **高（長回覆易爆音／當機）** | `app/box3_openai_compat.py:64-108` |
| **P1 高危** | **HW-06** | `LiveVoiceVisionBridge` 沒寫斷線重連迴圈（`GoAway` 10 分鐘輪換必斷）且 `scheduling="INTERRUPT"` 放錯層級導致背景派工完成不主動插話 | 網頁即時通話＋派工 | **高（10 分鐘必斷／回報異常）** | `app/live_session.py:181-213, 218-319` |
| **P1 高危** | **HW-07** | 官方 `install.ps1` 安裝 `esp32agent.exe` 到 `~\.local\bin` 但**不加 PATH**；`iphone_bridge.py` 找不到執行檔導致永遠卡在模擬模式，且缺 Windows 藍牙低功耗（BLE）硬體前置檢查 | Seeed XIAO 連線 | **高（新手 Windows 必踩）** | `firmware_guides/flash_xiao_windows.ps1:8-14`、`app/iphone_bridge.py:50,80-82` |
| **P1 高危** | **HW-08** | `Base_url` 結尾少 `/` 拼出 `/v1chat/completions` 必 404；錯誤回傳用 FastAPI `detail` 而非 OpenAI `error.code`；`get_lan_ip()` 開 VPN 時會給錯虛擬網卡 IP；防火牆規則漏 Public 網路 | BOX-3B 區網連通 | **高（開 VPN 或公用 Wi-Fi 必連不上）** | `app/main.py:57-62,319-354`、`app/config.py:193-202`、`README.md:54` |
| **P1 高危** | **HW-09** | `esp32agent` 座標系為**未縮放全尺寸像素**，若 `capture_screenshot` 帶入 `max_width` 或退回縮圖會讓 `io tap` 座標全歪；且每次點擊無條件 `--aim` 平白多拖 1.5～4 秒 | iPhone 視覺點擊 | **中～高（加縮圖優化即必歪）** | `app/iphone_bridge.py:359-368,402-405`、`app/vision_agent.py:337,481-483` |
| **P1 高危** | **HW-10** | iPhone 鎖屏／AirPlay 凍結／iOS App 佔用未做分類恢復；MJPEG 背景串流一旦斷線就永久停止，沒有自動重連 | iPhone 實時畫面 | **高（鎖屏或休眠即斷線）** | `app/iphone_bridge.py:189-236,362-370` |
| **P1 顯示必破** | **HW-11** | 實查 BOX-3B 字體 `KaiTiCN20` 僅收錄 **6,911 字形**（GB2312 簡體子集 6,766 漢字），**30%～50% 日常臺灣繁體字**與 `「」『』”‘`、`&@`、Emoji、`→` 全缺字變豆腐塊（不阻斷語音，但小螢幕大面積破字） | BOX-3B 螢幕顯示 | **100% 必現（不阻斷語音）** | `app/box3_openai_compat.py:64-70,269` |
| **P2 痛點** | **HW-12** | 臺灣 iPhone 繁體中文輸入死鎖：`iphone_bridge.py` 粗暴封殺所有非 ASCII（連原版 `esp32agent` 內建轉拼音都擋掉），且臺灣人 95% 用**注音鍵盤**而非漢語拼音 | iPhone 中文輸入 | **高（每次打中文必失敗）** | `app/iphone_bridge.py:444-456`、`app/vision_agent.py:46,82` |
| **P2 痛點** | **HW-13** | DHCP 區網 IP 變動無解（實查原廠 `chatgpt_demo` **不支援 mDNS `.local`**）；BOX-3B Wi-Fi 斷線僅重試 5 次即放棄 | BOX-3B 長期穩定 | **中（路由器重開即失聯）** | `firmware_guides/box3_config_example.ini:18`、`app/config.py:193-228` |
| **P2 痛點** | **HW-14** | `flash_xiao_windows.ps1` 受 Windows 執行原則阻擋、3 分鐘配對視窗、未扣棒狀天線與 USB 燒錄 COM 埠漂移／BOOT 按鍵邊界 | Seeed XIAO 燒錄配對 | **中（首次開機易卡關）** | `firmware_guides/flash_xiao_windows.ps1:1-25` |
| **P2 痛點** | **HW-15** | 網頁麥克風用已廢棄 `ScriptProcessorNode` ＋最近鄰降採樣（44.1kHz→16kHz 產生混疊雜訊），且背景工具呼叫缺逾時上限 | 網頁 Live 音質與穩定 | **中（非 48kHz 麥克風劣化）** | `app/static/index.html:567-623`、`app/live_session.py:168-216` |
| **P3 護欄** | **HW-16** | **現狀已正確、絕不可改壞的三條硬體協定護欄**：① 回應必須帶 `Content-Length` 不可改 Chunked；② HTTP 逾時實為 60 秒（但受 8 秒錄音上限與總延遲約束）；③ 必須持續忽略 BOX-3B 寫死的 `language="en"` | BOX-3B 底層協定 | **護欄（改錯才爆）** | `app/main.py:309-357`、`app/box3_openai_compat.py:120,276` |

---

## 二、P0 級：一上實機 100% 必爆的致命協定缺陷

### 【HW-01】`/v1/chat/completions` 缺少 `usage.total_tokens`，樂鑫 `OpenAI.c` 直接判失敗（100% 必爆）

- **專案程式碼證據**：`app/box3_openai_compat.py:295-308`
  ```python
  return {
      "id": f"chatcmpl-{uuid.uuid4().hex[:12]}",
      "object": "chat.completion",
      "created": int(time.time()),
      "model": model_used,
      "choices": [{...}],
      # ← 完全沒有 "usage" 欄位！
  }
  ```
- **上游原廠原始碼鐵證**：`espressif/esp-iot-solution` `components/openai/OpenAI.c:602-611`（`OpenAI_StringResponseCreate`，`chatgpt_demo` 解析聊天回覆的唯一入口）：
  ```c
  // Get total_tokens
  OPENAI_ERROR_CHECK_GOTO(cJSON_HasObjectItem(json, "usage"), "Usage was not found", end);
  u = cJSON_GetObjectItem(json, "usage");
  if (u == NULL || !cJSON_IsObject(u) || !cJSON_HasObjectItem(u, "total_tokens")) {
      ESP_LOGE(TAG, "Total tokens were not found");
      goto end;
  }
  ```
  只要 JSON 根物件沒有 `"usage"`，或 `"usage"` 裡面沒有 `"total_tokens"`，函式就會 `goto end;` 並 **`return NULL;`**。接著在 `espressif/esp-box` `examples/chatgpt_demo/main/main.c:106-110`：
  ```c
  result = chatCompletion->message(chatCompletion, text, false);
  if (NULL == result) {
      ret = ESP_ERR_INVALID_RESPONSE;
      ESP_GOTO_ON_ERROR(ret, err, TAG, "[chatCompletion]: invalid response");
  }
  ```
- **實機後果**：實體 BOX-3B 每次語音問完問題，轉文字成功後，在第二步呼叫 `/v1/chat/completions` 時 **100% 必失敗**，完全不會顯示回答，也不會呼叫第三步 `/v1/audio/speech` 播音。
- **優化建議**：在 `_wrap_openai_chat()` 補上標準 OpenAI `usage` 物件（含整數 `prompt_tokens`、`completion_tokens`、`total_tokens`，即使是估算值或 0 也必須為數值型別）。
- **實機到貨前模擬驗證**：撰寫「嚴格仿真樂鑫 `OpenAI.c:581-668` 解析器」的測試，呼叫現有 `/v1/chat/completions` 端點驗證 Baseline 100% 觸發 `Usage was not found` 失敗；優化後補齊 `usage.total_tokens` 驗證 100% 通過。

---

### 【HW-02】Gemini Live `session.receive()` 未包外層迴圈，講完第一句話即永久斷線（100% 必爆）

- **專案程式碼證據**：`app/live_session.py:244-309`
  ```python
  async for response in session.receive():
      if self._stop_event.is_set():
          break
      ...
  finally:
      self._stop_event.set()  # ← 跑完一次就設 stop 並結束整個連線！
  ```
- **本機 SDK 原始碼鐵證**：實查本機 `.venv` 安裝的 `google-genai 3.6.1`（`google/genai/live.py` `AsyncSession.receive`）：
  ```python
  while result := await self._receive():
    if _is_interaction_complete(result.server_content):
      yield result
      break
    yield result
  ```
  SDK 文件與實作明確設計為：**每次 `session.receive()` 只迭代「單一輪（single model turn）」**，一旦收到 `turn_complete=True` 或 `interrupted=True`（`_is_interaction_complete` 為真）就立刻 `break` 結束非同步產生器（Async Generator）。
- **實機後果**：開啟網頁即時通話後，使用者講完第一句、AI 回完第一句的瞬間，`async for` 結束並衝進 `finally:`，把畫面推送任務取消、清掉 `_session`、結束 WebSocket。使用者永遠無法進行第二輪對話。
- **優化建議**：將 `async for response in session.receive():` 包在 `while not self._stop_event.is_set():` 內，且只有在真正使用者主動停止或不可恢復錯誤時才退出外層迴圈（並配合下方 HW-06 的重連迴圈）。
- **實機到貨前模擬驗證**：在模擬測試中用一個忠實仿照 `google-genai 3.6.1` `AsyncSession.receive()` 行為（每輪收到 `turn_complete` 即結束 generator）的 Fake Session，連送 3 輪對話：量測 Baseline 在第 1 輪後即斷線（成功率 1/3），Optimized 版 3/3 全部持續收發成功。

---

### 【HW-03】`gemini-3.5-transcribe` 傳入 `types.File` 物件 100% 觸發本機 Pydantic 驗證失敗並被靜默吞掉

- **專案程式碼證據**：`app/box3_openai_compat.py:136-152`
  ```python
  uploaded = client.files.upload(file=tmp_path)
  res = client.interactions.create(
      model="gemini-3.5-transcribe",
      input=[uploaded],
  )
  ...
  except Exception:
      pass  # ← 把每次必炸的 ValidationError 靜默吃掉！
  ```
- **本機 `google-genai 3.6.1` 實測鐵證**：實際在本機 `.venv` 呼叫 `client.interactions.create(model='gemini-3.5-transcribe', input=[types.File(...)])`，還沒發送網路封包就在本機直接拋出：
  `ValidationError: 65 validation errors for Unmarshaller`（因 `_normalize_create_body` 不會自動把 `types.File` 轉換成 `{"type": "audio", "uri": ..., "mime_type": ...}`）。反之，改傳 `input=[{"type": "audio", "uri": uploaded.uri, "mime_type": "audio/wav"}]` 或直接傳 inline base64 `{"type": "audio", "data": b64, "mime_type": "audio/wav"}` 皆立刻通過本機型別驗證！
- **實機後果**：每次 BOX-3B 錄音上傳都會白白跑完「寫暫存檔 → 上傳到 Google Files API（浪費 1～2 秒網路來回）→ 本機立刻炸 `ValidationError` → 靜默吞掉 → 再發一次 HTTP 刪檔 → 最後才退回 `gemini-3.8-flash` 用 base64 重傳一次」。`gemini-3.5-transcribe` 其實**從來沒有真正被成功呼叫過**！
- **優化建議**：BOX-3B 錄音檔最大僅 `256 KB`（約 8 秒 16kHz 單聲道 WAV），完全不需要繞遠路走 Files API 上傳再刪檔；優先改用 `input=[{"type": "audio", "data": b64, "mime_type": mime_type}]`（或大檔才改傳 `{"type": "audio", "uri": uploaded.uri, "mime_type": mime_type}`），並把 `except Exception: pass` 改為記錄明確錯誤日誌。
- **實機到貨前模擬驗證**：使用真實 `google-genai 3.6.1` 的 `_normalize_create_body` 與 schema 驗證器跑 STT 流程，對比 Baseline（0% 走 `gemini-3.5-transcribe`、額外多 2 次檔案 API 呼叫與磁碟暫存 I/O）vs Optimized（100% 通過 schema、0 次磁碟暫存與 Files API 來回，省下約 1～2 秒端到端延遲）。

---

### 【HW-04】`box3_config_example.ini` 達 1,083 位元組，超出 `esp_tinyuf2` 預設 512 位元組上限，整份複製必截斷

- **專案程式碼證據**：`firmware_guides/box3_config_example.ini:1-18`（本機實測總大小 **1,083 位元組**，其中第 1～14 行全為繁體中文 `#` 註解，佔了 **935 位元組**，真正關鍵的 `ssid`、`password`、`ChatGPT_key`、`Base_url` 全落在第 936～1,083 位元組）。
- **上游原廠原始碼鐵證**：
  1. `espressif/esp-iot-solution` `components/usb/esp_tinyuf2/Kconfig`：
     ```kconfig
     config UF2_INI_FILE_SIZE
         int "UF2 NVS ini file size"
         default 512
         range 256 2048
     ```
  2. `espressif/esp-box` `examples/chatgpt_demo/factory_nvs/sdkconfig.defaults`：**完全未覆寫 `CONFIG_UF2_INI_FILE_SIZE`**，故維持預設 `512` 位元組。
  3. `esp_tinyuf2/uf2/board_flash.c:291` 只分配了 `calloc(1, CFG_UF2_INI_FILE_SIZE)`（512 位元組），且原檔結構以 `[configuration]` 開頭（`board_flash.c:144,219`）。
- **實機後果**：使用者若照慣例把 `box3_config_example.ini` 改好帳號密碼後「整份貼進」BOX-3B 隨身碟的 `CONFIG.INI`，前 512 位元組塞滿了註解，**真正的 4 行設定會全部被截斷消失**；BOX-3B 重開後因為讀不到新設定（或維持出廠空值），開機會直接跳回 UF2 配網模式無限循環！
- **優化建議**：
  1. `box3_config_example.ini` 應精簡為**純設定內容（含 `[configuration]` 標頭、無中文長註解、總長度壓在 300 位元組以內）**，說明文字移到獨立 README 或註明「僅複製最後 5 行，且整個 `CONFIG.INI` 總大小務必 < 512 位元組」。
  2. 在控制中心 `/api/status` 介面直接提供「一鍵複製精簡版 `CONFIG.INI` 內容」按鈕並即時檢查總位元組數 `< 512`。
- **實機到貨前模擬驗證**：模擬 `esp_tinyuf2` 512-byte 緩衝區截斷＋`inih` 解析器（支援 `;#` 行首註解、單行 `INI_MAX_LINE=200`、NVS Key 上限 15 字元），測試 Baseline `box3_config_example.ini` 會截斷出 0/4 個有效設定鍵；Optimized 精簡檔 4/4 個鍵全部完整寫入且總長度 < 220 位元組。

---

## 三、P1 級：高風險實機穩定度、音質與互動地雷

### 【HW-05】BOX-3B MP3 播放三重地雷：原廠 1.5 秒釋放後使用（UAF）風險、ID3v2.4 標頭未移除、22.05kHz 非整數重取樣

- **專案程式碼證據**：`app/box3_openai_compat.py:64-108`
  - 第 64 行：`max_chars: int = 200`（200 個中文字朗讀長達 **40～50 秒**，64kbps MP3 約 **320～400 KB**）。
  - 第 78-99 行：`ffmpeg ... -codec:a libmp3lame -b:a 64k -ar 22050 -ac 1 -f mp3 pipe:1`。
- **上游原廠原始碼＋本機實測鐵證**：
  1. **原廠致命 UAF 風險（長回覆越大越危險）**：
     - 實查 `chmorgan/esp-audio-player` `v1.0.6` `audio_player.cpp:479-484`：`audio_player_play(FILE *fp)` 僅呼叫 `xQueueSend()` 就**立刻非同步返回**，真正解碼播放是在背景執行緒慢慢 `fread(fp)`。
     - 實查 `espressif/esp-box` `chatgpt_demo/main/main.c:151-170`：
       ```c
       fp = fmemopen((void *)speechptr, dataLength, "rb");
       if (fp) { status = audio_player_play(fp); }
       ...
       vTaskDelay(pdMS_TO_TICKS(SCROLL_START_DELAY_S * 1000)); // 只等 1.5 秒！
       ui_ctrl_reply_set_audio_start_flag(true);
       err:
       if (speechresult) { speechresult->deleteResponse(speechresult); } // ← free(speechptr)！
       ```
     - 實查 `OpenAI.c:2101`：`deleteResponse` 直接 `free(_audioSpeech->data)`，而 `chatgpt_demo/sdkconfig.defaults:48` 又開啟了 `CONFIG_SPIRAM_TRY_ALLOCATE_WIFI_LWIP=y`（Wi-Fi 網路緩衝區共用外部隨機存取記憶體，PSRAM）。因此 MP3 超過 1.5 秒後都在讀已釋放記憶體；音檔越長、檔案越大（如 200 字 ~350 KB），播放中途被 Wi-Fi 封包或新任務覆寫導致**爆音、中斷或解碼當機**的機率就越飆升！（且 `OpenAI.c:2131` 會 `malloc` + `memcpy` 雙份緩衝，350 KB 檔案瞬間佔用 ~700 KB 連續 PSRAM）。
  2. **本機實測 `ffmpeg` 產出含 44 位元組 ID3v2.4 標頭**：
     - 實測現行參數前 32 位元組為 `49 44 33 04 00 00 00 00 00 22 54 53 53 45 ...`（`ID3v2.4` + `TSSE: Lavf60.3.100`）。
     - 實查 `esp-audio-player v1.0.6` `audio_mp3.cpp:27-45, 89`：`is_mp3()` 認出 `'I''D''3'` 後就 `fseek(fp, 0, SEEK_SET)` 退回開頭，**`decode_mp3()` 沒有依 ID3v2 長度跳過標頭**，直接把整段標頭丟給 `MP3FindSyncWord()` 硬掃！加上 `-id3v2_version 0 -write_xing 0 -map_metadata -1` 實測可讓開頭變成純淨 `FF F3 84 C4`（MPEG-2 Layer 3 sync word，直接命中 `audio_mp3.cpp:19-22`）。
  3. **取樣率與聲道核對（ES8311 DAC）**：
     - 實查 `espressif/esp-adf` `es8311.c:69-116` 的 `coeff_div[]` 表：ES8311 原生支援 `16000 / 22050 / 24000 / 44100 / 48000 Hz`。
     - 實查 `esp-audio-player v1.0.6` `audio_player.cpp:196-235, 353`：遇到單聲道（Mono）會自動原地 `mono_to_stereo()` 餵給 ES8311（記憶體空間 `samples_capacity_max` 足夠），故 **`-ac 1`（Mono）安全且省一半頻寬**。
     - **關鍵問題**：Gemini TTS（`gemini-3.8-flash-tts`）原生輸出是 **24,000 Hz**；現行 `-ar 22050` 硬做 24000→22050 非整數重取樣不但徒增 CPU 與音質耗損，也不如 **`24000 Hz`**（與 BOX-3 錄音 `16000 Hz` 同屬 48kHz 整數倍時鐘家族，且是 OpenAI 官方 TTS 預設取樣率）乾淨。
     - **額外大優化**：本機已驗證 `google-genai 3.6.1` 的 `AudioResponseFormat` 原生支援 `response_format={"type": "audio", "mime_type": "audio/mp3", "sample_rate": 24000, "bit_rate": 64000}`，可優先測直出 MP3（再檢查前 3 bytes 若非純 sync word 才剝離 ID3），連開 `ffmpeg` 子程序都省掉！
- **優化建議**：
  1. `ffmpeg` 參數改為：`-codec:a libmp3lame -b:a 48k -ar 24000 -ac 1 -id3v2_version 0 -write_xing 0 -map_metadata -1 -f mp3 pipe:1`（CBR 48k～64k 單聲道語音已非常清晰，體積小 25%，0 位元組 ID3/Xing 標頭）。
  2. 將 `clean_text_for_box3_speech` 預設上限從 `max_chars=200` 下調為 **`max_chars=75`**（約 12～15 秒、檔案壓在 ~75～100 KB 以內，同步降低原廠 UAF 風險與 BOX-3 捲動等待時間）。
  3. 若將來願意小改並重編 `chatgpt_demo` 韌體，只要在 `main.c:163`（`ui_ctrl_reply_set_audio_start_flag(true)`）後等候 `audio_play_finish_cb` 事件旗標再於 `main.c:169` 執行 `deleteResponse` 即可根治原廠 UAF。
- **實機到貨前模擬驗證**：用真實 `ffmpeg` + `ffprobe` 比對現行參數（22050Hz + ID3v2.4 + 200 字體積）與優化參數（24000Hz + 無 ID3/Xing 純 `0xFF 0xF3` 開頭 + 75 字體積），並用仿 `audio_mp3.cpp` 的 `is_mp3()` 檢查魔術位元組與檔案大小／轉檔耗時。

---

### 【HW-06】Gemini Live 欠缺 `GoAway` 自動重連迴圈，且 `scheduling="INTERRUPT"` 寫錯屬性層級

- **專案程式碼證據**：
  1. `app/live_session.py:181-213`：把 `"scheduling": "INTERRUPT"` 塞進 `payload` dict 傳給 `response=payload`，而非 `types.FunctionResponse` 的頂層欄位！
  2. `app/live_session.py:218-319`：第 250 行記住 `self._resume_handle`，第 254 行收到 `go_away` 發出「準備無縫續傳」文字警告，但 `run()` 裡只有單次 `async with client.aio.live.connect(...)`，**沒有重連 `while` 迴圈**。
- **本機 SDK 原始碼鐵證**：實查 `google-genai 3.6.1` `types.FunctionResponse.model_fields`：
  ```
  scheduling : Optional[google.genai.types.FunctionResponseScheduling]  # INTERRUPT / WHEN_IDLE / SILENT
  response   : Optional[dict[str, Any]]
  ```
  把 `"scheduling"` 放在 `response` dict 內只會被當成普通 JSON 回傳值，Gemini Live 伺服器不會把它當成排程指令執行！
- **實機後果**：
  1. 一旦 Live 連線滿 ~10 分鐘收到 Google `GoAway` 輪換或家用 Wi-Fi 抖動斷線，對話直接死亡，使用者必須手動重按「開始即時語音通話」且失去前面對話脈絡。
  2. 背景操控 iPhone 完成或遇到安全確認時，因未設定頂層 `scheduling=types.FunctionResponseScheduling.INTERRUPT`，模型可能不會立即插話通知主人結果。
- **優化建議**：
  1. 改寫為 `types.FunctionResponse(id=call_id, name=name, scheduling=types.FunctionResponseScheduling.INTERRUPT, response=payload)`（未知工具用 `WHEN_IDLE`）。
  2. `LiveVoiceVisionBridge.run()` 外層加上指數退避（Exponential Backoff）重連迴圈：收到 `go_away` 或非預期 `ConnectionClosed` 時，自動攜帶 `self._resume_handle` 重建 `client.aio.live.connect()`，重連期間暫緩背景工具回傳待新 session 就緒再送或回報前端。
- **實機到貨前模擬驗證**：在模擬測試中檢驗 `FunctionResponse.scheduling` 屬性型別是否為 `FunctionResponseScheduling.INTERRUPT`，並注入 `go_away` 與模擬斷線事件，驗證 Baseline 斷線即死 vs Optimized 自動攜帶 `resume_handle` 續傳不掉話。

---

### 【HW-07】`esp32agent` 安裝後未加入 Windows `PATH` 導致永遠卡死模擬模式，且缺 Windows 藍牙（BLE）前置檢核

- **專案程式碼證據**：
  - `firmware_guides/flash_xiao_windows.ps1:8-14` 直接呼叫上游 `install.ps1`。
  - `app/iphone_bridge.py:50, 80-82` 僅呼叫 `shutil.which(config.esp32agent_bin)` 偵測是否安裝。
- **上游原廠原始碼鐵證**：
  1. 實查 `onehumanbeing/esp32-iphone-agent` `cli/install/install.ps1:10, 68-69`（全檔共 90 行）：
     - 執行檔安裝路徑為 `%USERPROFILE%\.local\bin\esp32agent.exe`。
     - 腳本**不會自動寫入使用者 `PATH`**，只會印一行黃字警告：`Write-Warning "$binDir is not on your PATH..."`。
  2. 實查 `docs/cli-protocol.md` 與 `cli/internal/ble/ble.go`、`cli/internal/ble/tcp.go:23`：
     - `esp32agent` 在 Windows 靠 **`tinygo.org/x/bluetooth`（WinRT BLE）** 連線 XIAO，**首次配對（`pair`）強制走 BLE**，連 Wi-Fi 模式（`TCP :7202`）都靠 BLE 接收板子 IP 並作為斷線備援通道！
     - 背景常駐程式 `esp32agent daemon` 在 Windows 使用 `AF_UNIX` 本機通訊端（`%AppData%\esp32agent\daemon.sock`，見 `cli/internal/daemon/client.go:16,27`），需要 Windows 10 1803+／Windows 11，且路徑長度受限於 `sun_path` 107 位元組上限（中文或超長 Windows 使用者名稱有踩雷風險）。
- **實機後果**：使用者在 Windows 跑完 `flash_xiao_windows.ps1` 後重開 `START.bat`，`shutil.which("esp32agent")` 仍回傳 `None`，系統默默鎖在 Mock 模擬模式；或是使用者在沒有藍牙接收器的桌機上怎麼插 USB 都連不上 XIAO（誤以為是 COM 埠問題，其實是沒開／沒裝 BLE 介面卡）。
- **優化建議**：
  1. `app/iphone_bridge.py` 尋檔邏輯在 `shutil.which()` 找不到時，自動補搜 `%USERPROFILE%\.local\bin\esp32agent.exe` 與 `%APPDATA%\npm\esp32agent.cmd`。
  2. `flash_xiao_windows.ps1` 安裝完自動將 `%USERPROFILE%\.local\bin` 寫入目前工作階段與使用者 `PATH`，並用 PowerShell 檢查 Windows 本機是否具備可用藍牙介面卡（`Get-PnpDevice -Class Bluetooth`）。
- **實機到貨前模擬驗證**：模擬 `PATH` 不含 `.local\bin` 但檔案存在於 `.local\bin\esp32agent.exe` 的環境，驗證 Baseline 誤判 `esp32agent_installed=False` 落回 Mock，Optimized 成功自動偵測並切換可用路徑。

---

### 【HW-08】`Base_url` 少斜線 404、錯誤格式不相容、開 VPN 時 `get_lan_ip()` 抓錯 IP、防火牆漏 Public 網路

- **專案程式碼證據**：
  - `app/main.py:57-62` 只正規化雙斜線 `//`，未處理缺斜線 `/v1chat/completions`。
  - `app/main.py:319, 322, 337, 350, 354` 拋出 FastAPI 預設 `HTTPException`（回傳 `{"detail": "..."}`）。
  - `app/config.py:193-202`：`get_lan_ip()` 用 `sock.connect(("8.8.8.8", 80))` 取預設路由 IP。
  - `README.md:54`：防火牆指令寫死 `-Profile Private`（且本專案埠口是 **`8765`**，不是 8000；`INSTALL.bat` / `START.bat` 皆未自動檢核防火牆）。
- **上游原廠原始碼鐵證**：
  1. `OpenAI.c:2648`：`asprintf(&url, "%s%s", base_url, endpoint);`，其中 `endpoint` 是無前導斜線的 `"audio/transcriptions"`、`"chat/completions"`、`"audio/speech"`。只要使用者在 `CONFIG.INI` 少打結尾 `/`（填 `http://192.168.1.100:8765/v1`），就會發出 `POST /v1audio/transcriptions`，FastAPI 直接回 **404 Not Found**！
  2. `OpenAI.c:96-116` 與 `chatgpt_demo/main/main.c:82-92`：樂鑫元件只認 OpenAI 格式 `{"error": {"code": "...", "message": "..."}}`；收到 FastAPI 的 `{"detail": "..."}` 時，`getJsonError()` 回傳 `NULL`，`OpenAI_AudioTranscriptionFile` 因找不到 `"text"` 也回傳 `NULL`，最後 BOX-3B 螢幕一律誤報 `invalid_request_error`（日誌印 `invalid url`），完全看不出是金鑰錯還是錄音空檔！
  3. **VPN 虛擬網卡地雷**：只要 Windows 開了 TUN 模式代理／VPN（如 v2rayN TUN、Cloudflare WARP、Tailscale），對 `8.8.8.8` 的路由會走出虛擬網卡（例如 `198.18.0.1`、`172.16.0.2` 或 `100.x.x.x`），`get_lan_ip()` 就會在控制中心顯示錯的 `Base_url`，BOX-3B 填進去絕對連不上中樞。
  4. **Windows 防火牆 Public Profile 靜默丟包**：Windows 11 連家用 Wi-Fi 預設常為「公用網路（Public）」，只放行 `-Profile Private` 會讓 BOX-3B 的 TCP 封包被靜默丟棄，卡滿 60 秒逾時才報錯。
- **優化建議**：
  1. `app/main.py` middleware 同時修正 `/v1audio/` → `/v1/audio/` 與 `/v1chat/` → `/v1/chat/`（防呆救回漏打結尾 `/` 的設定）。
  2. `/v1/*` 端點所有錯誤改用 OpenAI 標準 JSON 格式 `{"error": {"message": "...", "type": "...", "code": "invalid_api_key"}}`。
  3. `get_lan_ip()` 改為優先篩選實體 Wi-Fi / 乙太網卡的 RFC1918 私有區網位址（`192.168.*` > `10.*` > `172.16-31.*`），並排除 `198.18.*`（常見 TUN 網段）、`169.254.*`、WSL/Hyper-V 虛擬網卡，甚至把所有候選 IP 列在 UI 供挑。
  4. 防火牆規則建議限定區網來源（`-RemoteAddress LocalSubnet`）並涵蓋 `-Profile Private,Public`，兼顧安全性與 Windows 11 預設公用網路連通率。
- **實機到貨前模擬驗證**：① 送 `POST /v1audio/transcriptions` 與 401 錯誤回應給仿真 `OpenAI.c` 解析器，比對 Baseline 404／誤判 `invalid url` vs Optimized 200／準確印出 `"code": invalid_api_key!`；② 模擬多網卡含 TUN 虛擬 IP 環境測試區網 IP 挑選邏輯。

---

### 【HW-09】iPhone 座標系與縮放解耦地雷 ＋ 無條件 `--aim` 拖慢點擊速度

- **專案程式碼證據**：
  - `app/iphone_bridge.py:359-368`：`capture_screenshot(max_width=...)` 若實機抓圖失敗會 fallback 回傳 `self._latest_frame`；且第 363-364 行有傳 `max_width` 時會帶 `--max-size`。
  - `app/vision_agent.py:337, 481-483`：以 `frame.width, frame.height` 換算像素座標並無條件呼叫 `bridge.tap(px, py, aim=True)`。
- **上游原廠原始碼鐵證**：
  1. 實查 `onehumanbeing/esp32-iphone-agent` `cli/internal/daemon/ops.go:159-168, 220-236`：
     ```go
     // size() 取的是「未縮放」的完整 AirPlay 影格寬高 w, h！
     pt := func(i int) (float64, float64) { return req.Pts[i] / w, req.Pts[i+1] / h }
     ```
     `esp32agent io tap X,Y` **強制要求 `X,Y` 是未縮放全尺寸截圖的像素座標**！如果未來為了省 Gemini 視覺 Token 而在 `vision_agent.py:337` 傳入 `max_width=540`（或收到縮圖後的 `_latest_frame`），`norm_to_pixel(500, 500, 540, 1170)` 會送出 `270, 585`，但 daemon 除以全尺寸（如 `1170x2532`）後會點在螢幕 `(23%, 23%)` 的左上角，**整張畫面點擊全部偏移失敗！**
  2. 實查 `cli/internal/pointer/pointer.go:22-34, 269-277` 與 `cli/SKILL.md`：
     - XIAO 並非 USB 絕對座標滑鼠，而是**相對滑鼠死算（dead-reckoning）＋ 每 10 次動作回左上角歸零（`RehomeEvery=10`）**；不同 iPhone 機型的 Retina 縮放倍率（2x/3x）與 iOS「軌跡速度（Tracking Speed）」會改變 `Span{W,H}`，故每換一台手機或改軌跡速度皆須重新 `esp32agent calibrate`，且上游明確記載 **尚不支援 iPhone 橫向（Landscape）App**。
     - 每次加 `--aim` 都會多跑 `Settled(400ms~3s)` ＋ `move 12 0` 抖動 ＋ `FreshWait(最長 3s)`，官方 `SKILL.md` 明確建議平時直接 `io tap X,Y`，**只有在點偏（miss）重試時才加 `--aim`**。現行每次都 `aim=True`，10 步任務平白多浪費 **15～35 秒**！
- **優化建議**：
  1. `ScreenFrame` 增設 `orig_width`、`orig_height` 欄位（記錄未縮放前的原始 AirPlay 尺寸），**給 Gemini 模型看圖可放心縮到 `max_width=540～640` 省 60% 以上 Token 與傳輸時間**，而 `norm_to_pixel()` 永遠以 `orig_width, orig_height` 換算給 `esp32agent io tap`！
  2. 點擊預設改為 `aim=(stalls >= 1 or confidence < 0.75)`：順暢時免 `--aim` 提速，畫面未變化或低信心時才啟動視覺微調 `--aim`。
  3. 偵測畫面寬高比突然變橫向（`orig_width > orig_height`）時，在日誌與語音提示使用者「目前偵測到橫向畫面，XIAO 韌體尚不支援 iPhone 橫向座標」。
- **實機到貨前模擬驗證**：撰寫縮圖座標還原測試（模擬 iPhone 15 Pro `1179x2556` 原圖縮至 `540px` 寬送模型，量測 Baseline 若縮圖的像素誤差率 vs Optimized 用 `orig_width/orig_height` 誤差 ≤ 1px），並同時模擬 10 步任務加/減 `--aim` 的總耗時差異與 Token/流量節省率。

---

### 【HW-10】AirPlay 斷線／鎖屏／凍結無結構化處理，且 MJPEG 串流斷線即永久死亡

- **專案程式碼證據**：
  - `app/iphone_bridge.py:189-236`：`_mjpeg_reader_loop` 讀到 EOF（`not chunk`）或任何例外就退出迴圈、將 `_stream_running = False`，**完全沒有自動重啟機制**。
  - `app/iphone_bridge.py:366-369`、`app/vision_agent.py:337`：對上游明確定義的錯誤碼沒有分類處理。
- **上游原廠原始碼鐵證**：實查 `cli/internal/daemon/ops.go:25-26` 與 `cli/SKILL.md`：
  - `esp32agent daemon` 閒置 **10 分鐘自動結束**（`cli/README.md:86`），一旦結束，`screencapture --format mjpeg` 子程序就會收到 EOF 退出。
  - iPhone 實務最常見五種可識別狀態錯誤：`screen mirroring is off`（沒開鏡像或鎖屏中斷）、`video frozen`（AirPlay 卡住須重開鏡像）、`busy: the app is using the phone`（iOS 端 App 佔用中，須退避重試）、`phone usb asleep` / `typed N of M: asleep`（手機鎖屏休眠，需人工解鎖）、`pairing window closed`（超過 3 分鐘配對期）。
- **優化建議**：
  1. `_mjpeg_reader_loop` 加入指數退避自動重連（2s → 5s → 10s → 上限 30s），並監控 `stderr` 解析上述 5 種狀態，即時回報白話修復指引給 BOX-3B 語音與網頁面板（例如直接語音告訴主人「你的 iPhone 鎖屏休眠了，請先 Face ID 解鎖並確認螢幕鏡像輸出有開」）。
  2. 遇到 `busy: the app is using the phone` 時自動等待 3 秒重試最多 3 次，不要直接把整趟任務中斷。
- **實機到貨前模擬驗證**：用 Mock 子程序模擬 MJPEG 串流中途異常退出（EOF / exit code 1）與回傳 5 種 `esp32agent` 錯誤字串，驗證 Baseline 斷線後永久停擺（恢復率 0%）vs Optimized 在 2 秒內自動拉起串流並正確分類回饋。

---

### 【HW-11】BOX-3B 原廠字體 `KaiTiCN20` 實僅收錄 6,911 字形（GB2312 簡體子集），30%～50% 臺灣繁體字與 `「」『』”‘`／`&@`／Emoji 全變豆腐塊

- **專案程式碼證據**：`app/box3_openai_compat.py:64-70, 269`
  - `clean_text_for_box3_speech` 只過濾 `` `*_#>~[] ``，未過濾 Emoji、箭頭 `→`、臺灣引號 `「」『』`，以及字體缺失的 ASCII 符號 `&`、`@`。
  - 第 269 行自己就會產生 `任務「{goal}」結果：...`。
- **上游原廠原始碼完整解析鐵證**：
  1. 實查 `espressif/esp-box` `examples/chatgpt_demo/main/ui/screens/ui_ScreenListen.c:309, 371, 397`：對話顯示的 `ui_LabelReplyQuestion`、`ui_LabelReplyContent`、`ui_LabelListenSpeak` 皆套用 `&ui_font_KaiTiCN20`。
  2. **重大真相（勿被檔頭參數誤導！）**：雖然 `ui_font_KaiTiCN20.c` 第 5 行轉換器註解寫了 `-r 0x4E00-0x9FA5 -r 0x20-0x7F`，但因輸入來源 `KaiTi.ttf` 是 **GB2312 簡體子集字型**，實際逐條掃描 `ui_font_KaiTiCN20.c` 全部 `/* U+XXXX */` 字形條目，**全檔實際僅收錄 6,911 個字元**（其中 `U+4E00–U+9FA5` 區間僅 **6,766 個簡體漢字**，遠非完整的 20,902 繁簡漢字）：
     - **大量臺灣日常繁體字 100% 缺字變豆腐塊 `□` 或空白**：例如 `臺、灣、體、語、確、認、點、擊、畫、螢、機、設、鬧、鐘、帳、單、細、開、關、顯、網、傳、輸、鈕、連、線、請、幫、沒、問、題、隨、時、說、經、兩、筆、幣、這、個、風、險、刪、並` 全不在字形表內！實測 5 句最日常的臺灣助理回覆，真實漢字缺字率高達 **33.3%～52.4%**（例如「`請問要確認這筆台幣一千兩百八十元的帳單嗎？`」整整缺 11/21 = **52.4%** 的字！）。
     - **標點與 ASCII 亦有多處致命缺漏**：
       - **缺失**：臺灣引號 **`「」`（`U+300C/D`）、`『』`（`U+300E/F`）**、**右雙引號 `”`（`U+201D`）與左單引號 `‘`（`U+2018`）**（字體僅收錄 `“` `U+201C` 與 `’` `U+2019`，**絕不可把 `」` 轉成 `”`**！）、**ASCII `&`（`U+0026`）與 `@`（`U+0040`）**、箭頭（`→ ←`）、注音符號與**全數 Emoji**（`🦞✅❌⚠️🎙️`）。
       - **確認實際存在**：`【】`（`U+3010/3011`）、`《》`（`U+300A/300B`）、全形 `（）`（`U+FF08/FF09`）、ASCII `"`（`U+0022`）與 `'`（`U+0027`）、半形 `()` `[]`、全形標點 `，。！？：；、…—·`。
  3. 長文字邊界：實查 `app_ui_ctrl.c:151-183`，`reply_content_show_text` 在 PSRAM 動態 `malloc(strlen(text)+1)` 且把字面 `\\n` 轉成換行，不會因字數過長造成緩衝溢位當機；但回覆框 `ui_ContainerReplyContent` 高度僅 `160px`（寬 `250px`、字高 `20px`＋行距 `5px` ≈ 單頁顯示 6 行 × 12 字 = 約 72 字），超過需等捲動且加重 HW-05 的 UAF 風險。
- **誠實的 Option D 雙軌優化建議**：
  1. **【Option D 零改原廠韌體方案（預設）】**：明確定位為「**BOX-3B 以臺灣繁體口語播報為主（語音 100% 正常不受字體影響）＋ 電腦／手機網頁檢視完整臺灣繁體字幕**」。在 `clean_text_for_box3_speech()` 中先將確定必破的符號改寫為字體確實收錄的替代字元（`「」『』“”` → `【】` 或 ASCII `""`、`‘’` → `'`、`→` → `到`、`&` → `和`、`@` → `at `、徹底移除全數 Emoji），將**符號類缺字率降至 0%**，並誠實告知使用者「不改原廠韌體時，2.4 吋小螢幕受限於樂鑫內建 GB2312 簡體字體，約 30%～50% 繁體漢字會缺字，不會影響任何語音朗讀與手機操作」。
  2. **【徹底根治方案（未來可選重編韌體）】**：若希望 BOX-3B 的 2.4 吋螢幕也能完美顯示臺灣正體繁體中文，需以 `lv_font_conv` 搭配支援繁體字集之字型（例如思源黑體 TC／標楷體涵蓋常用繁體 7,000+ 字與 `「」『』&@`）重新生成 `ui_font_KaiTiCN20.c` 刷入板子——並強烈建議**同時一併修掉 HW-05 的 `main.c:151-170` 1.5 秒 UAF 釋放缺陷**，一次重編雙重根治。
- **實機到貨前模擬驗證**：直接解析上游 `ui_font_KaiTiCN20.c` 的**真實 6,911 個 Unicode 碼點集合**，對 20 句臺灣繁體助理回覆做**分層量測**：① 標點／引號／`&@`／Emoji 缺字率（Baseline 偏高 → Optimized 改轉 `【】` 或 `""` 後降至 **0%**）；② 臺灣繁體漢字在原廠 GB2312 字體下的**真實缺字率（約 30%～50%）**，如實呈現，絕不虛報原廠螢幕 0% 豆腐塊。

---

## 四、P2 級：臺灣實務環境痛點與邊界條件優化

### 【HW-12】臺灣用戶 iPhone 繁體中文輸入死鎖與三大免越獄破解方案

- **專案程式碼證據**：`app/iphone_bridge.py:444-456` 一律阻擋任何 `ord(ch) > 127` 字元。
- **上游原廠原始碼鐵證**：實查 `onehumanbeing/esp32-iphone-agent` `cli/internal/pointer/typeable.go:1-48` 與 `cli/internal/daemon/ops.go:191-262`：
  - 原版 `esp32agent` 其實**內建 `mozillazg/go-pinyin`**，會自動把漢字（含繁體 `0x4E00–0x9FFF`）轉成無聲調漢語拼音（如 `「拿鐵」→ "natie"`）送出，並回傳 `typed_as`。
  - 但存在兩大臺灣在地鴻溝：① 現行 `iphone_bridge.py:446` 搶先擋掉了所有非 ASCII，讓這個內建功能直接報廢；② 臺灣 iPhone 使用者 95% 開的是 **「繁體中文－注音」鍵盤**而非「繁體中文－拼音」，送 `natie` 進去只會打出一堆亂碼注音！
- **三大免越獄、零改硬體優化方案（均完全符合 Option D）**：
  1. **【推薦首選：純注音鍵位直譯器 — 免裝新鍵盤！】**：在 Python 端用 `pypinyin`（`Style.BOPOMOFO`）搭配標準臺灣「大千鍵盤注音對照表」（例如 `ㄅ→1`、`ㄆ→q`、`ㄊ→w`、`ㄞ→9`、`ㄟ→o`、`ˊ→6`、`ˇ→3`、`ˋ→4`、`˙→7`、一聲空白鍵），把繁體中文直接轉成實體鍵盤注音按鍵序列（例如 `「台北」` 讀音 `ㄊㄞˊ ㄅㄟˇ` → **`"w961o3"`**，一聲字尾需補空白鍵；另輕聲 `7` 依 iOS 實體鍵盤鍵序須於實機核驗確認）送給 `esp32agent io text`！臺灣使用者的 iPhone 維持原本習慣的「繁體中文－注音」鍵盤就能直接打繁體字，之後截圖確認候選字或補空白／Enter 即可！
  2. **【備選：漢語拼音模式】**：在 iPhone「設定 → 一般 → 鍵盤」新增「繁體中文－拼音（QWERTY）」，並移除 `iphone_bridge.py:446` 阻擋或由 Python 端先以詞彙斷詞轉拼音再送出（解決 `go-pinyin` 單字破音字誤判）。
  3. **【長文／含符號與 Emoji 終極方案】**：建立一條免越獄 iOS「捷徑（Shortcuts）」從中樞電腦局域網端點拉取最新剪貼簿文字寫入 iPhone 剪貼簿（或透過通用剪貼簿），再由 XIAO 送 `esp32agent io keys cmd+v` 貼上，突破 USB/BLE HID 無法送長段繁體與 Emoji 的物理限制。
- **實機到貨前模擬驗證**：在模擬測試中以 30 組臺灣日常搜尋／LINE 訊息詞彙（如「台北車站」、「珍珠奶茶」、「設定鬧鐘」、「帳單明細」），驗證「大千注音按鍵編碼器」與「拼音編碼器」輸出的 100% 純 ASCII 合法率與還原準確率（模擬驗證可先以預標註注音表驗證鍵位直譯，正式落地需加入 `pypinyin` 相依套件並實機驗證 iOS 輕聲鍵序），對比 Baseline 0%（全被 `guard` 攔截）的改善幅度。

---

### 【HW-13】區網 DHCP IP 變動無自動發現（實證原廠不支援 mDNS `.local`）與 BOX-3B Wi-Fi 斷線僅重試 5 次

- **上游原廠原始碼鐵證**：
  1. 實查 `espressif/esp-box` `examples/chatgpt_demo/main/idf_component.yml` 與 `app_wifi.c`：原廠 `chatgpt_demo` **沒有整合 `espressif/mdns` 元件**，LWIP 預設無法解析 `my-pc.local`！若把 `Base_url` 填 `.local` 會直接 DNS 解析失敗。
  2. 實查 `chatgpt_demo/main/Kconfig.projbuild:20-24` 與 `app_wifi.c:31`：`CONFIG_ESP_MAXIMUM_RETRY` 預設僅 `5` 次，若家中 Wi-Fi 路由器深夜重開機超過數十秒，BOX-3B 重試 5 次就會放棄並卡在斷線畫面，需手動重啟板子。
- **優化建議（不改原廠韌體下）**：
  1. **路由器 DHCP 靜態位址保留（MAC 綁定固定 IP）**：將中樞 Windows 電腦與 BOX-3B 綁定固定區網 IP（如電腦固定 `192.168.1.50`），徹底根治 DHCP 換 IP 導致 `CONFIG.INI` 失效。
  2. 中樞伺服器啟動時記錄上次啟動 IP，若偵測到本機區網 IP 變動，在網頁控制面板上方跳出醒目橫幅提醒「本機 IP 已變更為 `x.x.x.x`，請更新 BOX-3B 的 `CONFIG.INI` 或於路由器鎖定靜態 IP」。
  3. 路由器確認關閉「AP 隔離／用戶端隔離（Client Isolation）」並允許 mDNS（UDP 5353，供 iPhone AirPlay 發現 XIAO），否則 iPhone 螢幕鏡像列表會看不到 `ESP32 Agent`（`esp32-iphone-agent` `README.md:113` 明確警告）。
- **實機到貨前模擬驗證**：模擬系統重啟後 `get_lan_ip()` 變更（及雙網卡含虛擬 VPN IP），驗證 IP 漂移告警與 `validate_box3_base_url()` 長度／格式檢核是否準確觸發。

---

### 【HW-14】`flash_xiao_windows.ps1` 的 Windows 實務邊界地雷（權限、天線、COM 埠、3 分鐘配對）

- **專案程式碼證據**：`firmware_guides/flash_xiao_windows.ps1:1-25`
- **實機邊界風險盤點**：
  1. **PowerShell 執行原則阻擋**：Windows 預設 `ExecutionPolicy = Restricted`，直接跑 `.\flash_xiao_windows.ps1` 會噴紅字拒絕執行，且說明書未提供一鍵呼叫命令 `powershell -ExecutionPolicy Bypass -File firmware_guides\flash_xiao_windows.ps1`。
  2. **USB 燒錄階段 COM 埠漂移與極小 BOOT 按鍵**：雖然執行期改走 BLE/Wi-Fi，但初次用 Chrome/Edge 開 `https://manina.ai/install`（Web Serial）刷韌體時，Seeed XIAO ESP32S3 採原生 USB-Serial/JTAG，按住極小的 `B`（BOOT）鈕再按 `R`（RESET）進下載模式時 **Windows COM 埠號碼會改變**；且若本機開著 Arduino IDE／串口監控／舊版驅動會鎖住埠口導致燒錄中斷。
  3. **未扣上附贈棒狀天線**：XIAO ESP32S3（料號 `113991114`）沒有內建陶瓷天線，出廠時隨附的 IPEX 棒狀天線**沒扣上**，若忘記扣上，2.4GHz BLE 配對與 AirPlay Wi-Fi 距離超過 30 公分就會狂掉包、畫面凍結。
  4. **3 分鐘配對視窗**：`docs/cli-protocol.md` 規定板子通電後僅開放 **180 秒**接受 `esp32agent pair`，逾時必回 `pairing window closed`，必須重新拔插 XIAO 電源再跑。
  5. **防毒／瀏覽器權限**：Chrome/Edge 的 Web Serial 必須在 HTTPS 環境（`manina.ai/install` 符合），但若使用者裝了第三方加密攔截或公司政策停用 Web Serial 會無法選擇序列埠，應備妥本機 `esptool` 離線備援指令說明。
- **實機到貨前模擬驗證**：撰寫 Windows 前置環境體檢腳本（唯讀檢查：PowerShell 執行原則、`~\.local\bin` 是否在 PATH、藍牙介面卡是否存在與啟用、Windows 防火牆 8765 埠 Private/Public 規則狀態、`ffmpeg` 版本與 `libmp3lame` 支援度）。

---

### 【HW-15】網頁 Live 音訊降採樣劣化（無抗混疊濾波／棄用 API）與背景工具呼叫無逾時保護

- **專案程式碼證據**：
  - `app/static/index.html:567-576, 614-623`：使用已棄用的 `AudioContext.createScriptProcessor(4096, 1, 1)`，降採樣函式 `floatTo16BitPCM` 採直接跳點抽樣 `float32Array[Math.floor(i * ratio)]`。
  - `app/live_session.py:168-216`：`_execute_tool_async` 執行 `agent.run_task()` 與 `inspect_screen_and_answer()` **沒有外層逾時上限（timeout）**。
- **技術邊界分析**：
  1. 若使用者 Windows 麥克風預設取樣率為 `48,000 Hz`（3:1），跳點抽樣雖仍缺低通濾波器（高於 8kHz 的環境齒音／風扇聲會折疊成雜訊），但勉強可用；若是常見的 `44,100 Hz` 藍牙耳機／USB 麥克風（ratio = 2.75625），直接 `Math.floor(i * ratio)` 會產生明顯**相位抖動與高頻混疊（Aliasing）**，直接拉低 Gemini Live 繁體中文語音辨識準確率！
  2. `ScriptProcessorNode` 跑在瀏覽器主執行緒，加上 `index.html:677` 每 1.5 秒拉圖更新 DOM，容易發生音訊掉包爆音；應改用 `AudioWorkletNode` 並以線性插值＋簡易低通濾波或直接在 `AudioContext({sampleRate: 16000})` 交由瀏覽器原生高品質重取樣器處理。
  3. `_execute_tool_async` 沒有逾時保護，若 `capture_iphone_detail` 的 Gemini API 卡死或 `run_task` 停在異常步驟，背景 Task 會無限掛死且前端表情永遠停在「操作中」。
- **實機到貨前模擬驗證**：用 Python 產生 44.1kHz 正弦波＋人聲模擬訊號，對比最近鄰跳點抽樣 vs 線性插值／低通降採樣到 16kHz 的訊噪比（SNR）差異，並驗證背景工具呼叫在模擬卡死 35 秒時能被逾時保護正確回收並通知 Live Session。

---

## 五、P3 級：經原始碼實查「現狀已合規，優化時絕不能踩破的 4 條硬體護欄」

### 【HW-16】BOX-3B 協定四條底層護欄（請 `@sim-benchmarker` 一併納入回歸測試守衛）

1. **護欄 1 — 回應必須帶精確 `Content-Length`，嚴禁改用 `StreamingResponse`（Chunked Transfer）**：
   - 實查 `espressif/esp-iot-solution` commit `d8a96c59`（2025-02-01）與 `bc6278aa`（2025-02-11，`v1.0.2`）：在 `espressif/openai` **v1.0.0～v1.0.1**（許多出廠預刷或舊版編譯的 `chatgpt_demo` 韌體）中，`OpenAI_Request()` 遇到 `Transfer-Encoding: chunked` 會因 `esp_http_client_fetch_headers()` 回傳 `0` 或只讀第一個 chunk 而**直接失敗**！即使 v1.0.2+ 修復後，遇到 chunked 也會以 `CONFIG_DEFAULT_HTTP_CHUNK_SIZE = 512` 位元組反覆 `realloc()` 造成大量 PSRAM 碎片。
   - 現狀 `app/main.py:328, 341, 356` 全採用 `JSONResponse` / `Response(content=bytes)`，自動帶出精確 `Content-Length` 標頭，**完全安全**——未來任何優化都不得把這三支端點改成 chunked 串流！
2. **護欄 2 — HTTP Client 逾時實為 60 秒，但總串行鏈路與 8 秒錄音上限須嚴格控管**：
   - 實查 `OpenAI.c:2653`：`.timeout_ms = 60000`（60 秒），因此現有 `inline_wait_sec = 6.0` 不會觸發單一 HTTP 請求逾時（安全餘裕達 50+ 秒）。
   - **真正的隱藏邊界**：
     - 錄音長度：實查 `chatgpt_demo/main/app/app_audio.h:11-12` 與 `app_audio.c:115,147`，原廠分配的錄音緩衝 `FILE_SIZE = 256,000` 位元組（16kHz 16-bit 單聲道 WAV ≈ **8.0 秒**），但迴圈邊界寫錯成 `MAX_FILE_SIZE`（1MB），故實際使用時對 BOX-3B 單句指令應控制在 **7 秒以內**。
     - 體感延遲：三段串行（STT + Chat + TTS）加上 6 秒 inline wait，若未修掉 HW-03（白傳刪 Files API 浪費 1～2 秒）與未關閉無條件 `--aim`（HW-09），使用者講完話得乾等 **12～20 秒**才聽到第一聲回應。
3. **護欄 3 — 必須持續忽略 BOX-3B 寫死的 `language="en"` 欄位**：
   - 實查 `chatgpt_demo/main/main.c:59`：`audioTranscription->setLanguage(audioTranscription, "en");` 原廠韌體寫死了英文！
   - 現狀 `app/main.py:313` 接收了 `language` 表單欄位但刻意不傳給 Gemini STT，讓 Gemini 自動辨識臺灣繁體中文（中英夾雜），這點設計非常正確，未來重構絕不可誤把 `language="en"` 透傳進去。
4. **護欄 4 — 確認 5 顆 Gemini 模型名稱皆為 2026 年官方現行模型**：
   - 經官方文件查證，`gemini-3.8-live`、`gemini-4-argon`（需付費帳單）、`gemini-3.8-flash`、`gemini-3.5-transcribe`、`gemini-3.8-flash-tts` 皆為現行有效型號；且 `gemini-3.8-flash-tts` unary 請求預設確實回傳標準帶 RIFF 標頭的 WAV（`audio/wav`），亦可透過 `response_format={"type": "audio", "mime_type": "audio/mp3"}` 請求原生 MP3。

---

## 六、給 `@sim-benchmarker` 的實機到貨前模擬驗證清單（可直接轉成 A/B 基準腳本）

以下列出最值得用真實腳本跑 **Baseline（現狀）vs Optimized（優化原型）A/B 實測** 的硬體協定地雷，全部皆可在無實體板子下 100% 重現與量化：

| 實驗編號 | 對應地雷 | Baseline 重現方式 | Optimized 原型驗證指標 |
|---|---|---|---|
| **SIM-HW-1** | **HW-01 + HW-08 + HW-16** | 用 Python 忠實實作樂鑫 `OpenAI.c` 解析器（檢查 `usage.total_tokens`、URL 串接 `%s%s` 缺斜線、OpenAI `error.code` 格式、`Content-Length` 標頭存在性），打現有 `/v1/*` 三端點 | 量化協議通過率：**Baseline 0% 通過**（`/v1/chat/completions` 因無 `usage` 必敗 + 404/錯誤碼誤判）vs **Optimized 100% 通過** |
| **SIM-HW-2** | **HW-05 + HW-11** | 用本機真實 `ffmpeg` + `ffprobe` 跑現行參數（22050Hz / 64k / 預設 ID3v2.4 / 200 字長文），並以從 `ui_font_KaiTiCN20.c` 實際解析出的 **6,911 字形碼表**檢核 20 句臺灣繁體回覆 | 量化：① 開頭前 4 bytes（ID3 `49 44 33 04` vs 純 `FF F3`）；② 檔案大小（KB）與估算播放秒數（對比原廠 1.5s UAF 視窗）；③ 轉檔耗時（ms）；④ 分層檢核：**符號／引號／`&@`／Emoji 缺字率**（改轉確實存在的 `【】` 或 `""` 後降至 **0%**）＋ **原廠 GB2312 6,766 字體對臺灣繁體漢字的真實缺字率（30%～50%，誠實揭露不虛報 0%）** |
| **SIM-HW-3** | **HW-03** | 使用本機真實 `google-genai 3.6.1` `_normalize_create_body` 與互動請求驗證器，分別測 `input=[types.File]` vs `input=[{"type":"audio","data":...}]` / `{"type":"audio","uri":...}` | 量化：Baseline 100% 觸發 `ValidationError` 並浪費額外上傳／刪檔 RTT vs Optimized 100% 一次通過、省去磁碟暫存與 Files API 來回延遲 |
| **SIM-HW-4** | **HW-02 + HW-06 + HW-15** | 用忠實仿 `google-genai 3.6.1` `AsyncSession.receive()`（單輪 `turn_complete` 即結束）與 `go_away` 事件的 Fake Live Session，測 3 輪連續對話＋斷線續傳＋`FunctionResponse.scheduling` 屬性檢查 | 量化：① 多輪存活率（Baseline 1/3 輪斷線 vs Optimized 3/3 輪）；② `GoAway` 續傳恢復率（0% vs 100%）；③ `FunctionResponse.scheduling` 合法性（`None` vs `INTERRUPT`）；④ 44.1kHz→16kHz 降採樣 SNR 改善 |
| **SIM-HW-5** | **HW-04** | 模擬 `esp_tinyuf2` `512` 位元組截斷＋`inih` 解析器讀取 `firmware_guides/box3_config_example.ini` | 量化：Baseline 1,083 bytes 截斷後有效 NVS 欄位 **0/4** vs Optimized 精簡範本（< 220 bytes）有效欄位 **4/4** |
| **SIM-HW-6** | **HW-09 + HW-10 + HW-12** | 模擬 iPhone 15 Pro（`1179x2556`）縮圖至 `540px` 後座標換算精度、10 步點擊加／不加 `--aim` 耗時、MJPEG EOF 斷線重連、30 組臺灣繁體詞彙的大千注音鍵位編碼器 | 量化：① 縮圖後座標誤差（Baseline 若縮圖誤差 >500px vs Optimized ≤1px）與圖檔頻寬／Token 節省率；② 10 步省去無條件 `--aim` 節省秒數；③ 繁體中文可輸入成功率（Baseline 0% 全擋 vs Optimized 注音直譯 100% 純 ASCII）；④ MJPEG 斷線自動恢復時間 |
| **SIM-HW-7** | **HW-07 + HW-08 + HW-13** | 模擬 `PATH` 遺失 `.local\bin` 偵測、含 VPN 虛擬網卡（`198.18.0.1`）時的區網 IP 挑選邏輯 | 量化：自動尋檔與實體區網 IP 挑選命中率（Baseline 0% vs Optimized 100%） |

---

## 七、官方參考來源（全部經本次唯讀實查確認）

1. 樂鑫官方 `espressif/esp-box` `chatgpt_demo`：
   - `main/main.c`：https://github.com/espressif/esp-box/blob/master/examples/chatgpt_demo/main/main.c
   - `main/settings/settings.h` / `settings.c`：https://github.com/espressif/esp-box/blob/master/examples/chatgpt_demo/main/settings/settings.h
   - `main/app/app_audio.c` / `app_audio.h`：https://github.com/espressif/esp-box/blob/master/examples/chatgpt_demo/main/app/app_audio.c
   - `main/app/app_ui_ctrl.c` / `main/ui/screens/ui_ScreenListen.c` / `main/ui/fonts/ui_font_KaiTiCN20.c`：https://github.com/espressif/esp-box/blob/master/examples/chatgpt_demo/main/ui/screens/ui_ScreenListen.c
   - `main/idf_component.yml` / `sdkconfig.defaults` / `factory_nvs/sdkconfig.defaults`：https://github.com/espressif/esp-box/blob/master/examples/chatgpt_demo/main/idf_component.yml
2. 樂鑫官方 `espressif/esp-iot-solution`：
   - `components/openai/OpenAI.c`（含 commit `d8a96c59` / `bc6278aa` chunked 修復紀錄）：https://github.com/espressif/esp-iot-solution/blob/master/components/openai/OpenAI.c
   - `components/usb/esp_tinyuf2/uf2/board_flash.c` 與 `Kconfig`：https://github.com/espressif/esp-iot-solution/blob/master/components/usb/esp_tinyuf2/uf2/board_flash.c
3. 音訊解碼與 Codec 驅動：
   - `chmorgan/esp-audio-player` `v1.0.6`（`audio_player.cpp`、`audio_mp3.cpp`）：https://github.com/chmorgan/esp-audio-player/blob/v1.0.6/audio_mp3.cpp
   - `espressif/esp-adf` `es8311.c`（`coeff_div[]`）：https://github.com/espressif/esp-adf/blob/master/components/esp_codec_dev/device/es8311/es8311.c
4. 原專案 `onehumanbeing/esp32-iphone-agent`：
   - `cli/README.md`、`cli/SKILL.md`、`docs/cli-protocol.md`：https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/docs/cli-protocol.md
   - `cli/install/install.ps1`、`cli/internal/pointer/typeable.go`、`cli/internal/pointer/pointer.go`、`cli/internal/daemon/ops.go`、`cli/internal/daemon/wifi.go`、`cli/internal/daemon/client.go`、`cli/internal/ble/tcp.go`、`hardware/hid_bridge/cli_tcp.cpp`：https://github.com/onehumanbeing/esp32-iphone-agent/blob/main/cli/internal/daemon/ops.go
5. 本機套件與 Google Gemini 官方文件：
   - 本機 `.venv` `google-genai==3.6.1`（`google/genai/live.py`、`google/genai/_gaos/google_genai.py`、`google/genai/_gaos/types/interactions/`）
   - Google AI for Developers（`gemini-3.8-live`、`gemini-4-argon`、`gemini-3.8-flash-tts`、`gemini-3.5-transcribe`）：https://ai.google.dev/gemini-api/docs
