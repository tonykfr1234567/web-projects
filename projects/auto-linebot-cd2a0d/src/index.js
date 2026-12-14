// LINE Official Account game-solving chatbot (Gemini multimodal) on Cloudflare Workers + Durable Objects.
import { DurableObject } from "cloudflare:workers";
import SYSTEM_PROMPT from "../system_prompt.md"; // Tony's system prompt, verbatim (text rule in wrangler.toml)

// Model fallback chains: Neon + low by default (fast response, stays within LINE free replyToken window);
// escalate to Carbon + high for complex inputs or multi-turn follow-ups.
const MODELS_DEFAULT = [
  { name: "gemini-4-hydrogen", thinkingLevel: "low", tries: 3, timeoutMs: 45_000 },
  { name: "gemini-4-neon", thinkingLevel: "low", tries: 2, timeoutMs: 45_000 },
  { name: "gemini-4-neon", thinkingLevel: "medium", tries: 2, timeoutMs: 55_000 },
  { name: "gemini-4-carbon", thinkingLevel: "low", tries: 2, timeoutMs: 55_000 },
];
const MODELS_COMPLEX = [
  { name: "gemini-4-hydrogen", thinkingLevel: "medium", tries: 3, timeoutMs: 60_000 },
  { name: "gemini-4-carbon", thinkingLevel: "medium", tries: 2, timeoutMs: 90_000 },
  { name: "gemini-4-carbon", thinkingLevel: "high", tries: 2, timeoutMs: 120_000 },
  { name: "gemini-4-neon", thinkingLevel: "medium", tries: 2, timeoutMs: 60_000 },
];
const HISTORY_MESSAGES = 20; // ~10 turns
const MAX_IMAGES_KEPT = 4;
const MAX_IMAGE_BYTES_TO_GEMINI = 15 * 1024 * 1024;
const LINE_TEXT_LIMIT = 4800; // LINE hard limit is 5000 chars / message
const CHUNK = 1024 * 1024;

const HELP_TEXT = `我是「ROBOT SHOW｜活動破關＆防詐小幫手」🛡️
• 有獎徵答：傳題目文字／截圖 → 秒給答案與依據
• 政府活動：問各縣市活動或傳海報 → 拆解攻略與防雷
• 防詐查詢：傳可疑簡訊／網址／截圖 → 高強度防詐鑑識
• 生活工具：/查天氣、/一週天氣、/熱門新聞
• 提醒與行程：/提醒與行程、提醒 <內容>、行程 <內容>
• 群組中請標註 @ROBOT SHOW 呼叫我（支援先傳圖再標註或先標註再傳圖）
系統指令：/reset 清除記憶｜/model 查看模型｜/help 說明`;

const NO_SEARCH_NOTE = "\n\n（系統註記：目前連網搜尋（Google Search）無法使用。請依你既有知識作答，並在回答中（若模式要求第一行直給答案／風險判定，則放在其下一行）明確標示「⚠️ 本次未能即時連網查證」；對活動日期、獎項、法規條文、官方網址／LINE ID 等時效性資訊，要說明需自行向官方管道核實，絕對不要編造。回答最後仍須依規定附上 [QUICK_REPLY] 選項。）";
const nowNote = () => `\n\n（系統註記：現在台北時間 ${new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", dateStyle: "full", timeStyle: "short" }).format(new Date())}。）`;
let searchDownUntil = 0; // in-memory circuit breaker for "Google Search grounding quota unavailable"

// ---------------------------------------------------------------- Worker entry
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/") return new Response("LINE game-solver bot: ok");
    if (request.method !== "POST" || url.pathname !== "/webhook") return new Response("Not found", { status: 404 });

    const body = await request.text();
    if (!(await verifySignature(env.LINE_CHANNEL_SECRET, body, request.headers.get("x-line-signature")))) {
      return new Response("Invalid signature", { status: 401 });
    }
    let payload;
    try { payload = JSON.parse(body); } catch { return new Response("Bad JSON", { status: 400 }); }

    const byChat = new Map();
    for (const ev of payload.events || []) {
      if (ev.type !== "message" && ev.type !== "follow") continue;
      const s = ev.source || {};
      const key = s.groupId || s.roomId || s.userId;
      if (!key) continue;
      if (!byChat.has(key)) byChat.set(key, []);
      byChat.get(key).push(ev);
    }
    await Promise.all([...byChat].map(([key, events]) => env.CHAT.get(env.CHAT.idFromName(key)).enqueue(key, events)));
    return new Response("OK");
  },
};

async function verifySignature(secret, body, signature) {
  if (!secret || !signature) return false;
  let sig;
  try { sig = Uint8Array.from(atob(signature), (c) => c.charCodeAt(0)); } catch { return false; }
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  return crypto.subtle.verify("HMAC", key, sig, new TextEncoder().encode(body)); // constant-time
}

// ---------------------------------------------------------------- Durable Object (one per chat)
export class Chat extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    ctx.blockConcurrencyWhile(async () => {
      this.sql.exec(`CREATE TABLE IF NOT EXISTS jobs (id INTEGER PRIMARY KEY AUTOINCREMENT, event TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS seen (eid TEXT PRIMARY KEY, ts INTEGER);
        CREATE TABLE IF NOT EXISTS msgs (id INTEGER PRIMARY KEY AUTOINCREMENT, role TEXT NOT NULL, text TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS imgs (msg_id INTEGER NOT NULL, mime TEXT NOT NULL, idx INTEGER NOT NULL, part INTEGER NOT NULL, data BLOB NOT NULL);
        CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
        CREATE TABLE IF NOT EXISTS notes (id INTEGER PRIMARY KEY AUTOINCREMENT, kind TEXT NOT NULL, content TEXT NOT NULL, created_at INTEGER NOT NULL);`);
    });
  }

  async enqueue(chatKey, events) {
    this.sql.exec("INSERT OR REPLACE INTO meta VALUES ('chatKey', ?)", chatKey);
    this.sql.exec("DELETE FROM seen WHERE ts < ?", Date.now() - 24 * 3600 * 1000);
    for (const ev of events) {
      const eid = ev.webhookEventId;
      if (eid) {
        if (this.sql.exec("SELECT 1 FROM seen WHERE eid = ?", eid).toArray().length) continue;
        this.sql.exec("INSERT INTO seen VALUES (?, ?)", eid, Date.now());
      }
      this.sql.exec("INSERT INTO jobs (event) VALUES (?)", JSON.stringify(ev));
    }
    if ((await this.ctx.storage.getAlarm()) == null) await this.ctx.storage.setAlarm(Date.now());
  }

  async alarm() {
    try {
      for (;;) {
        let row = this.sql.exec("SELECT id, event FROM jobs ORDER BY id LIMIT 1").toArray()[0];
        if (!row) break;
        let first = JSON.parse(row.event);
        // 收到圖片時稍等 2 秒，把同批多張圖與緊接著貼上的超連結／文字說明合併一起給 AI 處理
        const isFirstImg = first.type === "message" && first.message.type === "image";
        const firstUser = first.source && first.source.userId;
        if (isFirstImg) await new Promise((r) => setTimeout(r, 2000));
        const group = [first];
        const ids = [row.id];
        if (isFirstImg) {
          for (const r of this.sql.exec("SELECT id, event FROM jobs WHERE id > ? ORDER BY id", row.id).toArray()) {
            const e = JSON.parse(r.event);
            const sameUser = !firstUser || (e.source && e.source.userId === firstUser);
            if (e.type === "message" && sameUser && (e.message.type === "image" || e.message.type === "text")) {
              group.push(e);
              ids.push(r.id);
            } else break;
          }
        }
        for (const id of ids) this.sql.exec("DELETE FROM jobs WHERE id = ?", id); // at-most-once; never loop on a poison event
        try { await this.handle(group); } catch (err) { console.error("handle failed", err && err.stack || String(err)); }
      }
    } catch (err) {
      console.error("alarm failed", err && err.stack || String(err));
    }
  }

  // ---- one event (or merged images + text/URLs)
  async handle(events) {
    const last = events[events.length - 1];
    const chatKey = this.sql.exec("SELECT v FROM meta WHERE k='chatKey'").one().v;
    const line = new Line(this.env, chatKey, last.replyToken);

    if (last.type === "follow") return line.send([HELP_TEXT]);
    const isGroup = !line.isUser;
    const imgEvents = events.filter((e) => e.type === "message" && e.message.type === "image");
    const textEvents = events.filter((e) => e.type === "message" && e.message.type === "text");
    const m = last.message;

    if (imgEvents.length > 0) {
      // 圖片（可能合併了緊接著傳來的超連結／文字說明）
      const extraTexts = textEvents.map((e) => parseBotTrigger(e.message).text).filter(Boolean);
      const anyTextTriggered = textEvents.some((e) => parseBotTrigger(e.message).triggered);
      const mergedNote = extraTexts.length ? `\n\n附帶文字／超連結：\n${extraTexts.join("\n")}` : "";

      if (isGroup) {
        const awaitUntil = Number(this.getMeta("awaitImgUntil") || 0);
        const images = [];
        for (const e of imgEvents) {
          const img = await line.downloadImage(e.message);
          if (img) images.push(img);
        }
        if (!images.length) return;
        const n = images.length;
        if (Date.now() <= awaitUntil || anyTextTriggered) {
          this.setMeta("awaitImgUntil", "0");
          this.setMeta("lastGroupImgAt", "0");
          // 圖片收到後額外保留 25 秒寬限期，若對方稍後補貼超連結可立刻接住補充鑑識
          this.setMeta("followUpUntil", String(Date.now() + 25_000));
          this.addMessage("user", `（使用者在群組標註 @ROBOT SHOW 後傳來 ${n} 張圖片${extraTexts.length ? "及附帶文字／超連結" : ""}。請依系統指示自動判斷模式（徵答題／活動海報／可疑訊息與網址）並完整處理；若有超連結務必一併做網域與防詐鑑識。）${mergedNote}`, images);
        } else {
          // 靜默暫存群組圖片（及同批超連結），待 5 分鐘內有人補一句 @ROBOT SHOW 時自動接手解析
          this.addMessage("user", `（群組傳來 ${n} 張圖片，暫存待 @ROBOT SHOW 呼叫時解析。）${mergedNote}`, images);
          this.setMeta("lastGroupImgAt", String(Date.now()));
          return;
        }
      } else {
        if (line.isUser) line.loading();
        const images = [];
        for (const e of imgEvents) {
          const img = await line.downloadImage(e.message);
          if (img) images.push(img);
        }
        if (!images.length) return line.send(["圖片下載失敗了，可以再傳一次嗎？🙏"]);
        const n = images.length;
        this.addMessage("user", `（使用者傳來 ${n} 張圖片${extraTexts.length ? "及附帶文字／超連結" : "，沒有附文字"}。請依系統指示自動判斷模式（徵答題／活動海報／可疑訊息與網址）並處理；資訊足夠就直接完整解答。）${mergedNote}`, images);
      }
    } else if (m.type === "text") {
      const trig = parseBotTrigger(m);
      const rawText = (m.text || "").trim();
      const hasUrl = containsUrl(rawText);
      const inAwait = Date.now() <= Number(this.getMeta("awaitImgUntil") || 0);
      const inFollowUp = Date.now() <= Number(this.getMeta("followUpUntil") || 0);

      if (isGroup && !trig.triggered) {
        if (inAwait) {
          // 剛標註 @ROBOT SHOW 後 3 分鐘內直接貼來的超連結／可疑訊息／問題，直接接手
          this.setMeta("awaitImgUntil", "0");
          this.setMeta("followUpUntil", String(Date.now() + 25_000));
        } else if (inFollowUp && hasUrl) {
          // 剛傳完截圖後 25 秒內補貼的超連結，自動接手補充防詐鑑識
          this.setMeta("followUpUntil", "0");
        } else if (hasUrl) {
          // 平常群組貼出的超連結先靜默暫存 5 分鐘，待有人補一句 @ROBOT SHOW 時一起鑑識
          this.addMessage("user", `（群組貼出超連結／訊息，暫存待 @ROBOT SHOW 呼叫時解析：${rawText}）`, []);
          this.setMeta("lastGroupImgAt", String(Date.now()));
          return;
        } else {
          return; // 群組一般閒聊靜默不打擾
        }
      }

      const t = trig.text;
      const cmd = t.toLowerCase();
      if (cmd === "/reset") { this.reset(); return line.send(["已清除我們的對話與圖片記憶 ✅"]); }
      if (cmd === "/help" || cmd === "help" || cmd === "/start") return line.send([HELP_TEXT]);
      if (cmd === "/model") {
        const r = this.sql.exec("SELECT v FROM meta WHERE k='lastModel'").toArray()[0];
        return line.send([r ? `最近一次回答使用的模型：${r.v}` : "還沒有回答過任何問題。"]);
      }

      // ---- 底部選單 & 一對一／群組快捷功能 ----
      const quickHandled = await this.handleShortcut(t, cmd, line);
      if (quickHandled === true) return;
      const promptOverride = typeof quickHandled === "string" ? quickHandled : null;

      if (isGroup && !t) {
        const lastImgAt = Number(this.getMeta("lastGroupImgAt") || 0);
        if (lastImgAt && Date.now() - lastImgAt <= 5 * 60_000) {
          this.setMeta("lastGroupImgAt", "0");
          this.addMessage("user", "（使用者標註 @ROBOT SHOW 解析剛才傳到群組的圖片或超連結。請依系統指示自動判斷模式並完整解答，若有網址務必逐項拆解網域與防詐風險。）", []);
        } else {
          this.setMeta("awaitImgUntil", String(Date.now() + 3 * 60_000));
          return line.send(["收到！請在 3 分鐘內直接傳題目截圖、海報、可疑訊息或超連結，或直接輸入「@ROBOT SHOW 你的問題」👍"]);
        }
      } else {
        if (isGroup) {
          this.setMeta("lastGroupImgAt", "0");
          if (trig.triggered) this.setMeta("awaitImgUntil", "0");
        }
        if (line.isUser) line.loading();
        const userPayload = promptOverride || (inFollowUp && hasUrl && isGroup && !trig.triggered
          ? `（使用者剛才傳完截圖後緊接著補貼以下超連結，請直接針對此網址做完整防詐與網域結構鑑識，勿只重複前面內容）：\n${t}`
          : t);
        this.addMessage("user", userPayload, []);
      }
    } else if (m.type === "sticker") {
      if (isGroup) return;
      return line.send(["收到貼圖～ 👍 有徵答題目、活動海報或可疑訊息，直接傳截圖或文字給我就可以了。"]);
    } else {
      if (isGroup) return;
      return line.send(["目前我只能處理文字和圖片喔 🙏 請用截圖（圖片）或文字傳給我。"]);
    }

    const iv = line.isUser ? setInterval(() => line.loading(), 50_000) : null;
    let result;
    try { result = await this.askGemini(); } finally { if (iv) clearInterval(iv); }
    if (!result) return line.send(["抱歉，AI 現在太忙線或暫時連不上，請過一分鐘再傳一次 🙏（你傳的內容我還記得）"]);
    if (result.spendingCap) return line.send(["⚠️ 本月 AI 使用額度已達安全上限（已自動停止計費保護），請通知管理員確認 AI Studio 額度設定或等待下月重置。"]);
    this.addMessage("model", result.text, []);
    this.sql.exec("INSERT OR REPLACE INTO meta VALUES ('lastModel', ?)", result.modelLabel || result.model);
    const { body, options } = parseQuickReply(result.text);
    let out = cleanForLine(body);
    if (result.sources && result.sources.length) {
      out += "\n\n🔗 參考來源\n" + result.sources.slice(0, 5).map((x) => `• ${x.title || "來源"}\n${x.uri}`).join("\n");
    }
    await line.send(splitText(out), options);
  }

  reset() {
    this.sql.exec("DELETE FROM msgs; DELETE FROM imgs;");
    this.setMeta("lastGroupImgAt", "0");
    this.setMeta("awaitImgUntil", "0");
    this.setMeta("followUpUntil", "0");
  }

  getMeta(k) {
    const r = this.sql.exec("SELECT v FROM meta WHERE k = ?", k).toArray()[0];
    return r ? r.v : null;
  }

  setMeta(k, v) {
    this.sql.exec("INSERT OR REPLACE INTO meta VALUES (?, ?)", k, String(v));
  }

  formatNotes() {
    const reminders = this.sql.exec("SELECT id, content FROM notes WHERE kind = 'reminder' ORDER BY id").toArray();
    const schedules = this.sql.exec("SELECT id, content FROM notes WHERE kind = 'schedule' ORDER BY id").toArray();
    const lines = ["📋 提醒與家庭行程清單"];
    lines.push("\n⏰ 提醒事項");
    if (reminders.length) reminders.forEach((r, i) => lines.push(`${i + 1}. [#${r.id}] ${r.content}`));
    else lines.push("（目前沒有提醒）");
    lines.push("\n📅 家庭行程");
    if (schedules.length) schedules.forEach((s, i) => lines.push(`${i + 1}. [#${s.id}] ${s.content}`));
    else lines.push("（目前沒有行程）");
    lines.push("\n💡 操作方式：\n• 新增提醒：輸入「提醒 明天09:00繳費」\n• 新增行程：輸入「行程 週六14:00親子活動」\n• 刪除項目：輸入「刪除 #編號」（例如：刪除 #1）");
    return lines.join("\n");
  }

  async handleShortcut(t, cmd, line) {
    // 1. 有獎徵答入口
    if (cmd === "/有獎徵答" || t === "有獎徵答") {
      await line.send(
        ["🎯 有獎徵答極速破關模式已就緒！\n\n請直接把「題目文字」或「題目截圖」傳給我，我會立刻透過連網查證，第一行直接給你正確答案，並附上官方依據與陷阱解析！"],
        ["桃園近期有獎徵答", "雙北近期有獎徵答", "/help"]
      );
      return true;
    }
    // 2. 防詐查詢入口
    if (cmd === "/防詐查詢" || t === "防詐查詢") {
      await line.send(
        ["🛡️ 防詐高強度鑑識模式已就緒！\n\n千萬先別點可疑連結！請直接把「可疑簡訊內容、網址、LINE ID 或截圖」傳給我，我會即時比對官方管道並拆解詐騙破綻與自保步驟。"],
        ["台灣最新詐騙手法", "辨識假監理站罰單", "165 反詐查證管道"]
      );
      return true;
    }
    // 3. 政府活動快捷查詢
    if (cmd === "/政府活動" || t === "政府活動") {
      return "（快捷功能：政府活動攻略）請透過 Google Search 查證目前（以台北今天日期為準）台灣各縣市政府（優先整理桃園市、台北市、新北市）正在進行中的熱門官方 APP 活動、市民卡集章、有獎徵答或抽獎活動，列出 3～5 個最值得參加的活動摘要（含期間與重點獎項），最後附上 [QUICK_REPLY] 選項讓使用者選擇想深入了解哪一縣市或活動。";
    }
    // 4. 查天氣／一週天氣快捷查詢
    if (cmd === "/查天氣" || cmd === "/天氣" || t === "查天氣") {
      return "（快捷功能：今日天氣查詢）請透過 Google Search 查證今天台灣最新天氣預報（重點列出桃園市、台北市、新北市、台中市、高雄市今日氣溫、降雨機率與穿著攜傘建議），排版簡潔好讀，最後附上 [QUICK_REPLY] 選項（如 /一週天氣、查其他縣市）。";
    }
    if (cmd === "/一週天氣" || t === "一週天氣") {
      return "（快捷功能：一週天氣查詢）請透過 Google Search 查證台灣（以桃園市與大台北地區為主，並簡述中南部）未來一週（7 天）每日天氣預報、高低溫、降雨機率與天氣變化提醒，條列清楚好讀，最後附上 [QUICK_REPLY] 選項（如 /查天氣、台中一週天氣、高雄一週天氣）。";
    }
    // 5. 熱門新聞快捷查詢
    if (cmd === "/熱門新聞" || t === "熱門新聞") {
      return "（快捷功能：今日台灣熱門新聞）請透過 Google Search 查證今天台灣最新的 5 則焦點新聞（涵蓋生活民生、交通政策、科技財經或重要防詐宣導），每則用 1～2 句精簡摘要重點，最後附上 [QUICK_REPLY] 選項（如看科技財經新聞、看生活消費新聞、看最新防詐新聞）。";
    }
    // 6. 提醒與家庭行程（SQLite 即時儲存）
    if (cmd === "/提醒與行程" || cmd === "/提醒" || cmd === "/家庭行程" || t === "提醒與行程" || t === "提醒" || t === "家庭行程") {
      await line.send([this.formatNotes()], ["新增提醒範例", "新增行程範例", "/清空提醒", "/清空行程"]);
      return true;
    }
    if (t === "新增提醒範例") {
      await line.send(["請直接輸入：\n提醒 明天早上9點繳水電費\n（輸入後就會自動存進清單！）"]);
      return true;
    }
    if (t === "新增行程範例") {
      await line.send(["請直接輸入：\n行程 週六下午2點全家出遊\n（輸入後就會自動存進清單！）"]);
      return true;
    }
    const addRem = t.match(/^(?:\/新增提醒|\/提醒|新增提醒|提醒)(?:\s*[:：]\s*|\s+)(.+)$/);
    if (addRem) {
      this.sql.exec("INSERT INTO notes (kind, content, created_at) VALUES ('reminder', ?, ?)", addRem[1].trim(), Date.now());
      await line.send([`✅ 已新增提醒：「${addRem[1].trim()}」\n\n` + this.formatNotes()], ["/提醒與行程", "/清空提醒"]);
      return true;
    }
    const addSch = t.match(/^(?:\/新增行程|\/家庭行程|新增家庭行程|新增行程|家庭行程|行程)(?:\s*[:：]\s*|\s+)(.+)$/);
    if (addSch) {
      this.sql.exec("INSERT INTO notes (kind, content, created_at) VALUES ('schedule', ?, ?)", addSch[1].trim(), Date.now());
      await line.send([`✅ 已新增家庭行程：「${addSch[1].trim()}」\n\n` + this.formatNotes()], ["/提醒與行程", "/清空行程"]);
      return true;
    }
    const delOne = t.match(/^(?:\/刪除|刪除)\s*#?(\d+)$/);
    if (delOne) {
      const nid = Number(delOne[1]);
      this.sql.exec("DELETE FROM notes WHERE id = ?", nid);
      await line.send([`🗑️ 已刪除項目 #${nid}\n\n` + this.formatNotes()], ["/提醒與行程"]);
      return true;
    }
    if (cmd === "/清空提醒" || t === "清空提醒") {
      this.sql.exec("DELETE FROM notes WHERE kind = 'reminder'");
      await line.send(["🧹 已清空所有提醒事項。\n\n" + this.formatNotes()], ["/提醒與行程"]);
      return true;
    }
    if (cmd === "/清空行程" || t === "清空行程") {
      this.sql.exec("DELETE FROM notes WHERE kind = 'schedule'");
      await line.send(["🧹 已清空所有家庭行程。\n\n" + this.formatNotes()], ["/提醒與行程"]);
      return true;
    }
    return false;
  }

  addMessage(role, text, images) {
    const id = this.sql.exec("INSERT INTO msgs (role, text) VALUES (?, ?) RETURNING id", role, text).one().id;
    images.forEach((img, idx) => {
      for (let p = 0, off = 0; off < img.bytes.length; p++, off += CHUNK) {
        this.sql.exec("INSERT INTO imgs VALUES (?, ?, ?, ?, ?)", id, img.mime, idx, p, img.bytes.slice(off, off + CHUNK));
      }
    });
    // prune: keep last N messages, last K images
    this.sql.exec("DELETE FROM msgs WHERE id <= (SELECT COALESCE(MAX(id),0) FROM msgs) - ? ", HISTORY_MESSAGES * 3); // hard cap safety
    const keep = this.sql.exec("SELECT id FROM msgs ORDER BY id DESC LIMIT ?", HISTORY_MESSAGES).toArray().map((r) => r.id);
    if (keep.length) this.sql.exec(`DELETE FROM msgs WHERE id < ?`, keep[keep.length - 1]);
    const imgMsgs = this.sql.exec("SELECT DISTINCT msg_id FROM imgs ORDER BY msg_id DESC").toArray().map((r) => r.msg_id);
    // count images (not messages) from newest
    let count = 0;
    for (const mid of imgMsgs) {
      const n = this.sql.exec("SELECT COUNT(DISTINCT idx) c FROM imgs WHERE msg_id = ?", mid).one().c;
      if (count >= MAX_IMAGES_KEPT) this.sql.exec("DELETE FROM imgs WHERE msg_id = ?", mid);
      count += n;
    }
    this.sql.exec("DELETE FROM imgs WHERE msg_id NOT IN (SELECT id FROM msgs)");
  }

  buildContents() {
    const msgs = this.sql.exec("SELECT id, role, text FROM msgs ORDER BY id").toArray();
    let budget = MAX_IMAGE_BYTES_TO_GEMINI;
    const contents = [];
    // newest first so the budget favours recent images
    for (let i = msgs.length - 1; i >= 0; i--) {
      const mm = msgs[i];
      const parts = [];
      const rows = this.sql.exec("SELECT mime, idx, part, data FROM imgs WHERE msg_id = ? ORDER BY idx, part", mm.id).toArray();
      const byIdx = new Map();
      for (const r of rows) { if (!byIdx.has(r.idx)) byIdx.set(r.idx, { mime: r.mime, chunks: [] }); byIdx.get(r.idx).chunks.push(new Uint8Array(r.data)); }
      let dropped = false;
      for (const [, im] of byIdx) {
        const size = im.chunks.reduce((a, c) => a + c.length, 0);
        if (size > budget) { dropped = true; continue; }
        budget -= size;
        const all = new Uint8Array(size);
        let o = 0; for (const c of im.chunks) { all.set(c, o); o += c.length; }
        parts.push({ inlineData: { mimeType: im.mime, data: b64(all) } });
      }
      let text = mm.text;
      if (mm.role === "user" && text.startsWith("（使用者傳來") && !byIdx.size) text = "（使用者先前傳了圖片，但那些圖片已不在記憶中。）";
      else if (dropped) text += "\n（部分圖片因過大而未附上。）";
      parts.push({ text });
      contents.unshift({ role: mm.role, parts });
    }
    while (contents.length && contents[0].role !== "user") contents.shift();
    return contents;
  }

  chooseModelChain(contents) {
    const lastUser = [...contents].reverse().find((c) => c.role === "user");
    const lastText = ((lastUser && lastUser.parts) || []).map((p) => p.text || "").join(" ");
    const lastImages = ((lastUser && lastUser.parts) || []).filter((p) => p.inlineData).length;
    const retryCue = /(不對|錯了|確定嗎|再仔細|重算|再查|深度分析|詳細拆解|carbon|最強模型)/i.test(lastText);

    if (retryCue) return { chain: MODELS_COMPLEX, reason: "要求深度重核" };
    if (lastImages >= 2) return { chain: MODELS_COMPLEX, reason: `多圖輸入 (${lastImages} 張)` };
    if (lastText.length >= 350) return { chain: MODELS_COMPLEX, reason: "長文複雜問題" };
    return { chain: MODELS_DEFAULT, reason: "" };
  }

  async askGemini() {
    const contents = this.buildContents();
    if (!contents.length) return null;
    const { chain, reason } = this.chooseModelChain(contents);
    for (const { name, thinkingLevel, tries, timeoutMs } of chain) {
      const gen = { thinkingConfig: { thinkingLevel }, mediaResolution: "MEDIA_RESOLUTION_HIGH", maxOutputTokens: 16384 };
      let search = Date.now() >= searchDownUntil;
      for (let attempt = 0; attempt < tries; attempt++) {
        const body = {
          systemInstruction: { parts: [{ text: SYSTEM_PROMPT + nowNote() + (search ? "" : NO_SEARCH_NOTE) }] },
          contents,
          generationConfig: gen,
          ...(search ? { tools: [{ googleSearch: {} }] } : {}),
        };
        let res;
        try {
          res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${name}:generateContent`, {
            method: "POST",
            headers: { "content-type": "application/json", "x-goog-api-key": this.env.GEMINI_API_KEY },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(timeoutMs),
          });
        } catch (e) { console.warn(name, "fetch error", String(e)); await sleep(2000); continue; }
        if (res.ok) {
          const j = await res.json();
          const cand = j.candidates && j.candidates[0];
          const text = ((cand && cand.content && cand.content.parts) || []).filter((p) => p.text && !p.thought).map((p) => p.text).join("").trim();
          if (text) {
            const chunks = (cand.groundingMetadata && cand.groundingMetadata.groundingChunks) || [];
            const seen = new Set();
            const sources = chunks.map((c) => c.web).filter((w) => w && w.uri && !seen.has(w.uri) && seen.add(w.uri));
            const modelLabel = reason ? `${name} (${thinkingLevel}｜升格：${reason})` : `${name} (${thinkingLevel})`;
            return { text, model: name, modelLabel, search, sources };
          }
          console.warn(name, "empty response", cand && cand.finishReason, JSON.stringify(j.promptFeedback || {}));
          if (cand && cand.finishReason && cand.finishReason !== "STOP" && cand.finishReason !== "MAX_TOKENS") {
            return { text: "抱歉，這個內容我沒辦法處理（被模型的安全機制擋下）。可以換個方式描述或換一張圖嗎？\n---\n[QUICK_REPLY]\n- 換個方式問\n- 重新傳圖", model: name, modelLabel: `${name} (${thinkingLevel})`, search, sources: [] };
          }
          await sleep(1500); continue;
        }
        const errText = (await res.text()).slice(0, 300);
        console.warn(name, "HTTP", res.status, search ? "(search on)" : "(search off)", errText.replace(/\s+/g, " "));
        if (res.status === 429 && /monthly spending cap|spend cap/i.test(errText)) {
          return { spendingCap: true };
        }
        if (search && (res.status === 429 || res.status === 400 || res.status === 403)) {
          // Search grounding likely not available on this key's tier: degrade (honestly flagged in the prompt) and remember for 10 min.
          search = false; searchDownUntil = Date.now() + 10 * 60_000; attempt--; continue;
        }
        if (res.status === 429 || res.status === 404 || res.status === 403 || res.status === 400) break; // next model
        await sleep(2000 * (attempt + 1)); // 500/503/504: backoff + retry
      }
    }
    return null;
  }
}

// ---------------------------------------------------------------- LINE helpers
class Line {
  constructor(env, chatKey, replyToken) {
    this.env = env; this.chatKey = chatKey; this.replyToken = replyToken;
    this.api = env.LINE_API_BASE || "https://api.line.me";
    this.data = env.LINE_DATA_BASE || "https://api-data.line.me";
    this.isUser = chatKey.startsWith("U");
    this.h = { authorization: `Bearer ${env.LINE_CHANNEL_ACCESS_TOKEN}`, "content-type": "application/json" };
  }
  loading() {
    return fetch(`${this.api}/v2/bot/chat/loading/start`, { method: "POST", headers: this.h, body: JSON.stringify({ chatId: this.chatKey, loadingSeconds: 60 }) }).catch(() => {});
  }
  async downloadImage(message) {
    let res;
    if (message.contentProvider && message.contentProvider.type === "external" && message.contentProvider.originalContentUrl) {
      res = await fetch(message.contentProvider.originalContentUrl).catch(() => null);
    } else {
      res = await fetch(`${this.data}/v2/bot/message/${message.id}/content`, { headers: { authorization: this.h.authorization } }).catch(() => null);
    }
    if (!res || !res.ok) { console.warn("image download failed", res && res.status); return null; }
    const bytes = new Uint8Array(await res.arrayBuffer());
    return { bytes, mime: sniffMime(bytes) || (res.headers.get("content-type") || "image/jpeg").split(";")[0] };
  }
  async send(texts, options = []) {
    const msgs = texts.map((text) => ({ type: "text", text }));
    if (options.length) {
      msgs[msgs.length - 1].quickReply = {
        items: options.slice(0, 13).map((o) => {
          const sendText = this.isUser ? o : `@ROBOT SHOW ${o}`;
          return { type: "action", action: { type: "message", label: [...o].slice(0, 20).join(""), text: sendText.slice(0, 300) } };
        }),
      };
    }
    let rest = msgs;
    if (this.replyToken) {
      const first = msgs.slice(0, 5);
      const r = await fetch(`${this.api}/v2/bot/message/reply`, { method: "POST", headers: this.h, body: JSON.stringify({ replyToken: this.replyToken, messages: first }) }).catch(() => null);
      if (r && r.ok) rest = msgs.slice(5);
      else console.warn("reply failed, falling back to push", r && r.status, r && (await r.text()).slice(0, 200));
    }
    for (let i = 0; i < rest.length; i += 5) {
      const r = await fetch(`${this.api}/v2/bot/message/push`, { method: "POST", headers: this.h, body: JSON.stringify({ to: this.chatKey, messages: rest.slice(i, i + 5) }) }).catch(() => null);
      if (!r || !r.ok) console.error("push failed", r && r.status, r && (await r.text()).slice(0, 200));
    }
  }
}

function sniffMime(b) {
  if (b[0] === 0xff && b[1] === 0xd8) return "image/jpeg";
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif";
  if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45) return "image/webp";
  return null;
}

function b64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

function parseQuickReply(raw) {
  const i = raw.lastIndexOf("[QUICK_REPLY]");
  if (i < 0) return { body: raw.replace(/\n-{3,}\s*$/, "").trim(), options: [] };
  let body = raw.slice(0, i).replace(/\s*-{3,}\s*$/, "").trim();
  const options = [];
  for (const line of raw.slice(i + "[QUICK_REPLY]".length).split("\n")) {
    const t = line.trim();
    if (/^-{3,}$/.test(t)) break;
    const m = t.match(/^(?:[-•*]|\d+[.)])\s*(.+)$/);
    if (m) { const o = m[1].replace(/\*\*|`/g, "").trim(); if (o && !options.includes(o)) options.push(o); }
  }
  return { body, options: options.slice(0, 13) };
}

function cleanForLine(t) {
  return t
    .replace(/\*\*(.+?)\*\*/gs, "$1")
    .replace(/__(.+?)__/gs, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[*-]\s+/gm, "• ")
    .replace(/^\s*-{3,}\s*$/gm, "")
    .replace(/```[a-z]*\n?/gi, "")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitText(t) {
  const out = [];
  while (t.length > LINE_TEXT_LIMIT) {
    let cut = t.lastIndexOf("\n", LINE_TEXT_LIMIT);
    if (cut < LINE_TEXT_LIMIT / 2) cut = LINE_TEXT_LIMIT;
    out.push(t.slice(0, cut).trim());
    t = t.slice(cut).trim();
  }
  if (t) out.push(t);
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseBotTrigger(message) {
  let raw = message.text || "";
  let triggered = false;
  // 1. LINE 原生 @ROBOT SHOW 標註（isSelf === true）
  const mentionees = (message.mention && message.mention.mentionees) || [];
  const selfMentions = mentionees.filter((x) => x && x.isSelf).sort((a, b) => b.index - a.index);
  if (selfMentions.length) {
    triggered = true;
    for (const sm of selfMentions) {
      raw = raw.slice(0, sm.index) + " " + raw.slice(sm.index + sm.length);
    }
  }
  // 2. 純文字手動輸入 @ROBOT SHOW / ＠ROBOT SHOW（不分大小寫）
  const nameRe = /(^|[^A-Za-z0-9_])[@＠]robot\s+show(?=$|[^A-Za-z0-9_])/gi;
  if (nameRe.test(raw)) {
    triggered = true;
    raw = raw.replace(nameRe, "$1 ");
  }
  return { triggered, text: raw.replace(/\s+/g, " ").trim() };
}

function containsUrl(text) {
  return /https?:\/\/\S+|(?:[a-z0-9-]+\.)+(?:com|tw|net|org|gov|edu|cc|xyz|top|vip|shop|me|io|co|ly|gl|info|biz|site|online|app)(?:\/\S*)?/i.test(text || "");
}
