#!/usr/bin/env python3
"""新聞候選池補充：把 X 工具抓回來的原始 JSON（search_posts_all／get_users_timeline／get_users_posts／search_news）
整理成新聞候選，去重後 POST /api/news。只讀 X，不做任何互動。token 由 tools/todo_sync.py 從 secrets/todo_panel.env 讀，不印出。

用法：
  python3 tools/news_ingest.py RAW1.json [RAW2.json ...] [--label 檔名=主題 ...] [--titles titles.json] [--drop ids.txt]
                               [--dry-run] [--out candidates.json] [--max 120] [--pool]
  python3 tools/news_ingest.py --pool        # 只看候選池狀態（GET /api/news/pool）

- RAW 檔可以是 MCP write_to_file 產生的檔（外層有 <cursor_untrusted_data…> 標記也行），內容需是 X API v2 回應（data＋includes）。
- 檔名含 timeline → 主題「我的首頁」；也可用 --label s_wifi.json=Wi-Fi,SiliconVendor 指定主題。
- 標題：中文帖自動轉繁體（OpenCC s2twp），取第一句；英日文帖若 --titles 有給繁中標題就用，否則標成「（英文原文）…」。
- 圖片：photo 存 pbs.twimg.com 原圖網址（前端加 ?name=medium 顯示、?name=orig 放大）；video／animated_gif 存封面圖，點了連到原文。
- 過濾：無文字且無圖、太短（<12 字）、敏感標記（possibly_sensitive）、--drop 名單、被 負責人 打到 −6 以下的作者。
"""
import argparse, glob, json, math, os, re, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import todo_sync as t

try:
    from opencc import OpenCC
    _cc = OpenCC("s2twp")
    def to_tw(s): return _cc.convert(s)
except Exception:  # pip install --user --break-system-packages opencc-python-reimplemented
    def to_tw(s): return s

KW_TOPICS = [
    ("Wi-Fi", r"wi-?fi|802\.11|wlan|無線網路|无线网络|router|路由"),
    ("SiliconVendor", r"siliconvendor|SiliconVendor|snapdragon|驍龍|骁龙"),
    ("Wi-Fi sensing", r"sensing|\bcsi\b|\bcfr\b|channel state|感知"),
    ("嵌入式", r"esp32|openwrt|embedded|嵌入式|linux kernel|firmware|韌體|固件|raspberry|單晶片"),
    ("半導體", r"台積|台积|tsmc|nvidia|輝達|英伟达|半導體|半导体|晶片|芯片|\bchip"),
    ("AI工具", r"\bai\b|gpt|claude|gemini|grok|llm|agent|codex|antigravity|模型|人工智慧|人工智能|大模型"),
    ("YouTube", r"youtube|youtuber|頻道|频道|影片經營|creator"),
    ("投資", r"台股|美股|股市|crypto|比特幣|比特币|btc|eth|投資|投资|etf"),
    ("奇聞", r"奇聞|奇闻|離奇|离奇|罕見|罕见|驚人|惊人|不可思議|不可思议|冷知識|冷知识|weird|bizarre|viral|odd"),
    ("職場成長", r"職場|职场|成長|成长|認知|认知|老闆|老板|升職|升职|自律|習慣|习惯"),
]

LANGS = {"zh", "en", "ja", "zh-tw", "zh-cn"}
# 不放進候選：性暗示、仇恨字眼、明顯詐騙導流（負責人 也可以在網頁按「不感興趣」讓同作者降權）
BLOCK = re.compile(r"妹妹|水蛇腰|瑜伽褲|瑜珈褲|美女|寫真|写真|福利姬|新作です|💋|nsfw|onlyfans|人渣|🦍|約炮|约炮|色情|成人影|博彩|娛樂城|返佣|空投|airdrop|pump", re.I)

def load(path):
    s = open(path, encoding="utf-8").read()
    s = s[s.index("{"): s.rindex("}") + 1]
    return json.loads(s, strict=False)

def first_line(s, n=70):
    s = re.sub(r"https?://t\.co/\S+", "", s).strip()
    segs = [x.strip() for x in re.split(r"[\n。！？!?]+", s) if x.strip()]
    out = ""
    for x in segs:
        out = (out + "｜" + x) if out else x
        if len(re.sub(r"[^\w]", "", out)) >= 12: break
    s = out or s[:n]
    return (s[:n] + "…") if len(s) > n else s

def topics_for(text, base):
    out = list(base)
    low = text.lower()
    for name, rx in KW_TOPICS:
        if re.search(rx, low) and name not in out: out.append(name)
    return out[:6] or ["其他"]

def post_items(d, label_topics, titles, drop, bad_authors):
    inc = d.get("includes", {}) or {}
    media = {m["media_key"]: m for m in inc.get("media", []) or []}
    users = {u["id"]: u for u in inc.get("users", []) or []}
    out = []
    for p in d.get("data", []) or []:
        pid = p["id"]
        if pid in drop or p.get("possibly_sensitive"): continue
        txt = ((p.get("note_post") or p.get("note_tweet") or {}).get("text") or p.get("text") or "").strip()
        u = users.get(p.get("author_id"), {})
        handle = "@" + u["username"] if u.get("username") else ""
        if handle and bad_authors.get(handle, 0) <= -6: continue
        ms = []
        for k in (p.get("attachments") or {}).get("media_keys", []) or []:
            m = media.get(k)
            if not m: continue
            if m["type"] == "photo" and m.get("url"):
                ms.append({"type": "photo", "url": m["url"], "w": m.get("width"), "h": m.get("height"), "alt": (m.get("alt_text") or "")[:300]})
            elif m.get("preview_image_url"):
                ms.append({"type": m["type"], "url": m["preview_image_url"], "w": m.get("width"), "h": m.get("height"), "alt": (m.get("alt_text") or "")[:300]})
        clean = re.sub(r"https?://t\.co/\S+", "", txt).strip()
        if len(clean) < 12 and not ms: continue
        lang = p.get("lang") or ""
        if lang not in LANGS or BLOCK.search(clean): continue
        body = to_tw(clean) if lang.startswith("zh") or re.search(r"[\u4e00-\u9fff]", clean) and lang not in ("ja",) else clean
        key = "x-post:" + pid
        if key in titles: title = titles[key]
        elif lang.startswith("zh"): title = first_line(body)
        else: title = "（" + {"en": "英文", "ja": "日文"}.get(lang, lang or "外文") + "原文）" + first_line(clean, 60)
        img = ""
        if ms: img = ms[0]["url"] + ("?name=large" if ms[0]["type"] == "photo" else "")
        pm = p.get("public_metrics") or {}
        out.append({
            "ext_key": key, "source": "X", "author": handle, "title": title[:300],
            "summary": (body if len(body) <= 600 else body[:600] + "…")[:2000],
            "body": body[:4000], "url": p.get("url") or f"https://x.com/i/status/{pid}",
            "image": img, "media": ms[:4], "lang": lang,
            "metrics": {k: pm.get(k, 0) for k in ("like_count", "repost_count", "retweet_count", "reply_count", "quote_count", "bookmark_count", "impression_count") if k in pm},
            "topics": topics_for(clean + " " + body, label_topics), "published_at": p.get("created_at", ""),
        })
    return out

def post_media_map(d):
    """post id -> 第一張可顯示的 media（給 search_news 的 cluster_posts_results 配圖）。"""
    inc = d.get("includes", {}) or {}
    media = {m["media_key"]: m for m in inc.get("media", []) or []}
    out = {}
    for p in d.get("data", []) or []:
        if p.get("possibly_sensitive"): continue
        ms = []
        for k in (p.get("attachments") or {}).get("media_keys", []) or []:
            m = media.get(k)
            if not m: continue
            u = m.get("url") if m["type"] == "photo" else m.get("preview_image_url")
            if u: ms.append({"type": m["type"], "url": u, "w": m.get("width"), "h": m.get("height"), "alt": (m.get("alt_text") or "")[:300]})
        if ms: out[p["id"]] = ms
    return out

_seen_news_words = []
def news_items(d, label_topics, drop, titles=None, pmedia=None):
    titles, pmedia = titles or {}, pmedia or {}
    out = []
    for n in d.get("data", []) or []:
        nid = n.get("id") or n.get("rest_id")
        if not nid or nid in drop: continue
        name = n.get("name") or ""; summ = n.get("summary") or n.get("hook") or ""
        if not (name or summ): continue
        if BLOCK.search(name + " " + summ): continue
        ms = []
        for c in n.get("cluster_posts_results") or []:
            ms = pmedia.get(c.get("post_id") or c.get("id") or "", [])
            if ms: break
        key = "x-news:" + nid
        words = set(re.findall(r"[a-z]{4,}", name.lower()))
        if any(len(words & w) / max(1, len(words | w)) > 0.3 for w in _seen_news_words): continue
        _seen_news_words.append(words)
        title = titles.get(key) or ("（X 彙整・英文）" + name if not re.search(r"[\u4e00-\u9fff]", name) else to_tw(name))
        out.append({"ext_key": key, "source": "X", "author": "X 新聞", "title": title[:300],
                    "summary": ("X 彙整（平台對貼文的整理，可能隨時間變動）：" + summ)[:2000], "body": (name + "\n" + summ)[:4000],
                    "url": n.get("url") or f"https://x.com/i/trending/{nid}", "image": (ms[0]["url"] + ("?name=large" if ms[0]["type"] == "photo" else "")) if ms else "", "media": ms[:4], "lang": "en",
                    "topics": topics_for(name + " " + summ, label_topics), "published_at": n.get("updated_at", ""), "_rank": len(out)})
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("raw", nargs="*")
    ap.add_argument("--label", action="append", default=[])
    ap.add_argument("--media-only", action="append", default=[], help="只拿來給 X 新聞配圖的貼文檔（get_posts_by_ids 結果），本身不當候選")
    ap.add_argument("--titles"); ap.add_argument("--drop"); ap.add_argument("--out")
    ap.add_argument("--max", type=int, default=150); ap.add_argument("--dry-run", action="store_true"); ap.add_argument("--pool", action="store_true")
    a = ap.parse_args()
    if a.pool and not a.raw:
        print(json.dumps(t.api("GET", "/news/pool"), ensure_ascii=False, indent=1)); return
    labels = {}
    for l in a.label:
        f, _, tp = l.partition("="); labels[os.path.basename(f)] = [x for x in tp.split(",") if x]
    titles = json.load(open(a.titles, encoding="utf-8")) if a.titles else {}
    drop = set(open(a.drop).read().split()) if a.drop else set()
    drop = {x.replace("x-post:", "").replace("x-news:", "") for x in drop}
    try:
        pr = t.api("GET", "/news/pool"); bad = (pr.get("prefs") or {}).get("author", {})
    except BaseException: bad = {}
    items, seen = [], set()
    pmedia = {}
    for f in list(a.raw) + list(a.media_only):
        try: pmedia.update(post_media_map(load(f)))
        except Exception: pass
    for f in a.raw:
        d = load(f); base = os.path.basename(f)
        lt = labels.get(base, ["我的首頁"] if "timeline" in base else [])
        is_news = bool(d.get("data")) and "name" in (d["data"][0] or {}) and "text" not in d["data"][0]
        for it in (news_items(d, lt, drop, titles, pmedia) if is_news else post_items(d, lt, titles, drop, bad)):
            if it["ext_key"] in seen: continue
            seen.add(it["ext_key"]); items.append(it)
    # 粗排：有圖優先、互動數高優先，截到 --max
    def q(it):
        m = it.get("metrics") or {}
        return (1 if it["media"] else 0) * 2 + math.log10(1 + m.get("like_count", 0) + 2 * (m.get("repost_count", 0) or m.get("retweet_count", 0)) + 2 * m.get("bookmark_count", 0))
    items.sort(key=q, reverse=True)
    # 每位作者最多 4 則，避免洗版
    per, kept = {}, []
    for it in items:
        per[it["author"]] = per.get(it["author"], 0) + 1
        if it["author"] == "X 新聞" or per[it["author"]] <= 4: kept.append(it)
    news = sorted([i for i in kept if i["author"] == "X 新聞" and i["media"]], key=lambda i: i.get("_rank", 0))[: max(0, a.max // 6)]
    posts = [i for i in kept if i["author"] != "X 新聞"][: a.max - len(news)]
    items = posts + news
    for i in items: i.pop("_rank", None)
    if a.out: json.dump(items, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(f"候選 {len(items)} 則（有圖 {sum(1 for i in items if i['media'])}）")
    if a.dry_run: return
    tot = {"created": 0, "updated": 0, "unchanged": 0, "errors": [], "embedded": 0}
    for i in range(0, len(items), 40):
        r = t.api("POST", "/news", {"items": items[i:i + 40]})
        for k in ("created", "updated", "unchanged"): tot[k] += len(r.get(k, []))
        tot["errors"] += r.get("errors", []); tot["embedded"] += int(r.get("embedded", 0) or 0)
        if r.get("embed_error"): tot["embed_error"] = r["embed_error"]
    print(json.dumps(tot, ensure_ascii=False))
    print(json.dumps(t.api("GET", "/news/pool").get("pool"), ensure_ascii=False))

if __name__ == "__main__":
    main()
