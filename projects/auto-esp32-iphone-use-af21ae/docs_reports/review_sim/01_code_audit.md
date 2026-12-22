# 樂鑫 ESP32-S3-BOX-3B × Seeed XIAO ESP32S3 × Gemini 三核 iPhone Agent 深度程式碼健檢報告

> **審查角色**：後端、前端與部署腳本深度程式碼健檢員（`code-auditor`）  
> **審查範圍**：`%USERPROFILE%\.gemini\antigravity\scratch\esp32-box3-iphone-agent\`（全專案唯讀靜態審查 + 真實虛擬環境 `.venv` 套件 `google-genai 3.6.1`、`fastapi 0.165.0`、`uvicorn 0.54.0`、`Pillow 13.0.0` 行為驗證）  
> **架構前提**：維持使用者選定的 **Option D**（現有雙板 + Windows 中樞 + Google Gemini 三核免越獄控制 iPhone，不改硬體、不修改原專案檔案）

---

## 一、總體健康度摘要

現有原型把「雙板無線分工＋安全確認閘門＋無硬體模擬模式＋7 項基礎測試」都先搭起來了，整體概念清楚；但逐行核對程式碼並對照 `.venv` 裡真實的 `google-genai 3.6.1` 軟體開發套件（SDK）原始碼後，發現專案隱藏了 **5 個會直接讓核心功能當場失效或發生重大安全事故的致命缺陷（Critical）**、**11 個高危缺陷（High）**、**7 個中危優化點（Medium）** 與 **4 個低危改善項（Low）**。

特別提醒：既有 7 個單元測試全部通過，是因為測試使用了過於簡化的 `FakeGeminiClient`（跳過真實 SDK 結構驗證，也沒有跑過 `LiveVoiceVisionBridge.run()` 或併發情境），導致多個「實機 100% 必爆」的地雷完全被遮住。

| 嚴重等級 | 數量 | 最核心衝擊一句話總結 |
|---|---:|---|
| **Critical（致命）** | 5 | Live 語音講完第一句就斷線兼砍死控手機任務；BOX-3 語音轉文字（STT）呼叫 `gemini-3.5-transcribe` 100% 必爆驗錯白耗 1～2 秒；非同步工具插播欄位寫錯導致無效；控手機無併發鎖會亂點且緊急停止失效；區網 `0.0.0.0` 全開放零認證且可盜刷金鑰／自動放行付款 |
| **High（高危）** | 11 | 語音講「不要確認」竟誤判成「放行刷卡」；主事件迴圈同步跑圖片編解碼造成語音卡頓；MJPEG 串流 `stderr` 管線死鎖與緩衝區記憶體洩漏（OOM）；每次重建 `genai.Client`（無連線複用、`timeout=None` 永久掛死、無 429/500 重試）；Live 畫面無去重狂燒 Token；Live 沒寫自動重連；前端跨站腳本攻擊（XSS）與音訊混疊；Windows 路徑含空白直接炸掉 `INSTALL.bat`、`START.bat` 無視 `.env` |
| **Medium（中危）** | 7 | 視覺操控原圖直傳無縮放、卡關無早停；安全關鍵字掃 `screen_summary` 造成大量假陽性；實機狀態每 5 秒起一次子行程搶埠；`join_wifi` 逾時訊息洩漏明文 Wi-Fi 密碼；前端毫秒延遲剛測完就被自己清掉、輪詢無節流會堆積、安全橫幅不會自動關閉；BOX-3 畸形 JSON 直接噴 500 |
| **Low（低危）** | 4 | 批次檔命令列明文傳金鑰、遠端 `irm \| iex` 無版本鎖定、`requirements.txt` 未鎖定主版本上限、既有測試含無效斷言分支與盲區 |

---

## 二、Critical（致命級缺陷：上線必爆或重大安全事故）

### [C-01] Gemini Live `session.receive()` 單層迴圈導致「講完第一句就斷線，並當場砍死正在操作 iPhone 的背景任務」
- **精確位置**：`app/live_session.py:244-318`（連動 `app/main.py:255-293`、`app/live_session.py:120-124`）
- **問題現況與根因**：
  - 經直接檢視本機 `.venv` 的 `google-genai 3.6.1` 原始碼（`google.genai.live.AsyncSession.receive` 與 `_is_interaction_complete`），官方 SDK 設計為「**單一對話回合結束就跳出疊代器**」：只要收到 `server_content.turn_complete == True`（或 `interaction_status == IDLE`），`session.receive()` 就會執行 `break` 結束迴圈。
  - 然而 `app/live_session.py:244` 只寫了單層 `async for response in session.receive():`，外層完全沒有 `while not self._stop_event.is_set():`。
  - **實際災難流程**：使用者跟小龍蝦講第一句話「幫我打開設定」→ AI 觸發 `control_iphone` 背景任務並口頭回覆「沒問題，我現在幫你操作」→ AI 說完送出 `turn_complete=True` → `session.receive()` 立刻退出 → 程式掉進 `finally:`（第 309-318 行）執行 `self._stop_event.set()`、`pump_task.cancel()`，並把 `self._bg_tasks` 裡**剛啟動的 `control_iphone` 背景任務直接 `t.cancel()` 砍死**，最後設 `self._session = None`！
  - 更糟的是，`app/main.py:255-293` 的 `ws_live` 沒有監看 `runner` 是否已結束或報錯，前端 WebSocket 仍顯示「已連線」，使用者接著講的第二句、第三句語音全部被 `app/live_session.py:121` 的 `if self._session` 靜默吃掉，形成徹底假死。
- **建議優化方案**：
  1. 在 `session` 區塊內改為 `while not self._stop_event.is_set(): async for response in session.receive(): ...`（若收到空/正常 EOF 才交由外層重連）。
  2. 在 `app/main.py:255-293` 使用 `asyncio.wait({recv_task, runner}, return_when=asyncio.FIRST_COMPLETED)` 監看雙向生命週期，只要 `runner` 異常結束立刻送出錯誤 JSON 並主動關閉 WebSocket，絕不留假死連線。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：用符合真實 `google-genai 3.6.1` 行為的 `FakeLiveSession`（第 1 輪 yield `tool_call(control_iphone)` + `turn_complete=True` 後結束 `receive()` 疊代器），實測第 1 輪結束後：(a) 執行中的背景任務遭 `CancelledError` 強制終止；(b) 第 2 輪傳入的 `send_user_pcm16k` / `send_user_text` 丟包率 100%（`_session is None`）。
  - **Optimized 驗證**：套用雙層迴圈與雙向監看後，連續跑 5 輪多輪對話＋並行背景任務，驗證背景任務完成率 100%、第 2～5 輪互動成功且 0 丟包。

---

### [C-02] BOX-3 語音轉文字（STT）誤傳 `[types.File]` 給 `interactions.create`，真實 SDK 100% 必定炸 `ValidationError`，導致 `gemini-3.5-transcribe` 完全失效並每次浪費 1～2 秒
- **精確位置**：`app/box3_openai_compat.py:136-163`（測試盲區：`tests/test_architecture_validation.py:58-76`）
- **問題現況與根因**：
  - `app/box3_openai_compat.py:143-147` 先寫入本機暫存檔、上傳到 Google Files API 取得 `uploaded`（型別為 `google.genai.types.File`），再直接呼叫 `client.interactions.create(model="gemini-3.5-transcribe", input=[uploaded])`。
  - **經本機 `.venv` 真實 `google-genai 3.6.1` 離線驗證**：`interactions.create` 的 Pydantic 驗證器**不接受 `types.File` 物件**（必須是含 `type="audio"` 的 `AudioContent` 字典，例如 `{"type": "audio", "uri": uploaded.uri, "mime_type": mime_type}` 或 inline `{"type": "audio", "data": b64, "mime_type": mime_type}`），當場在本地端噴出 **65 條 `pydantic.ValidationError`**！
  - 第 151-152 行的 `except Exception: pass` 把這個 100% 必爆的錯誤完全靜默吞掉！
  - **結果**：每次樂鑫 BOX-3 送出語音，都會白白「寫磁碟暫存檔 → 跨網上傳 Google Files API → 本地驗錯炸裂 → 跨網呼叫 `files.delete` 刪檔 → 刪本地暫存檔 → 被迫 fallback 回 `gemini-3.8-flash`」。`gemini-3.5-transcribe` 實際上**從未成功執行過一次**，還白白多拖慢 2 次網路往返時間（RTT）與磁碟輸入／輸出（I/O）！
- **建議優化方案**：
  1. BOX-3 錄音檔通常僅數十 KB～數百 KB（16kHz 單聲道 WAV 每秒約 32KB），對小型音檔（如 `< 10MB`）直接以 inline `{"type": "audio", "data": b64, "mime_type": mime_type}` 傳給 `gemini-3.5-transcribe`，**完全省掉磁碟讀寫與 `files.upload` / `files.delete` 兩次網路請求**。
  2. 大檔才走 Files API，且改用經 SDK 驗證合法的 `{"type": "audio", "uri": uploaded.uri, "mime_type": mime_type}`；同時記錄結構化警告日誌，禁止靜默 `except Exception: pass`。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：用真實 `google.genai.interactions` Pydantic 模型驗證器測試 `input=[types.File(...)]`（必定觸發 `ValidationError`），並模擬每次 `upload`（350ms）+ `delete`（250ms）+ 磁碟寫刪延遲，實測現狀每次 STT 必失敗退回且多耗 600ms+ 額外延遲與 2 次多餘 API 呼叫。
  - **Optimized 驗證**：改用合法 `AudioContent` inline base64（與 URI 兩種格式皆通過真實 `interactions.AudioContent.model_validate`），對比延遲下降幅度、磁碟寫入次數（從 1 降至 0）與額外 API 呼叫次數（從 2 降至 0）。

---

### [C-03] Gemini Live 非同步工具回報把 `scheduling` 塞錯欄位，`INTERRUPT` 主動語音播報完全失效
- **精確位置**：`app/live_session.py:181-213`
- **問題現況與根因**：
  - 專案標榜「一邊聊天、背景控完 iPhone 後立刻插播結果」，因此程式碼在 `app/live_session.py:186, 196, 200, 202` 把 `"scheduling": "INTERRUPT"`（或 `"WHEN_IDLE"`）寫進了 `payload` 字典裡。
  - **經查本機 `google-genai 3.6.1` 的 `types.FunctionResponse.model_fields`**：`scheduling` 是 `types.FunctionResponse` 的**頂層欄位**（型別 `Optional[types.FunctionResponseScheduling]`，枚舉含 `INTERRUPT`、`WHEN_IDLE`、`SILENT`），並非 `response` 字典裡的鍵！
  - 第 207-211 行建立 `types.FunctionResponse(id=call_id, name=name, response=payload)` 沒有傳入 `scheduling=...`，導致送給 Google 伺服器的 `scheduling` 欄位永遠是 `None`（未指定），非同步插播機制完全失靈。
  - 連帶問題：第 215-216 行 `_execute_tool_async` 若發生未預期例外，只送了 `error` 給前端，**未回傳 `FunctionResponse` 給 Gemini Live**，會造成該次 `tool_call` 在 Gemini 伺服器端永久懸掛。
- **建議優化方案**：
  1. 將 `scheduling` 抽出為頂層參數：`types.FunctionResponse(id=call_id, name=name, response=payload, scheduling=types.FunctionResponseScheduling.INTERRUPT)`（未知工具用 `WHEN_IDLE`）。
  2. 在 `except Exception` 分支也務必回送 `{"ok": False, "error": str(exc)}` 的 `FunctionResponse` 避免模型永久等待工具回應。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：實測現狀建立的 `types.FunctionResponse` 序列化 JSON，驗證頂層 `scheduling` 為 `None` 且錯誤發生時 0 筆 `send_tool_response` 被送出。
  - **Optimized 驗證**：驗證優化後 `model_dump(exclude_none=True)` 確實包含頂層 `"scheduling": "INTERRUPT"`，且工具例外時仍正確閉環回送錯誤 `FunctionResponse`。

---

### [C-04] `DualModelVisionAgent.run_task()` 缺乏併發互斥鎖（Lock），多重請求會同時亂點實體 iPhone 並讓緊急停止失效
- **精確位置**：`app/vision_agent.py:183-196`、`297-318`、`538-539`（連動 `app/box3_openai_compat.py:250, 266-273`、`app/main.py:207-214`）
- **問題現況與根因**：
  - `DualModelVisionAgent` 管理的是**同一支實體 iPhone 與同一塊 Seeed XIAO ESP32S3**，但 `run_task()` 完全沒有 `asyncio.Lock` 保護，只靠普通布林值 `self._running` 與 `self._cancel_flag`。
  - 當兩個請求同時觸發（例如：網頁連按兩次「自動操控」、或 BOX-3 剛派發背景任務、網頁或 Live 又啟動第二個任務）：
    1. 任務 B 在 `app/vision_agent.py:310` 把 `self._cancel_flag = False` 重置，**直接蓋掉使用者對任務 A 發出的緊急停止訊號**！
    2. 任務 A 和任務 B 交叉送出 `tap`、`swipe`、`type`，在真實 iPhone 上亂點甚至誤點刪除／送出按鈕。
    3. 只要較短的任務先結束，`app/vision_agent.py:539` 的 `finally: self._running = False` 就把狀態改成「沒有任務在跑」，即使另一個任務仍在狂點 iPhone，此時對 BOX-3 喊「停止操作」（檢查 `self.agent.is_running`，`app/box3_openai_compat.py:250`）**完全無效**！
- **建議優化方案**：
  1. 在 `DualModelVisionAgent` 加入 `self._task_lock = asyncio.Lock()` 與獨立的單次任務取消事件（`asyncio.Event` 或 `task_id`），同一時間只允許一個操控任務執行；新任務進來時可選「明確拒絕（回報目前正在執行的任務目標）」或「安全取消舊任務並等其完全釋放鎖後再啟動」。
  2. `Box3GeminiGateway`（`app/box3_openai_compat.py:272-273`）禁止直接覆寫未完成的 `self._bg_task`，並加上完成回呼捕捉例外寫入 `_last_task_summary`。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：以 `asyncio.gather` 併發啟動 2 個 3 步 `run_task` 並在第 1 步送出 `request_stop()`，實測：(a) 動作序列互相交錯亂序；(b) 任務 A 結束後 `is_running` 變成 `False` 但任務 B 仍繼續點擊；(c) 任務 B 重置 `_cancel_flag` 使停止指令失效。
  - **Optimized 驗證**：同樣併發壓測下，驗證互斥執行（0 交錯動作）、`is_running` 狀態 100% 精準、緊急停止 100% 生效。

---

### [C-05] 監聽 `0.0.0.0` 全區網開放卻零認證：任何同網段裝置或惡意網頁都可盜刷付費 API Key、覆寫 `.env`、遙控 iPhone 並自動放行付款
- **精確位置**：
  - `app/config.py:129, 174-183`（`resolve_api_key` 忽略無效 Bearer 直接使用伺服器付費金鑰）
  - `app/main.py:70-91`（`/api/status` 零認證直接洩漏進行中的 `confirmation_id`）
  - `app/main.py:99-129`（`/api/verify-key` 零認證且不驗成敗就覆寫 `.env`）
  - `app/main.py:161-294`（控手機、改 Wi-Fi、放行確認、`/ws/live` 全部零認證且無 Origin 防護）
  - `START.bat:13`（強制綁定 `--host 0.0.0.0 --port 8765`）
- **問題現況與根因**：
  1. **付費金鑰盜刷漏洞**：`app/config.py:179-180` 只要伺服器 `.env` 有設定 `GEMINI_API_KEY`，`resolve_api_key()` 就**完全不檢查 `Authorization` 標頭**直接放行！同一個 Wi-Fi 下任何裝置不需帶任何密碼就能免費打 `/v1/chat/completions`、`/v1/audio/speech` 狂刷使用者的 Gemini 付費額度。
  2. **跨站請求偽造（CSRF）／跨站 WebSocket 劫持（CSWSH）與安全閘門繞過**：控制中樞未驗證 `Origin` / `Host` 與管理權杖（Admin Token）。本機瀏覽器開啟任意外部惡意網頁，只需發送跨站請求即可：(a) 輪詢 `/api/status` 取得 `pending_confirmations[0].confirmation_id`；(b) 呼叫 `POST /api/confirm/{id}` 傳 `{"approved": true}` **替主人自動放行付款**；(c) 呼叫 `POST /api/iphone/wifi` 把 Seeed XIAO 切到攻擊者熱點劫持 iPhone 畫面；(d) 呼叫 `POST /api/verify-key` 隨便傳一串假金鑰覆蓋 `.env` 癱瘓服務（第 108 行沒檢查 `report.key_valid`！）。
- **建議優化方案**：
  1. **雙軌分離認證**：
     - 管理面板與控手機端點（`/api/*`、`/ws/live`）：預設僅允許 `127.0.0.1` / `::1` 本機存取，並加上自動產生的 `HUB_ADMIN_TOKEN`（或檢查 `Origin` / `Host` 白名單防 CSRF/CSWSH）。
     - BOX-3 專用 `/v1/*` 端點：要求比對專用的 `BOX3_SHARED_SECRET`（填入 BOX-3 設定檔的 `ChatGPT_key`，取代無意義的 `local-hub`），未帶正確密鑰一律回 `401`。
  2. `/api/verify-key` 僅在 `report.key_valid is True`（或使用者明確勾選強制儲存）時才寫入 `.env`，且加入 API 速率限制（Rate Limiting）。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：模擬外部未授權請求：(1) 不帶 `Authorization` 打 `/v1/chat/completions` 竟回 200 成功消耗伺服器金鑰；(2) 以無效金鑰打 `/api/verify-key` 證實原本有效金鑰被覆寫破壞；(3) 跨站來源讀取 `/api/status` 拿到 `confirmation_id` 並直接放行高風險動作。
  - **Optimized 驗證**：實測上述三種攻擊全部回傳 `401/403`，合法 `BOX3_SHARED_SECRET` 與本機合法 Token 正常 200 放行，失敗驗證絕不污染原金鑰。

---

## 三、High（高危級缺陷：嚴重影響穩定性、效能、安全與費用）

### [H-01] 語音安全閘門「肯定詞排在否定詞前＋過寬子字串比對」：說「不要確認／不同意」竟會直接放行高風險刷卡
- **精確位置**：`app/box3_openai_compat.py:210-223`
- **問題現況與根因**：
  - 第 217 行肯定詞判斷：`if any(k in low for k in ("確認", "放行", "同意", "執行", "好", "ok", "yes", "approve")):` **排在第 220 行否定詞之前**。
  - 當高風險付款確認暫停時，使用者自然口語講出以下任一句，全都會命中第 217 行而被判成 **`approved=True` 立即放行**：
    - 「**不要確認**」／「**別放行**」／「**不同意**」／「**不要執行**」
    - 「**不好，取消**」／「**好可怕快停下來**」／「**好像點錯了不要按**」（命中單字 `"好"`！）
    - 「**don't approve**」／「**not ok**」／「**cancel, look**」（命中 `"approve"` / `"ok"`！）
  - 同時第 215 行永遠盲取 `pending[0]`，未核對操作目標。
- **建議優化方案**：
  1. **否定詞永遠最優先（Deny-first）**，任何含否定／停止詞彙一律立刻攔截拒絕。
  2. 放行必須採用**嚴格詞組或正規表示式完整比對**（例如明確口令「確認放行」、「確認執行」、「同意付款」），移除單字 `"好"` 與易誤中之子字串 `"ok"`（英文用詞邊界 `\bok\b` 且排除 `not ok` / `no` / `don't`），未明確命中則保持暫停並提示「請明確說『確認放行』或『取消』」。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：餵入 20 句真實口語測試集（含「不要確認」、「別放行」、「不同意」、「不好快取消」、「好像點錯了不要」、「not ok, stop」、「don't approve」等否定句與合法肯定句），統計 Baseline **誤放行率（False Approval Rate）**。
  - **Optimized 驗證**：同套 20 句測試集重跑，驗證危險否定句誤放行率降至 **0%**，明確肯定句通過率 100%。

---

### [H-02] 在 `async` 事件迴圈（Event Loop）內直接執行同步 PIL 影像編解碼與磁碟寫入，嚴重阻塞即時語音串流
- **精確位置**：
  - `app/iphone_bridge.py:219-220`（`_mjpeg_reader_loop` 每幀同步 `Image.open`）
  - `app/iphone_bridge.py:238-254`（`set_uploaded_screenshot` 同步開圖轉 JPEG，由 `app/main.py:150` 直接在 `async def` 內呼叫）
  - `app/iphone_bridge.py:261-346`（`_render_mock_iphone_frame` 同步繪圖＋壓縮，由 `capture_screenshot` 第 355 行直接同步呼叫）
  - `app/iphone_bridge.py:371-372`、`385-400`（`_resize_frame_if_needed` 在事件迴圈內同步跑 `Image.Resampling.LANCZOS` 縮放＋JPEG 重壓縮）
  - `app/main.py:72, 128`（同步 `get_lan_ip()` 與 `save_env_values()`）
- **問題現況與根因**：
  - FastAPI / uvicorn 仰賴單執行緒 `asyncio` 事件迴圈同時服務 WebSocket 24kHz PCM 語音下發、麥克風上行、MJPEG 影格讀取與 HTTP API。
  - 每次前端輪詢 `/api/iphone/frame.jpg`（每 1.5 秒）或 Live 推圖（每 1.2 秒）呼叫 `capture_screenshot(max_width=540)`，或是使用者上傳一張真實 iPhone 截圖（1179×2556 PNG），CPU 密集的 Pillow `LANCZOS` 縮放與 JPEG 編碼會**直接鎖死主事件迴圈數十至數百毫秒**，造成 Gemini Live 語音播放斷斷續續或延遲飆升。
- **建議優化方案**：
  1. 所有 Pillow 解碼、縮放、重繪、壓縮及 `.env` 檔案讀寫全面改用 `await asyncio.to_thread(...)`（或專用 `ThreadPoolExecutor`）。
  2. MJPEG 解析階段僅靠輕量解析 JPEG SOF0/SOF2 標頭取得寬高（微秒級，無須完整 `Image.open`）；且縮放結果依 `(frame.sha256, max_width)` 做單幀快取，避免多處消費同一幀時重複壓縮！
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：在事件迴圈內起一個每 10ms 觸發的計時探針（Event-Loop Lag Probe），同時背景持續呼叫 `capture_screenshot(max_width=540)`、上傳高解析度 iPhone PNG 截圖（1179×2556）與保存 `.env`，實測 Event Loop 最大卡頓（Max Stall ms）與 P95/P99 延遲。
  - **Optimized 驗證**：改為 `to_thread` ＋ `(sha256, max_width)` 快取後重跑同壓測，量測 Event Loop Stall 下降幅度（目標壓低 85%+ 至 <5ms）與重複取圖延遲縮減。

---

### [H-03] Seeed XIAO MJPEG 串流存在四大穩定性與記憶體地雷：`stderr` 管線死鎖、緩衝區無上限 OOM、斷線不重連、殭屍行程
- **精確位置**：`app/iphone_bridge.py:173-236`
- **問題現況與根因**：
  1. **`stderr=PIPE` 經典死鎖（第 195 行）**：建立了 `stderr=asyncio.subprocess.PIPE`，但全檔完全沒有任何協程去讀 `self._mjpeg_proc.stderr`！在 Windows 上子行程只要印出超過作業系統管線緩衝區（約 4KB～64KB）的日誌，就會永久卡死在寫入 `stderr`，畫面徹底凍結。
  2. **緩衝區無上限 OOM（第 206-215 行）**：若串流收到一個 `0xFFD8`（SOI）但後續遺失 `0xFFD9`（EOI）或遭遇雜訊資料，迴圈永遠進入 `if eoi == -1:` 並持續 `buf.extend(chunk)`，完全沒有 `MAX_FRAME_BYTES` 上限，會把記憶體吃到爆。
  3. **EXIF 內嵌縮圖誤截（第 211 行）**：單純找 `b"\xff\xd9"` 若遇到含 EXIF 縮圖的 JPEG 會提前切斷，導致該幀永遠解碼失敗。
  4. **無自動重連與殭屍行程（第 175-186, 233-236 行）**：遇到 Wi-Fi 閃斷或 iPhone 鎖屏一次，`except Exception: pass` 後直接設 `_stream_running = False` 永遠死亡；停止串流時只呼叫 `terminate()` 而未 `await proc.wait()` 或超時 `kill()`，易在 Windows 殘留孤兒 `esp32agent.exe` 鎖住硬體連線。
- **建議優化方案**：
  1. 若不需要分析 `stderr`，改用 `stderr=asyncio.subprocess.DEVNULL` 或開獨立協程排空並寫入滾動日誌（ring buffer）。
  2. 為 `buf` 設硬上限（例如 4MB），超限自動丟棄殘幀重同步；若有 multipart boundary 優先依 boundary 切幀，其次以 SOI/EOI 搭配安全上限。
  3. 加入指數退避自動重連迴圈（如 1s → 2s → 5s），並在 `finally:` 與 `stop_live_mjpeg_stream()` 確保 `terminate()` → `wait_for(wait(), 3s)` → `kill()` 徹底回收行程。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：用 mock Python 子行程取代 `esp32agent`：(a) 持續往 `stderr` 寫 128KB 日誌＋同時吐有效 MJPEG，重現子行程卡死、畫面停止更新；(b) 吐出 `0xFFD8` 後灌入 20MB 垃圾資料，觀測 `buf` 記憶體線性飆升；(c) 模擬子行程意外退出，驗證串流永久停在 `stream_running=False`。
  - **Optimized 驗證**：同三個場景重跑，驗證 128KB `stderr` 下零卡頓、壞幀輸入下緩衝區穩壓在上限內、異常退出後自動重連恢復串流且關閉時零殭屍行程。

---

### [H-04] 每次呼叫重建 `genai.Client`（無 Keep-Alive 複用、未 `close()` 洩漏資源、`timeout=None` 永久掛死、無 429/500 重試）
- **精確位置**：`app/box3_openai_compat.py:125, 132, 185, 312`、`app/vision_agent.py:182, 241, 276`、`app/gemini_verifier.py:118, 120`、`app/live_session.py:220`
- **問題現況與根因**：
  - 經實測 `.venv` 裡的 `google-genai 3.6.1`：預設 `genai.Client(api_key=k)` 的底層 `httpx.Client` **`timeout=Timeout(timeout=None)` 且 `retry_options=None`**！
  - 程式碼每一次 STT、意圖路由、視覺單步、看圖問答、TTS、驗證金鑰，全部重新呼叫 `genai.Client(api_key=k)`，且**全專案沒有任何一行呼叫 `client.close()` 或 `await client.aio.aclose()`**。
  - 後果：(1) 喪失 HTTP/TLS 連線池複用，每次 API 呼叫多付 TCP+TLS 握手延遲；(2) 頻繁洩漏 socket 與記憶體；(3) 網路閃斷或 Google API 無回應時，`asyncio.to_thread()` 的工作執行緒因 `timeout=None` 永遠卡死，最終耗盡整個執行緒池；(4) 遇到 429 限流或 503 抖動毫無自動退避重試，直接炸錯。
- **建議優化方案**：
  1. 在 `HubState` 建立依 `api_key` 快取的共用 `ClientPool`（含上限、統一配置 `http_options=types.HttpOptions(timeout=30_000, retry_options=types.HttpRetryOptions(attempts=3, initial_delay=0.5, max_delay=4.0, http_status_codes=[429, 500, 502, 503, 504]))`），並在 FastAPI `lifespan` 關閉時統一釋放。
  2. 優先改用原生非同步 `client.aio.interactions.create(...)`，釋放執行緒池壓力並支援 `asyncio.wait_for` 精準取消與逾時控制。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：(a) 對本機測試伺服器連打 30 次請求，統計新建連線次數與總延遲；(b) 模擬上游掛起（不回傳）與首兩次 429、第三次 200，驗證現狀直接失敗或永久卡住。
  - **Optimized 驗證**：對比連線複用後的連線數（30 → 1）、平均延遲下降、429 瞬斷成功率（0% → 100%）以及掛起時在設定 timeout 內乾淨釋放不卡死。

---

### [H-05] Gemini Live 即時畫面推送完全無畫面去重，靜止畫面每秒白燒重複視覺 Token 並擠爆對話記憶
- **精確位置**：`app/live_session.py:134-166`
- **問題現況與根因**：
  - `_vision_frame_pump` 每 1.2 秒就無條件呼叫 `send_realtime_input(video=...)` 推送一張 JPEG，即使程式碼第 152 行已經算好 `frame.sha256`，卻**完全沒比對上一幀是否跟這幀一模一樣**！
  - 當 iPhone 停在帳單頁、聊天頁或主畫面不動時（實務上佔 70%～90% 使用時間），中樞每分鐘仍無腦灌入 50 張完全相同的圖片給 Gemini Live，白白燒掉大量視訊輸入 Token、佔用上行頻寬，更會加速觸發 `context_window_compression` 滑動視窗把前面重要的語音對話上下文提早壓縮丟棄！
- **建議優化方案**：
  - 在 `_vision_frame_pump` 實作**內容變更去重＋低頻心跳（Heartbeat）**：
    1. 比對 `frame.sha256`（實機串流因壓縮微噪可加低解析度平均雜湊 dHash/aHash 或像素 MAD 差異閾值，如 `< 1.5%` 視為無變化）。
    2. 畫面有變化立即推送；畫面無變化時跳過重複送圖，僅每隔例如 10～15 秒補送 1 張心跳幀（或當使用者剛開始說話時強制補送 1 張最新幀）。
    3. 同時於 `LiveConnectConfig` 支援配置 `media_resolution`（如 `MEDIA_RESOLUTION_LOW` 或 `MEDIUM`）進一步省 Token。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：模擬一段 60 秒真實使用曲線（45 秒靜止畫面＋15 秒滑動／換頁），統計送出的幀數、總上傳 KB 數與估算多模態視覺 Token 消耗（依 Gemini Live 視訊幀計費基準）。
  - **Optimized 驗證**：套用雜湊＋像素差異去重與 10 秒心跳後重跑同一段 60 秒序列，精準量化節省的幀數比例、頻寬減少 % 與 Token 節省率（預期節省 65%～85%）。

---

### [H-06] Gemini Live 假實作 `session_resumption` 與 `go_away` 續傳：完全沒有自動重連迴圈
- **精確位置**：`app/live_session.py:218-262, 309-318`
- **問題現況與根因**：
  - 第 249-251 行記住了 `self._resume_handle`，第 254-261 行收到 `go_away` 還安慰使用者「系統已保存對話記憶準備無縫續傳」，但整個 `run()` 只有一次 `async with client.aio.live.connect(...)`，沒有外層重連迴圈；一旦斷線直接跑進 `finally:` 設 `self._stop_event.set()` 永久斷開！
  - Google Gemini Live WebSocket 連線預設最長約 10 分鐘就會送 `go_away` 輪換連線，代表使用者聊超過 10 分鐘或 Wi-Fi 瞬斷一次就會斷話。
- **建議優化方案**：
  - 在 `run()` 外層加上 `while not self._stop_event.is_set():` 重連迴圈，區分「使用者主動關閉（`_stop_event`）」與「伺服器 `go_away` / 非預期斷線」，後者帶著最新的 `self._resume_handle` 做指數退避重連（例如 0.5s → 1s → 2s，最多 N 次），並在重連期間暫存或優雅處理上行資料、不亂砍進行中的背景控手機任務。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：模擬 `FakeLiveSession` 送出 `SessionResumptionUpdate(new_handle="h-123")` 與 `go_away=True` 後斷開連線，驗證現狀直接死亡、重連次數為 0。
  - **Optimized 驗證**：重跑同場景，驗證自動帶入 `resume_handle="h-123"` 建立第 2 次連線且對話無縫繼續。

---

### [H-07] 雙模型視覺引擎的「降級重試」與「升級旗艦」分支皆漏寫例外處理，且一旦升級就永遠鎖死最貴模型
- **精確位置**：`app/vision_agent.py:257-260, 367-404, 88-94`
- **問題現況與根因**：
  1. 第 377-379 行：`smart_model` 失敗後降級呼叫 `fast_model` **沒有包 `try/except`**，一旦遇 429 或網路抖動直接拋未捕獲例外炸飛整場任務。
  2. 第 392-403 行：`fast_model` 要求 `escalate_to_smart=True` 時，第 400-402 行呼叫 `smart_model` **完全沒有 `try/except`**！免費版 Key 沒有開通 `gemini-4-argon` 權限時，原本 `fast_model` 跑得好好的，一觸發升級就當場 403 崩潰！
  3. 第 396 行設 `escalated = True` 後**永不重設**，哪怕下一頁只是點個普通大按鈕，後面全部步驟都鎖死在又貴又慢的 `gemini-4-argon`。
  4. 第 260 行 `json.loads(raw_text)` 未處理 markdown code fence 或截斷 JSON；第 90-91 行 `norm_to_pixel` 當模型回傳 `"x": null`（合法於目前 schema，因 `required` 未列 `x, y`）時，`int(None)` 直接炸 `TypeError`！
- **建議優化方案**：
  1. 升級失敗時捕捉例外並降級回用 `fast_model` 原本的決策（同時標記 `smart_unavailable=True` 避免重複撞牆）；降級重試亦完整包覆例外回傳友善 `AgentRunResult`。
  2. `escalated` 改為單步升級或畫面成功推進（`stalls == 0` 且執行成功）後自動回落至 `fast_model`，兼顧聰明與省錢提速。
  3. 座標轉換前檢查 `None`/非數值並給出清楚錯誤讓模型下一步修正；JSON 解析加入容錯抽取。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：(a) 模擬免費 Key 在 `escalate_to_smart=True` 時 `smart_model` 噴 403，驗證現狀直接拋未捕獲異常崩潰；(b) 模擬模型回傳 `{"action": "tap", "x": null, "y": 500, ...}`，驗證現狀炸 `TypeError`；(c) 模擬第 1 步升級後後續 5 步皆簡單畫面，統計 `smart_model` 呼叫次數為 6/6（100% 鎖死高價模型）。
  - **Optimized 驗證**：(a) 403 自動降級完成任務；(b) `x: null` 優雅報錯不崩潰；(c) 畫面推進後自動回退 `fast_model`，高價 `smart_model` 呼叫次數從 6 次降至 1 次（節省 83% 旗艦 Token 費用與延遲）。

---

### [H-08] 缺乏上傳檔案大小限制與壞檔防護：惡意或誤傳大檔直接耗盡記憶體，壞圖直噴 500
- **精確位置**：`app/main.py:145-151, 320-322`、`app/iphone_bridge.py:238-254, 371-372`
- **問題現況與根因**：
  - `POST /api/iphone/upload-mock`（第 147 行）與 `POST /v1/audio/transcriptions`（第 320 行）皆直接 `await file.read()` 把整個上傳內容一次性讀進 RAM，完全沒有大小限制（例如 10MB 圖片 / 25MB 音檔）。
  - 第 150 行 `set_uploaded_screenshot(raw)` 沒攔截 Pillow 例外（`UnidentifiedImageError`、`DecompressionBombError`），上傳非圖片或損壞檔案直接 500 崩潰；第 371 行實機截圖若 `esp32agent` 吐出非 JPEG 文字警告也會直接炸 500 而未降級回 `_latest_frame`。
- **建議優化方案**：
  - 分塊讀取（chunked read）並在超過上限（圖片 10MB、音檔 20MB）時立即回傳 `413 Payload Too Large`；設定 `Image.MAX_IMAGE_PIXELS` 防解壓縮炸彈並捕捉解碼錯誤回 `400`。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：上傳 15MB 假資料至 `/api/iphone/upload-mock` 與損毀非圖片 bytes，實測現狀吃滿記憶體讀完並噴 500 Internal Server Error。
  - **Optimized 驗證**：超限請求於數毫秒內回傳 `413`、壞圖回傳明確 `400` 繁中訊息。

---

### [H-09] `/api/verify-key` 不驗成敗就覆寫 `.env`、非原子寫檔易毀損，且錯誤訊息恐外洩 API Key
- **精確位置**：`app/main.py:99-129`、`app/config.py:90-116, 157, 167-170`、`app/gemini_verifier.py:122-127, 182-193`
- **問題現況與根因**：
  1. `app/main.py:108-128` 只要 `req.save and key` 為真就立刻覆寫記憶體與 `.env`，**完全不管 `report.key_valid` 是否為 `True`**！手誤貼錯字或斷網驗證失敗，直接把原本好好的 `.env` 蓋壞。
  2. `app/config.py:90-116` `save_env_values` 直接 `path.write_text(...)`，沒有執行緒／非同步鎖也沒有原子替換（先寫暫存檔再 `os.replace`），併發寫入或異常中斷會寫壞 `.env`。
  3. `app/gemini_verifier.py:125, 191` 原樣輸出 `str(exc)` 給前端，若底層例外帶出 `AIza...` 查詢參數就會外洩明文金鑰。
  4. `app/config.py:157, 167-170` 對環境變數直接 `int()`/`float()`，若 `.env` 誤填空白或文字（如 `HUB_PORT=`）啟動立刻崩潰。
- **建議優化方案**：
  - 僅在 `report.key_valid` 為真時覆寫；`save_env_values` 加上 `threading.Lock` 與 temp-file + `os.replace()` 原子寫入；撰寫共用 `redact_secrets(text)` 正規式把所有 `AIza[0-9A-Za-z_-]{20,}` 遮罩後再回傳／記錄；數值環境變數改寫安全解析函式附預設值。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：(a) 傳無效金鑰呼叫 `/api/verify-key` 驗證原有效 `.env` 遭覆蓋；(b) 例外文字夾帶 `key=AIzaSecretTest1234567890123456` 驗證回應 JSON 明文洩漏；(c) 10 個並發寫 `.env` 檢驗競爭。
  - **Optimized 驗證**：無效金鑰不蓋檔、所有輸出 100% 遮罩 `AIza***`、併發原子寫入零毀損。

---

### [H-10] 前端存在 XSS 漏洞、無濾波降採樣導致語音混疊、`ScriptProcessorNode` 棄用與非 `localhost` 麥克風崩潰
- **精確位置**：`app/static/index.html:377-381, 444-445, 567-624, 665-673`
- **問題現況與根因**：
  1. **XSS 注入風險（第 379-380、444-445 行）**：`renderModels` 與 `verifyApiKey` 直接將 API 回傳的 `p.error`、`name`、`data.summary`、`data.warnings` 拼進 `innerHTML` 未跳脫 HTML 字元，惡意或異常錯誤訊息可直接在控制面板執行任意 JavaScript（進而操作所有本機 API）。
  2. **音訊混疊雜訊（第 567-576 行）**：`floatTo16BitPCM` 將 48kHz 麥克風降採樣到 16kHz 時，用最粗糙的「直接跳點（`Math.floor(i * ratio)`）」，完全沒有抗混疊低通濾波或線性平均，高頻雜訊全部折疊進人聲頻段，降低語音辨識準確率；且使用已棄用的主執行緒 `createScriptProcessor(4096, 1, 1)`，頁面一卡聲音就爆音。
  3. **播放靜音與資源洩漏（第 584-599, 665-673 行）**：`playCtx` 在 `onmessage` 非同步才建立，瀏覽器自動播放策略（Autoplay Policy）常將其鎖在 `suspended` 狀態導致無聲；`Int16Array(arrayBuffer)` 遇奇數長度位元組直接炸 `RangeError`；`stopLiveCall` 未釋放 `playCtx`；`liveWs.onopen` 是未包 `try/catch` 的 `async` 函式，透過區網 IP（非 HTTPS）開網頁呼叫 `navigator.mediaDevices.getUserMedia` 會噴未捕獲錯誤且把開始按鈕永久鎖死。
- **建議優化方案**：
  1. 全面改用 `document.createElement` + `textContent`（零 `innerHTML` 拼接外部資料）。
  2. 改用 `AudioWorkletNode`（或在降級備援中實作區塊平均／簡易 FIR 低通降採樣），並在按鈕點擊手勢內同步建立並 `resume()` `playCtx`。
  3. `onopen` 加上完整 `try/catch` 與 `window.isSecureContext` 提示（若用區網 IP 開啟提示改開 `http://127.0.0.1:8765`）；`playPcm24k` 防護奇數長度 buffer（保留餘數 byte 拼接到下一塊）。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：(a) 靜態／DOM 測試注入 `<img src=x onerror=alert(1)>` 至 `warnings`/`probes.error` 確認 XSS 觸發；(b) 用 48kHz 含 10kHz 高頻音（超過 16kHz 奈奎斯特頻率 8kHz）之合成訊號跑現有跳點降採樣，用快速傅立葉轉換（FFT）實測嚴重混疊雜訊能量（SNR 暴跌）。
  - **Optimized 驗證**：(a) DOM 轉義測試 0 script 執行；(b) 加低通／區塊平均濾波降採樣後重測同訊號，量測訊噪比（SNR dB）與帶外混疊抑制幅度。

---

### [H-11] Windows 批次腳本遇到空白／特殊字元路徑即炸裂，且 `START.bat` 完全無視 `.env` 的 `HUB_HOST` 與 `HUB_PORT`
- **精確位置**：`INSTALL.bat:3, 16-39, 24, 42, 49-50, 94`、`START.bat:8, 12-13`
- **問題現況與根因**：
  1. **`INSTALL.bat:24` 必爆語法錯**：`if exist %%~P` 用 `~` 把雙引號剝掉了！只要 Windows 使用者名稱含空白（例如 `%USERPROFILE% Chen\AppData\Local\Programs\Python\Python312\python.exe`），cmd 展開成 `if exist %USERPROFILE% Chen\...` 當場語法錯誤中止！
  2. **`INSTALL.bat:3` 驚嘆號吞字**：頂部全域開啟 `setlocal enabledelayedexpansion`，只要專案路徑含 `!` 字元，展開路徑會遺失 `!` 找不到檔案；第 31 行 `echo %%I | findstr` 遇 `&`/`()` 路徑也會斷行報錯。
  3. **`INSTALL.bat:16-39` 缺版本檢查與 `py -3` 偵測**：未檢查 Windows 官方 `py -3`，也未驗證抓到的 Python 是否 `>= 3.10`（專案用了 PEP 604 `str | None`，Python 3.9 會直接啟動失敗）；`winget` 安裝後也未檢查 `C:\Program Files\Python312\python.exe`。
  4. **`START.bat:12-13` 寫死綁定與埠號**：硬寫 `--host 0.0.0.0 --port 8765` 與開啟 `http://127.0.0.1:8765`，**完全沒讀 `.env` 的 `HUB_HOST` / `HUB_PORT`**！使用者在 `.env` 改埠號避開衝突或改 `127.0.0.1` 強化安全完全無效，更導致 `/api/status` 顯示的 `box3_url`（讀 `.env`）與實際監聽埠（8765）互相矛盾！
  5. **`START.bat:8`**：呼叫結尾有 `pause` 的 `INSTALL.bat` 且沒驗 `errorlevel`，安裝失敗仍繼續跑 `uvicorn`。
- **建議優化方案**：
  1. `INSTALL.bat` 改為 `if exist "%%~P"`（一律雙引號保護）、移開全域 `enabledelayedexpansion`（僅於必要區塊啟用）、加入 `py -3` 與 `>= 3.10` 版本檢查、支援 `--no-pause` 參數供 `START.bat` 呼叫並檢核 `errorlevel`。
  2. `START.bat` 透過 Python 入口模組（例如 `python -m app.server`）讀取 `AppConfig.from_env()` 的 `hub_host` / `hub_port` 啟動 uvicorn，並等 `/api/status` 回應 200 後再開瀏覽器，徹底解決埠號不一致與盲等 2 秒問題。
- **模擬測試重現與 A/B 驗證方式**：
  - **Baseline 重現**：在暫存目錄模擬含空白路徑（如 `C:\...\scratch\review_sim\tmp test user\Python312\python.exe`）執行 `INSTALL.bat` 的檢查邏輯片段，實測 `if exist %%~P` 報錯失敗；並驗證 `.env` 設 `HUB_PORT=9999` 時 `START.bat` 指令仍寫死 `8765` 與 `AppConfig.from_env().hub_port` 衝突。
  - **Optimized 驗證**：在含中文＋空白＋`!` 路徑下跑優化版腳本原型，全數通過且監聽埠 100% 與 `.env` 一致。

---

## 四、Medium（中危級缺陷與效能／成本／體驗優化點）

### [M-01] `vision_agent.py` 原圖直傳 Gemini（無縮放）且缺乏停滯早停與 `max_steps` 上下界檢查
- **精確位置**：`app/vision_agent.py:272, 312, 337, 530-537`
- **問題現況與根因**：
  - `inspect_screen_and_answer`（第 272 行）與 `run_task`（第 337 行）呼叫 `capture_screenshot(force_fresh=True)` 均未傳入 `max_width`。實機 iPhone AirPlay 截圖解析度常達 1179×2556，每步都把原圖轉 Base64 上傳給 `fast_model`，大幅增加上傳時間、Base64 膨脹（+33%）與多模態視覺 Token 成本（僅在做「細讀發票／小字」或升級到 `smart_model` 時才需要較高解析度，一般高速點擊用寬度 540～720px 已足夠精準，因系統採用 0..1000 標準化比例座標！）。
  - 連續畫面未變（`stalls` 持續上升）或 ESP32 指令連續失敗（`res.ok == False`）時沒有早停保護，會硬跑完 18 步白燒 API 費用。
  - 第 312 行 `limit = max_steps or self.config.agent_max_steps` 沒有做範圍限制（HTTP 傳 `max_steps=9999` 可刷爆帳單，傳負數直接跳過迴圈）。
- **建議優化方案**：
  - `fast_model` 預設傳 `max_width=640`（JPEG quality=75），僅在 `smart_model` 或 `inspect_screen_and_answer` 使用 `max_width=1024`（JPEG quality=85）。
  - 加上 `limit = max(1, min(30, limit))` 與早停機制（例如連續 4 步 `stalls` 或連續 3 步硬體指令失敗即中止並回報卡關原因）。
- **模擬測試重現與 A/B 驗證方式**：
  - 以真實 1179×2556 直向模擬 iPhone 畫面（含文字與按鈕）實測原圖 vs `max_width=640 (q=75)` 與 `max_width=1024 (q=85)` 的 JPEG 檔案大小（KB）、Base64 大小、壓縮耗時與預估頻寬／Token 節省比例；並驗證連續停滯場景下早停節省的 API 呼叫次數（18 次 → 4 次，省 77.8%）。

---

### [M-02] 安全確認關鍵字把 `screen_summary` 也納入掃描，造成高頻假陽性誤攔截
- **精確位置**：`app/vision_agent.py:97-105`、`app/config.py:46-69`
- **問題現況與根因**：
  - `is_dangerous_action` 把 `screen_summary` 拼進比對字串。只要手機畫面上出現任何含「刷卡／付款／刪除／登出／pay／reset」的文字（例如鎖屏上有一則銀行消費通知，但使用者只是想點「天氣」或「LINE」），每一步都會觸發安全閘門暫停！
  - 此外英文短字 `"pay"` / `"reset"` 無詞邊界檢查，會誤中 `"display"`、`"replay"`、`"preset"`。
- **建議優化方案**：
  - 關鍵字僅掃描**即將執行的動作意圖**（`reason`、`text`、`target_element`）與模型的 `requires_confirmation` 旗標，不盲掃整個背景 `screen_summary`；英文關鍵字全面改用詞邊界正規式 `\b(pay|purchase|checkout|transfer|delete|erase|reset)\b`，並補齊「轉出／Apple Pay／解除安裝／清空」等繁中詞。
- **模擬測試重現與 A/B 驗證方式**：
  - 建立 20 組決策案例（10 組安全操作但畫面有銀行通知／`display` 字樣；10 組真實危險操作），比較 Baseline 與 Optimized 的假陽性率（False Positive Rate）與危險召回率（Recall）。

---

### [M-03] `join_wifi` 指令逾時錯誤訊息直接洩漏明文 Wi-Fi 密碼，且 CLI 參數未防旗標注入
- **精確位置**：`app/iphone_bridge.py:113, 444-466, 486-499`、`app/main.py:182-185`
- **問題現況與根因**：
  - `app/iphone_bridge.py:496` 雖然把回傳 `command` 裡的密碼遮成 `***`，但 `_run_cli_sync` 第 113 行在 `TimeoutExpired` 時卻直接回傳 `f"指令逾時（>{timeout}s）：{' '.join(cmd)}"`——**直接把使用者的明文 Wi-Fi 密碼寫進 `ActionResult.message` 回傳給前端並進日誌**！
  - `type_text`、`press_keys`、`join_wifi` 未防空字串或 `-` 開頭字串（如 `text="--help"`、`ssid="-v"` 被外部 CLI 解析成參數旗標），`press_keys` 也未做合法按鍵格式驗證。
- **建議優化方案**：
  - `_run_cli_sync` 支援 `redact_indices` 或遮罩敏感參數；空值提前回 `400`；`type_text` / `join_wifi` 針對 CLI 支援情況加 `--` 終止旗標或做格式檢查；`press_keys` 以白名單正規式驗證按鍵組合。
- **模擬測試重現與 A/B 驗證方式**：
  - 模擬 `join_wifi("HomeWiFi", "SuperSecretPass99!")` 發生 `TimeoutExpired`，驗證 Baseline 回傳訊息包含明文 `"SuperSecretPass99!"`，而 Optimized 完全遮罩為 `***`（0 洩漏）。

---

### [M-04] `/api/status` 每 5 秒觸發一次外部 `esp32agent device info` 子行程，無快取與併發去重易搶占硬體通道
- **精確位置**：`app/main.py:70-74`、`app/iphone_bridge.py:124-157`、`app/static/index.html:678`
- **問題現況與根因**：
  - 網頁控制面板每 5 秒輪詢一次 `/api/status`；在實機模式（`live`）下，每次請求都直接開一支 `esp32agent device info`（timeout 8 秒）外部行程！
  - 若開了兩個分頁，或裝置忙碌單次回應需 6 秒，子行程會迅速重疊堆疊，與實際 `tap`/`screenshot` 搶占 Seeed XIAO 通訊通道；同時 `get_lan_ip()`（`app/config.py:193-202`）每 5 秒建一次 UDP socket 連 `8.8.8.8`，且在裝有 WSL2/VPN/VirtualBox 的 Windows 電腦上常抓到虛擬網卡 IP 而非 2.4GHz Wi-Fi 區網 IP。
- **建議優化方案**：
  - `get_device_info()` 加入 3～5 秒 TTL 快取與單飛鎖（Single-flight / In-flight deduplication），確保同一時間最多只跑 1 個探測子行程。
  - `get_lan_ip()` 優先列舉本機實體區域網介面（過濾 VPN/WSL/Docker/Loopback 網段）並快取 30 秒，且移入 `to_thread`。
- **模擬測試重現與 A/B 驗證方式**：
  - 模擬 10 個併發 `/api/status` 請求搭配耗時 300ms 的 `esp32agent device info`，實測 Baseline 啟動 10 次子行程，Optimized 因單飛＋快取僅啟動 1 次子行程（減少 90% 硬體通道爭用與延遲）。

---

### [M-05] BOX-3 `/v1/*` 端點缺少畸形 JSON／型別校驗、TTS 格式檢查與高頻回覆快取
- **精確位置**：`app/main.py:330-356`、`app/box3_openai_compat.py:73-108, 208, 310-328`
- **問題現況與根因**：
  1. `app/main.py:338, 351` `await request.json()` 未捕捉 `JSONDecodeError` 且未檢驗 `body` 為 `dict`、`messages` 為 `list`，ESP32 若因記憶體或網路截斷送出不完整 JSON 直接回 500。
  2. `app/box3_openai_compat.py:320-324` 完全忽略 `out_audio.mime_type`，而 `convert_wav_to_mp3` 第 84 行寫死 `-f wav`；若上游改回 raw PCM (`audio/pcm;rate=24000`) 或已壓縮音檔會直接轉檔失敗。且第 75 行每次重掃 PATH 找 `ffmpeg`。
  3. 諸如「好的，已放行這個高風險步驟…」、「好的，已經立刻停止操作你的 iPhone。」、「沒問題，已經幫你攔截並取消這一步操作。」等固定高頻語音每次都要重打 Gemini TTS + 啟動 `ffmpeg.exe`，浪費 1～2 秒與費用。
- **建議優化方案**：
  - 使用 Pydantic Model 解析 `/v1/chat/completions` 與 `/v1/audio/speech`，統一攔截例外回傳標準 OpenAI JSON 錯誤格式。
  - 快取 `ffmpeg` 路徑，依 `mime_type` 動態決定輸入參數（若已是 MP3 直接透傳免轉檔！），並為 `(voice, cleaned_text)` 加入輕量 LRU 記憶體快取（例如 64 筆，上限 4MB），固定提示語秒回（<5ms）。
- **模擬測試重現與 A/B 驗證方式**：
  - (a) 傳送畸形 JSON、`[]`、`messages: "bad"` 驗證 Baseline 500 vs Optimized 400 標準 OpenAI 錯誤；(b) 實測連續呼叫相同固定語音 5 次，量測 TTS+ffmpeg 快取命中後延遲（例如從數百 ms～1s+ 降至 <2ms）與 API 呼叫減少率。

---

### [M-06] 前端 UI 狀態同步與輪詢缺陷：剛測完的模型毫秒延遲立刻被自己洗掉、輪詢無防堆積、安全橫幅不會自動消失
- **精確位置**：`app/static/index.html:341-358, 406-431, 454, 521-531, 562, 675-678`
- **問題現況與根因**：
  1. **毫秒延遲閃現即消失（第 454 行＋第 406 行＋第 678 行）**：`verifyApiKey()` 剛用 `renderModels(..., data.probes)` 把每個模型的反應毫秒數畫出來，下一行第 454 行立刻呼叫 `await refreshStatus()`，裡面的第 406 行又跑了 `renderModels(data.models, null)`，**不到 50ms 就把剛測完的延遲數據整組清光**！
  2. **輪詢堆積與破圖（第 417-431, 677-678 行）**：`setInterval` 未檢查上一筆 `fetch` 是否完成，也沒在分頁隱藏（`document.hidden`）時暫停，且未檢查 `r.ok`（後端報 500 時直接把 JSON 塞進 `img.src` 變破圖）。
  3. **安全確認橫幅不會自動關閉（第 408-411 行）**：若主人改透過 BOX-3 語音放行／拒絕，或 120 秒逾時，前端 `refreshStatus()` 看到 `pending_confirmations` 變空卻沒移除 `.show` class，橫幅會一直卡在畫面上。
  4. **DOM 無限累積（第 341-358 行）**：字幕與操作紀錄永不裁切，長掛機吃記憶體。
  5. **剪貼簿非 HTTPS 失敗（第 562 行）**：區網 IP 開啟網頁時 `navigator.clipboard.writeText` 可能拋例外未處理。
- **建議優化方案**：
  - 將 `lastProbes` 保留在前端狀態供 `refreshStatus` 合併渲染；改用「完成後再 `setTimeout`」的串行輪詢搭配 `document.visibilityState` 暫停與 `r.ok` 檢核；`pending_confirmations.length === 0` 時自動關閉安全橫幅；字幕與紀錄保留最新 200 筆；剪貼簿加 `execCommand('copy')` 備援。
- **模擬測試重現與 A/B 驗證方式**：
  - 撰寫前端邏輯檢查／無頭模擬測試，驗證：(a) `verifyApiKey` 後延遲資訊跨多次 `refreshStatus` 持續保留；(b) 後端回應延遲 2.5s 時，串行輪詢最高併發數恆為 1（Baseline 會持續疊加）；(c) `pending_confirmations=[]` 時橫幅正確關閉。

---

### [M-07] `IPhoneBridge` 共享狀態讀寫未統一加鎖，且模擬歷史無限成長
- **精確位置**：`app/iphone_bridge.py:59, 253, 258-259, 356, 359, 412`
- **問題現況與根因**：
  - 類別明明定義了 `self._frame_lock = asyncio.Lock()`（第 64 行），但僅在寫入 `_latest_frame` 的兩處（第 221、380 行）使用，其餘第 253、258-259、356、359 行皆未上鎖。
  - `_mock_state["history"]`（第 412 行）無長度上限不斷 `append`，長期測試或掛機會緩慢佔用記憶體。
- **建議優化方案**：
  - 統一封裝 `_get_latest_frame()` / `_set_latest_frame()`，並將 `_mock_state["history"]` 改為 `collections.deque(maxlen=200)`。
- **模擬測試重現與 A/B 驗證方式**：
  - 模擬連續 5,000 次模擬點擊，驗證 Baseline `len(history) == 5000` vs Optimized 恆定 `<= 200`。

---

## 五、Low（低危級改善項：維運、供應鏈與測試品質）

### [L-01] `VERIFY_GEMINI_KEY.bat` 與 `gemini_verifier.py` 允許透過命令列參數明文傳遞 API Key
- **精確位置**：`VERIFY_GEMINI_KEY.bat:15`、`app/gemini_verifier.py:222`
- **問題現況**：將 API Key 放在 `sys.argv[1]` 會留存在 Windows 行程指令列（Task Manager／事件紀錄）與 PowerShell 歷史紀錄。
- **優化建議**：預設讀 `.env` 或改由互動隱藏輸入（`getpass.getpass`）／環境變數傳入，並於 `gemini_verifier.py` 增加 `live` / `stt` / `tts` 候選模型的探測或明確標示未實測角色。

### [L-02] 遠端腳本 `irm ... | iex` 無版本釘選與雜湊校驗
- **精確位置**：`firmware_guides/flash_xiao_windows.ps1:10`、`README.md:57`
- **問題現況**：直接從 `main` 分支管線執行外部 PowerShell 腳本，若上游遭遇供應鏈篡改將直接在本機執行。
- **優化建議**：改為先下載至暫存檔、顯示或比對固定 Commit/Release 雜湊值再執行，或在說明書註明先檢視腳本內容。

### [L-03] `requirements.txt` 僅設下限無上限，且混入測試依賴
- **精確位置**：`requirements.txt:1-9`
- **問題現況**：全數使用 `>=`（如 `google-genai>=3.2.0`），未來主版號升級（如 `4.0.0`）可能讓 `INSTALL.bat` 裝出不相容環境；`pytest` 混在執行依賴中。
- **優化建議**：加上相容主版號上限（如 `google-genai>=3.2.0,<4.0.0`、`fastapi>=0.115.0,<1.0.0`、`pydantic>=2.9.0,<3.0.0`）或產出 `requirements.lock` 鎖定已知通過版本。

### [L-04] 既有自動化測試套件覆蓋盲區與冗餘錯誤斷言
- **精確位置**：`tests/test_architecture_validation.py:44-76, 326-339`
- **問題現況**：
  1. `FakeGeminiClient` 完全跳過真實 `google-genai` Pydantic 驗證，導致 `[C-02]` 這種 100% 必炸的錯誤一路漏網。
  2. 全套件未測試 `LiveVoiceVisionBridge.run()`（漏掉 `[C-01]`、`[C-03]`、`[H-06]`）、未測併發（漏掉 `[C-04]`）、未測語音否定詞（漏掉 `[H-01]`）。
  3. 第 326-339 行的 `assert ...[-5:] == ["--device", "a1b2", "io", "tap", "240,520"] or ...[1:] == [...]` 第一個分支其實永遠為 `False`（因尾端還有 `"--aim"`，取 `-5:` 根本不含 `"--device"`），全靠 `or` 後段矇混過關。
- **優化建議**：補齊契約測試（以真實 SDK Pydantic 模型驗證所有請求結構）及下方給 `@sim-benchmarker` 的全套壓測情境。

---

## 六、給 `@sim-benchmarker` 的優先重現與 A/B 模擬壓測矩陣

為配合使用者要求「重新 review 看還有哪裡可以優化的，並且幫我模擬驗證分析優化」，建議 `@sim-benchmarker` 在 `scratch\review_sim\` 建立**不修改原專案檔案**的 Shadow Prototype（優化原型）與可一鍵重跑基準腳本，將下列 10 組關鍵場景的 **Baseline（現狀）vs Optimized（優化後）真實實測數據** 寫入 `benchmark_results.json`：

| 壓測編號 | 對應缺陷 | 測試場景（真實執行、禁止寫死假數字） | 必量測核心指標（Baseline vs Optimized） |
|---|---|---|---|
| **SIM-01** | `C-02`, `M-05`, `H-04` | BOX-3 完整三段鏈路（STT → Chat → TTS+ffmpeg）＋真實 `google-genai 3.6.1` Pydantic 契約檢驗＋短句快取＋連線複用 | STT 契約通過率（0% → 100%）、STT 額外浪費耗時（ms）、TTS 快取前後耗時（ms）、HTTP 連線建立次數、總端到端延遲（ms） |
| **SIM-02** | `C-01`, `C-03`, `H-06` | Gemini Live 多輪語音＋背景 `control_iphone` 任務＋`FunctionResponse.scheduling` 檢驗＋`go_away` 續傳重連 | 第 1 輪後背景任務存活率（0% → 100%）、第 2～5 輪成功率、頂層 `scheduling` 欄位正確性、`go_away` 後自動重連成功率 |
| **SIM-03** | `H-02` | 事件迴圈阻塞實測：每 10ms 探針併發跑 `capture_screenshot(max_width=540)`＋上傳 1179×2556 真實尺寸 PNG＋寫 `.env` | Event Loop Max Stall（ms）、P95/P99 Lag（ms）、重複取圖縮放耗時（ms） |
| **SIM-04** | `C-04` | 併發操控與緊急停止壓測：2 個 `run_task` 同時執行＋中途觸發 `request_stop()` | 動作交錯衝突次數、`is_running` 誤報次數、緊急停止生效成功率（%） |
| **SIM-05** | `H-01`, `M-02` | 安全閘門雙向準確度測試：20 句口語放行／拒絕（含「不要確認」「別放行」「好可怕快取消」）＋20 組含干擾字畫面決策 | 危險語音誤放行率（False Approval %）、安全操作假陽性攔截率（False Positive %） |
| **SIM-06** | `H-05`, `M-01` | 畫面去重與解析度最佳化：60 秒 iPhone 操作流（75% 靜止＋25% 變化）＋1179×2556 原圖 vs 640px 縮圖＋連停早停 | 送出幀數、總傳輸量（KB）、估算視覺 Token 節省率（%）、卡關早停省下的 API 次數 |
| **SIM-07** | `H-03` | MJPEG 子行程韌性壓測：模擬子行程灌 128KB `stderr`、灌 20MB 缺 EOI 殘幀、意外崩潰退出 | 是否死鎖、緩衝區峰值記憶體（MB）、崩潰後自動恢復時間（ms）、關閉後殘留行程數 |
| **SIM-08** | `C-05`, `H-08`, `H-09`, `M-03`, `M-05` | 安全與韌性滲透矩陣：無授權盜刷 `/v1/*`、無效 Key 蓋 `.env`、15MB 超大檔上傳、畸形 JSON、429 抖動重試、`join_wifi` 逾時密碼洩漏 | 各項攻擊攔截率（%）、429 重試成功率（%）、密碼／API Key 明文洩漏次數（降至 0） |
| **SIM-09** | `H-10`, `M-06` | 前端音訊降採樣品質（48kHz 含 10kHz 訊號 → 16kHz FFT 混疊實測）＋XSS 跳脫檢驗＋狀態輪詢覆寫檢驗 | 帶外混疊雜訊抑制（dB）／SNR 改善（dB）、XSS 風險項目數（降至 0） |
| **SIM-10** | `H-11`, `M-04` | Windows 含空白／中文路徑 `INSTALL.bat` 語法檢驗＋`START.bat` 與 `.env` 埠號一致性＋10 併發 `/api/status` 單飛去重 | 空白路徑執行成功率（0% → 100%）、併發子行程啟動次數（10 → 1） |

---

> **查核聲明**：本報告所有行號均逐檔對照 `%USERPROFILE%\.gemini\antigravity\scratch\esp32-box3-iphone-agent\` 原始碼與 `.venv` 實際執行環境核實；未修改任何正式專案檔案，未操作 GitHub 或 `private-skills-repo`。
