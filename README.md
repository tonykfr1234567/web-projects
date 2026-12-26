<p align="center">
  <strong>English</strong> · <a href="README.zh-TW.md">繁體中文</a>
</p>

<p align="center">
  <img src="assets/icon.svg" width="88" height="88" alt="Web Projects Hub Icon" />
</p>

<h1 align="center">Web Projects Showcase Hub</h1>

<p align="center">
  A curated, privacy-sanitized collection of web applications, interactive 3D tours, offline PWA mini-games, Cloudflare Workers dashboards, and visual automation tools.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="MIT License" />
  <img src="https://img.shields.io/badge/Privacy-Zero--Leak%20Audited-16A34A.svg" alt="Zero-Leak Audited" />
  <img src="https://img.shields.io/badge/Stack-Cloudflare%20Workers%20%7C%20Three.js%20%7C%20PWA%20%7C%20Python-0EA5E9.svg" alt="Tech Stack" />
</p>

---

## Projects Included

| Project | Highlights |
| :--- | :--- |
| [`projects/task-ops-dashboard`](projects/task-ops-dashboard/) | **Cloudflare Workers + D1 Task Ops Command Center** — single-file glassmorphic SPA, D1 SQL schemas, Obsidian/Redmine sync scripts, and synthetic demo fixtures. |
| [`projects/kids-101-offline-games`](projects/kids-101-offline-games/) | **101 Offline Kids PWA Mini-Games** — 11 game packs (including 3D runner), Traditional Chinese TTS, 12 synthesized Web Audio radio stations, and optional Cloudflare telemetry worker. |
| [`projects/nordic-3d-campus-tour`](projects/nordic-3d-campus-tour/) | **Nordic 3D Campus & Office Tour Engine** — Three.js + Vite + Cloudflare Worker + Blender 4.2 procedural Nordic architecture scripts + 69 synthetic demo avatars. |
| [`projects/adb-vision-autopilot`](projects/adb-vision-autopilot/) | **ADB Computer-Vision State-Machine Framework** — Python 3.11 + `scrcpy` + OpenCV ROI matcher + JSON screen-graph engine. |
| [`projects/email-signature-previewer`](projects/email-signature-previewer/) | **Email Signature Light/Dark Mode Previewer** — interactive 625px/420px inbox simulator with clean synthetic SVG demo banners. |
| [`projects/auto-ai-4fc225`](projects/auto-ai-4fc225/) | Auto-synced sanitized web project (16 files) |
| [`projects/auto-esp32-iphone-use-af21ae`](projects/auto-esp32-iphone-use-af21ae/) | Auto-synced sanitized web project (38 files) |
| [`projects/auto-linebot-cd2a0d`](projects/auto-linebot-cd2a0d/) | Auto-synced sanitized web project (12 files) |
| [`projects/auto-web-4f8a5c`](projects/auto-web-4f8a5c/) | Auto-synced sanitized web project (15 files) |

## Architecture & Automated Zero-Leak Sync

![Architecture](assets/architecture.svg)

## Quick Start

```powershell
git clone https://github.com/tonykfr1234567/web-projects.git
cd web-projects
python scripts/security_audit.py
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\installer\INSTALL_FROM_REPO.ps1
```

Or double-click `INSTALL.bat` on Windows.

## Privacy & Compliance

Every push is gated by `scripts/security_audit.py` (locally and via GitHub Actions). Real names, employee rosters, personal photos, emails, tokens, Drive/Cloudflare IDs, local paths, and oversized binaries are never committed.
