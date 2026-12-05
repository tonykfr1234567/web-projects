# -*- coding: utf-8 -*-
"""
北歐智慧科技園區 B 棟 5F NordicTech v2 極致擬真 4K ArchViz 總成腳本（build_all.py）
--------------------------------------------------------------------------------------
流程：
1. 載入 `assets_4k/` 全部 2K/4K 攝影級 PBR 貼圖（Albedo/Normal/Roughness/Metallic/RGBA 真葉/1080p 螢幕 UI）
2. 建置 v2 高模 B 棟 5F 室內場景（Office_5F）與 v2 寫實示範園區戶外場景（Campus_Exterior，含獨立 Campus_Water）
3. 為 5F 核心靜態建築（地板、牆面、柱體）展開無重疊 `UVMap_Lightmap`（UV2 / TEXCOORD_1），
   並以 RTX 3070 Cycles OptiX + OpenImageDenoise 烘焙真實全域光照＋接觸陰影 AO 貼圖：
   - `blender/output/lightmaps/lightmap_floor.webp`（2048×2048）
   - `blender/output/lightmaps/lightmap_walls.webp`（2048×2048）
4. 存檔可編輯 `blender/output/nordic_campus_office_campus.blend`
5. 以 Draco 14/10/12-bit + 原生 WebP 貼圖壓縮匯出：
   - `blender/output/office_5f.glb`（目標 4～16 MB，內含 UV2 光照座標）
   - `blender/output/campus_exterior.glb`（目標 2～10 MB，含 `B_UpperFloors`/`B_Roof`/`B_5F_Highlight`/`Campus_Water`）
6. 輸出 WebP 版 4K 天空球與水波法線至 `blender/output/` 並產出完整 v2 `scene_manifest.json`
7. 以 RTX 3070 Cycles OptiX + 4K 真實示範園區天空 HDRI 離線渲染 **6 張真正 4K（3840×2160）**
   實景模擬圖至 `promo/keyframes/kf_01..kf_06.png`（兼供網頁「4K 光追實景圖庫」與 Google Flow 宣傳片錨點！）
"""

import os
import sys
import json
import time
import math
import bpy
import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from materials_nordic import create_nordic_materials, ASSETS_4K_DIR
from build_office_5f import (
    build_office_5f,
    FLOOR_ELEVATION_M,
    FLOOR_HEIGHT_M,
    EYE_HEIGHT_M,
    BP_CENTER_X,
    BP_CENTER_Y,
    bp_to_bl,
    bp_to_gl_xz,
)
from build_campus_exterior import build_campus_exterior

BLUEPRINT_JSON = r"%USERPROFILE%\.gemini\antigravity\brain\<SESSION_ID>\scratch\blueprint_analysis.json"
CAMPUS_SPEC_JSON = r"%USERPROFILE%\.gemini\antigravity\brain\<SESSION_ID>\scratch\campus_spec.json"
OUT_DIR = os.path.normpath(os.path.join(SCRIPT_DIR, "..", "output"))
LM_DIR = os.path.join(OUT_DIR, "lightmaps")
KEYFRAMES_DIR = os.path.normpath(os.path.join(SCRIPT_DIR, "..", "..", "promo", "keyframes"))
BRAIN_DIR = r"%USERPROFILE%\.gemini\antigravity\brain\<SESSION_ID>"


def _collect_all_objects(col):
    objs = list(col.objects)
    for child in col.children:
        objs.extend(_collect_all_objects(child))
    return objs


def _set_hierarchy_visible(obj_name: str, visible: bool):
    obj = bpy.data.objects.get(obj_name)
    if obj is None:
        return
    obj.hide_render = not visible
    obj.hide_viewport = not visible
    for child in obj.children_recursive:
        child.hide_render = not visible
        child.hide_viewport = not visible


def _configure_cycles_optix(scene, samples: int = 72):
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 48  # 充足透明反彈次數，確保 42 層重疊真樹葉零黑塊！

    prefs = bpy.context.preferences.addons["cycles"].preferences
    for backend in ("OPTIX", "CUDA"):
        try:
            prefs.compute_device_type = backend
            prefs.get_devices()
            ok = False
            for d in prefs.devices:
                if d.type == backend:
                    d.use = True
                    ok = True
                else:
                    d.use = False
            if ok:
                scene.cycles.device = "GPU"
                print(f"[CYCLES] 啟用硬體光追加速：{backend}")
                return
        except Exception:
            pass
    scene.cycles.device = "CPU"


def _setup_world_sky(scene, use_hdri: bool = True, sun_elev_deg: float = 28.0,
                     sun_rot_deg: float = -42.0, hdri_strength: float = 1.15):
    """優先使用 assets_4k/sky_nordic_4k_hdri.png 真實示範園區藍天白雲天空球（並配陽光直射）。"""
    world = scene.world or bpy.data.worlds.new("Nordic_ArchViz_World")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")

    hdri_path = None
    for cand in ("sky_nordic_4k_hdri.png", "sky_nordic_4k_hdri.webp", "sky_nordic_4k_hdri.jpg"):
        p = os.path.join(ASSETS_4K_DIR, cand)
        if os.path.exists(p):
            hdri_path = p
            break

    if use_hdri and hdri_path:
        tex_coord = nt.nodes.new("ShaderNodeTexCoord")
        mapping = nt.nodes.new("ShaderNodeMapping")
        mapping.inputs["Rotation"].default_value = (0.0, 0.0, math.radians(sun_rot_deg))
        env = nt.nodes.new("ShaderNodeTexEnvironment")
        img = bpy.data.images.load(hdri_path, check_existing=True)
        img.colorspace_settings.name = "sRGB"
        env.image = img
        bg.inputs["Strength"].default_value = hdri_strength
        nt.links.new(tex_coord.outputs["Generated"], mapping.inputs["Vector"])
        nt.links.new(mapping.outputs["Vector"], env.inputs["Vector"])
        nt.links.new(env.outputs["Color"], bg.inputs["Color"])
        nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
        return True
    else:
        sky = nt.nodes.new("ShaderNodeTexSky")
        sky.sky_type = "NISHITA"
        sky.sun_disc = True
        sky.sun_elevation = math.radians(sun_elev_deg)
        sky.sun_rotation = math.radians(sun_rot_deg)
        sky.air_density = 1.1
        sky.dust_density = 0.85
        bg.inputs["Strength"].default_value = 0.58
        nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
        nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
        return False


def _create_temp_lighting_rig():
    """建立光追烘焙與 4K 渲染專用之太陽光＋全層 3200K/4500K 物理照明陣列（匯出 GLB 前會移除）。"""
    rig = []
    # 主太陽光（與示範園區 4K 天空球完美匹配，打出修長溫潤北歐窗光投影）
    sdata = bpy.data.lights.new("ArchViz_Sun", type="SUN")
    sdata.energy = 4.2
    sdata.color = (1.0, 0.94, 0.85)
    sdata.angle = math.radians(1.4)
    sobj = bpy.data.objects.new("ArchViz_Sun", sdata)
    sobj.rotation_euler = (math.radians(58.0), math.radians(12.0), math.radians(-38.0))
    bpy.context.scene.collection.objects.link(sobj)
    rig.append(sobj)

    def add_area(name, x_bp, y_bp, dz, energy, sx, sy, color=(1.0, 0.92, 0.80)):
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = energy
        ld.color = color
        ld.shape = "RECTANGLE"
        ld.size = sx
        ld.size_y = sy
        lo = bpy.data.objects.new(name, ld)
        lo.location = bp_to_bl(x_bp, y_bp, dz)
        bpy.context.scene.collection.objects.link(lo)
        rig.append(lo)

    warm = (1.0, 0.91, 0.78)
    warm_shelf = (1.0, 0.84, 0.62)
    cool = (0.94, 0.97, 1.0)

    # 2C 迎賓交誼大廳（多層次暖白光＋展示櫃洗牆光＋深藍掛畫洗牆光）
    add_area("Bake_2C_Hero", 34.8, 25.0, 2.86, 320, 3.4, 2.4, warm)
    add_area("Bake_2C_Bar", 38.6, 26.2, 2.86, 360, 4.4, 2.4, warm)
    add_area("Bake_2C_USofa", 38.5, 31.2, 2.86, 420, 5.2, 3.2, warm)
    add_area("Bake_2C_Showcase", 43.4, 28.9, 2.40, 180, 1.2, 3.2, warm_shelf)
    add_area("Bake_2C_ArtWash", 43.3, 24.1, 2.75, 140, 2.2, 0.8, warm_shelf)
    add_area("Bake_2C_South", 39.2, 37.2, 2.86, 360, 5.5, 3.2, warm)
    add_area("Bake_2C_Showroom", 30.8, 30.6, 2.86, 260, 3.2, 3.6, warm)
    add_area("Bake_2C_LargeMtg", 30.8, 36.8, 2.86, 300, 3.4, 4.8, warm)

    # 2D 業務／會議室／主管區
    add_area("Bake_2D_SalesW", 13.8, 30.8, 3.12, 480, 6.5, 5.0, warm)
    add_area("Bake_2D_SalesE", 22.8, 30.8, 3.12, 480, 6.5, 5.0, warm)
    add_area("Bake_2D_Mtg", 24.5, 22.6, 3.00, 320, 5.2, 3.4, warm)
    add_area("Bake_2D_SouthExec", 17.5, 38.4, 3.00, 440, 14.0, 3.8, warm)
    add_area("Bake_2D_WestExec", 4.8, 35.8, 3.00, 340, 4.2, 9.0, warm)

    # 2E 軟體研發／半開放會議室／Lab
    add_area("Bake_2E_SW1", 6.5, 9.5, 3.12, 460, 6.5, 4.5, warm)
    add_area("Bake_2E_SW2", 14.0, 9.8, 3.12, 460, 6.5, 4.5, warm)
    add_area("Bake_2E_Semi", 14.2, 15.9, 3.05, 300, 4.2, 2.8, warm)
    add_area("Bake_2E_Lab", 14.8, 3.1, 3.12, 360, 6.5, 3.8, cool)

    # 2F PM／資材／H/W Lab／主管室
    add_area("Bake_2F_PM", 31.5, 9.5, 3.12, 520, 10.0, 5.5, warm)
    add_area("Bake_2F_Mat", 33.8, 14.5, 3.12, 320, 5.0, 4.0, warm)
    add_area("Bake_2F_NorthExec", 30.5, 2.6, 3.00, 380, 11.0, 3.2, warm)
    add_area("Bake_2F_HWLab", 21.8, 5.0, 3.12, 340, 3.2, 7.2, cool)

    # 2G 小產線／2H 倉庫／核心梯廳走廊／2A2B 預留區
    add_area("Bake_2G_Prod1", 72.0, 6.2, 3.12, 540, 7.5, 6.5, cool)
    add_area("Bake_2G_Prod2", 75.0, 13.8, 3.12, 420, 7.0, 4.5, cool)
    add_area("Bake_2G_WHB", 81.8, 6.0, 3.12, 380, 6.5, 8.0, cool)
    add_area("Bake_2H_WHA", 94.5, 8.5, 3.12, 580, 13.0, 11.0, cool)
    add_area("Bake_Core_W", 42.5, 17.5, 2.86, 320, 6.0, 6.0, warm)
    add_area("Bake_Core_E", 63.0, 17.5, 2.86, 320, 6.0, 6.0, warm)
    add_area("Bake_Corr_W", 22.0, 19.0, 2.86, 360, 24.0, 2.2, warm)
    add_area("Bake_Corr_E", 78.0, 19.0, 2.86, 360, 24.0, 2.2, warm)
    add_area("Bake_2B", 68.0, 30.5, 3.12, 520, 14.0, 14.0, warm)
    add_area("Bake_2A", 90.0, 30.5, 3.12, 620, 18.0, 14.0, warm)
    return rig


def _remove_temp_lights(rig):
    for o in rig:
        try:
            ld = o.data
            bpy.data.objects.remove(o, do_unlink=True)
            bpy.data.lights.remove(ld, do_unlink=True)
        except Exception:
            pass
    rig.clear()


def _unwrap_uv2_lightmap(objs):
    """為目標靜態建築展開無重疊 `UVMap_Lightmap`（UV channel 1 -> glTF TEXCOORD_1）。"""
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        if obj is None or obj.type != "MESH":
            continue
        mesh = obj.data
        if "UVMap" not in mesh.uv_layers:
            mesh.uv_layers.new(name="UVMap")
        if "UVMap_Lightmap" not in mesh.uv_layers:
            uv2 = mesh.uv_layers.new(name="UVMap_Lightmap")
        else:
            uv2 = mesh.uv_layers["UVMap_Lightmap"]
        mesh.uv_layers["UVMap"].active_render = True
        mesh.uv_layers.active = uv2

        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.008, scale_to_bounds=True)
        bpy.ops.object.mode_set(mode="OBJECT")
        obj.select_set(False)
        # 展開完成後確保 UVMap (channel 0) 維持為 active_render
        mesh.uv_layers["UVMap"].active_render = True
        mesh.uv_layers.active = mesh.uv_layers["UVMap"]


def _bake_single_lightmap(objs, img_name: str, out_webp_path: str, size: int = 2048):
    """以 RTX 3070 Cycles OptiX 烘焙純光照（Direct + Indirect GI + 軟陰影 AO，不含 Albedo）並轉存 WebP。"""
    if img_name in bpy.data.images:
        bpy.data.images.remove(bpy.data.images[img_name])
    bake_img = bpy.data.images.new(img_name, width=size, height=size, alpha=False, float_buffer=True)

    temp_nodes = []
    # 在每個物件的所有材質中暫掛未連接的 Image Texture 節點（Cycles 烘焙目標標準寫法）
    used_mats = set()
    for obj in objs:
        if obj is None or obj.type != "MESH":
            continue
        for slot in obj.material_slots:
            if slot.material and slot.material not in used_mats:
                used_mats.add(slot.material)
                nt = slot.material.node_tree
                tn = nt.nodes.new("ShaderNodeTexImage")
                tn.image = bake_img
                tn.location = (600, -400)
                nt.nodes.active = tn
                temp_nodes.append((nt, tn))

    bpy.ops.object.select_all(action="DESELECT")
    for obj in objs:
        if obj is None or obj.type != "MESH":
            continue
        obj.data.uv_layers.active = obj.data.uv_layers["UVMap_Lightmap"]
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

    scene = bpy.context.scene
    scene.cycles.bake_type = "DIFFUSE"
    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False  # 純光照＋AO，不重複乘上貼圖顏色！
    scene.render.bake.margin = 8
    scene.render.bake.use_clear = True

    t0 = time.time()
    bpy.ops.object.bake(type="DIFFUSE")
    print(f"[BAKE] {img_name} ({size}×{size}) OptiX GI+AO 烘焙耗時 {time.time() - t0:.2f} 秒")

    # 進行溫潤北歐色調壓縮（Reinhard 柔光防死白＋暗部柔提，使用 Standard view transform 存檔避免 AgX 壓灰！）
    px = np.empty(size * size * 4, dtype=np.float32)
    bake_img.pixels.foreach_get(px)
    px = px.reshape((size, size, 4))
    rgb = np.maximum(px[..., :3], 0.0)
    rgb_tm = rgb / (rgb + 0.42)
    rgb_lin = np.clip(rgb_tm * 1.25 + 0.16, 0.0, 1.0)
    px[..., :3] = rgb_lin
    px[..., 3] = 1.0
    bake_img.pixels.foreach_set(px.ravel())

    os.makedirs(os.path.dirname(out_webp_path), exist_ok=True)
    prev_fmt = scene.render.image_settings.file_format
    prev_q = scene.render.image_settings.quality
    prev_vt = scene.view_settings.view_transform
    prev_exp = scene.view_settings.exposure
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.exposure = 0.0
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 88
    bake_img.save_render(out_webp_path, scene=scene)
    scene.view_settings.view_transform = prev_vt
    scene.view_settings.exposure = prev_exp
    scene.render.image_settings.file_format = prev_fmt
    scene.render.image_settings.quality = prev_q
    kb = os.path.getsize(out_webp_path) / 1024.0
    print(f"[BAKE SAVED] {out_webp_path} ({kb:.1f} KB)")

    # 清除暫掛烘焙節點並恢復 UVMap (channel 0) 為 active
    for nt, tn in temp_nodes:
        nt.nodes.remove(tn)
    for obj in objs:
        if obj and obj.type == "MESH":
            obj.data.uv_layers.active = obj.data.uv_layers["UVMap"]
            obj.data.uv_layers["UVMap"].active_render = True
    bpy.data.images.remove(bake_img)


def _convert_asset_to_webp(src_filename: str, dst_path: str, max_w: int = 4096, quality: int = 86):
    """將 assets_4k/ 的天空球或水波法線轉存高壓縮 WebP 至 blender/output/ 供網頁端直讀。"""
    src = os.path.join(ASSETS_4K_DIR, src_filename)
    if not os.path.exists(src):
        return False
    img = bpy.data.images.load(src, check_existing=False)
    if img.size[0] > max_w:
        scale = max_w / img.size[0]
        img.scale(int(img.size[0] * scale), int(img.size[1] * scale))
    scene = bpy.context.scene
    prev_fmt = scene.render.image_settings.file_format
    prev_q = scene.render.image_settings.quality
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = quality
    img.save_render(dst_path, scene=scene)
    scene.render.image_settings.file_format = prev_fmt
    scene.render.image_settings.quality = prev_q
    bpy.data.images.remove(img)
    print(f"[WEB ASSET] {os.path.basename(dst_path)} ({os.path.getsize(dst_path)/1024:.1f} KB)")
    return True


def _export_collection_glb(col, filepath: str):
    """僅選取指定 Collection 內所有物件並匯出 Draco 14/10/12 + WebP 高畫質壓縮 GLB。"""
    bpy.ops.object.select_all(action="DESELECT")
    objs = _collect_all_objects(col)
    for obj in objs:
        obj.hide_viewport = False
        obj.hide_render = False
        obj.select_set(True)
    if objs:
        bpy.context.view_layer.objects.active = objs[0]

    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=85,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_lights=False,
        export_cameras=False,
    )
    size_mb = os.path.getsize(filepath) / (1024.0 * 1024.0)
    mesh_objs = [o for o in objs if o.type == "MESH"]
    uniq_meshes = {o.data for o in mesh_objs}
    uniq_tris = sum(sum(max(1, len(p.vertices) - 2) for p in m.polygons) for m in uniq_meshes)
    inst_tris = sum(sum(max(1, len(p.vertices) - 2) for p in o.data.polygons) for o in mesh_objs)
    print(f"[GLB v2] {os.path.basename(filepath)}: {size_mb:.2f} MB | 物件={len(objs)} | 獨立網格={len(uniq_meshes)} | 獨立三角面={uniq_tris:,} | 實例總面={inst_tris:,}")
    return size_mb


def _write_manifest(rooms, colliders, bounds, out_path: str, has_sky_webp: bool, has_water_webp: bool):
    atr_min_x, atr_min_z = bp_to_gl_xz(47.015, 12.725)
    atr_max_x, atr_max_z = bp_to_gl_xz(58.712, 38.005)
    spawn_room = next((r for r in rooms if r["id"] == "2C_BAR_LOUNGE"), rooms[0])

    manifest = {
        "schemaVersion": "2.0.0",
        "meta": {
            "building": "北歐智慧科技園區 B 棟",
            "address": "示範科技園區創新大道 100 號 5 樓",
            "floorLabel": "5F（分區 2A～2H）",
            "floorElevationY": FLOOR_ELEVATION_M,
            "eyeHeight": EYE_HEIGHT_M,
            "floorHeight": FLOOR_HEIGHT_M,
            "widthMeters": 104.01,
            "depthMeters": 41.44,
            "edition": "v2 4K ArchViz（光追 Lightmap + 2K/4K PBR + 真實植栽）",
        },
        "models": {
            "interior": "./models/office_5f.glb",
            "exterior": "./models/campus_exterior.glb",
        },
        "skyHdri": "./textures/sky_nordic_4k_hdri.png",
        "waterNormal": "./textures/water_normal_tile.png",
        "waterNode": "Campus_Water",
        "lightmaps": [
            {"url": "./models/lightmap_floor_ceil.webp", "targets": ["B5F_FloorSlab"], "intensity": 1.05},
            {"url": "./models/lightmap_walls.webp", "targets": ["B5F_Walls_SolidAndFrames", "B5F_StructuralColumns"], "intensity": 1.05},
        ],
        "gallery4k": [
            {"id": "kf_01", "title": "晨曦北歐示範園區全景鳥瞰", "subtitle": "A/B/C 棟・園區運動館 會館・生態水池與創新大道", "url": "./gallery/kf_01_campus_golden_aerial.webp", "targetMode": "campus", "targetRoomId": None, "targetPresetId": "campus_overview"},
            {"id": "kf_02", "title": "B 棟創新大道正立面與鑽石玻璃中庭", "subtitle": "1F 灰鋁格柵雨庇・藍字銀白大圓柱・12F 鑽石帷幕", "url": "./gallery/kf_02_b_building_facade_atrium.webp", "targetMode": "campus", "targetRoomId": None, "targetPresetId": "building_b_facade"},
            {"id": "kf_03", "title": "5F 2C 北歐迎賓交誼吧台大廳", "subtitle": "NORDIC 格柵牆・暖燈展示櫃・珊瑚紅單椅・鼠尾草沙發", "url": "./gallery/kf_03_5f_2c_nordic_lounge.webp", "targetMode": "walk", "targetRoomId": "2C_BAR_LOUNGE", "targetPresetId": None},
            {"id": "kf_04", "title": "5F 2E 軟體研發區與 120cm 玻璃磚半開放會議室", "subtitle": "明管 RC 井字大樑・29 座背西曬工位・霧面玻璃磚屏風", "url": "./gallery/kf_04_5f_2e_sw_glassblock.webp", "targetMode": "walk", "targetRoomId": "2E_SW_OPEN", "targetPresetId": None},
            {"id": "kf_05", "title": "5F 2D 45° 斜排蜂巢業務協作區與玻璃會議室", "subtitle": "7 島 23 座蜂巢工位・靜音倉・落地防撞腰帶玻璃會議室", "url": "./gallery/kf_05_5f_2d_sales_boardroom.webp", "targetMode": "walk", "targetRoomId": "2D_SALES_OPEN", "targetPresetId": None},
            {"id": "kf_06", "title": "5F 2G 智慧小產線與無線硬體測試基地", "subtitle": "26 座 ESD 產線工作台・懸吊鍍鋅線槽・Wi-Fi 7 實測", "url": "./gallery/kf_06_5f_2f_lab_2g_line.webp", "targetMode": "walk", "targetRoomId": "2G_PROD_LINE", "targetPresetId": None},
        ],
        "cutawayNodes": ["B_UpperFloors", "B_Roof"],
        "highlightNode": "B_5F_Highlight",
        "bounds": bounds,
        "atriumBounds": {"minX": atr_min_x, "maxX": atr_max_x, "minZ": atr_min_z, "maxZ": atr_max_z},
        "defaultSpawn": {
            "pos": spawn_room["spawn"],
            "yaw": spawn_room["yaw"],
            "pitch": -0.04,
            "roomId": spawn_room["id"],
        },
        "aerialPresets": [
            {"id": "campus_overview", "name": "園區全景鳥瞰", "pos": [-115.0, 112.0, 178.0], "target": [-18.0, 18.0, 0.0]},
            {"id": "building_b_facade", "name": "B 棟創新大道正立面", "pos": [-22.0, 18.0, 88.0], "target": [0.0, 22.0, 0.0]},
            {"id": "pond_clubhouse", "name": "中央生態水池與會館", "pos": [-112.0, 44.0, 115.0], "target": [-62.0, 12.0, 4.0]},
            {"id": "dollhouse_5f", "name": "5F 掀頂剖面總覽", "pos": [-12.0, 92.0, 68.0], "target": [-4.0, 19.2, 1.0]},
        ],
        "zones": [
            {"id": "core", "label": "公共核心與梯廳", "color": "#8E9399"},
            {"id": "2C", "label": "2C 迎賓・展示・交誼吧台", "color": "#8FA693"},
            {"id": "2D", "label": "2D 業務・總管・財務與主管", "color": "#7E93A6"},
            {"id": "2E", "label": "2E S/W 軟體研發與實驗室", "color": "#C9A97E"},
            {"id": "2F", "label": "2F PM・資材・H/W 與隔離室", "color": "#B39372"},
            {"id": "2GH", "label": "2G/2H 小產線與倉儲機房", "color": "#738B8E"},
            {"id": "2AB", "label": "2A/2B 未來擴充預留開放空間", "color": "#C4BDB1"},
        ],
        "rooms": rooms,
        "colliders": colliders,
    }

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print(f"[MANIFEST v2] 已寫入 {out_path}（52 空間、{len(colliders)} 碰撞箱、2 張光追 Lightmap、6 張 4K 實景圖索引）")


def _point_cam(cam_obj, pos, target, lens_mm: float = 22.0):
    cam_obj.location = Vector(pos)
    cam_obj.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    cam_obj.data.lens = lens_mm
    cam_obj.data.clip_start = 0.1
    cam_obj.data.clip_end = 2500.0


def _render_six_4k_archviz_stills(scene):
    """以 RTX 3070 Cycles OptiX 渲染 6 張真正 4K（3840×2160）建築攝影級實景圖＋同步存 WebP 供網頁 4K 圖庫使用！"""
    os.makedirs(KEYFRAMES_DIR, exist_ok=True)
    gallery_dir = os.path.join(OUT_DIR, "gallery4k")
    os.makedirs(gallery_dir, exist_ok=True)

    _configure_cycles_optix(scene, samples=64)
    scene.cycles.adaptive_threshold = 0.022
    scene.render.resolution_x = 3840
    scene.render.resolution_y = 2160
    scene.render.resolution_percentage = 100
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.view_transform = "Filmic"

    cam_data = bpy.data.cameras.new("ArchViz4KCam")
    cam_obj = bpy.data.objects.new("ArchViz4KCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    _set_hierarchy_visible("B_LowerFloors", True)
    _set_hierarchy_visible("B_UpperFloors", True)
    _set_hierarchy_visible("B_Roof", True)

    shots = [
        # (filename_stem, pos, target, lens, exposure, show_hl, use_hdri, hdri_str)
        ("kf_01_campus_golden_aerial", (-134.0, -172.0, 78.0), (-16.0, 2.0, 20.0), 28.0, -0.35, True, True, 1.35),
        ("kf_02_b_building_facade_atrium", (-13.5, -35.5, 3.8), (0.5, -14.0, 20.5), 18.0, -0.30, False, True, 1.35),
        ("kf_03_5f_2c_nordic_lounge", bp_to_bl(35.1, 35.6, 1.56), bp_to_bl(38.2, 26.2, 1.42), 20.0, 0.15, False, True, 1.25),
        ("kf_04_5f_2e_sw_glassblock", bp_to_bl(7.6, 6.4, 1.72), bp_to_bl(14.4, 14.8, 1.25), 20.0, 0.15, False, True, 1.15),
        ("kf_05_5f_2d_sales_boardroom", bp_to_bl(9.6, 34.8, 1.85), bp_to_bl(23.2, 26.2, 1.25), 20.0, 0.15, False, True, 1.15),
        ("kf_06_5f_2f_lab_2g_line", bp_to_bl(76.2, 12.0, 1.78), bp_to_bl(70.0, 4.2, 1.32), 20.0, 0.08, False, True, 1.15),
    ]

    for idx, (stem, pos, target, lens, exp, show_hl, use_hdri, hstr) in enumerate(shots, 1):
        _set_hierarchy_visible("B_5F_Highlight", show_hl)
        _setup_world_sky(scene, use_hdri=use_hdri, hdri_strength=hstr)
        scene.view_settings.exposure = exp
        _point_cam(cam_obj, pos, target, lens_mm=lens)

        # 輸出無損真 4K PNG 至 promo/keyframes/
        png_path = os.path.join(KEYFRAMES_DIR, f"{stem}.png")
        scene.render.image_settings.file_format = "PNG"
        scene.render.filepath = png_path
        t_s = time.time()
        bpy.ops.render.render(write_still=True)

        # 同步轉存高畫質 4K WebP 至 blender/output/gallery4k/（供網頁「4K 實景圖庫」載入，每張僅 ~250-550 KB！）
        webp_path = os.path.join(gallery_dir, f"{stem}.webp")
        tmp_img = bpy.data.images.load(png_path, check_existing=False)
        scene.render.image_settings.file_format = "WEBP"
        scene.render.image_settings.quality = 86
        tmp_img.save_render(webp_path, scene=scene)
        bpy.data.images.remove(tmp_img)
        print(f"[4K {idx}/6] {stem}.png ({os.path.getsize(png_path)/(1024*1024):.2f} MB) + .webp ({os.path.getsize(webp_path)/1024:.0f} KB) | {time.time() - t_s:.1f}s")


def main():
    t0 = time.time()
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(LM_DIR, exist_ok=True)
    os.makedirs(KEYFRAMES_DIR, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene

    print("=== [1/6] 建立 v2 4K ArchViz PBR 材質庫（整合 assets_4k/） ===")
    mats = create_nordic_materials()

    print("=== [2/6] 建置 v2 高模 B 棟 5F 室內場景（Office_5F） ===")
    col_office, rooms, colliders, bounds = build_office_5f(BLUEPRINT_JSON, mats)

    print("=== [3/6] 建置 v2 寫實北歐示範園區戶外場景（Campus_Exterior + Campus_Water） ===")
    col_campus = build_campus_exterior(CAMPUS_SPEC_JSON, BLUEPRINT_JSON, mats)

    print("=== [4/6] 展開 UVMap_Lightmap（UV2）並以 RTX 3070 Cycles OptiX 烘焙 2 張 2K GI+AO 光追貼圖 ===")
    obj_floor = bpy.data.objects.get("B5F_FloorSlab")
    obj_walls = bpy.data.objects.get("B5F_Walls_SolidAndFrames")
    obj_cols = bpy.data.objects.get("B5F_StructuralColumns")
    _unwrap_uv2_lightmap([obj_floor, obj_walls, obj_cols])

    _configure_cycles_optix(scene, samples=48)
    _setup_world_sky(scene, use_hdri=True, hdri_strength=1.20)
    light_rig = _create_temp_lighting_rig()
    _set_hierarchy_visible("B_5F_Highlight", False)
    _bake_single_lightmap([obj_floor], "LM_Floor_2K", os.path.join(OUT_DIR, "lightmap_floor_ceil.webp"), size=2048)
    _bake_single_lightmap([obj_walls, obj_cols], "LM_Walls_2K", os.path.join(OUT_DIR, "lightmap_walls.webp"), size=2048)

    # 先移除暫時燈光後再存檔 .blend 與匯出純淨無額外點光的 GLB！
    _remove_temp_lights(light_rig)
    _set_hierarchy_visible("B_5F_Highlight", True)

    print("=== [5/6] 存檔 .blend、匯出 Draco+WebP 雙 GLB、環境 WebP 與 v2 scene_manifest.json ===")
    try:
        bpy.ops.file.pack_all()
    except Exception as e:
        print(f"[WARN] pack_all: {e}")

    blend_path = os.path.join(OUT_DIR, "nordic_campus_office_campus.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"[BLEND v2] {blend_path} ({os.path.getsize(blend_path)/(1024*1024):.2f} MB)")

    glb_office = os.path.join(OUT_DIR, "office_5f.glb")
    glb_campus = os.path.join(OUT_DIR, "campus_exterior.glb")
    mb_off = _export_collection_glb(col_office, glb_office)
    mb_cam = _export_collection_glb(col_campus, glb_campus)
    print(f"[GLB v2 TOTAL] 雙檔合計 {mb_off + mb_cam:.2f} MB（目標 office 4-16 MB / campus 2-10 MB，單檔 < 25 MiB）")

    has_sky = _convert_asset_to_webp("sky_nordic_4k_hdri.png", os.path.join(OUT_DIR, "sky_nordic_4k_hdri.webp"), max_w=4096, quality=85)
    has_water = _convert_asset_to_webp("water_normal_tile.png", os.path.join(OUT_DIR, "water_normal_tile.webp"), max_w=1024, quality=88)

    manifest_path = os.path.join(OUT_DIR, "scene_manifest.json")
    _write_manifest(rooms, colliders, bounds, manifest_path, has_sky, has_water)

    print("=== [6/6] 啟動 RTX 3070 Cycles OptiX 渲染 6 張真 4K（3840×2160）建築攝影級實景圖 ===")
    light_rig = _create_temp_lighting_rig()
    _render_six_4k_archviz_stills(scene)
    _remove_temp_lights(light_rig)

    print(f"=== v2 全流程 100% 完稿！總耗時 {time.time() - t0:.2f} 秒 ===")


if __name__ == "__main__":
    main()
