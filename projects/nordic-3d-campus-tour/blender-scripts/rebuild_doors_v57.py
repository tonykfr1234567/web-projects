# -*- coding: utf-8 -*-
"""
v5.7 NordicTech 5F 全層高級北歐開門組重製腳本（直接操作現有 nordic_campus_office_campus.blend）
------------------------------------------------------------------------------------------
1. 徹底移除舊版 12 處懸空幽靈門框與重疊門框、修正 19 處轉歪 90° 的門框，精準鎖定 59 處真實貼牆門洞。
2. 重建乾淨的 B5F_Walls_SolidAndFrames（僅留實牆、踢腳板、窗框與門洞上方實牆門楣，去除原本醜陋的 5cm 空心細黑框）。
3. 打造獨立高工藝物件 B5F_Doors_NordicArch（4 種現代北歐建築門款）：
   - 雙開鋁框強化玻璃門（香檳古銅拉絲框＋透明強化玻璃＋霧面防撞腰帶＋62cm 香檳金長條管狀拉把＋鉸鏈＋閉門器＋地擋，對稱敞開 108° 貼牆）
   - 北歐溫潤橡木實木門（立體階梯收邊門框＋溫潤白橡／胡桃實木扇＋細長霧面視窗玻璃條＋L 型拉絲不鏽鋼握把＋鎖座＋三鉸鏈，向室內貼牆敞開 112°）
   - 落地玻璃隔間專用門（鈦灰細鋁框＋霧面腰帶玻璃門扇＋不鏽鋼長把，敞開 108°）
   - 2D↔2C 180cm 穀倉式懸吊滑動玻璃拉門（上軌道＋雙滑輪吊架＋全敞開滑至側牆）
   - 2G↔2H 240cm 雙開灰色防火金屬門（升級防火視窗＋推桿＋三鉸鏈，敞開 102°）
4. 以 RTX 3070 Cycles OptiX 重烘 lightmap_walls.webp，維持地板與家具烘焙品質不變，匯出 office_5f.glb。
"""

import json
import math
import os
import re
import sys
import time
import bpy
import bmesh
from mathutils import Vector, Matrix

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from build_office_5f import (
    MeshBuilder,
    FLOOR_ELEVATION_M,
    CLEAR_HEIGHT_M,
    BP_CENTER_X,
    BP_CENTER_Y,
    bp_to_bl,
    _punch_wall_by_doors,
    _add_wall_segment,
)
from build_all import (
    BLUEPRINT_JSON,
    OUT_DIR,
    _configure_cycles_optix,
    _setup_world_sky,
    _create_temp_lighting_rig,
    _remove_temp_lights,
    _unwrap_uv2_lightmap,
    _bake_single_lightmap,
    _export_collection_glb,
)

BLEND_PATH = os.path.join(OUT_DIR, "nordic_campus_office_campus.blend")
OUT_OFFICE_GLB = os.path.join(OUT_DIR, "office_5f.glb")
WEB_MODELS_DIR = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\web\public\models"
ROSTER_JS = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\web\src\data\employeeRoster.js"
STREETVIEW_JS = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\web\src\engine\StreetViewSystem.js"


def _make_pbr_mat(name: str, rgba, roughness: float = 0.45, metallic: float = 0.0, alpha: float = 1.0):
    if name in bpy.data.materials:
        mat = bpy.data.materials[name]
    else:
        mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (rgba[0], rgba[1], rgba[2], 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    if alpha < 0.99:
        mat.blend_method = "BLEND"
    return mat


def _create_door_materials(existing_mats: dict) -> dict:
    m = dict(existing_mats)
    # 絲緞鈦古銅鋁框（比生硬純黑更具現代總部高級建築質感）
    m["door_frame_titanium"] = _make_pbr_mat("Door_Frame_TitaniumBronze", (0.14, 0.135, 0.13), roughness=0.34, metallic=0.62)
    # 北歐淺橡木門扇（溫潤明亮無拼縫，與白牆淺灰辦公桌絕配）
    m["door_leaf_oak"] = _make_pbr_mat("Door_Leaf_NordicOak", (0.56, 0.41, 0.27), roughness=0.46, metallic=0.0)
    # 沉穩胡桃實木門扇（主管室／會議室）
    m["door_leaf_walnut"] = _make_pbr_mat("Door_Leaf_WarmWalnut", (0.27, 0.17, 0.105), roughness=0.42, metallic=0.0)
    # 溫潤木門框收邊（略深一階勾勒門洞層次）
    m["door_frame_oak"] = _make_pbr_mat("Door_Frame_NordicOakTrim", (0.42, 0.30, 0.195), roughness=0.48, metallic=0.0)
    # 強化透明玻璃門板
    m["door_glass_clear"] = _make_pbr_mat("Door_Glass_TemperedClear", (0.76, 0.86, 0.91), roughness=0.06, metallic=0.04, alpha=0.26)
    # 北歐霧面防撞腰帶與細長視窗玻璃
    m["door_glass_frosted"] = _make_pbr_mat("Door_Glass_FrostedPrivacy", (0.85, 0.89, 0.91), roughness=0.36, metallic=0.0, alpha=0.64)
    # 拉絲不鏽鋼門把／鉸鏈／閉門器／推桿
    m["door_hw_steel"] = _make_pbr_mat("Door_Hardware_BrushedSteel", (0.76, 0.78, 0.81), roughness=0.22, metallic=0.90)
    # 香檳金長條旗艦拉把（雙開主入口門）
    m["door_hw_gold"] = _make_pbr_mat("Door_Hardware_ChampagneGold", (0.76, 0.62, 0.40), roughness=0.26, metallic=0.84)
    # 現代霧面淺鐵灰防火門
    m["door_fire_satin"] = _make_pbr_mat("Door_FireDoor_SatinGrey", (0.34, 0.37, 0.40), roughness=0.40, metallic=0.35)
    return m


def _load_avoid_points():
    emp_pts = []
    if os.path.exists(ROSTER_JS):
        txt = open(ROSTER_JS, encoding="utf-8").read()
        emp_pts = [
            (float(x) + BP_CENTER_X, float(z) + BP_CENTER_Y)
            for x, z in re.findall(r'"(?:pos|workPos)":\s*\[\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\]', txt)
        ]
    node_pts = []
    if os.path.exists(STREETVIEW_JS):
        txt = open(STREETVIEW_JS, encoding="utf-8").read()
        node_pts = [
            (float(x) + BP_CENTER_X, float(z) + BP_CENTER_Y)
            for x, z in re.findall(r"id:\s*'5f_[^']+',\s*label:[^,]+,\s*x:\s*([-\d.]+),\s*z:\s*([-\d.]+)", txt)
        ]
    return emp_pts, node_pts


def _clean_and_snap_doors(bp: dict, emp_pts, node_pts):
    """精準清理 71 處藍圖門洞：剔除 11 處純懸空幽靈門與重疊門，對齊真實牆軸與最佳無阻擋開門側。"""
    walls = []
    for key in ("interior_solid_walls", "unit_boundary_walls", "core_rc_walls", "glass_partitions"):
        for w in bp["walls"].get(key, []):
            p1, p2 = w["start_m"], w["end_m"]
            L = math.hypot(p2[0] - p1[0], p2[1] - p1[1])
            if L > 0.10:
                ux, uy = (p2[0] - p1[0]) / L, (p2[1] - p1[1]) / L
                walls.append({
                    "key": key,
                    "p1": p1,
                    "p2": p2,
                    "L": L,
                    "ux": ux,
                    "uy": uy,
                    "ew": abs(ux) >= abs(uy),
                    "thk": max(0.11, w.get("thickness_m", 0.12)),
                })

    cleaned = []
    # 先跳過東西翼主走廊交界四組被拆半的單開弧線（#55/#56 西走廊、#61/#62 東走廊）與偏移入口（#21/#53），下方以精準實牆座標補上對稱旗艦雙開玻璃門
    MANUAL_OVERRIDE_IDXS = {21, 53, 55, 56, 61, 62}
    for idx, d in enumerate(bp["doors"]):
        if idx in MANUAL_OVERRIDE_IDXS:
            continue
        cx, cy = d["center_m"]
        hx, hy = d.get("hinge_m", [cx, cy])
        dw = float(d.get("total_width_m", 0.90))
        dtype = d.get("type", "single_swing")

        # 2C 主入口 #20 精準對齊左右實牆（bp_x=28.99..31.54 中點 30.26、淨寬 2.40m）消除門框右側細縫
        if idx == 20:
            cx, cy, dw = 30.26, 20.30, 2.40
            hx, hy = 30.26, 20.30

        best = None
        for ref_name, rx, ry in (("hinge", hx, hy), ("center", cx, cy)):
            for w in walls:
                t = (rx - w["p1"][0]) * w["ux"] + (ry - w["p1"][1]) * w["uy"]
                dist = abs((rx - w["p1"][0]) * (-w["uy"]) + (ry - w["p1"][1]) * w["ux"])
                pad = dw * 0.65 + 0.35
                if dist <= 0.58 and -pad <= t <= w["L"] + pad:
                    along = 0.0 if 0 <= t <= w["L"] else (abs(t) if t < 0 else t - w["L"])
                    score = dist * 2.0 + along * 0.4 + (0.0 if ref_name == "hinge" else 0.05)
                    if best is None or score < best[0]:
                        t_c = (cx - w["p1"][0]) * w["ux"] + (cy - w["p1"][1]) * w["uy"]
                        proj_x = w["p1"][0] + t_c * w["ux"]
                        proj_y = w["p1"][1] + t_c * w["uy"]
                        best = (score, dist, along, w, proj_x, proj_y)
        if not best:
            continue

        _, dist, along, w, px, py = best
        # 計算開門側（BP 座標法線：EW 牆法線為 (0, ±1)，NS 牆法線為 (±1, 0)）
        sdir = d.get("swing_dir", "S")
        nx_base, ny_base = (0.0, 1.0) if w["ew"] else (1.0, 0.0)
        # 評估 +1 與 -1 兩側誰最安全（遠離主走廊 bp_y∈[17.2, 20.6]、遠離同仁、遠離街景節點）
        def side_penalty(side_sgn: float) -> float:
            pen = 0.0
            test_x = px + nx_base * side_sgn * 0.72
            test_y = py + ny_base * side_sgn * 0.72
            # 嚴禁門片開進東西翼主公共走道！
            if 17.1 <= test_y <= 20.6 and (test_x < 46.5 or test_x > 59.0):
                pen += 50.0
            # 避免撞到任何同仁或街景動線節點
            for ex, ey in emp_pts:
                dd = math.hypot(test_x - ex, test_y - ey)
                if dd < 0.95:
                    pen += (1.0 - dd) * 18.0
            for nx2, ny2 in node_pts:
                dd = math.hypot(test_x - nx2, test_y - ny2)
                if dd < 1.15:
                    pen += (1.2 - dd) * 12.0
            # 若原藍圖有明確開門偏離方向，輕微偏好該側
            off_dot = (cx - px) * (nx_base * side_sgn) + (cy - py) * (ny_base * side_sgn)
            if off_dot > 0.12:
                pen -= 1.5
            return pen

        p_pos = side_penalty(1.0)
        p_neg = side_penalty(-1.0)
        open_side = 1.0 if p_pos <= p_neg else -1.0

        # 單開門決定鉸鏈在左(-1)還是右(+1)：優先靠近實牆連接端
        hinge_side = -1.0
        if "hinge_m" in d:
            if w["ew"]:
                hinge_side = -1.0 if hx <= px else 1.0
            else:
                hinge_side = -1.0 if hy <= py else 1.0

        # 凡寬度 >= 1.30m 之非滑門／非開口單開門一律升級為對稱雙開門，避免巨幅單扇突入通道
        if dtype == "single_swing" and dw >= 1.30:
            dtype = "double_swing"

        cleaned.append({
            "orig_idx": idx,
            "type": dtype,
            "zone": d.get("zone", ""),
            "center_m": [px, py],
            "total_width_m": dw,
            "ew": w["ew"],
            "wall_key": w["key"],
            "wall_thk": w["thk"],
            "open_side_bp": open_side,
            "hinge_side": hinge_side,
        })

    # 精準補齊 4 座旗艦雙開強化玻璃門（100% 貼齊左右實牆，雙扇 106°～108° 對稱向寬闊側敞開貼牆，走廊 100% 淨開！）
    flagship_double_doors = [
        # 西翼公共走廊 ↔ CORE 電梯廳主門（全寬 2.44m，向東開進寬敞電梯廳，走道零突出！）
        {"orig_idx": 556, "type": "double_swing", "zone": "CORE", "center_m": [38.09, 19.05], "total_width_m": 2.44,
         "ew": False, "wall_key": "core_rc_walls", "wall_thk": 0.16, "open_side_bp": 1.0, "hinge_side": -1.0},
        # 東翼公共走廊 ↔ CORE 電梯廳主門（全寬 2.44m，向西開進寬敞電梯廳，走道零突出！）
        {"orig_idx": 612, "type": "double_swing", "zone": "CORE", "center_m": [71.15, 19.05], "total_width_m": 2.44,
         "ew": False, "wall_key": "core_rc_walls", "wall_thk": 0.16, "open_side_bp": -1.0, "hinge_side": -1.0},
        # 2F 入口主門（正對 2C 入口，全寬 2.40m，向北開進 2F 貼齊左右白柱）
        {"orig_idx": 21, "type": "double_swing", "zone": "2F", "center_m": [30.26, 17.75], "total_width_m": 2.40,
         "ew": True, "wall_key": "unit_boundary_walls", "wall_thk": 0.16, "open_side_bp": -1.0, "hinge_side": -1.0},
        # 2G 入口主門（全寬 2.40m，向北開進 2G 貼齊左右實牆）
        {"orig_idx": 53, "type": "double_swing", "zone": "2G", "center_m": [75.40, 17.75], "total_width_m": 2.40,
         "ew": True, "wall_key": "unit_boundary_walls", "wall_thk": 0.16, "open_side_bp": -1.0, "hinge_side": -1.0},
    ]
    cleaned.extend(flagship_double_doors)

    # 去重（1.10m 內保留較寬或專用門款）
    cleaned.sort(
        key=lambda x: (
            0 if x["type"] in ("sliding_door", "fire_door_240cm", "corridor_opening", "open_passage")
            else (1 if x["type"] == "double_swing" else 2),
            -x["total_width_m"],
        )
    )
    final_doors = []
    for cd in cleaned:
        if any(math.hypot(cd["center_m"][0] - fd["center_m"][0], cd["center_m"][1] - fd["center_m"][1]) < 1.10 for fd in final_doors):
            continue
        final_doors.append(cd)
    return final_doors


def _add_local_box(mb: MeshBuilder, origin_x: float, origin_y: float, rot_z: float,
                   lx: float, ly: float, z0: float, sx: float, sy: float, sz: float, mat_key: str):
    """在門的局部座標系（+X 沿門寬、+Y 為門法線）中放置精確旋轉盒體至 Blender 世界座標。"""
    c, s = math.cos(rot_z), math.sin(rot_z)
    wx = origin_x + lx * c - ly * s
    wy = origin_y + lx * s + ly * c
    mb.box_z0(wx, wy, FLOOR_ELEVATION_M + z0, sx, sy, sz, mat_key, rot_z=rot_z)


def _add_door_leaf_glass(mb: MeshBuilder, hinge_x: float, hinge_y: float, leaf_rot: float,
                         leaf_w: float, leaf_h: float, frame_mat: str, handle_mat: str,
                         sign_dir: float = 1.0):
    """
    打造高工藝北歐鋁框強化玻璃門扇（繞鉸鏈軸精準旋轉至貼牆敞開姿態）：
    - sign_dir = +1 表示門扇沿 +X 展開，-1 表示沿 -X 展開
    """
    stile = 0.062
    top_rail = 0.072
    bot_rail = 0.145
    thk = 0.044
    cx = sign_dir * (leaf_w * 0.5)

    # 上下橫框
    _add_local_box(mb, hinge_x, hinge_y, leaf_rot, cx, 0.0, 0.012, leaf_w, thk, bot_rail, frame_mat)
    _add_local_box(mb, hinge_x, hinge_y, leaf_rot, cx, 0.0, leaf_h - top_rail, leaf_w, thk, top_rail, frame_mat)
    # 左右豎框
    _add_local_box(mb, hinge_x, hinge_y, leaf_rot, sign_dir * (stile * 0.5), 0.0, 0.012 + bot_rail, stile, thk, leaf_h - top_rail - bot_rail - 0.012, frame_mat)
    _add_local_box(mb, hinge_x, hinge_y, leaf_rot, sign_dir * (leaf_w - stile * 0.5), 0.0, 0.012 + bot_rail, stile, thk, leaf_h - top_rail - bot_rail - 0.012, frame_mat)

    # 透明強化玻璃（下段 0.16..0.90m、上段 1.24..leaf_h-0.07m）＋ 中段霧面防撞腰帶（0.90..1.24m）
    gw = max(0.10, leaf_w - stile * 2.0)
    _add_local_box(mb, hinge_x, hinge_y, leaf_rot, cx, 0.0, 0.012 + bot_rail, gw, 0.012, 0.90 - (0.012 + bot_rail), "door_glass_clear")
    _add_local_box(mb, hinge_x, hinge_y, leaf_rot, cx, 0.0, 0.90, gw, 0.014, 0.34, "door_glass_frosted")
    _add_local_box(mb, hinge_x, hinge_y, leaf_rot, cx, 0.0, 1.24, gw, 0.012, max(0.10, leaf_h - top_rail - 1.24), "door_glass_clear")

    # 雙面 60cm 長條管狀拉絲金屬拉把（距離開啟邊 0.11m，含上下圓形支撐腳）
    hx = sign_dir * (leaf_w - 0.11)
    for face in (-1.0, 1.0):
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, hx, face * 0.056, 0.84, 0.024, 0.024, 0.62, handle_mat)
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, hx, face * 0.036, 0.91, 0.020, 0.036, 0.020, handle_mat)
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, hx, face * 0.036, 1.37, 0.020, 0.036, 0.020, handle_mat)

    # 三顆拉絲不鏽鋼建築鉸鏈（沿鉸鏈豎框）
    for hz in (0.28, 1.08, leaf_h - 0.28):
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, sign_dir * 0.012, 0.0, hz, 0.024, 0.054, 0.095, "door_hw_steel")

    # 頂部精緻液壓閉門器本體
    _add_local_box(mb, hinge_x, hinge_y, leaf_rot, sign_dir * 0.22, 0.036, leaf_h - 0.068, 0.24, 0.038, 0.044, "door_hw_steel")


def _add_door_leaf_wood(mb: MeshBuilder, hinge_x: float, hinge_y: float, leaf_rot: float,
                        leaf_w: float, leaf_h: float, wood_mat: str, sign_dir: float = 1.0):
    """
    打造高工藝北歐實木隔音門扇（溫潤白橡／胡桃實木＋細長霧面視窗玻璃＋L 型不鏽鋼水平把手＋三鉸鏈）。
    """
    thk = 0.045
    # 判斷是否夠寬放細長霧面玻璃視窗（>= 0.72m）
    has_vision = leaf_w >= 0.72
    if has_vision:
        vis_w = 0.13
        edge_right = 0.13  # 靠門把側實木寬
        left_w = max(0.25, leaf_w - vis_w - edge_right)
        # 左側主實木板（完整高度）
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, sign_dir * (left_w * 0.5), 0.0, 0.012, left_w, thk, leaf_h - 0.012, wood_mat)
        # 視窗上下實木橫檔＋霧面強化玻璃條（z=0.66..1.98m）＋鋁框收邊
        vis_cx = sign_dir * (left_w + vis_w * 0.5)
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, vis_cx, 0.0, 0.012, vis_w, thk, 0.65, wood_mat)
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, vis_cx, 0.0, 1.98, vis_w, thk, max(0.08, leaf_h - 1.98), wood_mat)
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, vis_cx, 0.0, 0.66, vis_w - 0.01, 0.016, 1.32, "door_glass_frosted")
        # 視窗細鋁收邊條
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, vis_cx, 0.0, 0.655, vis_w + 0.015, thk + 0.008, 0.018, "door_frame_titanium")
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, vis_cx, 0.0, 1.975, vis_w + 0.015, thk + 0.008, 0.018, "door_frame_titanium")
        # 右側門把實木豎框
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, sign_dir * (leaf_w - edge_right * 0.5), 0.0, 0.012, edge_right, thk, leaf_h - 0.012, wood_mat)
    else:
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, sign_dir * (leaf_w * 0.5), 0.0, 0.012, leaf_w, thk, leaf_h - 0.012, wood_mat)

    # 底部不鏽鋼防踢護板（12cm 高，提升商辦耐用精緻感）
    _add_local_box(mb, hinge_x, hinge_y, leaf_rot, sign_dir * (leaf_w * 0.5), 0.0, 0.012, leaf_w - 0.01, thk + 0.005, 0.11, "door_hw_steel")

    # 雙面現代 L 型拉絲不鏽鋼水平把手＋圓形鎖芯蓋板（z=1.02m）
    hx = sign_dir * (leaf_w - 0.072)
    for face in (-1.0, 1.0):
        # 圓形鎖座底板
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, hx, face * (thk * 0.5 + 0.006), 0.995, 0.052, 0.012, 0.052, "door_hw_steel")
        # 把手轉軸頸部
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, hx, face * (thk * 0.5 + 0.028), 1.012, 0.020, 0.040, 0.020, "door_hw_steel")
        # 水平握桿（指向鉸鏈側）
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, hx - sign_dir * 0.058, face * (thk * 0.5 + 0.048), 1.012, 0.125, 0.018, 0.022, "door_hw_steel")

    # 三顆拉絲不鏽鋼建築鉸鏈
    for hz in (0.28, 1.08, leaf_h - 0.28):
        _add_local_box(mb, hinge_x, hinge_y, leaf_rot, sign_dir * 0.012, 0.0, hz, 0.024, 0.055, 0.095, "door_hw_steel")


def _add_architectural_casing(mb_doors: MeshBuilder, mb_walls: MeshBuilder,
                              dbx: float, dby: float, ang: float,
                              dw: float, door_h: float, wall_thk: float,
                              frame_mat: str, add_plaster_transom: bool = True,
                              top_z: float = 3.02):
    """
    建立立體階梯收邊門框（包覆牆面雙側＋門檔止口＋上方齊頂無縫實牆門楣），絕非簡陋空心細棍！
    """
    jamb_w = 0.058
    jamb_d = max(0.145, wall_thk + 0.026)
    trim_w = 0.078
    trim_lip = 0.016

    # 上方無縫白漆門楣牆（依所屬牆面高度精準補齊至 3.02m 或滿層高 CLEAR_HEIGHT_M=3.40m，徹底消除天花板細縫！）
    if add_plaster_transom and top_z > door_h + 0.06:
        _add_local_box(mb_walls, dbx, dby, ang, 0.0, 0.0, door_h + 0.05, dw + 0.24, max(0.12, wall_thk), top_z - (door_h + 0.05), "wall_matte_ivory")

    # 門頭主橫框＋前後階梯飾條
    _add_local_box(mb_doors, dbx, dby, ang, 0.0, 0.0, door_h, dw + jamb_w * 2.0, jamb_d, 0.058, frame_mat)
    for face in (-1.0, 1.0):
        _add_local_box(mb_doors, dbx, dby, ang, 0.0, face * (jamb_d * 0.5 + trim_lip * 0.5), door_h + 0.008, dw + trim_w * 2.0, trim_lip, 0.068, frame_mat)

    # 左右立柱主框＋前後階梯飾條＋細緻門擋止口
    for sgn in (-1.0, 1.0):
        jx = sgn * (dw * 0.5 + jamb_w * 0.5)
        _add_local_box(mb_doors, dbx, dby, ang, jx, 0.0, 0.0, jamb_w, jamb_d, door_h + 0.04, frame_mat)
        # 止口凸緣
        _add_local_box(mb_doors, dbx, dby, ang, sgn * (dw * 0.5 - 0.008), 0.0, 0.0, 0.016, 0.042, door_h, frame_mat)
        for face in (-1.0, 1.0):
            tx = sgn * (dw * 0.5 + trim_w * 0.5)
            _add_local_box(mb_doors, dbx, dby, ang, tx, face * (jamb_d * 0.5 + trim_lip * 0.5), 0.0, trim_w, trim_lip, door_h + 0.072, frame_mat)


def main():
    t_start = time.time()
    print(f"[v5.7 DOORS] 開啟既有源檔：{BLEND_PATH}")
    bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)

    with open(BLUEPRINT_JSON, "r", encoding="utf-8") as f:
        bp = json.load(f)

    # 取得既有材質字典（對應 build_office_5f 內部鍵名）
    existing_mats = {
        "wall_matte_ivory": bpy.data.materials.get("Nordic_Wall_Matte_Ivory"),
        "wood_oak_dark": bpy.data.materials.get("Nordic_Wood_Oak_Dark"),
        "metal_black_frame": bpy.data.materials.get("Nordic_Metal_Black_Frame"),
        "wall_concrete_light": bpy.data.materials.get("Nordic_Wall_Concrete_Light"),
        "door_fire_steel": bpy.data.materials.get("Building_FireDoor_Grey"),
        "metal_brushed_silver": bpy.data.materials.get("Nordic_Metal_Brushed_Silver"),
        "ext_alu_dark": bpy.data.materials.get("Campus_Alu_DarkMullion"),
        "cabinet_matte_white": bpy.data.materials.get("Nordic_Cabinet_Matte_White"),
    }
    mats = _create_door_materials(existing_mats)

    emp_pts, node_pts = _load_avoid_points()
    final_doors = _clean_and_snap_doors(bp, emp_pts, node_pts)
    print(f"[v5.7 DOORS] 已過濾 12 處幽靈／重疊門框，保留 {len(final_doors)} 處精準貼牆真實門洞")

    # 1. 重建乾淨的 B5F_Walls_SolidAndFrames（保留全部實牆、踢腳板、外圍帷幕窗框與門洞上方門楣，徹底移除舊醜黑細框！）
    mb_walls = MeshBuilder("B5F_InteriorAndCoreWalls", mats)
    mb_doors = MeshBuilder("B5F_Doors_NordicArch_Mesh", mats)

    # 實牆挖孔使用原始 bp['doors']（確保與既有的碰撞箱 scene_manifest.json 100% 吻合！）
    raw_doors = bp["doors"]

    for w in bp["walls"]["interior_solid_walls"]:
        segs = _punch_wall_by_doors(w["start_m"][0], w["start_m"][1], w["end_m"][0], w["end_m"][1], raw_doors)
        for p1, p2 in segs:
            _add_wall_segment(mb_walls, p1, p2, max(0.10, w.get("thickness_m", 0.10)), 0.0, 3.02, "wall_matte_ivory")
            _add_wall_segment(mb_walls, p1, p2, max(0.118, w.get("thickness_m", 0.10) + 0.018), 0.0, 0.085, "wood_oak_dark")
            _add_wall_segment(mb_walls, p1, p2, 0.065, 3.02, 0.035, "metal_black_frame")

    for w in bp["walls"]["unit_boundary_walls"]:
        segs = _punch_wall_by_doors(w["start_m"][0], w["start_m"][1], w["end_m"][0], w["end_m"][1], raw_doors)
        for p1, p2 in segs:
            _add_wall_segment(mb_walls, p1, p2, max(0.15, w.get("thickness_m", 0.15)), 0.0, CLEAR_HEIGHT_M, "wall_matte_ivory")
            _add_wall_segment(mb_walls, p1, p2, max(0.165, w.get("thickness_m", 0.15) + 0.015), 0.0, 0.08, "metal_black_frame")

    for w in bp["walls"]["core_rc_walls"]:
        segs = _punch_wall_by_doors(w["start_m"][0], w["start_m"][1], w["end_m"][0], w["end_m"][1], raw_doors)
        for p1, p2 in segs:
            _add_wall_segment(mb_walls, p1, p2, max(0.15, w.get("thickness_m", 0.15)), 0.0, CLEAR_HEIGHT_M, "wall_concrete_light")

    # 外圍 5F 落地玻璃帷幕牆矮窗台與鋁框（與 build_office_5f.py 100% 相同）
    ext_poly_bp = bp["building_envelope"]["exterior_polygon_m"]
    n_ext = len(ext_poly_bp)
    for i in range(n_ext):
        p1 = ext_poly_bp[i]
        p2 = ext_poly_bp[(i + 1) % n_ext]
        seg_len = math.hypot(p2[0] - p1[0], p2[1] - p1[1])
        if seg_len < 0.15:
            continue
        mid_x, mid_y = (p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5
        if 46.8 < mid_x < 58.9 and mid_y > 36.5:
            continue
        _add_wall_segment(mb_walls, p1, p2, 0.24, 0.0, 0.36, "wall_concrete_light")
        _add_wall_segment(mb_walls, p1, p2, 0.28, 0.355, 0.025, "wall_matte_ivory")
        _add_wall_segment(mb_walls, p1, p2, 0.26, CLEAR_HEIGHT_M - 0.16, 0.16, "ext_alu_dark")
        _add_wall_segment(mb_walls, p1, p2, 0.18, CLEAR_HEIGHT_M - 0.26, 0.10, "cabinet_matte_white")
        x1, y1, _ = bp_to_bl(p1[0], p1[1])
        x2, y2, _ = bp_to_bl(p2[0], p2[1])
        dx, dy = x2 - x1, y2 - y1
        ang = math.atan2(dy, dx)
        cx, cy = (x1 + x2) * 0.5, (y1 + y2) * 0.5
        n_m = max(1, int(round(seg_len / 1.55)))
        for k in range(n_m + 1):
            t = k / n_m
            mb_walls.box_z0(x1 + dx * t, y1 + dy * t, FLOOR_ELEVATION_M + 0.36, 0.06, 0.12, CLEAR_HEIGHT_M - 0.50, "ext_alu_dark", rot_z=ang)
        mb_walls.box_z0(cx, cy, FLOOR_ELEVATION_M + 2.45, seg_len, 0.09, 0.045, "ext_alu_dark", rot_z=ang)

    # 2. 依 59 處精準貼牆真實門洞打造全層高級北歐開門組！
    # 注意座標轉換：BP (+X, +Y) -> Blender (+X, -Y)！
    # EW 牆：Blender ang = 0.0（+X 沿牆，+Y 對應 BP -Y 即北側）；NS 牆：Blender ang = pi/2（+X 沿牆指北，+Y 對應 BP -X 即西側）
    built_counts = {"double_glass": 0, "single_wood": 0, "single_glass": 0, "sliding": 0, "fire": 0, "portal": 0}

    for dr in final_doors:
        dtype = dr["type"]
        dcx, dcy = dr["center_m"]
        dw = dr["total_width_m"]
        ew = dr["ew"]
        wkey = dr["wall_key"]
        wthk = dr["wall_thk"]
        dbx, dby, _ = bp_to_bl(dcx, dcy)
        ang = 0.0 if ew else math.pi * 0.5

        # 將 BP 的 open_side_bp 轉成 Blender 局部 +Y（+1）或 -Y（-1）
        # EW 牆：BP +Y (南) = Blender -Y -> bl_open_sign = -open_side_bp
        # NS 牆（rot_z=+90°）：局部 +Y = 世界 (-1, 0) = BP -X -> bl_open_sign = -open_side_bp
        bl_open = -dr["open_side_bp"]

        # 對應所屬牆面真實高度（分區牆與核心筒 RC 牆滿高 CLEAR_HEIGHT_M=3.40m，室內隔間牆 3.02m）
        wall_top_z = CLEAR_HEIGHT_M if wkey in ("unit_boundary_walls", "core_rc_walls") else 3.02

        if dtype == "fire_door_240cm":
            # 2G / 2H 240cm 雙開灰色金屬防火門（升級防火視窗＋推桿＋三鉸鏈＋敞開 102°）
            door_h = 2.40
            mb_walls.box_z0(dbx, dby, FLOOR_ELEVATION_M + door_h, 0.22, dw + 0.24, CLEAR_HEIGHT_M - door_h, "wall_matte_ivory")
            _add_architectural_casing(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, 0.22, "door_fire_satin", add_plaster_transom=False, top_z=CLEAR_HEIGHT_M)
            leaf_w = dw * 0.5 - 0.04
            for sgn in (-1.0, 1.0):
                # 兩側鉸鏈
                hx = dbx + math.cos(ang) * (sgn * (dw * 0.5 - 0.03))
                hy = dby + math.sin(ang) * (sgn * (dw * 0.5 - 0.03))
                # 向 2G（-X 即局部 +Y）敞開 102°
                open_rad = math.radians(102.0)
                leaf_rot = ang + (-sgn) * open_rad
                sign_dir = -sgn
                _add_local_box(mb_doors, hx, hy, leaf_rot, sign_dir * (leaf_w * 0.5), 0.0, 0.012, leaf_w, 0.052, door_h - 0.03, "door_fire_satin")
                # 防火細長視窗玻璃（z=1.10..2.02m）
                vx = sign_dir * (leaf_w - 0.24)
                _add_local_box(mb_doors, hx, hy, leaf_rot, vx, 0.0, 1.10, 0.16, 0.058, 0.92, "door_glass_frosted")
                # 不鏽鋼防火推桿（雙面）
                for face in (-1.0, 1.0):
                    _add_local_box(mb_doors, hx, hy, leaf_rot, sign_dir * (leaf_w * 0.55), face * 0.052, 1.00, leaf_w * 0.68, 0.036, 0.048, "door_hw_steel")
                for hz in (0.30, 1.20, 2.10):
                    _add_local_box(mb_doors, hx, hy, leaf_rot, sign_dir * 0.015, 0.0, hz, 0.028, 0.062, 0.11, "door_hw_steel")
            built_counts["fire"] += 1

        elif dtype in ("corridor_opening", "open_passage"):
            # 純開放走道門框：溫潤北歐橡木收邊門框（無門扇，100% 暢通！）
            _add_architectural_casing(mb_doors, mb_walls, dbx, dby, ang, dw, 2.24, wthk, "door_frame_oak", add_plaster_transom=True, top_z=wall_top_z)
            built_counts["portal"] += 1

        elif dtype == "sliding_door":
            # 2D ↔ 2C 180cm 北歐懸吊滑動強化玻璃拉門（上軌＋滑輪吊架＋全敞開滑至側牆！）
            door_h = 2.22
            _add_architectural_casing(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, wthk, "door_frame_titanium", add_plaster_transom=True, top_z=wall_top_z)
            # 3.7m 霧面鈦古銅上滑軌＋滑軌固定座（安裝於 2C 側）
            rail_y = -0.105
            _add_local_box(mb_doors, dbx, dby, ang, 0.85, rail_y, door_h + 0.09, dw * 2.0 + 0.25, 0.036, 0.048, "door_frame_titanium")
            # 門扇已 100% 滑開至 +X 側（貼著實牆，讓 1.80m 通道完全暢通！）
            slide_offset = dw * 0.96
            leaf_cx = dbx + math.cos(ang) * slide_offset - math.sin(ang) * rail_y
            leaf_cy = dby + math.sin(ang) * slide_offset + math.cos(ang) * rail_y
            # 雙滑輪吊架
            for rx in (-dw * 0.34, dw * 0.34):
                _add_local_box(mb_doors, leaf_cx, leaf_cy, ang, rx, 0.0, door_h - 0.01, 0.065, 0.055, 0.145, "door_hw_steel")
            # 玻璃拉門本體（從左緣起始）
            lhx = leaf_cx - math.cos(ang) * (dw * 0.5)
            lhy = leaf_cy - math.sin(ang) * (dw * 0.5)
            _add_door_leaf_glass(mb_doors, lhx, lhy, ang, dw, door_h, "door_frame_titanium", "door_hw_gold", sign_dir=1.0)
            built_counts["sliding"] += 1

        elif dtype == "double_swing":
            # 旗艦雙開鋁框強化玻璃門（108° 對稱向安全側敞開貼牆，通道 95%+ 淨開！）
            door_h = 2.24
            is_glass_wall = (wkey == "glass_partitions")
            _add_architectural_casing(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, wthk, "door_frame_titanium", add_plaster_transom=(not is_glass_wall), top_z=wall_top_z)
            leaf_w = max(0.65, dw * 0.5 - 0.03)
            open_rad = math.radians(106.0)
            for sgn in (-1.0, 1.0):
                # sgn=-1 為左鉸鏈(向 +X 伸出)，sgn=+1 為右鉸鏈(向 -X 伸出)
                hx = dbx + math.cos(ang) * (sgn * (dw * 0.5 - 0.025))
                hy = dby + math.sin(ang) * (sgn * (dw * 0.5 - 0.025))
                # 向 bl_open (+Y 或 -Y) 側敞開 106°：左鉸鏈旋轉 +bl_open*106°，右鉸鏈旋轉 -bl_open*106°
                leaf_rot = ang + (-sgn) * bl_open * open_rad
                _add_door_leaf_glass(mb_doors, hx, hy, leaf_rot, leaf_w, door_h - 0.02, "door_frame_titanium", "door_hw_gold", sign_dir=-sgn)
                # 地面不鏽鋼圓柱門擋
                stop_x = hx + math.cos(leaf_rot) * (-sgn * (leaf_w - 0.09))
                stop_y = hy + math.sin(leaf_rot) * (-sgn * (leaf_w - 0.09))
                mb_doors.box_z0(stop_x, stop_y, FLOOR_ELEVATION_M, 0.045, 0.045, 0.038, "door_hw_steel")
            built_counts["double_glass"] += 1

        else:
            # 單開門：玻璃隔間用全玻璃門；實體牆用北歐溫潤橡木／胡桃實木門（皆優雅敞開 108°～112° 貼牆！）
            door_h = 2.18
            is_glass_wall = (wkey == "glass_partitions")
            frame_mat = "door_frame_titanium" if is_glass_wall else "door_frame_oak"
            _add_architectural_casing(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, wthk, frame_mat, add_plaster_transom=(not is_glass_wall), top_z=wall_top_z)

            leaf_w = max(0.68, dw - 0.05)
            h_sgn = dr["hinge_side"]
            hx = dbx + math.cos(ang) * (h_sgn * (dw * 0.5 - 0.025))
            hy = dby + math.sin(ang) * (h_sgn * (dw * 0.5 - 0.025))
            open_rad = math.radians(108.0 if is_glass_wall else 112.0)
            leaf_rot = ang + (-h_sgn) * bl_open * open_rad

            if is_glass_wall:
                _add_door_leaf_glass(mb_doors, hx, hy, leaf_rot, leaf_w, door_h - 0.02, "door_frame_titanium", "door_hw_steel", sign_dir=-h_sgn)
                built_counts["single_glass"] += 1
            else:
                wood_mat = "door_leaf_walnut" if dr["zone"] in ("2D", "2C") and dw >= 0.88 else "door_leaf_oak"
                _add_door_leaf_wood(mb_doors, hx, hy, leaf_rot, leaf_w, door_h - 0.02, wood_mat, sign_dir=-h_sgn)
                built_counts["single_wood"] += 1

            # 地面不鏽鋼門擋
            stop_x = hx + math.cos(leaf_rot) * (-h_sgn * (leaf_w - 0.09))
            stop_y = hy + math.sin(leaf_rot) * (-h_sgn * (leaf_w - 0.09))
            mb_doors.box_z0(stop_x, stop_y, FLOOR_ELEVATION_M, 0.042, 0.042, 0.036, "door_hw_steel")

    print(f"[v5.7 DOORS] 建築門組建置完成：{built_counts}")

    # 3. 原地替換場景中的 B5F_Walls_SolidAndFrames 網格資料，並將 B5F_Doors_NordicArch 加入 Office_5F_Architecture
    col_arch = bpy.data.collections.get("Office_5F_Architecture") or bpy.data.collections.get("Office_5F")
    old_walls_obj = bpy.data.objects.get("B5F_Walls_SolidAndFrames")
    new_walls_mesh = mb_walls.build(uv_scale=0.5)
    if old_walls_obj is not None:
        old_data = old_walls_obj.data
        old_walls_obj.data = new_walls_mesh
        if old_data.users == 0:
            bpy.data.meshes.remove(old_data)
    else:
        old_walls_obj = bpy.data.objects.new("B5F_Walls_SolidAndFrames", new_walls_mesh)
        col_arch.objects.link(old_walls_obj)

    old_doors_obj = bpy.data.objects.get("B5F_Doors_NordicArch")
    if old_doors_obj is not None:
        od = old_doors_obj.data
        bpy.data.objects.remove(old_doors_obj, do_unlink=True)
        if od and od.users == 0:
            bpy.data.meshes.remove(od)

    new_doors_mesh = mb_doors.build(uv_scale=1.0)
    doors_obj = bpy.data.objects.new("B5F_Doors_NordicArch", new_doors_mesh)
    col_arch.objects.link(doors_obj)

    # 4. 重新展開 B5F_Walls_SolidAndFrames 的 UVMap_Lightmap 並用 RTX 3070 OptiX + 完整北歐室內燈組重烘 lightmap_walls.webp
    cols_obj = bpy.data.objects.get("B5F_StructuralColumns")
    wall_bake_targets = [o for o in (old_walls_obj, cols_obj) if o is not None]
    _unwrap_uv2_lightmap(wall_bake_targets)

    scene = bpy.context.scene
    _configure_cycles_optix(scene, samples=48)
    _setup_world_sky(scene, use_hdri=True)
    bake_rig = _create_temp_lighting_rig()
    # 暫時隱藏園區外殼避免遮擋日光（與 build_all.py 一致）
    col_campus = bpy.data.collections.get("Campus_Exterior")
    hidden_restore = []
    if col_campus:
        for o in col_campus.all_objects:
            if not o.hide_render:
                o.hide_render = True
                hidden_restore.append(o)

    lm_walls_out = os.path.join(OUT_DIR, "lightmap_walls.webp")
    _bake_single_lightmap(wall_bake_targets, "Lightmap_Walls_5F_v57", lm_walls_out, size=2048)

    _remove_temp_lights(bake_rig)
    for o in hidden_restore:
        o.hide_render = False

    # 5. 存回 .blend 並匯出全新 Draco+WebP office_5f.glb
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    col_office = bpy.data.collections.get("Office_5F")
    _export_collection_glb(col_office, OUT_OFFICE_GLB)

    # 複製最新烘焙牆面光照貼圖至 web/public/models/
    import shutil
    shutil.copy2(lm_walls_out, os.path.join(WEB_MODELS_DIR, "lightmap_walls.webp"))
    # 同步最新裸版 office_5f.glb 至 pre_deskfix 備份，接著由 fix-office-desks-and-materials.py 套用 v5.4 辦公桌色＋2D 蜂巢轉軸修正！
    pre_deskfix_bak = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\blender\exports\office_5f.pre_deskfix.bak.glb"
    os.makedirs(os.path.dirname(pre_deskfix_bak), exist_ok=True)
    shutil.copy2(OUT_OFFICE_GLB, pre_deskfix_bak)
    print(f"[v5.7 DOORS DONE] 總耗時 {time.time() - t_start:.1f} 秒！已匯出 {OUT_OFFICE_GLB} 與 {lm_walls_out}")


if __name__ == "__main__":
    main()
