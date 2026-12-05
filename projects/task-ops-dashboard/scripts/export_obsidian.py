#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""將 ops-kb 分類知識庫匯出成 Obsidian vault，可重跑。

用法（在知識庫根目錄或任意目錄皆可）：

    python3 tools/export_obsidian.py
    python3 tools/export_obsidian.py \\
        --src /path/to/ops-kb \\
        --dst /workspace/obsidian/團隊郵件知識庫 \\
        --zip /workspace/obsidian/團隊郵件知識庫_obsidian.zip

預設：
  --src  本腳本所在目錄的上一層（ops-kb）
  --dst  /workspace/obsidian/團隊郵件知識庫
  --zip  /workspace/obsidian/團隊郵件知識庫_obsidian.zip

重跑時會重建 vault 內的 Markdown（保留既有 .obsidian/ 以免覆蓋使用者設定）。
不會複製 raw/（約 148MB）。郵件改以 Gmail URL + `raw:` 倉庫路徑引用。
不寄信、不標記已讀、不改 canvas、不推 GitHub。
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import shutil
import sys
import zipfile
from collections import defaultdict
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo
from urllib.parse import unquote, unquote_plus

TZ = ZoneInfo("Asia/Taipei")
DEFAULT_DST = Path("/workspace/obsidian/團隊郵件知識庫")
DEFAULT_ZIP = Path("/workspace/obsidian/團隊郵件知識庫_obsidian.zip")

GMAIL_BASE = "https://mail.google.com/mail/u/0/#all/"
GMAIL_ANY_RE = re.compile(
    r"https://mail\.google\.com/mail/u/[^#\s]*#(?:all|inbox|sent|search)/([0-9a-fA-F]+)",
    re.I,
)
MSG_ID_RE = re.compile(r"[0-9a-f]{12,}", re.I)
RAW_MAIL_RE = re.compile(
    r"(?:(?:\.\./)*)raw/mail/(\d{4}-\d{2})/(\d{4}-\d{2}-\d{2})_([0-9a-fA-F]{10,})\.md"
)
RAW_ATT_RE = re.compile(r"(?:(?:\.\./)*)raw/attachments/([0-9a-fA-F]{10,})/?")
STORE_RAW_MAIL = re.compile(
    r"raw/mail/(\d{4}-\d{2})/(\d{4}-\d{2}-\d{2})_([0-9a-fA-F]{10,})\.md"
)

# 標題列「更新：YYYY-MM-DD[ HH:MM]」
UPDATED_RE = re.compile(
    r"更新：(\d{4}-\d{2}-\d{2})(?:\s+(\d{2}:\d{2}))?"
)

CATEGORY_TAG = {
    "00_總覽": "總覽",
    "01_專案": "專案",
    "02_認證": "認證",
    "03_法規": "法規",
    "04_FW與版本": "FW",
    "05_議題": "議題",
    "06_安全": "安全",
    "07_組織與窗口": "組織",
    "08_會議": "會議",
    "09_時間線": "時間線",
    "10_SOP與知識": "SOP",
    "11_追蹤": "追蹤",
    "12_Playbook": "Playbook",
}

PROJECT_FOLDERS = {
    "DEV-A1": "DEV-A1",
    "DEV-B2": "DEV-B2",
    "DEV-B1": "DEV-B1",
    "DEV-A0": "DEV-A0",
    "DEV-C1_DEMO-361AX": "DEV-C1",
    "DEV-M1_DEMO-5001": "DEV-M1",
    "AFC_DEMO-130BE": "AFC",
    "HaLow_DEV-U3": "HaLow",
    "DemoISP_RegionA": "DemoISP",
    "DemoCtrl_Controller": "DemoCtrl",
    "Heatmap": "Heatmap",
    "LoRa": "LoRa",
}

# (regex, tag) — 從標題／路徑推標籤
KEYWORD_TAGS = [
    (re.compile(r"\bWFA\b|Wi-?Fi\s*[4567]|CID\s*WFA", re.I), "WFA"),
    (re.compile(r"\bOCV\b", re.I), "OCV"),
    (re.compile(r"\bMBO\b", re.I), "MBO"),
    (re.compile(r"\bDFS\b|雷達|wal_dfs", re.I), "DFS"),
    (re.compile(r"\bNCC\b|\bMRU\b", re.I), "NCC"),
    (re.compile(r"\bFCC\b|7115", re.I), "FCC"),
    (re.compile(r"\bCertJP\b|Carrier Sense|\bJP\b", re.I), "JP"),
    (re.compile(r"\bEMC\b|RE\s*10m", re.I), "EMC"),
    (re.compile(r"BSMI|安規", re.I), "BSMI"),
    (re.compile(r"\bNessus\b|CVE-|弱點|漏洞", re.I), "安全"),
    (re.compile(r"\bTFTP\b|sysupgrade|DemoOS|FW", re.I), "FW"),
    (re.compile(r"LabA", re.I), "LabA"),
    (re.compile(r"DemoClient", re.I), "DemoClient"),
]

import os as _os, sys as _sys
_sys.path.insert(0, _os.path.dirname(_os.path.abspath(__file__)))
import paymask  # 2026-11-15：只檢查付款資料

DATAVIEW_BLOCK = """## Dataview 查詢範例

在 Obsidian 啟用 [Dataview](https://github.com/blacksmithgu/obsidian-dataview) 社群外掛後，可直接查議題 frontmatter：

```dataview
TABLE priority AS 緊急度, project AS 專案, status AS 狀態, owner AS Owner, waiting AS 等待誰, updated AS 更新
FROM "05_議題"
WHERE priority
SORT priority ASC, updated DESC
```

只看 P0、且標記適合 AI 掃描程式碼者：

```dataview
TABLE project AS 專案, owner AS Owner, next_action AS 下一步, ai_scan_note AS 掃描說明
FROM "05_議題"
WHERE priority = "P0" AND ai_scan = true
```
"""


def now_taipei() -> datetime:
    return datetime.now(TZ)


def now_stamp() -> str:
    return now_taipei().strftime("%Y-%m-%d %H:%M")


def yaml_scalar(value) -> str:
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, float)) and not isinstance(value, bool):
        return str(value)
    if isinstance(value, date) and not isinstance(value, datetime):
        return value.isoformat()
    s = str(value)
    if s == "":
        return '""'
    # bare date
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", s):
        return s
    if re.fullmatch(r"[A-Za-z_][A-Za-z0-9_]*", s) and s.lower() not in {
        "true", "false", "null", "yes", "no", "on", "off", "y", "n",
    }:
        return s
    escaped = (
        s.replace("\\", "\\\\")
        .replace('"', '\\"')
        .replace("\n", "\\n")
        .replace("\r", "\\r")
        .replace("\t", "\\t")
    )
    return f'"{escaped}"'


def emit_frontmatter(fields: dict) -> str:
    lines = ["---"]
    for key, value in fields.items():
        if value is None:
            continue
        if isinstance(value, list):
            if not value:
                continue
            lines.append(f"{key}:")
            for item in value:
                lines.append(f"  - {yaml_scalar(item)}")
        else:
            lines.append(f"{key}: {yaml_scalar(value)}")
    lines.append("---")
    return "\n".join(lines) + "\n"


def protected_ranges(text: str, include_comments: bool = False) -> list[tuple[int, int]]:
    """程式碼區塊／行內 code 預設保護；HTML 註解預設仍可改連結。"""
    ranges: list[tuple[int, int]] = []
    for m in re.finditer(r"```[\s\S]*?```", text):
        ranges.append((m.start(), m.end()))
    for m in re.finditer(r"~~~[\s\S]*?~~~", text):
        ranges.append((m.start(), m.end()))
    for m in re.finditer(r"`[^`]*`", text):
        ranges.append((m.start(), m.end()))
    if include_comments:
        for m in re.finditer(r"<!--[\s\S]*?-->", text):
            ranges.append((m.start(), m.end()))
    return ranges


def is_protected(pos: int, ranges: list[tuple[int, int]]) -> bool:
    return any(a <= pos < b for a, b in ranges)


def find_md_links(text: str) -> list[tuple[int, int, str, str]]:
    """回傳 (start, end, label, href) ，以 ](href) 為準再回推配對的 [。"""
    links = []
    for m in re.finditer(r"\]\(([^)]+)\)", text):
        href = m.group(1).strip()
        close = m.start()
        # 回推配對的 [
        i = close - 1
        depth = 1
        start = None
        while i >= 0:
            ch = text[i]
            if ch == "]":
                depth += 1
            elif ch == "[":
                depth -= 1
                if depth == 0:
                    start = i
                    break
            i -= 1
        if start is None:
            continue
        # 跳過圖片 ![...]()
        if start > 0 and text[start - 1] == "!":
            continue
        label = text[start + 1 : close]
        links.append((start, m.end(), label, href))
    return links


def normalize_store_raw(href: str) -> str | None:
    m = RAW_MAIL_RE.search(href)
    if m:
        return f"raw/mail/{m.group(1)}/{m.group(2)}_{m.group(3)}.md"
    m = RAW_ATT_RE.search(href)
    if m:
        return f"raw/attachments/{m.group(1)}/"
    if href.startswith("raw/"):
        return href.split("#")[0]
    return None


def extract_msgid(href: str) -> str | None:
    m = RAW_MAIL_RE.search(href)
    if m:
        return m.group(3)
    m = RAW_ATT_RE.search(href)
    if m:
        return m.group(1)
    m = GMAIL_ANY_RE.search(href)
    if m:
        return m.group(1)
    m = STORE_RAW_MAIL.search(href)
    if m:
        return m.group(3)
    return None


def moc_filename(folder: Path) -> str:
    """folder 是相對 kb/ 的資料夾 Path，例如 01_專案/DEV-A1。"""
    return f"{folder.name} MOC.md"


# Obsidian 把 wikilink 裡的 # 當成標題錨點，檔名不得含 #|^|[]
_UNSAFE_CHARS = str.maketrans({"#": "_", "|": "_", "^": "_", "[": "_", "]": "_"})


def sanitize_filename(name: str) -> str:
    return name.translate(_UNSAFE_CHARS) if name else name


def sanitize_rel(rel: Path) -> Path:
    return Path(*[sanitize_filename(part) for part in rel.parts])


class Exporter:
    def __init__(self, src: Path, dst: Path, zip_path: Path | None, update_state: bool):
        self.src = src.resolve()
        self.dst = dst
        self.zip_path = zip_path
        self.update_state = update_state
        self.kb = self.src / "kb"
        self.state_path = self.src / "state.json"
        self.state: dict = {}
        self.msg_to_thread: dict[str, str] = {}
        self.issues: dict[str, dict] = {}
        self.issue_file_by_id: dict[str, Path] = {}
        # source absolute Path -> vault relative Path
        self.src_to_vault: dict[Path, Path] = {}
        # vault relative posix without .md -> Path
        self.vault_notes: dict[str, Path] = {}
        self.note_titles: dict[Path, str] = {}  # vault rel -> title
        self.note_summaries: dict[Path, str] = {}
        self.aliases: dict[Path, list[str]] = {}
        self.export_time = now_stamp()
        self.errors: list[str] = []
        self.stats = {
            "notes": 0,
            "mocs": 0,
            "extra": 0,
            "wikilinks": 0,
            "broken": 0,
            "frontmatter_ok": 0,
            "frontmatter_bad": 0,
            "raw_links_converted": 0,
            "gmail_normalized": 0,
        }

    def load_state(self) -> None:
        if not self.state_path.is_file():
            return
        self.state = json.loads(self.state_path.read_text(encoding="utf-8"))
        for mid, info in (self.state.get("messages") or {}).items():
            tid = (info or {}).get("thread") or mid
            self.msg_to_thread[mid] = tid
        for tid in (self.state.get("threads") or {}):
            self.msg_to_thread.setdefault(tid, tid)

    def thread_of(self, msgid: str | None) -> str | None:
        if not msgid:
            return None
        return self.msg_to_thread.get(msgid, msgid)

    def gmail_url(self, msgid: str | None) -> str | None:
        tid = self.thread_of(msgid)
        if not tid:
            return None
        return GMAIL_BASE + tid

    def load_issues(self) -> None:
        csv_path = self.src / "tracker" / "issues.csv"
        if not csv_path.is_file():
            return
        with csv_path.open(encoding="utf-8-sig", newline="") as f:
            for row in csv.DictReader(f):
                iid = (row.get("ID") or "").strip()
                if iid:
                    self.issues[iid] = row
        issues_dir = self.kb / "05_議題"
        if issues_dir.is_dir():
            for p in issues_dir.rglob("*.md"):
                if p.name == "README.md":
                    continue
                m = re.match(r"(WF-\d+)", p.name)
                if m:
                    self.issue_file_by_id[m.group(1)] = p

    # ---------- inventory ----------
    def iter_kb_mds(self):
        for p in sorted(self.kb.rglob("*.md")):
            if any(part == "_legacy" for part in p.parts):
                continue
            yield p

    def collect_mapping(self) -> None:
        """建立來源檔 → vault 路徑對照。"""
        # 首頁
        home_src = self.kb / "README.md"
        if home_src.is_file():
            self.src_to_vault[home_src.resolve()] = Path("000 首頁.md")

        # 資料夾 README → MOC；一般筆記維持相對路徑（檔名去掉 # 等 Obsidian 保留字）
        for p in self.iter_kb_mds():
            rel = p.relative_to(self.kb)
            if p.name == "README.md":
                if rel == Path("README.md"):
                    continue  # already mapped
                folder = rel.parent  # relative to kb/
                dest = sanitize_rel(folder / f"{folder.name} MOC.md")
                self.src_to_vault[p.resolve()] = dest
            else:
                self.src_to_vault[p.resolve()] = sanitize_rel(rel)

        # tracker / playbook
        issues_md = self.src / "tracker" / "issues.md"
        issues_csv = self.src / "tracker" / "issues.csv"
        tracker_dest = Path("11_追蹤") / "議題總表.md"
        if issues_md.is_file():
            self.src_to_vault[issues_md.resolve()] = tracker_dest
        if issues_csv.is_file():
            self.src_to_vault[issues_csv.resolve()] = tracker_dest
        playbook = self.src / "playbook" / "new-mail-guidance.md"
        if playbook.is_file():
            self.src_to_vault[playbook.resolve()] = Path("12_Playbook") / "新郵件處理.md"

        # synthetic MOCs for 11 / 12 (no source README)
        self.tracker_moc = Path("11_追蹤") / "11_追蹤 MOC.md"
        self.playbook_moc = Path("12_Playbook") / "12_Playbook MOC.md"

    def extract_title(self, text: str, fallback: str) -> str:
        m = re.search(r"^#\s+(.+)$", text, re.M)
        if not m:
            return fallback
        title = m.group(1).strip()
        # 「00_總覽｜索引」→ 保留
        return title

    def extract_updated(self, text: str) -> str | None:
        m = UPDATED_RE.search(text[:2000])
        if m:
            return m.group(1)
        return None

    def extract_summaries_from_readme(self, text: str) -> dict[str, str]:
        """從 README 表格抓「檔名 → 一句話摘要」。key 為連結 href（去錨點）。"""
        summaries: dict[str, str] = {}
        # | [title](file.md) | summary |
        row_re = re.compile(
            r"^\|\s*\[([^\]]*)\]\(([^)]+)\)\s*\|\s*(.*?)\s*\|?\s*$", re.M
        )
        for m in row_re.finditer(text):
            href = m.group(2).split("#")[0].strip()
            summary = re.sub(r"<[^>]+>", "", m.group(3)).strip()
            if href:
                summaries[href] = summary
        return summaries

    # ---------- frontmatter ----------
    def infer_tags(self, vault_rel: Path, title: str, extra: list[str] | None = None) -> list[str]:
        tags: list[str] = []
        parts = vault_rel.parts
        top = parts[0] if parts else ""
        if top in CATEGORY_TAG:
            tags.append(CATEGORY_TAG[top])
        # project folder
        for part in parts:
            if part in PROJECT_FOLDERS:
                tags.append(PROJECT_FOLDERS[part])
            if re.fullmatch(r"P[0-3]", part):
                tags.append(part)
            if re.fullmatch(r"WF-\d+", part.split("_")[0] if "_" in part else part):
                tags.append(part.split("_")[0])
        blob = f"{vault_rel.as_posix()} {title}"
        for rx, tag in KEYWORD_TAGS:
            if rx.search(blob):
                tags.append(tag)
        if extra:
            tags.extend(extra)
        # 去重且保序
        seen = set()
        out = []
        for t in tags:
            if t and t not in seen:
                seen.add(t)
                out.append(t)
        return out

    def infer_project(self, vault_rel: Path, title: str, issue: dict | None) -> str | None:
        if issue and issue.get("專案"):
            return issue["專案"].strip()
        for part in vault_rel.parts:
            if part in PROJECT_FOLDERS:
                return PROJECT_FOLDERS[part]
        for key, name in PROJECT_FOLDERS.items():
            if re.search(rf"\b{re.escape(name)}\b", title):
                return name
        return None

    def collect_sources(self, text: str) -> list[str]:
        ids: list[str] = []
        seen = set()
        for m in RAW_MAIL_RE.finditer(text):
            msgid = m.group(3)
            tid = self.thread_of(msgid)
            if tid and tid not in seen:
                seen.add(tid)
                ids.append(tid)
        for m in GMAIL_ANY_RE.finditer(text):
            tid = self.thread_of(m.group(1))
            if tid and tid not in seen:
                seen.add(tid)
                ids.append(tid)
        # 欄位「來源message_id」或反引號 id
        for m in re.finditer(
            r"(?:來源message_id\s*\|?\s*|`)([0-9a-f]{12,})(?:`|\s|$)",
            text,
            re.I,
        ):
            tid = self.thread_of(m.group(1))
            if tid and tid not in seen:
                seen.add(tid)
                ids.append(tid)
        return ids

    def frontmatter_for(
        self,
        vault_rel: Path,
        title: str,
        body: str,
        kind: str,
    ) -> dict:
        top = vault_rel.parts[0] if vault_rel.parts else ""
        category = top
        issue = None
        iid = None
        m = re.match(r"(WF-\d+)", vault_rel.name)
        if m and "05_議題" in vault_rel.parts:
            iid = m.group(1)
            issue = self.issues.get(iid)

        updated = None
        if issue and issue.get("最後更新"):
            updated = issue["最後更新"].strip() or None
        if not updated:
            updated = self.extract_updated(body)
        if not updated:
            updated = self.export_time[:10]

        tags = self.infer_tags(
            vault_rel,
            title,
            extra=[iid] if iid else None,
        )
        if issue:
            cat = (issue.get("類別") or "")
            if "WFA" in cat or "認證" in cat:
                if "WFA" not in tags:
                    tags.append("WFA")
            if "安全" in cat and "安全" not in tags:
                tags.append("安全")
            pr = (issue.get("緊急度") or "").strip()
            if pr and pr not in tags:
                tags.append(pr)

        fields: dict = {
            "title": title,
            "category": category,
            "project": self.infer_project(vault_rel, title, issue),
            "tags": tags,
        }

        if kind == "moc":
            fields["type"] = "moc"
        elif kind == "home":
            fields["type"] = "home"
            fields["tags"] = ["總覽", "首頁"]
        elif kind == "tracker":
            fields["type"] = "tracker"
            fields["tags"] = ["追蹤", "議題"]
        elif kind == "playbook":
            fields["type"] = "playbook"
            fields["tags"] = ["Playbook", "SOP"]

        if issue:
            ai_raw = (issue.get("適合AI掃描程式碼") or "").strip()
            ai_yes = ai_raw.startswith("是")
            fields.update(
                {
                    "id": iid,
                    "priority": (issue.get("緊急度") or "").strip() or None,
                    "status": "進行中",
                    "owner": (issue.get("owner") or "").strip() or None,
                    "waiting": (issue.get("等待誰") or "").strip() or None,
                    "next_action": (issue.get("下一步") or "").strip() or None,
                    "ai_scan": ai_yes,
                    "ai_scan_note": ai_raw or None,
                    "aliases": [iid],
                }
            )
            dl = (issue.get("deadline") or "").strip()
            if dl and dl not in {"未載明", "-"}:
                fields["deadline"] = dl

        sources = self.collect_sources(body)
        if issue and issue.get("來源message_id"):
            for tok in issue["來源message_id"].split():
                tid = self.thread_of(tok.strip())
                if tid and tid not in sources:
                    sources.append(tid)
        if sources:
            fields["sources"] = sources

        fields["updated"] = updated
        return fields

    # ---------- link conversion ----------
    def wikilink_for(self, vault_rel: Path, display: str | None = None) -> str:
        stem = vault_rel.stem
        path_no_md = vault_rel.with_suffix("").as_posix()
        # 稍後在 generate 結束後才知道碰撞；這裡先用佔位，真正輸出前再解析
        return self._format_wikilink(path_no_md, stem, display)

    def _collision_stems(self) -> set[str]:
        counts: dict[str, int] = defaultdict(int)
        for rel in set(self.src_to_vault.values()) | {
            self.tracker_moc,
            self.playbook_moc,
            Path("000 首頁.md"),
        }:
            counts[rel.stem] += 1
        return {s for s, n in counts.items() if n > 1}

    def _format_wikilink(self, path_no_md: str, stem: str, display: str | None) -> str:
        collisions = getattr(self, "_collisions", None)
        if collisions is None:
            target = stem
        elif stem in collisions:
            target = path_no_md
        else:
            target = stem
        if display and display.strip() and display.strip() not in {target, stem, Path(path_no_md).name}:
            # 也避免 display 等於完整標題且等於 stem
            return f"[[{target}|{display}]]"
        return f"[[{target}]]"

    def resolve_src_target(self, src_md: Path, href: str) -> Path | None:
        path = href.split("#")[0].strip()
        path = unquote(path)
        if not path or path.startswith(("http://", "https://", "mailto:")):
            return None
        if path.startswith("#"):
            return None
        return (src_md.parent / path).resolve()

    def canonicalize_gmail(self, text: str) -> str:
        """把殘留的 authuser／u/? 形式 Gmail URL 一律改成 u/0/#all/<threadId>。
        含程式碼區塊與註解（會議筆記常把 gmail URL 放在 fence 裡）。"""

        def repl(m: re.Match) -> str:
            url = self.gmail_url(m.group(1)) or (GMAIL_BASE + m.group(1))
            if url != m.group(0):
                self.stats["gmail_normalized"] += 1
            return url

        return GMAIL_ANY_RE.sub(repl, text)

    def sweep_leftover_raw(self, src_md: Path, text: str) -> str:
        """再掃一次殘留的 raw/ 相對路徑（含註解、殘破反引號引用）。"""
        raw_href = re.compile(r"\]\(((?:(?:\.\./)*)raw/[^)]+)\)")
        out = text
        for m in reversed(list(raw_href.finditer(out))):
            href = m.group(1)
            # 回推 label 的 [ ，失敗就只改 URL 段
            close = m.start()
            i = close - 1
            depth = 1
            start = None
            while i >= 0:
                ch = out[i]
                if ch == "]":
                    depth += 1
                elif ch == "[":
                    depth -= 1
                    if depth == 0:
                        start = i
                        break
                i -= 1
            if start is None:
                label = href
                replacement = self.convert_one_link(src_md, label, href)
                if replacement:
                    # 只替換 (href)
                    out = out[: m.start() + 1] + " " + replacement + out[m.end():]
                continue
            label = out[start + 1 : close]
            replacement = self.convert_one_link(src_md, label, href)
            if replacement:
                out = out[:start] + replacement + out[m.end():]
        return out

    def convert_body(self, src_md: Path, text: str) -> str:
        ranges = protected_ranges(text)
        links = find_md_links(text)
        # 由後往前替換
        out = text
        for start, end, label, href in reversed(links):
            if is_protected(start, ranges):
                continue
            replacement = self.convert_one_link(src_md, label, href)
            if replacement is None:
                continue
            out = out[:start] + replacement + out[end:]
        out = self.sweep_leftover_raw(src_md, out)
        return self.canonicalize_gmail(out)

    def convert_one_link(self, src_md: Path, label: str, href: str) -> str | None:
        href = href.strip()
        href_decoded = unquote(href)
        path_part, hash_sep, anchor = href.partition("#")
        # 檔名裡的 %23 是 hash 字元，不是錨點；先整體 unquote 再切錨點
        if "%23" in href or "%2523" in href:
            path_part, hash_sep, anchor = unquote(href), "", ""
            # 若 unquote 後仍有真正錨點（.md#heading）
            if ".md#" in href_decoded:
                path_part, hash_sep, anchor = href_decoded.partition("#")
            else:
                path_part = href_decoded
        path_part = path_part.strip()

        # 純錨點
        if href.startswith("#") or not path_part:
            return None  # 保留原樣

        # Gmail
        gm = GMAIL_ANY_RE.search(href)
        if gm:
            url = self.gmail_url(gm.group(1)) or (GMAIL_BASE + gm.group(1))
            self.stats["gmail_normalized"] += 1
            return f"[{label}]({url})"

        # 其他 http
        if href.startswith(("http://", "https://", "mailto:")):
            return None

        # Google Chat 轉錄（raw/gchat/...）：複製進 vault 的 13_GoogleChat轉錄/，改成 wikilink
        if "raw/gchat/" in href_decoded:
            m = re.search(r"raw/gchat/(.+?\.md)", href_decoded)
            if m:
                srcf = self.src / "raw" / "gchat" / m.group(1)
                if srcf.exists():
                    _gp = Path(m.group(1)); vrel = Path("13_GoogleChat轉錄") / _gp.parent / ("Chat_" + _gp.name)
                    dest = self.dst / vrel
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    if not dest.exists():
                        dest.write_text(emit_frontmatter({"title": "Google Chat：" + srcf.stem + "（部分轉錄）", "category": "Google Chat 轉錄", "updated": "2026-11-15", "tags": ["gchat", "部分轉錄"]}) + srcf.read_text(encoding="utf-8"), encoding="utf-8")
                    self.stats["raw_links_converted"] += 1
                    return f"[[{vrel.with_suffix('').as_posix()}|{label}]]"
        # raw
        store_raw = normalize_store_raw(href)
        if store_raw or "raw/mail" in href or "raw/attachments" in href:
            msgid = extract_msgid(href)
            url = self.gmail_url(msgid) if msgid else None
            raw_note = store_raw or href.split("#")[0]
            # 去掉開頭的 ../
            raw_note = re.sub(r"^(?:\.\./)+", "", raw_note)
            if not raw_note.startswith("raw/"):
                # 嘗試從 href 抽出
                m = re.search(r"raw/.+", href)
                raw_note = m.group(0) if m else raw_note
            self.stats["raw_links_converted"] += 1
            if url:
                return f"[{label}]({url}) （raw: `{raw_note}`）"
            return f"{label} （raw: `{raw_note}`）"

        # 內部檔案
        target = self.resolve_src_target(src_md, href)
        if target is None:
            return None

        # _legacy：改成純文字 + 倉庫路徑，避免斷鏈
        try:
            rel_src = target.relative_to(self.src)
            if "_legacy" in rel_src.parts:
                legacy_rel = rel_src.as_posix()
                return f"{label}（舊版平面筆記，未匯入本 vault：`{legacy_rel}`）"
        except ValueError:
            pass

        vault_rel = self.src_to_vault.get(target)
        if vault_rel is None:
            # 目錄連結？試 README
            if target.is_dir():
                readme = (target / "README.md").resolve()
                vault_rel = self.src_to_vault.get(readme)
            # 不存在但路徑對得上 mapping 的大小寫等
            if vault_rel is None:
                # 相對路徑示例或死鏈：若不像檔案就保留
                return None

        path_no_md = vault_rel.with_suffix("").as_posix()
        stem = vault_rel.stem
        display = label
        # 顯示文字若只是檔名/路徑，不必當 alias
        if display in {
            vault_rel.name,
            stem,
            path_no_md,
            vault_rel.as_posix(),
            f"{stem}.md",
        }:
            display = None
        wl = self._format_wikilink(path_no_md, stem, display)
        if anchor:
            # [[path#anchor|display]] or [[path#anchor]]
            if display:
                # _format already included display; rebuild with anchor
                collisions = getattr(self, "_collisions", set())
                target_name = path_no_md if stem in collisions else stem
                wl = f"[[{target_name}#{anchor}|{label}]]"
            else:
                collisions = getattr(self, "_collisions", set())
                target_name = path_no_md if stem in collisions else stem
                wl = f"[[{target_name}#{anchor}]]"
        return wl

    # ---------- write helpers ----------
    def write_note(self, vault_rel: Path, fields: dict, body: str) -> None:
        dest = self.dst / vault_rel
        dest.parent.mkdir(parents=True, exist_ok=True)
        # 去掉原 body 開頭可能的 ---（目前沒有）
        body = body.lstrip("\n")
        # 若 body 以 # 標題開頭，保留
        text = emit_frontmatter(fields) + "\n" + body
        if not text.endswith("\n"):
            text += "\n"
        dest.write_text(text, encoding="utf-8")
        self.note_titles[vault_rel] = fields.get("title") or vault_rel.stem
        if fields.get("aliases"):
            self.aliases[vault_rel] = list(fields["aliases"])

    def strip_original_front_nothing(self, text: str) -> str:
        return text

    # ---------- generate ----------
    def generate(self) -> None:
        self.load_state()
        self.load_issues()
        self.collect_mapping()
        self._collisions = self._collision_stems()

        # 準備目的地（保留 .obsidian）
        self.prepare_dst()

        # 先轉所有已對應的來源筆記（含 README→MOC、kb/README 稍後覆寫為完整首頁）
        home_src = (self.kb / "README.md").resolve()
        for src, vault_rel in self.src_to_vault.items():
            if vault_rel == Path("000 首頁.md"):
                continue
            if vault_rel == Path("11_追蹤") / "議題總表.md":
                continue  # 另外產生表格
            if not src.is_file():
                continue
            if src.suffix.lower() == ".csv":
                continue
            raw = src.read_text(encoding="utf-8")
            body = self.convert_body(src, raw)
            title = self.extract_title(raw, vault_rel.stem)
            kind = "note"
            if vault_rel.name.endswith(" MOC.md"):
                kind = "moc"
                self.stats["mocs"] += 1
            elif vault_rel.parts[:1] == ("12_Playbook",):
                kind = "playbook"
                self.stats["extra"] += 1
            else:
                self.stats["notes"] += 1
            # 在議題 MOC 末尾追加 Dataview
            if vault_rel == Path("05_議題") / "05_議題 MOC.md":
                if "Dataview 查詢範例" not in body:
                    body = body.rstrip() + "\n\n" + DATAVIEW_BLOCK
            fields = self.frontmatter_for(vault_rel, title, raw, kind)
            self.write_note(vault_rel, fields, body)

        # 追蹤表、11/12 MOC、首頁
        self.write_tracker()
        self.write_aux_mocs()
        self.write_home()
        self.write_obsidian_config()

    def prepare_dst(self) -> None:
        self.dst.mkdir(parents=True, exist_ok=True)
        for child in list(self.dst.iterdir()):
            if child.name == ".obsidian":
                continue
            if child.is_dir():
                shutil.rmtree(child)
            else:
                child.unlink()

    def write_tracker(self) -> None:
        vault_rel = Path("11_追蹤") / "議題總表.md"
        rows = list(self.issues.values())
        # 依 P0-P3、再依 ID
        pr_rank = {"P0": 0, "P1": 1, "P2": 2, "P3": 3}

        def sort_key(r):
            return (pr_rank.get(r.get("緊急度") or "", 9), r.get("ID") or "")

        rows = sorted(rows, key=sort_key)
        lines = [
            "# 議題總表",
            "",
            f"> 由 `tracker/issues.csv` 匯出｜{self.export_time}（Asia/Taipei）｜共 {len(rows)} 項"
            "（P0 馬上解｜P1 這週｜P2 需提早布局｜P3 潛在問題找時間解）。",
            "> 每列的 ID／標題連到該議題筆記；細節與時間線見各頁 frontmatter 與正文。",
            "> Dataview 範例見 [[05_議題 MOC]]。",
            "",
            "| ID | 標題 | 專案 | 類別 | 緊急度 | Owner | 等待誰 | 更新 | Deadline | AI掃描 |",
            "|---|---|---|---|---|---|---|---|---|---|",
        ]
        for r in rows:
            iid = (r.get("ID") or "").strip()
            title = (r.get("標題") or "").replace("|", "\\|")
            src_file = self.issue_file_by_id.get(iid)
            if src_file:
                vrel = self.src_to_vault.get(src_file.resolve())
                if vrel:
                    id_cell = self._format_wikilink(vrel.with_suffix("").as_posix(), vrel.stem, iid)
                    title_cell = self._format_wikilink(
                        vrel.with_suffix("").as_posix(), vrel.stem, title
                    )
                else:
                    id_cell, title_cell = iid, title
            else:
                id_cell, title_cell = iid, title
            ai = (r.get("適合AI掃描程式碼") or "").strip()
            ai_short = "是" if ai.startswith("是") else ("否" if ai else "")
            def cell(x):
                return (x or "").replace("|", "\\|").replace("\n", " ")

            lines.append(
                "| "
                + " | ".join(
                    [
                        id_cell,
                        title_cell,
                        cell(r.get("專案")),
                        cell(r.get("類別")),
                        cell(r.get("緊急度")),
                        cell(r.get("owner")),
                        cell(r.get("等待誰")),
                        cell(r.get("最後更新")),
                        cell(r.get("deadline")),
                        ai_short,
                    ]
                )
                + " |"
            )
        # 下一步清單，方便掃描
        lines += ["", "## 下一步（依緊急度）", ""]
        for r in rows:
            iid = (r.get("ID") or "").strip()
            nxt = (r.get("下一步") or "").strip()
            if not nxt:
                continue
            src_file = self.issue_file_by_id.get(iid)
            vrel = self.src_to_vault.get(src_file.resolve()) if src_file else None
            link = (
                self._format_wikilink(vrel.with_suffix("").as_posix(), vrel.stem, iid)
                if vrel
                else iid
            )
            lines.append(f"- {link}（{r.get('緊急度')}）{nxt}")

        body = "\n".join(lines) + "\n"
        fields = {
            "title": "議題總表",
            "category": "11_追蹤",
            "project": None,
            "tags": ["追蹤", "議題"],
            "type": "tracker",
            "updated": self.export_time[:10],
        }
        self.write_note(vault_rel, fields, body)
        self.stats["extra"] += 1

    def write_aux_mocs(self) -> None:
        # 11_追蹤
        body11 = "\n".join(
            [
                "# 11_追蹤｜索引",
                "",
                f"> 位置：`11_追蹤/`｜[[000 首頁]]｜更新：{self.export_time}（Asia/Taipei）",
                "> 統一問題追蹤表（由 tracker/issues.csv 產生）",
                "",
                "## 筆記（1）",
                "",
                "| 筆記 | 一句話摘要 |",
                "|---|---|",
                "| [[議題總表]] | 41 項議題一覽表（P0–P3），可連到各議題筆記；亦可搭配 Dataview |",
                "",
                "議題筆記本身在 [[05_議題 MOC]]（每題一頁，含 frontmatter 供 Dataview 查詢）。",
                "",
            ]
        )
        self.write_note(
            self.tracker_moc,
            {
                "title": "11_追蹤｜索引",
                "category": "11_追蹤",
                "project": None,
                "tags": ["追蹤", "MOC"],
                "type": "moc",
                "updated": self.export_time[:10],
            },
            body11,
        )
        self.stats["mocs"] += 1

        body12 = "\n".join(
            [
                "# 12_Playbook｜索引",
                "",
                f"> 位置：`12_Playbook/`｜[[000 首頁]]｜更新：{self.export_time}（Asia/Taipei）",
                "> 新郵件進來時的處理指引（Wi-Fi Team Leader / 專屬 PM）",
                "",
                "## 筆記（1）",
                "",
                "| 筆記 | 一句話摘要 |",
                "|---|---|",
                "| [[新郵件處理]] | 先看前因後果、立即給指導方針與回信草稿；不寄出、不標記已讀 |",
                "",
            ]
        )
        self.write_note(
            self.playbook_moc,
            {
                "title": "12_Playbook｜索引",
                "category": "12_Playbook",
                "project": None,
                "tags": ["Playbook", "MOC"],
                "type": "moc",
                "updated": self.export_time[:10],
            },
            body12,
        )
        self.stats["mocs"] += 1

    def write_home(self) -> None:
        # 先把 kb/README 轉成 wikilink 版本，再在開頭加上 Obsidian 使用說明，
        # 並確保列出所有 MOC。
        src = self.kb / "README.md"
        converted = self.convert_body(src, src.read_text(encoding="utf-8")) if src.is_file() else ""

        # 蒐集全部 MOC（含 11、12）
        moc_files: list[Path] = []
        for rel in self.src_to_vault.values():
            if rel.name.endswith(" MOC.md"):
                moc_files.append(rel)
        moc_files.append(self.tracker_moc)
        moc_files.append(self.playbook_moc)
        moc_files = sorted(set(moc_files), key=lambda p: p.as_posix())

        def link_moc(rel: Path) -> str:
            return self._format_wikilink(rel.with_suffix("").as_posix(), rel.stem, rel.stem)

        top_mocs = [p for p in moc_files if len(p.parts) == 2]
        sub_mocs = [p for p in moc_files if len(p.parts) > 2]

        intro = f"""# 示範團隊gmail 知識庫（Obsidian）

> 帳號：user@example.com｜匯出：{self.export_time}（Asia/Taipei）｜Wi-Fi Team Leader / 專屬 PM 視角
> 此庫由分類知識庫 `kb/` 匯出，一則筆記一個 Markdown，可用 Obsidian 開啟並迭代更新。

## 如何使用

1. 用 [Obsidian](https://obsidian.md/) 選「Open folder as vault」，指向本資料夾（或解壓 `團隊郵件知識庫_obsidian.zip` 後開啟）。
2. 建議啟用社群外掛 **Dataview**，即可在 [[05_議題 MOC]] 用表格查詢 P0–P3 議題。
3. 內部連結已改為 `[[wikilink]]`；同名筆記（例如「總覽」「Thread清單」）使用路徑限定連結。
4. **不會**把 `raw/` 郵件原文（約 148MB）拷進本 vault。引用信件時會給 Gmail 連結（`https://mail.google.com/mail/u/0/#all/<threadId>`），並附 `raw: raw/mail/…` 指向知識庫倉庫路徑。
5. 遮蔽政策（2026-11-15 起）：只遮付款資料（信用卡號、CVV/末三碼、其他付款憑證），標記 `[付款資料已遮蔽]`；帳號密碼、console、GitLab/GitHub 帳密保留原文（私人 GitHub repo 用）。驗證碼信件不入庫。
6. 舊版平面筆記 `kb/_legacy/` 未匯入；導覽中的舊檔改以倉庫路徑標示。

之後若知識庫有新郵件入庫，在 ops-kb 根目錄重跑即可覆蓋本 vault（會保留 `.obsidian/` 設定）：

```bash
python3 tools/export_obsidian.py \\
  --dst /workspace/obsidian/團隊郵件知識庫 \\
  --zip /workspace/obsidian/團隊郵件知識庫_obsidian.zip
```

## 所有 MOC（地圖筆記）

### 主分類
"""
        for p in top_mocs:
            intro += f"- {link_moc(p)}\n"
        if sub_mocs:
            intro += "\n### 子資料夾\n"
            for p in sub_mocs:
                intro += f"- {link_moc(p)}\n"

        intro += "\n---\n\n## 原知識庫首頁（已改 wikilink）\n\n"
        # 去掉原 README 的第一行 H1，避免雙標題；若沒有就整份接上
        rest = converted
        rest = re.sub(r"^#\s+示範團隊gmail 知識庫[^\n]*\n", "", rest, count=1)
        body = intro + rest.lstrip()
        fields = {
            "title": "示範團隊gmail 知識庫（Obsidian 首頁）",
            "category": "首頁",
            "project": None,
            "tags": ["總覽", "首頁"],
            "type": "home",
            "updated": self.export_time[:10],
            "aliases": ["首頁", "HOME"],
        }
        self.write_note(Path("000 首頁.md"), fields, body)
        self.stats["extra"] += 1

    def write_obsidian_config(self) -> None:
        obsd = self.dst / ".obsidian"
        # 若已有使用者設定就只補缺，不覆蓋 app.json 以外我們需要的預設
        obsd.mkdir(parents=True, exist_ok=True)
        app = obsd / "app.json"
        if not app.is_file():
            app.write_text(
                json.dumps(
                    {
                        "legacyEditor": False,
                        "livePreview": True,
                        "newLinkFormat": "absolute",
                        "useMarkdownLinks": False,
                        "showFrontmatter": True,
                        "alwaysUpdateLinks": True,
                    },
                    ensure_ascii=False,
                    indent=2,
                )
                + "\n",
                encoding="utf-8",
            )
        appearance = obsd / "appearance.json"
        if not appearance.is_file():
            appearance.write_text(
                json.dumps({"baseFontSize": 16, "theme": "moonstone"}, indent=2) + "\n",
                encoding="utf-8",
            )
        core = obsd / "core-plugins.json"
        if not core.is_file():
            core.write_text(
                json.dumps(
                    {
                        "file-explorer": True,
                        "global-search": True,
                        "switcher": True,
                        "graph": True,
                        "backlink": True,
                        "outgoing-link": True,
                        "tag-pane": True,
                        "page-preview": True,
                        "outline": True,
                        "starred": True,
                        "properties": True,
                    },
                    indent=2,
                )
                + "\n",
                encoding="utf-8",
            )

    # ---------- verify ----------
    def expected_source_notes(self) -> list[Path]:
        notes = []
        for p in self.iter_kb_mds():
            if p.name == "README.md":
                continue
            notes.append(p)
        return notes

    def build_resolve_index(self) -> dict[str, list[Path]]:
        """target string → 可能的 vault 相對路徑。"""
        idx: dict[str, list[Path]] = defaultdict(list)

        def add(key: str, rel: Path):
            if key and rel not in idx[key]:
                idx[key].append(rel)

        md_files = [p.relative_to(self.dst) for p in self.dst.rglob("*.md")]
        for rel in md_files:
            add(rel.stem, rel)
            add(rel.as_posix(), rel)
            add(rel.with_suffix("").as_posix(), rel)
            add(rel.name, rel)
            # unique suffixes: DEV-A1/總覽, 總覽.md, etc.
            parts = rel.with_suffix("").parts
            for i in range(1, len(parts)):
                add("/".join(parts[i:]), rel)
            # aliases
            # 稍後從 frontmatter 讀
        return idx

    def load_aliases_from_vault(self, idx: dict[str, list[Path]]) -> None:
        for p in self.dst.rglob("*.md"):
            rel = p.relative_to(self.dst)
            text = p.read_text(encoding="utf-8")
            fm = parse_frontmatter_text(text)
            if not fm:
                continue
            for a in fm.get("aliases") or []:
                if a and rel not in idx[str(a)]:
                    idx[str(a)].append(rel)

    def verify(self) -> dict:
        report: dict = {"ok": True, "problems": []}

        # 1. 每則來源筆記都在
        missing = []
        for src in self.expected_source_notes():
            vrel = self.src_to_vault.get(src.resolve())
            if not vrel or not (self.dst / vrel).is_file():
                missing.append(str(src.relative_to(self.src)))
        if missing:
            report["ok"] = False
            report["problems"].append({"missing_notes": missing})
        report["source_notes"] = len(self.expected_source_notes())
        report["source_notes_missing"] = len(missing)

        # README → MOC
        missing_mocs = []
        for p in self.iter_kb_mds():
            if p.name != "README.md" or p.resolve() == (self.kb / "README.md").resolve():
                continue
            vrel = self.src_to_vault.get(p.resolve())
            if not vrel or not (self.dst / vrel).is_file():
                missing_mocs.append(str(p.relative_to(self.src)))
        if missing_mocs:
            report["ok"] = False
            report["problems"].append({"missing_mocs": missing_mocs})

        for required in [
            Path("000 首頁.md"),
            Path("11_追蹤") / "議題總表.md",
            Path("11_追蹤") / "11_追蹤 MOC.md",
            Path("12_Playbook") / "新郵件處理.md",
            Path("12_Playbook") / "12_Playbook MOC.md",
            Path("05_議題") / "05_議題 MOC.md",
        ]:
            if not (self.dst / required).is_file():
                report["ok"] = False
                report["problems"].append({"missing_required": required.as_posix()})

        # 不可把 raw 拷進來
        if (self.dst / "raw").exists():
            report["ok"] = False
            report["problems"].append("vault contains raw/ (should not)")

        # 2. frontmatter YAML
        yaml_mod = _import_yaml()
        fm_bad = []
        fm_ok = 0
        required_keys = {"title", "category", "tags", "updated"}
        for p in sorted(self.dst.rglob("*.md")):
            text = p.read_text(encoding="utf-8")
            if not text.startswith("---"):
                fm_bad.append((p.relative_to(self.dst).as_posix(), "no frontmatter"))
                continue
            end = text.find("\n---", 3)
            if end < 0:
                fm_bad.append((p.relative_to(self.dst).as_posix(), "unclosed frontmatter"))
                continue
            block = text[4:end]
            try:
                data = yaml_mod.safe_load(block) if yaml_mod else _minimal_yaml_load(block)
            except Exception as e:
                fm_bad.append((p.relative_to(self.dst).as_posix(), f"yaml error: {e}"))
                continue
            if not isinstance(data, dict):
                fm_bad.append((p.relative_to(self.dst).as_posix(), "frontmatter not a mapping"))
                continue
            missing_keys = required_keys - set(data)
            if missing_keys:
                fm_bad.append(
                    (p.relative_to(self.dst).as_posix(), f"missing keys {sorted(missing_keys)}")
                )
                continue
            fm_ok += 1
        self.stats["frontmatter_ok"] = fm_ok
        self.stats["frontmatter_bad"] = len(fm_bad)
        if fm_bad:
            report["ok"] = False
            report["problems"].append({"frontmatter": fm_bad[:20], "count": len(fm_bad)})

        # 3. wikilinks
        idx = self.build_resolve_index()
        self.load_aliases_from_vault(idx)
        # unique-only stems: if a key maps to >1 file, only exact path keys should count
        broken = []
        total_wl = 0
        wl_re = re.compile(r"(?<!\[)\[\[([^\]]+)\]\]")
        for p in sorted(self.dst.rglob("*.md")):
            text = p.read_text(encoding="utf-8")
            # skip frontmatter / code
            ranges = protected_ranges(text)
            for m in wl_re.finditer(text):
                if is_protected(m.start(), ranges):
                    continue
                total_wl += 1
                raw_t = m.group(1)
                # drop display and heading / block
                target = raw_t.split("|", 1)[0]
                target = target.split("#", 1)[0].strip()
                if not target:
                    continue  # [[#heading]] same-file, ok
                # embed ? already handled by regex
                hits = idx.get(target) or idx.get(target + ".md") or []
                if len(hits) == 1:
                    continue
                if len(hits) > 1:
                    # 歧義：若 target 本身是完整路徑則應只有一個；否則算斷鏈
                    exact = [
                        h
                        for h in hits
                        if h.as_posix() == target
                        or h.with_suffix("").as_posix() == target
                        or h.name == target
                    ]
                    if len(exact) == 1:
                        continue
                    broken.append(
                        {
                            "file": p.relative_to(self.dst).as_posix(),
                            "link": m.group(0),
                            "reason": f"ambiguous ({len(hits)} targets)",
                        }
                    )
                    continue
                # 0 hits
                broken.append(
                    {
                        "file": p.relative_to(self.dst).as_posix(),
                        "link": m.group(0),
                        "reason": "unresolved",
                    }
                )

        self.stats["wikilinks"] = total_wl
        self.stats["broken"] = len(broken)
        report["wikilinks"] = total_wl
        report["broken_wikilinks"] = len(broken)
        if broken:
            report["ok"] = False
            report["problems"].append({"broken_wikilinks": broken[:30], "count": len(broken)})

        # 4. payment data only (card number / CVV / payment credentials)
        secret_hits = []
        for p in self.dst.rglob("*.md"):
            text = p.read_text(encoding="utf-8")
            n = paymask.findings(text)
            if n:
                secret_hits.append((p.relative_to(self.dst).as_posix(), n))
        report["payment_data_hits"] = len(secret_hits)
        report["secret_like_hits"] = len(secret_hits)
        if secret_hits:
            report["problems"].append({"payment_data": secret_hits[:10], "count": len(secret_hits)})
            report["ok"] = False

        # counts
        all_md = list(self.dst.rglob("*.md"))
        moc_count = sum(1 for p in all_md if p.name.endswith(" MOC.md"))
        report["vault_md_total"] = len(all_md)
        report["moc_count"] = moc_count
        report["note_count_source"] = self.stats["notes"]
        report["stats"] = self.stats
        report["export_time"] = self.export_time
        self.verify_report = report
        return report

    def write_zip(self) -> None:
        if not self.zip_path:
            return
        self.zip_path.parent.mkdir(parents=True, exist_ok=True)
        if self.zip_path.exists():
            self.zip_path.unlink()
        with zipfile.ZipFile(self.zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            for p in sorted(self.dst.rglob("*")):
                if not p.is_file():
                    continue
                # 路徑以「團隊郵件知識庫/...」為根
                arc = Path(self.dst.name) / p.relative_to(self.dst)
                # UTF-8 filenames
                info = zipfile.ZipInfo(arc.as_posix())
                info.compress_type = zipfile.ZIP_DEFLATED
                info.flag_bits |= 0x800
                data = p.read_bytes()
                zf.writestr(info, data)

    def save_state(self, report: dict) -> None:
        if not self.update_state:
            return
        if not self.state_path.is_file():
            return
        data = json.loads(self.state_path.read_text(encoding="utf-8"))
        payload = {
            "vault_dir": str(self.dst),
            "zip": str(self.zip_path) if self.zip_path else None,
            "script": "tools/export_obsidian.py",
            "exported_at": f"{self.export_time} (Asia/Taipei)",
            "source_notes": report.get("source_notes"),
            "moc_count": report.get("moc_count"),
            "vault_md_total": report.get("vault_md_total"),
            "wikilinks": report.get("wikilinks"),
            "broken_wikilinks": report.get("broken_wikilinks"),
            "frontmatter_ok": self.stats.get("frontmatter_ok"),
            "frontmatter_bad": self.stats.get("frontmatter_bad"),
            "includes_raw": False,
            "ok": report.get("ok"),
            "reexport": (
                "python3 tools/export_obsidian.py "
                f"--dst {self.dst} --zip {self.zip_path or DEFAULT_ZIP}"
            ),
        }
        data["obsidian_export"] = payload
        # 同步寫入 kb_tree
        kb_tree = data.get("kb_tree") or {}
        kb_tree["obsidian"] = payload
        data["kb_tree"] = kb_tree
        tmp = self.state_path.with_suffix(".json.tmp")
        tmp.write_text(
            json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        tmp.replace(self.state_path)

    def run(self) -> int:
        self.generate()
        report = self.verify()
        self.write_zip()
        self.save_state(report)
        print(json.dumps(report, ensure_ascii=False, indent=2))
        print(
            f"\nVault: {self.dst}\nZip: {self.zip_path}\n"
            f"Notes (from kb, excl. README): {report.get('source_notes')}  "
            f"MOCs: {report.get('moc_count')}  "
            f"Wikilinks: {report.get('wikilinks')}  broken: {report.get('broken_wikilinks')}\n"
            f"OK: {report.get('ok')}"
        )
        return 0 if report.get("ok") else 1


def parse_frontmatter_text(text: str) -> dict | None:
    if not text.startswith("---"):
        return None
    end = text.find("\n---", 3)
    if end < 0:
        return None
    block = text[4:end]
    yaml_mod = _import_yaml()
    try:
        data = yaml_mod.safe_load(block) if yaml_mod else _minimal_yaml_load(block)
    except Exception:
        return None
    return data if isinstance(data, dict) else None


_YAML = None
_YAML_TRIED = False


def _import_yaml():
    global _YAML, _YAML_TRIED
    if _YAML_TRIED:
        return _YAML
    _YAML_TRIED = True
    try:
        import yaml  # type: ignore

        _YAML = yaml
        return _YAML
    except ImportError:
        # 嘗試安裝一次（僅為驗證）
        import subprocess

        try:
            subprocess.check_call(
                [sys.executable, "-m", "pip", "install", "--quiet", "pyyaml"],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            import yaml  # type: ignore

            _YAML = yaml
        except Exception:
            _YAML = None
        return _YAML


def _minimal_yaml_load(block: str):
    """極簡 fallback：只處理本腳本產出的 scalar / list。"""
    data: dict = {}
    key = None
    for line in block.splitlines():
        if not line.strip() or line.strip().startswith("#"):
            continue
        if line.startswith("  - "):
            if key is None:
                continue
            val = line[4:].strip()
            if val.startswith('"') and val.endswith('"'):
                val = bytes(val[1:-1], "utf-8").decode("unicode_escape")
            data.setdefault(key, [])
            if not isinstance(data[key], list):
                data[key] = []
            data[key].append(val)
            continue
        if ":" in line and not line.startswith(" "):
            k, _, rest = line.partition(":")
            key = k.strip()
            rest = rest.strip()
            if rest == "":
                data[key] = []
                continue
            if rest in {"true", "false"}:
                data[key] = rest == "true"
            elif rest == "null":
                data[key] = None
            elif rest.startswith('"') and rest.endswith('"'):
                data[key] = bytes(rest[1:-1], "utf-8").decode("unicode_escape")
            else:
                data[key] = rest
    return data


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    here = Path(__file__).resolve()
    default_src = here.parent.parent  # tools/ → ops-kb
    p = argparse.ArgumentParser(description="將 ops-kb 匯出成 Obsidian vault")
    p.add_argument("--src", type=Path, default=default_src, help="ops-kb 根目錄")
    p.add_argument("--dst", type=Path, default=DEFAULT_DST, help="Obsidian vault 目錄")
    p.add_argument("--zip", type=Path, default=DEFAULT_ZIP, dest="zip_path", help="輸出 zip")
    p.add_argument("--no-zip", action="store_true", help="不打包 zip")
    p.add_argument("--no-state", action="store_true", help="不回寫 state.json")
    return p.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    src = args.src.resolve()
    if not (src / "kb").is_dir():
        print(f"error: {src}/kb not found", file=sys.stderr)
        return 2
    zpath = None if args.no_zip else args.zip_path
    exp = Exporter(
        src=src,
        dst=args.dst,
        zip_path=zpath,
        update_state=not args.no_state,
    )
    return exp.run()


if __name__ == "__main__":
    sys.exit(main())
