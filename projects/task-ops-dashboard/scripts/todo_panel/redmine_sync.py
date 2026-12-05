#!/usr/bin/env python3
"""掃描示範團隊 Redmine 單據狀態，寫入待辦網頁 D1 meta（只讀 GET，不改單、不留言）。

用法（在 ops-kb 目錄，環境需有 REDMINE_API_KEY）：
  python3 tools/todo_sync.py redmine
  python3 tools/todo_panel/redmine_sync.py

絕對不要印出或寫入 API 金鑰。只對 redmine.example.com 做 GET。
"""
from __future__ import annotations

import json, os, re, ssl, sys, tempfile, urllib.error, urllib.parse, urllib.request
import datetime as dt
from zoneinfo import ZoneInfo

TPE = ZoneInfo("Asia/Taipei")
RM = "https://redmine.example.com"
LEAD_UID = int(os.environ.get("REDMINE_USER_ID", "1001"))
BATCH = 80
CLOSED_NAMES = {
    "closed", "rejected", "cancelled", "canceled", "resolved", "rejected.",
    "已關閉", "已拒絕", "已取消", "已解決", "關閉", "拒絕",
}
BAD_PREFIX = re.compile(r"(?i)(?:pr|gerrit|heatmap|github|pull\s*request)\s*$")

# GoDaddy Secure CA - G2（公開中繼憑證，不是密鑰）
_PEM_BESIDE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "gdig2.pem")


def _scrub(s: str) -> str:
    key = os.environ.get("REDMINE_API_KEY") or ""
    if key and key in s:
        s = s.replace(key, "[redacted]")
    return s


def _ssl_ctx():
    try:
        import certifi
        ca = certifi.where()
    except Exception:
        ca = ssl.get_default_verify_paths().cafile
    pem = ""
    if os.path.isfile(_PEM_BESIDE):
        pem = open(_PEM_BESIDE, encoding="utf-8").read()
    if pem and ca:
        fd, path = tempfile.mkstemp(prefix="rm-ca-", suffix=".pem")
        try:
            with os.fdopen(fd, "w") as f:
                f.write(open(ca, encoding="utf-8").read())
                f.write("\n")
                f.write(pem)
            ctx = ssl.create_default_context(cafile=path)
            ctx._rm_tmp = path  # keep for process lifetime
            return ctx
        except Exception:
            try:
                os.unlink(path)
            except Exception:
                pass
    # 伺服器缺中繼憑證時的備援（等同 curl -k）
    return ssl._create_unverified_context()


def card_text(t: dict) -> str:
    parts = [
        t.get("title") or "",
        t.get("progress") or "",
        t.get("next_step") or "",
        t.get("deadline_note") or "",
    ]
    for s in t.get("sources") or []:
        if isinstance(s, dict):
            parts.append(s.get("label") or "")
            parts.append(s.get("url") or "")
        else:
            parts.append(str(s))
    return "\n".join(parts)


def extract_issue_ids(text: str) -> list[int]:
    """從文字抓 Redmine 編號，排除 PR／Gerrit／heatmap 等。"""
    if not text:
        return []
    ids: set[int] = set()
    for m in re.finditer(r"https?://redmine\.example\.com/issues/(\d+)", text, re.I):
        ids.add(int(m.group(1)))
    # #1234 以及 #1234/5678/#9012、#1023~#1025 這類連續編號
    for m in re.finditer(r"#(\d{3,6})((?:\s*[\/、,~－–-]\s*#?\d{3,6})*)", text):
        prefix = text[max(0, m.start() - 24):m.start()]
        if BAD_PREFIX.search(prefix):
            continue
        ids.add(int(m.group(1)))
        tail = m.group(2) or ""
        for n in re.findall(r"\d{3,6}", tail):
            ids.add(int(n))
    return sorted(ids)


def _todo_api():
    # reuse todo_sync without printing env
    here = os.path.dirname(os.path.abspath(__file__))
    tools = os.path.dirname(here)
    if tools not in sys.path:
        sys.path.insert(0, tools)
    import todo_sync
    return todo_sync


def rm_get(path_qs: str, allow_404: bool = False):
    if not path_qs.startswith("/"):
        path_qs = "/" + path_qs
    key = os.environ.get("REDMINE_API_KEY") or ""
    if not key:
        raise SystemExit("缺少環境變數 REDMINE_API_KEY")
    req = urllib.request.Request(
        RM + path_qs,
        method="GET",
        headers={
            "X-Redmine-API-Key": key,
            "User-Agent": "task-ops-dashboard-redmine-sync/1",
            "Accept": "application/json",
        },
    )
    try:
        with urllib.request.urlopen(req, context=_ssl_ctx(), timeout=45) as r:
            return json.loads(r.read().decode())
    except urllib.error.HTTPError as e:
        if allow_404 and e.code == 404:
            return None
        raise SystemExit(f"Redmine GET 失敗：HTTP {e.code}") from None
    except Exception as e:
        raise SystemExit("Redmine GET 失敗：" + _scrub(str(e))[:200]) from None


def fetch_issues_by_ids(ids: list[int]) -> dict[int, dict]:
    out: dict[int, dict] = {}
    uniq = sorted(set(ids))
    for i in range(0, len(uniq), BATCH):
        chunk = uniq[i:i + BATCH]
        q = ",".join(str(x) for x in chunk)
        data = rm_get(f"/issues.json?issue_id={q}&status_id=*&limit={len(chunk)}")
        for it in data.get("issues") or []:
            rec = _norm_issue(it)
            out[rec["id"]] = rec
    return out


def fetch_assigned(uid: int = LEAD_UID) -> list[dict]:
    items: list[dict] = []
    offset, limit = 0, 100
    while True:
        data = rm_get(
            f"/issues.json?assigned_to_id={uid}&status_id=*&limit={limit}&offset={offset}&sort=updated_on:desc"
        )
        batch = data.get("issues") or []
        for it in batch:
            items.append(_norm_issue(it))
        total = int(data.get("total_count") or 0)
        offset += len(batch)
        if not batch or offset >= total:
            break
    return items


def _norm_issue(it: dict) -> dict:
    st = it.get("status") or {}
    name = str(st.get("name") or "").strip()
    if "is_closed" in st:
        closed = bool(st.get("is_closed"))
    else:
        closed = name.lower() in CLOSED_NAMES
    asg = it.get("assigned_to") or {}
    return {
        "id": int(it.get("id") or 0),
        "status": name or "?",
        "is_closed": closed,
        "assigned_to": str(asg.get("name") or "")[:80],
        "assigned_to_id": int(asg["id"]) if asg.get("id") is not None else None,
        "updated_on": str(it.get("updated_on") or ""),
        "created_on": str(it.get("created_on") or ""),
        "subject": str(it.get("subject") or "")[:160],
        "due_date": str(it.get("due_date") or "")[:10],
    }


def _compact_issue(rec: dict) -> dict:
    return {
        "id": rec["id"],
        "status": rec["status"],
        "is_closed": rec["is_closed"],
        "assigned_to": rec.get("assigned_to") or "",
        "assigned_to_id": rec.get("assigned_to_id"),
        "updated_on": rec.get("updated_on") or "",
        "due_date": rec.get("due_date") or "",
    }


def _split_meta(obj: dict, prefix: str = "redmine_status", limit: int = 18000) -> dict:
    raw = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    if len(raw) <= limit:
        return {prefix: raw}
    # split by cards
    cards = dict(obj.get("cards") or {})
    keys = list(cards.keys())
    out, n, start = {}, 0, 0
    while start < len(keys):
        chunk = {}
        i = start
        while i < len(keys):
            trial = dict(chunk, **{keys[i]: cards[keys[i]]})
            part = {"v": obj.get("v", 1), "scanned_at": obj.get("scanned_at"), "cards": trial}
            if n == 0:
                part["unmatched_n"] = obj.get("unmatched_n")
            s = json.dumps(part, ensure_ascii=False, separators=(",", ":"))
            if chunk and len(s) > limit:
                break
            chunk = trial
            i += 1
        name = prefix if n == 0 else f"{prefix}_{n+1}"
        part = {"v": obj.get("v", 1), "scanned_at": obj.get("scanned_at"), "cards": chunk}
        if n == 0:
            part["unmatched_n"] = obj.get("unmatched_n")
        out[name] = json.dumps(part, ensure_ascii=False, separators=(",", ":"))
        n += 1
        start = i
    return out



def _iter_issues(qs: str) -> list[dict]:
    items: list[dict] = []
    offset, limit = 0, 100
    while True:
        sep = "&" if "?" not in qs and qs else "&"
        path = qs if qs.startswith("/issues.json") else f"/issues.json?{qs}"
        if "limit=" not in path:
            path += f"{'&' if '?' in path else '?'}limit={limit}&offset={offset}&sort=updated_on:desc"
        else:
            path += f"&offset={offset}"
        data = rm_get(path)
        if not data:
            break
        batch = data.get("issues") or []
        items.extend(batch)
        total = int(data.get("total_count") or 0)
        offset += len(batch)
        if not batch or offset >= total:
            break
    return items



def assigned_on_from_issue(it: dict) -> tuple[str, str]:
    """指派給目前負責人的時間：journals 裡 assigned_to_id 最後一次改成該人；沒有就用 created_on。"""
    asg = it.get("assigned_to") or {}
    aid = asg.get("id")
    created = str(it.get("created_on") or "")
    if aid is None:
        return created, "created_on" if created else ""
    want = str(aid)
    times = []
    for j in it.get("journals") or []:
        for d in j.get("details") or []:
            name = str(d.get("name") or "")
            if name in ("assigned_to_id", "assigned_to") and str(d.get("new_value") or "") == want:
                ts = str(j.get("created_on") or "")
                if ts:
                    times.append(ts)
    if times:
        return max(times), "journal"
    return created, "created_on" if created else ""


def fetch_issue_full(iid: int) -> dict | None:
    data = rm_get(f"/issues/{int(iid)}.json?include=journals", allow_404=True)
    if not data:
        return None
    it = data.get("issue") or data
    return it if isinstance(it, dict) else None


def treat_closed(rec: dict) -> bool:
    """與現有邏輯一致，並明確把 Resolved 等視為已關。"""
    if rec.get("is_closed"):
        return True
    return str(rec.get("status") or "").lower() in CLOSED_NAMES


def _user_blob(u: dict) -> str:
    return " ".join(str(u.get(k) or "") for k in ("firstname", "lastname", "login", "name"))


def _is_membera_name(s: str) -> bool:
    s = s or ""
    if "成員甲" in s:
        return True
    return bool(re.search(r"(^|[^A-Za-z])membera([^A-Za-z]|$)", s, re.I))


def _is_memberb_name(s: str) -> bool:
    s = s or ""
    return "memberb" in s.lower() or "成員乙" in s


def _user_rec(u: dict, label: str) -> dict:
    name = (
        u.get("name")
        or f"{u.get('firstname') or ''} {u.get('lastname') or ''}".strip()
        or u.get("login")
        or label
    )
    return {"id": int(u["id"]), "name": str(name)[:80], "label": label}


def resolve_wb_users() -> dict:
    """用 GET 找出 MemberA、MemberB 的使用者 id。先 /users.json，再從單據 assigned_to 與專案 memberships 補。"""
    found: dict[str, dict] = {}

    def consider(u: dict) -> None:
        if not u or u.get("id") is None:
            return
        blob = _user_blob(u)
        if _is_membera_name(blob) and "MemberA" not in found:
            found["MemberA"] = _user_rec(u, "MemberA")
        if _is_memberb_name(blob) and "MemberB" not in found:
            found["MemberB"] = _user_rec(u, "MemberB")

    for q in ("membera", "memberb", "成員甲", "成員乙"):
        data = rm_get(f"/users.json?name={urllib.parse.quote(q)}&limit=100", allow_404=True) or {}
        for u in data.get("users") or []:
            consider(u)
        if len(found) == 2:
            return found

    offset = 0
    while True:
        data = rm_get(f"/users.json?limit=100&offset={offset}", allow_404=True) or {}
        users = data.get("users") or []
        for u in users:
            consider(u)
        total = int(data.get("total_count") or 0)
        offset += len(users)
        if not users or offset >= total or len(found) == 2:
            break
    if len(found) == 2:
        return found

    offset = 0
    while True:
        data = rm_get(f"/issues.json?status_id=open&limit=100&offset={offset}&sort=updated_on:desc")
        batch = data.get("issues") or []
        for it in batch:
            consider(it.get("assigned_to") or {})
            consider(it.get("author") or {})
        total = int(data.get("total_count") or 0)
        offset += len(batch)
        if not batch or offset >= total or len(found) == 2:
            break
    if len(found) == 2:
        return found

    pids: set[int] = set()
    for it in _iter_issues(f"assigned_to_id={LEAD_UID}&status_id=*"):
        proj = it.get("project") or {}
        if proj.get("id") is not None:
            pids.add(int(proj["id"]))
    for pid in sorted(pids):
        data = rm_get(f"/projects/{pid}/memberships.json?limit=100", allow_404=True) or {}
        for mem in data.get("memberships") or []:
            consider(mem.get("user") or {})
        if len(found) == 2:
            break
    return found


def fetch_open_assigned(uid: int) -> list[dict]:
    recs = []
    for it in _iter_issues(f"assigned_to_id={uid}&status_id=open"):
        rec = _norm_issue(it)
        rec["subject"] = rec.get("subject") or str(it.get("subject") or "")[:160]
        rec["_author"] = it.get("author") or {}
        if not treat_closed(rec):
            recs.append(rec)
    return recs


def lead_related_open_ids() -> dict[int, list[str]]:
    out: dict[int, list[str]] = {}
    for kind, qs in (
        ("assigned_to_lead", f"assigned_to_id={LEAD_UID}&status_id=open"),
        ("authored_by_lead", f"author_id={LEAD_UID}&status_id=open"),
        ("watched_by_lead", f"watcher_id={LEAD_UID}&status_id=open"),
    ):
        for it in _iter_issues(qs):
            rec = _norm_issue(it)
            if treat_closed(rec):
                continue
            out.setdefault(rec["id"], [])
            if kind not in out[rec["id"]]:
                out[rec["id"]].append(kind)
    return out


def involvement_reasons(it: dict, target: dict[int, str]) -> list[str]:
    reasons: list[str] = []
    asg = it.get("assigned_to") or {}
    if asg.get("id") in target:
        reasons.append(f"assigned:{target[int(asg['id'])]}")
    au = it.get("author") or {}
    if au.get("id") in target:
        reasons.append(f"author:{target[int(au['id'])]}")
    for w in it.get("watchers") or []:
        if w.get("id") in target:
            reasons.append(f"watcher:{target[int(w['id'])]}")
    journals = it.get("journals") or []
    if journals:
        last = max(journals, key=lambda j: int(j.get("id") or 0))
        u = last.get("user") or {}
        if u.get("id") in target:
            reasons.append(f"latest_journal:{target[int(u['id'])]}")
    return reasons


def _split_list_meta(obj: dict, prefix: str = "redmine_tracking", limit: int = 18000, leftover: int = 5) -> dict:
    raw = json.dumps(obj, ensure_ascii=False, separators=(",", ":"))
    out: dict[str, str] = {}
    items = list(obj.get("items") or [])
    if len(raw) <= limit:
        out[prefix] = raw
        start_n = 2
    else:
        n, start = 0, 0
        while start < len(items):
            chunk: list[dict] = []
            i = start
            while i < len(items):
                trial = chunk + [items[i]]
                part = {"v": obj.get("v", 1), "scanned_at": obj.get("scanned_at"), "items": trial}
                if n == 0:
                    part["users"] = obj.get("users")
                s = json.dumps(part, ensure_ascii=False, separators=(",", ":"))
                if chunk and len(s) > limit:
                    break
                chunk = trial
                i += 1
            name = prefix if n == 0 else f"{prefix}_{n+1}"
            part = {"v": obj.get("v", 1), "scanned_at": obj.get("scanned_at"), "items": chunk}
            if n == 0:
                part["users"] = obj.get("users")
            out[name] = json.dumps(part, ensure_ascii=False, separators=(",", ":"))
            n += 1
            start = i
        start_n = n + 1
    empty = json.dumps({"v": obj.get("v", 1), "scanned_at": obj.get("scanned_at"), "items": []}, ensure_ascii=False, separators=(",", ":"))
    for i in range(start_n, leftover + 1):
        out[f"{prefix}_{i}"] = empty
    return out


def scan_tracking(todos: list[dict], scanned_at: str) -> dict:
    users = resolve_wb_users()
    target = {int(u["id"]): label for label, u in users.items()}
    by_issue: dict[int, list[str]] = {}
    for t in todos:
        for i in extract_issue_ids(card_text(t)):
            by_issue.setdefault(i, []).append(t["id"])

    items_by_id: dict[int, dict] = {}

    def upsert(rec: dict, reasons: list[str], lead_src: list[str] | None = None) -> None:
        if treat_closed(rec) or not rec.get("id"):
            return
        iid = int(rec["id"])
        cur = items_by_id.get(iid)
        if not cur:
            cur = {
                "id": iid,
                "subject": str(rec.get("subject") or "")[:160],
                "status": rec.get("status") or "",
                "assigned_to": rec.get("assigned_to") or "",
                "assigned_to_id": rec.get("assigned_to_id"),
                "updated_on": rec.get("updated_on") or "",
                "created_on": rec.get("created_on") or "",
                "assigned_on": rec.get("assigned_on") or "",
                "assigned_on_src": rec.get("assigned_on_src") or "",
                "due_date": rec.get("due_date") or "",
                "url": f"{RM}/issues/{iid}",
                "reasons": [],
                "who": [],
                "wf": list(by_issue.get(iid) or []),
                "owner": [],
            }
            items_by_id[iid] = cur
        for r in reasons or []:
            if r not in cur["reasons"]:
                cur["reasons"].append(r)
            who = r.split(":", 1)[-1] if ":" in r else ""
            if who in ("MemberA", "MemberB") and who not in cur["who"]:
                cur["who"].append(who)
        for k in lead_src or []:
            if k not in cur["owner"]:
                cur["owner"].append(k)

    for label, u in users.items():
        for rec in fetch_open_assigned(u["id"]):
            upsert(rec, [f"assigned:{label}"])

    for iid, src in lead_related_open_ids().items():
        if iid in items_by_id:
            for k in src:
                if k not in items_by_id[iid]["owner"]:
                    items_by_id[iid]["owner"].append(k)
            continue
        data = rm_get(f"/issues/{iid}.json?include=watchers,journals", allow_404=True)
        if not data:
            continue
        it = data.get("issue") or data
        rec = _norm_issue(it)
        reasons = involvement_reasons(it, target)
        if reasons:
            upsert(rec, reasons, src)

    for cur in items_by_id.values():
        name = cur.get("assigned_to") or ""
        if not (_is_membera_name(name) or _is_memberb_name(name)):
            continue
        it = fetch_issue_full(cur["id"])
        if not it:
            cur["created_on"] = cur.get("created_on") or ""
            cur["assigned_on"] = cur.get("assigned_on") or cur["created_on"]
            cur["assigned_on_src"] = cur.get("assigned_on_src") or ("created_on" if cur["assigned_on"] else "")
            continue
        rec = _norm_issue(it)
        cur["created_on"] = rec.get("created_on") or str(it.get("created_on") or cur.get("created_on") or "")
        cur["assigned_to"] = rec.get("assigned_to") or cur.get("assigned_to") or ""
        cur["assigned_to_id"] = rec.get("assigned_to_id") if rec.get("assigned_to_id") is not None else cur.get("assigned_to_id")
        cur["updated_on"] = rec.get("updated_on") or cur.get("updated_on") or ""
        cur["status"] = rec.get("status") or cur.get("status") or ""
        ao, src = assigned_on_from_issue(it)
        cur["assigned_on"] = ao
        cur["assigned_on_src"] = src

    items = sorted(items_by_id.values(), key=lambda x: (x.get("assigned_on") or x.get("updated_on") or ""), reverse=True)
    shown = [x for x in items if not x.get("wf")]
    return {
        "v": 1,
        "scanned_at": scanned_at,
        "users": users,
        "items": items,
        "shown_n": len(shown),
        "skipped_wf_n": len(items) - len(shown),
    }


def run() -> dict:
    ts = todo_sync = _todo_api()
    todos = ts.api("GET", "/todos")["todos"]
    by_card: dict[str, list[int]] = {}
    all_ids: list[int] = []
    for t in todos:
        ids = extract_issue_ids(card_text(t))
        if ids:
            by_card[t["id"]] = ids
            all_ids.extend(ids)
    found = fetch_issues_by_ids(all_ids) if all_ids else {}
    assigned = fetch_assigned(LEAD_UID)
    scanned_at = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")

    cards_out = {}
    hidden, still_open = [], []
    titles = {t["id"]: t.get("title") or "" for t in todos}
    used_ids = set()
    for wid, ids in sorted(by_card.items()):
        recs = []
        for i in ids:
            if i in found:
                recs.append(_compact_issue(found[i]))
                used_ids.add(i)
            else:
                recs.append({"id": i, "status": "找不到", "is_closed": False, "assigned_to": "", "assigned_to_id": None, "updated_on": "", "due_date": ""})
        cards_out[wid] = recs
        known = [r for r in recs if r["status"] != "找不到"]
        row = {"id": wid, "title": titles.get(wid, ""), "issues": [{"id": r["id"], "status": r["status"], "is_closed": r["is_closed"]} for r in recs]}
        if known and all(r["is_closed"] for r in recs if r["status"] != "找不到") and all(r["status"] != "找不到" for r in recs):
            hidden.append(row)
        else:
            still_open.append(row)

    unmatched = []
    for rec in assigned:
        if rec["is_closed"]:
            continue
        if rec["id"] in used_ids:
            continue
        unmatched.append({
            "id": rec["id"],
            "subject": rec.get("subject") or "",
            "status": rec["status"],
            "updated_on": rec.get("updated_on") or "",
            "url": f"{RM}/issues/{rec['id']}",
        })

    payload = {"v": 1, "scanned_at": scanned_at, "cards": cards_out, "unmatched_n": len(unmatched)}
    meta = _split_meta(payload)
    tracking = scan_tracking(todos, scanned_at)
    meta.update(_split_list_meta(tracking))
    meta["redmine_scanned_at"] = scanned_at
    meta["updated_by"] = "redmine-sync"
    ts.api("PUT", "/meta", meta)

    report = {
        "scanned_at": scanned_at,
        "cards_with_issues": len(by_card),
        "issues_queried": len(set(all_ids)),
        "issues_found": len(found),
        "hidden_all_closed": hidden,
        "open_with_issues": still_open,
        "assigned_open_unmatched": unmatched,
        "wb_users": {k: {"id": v["id"], "name": v["name"]} for k, v in (tracking.get("users") or {}).items()},
        "tracking_found": tracking.get("items") and len(tracking["items"]) or 0,
        "tracking_shown": tracking.get("shown_n") or 0,
        "tracking_skipped_wf": [
            {"id": x["id"], "wf": x.get("wf"), "status": x.get("status"), "subject": x.get("subject")}
            for x in (tracking.get("items") or []) if x.get("wf")
        ],
        "tracking_issues": [
            {
                "id": x["id"],
                "subject": x.get("subject"),
                "status": x.get("status"),
                "assigned_to": x.get("assigned_to"),
                "due_date": x.get("due_date") or "",
                "reasons": x.get("reasons"),
                "owner": x.get("owner"),
                "wf": x.get("wf") or [],
            }
            for x in (tracking.get("items") or [])
        ],
    }
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return report


def _self_test() -> None:
    samples = {
        "Heatmap #2001：系統架構": [],
        "heatmap #2002：Team-B RD": [],
        "private-skills-repo PR #21（堡壘機": [],
        "PR #14（六個技能": [],
        "Gerrit #12345 無法合併": [],
        "Redmine #1012 DemoClient DEMO-X1": [1012],
        "並開 Redmine #1011 請 DemoClient": [1011, 1012],  # wait this string only has 1011
        "Bug #1003 Reopen": [1003],
        "Support #1013]": [1013],
        "Feature #1001 Urgent": [1001],
        "https://redmine.example.com/issues/1003": [1003],
        "弱點管理：#1014 CVE-2026-00001": [1014],
        "Apache；#1011/#1012 Apache": [1011, 1012],
        "RM #1021/#1022/#1023~#1025 報價": [1021, 1022, 1023, 1025],
        "Mesh 相關 #1031/1032/1022/1033/1034 合併": [1022, 1031, 1032, 1033, 1034],
        "DEV-A1 LED（#1001 Urgent Reopen）＋指示燈異常（#1002）": [1001, 1002],
        "無編號的一般待辦": [],
    }
    # fix the 1011-only case
    samples["並開 Redmine #1011 請 DemoClient"] = [1011]
    failed = []
    for text, want in samples.items():
        got = extract_issue_ids(text)
        if got != want:
            failed.append((text, want, got))
    if failed:
        raise SystemExit("extractor self-test failed: " + json.dumps(failed, ensure_ascii=False))
    print(json.dumps({"self_test": "ok", "cases": len(samples)}))


if __name__ == "__main__":
    if "--self-test" in sys.argv:
        _self_test()
    else:
        run()
