# Task Ops Dashboard (Cloudflare Workers + D1)

A lightweight personal and team task-tracking command center built on **Cloudflare Workers**, **Cloudflare D1**, a single-file glassmorphic SPA (`web/index.html` + `web/fx/`), and Python sync utilities.

> **Privacy Notice**: All real company tasks, emails, calendar events, Drive folder IDs, and credentials have been stripped. Use `env.example`, `wrangler.example.toml`, and `data/sample_todos.json` for your own deployment.

## Structure
- `web/worker.js` — Cloudflare Worker API & static asset server
- `web/index.html` & `web/fx/` — Responsive SPA frontend + optical glass effects
- `db/` — D1 SQL schemas and migrations
- `scripts/` — Sync, ingestion, Markdown/Obsidian export, and Redmine helpers
- `docs/todo_panel_api.md` — API specification
