-- task-ops-dashboard D1 schema（重建稿，非原始 migration 檔）
-- 來源：tools/todo_panel/worker.js 的 SQL、tools/todo_panel_api.md、
-- 以及 2026-11-18 todo_db_export 的欄位。原始 repo 沒有獨立的 schema.sql。
-- 既有線上資料庫是 task-ops-db（id YOUR_D1_DATABASE_ID）。
-- 若對既有 D1 執行，請先確認不會覆蓋資料；本檔僅供重建或核對。

CREATE TABLE IF NOT EXISTS todos (
  id TEXT PRIMARY KEY,
  priority TEXT,
  title TEXT,
  project TEXT,
  category TEXT,
  status TEXT,
  owner TEXT,
  waiting_for TEXT,
  deadline TEXT,
  deadline_note TEXT,
  progress TEXT,
  next_step TEXT,
  lead_decision TEXT,
  bastion INTEGER,
  sources TEXT,
  source_type TEXT,
  remind_at TEXT,
  reminded INTEGER,
  resolved_at TEXT,
  updated_at TEXT,
  updated_by TEXT,
  lead_locked TEXT,
  created_at TEXT,
  gcal_event_id TEXT,
  gcal_link TEXT,
  gcal_remind_at TEXT,
  gcal_synced_at TEXT,
  reply_to TEXT,
  reply_subject TEXT,
  reply_msg_id TEXT
);

CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT,
  start_at TEXT,
  end_at TEXT,
  related TEXT,
  sources TEXT,
  note TEXT,
  remind_at TEXT,
  reminded INTEGER,
  ext_key TEXT,
  created_at TEXT,
  created_by TEXT,
  updated_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS events_ext_key
  ON events(ext_key) WHERE ext_key IS NOT NULL AND ext_key != '';

CREATE TABLE IF NOT EXISTS changelog (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT,
  todo_id TEXT,
  field TEXT,
  old_value TEXT,
  new_value TEXT,
  changed_by TEXT
);

CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT,
  updated_at TEXT,
  updated_by TEXT
);

CREATE TABLE IF NOT EXISTS assets (
  path TEXT PRIMARY KEY,
  content_type TEXT,
  body TEXT,
  updated_at TEXT,
  b64 INTEGER
);

CREATE TABLE IF NOT EXISTS bot_instructions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  todo_id TEXT,
  kind TEXT,
  text TEXT,
  status TEXT,
  result TEXT,
  created_at TEXT,
  created_by TEXT,
  done_at TEXT,
  done_by TEXT,
  meta TEXT,
  webhook_status TEXT
);

CREATE TABLE IF NOT EXISTS webhook_errors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ts TEXT,
  instruction_id INTEGER,
  todo_id TEXT,
  http_status INTEGER,
  error TEXT
);

-- 常用 meta.key：
--   last_scan_at, last_scan_summary
--   gmail_map_N          （手機開信用的 threadId／Message-ID／主旨，分塊）
--   redmine_status[_N]   （WF 對應 Redmine 單狀態）
--   redmine_tracking[_N] （MemberA／MemberB 未關單追蹤）
--   redmine_scanned_at

-- 2026-11-26 新增：卡片附檔、縮圖、Grok 用量快照
CREATE TABLE IF NOT EXISTS attachments (id INTEGER PRIMARY KEY AUTOINCREMENT, todo_id TEXT NOT NULL, name TEXT, mime TEXT DEFAULT '', kind TEXT DEFAULT 'file', source TEXT DEFAULT 'url', url TEXT, thumb_url TEXT DEFAULT '', size INTEGER DEFAULT 0, note TEXT DEFAULT '', ext_key TEXT, has_blob INTEGER DEFAULT 0, created_at TEXT, created_by TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS idx_att_ext ON attachments(ext_key);
CREATE INDEX IF NOT EXISTS idx_att_todo ON attachments(todo_id);
CREATE TABLE IF NOT EXISTS attachment_blobs (att_id INTEGER PRIMARY KEY, content_type TEXT, body TEXT, bytes INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS usage_log (id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, pct REAL NOT NULL, reset_at TEXT DEFAULT '', plan TEXT DEFAULT 'Grok Super', note TEXT DEFAULT '', created_by TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS idx_usage_ts ON usage_log(ts);
-- meta.key 另有 manual_refresh_at（最近一次按「立即更新」）
