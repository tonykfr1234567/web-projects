#!/usr/bin/env python3
"""回填待辦網頁 Gmail 來源的 threadId / Message-ID / 主旨，給手機「開這封信」選單用。

只讀信（Gmail 連接器 read_email RAW，不改標籤、不標已讀），結果存 D1 meta 的 gmail_map_N 鍵，不動 todos。
用法（在 ops-kb 目錄）：
  python3 tools/todo_panel/gmail_map_backfill.py need          # 列出未關閉待辦裡還沒回填的 Gmail message id
  # 對每個 id 呼叫 user-Gmail--demo-example-com read_email {messageId, messageFormat:"RAW", maxChars:20000}，write_to_file=true
  python3 tools/todo_panel/gmail_map_backfill.py ingest <寫出的檔案...>   # 解析進快取
  python3 tools/todo_panel/gmail_map_backfill.py push          # 與現有 meta 合併後寫入（分塊 < 18000 字，不刪已回填的已關閉信件）
  python3 tools/todo_panel/gmail_map_backfill.py ingest-raw    # 從 raw/mail 的 rfc822_id 欄補進快取
"""
import json, os, re, sys
from email.parser import Parser
from email.header import decode_header, make_header
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.dirname(HERE))
import todo_sync as t
CACHE = os.path.join(HERE, "gmail_map_cache.json")
RX = re.compile(r"mail\.google\.com.*#all/([0-9a-f]{12,20})", re.I)

def load():
    try: return json.load(open(CACHE, encoding="utf-8"))
    except Exception: return {}
def save(c): json.dump(c, open(CACHE, "w", encoding="utf-8"), ensure_ascii=False, indent=0, sort_keys=True)

def open_ids():
    ids = []
    for x in t.api("GET", "/todos")["todos"]:
        if x.get("status") == "已關閉": continue
        for s in x.get("sources") or []:
            m = RX.search(s.get("url") or "")
            if m and m.group(1) not in ids: ids.append(m.group(1))
        r = x.get("reply_msg_id") or ""
        if re.fullmatch(r"[0-9a-f]{12,20}", r) and r not in ids: ids.append(r)
    return ids

def ingest(paths):
    c = load(); n = 0
    for p in paths:
        txt = open(p, encoding="utf-8", errors="replace").read()
        m = re.search(r"Full text: (/\S+?\.txt)", txt)
        if m and os.path.exists(m.group(1)): txt = open(m.group(1), encoding="utf-8", errors="replace").read()
        txt = txt.replace("\n", "")
        gid = re.search(r'"id":"([0-9a-f]{12,20})"', txt); th = re.search(r'"threadId":"([0-9a-f]{12,20})"', txt)
        if not gid: print("skip(no id)", p); continue
        rm = re.search(r'"raw":"((?:[^"\\]|\\.)*)', txt); raw = ""
        for cut in (0, 1, 2, 3, 4, 5):
            try: raw = json.loads('"' + rm.group(1)[:len(rm.group(1)) - cut] + '"'); break
            except Exception: pass
        head = re.split(r"\r?\n\r?\n", raw, 1)[0]
        h = Parser().parsestr(head + "\r\n\r\n", headersonly=True)
        mid = (h.get("Message-ID") or h.get("Message-Id") or "").strip().strip("<>").strip()
        try: su = str(make_header(decode_header(h.get("Subject") or ""))).replace("\r", "").replace("\n", " ").strip()
        except Exception: su = (h.get("Subject") or "").strip()
        d = {"id": gid.group(1), "threadId": th.group(1) if th else ""}
        c[d["id"]] = [d.get("threadId") or "", mid, su[:80]]; n += 1
        if not mid: print("warn: 沒找到 Message-ID（可能被 maxChars 截掉）", d["id"])
    save(c); print("ingested", n, "cache", len(c))

def existing_map():
    o = {}
    meta = (t.api("GET", "/meta").get("meta") or {})
    keys = [k for k in meta if re.fullmatch(r"gmail_map(_\d+)?", k)]
    for k in keys:
        try: o.update((json.loads(meta[k]) or {}).get("m") or {})
        except Exception: pass
    return o, keys

def ingest_from_raw():
    """若 raw/mail 檔有 rfc822_id（含 @ 的 Message-ID），寫進快取。不會把 Gmail hex message_id 誤當成 RFC822。"""
    c = load(); ids = [i for i in open_ids() if i not in c or not (c[i][1] if c[i] else "")]
    if not ids: return 0
    root = os.path.join(t.KB, "raw", "mail")
    n = 0
    for mid in ids:
        path = None
        if os.path.isdir(root):
            for dirpath, _, files in os.walk(root):
                fn = f"_{mid}.md"
                for name in files:
                    if name.endswith(fn):
                        path = os.path.join(dirpath, name); break
                if path: break
        if not path: continue
        txt = open(path, encoding="utf-8", errors="replace").read(12000)
        m = re.search(r"^- (?:rfc822_id|rfc822_message_id|Message-ID): `?<?([^>`\n]+)>?`?", txt, re.I | re.M)
        rfc = (m.group(1).strip() if m else "")
        if "@" not in rfc: continue
        th = ((re.search(r"^- thread_id: `?([0-9a-f]{12,20})`?", txt, re.I | re.M) or [None, ""])[1])
        su = ""
        for line in txt.splitlines():
            if line.startswith("# "):
                su = line[2:].strip(); break
        c[mid] = [th or "", rfc, su[:80]]; n += 1
    if n: save(c)
    return n

def need_ids():
    c = load()
    return [i for i in open_ids() if i not in c or not (c[i][1] if c[i] else "")]

def push(merge=True):
    c = load(); ids = open_ids()
    m = existing_map()[0] if merge else {}
    m.update({i: [c[i][0], c[i][1], (c[i][2] or "")[:60]] for i in c if i in c and c[i] and c[i][1]})
    chunks, cur = [], {}
    for k, v in m.items():
        cur[k] = v
        if len(json.dumps({"v": 1, "m": cur}, ensure_ascii=False)) > 17000: cur.pop(k); chunks.append(cur); cur = {k: v}
    if cur: chunks.append(cur)
    old = existing_map()[1]
    body = {f"gmail_map_{i+1}": json.dumps({"v": 1, "m": ch}, ensure_ascii=False, separators=(",", ":")) for i, ch in enumerate(chunks)}
    for k in old:
        if k not in body: body[k] = json.dumps({"v": 1, "m": {}})
    body["updated_by"] = "gmail-map"
    print(t.api("PUT", "/meta", body)); print("open ids", len(ids), "map_total", len(m), "chunks", len(chunks), "missing", [i for i in ids if i not in c or not (c.get(i) or [None, ""])[1]])

if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "need"
    if cmd == "need": print(json.dumps(need_ids()))
    elif cmd == "ingest": ingest(sys.argv[2:])
    elif cmd == "ingest-raw": print(json.dumps({"ingested_from_raw": ingest_from_raw(), "missing": need_ids()}))
    elif cmd == "push": push()
