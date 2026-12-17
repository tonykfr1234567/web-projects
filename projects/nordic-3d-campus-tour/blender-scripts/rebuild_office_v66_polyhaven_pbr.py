# -*- coding: utf-8 -*-
"""
v6.6 NordicTech B 棟 5F 高真實度 Poly Haven CC0 PBR × 3D 資產 × 2K HDRI × Collider_ 總成升級腳本
"""
import argparse
import json
import math
import os
import re
import shutil
import sys
import time
from pathlib import Path

import bpy
import bmesh
from mathutils import Matrix, Vector

BLENDER_SCRIPTS_DIR = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\blender\scripts"
if BLENDER_SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, BLENDER_SCRIPTS_DIR)

# Sync script copy into blender/scripts/ for private GitHub auto-backup
try:
    dst_script = os.path.join(BLENDER_SCRIPTS_DIR, "rebuild_office_v66_polyhaven_pbr.py")
    if os.path.abspath(__file__) != os.path.abspath(dst_script):
        shutil.copy2(__file__, dst_script)
except Exception:
    pass

from materials_nordic import _make_pbr_material
from build_all import (
    BLUEPRINT_JSON,
    OUT_DIR,
    _collect_all_objects,
    _configure_cycles_optix,
    _bake_single_lightmap,
    _export_collection_glb,
)
from fix_furniture_wall_clips_v65 import audit_furniture

BP_CX = 52.005
BP_CY = 20.720
FLOOR_Z = 19.20
CLEAR_H = 3.40

BLEND_PATH = os.path.join(OUT_DIR, "nordic_campus_office_campus.blend")
OUT_OFFICE_GLB = os.path.join(OUT_DIR, "office_5f.glb")
WEB_MODELS_DIR = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\web\public\models"
PH_ROOT = Path(r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\blender\polyhaven_cc0")
CAL_MANIFEST = PH_ROOT / "calibrated" / "calibrated_pbr_manifest.json"
PH_MANIFEST = PH_ROOT / "polyhaven_manifest.json"
ART_DIR = Path(r"%USERPROFILE%\.gemini\antigravity\brain\<SESSION_ID>")

DIAMOND_ISLANDS = {
    "TopL": (13.25, 28.45),
    "TopM": (17.50, 28.80),
    "TopR": (23.20, 28.80),
    "Bot1": (11.20, 33.40),
    "Bot2": (16.00, 33.40),
    "Bot3": (20.80, 33.40),
    "Bot4": (25.50, 33.40),
}


def bp_to_bl(x_m: float, y_m: float, dz: float = 0.0):
    return (x_m - BP_CX, BP_CY - y_m, FLOOR_Z + dz)


_LOADED_TAGS_THIS_RUN = set()


def load_packed_img(path_str: str, is_data: bool = False):
    p = os.path.abspath(path_str)
    tag = ("ph_nc_" if is_data else "ph_sr_") + os.path.splitext(os.path.basename(p))[0]
    if tag in _LOADED_TAGS_THIS_RUN and tag in bpy.data.images:
        img = bpy.data.images[tag]
        img.colorspace_settings.name = "Non-Color" if is_data else "sRGB"
        return img
    if tag in bpy.data.images:
        old_img = bpy.data.images[tag]
        bpy.data.images.remove(old_img)
    img = bpy.data.images.load(p, check_existing=False)
    img.name = tag
    img.colorspace_settings.name = "Non-Color" if is_data else "sRGB"
    try:
        img.pack()
    except Exception:
        pass
    _LOADED_TAGS_THIS_RUN.add(tag)
    return img


def normalize_export_images_and_verify_no_null():
    """正規化所有使用中貼圖為標準 3/4 通道 RGB/RGBA 打包檔（相容 Blender 4.2 WebP 匯出），並強制確認零空貼圖節點（零洋紅色）。"""
    import numpy as np
    fix_dir = PH_ROOT / "calibrated" / "fixed_rgb"
    fix_dir.mkdir(parents=True, exist_ok=True)
    col_office = bpy.data.collections.get("Office_5F")
    used_imgs = set()
    null_nodes = []
    for o in _collect_all_objects(col_office):
        if o.type != "MESH":
            continue
        for sl in o.material_slots:
            m = sl.material
            if m and m.use_nodes:
                for nd in m.node_tree.nodes:
                    if nd.type == "TEX_IMAGE":
                        if nd.image is None or nd.image.size[0] == 0:
                            null_nodes.append((o.name, m.name, nd.name))
                        else:
                            used_imgs.add(nd.image)
    if null_nodes:
        raise RuntimeError(f"偵測到空貼圖節點（會造成洋紅色）：{null_nodes[:10]}")

    fixed_cnt = 0
    for img in list(used_imgs):
        w, h = img.size[0], img.size[1]
        ch = img.channels
        is_nc = (img.colorspace_settings.name != "sRGB")
        if ch not in (3, 4) or ".00" in img.name or img.packed_file is None or any(k in img.name for k in ("potted_plant", "wooden_stool", "coffee_table")):
            px = np.empty(w * h * 4, dtype=np.float32)
            img.pixels.foreach_get(px)
            safe_name = "".join(c if c.isalnum() or c == "_" else "_" for c in img.name)
            has_alpha = bool(np.any(px[3::4] < 0.995))
            ext = "png" if (has_alpha or "nor" in safe_name.lower()) else "jpg"
            dst = fix_dir / f"fix_{safe_name}.{ext}"
            tmp = bpy.data.images.new("__tmp_fix", width=w, height=h, alpha=has_alpha)
            tmp.pixels.foreach_set(px)
            tmp.filepath_raw = str(dst)
            tmp.file_format = "PNG" if ext == "png" else "JPEG"
            tmp.save()
            bpy.data.images.remove(tmp)

            new_img = bpy.data.images.load(str(dst), check_existing=False)
            new_img.colorspace_settings.name = "Non-Color" if is_nc else "sRGB"
            new_img.pack()
            for m in bpy.data.materials:
                if m.use_nodes:
                    for nd in m.node_tree.nodes:
                        if nd.type == "TEX_IMAGE" and nd.image == img:
                            nd.image = new_img
            old_name = img.name
            bpy.data.images.remove(img)
            new_img.name = old_name
            fixed_cnt += 1
    print(f"[v6.6 IMG CHECK] 零空指標驗證通過（使用中貼圖={len(used_imgs)}, 正規化={fixed_cnt}）")
    return len(used_imgs)


def apply_native_desk_layout_fixes():
    """將 2D 蜂巢業務島背靠背角度、2F PM 160cm 桌與 2E SWLab 位置直接固化進 .blend。"""
    ang45 = math.pi * 0.25
    dx45, dy45 = math.cos(ang45), math.sin(ang45)
    fixed_slots = [
        (-0.82, -0.37, 3.0 * math.pi * 0.25),
        (0.82, -0.37, 3.0 * math.pi * 0.25),
        (-0.82, 0.37, -math.pi * 0.25),
        (0.82, 0.37, -math.pi * 0.25),
    ]
    ws_160_sage_mesh = None
    for m in bpy.data.meshes:
        if m.name.startswith("WS2_160x70_c1r_s1_fabric_sage"):
            ws_160_sage_mesh = m
            break

    lab_y_map = {"2E_SWLab_W_0": 1.50, "2E_SWLab_W_1": 3.16, "2E_SWLab_W_2": 4.82}
    cnt = {"sales": 0, "pm": 0, "lab": 0}
    col_office = bpy.data.collections.get("Office_5F")
    for o in _collect_all_objects(col_office):
        m_sales = re.match(r"^2D_Sales_([A-Za-z0-9]+)_(\d)$", o.name)
        if m_sales:
            tag, si = m_sales.group(1), int(m_sales.group(2))
            cx, cy = DIAMOND_ISLANDS[tag]
            lx, ly, rz = fixed_slots[si]
            wx = cx + lx * dx45 - ly * dy45
            wy = cy + lx * dy45 + ly * dx45
            o.location = (wx - BP_CX, BP_CY - wy, FLOOR_Z)
            o.rotation_mode = "XYZ"
            o.rotation_euler = (0.0, 0.0, rz)
            cnt["sales"] += 1
        elif o.name in ("2F_PM_RowN_0", "2F_PM_RowS_1", "2F_PM_RowN_14", "2F_PM_RowS_15") and ws_160_sage_mesh:
            o.data = ws_160_sage_mesh
            cnt["pm"] += 1
        elif o.name in lab_y_map:
            o.location.y = BP_CY - lab_y_map[o.name]
            cnt["lab"] += 1
    print(f"[v6.6 LAYOUT] 已原生固化桌組配置：{cnt}")
    return cnt


def apply_all_scales_and_recalc_normals():
    """對 Office_5F 所有物件執行 Apply Scale（scale -> 1,1,1）並重算 3D 實體外法線與檢查 UVMap。"""
    col_office = bpy.data.collections.get("Office_5F")
    objs = _collect_all_objects(col_office)
    scale_applied = 0
    scaled_cache = {}
    for o in objs:
        sx, sy, sz = o.scale
        if abs(sx - 1.0) > 1e-4 or abs(sy - 1.0) > 1e-4 or abs(sz - 1.0) > 1e-4:
            if o.type == "MESH" and o.data is not None:
                key = (o.data.name, round(sx, 5), round(sy, 5), round(sz, 5))
                if key not in scaled_cache:
                    new_me = o.data.copy()
                    new_me.name = f"{o.data.name}_applied"
                    mat_s = Matrix.Diagonal((sx, sy, sz, 1.0))
                    new_me.transform(mat_s)
                    if sx * sy * sz < 0:
                        new_me.flip_normals()
                    new_me.update()
                    scaled_cache[key] = new_me
                o.data = scaled_cache[key]
            o.scale = (1.0, 1.0, 1.0)
            scale_applied += 1

    skip_recalc_kw = ("Leaf", "Foliage", "Screen", "WallArt", "Rug", "Curtain", "Sign", "PH_CC0_PottedPlant")
    unique_meshes = {o.data for o in objs if o.type == "MESH" and o.data is not None}
    normals_recalced = 0
    uv_fixed = 0
    for me in unique_meshes:
        if "UVMap" not in me.uv_layers:
            if len(me.uv_layers) > 0:
                me.uv_layers[0].name = "UVMap"
            else:
                me.uv_layers.new(name="UVMap")
            uv_fixed += 1

        bm = bmesh.new()
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        bm.verts.ensure_lookup_table()

        uv_layer = bm.loops.layers.uv.get("UVMap")
        if uv_layer is not None and len(bm.faces) > 0:
            us = [lp[uv_layer].uv.x for f in bm.faces for lp in f.loops]
            vs = [lp[uv_layer].uv.y for f in bm.faces for lp in f.loops]
            if us and (max(us) - min(us) < 1e-4 and max(vs) - min(vs) < 1e-4):
                for f in bm.faces:
                    n = f.normal
                    anx, any_, anz = abs(n.x), abs(n.y), abs(n.z)
                    for lp in f.loops:
                        co = lp.vert.co
                        if anz >= anx and anz >= any_:
                            lp[uv_layer].uv = (co.x, co.y)
                        elif anx >= any_:
                            lp[uv_layer].uv = (co.y, co.z)
                        else:
                            lp[uv_layer].uv = (co.x, co.z)
                uv_fixed += 1

        has_skip_mat = any(
            (sl and any(k.lower() in sl.name.lower() for k in skip_recalc_kw))
            for sl in me.materials
        )
        if not has_skip_mat and not any(k.lower() in me.name.lower() for k in skip_recalc_kw) and len(bm.faces) >= 6:
            xs = [v.co.x for v in bm.verts]
            ys = [v.co.y for v in bm.verts]
            zs = [v.co.z for v in bm.verts]
            if xs and (max(xs) - min(xs) > 0.005) and (max(ys) - min(ys) > 0.005) and (max(zs) - min(zs) > 0.005):
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
                normals_recalced += 1

        bm.to_mesh(me)
        bm.free()
        me.update()

    bpy.context.view_layer.update()
    rem_non_unit = [
        o.name for o in _collect_all_objects(col_office)
        if any(abs(s - 1.0) > 1e-4 for s in o.scale)
    ]
    print(f"[v6.6 GEOM] ApplyScale={scale_applied}, RemainingNonUnit={len(rem_non_unit)}, NormalsRecalc={normals_recalced}, UVFixed={uv_fixed}")
    return {
        "scale_applied": scale_applied,
        "remaining_non_unit": len(rem_non_unit),
        "normals_recalced_meshes": normals_recalced,
        "uv_fixed_meshes": uv_fixed,
    }


def upgrade_all_pbr_materials(tuning: dict):
    """使用 Poly Haven 實拍 PBR 三件套全面升級建築與家具材質，徹底消除純色方塊。"""
    cal = json.loads(CAL_MANIFEST.read_text(encoding="utf-8"))

    def pbr_imgs(preset_key: str):
        entry = cal[preset_key]
        return (
            load_packed_img(entry["albedo"], False),
            load_packed_img(entry["roughness"], True),
            load_packed_img(entry["normal"], True),
        )

    fl_n_str = tuning.get("floor_normal_strength", 0.34)
    fl_uv = tuning.get("floor_uv_scale", 0.68)
    wp_n_str = tuning.get("wallpanel_normal_strength", 0.36)
    pl_n_str = tuning.get("plaster_normal_strength", 0.24)
    desk_n_str = tuning.get("desk_normal_strength", 0.18)
    walnut_n_str = tuning.get("walnut_normal_strength", 0.32)
    fab_n_str = tuning.get("fabric_normal_strength", 0.46)
    met_n_str = tuning.get("metal_normal_strength", 0.24)

    # 1. 核心建築原木與礦物泥牆
    a, r, n = pbr_imgs("oak_floor")
    _make_pbr_material(
        "Nordic_Floor_Natural_Oak_Unified", base_hex="#D4B68E", roughness=0.56, metallic=0.0, coat=0.04,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=fl_n_str, uv_scale=(fl_uv, fl_uv, 1.0),
    )

    a, r, n = pbr_imgs("oak_wallpanel")
    _make_pbr_material(
        "Nordic_Wood_WallPanel_NaturalOak", base_hex="#D9BE98", roughness=0.58, metallic=0.0, coat=0.03,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=wp_n_str, uv_scale=(0.85, 0.85, 1.0),
    )
    _make_pbr_material(
        "Door_Leaf_NordicOak", base_hex="#D6BA93", roughness=0.52, metallic=0.0, coat=0.05,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=0.30, uv_scale=(0.90, 0.90, 1.0),
    )

    a, r, n = pbr_imgs("oak_trim")
    for mname in ("Nordic_Wood_Oak_Trim", "Door_Frame_NordicOakTrim"):
        _make_pbr_material(
            mname, base_hex="#BD9A70", roughness=0.52, metallic=0.0, coat=0.04,
            albedo_img=a, roughness_img=r, normal_img=n, normal_strength=0.26, uv_scale=(0.85, 0.85, 1.0),
        )

    a, r, n = pbr_imgs("smoked_oak")
    _make_pbr_material(
        "Door_Leaf_WarmSmokedOak", base_hex="#9E7A53", roughness=0.50, metallic=0.0, coat=0.05,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=0.28, uv_scale=(0.90, 0.90, 1.0),
    )

    a, r, n = pbr_imgs("plaster_oatmeal")
    _make_pbr_material(
        "Nordic_Wall_Matte_Ivory", base_hex="#DFD3BF", roughness=0.86, metallic=0.0,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=pl_n_str, uv_scale=(0.50, 0.50, 1.0),
    )
    a, r, n = pbr_imgs("plaster_sand")
    _make_pbr_material(
        "Nordic_Wall_Concrete_Light", base_hex="#D3C5AE", roughness=0.84, metallic=0.0,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=pl_n_str + 0.04, uv_scale=(0.50, 0.50, 1.0),
    )
    a, r, n = pbr_imgs("plaster_deep_blue")
    _make_pbr_material(
        "Nordic_Wall_DeepOceanBlue", base_hex="#2C5370", roughness=0.82, metallic=0.0,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=pl_n_str, uv_scale=(0.60, 0.60, 1.0),
    )

    # 2. 辦公桌／胡桃木會議主管桌／交誼桌／櫃體／陶盆／紙箱／土壤樹皮
    a, r, n = pbr_imgs("desk_melamine")
    mat_desk_mel = _make_pbr_material(
        "Office_Desk_Melamine_PearlGrey", base_hex="#E1E4E7", roughness=0.50, metallic=0.0,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=desk_n_str, uv_scale=(1.2, 1.2, 1.0),
        double_sided=True,
    )
    a, r, n = pbr_imgs("walnut_table")
    mat_exec_walnut = _make_pbr_material(
        "Office_Table_SmoothWalnut", base_hex="#78553B", roughness=0.44, metallic=0.0, coat=0.06,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=walnut_n_str, uv_scale=(0.95, 0.95, 1.0),
        double_sided=True,
    )
    mat_smooth_walnut = _make_pbr_material(
        "Office_Furniture_SmoothWalnut", base_hex="#6E4D35", roughness=0.46, metallic=0.0, coat=0.04,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=0.26, uv_scale=(1.0, 1.0, 1.0),
        double_sided=True,
    )
    for bark_m in ("Nordic_Wood_Oak_Warm", "Campus_Tree_Bark", "Nordic_Plant_Soil"):
        _make_pbr_material(
            bark_m, base_hex="#5C4432", roughness=0.86, metallic=0.0,
            albedo_img=a, roughness_img=r, normal_img=n, normal_strength=0.42, uv_scale=(1.4, 1.4, 1.0),
        )

    a, r, n = pbr_imgs("walnut_shell")
    mat_furn_shell = _make_pbr_material(
        "Office_Furniture_WarmWalnutShell", base_hex="#8B6547", roughness=0.48, metallic=0.0, coat=0.04,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=walnut_n_str, uv_scale=(0.90, 0.90, 1.0),
        double_sided=True,
    )
    a, r, n = pbr_imgs("cafe_ash_stone")
    mat_cafe_stone = _make_pbr_material(
        "Office_CafeTable_MatteAshGrey", base_hex="#D8D3C9", roughness=0.48, metallic=0.0,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=0.22, uv_scale=(1.1, 1.1, 1.0),
        double_sided=True,
    )
    _make_pbr_material(
        "Campus_Granite_Base", base_hex="#86837D", roughness=0.58, metallic=0.0,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=0.30, uv_scale=(1.2, 1.2, 1.0),
    )

    a, r, n = pbr_imgs("cabinet_birch_stone")
    mat_cab_stone = _make_pbr_material(
        "Office_Cabinet_MatteStone", base_hex="#E4DACB", roughness=0.50, metallic=0.0,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=0.20, uv_scale=(1.0, 1.0, 1.0),
        double_sided=True,
    )
    for cab_m, coat_v in (("Nordic_Cabinet_Matte_White", 0.0), ("Nordic_Cabinet_GlossWhite", 0.25)):
        _make_pbr_material(
            cab_m, base_hex="#E6DDD0", roughness=0.46 if coat_v == 0 else 0.30, metallic=0.0, coat=coat_v,
            albedo_img=a, roughness_img=r, normal_img=n, normal_strength=0.18, uv_scale=(1.0, 1.0, 1.0),
        )

    a, r, n = pbr_imgs("ceramic_warm")
    for cer_m in ("Nordic_Ceramic_Pot", "Nordic_Ceramic_White"):
        _make_pbr_material(
            cer_m, base_hex="#E4DDD2", roughness=0.48, metallic=0.0, coat=0.12,
            albedo_img=a, roughness_img=r, normal_img=n, normal_strength=0.20, uv_scale=(1.2, 1.2, 1.0),
        )
    a, r, n = pbr_imgs("esd_mat")
    _make_pbr_material(
        "Lab_ESD_Mat_Grey", base_hex="#C4CDD2", roughness=0.54, metallic=0.0,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=0.20, uv_scale=(1.4, 1.4, 1.0),
    )
    a, r, n = pbr_imgs("cardboard_box")
    _make_pbr_material(
        "Warehouse_Cardboard", base_hex="#C6A77E", roughness=0.78, metallic=0.0,
        albedo_img=a, roughness_img=r, normal_img=n, normal_strength=0.28, uv_scale=(1.3, 1.3, 1.0),
    )

    # 3. 編織布料與靜音倉吸音毛氈家族
    for mname, pkey, hx in (
        ("Nordic_Fabric_Sage", "fabric_sage", "#8BA38F"),
        ("Nordic_Fabric_Oatmeal", "fabric_oatmeal", "#E3DDD2"),
        ("Nordic_Fabric_CoralRed", "fabric_coral", "#CC4337"),
        ("Nordic_Fabric_Mist_Blue", "fabric_mist_blue", "#7C91A4"),
        ("Nordic_Fabric_Charcoal", "fabric_charcoal", "#484C52"),
        ("Office_PhoneBooth_AcousticFelt", "booth_felt", "#38434F"),
        ("Nordic_Rug_Woven", "fabric_oatmeal", "#EAE3D7"),
    ):
        a, r, n = pbr_imgs(pkey)
        _make_pbr_material(
            mname, base_hex=hx, roughness=0.86, metallic=0.0,
            albedo_img=a, roughness_img=r, normal_img=n, normal_strength=fab_n_str, uv_scale=(2.2, 2.2, 1.0),
            double_sided=True,
        )
    mat_booth_felt = bpy.data.materials["Office_PhoneBooth_AcousticFelt"]

    if "lampshade_charcoal" in cal:
        a, r, n = pbr_imgs("lampshade_charcoal")
        _make_pbr_material(
            "Nordic_LampShade_BlackSheer", base_hex="#2A2D31", roughness=0.82, metallic=0.0,
            alpha=0.84, emission_hex="#FFDCA8", emission_strength=0.28,
            albedo_img=a, roughness_img=r, normal_img=n, normal_strength=0.32, uv_scale=(2.0, 2.0, 1.0),
            double_sided=True,
        )

    # 4. 拉絲金屬與粉體烤漆家族
    metal_map = [
        ("Nordic_Metal_Black_Frame", "metal_black", "#2F3338", 0.72),
        ("Campus_Alu_DarkMullion", "metal_black", "#343A40", 0.75),
        ("Nordic_Metal_Server_Dark", "metal_graphite", "#353B43", 0.65),
        ("Office_Desk_Tower_Graphite", "metal_graphite", "#3D444E", 0.35),
        ("Nordic_Metal_Brushed_Silver", "metal_silver", "#C2C7CC", 0.85),
        ("Door_Hardware_BrushedSteel", "metal_silver", "#C8CDD2", 0.88),
        ("Lab_Metal_RF_Shield", "metal_silver", "#B8C0C8", 0.82),
        ("Nordic_Metal_Champagne_Gold", "metal_champagne", "#C2A87E", 0.82),
        ("Door_Hardware_ChampagneGold", "metal_champagne", "#C6AC82", 0.85),
        ("Door_Frame_TitaniumBronze", "metal_bronze", "#7A634C", 0.78),
        ("Lab_Metal_RF_Copper", "metal_copper", "#B97B56", 0.85),
        ("Door_FireDoor_SatinGrey", "metal_satin_grey", "#C3C1BA", 0.32),
        ("Building_FireDoor_Grey", "metal_satin_grey", "#C3C1BA", 0.32),
        ("Warehouse_Rack_SteelBlue", "metal_steel_blue", "#5B7386", 0.58),
        ("Nordic_Brand_Teal", "metal_nordic_teal", "#1E6678", 0.42),
    ]
    for mname, pkey, hx, met_val in metal_map:
        a, r, n = pbr_imgs(pkey)
        _make_pbr_material(
            mname, base_hex=hx, roughness=0.40, metallic=met_val,
            albedo_img=a, roughness_img=r, normal_img=n, normal_strength=met_n_str, uv_scale=(1.5, 1.5, 1.0),
            double_sided=True,
        )
    mat_desk_tower = bpy.data.materials["Office_Desk_Tower_Graphite"]

    # 5. 在 Blender Mesh 資料層級原生分流家具材質槽
    col_office = bpy.data.collections.get("Office_5F")
    office_meshes = {o.data for o in _collect_all_objects(col_office) if o.type == "MESH" and o.data is not None}
    reassigned = {"ws_desk": 0, "ws_tower": 0, "exec_mtg": 0, "cafe_tbl": 0, "cab_stone": 0, "furn_shell": 0, "booth_felt": 0}
    for me in office_meshes:
        mn = me.name
        for idx, m in enumerate(me.materials):
            if m is None:
                continue
            if m.name in ("Nordic_Wood_Oak_Desk", "Office_Desk_Melamine_PearlGrey", "Office_Table_SmoothWalnut",
                          "Office_CafeTable_MatteAshGrey", "Office_Cabinet_MatteStone", "Office_Furniture_WarmWalnutShell"):
                if mn.startswith("WS2_"):
                    me.materials[idx] = mat_desk_mel
                    reassigned["ws_desk"] += 1
                elif mn.startswith(("ExecDesk2_", "MeetingTbl2_")):
                    me.materials[idx] = mat_exec_walnut
                    reassigned["exec_mtg"] += 1
                elif mn.startswith(("RoundTbl2_", "CoffeeTbl2_")):
                    me.materials[idx] = mat_cafe_stone
                    reassigned["cafe_tbl"] += 1
                elif mn.startswith(("StorageCab2_", "ShowroomPed2_", "PantryUnit2_", "ReceptionDesk2_", "BacklitShowcase_", "PhoneBooth2_")):
                    me.materials[idx] = mat_cab_stone
                    reassigned["cab_stone"] += 1
                else:
                    me.materials[idx] = mat_furn_shell
                    reassigned["furn_shell"] += 1
            elif m.name in ("Nordic_Wood_Oak_Warm", "Office_Desk_Tower_Graphite", "Office_Furniture_SmoothWalnut"):
                if mn.startswith("WS2_"):
                    me.materials[idx] = mat_desk_tower
                    reassigned["ws_tower"] += 1
                else:
                    me.materials[idx] = mat_smooth_walnut
            elif m.name in ("Nordic_Floor_Carpet", "Office_PhoneBooth_AcousticFelt") and mn.startswith("PhoneBooth2_"):
                me.materials[idx] = mat_booth_felt
                reassigned["booth_felt"] += 1

    print(f"[v6.6 PBR] 全層材質已升級為 Poly Haven 真實三通道 PBR，分流統計：{reassigned}")
    return reassigned


def _import_and_prepare_polyhaven_mesh(gltf_path: str, master_name: str, target_height_m: float, max_tris: int = 4500, force_rebuild: bool = False):
    """匯入 Poly Haven CC0 glTF 3D 資產，合併子網格、置底歸零、縮放至真實公尺高度、溫和減面並打包 PBR 貼圖。"""
    if master_name in bpy.data.meshes and not force_rebuild:
        old_m = bpy.data.meshes[master_name]
        zs = [v.co.z for v in old_m.vertices]
        cur_h = max(1e-4, max(zs) - min(zs))
        if abs(cur_h - target_height_m) > 1e-3:
            sf = target_height_m / cur_h
            for v in old_m.vertices:
                v.co.x *= sf
                v.co.y *= sf
                v.co.z *= sf
            old_m.update()
        return old_m
    if master_name in bpy.data.meshes and force_rebuild:
        bpy.data.meshes[master_name].name = master_name + "_old"

    before_objs = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=gltf_path)
    new_objs = [o for o in bpy.data.objects if o not in before_objs]
    mesh_objs = [o for o in new_objs if o.type == "MESH" and o.data is not None]
    if not mesh_objs:
        raise RuntimeError(f"匯入 {gltf_path} 未發現任何 MESH")

    bpy.context.view_layer.update()
    for o in mesh_objs:
        for sl in o.material_slots:
            if sl.material and sl.material.use_nodes:
                for nd in sl.material.node_tree.nodes:
                    if nd.type == "TEX_IMAGE" and nd.image:
                        try:
                            nd.image.pack()
                        except Exception:
                            pass

    bpy.ops.object.select_all(action="DESELECT")
    for o in mesh_objs:
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw
        o.select_set(True)
    bpy.context.view_layer.objects.active = mesh_objs[0]
    if len(mesh_objs) > 1:
        bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active

    me = joined.data
    me.transform(joined.matrix_world)
    joined.matrix_world = Matrix.Identity(4)
    me.update()

    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    cur_h = max(1e-4, max(zs) - min(zs))
    s_fac = target_height_m / cur_h
    cx = 0.5 * (min(xs) + max(xs))
    cy = 0.5 * (min(ys) + max(ys))
    z0 = min(zs)
    for v in me.vertices:
        v.co.x = (v.co.x - cx) * s_fac
        v.co.y = (v.co.y - cy) * s_fac
        v.co.z = (v.co.z - z0) * s_fac
    me.update()

    tri_cnt = sum(max(1, len(p.vertices) - 2) for p in me.polygons)
    if tri_cnt > max_tris:
        mod = joined.modifiers.new(name="WebBudgetDecimate", type="DECIMATE")
        mod.ratio = max(0.025, float(max_tris) / float(tri_cnt))
        bpy.context.view_layer.objects.active = joined
        bpy.ops.object.modifier_apply(modifier=mod.name)
        me = joined.data

    if len(me.uv_layers) > 0:
        me.uv_layers[0].name = "UVMap"

    me.name = master_name
    me.use_fake_user = True
    new_tris = sum(max(1, len(p.vertices) - 2) for p in me.polygons)
    bx = max(v.co.x for v in me.vertices) - min(v.co.x for v in me.vertices)
    by = max(v.co.y for v in me.vertices) - min(v.co.y for v in me.vertices)
    bz = max(v.co.z for v in me.vertices) - min(v.co.z for v in me.vertices)
    print(f"  [PH 3D ASSET] {master_name}: {bx:.2f}x{by:.2f}x{bz:.2f}m | tris {tri_cnt} -> {new_tris}")

    for o in list(new_objs):
        try:
            if o.name in bpy.data.objects:
                bpy.data.objects.remove(o, do_unlink=True)
        except Exception:
            pass
    return me


def install_polyhaven_3d_assets(tuning: dict):
    """以真實 Poly Haven CC0 3D 盆栽與北歐家具模型升級場景內 17 盆植栽、圓形茶几與 2C 吧台實木高腳凳。"""
    ph = json.loads(PH_MANIFEST.read_text(encoding="utf-8"))
    mdls = ph["models"]

    plant_h_med = tuning.get("plant_med_height", 1.26)
    plant_h_tall = tuning.get("plant_tall_height", 1.44)
    table_h = tuning.get("coffee_table_height", 0.45)
    stool_h = tuning.get("bar_stool_height", 0.65)

    me_plant_med = _import_and_prepare_polyhaven_mesh(mdls["plant_medium"]["gltf"], "PH_CC0_PottedPlant_01", plant_h_med, max_tris=4500, force_rebuild=True)
    me_plant_tall = _import_and_prepare_polyhaven_mesh(mdls["plant_tall"]["gltf"], "PH_CC0_PottedPlant_02", plant_h_tall, max_tris=4500, force_rebuild=True)
    me_coffee = _import_and_prepare_polyhaven_mesh(mdls["coffee_table"]["gltf"], "PH_CC0_CoffeeTable_Round_01", table_h, max_tris=4800)
    me_stool = _import_and_prepare_polyhaven_mesh(mdls["lounge_chair"]["gltf"], "PH_CC0_WoodenStool_01", stool_h, max_tris=3600)

    col_furn = bpy.data.collections.get("Office_5F_Furniture")
    replaced_plants = 0
    for idx, o in enumerate(sorted(col_furn.objects, key=lambda x: x.name)):
        if "Plant" in o.name and o.type == "MESH":
            o.data = me_plant_tall if (idx % 2 == 1) else me_plant_med
            o.location.z = FLOOR_Z
            o.scale = (1.0, 1.0, 1.0)
            replaced_plants += 1

    replaced_tables = 0
    for tname in ("2C_Center_Coffee_45", "2D_GM_Coffee"):
        tobj = bpy.data.objects.get(tname)
        if tobj and tobj.type == "MESH":
            tobj.data = me_coffee
            tobj.location.z = FLOOR_Z
            tobj.scale = (1.0, 1.0, 1.0)
            replaced_tables += 1

    stool_xs = (-14.55, -13.405, -12.26)
    stool_y_bl = -6.22
    added_stools = 0
    for i, sx in enumerate(stool_xs):
        sname = f"2C_Bar_WoodenStool_{i}"
        sobj = bpy.data.objects.get(sname)
        if sobj is None:
            sobj = bpy.data.objects.new(sname, me_stool)
            col_furn.objects.link(sobj)
        else:
            sobj.data = me_stool
        sobj.location = (sx, stool_y_bl, FLOOR_Z)
        sobj.rotation_euler = (0.0, 0.0, math.radians(i * 27.0))
        sobj.scale = (1.0, 1.0, 1.0)
        added_stools += 1

    bpy.context.view_layer.update()
    print(f"[v6.6 3D ASSETS] 已換裝真實 Poly Haven 3D 模型：植栽={replaced_plants}, 圓形茶几={replaced_tables}, 吧台實木椅={added_stools}")
    return {"plants": replaced_plants, "coffee_tables": replaced_tables, "bar_stools": added_stools}


def setup_polyhaven_2k_hdri_and_area_lights(scene, tuning: dict):
    """載入真實 Poly Haven 2K HDRI 作為世界環境光，並於場景建立合理色溫（3200K/4200K/4800K/5600K）之持久 Area Lights。"""
    ph = json.loads(PH_MANIFEST.read_text(encoding="utf-8"))
    hdri_path = ph["hdri"]["path"]
    hdri_strength = tuning.get("hdri_strength", 0.95)
    area_scale = tuning.get("area_energy_scale", 1.0)

    world = scene.world or bpy.data.worlds.new("PolyHaven_2K_ArchViz_World")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    mapping = nt.nodes.new("ShaderNodeMapping")
    mapping.inputs["Rotation"].default_value = (0.0, 0.0, math.radians(-42.0))
    env = nt.nodes.new("ShaderNodeTexEnvironment")
    hdr_img = bpy.data.images.load(hdri_path, check_existing=True)
    hdr_img.name = "PH_2K_HDRI_Kloofendal"
    env.image = hdr_img
    bg.inputs["Strength"].default_value = hdri_strength
    nt.links.new(tex_coord.outputs["Generated"], mapping.inputs["Vector"])
    nt.links.new(mapping.outputs["Vector"], env.inputs["Vector"])
    nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

    col_parent = bpy.data.collections.get("Office_5F_LightingAndAP") or bpy.data.collections.get("Office_5F")
    col_lights = bpy.data.collections.get("Office_5F_AreaLights")
    if col_lights is None:
        col_lights = bpy.data.collections.new("Office_5F_AreaLights")
        col_parent.children.link(col_lights)
    for old_l in list(col_lights.objects):
        ld = old_l.data
        bpy.data.objects.remove(old_l, do_unlink=True)
        if ld and ld.users == 0 and ld.name in bpy.data.lights:
            bpy.data.lights.remove(ld)

    k_3200 = (1.00, 0.84, 0.66)
    k_4200 = (1.00, 0.93, 0.84)
    k_4800 = (0.96, 0.98, 1.00)
    k_5600 = (0.92, 0.96, 1.00)

    def add_area(name, x_bp, y_bp, dz, energy, sx, sy, col_rgb, rot_euler=(0.0, 0.0, 0.0)):
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = energy * area_scale
        ld.color = col_rgb
        ld.shape = "RECTANGLE"
        ld.size = sx
        ld.size_y = sy
        lo = bpy.data.objects.new(name, ld)
        lo.location = bp_to_bl(x_bp, y_bp, dz)
        lo.rotation_euler = rot_euler
        col_lights.objects.link(lo)

    add_area("Area_2C_Hero_3200K", 34.8, 25.0, 2.84, 280, 3.4, 2.4, k_3200)
    add_area("Area_2C_Bar_3200K", 38.6, 26.2, 2.84, 320, 4.4, 2.4, k_3200)
    add_area("Area_2C_Lounge_3200K", 38.5, 31.2, 2.84, 380, 5.2, 3.2, k_3200)
    add_area("Area_2C_South_3200K", 39.2, 37.2, 2.84, 320, 5.5, 3.2, k_3200)
    add_area("Area_2C_Showroom_3200K", 30.8, 30.6, 2.84, 240, 3.2, 3.6, k_3200)
    add_area("Area_2C_Boardroom_3200K", 30.8, 36.8, 2.84, 280, 3.4, 4.8, k_3200)

    add_area("Area_2D_SalesW_4200K", 13.8, 30.8, 3.10, 560, 6.5, 5.0, k_4200)
    add_area("Area_2D_SalesE_4200K", 22.8, 30.8, 3.10, 560, 6.5, 5.0, k_4200)
    add_area("Area_2D_Mtg_4200K", 24.5, 22.6, 3.00, 340, 5.2, 3.4, k_4200)
    add_area("Area_2D_SouthExec_4200K", 17.5, 38.4, 3.00, 440, 14.0, 3.8, k_4200)
    add_area("Area_2D_WestExec_4200K", 4.8, 35.8, 3.00, 340, 4.2, 9.0, k_4200)
    add_area("Area_Portal_2D_South_5600K", 18.0, 40.6, 1.75, 260, 16.0, 2.2, k_5600, (math.radians(90.0), 0.0, 0.0))
    add_area("Area_Portal_2D_West_5600K", 1.2, 31.0, 1.75, 220, 12.0, 2.2, k_5600, (math.radians(90.0), 0.0, math.radians(90.0)))

    add_area("Area_2E_SW1_4200K", 6.5, 9.5, 3.10, 410, 6.5, 4.5, k_4200)
    add_area("Area_2E_SW2_4200K", 14.0, 9.8, 3.10, 410, 6.5, 4.5, k_4200)
    add_area("Area_2E_Pocket_4200K", 8.4, 4.8, 3.10, 220, 3.6, 3.6, k_4200)
    add_area("Area_2E_Semi_4200K", 14.2, 15.9, 3.05, 270, 4.2, 2.8, k_4200)
    add_area("Area_2E_Lab_4800K", 14.8, 3.1, 3.10, 330, 6.5, 3.8, k_4800)

    add_area("Area_2F_PM_4200K", 31.5, 9.5, 3.10, 460, 10.0, 5.5, k_4200)
    add_area("Area_2F_Mat_4200K", 33.8, 14.5, 3.10, 290, 5.0, 4.0, k_4200)
    add_area("Area_2F_NorthExec_4200K", 30.5, 2.6, 3.00, 340, 11.0, 3.2, k_4200)
    add_area("Area_2F_HWLab_4800K", 21.8, 5.0, 3.10, 310, 3.2, 7.2, k_4800)

    add_area("Area_2G_Prod1_4800K", 72.0, 6.2, 3.10, 480, 7.5, 6.5, k_4800)
    add_area("Area_2G_Prod2_4800K", 75.0, 13.8, 3.10, 380, 7.0, 4.5, k_4800)
    add_area("Area_2G_WHB_4800K", 81.8, 6.0, 3.10, 340, 6.5, 8.0, k_4800)
    add_area("Area_2H_WHA_4800K", 94.5, 8.5, 3.10, 520, 13.0, 11.0, k_4800)
    add_area("Area_Core_W_3200K", 42.5, 17.5, 2.84, 280, 6.0, 6.0, k_3200)
    add_area("Area_Core_E_3200K", 63.0, 17.5, 2.84, 280, 6.0, 6.0, k_3200)
    add_area("Area_Corr_W_4200K", 22.0, 19.0, 2.84, 320, 24.0, 2.2, k_4200)
    add_area("Area_Corr_E_4200K", 78.0, 19.0, 2.84, 320, 24.0, 2.2, k_4200)
    add_area("Area_2B_4200K", 68.0, 30.5, 3.10, 460, 14.0, 14.0, k_4200)
    add_area("Area_2A_4200K", 90.0, 30.5, 3.10, 540, 18.0, 14.0, k_4200)

    add_area("Area_Portal_2C_Atrium_5600K", 46.2, 31.0, 1.75, 220, 12.0, 2.4, k_5600, (math.radians(90.0), 0.0, math.radians(-90.0)))
    add_area("Area_Portal_2E_North_5600K", 8.4, 0.8, 1.75, 180, 4.2, 2.2, k_5600, (math.radians(-90.0), 0.0, 0.0))

    sun_obj = bpy.data.objects.get("ArchViz_PH_Sun")
    if sun_obj is None:
        sd = bpy.data.lights.new("ArchViz_PH_Sun", type="SUN")
        sun_obj = bpy.data.objects.new("ArchViz_PH_Sun", sd)
        col_lights.objects.link(sun_obj)
    sun_obj.data.energy = tuning.get("sun_energy", 3.2)
    sun_obj.data.color = (1.0, 0.95, 0.87)
    sun_obj.data.angle = math.radians(1.5)
    sun_obj.rotation_euler = (math.radians(58.0), math.radians(12.0), math.radians(-38.0))

    print(f"[v6.6 LIGHTING] Poly Haven 2K HDRI (strength={hdri_strength}) + {len(col_lights.objects)} 盞色溫 Area/Sun 光源配置完成")


def render_diagnostic_views(scene, tag: str, exposure: float = 0.0):
    """擷取 4 張關鍵 Blender Cycles GPU 截圖（含 1:1 正交俯視圖以對照 2D 平面圖）。"""
    _configure_cycles_optix(scene, samples=48)
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1000
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    try:
        scene.view_settings.view_transform = "AgX"
    except Exception:
        scene.view_settings.view_transform = "Filmic"
    scene.view_settings.exposure = exposure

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

    cam_data = bpy.data.cameras.new("DiagCam")
    cam_obj = bpy.data.objects.new("DiagCam", cam_data)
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
    cam_obj.location = (0.0, 0.0, FLOOR_Z + 42.0)
    cam_obj.rotation_euler = (0.0, 0.0, 0.0)
    p1 = str(ART_DIR / f"v66_{tag}_01_top_ortho_vs_2d.png")
    scene.render.filepath = p1
    bpy.ops.render.render(write_still=True)
    shots.append(p1)

    for o in ceil_hidden:
        o.hide_render = False
    for o in campus_hidden:
        o.hide_render = False

    cam_data.type = "PERSP"
    cam_data.lens = 21.0
    cam_data.clip_start = 0.08
    cam_data.clip_end = 500.0

    look_at((-18.2, -13.6, FLOOR_Z + 1.52), (-12.5, -7.2, FLOOR_Z + 1.18))
    p2 = str(ART_DIR / f"v66_{tag}_02_2c_lounge_pbr.png")
    scene.render.filepath = p2
    bpy.ops.render.render(write_still=True)
    shots.append(p2)

    look_at((-38.5, -13.5, FLOOR_Z + 1.56), (-31.0, -9.5, FLOOR_Z + 1.05))
    p3 = str(ART_DIR / f"v66_{tag}_03_2d_sales_pbr.png")
    scene.render.filepath = p3
    bpy.ops.render.render(write_still=True)
    shots.append(p3)

    look_at((-43.64, 13.10, FLOOR_Z + 1.54), (-43.64, 17.50, FLOOR_Z + 1.08))
    p4 = str(ART_DIR / f"v66_{tag}_04_2e_pocket_pbr.png")
    scene.render.filepath = p4
    bpy.ops.render.render(write_still=True)
    shots.append(p4)

    for o in hl_hidden:
        o.hide_render = False
    scene.camera = prev_cam
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    bpy.data.cameras.remove(cam_data, do_unlink=True)
    print(f"[v6.6 RENDER {tag}] 已輸出 4 張檢驗截圖：{shots}")
    return shots


def build_collider_collection(bp: dict):
    """建立完整 Collider_ 前綴碰撞群組（涵蓋地板、牆壁、結構柱與大型不可穿越家具）。"""
    col_office = bpy.data.collections.get("Office_5F")
    col_col = bpy.data.collections.get("Office_5F_Colliders")
    if col_col is not None:
        for old_o in list(col_col.objects):
            md = old_o.data
            bpy.data.objects.remove(old_o, do_unlink=True)
            if md and md.users == 0 and md.name in bpy.data.meshes:
                bpy.data.meshes.remove(md)
    else:
        col_col = bpy.data.collections.new("Office_5F_Colliders")
        col_office.children.link(col_col)

    mat_col = bpy.data.materials.get("Collider_Invisible_Helper")
    if mat_col is None:
        mat_col = _make_pbr_material("Collider_Invisible_Helper", base_hex="#80C0FF", roughness=0.9, alpha=0.0)

    def make_box_collider(name: str, x0_bl: float, x1_bl: float, y0_bl: float, y1_bl: float, z0_bl: float, z1_bl: float):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        sx = max(0.04, x1_bl - x0_bl)
        sy = max(0.04, y1_bl - y0_bl)
        sz = max(0.04, z1_bl - z0_bl)
        cx = 0.5 * (x0_bl + x1_bl)
        cy = 0.5 * (y0_bl + y1_bl)
        cz = 0.5 * (z0_bl + z1_bl)
        bmesh.ops.transform(bm, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0)), verts=bm.verts)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(name)
        bm.to_mesh(me)
        bm.free()
        me.materials.append(mat_col)
        me.uv_layers.new(name="UVMap")
        obj = bpy.data.objects.new(name, me)
        obj.scale = (1.0, 1.0, 1.0)
        obj["is_collider"] = True
        col_col.objects.link(obj)
        return obj

    counts = {"floor": 0, "walls": 0, "columns": 0, "furniture": 0}

    floor_src = bpy.data.objects.get("B5F_FloorSlab")
    if floor_src and floor_src.type == "MESH":
        f_me = floor_src.data.copy()
        f_me.name = "Collider_Floor_5F_Mesh"
        f_me.materials.clear()
        f_me.materials.append(mat_col)
        f_obj = bpy.data.objects.new("Collider_Floor_5F", f_me)
        f_obj.matrix_world = floor_src.matrix_world.copy()
        f_obj.scale = (1.0, 1.0, 1.0)
        f_obj["is_collider"] = True
        col_col.objects.link(f_obj)
        counts["floor"] = 1

    manifest_path = os.path.join(WEB_MODELS_DIR, "scene_manifest.json")
    manifest_data = json.loads(Path(manifest_path).read_text(encoding="utf-8"))
    w_idx = 0
    c_idx = 0
    for cbox in manifest_data.get("colliders", []):
        ctype = cbox.get("type", "wall")
        x0_bl = float(cbox["minX"])
        x1_bl = float(cbox["maxX"])
        y0_bl = -float(cbox["maxZ"])
        y1_bl = -float(cbox["minZ"])
        z0_bl = float(cbox.get("minY", FLOOR_Z))
        z1_bl = float(cbox.get("maxY", FLOOR_Z + CLEAR_H))
        if ctype == "column":
            c_idx += 1
            make_box_collider(f"Collider_Column_{c_idx:02d}", x0_bl, x1_bl, y0_bl, y1_bl, z0_bl, z1_bl)
            counts["columns"] += 1
        else:
            w_idx += 1
            make_box_collider(f"Collider_Wall_{w_idx:03d}", x0_bl, x1_bl, y0_bl, y1_bl, z0_bl, z1_bl)
            counts["walls"] += 1

    col_furn = bpy.data.collections.get("Office_5F_Furniture")
    large_furn_kw = (
        "WS2_", "ExecDesk2_", "MeetingTbl2_", "BarCounter2_", "PantryUnit2_", "USofaBooth2_",
        "ReceptionDesk2_", "PhoneBooth2_", "StorageCab2_", "BacklitShowcase_", "ShowroomPed2_",
        "Rack", "Shielding", "Bench", "Lab", "WHA", "WHB", "Prod",
    )
    skip_furn_kw = ("Rug", "WallArt", "Curtain", "Lamp", "Chandelier", "TV", "WB", "Stool")
    f_idx = 0
    for o in sorted(col_furn.objects, key=lambda x: x.name):
        if o.type != "MESH" or o.data is None:
            continue
        if any(sk in o.name for sk in skip_furn_kw):
            continue
        mname = o.data.name
        if any(k in o.name or k in mname for k in large_furn_kw):
            pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
            x0, x1 = min(p.x for p in pts), max(p.x for p in pts)
            y0, y1 = min(p.y for p in pts), max(p.y for p in pts)
            z0, z1 = min(p.z for p in pts), max(p.z for p in pts)
            if (x1 - x0) >= 0.45 and (y1 - y0) >= 0.45 and (z1 - FLOOR_Z) >= 0.65:
                f_idx += 1
                safe_nm = re.sub(r"[^A-Za-z0-9_]", "_", o.name)
                make_box_collider(f"Collider_Furniture_{f_idx:03d}_{safe_nm}", x0, x1, y0, y1, FLOOR_Z, z1)
                counts["furniture"] += 1

    print(f"[v6.6 COLLIDERS] 已建立 Collider_ 碰撞群組：{counts}（總計 {sum(counts.values())} 個碰撞體）")
    return counts


def audit_pbr_completeness():
    col_office = bpy.data.collections.get("Office_5F")
    exempt_kw = ("Glass", "Curtain", "Light", "LED", "Screen", "Leaf", "Collider_Invisible", "Art", "Highlight")
    checked = 0
    incomplete = []
    for o in _collect_all_objects(col_office):
        if o.type != "MESH" or o.name.startswith("Collider_"):
            continue
        for sl in o.material_slots:
            m = sl.material
            if not m or any(k.lower() in m.name.lower() for k in exempt_kw):
                continue
            checked += 1
            bc = rg = nm = False
            if m.use_nodes:
                for lk in m.node_tree.links:
                    if lk.to_node.type == "BSDF_PRINCIPLED":
                        s = lk.to_socket.name
                        if s == "Base Color":
                            bc = True
                        elif s == "Roughness":
                            rg = True
                        elif s == "Normal":
                            nm = True
            if not (bc and rg and nm) and m.name not in [x[0] for x in incomplete]:
                incomplete.append((m.name, {"bc": bc, "rough": rg, "norm": nm}))
    return {"checked_slots": checked, "incomplete_opaque_materials": incomplete}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--phase", choices=["r1", "r2_export"], required=True)
    args = parser.parse_args(argv)

    t0 = time.time()
    bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)
    bp = json.loads(Path(BLUEPRINT_JSON).read_text(encoding="utf-8"))
    scene = bpy.context.scene

    if args.phase == "r1":
        tuning = {
            "hdri_strength": 1.05,
            "area_energy_scale": 1.00,
            "sun_energy": 3.4,
            "floor_normal_strength": 0.36,
            "floor_uv_scale": 0.68,
            "wallpanel_normal_strength": 0.38,
            "plaster_normal_strength": 0.24,
            "desk_normal_strength": 0.20,
            "walnut_normal_strength": 0.34,
            "fabric_normal_strength": 0.48,
            "metal_normal_strength": 0.26,
            "plant_med_height": 1.28,
            "plant_tall_height": 1.46,
            "coffee_table_height": 0.45,
            "bar_stool_height": 0.65,
            "exposure": 0.05,
        }
        layout_res = apply_native_desk_layout_fixes()
        pbr_res = upgrade_all_pbr_materials(tuning)
        assets_res = install_polyhaven_3d_assets(tuning)
        geom_res = apply_all_scales_and_recalc_normals()
        setup_polyhaven_2k_hdri_and_area_lights(scene, tuning)

        wall_hits = audit_furniture(bp)
        pbr_audit = audit_pbr_completeness()
        shots = render_diagnostic_views(scene, "r1", exposure=tuning["exposure"])

        bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
        report = {
            "phase": "r1",
            "elapsed_sec": round(time.time() - t0, 1),
            "layout": layout_res,
            "geometry": geom_res,
            "pbr_reassigned": pbr_res,
            "polyhaven_3d_assets": assets_res,
            "wall_column_hits_count": len(wall_hits),
            "wall_column_hits": wall_hits,
            "pbr_audit": pbr_audit,
            "shots": shots,
        }
        out_rep = ART_DIR / "scratch" / "v66_r1_audit.json"
        out_rep.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print("V66_R1_DONE:", json.dumps(report, ensure_ascii=False))

    elif args.phase == "r2_export":
        tune_file = ART_DIR / "scratch" / "v66_r2_tuning.json"
        tuning = {
            "hdri_strength": 0.94,
            "area_energy_scale": 0.94,
            "sun_energy": 2.9,
            "floor_normal_strength": 0.30,
            "floor_uv_scale": 0.72,
            "wallpanel_normal_strength": 0.32,
            "plaster_normal_strength": 0.22,
            "desk_normal_strength": 0.16,
            "walnut_normal_strength": 0.30,
            "fabric_normal_strength": 0.44,
            "metal_normal_strength": 0.22,
            "plant_med_height": 1.24,
            "plant_tall_height": 1.42,
            "coffee_table_height": 0.44,
            "bar_stool_height": 0.64,
            "exposure": -0.04,
        }
        if tune_file.exists():
            tuning.update(json.loads(tune_file.read_text(encoding="utf-8")))

        upgrade_all_pbr_materials(tuning)
        install_polyhaven_3d_assets(tuning)
        for fix_item in tuning.get("object_nudges", []):
            fo = bpy.data.objects.get(fix_item["name"])
            if fo:
                if "x" in fix_item:
                    fo.location.x = fix_item["x"]
                if "y" in fix_item:
                    fo.location.y = fix_item["y"]
                if "z" in fix_item:
                    fo.location.z = fix_item["z"]
        geom_res = apply_all_scales_and_recalc_normals()
        setup_polyhaven_2k_hdri_and_area_lights(scene, tuning)

        wall_hits = audit_furniture(bp)
        pbr_audit = audit_pbr_completeness()
        normalize_export_images_and_verify_no_null()
        shots = render_diagnostic_views(scene, "r3", exposure=tuning["exposure"])

        # Re-bake Dual 2K OptiX Lightmaps BEFORE creating Collider_* meshes (so Collider_* never cast shadow!)
        col_colliders_existing = bpy.data.collections.get("Office_5F_Colliders")
        if col_colliders_existing:
            for co in list(col_colliders_existing.objects):
                bpy.data.objects.remove(co, do_unlink=True)

        floor_obj = bpy.data.objects.get("B5F_FloorSlab")
        walls_obj = bpy.data.objects.get("B5F_Walls_SolidAndFrames")
        cols_obj = bpy.data.objects.get("B5F_StructuralColumns")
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
        _bake_single_lightmap([floor_obj], "Lightmap_Floor_5F_v66", lm_floor_out, size=2048)
        _bake_single_lightmap([o for o in (walls_obj, cols_obj) if o], "Lightmap_Walls_5F_v66", lm_walls_out, size=2048)
        for o in hidden_restore:
            o.hide_render = False

        # Build Collider_ prefix collision group inside Office_5F
        collider_counts = build_collider_collection(bp)
        geom_final = apply_all_scales_and_recalc_normals()

        bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
        col_office = bpy.data.collections.get("Office_5F")
        glb_mb = _export_collection_glb(col_office, OUT_OFFICE_GLB)

        shutil.copy2(OUT_OFFICE_GLB, os.path.join(WEB_MODELS_DIR, "office_5f.glb"))
        shutil.copy2(lm_floor_out, os.path.join(WEB_MODELS_DIR, "lightmap_floor_ceil.webp"))
        shutil.copy2(lm_walls_out, os.path.join(WEB_MODELS_DIR, "lightmap_walls.webp"))

        manifest_path = os.path.join(WEB_MODELS_DIR, "scene_manifest.json")
        mdata = json.loads(Path(manifest_path).read_text(encoding="utf-8"))
        spawn = mdata.get("spawn", {})
        report = {
            "phase": "r2_export",
            "elapsed_sec": round(time.time() - t0, 1),
            "glb_path": os.path.join(WEB_MODELS_DIR, "office_5f.glb"),
            "glb_size_mb": round(glb_mb, 2),
            "colliders": collider_counts,
            "colliders_total": sum(collider_counts.values()),
            "geometry_final": geom_final,
            "wall_column_hits_count": len(wall_hits),
            "pbr_audit": pbr_audit,
            "dimensions_m": {
                "width_x_m": round(mdata["bounds"]["maxX"] - mdata["bounds"]["minX"], 2),
                "depth_z_m": round(mdata["bounds"]["maxZ"] - mdata["bounds"]["minZ"], 2),
                "clear_height_y_m": CLEAR_H,
                "floor_elevation_y_m": FLOOR_Z,
            },
            "spawn_gltf_yup": spawn,
            "shots": shots,
        }
        out_rep = ART_DIR / "scratch" / "v66_r2_export_audit.json"
        out_rep.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
        print("V66_R2_EXPORT_DONE:", json.dumps(report, ensure_ascii=False))


if __name__ == "__main__":
    main()
