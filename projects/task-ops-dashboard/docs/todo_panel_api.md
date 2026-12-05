# 個人與團隊待辦管控台：bot API 使用說明

給每小時的掃描任務用（acmetech routine：平日 09:00–18:00 每小時一次，Asia/Taipei）。網頁：https://your-task-dashboard.workers.dev（負責人 主要用「用 Google 登入」，密碼登入暫留備援；密碼和 token 都在 env 檔）。

- Cloudflare 帳號：owner@example.com。Worker 是 `task-ops-dashboard`，D1 是 `task-ops-db`（id `YOUR_D1_DATABASE_ID`）。
- 程式碼：Worker 在 `tools/todo_panel/worker.js`，前端在 `tools/todo_panel/index.html`。前端存在 D1 的 assets 表，改完執行 `python3 tools/todo_panel/deploy_assets.py index.html`，不必重新部署 Worker。
- env 檔：`secrets/todo_panel.env`，內含 TODO_PANEL_URL、TODO_PANEL_PASSWORD、TODO_API_BASE、TODO_API_TOKEN。
- **絕對不要印出 token 或密碼**：不要 `cat` env 檔，不要 `echo $TODO_API_TOKEN`，也不要用 `set -x`。回報時只說「存在 env 檔」。

## 每輪掃描（平日每小時）怎麼做
1. 掃信件、Chat、行事曆，把新增或更新的待辦寫進 `tracker/issues.csv`、`issues.md`，照原本流程做。
2. 在 box 執行 `cd /path/to/local/secrets && python3 tools/todo_sync.py sync`。
   - **pull**：把網頁上的狀態、負責人決定、交辦堡壘機、提醒、解決時間寫回 issues.csv。負責人 在網頁的修改也會寫進 issues.md 對應項目，格式是「- [時間 網頁] 欄位：舊 → 新（owner）」。
   - **push**：只把知識庫裡變動過的欄位推上網頁，用 `updated_by=kb-sync`。負責人 改過的欄位（lead_locked）伺服器會擋，不會被覆蓋；狀態只在新增時才送。csv 裡「主檔＝網頁」的列（在網頁新增的項目）不會回推。push 結束會跑 `gmail-map`（見下方）：把已有的 Message-ID 快取／`raw/mail` 的 `rfc822_id` 合併寫進 D1 `gmail_map_N`。若輸出 `gmail_map.missing` 不是空的，這一輪必須先做 Gmail 回填再結束（只讀 RAW，不寄信、不建草稿、不標已讀）。
   - **export**：寫出 `todo_db_export/`，並複製到 `/workspace/todo_db_export/`。
3. 有時間點的事件（行事曆、會議、到訪）用 events upsert 寫入，`ext_key` 用 `gcal:<eid>` 或 `gmail:<message_id>`，重複送也不會重複建。
4. 寫入掃描時間：`python3 tools/todo_sync.py meta --summary "11:40 掃描：新信 3 封，更新 WF-002、新增 WF-053"`。網頁上方會顯示「bot 最後掃描」。
5. 覆寫 Drive 備份（**2026-11-27 起改寫到「<CLOUD_SYNC_ROOT>/task-ops-dashboard/exports」，id `YOUR_EXPORT_FOLDER_ID`**；舊位置 `YOUR_GDRIVE_ID` 的舊檔保留不刪、不再覆寫）：
   - 對 `state.json` 的 `todo_panel.drive_files`（已換成 task-ops-dashboard/exports 裡的新 file id，含 review.csv）裡每個檔案，呼叫 user-Google-drive 的 `update_file_content`，參數是 `fileId=<id>`、`textContent="$file:/workspace/todo_db_export/<檔名>"`、`contentMimeType`（.json 用 application/json、.csv 用 text/csv、.md 用 text/markdown）。這樣檔案內容不會進對話。
   - **不要用 UploadFile 重傳**，那會新增重複檔。只有 drive_files 裡缺某個檔案時才用 UploadFile（folderId 用上面的 id），並把新的 file id 記回 state.json。
   - 資料沒變（export 的 count 和上一輪一樣，也沒有 push 或 pull 變更）時，可以只覆寫 todos.json、meta.json。
   - 限制：Drive 的 CSV 經 update_file_content 覆寫後會失去 UTF-8 BOM（`$file` 讀檔時會去掉 BOM）。box 上的 CSV 仍有 BOM。
6. 若 D1 資料遺失：
   1. 從 Drive 下載 todos.json、events.json、changelog.json、meta.json，用 cursor 的 DownloadFile 下載到 `todo_db_export/`。
   2. 執行 `python3 tools/todo_sync.py restore`，或 `restore --file <路徑>/todos.json`。
   - 只會補 D1 缺的列，保留原本的 lead_locked、updated_by、時間。變更紀錄用 seq 去重，事件用 ext_key 去重，重跑也安全。

## curl 範例（token 只從 env 檔載入，不顯示）
```bash
set -a; . /path/to/local/secrets set +a
H=(-H "Authorization: Bearer $TODO_API_TOKEN" -H "Content-Type: application/json")
curl -s "${H[@]}" "$TODO_API_BASE/todos" | python3 -c 'import sys,json;d=json.load(sys.stdin);print(d["count"])'
curl -s "${H[@]}" "$TODO_API_BASE/todos?since=2026-11-17T03:00:00Z"            # 只取 updated_at 之後有變的（UTC ISO）
curl -s "${H[@]}" "$TODO_API_BASE/changelog?since=2026-11-17T03:00:00Z&limit=500"  # 也可以用 /api/changes；加 &id=WF-002 只看單項
curl -s "${H[@]}" -X PATCH "$TODO_API_BASE/todos/WF-002" -d '{"progress":"…","updated_by":"bot-hourly"}'
curl -s "${H[@]}" -X POST "$TODO_API_BASE/todos/bulk" -d '[{"id":"WF-053","title":"…","priority":"P1","status":"待處理","source_type":"email","sources":[{"label":"Gmail｜…","url":"https://mail.google.com/mail/u/?authuser=user@example.com#all/<message_id>"}],"updated_by":"kb-sync"}]'
curl -s "${H[@]}" -X POST "$TODO_API_BASE/events" -d '{"ext_key":"gcal:<eid>","title":"…","start_at":"2026-11-18T15:30:00+08:00","end_at":"2026-11-18T16:30:00+08:00","remind_at":"2026-11-18T15:00:00+08:00","related":"WF-038","sources":[{"label":"行事曆","url":"https://www.google.com/calendar/event?eid=<eid>"}]}'
curl -s "${H[@]}" -X PUT "$TODO_API_BASE/meta" -d '{"last_scan_at":"2026-11-17T03:40:00Z","last_scan_summary":"…","updated_by":"bot"}'
```

## API 一覽
| 方法 | 路徑 | 說明 |
|---|---|---|
| GET | /api/todos[?since=ISO] | 全部，或 updated_at > since 的待辦。回傳含 server_time，下一輪拿它當 since |
| GET | /api/todos/:id | 單筆 |
| PATCH | /api/todos/:id | 改欄位。bot 改到 lead_locked 欄位會被略過，回傳 skipped_lead_locked；真的要改要加 `"force":true`，但只有 負責人 明確要求才能用 |
| POST | /api/todos | 新增，不給 id 就自動編下一個 WF 號；id 已存在回 409 |
| POST | /api/todos/bulk | 批次 upsert（≤200 筆）：不存在就新增，存在就照 PATCH 規則更新 |
| GET | /api/changelog 或 /api/changes ?since=&id=&limit= | 變更紀錄（新到舊） |
| GET | /api/events?from=ISO | 事件（結束或開始時間 ≥ from） |
| POST | /api/events 或 /api/events/bulk | 事件 upsert，以 ext_key 去重 |
| PATCH | /api/events/:id | 改事件 |
| GET / PUT | /api/meta | last_scan_at、last_scan_summary 等 key/value |
| PUT | /api/admin/asset | （bot）上傳前端檔案 |
| POST | /api/admin/changelog_restore | （bot）還原變更紀錄 |

### 欄位值
- status：待處理／等負責人決策／等別人／進行中／觀察中／已關閉。改成「已關閉」會自動填 resolved_at，重新開啟會清空。
- priority：P0 今天、P1 本週、P2 本月、P3 長期。
- source_type：email／gchat／teams／calendar／口頭交辦／wechat。
- 時間：deadline 用 `YYYY-MM-DD`；remind_at、start_at、end_at 用帶時區的 ISO，例如 `2026-11-17T14:30:00+08:00`。伺服器 updated_at 是 UTC。
- updated_by：網頁上 負責人 本人是 `owner`（伺服器依登入 cookie 判定，bot 無法冒用；不論是 Google 或密碼登入都記 `owner`，所以「負責人 改過的欄位 bot 不覆蓋」照常生效。實際登入的 email 看 `/api/me`），知識庫同步是 `kb-sync`，其他 bot 請用 `bot-<任務名>`，測試用 `bot-test`（pull 時不會寫進 md）。
- bastion（交辦堡壘機）＝true 只代表 負責人 授權**唯讀掃描**；build／Gerrit／Jenkins／燒錄仍要先問 負責人。

## 安全
- 網頁沒登入一律轉到 /login，/api 沒 token 回 401。只有 manifest 和圖示是公開的（沒有資料）。
- Worker secrets 只存密碼和 token 的 SHA-256 雜湊，加上隨機的 SESSION_KEY。要換密碼或 token：在 box 產生新值寫進 env 檔，再用 Cloudflare 連接器更新 secret（`PUT /accounts/{id}/workers/scripts/task-ops-dashboard/secrets`，內容放 SHA-256 雜湊）。
- Cloudflare Access（Zero Trust）目前未啟用，連接器也沒有 Access 權限。要改用 Access（one-time PIN、只允許 owner@example.com 和 user@example.com），需要 負責人 本人在 dashboard 啟用 Zero Trust。

## 來源連結在手機上開 App（WF-053，2026-11-17）
- 判斷方式：寬度 ≤1023px，而且是 iPhone/Android UA 或觸控螢幕（pointer:coarse），就算手機模式。其餘一律用 `target=_blank` 開原網址。
- iOS 的網址改寫：
  - Gmail：`googlegmail:///cv=<16 碼 message_id>[/accountId=N]`。N 在頁面「今天 → 說明」設定（存在 localStorage），預設不指定。
  - Drive：`googledrive://<原網址>`。
  - Docs／Sheets／Slides：`googledocs://`、`googlesheets://`、`googleslides://` 加原網址。
  - 日曆：`googlecalendar://`（只開 App）。Chat：`googlechat://`（只開 App）。
- Android 用 `intent://…;package=…`。
- 後備：1.5 秒內頁面沒進背景，就改開原網址（保留 authuser）。
- 這些 scheme 都不是官方文件格式，Google 可能隨時更改。
- 新增來源時，Gmail 連結請維持 `https://mail.google.com/mail/u/?authuser=user@example.com#all/<message_id>` 格式，才能抽出 id。

## 提醒同步行事曆（負責人 規則 2026-11-17 14:53）
待辦網頁上**所有**設了 remind_at 的項目，不論是 bot 設的還是 負責人 在網頁上自己設的（updated_by=owner），都要在 負責人 的公司行事曆建事件。
- **連接器：** user-Google-calendar--acmetech，calendarId=`primary`（user@example.com）。
- **對照表：** `tools/todo_gcal_map.json`，格式為 `items[WF] = {event_id, remind_at, html_link, summary, set_by}`。每輪先讀它，用來防止重複建立。
- **事件格式：**
  - 標題「WF-xxx 待辦名稱」，開始＝remind_at，長度 15 分鐘，`timeZone=Asia/Taipei`。
  - 說明附待辦網頁 https://your-task-dashboard.workers.dev 和該項來源連結。
  - 提醒設 `reminders=[{method:popup,minutes:10}]`、`useDefaultReminders=false`。
  - **不加任何 attendee**，`sendUpdates=none`。
- **每輪的規則：**
  1. **沒有就建：** 未關閉、remind_at 在未來、而且對照表沒有這個 WF 時，先用 `search_events query="WF-xxx"` 確認行事曆上沒有，再用 create_events 建立，並寫回對照表。
  2. **remind_at 變了就更新：** 對照表的 remind_at 和網頁不同時，用 update_event 改開始和結束時間（sendUpdates none），並更新對照表。remind_at 被清空時，比照第 3 點處理。
  3. **關閉就刪（2026-11-17 21:41）：** 任何已關閉的待辦若有行事曆提醒事件，都要移除（含已過期的）。`python3 tools/todo_sync.py gcal` 每次執行會冪等清理：把已關閉待辦移出對照表、清空 D1 的 gcal 欄位，並列出 `calendar_delete`（只屬於已關閉待辦的事件，bot 用 `delete_event`、`sendUpdates none`；已刪過再跑也安全）與 `unshare`（與其他未關閉待辦共用的事件不要刪，只從標題／描述拿掉該 WF）。events 表裡的真實會議（`ext_key=gcal:…`，例如 LabA、DemoCtrl）不要當成待辦提醒刪。重新開啟且仍有未來 remind_at 的卡，下一輪「沒有就建」會重建事件。
  4. **標題改了：** 用 update_event 同步 summary。
- events 表裡本來就是行事曆事件的項目（`ext_key=gcal:…`），例如 LabA（`demo_gcal_event_001`）、DemoCtrl，不再另外建提醒事件。
- get_event 不會回傳 reminders 欄位。要確認提醒有沒有設好，看 update_event 的回傳。

## 登入方式（2026-11-17 改成 Google 登入）
- **主要方式：** 登入頁按「用 Google 登入」。流程是 `/auth/google` → Google（OIDC、PKCE S256、scope `openid email profile`、`prompt=select_account`）→ `/auth/callback`。
- **允許的帳號：** 只有 `owner@example.com`、`user@example.com`。其他帳號一律回 403。
- **callback 的檢查：**
  - state 存在 HMAC 簽章的 `bt_oauth` cookie（Path=/auth，10 分鐘），callback 時比對；假的或過期的 state 回 400。
  - 用 code + code_verifier 換 token。
  - 驗 id_token 的 RS256 簽章（Google JWKS）、aud = client_id、iss、exp、nonce、email_verified。
- **session：** 成功後發 `bt_sess` cookie（30 天、HttpOnly、Secure、SameSite=Lax），內容含登入的 email 和 HMAC。
- **備援：** 密碼登入仍可用，收在登入頁下方「用密碼登入（備援）」。之後關不關由 負責人 確認 Google 登入沒問題後再決定。
- **`/api/me`：** 回傳 `{actor, login_method: google|password|token, email}`。
- **OAuth 用戶端：**
  - Google Cloud 專案 `task-ops-dashboard`，同意畫面是外部、測試模式。測試使用者就是上面兩個帳號；要加人得先去 GCP 加測試使用者，也要改 Worker 的 ALLOWED_EMAILS。
  - client JSON 在 `secrets/google_oauth_client.json`，env 檔的 `GOOGLE_OAUTH_CLIENT_JSON` 記錄這個位置。
  - Worker secret 是 `GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`。**不要印出 client secret。**
  - 換 secret 的方式：在 box 把 code 寫進檔案，再用 Cloudflare execute 的 `code="$file:..."` 送出，送完刪檔，值就不會出現在對話裡。
- **bot API token 不變。**

## 卡片三按鈕、bot 指令、行事曆回寫（2026-11-17 19:30）
網頁每張卡片底部改成三個按鈕（狀態下拉選單已移除；改狀態請進詳細頁或看板拖拉）：
- **⏰ 提醒**：沒設過 → 選時間寫入 `remind_at`。設了 → 黃燈「行事曆建立中（≤10 分）」；`gcal_event_id` 有值且 `gcal_remind_at` 和 `remind_at` 相同 → 綠燈「已加入行事曆 ⏰時間」，點了開該行事曆活動（手機開 App、電腦開網頁）。時間已過但沒有對照 → 灰色「提醒已過」。**負責人 不能清空 remind_at**（伺服器回 400，可以改時間）。
- **↩️ 回覆**：面板有「✉️ 回信」（只有含 Gmail 來源的卡才有）和「🤖 對 bot 下指令」。回信只會開 Gmail 撰寫畫面（電腦 `mail.google.com/mail/u/?authuser=user@example.com&view=cm&fs=1&tf=1&to&su&body`；iPhone `googlegmail:///co?to&subject&body`，1.5 秒沒跳走改開網頁；Android 用 `mailto:`），**網頁和 bot 都不寄信**；內容存到 `bot_instructions`（kind=gmail_reply，status=opened_in_gmail）並寫入變更紀錄「(回信內容)」。
- **✓ 關閉**：照舊；已關閉的卡顯示「重新開啟」。

### D1 新增
- todos 欄位：`gcal_event_id`、`gcal_link`、`gcal_remind_at`、`gcal_synced_at`（行事曆對照）、`reply_to`、`reply_subject`、`reply_msg_id`（回信預設收件人／主旨）。這些欄位**不在** PATCH 的 FIELDS 裡，只能用下面的專用 API 改。
- 表 `bot_instructions`：id、todo_id、kind（bot／gmail_reply）、text、status（pending／in_progress／done／failed；回信是 opened_in_gmail）、result、created_at、created_by、done_at、done_by、meta、webhook_status。
- 表 `webhook_errors`：ts、instruction_id、todo_id、http_status、error。

### 新 API
| 方法 | 路徑 | 誰 | 說明 |
|---|---|---|---|
| PUT | /api/todos/:id/gcal | bot | `{"event_id","html_link","remind_at","updated_by":"bot-gcal"}`，回寫行事曆對照；event_id 給空字串＝清除 |
| POST | /api/gcal/bulk | bot | 上面的陣列版（≤200，每筆加 `id`） |
| PUT | /api/todos/:id/reply_ctx | bot | `{"to","subject","message_id"}`，回信預設收件人／主旨 |
| POST | /api/reply_ctx/bulk | bot | 陣列版 |
| POST | /api/instructions | 負責人／bot | `{"todo_id":"WF-066","text":"…"}` → 存 pending、寫變更紀錄「(對 bot 指令 #id)」，並觸發 webhook |
| GET | /api/instructions?status=pending[&todo_id=][&kind=bot\|gmail_reply\|all][&limit=] | 都可 | pending 由舊到新，其他由新到舊 |
| PATCH | /api/instructions/:id | bot | `{"status":"done","result":"…","updated_by":"bot-xxx"}`（status 可 pending／in_progress／done／failed），結果會顯示在網頁卡片的回覆面板 |
| POST | /api/todos/:id/reply_log | 負責人 | 網頁回信面板自動呼叫（存回信內容） |
| GET | /api/webhook_errors | 都可 | 最近 100 筆 webhook 失敗 |
| GET | /api/version | 都可 | 輕量版本戳：`{version, todos, events, instructions, meta, changelog, changelog_seq}`。`version`＝`changelog_seq:最大時間`。前端每 4 秒輪詢，有變化才重抓資料 |

CLI（token 不顯示）：
```bash
cd /path/to/local/secrets
python3 tools/todo_sync.py instructions                 # 列 pending，並更新 meta last_scan（例如「輪詢：無待處理指令」）
python3 tools/todo_sync.py instructions --all --wf WF-066
python3 tools/todo_sync.py instructions done 7 --result "已把等待誰改成 LabA"   # --failed／--progress
python3 tools/todo_sync.py replies                      # 負責人 寫過的回信內容
python3 tools/todo_sync.py gcal                         # 對照表 → 網頁綠燈；清理已關閉待辦的對照（冪等），並列出待刪／共用事件；同時更新 last_scan
python3 tools/reply_ctx_backfill.py [WF-xxx ...]        # 從 raw/mail 推回信收件人／主旨
```

### Webhook（即時通知 bot）
- 負責人 送出指令、寫入 D1 後，Worker 用 `ctx.waitUntil` POST 到 secret `BOT_WEBHOOK_URL`，header `Authorization: Bearer <BOT_WEBHOOK_KEY>`（Grok Bot／Cursor routine webhook 的寫法），body 只有 `{"event":"bot_instruction","wf":"WF-xxx","instruction_id":N}`，不含指令全文。
- 失敗不影響送出；結果寫在 `bot_instructions.webhook_status`（ok 200／error 401…／not_configured），失敗另記 `webhook_errors`。
- 設定 secret：負責人 把值存到 box 環境變數後，執行 `python3 tools/todo_panel/make_webhook_secret_js.py`，再用 Cloudflare 連接器 execute 帶 `code="$file:/workspace/cf_set_webhook.js"`，送完 `rm /workspace/cf_set_webhook.js`。box 上的 wrangler 沒有登入 Cloudflare，所以不用 wrangler。

### 部署方式（Worker 本體）
`tools/todo_panel/worker.js` 改完 → 產生含程式碼的 JS（multipart PUT `/accounts/{id}/workers/scripts/task-ops-dashboard`，metadata 帶 D1 binding、`keep_bindings:["secret_text","secret_key"]`、compatibility_date 2026-11-16、observability）→ Cloudflare 連接器 execute `code="$file:…"`。2026-11-17 19:30 前的版本備份在 `tools/todo_panel/backup-20261117-1930/`（含當時的 worker、index.html、todos、changelog、settings）。

## GitHub／PR 不得建成待辦（負責人 2026-11-17 21:40）
GitHub／PR 相關事項（含 private-skills-repo 的 PR、建 repo、GitHub App、關閉或合併 PR）**不要寫進待辦網頁**，一律移交「迭代更新_Github」審查追蹤。
- `todo_sync.py push` 會跳過這類知識庫項目（關鍵字：`github.com`、`private-skills-repo`、`Cursor GitHub App`、`PR #數字`、`/pull`、`pull request`，或專案名為 `private-skills-repo`），避免下一輪又被推回來或新建。
- 不匹配單純出現「GitHub」字樣的資安盤點（例如 WF-049 GitLab／GitHub 權限），也不匹配 Redmine `#編號` 或 Gerrit Merge。
- 已關閉的 GitHub／PR 待辦以網頁為主檔，push 本來就不會回推；加上過濾後即使主檔有誤也不會重建。

## 網頁即時更新（負責人 2026-11-17 21:44）
- 前端不再每 30 秒整包重抓。改為每 4 秒 GET `/api/version`，`version` 有變才重抓 todos／events／meta 並重繪。
- 分頁切回前景（`visibilitychange`）會立刻檢查版本。
- 負責人 在網頁上的關閉、提醒、指令、儲存，送出後立刻改本地資料並重繪，不必等輪詢。
- `todo_sync.py instructions` 與 `gcal` 都會更新 meta 的 `last_scan_at`／`last_scan_summary`（例如「輪詢：無待處理指令」），標頭「bot 最後掃描」會跟著刷新（因為 version 含 meta 的 updated_at）。

## 手機開 Gmail 來源（gmail_map 回填，11/17 22:20 起）
- iPhone 上點 Gmail 來源或「開原信」會跳出選單：「用瀏覽器直接開這封信」（`https://mail.google.com/mail/mu/mp/?authuser=user@example.com#cv/Inbox/<threadId>`）、「在 Gmail App 搜尋這封信」（先複製 `rfc822msgid:<Message-ID>` 再開 `googlegmail://`）、「桌面版網頁」。Gmail iOS App 沒有能開單封信的 deep link（`googlegmail:///cv=...` 已失效）。
- 選單需要的 threadId／Message-ID／主旨存在 D1 meta 的 `gmail_map_N` 鍵（不動 todos）。`todo_sync.py push`／`sync` 結束會自動跑 `gmail-map`：從快取和 `raw/mail` 的 `rfc822_id` 欄合併寫入（不刪已回填、含已關閉信件的舊資料）。也可單獨跑 `python3 tools/todo_sync.py gmail-map`。
- 若輸出的 `gmail_map.missing` 不是空陣列，這一輪要補回填，否則 iPhone「在 Gmail App 搜尋這封信」會顯示「找不到這封信的搜尋字串（bot 還沒回填）」：
  1. `python3 tools/todo_panel/gmail_map_backfill.py need` 可再列一次缺的 message id。
  2. 每個 id 呼叫 user-Gmail--demo-example-com `read_email`，`messageFormat:"RAW"`、`maxChars:20000`、`write_to_file:true`（只讀，不改標籤、不標已讀、不寄信、不建草稿）。
  3. `python3 tools/todo_panel/gmail_map_backfill.py ingest <寫出的檔案...>`，再 `python3 tools/todo_sync.py gmail-map`。
- 建議：新信寫入 `raw/mail` 時多一行 `- rfc822_id: <去掉角括號的 Message-ID>`（必須含 `@`，不要把 Gmail hex `message_id` 寫進來）。下一輪 sync 會自動進 gmail_map，不必再叫連接器。
- 沒回填的信，選單仍可用：瀏覽器連結改用 message id，App 選項只開 App 首頁。

## 2026-11-26 改版：附檔／用量面板／立即更新／霓虹主題（負責人 11/26 03:05 授權）

### D1 新增資料表
- `attachments`：id、todo_id、name、mime、kind（image／file）、source（gmail／drive／redmine／url）、url（https，點了新分頁開）、thumb_url、size、note、ext_key（唯一，去重）、has_blob、created_at、created_by
- `attachment_blobs`：att_id、content_type、body（base64 縮圖，≤約 500KB）、bytes。R2 未啟用，所以圖片縮圖存 D1，經 `/api/att/:id/thumb` 輸出（需登入或 token；CSP img-src 'self' 不必放寬）
- `usage_log`：id、ts、pct（Grok Super 週用量上限 %）、reset_at、plan、note、created_by。**Grok 不提供 token 數，只有百分比**

### 新 API（Authorization: Bearer $TODO_API_TOKEN；網頁用 session）
| 方法 | 路徑 | 誰 | 說明 |
|---|---|---|---|
| GET | /attachments[?todo_id=WF-xxx] | 皆可 | 附檔清單；有縮圖時 thumb_url=/api/att/:id/thumb |
| POST | /attachments | bot | 單筆或陣列（≤50）upsert，ext_key 去重；欄位 todo_id,name,url(https),source,mime,kind,size,note,ext_key,thumb_url,thumb_b64,thumb_type(png/jpeg/gif/webp) |
| DELETE | /attachments/:id | bot | 只刪網頁紀錄，不動來源 |
| GET | /att/:id/thumb | 皆可 | 縮圖位元組 |
| GET | /usage[?days=8] | 皆可 | `{unit:"percent_of_weekly_limit", token_count_available:false, latest, snapshots[]}` |
| POST | /usage | bot | `{pct, reset_at?, ts?, note?, plan?}` 寫一筆快照 |
| POST | /refresh | 負責人／bot | 網頁「⚡ 立即更新」：建一則 bot_instructions（todo_id=`SYSTEM`、kind=bot、meta.type=`manual_refresh`），並送 webhook `{"event":"manual_refresh","wf":"SYSTEM","instruction_id":N}`；10 分鐘內已有 pending／in_progress 就回 deduped 不重送 |
| GET | /refresh | 皆可 | 最近一次手動更新指令的狀態 |
`/api/version` 另含 attachments、usage 時間戳，附檔或用量快照有變時網頁也會即時刷新。

### todo_sync.py 新子命令
```
python3 tools/todo_sync.py usage --pct 2.5 --reset 2026-11-29T23:48:00+08:00 [--note "排程 10:00"] [--ts ISO]
python3 tools/todo_sync.py usage --show [--days 8]
python3 tools/todo_sync.py attach list [--wf WF-xxx]
python3 tools/todo_sync.py attach add --wf WF-xxx --name 檔名 --url https://… [--source gmail|drive|redmine|url] [--mime image/png] [--size N] [--file 本機圖片] [--ext-key KEY] [--note …]
python3 tools/todo_sync.py attach import --file manifest.json    # JSON 陣列，欄位同 add；file 指本機圖片會自動縮圖上傳
python3 tools/todo_sync.py attach redmine [--wf WF-xxx] [--dry-run]   # 只讀 GET Redmine 附件（圖片會 GET 下載後縮圖）
python3 tools/todo_sync.py attach rm <id>
python3 tools/todo_sync.py refresh-status
```

### 部署
- 前端：`python3 tools/todo_panel/deploy_assets.py`（含 index.html、icon.svg、PNG 圖示、manifest）。重產 PNG：`deploy_assets.py --render-icons`（headless Chrome 從 `tools/todo_panel/assets/icon.svg` 轉）。
- Worker：照舊用 Cloudflare 連接器 `execute` 上傳 multipart（metadata：main_module worker.js、compatibility_date 2026-11-16、D1 綁定 DB、keep_bindings secret_text／secret_key）。11/26 部署腳本範本：`/workspace/todo_redesign/mk_deploy.py`。

## 預處理狀態與處理計時（2026-11-27；2026-12-01 起全面停用）
> **2026-12-01 負責人：**「所有都不需要預處理」。網頁已隱藏預處理欄位、狀態燈和按鈕；本地腳本以 `PREPROC_ENABLED=false` 關閉，不刪程式、不刪 D1 欄位。每小時掃描**不要**再排入預處理。以下保留作歷史說明。

負責人 原本的流程：Antigravity 先對每張卡做只讀預處理（分析＋建議），負責人 只審核、做決策；沒預處理過的卡可以先不動。

### 新欄位（D1 `todos`，migration：`tools/todo_panel/migration_20261127_preproc.sql`）
| 欄位 | 說明 |
|---|---|
| pre_state | `未預處理`（預設）／`預處理中`／`已預處理・待決策`／`負責人已決策` |
| pre_started_at / preprocessed_at | Antigravity 開始／完成預處理（UTC ISO） |
| decided_at | 負責人 決策時間：負責人 在網頁按「✔ 標記已決策」，或（預處理之後）第一次改狀態或「我的決定」時由伺服器自動寫入；若 decided_at 早於 preprocessed_at 視為舊決策，下次 負責人 操作會更新 |
| pre_verdict | PASS／ISSUES／BLOCKED |
| pre_doc_url | 分析全文 Google Doc（https） |
| pre_summary | 精簡分析（網頁詳情可展開；寫法是「我的推論，非來源原文」） |
| time_note | 時間回填備註（例如 created_at 是 11/17 匯入時間、decided_at 查無） |
| closed_at | 不另存；API 輸出時＝已關閉卡的 resolved_at |
created_at 沿用原欄位（建卡時間）。不改卡片原本的 status、priority。

### API
| 方法 | 路徑 | 誰 | 說明 |
|---|---|---|---|
| PATCH／POST | /api/todos/:id/preproc | bot | 寫上表欄位（不碰 lead_locked、status、priority）。`decided_at` 已有值時不覆蓋，除非 `"force":true`；`"backfill":true` 搭配 `created_at` 可回填建卡時間。每個變更寫 changelog。回傳含 `timing` |
| POST | /api/todos/:id/decide | 負責人／bot | 設 `pre_state=負責人已決策`，並在需要時寫 decided_at |
| GET | /api/review[?format=csv] | 皆可 | 每張卡：created_at、pre_started_at、preprocessed_at、decided_at、closed_at、preprocess_hours、wait_decision_hours（等待中算到現在，wait_decision_open=true）、total_hours（未關閉算到現在，total_open=true）、time_note、pre_doc_url。csv 有 UTF-8 BOM |
/api/todos 的每筆待辦也多了上面的欄位與 closed_at。

### 每張卡預處理的步驟（bot）
1. 開始前：`PATCH /todos/WF-xxx/preproc {"pre_state":"預處理中","pre_started_at":"<UTC ISO>","updated_by":"bot-antigravity-preproc"}`。
2. 用 `/workspace/ai-workers/run.sh antigravity <brief> --timeout 900`（不加 --write，最多 3 個平行）。來源包產生器：`/workspace/agy-todo-analysis/round2/build_packs.py`；引用核對：`round2/verify.py`。
3. 自己核對引用後：progress 追加「Antigravity 分析｜待 負責人 審核（我的推論，非來源原文）」區塊（ISSUES 開頭加「資料不足：缺 X」），全文存 Drive `task-ops-dashboard/analysis`（id `YOUR_GDRIVE_ID`），再 `PATCH /preproc` 設 `已預處理・待決策`、preprocessed_at、pre_verdict、pre_doc_url、pre_summary。工具：`/workspace/dash_v3/preproc_write.py <spec.json>`。
4. BLOCKED、429、quota、not logged in：停止派新的，回報 負責人。
5. 新卡建立後下一輪掃描就排入預處理（排除 GitHub 相關卡、Redmine 已全部 Closed 而隱藏的卡）。

### 網頁
- 卡片上：🧠「已預處理｜待決策」發光徽章（ISSUES 加「・資料不足」）、⏱ 預處理耗時／等待決策／總處理時間、📄 分析全文（新分頁）。
- 今天分頁：「🧠 已預處理待決策」統計鈕與清單；待辦分頁：預處理篩選（待我決策／預處理中／未預處理／已決策）。
- 詳情：Antigravity 預處理區塊（各時間點、時間備註、可展開精簡分析、「✔ 標記已決策」）。
- 週報分頁最下方：「⏱ 處理時長回顧」表與「⬇ 匯出 CSV」（/api/review?format=csv）。

### Drive「task-ops-dashboard」（owner@example.com，<CLOUD_SYNC_ROOT>/task-ops-dashboard，id `YOUR_GDRIVE_ID`）
- `原始碼與設定`（id `YOUR_GDRIVE_ID`）：index.html、worker.js、deploy_assets.py、mk_deploy_worker.py、todo_sync.py、gmail_map_backfill.py、migration SQL、icon.svg、本說明、wrangler.toml、todo_panel_config.json（state 設定，不含 token）、todo_panel.env.example（只有變數名稱）。
- `待辦匯出`（id `YOUR_EXPORT_FOLDER_ID`）：每輪覆寫的匯出檔（file id 在 state.json `todo_panel.drive_files`）。
- `antigravity分析`（id `YOUR_GDRIVE_ID`）：第二輪起的分析全文；第一輪 6 張在舊資料夾 `YOUR_GDRIVE_ID`，索引 Doc 兩邊都列。

## 新聞分頁（2026-11-27 起；同日下午改為 v2「今日精選 10 篇」）

網頁底部分頁「新聞」。資料在 D1 的 `news`、`news_prefs`（v2 migration：`tools/todo_panel/migration_20261127_news_v2.sql`，新增 media、lang、metrics、body、emb、shown_day、opened、feedback_at）。前端改完跑 `python3 tools/todo_panel/deploy_assets.py index.html`。Worker 綁定：D1 `DB`＋Workers AI `AI`（embedding 用 `@cf/baai/bge-m3`，量化成 int8 存 `emb`；AI 不能用時自動只用 TF-IDF）。每天補池步驟見 `tools/news_fetch.md`，腳本 `tools/news_ingest.py`。

### API
- `GET /api/news?view=daily`：今日精選 10 篇。今天已推過、還沒按的先保留；空位從沒推過的候選（7 天內）依分數補，同作者最多 2 則、同主題最多 4 則；補上的寫 `shown_day=今天`（台北日期）。按過喜歡／收藏／不感興趣的不再出現在精選。回應含 `pool`：`unseen`（還沒推過的候選數）、`low`（< 20）、`today_shown` 等；變動時寫入 `meta.news_pool`（含 note「候選快用完…」）。
- `GET /api/news`：全部候選（舊行為），可加 `view=liked`、`saved=1`、`view=hidden`、`source=`、`topic=`、`limit=`、`include_hidden=1`。每則多了 `media`、`metrics`、`why`（分數拆解）。
- `GET /api/news/pool`：不寫入的候選池狀態＋喜好權重（`prefs.author`、`top_topics`、`bottom_topics`），給 routine 判斷要不要提早補池。
- `POST /api/news`（**只限 bot token**）：同前，多收 `media`、`lang`、`metrics`、`body`。新增或文字變動的會自動算 embedding（回應 `embedded`／`embed_error`）。
- `POST /api/news/embed`（bot）：補算缺 embedding 的候選（最多 100 則）。
- `POST /api/news/<id>/feedback`：`{action, refill}`。action：like／unlike／save／unsave／hide／unhide／open（點開原文或放大圖，+0.5、不改 updated_at）。`refill:true` 時回應附 `daily`（補好的 10 篇＋pool），前端不用重新整理。

### 排序（越用越準）
`score = 新鮮度 + 偏好權重 + 相似度 + 探索 + 熱度 + 有圖`
- 新鮮度 `10·exp(−小時/72)`。
- 偏好權重：news_prefs（喜歡 +2、收藏 +3、不感興趣 −3、點開 +0.5；來源 ×0.25＋作者＋各主題），±8 封頂。
- 相似度（內容式推薦，參考 permacommons/habitfeed、wildlifechorus/condenseit）：個人輪廓＝喜歡／收藏（×1.5）／點開（×0.3）的平均 − 0.7×不感興趣的平均，回饋以 30 天半衰期衰減；冷啟動加上 負責人 興趣種子文字（SiliconVendor Wi-Fi 7/8、嵌入式、Wi-Fi sensing、AI 工具、半導體、YouTube、奇聞），回饋越多種子權重越小。`10·cos(embedding) + 4·cos(TF-IDF)`；沒有 embedding 時 `8·cos(TF-IDF)`（中文二字詞＋英文單字）。
- 探索（Thompson sampling，參考 antonismand/Personalized-News-Recommendation、TylerJForstrom/BanditFeed）：每個主題與作者一個 Beta(1+正回饋, 1+負回饋)，顯示過但沒反應算 0.15 次負回饋；以「日期＋鍵＋id」當種子取樣，同一天排序穩定，範圍約 ±2。避免只推同一類。
- 熱度（參考 xai-org/x-algorithm：多種互動預測加權成一個分數；我們沒有個人互動模型，用公開互動數當先驗）：`0.8·log10(1+讚+2×(轉貼+書籤)+回覆)`，最多 3。
- 有圖 +1.5。
- 卡片「🧭 為什麼推薦」可展開看每項分數。

### 前端
篩選：🗞 今日精選 10 篇（預設）／❤️ 感興趣／⭐ 收藏／全部候選（可點主題標籤）。每張卡：來源、作者、時間、標題（點開原文新分頁）、完整圖片（1 張依原比例最高 560px，多張 2 欄；點了全螢幕放大 `?name=orig`，Esc 或點背景關閉，載入失敗退回 large）、影片／GIF 顯示封面＋▶，點了到 X 原文播放、摘要（7 行，點一下展開）、主題標籤、為什麼推薦、三顆鈕（❤️ 感興趣、⭐ 收藏、🚫 不感興趣）。精選頁按三顆鈕後卡片淡出並立刻補回 10 篇；候選 < 20 則時頂部顯示橘色「候選快用完」提示。不更動待辦三鈕、紅底、其他分頁。

### 新聞抓取規則（routine 用）
1. **只讀、不互動**：X 只用讀取工具（公開 `search_news`、`search_posts_all`、`get_posts_by_ids`，負責人 連線的 `get_users_timeline`）。**不發文、不按讚、不轉貼、不追蹤、不回覆、不開聊天。** 其他平台只讀公開頁，不登入。
2. **不要捏造**：只寫實際讀到的內容。X 新聞摘要標明「X 彙整」。原帖被截斷不腦補。
3. **去重與寫入**：用 `tools/news_ingest.py`（token 由 todo_sync 從 env 檔讀，不印出）。
4. **額度與失敗**：429、quota、未登入、權限不足就停，回報，不換會發文或要登入的方法。
5. **通知**：結果寫網頁與 Drive 即可，不在聊天裡推播給 負責人。

### 2026-11-27 15:18 正方形圖片（負責人 t155u）
- 新聞卡圖片一律是正方形（`aspect-ratio:1/1`、`object-fit:cover` 置中裁切），所有卡片圖片大小一致。多張圖只顯示第一張，右上角標「1/N 張」；點了全螢幕看原圖（不裁切），可用 ‹ ›／方向鍵切換。影片／GIF 封面也是正方形，保留 ▶，點了到 X 原文播放。
- 沒有圖或圖片載入失敗（document 層攔 img error）時，改顯示預設圖 `/news-fallback.jpg`：@elonmusk 的 X 頭像（user.fields profile_image_url，`_normal`→`_400x400`，下載自存 `elonmusk-400.jpg`）右下角疊上自繪 X 標誌（`x-logo.svg`，黑底白 X），512×512。三個檔都在 `tools/todo_panel/assets/`，由 `deploy_assets.py` 上傳到 D1 assets，Worker 的 PUBLIC 清單公開提供（快取 1 天），不熱連結 X。

## 新聞分頁 v3（2026-11-27 15:26 台北）
- 新聞分頁只顯示「🗞 今日精選 10 篇」：拿掉 今日精選/感興趣/收藏/全部候選、平台、主題篩選；主題標籤改成純文字。前端固定呼叫 `GET /api/news?view=daily`，最多顯示 10 篇。按 感興趣／收藏／不感興趣 一律帶 `refill:true`，馬上補回 10 篇。後端候選池、收藏、感興趣資料都保留，只是不顯示。
- 卡片圖片：正方形框（aspect-ratio 1/1）內放**整張縮圖不裁切**（`object-fit:contain`），空白處用同一張圖的模糊暗化背景（`.news-slide .bg`，pbs `name=small`）。多張圖是 scroll-snap 橫向輪播（`.news-track`），右上「i/N」與下方圓點隨滑動更新。
- 點圖 → 全螢幕燈箱 `#nlb` 看原圖（`name=orig`，失敗退 `large`），從點的那張開始；手機左右滑（touchstart/touchend 水平位移 >45px）、桌機 ‹ › 鈕與方向鍵切換，Esc/點背景關閉，顯示「第 i/N 張」。影片/GIF 仍是正方形縮圖＋▶，點了到 X 原文播放。
- 無圖或圖片載入失敗：統一顯示 `/news-fallback.jpg?v=3`（前端加 `?v=3` 避開 1 天快取）。這張是 512×512：馬斯克本人照片＋右下 X logo＋左下署名。
  - 照片來源：Wikimedia Commons「File:Elon_Musk_Royal_Society_(crop2).jpg」https://commons.wikimedia.org/wiki/File:Elon_Musk_Royal_Society_(crop2).jpg
  - 攝影：Debbie Rowe（Royal Society），授權 **CC BY-SA 3.0**（https://creativecommons.org/licenses/by-sa/3.0）；裁切自 File:Elon_Musk_Royal_Society.jpg。合成圖屬衍生作品，同樣以 CC BY-SA 3.0 授權，圖上已標署名。
  - 原圖存 `todo_panel/assets/elonmusk-commons-royal-society-crop2.jpg`，合成用 `assets/news-fallback_compose.html`。
- 備份：`todo_panel/backup-20261127-1523/`，D1 bookmark `00000000-00000000-00000000-demo_d1_bookmark`。這次只改 assets（index.html、news-fallback.jpg），Worker 沒改。

## 2026-12-01：隱藏超過 30 天未更新的 Redmine、全面停用預處理（負責人 01:57 台北時間）

資料庫資料全部保留，沒有刪除卡片或 Redmine 狀態。

### 網頁（前端 `index.html`，ASSET_VER `20261201-0200`）

- **Redmine 超過一個月不顯示：** 來源是 Redmine 的卡片（對應 `redmine_status` 單號、來源連結含 `redmine.example.com/issues/`，或 `source_type=redmine`）若最後更新超過 30 天，就不出現在待辦、今天、週報、提醒。最後更新優先用 Redmine `updated_on`（多張單取最新一筆），沒有才用卡片 `updated_at`。「全部 Closed 而隱藏」的既有規則仍在。資料仍在 D1，可用「顯示已隱藏的舊 Redmine」開關查看（預設關閉，狀態存在瀏覽器 localStorage）。追蹤分頁的隱藏規則在 2026-12-01 02:21 改為依指派對象與指派時間，見下一節；本節的 30 天 `updated_on` 規則只適用待辦等分頁。
- **預處理 UI 關閉：** 卡片徽章／計時、今天分頁的「已預處理待決策」、待辦篩選、詳情的 Antigravity 區塊與「標記已決策」都隱藏。週報「處理時長回顧」只留建卡與總處理時數。程式以 `PREPROC_ENABLED=false` 關閉，沒刪程式碼。

部署：`python3 tools/todo_panel/deploy_assets.py index.html`（只更新 D1 assets，不必重佈 Worker）。

### 本地腳本

- `tools/todo_sync.py`：新增 `PREPROC_ENABLED = False`。匯出仍含預處理欄位，但不要觸發預處理、也不要把預處理標成過時。
- `tools/todo_panel/preproc/queue.sh`、`build_packs.py`、`preproc_write.py`、`verify.py`：開頭加同一旗標，關閉時直接結束。

### 每小時 acmetech routine（本檔不改 routine 本體）

下列步驟與預處理有關，應從 routine prompt 拿掉或註明停用（由秘書 bot 改 routine，本檔只記錄）：

- 「每張卡預處理的步驟（bot）」第 1–4 步（開始 `/preproc`、跑 Antigravity、寫回分析、遇 429 停止）。
- 第 5 步：「新卡建立後下一輪掃描就排入預處理……」。這是 hourly scan 裡真正會觸發預處理的指示。

`todo_panel_api.md` 的「每輪掃描」第 1–6 步、handoff 第 6 節第 1–16 步本身沒有預處理指令。知識庫根目錄 README 沒提到預處理。沒找到獨立的 site-config。handoff 原先寫「預處理【暫停】」，已改成全面停用。

## 2026-12-01：週報改為固定格式純文字＋複製按鈕（負責人 02:13 台北時間）

> **2026-12-01 11:09 起已被取代**：週報分頁改為自動產生「本週完成項目」，12/1 11:23 起網頁也不再顯示這份固定週報（折疊區已移除），只保留本地檔與 `weekly-set/weekly-get`。見文末「待辦＋提醒整合、週報自動清單」一節。

網頁「週報」分頁不再列出本週關閉的 WF 卡片，也不再顯示處理時長回顧（舊畫面以 `LEGACY_WEEKLY_CARDS=false` 關閉，程式碼保留）。改為只顯示一份可更新的純文字週報（等寬、`white-space: pre-wrap`，保留縮排與換行），並提供「複製週報」按鈕。

### 資料

- 存在 D1 `meta.weekly_report`（既有 PUT `/api/meta`，單欄上限 20000 字）。不另改 schema、不必重佈 Worker。
- 第一版內容是 負責人 2026-12-01 提供的原文，一字不改，本地正本：`tools/todo_panel/weekly_report.txt`。
- 寫入：`python3 tools/todo_sync.py weekly-set tools/todo_panel/weekly_report.txt`（只去 UTF-8 BOM、把 CRLF 轉 LF，不改句子）。
- 讀出：`python3 tools/todo_sync.py weekly-get`（stdout 為純文字，方便 diff）。
- 網頁有「編輯／儲存」，負責人 登入後可直接改；儲存仍走 PUT `/api/meta`。
- 每小時掃描**不要自動覆寫**這份週報。有新里程碑、且句子已由 負責人 確認或依下方格式整理好後，再 `weekly-set`。不要擅自改 負責人 寫好的句子。

### 網頁（前端 `index.html`，ASSET_VER `20261201-0216`）

- 週報分頁：標題「週報」、按鈕「複製週報」「編輯」。本文在 `<pre class="weekly-report">`。
- 「複製週報」先用 `navigator.clipboard.writeText` 複製 `meta.weekly_report` 原文（與畫面同一份資料，含 emoji、全形符號、縮排空白）；失敗才退回隱藏 textarea + `document.execCommand('copy')`。成功顯示「已複製」。

部署：`python3 tools/todo_panel/deploy_assets.py index.html`，並先跑一次 `weekly-set` 寫入原文。Worker 沒改。

### 格式規則（每小時排程之後若要更新，必須照這個格式；其他 WF 不寫）

只寫這 4 個主題：Wi-Fi Logo、CertJP DFS、FCC 6 GHz CBP、資安源碼與弱點掃描。

1. 第一行是客戶標頭，例如 `【DemoVendor／DemoISP】DEV-A1／DEV-B2／DEV-A2｜SOC-DEMO`。
2. 每個主題一行：`📝 主題（機種｜實驗室…）`。
3. 每個里程碑一行：`  • 日期｜摘要 (Done/Ongoing)`（左邊兩格空白）。主題總覽句也用同樣的 `  • ` 開頭。
4. 子項目：`      01. 名稱（全名或白話解釋）(狀態)`，底下接 `          問題：` 與 `          解法：`；換行續寫時保留縮排空白（與 負責人 原文一致）。
5. 不要自己改動 負責人 寫好的句子。


## 2026-12-01：追蹤分頁只顯示 MemberB／MemberA、且 30 天內指派的 Redmine 單（負責人 02:21 台北時間）

這條規則**取代**先前追蹤分頁「以最後更新超過 30 天隱藏」的做法。待辦分頁的 Redmine 30 天最後更新規則維持不變。資料庫資料全部保留，沒有刪單。

### 顯示條件（網頁「追蹤／追蹤他人進度」）

- 只列出 Redmine 單，不再列出 WF 待辦卡。
- 目前 `assigned_to` 必須是 MemberB 或 MemberA（名稱比對 memberb／成員乙、membera／成員甲，不分大小寫）。
- 指派時間必須在 30 天內。指派時間以 Redmine journals 裡 `assigned_to_id`（或 `assigned_to`）**最後一次改成目前負責人**的時間為準；沒有這類 journal 就用 `created_on`。Redmine 只 GET，查單時用 `include=journals`。
- 其他人的單、或 MemberB／MemberA 但指派已超過 30 天的單，預設不顯示。「顯示已隱藏的舊 Redmine」開關可查看 MemberB／MemberA 指派超過 30 天的單，不會顯示其他負責人的單。

### 資料與腳本

- `tools/todo_panel/redmine_sync.py` 在掃描追蹤清單後，對 MemberB／MemberA 名下的未關單另 GET `/issues/{id}.json?include=journals`，寫入 `assigned_on`、`assigned_on_src`（`journal` 或 `created_on`）、`created_on` 到 D1 meta `redmine_tracking`。
- 前端 `index.html`（ASSET_VER `20261201-0222`）用 `assigned_on`（沒有則 `created_on`）判斷是否在 30 天內，卡片顯示「指派」時間（台北時間，`assigned_on_src=created_on` 時標「建單」）。

部署：`python3 tools/todo_panel/deploy_assets.py index.html`（只更新前端）。同步指派時間：`python3 tools/todo_sync.py redmine`（只 GET Redmine）。不必重佈 Worker。

## 2026-12-01：待辦＋提醒整合、週報自動清單（負責人 11:09 台北時間，ASSET_VER `20261201-1140`）

只改前端 `tools/todo_panel/index.html`。Worker、D1 schema、資料、B2 行事曆同步（`todo_sync.py gcal`）都沒動。舊檔備份 `index.html.bak-20261201-1115`。

### 分頁

底部分頁剩 5 個：今天、待辦、週報、追蹤、新聞。「⏰ 提醒」分頁已移除，功能併入「待辦」：
- 「待辦」分頁上的徽章＝未來 48 小時（含 6 小時內剛過）的提醒與事件數，就是原本提醒分頁的徽章。
- 待辦分頁新增「提醒／期限」篩選：全部／⏰ 有提醒（有 `remind_at`）／⌛ 快到期（48 小時內要提醒、期限 3 天內或已逾期、或 Redmine 到期日快到）。
- 排序新增「排序：提醒時間」（沒設提醒的排最後）。
- 篩選列下方有可收合的「⏰ 未來 48 小時的提醒與事件」區塊，就是原提醒分頁的內容：行事曆事件（events，含 `reminded` → 顯示「✅ 已提醒」）和 WF 提醒（顯示 🟢 已加入行事曆／🟡 行事曆建立中／⚪ 提醒已過，點編號開詳情）。超過 4 筆時預設收合。
- 每張卡照舊顯示 `⏰ remind_at` 與「⏰ 提醒」按鈕（綠燈＝已加入行事曆），設定與改時間都在卡片和詳情頁，功能沒少。
- 今天分頁「今天的事件」統計鈕改為跳到待辦分頁並展開提醒區塊。舊連結 `setTab("remind")` 會自動導到待辦。

### 週報

週報分頁改為自動產生（前端計算，不寫 D1）：
- 區間：上一個週一 00:00 到下週一 00:00（台北）。可按「◀ 上一週」「下一週 ▶」「回本週」切換。
- 完成時間：GET `/api/changelog?since=<週一 00:00>&limit=5000`，取每張卡最後一次 `status → 已關閉` 的時間；沒有紀錄才用卡片 `resolved_at`。目前仍是已關閉的卡才算完成。
- 範圍：負責人 的卡（`owner` 空白或含 負責人、待定、知識庫、迭代更新、mail_PM）。未關閉的卡要在待辦清單看得到才算（MemberB／MemberA 追蹤卡、隱藏的舊 Redmine 卡不算）。
- 第二行統計：「本週累積 N 項工作，已完成 M 項，未完成 K 項」。累積＝這週任何時間點還沒關的卡（含本週新建、本週關閉的）。
- 每項一行：`序號. 簡述｜來源`。簡述取標題前 48 字（遇到「，；：（—」就在那裡截斷，再加「…」）。來源：有 Redmine 單號（排除「找不到」，標題提到的單號排前面，最多 3 個）寫「Redmine #xxxx」；`source_type=email` 寫「Email」；其他（Google Chat、Teams、口頭交辦…）寫「其他（…）」。
- 只有 Email／Redmine 來源列入週報；其他來源預設只寫一行「另有其他來源 N 項完成，未列入」，勾「顯示其他來源」才列出。
- 「複製週報」複製畫面上 `<pre id="weeklyReport">` 的同一份純文字（依目前選的週與勾選狀態）。
- ~~舊版固定週報折疊區~~：12/1 11:23 負責人 說「舊版固定周報不要寫」，網頁已移除。`meta.weekly_report`、`tools/todo_panel/weekly_report.txt`、`todo_sync.py weekly-set/weekly-get` 只留在本地備查，網頁不顯示、不複製，每小時掃描也不要更新。

## 2026-12-01：週報排除「非工作」卡（負責人 11:23 台北時間，ASSET_VER `20261201-1145`）

負責人：「舊版固定周報不要寫，周報其他來源非工作的也不要列進去」。

### 資料（不改 schema、不改 Worker）
- D1 `meta.weekly_nonwork`＝`{"v":1,"ids":{"WF-xxx":{"why":"原因","by":"bot|owner","at":"ISO"}}}`。
- 標記為非工作的卡**不列入週報，也不算「累積／完成／未完成」件數**（勾「顯示其他來源」也不會出現）。待辦清單照常顯示，卡片上多一個灰色「非工作」標籤。
- 網頁：卡片詳情的「非工作（不列週報）」勾選框，勾了立即 PUT `/api/meta` 儲存（by=owner）。
- bot：`python3 tools/todo_sync.py nonwork-add WF-xxx [WF-yyy] --why "原因"`、`nonwork-rm WF-xxx`、`nonwork-get`。

### 判斷規則（每小時掃描建卡或更新卡時一併判斷）
- **算工作**（不標）：AcmeTech 實際工作，例如 Wi-Fi／LoRa 韌體、認證與實驗室（LabA、FCC、CertJP、Wi-Fi Logo）、客戶與廠商、資安弱點、Redmine、產品與專案會議（WiFi Team Meeting、SW Leaders）。不論來源是 Email、Redmine、Google Chat、Teams 或口頭交辦。
- **非工作**（要 `nonwork-add`）：
  1. 私事：帶東西、家裡修繕、鄰居或社區事務（例：WF-072、WF-077、WF-082）。
  2. 對 bot 的交辦：待辦網頁、週報格式、bot／routine／技能／GitHub repo／PR、AI 訂閱與帳號、微信匯出等工具設定（例：WF-052～059、061～064、069～071）。
  3. 公司行政或活動、不是工作內容：補打卡、聚餐、交換禮物（例：WF-076、WF-078、WF-079）。
- 拿不準時先不標，在回報裡列給 負責人決定；負責人 在網頁改過的標記（by=owner）不要被 bot 覆蓋。
- 工作性質的其他來源（Google Chat、Teams、口頭交辦）照舊：週報預設只寫件數，勾「顯示其他來源」才列出。

### 2026-12-01 首批標記（21 張）
- 私事：WF-072、WF-077、WF-082
- 對 bot 的交辦：WF-052、053、054、055、056、057、058、059、061、062、063、064、069、070、071
- 公司行政／活動：WF-076、WF-078、WF-079
- 判定為工作、未標：WF-060、066、067、068、073、080、081、083。

