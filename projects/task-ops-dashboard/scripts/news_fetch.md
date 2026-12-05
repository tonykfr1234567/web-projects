# 新聞候選池：每天補池步驟（2026-11-27 起）

網頁「新聞」分頁每天顯示 **今日精選 10 篇**（GET `/api/news?view=daily`）。負責人 按 ❤️ 感興趣／⭐ 收藏／🚫 不感興趣後，前端帶 `refill:true` 呼叫回饋 API，Worker 立刻重算分數並從候選池補回 10 篇。候選池放在 D1 `news`，每天補 60–100 則。

## 什麼時候跑
- 例行：**每天 08:30（台北時間）** 補一次（週一到週日都可以，X 每天都有新內容）。
- 提早補：`meta.news_pool.low=true`（沒推過的候選 < 20 則）時，下一輪每小時掃描順手補一次。檢查：`python3 tools/news_ingest.py --pool`。

## 步驟（只讀 X，不按讚、不追蹤、不轉貼、不回覆、不發文）
1. 先讀 `x-api-mcp-guide` skill。看候選池：`python3 tools/news_ingest.py --pool`（同時回傳 負責人 喜好：`prefs.top_topics`／`bottom_topics`，被打到 −6 以下的作者會被腳本自動略過）。
2. 抓原始資料（每個呼叫都用 `write_to_file:true`，結果複製到 `/workspace/news_daily/<日期>/raw/`；若檔案被截斷，改用檔內「Full text:」指的完整檔）：
   - `user-X.get_users_timeline`：id `YOUR_X_USER_ID`（@your_x_handle 首頁，含追蹤對象），`max_results:100`，`exclude:[replies,retweets]`，`expansions:[attachments.media_keys,author_id]`，`media.fields:[type,url,preview_image_url,width,height,alt_text,media_key,variants]`，`post.fields:[created_at,public_metrics,author_id,lang,attachments,entities,text,note_post]`，`user.fields:[username,name,verified]`。存成 `timeline_1.json`。
   - 公開 `x.search_posts_all`（`start_time` = 48 小時前，`max_results:50`，`sort_order:relevancy`，同上 expansions／fields），各存一檔：
     - `s_wifi.json`：`("Wi-Fi 7" OR "WiFi 7" OR "Wi-Fi 8" OR 802.11bn OR "SiliconVendor Wi-Fi" OR "Wi-Fi sensing" OR "WiFi sensing" OR "channel state information") -is:retweet -is:reply has:media`
     - `s_ai.json`：`(Antigravity OR "Gemini 4" OR "Claude Code" OR "AI agent" OR Codex OR Grok) -is:retweet -is:reply has:media min_faves:300`
     - `s_odd.json`：`(奇聞 OR 離奇 OR 罕見 OR 驚人 OR 不可思議 OR 冷知識) lang:zh -is:retweet -is:reply has:images`
     - `s_emb.json`：`(ESP32 OR "embedded Linux" OR OpenWrt OR "YouTube creator" OR "YouTube algorithm" OR 台積電 OR 半導體) -is:retweet -is:reply has:media min_faves:100`
     - 依 `prefs.top_topics` 多加一兩個查詢；`bottom_topics` 的主題當天不要再搜。
   - 公開 `x.search_news`（`max_age_hours:48`，`max_results:20`，`news.fields:[id,name,summary,hook,category,updated_at,cluster_posts_results,keywords]`）：`n_odd.json`（weird bizarre viral oddity funny）、`n_tech.json`（AI tools chips semiconductor Wi-Fi SiliconVendor gadgets）。
   - 配圖：把每則新聞 `cluster_posts_results` 前兩個 post_id 收集起來（≤100），用 `x.get_posts_by_ids`（同上 fields，加 `possibly_sensitive`）抓一次，存成 `cluster_posts.json`。
   - 合計約 8 次 X 讀取。遇到 429／quota／未授權就停，寫進 meta，不要硬闖。
3. 先乾跑看清單：
   ```
   cd /workspace/news_daily/<日期>
   python3 <KB>/tools/news_ingest.py raw/timeline_1.json raw/s_wifi.json raw/s_ai.json raw/s_odd.json raw/s_emb.json raw/n_odd.json raw/n_tech.json \
     --media-only raw/cluster_posts.json --label s_wifi.json=Wi-Fi --label s_ai.json=AI工具 --label s_odd.json=奇聞 \
     --label s_emb.json=科技產業 --label n_odd.json=奇聞 --label n_tech.json=科技產業 --titles titles.json --drop drop.txt \
     --dry-run --out cand.json --max 100
   ```
4. 人工把關（只寫讀到的內容，不捏造）：
   - 英文／日文帖和 X 新聞彙整：在 `titles.json`（`{"x-post:<id>": "繁中標題", "x-news:<id>": "…"}`）寫一句忠於原文的繁中標題；中文帖腳本會自動轉繁體取第一句。
   - 性暗示、仇恨、詐騙導流、純政治謾罵、太短沒內容的：id 寫進 `drop.txt`（一行一個）。
5. 正式寫入：同一行去掉 `--dry-run`。腳本以 `ext_key`（`x-post:<id>`／`x-news:<id>`）去重 upsert，Worker 會自動用 Workers AI（`@cf/baai/bge-m3`）算 embedding；輸出 created／updated／embedded 與 pool 狀態。
6. 結果只寫網頁（meta.news_pool 會自動更新）與 Drive 備份，不在聊天裡推播給 負責人。

## 欄位
`source`、`author`（@帳號）、`title`、`summary`（≤600 字摘錄，X 新聞註明「X 彙整」）、`body`（原文全文，算相似度用）、`url`、`image`（第一張，給舊版相容）、`media`（[{type: photo|video|animated_gif, url, w, h, alt}]；photo 是 pbs.twimg.com 原圖網址，前端加 `?name=medium|large` 顯示、`?name=orig` 放大；影片是封面圖，點了連到原文）、`lang`、`metrics`（X public_metrics）、`topics`、`published_at`。
