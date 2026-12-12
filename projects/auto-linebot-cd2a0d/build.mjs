// Bundle with wrangler (dry-run, no auth) and inline the system prompt so the Worker is a single module.
import { execSync } from "node:child_process"; import fs from "node:fs";
execSync("npx wrangler deploy --dry-run --outdir bundle-out", { stdio: "inherit" });
const prompt = fs.readFileSync("system_prompt.md", "utf8");
let js = fs.readFileSync("bundle-out/index.js", "utf8").replace(/^import SYSTEM_PROMPT from "[^"]+";.*$/m, `const SYSTEM_PROMPT = ${JSON.stringify(prompt)};`);
fs.writeFileSync("bundle-out/worker.js", js);
console.log("worker.js", js.length, "bytes");
