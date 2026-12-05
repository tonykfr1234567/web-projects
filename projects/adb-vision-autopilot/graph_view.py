"""自我學習畫面流程圖 HTML 視覺化匯出工具（對應規格【三、8】）。

功能：
- 讀取 screen_graph.db（screens 表與 actions 表），產出完全離線、免外網 CDN 的單一 HTML 互動報表。
- 內含：統計總覽卡片、支援滑鼠拖曳／縮放與節點點擊高亮的 SVG 有向畫面流程圖、特徵錨點小圖 Base64 預覽牆、以及可即時搜尋的轉換路徑明細表。
- 預設背景靜默輸出至 logs/screen_graph.html，絕不自動跳出任何視窗；僅在使用者主動加上 --open 參數（或雙擊 VIEW_GRAPH.bat）時才以預設瀏覽器開啟。
"""

from __future__ import annotations

import argparse
import base64
import html
import json
import os
import sys
import webbrowser
from collections import deque
from datetime import datetime
from pathlib import Path
from typing import Any

from wos_bot.config_loader import PROJECT_ROOT
from wos_bot.screen_graph import GraphAction, ScreenGraphDB, ScreenNode
from wos_bot.vision.matcher import RoiTemplateMatcher


def _encode_png_b64(path: Path) -> str:
    if not path.exists() or not path.is_file():
        return ""
    try:
        raw = path.read_bytes()
        return "data:image/png;base64," + base64.b64encode(raw).decode("ascii")
    except OSError:
        return ""


def _compute_layered_layout(
    screens: list[ScreenNode],
    actions: list[GraphAction],
) -> tuple[dict[str, tuple[int, int]], int, int]:
    """以 main_city 為根節點進行 BFS 分層排版，回傳每個 screen_id 的 (x, y) 左上座標與畫布寬高。"""
    node_ids = [s.screen_id for s in screens]
    known_set = set(node_ids)

    # 將僅出現在 actions 表但尚未登記於 screens 表的目標節點（排除 unknown / any_change）一併納入畫布
    for a in actions:
        for sid in (a.from_screen, a.to_screen):
            if sid and sid not in ("unknown", "any_change", "paused") and sid not in known_set:
                known_set.add(sid)
                node_ids.append(sid)

    adj: dict[str, list[str]] = {sid: [] for sid in node_ids}
    undirected_deg: dict[str, int] = {sid: 0 for sid in node_ids}
    for a in actions:
        u, v = a.from_screen, a.to_screen
        if u in known_set and v in known_set and u != v:
            adj[u].append(v)
            undirected_deg[u] += 1
            undirected_deg[v] += 1

    layers: dict[str, int] = {}
    if "main_city" in known_set:
        q: deque[str] = deque(["main_city"])
        layers["main_city"] = 0
        while q:
            cur = q.popleft()
            for nxt in adj.get(cur, []):
                if nxt not in layers:
                    layers[nxt] = layers[cur] + 1
                    q.append(nxt)

    # 有連線但未從 main_city 連通的節點排在下一層；完全尚無邊的畫面排在底部備用區
    max_bfs_layer = max(layers.values(), default=0)
    connected_unreached = [sid for sid in node_ids if sid not in layers and undirected_deg.get(sid, 0) > 0]
    isolated = [sid for sid in node_ids if sid not in layers and undirected_deg.get(sid, 0) == 0]

    for sid in connected_unreached:
        layers[sid] = max_bfs_layer + 1

    grouped: dict[int, list[str]] = {}
    for sid, lyr in layers.items():
        grouped.setdefault(lyr, []).append(sid)

    card_w, card_h = 220, 74
    gap_x, gap_y = 64, 92
    pad_x, pad_y = 48, 48

    max_cols = max([len(v) for v in grouped.values()] + [4])
    max_cols = min(max(max_cols, 4), 6)

    positions: dict[str, tuple[int, int]] = {}
    cur_y = pad_y

    for lyr in sorted(grouped.keys()):
        row_nodes = grouped[lyr]
        for idx, sid in enumerate(row_nodes):
            col = idx % max_cols
            sub_row = idx // max_cols
            x = pad_x + col * (card_w + gap_x)
            y = cur_y + sub_row * (card_h + 40)
            positions[sid] = (x, y)
        rows_used = (len(row_nodes) + max_cols - 1) // max_cols
        cur_y += rows_used * (card_h + 40) + (gap_y - 40)

    if isolated:
        cur_y += 20
        for idx, sid in enumerate(isolated):
            col = idx % max_cols
            sub_row = idx // max_cols
            x = pad_x + col * (card_w + gap_x)
            y = cur_y + sub_row * (card_h + 28)
            positions[sid] = (x, y)
        rows_used = (len(isolated) + max_cols - 1) // max_cols
        cur_y += rows_used * (card_h + 28) + pad_y

    canvas_w = max(1180, pad_x * 2 + max_cols * card_w + (max_cols - 1) * gap_x)
    canvas_h = max(480, cur_y + pad_y)
    return positions, canvas_w, canvas_h


def generate_graph_html(
    db_path: Path | None = None,
    out_html: Path | None = None,
    project_root: Path | None = None,
) -> Path:
    """從 screen_graph.db 匯出完整繁體中文互動式 HTML 流程圖報表並回傳檔案路徑。"""
    root = project_root or PROJECT_ROOT
    db_file = db_path or (root / "screen_graph.db")
    out_file = out_html or (root / "logs" / "screen_graph.html")

    graph_db = ScreenGraphDB(db_path=db_file, project_root=root)
    screens = graph_db.list_screens()
    if not screens and (root / "templates.yaml").exists():
        matcher = RoiTemplateMatcher(templates_yaml=root / "templates.yaml", project_root=root)
        graph_db.bootstrap_from_templates_yaml(matcher)
        screens = graph_db.list_screens()

    actions = graph_db.list_actions(include_expired=True)
    screen_map: dict[str, ScreenNode] = {s.screen_id: s for s in screens}

    active_actions = [a for a in actions if not a.expired]
    expired_actions = [a for a in actions if a.expired]
    vlm_screens = [s for s in screens if s.learned_source == "vlm" or s.screen_id.startswith("vlm_")]
    total_success = sum(a.success_count for a in actions)
    total_fail = sum(a.fail_count for a in actions)

    positions, svg_w, svg_h = _compute_layered_layout(screens, actions)
    card_w, card_h = 220, 74

    # 建立 SVG 連線與節點
    svg_edges: list[str] = []
    pair_counts: dict[tuple[str, str], int] = {}

    for act in actions:
        u, v = act.from_screen, act.to_screen
        if u not in positions or v not in positions:
            continue
        ux, uy = positions[u]
        vx, vy = positions[v]

        idx_offset = pair_counts.get((u, v), 0)
        pair_counts[(u, v)] = idx_offset + 1
        curve_shift = (idx_offset - 0.5) * 28 if idx_offset > 0 else 0

        if u == v:
            # 自迴圈（例如在同畫面點擊捐獻或領取）
            sx, sy = ux + card_w - 24, uy
            path_d = f"M {sx} {sy} C {sx + 42} {sy - 48}, {sx + 68} {sy + 22}, {ux + card_w} {uy + 26}"
            lx, ly = sx + 36, sy - 22
        else:
            sx, sy = ux + card_w // 2, uy + card_h
            tx, ty = vx + card_w // 2, vy
            if uy > vy:
                # 往上返回的邊從右側繞回，避免穿過中間卡片文字
                sx, sy = ux + card_w, uy + card_h // 2
                tx, ty = vx + card_w, vy + card_h // 2
                ctrl_x = max(sx, tx) + 68 + idx_offset * 22
                path_d = f"M {sx} {sy} C {ctrl_x} {sy}, {ctrl_x} {ty}, {tx} {ty}"
                lx, ly = ctrl_x - 10, (sy + ty) // 2
            elif uy == vy:
                sy = uy + card_h // 2
                ty = vy + card_h // 2
                sx = ux + card_w if ux < vx else ux
                tx = vx if ux < vx else vx + card_w
                mid_y = sy - 42 - idx_offset * 18
                path_d = f"M {sx} {sy} Q {(sx + tx) // 2} {mid_y} {tx} {ty}"
                lx, ly = (sx + tx) // 2, mid_y - 6
            else:
                mid_y = (sy + ty) // 2
                cx1 = sx + curve_shift
                cx2 = tx + curve_shift
                path_d = f"M {sx} {sy} C {cx1} {mid_y}, {cx2} {mid_y}, {tx} {ty}"
                lx, ly = int((sx + tx) / 2 + curve_shift), mid_y - 4

        stroke = "#ef4444" if act.expired else ("#22c55e" if act.success_rate >= 0.8 else "#38bdf8")
        dash = ' stroke-dasharray="6,4"' if act.expired else ""
        marker = "url(#arrow-exp)" if act.expired else ("url(#arrow-ok)" if act.success_rate >= 0.8 else "url(#arrow-info)")
        short_spec = act.target_spec if len(act.target_spec) <= 22 else act.target_spec[:20] + "…"
        rate_txt = f"{act.success_rate * 100:.0f}% ({act.success_count}/{act.total_runs})"
        if act.expired:
            rate_txt += " [過期]"

        tooltip = html.escape(
            f"{u} -> {v} | 動作: {act.target_spec} | 成功: {act.success_count}, 失敗: {act.fail_count} | 任務: {act.intent or '-'}"
        )
        svg_edges.append(
            f'<g class="graph-edge" data-from="{html.escape(u)}" data-to="{html.escape(v)}">'
            f'<title>{tooltip}</title>'
            f'<path d="{path_d}" fill="none" stroke="{stroke}" stroke-width="2.2"{dash} marker-end="{marker}" opacity="0.88"/>'
            f'<rect x="{lx - 68}" y="{ly - 13}" width="136" height="18" rx="4" fill="#0f172a" opacity="0.86"/>'
            f'<text x="{lx}" y="{ly}" text-anchor="middle" fill="#e2e8f0" font-size="10.5">{html.escape(short_spec)} · {html.escape(rate_txt)}</text>'
            f"</g>"
        )

    svg_nodes: list[str] = []
    for sid, (nx, ny) in positions.items():
        s_node = screen_map.get(sid)
        disp_name = s_node.name if s_node else sid
        short_name = disp_name if len(disp_name) <= 15 else disp_name[:14] + "…"
        is_vlm = bool(s_node and (s_node.learned_source == "vlm" or sid.startswith("vlm_")))
        border_col = "#f59e0b" if is_vlm else ("#10b981" if sid == "main_city" else "#3b82f6")
        badge_bg = "#78350f" if is_vlm else "#1e3a8a"
        badge_txt = "VLM 自學" if is_vlm else "模板錨點"
        roi_str = f"ROI {list(s_node.roi)}" if s_node else "動態節點"

        svg_nodes.append(
            f'<g class="graph-node" data-screen="{html.escape(sid)}" transform="translate({nx},{ny})" style="cursor:pointer">'
            f'<rect width="{card_w}" height="{card_h}" rx="10" fill="#1e293b" stroke="{border_col}" stroke-width="2.2"/>'
            f'<rect x="{card_w - 64}" y="8" width="56" height="18" rx="4" fill="{badge_bg}"/>'
            f'<text x="{card_w - 36}" y="20" text-anchor="middle" fill="#f8fafc" font-size="10">{badge_txt}</text>'
            f'<text x="12" y="24" fill="#f8fafc" font-size="13" font-weight="bold">{html.escape(short_name)}</text>'
            f'<text x="12" y="44" fill="#94a3b8" font-size="11">{html.escape(sid)}</text>'
            f'<text x="12" y="62" fill="#64748b" font-size="10">{html.escape(roi_str)}</text>'
            f"</g>"
        )

    # 建立畫面特徵小圖卡片
    screen_cards_html: list[str] = []
    for s in screens:
        img_uri = _encode_png_b64(root / s.feature_path)
        img_tag = (
            f'<img src="{img_uri}" alt="{html.escape(s.screen_id)}" class="anchor-thumb"/>'
            if img_uri
            else '<div class="anchor-missing">無預覽圖</div>'
        )
        src_badge = (
            '<span class="badge badge-vlm">VLM 自我學習</span>'
            if (s.learned_source == "vlm" or s.screen_id.startswith("vlm_"))
            else '<span class="badge badge-tpl">OpenCV 模板</span>'
        )
        screen_cards_html.append(
            f'<div class="screen-card" data-search="{html.escape((s.screen_id + " " + s.name).lower())}">'
            f'<div class="thumb-wrap">{img_tag}</div>'
            f'<div class="screen-meta">'
            f'<div class="screen-title">{html.escape(s.name)} {src_badge}</div>'
            f'<div class="screen-id">ID: <code>{html.escape(s.screen_id)}</code></div>'
            f'<div class="screen-roi">局部搜尋 ROI: <code>{list(s.roi)}</code></div>'
            f'<div class="screen-path">檔案: <code>{html.escape(s.feature_path)}</code></div>'
            f"</div></div>"
        )

    # 建立動作明細列
    action_rows_html: list[str] = []
    for a in actions:
        pct = round(a.success_rate * 100.0, 1)
        status_badge = (
            '<span class="badge badge-exp">已過期 (連敗淘汰)</span>'
            if a.expired
            else '<span class="badge badge-ok">有效啟用中</span>'
        )
        bar_color = "#ef4444" if a.expired else ("#22c55e" if pct >= 80 else "#38bdf8")
        search_key = f"{a.from_screen} {a.target_spec} {a.to_screen} {a.intent}".lower()
        action_rows_html.append(
            f'<tr class="action-row" data-search="{html.escape(search_key)}">'
            f"<td><code>{html.escape(a.from_screen)}</code></td>"
            f"<td><code>{html.escape(a.target_spec)}</code></td>"
            f"<td><code>{html.escape(a.to_screen)}</code></td>"
            f"<td>{html.escape(a.intent or '-')}</td>"
            f'<td class="num">{a.success_count}</td>'
            f'<td class="num">{a.fail_count}</td>'
            f'<td class="num">{a.consecutive_failures}</td>'
            f'<td><div class="rate-wrap"><div class="rate-bar" style="width:{min(100.0, pct)}%;background:{bar_color}"></div></div>'
            f'<span class="rate-txt">{pct:.1f}%</span></td>'
            f"<td>{status_badge}</td>"
            f'<td class="ts">{html.escape(a.last_used_at)}</td>'
            f"</tr>"
        )

    gen_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    doc = f"""<!DOCTYPE html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>《無盡冬日》自我學習畫面流程圖報表 (screen_graph.db)</title>
<style>
  :root {{
    --bg: #0b1120;
    --panel: #111827;
    --card: #1e293b;
    --border: #334155;
    --text: #f1f5f9;
    --muted: #94a3b8;
    --accent: #38bdf8;
    --ok: #22c55e;
    --warn: #f59e0b;
    --danger: #ef4444;
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0; padding: 24px 32px;
    background: var(--bg); color: var(--text);
    font-family: "Microsoft JhengHei UI", "PingFang TC", system-ui, sans-serif;
    line-height: 1.5;
  }}
  header {{
    display: flex; justify-content: space-between; align-items: flex-end;
    border-bottom: 1px solid var(--border); padding-bottom: 16px; margin-bottom: 22px;
  }}
  h1 {{ margin: 0; font-size: 24px; color: #fff; }}
  .subtitle {{ color: var(--muted); font-size: 13.5px; margin-top: 4px; }}
  .kpi-grid {{
    display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 14px; margin-bottom: 24px;
  }}
  .kpi-card {{
    background: var(--panel); border: 1px solid var(--border);
    border-radius: 10px; padding: 14px 18px;
  }}
  .kpi-label {{ color: var(--muted); font-size: 12.5px; }}
  .kpi-val {{ font-size: 28px; font-weight: 700; margin-top: 4px; }}
  section {{
    background: var(--panel); border: 1px solid var(--border);
    border-radius: 12px; padding: 18px 20px; margin-bottom: 24px;
  }}
  h2 {{ margin: 0 0 12px 0; font-size: 17px; display: flex; align-items: center; justify-content: space-between; }}
  .hint {{ color: var(--muted); font-size: 12.5px; font-weight: normal; }}
  .svg-viewport {{
    width: 100%; height: 540px; overflow: auto;
    background: radial-gradient(circle at 20px 20px, #1e293b 1.2px, #090e1a 1.2px);
    background-size: 24px 24px;
    border: 1px solid var(--border); border-radius: 8px;
  }}
  .toolbar {{ display: flex; gap: 10px; align-items: center; margin-bottom: 12px; }}
  input[type="search"] {{
    background: #0f172a; border: 1px solid var(--border); color: var(--text);
    padding: 7px 12px; border-radius: 6px; width: 320px; font-size: 13.5px;
  }}
  button {{
    background: var(--card); color: var(--text); border: 1px solid var(--border);
    padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 12.5px;
  }}
  button:hover {{ border-color: var(--accent); }}
  .screen-grid {{
    display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 12px;
  }}
  .screen-card {{
    display: flex; gap: 12px; background: var(--card);
    border: 1px solid var(--border); border-radius: 8px; padding: 10px; align-items: center;
  }}
  .thumb-wrap {{
    width: 84px; height: 84px; flex-shrink: 0; background: #0f172a;
    border-radius: 6px; display: flex; align-items: center; justify-content: center; overflow: hidden;
    border: 1px solid #334155;
  }}
  .anchor-thumb {{ max-width: 100%; max-height: 100%; object-fit: contain; }}
  .anchor-missing {{ color: var(--muted); font-size: 11px; }}
  .screen-meta {{ font-size: 12px; overflow: hidden; }}
  .screen-title {{ font-weight: 700; font-size: 13.5px; color: #fff; margin-bottom: 3px; }}
  .screen-id, .screen-roi, .screen-path {{ color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }}
  code {{ background: #0f172a; padding: 1px 5px; border-radius: 4px; color: #7dd3fc; font-size: 12px; }}
  .badge {{ display: inline-block; padding: 1px 7px; border-radius: 99px; font-size: 11px; font-weight: 600; }}
  .badge-tpl {{ background: #1e3a8a; color: #bfdbfe; }}
  .badge-vlm {{ background: #78350f; color: #fde68a; }}
  .badge-ok {{ background: #14532d; color: #bbf7d0; }}
  .badge-exp {{ background: #7f1d1d; color: #fecaca; }}
  table {{ width: 100%; border-collapse: collapse; font-size: 13px; }}
  th, td {{ padding: 8px 10px; border-bottom: 1px solid #1e293b; text-align: left; }}
  th {{ color: var(--muted); font-weight: 600; background: #0f172a; position: sticky; top: 0; }}
  td.num {{ text-align: right; font-variant-numeric: tabular-nums; }}
  td.ts {{ color: var(--muted); font-size: 12px; }}
  .rate-wrap {{ display: inline-block; width: 64px; height: 8px; background: #0f172a; border-radius: 4px; overflow: hidden; vertical-align: middle; margin-right: 6px; }}
  .rate-bar {{ height: 100%; }}
  .dimmed {{ opacity: 0.16 !important; }}
</style>
</head>
<body>
<header>
  <div>
    <h1>《無盡冬日 Whiteout Survival》自我學習畫面流程圖</h1>
    <div class="subtitle">資料庫來源：<code>{html.escape(str(db_file))}</code> ｜ 固定解析度：720×1280 (DPI 320)</div>
  </div>
  <div class="subtitle">匯出時間：{gen_time}</div>
</header>

<div class="kpi-grid">
  <div class="kpi-card">
    <div class="kpi-label">已學會畫面總數 (screens)</div>
    <div class="kpi-val" style="color:var(--accent)">{len(screens)} <span style="font-size:13px;color:var(--muted)">(含 VLM 自學 {len(vlm_screens)})</span></div>
  </div>
  <div class="kpi-card">
    <div class="kpi-label">有效轉換路徑數 (expired = 0)</div>
    <div class="kpi-val" style="color:var(--ok)">{len(active_actions)}</div>
  </div>
  <div class="kpi-card">
    <div class="kpi-label">累計實機成功轉換次數</div>
    <div class="kpi-val" style="color:#a7f3d0">{total_success} <span style="font-size:13px;color:var(--muted)">(失敗 {total_fail})</span></div>
  </div>
  <div class="kpi-card">
    <div class="kpi-label">連敗 3 次自動過期路徑 (expired = 1)</div>
    <div class="kpi-val" style="color:var(--danger)">{len(expired_actions)}</div>
  </div>
</div>

<section>
  <h2>
    <span>互動式畫面狀態轉換圖（點擊任一畫面節點可高亮進出路徑）</span>
    <span class="hint">綠線＝成功率 ≥80% ｜ 藍線＝探索中 ｜ 紅虛線＝連敗 3 次已淘汰過期</span>
  </h2>
  <div class="toolbar">
    <button type="button" onclick="resetHighlight()">顯示全部路徑</button>
    <button type="button" onclick="zoomSvg(1.15)">放大 ＋</button>
    <button type="button" onclick="zoomSvg(0.87)">縮小 －</button>
    <button type="button" onclick="resetZoom()">100% 重置比例</button>
    <span id="selectedHint" class="hint">目前顯示：全部畫面節點</span>
  </div>
  <div class="svg-viewport" id="svgViewport">
    <svg id="flowSvg" width="{svg_w}" height="{svg_h}" viewBox="0 0 {svg_w} {svg_h}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="arrow-ok" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#22c55e"/>
        </marker>
        <marker id="arrow-info" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/>
        </marker>
        <marker id="arrow-exp" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#ef4444"/>
        </marker>
      </defs>
      {"".join(svg_edges)}
      {"".join(svg_nodes)}
    </svg>
  </div>
</section>

<section>
  <h2>
    <span>轉換動作與成功率統計表 (actions 表，共 {len(actions)} 筆)</span>
    <input type="search" id="actionSearch" placeholder="搜尋來源畫面、目標模板、座標或任務代號…" oninput="filterRows()"/>
  </h2>
  <div style="max-height:420px;overflow:auto;">
    <table>
      <thead>
        <tr>
          <th>來源畫面 (from_screen)</th>
          <th>點擊動作 (target_spec)</th>
          <th>結果畫面 (to_screen)</th>
          <th>所屬任務 (intent)</th>
          <th class="num">成功</th>
          <th class="num">失敗</th>
          <th class="num">連敗</th>
          <th>成功率</th>
          <th>狀態</th>
          <th>最後使用時間</th>
        </tr>
      </thead>
      <tbody>
        {"".join(action_rows_html) if action_rows_html else '<tr><td colspan="10" style="text-align:center;color:#94a3b8;padding:24px;">目前尚無動作轉換記錄，執行任一任務後將自動寫入統計。</td></tr>'}
      </tbody>
    </table>
  </div>
</section>

<section>
  <h2>
    <span>已學會畫面與局部特徵錨點小圖牆 (screens 表，共 {len(screens)} 個畫面)</span>
  </h2>
  <div class="screen-grid">
    {"".join(screen_cards_html)}
  </div>
</section>

<script>
  let currentScale = 1.0;
  const svgEl = document.getElementById('flowSvg');
  const baseW = {svg_w};
  const baseH = {svg_h};

  function zoomSvg(factor) {{
    currentScale = Math.min(2.2, Math.max(0.45, currentScale * factor));
    svgEl.setAttribute('width', Math.round(baseW * currentScale));
    svgEl.setAttribute('height', Math.round(baseH * currentScale));
  }}
  function resetZoom() {{
    currentScale = 1.0;
    svgEl.setAttribute('width', baseW);
    svgEl.setAttribute('height', baseH);
  }}
  function resetHighlight() {{
    document.querySelectorAll('.graph-node, .graph-edge').forEach(el => el.classList.remove('dimmed'));
    document.getElementById('selectedHint').textContent = '目前顯示：全部畫面節點';
  }}
  document.querySelectorAll('.graph-node').forEach(node => {{
    node.addEventListener('click', () => {{
      const scr = node.getAttribute('data-screen');
      const connected = new Set([scr]);
      document.querySelectorAll('.graph-edge').forEach(edge => {{
        const f = edge.getAttribute('data-from');
        const t = edge.getAttribute('data-to');
        if (f === scr || t === scr) {{
          edge.classList.remove('dimmed');
          connected.add(f);
          connected.add(t);
        }} else {{
          edge.classList.add('dimmed');
        }}
      }});
      document.querySelectorAll('.graph-node').forEach(n => {{
        if (connected.has(n.getAttribute('data-screen'))) n.classList.remove('dimmed');
        else n.classList.add('dimmed');
      }});
      document.getElementById('selectedHint').textContent = '已高亮畫面：' + scr + '（點擊「顯示全部路徑」可還原）';
    }});
  }});
  function filterRows() {{
    const q = (document.getElementById('actionSearch').value || '').trim().toLowerCase();
    document.querySelectorAll('.action-row').forEach(tr => {{
      const hay = tr.getAttribute('data-search') || '';
      tr.style.display = (!q || hay.includes(q)) ? '' : 'none';
    }});
  }}
</script>
</body>
</html>
"""
    out_file.parent.mkdir(parents=True, exist_ok=True)
    out_file.write_text(doc, encoding="utf-8")
    return out_file


def main() -> int:
    for s in (sys.stdout, sys.stderr):
        if hasattr(s, "reconfigure"):
            s.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="匯出《無盡冬日》screen_graph.db 自我學習畫面流程圖 HTML")
    parser.add_argument("--db", type=str, default="", help="SQLite 資料庫路徑（預設專案根目錄 screen_graph.db）")
    parser.add_argument("--out", type=str, default="", help="輸出 HTML 檔案路徑（預設 logs/screen_graph.html）")
    parser.add_argument("--open", action="store_true", help="產出後使用系統預設瀏覽器開啟（預設關閉以確保背景無視窗）")
    args = parser.parse_args()

    db_path = Path(args.db) if args.db else (PROJECT_ROOT / "screen_graph.db")
    out_path = Path(args.out) if args.out else (PROJECT_ROOT / "logs" / "screen_graph.html")

    saved = generate_graph_html(db_path=db_path, out_html=out_path)
    summary: dict[str, Any] = {
        "ok": True,
        "db_path": str(db_path),
        "html_path": str(saved),
        "size_bytes": saved.stat().st_size if saved.exists() else 0,
    }
    print(json.dumps(summary, ensure_ascii=False))

    if args.open and os.name == "nt":
        webbrowser.open(saved.resolve().as_uri())
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
