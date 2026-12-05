#!/usr/bin/env python3
"""Upload icon/manifest/index assets via todo panel admin API. Never print tokens."""
import base64, json, os, sys, urllib.request, urllib.error, time
from pathlib import Path

ENV_FILE = "/path/to/local/secrets"
HERE = Path("/workspace/icon_redesign/deploy_v6")

def load_env():
    e = {}
    for line in open(ENV_FILE, encoding="utf-8"):
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1)
            e[k] = v
    for k in ("TODO_API_BASE", "TODO_API_TOKEN"):
        if k not in e or not e[k]:
            raise SystemExit(f"missing {k} in env file")
    return e

ENV = load_env()

def api(method, path, body=None):
    url = ENV["TODO_API_BASE"].rstrip("/") + path
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else None
    req = urllib.request.Request(
        url, data=data, method=method,
        headers={"Authorization": "Bearer " + ENV["TODO_API_TOKEN"],
                 "Content-Type": "application/json",
                 "User-Agent": "ops-kb-todo-sync/1"},
    )
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.loads(r.read().decode())
        except urllib.error.HTTPError as ex:
            msg = ex.read().decode()[:400]
            if ex.code >= 500 and attempt < 3:
                time.sleep(2 * (attempt + 1))
                continue
            raise SystemExit(f"API {method} {path} → HTTP {ex.code}: {msg}")
        except (urllib.error.URLError, ConnectionError, TimeoutError, OSError) as ex:
            if attempt < 3:
                time.sleep(2 * (attempt + 1))
                continue
            raise SystemExit(f"API {method} {path} → 連線失敗：{type(ex).__name__}")

ASSETS = [
    ("index.html", "text/html; charset=utf-8", HERE / "index.new.html", False),
    ("manifest.webmanifest", "application/manifest+json", HERE / "manifest.webmanifest", False),
    ("manifest-v20261202.webmanifest", "application/manifest+json", HERE / "manifest-v20261202.webmanifest", False),
    ("favicon-16-v20261202.png", "image/png", HERE / "favicon-16-v20261202.png", True),
    ("favicon-32-v20261202.png", "image/png", HERE / "favicon-32-v20261202.png", True),
    ("favicon-v20261202.ico", "image/x-icon", HERE / "favicon-v20261202.ico", True),
    ("apple-touch-icon-v20261202.png", "image/png", HERE / "apple-touch-icon-v20261202.png", True),
    ("icon-192-v20261202.png", "image/png", HERE / "icon-192-v20261202.png", True),
    ("icon-512-v20261202.png", "image/png", HERE / "icon-512-v20261202.png", True),
    ("icon-192-maskable-v20261202.png", "image/png", HERE / "icon-192-maskable-v20261202.png", True),
    ("icon-512-maskable-v20261202.png", "image/png", HERE / "icon-512-maskable-v20261202.png", True),
    # unversioned aliases so old bookmarks still get the new art
    ("favicon-16.png", "image/png", HERE / "favicon-16.png", True),
    ("favicon-32.png", "image/png", HERE / "favicon-32.png", True),
    ("favicon.ico", "image/x-icon", HERE / "favicon.ico", True),
    ("apple-touch-icon.png", "image/png", HERE / "apple-touch-icon.png", True),
    ("icon-192.png", "image/png", HERE / "icon-192.png", True),
    ("icon-512.png", "image/png", HERE / "icon-512.png", True),
]

results = []
for path, ct, fp, b64 in ASSETS:
    raw = fp.read_bytes()
    if b64:
        body = base64.b64encode(raw).decode()
    else:
        body = raw.decode("utf-8")
    r = api("PUT", "/admin/asset", {"path": path, "content_type": ct, "body": body, "b64": b64})
    ok = (not r.get("error")) and (r.get("ok") is not False)
    results.append({"path": path, "bytes": len(raw), "ok": ok, "resp": {k: r[k] for k in r if k != "token"}})
    print(json.dumps({"path": path, "bytes": len(raw), "ok": ok, "resp": r}, ensure_ascii=False))

fails = [x for x in results if not x["ok"]]
print(json.dumps({"uploaded": len(results), "failed": len(fails)}, ensure_ascii=False))
sys.exit(1 if fails else 0)
