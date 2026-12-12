// Generates .deploy-exec.js (async arrow fn for the Cloudflare MCP `execute` tool). Contains NO secrets (the connector refuses secret-bearing files).
import fs from "node:fs";
const code = fs.readFileSync("bundle-out/worker.js", "utf8");
const secrets = ["LINE_CHANNEL_SECRET", "LINE_CHANNEL_ACCESS_TOKEN", "GEMINI_API_KEY"];
const meta = {
  main_module: "worker.js", compatibility_date: "2025-09-01",
  bindings: [{ type: "durable_object_namespace", name: "CHAT", class_name: "Chat" }, ],
  keep_bindings: ["secret_text"], // secrets are set separately (dashboard / wrangler secret put) and survive redeploys
  migrations: { new_tag: "v1", new_sqlite_classes: ["Chat"] },
  observability: { enabled: true },
};
const name = "line-game-solver-bot";
const fn = `async () => {
  const form = new FormData();
  form.append("metadata", new Blob([${JSON.stringify(JSON.stringify(meta))}], { type: "application/json" }));
  form.append("worker.js", new Blob([${JSON.stringify(code)}], { type: "application/javascript+module" }), "worker.js");
  const up = await cloudflare.request({ method: "PUT", path: \`/accounts/\${accountId}/workers/scripts/${name}\`, body: form });
  const sub = await cloudflare.request({ method: "POST", path: \`/accounts/\${accountId}/workers/scripts/${name}/subdomain\`, body: { enabled: true, previews_enabled: false } });
  return { ok: up.success, bindings: (up.result.bindings||[]).map(b=>b.name+":"+b.type), migration_tag: up.result.migration_tag, sub: sub.result };
}`;
fs.writeFileSync(".deploy-exec.js", fn, { mode: 0o600 });
