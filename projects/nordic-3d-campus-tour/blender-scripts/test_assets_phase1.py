# -*- coding: utf-8 -*-
"""階段一自檢腳本：驗證材質、程序貼圖、全套家具網格、Draco GLB 匯出與 Cycles GPU。"""
import os
import sys
import time
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from materials_nordic import create_nordic_materials, TEX_DIR
from furniture_nordic import NordicAssetLibrary

t0 = time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)

# 1. 建置材質與程序紋理
mats = create_nordic_materials(force_regen_textures=True)
tex_files = os.listdir(TEX_DIR)
tex_kb = sum(os.path.getsize(os.path.join(TEX_DIR, f)) for f in tex_files) / 1024.0
print(f"[OK] 建立 {len(mats)} 種北歐 PBR 材質，產生 {len(tex_files)} 張程序紋理（共 {tex_kb:.1f} KB）")

# 2. 測試所有家具資產實例化擺放
lib = NordicAssetLibrary(mats)
col = bpy.data.collections.new("AssetShowcase")
bpy.context.scene.collection.children.link(col)

samples = [
    ("WS_160x70", lib.get_workstation_mesh(1.60, 0.70, has_side_cab=True)),
    ("WS_150x70", lib.get_workstation_mesh(1.50, 0.70, screen_fabric="fabric_mist_blue")),
    ("WS_220x70", lib.get_workstation_mesh(2.20, 0.70, num_monitors=2)),
    ("WS_200x70", lib.get_workstation_mesh(2.00, 0.70)),
    ("WS_320x70", lib.get_workstation_mesh(3.20, 0.70)),
    ("WS_152x66", lib.get_workstation_mesh(1.52, 0.66, has_side_cab=True, side_cab_side="left")),
    ("ExecDesk", lib.get_executive_desk_mesh()),
    ("MeetingTbl", lib.get_meeting_table_mesh(3.20, 1.25, 4, True)),
    ("RoundTbl", lib.get_round_table_mesh(1.10, 4)),
    ("WallTV", lib.get_wall_tv_mesh()),
    ("Sofa", lib.get_sofa_mesh(3)),
    ("CoffeeTbl", lib.get_coffee_table_mesh()),
    ("GlassBrick", lib.get_glass_brick_screen_mesh(2.40, 1.20)),
    ("PhoneBooth", lib.get_phone_booth_mesh()),
    ("BarCounter", lib.get_bar_counter_mesh(3.00)),
    ("PantryUnit", lib.get_pantry_unit_mesh(3.20)),
    ("Fridge", lib.get_appliance_mesh("fridge")),
    ("WaterDisp", lib.get_appliance_mesh("water_dispenser")),
    ("Printer", lib.get_appliance_mesh("printer")),
    ("Reception", lib.get_reception_desk_mesh()),
    ("Pedestal", lib.get_showroom_pedestal_mesh()),
    ("NordicWall", lib.get_nordic_logo_wall_mesh()),
    ("SlatWB", lib.get_slat_whiteboard_mesh()),
    ("LabHW", lib.get_lab_workbench_mesh(1.80, 0.80, "hw")),
    ("LabSW", lib.get_lab_workbench_mesh(1.80, 0.80, "sw")),
    ("Shielding", lib.get_shielding_room_mesh()),
    ("ServerRack", lib.get_server_rack_mesh()),
    ("ProdBench", lib.get_production_bench_mesh()),
    ("CableTray", lib.get_overhead_cable_tray_mesh()),
    ("WarehouseRack", lib.get_warehouse_rack_mesh()),
    ("TempCab", lib.get_temp_cabinet_mesh()),
    ("PlantFiddle", lib.get_plant_mesh("fiddle")),
    ("PlantOlive", lib.get_plant_mesh("olive")),
    ("PendantGlobe", lib.get_pendant_globe_mesh()),
    ("LinearLight", lib.get_linear_light_mesh()),
    ("ElevatorDoor", lib.get_elevator_door_mesh()),
    ("StorageCab", lib.get_storage_cabinet_mesh()),
]

total_tris = 0
for idx, (nm, mesh) in enumerate(samples):
    x = (idx % 7) * 4.2
    y = (idx // 7) * 4.2
    lib.place(mesh, nm, (x, y, 0.0), 0.0, col)
    total_tris += sum(max(1, len(p.vertices) - 2) for p in mesh.polygons)

print(f"[OK] 成功建立 {len(samples)} 類北歐家具與設備資產，總三角面數（未實例前樣本總和）: {total_tris}")

# 3. 驗證 GLB Draco 匯出
out_glb = os.path.normpath(os.path.join(SCRIPT_DIR, "..", "output", "_phase1_test_assets.glb"))
bpy.ops.export_scene.gltf(
    filepath=out_glb,
    export_format="GLB",
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
    export_image_format="AUTO",
    export_texcoords=True,
    export_normals=True,
    export_materials="EXPORT",
    export_yup=True,
)
glb_kb = os.path.getsize(out_glb) / 1024.0
os.remove(out_glb)
print(f"[OK] glTF 2.0 + Draco 匯出成功！全套 37 類家具樣本含貼圖僅 {glb_kb:.1f} KB")

# 4. 檢查 Cycles GPU（OPTIX / CUDA）裝置
prefs = bpy.context.preferences.addons["cycles"].preferences
for backend in ("OPTIX", "CUDA"):
    try:
        prefs.compute_device_type = backend
        prefs.get_devices()
        devs = [(d.name, d.type) for d in prefs.devices if d.type == backend]
        print(f"[GPU] {backend} 裝置: {devs}")
    except Exception as e:
        print(f"[GPU] {backend} 不可用: {e}")

print(f"[DONE] 階段一驗證總耗時 {time.time() - t0:.2f} 秒")
