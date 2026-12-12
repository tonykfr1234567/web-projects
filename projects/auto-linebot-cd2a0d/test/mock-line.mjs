import http from "node:http"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const logFile = process.env.MOCK_LINE_LOG || path.join(os.tmpdir(), "mock-line.log");
const imgs = { quiz: fs.readFileSync(new URL("./quiz.png", import.meta.url)), ttt: fs.readFileSync(new URL("./ttt.png", import.meta.url)) };
http.createServer((req, res) => {
  let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => {
    if (req.url.includes("/content")) { res.writeHead(200, { "content-type": "image/png" }); return res.end(imgs[req.url.split("/")[4]] || imgs.quiz); }
    fs.appendFileSync(logFile, JSON.stringify({ url: req.url, auth: !!req.headers.authorization, body: b ? JSON.parse(b) : null }) + "\n");
    res.writeHead(200, { "content-type": "application/json" }); res.end("{}");
  });
}).listen(9999);
