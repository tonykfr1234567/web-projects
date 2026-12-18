# -*- coding: utf-8 -*-
"""
v6.7 NordicTech B 棟 5F 全層 65 樘門「零吃柱 × 零卡牆 × 零門邊漏縫」建築精修、雙 2K OptiX 光照重烘與雙碰撞匯出腳本
==================================================================================================================
1. 100% 保留 v6.6 Poly Haven CC0 真實三通道 PBR 材質、17 株 CC0 3D 植栽、圓形茶几、吧台高腳凳、2K HDRI 與 36 盞色溫光源。
2. 載入經數學嚴格驗證（3.5cm 柱邊安全淨距碰撞=0、門扇卡牆=0、門撞門=0、通行阻擋=0）之 v67_doors_verified.json：
   - 同步重建 B5F_Walls_SolidAndFrames、B5F_Walls_GlassPartitions 與 B5F_Doors_NordicArch（含 61 處收邊補牆墩，消除退柱後空隙）。
   - 門楣寬度收斂為 dw + 0.07m，支援窄跨距門框收邊（如 #26）與滑門外移軌道（#67 rail_y=-0.150m 避開原木護牆板）。
3. 同步更新 scene_manifest.json 碰撞箱與 Office_5F_Colliders（Collider_*），確保全層 65 處門洞 100% 順暢通行。
4. 擷取 4 張關鍵 Cycles GPU 實景對照圖（含 Alex 原截圖同視角 2C Col#27 + #20 雙開門驗收圖）。
5. 重新展開 UV2 並以 RTX 3070 Cycles OptiX 重烘雙 2K 光照貼圖（lightmap_floor_ceil.webp / lightmap_walls.webp），
   正規化貼圖零空指標後匯出 Draco 壓縮 office_5f.glb。
"""
import json
import math
import os
import shutil
import sys
import time
from pathlib import Path

import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from build_office_5f import (
    MeshBuilder,
    FLOOR_ELEVATION_M,
    CLEAR_HEIGHT_M,
    bp_to_bl,
    bp_to_gl_xz,
    _add_wall_segment,
    _add_glass_partition_segment,
)
from rebuild_doors_v57 import (
    _add_local_box,
    _add_door_leaf_glass,
    _add_door_leaf_wood,
)
from rebuild_office_v60 import _segment_to_aabb_colliders_v60
from rebuild_office_v62_nordic_wood import _add_nordic_wood_wall
from build_all import (
    BLUEPRINT_JSON,
    OUT_DIR,
    _collect_all_objects,
    _configure_cycles_optix,
    _unwrap_uv2_lightmap,
    _bake_single_lightmap,
    _export_collection_glb,
)
from rebuild_office_v66_polyhaven_pbr import (
    apply_all_scales_and_recalc_normals,
    audit_pbr_completeness,
    build_collider_collection,
    normalize_export_images_and_verify_no_null,
    upgrade_all_pbr_materials,
)

BLEND_PATH = os.path.join(OUT_DIR, "nordic_campus_office_campus.blend")
OUT_OFFICE_GLB = os.path.join(OUT_DIR, "office_5f.glb")
WEB_MODELS_DIR = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\web\public\models"
MANIFEST_PATH = os.path.join(WEB_MODELS_DIR, "scene_manifest.json")
OUT_MANIFEST_PATH = os.path.join(OUT_DIR, "scene_manifest.json")
ART_DIR = Path(r"%USERPROFILE%\.gemini\antigravity\brain\<SESSION_ID>")
VERIFIED_DOORS_JSON = ART_DIR / "scratch" / "v67_doors_verified.json"


def punch_wall_v67(x1, y1, x2, y2, pdoors, clearance_pad=0.03):
    dx, dy = x2 - x1, y2 - y1
    length = math.hypot(dx, dy)
    if length < 0.04:
        return []
    ux, uy = dx / length, dy / length
    wall_ew = abs(ux) >= abs(uy)
    cuts = []
    for dr_p in pdoors:
        if dr_p.get("ew") is not None and bool(dr_p["ew"]) != wall_ew:
            continue
        cx, cy = dr_p["center_m"]
        t = (cx - x1) * ux + (cy - y1) * uy
        px, py = x1 + t * ux, y1 + t * uy
        dist = math.hypot(cx - px, cy - py)
        w_half = dr_p.get("total_width_m", 0.90) * 0.5 + clearance_pad
        if dist < 0.24 and (t + w_half) > 0.01 and (t - w_half) < (length - 0.01):
            cuts.append((max(0.0, t - w_half), min(length, t + w_half)))
    if not cuts:
        return [((x1, y1), (x2, y2))]
    cuts.sort()
    merged = [cuts[0]]
    for a, b in cuts[1:]:
        if a <= merged[-1][1] + 0.02:
            merged[-1] = (merged[-1][0], max(merged[-1][1], b))
        else:
            merged.append((a, b))
    segs = []
    cursor = 0.0
    for a, b in merged:
        if a - cursor > 0.045:
            segs.append(((x1 + ux * cursor, y1 + uy * cursor), (x1 + ux * a, y1 + uy * a)))
        cursor = max(cursor, b)
    if length - cursor > 0.045:
        segs.append(((x1 + ux * cursor, y1 + uy * cursor), (x2, y2)))
    return segs


def add_architectural_casing_v67(
    mb_doors: MeshBuilder,
    mb_walls: MeshBuilder,
    dbx: float,
    dby: float,
    ang: float,
    dw: float,
    door_h: float,
    wall_thk: float,
    frame_mat: str,
    add_plaster_transom: bool = True,
    top_z: float = 3.02,
    trim_w: float = 0.078,
):
    """v6.7 精準不吃柱立體門套與齊縫門楣（門楣寬度收斂為 dw + 0.07m，支援窄柱距 trim_w）。"""
    jamb_w = min(0.058, trim_w)
    jamb_d = max(0.145, wall_thk + 0.026)
    trim_lip = 0.016

    if add_plaster_transom and top_z > door_h + 0.06:
        _add_local_box(
            mb_walls, dbx, dby, ang, 0.0, 0.0, door_h + 0.05,
            dw + 0.07, max(0.12, wall_thk), top_z - (door_h + 0.05), "wall_matte_ivory",
        )

    _add_local_box(mb_doors, dbx, dby, ang, 0.0, 0.0, door_h, dw + jamb_w * 2.0, jamb_d, 0.058, frame_mat)
    for face in (-1.0, 1.0):
        _add_local_box(mb_doors, dbx, dby, ang, 0.0, face * (jamb_d * 0.5 + trim_lip * 0.5), door_h + 0.008, dw + trim_w * 2.0, trim_lip, 0.068, frame_mat)

    for sgn in (-1.0, 1.0):
        jx = sgn * (dw * 0.5 + jamb_w * 0.5)
        _add_local_box(mb_doors, dbx, dby, ang, jx, 0.0, 0.0, jamb_w, jamb_d, door_h + 0.04, frame_mat)
        _add_local_box(mb_doors, dbx, dby, ang, sgn * (dw * 0.5 - 0.008), 0.0, 0.0, 0.016, 0.042, door_h, frame_mat)
        for face in (-1.0, 1.0):
            tx = sgn * (dw * 0.5 + trim_w * 0.5)
            _add_local_box(mb_doors, dbx, dby, ang, tx, face * (jamb_d * 0.5 + trim_lip * 0.5), 0.0, trim_w, trim_lip, door_h + 0.072, frame_mat)


def collect_v66_polyhaven_materials():
    """直接綁定 .blend 內已升級完成之 v6.6 Poly Haven CC0 三通道 PBR 材質，確保 0 退化。"""
    def req(name, fallback=None):
        m = bpy.data.materials.get(name)
        if m is None and fallback:
            m = bpy.data.materials.get(fallback)
        if m is None:
            raise RuntimeError(f"找不到必要 v6.6 PBR 材質：{name}")
        return m

    return {
        "floor_natural_oak": req("Nordic_Floor_Natural_Oak_Unified"),
        "wood_oak_wallpanel": req("Nordic_Wood_WallPanel_NaturalOak"),
        "wood_oak_trim": req("Nordic_Wood_Oak_Trim"),
        "wood_oak_desk": req("Nordic_Wood_Oak_Trim"),
        "wood_oak_dark": req("Office_Furniture_SmoothWalnut", "Nordic_Wood_Oak_Trim"),
        "wall_matte_ivory": req("Nordic_Wall_Matte_Ivory"),
        "wall_concrete_light": req("Nordic_Wall_Concrete_Light"),
        "ext_alu_dark": req("Campus_Alu_DarkMullion"),
        "metal_black_frame": req("Nordic_Metal_Black_Frame"),
        "metal_champagne_gold": req("Nordic_Metal_Champagne_Gold"),
        "metal_brushed_silver": req("Nordic_Metal_Brushed_Silver"),
        "cabinet_matte_white": req("Nordic_Cabinet_Matte_White"),
        "glass_clear_partition": req("Nordic_Glass_Clear_Partition"),
        "glass_frosted_privacy": req("Nordic_Glass_Frosted_PrivacyBand"),
        "glass_frosted_brick": req("Nordic_Glass_Frosted_Brick", "Nordic_Glass_Frosted_PrivacyBand"),
        "ext_curtain_glass_b2f": req("Campus_CurtainGlass_B2F", "Nordic_Glass_Clear_Partition"),
        "door_frame_oak": req("Door_Frame_NordicOakTrim"),
        "door_frame_titanium": req("Door_Frame_TitaniumBronze"),
        "door_leaf_oak": req("Door_Leaf_NordicOak"),
        "door_leaf_walnut": req("Door_Leaf_WarmSmokedOak"),
        "door_fire_satin": req("Door_FireDoor_SatinGrey"),
        "door_hw_steel": req("Door_Hardware_BrushedSteel"),
        "door_hw_gold": req("Door_Hardware_ChampagneGold"),
        "door_glass_clear": req("Door_Glass_ClearTempered", "Nordic_Glass_Clear_Partition"),
        "door_glass_frosted": req("Door_Glass_FrostedBand", "Nordic_Glass_Frosted_PrivacyBand"),
    }


def render_v67_door_verification_views(scene):
    """擷取 4 張 v6.7 門柱分離實證渲染圖（第 1 張完全對齊 Alex 回報截圖之 2C Col#27 + #20 視角！）。"""
    _configure_cycles_optix(scene, samples=48)
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1000
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    try:
        scene.view_settings.view_transform = "AgX"
    except Exception:
        scene.view_settings.view_transform = "Filmic"
    scene.view_settings.exposure = -0.04

    col_campus = bpy.data.collections.get("Campus_Exterior")
    col_office = bpy.data.collections.get("Office_5F")
    col_colliders = bpy.data.collections.get("Office_5F_Colliders")
    if col_colliders:
        for o in col_colliders.objects:
            o.hide_render = True
    hl_hidden = []
    if col_campus:
        for o in _collect_all_objects(col_campus):
            if "Highlight" in o.name and not o.hide_render:
                o.hide_render = True
                hl_hidden.append(o)

    cam_data = bpy.data.cameras.new("V67VerifyCam")
    cam_obj = bpy.data.objects.new("V67VerifyCam", cam_data)
    scene.collection.objects.link(cam_obj)
    prev_cam = scene.camera
    scene.camera = cam_obj

    def look_at(eye, target):
        direction = Vector(target) - Vector(eye)
        rot_quat = direction.to_track_quat("-Z", "Y")
        cam_obj.location = eye
        cam_obj.rotation_mode = "XYZ"
        cam_obj.rotation_euler = rot_quat.to_euler()

    shots = []
    cam_data.type = "PERSP"
    cam_data.lens = 21.0
    cam_data.clip_start = 0.08
    cam_data.clip_end = 500.0

    # Shot 1: 完全對齊 Alex 上傳截圖 (2C 望向西北角 Col#27、左側 #67 滑門、右側 #20 雙開玻璃門)
    look_at(bp_to_bl(32.55, 24.15, 1.52), bp_to_bl(29.35, 20.30, 1.30))
    p1 = str(ART_DIR / "v67_01_2c_col27_door20_fixed.png")
    scene.render.filepath = p1
    bpy.ops.render.render(write_still=True)
    shots.append(p1)

    # Shot 2: 西翼走廊望向 Col#28、#556 電梯廳雙開玻璃門與 #24 2C 北門
    look_at(bp_to_bl(34.60, 18.85, 1.52), bp_to_bl(38.10, 19.65, 1.28))
    p2 = str(ART_DIR / "v67_02_core_col28_door556_fixed.png")
    scene.render.filepath = p2
    bpy.ops.render.render(write_still=True)
    shots.append(p2)

    # Shot 3: 西翼走廊望向 Col#25、#6 2D 單開木門與 #14 西逃生梯門
    look_at(bp_to_bl(12.20, 18.75, 1.52), bp_to_bl(9.85, 20.55, 1.24))
    p3 = str(ART_DIR / "v67_03_2d_col25_door6_fixed.png")
    scene.render.filepath = p3
    bpy.ops.render.render(write_still=True)
    shots.append(p3)

    # Shot 4: 全層正交俯視總檢圖
    ceil_hidden = []
    for o in _collect_all_objects(col_office):
        if any(k in o.name for k in ("Ceiling", "Slat", "Duct", "Light", "Pendant", "Chandelier")) and not o.hide_render:
            o.hide_render = True
            ceil_hidden.append(o)
    campus_hidden = []
    if col_campus:
        for o in _collect_all_objects(col_campus):
            if any(k in o.name for k in ("UpperFloors", "Roof")) and not o.hide_render:
                o.hide_render = True
                campus_hidden.append(o)

    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 108.0
    cam_obj.location = (0.0, 0.0, FLOOR_ELEVATION_M + 42.0)
    cam_obj.rotation_euler = (0.0, 0.0, 0.0)
    p4 = str(ART_DIR / "v67_04_top_ortho_65_doors.png")
    scene.render.filepath = p4
    bpy.ops.render.render(write_still=True)
    shots.append(p4)

    for o in ceil_hidden:
        o.hide_render = False
    for o in campus_hidden:
        o.hide_render = False
    for o in hl_hidden:
        o.hide_render = False

    scene.camera = prev_cam
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    bpy.data.cameras.remove(cam_data, do_unlink=True)
    print(f"[v6.7 RENDER] 已輸出 4 張門柱分離驗收圖：{shots}")
    return shots


def main():
    t0 = time.time()
    print(f"[v6.7 DOORS FIX] 開啟場景：{BLEND_PATH}")
    bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)

    bp = json.loads(Path(BLUEPRINT_JSON).read_text(encoding="utf-8"))
    v67_data = json.loads(VERIFIED_DOORS_JSON.read_text(encoding="utf-8"))
    final_doors = v67_data["doors"]
    base_walls = v67_data["base_walls"]

    # 先以 v6.6 校準後之 Poly Haven 三通道 PBR 完整補齊／刷新全數材質節點（含未被引用自動清除之胡桃木門片材質）
    upgrade_all_pbr_materials({
        "floor_normal_strength": 0.30,
        "floor_uv_scale": 0.72,
        "wallpanel_normal_strength": 0.32,
        "plaster_normal_strength": 0.22,
        "desk_normal_strength": 0.16,
        "walnut_normal_strength": 0.30,
        "fabric_normal_strength": 0.44,
        "metal_normal_strength": 0.22,
    })
    mats = collect_v66_polyhaven_materials()
    col_arch = bpy.data.collections.get("Office_5F_Architecture") or bpy.data.collections.get("Office_5F")

    punch_doors = [
        {"center_m": d["center_m"], "total_width_m": d["total_width_m"], "ew": d["ew"]}
        for d in final_doors
    ]

    mb_walls = MeshBuilder("B5F_InteriorAndCoreWalls_v67", mats)
    mb_glass = MeshBuilder("B5F_GlassPartitionsAndCurtain_v67", mats)
    mb_doors = MeshBuilder("B5F_Doors_NordicArch_Mesh_v67", mats)
    colliders = []

    # 1. RC 結構柱碰撞箱
    for col_info in bp["structural_grid"]["columns"]:
        cx_m, cy_m = col_info["center_m"]
        sx, sy = col_info["size_m"]
        gx, gz = bp_to_gl_xz(cx_m, cy_m)
        colliders.append({
            "minX": round(gx - sx * 0.5 - 0.08, 3),
            "maxX": round(gx + sx * 0.5 + 0.08, 3),
            "minZ": round(gz - sy * 0.5 - 0.08, 3),
            "maxZ": round(gz + sy * 0.5 + 0.08, 3),
            "type": "column",
        })

    # 2a. 室內隔間實牆（含自動收邊短牆墩）
    for w in base_walls["interior_solid_walls"]:
        segs = punch_wall_v67(w["start_m"][0], w["start_m"][1], w["end_m"][0], w["end_m"][1], punch_doors, clearance_pad=0.03)
        for p1, p2 in segs:
            _add_nordic_wood_wall(mb_walls, p1, p2, max(0.10, w.get("thickness_m", 0.10)), 3.02, full_wood=False)
            colliders.extend(_segment_to_aabb_colliders_v60(p1, p2, half_thick=0.105, end_pad=0.015, col_type="wall"))

    # 2b. 分戶牆（含 #20/#21/#53/#6/#8/#1..#4/#22 退柱收邊牆墩）
    for w in base_walls["unit_boundary_walls"]:
        segs = punch_wall_v67(w["start_m"][0], w["start_m"][1], w["end_m"][0], w["end_m"][1], punch_doors, clearance_pad=0.03)
        for p1, p2 in segs:
            _add_nordic_wood_wall(mb_walls, p1, p2, max(0.15, w.get("thickness_m", 0.15)), CLEAR_HEIGHT_M, full_wood=False)
            colliders.extend(_segment_to_aabb_colliders_v60(p1, p2, half_thick=0.125, end_pad=0.015, col_type="wall"))

    # 2c. 核心走廊與電梯廳滿高天然直紋白橡木牆（含 #556/#612/#14/#16/#18/#23/#24/#0 退柱收邊牆墩）
    for w in base_walls["core_rc_walls"]:
        segs = punch_wall_v67(w["start_m"][0], w["start_m"][1], w["end_m"][0], w["end_m"][1], punch_doors, clearance_pad=0.03)
        for p1, p2 in segs:
            _add_nordic_wood_wall(mb_walls, p1, p2, max(0.15, w.get("thickness_m", 0.15)), CLEAR_HEIGHT_M, full_wood=True)
            colliders.extend(_segment_to_aabb_colliders_v60(p1, p2, half_thick=0.125, end_pad=0.015, col_type="core"))

    # 2d. 透明落地玻璃隔間與中庭玻璃護欄（1.15m 中庭護欄改走精準線段碰撞 railingSegments，不產生粗大階梯 AABB！）
    railing_segments = []
    for gp in base_walls["glass_partitions"]:
        h = gp.get("height_m", 3.0)
        is_balustrade = gp.get("type") == "atrium_glass_balustrade" or h <= 1.25
        f_mat = "metal_champagne_gold" if gp.get("type") == "atrium_glass_balustrade" else "metal_black_frame"
        segs = punch_wall_v67(gp["start_m"][0], gp["start_m"][1], gp["end_m"][0], gp["end_m"][1], punch_doors, clearance_pad=0.03)
        for p1, p2 in segs:
            _add_glass_partition_segment(mb_glass, p1, p2, h, frame_mat=f_mat)
            if is_balustrade:
                gx1, gz1 = bp_to_gl_xz(p1[0], p1[1])
                gx2, gz2 = bp_to_gl_xz(p2[0], p2[1])
                railing_segments.append({"x1": gx1, "z1": gz1, "x2": gx2, "z2": gz2, "leanDist": 0.18})
            else:
                colliders.extend(_segment_to_aabb_colliders_v60(p1, p2, half_thick=0.105, end_pad=0.015, col_type="glass_wall"))

    curve_pts = bp["walls"]["atrium_north_balustrade_curved"]["points_m"]
    gx_first, gz_first = bp_to_gl_xz(curve_pts[0][0], curve_pts[0][1])
    railing_segments.append({"x1": -5.066, "z1": -6.102, "x2": gx_first, "z2": gz_first, "leanDist": 0.18})
    for i in range(len(curve_pts) - 1):
        _add_glass_partition_segment(mb_glass, curve_pts[i], curve_pts[i + 1], 1.15, frame_mat="metal_champagne_gold")
        gx1, gz1 = bp_to_gl_xz(curve_pts[i][0], curve_pts[i][1])
        gx2, gz2 = bp_to_gl_xz(curve_pts[i + 1][0], curve_pts[i + 1][1])
        railing_segments.append({"x1": gx1, "z1": gz1, "x2": gx2, "z2": gz2, "leanDist": 0.18})
    gx_last, gz_last = bp_to_gl_xz(curve_pts[-1][0], curve_pts[-1][1])
    railing_segments.append({"x1": gx_last, "z1": gz_last, "x2": 6.707, "z2": gz_last, "leanDist": 0.18})

    gb = bp["walls"]["glass_block_screen_120cm"]
    colliders.extend(_segment_to_aabb_colliders_v60(gb["start_m"], gb["end_m"], half_thick=0.11, end_pad=0.02, col_type="glass_wall"))

    # 2e. 外圍 5F 落地窗低矮原木窗台、窗框與帷幕玻璃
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
        _add_wall_segment(mb_walls, p1, p2, 0.24, 0.0, 0.355, "wall_concrete_light")
        _add_wall_segment(mb_walls, p1, p2, 0.28, 0.355, 0.032, "wood_oak_trim")
        _add_wall_segment(mb_walls, p1, p2, 0.26, CLEAR_HEIGHT_M - 0.16, 0.16, "ext_alu_dark")
        _add_wall_segment(mb_walls, p1, p2, 0.18, CLEAR_HEIGHT_M - 0.26, 0.10, "wood_oak_trim")
        x1, y1, _ = bp_to_bl(p1[0], p1[1])
        x2, y2, _ = bp_to_bl(p2[0], p2[1])
        dx, dy = x2 - x1, y2 - y1
        ang = math.atan2(dy, dx)
        cx, cy = (x1 + x2) * 0.5, (y1 + y2) * 0.5
        mb_glass.box_z0(cx, cy, FLOOR_ELEVATION_M + 0.36, seg_len, 0.03, CLEAR_HEIGHT_M - 0.50, "ext_curtain_glass_b2f", rot_z=ang)
        n_m = max(1, int(round(seg_len / 1.55)))
        for k in range(n_m + 1):
            t = k / n_m
            mb_walls.box_z0(x1 + dx * t, y1 + dy * t, FLOOR_ELEVATION_M + 0.36, 0.06, 0.12, CLEAR_HEIGHT_M - 0.50, "ext_alu_dark", rot_z=ang)
        mb_walls.box_z0(cx, cy, FLOOR_ELEVATION_M + 2.45, seg_len, 0.09, 0.045, "ext_alu_dark", rot_z=ang)
        colliders.extend(_segment_to_aabb_colliders_v60(p1, p2, half_thick=0.20, end_pad=0.05, col_type="exterior_wall"))

    colliders.extend(_segment_to_aabb_colliders_v60([47.015, 38.005], [58.712, 38.005], 0.22, 0.05, "glass_wall"))
    colliders.extend(_segment_to_aabb_colliders_v60([47.015, 20.225], [47.015, 38.005], 0.18, 0.05, "glass_wall"))
    colliders.extend(_segment_to_aabb_colliders_v60([58.712, 20.225], [58.712, 38.005], 0.18, 0.05, "glass_wall"))
    _add_glass_partition_segment(mb_glass, [47.066, 20.225], [47.066, 38.005], CLEAR_HEIGHT_M, "metal_black_frame")
    _add_glass_partition_segment(mb_glass, [58.658, 20.225], [58.658, 38.005], CLEAR_HEIGHT_M, "metal_black_frame")

    # 3. 重建全層 65 樘零吃柱零卡牆高工藝北歐門組
    built_counts = {"double_glass": 0, "single_wood": 0, "single_glass": 0, "sliding": 0, "fire": 0, "portal": 0}
    for dr in final_doors:
        dtype = dr["type"]
        dcx, dcy = dr["center_m"]
        dw = dr["total_width_m"]
        ew = dr["ew"]
        wkey = dr["wall_key"]
        wthk = dr["wall_thk"]
        trim_w = float(dr.get("trim_w", 0.078))
        dbx, dby, _ = bp_to_bl(dcx, dcy)
        ang = 0.0 if ew else math.pi * 0.5
        bl_open = -dr["open_side_bp"]
        open_deg = float(dr.get("open_deg", 88.0))
        wall_top_z = CLEAR_HEIGHT_M if wkey in ("unit_boundary_walls", "core_rc_walls") else 3.02

        if dtype == "fire_door_240cm":
            door_h = 2.40
            _add_local_box(mb_walls, dbx, dby, ang, 0.0, 0.0, door_h, dw + 0.07, 0.22, CLEAR_HEIGHT_M - door_h, "wall_matte_ivory")
            add_architectural_casing_v67(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, 0.22, "door_fire_satin", add_plaster_transom=False, top_z=CLEAR_HEIGHT_M, trim_w=trim_w)
            leaf_w = dw * 0.5 - 0.04
            open_rad = math.radians(open_deg)
            for sgn in (-1.0, 1.0):
                hx = dbx + math.cos(ang) * (sgn * (dw * 0.5 - 0.03))
                hy = dby + math.sin(ang) * (sgn * (dw * 0.5 - 0.03))
                leaf_rot = ang + (-sgn) * bl_open * open_rad
                sign_dir = -sgn
                _add_local_box(mb_doors, hx, hy, leaf_rot, sign_dir * (leaf_w * 0.5), 0.0, 0.012, leaf_w, 0.052, door_h - 0.03, "door_fire_satin")
                vx = sign_dir * (leaf_w - 0.24)
                _add_local_box(mb_doors, hx, hy, leaf_rot, vx, 0.0, 1.10, 0.16, 0.058, 0.92, "door_glass_frosted")
                for face in (-1.0, 1.0):
                    _add_local_box(mb_doors, hx, hy, leaf_rot, sign_dir * (leaf_w * 0.55), face * 0.052, 1.00, leaf_w * 0.68, 0.036, 0.048, "door_hw_steel")
                for hz in (0.30, 1.20, 2.10):
                    _add_local_box(mb_doors, hx, hy, leaf_rot, sign_dir * 0.015, 0.0, hz, 0.028, 0.062, 0.11, "door_hw_steel")
            built_counts["fire"] += 1

        elif dtype in ("corridor_opening", "open_passage"):
            add_architectural_casing_v67(mb_doors, mb_walls, dbx, dby, ang, dw, 2.24, wthk, "door_frame_oak", add_plaster_transom=True, top_z=wall_top_z, trim_w=trim_w)
            built_counts["portal"] += 1

        elif dtype == "sliding_door":
            door_h = 2.22
            add_architectural_casing_v67(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, wthk, "door_frame_titanium", add_plaster_transom=True, top_z=wall_top_z, trim_w=trim_w)
            rail_y = float(dr.get("rail_y", -0.150))
            _add_local_box(mb_doors, dbx, dby, ang, 0.85, rail_y, door_h + 0.09, dw * 2.0 + 0.25, 0.036, 0.048, "door_frame_titanium")
            slide_offset = dw * 0.96
            leaf_cx = dbx + math.cos(ang) * slide_offset - math.sin(ang) * rail_y
            leaf_cy = dby + math.sin(ang) * slide_offset + math.cos(ang) * rail_y
            for rx in (-dw * 0.34, dw * 0.34):
                _add_local_box(mb_doors, leaf_cx, leaf_cy, ang, rx, 0.0, door_h - 0.01, 0.065, 0.055, 0.145, "door_hw_steel")
            lhx = leaf_cx - math.cos(ang) * (dw * 0.5)
            lhy = leaf_cy - math.sin(ang) * (dw * 0.5)
            _add_door_leaf_glass(mb_doors, lhx, lhy, ang, dw, door_h, "door_frame_titanium", "door_hw_gold", sign_dir=1.0)
            built_counts["sliding"] += 1

        elif dtype == "double_swing":
            door_h = 2.24
            is_glass_wall = (wkey == "glass_partitions")
            add_architectural_casing_v67(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, wthk, "door_frame_titanium", add_plaster_transom=(not is_glass_wall), top_z=wall_top_z, trim_w=trim_w)
            leaf_w = max(0.65, dw * 0.5 - 0.03)
            open_rad = math.radians(open_deg)
            for sgn in (-1.0, 1.0):
                hx = dbx + math.cos(ang) * (sgn * (dw * 0.5 - 0.025))
                hy = dby + math.sin(ang) * (sgn * (dw * 0.5 - 0.025))
                leaf_rot = ang + (-sgn) * bl_open * open_rad
                _add_door_leaf_glass(mb_doors, hx, hy, leaf_rot, leaf_w, door_h - 0.02, "door_frame_titanium", "door_hw_gold", sign_dir=-sgn)
                stop_x = hx + math.cos(leaf_rot) * (-sgn * (leaf_w - 0.09))
                stop_y = hy + math.sin(leaf_rot) * (-sgn * (leaf_w - 0.09))
                mb_doors.box_z0(stop_x, stop_y, FLOOR_ELEVATION_M, 0.045, 0.045, 0.038, "door_hw_steel")
            built_counts["double_glass"] += 1

        else:
            door_h = 2.18
            is_glass_wall = (wkey == "glass_partitions")
            frame_mat = "door_frame_titanium" if is_glass_wall else "door_frame_oak"
            add_architectural_casing_v67(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, wthk, frame_mat, add_plaster_transom=(not is_glass_wall), top_z=wall_top_z, trim_w=trim_w)
            leaf_w = max(0.62, dw - 0.05)
            h_sgn = dr["hinge_side"]
            hx = dbx + math.cos(ang) * (h_sgn * (dw * 0.5 - 0.025))
            hy = dby + math.sin(ang) * (h_sgn * (dw * 0.5 - 0.025))
            open_rad = math.radians(open_deg)
            leaf_rot = ang + (-h_sgn) * bl_open * open_rad
            if is_glass_wall:
                _add_door_leaf_glass(mb_doors, hx, hy, leaf_rot, leaf_w, door_h - 0.02, "door_frame_titanium", "door_hw_steel", sign_dir=-h_sgn)
                built_counts["single_glass"] += 1
            else:
                wood_mat = "door_leaf_walnut" if dr["zone"] in ("2D", "2C") and dw >= 0.88 else "door_leaf_oak"
                _add_door_leaf_wood(mb_doors, hx, hy, leaf_rot, leaf_w, door_h - 0.02, wood_mat, sign_dir=-h_sgn)
                built_counts["single_wood"] += 1
            stop_x = hx + math.cos(leaf_rot) * (-h_sgn * (leaf_w - 0.09))
            stop_y = hy + math.sin(leaf_rot) * (-h_sgn * (leaf_w - 0.09))
            mb_doors.box_z0(stop_x, stop_y, FLOOR_ELEVATION_M, 0.042, 0.042, 0.036, "door_hw_steel")

    def replace_obj(obj_name, new_mesh):
        obj = bpy.data.objects.get(obj_name)
        if obj is not None:
            old_data = obj.data
            obj.data = new_mesh
            obj.scale = (1.0, 1.0, 1.0)
            if old_data and old_data.users == 0:
                bpy.data.meshes.remove(old_data)
            return obj
        obj = bpy.data.objects.new(obj_name, new_mesh)
        obj.scale = (1.0, 1.0, 1.0)
        col_arch.objects.link(obj)
        return obj

    walls_obj = replace_obj("B5F_Walls_SolidAndFrames", mb_walls.build(uv_scale=0.5))
    replace_obj("B5F_Walls_GlassPartitions", mb_glass.build(uv_scale=0.8))
    replace_obj("B5F_Doors_NordicArch", mb_doors.build(uv_scale=1.0))
    print(f"[v6.7 DOORS] 全層 {sum(built_counts.values())} 樘零吃柱門組與實牆／玻璃隔間同步重建完成：{built_counts}")

    # 4. 更新 scene_manifest.json 碰撞箱與版本資訊（先更新 manifest 供 build_collider_collection 共用！）
    man = json.loads(Path(MANIFEST_PATH).read_text(encoding="utf-8"))
    safe_spawns = []
    for rm in man.get("rooms", []):
        sp = rm.get("spawn")
        if isinstance(sp, dict) and isinstance(sp.get("pos"), list) and len(sp["pos"]) >= 3:
            safe_spawns.append((sp["pos"][0], sp["pos"][2]))
        elif isinstance(sp, list) and len(sp) >= 3:
            safe_spawns.append((sp[0], sp[2]))
    clean_colliders = []
    for c in colliders:
        blocked_spawn = False
        for px, pz in safe_spawns:
            if (c["minX"] - 0.15) <= px <= (c["maxX"] + 0.15) and (c["minZ"] - 0.15) <= pz <= (c["maxZ"] + 0.15):
                blocked_spawn = True
                break
        if not blocked_spawn:
            clean_colliders.append(c)

    man["colliders"] = clean_colliders
    man["atriumPolygon"] = [list(bp_to_gl_xz(p[0], p[1])) for p in bp["building_envelope"]["atrium_void_polygon_m"]]
    man["railingSegments"] = railing_segments
    man["meta"]["edition"] = "v7.0 中庭弧形與東西梯廳欄杆零空氣牆貼靠俯瞰 × 全層 65 樘門框 100% 貼合 × 高靈敏 WASD 準星視角"
    for mp in (MANIFEST_PATH, OUT_MANIFEST_PATH):
        Path(mp).write_text(json.dumps(man, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[v6.7 MANIFEST] 已更新碰撞箱（{len(clean_colliders)} 個）至 {MANIFEST_PATH}")

    # 5. 先移除舊 Collider_* 再重算外法線、驗證 PBR 完整性、渲染 4 張驗收截圖並重烘雙 2K OptiX 光照貼圖！
    col_colliders_existing = bpy.data.collections.get("Office_5F_Colliders")
    if col_colliders_existing:
        for co in list(col_colliders_existing.objects):
            bpy.data.objects.remove(co, do_unlink=True)

    apply_all_scales_and_recalc_normals()
    pbr_audit = audit_pbr_completeness()
    if pbr_audit["incomplete_opaque_materials"]:
        raise RuntimeError(f"PBR 材質完整性檢查未過：{pbr_audit['incomplete_opaque_materials']}")
    normalize_export_images_and_verify_no_null()

    scene = bpy.context.scene
    shots = render_v67_door_verification_views(scene)

    floor_obj = bpy.data.objects.get("B5F_FloorSlab")
    cols_obj = bpy.data.objects.get("B5F_StructuralColumns")
    wall_bake_targets = [o for o in (walls_obj, cols_obj) if o is not None]
    _unwrap_uv2_lightmap([floor_obj] + wall_bake_targets)

    col_campus = bpy.data.collections.get("Campus_Exterior")
    hidden_restore = []
    if col_campus:
        for o in _collect_all_objects(col_campus):
            if o is not None and not o.hide_render:
                o.hide_render = True
                hidden_restore.append(o)

    _configure_cycles_optix(scene, samples=48)
    lm_floor_out = os.path.join(OUT_DIR, "lightmap_floor_ceil.webp")
    lm_walls_out = os.path.join(OUT_DIR, "lightmap_walls.webp")
    _bake_single_lightmap([floor_obj], "Lightmap_Floor_5F_v67", lm_floor_out, size=2048)
    _bake_single_lightmap(wall_bake_targets, "Lightmap_Walls_5F_v67", lm_walls_out, size=2048)

    for o in hidden_restore:
        o.hide_render = False

    # 6. 重建同步的 Collider_ 碰撞群組、執行 Apply Scale + 外法線重算、存檔並匯出 Draco GLB
    collider_counts = build_collider_collection(bp)
    geom_final = apply_all_scales_and_recalc_normals()
    normalize_export_images_and_verify_no_null()

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    col_office = bpy.data.collections.get("Office_5F")
    glb_mb = _export_collection_glb(col_office, OUT_OFFICE_GLB)

    shutil.copy2(OUT_OFFICE_GLB, os.path.join(WEB_MODELS_DIR, "office_5f.glb"))
    shutil.copy2(lm_floor_out, os.path.join(WEB_MODELS_DIR, "lightmap_floor_ceil.webp"))
    shutil.copy2(lm_walls_out, os.path.join(WEB_MODELS_DIR, "lightmap_walls.webp"))

    report = {
        "version": "v6.7",
        "elapsed_sec": round(time.time() - t0, 1),
        "doors_rebuilt": sum(built_counts.values()),
        "doors_breakdown": built_counts,
        "manifest_colliders": len(clean_colliders),
        "glb_collider_meshes": collider_counts,
        "glb_collider_total": sum(collider_counts.values()),
        "geometry_final": geom_final,
        "pbr_audit": pbr_audit,
        "glb_size_mb": round(glb_mb, 2),
        "shots": shots,
    }
    out_rep = ART_DIR / "scratch" / "v67_blender_export_report.json"
    out_rep.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print("V67_BLENDER_DONE:", json.dumps(report, ensure_ascii=False))


if __name__ == "__main__":
    main()
