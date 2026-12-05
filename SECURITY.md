# Security & Privacy Policy

## Privacy-First Public Publishing
Every synchronization into this public repository passes through an automated sanitization pipeline and a mandatory zero-leak audit gate (`scripts/security_audit.py`).

- All real personal names, employee rosters, family photos, corporate branding, internal URLs, API tokens, local paths, and raw telemetry logs are excluded or replaced with synthetic demo data.
- Oversized binaries (`> 5 MB`) and sensitive file types (`.db`, `.env`, `.pem`, `.key`, `.xlsx`, `.pdf`) are hard-blocked.

## Reporting a Concern
If you notice any unintended data exposure or security issue, please open a private security advisory on `tonykfr1234567/web-projects`.
