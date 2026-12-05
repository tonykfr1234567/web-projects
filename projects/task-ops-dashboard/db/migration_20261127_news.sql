-- 2026-11-27 新聞分頁（D1 task-ops-db）
-- 喜好權重：喜歡 +2、收藏 +3、不感興趣 −3，累積到主題／作者／來源
-- 排序分數 score = 新鮮度 + 偏好權重（由 GET /api/news 即時計算，表內 score 僅備存）

CREATE TABLE IF NOT EXISTS news (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ext_key TEXT NOT NULL UNIQUE,
  source TEXT NOT NULL,
  author TEXT DEFAULT '',
  title TEXT DEFAULT '',
  summary TEXT DEFAULT '',
  url TEXT NOT NULL,
  image TEXT DEFAULT '',
  topic TEXT DEFAULT '',
  published_at TEXT DEFAULT '',
  fetched_at TEXT DEFAULT '',
  updated_at TEXT DEFAULT '',
  score REAL DEFAULT 0,
  liked INTEGER DEFAULT 0,
  saved INTEGER DEFAULT 0,
  hidden INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS news_source ON news(source);
CREATE INDEX IF NOT EXISTS news_published ON news(published_at);
CREATE INDEX IF NOT EXISTS news_hidden_saved ON news(hidden, saved);

CREATE TABLE IF NOT EXISTS news_prefs (
  kind TEXT NOT NULL,
  key TEXT NOT NULL,
  weight REAL DEFAULT 0,
  updated_at TEXT DEFAULT '',
  PRIMARY KEY (kind, key)
);
