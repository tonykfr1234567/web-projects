# -*- coding: utf-8 -*-
"""
NordicTech北歐示範園區官方電視宣傳片（16:9 橫式）6 張 1920×1080 電影感關鍵影格渲染腳本
------------------------------------------------------------------------------
- 唯讀載入已完稿的 `blender/output/nordic_campus_office_campus.blend`（絕不修改或覆寫原檔／GLB）
- 使用 RTX 3070 Cycles OptiX + AgX 電影級色彩管理 + OpenImageDenoise
- 輸出 6 張 1920×1080 參考關鍵影格至 `promo/keyframes/` 供 Google Flow 高畫質生成嚴格對齊真實建築：
  1. kf_01_campus_golden_aerial.png
  2. kf_02_b_building_facade_atrium.png
  3. kf_03_5f_2c_nordic_lounge.png
  4. kf_04_5f_2e_sw_glassblock.png
  5. kf_05_5f_2d_sales_boardroom.png
  6. kf_06_5f_2f_lab_2g_line.png
"""

import os
import sys
import math
import time
import bpy
from mathutils import Vector

BLEND_PATH = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\blender\output\nordic_campus_office_campus.blend"
OUT_DIR = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\promo\keyframes"

# 平面圖 (x_m, y_m) 轉 Blender 世界座標（與 build_office_5f.py 100% 一致）
BP_CX = 52.005
BP_CY = 20.720
Z5F = 19.20


def bp(x_m: float, y_m: float, dz: float = 1.65):
    return (x_m - BP_CX, BP_CY - y_m, Z5F + dz)


def _setup_optix(scene, samples: int = 88):
    scene.render.engine = "CYCLES"
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.018
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 8
    scene.cycles.diffuse_bounces = 4
    scene.cycles.glossy_bounces = 4
    scene.cycles.transmission_bounces = 6
    scene.cycles.transparent_max_bounces = 8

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
                print(f"[CYCLES] 啟用 GPU 光追：{backend}")
                break
        except Exception:
            pass

    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        scene.view_settings.view_transform = "Filmic"


def _set_sky(scene, elevation_deg: float, rotation_deg: float, strength: float = 0.55, dust: float = 0.9):
    world = scene.world or bpy.data.worlds.new("PromoSky")
    scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    sky = nt.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "NISHITA"
    sky.sun_disc = True
    sky.sun_elevation = math.radians(elevation_deg)
    sky.sun_rotation = math.radians(rotation_deg)
    sky.air_density = 1.15
    sky.dust_density = dust
    bg.inputs["Strength"].default_value = strength
    nt.links.new(sky.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def _set_vis(name: str, visible: bool):
    obj = bpy.data.objects.get(name)
    if obj is None:
        return
    obj.hide_render = not visible
    obj.hide_viewport = not visible
    for ch in obj.children_recursive:
        ch.hide_render = not visible
        ch.hide_viewport = not visible


def _point_cam(cam_obj, pos, target, lens_mm: float = 24.0):
    cam_obj.location = Vector(pos)
    cam_obj.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    cam_obj.data.lens = lens_mm
    cam_obj.data.clip_start = 0.1
    cam_obj.data.clip_end = 2500.0


def _clear_temp_lights(temp_objs):
    for o in temp_objs:
        try:
            data = o.data
            bpy.data.objects.remove(o, do_unlink=True)
            bpy.data.lights.remove(data, do_unlink=True)
        except Exception:
            pass
    temp_objs.clear()


def _add_area_light(temp_objs, name, loc, energy, sx, sy, color=(1.0, 0.92, 0.80), rot_x=0.0, rot_y=0.0):
    ldata = bpy.data.lights.new(name, type="AREA")
    ldata.energy = energy
    ldata.color = color
    ldata.shape = "RECTANGLE"
    ldata.size = sx
    ldata.size_y = sy
    lobj = bpy.data.objects.new(name, ldata)
    lobj.location = loc
    lobj.rotation_euler = (rot_x, rot_y, 0.0)
    bpy.context.scene.collection.objects.link(lobj)
    temp_objs.append(lobj)
    return lobj


def main():
    t0 = time.time()
    os.makedirs(OUT_DIR, exist_ok=True)
    bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)
    scene = bpy.context.scene
    _setup_optix(scene, samples=84)

    cam_data = bpy.data.cameras.new("PromoCam")
    cam_obj = bpy.data.objects.new("PromoCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    _set_vis("B_LowerFloors", True)
    _set_vis("B_UpperFloors", True)
    _set_vis("B_Roof", True)
    temp_lights = []

    only_set = None
    if "--only" in sys.argv:
        idx = sys.argv.index("--only")
        if idx + 1 < len(sys.argv):
            only_set = {int(x) for x in sys.argv[idx + 1].split(",") if x.strip()}

    def want(n: int) -> bool:
        return only_set is None or n in only_set

    # ------------------------------------------------------------------------
    # 1. kf_01_campus_golden_aerial.png（晨曦金色陽光高空斜角鳥瞰示範園區大景）
    # ------------------------------------------------------------------------
    if want(1):
        _set_vis("B_5F_Highlight", True)
        _set_sky(scene, elevation_deg=17.5, rotation_deg=-58.0, strength=0.60, dust=1.35)
        scene.view_settings.exposure = -1.45
        _point_cam(cam_obj, (-138.0, -178.0, 82.0), (-16.0, 2.0, 20.0), lens_mm=28.0)
        p1 = os.path.join(OUT_DIR, "kf_01_campus_golden_aerial.png")
        scene.render.filepath = p1
        bpy.ops.render.render(write_still=True)
        print(f"[KF 1/6] 完成：{p1}")

    # ------------------------------------------------------------------------
    # 2. kf_02_b_building_facade_atrium.png（B 棟創新大道正立面仰角大景，站於前庭廣場無樹木遮擋）
    # ------------------------------------------------------------------------
    if want(2):
        _set_vis("B_5F_Highlight", False)
        _set_sky(scene, elevation_deg=26.0, rotation_deg=-38.0, strength=0.58, dust=0.85)
        scene.view_settings.exposure = -1.55
        # 站於創新大道樹列內側的迎賓前庭廣場邊緣，完整無遮擋展現 1F 灰鋁雨庇、藍字銀白大圓柱、深炭灰石材廣場與 12 層鑽石中庭！
        _point_cam(cam_obj, (-19.5, -35.5, 4.2), (1.0, -15.0, 19.5), lens_mm=19.0)
        p2 = os.path.join(OUT_DIR, "kf_02_b_building_facade_atrium.png")
        scene.render.filepath = p2
        bpy.ops.render.render(write_still=True)
        print(f"[KF 2/6] 完成：{p2}")

    # ------------------------------------------------------------------------
    # 3. kf_03_5f_2c_nordic_lounge.png（5F 2C 迎賓交誼大廳黃金廣角：完全無遮擋完整 NORDIC 牆＋吧台＋U 型沙發）
    # ------------------------------------------------------------------------
    if want(3):
        _set_vis("B_5F_Highlight", False)
        _set_sky(scene, elevation_deg=24.0, rotation_deg=-35.0, strength=0.65, dust=0.8)
        _clear_temp_lights(temp_lights)
        _add_area_light(temp_lights, "L3_Bar", bp(38.0, 26.2, 2.85), 340.0, 4.2, 2.4)
        _add_area_light(temp_lights, "L3_Hero", bp(34.5, 25.0, 2.85), 340.0, 3.4, 2.4)
        _add_area_light(temp_lights, "L3_USofa", bp(38.5, 31.2, 2.85), 380.0, 4.8, 3.0)
        _add_area_light(temp_lights, "L3_Showroom", bp(31.0, 30.6, 2.85), 240.0, 2.8, 3.2)
        _add_area_light(temp_lights, "L3_South", bp(39.0, 37.0, 2.85), 280.0, 5.0, 2.8)
        scene.view_settings.exposure = -0.12
        # 避開 (34.2, 33.4) 盆栽與中央白柱！站位 (35.3, 32.0, 1.58m) 望向 (36.8, 24.4, 1.46m)：
        # 完整無遮擋呈現正向「NORDIC」立體橡木格柵牆、橡木格柵吧台中島、鼠尾草綠 U 型沙發、北歐圓球吊燈與左側玻璃展示廳！
        _point_cam(cam_obj, bp(35.1, 32.2, 1.56), bp(36.7, 24.4, 1.46), lens_mm=20.0)
        p3 = os.path.join(OUT_DIR, "kf_03_5f_2c_nordic_lounge.png")
        scene.render.filepath = p3
        bpy.ops.render.render(write_still=True)
        print(f"[KF 3/6] 完成：{p3}")

    # ------------------------------------------------------------------------
    # 4. kf_04_5f_2e_sw_glassblock.png（5F 2E 軟體研發區＋120cm 霧面玻璃磚半開放會議室＋明管裸頂）
    # ------------------------------------------------------------------------
    if want(4):
        _clear_temp_lights(temp_lights)
        _add_area_light(temp_lights, "L4_SW1", bp(6.5, 9.2, 3.15), 420.0, 5.5, 3.5)
        _add_area_light(temp_lights, "L4_SW2", bp(13.5, 9.5, 3.15), 450.0, 5.5, 3.5)
        _add_area_light(temp_lights, "L4_Semi", bp(14.2, 15.8, 3.15), 340.0, 4.0, 2.8)
        _add_area_light(temp_lights, "L4_Aisle", bp(10.5, 13.0, 3.15), 320.0, 4.5, 2.4)
        scene.view_settings.exposure = -0.10
        _point_cam(cam_obj, bp(7.6, 6.4, 1.72), bp(14.4, 14.8, 1.25), lens_mm=20.0)
        p4 = os.path.join(OUT_DIR, "kf_04_5f_2e_sw_glassblock.png")
        scene.render.filepath = p4
        bpy.ops.render.render(write_still=True)
        print(f"[KF 4/6] 完成：{p4}")

    # ------------------------------------------------------------------------
    # 5. kf_05_5f_2d_sales_boardroom.png（5F 2D 45° 斜排蜂巢業務協作區與玻璃會議室大景）
    # ------------------------------------------------------------------------
    if want(5):
        _clear_temp_lights(temp_lights)
        _add_area_light(temp_lights, "L5_SalesW", bp(13.5, 30.5, 3.15), 460.0, 6.0, 4.5)
        _add_area_light(temp_lights, "L5_SalesE", bp(22.5, 30.5, 3.15), 480.0, 6.0, 4.5)
        _add_area_light(temp_lights, "L5_Mtg", bp(24.5, 22.8, 3.05), 320.0, 5.0, 3.2)
        _add_area_light(temp_lights, "L5_GM", bp(25.5, 38.2, 3.05), 260.0, 4.0, 3.5)
        scene.view_settings.exposure = -0.10
        _point_cam(cam_obj, bp(9.6, 34.8, 1.85), bp(23.2, 26.2, 1.25), lens_mm=20.0)
        p5 = os.path.join(OUT_DIR, "kf_05_5f_2d_sales_boardroom.png")
        scene.render.filepath = p5
        bpy.ops.render.render(write_still=True)
        print(f"[KF 5/6] 完成：{p5}")

    # ------------------------------------------------------------------------
    # 6. kf_06_5f_2f_lab_2g_line.png（5F 2G 智慧小產線、懸吊線槽與硬體測試基地）
    # ------------------------------------------------------------------------
    if want(6):
        _clear_temp_lights(temp_lights)
        cool_white = (0.94, 0.97, 1.0)  # 4500K 乾淨科技實驗室白光
        _add_area_light(temp_lights, "L6_Line1", bp(71.5, 5.5, 3.15), 520.0, 6.5, 4.5, color=cool_white)
        _add_area_light(temp_lights, "L6_Line2", bp(73.5, 11.5, 3.15), 480.0, 6.5, 4.5, color=cool_white)
        _add_area_light(temp_lights, "L6_WH", bp(80.5, 7.5, 3.15), 340.0, 4.5, 5.0, color=cool_white)
        scene.view_settings.exposure = -0.12
        _point_cam(cam_obj, bp(76.2, 12.0, 1.78), bp(70.0, 4.2, 1.32), lens_mm=20.0)
        p6 = os.path.join(OUT_DIR, "kf_06_5f_2f_lab_2g_line.png")
        scene.render.filepath = p6
        bpy.ops.render.render(write_still=True)
        print(f"[KF 6/6] 完成：{p6}")

    print(f"=== 6 張 1920×1080 關鍵影格渲染完畢！總耗時 {time.time() - t0:.2f} 秒 ===")


if __name__ == "__main__":
    main()
