# -*- coding: utf-8 -*-
"""Google Drive 知識庫分流（2026-11-15 起）。

父資料夾「知識庫」底下有兩個子知識庫：
- 團隊郵件知識庫：只放 Gmail 更新。從信件整理的筆記即使引用 Chat，也留在這裡。
- 對話知識庫：放 Google Chat、Teams、WeChat 的更新（分子資料夾 GoogleChat/、Teams/、WeChat/）。

搜尋時搜尋父資料夾「知識庫」（PARENT_KB_FOLDER_ID），同時涵蓋兩個子知識庫。
實際 id 以 state.json 的 kb_tree.drive 為準；本檔是給工具與 playbook 引用的常數。
"""
from __future__ import annotations
import json
import os

# 父資料夾「知識庫」
PARENT_KB_FOLDER_ID = "YOUR_KB_ROOT_FOLDER_ID"
PARENT_KB_FOLDER_URL = "https://drive.google.com/drive/folders/YOUR_KB_ROOT_FOLDER_ID"

# Gmail
GMAIL_KB_FOLDER_ID = "YOUR_GMAIL_KB_FOLDER_ID"
GMAIL_KB_FOLDER_URL = "https://drive.google.com/drive/folders/YOUR_GMAIL_KB_FOLDER_ID"

# 對話（Chat / Teams / WeChat）
CHAT_KB_FOLDER_ID = "YOUR_GDRIVE_ID"
CHAT_KB_FOLDER_URL = "https://drive.google.com/drive/folders/YOUR_GDRIVE_ID"
GOOGLECHAT_FOLDER_ID = "YOUR_GDRIVE_ID"
GOOGLECHAT_FOLDER_URL = "https://drive.google.com/drive/folders/YOUR_GDRIVE_ID"
INBOX_EXPORT_FOLDER_ID = "YOUR_GDRIVE_ID"

# 相容舊程式：top_id 指 團隊郵件知識庫
TOP_ID = GMAIL_KB_FOLDER_ID
TOP_URL = GMAIL_KB_FOLDER_URL

SEARCH_FOLDER_ID = PARENT_KB_FOLDER_ID
SEARCH_FOLDER_URL = PARENT_KB_FOLDER_URL


def load_from_state(state_path=None):
    """若 state.json 有更新的 id，覆蓋本檔常數並回傳 drive 區塊。"""
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    path = state_path or os.path.join(root, "state.json")
    drive = json.loads(open(path, encoding="utf-8").read())["kb_tree"]["drive"]
    g = globals()
    mapping = {
        "parent_kb_folder_id": "PARENT_KB_FOLDER_ID",
        "parent_kb_folder_url": "PARENT_KB_FOLDER_URL",
        "gmail_kb_folder_id": "GMAIL_KB_FOLDER_ID",
        "gmail_kb_folder_url": "GMAIL_KB_FOLDER_URL",
        "chat_kb_folder_id": "CHAT_KB_FOLDER_ID",
        "chat_kb_folder_url": "CHAT_KB_FOLDER_URL",
        "top_id": "TOP_ID",
        "top_url": "TOP_URL",
    }
    for src, dst in mapping.items():
        if drive.get(src):
            g[dst] = drive[src]
    folders = drive.get("chat_folders") or {}
    if folders.get("GoogleChat"):
        g["GOOGLECHAT_FOLDER_ID"] = folders["GoogleChat"]
    if folders.get("_inbox_通訊匯出"):
        g["INBOX_EXPORT_FOLDER_ID"] = folders["_inbox_通訊匯出"]
    g["SEARCH_FOLDER_ID"] = g["PARENT_KB_FOLDER_ID"]
    g["SEARCH_FOLDER_URL"] = g["PARENT_KB_FOLDER_URL"]
    return drive
