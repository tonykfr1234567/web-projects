# -*- coding: utf-8 -*-
"""
v6.5 全層 5F 家具「零穿牆、零吃柱」精準修正腳本（維持真實 1:1 比例與北歐自然白橡原木風）
========================================================================================
1. 根除 2E 北側 4 張工位 180° 裝反導致隔間牆切在電腦桌與椅子中間的問題：
   - 2E_SW_TopL_0 / 2E_SW_TopL_2：由 rz=-90° 轉正為 rz=+90°（桌背貼緊西側儲藏室牆 x=-45.74，留 7cm 餘裕），人坐東側面對中央走道
   - 2E_SW_TopR_1 / 2E_SW_TopR_3：由 rz=+90° 轉正為 rz=-90°（桌背貼緊東側 S/W Lab 牆 x=-41.54，留 7cm 餘裕），人坐西側面對中央走道
   - 兩排椅背之間形成 1.58m 寬敞淨走道，零穿牆、零擋柱！
2. 順手清零全公司其餘家具穿牆／吃柱處（盆栽、櫃體、會議桌、工作台、貨架與工位），
   並輸出實際位移 JSON（供同步微調任何受影響之同仁座位），最後重跑全層 309 件精確包圍盒稽核！
3. 以 RTX 3070 Cycles OptiX 重烘雙 2K 光照貼圖（約 19 秒）確保桌下陰影精準對齊新位置，存回 .blend 並匯出 office_5f.glb。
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

from build_all import (
    BLUEPRINT_JSON,
    OUT_DIR,
    _collect_all_objects,
    _configure_cycles_optix,
    _setup_world_sky,
    _create_temp_lighting_rig,
    _remove_temp_lights,
    _bake_single_lightmap,
    _export_collection_glb,
)

BP_CX = 52.005
BP_CY = 20.720
BLEND_PATH = os.path.join(OUT_DIR, "nordic_campus_office_campus.blend")
OUT_OFFICE_GLB = os.path.join(OUT_DIR, "office_5f.glb")
WEB_MODELS_DIR = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\web\public\models"
PRE_DESKFIX_BAK = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\blender\exports\office_5f.pre_deskfix.bak.glb"
DELTA_OUT = os.path.join(OUT_DIR, "v65_furniture_fixes.json")


def build_real_walls(bp):
    real_walls = []
    for k in ("interior_solid_walls", "unit_boundary_walls", "core_rc_walls", "glass_partitions"):
        for w in bp["walls"].get(k, []):
            x1, y1 = w["start_m"]
            x2, y2 = w["end_m"]
            thk = max(0.06, w.get("thickness_m", 0.10)) * 0.5
            gx1, gz1 = x1 - BP_CX, y1 - BP_CY
            gx2, gz2 = x2 - BP_CX, y2 - BP_CY
            if abs(gx1 - gx2) < 0.15 or abs(gz1 - gz2) < 0.15:
                real_walls.append((k, min(gx1, gx2) - thk, max(gx1, gx2) + thk, min(gz1, gz2) - thk, max(gz1, gz2) + thk))
    for ci in bp["structural_grid"]["columns"]:
        cx, cy = ci["center_m"]
        sx, sy = ci["size_m"]
        gx, gz = cx - BP_CX, cy - BP_CY
        real_walls.append(("column", gx - sx * 0.5, gx + sx * 0.5, gz - sy * 0.5, gz + sy * 0.5))
    return real_walls


def audit_furniture(bp):
    bpy.context.view_layer.update()
    real_walls = build_real_walls(bp)
    col_furn = bpy.data.collections.get("Office_5F_Furniture")
    skip_kw = ("Core_Elev_", "Curtain", "WallArt", "HeroWall", "LogoWall", "ArtFeature", "_TV", "_WB", "Rug")
    # 2E_SWLab_W_0..2 的 Z 座標由 fix-office-desks-and-materials.py 覆寫，此處同步在 .blend 修正以利一致檢查
    hits = []
    for o in sorted(col_furn.objects, key=lambda x: x.name):
        nm = o.name
        if any(k in nm for k in skip_kw) or nm.startswith("2D_Sales_"):
            continue
        pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
        fx0, fx1 = min(p.x for p in pts), max(p.x for p in pts)
        fz0, fz1 = min(-p.y for p in pts), max(-p.y for p in pts)
        for k, wx0, wx1, wz0, wz1 in real_walls:
            ox = min(fx1, wx1) - max(fx0, wx0)
            oz = min(fz1, wz1) - max(fz0, wz0)
            if ox > 0.05 and oz > 0.05:
                cut_x = (fx0 < wx0 - 0.06 and fx1 > wx1 + 0.06)
                cut_z = (fz0 < wz0 - 0.06 and fz1 > wz1 + 0.06)
                if min(ox, oz) > 0.14 or cut_x or cut_z:
                    tag = "CUT_THRU" if (cut_x or cut_z) else "OVERLAP"
                    hits.append((tag, nm, k, round(ox, 2), round(oz, 2),
                                 [round(fx0, 2), round(fx1, 2), round(fz0, 2), round(fz1, 2)],
                                 [round(wx0, 2), round(wx1, 2), round(wz0, 2), round(wz1, 2)]))
    return hits


def main():
    t0 = time.time()
    print(f"[v6.5 FIX] 開啟 1:1 源檔：{BLEND_PATH}")
    bpy.ops.wm.open_mainfile(filepath=BLEND_PATH)
    bp = json.loads(Path(BLUEPRINT_JSON).read_text(encoding="utf-8"))

    changes = {}

    def set_gl(name, gx=None, gz=None, rz_deg=None, sx=None, sy=None):
        o = bpy.data.objects.get(name)
        if not o:
            print(f"[WARN] 找不到物件：{name}")
            return
        old_gx, old_gz = o.location.x, -o.location.y
        old_rz = math.degrees(o.rotation_euler.z)
        if gx is not None:
            o.location.x = gx
        if gz is not None:
            o.location.y = -gz
        if rz_deg is not None:
            o.rotation_euler.z = math.radians(rz_deg)
        if sx is not None:
            o.scale.x = sx
        if sy is not None:
            o.scale.y = sy
        new_gx, new_gz = o.location.x, -o.location.y
        changes[name] = {
            "old_gl": [round(old_gx, 4), round(old_gz, 4)],
            "new_gl": [round(new_gx, 4), round(new_gz, 4)],
            "dx": round(new_gx - old_gx, 4),
            "dz": round(new_gz - old_gz, 4),
            "old_rz": round(old_rz, 1),
            "new_rz": round(math.degrees(o.rotation_euler.z), 1),
        }

    # =========================================================================
    # 1. 【主角修復】2E 北側 4 張 180° 裝反穿牆工位（轉正貼牆、中央留出 1.58m 寬敞走道！）
    #    - 西牆 x=-45.792 ([-45.84..-45.74])，東牆 x=-41.493 ([-41.54..-41.45])
    #    - WS2_160x70 桌背 local +Y=+0.35m，椅背 local -Y=-0.892m
    # =========================================================================
    set_gl("2E_SW_TopL_0", gx=-45.32, gz=-16.71, rz_deg=90.0)   # x=[-45.67..-44.43], 距西牆 7cm
    set_gl("2E_SW_TopL_2", gx=-45.32, gz=-15.07, rz_deg=90.0)   # x=[-45.67..-44.43], 距西牆 7cm
    set_gl("2E_SW_TopR_1", gx=-41.96, gz=-16.71, rz_deg=-90.0)  # x=[-42.85..-41.61], 距東牆 7cm
    set_gl("2E_SW_TopR_3", gx=-41.96, gz=-15.07, rz_deg=-90.0)  # x=[-42.85..-41.61], 距東牆 7cm

    # =========================================================================
    # 2. 【全層其餘穿牆／吃柱家具一併清零】
    # =========================================================================
    # 2a. 兩盆穿牆盆栽
    set_gl("Nordic_Plant_1", gx=-7.70, gz=3.40)     # 遠離 2C 北側核心牆 z=2.66 與 x=-8.46
    set_gl("Nordic_Plant_10", gx=-24.90, gz=-4.52)  # 移出 2F 實牆 x=-25.81，放回室內走道邊

    # 2b. 2D 儲藏室貨架（微往東避開西牆 x=-40.54）
    set_gl("2D_SalesStor_R1", gx=-39.68)

    # 2c. 2G 東南產線南排（微往北避開分戶短牆 z=-4.23）
    for nm in ("2G_Prod_SE_S_0", "2G_Prod_SE_S_1", "2G_Prod_SE_S_2"):
        set_gl(nm, gz=-4.72)

    # 2d. 2C 臨中庭 6 座卡座（整排微往北 0.65m 避開南側結構柱 z=17.11）
    for i in range(6):
        nm = f"2C_AtriumBooth_{i}"
        o = bpy.data.objects.get(nm)
        if o:
            set_gl(nm, gz=(-o.location.y) - 0.65)

    # 2e. 2C 吧台前 3 組雙人咖啡桌（微往北避開結構柱 z=8.11）
    for i in range(3):
        set_gl(f"2C_Bistro_{i}", gz=7.65)

    # 2f. 2C 團購茶水櫃（微往南移出結構柱 z=0.51，留足走道）
    set_gl("2C_GroupBuy_Counter", gz=0.92)

    # 2g. 2D 管理部 Admin_1/2 與財務部 Fin_0/1（微往北 0.42m 避開南側柱子 z=17.11；同步回報 Fin_1 給蘇靖雯座位！）
    set_gl("2D_Admin_1", gz=16.16)
    set_gl("2D_Admin_2", gz=16.16)
    set_gl("2D_Fin_0", gz=16.16)
    set_gl("2D_Fin_1", gz=16.16)

    # 2h. 2E SW 下排 Bot_20（避開西柱 x=-49.14）與 Bot_25（避開中柱 x=-40.54）
    set_gl("2E_SW_Bot_20", gz=-7.22)  # 略往南 1.05m? 不行，往北到 z=-7.22 恐擋過道，改將 Bot_20..24 略向東收緊 0.12m 並把 Bot_20 移至 -48.18
    # 精算：原 Bot_20..24 = -48.755, -47.055, -45.355, -43.655, -41.955（間距 1.70m，桌寬 1.60m -> 實為 rz=-90°，東西深 1.242m！）
    # 等一下！Bot_20 的 bbox x=[-49.65..-48.41]（chair 在西 -0.892，desk 在東 +0.350）！所以移至 gx=-48.18 即可完全避開柱子 x=-49.14！
    set_gl("2E_SW_Bot_20", gx=-48.20, gz=-8.27)
    set_gl("2E_SW_Bot_21", gx=-46.70, gz=-8.27)
    set_gl("2E_SW_Bot_22", gx=-45.20, gz=-8.27)
    set_gl("2E_SW_Bot_23", gx=-43.70, gz=-8.27)
    set_gl("2E_SW_Bot_24", gx=-42.20, gz=-8.27)
    # Bot_25 原本 x=[-40.75..-39.51] 擦到柱子 x=-40.54 僅 20cm -> 往東 0.28m 至 -39.58（仍不撞 Bot_26 的 -38.155！）
    set_gl("2E_SW_Bot_25", gx=-39.58, gz=-8.27)

    # 2i. 2E S/W Lab 西排工作台（避開西北柱 x=-40.54, z=[-18.59..-17.60]）：移至 x=-40.12（距柱 8cm）
    for nm in ("2E_SWLab_W_0", "2E_SWLab_W_1", "2E_SWLab_W_2"):
        set_gl(nm, gx=-40.12)
    set_gl("2E_SWLab_W_0", gz=-18.87)
    set_gl("2E_SWLab_W_1", gz=-17.17)
    set_gl("2E_SWLab_W_2", gz=-15.47)

    # 2j. 2F H/W Lab 西排工作台（避開柱 x=-31.54, z=[-18.59..-17.60]）：微往東移至 x=-31.12（距東排 -28.955 仍留 1.45m 寬敞操作走道！）
    for i in range(5):
        set_gl(f"2F_HWLab_W_{i}", gx=-31.12)

    # 2k. 2F 會議室長桌（避開柱 x=-22.94）：往東 0.18m
    set_gl("2F_Meeting_Table", gx=-21.77)

    # 2l. 2F PM West 0（避開柱 x=-22.94, z=[-9.09..-8.10]）：3 張直排略往南移 0.90m? 檢查 z：原本 -8.12, -6.32, -4.52，將 PM_West_0 移至 -7.02 或往東至 -22.02？
    # 檢查 x=-23.655 -> 柱 x=[-23.94..-22.94], z=[-9.09..-8.10]；PM_West_0 bbox z=[-8.92..-6.85] -> 往南僅需 0.85m 會撞 West_1(-6.32)
    # 改把 PM_West_0 略往東至 gx=-22.02？不行會進 2F 走道 (-21.8)；改把 PM_West_0..2 縮小間距並往南起排：z=-6.95, -5.25, -3.55（仍北於走廊牆 z=-2.97）
    set_gl("2F_PM_West_0", gx=-23.655, gz=-7.00)
    set_gl("2F_PM_West_1", gx=-23.655, gz=-5.25)
    set_gl("2F_PM_West_2", gx=-23.655, gz=-3.80)

    # 2m. 2F RF Shielding Chamber（原本 x=[-32.12..-28.93] 擦到柱 x=-31.54, z=-8.10）：微往南移 0.56m 且微縮 sy=0.78 確保不擋南門 #9 (z=-2.97)
    set_gl("2F_RF_ShieldingChamber", gx=-30.525, gz=-5.88, sy=0.78)

    # 2n. 2G MIS ExtRack（避開柱 x=[15.66..16.66], z=[-9.09..-8.10]）：往東 0.46m 至 gx=17.05
    set_gl("2G_MIS_ExtRack", gx=17.05)

    # 2o. 2H A 倉 R_2 排貨架（避開柱 x=[42.26..43.26], z=[-18.59..-17.60]）：整排 4 座往西移至 gx=41.84（西走道 1.65m、東走道 3.05m！）
    for j in range(4):
        set_gl(f"2H_WHA_R_2_{j}", gx=41.84)

    # =========================================================================
    # 3. 立即重跑全層 309 件精確包圍盒稽核！
    # =========================================================================
    rem_hits = audit_furniture(bp)
    print(f"[v6.5 AUDIT] 修正後剩餘深層穿牆／吃柱數：{len(rem_hits)}")
    for h in rem_hits:
        print("  REMAIN:", h)

    Path(DELTA_OUT).write_text(json.dumps(changes, ensure_ascii=False, indent=2), encoding="utf-8")

    # =========================================================================
    # 4. 重烘 1:1 雙 2K Cycles OptiX 光照貼圖（桌下接觸陰影精準對齊新位置！）
    # =========================================================================
    floor_obj = bpy.data.objects.get("B5F_FloorSlab")
    walls_obj = bpy.data.objects.get("B5F_Walls_SolidAndFrames")
    cols_obj = bpy.data.objects.get("B5F_StructuralColumns")
    col_office = bpy.data.collections.get("Office_5F")
    col_campus = bpy.data.collections.get("Campus_Exterior")

    scene = bpy.context.scene
    _configure_cycles_optix(scene, samples=48)
    _setup_world_sky(scene, use_hdri=True, hdri_strength=1.15)
    bake_rig = _create_temp_lighting_rig()
    hidden_restore = []
    if col_campus:
        for o in _collect_all_objects(col_campus):
            if o is not None and not o.hide_render:
                o.hide_render = True
                hidden_restore.append(o)

    lm_floor_out = os.path.join(OUT_DIR, "lightmap_floor_ceil.webp")
    lm_walls_out = os.path.join(OUT_DIR, "lightmap_walls.webp")
    _bake_single_lightmap([floor_obj], "Lightmap_Floor_5F_v65", lm_floor_out, size=2048)
    _bake_single_lightmap([o for o in (walls_obj, cols_obj) if o], "Lightmap_Walls_5F_v65", lm_walls_out, size=2048)

    _remove_temp_lights(bake_rig)
    for o in hidden_restore:
        o.hide_render = False
    bpy.context.view_layer.update()

    # 存回 .blend 並匯出 office_5f.glb
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    _export_collection_glb(col_office, OUT_OFFICE_GLB)
    shutil.copy2(lm_floor_out, os.path.join(WEB_MODELS_DIR, "lightmap_floor_ceil.webp"))
    shutil.copy2(lm_walls_out, os.path.join(WEB_MODELS_DIR, "lightmap_walls.webp"))
    shutil.copy2(OUT_OFFICE_GLB, PRE_DESKFIX_BAK)
    print(f"[v6.5 FIX DONE] 共修正 {len(changes)} 件家具，總耗時 {time.time() - t0:.1f} 秒！")


if __name__ == "__main__":
    main()
