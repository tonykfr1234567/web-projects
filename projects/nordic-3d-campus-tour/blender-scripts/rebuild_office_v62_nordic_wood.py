# -*- coding: utf-8 -*-
"""
v6.2 NordicTech B 棟 5F 全公司「北歐自然木頭風（Scandinavian Natural White Oak）」建築美學大升級腳本
====================================================================================================
完整保留 v6.0 全部 64 扇貼牆零擋路門洞、32/32 暢通驗證碰撞箱與 5 件避讓家具，並徹底消除過白地板與慘白牆壁：
1. 【全公司單一統一北歐自然白橡寬板原木地坪（B5F_FloorSlab）】
   - 單一連續無縫樓板套用 2048px「北歐自然白橡寬板原木（Nordic_Floor_Natural_Oak_Unified）」，
     沿建築 104m 東西主軸延伸鋪設（每板約 23cm 寬），零粗黑假線、零大理石／木板拼接！
2. 【全層 5F 結構大柱包覆天然直紋白橡木（B5F_StructuralColumns）】
   - 全體結構柱從醫院死白全面換裝為「北歐天然直紋白橡木飾面板（Nordic_Wood_WallPanel_NaturalOak）」＋溫潤原木底座。
3. 【全層實牆、分戶牆與核心走廊牆：溫潤北歐原木護牆板 × 暖燕麥亞麻礦物泥牆（B5F_Walls_SolidAndFrames）】
   - 室內實牆／分戶牆：原木踢腳線（0~9.5cm）＋直紋白橡木半牆護板（9.5~105cm）＋實木壓條線板（105~108cm）
     ＋北歐暖燕麥礦物泥上半牆（108~302/340cm，#E1D5C1↔#CEBFA7，徹底告別慘白！）
   - 核心走廊與電梯廳 RC 牆：滿高天然直紋白橡木護牆板＋實木踢腳線，走進主軸走廊瞬間被溫潤天然原木環抱！
   - 同步以同色系天然白橡木統一門套、實木門片與窗台木壓條，並微暖化儲物櫃為自然樺木米色。
4. 【RTX 3070 Cycles OptiX 雙 2K 光照貼圖重烘】
   - 以真實物理暖橡木間接反彈光重烘 lightmap_floor_ceil.webp 與 lightmap_walls.webp，存回 .blend 並匯出 office_5f.glb。
"""

import json
import math
import os
import shutil
import sys
import time
import bpy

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
    _add_extruded_polygon_with_holes,
    _add_wall_segment,
)
from materials_nordic import (
    TEX_DIR,
    hex_to_linear,
    _make_pbr_material,
)
from rebuild_doors_v57 import (
    _create_door_materials,
    _load_avoid_points,
    _add_local_box,
    _add_door_leaf_glass,
    _add_door_leaf_wood,
    _add_architectural_casing,
)
from rebuild_office_v60 import (
    _punch_wall_by_doors_v60,
    _build_v60_doors,
)
from build_all import (
    BLUEPRINT_JSON,
    OUT_DIR,
    _collect_all_objects,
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
MANIFEST_PATH = os.path.join(WEB_MODELS_DIR, "scene_manifest.json")
OUT_MANIFEST_PATH = os.path.join(OUT_DIR, "scene_manifest.json")


def _load_tex_fresh(name: str, filename: str, is_data: bool = False):
    path = os.path.join(TEX_DIR, filename)
    if not os.path.exists(path):
        raise FileNotFoundError(f"找不到 v6.2 貼圖：{path}（請先執行 generate_v62_nordic_wood_textures.py）")
    if name in bpy.data.images:
        bpy.data.images.remove(bpy.data.images[name])
    img = bpy.data.images.load(path, check_existing=False)
    img.name = name
    img.colorspace_settings.name = "Non-Color" if is_data else "sRGB"
    try:
        img.pack()
    except Exception:
        pass
    return img


def _build_v62_nordic_wood_materials():
    """載入三套 v6.2 高解析無縫北歐自然原木風 PBR 貼圖並建立／原地升級全層核心建築材質。"""
    fl_a = _load_tex_fresh("tex_v62_natural_oak_floor_albedo", "tex_v62_natural_oak_floor_albedo.jpg", False)
    fl_n = _load_tex_fresh("tex_v62_natural_oak_floor_normal", "tex_v62_natural_oak_floor_normal.png", True)
    fl_r = _load_tex_fresh("tex_v62_natural_oak_floor_roughness", "tex_v62_natural_oak_floor_roughness.png", True)

    wp_a = _load_tex_fresh("tex_v62_oak_wallpanel_albedo", "tex_v62_oak_wallpanel_albedo.jpg", False)
    wp_n = _load_tex_fresh("tex_v62_oak_wallpanel_normal", "tex_v62_oak_wallpanel_normal.png", True)
    wp_r = _load_tex_fresh("tex_v62_oak_wallpanel_roughness", "tex_v62_oak_wallpanel_roughness.png", True)

    cl_a = _load_tex_fresh("tex_v62_warm_clay_wall_albedo", "tex_v62_warm_clay_wall_albedo.jpg", False)
    cl_n = _load_tex_fresh("tex_v62_warm_clay_wall_normal", "tex_v62_warm_clay_wall_normal.png", True)
    cl_r = _load_tex_fresh("tex_v62_warm_clay_wall_roughness", "tex_v62_warm_clay_wall_roughness.png", True)

    mats = {}

    # 1. 全公司單一統一：北歐自然白橡寬板原木地坪（uv_scale 0.72 → 每條寬板 23cm、沿建築東西主軸延伸）
    mats["floor_natural_oak"] = _make_pbr_material(
        "Nordic_Floor_Natural_Oak_Unified",
        base_hex="#C4A57D",
        roughness=0.56,
        metallic=0.0,
        coat=0.06,
        albedo_img=fl_a,
        normal_img=fl_n,
        roughness_img=fl_r,
        normal_strength=0.30,
        uv_scale=(0.72, 0.72, 1.0),
    )

    # 2. 全層結構柱、核心走廊牆與 105cm 半牆護板：北歐天然直紋白橡木飾面板（每片直條約 20cm 寬）
    mats["wood_oak_wallpanel"] = _make_pbr_material(
        "Nordic_Wood_WallPanel_NaturalOak",
        base_hex="#CCB08A",
        roughness=0.60,
        metallic=0.0,
        coat=0.04,
        albedo_img=wp_a,
        normal_img=wp_n,
        roughness_img=wp_r,
        normal_strength=0.36,
        uv_scale=(1.0, 1.0, 1.0),
    )

    # 3. 實木踢腳線、護牆板頂部壓條、窗台木蓋板與柱底收邊：溫潤實心白橡木條
    mats["wood_oak_trim"] = _make_pbr_material(
        "Nordic_Wood_Oak_Trim",
        base_hex="#A9875E",
        roughness=0.52,
        metallic=0.0,
        coat=0.05,
        albedo_img=wp_a,
        normal_img=wp_n,
        normal_strength=0.22,
        uv_scale=(0.85, 0.85, 1.0),
    )

    # 4. 原地升級全層上半牆與門楣（Nordic_Wall_Matte_Ivory）：北歐天然暖燕麥礦物泥牆（徹底去除死白！）
    mats["wall_matte_ivory"] = _make_pbr_material(
        "Nordic_Wall_Matte_Ivory",
        base_hex="#D9CCB7",
        roughness=0.86,
        metallic=0.0,
        albedo_img=cl_a,
        normal_img=cl_n,
        roughness_img=cl_r,
        normal_strength=0.22,
        uv_scale=(0.55, 0.55, 1.0),
    )

    # 5. 原地升級牆墩與窗台礦物牆（Nordic_Wall_Concrete_Light）：暖砂燕麥礦物泥
    mats["wall_concrete_light"] = _make_pbr_material(
        "Nordic_Wall_Concrete_Light",
        base_hex="#CFC1AA",
        roughness=0.82,
        metallic=0.0,
        albedo_img=cl_a,
        normal_img=cl_n,
        roughness_img=cl_r,
        normal_strength=0.28,
        uv_scale=(0.55, 0.55, 1.0),
    )

    # 6. 微暖化原白色櫃體與天花封板為自然北歐樺木米灰，融入原木空間不突兀
    for cab_name, cab_hex, cab_rough, cab_coat in (
        ("Nordic_Cabinet_Matte_White", "#E5DACA", 0.48, 0.0),
        ("Nordic_Cabinet_GlossWhite", "#ECE3D5", 0.18, 0.55),
    ):
        if cab_name in bpy.data.materials:
            cm = bpy.data.materials[cab_name]
            if cm.use_nodes:
                for n in cm.node_tree.nodes:
                    if n.type == "BSDF_PRINCIPLED":
                        n.inputs["Base Color"].default_value = hex_to_linear(cab_hex, 1.0)
                        n.inputs["Roughness"].default_value = cab_rough
                        if "Coat Weight" in n.inputs:
                            n.inputs["Coat Weight"].default_value = cab_coat
            mats[cab_name] = cm

    # 7. 保留並串接既有金屬與玻璃材質，同時讓木門／門框與新原木護牆板 100% 色調連貫！
    existing_mats = {
        "wall_matte_ivory": mats["wall_matte_ivory"],
        "wood_oak_dark": bpy.data.materials.get("Office_Furniture_SmoothWalnut") or bpy.data.materials.get("Nordic_Wood_Oak_Dark"),
        "metal_black_frame": bpy.data.materials.get("Nordic_Metal_Black_Frame"),
        "metal_champagne_gold": bpy.data.materials.get("Nordic_Metal_Champagne_Gold"),
        "metal_brushed_silver": bpy.data.materials.get("Nordic_Metal_Brushed_Silver"),
        "wall_concrete_light": mats["wall_concrete_light"],
        "door_fire_steel": bpy.data.materials.get("Building_FireDoor_Grey"),
        "ext_alu_dark": bpy.data.materials.get("Campus_Alu_DarkMullion"),
        "cabinet_matte_white": bpy.data.materials.get("Nordic_Cabinet_Matte_White"),
        "glass_clear_partition": bpy.data.materials.get("Nordic_Glass_Clear_Partition"),
        "glass_frosted_privacy": bpy.data.materials.get("Nordic_Glass_Frosted_PrivacyBand"),
        "glass_frosted_brick": bpy.data.materials.get("Nordic_Glass_Frosted_Brick"),
        "ext_curtain_glass_b2f": bpy.data.materials.get("Campus_CurtainGlass_B2F") or bpy.data.materials.get("Nordic_Glass_Clear_Partition"),
        "wood_oak_desk": bpy.data.materials.get("Office_Desk_Melamine_PearlGrey") or bpy.data.materials.get("Nordic_Wood_Oak_Desk"),
    }
    door_mats = _create_door_materials(existing_mats)

    # 升級實木門套與北歐橡木門片貼上天然白橡木紋（與原木護牆板同源、高一致性！）
    door_mats["door_frame_oak"] = _make_pbr_material(
        "Door_Frame_NordicOakTrim",
        base_hex="#B59168",
        roughness=0.46,
        metallic=0.0,
        coat=0.06,
        albedo_img=wp_a,
        normal_img=wp_n,
        normal_strength=0.25,
        uv_scale=(0.8, 0.8, 1.0),
    )
    door_mats["door_leaf_oak"] = _make_pbr_material(
        "Door_Leaf_NordicOak",
        base_hex="#C5A379",
        roughness=0.44,
        metallic=0.0,
        coat=0.08,
        albedo_img=wp_a,
        normal_img=wp_n,
        roughness_img=wp_r,
        normal_strength=0.30,
        uv_scale=(0.9, 0.9, 1.0),
    )
    door_mats["door_leaf_walnut"] = _make_pbr_material(
        "Door_Leaf_WarmSmokedOak",
        base_hex="#9A7650",
        roughness=0.42,
        metallic=0.0,
        coat=0.08,
        albedo_img=wp_a,
        normal_img=wp_n,
        roughness_img=wp_r,
        normal_strength=0.28,
        uv_scale=(0.9, 0.9, 1.0),
    )

    door_mats.update(mats)
    return door_mats


def _add_nordic_wood_wall(mb, p1, p2, base_thk: float, full_h: float, full_wood: bool = False):
    """
    打造北歐自然原木建築牆體：
    - full_wood=True（核心走廊／電梯廳 RC 牆）：
      實心白橡木踢腳線（0~9.5cm）＋滿高天然直紋白橡木護牆板（9.5cm~340cm）＋頂部溫潤原木收邊線板
    - full_wood=False（全層室內實牆與分戶牆）：
      實心白橡木踢腳線（0~9.5cm）＋天然直紋白橡木半牆護板（9.5~105cm）＋實木壓條腰帶（105~108.5cm）
      ＋暖燕麥礦物泥上半牆（108.5cm~full_h）＋頂部原木收邊條
    """
    if full_wood:
        _add_wall_segment(mb, p1, p2, base_thk, 0.0, full_h, "wood_oak_wallpanel")
        _add_wall_segment(mb, p1, p2, base_thk + 0.018, 0.0, 0.095, "wood_oak_trim")
        _add_wall_segment(mb, p1, p2, base_thk + 0.014, full_h - 0.045, 0.045, "wood_oak_trim")
    else:
        # 結構主牆體（上半段呈現暖燕麥礦物泥牆）
        _add_wall_segment(mb, p1, p2, base_thk, 0.0, full_h, "wall_matte_ivory")
        # 雙面服貼 105cm 天然直紋白橡木護牆板（僅外凸每側 7mm，絕不佔走廊淨寬！）
        _add_wall_segment(mb, p1, p2, base_thk + 0.014, 0.095, 0.955, "wood_oak_wallpanel")
        # 實心白橡木踢腳線（0~9.5cm）與護牆板頂部立體實木腰帶收邊（105~108.5cm）
        _add_wall_segment(mb, p1, p2, base_thk + 0.022, 0.0, 0.095, "wood_oak_trim")
        _add_wall_segment(mb, p1, p2, base_thk + 0.028, 1.050, 0.035, "wood_oak_trim")
        # 頂部細緻原木線板收邊（取代冰冷黑線）
        if full_h <= 3.10:
            _add_wall_segment(mb, p1, p2, base_thk + 0.010, full_h, 0.035, "wood_oak_trim")


def main():
    t_start = time.time()
    print(f"[v6.2 NORDIC WOOD] 開啟既有源檔：{BLEND_PATH}")
    bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)

    with open(BLUEPRINT_JSON, "r", encoding="utf-8") as f:
        bp = json.load(f)

    mats = _build_v62_nordic_wood_materials()
    col_arch = bpy.data.collections.get("Office_5F_Architecture") or bpy.data.collections.get("Office_5F")

    # =========================================================================
    # 1. 全公司單一統一「北歐自然白橡寬板原木地坪」（B5F_FloorSlab）
    # =========================================================================
    ext_poly_bp = bp["building_envelope"]["exterior_polygon_m"]
    atrium_poly_bp = bp["building_envelope"]["atrium_void_polygon_m"]
    ext_poly_bl = [(p[0] - BP_CENTER_X, BP_CENTER_Y - p[1]) for p in ext_poly_bp]
    atrium_poly_bl = [(p[0] - BP_CENTER_X, BP_CENTER_Y - p[1]) for p in atrium_poly_bp]

    mb_slab = MeshBuilder("B5F_FloorSlab_And_Finishes", mats)
    _add_extruded_polygon_with_holes(
        mb_slab.bm, ext_poly_bl, [atrium_poly_bl],
        FLOOR_ELEVATION_M - 0.20, FLOOR_ELEVATION_M,
        mb_slab._get_mat_idx("floor_natural_oak"),
    )
    new_floor_mesh = mb_slab.build(uv_scale=0.5)
    floor_obj = bpy.data.objects.get("B5F_FloorSlab")
    if floor_obj is not None:
        old_fd = floor_obj.data
        floor_obj.data = new_floor_mesh
        if old_fd.users == 0:
            bpy.data.meshes.remove(old_fd)
    else:
        floor_obj = bpy.data.objects.new("B5F_FloorSlab", new_floor_mesh)
        col_arch.objects.link(floor_obj)
    print("[v6.2 FLOOR] 全公司 5F 地坪已統一換裝「北歐自然白橡寬板原木（Nordic_Floor_Natural_Oak_Unified）」")

    # =========================================================================
    # 2. 全層 5F RC 結構大柱包覆天然直紋白橡木（徹底消除廳內巨大死白柱體！）
    # =========================================================================
    cols_obj = bpy.data.objects.get("B5F_StructuralColumns")
    if cols_obj is not None and cols_obj.type == "MESH":
        cmesh = cols_obj.data
        for idx_slot, m in enumerate(cmesh.materials):
            if m and m.name == "Nordic_Wall_Matte_Ivory":
                cmesh.materials[idx_slot] = mats["wood_oak_wallpanel"]
            elif m and m.name == "Nordic_Metal_Black_Frame":
                cmesh.materials[idx_slot] = mats["wood_oak_trim"]
        print("[v6.2 COLUMNS] 5F 全體結構大柱已包覆「北歐天然直紋白橡木飾面板」＋原木柱底收邊！")

    # =========================================================================
    # 3. 以完全一致的 v6.0 64 扇精準門洞重建牆體＋原木護牆板＋暖燕麥泥牆＋同色系北歐木門！
    # =========================================================================
    emp_pts, node_pts = _load_avoid_points()
    final_doors = _build_v60_doors(bp, emp_pts, node_pts)
    punch_doors = [
        {"center_m": d["center_m"], "total_width_m": d["total_width_m"], "ew": d["ew"]}
        for d in final_doors
    ]

    mb_walls = MeshBuilder("B5F_InteriorAndCoreWalls", mats)
    mb_doors = MeshBuilder("B5F_Doors_NordicArch_Mesh", mats)

    # 3a. 室內隔間實牆：原木踢腳線 + 105cm 直紋白橡護牆板 + 原木腰帶 + 暖燕麥礦物泥上半牆
    for w in bp["walls"]["interior_solid_walls"]:
        segs = _punch_wall_by_doors_v60(w["start_m"][0], w["start_m"][1], w["end_m"][0], w["end_m"][1], punch_doors, clearance_pad=0.03)
        for p1, p2 in segs:
            _add_nordic_wood_wall(mb_walls, p1, p2, max(0.10, w.get("thickness_m", 0.10)), 3.02, full_wood=False)

    # 3b. 分戶牆：同款 105cm 原木護牆板 + 暖燕麥礦物泥上半牆（全公司高度一致！）
    for w in bp["walls"]["unit_boundary_walls"]:
        segs = _punch_wall_by_doors_v60(w["start_m"][0], w["start_m"][1], w["end_m"][0], w["end_m"][1], punch_doors, clearance_pad=0.03)
        for p1, p2 in segs:
            _add_nordic_wood_wall(mb_walls, p1, p2, max(0.15, w.get("thickness_m", 0.15)), CLEAR_HEIGHT_M, full_wood=False)

    # 3c. 核心走廊與電梯廳 RC 牆：滿高天然直紋白橡木護牆板＋實木踢腳線（保留西／東 #13/#15 短牆墩）
    core_walls_ext = list(bp["walls"]["core_rc_walls"]) + [
        {"start_m": [7.41, 19.74], "end_m": [7.41, 20.30], "thickness_m": 0.16},
        {"start_m": [98.31, 19.74], "end_m": [98.31, 20.30], "thickness_m": 0.16},
    ]
    for w in core_walls_ext:
        segs = _punch_wall_by_doors_v60(w["start_m"][0], w["start_m"][1], w["end_m"][0], w["end_m"][1], punch_doors, clearance_pad=0.03)
        for p1, p2 in segs:
            _add_nordic_wood_wall(mb_walls, p1, p2, max(0.15, w.get("thickness_m", 0.15)), CLEAR_HEIGHT_M, full_wood=True)

    # 3d. 外圍落地窗低矮窗台與窗框（暖砂礦物矮牆＋溫潤原木窗台蓋板！）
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
        n_m = max(1, int(round(seg_len / 1.55)))
        for k in range(n_m + 1):
            t = k / n_m
            mb_walls.box_z0(x1 + dx * t, y1 + dy * t, FLOOR_ELEVATION_M + 0.36, 0.06, 0.12, CLEAR_HEIGHT_M - 0.50, "ext_alu_dark", rot_z=ang)
        mb_walls.box_z0(cx, cy, FLOOR_ELEVATION_M + 2.45, seg_len, 0.09, 0.045, "ext_alu_dark", rot_z=ang)

    # 3e. 重建同批 64 扇高工藝門組（採用新天然白橡木門套與門片，門楣自動套用暖燕麥泥牆／原木！）
    for dr in final_doors:
        dtype = dr["type"]
        dcx, dcy = dr["center_m"]
        dw = dr["total_width_m"]
        ew = dr["ew"]
        wkey = dr["wall_key"]
        wthk = dr["wall_thk"]
        dbx, dby, _ = bp_to_bl(dcx, dcy)
        ang = 0.0 if ew else math.pi * 0.5
        bl_open = -dr["open_side_bp"]
        open_deg = float(dr.get("open_deg", 92.0))
        wall_top_z = CLEAR_HEIGHT_M if wkey in ("unit_boundary_walls", "core_rc_walls") else 3.02

        if dtype == "fire_door_240cm":
            door_h = 2.40
            mb_walls.box_z0(dbx, dby, FLOOR_ELEVATION_M + door_h, 0.22, dw + 0.24, CLEAR_HEIGHT_M - door_h, "wall_matte_ivory")
            _add_architectural_casing(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, 0.22, "door_fire_satin", add_plaster_transom=False, top_z=CLEAR_HEIGHT_M)
            leaf_w = dw * 0.5 - 0.04
            for sgn in (-1.0, 1.0):
                hx = dbx + math.cos(ang) * (sgn * (dw * 0.5 - 0.03))
                hy = dby + math.sin(ang) * (sgn * (dw * 0.5 - 0.03))
                open_rad = math.radians(open_deg)
                leaf_rot = ang + (-sgn) * open_rad
                sign_dir = -sgn
                _add_local_box(mb_doors, hx, hy, leaf_rot, sign_dir * (leaf_w * 0.5), 0.0, 0.012, leaf_w, 0.052, door_h - 0.03, "door_fire_satin")
                vx = sign_dir * (leaf_w - 0.24)
                _add_local_box(mb_doors, hx, hy, leaf_rot, vx, 0.0, 1.10, 0.16, 0.058, 0.92, "door_glass_frosted")
                for face in (-1.0, 1.0):
                    _add_local_box(mb_doors, hx, hy, leaf_rot, sign_dir * (leaf_w * 0.55), face * 0.052, 1.00, leaf_w * 0.68, 0.036, 0.048, "door_hw_steel")
                for hz in (0.30, 1.20, 2.10):
                    _add_local_box(mb_doors, hx, hy, leaf_rot, sign_dir * 0.015, 0.0, hz, 0.028, 0.062, 0.11, "door_hw_steel")

        elif dtype in ("corridor_opening", "open_passage"):
            _add_architectural_casing(mb_doors, mb_walls, dbx, dby, ang, dw, 2.24, wthk, "door_frame_oak", add_plaster_transom=True, top_z=wall_top_z)

        elif dtype == "sliding_door":
            door_h = 2.22
            _add_architectural_casing(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, wthk, "door_frame_titanium", add_plaster_transom=True, top_z=wall_top_z)
            rail_y = -0.105
            _add_local_box(mb_doors, dbx, dby, ang, 0.85, rail_y, door_h + 0.09, dw * 2.0 + 0.25, 0.036, 0.048, "door_frame_titanium")
            slide_offset = dw * 0.96
            leaf_cx = dbx + math.cos(ang) * slide_offset - math.sin(ang) * rail_y
            leaf_cy = dby + math.sin(ang) * slide_offset + math.cos(ang) * rail_y
            for rx in (-dw * 0.34, dw * 0.34):
                _add_local_box(mb_doors, leaf_cx, leaf_cy, ang, rx, 0.0, door_h - 0.01, 0.065, 0.055, 0.145, "door_hw_steel")
            lhx = leaf_cx - math.cos(ang) * (dw * 0.5)
            lhy = leaf_cy - math.sin(ang) * (dw * 0.5)
            _add_door_leaf_glass(mb_doors, lhx, lhy, ang, dw, door_h, "door_frame_titanium", "door_hw_gold", sign_dir=1.0)

        elif dtype == "double_swing":
            door_h = 2.24
            is_glass_wall = (wkey == "glass_partitions")
            _add_architectural_casing(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, wthk, "door_frame_titanium", add_plaster_transom=(not is_glass_wall), top_z=wall_top_z)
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

        else:
            door_h = 2.18
            is_glass_wall = (wkey == "glass_partitions")
            frame_mat = "door_frame_titanium" if is_glass_wall else "door_frame_oak"
            _add_architectural_casing(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, wthk, frame_mat, add_plaster_transom=(not is_glass_wall), top_z=wall_top_z)
            leaf_w = max(0.68, dw - 0.05)
            h_sgn = dr["hinge_side"]
            hx = dbx + math.cos(ang) * (h_sgn * (dw * 0.5 - 0.025))
            hy = dby + math.sin(ang) * (h_sgn * (dw * 0.5 - 0.025))
            open_rad = math.radians(open_deg)
            leaf_rot = ang + (-h_sgn) * bl_open * open_rad
            if is_glass_wall:
                _add_door_leaf_glass(mb_doors, hx, hy, leaf_rot, leaf_w, door_h - 0.02, "door_frame_titanium", "door_hw_steel", sign_dir=-h_sgn)
            else:
                wood_mat = "door_leaf_walnut" if dr["zone"] in ("2D", "2C") and dw >= 0.88 else "door_leaf_oak"
                _add_door_leaf_wood(mb_doors, hx, hy, leaf_rot, leaf_w, door_h - 0.02, wood_mat, sign_dir=-h_sgn)
            stop_x = hx + math.cos(leaf_rot) * (-h_sgn * (leaf_w - 0.09))
            stop_y = hy + math.sin(leaf_rot) * (-h_sgn * (leaf_w - 0.09))
            mb_doors.box_z0(stop_x, stop_y, FLOOR_ELEVATION_M, 0.042, 0.042, 0.036, "door_hw_steel")

    def replace_obj(obj_name, new_mesh):
        obj = bpy.data.objects.get(obj_name)
        if obj is not None:
            old_data = obj.data
            obj.data = new_mesh
            if old_data.users == 0:
                bpy.data.meshes.remove(old_data)
            return obj
        obj = bpy.data.objects.new(obj_name, new_mesh)
        col_arch.objects.link(obj)
        return obj

    walls_obj = replace_obj("B5F_Walls_SolidAndFrames", mb_walls.build(uv_scale=0.5))
    replace_obj("B5F_Doors_NordicArch", mb_doors.build(uv_scale=1.0))
    print(f"[v6.2 WALLS & DOORS] 全層原木護牆板＋暖燕麥泥牆與 {len(final_doors)} 扇原木門重建完成！")

    # 更新 scene_manifest.json 版本標註（保留既有 100% 通過驗證之碰撞箱！）
    man = json.load(open(MANIFEST_PATH, "r", encoding="utf-8"))
    man["meta"]["edition"] = "v6.2 全公司北歐自然白橡原木地坪 × 原木護牆板／包柱 × 暖燕麥礦物泥牆 × Google Flow Music 配樂"
    # 微降 lightmaps.intensity 避免雙重疊亮把溫潤原木洗白
    if isinstance(man.get("lightmaps"), dict):
        man["lightmaps"]["intensity"] = 0.78
    for mp in (MANIFEST_PATH, OUT_MANIFEST_PATH):
        with open(mp, "w", encoding="utf-8") as f:
            json.dump(man, f, ensure_ascii=False, indent=2)

    # =========================================================================
    # 4. 展開雙 UV2 並以 RTX 3070 Cycles OptiX 重烘地板＋牆面 2K 暖原木間接光照貼圖！
    # =========================================================================
    wall_bake_targets = [o for o in (walls_obj, cols_obj) if o is not None]
    _unwrap_uv2_lightmap([floor_obj] + wall_bake_targets)

    scene = bpy.context.scene
    _configure_cycles_optix(scene, samples=48)
    _setup_world_sky(scene, use_hdri=True, hdri_strength=1.15)
    bake_rig = _create_temp_lighting_rig()

    bpy.context.view_layer.update()
    col_campus = bpy.data.collections.get("Campus_Exterior")
    hidden_restore = []
    if col_campus:
        campus_objs = _collect_all_objects(col_campus)
        for o in campus_objs:
            if o is not None and not o.hide_render:
                o.hide_render = True
                hidden_restore.append(o)

    lm_floor_out = os.path.join(OUT_DIR, "lightmap_floor_ceil.webp")
    lm_walls_out = os.path.join(OUT_DIR, "lightmap_walls.webp")
    _bake_single_lightmap([floor_obj], "Lightmap_Floor_5F_v62", lm_floor_out, size=2048)
    _bake_single_lightmap(wall_bake_targets, "Lightmap_Walls_5F_v62", lm_walls_out, size=2048)

    _remove_temp_lights(bake_rig)
    for o in hidden_restore:
        o.hide_render = False

    # =========================================================================
    # 5. 存回 .blend、匯出 Draco+WebP office_5f.glb 並同步至 web/public/models/
    # =========================================================================
    try:
        bpy.ops.file.pack_all()
    except Exception as e:
        print(f"[WARN] pack_all: {e}")

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    col_office = bpy.data.collections.get("Office_5F")
    _export_collection_glb(col_office, OUT_OFFICE_GLB)

    shutil.copy2(lm_floor_out, os.path.join(WEB_MODELS_DIR, "lightmap_floor_ceil.webp"))
    shutil.copy2(lm_walls_out, os.path.join(WEB_MODELS_DIR, "lightmap_walls.webp"))
    pre_deskfix_bak = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\blender\exports\office_5f.pre_deskfix.bak.glb"
    os.makedirs(os.path.dirname(pre_deskfix_bak), exist_ok=True)
    shutil.copy2(OUT_OFFICE_GLB, pre_deskfix_bak)
    print(f"[v6.2 REBUILD DONE] 總耗時 {time.time() - t_start:.1f} 秒！")


if __name__ == "__main__":
    main()
