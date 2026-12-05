# 個人與團隊待辦指揮台（Cloudflare Workers + D1）

以 **Cloudflare Workers**、**Cloudflare D1** 資料庫與單頁式液態玻璃介面打造的待辦與營運總控面板，附帶 Python 同步、資料匯入與 Obsidian 匯出腳本。

> **去敏聲明**：本公開版已移除所有真實公司信件、內部任務資料、個人雲端硬碟 ID、帳號與密鑰，僅保留完整程式架構與 `data/sample_todos.json` 示範資料。

## 快速部署
1. 複製 `env.example` 與 `wrangler.example.toml`，填入自己的 Cloudflare D1 資料庫 ID 與 API 權杖。
2. 依序套用 `db/schema.sql` 與 `db/migration_*.sql`。
3. 部署 `web/worker.js` 並上傳 `web/index.html` 與靜態資源。
