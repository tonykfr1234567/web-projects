// usage: node test/send.mjs <base-url> <type> [text|messageId]  (needs LINE_CHANNEL_SECRET in env)
import crypto from "node:crypto";
const [base, kind, arg] = process.argv.slice(2);
const user = process.env.TEST_USER || "Utestuser000000000000000000000001";
const message = kind === "text" ? { id: String(Date.now()), type: "text", text: arg } : kind === "image" ? { id: arg || "quiz", type: "image", contentProvider: { type: "line" } } : { id: "9", type: kind };
const body = JSON.stringify({ destination: "Uxxx", events: [{ type: "message", mode: "active", timestamp: Date.now(), webhookEventId: crypto.randomUUID(), deliveryContext: { isRedelivery: false }, source: { type: "user", userId: user }, replyToken: "rt" + crypto.randomUUID().slice(0, 8), message }] });
const sig = crypto.createHmac("sha256", process.env.LINE_CHANNEL_SECRET).update(body).digest("base64");
const r = await fetch(base + "/webhook", { method: "POST", headers: { "content-type": "application/json", "x-line-signature": process.env.BAD_SIG ? "AAAA" : sig }, body });
console.log(r.status, await r.text());
