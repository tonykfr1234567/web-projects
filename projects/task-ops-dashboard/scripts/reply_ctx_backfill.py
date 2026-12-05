#!/usr/bin/env python3
"""從 raw/mail 推出每個 email 待辦的「回信收件人／主旨」，寫進 D1（PUT /api/reply_ctx/bulk）。
規則：從該待辦的 Gmail 來源中，由新到舊找第一封「寄件人不是 負責人、也不是 no-reply」的信；收件人＝其寄件人，主旨＝其主旨。
都找不到時，若最新一封是 負責人 自己寄的，收件人改用該信的 to。用法：python3 tools/reply_ctx_backfill.py [--dry-run] [WF-xxx ...]"""
import glob, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import todo_sync as t
KB = t.KB
SELF = "user@example.com"
NOREPLY = re.compile(r"no-?reply|noreply|notification|mailer-daemon|donotreply|^gitlab@", re.I)

def parse(path):
    txt = open(path, encoding="utf-8").read(6000)
    g = lambda k: (re.search(rf"^(?:- )?{k}: (.+)$", txt, re.M) or [None, ""])[1].strip()
    subj = g("subject")
    if not subj:
        first = txt.split("\n", 1)[0].lstrip("# ").strip()
        subj = "" if first == "---" else first
    return {"from": g("from"), "to": g("to"), "subject": subj}

def emails(s): return re.findall(r"[\w.+'-]+@[\w-]+(?:\.[\w-]+)+", s or "")

def main():
    a = sys.argv[1:]; dry = "--dry-run" in a; only = [x for x in a if x.startswith("WF-")]
    idx = {os.path.basename(f).rsplit("_", 1)[-1][:-3]: f for f in glob.glob(os.path.join(KB, "raw/mail/*/*.md"))}
    out, miss = [], []
    for td in t.api("GET", "/todos")["todos"]:
        if only and td["id"] not in only: continue
        mids = [u["url"].split("#all/")[-1] for u in td["sources"] if "mail.google.com" in u["url"] and "#all/" in u["url"]]
        mids = [m for m in mids if re.fullmatch(r"[0-9a-f]{12,20}", m) and m in idx]
        if not mids: (miss.append(td["id"]) if td["source_type"] == "email" else None); continue
        mids.sort(key=lambda m: int(m, 16), reverse=True)  # Gmail id 越大越新
        pick = None
        for m in mids:
            p = parse(idx[m]); fe = emails(p["from"])
            if fe and fe[0].lower() != SELF and not NOREPLY.search(fe[0]): pick = (m, p, fe[0]); break
        if not pick:
            m = mids[0]; p = parse(idx[m]); fe = emails(p["from"])
            if fe and fe[0].lower() == SELF:
                te = [x for x in emails(p["to"]) if x.lower() != SELF]
                if te: pick = (m, p, te[0])
        if not pick: miss.append(td["id"]); continue
        m, p, to = pick
        subj = p["subject"]; subj = subj if re.match(r"^(re|回覆|答覆)\s*[:：]", subj, re.I) else ("Re: " + subj if subj else "")
        out.append({"id": td["id"], "to": to, "subject": subj, "message_id": m})
    for o in out: print(o["id"], o["to"], o["subject"][:60])
    print("找不到：", miss)
    if out and not dry: print(t.api("POST", "/reply_ctx/bulk", out))

if __name__ == "__main__": main()
