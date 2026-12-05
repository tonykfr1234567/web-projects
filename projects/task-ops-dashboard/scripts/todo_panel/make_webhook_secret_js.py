#!/usr/bin/env python3
"""從 box 環境變數 BOT_WEBHOOK_URL／BOT_WEBHOOK_KEY 產生 /workspace/cf_set_webhook.js（不印出值）。
接著用 Cloudflare 連接器 execute，參數 code="$file:/workspace/cf_set_webhook.js" 送出，送完立刻 rm 該檔。"""
import json, os, sys
u, k = os.environ.get("BOT_WEBHOOK_URL", ""), os.environ.get("BOT_WEBHOOK_KEY", "")
if not u.startswith("https://") or not k: sys.exit("缺 BOT_WEBHOOK_URL（需 https）或 BOT_WEBHOOK_KEY")
js = """async () => { const out = []; for (const [name, text] of [["BOT_WEBHOOK_URL", %s], ["BOT_WEBHOOK_KEY", %s]]) {
  const r = await cloudflare.request({ method: "PUT", path: `/accounts/${accountId}/workers/scripts/task-ops-dashboard/secrets`, body: { name, text, type: "secret_text" } }); out.push(name + ":" + r.success); } return out; }""" % (json.dumps(u), json.dumps(k))
p = "/workspace/cf_set_webhook.js"; open(p, "w").write(js); os.chmod(p, 0o600); print("寫好", p, "（值未顯示）")
