function build() {
const FIELDS = ["priority","title","project","category","status","owner","waiting_for","deadline","deadline_note","progress","next_step","lead_decision","bastion","sources","source_type","remind_at","reminded"];
const STATUSES = ["待處理","等負責人決策","等別人","進行中","觀察中","已關閉"];
const PRIOS = ["P0","P1","P2","P3"];
const PRE_STATES = ["未預處理","預處理中","已預處理・待決策","負責人已決策"];
const PRE_FIELDS = ["pre_state","pre_started_at","preprocessed_at","decided_at","pre_verdict","pre_doc_url","pre_summary","time_note"];
const PRE_TS = new Set(["pre_started_at","preprocessed_at","decided_at"]);
const needDecide = cur => !cur.decided_at || (!!cur.preprocessed_at && cur.decided_at < cur.preprocessed_at);
function preNorm(f, v) {
  v = v === null || v === undefined ? "" : String(v);
  if (f === "pre_state") return PRE_STATES.includes(v) ? v : null;
  if (PRE_TS.has(f)) { if (!v) return ""; const d = Date.parse(v); return isNaN(d) ? null : new Date(d).toISOString(); }
  if (f === "pre_verdict") return ["", "PASS", "ISSUES", "BLOCKED"].includes(v) ? v : null;
  if (f === "pre_doc_url") return !v || /^https:\/\//.test(v) ? v.slice(0, 2000) : null;
  return v.slice(0, f === "pre_summary" ? 20000 : 2000);
}
const hrs = (a, b) => { const x = Date.parse(a), y = Date.parse(b); return isNaN(x) || isNaN(y) || y < x ? null : Math.round((y - x) / 36e3) / 100; };
function timing(r, nowIso) {
  const closed = r.status === "已關閉" ? (r.resolved_at || "") : "";
  const dec = r.decided_at && (!r.preprocessed_at || r.decided_at >= r.preprocessed_at) ? r.decided_at : "";
  return { closed_at: closed,
    preprocess_hours: hrs(r.pre_started_at, r.preprocessed_at),
    wait_decision_hours: r.preprocessed_at ? hrs(r.preprocessed_at, dec || (closed || nowIso)) : null,
    wait_decision_open: !!(r.preprocessed_at && !dec && !closed),
    total_hours: hrs(r.created_at, closed || nowIso), total_open: !closed };
}
const STYPES = ["email","gchat","teams","calendar","口頭交辦","wechat"];
const EV_FIELDS = ["title","start_at","end_at","related","sources","note","remind_at","reminded"];
const PUBLIC = ["manifest.webmanifest","manifest-v20261202.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png","favicon.ico","icon.svg","news-fallback.jpg","x-logo.svg","elonmusk-400.jpg","favicon-16.png","favicon-32.png","favicon-16-v20261202.png","favicon-32-v20261202.png","favicon-v20261202.ico","apple-touch-icon-v20261202.png","icon-192-v20261202.png","icon-512-v20261202.png","icon-192-maskable-v20261202.png","icon-512-maskable-v20261202.png"];
const enc = new TextEncoder();
const SEC = { "x-frame-options": "DENY", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", "cache-control": "no-store", "x-robots-tag": "noindex, nofollow",
  "content-security-policy": "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; manifest-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" };
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json; charset=utf-8", ...SEC } });
const html = (b, s = 200) => new Response(b, { status: s, headers: { "content-type": "text/html; charset=utf-8", ...SEC } });
const now = () => new Date().toISOString();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
async function sha256hex(s) { return hex(await crypto.subtle.digest("SHA-256", enc.encode(s))); }
function safeEq(a, b) { const x = enc.encode(a), y = enc.encode(b); if (x.length !== y.length) return false; return crypto.subtle.timingSafeEqual(x, y); }
async function hmac(key, msg) { const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]); return hex(await crypto.subtle.sign("HMAC", k, enc.encode(msg))); }
function getCookie(req, name) { for (const p of (req.headers.get("cookie") || "").split(/;\s*/)) { const i = p.indexOf("="); if (i > 0 && p.slice(0, i) === name) return p.slice(i + 1); } return null; }
const ALLOWED_EMAILS = ["admin@example.com"]; // Configure via Cloudflare Worker secrets/env in production
const b64u = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uStr = s => b64u(enc.encode(s));
const unb64u = s => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
const rand = (n = 32) => b64u(crypto.getRandomValues(new Uint8Array(n)));
async function makeSession(env, email) { const exp = Date.now() + 30 * 864e5; if (!email) return `${exp}.${await hmac(env.SESSION_KEY, "owner." + exp)}`; const e = b64uStr(email); return `${exp}.${e}.${await hmac(env.SESSION_KEY, "owner." + exp + ".g." + email)}`; }
const SESS_COOKIE = v => `bt_sess=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`;
async function checkSession(req, env) {
  const v = getCookie(req, "bt_sess"); if (!v) return null; const p = v.split(".");
  if (p.length === 2) { const [exp, sig] = p; if (!exp || !sig || !(Number(exp) > Date.now())) return null; return safeEq(sig, await hmac(env.SESSION_KEY, "owner." + exp)) ? { method: "password", email: null } : null; }
  if (p.length === 3) { const [exp, e, sig] = p; if (!exp || !e || !sig || !(Number(exp) > Date.now())) return null; let email; try { email = new TextDecoder().decode(unb64u(e)); } catch { return null; }
    if (!ALLOWED_EMAILS.includes(email)) return null; return safeEq(sig, await hmac(env.SESSION_KEY, "owner." + exp + ".g." + email)) ? { method: "google", email } : null; }
  return null;
}
async function whoAmI(req, env) { const a = req.headers.get("authorization") || ""; if (a.startsWith("Bearer ")) return safeEq(await sha256hex(a.slice(7).trim()), env.API_TOKEN_SHA256) ? { actor: "bot", method: "token", email: null } : null; const s = await checkSession(req, env); return s ? { actor: "owner", ...s } : null; }
// ---- Google OAuth（OIDC + PKCE）----
const G_AUTH = "https://accounts.google.com/o/oauth2/v2/auth", G_TOKEN = "https://oauth2.googleapis.com/token", G_CERTS = "https://www.googleapis.com/oauth2/v3/certs";
const redirectUri = url => `${url.origin}/auth/callback`;
async function googleStart(url, env) {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return html(LOGIN_PAGE("Google 登入尚未設定"), 503);
  const state = rand(), verifier = rand(48), nonce = rand(), exp = Date.now() + 600e3;
  const challenge = b64u(await crypto.subtle.digest("SHA-256", enc.encode(verifier)));
  const payload = `${state}.${verifier}.${nonce}.${exp}`, sig = await hmac(env.SESSION_KEY, "oauth." + payload);
  const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(url), response_type: "code", scope: "openid email profile", state, nonce, code_challenge: challenge, code_challenge_method: "S256", prompt: "select_account", access_type: "online" });
  return new Response(null, { status: 302, headers: { ...SEC, location: `${G_AUTH}?${q}`, "set-cookie": `bt_oauth=${payload}.${sig}; Path=/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=600` } });
}
async function verifyIdToken(idt, env, nonce) {
  const parts = String(idt || "").split("."); if (parts.length !== 3) throw new Error("id_token 格式錯誤");
  const hdr = JSON.parse(new TextDecoder().decode(unb64u(parts[0]))), c = JSON.parse(new TextDecoder().decode(unb64u(parts[1])));
  if (hdr.alg !== "RS256") throw new Error("alg");
  const { keys } = await (await fetch(G_CERTS, { cf: { cacheTtl: 3600 } })).json(); const jwk = (keys || []).find(k => k.kid === hdr.kid); if (!jwk) throw new Error("kid");
  const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, unb64u(parts[2]), enc.encode(parts[0] + "." + parts[1]))) throw new Error("簽章");
  if (c.aud !== env.GOOGLE_CLIENT_ID) throw new Error("aud");
  if (c.iss !== "https://accounts.google.com" && c.iss !== "accounts.google.com") throw new Error("iss");
  if (!(Number(c.exp) * 1000 > Date.now())) throw new Error("exp");
  if (c.nonce !== nonce) throw new Error("nonce");
  if (c.email_verified !== true && c.email_verified !== "true") throw new Error("email_verified");
  return c;
}
const CLEAR_OAUTH = "bt_oauth=; Path=/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
async function googleCallback(req, url, env) {
  const fail = (msg, st) => new Response(LOGIN_PAGE(msg), { status: st, headers: { "content-type": "text/html; charset=utf-8", ...SEC, "set-cookie": CLEAR_OAUTH } });
  const ip = req.headers.get("cf-connecting-ip");
  if (url.searchParams.get("error")) return fail("Google 登入已取消或失敗", 400);
  const state = url.searchParams.get("state") || "", code = url.searchParams.get("code") || "";
  const ck = getCookie(req, "bt_oauth") || "", p = ck.split(".");
  let ok = false;
  if (p.length === 5 && state && code) { const [st, ver, nonce, exp, sig] = p; ok = Number(exp) > Date.now() && safeEq(sig, await hmac(env.SESSION_KEY, "oauth." + p.slice(0, 4).join("."))) && safeEq(st, state); }
  if (!ok) { console.log(JSON.stringify({ evt: "oauth_bad_state", ip })); return fail("登入狀態（state）無效或已過期，請重新按「用 Google 登入」", 400); }
  const [, verifier, nonce] = p;
  const tr = await fetch(G_TOKEN, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri(url), grant_type: "authorization_code", code_verifier: verifier }) });
  const tj = await tr.json().catch(() => ({}));
  if (!tr.ok || !tj.id_token) { console.log(JSON.stringify({ evt: "oauth_token_fail", status: tr.status, err: tj.error, ip })); return fail("向 Google 換取登入憑證失敗，請再試一次", 502); }
  let c; try { c = await verifyIdToken(tj.id_token, env, nonce); } catch (e) { console.log(JSON.stringify({ evt: "oauth_idtoken_bad", why: String(e.message), ip })); return fail("Google 回傳的身分驗證未通過", 401); }
  const email = String(c.email || "").toLowerCase();
  if (!ALLOWED_EMAILS.includes(email)) { console.log(JSON.stringify({ evt: "oauth_forbidden", email, ip })); return fail(`這個 Google 帳號（${email.replace(/[<>&"]/g, "")}）沒有權限`, 403); }
  console.log(JSON.stringify({ evt: "oauth_login", email, ip }));
  const h = new Headers({ ...SEC, location: "/" }); h.append("set-cookie", SESS_COOKIE(await makeSession(env, email))); h.append("set-cookie", CLEAR_OAUTH);
  return new Response(null, { status: 303, headers: h });
}
const B = new Set(["bastion", "reminded"]);
function rowOut(r) { if (!r) return r; return { ...r, pre_state: r.pre_state || "未預處理", closed_at: r.status === "已關閉" ? (r.resolved_at || "") : "", bastion: !!r.bastion, reminded: !!r.reminded, sources: JSON.parse(r.sources || "[]"), lead_locked: JSON.parse(r.lead_locked || "[]") }; }
function evOut(e) { return { ...e, reminded: !!e.reminded, sources: JSON.parse(e.sources || "[]") }; }
function norm(f, v) {
  if (B.has(f)) return v ? 1 : 0;
  if (f === "sources") { const a = Array.isArray(v) ? v : []; return JSON.stringify(a.filter(x => x && x.url && /^https?:\/\//.test(x.url)).map(x => ({ label: String(x.label || x.url).slice(0, 300), url: String(x.url).slice(0, 2000) }))); }
  if (v === null || v === undefined) return "";
  return String(v).slice(0, 20000);
}
function validate(f, v) {
  if (f === "status" && v && !STATUSES.includes(v)) return `必須是：${STATUSES.join("／")}`;
  if (f === "priority" && v && !PRIOS.includes(v)) return "必須是 P0–P3";
  if (f === "source_type" && v && !STYPES.includes(v)) return `必須是：${STYPES.join("／")}`;
  if (f === "deadline" && v && !/^\d{4}-\d{2}-\d{2}$/.test(v)) return "格式 YYYY-MM-DD";
  if ((f === "remind_at" || f === "start_at" || f === "end_at") && v && isNaN(Date.parse(v))) return "需為 ISO 時間，例如 2026-11-17T14:30:00+08:00";
  return null;
}
const LOGIN_PAGE = (msg = "") => `<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Wi-Fi 待辦"><link rel="apple-touch-icon" href="/apple-touch-icon-v20261202.png"><link rel="icon" type="image/png" sizes="16x16" href="/favicon-16-v20261202.png"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32-v20261202.png"><link rel="shortcut icon" href="/favicon-v20261202.ico"><link rel="manifest" href="/manifest-v20261202.webmanifest"><meta name="theme-color" content="#0f172a"><title>登入｜個人與團隊待辦管控台</title><style>body{font-family:-apple-system,system-ui,"PingFang TC","Noto Sans TC",sans-serif;background:#0f172a;color:#e2e8f0;display:grid;place-items:center;min-height:100vh;margin:0;padding:env(safe-area-inset-top) 16px env(safe-area-inset-bottom)}form{background:#1e293b;padding:28px;border-radius:16px;width:min(380px,92vw);box-sizing:border-box}h1{font-size:20px;margin:0 0 16px}input{width:100%;box-sizing:border-box;min-height:48px;padding:12px;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#fff;font-size:17px}button{margin-top:14px;width:100%;min-height:48px;border:0;border-radius:10px;background:#2563eb;color:#fff;font-size:17px}.e{color:#f87171;margin-top:10px}.g{display:flex;align-items:center;justify-content:center;gap:10px;min-height:52px;border-radius:10px;background:#fff;color:#1f2937;font-size:17px;font-weight:600;text-decoration:none}details{margin-top:22px}summary{color:#94a3b8;font-size:13px;cursor:pointer;text-align:center;list-style:none}summary::-webkit-details-marker{display:none}details input{margin-top:12px}</style><form method="post" action="/login"><h1>個人與團隊待辦管控台</h1><a class="g" href="/auth/google"><svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>用 Google 登入</a>${msg ? `<div class="e">${msg}</div>` : ""}<details${msg === "密碼錯誤" ? " open" : ""}><summary>用密碼登入（備援）</summary><input type="password" name="password" placeholder="存取密碼" autocomplete="current-password" required><button>密碼登入</button></details></form></html>`;
async function readJson(req) { try { return await req.json(); } catch { return null; } }
const logStmt = (env, ts, id, f, o, n, by) => env.DB.prepare("INSERT INTO changelog (ts,todo_id,field,old_value,new_value,changed_by) VALUES (?,?,?,?,?,?)").bind(ts, id, f, o === null || o === undefined ? null : String(o), n === null || n === undefined ? null : String(n), by);
const byOf = (actor, b) => actor === "owner" ? "owner" : String((b && (b.updated_by || b.created_by)) || "bot").slice(0, 40);
async function nextId(env, reserved) { const r = await env.DB.prepare("SELECT id FROM todos WHERE id LIKE 'WF-%' ORDER BY CAST(substr(id,4) AS INTEGER) DESC LIMIT 1").first(); let n = r ? parseInt(r.id.slice(3), 10) + 1 : 1; let id; do { id = "WF-" + String(n++).padStart(3, "0"); } while (reserved.has(id)); reserved.add(id); return id; }
async function createStmts(env, body, actor, ts, reserved) {
  const id = (body.id || "").trim() || await nextId(env, reserved);
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) return { error: "id 格式錯誤" };
  const by = byOf(actor, body); const vals = {};
  for (const f of FIELDS) { const v = norm(f, body[f]); const e = validate(f, v); if (e) return { error: `${f}: ${e}` }; vals[f] = v; }
  if (!vals.status) vals.status = "待處理"; if (!vals.priority) vals.priority = "P2"; if (!vals.source_type) vals.source_type = "email"; if (!vals.title) return { error: "標題不可空白" };
  const R = actor === "bot" && body._restore === true;
  const resolved = R ? String(body.resolved_at || "") : (vals.status === "已關閉" ? (body.resolved_at || ts) : "");
  const locked = R ? JSON.stringify(Array.isArray(body.lead_locked) ? body.lead_locked.filter(f => FIELDS.includes(f)) : []) : actor === "owner" ? JSON.stringify(FIELDS.filter(f => body[f] !== undefined && body[f] !== "")) : "[]";
  const cols = [...FIELDS, "resolved_at", "updated_at", "updated_by", "lead_locked", "created_at"];
  const pre = PRE_FIELDS.map(f => { const v = R ? preNorm(f, body[f]) : null; return v === null ? (f === "pre_state" ? "未預處理" : "") : v; });
  const cols2 = [...cols, ...PRE_FIELDS];
  return { id, stmts: [env.DB.prepare(`INSERT INTO todos (id,${cols2.join(",")}) VALUES (?,${cols2.map(() => "?").join(",")})`).bind(id, ...FIELDS.map(f => vals[f]), resolved, R ? String(body.updated_at || ts) : ts, R ? String(body.updated_by || by) : by, locked, R ? String(body.created_at || ts) : ts, ...pre), ...(R ? [] : [logStmt(env, ts, id, "(新增)", null, vals.title, by)])] };
}
function patchStmts(env, cur, body, actor, ts) {
  const id = cur.id, by = byOf(actor, body); const locked = new Set(JSON.parse(cur.lead_locked || "[]")); const force = actor === "bot" && body.force === true;
  const sets = [], binds = [], changes = [], skipped = [];
  for (const f of FIELDS) {
    if (!(f in body)) continue; const v = norm(f, body[f]); const e = validate(f, v); if (e) return { error: `${f}: ${e}` };
    if (String(cur[f] ?? "") === String(v)) continue;
    if (f === "remind_at" && actor === "owner" && !v && cur.remind_at) return { error: "remind_at: 已加入行事曆提醒，不能清除（可以改時間）" };
    if (actor === "bot" && locked.has(f) && !force) { skipped.push(f); continue; }
    sets.push(`${f}=?`); binds.push(v); changes.push([f, cur[f], v]); if (actor === "owner") locked.add(f);
  }
  const st = changes.find(c => c[0] === "status");
  if (st) { const r = st[2] === "已關閉" ? (body.resolved_at || ts) : ""; if (String(cur.resolved_at || "") !== r) { sets.push("resolved_at=?"); binds.push(r); changes.push(["resolved_at", cur.resolved_at, r]); } }
  if (!changes.length) return { id, changed: [], skipped, stmts: [] };
  if (actor === "owner" && changes.some(c => c[0] === "status" || c[0] === "lead_decision")) {
    if (needDecide(cur)) { sets.push("decided_at=?"); binds.push(ts); changes.push(["decided_at", cur.decided_at || "", ts]); }
    if (cur.pre_state === "已預處理・待決策" || cur.pre_state === "預處理中") { sets.push("pre_state=?"); binds.push("負責人已決策"); changes.push(["pre_state", cur.pre_state, "負責人已決策"]); }
  }
  sets.push("updated_at=?", "updated_by=?", "lead_locked=?"); binds.push(ts, by, JSON.stringify([...locked]));
  const stmts = [env.DB.prepare(`UPDATE todos SET ${sets.join(",")} WHERE id=?`).bind(...binds, id)];
  for (const [f, o, n] of changes) stmts.push(logStmt(env, ts, id, f, o, n, by));
  return { id, changed: changes.map(c => c[0]), skipped, stmts };
}
async function upsertEvent(env, b, actor, ts) {
  if (!b || !b.title || !b.start_at) return { error: "需要 title 與 start_at" };
  for (const f of EV_FIELDS) { const e = validate(f, norm(f, b[f])); if (e) return { error: `${f}: ${e}` }; }
  const by = byOf(actor, b), key = b.ext_key ? String(b.ext_key).slice(0, 300) : null;
  const cur = key ? await env.DB.prepare("SELECT * FROM events WHERE ext_key=?").bind(key).first() : (b.id ? await env.DB.prepare("SELECT * FROM events WHERE id=?").bind(b.id).first() : null);
  if (cur) {
    const sets = [], binds = [], ch = [];
    for (const f of EV_FIELDS) { if (!(f in b)) continue; const v = norm(f, b[f]); if (String(cur[f] ?? "") === String(v)) continue; sets.push(`${f}=?`); binds.push(v); ch.push(f); }
    if (!ch.length) return { id: cur.id, action: "unchanged" };
    sets.push("updated_at=?"); binds.push(ts);
    await env.DB.batch([env.DB.prepare(`UPDATE events SET ${sets.join(",")} WHERE id=?`).bind(...binds, cur.id), logStmt(env, ts, "EV-" + cur.id, "(更新事件) " + ch.join(","), null, b.title, by)]);
    return { id: cur.id, action: "updated", changed: ch };
  }
  const r = await env.DB.prepare("INSERT INTO events (title,start_at,end_at,related,sources,note,remind_at,reminded,ext_key,created_at,created_by,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id").bind(...EV_FIELDS.map(f => norm(f, b[f])), key, ts, by, ts).first();
  await logStmt(env, ts, "EV-" + r.id, "(新增事件)", null, b.title, by).run();
  return { id: r.id, action: "created" };
}
function attOut(a) { return { ...a, thumb_url: a.has_blob ? `/api/att/${a.id}/thumb` : (a.thumb_url || "") }; }
const ATT_SRC = ["gmail", "drive", "redmine", "url"];
async function upsertAttachment(env, x, by, ts) {
  const tid = String(x.todo_id || x.wf || ""); if (!/^[A-Za-z0-9_-]{1,40}$/.test(tid)) return { error: "todo_id 格式錯誤" };
  const todo = await env.DB.prepare("SELECT id FROM todos WHERE id=?").bind(tid).first(); if (!todo) return { error: "找不到待辦 " + tid };
  const name = String(x.name || "").slice(0, 300).trim(); if (!name) return { error: "name 不可空白" };
  const url = String(x.url || "").slice(0, 2000); if (!/^https:\/\//.test(url)) return { error: "url 需為 https" };
  const src = ATT_SRC.includes(x.source) ? x.source : "url", mime = String(x.mime || "").slice(0, 120);
  const kind = x.kind === "image" || /^image\//.test(mime) ? "image" : "file";
  const thumbUrl = /^https:\/\//.test(String(x.thumb_url || "")) ? String(x.thumb_url).slice(0, 2000) : "";
  const key = String(x.ext_key || `${src}:${tid}:${url}:${name}`).slice(0, 500), size = Math.max(0, parseInt(x.size || "0", 10) || 0);
  let blob = null;
  if (x.thumb_b64) { const ct = String(x.thumb_type || "image/jpeg"); if (!/^image\/(png|jpeg|gif|webp)$/.test(ct)) return { error: "thumb_type 需為 png／jpeg／gif／webp" }; if (String(x.thumb_b64).length > 700000) return { error: "縮圖太大（base64 上限約 500KB）" }; blob = { ct, body: String(x.thumb_b64).replace(/\s+/g, "") }; }
  const cur = await env.DB.prepare("SELECT id,has_blob FROM attachments WHERE ext_key=?").bind(key).first();
  let id, action;
  if (cur) { id = cur.id; action = "updated"; await env.DB.prepare("UPDATE attachments SET todo_id=?,name=?,mime=?,kind=?,source=?,url=?,thumb_url=?,size=?,note=?,has_blob=? WHERE id=?").bind(tid, name, mime, kind, src, url, thumbUrl, size, String(x.note || "").slice(0, 500), blob ? 1 : cur.has_blob, id).run(); }
  else { action = "created"; const r = await env.DB.prepare("INSERT INTO attachments (todo_id,name,mime,kind,source,url,thumb_url,size,note,ext_key,has_blob,created_at,created_by) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?) RETURNING id").bind(tid, name, mime, kind, src, url, thumbUrl, size, String(x.note || "").slice(0, 500), key, blob ? 1 : 0, ts, by).first(); id = r.id; }
  const st = [];
  if (blob) st.push(env.DB.prepare("INSERT INTO attachment_blobs (att_id,content_type,body,bytes) VALUES (?,?,?,?) ON CONFLICT(att_id) DO UPDATE SET content_type=excluded.content_type, body=excluded.body, bytes=excluded.bytes").bind(id, blob.ct, blob.body, Math.floor(blob.body.length * 3 / 4)));
  if (action === "created") st.push(logStmt(env, ts, tid, "(新增附檔)", null, `${name}（${src}）`, by));
  st.push(env.DB.prepare("UPDATE attachments SET created_at=? WHERE id=?").bind(ts, id), env.DB.prepare("UPDATE todos SET updated_at=? WHERE id=?").bind(ts, tid));
  await env.DB.batch(st);
  return { id, action };
}
async function fireWebhook(env, iid, wf, event = "bot_instruction") {
  let code = 0, err = "";
  try {
    const h = { "content-type": "application/json", "user-agent": "task-ops-worker/1" }; if (env.BOT_WEBHOOK_KEY) h.authorization = "Bearer " + env.BOT_WEBHOOK_KEY;
    const r = await fetch(env.BOT_WEBHOOK_URL, { method: "POST", headers: h, body: JSON.stringify({ event, wf, instruction_id: iid }) });
    code = r.status; if (!r.ok) err = (await r.text().catch(() => "")).slice(0, 500) || ("HTTP " + r.status);
  } catch (e) { err = String(e && e.message || e).slice(0, 500); }
  try {
    const st = [env.DB.prepare("UPDATE bot_instructions SET webhook_status=? WHERE id=?").bind(err ? "error " + code : "ok " + code, iid)];
    if (err) st.push(env.DB.prepare("INSERT INTO webhook_errors (ts,instruction_id,todo_id,http_status,error) VALUES (?,?,?,?,?)").bind(now(), iid, wf, code, err));
    await env.DB.batch(st);
  } catch (e) { console.error(JSON.stringify({ evt: "webhook_log_fail", msg: String(e) })); }
}

// ---- 新聞 v2（2026-11-27）：每日精選 10 篇＋候選池＋個人化排序 ----
// 排序參考：permacommons/habitfeed（喜歡／不喜歡的 embedding 個人輪廓）、wildlifechorus/condenseit（多訊號加總＋「為什麼推薦」）、
// antonismand/Personalized-News-Recommendation 與 TylerJForstrom/BanditFeed（Thompson sampling 探索）、xai-org/x-algorithm（多種互動預測加權成一個分數）。
const NEWS_DELTA = { like: 2, unlike: -2, save: 3, unsave: -3, hide: -3, unhide: 3, open: 0.5 };
const NEWS_ACTIONS = new Set(["like", "unlike", "save", "unsave", "hide", "unhide", "open"]);
const NEWS_DAILY = 10, NEWS_LOW = 20, NEWS_WINDOW_DAYS = 7, EMB_MODEL = "@cf/baai/bge-m3";
const NEWS_SEED = "SiliconVendor Wi-Fi 7 Wi-Fi 8 802.11 路由器 嵌入式 ESP32 OpenWrt Wi-Fi sensing CSI 感知 AI 工具 Claude Gemini Antigravity agent 半導體 台積電 YouTube 經營 奇聞 冷知識 有趣";
function topicsOf(s) { return String(s || "").split(/[,，;；|／/]+/).map(x => x.trim()).filter(Boolean).slice(0, 8); }
const tpeDay = iso => new Date(Date.parse(iso || now()) + 8 * 36e5).toISOString().slice(0, 10);
function newsFresh(published, nowIso) {
  const t = Date.parse(published), n = Date.parse(nowIso);
  if (isNaN(t) || isNaN(n)) return 0;
  const ageH = Math.max(0, (n - t) / 36e5);
  return Math.round(1000 * 10 * Math.exp(-ageH / 72)) / 1000;
}
async function loadPrefs(env) {
  const { results } = await env.DB.prepare("SELECT kind,key,weight FROM news_prefs").all();
  const m = { source: {}, author: {}, topic: {} };
  for (const r of results || []) if (m[r.kind]) m[r.kind][r.key] = Number(r.weight) || 0;
  return m;
}
function prefW(item, prefs) {
  let w = (prefs.source[item.source] || 0) * 0.25 + (prefs.author[item.author] || 0);
  for (const t of topicsOf(item.topic)) w += prefs.topic[t] || 0;
  return Math.max(-8, Math.min(8, w));
}
const jparse = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
// ---- 向量工具：embedding 以 int8 量化後 base64 存 D1 ----
function embPack(v) { let n = 0; for (const x of v) n += x * x; n = Math.sqrt(n) || 1; const b = new Int8Array(v.length); for (let i = 0; i < v.length; i++) b[i] = Math.max(-127, Math.min(127, Math.round(v[i] / n * 127))); let s = ""; const u = new Uint8Array(b.buffer); for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }
function embUnpack(s) { if (!s) return null; try { const u = Uint8Array.from(atob(s), c => c.charCodeAt(0)); const b = new Int8Array(u.buffer); const f = new Float32Array(b.length); for (let i = 0; i < b.length; i++) f[i] = b[i] / 127; return f; } catch { return null; } }
function vcos(a, b) { if (!a || !b || a.length !== b.length) return 0; let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return x && y ? d / Math.sqrt(x * y) : 0; }
function newsText(n) { return [n.title, n.body || n.summary, topicsOf(n.topic).join(" ")].filter(Boolean).join("\n").slice(0, 1500); }
async function embedTexts(env, texts) {
  if (!env.AI || !texts.length) return null;
  const out = [];
  for (let i = 0; i < texts.length; i += 25) { const r = await env.AI.run(EMB_MODEL, { text: texts.slice(i, i + 25) }); out.push(...(r && r.data || [])); }
  return out.length === texts.length ? out : null;
}
async function embedMissing(env, ids) {
  if (!env.AI) return { embedded: 0, embed_error: "未綁定 Workers AI，改用 TF-IDF" };
  const rows = ids && ids.length ? (await env.DB.prepare(`SELECT id,title,summary,body,topic FROM news WHERE id IN (${ids.map(() => "?").join(",")})`).bind(...ids).all()).results : (await env.DB.prepare("SELECT id,title,summary,body,topic FROM news WHERE (emb IS NULL OR emb='') AND hidden=0 ORDER BY id DESC LIMIT 100").all()).results;
  if (!rows || !rows.length) return { embedded: 0 };
  try {
    const vecs = await embedTexts(env, rows.map(newsText)); if (!vecs) return { embedded: 0, embed_error: "Workers AI 回傳筆數不符" };
    await env.DB.batch(rows.map((r, i) => env.DB.prepare("UPDATE news SET emb=? WHERE id=?").bind(embPack(vecs[i]), r.id)));
    return { embedded: rows.length };
  } catch (e) { return { embedded: 0, embed_error: String(e && e.message || e).slice(0, 300) }; }
}
async function seedEmb(env) {
  const r = await env.DB.prepare("SELECT value FROM meta WHERE key='news_seed_emb'").first();
  if (r && r.value) return embUnpack(r.value);
  try { const v = await embedTexts(env, [NEWS_SEED]); if (!v) return null; const p = embPack(v[0]); await env.DB.prepare("INSERT INTO meta (key,value,updated_at,updated_by) VALUES ('news_seed_emb',?,?,'worker') ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(p, now()).run(); return embUnpack(p); } catch { return null; }
}
// ---- TF-IDF（中文取二字詞、英文取單字），沒有 embedding 時也能算相似度 ----
function toks(s) { s = String(s || "").toLowerCase().replace(/https?:\/\/\S+/g, " "); const out = []; for (const w of s.match(/[a-z][a-z0-9+#.-]{1,24}/g) || []) out.push(w); for (const run of s.match(/[\u4e00-\u9fff]+/g) || []) { if (run.length === 1) out.push(run); for (let i = 0; i + 1 < run.length; i++) out.push(run.slice(i, i + 2)); } return out; }
function tf(s) { const m = new Map(); for (const t of toks(s)) m.set(t, (m.get(t) || 0) + 1); return m; }
function addInto(acc, m, w, idf) { for (const [k, v] of m) acc.set(k, (acc.get(k) || 0) + w * (1 + Math.log(v)) * (idf.get(k) || 1)); }
function mcos(a, m, idf) { let d = 0, x = 0, y = 0; for (const [k, v] of m) { const w = (1 + Math.log(v)) * (idf.get(k) || 1); y += w * w; const p = a.get(k); if (p) d += p * w; } for (const v of a.values()) x += v * v; return x && y ? d / Math.sqrt(x * y) : 0; }
// ---- Thompson sampling：每個主題／作者一個 Beta(1+正回饋, 1+負回饋)，用「日期＋鍵」當亂數種子，同一天排序穩定 ----
function hash32(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gammaS(k, r) { if (k < 1) return gammaS(k + 1, r) * Math.pow(r(), 1 / k); const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d); for (;;) { let x, v; do { const u1 = r() || 1e-9, u2 = r(); x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); v = 1 + c * x; } while (v <= 0); v = v * v * v; const u = r(); if (u < 1 - 0.0331 * x * x * x * x || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v; } }
function betaS(a, b, r) { const x = gammaS(a, r), y = gammaS(b, r); return x / (x + y); }
async function newsModel(env, nowIso) {
  const prefs = await loadPrefs(env);
  const since = new Date(Date.parse(nowIso) - NEWS_WINDOW_DAYS * 864e5).toISOString();
  const { results } = await env.DB.prepare("SELECT * FROM news WHERE liked=1 OR saved=1 OR hidden=1 OR opened=1 OR (CASE WHEN published_at!='' THEN published_at ELSE fetched_at END)>=? OR shown_day!=''").bind(since).all();
  const rows = results || [];
  const today = tpeDay(nowIso);
  // 正負回饋（時間衰減：半衰期 30 天）
  const fbW = r => { const t = Date.parse(r.feedback_at || r.updated_at || nowIso); return Math.pow(0.5, Math.max(0, (Date.parse(nowIso) - t) / 864e5) / 30); };
  const pos = [], neg = [];
  for (const r of rows) { const d = fbW(r); if (r.liked) pos.push([r, d]); if (r.saved) pos.push([r, 1.5 * d]); if (r.opened && !r.liked && !r.saved && !r.hidden) pos.push([r, 0.3 * d]); if (r.hidden) neg.push([r, d]); }
  // Thompson：主題與作者的成功／失敗次數；顯示過、沒反應的當 0.15 次失敗（隱性負回饋）
  const cnt = new Map(); const bump = (k, a, b) => { const c = cnt.get(k) || [0, 0]; c[0] += a; c[1] += b; cnt.set(k, c); };
  for (const r of rows) {
    const keys = topicsOf(r.topic).map(t => "t:" + t).concat(r.author ? ["a:" + r.author] : []);
    const p = (r.liked ? 1 : 0) + (r.saved ? 1.5 : 0) + (r.opened ? 0.3 : 0), n = (r.hidden ? 1 : 0) + (!p && !r.hidden && r.shown_day && r.shown_day < today ? 0.15 : 0);
    if (p || n) for (const k of keys) bump(k, p, n);
  }
  // TF-IDF 輪廓
  const docs = rows.map(r => [r, tf(newsText(r))]); const df = new Map();
  for (const [, m] of docs) for (const k of m.keys()) df.set(k, (df.get(k) || 0) + 1);
  const N = docs.length + 1, idf = new Map(); for (const [k, v] of df) idf.set(k, Math.log((N + 1) / (v + 1)) + 1);
  const tfOf = new Map(docs.map(([r, m]) => [r.id, m]));
  const prof = new Map(); const seedW = 1 / (1 + pos.length);
  addInto(prof, tf(NEWS_SEED), seedW, idf);
  for (const [r, w] of pos) addInto(prof, tfOf.get(r.id), w / Math.max(1, pos.length), idf);
  for (const [r, w] of neg) addInto(prof, tfOf.get(r.id), -0.7 * w / Math.max(1, neg.length), idf);
  // embedding 輪廓（喜歡的平均 − 0.7 × 不喜歡的平均 ＋ 初始興趣）
  let eprof = null; const se = await seedEmb(env);
  const acc = (list, sign) => { let s = 0; for (const [r, w] of list) { const e = embUnpack(r.emb); if (!e) continue; if (!eprof) eprof = new Float32Array(e.length); for (let i = 0; i < e.length; i++) eprof[i] += sign * w * e[i] / Math.max(1, list.length); s++; } return s; };
  const np = acc(pos, 1), nn = acc(neg, -0.7);
  if (se) { if (!eprof) eprof = new Float32Array(se.length); for (let i = 0; i < se.length; i++) eprof[i] += se[i] / (1 + np); }
  return { prefs, rows, today, cnt, idf, tfOf, prof, eprof, npos: pos.length, nneg: neg.length, emb_pos: np, emb_neg: nn };
}
function scoreItem(r, M, nowIso) {
  const fresh = newsFresh(r.published_at || r.fetched_at, nowIso);
  const pref = prefW(r, M.prefs);
  const e = embUnpack(r.emb);
  const simE = e && M.eprof ? vcos(e, M.eprof) : null;
  const simT = mcos(M.prof, M.tfOf.get(r.id) || tf(newsText(r)), M.idf);
  const sim = simE !== null ? 10 * simE + 4 * simT : 8 * simT;
  const keys = topicsOf(r.topic).map(t => "t:" + t).concat(r.author ? ["a:" + r.author] : []);
  let ts = 0; if (keys.length) { for (const k of keys) { const c = M.cnt.get(k) || [0, 0]; ts += betaS(1 + c[0], 1 + c[1], rng(hash32(M.today + "|" + k + "|" + r.id))); } ts = 4 * (ts / keys.length - 0.5); }
  const mt = jparse(r.metrics, {}); const eng = (mt.like_count || 0) + 2 * ((mt.repost_count || mt.retweet_count || 0) + (mt.bookmark_count || 0)) + (mt.reply_count || 0);
  const pop = Math.min(3, 0.8 * Math.log10(1 + eng));
  const media = jparse(r.media, []); const vis = media.length || r.image ? 1.5 : 0;
  const R = x => Math.round(x * 100) / 100;
  const why = { fresh: R(fresh), pref: R(pref), sim: R(sim), explore: R(ts), pop: R(pop), media: vis };
  return { score: R(fresh + pref + sim + ts + pop + vis), why };
}
function newsOut(r, M, nowIso) {
  const s = M ? scoreItem(r, M, nowIso) : { score: 0, why: null };
  return { id: r.id, ext_key: r.ext_key, source: r.source, author: r.author || "", title: r.title || "", summary: r.summary || "", url: r.url, image: r.image || "", media: jparse(r.media, []), lang: r.lang || "", metrics: jparse(r.metrics, {}), topic: r.topic || "", topics: topicsOf(r.topic), published_at: r.published_at || "", fetched_at: r.fetched_at || "", updated_at: r.updated_at || "", shown_day: r.shown_day || "", score: s.score, why: s.why, liked: !!r.liked, saved: !!r.saved, hidden: !!r.hidden, opened: !!r.opened };
}
function newsNorm(b) {
  const url = String(b.url || "").trim();
  if (!url || !/^https:\/\//.test(url)) return { error: "url 必須是 https 網址" };
  const source = String(b.source || "").trim().slice(0, 40);
  if (!source) return { error: "需要 source（平台）" };
  const title = String(b.title || "").trim().slice(0, 300);
  const summary = String(b.summary || "").trim().slice(0, 2000);
  if (!title && !summary) return { error: "需要 title 或 summary" };
  const ext = String(b.ext_key || "").trim().slice(0, 200) || ("url:" + url.slice(0, 180));
  const image = String(b.image || "").trim();
  if (image && !/^https:\/\//.test(image)) return { error: "image 必須是 https 網址" };
  const pub = String(b.published_at || "").trim();
  if (pub && isNaN(Date.parse(pub))) return { error: "published_at 需為 ISO 時間" };
  const topic = String(Array.isArray(b.topics) ? b.topics.join(",") : (b.topic || "")).trim().slice(0, 300);
  const media = (Array.isArray(b.media) ? b.media : []).filter(m => m && /^https:\/\//.test(String(m.url || ""))).slice(0, 4).map(m => ({ type: ["photo", "video", "animated_gif"].includes(m.type) ? m.type : "photo", url: String(m.url).slice(0, 600), w: Number(m.w) || null, h: Number(m.h) || null, alt: String(m.alt || "").slice(0, 300) }));
  const metrics = b.metrics && typeof b.metrics === "object" ? JSON.stringify(Object.fromEntries(Object.entries(b.metrics).filter(([k, v]) => /^[a-z_]{1,30}$/.test(k) && Number.isFinite(Number(v))).slice(0, 10).map(([k, v]) => [k, Number(v)]))) : "";
  return { ext_key: ext, source, author: String(b.author || "").trim().slice(0, 200), title, summary, url: url.slice(0, 2000), image: image.slice(0, 2000), topic, published_at: pub ? new Date(pub).toISOString() : "", media: media.length ? JSON.stringify(media) : "", lang: String(b.lang || "").slice(0, 10), metrics, body: String(b.body || "").trim().slice(0, 4000) };
}
async function bumpPrefs(env, item, delta, ts) {
  const keys = [["source", item.source], ["author", item.author], ...topicsOf(item.topic).map(t => ["topic", t])].filter(x => x[1]);
  if (!keys.length || !delta) return;
  await env.DB.batch(keys.map(([kind, key]) => env.DB.prepare("INSERT INTO news_prefs (kind,key,weight,updated_at) VALUES (?,?,?,?) ON CONFLICT(kind,key) DO UPDATE SET weight=weight+excluded.weight, updated_at=excluded.updated_at").bind(kind, key, delta, ts)));
}
// 每日精選：今天已經推過、還沒按的先留著；空位從沒推過的候選依分數補（同作者最多 2 則），補上的寫 shown_day=今天
async function newsDaily(env, nowIso, opt = {}) {
  const M = await newsModel(env, nowIso);
  const since = Date.parse(nowIso) - NEWS_WINDOW_DAYS * 864e5;
  const inWin = r => { const t = Date.parse(r.published_at || r.fetched_at); return !isNaN(t) && t >= since; };
  const open = M.rows.filter(r => !r.hidden && !r.liked && !r.saved);
  const pinned = open.filter(r => r.shown_day === M.today);
  const fresh = open.filter(r => !r.shown_day && inWin(r));
  const sc = new Map(); for (const r of pinned.concat(fresh)) sc.set(r.id, scoreItem(r, M, nowIso));
  const by = (a, b) => sc.get(b.id).score - sc.get(a.id).score;
  pinned.sort(by); fresh.sort(by);
  const pick = pinned.slice(0, NEWS_DAILY), per = {}; for (const r of pick) per[r.author] = (per[r.author] || 0) + 1;
  const add = [];
  const mainT = r => topicsOf(r.topic).filter(t => t !== "我的首頁")[0] || "其他", perT = {}; for (const r of pick) perT[mainT(r)] = (perT[mainT(r)] || 0) + 1;
  // 多樣性：同作者最多 2 則、同主題最多 4 則（不夠 10 則時再放寬）
  for (const r of fresh) { if (pick.length >= NEWS_DAILY) break; if (r.author && r.author !== "X 新聞" && (per[r.author] || 0) >= 2) continue; if ((perT[mainT(r)] || 0) >= 4) continue; per[r.author] = (per[r.author] || 0) + 1; perT[mainT(r)] = (perT[mainT(r)] || 0) + 1; pick.push(r); add.push(r); }
  for (const r of fresh) { if (pick.length >= NEWS_DAILY) break; if (!pick.includes(r)) { pick.push(r); add.push(r); } }
  if (add.length && !opt.dry) await env.DB.batch(add.map(r => env.DB.prepare("UPDATE news SET shown_day=? WHERE id=? AND shown_day=''").bind(M.today, r.id)));
  for (const r of add) r.shown_day = M.today;
  const unseen = fresh.length - add.length;
  const pool = { unseen, today_shown: M.rows.filter(r => r.shown_day === M.today).length, shown_now: pick.length, low: unseen < NEWS_LOW, threshold: NEWS_LOW, day: M.today, window_days: NEWS_WINDOW_DAYS, liked: M.rows.filter(r => r.liked).length, saved: M.rows.filter(r => r.saved).length, hidden: M.rows.filter(r => r.hidden).length, feedback_pos: M.npos, feedback_neg: M.nneg, embedding: !!M.eprof, emb_pos: M.emb_pos, emb_neg: M.emb_neg };
  if (!opt.dry) {
    const key = JSON.stringify({ unseen: pool.unseen, low: pool.low, day: pool.day });
    const cur = await env.DB.prepare("SELECT value FROM meta WHERE key='news_pool'").first();
    const curKey = cur && cur.value ? (() => { const c = jparse(cur.value, {}); return JSON.stringify({ unseen: c.unseen, low: c.low, day: c.day }); })() : "";
    if (curKey !== key) await env.DB.prepare("INSERT INTO meta (key,value,updated_at,updated_by) VALUES ('news_pool',?,?,'worker') ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at, updated_by=excluded.updated_by").bind(JSON.stringify({ ...pool, checked_at: nowIso, note: pool.low ? "候選快用完，請 routine 提早補池（tools/news_ingest.py）" : "" }), nowIso).run();
  }
  return { items: pick.map(r => ({ ...newsOut(r, null, nowIso), ...sc.get(r.id) })), pool, M };
}
const NEWS_FORMULA = "score = 新鮮度 10·exp(−小時/72) ＋ 偏好權重（來源×0.25＋作者＋主題，±8 封頂）＋ 相似度（10·embedding cos＋4·TF-IDF cos；無 embedding 時 8·TF-IDF）＋ 探索（主題／作者 Thompson sampling，±2）＋ 熱度 0.8·log10(互動) ≤3 ＋ 有圖 1.5；喜歡 +2、收藏 +3、不感興趣 −3、點開 +0.5";

async function api(req, env, url, who, ctx) {
  const actor = who.actor;
  const p = url.pathname, m = req.method, q = url.searchParams;
  if (m !== "GET" && actor === "owner" && !(req.headers.get("content-type") || "").includes("application/json")) return json({ error: "需要 JSON" }, 415);
  if (p === "/api/me") return json({ actor, login_method: who.method, email: who.email, server_time: now() });
  if (p === "/api/version" && m === "GET") {
    const r = await env.DB.prepare(`SELECT
      (SELECT MAX(updated_at) FROM todos) AS todos,
      (SELECT MAX(updated_at) FROM events) AS events,
      (SELECT MAX(CASE WHEN done_at IS NOT NULL AND done_at!='' THEN done_at ELSE created_at END) FROM bot_instructions) AS instructions,
      (SELECT MAX(updated_at) FROM meta) AS meta,
      (SELECT MAX(ts) FROM changelog) AS changelog,
      (SELECT MAX(seq) FROM changelog) AS changelog_seq,
      (SELECT MAX(created_at) FROM attachments) AS attachments,
      (SELECT MAX(ts) FROM usage_log) AS usage,
      (SELECT MAX(updated_at) FROM news) AS news`).first();
    const parts = [r.todos, r.events, r.instructions, r.meta, r.changelog, r.attachments, r.usage, r.news].filter(Boolean).sort();
    const version = String(r.changelog_seq || 0) + ":" + (parts[parts.length - 1] || "");
    return json({ server_time: now(), version, attachments: r.attachments || "", usage: r.usage || "", todos: r.todos || "", events: r.events || "", instructions: r.instructions || "", meta: r.meta || "", changelog: r.changelog || "", changelog_seq: r.changelog_seq || 0, news: r.news || "" });
  }
  if (p === "/api/todos" && m === "GET") {
    const since = q.get("since"); const order = " ORDER BY CASE priority WHEN 'P0' THEN 0 WHEN 'P1' THEN 1 WHEN 'P2' THEN 2 ELSE 3 END, id";
    const st = since ? env.DB.prepare("SELECT * FROM todos WHERE updated_at>?" + order).bind(since) : env.DB.prepare("SELECT * FROM todos" + order);
    const { results } = await st.all(); return json({ server_time: now(), since: since || null, count: results.length, todos: results.map(rowOut) });
  }
  if ((p === "/api/todos" || p === "/api/todos/bulk") && m === "POST") {
    const body = await readJson(req); if (!body) return json({ error: "JSON 錯誤" }, 400);
    const bulk = p.endsWith("/bulk"); const list = Array.isArray(body) ? body : (Array.isArray(body.items) ? body.items : [body]);
    if (list.length > 200) return json({ error: "一次最多 200 筆" }, 400);
    const ts = now(), res = { created: [], updated: [], unchanged: [], skipped_lead_locked: {}, errors: [] }, stmts = [], reserved = new Set();
    for (const b of list) {
      const cur = b.id ? await env.DB.prepare("SELECT * FROM todos WHERE id=?").bind(b.id).first() : null;
      if (cur) {
        if (!bulk) { res.errors.push({ id: b.id, error: `${b.id} 已存在（請用 PATCH 或 /api/todos/bulk）` }); continue; }
        const r = patchStmts(env, cur, b, actor, ts); if (r.error) { res.errors.push({ id: b.id, error: r.error }); continue; }
        if (r.skipped.length) res.skipped_lead_locked[b.id] = r.skipped; (r.changed.length ? res.updated : res.unchanged).push(b.id); stmts.push(...r.stmts);
      } else { const r = await createStmts(env, b, actor, ts, reserved); if (r.error) res.errors.push({ id: b.id, error: r.error }); else { res.created.push(r.id); stmts.push(...r.stmts); } }
    }
    if (stmts.length) await env.DB.batch(stmts);
    return json(res, res.errors.length && !stmts.length ? (res.errors.some(e => /已存在/.test(e.error)) ? 409 : 400) : 200);
  }
  const pm = p.match(/^\/api\/todos\/([A-Za-z0-9_-]{1,40})\/(preproc|decide)$/);
  if (pm && (m === "PATCH" || m === "POST")) {
    const body = (await readJson(req)) || {}; if (typeof body !== "object") return json({ error: "JSON 錯誤" }, 400);
    const cur = await env.DB.prepare("SELECT * FROM todos WHERE id=?").bind(pm[1]).first(); if (!cur) return json({ error: "找不到" }, 404);
    const ts = now(), by = byOf(actor, body), want = {};
    if (pm[2] === "decide") { want.pre_state = "負責人已決策"; if (needDecide(cur)) want.decided_at = ts; }
    else {
      if (actor !== "bot") return json({ error: "只有 bot 可以寫預處理欄位；負責人 請用 /decide" }, 403);
      for (const f of PRE_FIELDS) if (f in body) { const v = preNorm(f, body[f]); if (v === null) return json({ error: `${f}: 格式錯誤${f === "pre_state" ? "，必須是：" + PRE_STATES.join("／") : ""}` }, 400); want[f] = v; }
      if (want.decided_at !== undefined && cur.decided_at && body.force !== true) delete want.decided_at;
      if ("created_at" in body && body.backfill === true) { const v = preNorm("decided_at", body.created_at); if (v) want.created_at = v; }
    }
    const sets = [], binds = [], ch = [];
    for (const [f, v] of Object.entries(want)) { if (String(cur[f] ?? "") === String(v)) continue; sets.push(`${f}=?`); binds.push(v); ch.push([f, cur[f], v]); }
    if (ch.length) {
      sets.push("updated_at=?"); binds.push(ts);
      await env.DB.batch([env.DB.prepare(`UPDATE todos SET ${sets.join(",")} WHERE id=?`).bind(...binds, cur.id), ...ch.map(([f, o, n]) => logStmt(env, ts, cur.id, f, f === "pre_summary" ? (o ? "(舊摘要)" : "") : o, f === "pre_summary" ? String(n).slice(0, 200) : n, by))]);
    }
    const r = await env.DB.prepare("SELECT * FROM todos WHERE id=?").bind(cur.id).first();
    return json({ id: cur.id, changed: ch.map(c => c[0]), todo: { ...rowOut(r), timing: timing(r, ts) } });
  }
  if (p === "/api/review" && m === "GET") {
    const ts = now(); const { results } = await env.DB.prepare("SELECT * FROM todos ORDER BY CAST(substr(id,4) AS INTEGER)").all();
    const rows = results.map(r => ({ id: r.id, title: r.title, priority: r.priority, status: r.status, owner: r.owner, pre_state: r.pre_state || "未預處理", pre_verdict: r.pre_verdict || "", created_at: r.created_at || "", pre_started_at: r.pre_started_at || "", preprocessed_at: r.preprocessed_at || "", decided_at: r.decided_at || "", ...timing(r, ts), time_note: r.time_note || "", pre_doc_url: r.pre_doc_url || "" }));
    if (q.get("format") === "csv") {
      const cols = ["id","title","priority","status","owner","pre_state","pre_verdict","created_at","pre_started_at","preprocessed_at","decided_at","closed_at","preprocess_hours","wait_decision_hours","wait_decision_open","total_hours","total_open","time_note","pre_doc_url"];
      const cell = v => { v = v === null || v === undefined ? "" : String(v); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      const body = "\ufeff" + [cols.join(","), ...rows.map(r => cols.map(c => cell(r[c])).join(","))].join("\n");
      return new Response(body, { headers: { ...SEC, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="todo_review_${ts.slice(0, 10)}.csv"` } });
    }
    return json({ server_time: ts, unit: "hours", count: rows.length, rows });
  }
  const mm = p.match(/^\/api\/todos\/([A-Za-z0-9_-]{1,40})$/);
  if (mm && m === "GET") { const r = await env.DB.prepare("SELECT * FROM todos WHERE id=?").bind(mm[1]).first(); return r ? json(rowOut(r)) : json({ error: "找不到" }, 404); }
  if (mm && m === "PATCH") {
    const body = await readJson(req); if (!body || typeof body !== "object") return json({ error: "JSON 錯誤" }, 400);
    const cur = await env.DB.prepare("SELECT * FROM todos WHERE id=?").bind(mm[1]).first(); if (!cur) return json({ error: "找不到" }, 404);
    const r = patchStmts(env, cur, body, actor, now()); if (r.error) return json({ error: r.error }, 400);
    if (r.stmts.length) await env.DB.batch(r.stmts);
    return json({ id: r.id, changed: r.changed, skipped_lead_locked: r.skipped, todo: rowOut(await env.DB.prepare("SELECT * FROM todos WHERE id=?").bind(mm[1]).first()) });
  }
  if ((p === "/api/changelog" || p === "/api/changes") && m === "GET") {
    const since = q.get("since") || "1970-01-01", id = q.get("id"), lim = Math.min(parseInt(q.get("limit") || "500", 10) || 500, 5000);
    const st = id ? env.DB.prepare("SELECT * FROM changelog WHERE ts>? AND todo_id=? ORDER BY seq DESC LIMIT ?").bind(since, id, lim) : env.DB.prepare("SELECT * FROM changelog WHERE ts>? ORDER BY seq DESC LIMIT ?").bind(since, lim);
    const { results } = await st.all(); return json({ server_time: now(), count: results.length, changelog: results });
  }
  if (p === "/api/events" && m === "GET") { const from = q.get("from") || "1970-01-01"; const { results } = await env.DB.prepare("SELECT * FROM events WHERE COALESCE(NULLIF(end_at,''),start_at)>=? ORDER BY start_at").bind(from).all(); return json({ count: results.length, events: results.map(evOut) }); }
  if ((p === "/api/events" || p === "/api/events/bulk") && m === "POST") {
    const b = await readJson(req); const list = Array.isArray(b) ? b : (b && Array.isArray(b.items) ? b.items : [b]); if (list.length > 200) return json({ error: "一次最多 200 筆" }, 400);
    const ts = now(), out = []; for (const e of list) out.push(await upsertEvent(env, e, actor, ts));
    return json(Array.isArray(b) || (b && b.items) ? { results: out } : out[0], out.every(o => o.error) ? 400 : 200);
  }
  const em = p.match(/^\/api\/events\/(\d+)$/);
  if (em && m === "PATCH") { const b = await readJson(req); const cur = await env.DB.prepare("SELECT * FROM events WHERE id=?").bind(em[1]).first(); if (!cur) return json({ error: "找不到" }, 404); const r = await upsertEvent(env, { ...evOut(cur), ...b, id: cur.id, ext_key: undefined }, actor, now()); return json(r, r.error ? 400 : 200); }
  if (p === "/api/meta" && m === "GET") { const { results } = await env.DB.prepare("SELECT * FROM meta").all(); const o = {}; for (const r of results) o[r.key] = r.value; return json({ server_time: now(), meta: o, rows: results }); }
  if (p === "/api/meta" && m === "PUT") {
    const b = await readJson(req); if (!b || typeof b !== "object" || Array.isArray(b)) return json({ error: "JSON 物件" }, 400);
    const ts = now(), by = byOf(actor, b), st = [];
    for (const [k, v] of Object.entries(b)) { if (k === "updated_by" || !/^[a-z0-9_]{1,64}$/.test(k)) continue; st.push(env.DB.prepare("INSERT INTO meta (key,value,updated_at,updated_by) VALUES (?,?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at, updated_by=excluded.updated_by").bind(k, typeof v === "string" ? v.slice(0, 20000) : JSON.stringify(v), ts, by)); }
    if (st.length) await env.DB.batch(st); return json({ ok: true, keys: st.length });
  }
  if (p === "/api/admin/changelog_restore" && m === "POST") {
    if (actor !== "bot") return json({ error: "僅限 bot token" }, 403);
    const b = await readJson(req); if (!Array.isArray(b) || b.length > 5000) return json({ error: "需要陣列（≤5000）" }, 400);
    const st = b.map(r => env.DB.prepare("INSERT OR IGNORE INTO changelog (seq,ts,todo_id,field,old_value,new_value,changed_by) VALUES (?,?,?,?,?,?,?)").bind(r.seq, r.ts, r.todo_id, r.field, r.old_value, r.new_value, r.changed_by));
    for (let i = 0; i < st.length; i += 100) await env.DB.batch(st.slice(i, i + 100)); return json({ ok: true, rows: st.length });
  }
  if (p === "/api/admin/asset" && m === "PUT") {
    if (actor !== "bot") return json({ error: "僅限 bot token" }, 403);
    const b = await readJson(req); if (!b || !/^[a-z0-9_.-]{1,64}$/.test(b.path || "") || typeof b.body !== "string") return json({ error: "path/body 錯誤" }, 400);
    await env.DB.prepare("INSERT INTO assets (path,content_type,body,updated_at,b64) VALUES (?,?,?,?,?) ON CONFLICT(path) DO UPDATE SET content_type=excluded.content_type, body=excluded.body, updated_at=excluded.updated_at, b64=excluded.b64").bind(b.path, b.content_type || "text/html; charset=utf-8", b.body, now(), b.b64 ? 1 : 0).run();
    return json({ ok: true, path: b.path, bytes: b.body.length });
  }
  // ---- 行事曆對照回寫（bot）：讓卡片顯示「已加入行事曆」並連到活動 ----
  const gm = p.match(/^\/api\/todos\/([A-Za-z0-9_-]{1,40})\/gcal$/);
  if ((gm && m === "PUT") || (p === "/api/gcal/bulk" && m === "POST")) {
    if (actor !== "bot") return json({ error: "僅限 bot token" }, 403);
    const b = await readJson(req); const list = gm ? [{ ...(b || {}), id: gm[1] }] : (Array.isArray(b) ? b : []);
    if (!list.length || list.length > 200) return json({ error: "需要 1–200 筆" }, 400);
    const ts = now(), by = byOf(actor, list[0]), res = { updated: [], unchanged: [], errors: [] }, st = [];
    for (const x of list) {
      const cur = await env.DB.prepare("SELECT id,gcal_event_id,gcal_link,gcal_remind_at FROM todos WHERE id=?").bind(String(x.id || "")).first();
      if (!cur) { res.errors.push({ id: x.id, error: "找不到" }); continue; }
      const ev = String(x.event_id ?? "").slice(0, 300), lk = String(x.html_link ?? "").slice(0, 2000), ra = String(x.remind_at ?? "").slice(0, 60);
      if (lk && !/^https:\/\//.test(lk)) { res.errors.push({ id: x.id, error: "html_link 需為 https" }); continue; }
      if (ra && isNaN(Date.parse(ra))) { res.errors.push({ id: x.id, error: "remind_at 需為 ISO" }); continue; }
      if (cur.gcal_event_id === ev && cur.gcal_link === lk && cur.gcal_remind_at === ra) { res.unchanged.push(cur.id); continue; }
      st.push(env.DB.prepare("UPDATE todos SET gcal_event_id=?,gcal_link=?,gcal_remind_at=?,gcal_synced_at=?,updated_at=? WHERE id=?").bind(ev, lk, ra, ts, ts, cur.id));
      st.push(logStmt(env, ts, cur.id, "(行事曆對照)", cur.gcal_event_id ? `${cur.gcal_event_id} @${cur.gcal_remind_at}` : null, ev ? `${ev} @${ra}` : null, by));
      res.updated.push(cur.id);
    }
    if (st.length) await env.DB.batch(st); return json(res);
  }
  // ---- 回信用的收件人／主旨（bot 回寫）----
  const rm = p.match(/^\/api\/todos\/([A-Za-z0-9_-]{1,40})\/reply_ctx$/);
  if ((rm && m === "PUT") || (p === "/api/reply_ctx/bulk" && m === "POST")) {
    if (actor !== "bot") return json({ error: "僅限 bot token" }, 403);
    const b = await readJson(req); const list = rm ? [{ ...(b || {}), id: rm[1] }] : (Array.isArray(b) ? b : []);
    if (!list.length || list.length > 200) return json({ error: "需要 1–200 筆" }, 400);
    const st = [], res = { updated: [], errors: [] };
    for (const x of list) { if (!/^[A-Za-z0-9_-]{1,40}$/.test(String(x.id || ""))) { res.errors.push({ id: x.id, error: "id" }); continue; }
      st.push(env.DB.prepare("UPDATE todos SET reply_to=?,reply_subject=?,reply_msg_id=? WHERE id=?").bind(String(x.to || "").slice(0, 500), String(x.subject || "").slice(0, 500), String(x.message_id || "").slice(0, 40), x.id)); res.updated.push(x.id); }
    if (st.length) await env.DB.batch(st); return json(res);
  }
  // ---- 回覆面板：負責人 在 Gmail 回信的內容存檔（網頁不寄信）----
  const lm = p.match(/^\/api\/todos\/([A-Za-z0-9_-]{1,40})\/reply_log$/);
  if (lm && m === "POST") {
    const b = await readJson(req); const text = String((b && b.body) || "").slice(0, 20000);
    const cur = await env.DB.prepare("SELECT id FROM todos WHERE id=?").bind(lm[1]).first(); if (!cur) return json({ error: "找不到" }, 404);
    if (!text.trim()) return json({ error: "內容空白" }, 400);
    const ts = now(), by = byOf(actor, b), to = String(b.to || "").slice(0, 500), su = String(b.subject || "").slice(0, 500), via = String(b.via || "").slice(0, 40);
    const r = await env.DB.prepare("INSERT INTO bot_instructions (todo_id,kind,text,status,created_at,created_by,meta) VALUES (?,?,?,?,?,?,?) RETURNING id").bind(cur.id, "gmail_reply", text, "opened_in_gmail", ts, by, JSON.stringify({ to, subject: su, via })).first();
    await env.DB.batch([logStmt(env, ts, cur.id, "(回信內容)", null, `To: ${to}\nSubject: ${su}\n\n${text}`, by), env.DB.prepare("UPDATE todos SET updated_at=? WHERE id=?").bind(ts, cur.id)]);
    return json({ ok: true, id: r.id });
  }
  // ---- 對 bot 下指令 ----
  if (p === "/api/instructions" && m === "POST") {
    const b = await readJson(req); const text = String((b && b.text) || "").slice(0, 20000), tid = String((b && (b.todo_id || b.wf)) || "");
    if (!text.trim()) return json({ error: "指令空白" }, 400);
    const cur = await env.DB.prepare("SELECT id FROM todos WHERE id=?").bind(tid).first(); if (!cur) return json({ error: "找不到待辦 " + tid }, 404);
    const ts = now(), by = byOf(actor, b);
    const r = await env.DB.prepare("INSERT INTO bot_instructions (todo_id,kind,text,status,created_at,created_by) VALUES (?,?,?,?,?,?) RETURNING id").bind(cur.id, "bot", text, "pending", ts, by).first();
    await env.DB.batch([logStmt(env, ts, cur.id, "(對 bot 指令 #" + r.id + ")", null, text, by), env.DB.prepare("UPDATE todos SET updated_at=? WHERE id=?").bind(ts, cur.id)]);
    let webhook = "not_configured";
    if (env.BOT_WEBHOOK_URL) { webhook = "queued"; ctx.waitUntil(fireWebhook(env, r.id, cur.id)); }
    else await env.DB.prepare("UPDATE bot_instructions SET webhook_status=? WHERE id=?").bind("not_configured", r.id).run();
    return json({ ok: true, id: r.id, todo_id: cur.id, status: "pending", webhook });
  }
  if (p === "/api/instructions" && m === "GET") {
    const st = q.get("status") || "", tid = q.get("todo_id") || q.get("wf") || "", kind = q.get("kind") || "bot", lim = Math.min(parseInt(q.get("limit") || "200", 10) || 200, 1000);
    const w = [], bd = []; if (kind !== "all") { w.push("kind=?"); bd.push(kind); } if (st) { w.push("status=?"); bd.push(st); } if (tid) { w.push("todo_id=?"); bd.push(tid); }
    const { results } = await env.DB.prepare(`SELECT * FROM bot_instructions ${w.length ? "WHERE " + w.join(" AND ") : ""} ORDER BY id ${st === "pending" ? "ASC" : "DESC"} LIMIT ?`).bind(...bd, lim).all();
    return json({ server_time: now(), count: results.length, instructions: results.map(x => ({ ...x, meta: JSON.parse(x.meta || "{}") })) });
  }
  const im = p.match(/^\/api\/instructions\/(\d+)$/);
  if (im && m === "PATCH") {
    if (actor !== "bot") return json({ error: "僅限 bot token" }, 403);
    const b = await readJson(req) || {}; const cur = await env.DB.prepare("SELECT * FROM bot_instructions WHERE id=?").bind(im[1]).first(); if (!cur) return json({ error: "找不到" }, 404);
    const status = String(b.status || "done"); if (!["pending", "done", "failed", "in_progress"].includes(status)) return json({ error: "status 需為 pending／in_progress／done／failed" }, 400);
    const ts = now(), by = byOf(actor, b), result = String(b.result ?? cur.result ?? "").slice(0, 20000), fin = status === "done" || status === "failed";
    await env.DB.batch([env.DB.prepare("UPDATE bot_instructions SET status=?,result=?,done_at=?,done_by=? WHERE id=?").bind(status, result, fin ? ts : "", fin ? by : "", cur.id),
      logStmt(env, ts, cur.todo_id, `(指令 #${cur.id} ${status})`, cur.status, result, by), env.DB.prepare("UPDATE todos SET updated_at=? WHERE id=?").bind(ts, cur.todo_id)]);
    return json({ ok: true, id: cur.id, status, result });
  }
  // ---- 附檔與圖片（bot 從 Gmail／Drive／Redmine 匯入；網頁只讀）----
  if (p === "/api/attachments" && m === "GET") {
    const tid = q.get("todo_id") || q.get("wf") || "";
    const st = tid ? env.DB.prepare("SELECT * FROM attachments WHERE todo_id=? ORDER BY id").bind(tid) : env.DB.prepare("SELECT * FROM attachments ORDER BY todo_id, id");
    const { results } = await st.all(); return json({ server_time: now(), count: results.length, attachments: results.map(attOut) });
  }
  if (p === "/api/attachments" && m === "POST") {
    if (actor !== "bot") return json({ error: "僅限 bot token" }, 403);
    const b = await readJson(req); const list = Array.isArray(b) ? b : (b && Array.isArray(b.items) ? b.items : [b]);
    if (!list.length || list.length > 50) return json({ error: "一次 1–50 筆" }, 400);
    const ts = now(), res = { created: [], updated: [], errors: [] };
    for (const x of list) {
      const r = await upsertAttachment(env, x || {}, byOf(actor, x), ts); if (r.error) res.errors.push({ todo_id: x && x.todo_id, name: x && x.name, error: r.error }); else res[r.action].push(r.id);
    }
    return json(res, res.errors.length && !res.created.length && !res.updated.length ? 400 : 200);
  }
  const ad = p.match(/^\/api\/attachments\/(\d+)$/);
  if (ad && m === "DELETE") {
    if (actor !== "bot") return json({ error: "僅限 bot token" }, 403);
    const cur = await env.DB.prepare("SELECT id,todo_id,name FROM attachments WHERE id=?").bind(ad[1]).first(); if (!cur) return json({ error: "找不到" }, 404);
    const ts = now(); await env.DB.batch([env.DB.prepare("DELETE FROM attachment_blobs WHERE att_id=?").bind(cur.id), env.DB.prepare("DELETE FROM attachments WHERE id=?").bind(cur.id), logStmt(env, ts, cur.todo_id, "(移除附檔)", cur.name, null, "bot"), env.DB.prepare("UPDATE todos SET updated_at=? WHERE id=?").bind(ts, cur.todo_id)]);
    return json({ ok: true, id: cur.id });
  }
  const at = p.match(/^\/api\/att\/(\d+)\/(thumb|raw)$/);
  if (at && m === "GET") {
    const bl = await env.DB.prepare("SELECT content_type, body FROM attachment_blobs WHERE att_id=?").bind(at[1]).first(); if (!bl) return new Response("", { status: 404, headers: SEC });
    return new Response(Uint8Array.from(atob(bl.body), c => c.charCodeAt(0)), { headers: { ...SEC, "content-type": /^image\/(png|jpeg|gif|webp)$/.test(bl.content_type) ? bl.content_type : "application/octet-stream", "cache-control": "private, max-age=86400" } });
  }
  // ---- 用量快照（Grok 只提供週用量上限的百分比，沒有 token 數）----
  if (p === "/api/usage" && m === "GET") {
    const days = Math.min(Math.max(parseInt(q.get("days") || "8", 10) || 8, 1), 60);
    const since = new Date(Date.now() - days * 864e5).toISOString();
    const { results } = await env.DB.prepare("SELECT ts,pct,reset_at,plan,note,created_by FROM usage_log WHERE ts>=? ORDER BY ts").bind(since).all();
    const last = results.length ? results[results.length - 1] : await env.DB.prepare("SELECT ts,pct,reset_at,plan,note,created_by FROM usage_log ORDER BY ts DESC LIMIT 1").first();
    return json({ server_time: now(), unit: "percent_of_weekly_limit", token_count_available: false, count: results.length, latest: last || null, snapshots: results });
  }
  if (p === "/api/usage" && m === "POST") {
    if (actor !== "bot") return json({ error: "僅限 bot token" }, 403);
    const b = await readJson(req) || {}; const pct = Number(b.pct);
    if (!isFinite(pct) || pct < 0 || pct > 1000) return json({ error: "pct 需為 0–1000 的數字（週用量上限百分比）" }, 400);
    const ts = b.ts ? String(b.ts) : now(); if (isNaN(Date.parse(ts))) return json({ error: "ts 需為 ISO 時間" }, 400);
    const reset = String(b.reset_at || ""); if (reset && isNaN(Date.parse(reset))) return json({ error: "reset_at 需為 ISO 時間" }, 400);
    const tsIso = new Date(ts).toISOString(), resetIso = reset ? new Date(reset).toISOString() : "";
    await env.DB.prepare("INSERT INTO usage_log (ts,pct,reset_at,plan,note,created_by) VALUES (?,?,?,?,?,?)").bind(tsIso, pct, resetIso, String(b.plan || "Grok Super").slice(0, 60), String(b.note || "").slice(0, 500), byOf(actor, b)).run();
    return json({ ok: true, ts: tsIso, pct, reset_at: resetIso });
  }
  // ---- 手動「立即更新」：走既有對 bot 指令 webhook（todo_id=SYSTEM、meta.type=manual_refresh）----
  if (p === "/api/refresh" && m === "POST") {
    const b = await readJson(req) || {}; const ts = now(), by = byOf(actor, b);
    const recent = await env.DB.prepare("SELECT id,created_at,status,webhook_status FROM bot_instructions WHERE todo_id='SYSTEM' AND kind='bot' AND status IN ('pending','in_progress') AND created_at>? ORDER BY id DESC LIMIT 1").bind(new Date(Date.now() - 10 * 60e3).toISOString()).first();
    if (recent) return json({ ok: true, id: recent.id, deduped: true, status: recent.status, webhook: recent.webhook_status || "queued", created_at: recent.created_at });
    const text = "手動觸發更新卡片（manual_refresh）：請執行 Gmail 掃描、Redmine 掃描與網頁同步，完成後寫回結果。";
    const r = await env.DB.prepare("INSERT INTO bot_instructions (todo_id,kind,text,status,created_at,created_by,meta) VALUES (?,?,?,?,?,?,?) RETURNING id").bind("SYSTEM", "bot", text, "pending", ts, by, JSON.stringify({ type: "manual_refresh" })).first();
    await env.DB.batch([logStmt(env, ts, "SYSTEM", "(手動更新 #" + r.id + ")", null, text, by), env.DB.prepare("INSERT INTO meta (key,value,updated_at,updated_by) VALUES ('manual_refresh_at',?,?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at, updated_by=excluded.updated_by").bind(ts, ts, by)]);
    let webhook = "not_configured";
    if (env.BOT_WEBHOOK_URL) { webhook = "queued"; ctx.waitUntil(fireWebhook(env, r.id, "SYSTEM", "manual_refresh")); }
    else await env.DB.prepare("UPDATE bot_instructions SET webhook_status=? WHERE id=?").bind("not_configured", r.id).run();
    return json({ ok: true, id: r.id, status: "pending", webhook });
  }
  if (p === "/api/refresh" && m === "GET") {
    const r = await env.DB.prepare("SELECT id,status,result,created_at,done_at,webhook_status FROM bot_instructions WHERE todo_id='SYSTEM' AND kind='bot' ORDER BY id DESC LIMIT 1").first();
    return json({ server_time: now(), last: r || null });
  }

  // ---- 新聞 v2：GET /api/news?view=daily（每日精選 10 篇）、view=liked／saved=1／all；POST /api/news（bot）；回饋；候選池 ----
  if (p === "/api/news/pool" && m === "GET") {
    const ts = now(); const d = await newsDaily(env, ts, { dry: true });
    const prefs = d.M.prefs; const top = o => Object.entries(o).sort((a, b) => b[1] - a[1]);
    return json({ server_time: ts, pool: d.pool, prefs: { author: prefs.author, topic: prefs.topic, top_topics: top(prefs.topic).slice(0, 10), bottom_topics: top(prefs.topic).slice(-10) } });
  }
  if (p === "/api/news/embed" && m === "POST") { if (actor !== "bot") return json({ error: "僅限 bot token" }, 403); return json(await embedMissing(env, null)); }
  if (p === "/api/news" && m === "GET") {
    const ts = now();
    const view = String(q.get("view") || "").trim();
    if (view === "daily") {
      const d = await newsDaily(env, ts);
      return json({ server_time: ts, view: "daily", count: d.items.length, items: d.items, pool: d.pool, formula: NEWS_FORMULA });
    }
    const M = await newsModel(env, ts);
    const saved = q.get("saved") === "1" || q.get("filter") === "saved" || view === "saved";
    const liked = view === "liked";
    const source = String(q.get("source") || "").trim();
    const topic = String(q.get("topic") || "").trim();
    const includeHidden = q.get("include_hidden") === "1" || view === "hidden";
    const limit = Math.min(Math.max(parseInt(q.get("limit") || "80", 10) || 80, 1), 200);
    const wh = [], bd = [];
    if (view === "hidden") wh.push("hidden=1"); else if (!includeHidden) wh.push("hidden=0");
    if (saved) wh.push("saved=1");
    if (liked) wh.push("liked=1");
    if (source) { wh.push("source=?"); bd.push(source); }
    if (topic) { wh.push("(topic=? OR topic LIKE ? OR topic LIKE ? OR topic LIKE ?)"); bd.push(topic, topic + ",%", "%," + topic, "%," + topic + ",%"); }
    const where = wh.length ? " WHERE " + wh.join(" AND ") : "";
    const { results } = await env.DB.prepare("SELECT * FROM news" + where).bind(...bd).all();
    const items = (results || []).map(r => newsOut(r, M, ts)).sort((a, b) => b.score - a.score || String(b.published_at).localeCompare(String(a.published_at))).slice(0, limit);
    const { results: srcs } = await env.DB.prepare("SELECT source, COUNT(*) AS n FROM news WHERE hidden=0 GROUP BY source ORDER BY n DESC").all();
    const { results: trows } = await env.DB.prepare("SELECT topic FROM news WHERE hidden=0 AND topic!=''").all();
    const topicCount = {};
    for (const r of trows || []) for (const t of topicsOf(r.topic)) topicCount[t] = (topicCount[t] || 0) + 1;
    const topics = Object.entries(topicCount).sort((a, b) => b[1] - a[1]).map(([name, n]) => ({ name, n }));
    return json({ server_time: ts, view: view || "all", count: items.length, items, sources: srcs || [], topics, formula: NEWS_FORMULA });
  }
  if (p === "/api/news" && m === "POST") {
    if (actor !== "bot") return json({ error: "僅限 bot token" }, 403);
    const body = await readJson(req); if (!body) return json({ error: "JSON 錯誤" }, 400);
    const list = Array.isArray(body) ? body : (Array.isArray(body.items) ? body.items : [body]);
    if (list.length > 200) return json({ error: "一次最多 200 筆" }, 400);
    const ts = now(), res = { created: [], updated: [], unchanged: [], errors: [] }, toEmb = [];
    const F = ["source", "author", "title", "summary", "url", "image", "topic", "media", "lang", "metrics", "body"];
    const sql = "INSERT INTO news (ext_key,source,author,title,summary,url,image,topic,published_at,fetched_at,updated_at,score,liked,saved,hidden,media,lang,metrics,body) VALUES (?,?,?,?,?,?,?,?,?,?,?,0,0,0,0,?,?,?,?) ON CONFLICT(ext_key) DO UPDATE SET source=excluded.source, author=excluded.author, title=excluded.title, summary=excluded.summary, url=excluded.url, image=excluded.image, topic=excluded.topic, published_at=CASE WHEN excluded.published_at!='' THEN excluded.published_at ELSE news.published_at END, fetched_at=excluded.fetched_at, updated_at=excluded.updated_at, media=excluded.media, lang=excluded.lang, metrics=excluded.metrics, body=excluded.body RETURNING id";
    for (const b of list) {
      const n = newsNorm(b); if (n.error) { res.errors.push({ ext_key: b && b.ext_key, error: n.error }); continue; }
      const cur = await env.DB.prepare("SELECT id,source,author,title,summary,url,image,topic,published_at,media,lang,metrics,body,emb FROM news WHERE ext_key=?").bind(n.ext_key).first();
      const same = cur && F.every(f => String(cur[f] || "") === String(n[f] || "")) && (!n.published_at || String(cur.published_at || "") === n.published_at);
      if (same) { res.unchanged.push(n.ext_key); if (!cur.emb) toEmb.push(cur.id); continue; }
      const r = await env.DB.prepare(sql).bind(n.ext_key, n.source, n.author, n.title, n.summary, n.url, n.image, n.topic, n.published_at, ts, ts, n.media, n.lang, n.metrics, n.body).first();
      (cur ? res.updated : res.created).push(n.ext_key);
      const textChanged = !cur || ["title", "summary", "body", "topic"].some(f => String(cur[f] || "") !== String(n[f] || ""));
      if (r && r.id && (textChanged || !cur.emb)) toEmb.push(r.id);
    }
    if (toEmb.length) Object.assign(res, await embedMissing(env, toEmb.slice(0, 200)));
    return json(res, res.errors.length && !res.created.length && !res.updated.length && !res.unchanged.length ? 400 : 200);
  }
  const nfm = p.match(/^\/api\/news\/(\d+)\/feedback$/);
  if (nfm && m === "POST") {
    const body = (await readJson(req)) || {};
    const action = String(body.action || "").trim();
    if (!NEWS_ACTIONS.has(action)) return json({ error: "action 必須是 like／unlike／save／unsave／hide／unhide／open" }, 400);
    const cur = await env.DB.prepare("SELECT * FROM news WHERE id=?").bind(nfm[1]).first();
    if (!cur) return json({ error: "找不到" }, 404);
    const ts = now();
    let delta = 0, liked = cur.liked ? 1 : 0, saved = cur.saved ? 1 : 0, hidden = cur.hidden ? 1 : 0, opened = cur.opened ? 1 : 0;
    if (action === "like") { if (!liked) { liked = 1; delta = NEWS_DELTA.like; } }
    else if (action === "unlike") { if (liked) { liked = 0; delta = NEWS_DELTA.unlike; } }
    else if (action === "save") { if (!saved) { saved = 1; delta = NEWS_DELTA.save; } }
    else if (action === "unsave") { if (saved) { saved = 0; delta = NEWS_DELTA.unsave; } }
    else if (action === "hide") { if (!hidden) { hidden = 1; delta = NEWS_DELTA.hide; } }
    else if (action === "unhide") { if (hidden) { hidden = 0; delta = NEWS_DELTA.unhide; } }
    else if (action === "open") { if (!opened) { opened = 1; delta = NEWS_DELTA.open; } }
    if (liked !== (cur.liked ? 1 : 0) || saved !== (cur.saved ? 1 : 0) || hidden !== (cur.hidden ? 1 : 0) || opened !== (cur.opened ? 1 : 0)) {
      const fb = liked || saved || hidden || opened ? ts : "";
      // open 只是點開看，不動 updated_at（避免整頁重新整理）
      if (action === "open") await env.DB.prepare("UPDATE news SET opened=1,feedback_at=CASE WHEN feedback_at='' THEN ? ELSE feedback_at END WHERE id=?").bind(ts, cur.id).run();
      else await env.DB.prepare("UPDATE news SET liked=?,saved=?,hidden=?,feedback_at=?,updated_at=? WHERE id=?").bind(liked, saved, hidden, fb, ts, cur.id).run();
      if (delta) await bumpPrefs(env, cur, delta, ts);
    }
    const row = await env.DB.prepare("SELECT * FROM news WHERE id=?").bind(cur.id).first();
    const out = { ok: true, action, item: newsOut(row, null, ts) };
    if (body.refill) { const d = await newsDaily(env, ts); out.daily = { items: d.items, pool: d.pool }; }
    return json(out);
  }
  if (p === "/api/webhook_errors" && m === "GET") { const { results } = await env.DB.prepare("SELECT * FROM webhook_errors ORDER BY id DESC LIMIT 100").all(); return json({ count: results.length, errors: results }); }
  return json({ error: "找不到 API" }, 404);
}
async function asset(env, path) {
  const a = await env.DB.prepare("SELECT body,content_type,b64 FROM assets WHERE path=?").bind(path).first(); if (!a) return null;
  const body = a.b64 ? Uint8Array.from(atob(a.body), c => c.charCodeAt(0)) : a.body;
  return new Response(body, { headers: { "content-type": a.content_type, ...SEC, "cache-control": PUBLIC.includes(path) ? "public, max-age=86400" : "no-store" } });
}
return {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname.slice(1);
    try {
      if (path === "login" && req.method === "GET") return html(LOGIN_PAGE());
      if (path === "login" && req.method === "POST") {
        const f = await req.formData().catch(() => null); const pw = f ? String(f.get("password") || "") : "";
        if (pw && safeEq(await sha256hex(pw), env.PANEL_PASS_SHA256)) return new Response(null, { status: 303, headers: { ...SEC, location: "/", "set-cookie": SESS_COOKIE(await makeSession(env)) } });
        console.log(JSON.stringify({ evt: "login_fail", ip: req.headers.get("cf-connecting-ip") }));
        await new Promise(r => setTimeout(r, 1200)); return html(LOGIN_PAGE("密碼錯誤"), 401);
      }
      if (path === "auth/google" && req.method === "GET") return await googleStart(url, env);
      if (path === "auth/callback" && req.method === "GET") return await googleCallback(req, url, env);
      if (path === "logout") return new Response(null, { status: 303, headers: { ...SEC, location: "/login", "set-cookie": "bt_sess=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0" } });
      if (PUBLIC.includes(path) && req.method === "GET") return (await asset(env, path)) || new Response("", { status: 404 });
      const who = await whoAmI(req, env), actor = who && who.actor;
      if (path.startsWith("api/")) { if (!actor) return json({ error: "未登入" }, 401); return await api(req, env, url, who, ctx); }
      if (!actor) return new Response(null, { status: 302, headers: { ...SEC, location: "/login" } });
      if (path === "" || path === "index.html") return (await asset(env, "index.html")) || html("<p>前端尚未上傳</p>", 503);
      return html("找不到", 404);
    } catch (e) { console.error(JSON.stringify({ evt: "error", msg: String(e && e.stack || e) })); return json({ error: "伺服器錯誤" }, 500); }
  }
};
}
export default build();
