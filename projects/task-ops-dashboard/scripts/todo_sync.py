#!/usr/bin/env python3
"""個人與團隊待辦管控台（Cloudflare Worker task-ops-dashboard + D1）與知識庫同步工具。

用法：
  python3 todo_sync.py push [--dry-run]  # 知識庫 issues.csv/md → 網頁（只送變動欄位；負責人 改過的欄位伺服器會擋；progress 只附加不整段覆蓋）
  python3 todo_sync.py pull            # 網頁 → issues.csv（狀態／負責人決定／交辦堡壘機…）＋ issues.md 變更紀錄
  python3 todo_sync.py export          # D1 → todo_db_export/（todos.json/csv、events.json、changelog.csv、meta.json、README.md）
  python3 todo_sync.py restore [--file todo_db_export/todos.json]   # 從匯出檔還原 D1（只補缺的列，不覆蓋現有）
  python3 todo_sync.py meta --summary "掃描摘要"   # 寫 last_scan_at / last_scan_summary
  python3 todo_sync.py sync            # pull → push → export（每輪掃描用）
  python3 todo_sync.py instructions [--all] [--wf WF-xxx] [--json]   # 列出 負責人 在網頁「回覆 → 對 bot 下指令」送出的 pending 指令（--all 含已完成）
  python3 todo_sync.py instructions done <id> --result "結果"         # 指令完成，結果會顯示在網頁該卡片（--failed 標成失敗、--progress 標成處理中）
  python3 todo_sync.py replies [--wf WF-xxx]                          # 列出 負責人 在網頁寫的回信內容（只開了 Gmail 撰寫，是否送出不確定）
  python3 todo_sync.py gcal                                           # 對照表 → 網頁綠燈；自動清理已關閉待辦的行事曆對照（冪等）；只屬於已關閉待辦的事件由 bot 用行事曆連接器刪除（sendUpdates none）
  python3 todo_sync.py gmail-map                                      # 把快取／raw/mail 的 rfc822_id 寫進 D1 gmail_map（與現有 meta 合併）；列出仍缺的 message id
  python3 todo_sync.py redmine                                        # 只讀 GET 掃描 Redmine 狀態與 MemberA／MemberB 未關單，寫入 D1 meta redmine_status／redmine_tracking；不改單、不留言
  python3 todo_sync.py usage --pct 2.5 --reset 2026-11-29T23:48:00+08:00 [--note "..."] [--ts ISO]   # 寫一筆用量快照（Grok 週用量上限 %，無 token 數）
  python3 todo_sync.py usage --show [--days 8]                                       # 列出最近快照與每小時／每天差值
  python3 todo_sync.py attach list [--wf WF-xxx]                                      # 列出卡片附檔
  python3 todo_sync.py attach add --wf WF-xxx --name 檔名 --url https://… [--source gmail|drive|redmine|url] [--mime image/png] [--size N] [--file 本機圖片路徑] [--thumb-url https://…] [--ext-key KEY]
  python3 todo_sync.py attach import --file manifest.json                             # 批次匯入（JSON 陣列，欄位同 add；file 欄位指本機圖片會自動縮圖上傳 D1）
  python3 todo_sync.py attach redmine [--wf WF-xxx] [--dry-run]                       # 只讀 GET 卡片對應 Redmine 單的附件 → 卡片附檔（圖片自動縮圖存 D1）
  python3 todo_sync.py attach rm <attachment_id>                                      # 移除一筆附檔紀錄（只刪網頁 D1 的紀錄，不動來源）
  python3 todo_sync.py refresh-status                                                 # 看最近一次網頁「立即更新」指令的狀態
  python3 todo_sync.py weekly-set <檔案>                                              # 把週報純文字寫入 D1 meta.weekly_report（一字不改，僅去 BOM、CRLF 轉 LF）
  python3 todo_sync.py weekly-get                                                     # 把目前週報純文字印到 stdout
  python3 todo_sync.py nonwork-get                                                    # 列出標為「非工作（不列週報）」的卡（D1 meta.weekly_nonwork）
  python3 todo_sync.py nonwork-add WF-082 [WF-…] --why "私事"                          # 標為非工作：不列入週報、不算累積／完成
  python3 todo_sync.py nonwork-rm WF-082 [WF-…]                                       # 取消非工作標記
Token 從 secrets/todo_panel.env 讀，不會印出。
"""
import csv, json, os, re, sys, hashlib, urllib.request, urllib.error, datetime as dt
from zoneinfo import ZoneInfo

KB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ENV_FILE = os.path.join(KB, "secrets", "todo_panel.env")
CSV_PATH = os.path.join(KB, "tracker", "issues.csv")
MD_PATH = os.path.join(KB, "tracker", "issues.md")
STATE = os.path.join(KB, "state.json")
CACHE = os.path.join(KB, "tools", "todo_panel", "push_cache.json")
EXPORT_DIR = os.path.join(KB, "todo_db_export")
UPLOAD_DIR = "/workspace/todo_db_export"  # UploadFile／$file 只能讀 /workspace，export 會同步複製一份到這裡
TPE = ZoneInfo("Asia/Taipei")
GMAIL = "https://mail.google.com/mail/u/?authuser=user@example.com#all/"
KB_ACTOR = "kb-sync"
# 2026-12-01 負責人：全面停用 Antigravity 預處理。匯出欄位保留作歷史紀錄，但不要觸發預處理、也不要把預處理標成過時。
PREPROC_ENABLED = False
PUSH_FIELDS = ["priority", "title", "project", "category", "owner", "waiting_for", "deadline", "deadline_note", "progress", "next_step", "sources", "source_type"]
NEW_ONLY = ["status"]
EXTRA_COLS = ["主檔", "狀態", "負責人決定", "交辦堡壘機", "來源類型", "提醒時間", "解決時間", "網頁最後更新", "網頁更新者", "最新進展"]


def env():
    e = {}
    for line in open(ENV_FILE, encoding="utf-8"):
        line = line.strip()
        if line and not line.startswith("#") and "=" in line:
            k, v = line.split("=", 1); e[k] = v
    return e


ENV = None
def api(method, path, body=None):
    global ENV
    ENV = ENV or env()
    url = ENV["TODO_API_BASE"].rstrip("/") + path
    data = json.dumps(body, ensure_ascii=False).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method, headers={"Authorization": "Bearer " + ENV["TODO_API_TOKEN"], "Content-Type": "application/json", "User-Agent": "ops-kb-todo-sync/1"})
    import time
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode())
        except urllib.error.HTTPError as ex:
            if ex.code >= 500 and attempt < 3: time.sleep(2 * (attempt + 1)); continue
            raise SystemExit(f"API {method} {path} → HTTP {ex.code}: {ex.read().decode()[:500]}")
        except (urllib.error.URLError, ConnectionError, TimeoutError, OSError) as ex:
            if attempt < 3: time.sleep(2 * (attempt + 1)); continue
            raise SystemExit(f"API {method} {path} → 連線失敗：{ex}")


def tpe(iso):
    if not iso: return ""
    try: return dt.datetime.fromisoformat(iso.replace("Z", "+00:00")).astimezone(TPE).strftime("%Y-%m-%d %H:%M")
    except Exception: return iso


def load_state():
    return json.load(open(STATE, encoding="utf-8"))


def save_state(s):
    tmp = STATE + ".tmp"; json.dump(s, open(tmp, "w", encoding="utf-8"), ensure_ascii=False, indent=2); os.replace(tmp, STATE)


def read_csv():
    with open(CSV_PATH, encoding="utf-8-sig", newline="") as f:
        r = csv.DictReader(f); return list(r.fieldnames), list(r)


def write_csv(fields, rows):
    tmp = CSV_PATH + ".tmp"
    with open(tmp, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields, extrasaction="ignore"); w.writeheader(); w.writerows(rows)
    os.replace(tmp, CSV_PATH)


# ---------- 知識庫解析 ----------
def parse_md():
    """回傳 {id: {"labels": {msgid: label}, "updates": [(ts, text)], "chat": bool}}"""
    out = {}; cur = None
    for line in open(MD_PATH, encoding="utf-8"):
        m = re.match(r"^###\s+(WF-\d{3})", line)
        if m: cur = out.setdefault(m.group(1), {"labels": {}, "updates": [], "chat": False}); continue
        if line.startswith("## "): cur = None; continue
        if not cur: continue
        for lab, mid in re.findall(r"\[([^\]]+)\]\(\.\./raw/mail/[^)]*\)\s*`([0-9a-f]{16})`", line):
            cur["labels"][mid] = lab
        m = re.match(r"^\s*- \[(\d{4}-\d{2}-\d{2} \d{2}:\d{2})[^\]]*\]\s*(.+)", line)
        if m and "raw/mail" not in line:
            cur["updates"].append((m.group(1), m.group(2).strip())); cur["chat"] = cur["chat"] or "Google Chat" in line
        m = re.match(r"^- (\d{4}-\d{2}-\d{2}) 更新[：:](.+)", line)
        if m: cur["updates"].append((m.group(1) + " 00:00", m.group(2).strip()))
    return out


def infer_status(r):
    w = (r.get("等待誰") or "").strip(); t = r.get("標題", "")
    if "已解" in t or "Closed" in t: return "觀察中"
    if re.search(r"負責人.{0,6}(決策|確認|檢視|回覆|決定)|決策", w) or w.startswith("負責人 確認"): return "等負責人決策"
    if w.startswith("Lead"): return "進行中"
    if re.search(r"暫停|EOL|業務確認|業務決定", w + t): return "觀察中"
    if w and w not in ("—", "-"): return "等別人"
    return "待處理"


# GitHub／PR 相關事項不得建成待辦（負責人 2026-11-17 21:40：一律經「迭代更新_Github」審查追蹤）
# 故意不匹配單純的「GitHub」字樣（例如 WF-049 GitLab／GitHub 權限盤點），也不匹配 Redmine #編號或 Gerrit Merge。
GH_PR_RE = re.compile(
    r"github\.com|private-skills-repo|cursor github app|"
    r"\bPR\s*#\s*\d+|/pulls?\b|pull request",
    re.I,
)


def is_github_pr_item(it):
    blob = " ".join([
        str(it.get("id") or ""), str(it.get("title") or ""), str(it.get("project") or ""),
        str(it.get("category") or ""), str(it.get("progress") or ""), str(it.get("next_step") or ""),
        str(it.get("_reason") or ""), json.dumps(it.get("sources") or [], ensure_ascii=False),
    ])
    if (it.get("project") or "").strip() == "private-skills-repo":
        return True
    return bool(GH_PR_RE.search(blob))


def touch_scan(summary, actor="bot-hourly"):
    return api("PUT", "/meta", {
        "last_scan_at": dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds"),
        "last_scan_summary": summary,
        "updated_by": actor,
    })


def build_items():
    _, rows = read_csv(); md = parse_md(); items = []
    for r in rows:
        i = (r.get("ID") or "").strip()
        if not re.match(r"^WF-\d+", i): continue
        if (r.get("主檔") or "").strip() == "網頁": continue  # 網頁新增的項目以網頁為主檔，不從知識庫回推
        info = md.get(i, {"labels": {}, "updates": [], "chat": False})
        mids = (r.get("來源message_id") or "").split()
        sources = [{"label": "Gmail｜" + info["labels"].get(mid, mid), "url": GMAIL + mid} for mid in mids]
        for mid, lab in info["labels"].items():
            if mid not in mids: sources.append({"label": "Gmail｜" + lab, "url": GMAIL + mid})
        nxt = (r.get("下一步") or "").strip()
        # 下一步只寫 next_step；progress 只來自「最新進展」（沒有時，新建才用「理由」）
        # 舊版曾把 next_step 的【日期】區塊和 md 最後一筆更新寫進 progress，會整段蓋掉網頁上的舊進度。
        progress = (r.get("最新進展") or "").strip()
        dl = r.get("deadline") or ""; m = re.search(r"\d{4}-\d{2}-\d{2}", dl)
        st = (r.get("來源類型") or "").strip() or ("email" if mids else ("gchat" if info["chat"] else "email"))
        items.append({"id": i, "priority": (r.get("緊急度") or "P2").strip()[:2], "title": r.get("標題", "").strip(), "project": r.get("專案", "").strip(),
                      "category": r.get("類別", "").strip(), "owner": r.get("owner", "").strip(), "waiting_for": r.get("等待誰", "").strip(),
                      "deadline": m.group(0) if m else "", "deadline_note": dl.strip(), "progress": progress, "next_step": nxt, "sources": sources,
                      "source_type": st, "status": (r.get("狀態") or "").strip() or infer_status(r),
                      "_reason": (r.get("理由") or "").strip()})
    return items


def h(v): return hashlib.sha256(json.dumps(v, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]


def merge_progress(old, new, now=None):
    """新進展附加在舊進展後面；本地已含舊內容則視為完整版並採用本地。不整段覆蓋。"""
    old = (old or "").strip(); new = (new or "").strip()
    if not new: return old
    if not old or new == old: return new or old
    if old in new: return new
    if new in old: return old
    def parts(s): return [p.strip() for p in re.split(r"\n+|｜", s) if p.strip()]
    np, op = parts(new), parts(old)
    if np and all(p in old for p in np): return old
    if op and all(p in new for p in op): return new
    stamp = now or dt.datetime.now(TPE).strftime("%Y-%m-%d %H:%M")
    addon = new if (new.startswith("【") or new.startswith("[")) else f"[{stamp}] {new}"
    return old.rstrip() + "\n" + addon


def is_lead_owned(owner):
    """與網頁顯示過濾一致：負責人／空白／名稱含 負責人 算他的；待定、知識庫、迭代更新等不確定則保留。"""
    o = (owner or "").strip()
    if not o or re.search(r"owner", o, re.I):
        return True
    if re.search(r"待定|知識庫|迭代更新|mail_PM", o, re.I):
        return True
    return False


# ---------- 指令 ----------
def cmd_push(dry_run=False):
    items = build_items(); server = {t["id"]: t for t in api("GET", "/todos")["todos"]}
    cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    batch = []
    skipped_github = []
    for it in items:
        reason = it.pop("_reason", "")
        if is_github_pr_item({**it, "_reason": reason}):
            skipped_github.append(it["id"]); continue
        if it["id"] not in server:
            if not it.get("progress"):
                it["progress"] = reason
            if not (it.get("owner") or "").strip():
                it["owner"] = "Lead"  # 新建卡：空白負責人視為 負責人；非 負責人 的卡仍會寫入 D1，網頁只顯示過濾
            batch.append({**it, "updated_by": KB_ACTOR})
        elif it["id"] not in cache:
            # 第一次看到「網頁上已有」的項目（例如網頁新增後才被 pull 進 csv）：只記錄基準，不覆蓋網頁內容
            continue
        else:
            c = cache.get(it["id"], {}); diff = {}
            for f in PUSH_FIELDS:
                if f == "progress":
                    local_p = (it.get("progress") or "").strip()
                    server_p = (server[it["id"]].get("progress") or "").strip()
                    if not local_p:
                        # 本地沒有獨立進展時，不要用 next_step 或空字串去蓋網頁
                        continue
                    merged = merge_progress(server_p, local_p)
                    it["progress"] = merged
                    if merged != server_p and c.get(f) != h(merged):
                        diff[f] = merged
                    continue
                if c.get(f) != h(it[f]):
                    diff[f] = it[f]
            if diff: batch.append({"id": it["id"], **diff, "updated_by": KB_ACTOR})
    if dry_run:
        preview = []
        for b in batch:
            rec = {"id": b["id"], "fields": [k for k in b.keys() if k not in ("id", "updated_by")]}
            if "progress" in b: rec["progress"] = b["progress"]
            if "next_step" in b: rec["next_step_len"] = len(b["next_step"] or "")
            preview.append(rec)
        print(json.dumps({"push": {"dry_run": True, "would_send": len(batch), "items": preview, "skipped_github_pr": skipped_github}}, ensure_ascii=False, indent=2))
        return {"dry_run": True, "batch": batch, "skipped_github_pr": skipped_github}
    res = {"created": [], "updated": [], "unchanged": [], "skipped_lead_locked": {}, "errors": []}
    for i in range(0, len(batch), 50):
        r = api("POST", "/todos/bulk", batch[i:i + 50])
        for k in res:
            if isinstance(res[k], list): res[k] += r.get(k, [])
        res["skipped_lead_locked"].update(r.get("skipped_lead_locked", {}))
    err_ids = [e.get("id") for e in res["errors"]]
    for it in items:
        if it["id"] not in err_ids:
            cache[it["id"]] = {f: h(it[f]) for f in PUSH_FIELDS}
    json.dump(cache, open(CACHE, "w"), ensure_ascii=False)
    print(json.dumps({"push": {k: (len(v) if isinstance(v, list) else v) for k, v in res.items()}, "errors": res["errors"], "skipped_github_pr": skipped_github}, ensure_ascii=False))
    try:
        cmd_gmail_map()
    except Exception as e:
        print(json.dumps({"gmail_map_error": str(e)}, ensure_ascii=False))
    return res


def md_append_lines(lines_by_id):
    if not lines_by_id: return
    text = open(MD_PATH, encoding="utf-8").read().split("\n"); done = set()
    out = []; cur = None
    def flush(cur):
        if cur and cur in lines_by_id and cur not in done: out.extend(lines_by_id[cur]); done.add(cur)
    for line in text:
        m = re.match(r"^###\s+(WF-\d+)", line)
        if m or line.startswith("## "):
            while out and out[-1] == "" and cur: out.pop(); break
            flush(cur); cur = m.group(1) if m else None
        out.append(line)
    flush(cur)
    rest = [i for i in lines_by_id if i not in done]
    if rest:
        out += ["", "## 網頁新增的待辦（todo_sync pull）"]
        for i in rest: out += [f"### {i}", *lines_by_id[i]]
    open(MD_PATH + ".tmp", "w", encoding="utf-8").write("\n".join(out)); os.replace(MD_PATH + ".tmp", MD_PATH)


LABEL = {"status": "狀態", "lead_decision": "負責人決定", "bastion": "交辦堡壘機", "deadline": "Deadline", "priority": "緊急度", "resolved_at": "解決時間",
         "remind_at": "提醒時間", "title": "標題", "owner": "Owner", "waiting_for": "等待誰", "next_step": "下一步", "progress": "最新進展", "(新增)": "新增待辦"}


def cmd_pull():
    s = load_state(); tp = s.setdefault("todo_panel", {}); since = tp.get("last_pull_at", "1970-01-01")
    data = api("GET", "/todos"); todos = {t["id"]: t for t in data["todos"]}
    log = api("GET", f"/changelog?since={since}&limit=5000")["changelog"]
    fields, rows = read_csv()
    for c in EXTRA_COLS:
        if c not in fields: fields.append(c)
    have = {r["ID"].strip(): r for r in rows}
    for i, t in todos.items():
        r = have.get(i)
        if r is None:
            r = {"ID": i, "主檔": "網頁", "理由": t["progress"], "標題": t["title"], "專案": t["project"], "類別": t["category"], "緊急度": t["priority"], "owner": t["owner"], "等待誰": t["waiting_for"],
                 "最後更新": tpe(t["updated_at"])[:10], "下一步": t["next_step"], "deadline": t["deadline"] or t["deadline_note"],
                 "Gmail連結": " ".join(x["url"] for x in t["sources"])}
            rows.append(r); have[i] = r
        r.update({"狀態": t["status"], "負責人決定": t["lead_decision"], "交辦堡壘機": "是" if t["bastion"] else "", "來源類型": t["source_type"],
                  "提醒時間": tpe(t["remind_at"]), "解決時間": tpe(t["resolved_at"]), "網頁最後更新": tpe(t["updated_at"]), "網頁更新者": t["updated_by"],
                  "最新進展": merge_progress(t.get("progress") or "", r.get("最新進展") or "")})
    write_csv(fields, rows)
    lines = {}
    for e in sorted(log, key=lambda x: x["seq"]):
        by = e["changed_by"] or ""
        if by == KB_ACTOR or by.startswith("bot-test") or not e["todo_id"].startswith("WF-") or e["field"] == "(行事曆對照)": continue
        old, new = (e["old_value"] or "（空）"), (e["new_value"] or "（空）")
        if e["field"] == "bastion": old, new = ("是" if old == "1" else "否"), ("是" if new == "1" else "否")
        lab = LABEL.get(e["field"], e["field"])
        txt = f"新增：{new[:80]}" if e["field"] == "(新增)" else f"{lab}：{old[:60]} → {new[:120]}"
        lines.setdefault(e["todo_id"], []).append(f"- [{tpe(e['ts'])} 網頁] {txt}（{by}）")
    md_ids = set(parse_md().keys())
    for i, t in todos.items():
        if i not in md_ids:
            src = "；".join(f"[{x['label']}]({x['url']})" for x in t["sources"]) or "（無連結）"
            lines.setdefault(i, []).insert(0, f"- （網頁新增）{t['title']}｜{t['priority']}｜{t['status']}｜來源類型：{t['source_type']}｜Owner：{t['owner']}\n- 最新進展：{t['progress'] or '—'}\n- 來源：{src}")
    md_append_lines(lines)
    tp["last_pull_at"] = data["server_time"]; save_state(s)
    from collections import Counter
    print(json.dumps({"pull": {"todos": len(todos), "csv_rows": len(rows), "changelog_since": since, "md_items_logged": len(lines),
                               "status": Counter(t["status"] for t in todos.values())}}, ensure_ascii=False))


EXPORT_COLS = ["id", "priority", "status", "title", "project", "category", "source_type", "owner", "waiting_for", "deadline", "deadline_note", "remind_at", "reminded",
               "progress", "next_step", "lead_decision", "bastion", "sources", "resolved_at", "updated_at", "updated_by", "lead_locked", "created_at",
               "pre_state", "pre_verdict", "pre_started_at", "preprocessed_at", "decided_at", "closed_at", "pre_doc_url", "pre_summary", "time_note"]


def cmd_export():
    os.makedirs(EXPORT_DIR, exist_ok=True)
    todos = api("GET", "/todos"); events = api("GET", "/events"); log = api("GET", "/changelog?limit=5000"); meta = api("GET", "/meta")
    at = todos["server_time"]
    json.dump({"exported_at": at, "count": todos["count"], "todos": todos["todos"]}, open(os.path.join(EXPORT_DIR, "todos.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump({"exported_at": at, "count": events["count"], "events": events["events"]}, open(os.path.join(EXPORT_DIR, "events.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump({"exported_at": at, "meta": meta["meta"], "rows": meta["rows"]}, open(os.path.join(EXPORT_DIR, "meta.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    with open(os.path.join(EXPORT_DIR, "todos.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f); w.writerow(EXPORT_COLS)
        for t in todos["todos"]:
            row = []
            for c in EXPORT_COLS:
                v = t.get(c, "")
                if c == "sources": v = "\n".join(f"{x['label']} {x['url']}" for x in v)
                elif c == "lead_locked": v = ",".join(v)
                elif isinstance(v, bool): v = "是" if v else ""
                elif c in ("remind_at", "resolved_at", "updated_at", "created_at", "pre_started_at", "preprocessed_at", "decided_at", "closed_at"): v = tpe(v)
                row.append(v)
            w.writerow(row)
    with open(os.path.join(EXPORT_DIR, "changelog.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f); w.writerow(["seq", "時間（台北）", "ts_utc", "id", "欄位", "舊值", "新值", "誰改的"])
        for e in sorted(log["changelog"], key=lambda x: x["seq"]): w.writerow([e["seq"], tpe(e["ts"]), e["ts"], e["todo_id"], e["field"], e["old_value"], e["new_value"], e["changed_by"]])
    json.dump(log["changelog"], open(os.path.join(EXPORT_DIR, "changelog.json"), "w", encoding="utf-8"), ensure_ascii=False)
    # 2026-11-27：處理時長回顧（每張卡建卡→預處理→決策→關閉的時間與時數）
    rv = api("GET", "/review")
    RV = ["id", "title", "priority", "status", "owner", "pre_state", "pre_verdict", "created_at", "pre_started_at", "preprocessed_at", "decided_at", "closed_at", "preprocess_hours", "wait_decision_hours", "wait_decision_open", "total_hours", "total_open", "time_note", "pre_doc_url"]
    with open(os.path.join(EXPORT_DIR, "review.csv"), "w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f); w.writerow(RV)
        for r_ in rv["rows"]: w.writerow([tpe(r_.get(c, "")) if c.endswith("_at") and r_.get(c) else ("" if r_.get(c) is None else r_.get(c)) for c in RV])
    from collections import Counter
    cnt = Counter(t["status"] for t in todos["todos"]); url = ENV["TODO_PANEL_URL"]
    readme = f"""# 示範團隊 Wi-Fi 待辦資料庫匯出

- 匯出時間：{tpe(at)}（台北時間）｜待辦 {todos['count']} 筆、事件 {events['count']} 筆、變更紀錄 {log['count']} 筆
- 狀態分布：{'、'.join(f'{k} {v}' for k, v in cnt.most_common())}
- 網頁（需登入）：{url}
- 即時資料庫：Cloudflare D1 `task-ops-db`（Worker `task-ops-dashboard`）。本資料夾是 D1 的備份與 Excel 可讀版本，每輪同步覆寫同一批檔案。

## 檔案
| 檔案 | 內容 |
|---|---|
| todos.json | 全部待辦（完整欄位，`todo_sync.py restore` 用它還原 D1） |
| todos.csv | 同上，UTF-8 BOM，Excel 可直接開；時間為台北時間 |
| events.json | 有時間點的提醒事件 |
| changelog.csv | 每次修改的紀錄（時間、id、欄位、舊值、新值、誰改的） |
| changelog.json / meta.json | 還原用（變更紀錄原始資料、bot 最後掃描時間等） |
| review.csv | 處理時長回顧：每張卡建卡、預處理、負責人 決策、關閉的時間與時數（小時） |

## 欄位說明（todos）
| 欄位 | 說明 |
|---|---|
| id | WF-xxx 追蹤流水號 |
| priority | 緊急度：P0 今天、P1 本週、P2 本月、P3 長期 |
| status | 待處理／等負責人決策／等別人／進行中／觀察中／已關閉 |
| title / project / category | 標題／專案（DEV-A1、DEV-B2…）／類別 |
| source_type | 來源：email／gchat／teams／calendar／口頭交辦／wechat |
| owner / waiting_for | 負責人／目前在等誰 |
| deadline / deadline_note | 期限（YYYY-MM-DD）／原始期限描述 |
| remind_at / reminded | 提醒時間／是否已提醒 |
| progress / next_step | 最新進展／下一步（bot 建議） |
| lead_decision | 負責人的決定 |
| bastion | 交辦堡壘機：只代表授權唯讀掃描；build／Gerrit／Jenkins／燒錄仍會先問 負責人 |
| sources | 來源連結（Gmail 原信等） |
| resolved_at / closed_at | 關閉時間（closed_at 只在已關閉時有值） |
| pre_state | Antigravity 預處理狀態：未預處理／預處理中／已預處理・待決策／負責人已決策（2026-12-01 起功能停用，欄位保留） |
| pre_verdict / pre_doc_url / pre_summary | 預處理結果（PASS／ISSUES）、分析全文 Drive Doc、精簡分析 |
| pre_started_at / preprocessed_at / decided_at | 開始預處理／預處理完成／負責人 決策時間 |
| time_note | 時間回填備註（查不到的會標示） |
| updated_at / updated_by | 最後更新時間／誰改的（owner＝網頁上 負責人 本人，kb-sync＝知識庫同步，其他＝bot） |
| lead_locked | 負責人 在網頁改過的欄位；知識庫同步不會覆蓋這些欄位 |

## 同步方式
- `python3 tools/todo_sync.py sync`：pull（網頁 → issues.csv/md）→ push（知識庫 → 網頁，不覆蓋 負責人 改過的欄位）→ export（寫出本資料夾）。
- export 後由 bot 用 Drive 覆寫同一批檔案（file id 記在 state.json 的 todo_panel.drive_files）。
- 注意：Drive 上的 CSV 經「覆寫內容」更新後會失去 UTF-8 BOM。用 Excel 開若出現亂碼，請用 Google 試算表開，或在 Excel 用「資料 → 從文字/CSV」選 UTF-8（65001）匯入。box 上的 todo_db_export/*.csv 一律有 BOM。
- D1 遺失時：從 Drive 下載 todos.json（與 events.json、changelog.json、meta.json）到本資料夾，執行 `python3 tools/todo_sync.py restore`。
"""
    open(os.path.join(EXPORT_DIR, "README.md"), "w", encoding="utf-8").write(readme)
    import shutil
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    for fn in os.listdir(EXPORT_DIR): shutil.copy2(os.path.join(EXPORT_DIR, fn), os.path.join(UPLOAD_DIR, fn))
    s = load_state(); s.setdefault("todo_panel", {})["last_export_at"] = at; save_state(s)
    print(json.dumps({"export": {"dir": EXPORT_DIR, "todos": todos["count"], "events": events["count"], "changelog": log["count"], "files": sorted(os.listdir(EXPORT_DIR))}}, ensure_ascii=False))


def cmd_restore(path):
    d = os.path.dirname(path)
    data = json.load(open(path, encoding="utf-8")); todos = data["todos"] if isinstance(data, dict) else data
    server = {t["id"] for t in api("GET", "/todos")["todos"]}
    missing = [{**t, "_restore": True} for t in todos if t["id"] not in server]
    created = []
    for i in range(0, len(missing), 50): created += api("POST", "/todos/bulk", missing[i:i + 50]).get("created", [])
    ev_n = cl_n = 0
    evp = os.path.join(d, "events.json")
    if os.path.exists(evp):
        evs = json.load(open(evp, encoding="utf-8"))["events"]
        for e in evs:
            e = dict(e); e["ext_key"] = e.get("ext_key") or f"restore:{e['id']}"; e.pop("id", None)
        r = api("POST", "/events/bulk", [{**e, "ext_key": e.get("ext_key") or f"restore:{e['id']}"} for e in evs]); ev_n = len(r.get("results", []))
    clp = os.path.join(d, "changelog.json")
    if os.path.exists(clp):
        cl = json.load(open(clp, encoding="utf-8"))
        for i in range(0, len(cl), 2000): cl_n += api("POST", "/admin/changelog_restore", cl[i:i + 2000]).get("rows", 0)
    mp = os.path.join(d, "meta.json")
    if os.path.exists(mp):
        m = json.load(open(mp, encoding="utf-8"))["meta"]
        if m: api("PUT", "/meta", {**m, "updated_by": "restore"})
    print(json.dumps({"restore": {"from": path, "todos_in_file": len(todos), "created": len(created), "events_upserted": ev_n, "changelog_rows": cl_n}}, ensure_ascii=False))


def _gmail_map_mod():
    import importlib.util
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "todo_panel", "gmail_map_backfill.py")
    spec = importlib.util.spec_from_file_location("gmail_map_backfill", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

def cmd_gmail_map(dry_run=False):
    """將快取與 raw/mail 的 rfc822_id 合併寫入 D1 gmail_map；列出未關閉待辦仍缺的 Gmail message id。"""
    gm = _gmail_map_mod()
    from_raw = 0
    try:
        from_raw = gm.ingest_from_raw()
    except Exception as e:
        print(json.dumps({"gmail_map_raw_error": str(e)}, ensure_ascii=False))
    ids = gm.open_ids(); c = gm.load()
    missing = [i for i in ids if i not in c or not (c[i][1] if c[i] else "")]
    mapped = [i for i in ids if i in c and c[i] and c[i][1]]
    out = {"open_gmail_ids": len(ids), "mapped": len(mapped), "missing": missing, "ingested_from_raw": from_raw, "pushed": False}
    if dry_run:
        print(json.dumps({"gmail_map": out}, ensure_ascii=False)); return out
    if mapped or (c and any(v and v[1] for v in c.values())):
        import io, contextlib
        buf = io.StringIO()
        with contextlib.redirect_stdout(buf):
            gm.push(merge=True)
        out["pushed"] = True
    print(json.dumps({"gmail_map": out}, ensure_ascii=False))
    if missing:
        print("gmail_map 待回填（公司帳號 Gmail 連接器 read_email RAW maxChars=20000 write_to_file；只讀、不寄信、不建草稿、不標已讀；然後 ingest + gmail-map）：", json.dumps(missing))
    return out


def cmd_weekly_set(path):
    if not path:
        raise SystemExit("用法：python3 todo_sync.py weekly-set <檔案>")
    raw = open(path, "rb").read()
    if raw.startswith(b"\xef\xbb\xbf"):
        raw = raw[3:]
    text = raw.decode("utf-8").replace("\r\n", "\n").replace("\r", "\n")
    if len(text) > 20000:
        raise SystemExit(f"週報超過 20000 字（目前 {len(text)}），D1 meta 單欄上限；請縮短後再寫")
    r = api("PUT", "/meta", {"weekly_report": text, "updated_by": "bot-weekly"})
    print(json.dumps({"weekly_set": True, "chars": len(text), "meta": r}, ensure_ascii=False))


def _nonwork_load():
    r = api("GET", "/meta")
    try:
        return (json.loads((r.get("meta") or {}).get("weekly_nonwork") or "{}").get("ids")) or {}
    except Exception:
        return {}


def cmd_nonwork(op, args):
    """週報「非工作」標記，存在 D1 meta.weekly_nonwork = {"v":1,"ids":{"WF-xxx":{"why","by","at"}}}。"""
    why = ""
    if "--why" in args:
        i = args.index("--why"); why = " ".join(args[i + 1:i + 2]); args = args[:i] + args[i + 2:]
    ids = [a.strip().upper() for a in args if a.strip()]
    m = _nonwork_load()
    if op == "get":
        print(json.dumps({"nonwork": m, "count": len(m)}, ensure_ascii=False, indent=1)); return m
    if not ids:
        raise SystemExit("用法：python3 todo_sync.py nonwork-add|nonwork-rm WF-xxx [WF-yyy] [--why 原因]")
    ts = __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat().replace("+00:00", "Z")
    for i in ids:
        if op == "add":
            m[i] = {"why": why or "非 AcmeTech 工作（私事或對 bot 的交辦）", "by": "bot", "at": ts}
        else:
            m.pop(i, None)
    r = api("PUT", "/meta", {"weekly_nonwork": json.dumps({"v": 1, "ids": m}, ensure_ascii=False), "updated_by": "bot-nonwork"})
    print(json.dumps({"nonwork_" + op: ids, "count": len(m), "meta": r}, ensure_ascii=False)); return m


def cmd_weekly_get():
    r = api("GET", "/meta")
    text = (r.get("meta") or {}).get("weekly_report") or ""
    # 純文字輸出到 stdout，方便 diff；狀態寫到 stderr
    import sys
    sys.stderr.write(json.dumps({"weekly_get": True, "chars": len(text)}, ensure_ascii=False) + "\n")
    sys.stdout.write(text)


def cmd_meta(summary):
    r = touch_scan(summary, actor="bot")
    print(json.dumps({"meta": r}, ensure_ascii=False))


GCAL_MAP = os.path.join(KB, "tools", "todo_gcal_map.json")


def cmd_instructions(a):
    if a and a[0] == "done":
        if len(a) < 2 or not a[1].isdigit(): raise SystemExit('用法：instructions done <id> --result "結果" [--failed|--progress]')
        res = a[a.index("--result") + 1] if "--result" in a else ""
        st = "failed" if "--failed" in a else "in_progress" if "--progress" in a else "done"
        print(json.dumps(api("PATCH", f"/instructions/{a[1]}", {"status": st, "result": res, "updated_by": "bot-hourly"}), ensure_ascii=False)); return
    q = "?kind=bot" + ("" if "--all" in a else "&status=pending") + (f"&todo_id={a[a.index('--wf') + 1]}" if "--wf" in a else "")
    r = api("GET", "/instructions" + q)
    inst = r.get("instructions") or []
    pending = [x for x in inst if x.get("status") == "pending"] if "--all" in a else inst
    n = len(pending)
    touch_scan("輪詢：無待處理指令" if n == 0 else f"輪詢：{n} 則待處理指令")
    if "--json" in a: print(json.dumps(r, ensure_ascii=False, indent=1)); return
    if not inst: print("（沒有待處理的 bot 指令）" if "--all" not in a else "（沒有指令）"); return
    for x in r["instructions"]:
        print(f"#{x['id']}｜{x['todo_id']}｜{x['status']}｜{tpe(x['created_at'])}｜{x['created_by']}｜webhook {x.get('webhook_status') or '—'}")
        print("  指令：" + x["text"].replace("\n", "\n        "))
        if x.get("result"): print("  結果：" + x["result"].replace("\n", "\n        "))


def cmd_replies(a):
    r = api("GET", "/instructions?kind=gmail_reply&limit=50" + (f"&todo_id={a[a.index('--wf') + 1]}" if "--wf" in a else ""))
    for x in r["instructions"]:
        m = x.get("meta") or {}
        print(f"#{x['id']}｜{x['todo_id']}｜{tpe(x['created_at'])}｜To: {m.get('to', '')}｜{m.get('subject', '')}\n  {x['text'][:500]}")
    if not r["instructions"]: print("（沒有回信紀錄）")


def save_gcal_map(data):
    data["updated_at"] = dt.datetime.now(TPE).strftime("%Y-%m-%dT%H:%M:%S+08:00")
    tmp = GCAL_MAP + ".tmp"
    json.dump(data, open(tmp, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
    os.replace(tmp, GCAL_MAP)


def cmd_gcal():
    """對照表 → 網頁綠燈；已關閉待辦自動清掉 D1／對照表（冪等）。
    只屬於已關閉待辦的行事曆事件無法在此腳本刪除，回傳 calendar_delete 供 bot 用連接器 delete_event（sendUpdates none）。
    共用事件不要刪，回傳 unshare，由 bot 從標題／描述拿掉該 WF。重新開啟且仍有未來 remind_at 的卡，下一輪建立事件後再寫回對照表即可。
    """
    data = json.load(open(GCAL_MAP, encoding="utf-8"))
    items = data.setdefault("items", {})
    removed = data.setdefault("removed", {})
    todos = {t["id"]: t for t in api("GET", "/todos")["todos"]}

    ev_wfs = {}
    for k, v in items.items():
        eid = (v or {}).get("event_id") or ""
        if eid:
            ev_wfs.setdefault(eid, set()).add(k)
    for k, t in todos.items():
        eid = t.get("gcal_event_id") or ""
        if eid:
            ev_wfs.setdefault(eid, set()).add(k)

    delete_events, unshare, clear_d1 = [], [], []

    def close_out(wf, eid, remind_at, summary):
        sharers = [w for w in ev_wfs.get(eid, set()) if w != wf]
        open_sharers = [w for w in sharers if todos.get(w) and todos[w].get("status") != "已關閉"]
        rec = {"wf": wf, "event_id": eid, "remind_at": remind_at or "", "summary": summary or ""}
        if eid and open_sharers:
            unshare.append({**rec, "keep": open_sharers})
        elif eid:
            delete_events.append(rec)
        removed[wf] = {"reason": "已關閉，移除行事曆提醒（todo_sync gcal，冪等）", "event_id": eid, "remind_at": rec["remind_at"]}
        items.pop(wf, None)
        t = todos.get(wf) or {}
        if t.get("gcal_event_id") or t.get("gcal_link") or t.get("gcal_remind_at"):
            clear_d1.append(wf)

    for wf in list(items.keys()):
        t = todos.get(wf)
        if not t or t.get("status") != "已關閉":
            continue
        v = items.get(wf) or {}
        close_out(wf, v.get("event_id") or t.get("gcal_event_id") or "", v.get("remind_at") or t.get("gcal_remind_at") or t.get("remind_at") or "", v.get("summary") or t.get("title") or "")

    for k, t in todos.items():
        if t.get("status") == "已關閉" and t.get("gcal_event_id") and k not in clear_d1 and k not in removed:
            close_out(k, t.get("gcal_event_id") or "", t.get("gcal_remind_at") or t.get("remind_at") or "", t.get("title") or "")
        elif t.get("status") == "已關閉" and t.get("gcal_event_id") and k not in clear_d1:
            # 已在 removed，但仍需清 D1
            clear_d1.append(k)
            items.pop(k, None)

    save_gcal_map(data)

    body = []
    for k, v in items.items():
        if k not in todos or todos[k].get("status") == "已關閉":
            continue
        if (todos[k].get("gcal_event_id") != v.get("event_id") or todos[k].get("gcal_link") != v.get("html_link", "") or todos[k].get("gcal_remind_at") != v.get("remind_at", "")):
            body.append({"id": k, "event_id": v.get("event_id", ""), "html_link": v.get("html_link", ""), "remind_at": v.get("remind_at", ""), "updated_by": "bot-gcal"})
    seen = {b["id"] for b in body}
    for k, t in todos.items():
        if t.get("gcal_event_id") and k not in items and k not in seen:
            body.append({"id": k, "event_id": "", "html_link": "", "remind_at": "", "updated_by": "bot-gcal"})
    gcal_res = api("POST", "/gcal/bulk", body) if body else "沒有變更"

    n_del = len({x["event_id"] for x in delete_events if x.get("event_id")})
    summary = f"輪詢：已關閉待辦行事曆清理（刪 {n_del}、共用剝離 {len(unshare)}）" if (n_del or unshare or clear_d1 or body) else "輪詢：行事曆對照已同步"
    touch_scan(summary)
    print(json.dumps({"gcal": gcal_res, "closed_clear": sorted(set(clear_d1)), "calendar_delete": delete_events, "unshare": unshare, "scan": summary}, ensure_ascii=False))


def cmd_redmine():
    import importlib.util
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "todo_panel", "redmine_sync.py")
    spec = importlib.util.spec_from_file_location("redmine_sync", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.run()


# ---- 用量快照（Grok 只提供「週用量上限 %」，沒有 token 數）----
def _arg(a, k, default=None):
    return a[a.index(k) + 1] if k in a and a.index(k) + 1 < len(a) else default

def cmd_usage(a):
    if "--show" in a or not a:
        r = api("GET", f"/usage?days={_arg(a, '--days', '8')}")
        snaps = r.get("snapshots") or []
        print(f"快照 {len(snaps)} 筆（單位：週用量上限 %，無 token 數）")
        prev = None
        for x in snaps:
            d = "" if prev is None else f"  Δ {x['pct'] - prev['pct']:+.2f}%" + ("（重置）" if x["pct"] < prev["pct"] else "")
            print(f"  {tpe(x['ts'])}  {x['pct']:.2f}%  重置 {tpe(x['reset_at']) if x.get('reset_at') else '—'}{d}  {x.get('note') or ''}")
            prev = x
        return r
    pct = _arg(a, "--pct")
    if pct is None: raise SystemExit("用法：usage --pct 2.5 --reset 2026-11-29T23:48:00+08:00 [--note ...] [--ts ISO]")
    body = {"pct": float(pct), "reset_at": _arg(a, "--reset", ""), "note": _arg(a, "--note", ""), "updated_by": _arg(a, "--by", "bot")}
    if "--ts" in a: body["ts"] = _arg(a, "--ts")
    r = api("POST", "/usage", body); print(json.dumps({"usage": r}, ensure_ascii=False)); return r


# ---- 附檔與圖片 ----
def _thumb_b64(path, maxpx=640):
    """本機圖片 → JPEG/PNG 縮圖 base64（≤ ~400KB）。"""
    import base64, io
    from PIL import Image, ImageOps
    im = Image.open(path); im = ImageOps.exif_transpose(im)
    im.thumbnail((maxpx, maxpx))
    has_alpha = im.mode in ("RGBA", "LA", "P")
    buf = io.BytesIO()
    if has_alpha: im.convert("RGBA").save(buf, "PNG", optimize=True); ct = "image/png"
    else: im.convert("RGB").save(buf, "JPEG", quality=82, optimize=True); ct = "image/jpeg"
    if buf.tell() > 400_000 and maxpx > 240: return _thumb_b64(path, maxpx // 2)
    return base64.b64encode(buf.getvalue()).decode(), ct

def _att_item(x):
    it = {k: x[k] for k in ("todo_id", "name", "url", "source", "mime", "kind", "size", "thumb_url", "ext_key", "note") if x.get(k) not in (None, "")}
    if not it.get("todo_id") and x.get("wf"): it["todo_id"] = x["wf"]
    f = x.get("file")
    if f and os.path.exists(f) and (str(x.get("mime", "")).startswith("image/") or re.search(r"\.(png|jpe?g|gif|webp|bmp|heic)$", f, re.I)):
        try:
            b, ct = _thumb_b64(f); it["thumb_b64"] = b; it["thumb_type"] = ct; it.setdefault("kind", "image")
        except Exception as e:
            print(json.dumps({"thumb_error": str(e), "file": f}, ensure_ascii=False))
    return it

def _att_post(items):
    out = {"created": [], "updated": [], "errors": []}
    for i in range(0, len(items), 10):
        r = api("POST", "/attachments", items[i:i + 10])
        for k in out: out[k] += r.get(k, [])
    print(json.dumps({"attachments": out}, ensure_ascii=False)); return out

def _redmine_mod():
    import importlib.util
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "todo_panel", "redmine_sync.py")
    spec = importlib.util.spec_from_file_location("redmine_sync", path)
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod); return mod

def _redmine_card_issues():
    m = api("GET", "/meta").get("meta") or {}
    cards = {}
    for k in sorted(m):
        if re.match(r"^redmine_status(_\d+)?$", k):
            try:
                v = json.loads(m[k]) if isinstance(m[k], str) else m[k]; cards.update((v or {}).get("cards") or {})
            except Exception: pass
    return cards

def cmd_attach_redmine(a):
    """只讀 GET：卡片對應的 Redmine 單 → /issues/N.json?include=attachments → 卡片附檔；圖片下載（GET）後縮圖存 D1。"""
    import tempfile, ssl
    rs = _redmine_mod(); key = os.environ.get("REDMINE_API_KEY") or ""
    if not key: raise SystemExit("缺少環境變數 REDMINE_API_KEY")
    only = _arg(a, "--wf"); dry = "--dry-run" in a
    todos = {t["id"]: t for t in api("GET", "/todos")["todos"]}
    cards = _redmine_card_issues(); items = []
    for wf, issues in cards.items():
        if only and wf != only: continue
        t = todos.get(wf)
        if not t or (t.get("status") == "已關閉" and not only): continue
        for iss in issues or []:
            iid = iss.get("id")
            if not iid: continue
            j = rs.rm_get(f"/issues/{int(iid)}.json?include=attachments", allow_404=True) or {}
            for att in ((j.get("issue") or {}).get("attachments") or []):
                url = f"https://redmine.example.com/attachments/{att['id']}"
                it = {"todo_id": wf, "name": att.get("filename") or f"attachment-{att['id']}", "url": url, "source": "redmine",
                      "mime": att.get("content_type") or "", "size": att.get("filesize") or 0, "ext_key": f"redmine:{att['id']}:{wf}",
                      "note": f"Redmine #{iid}" + (f"｜{att.get('description')}" if att.get("description") else "")}
                if str(it["mime"]).startswith("image/") and att.get("content_url") and int(att.get("filesize") or 0) < 15_000_000 and not dry:
                    try:
                        req = urllib.request.Request(att["content_url"], headers={"X-Redmine-API-Key": key, "User-Agent": "ops-kb-todo-sync/1"})
                        with urllib.request.urlopen(req, context=rs._ssl_ctx(), timeout=60) as r:
                            data = r.read()
                        fd, tmp = tempfile.mkstemp(suffix=os.path.splitext(it["name"])[1] or ".img"); os.write(fd, data); os.close(fd)
                        it["file"] = tmp
                    except Exception as e:
                        print(json.dumps({"redmine_download_error": str(e)[:200], "attachment": att["id"]}, ensure_ascii=False))
                items.append(it)
    print(json.dumps({"redmine_attachments_found": len(items), "cards": sorted({i['todo_id'] for i in items})}, ensure_ascii=False))
    if dry or not items: return items
    res = _att_post([_att_item(i) for i in items])
    for i in items:
        if i.get("file"):
            try: os.remove(i["file"])
            except OSError: pass
    return res

def cmd_attach(a):
    sub = a[0] if a else "list"
    if sub == "list":
        q = f"?todo_id={_arg(a, '--wf')}" if "--wf" in a else ""
        r = api("GET", "/attachments" + q)
        for x in r["attachments"]:
            print(f"#{x['id']}｜{x['todo_id']}｜{x['source']}｜{x['kind']}｜{x['name']}｜{x['url']}" + ("｜🖼 縮圖" if x.get("thumb_url") else ""))
        if not r["attachments"]: print("（沒有附檔）")
        return r
    if sub == "add":
        x = {"todo_id": _arg(a, "--wf"), "name": _arg(a, "--name"), "url": _arg(a, "--url"), "source": _arg(a, "--source", "url"), "mime": _arg(a, "--mime", ""),
             "size": _arg(a, "--size", 0), "file": _arg(a, "--file"), "thumb_url": _arg(a, "--thumb-url"), "ext_key": _arg(a, "--ext-key"), "note": _arg(a, "--note")}
        if not (x["todo_id"] and x["name"] and x["url"]): raise SystemExit("用法：attach add --wf WF-xxx --name 檔名 --url https://… [--source gmail|drive|redmine|url] [--file 圖片]")
        return _att_post([_att_item(x)])
    if sub == "import":
        items = json.load(open(_arg(a, "--file"), encoding="utf-8"))
        return _att_post([_att_item(x) for x in (items if isinstance(items, list) else items.get("items", []))])
    if sub == "redmine": return cmd_attach_redmine(a[1:])
    if sub == "rm":
        print(json.dumps(api("DELETE", f"/attachments/{int(a[1])}"), ensure_ascii=False)); return
    raise SystemExit("attach 子命令：list／add／import／redmine／rm")

def cmd_refresh_status():
    print(json.dumps(api("GET", "/refresh"), ensure_ascii=False, indent=1))


if __name__ == "__main__":
    a = sys.argv[1:] or ["-h"]
    if a[0] == "push": cmd_push(dry_run="--dry-run" in a)
    elif a[0] == "pull": cmd_pull()
    elif a[0] == "export": ENV = env(); cmd_export()
    elif a[0] == "restore": cmd_restore(a[a.index("--file") + 1] if "--file" in a else os.path.join(EXPORT_DIR, "todos.json"))
    elif a[0] == "meta": cmd_meta(a[a.index("--summary") + 1] if "--summary" in a else "")
    elif a[0] == "sync": cmd_pull(); cmd_push(); ENV = env(); cmd_export()
    elif a[0] == "instructions": cmd_instructions(a[1:])
    elif a[0] == "replies": cmd_replies(a[1:])
    elif a[0] == "gcal": cmd_gcal()
    elif a[0] in ("gmail-map", "gmail_map"): cmd_gmail_map(dry_run="--dry-run" in a)
    elif a[0] == "redmine": cmd_redmine()
    elif a[0] == "usage": cmd_usage(a[1:])
    elif a[0] == "attach": cmd_attach(a[1:])
    elif a[0] in ("refresh-status", "refresh_status"): cmd_refresh_status()
    elif a[0] in ("weekly-set", "weekly_set"):
        cmd_weekly_set(a[1] if len(a) > 1 else "")
    elif a[0] in ("weekly-get", "weekly_get"):
        cmd_weekly_get()
    elif a[0] in ("nonwork-get", "nonwork_get"): cmd_nonwork("get", a[1:])
    elif a[0] in ("nonwork-add", "nonwork_add"): cmd_nonwork("add", a[1:])
    elif a[0] in ("nonwork-rm", "nonwork_rm"): cmd_nonwork("rm", a[1:])
    else: print(__doc__)
