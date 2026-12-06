# -*- coding: utf-8 -*-
"""
v6.3 NordicTech B 棟 5F × 北歐示範園區「等比例放大 1.5× 旗艦寬敞版（桌椅維持 1:1 真實人體尺度）」重建腳本
========================================================================================================
永遠從 v6.2 原版 1:1 備份檔 `nordic_campus_office_campus.v62_1x_backup.blend` 讀取（可重複執行、零累乘偏移！）：
1. 【5F 建築等比例放大 1.50×（104.01×41.44m → 156.02×62.16m，層淨高 3.40m → 5.10m）】
   - B5F_FloorSlab：單一無縫北歐自然白橡寬板原木地坪（維持真實 23cm 寬板 UV，西翼走廊 3.44m 呈現 ~15 條自然橡木板！）
   - B5F_StructuralColumns：柱位 ×1.50、柱寬微調 ×1.15（不笨重）、滿高 5.10m，完整保留直紋白橡木包柱與實木底座
   - B5F_Walls_SolidAndFrames：全部室內牆／分戶牆／核心 RC 牆端點 ×1.50，保留 1:1 人體腰高 108.5cm 原木半牆護板＋暖燕麥礦物泥上半牆；
     核心走廊 RC 牆滿高 5.10m 天然直紋白橡木護牆板；外圍落地窗高 5.10m、窗格等距重排
   - B5F_Walls_GlassPartitions：透明落地玻璃隔間與中庭護欄端點 ×1.50，同步用新門洞精準挖孔，中庭護欄維持 1:1 安全高度 1.18m
   - B5F_Doors_NordicArch：全層 64 扇貼牆零擋路門組中心 ×1.50，旗艦舒適門寬（單開 1.12m、防火／端門 1.48m、雙開玻璃 3.10m、滑門 2.40m、2G/2H 防火雙開 3.20m）與修長門高（2.48~2.72m）＋無縫齊頂門楣
   - Rev4_GlassBrickScreen_2E_120cm：位置 ×1.50、維持 1:1 高度 1.20m、長度 ×1.38 優雅跨距
2. 【309 件 5F 家具：桌椅／沙發／機櫃維持 1:1 真實人體尺寸，採「聚落保距 × 貼牆對齊」擺放！】
   - 背靠背辦公桌排、2D 七座 45° 蜂巢業務島、2C U 型沙發組、吧台組、產線工作台與貨架各以「群組中心 ×1.50」，組內維持 1:1 緊密間距（零奇怪空隙！）
   - 電視牆、NORDIC 迎賓牆、白板、掛畫、落地窗紗簾（高度拉齊至天花）、8 扇電梯門與 6 座臨中庭卡座自動緊貼放大後的 1.50× 牆面（零懸空！）
   - 輸出 `blender/output/v63_furniture_deltas.json` 記錄每件家具在 Three.js (X, Z) 的精確位移，供 69 位同仁座位 100% 精準對齊椅子中心！
3. 【44 件吊燈／Wi-Fi 7 AP／產線線槽】
   - 水平位置 ×1.50（2G 產線線槽精準對齊 3 排產線中心），頂部貼齊放大後天花板（2C 木格柵 23.64m / 裸頂 24.30m），
     並「僅拉長上方吊桿／吊線」讓球形吊燈與分子吊燈維持正圓不變形、優雅垂掛於離地 ~3.05m 黃金視角！
4. 【Campus_Exterior（201 件）無縫放大 1.50×】
   - 建築／道路／水池主網格 (X, Y) ×1.50；B 棟 1F~4F 維持 0~19.0m（1F 人車門 1:1 寫實），5F 區間 (19.20..23.40] Z ×1.50，6F~12F 與屋頂平滑上移 +2.10m，零縫隙密合！
   - 1F 獨立景觀道具（喬木、車輛、接駁巴士、機車、長椅、路燈、咖啡座）位置 ×1.50、維持 1:1 真實尺寸！
5. 【同步重建 `scene_manifest.json` 碰撞箱、房間多邊形與鳥瞰鏡頭 ＋ RTX 3070 Cycles OptiX 雙 2K 光照貼圖重烘 ＋ 匯出雙 GLB】
"""

import json
import math
import os
import re
import shutil
import sys
import time
from collections import defaultdict
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from build_office_5f import (
    MeshBuilder,
    FLOOR_ELEVATION_M,
    CLEAR_HEIGHT_M as CLEAR_HEIGHT_1X,
    BP_CENTER_X,
    BP_CENTER_Y,
    _add_extruded_polygon_with_holes,
)
from rebuild_doors_v57 import (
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
from rebuild_office_v62_nordic_wood import (
    _build_v62_nordic_wood_materials,
)
from build_all import (
    BLUEPRINT_JSON,
    OUT_DIR,
    _collect_all_objects,
    _configure_cycles_optix,
    _setup_world_sky,
    _remove_temp_lights,
    _unwrap_uv2_lightmap,
    _bake_single_lightmap,
    _export_collection_glb,
)

# =============================================================================
# v6.3 旗艦等比例縮放常數（嚴格 1.50×）
# =============================================================================
S_XY = 1.50
S_Z_5F = 1.50
CLEAR_H = round(CLEAR_HEIGHT_1X * S_Z_5F, 3)    # 3.40 -> 5.10 m
INT_WALL_H = round(3.02 * S_Z_5F, 3)            # 3.02 -> 4.53 m
EYE_HEIGHT_V63 = 1.48                           # 自然寫實視角高度（仰望 4.44m 2C 木格柵天花超寬敞！）
FLOOR_HEIGHT_V63 = round(4.20 * S_Z_5F, 3)      # 4.20 -> 6.30 m
DZ_UPPER_SHIFT = round((23.40 - FLOOR_ELEVATION_M) * (S_Z_5F - 1.0), 4)  # +2.10 m

BACKUP_BLEND_PATH = os.path.join(OUT_DIR, "nordic_campus_office_campus.v62_1x_backup.blend")
BLEND_PATH = os.path.join(OUT_DIR, "nordic_campus_office_campus.blend")
OUT_OFFICE_GLB = os.path.join(OUT_DIR, "office_5f.glb")
OUT_CAMPUS_GLB = os.path.join(OUT_DIR, "campus_exterior.glb")
DELTAS_JSON = os.path.join(OUT_DIR, "v63_furniture_deltas.json")

WEB_MODELS_DIR = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\web\public\models"
MANIFEST_BACKUP = r"%USERPROFILE%\.gemini\antigravity\brain\<SESSION_ID>\scratch\scene_manifest.v62_1x_backup.json"
MANIFEST_PATH = os.path.join(WEB_MODELS_DIR, "scene_manifest.json")
OUT_MANIFEST_PATH = os.path.join(OUT_DIR, "scene_manifest.json")
PRE_DESKFIX_BAK = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\blender\exports\office_5f.pre_deskfix.bak.glb"

DIAMOND_ISLANDS_BP = {
    "TopL": (13.25, 28.45),
    "TopM": (17.5, 28.8),
    "TopR": (23.2, 28.8),
    "Bot1": (11.2, 33.4),
    "Bot2": (16.0, 33.4),
    "Bot3": (20.8, 33.4),
    "Bot4": (25.5, 33.4),
}


# =============================================================================
# 縮放座標轉換工具（以 (BP_CENTER_X, BP_CENTER_Y) 對應 Blender (0, 0) 為中心等比放大）
# =============================================================================
def scale_bp_pt(p):
    return [
        BP_CENTER_X + (p[0] - BP_CENTER_X) * S_XY,
        BP_CENTER_Y + (p[1] - BP_CENTER_Y) * S_XY,
    ]


def bp_to_bl_direct(x_m: float, y_m: float, dz: float = 0.0):
    """直接將已縮放（或未縮放）之平面圖公尺座標轉為 Blender 世界座標。"""
    return (x_m - BP_CENTER_X, BP_CENTER_Y - y_m, FLOOR_ELEVATION_M + dz)


def bp_to_gl_xz_direct(x_m: float, y_m: float):
    return (round(x_m - BP_CENTER_X, 3), round(y_m - BP_CENTER_Y, 3))


def scale_door_width(dtype: str, orig_w: float) -> float:
    """旗艦舒適門寬（略寬於 1:1 讓 1.5× 空間視覺比例修長大器，同時絕不顯得像巨人門）。"""
    if dtype == "fire_door_240cm":
        return 3.20
    if dtype == "sliding_door":
        return 2.40
    if dtype == "double_swing":
        return round(min(3.30, max(2.20, orig_w * 1.28)), 2)
    if dtype in ("corridor_opening", "open_passage"):
        return round(orig_w * 1.35, 2)
    # single_swing
    if orig_w >= 1.10:
        return 1.48
    return 1.12


def _add_wall_seg(mb: MeshBuilder, p1, p2, thickness: float, z0: float, height: float, mat_key: str):
    x1, y1, _ = bp_to_bl_direct(p1[0], p1[1])
    x2, y2, _ = bp_to_bl_direct(p2[0], p2[1])
    dx, dy = x2 - x1, y2 - y1
    length = math.hypot(dx, dy)
    if length < 0.04:
        return
    ang = math.atan2(dy, dx)
    cx, cy = (x1 + x2) * 0.5, (y1 + y2) * 0.5
    mb.box_z0(cx, cy, FLOOR_ELEVATION_M + z0, length, thickness, height, mat_key, rot_z=ang)


def _add_nordic_wood_wall_v63(mb: MeshBuilder, p1, p2, base_thk: float, full_h: float, full_wood: bool = False):
    """v6.3 北歐自然原木建築牆體：保留 1:1 人體腰高 108.5cm 白橡護牆板＋暖燕麥礦物泥上半牆。"""
    if full_wood:
        _add_wall_seg(mb, p1, p2, base_thk, 0.0, full_h, "wood_oak_wallpanel")
        _add_wall_seg(mb, p1, p2, base_thk + 0.020, 0.0, 0.10, "wood_oak_trim")
        _add_wall_seg(mb, p1, p2, base_thk + 0.016, full_h - 0.055, 0.055, "wood_oak_trim")
    else:
        _add_wall_seg(mb, p1, p2, base_thk, 0.0, full_h, "wall_matte_ivory")
        # 雙面服貼 108.5cm 天然直紋白橡木半牆護板（真實人體腰高！）
        _add_wall_seg(mb, p1, p2, base_thk + 0.016, 0.10, 0.96, "wood_oak_wallpanel")
        _add_wall_seg(mb, p1, p2, base_thk + 0.024, 0.0, 0.10, "wood_oak_trim")
        _add_wall_seg(mb, p1, p2, base_thk + 0.032, 1.06, 0.038, "wood_oak_trim")
        if full_h <= INT_WALL_H + 0.08:
            _add_wall_seg(mb, p1, p2, base_thk + 0.014, full_h, 0.042, "wood_oak_trim")


def _add_glass_seg_v63(mb: MeshBuilder, p1, p2, height: float, frame_mat: str = "metal_black_frame"):
    x1, y1, _ = bp_to_bl_direct(p1[0], p1[1])
    x2, y2, _ = bp_to_bl_direct(p2[0], p2[1])
    dx, dy = x2 - x1, y2 - y1
    length = math.hypot(dx, dy)
    if length < 0.06:
        return
    ang = math.atan2(dy, dx)
    cx, cy = (x1 + x2) * 0.5, (y1 + y2) * 0.5
    z_base = FLOOR_ELEVATION_M

    mb.box_z0(cx, cy, z_base, length, 0.062, 0.052, frame_mat, rot_z=ang)
    top_h = 0.066 if height > 1.5 else 0.052
    top_mat = frame_mat if height > 1.5 else "wood_oak_trim"
    mb.box_z0(cx, cy, z_base + height - top_h, length, 0.074 if height <= 1.5 else 0.062, top_h, top_mat, rot_z=ang)
    mb.box_z0(cx, cy, z_base + 0.052, length - 0.04, 0.015, height - 0.052 - top_h, "glass_clear_partition", rot_z=ang)

    # 維持 1:1 人體高度中段 30cm 霧面防撞隱私腰帶（z=0.96..1.26m）＋ 高挑玻璃上方水平細鋁橫檔（z=2.68m）
    if height > 2.0 and length > 0.65:
        frost_mat = "glass_frosted_privacy" if "glass_frosted_privacy" in mb.mats else "glass_frosted_brick"
        mb.box_z0(cx, cy, z_base + 0.96, length - 0.06, 0.019, 0.28, frost_mat, rot_z=ang)
        if height > 3.2:
            mb.box_z0(cx, cy, z_base + 2.66, length, 0.056, 0.046, frame_mat, rot_z=ang)
        if length >= 1.4:
            t_h = 0.14
            hx, hy = x1 + dx * t_h, y1 + dy * t_h
            mb.cylinder(hx, hy, z_base + 1.05, 0.013, 0.013, 0.44, "metal_brushed_silver", segments=10)
            mb.box_z0(hx, hy, z_base + 0.052, 0.15, 0.048, 0.058, "metal_brushed_silver", rot_z=ang)

    n_bays = max(1, int(round(length / 1.65)))
    for i in range(n_bays + 1):
        t = i / n_bays
        mb.box_z0(x1 + dx * t, y1 + dy * t, z_base, 0.042, 0.062, height, frame_mat, rot_z=ang)


def _segment_to_aabb_v63(p1, p2, half_thick: float = 0.13, end_pad: float = 0.02, col_type: str = "wall"):
    x1, z1 = bp_to_gl_xz_direct(p1[0], p1[1])
    x2, z2 = bp_to_gl_xz_direct(p2[0], p2[1])
    dx, dz = abs(x2 - x1), abs(z2 - z1)
    if dx < 0.04 and dz < 0.04:
        return []
    if dz < 0.22:
        return [{
            "minX": round(min(x1, x2) - end_pad, 3),
            "maxX": round(max(x1, x2) + end_pad, 3),
            "minZ": round(min(z1, z2) - half_thick, 3),
            "maxZ": round(max(z1, z2) + half_thick, 3),
            "type": col_type,
        }]
    if dx < 0.22:
        return [{
            "minX": round(min(x1, x2) - half_thick, 3),
            "maxX": round(max(x1, x2) + half_thick, 3),
            "minZ": round(min(z1, z2) - end_pad, 3),
            "maxZ": round(max(z1, z2) + end_pad, 3),
            "type": col_type,
        }]
    n_sub = max(2, int(math.hypot(dx, dz) / 1.1))
    res = []
    for i in range(n_sub):
        t0, t1 = i / n_sub, (i + 1) / n_sub
        ax, az = x1 + (x2 - x1) * t0, z1 + (z2 - z1) * t0
        bx, bz = x1 + (x2 - x1) * t1, z1 + (z2 - z1) * t1
        res.append({
            "minX": round(min(ax, bx) - half_thick, 3),
            "maxX": round(max(ax, bx) + half_thick, 3),
            "minZ": round(min(az, bz) - half_thick, 3),
            "maxZ": round(max(az, bz) + half_thick, 3),
            "type": col_type,
        })
    return res


def _add_casing_v63(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, wall_thk, frame_mat,
                    add_transom=True, top_z=4.53, transom_mat="wall_matte_ivory"):
    jamb_w = 0.062
    jamb_d = max(0.155, wall_thk + 0.028)
    trim_w = 0.084
    trim_lip = 0.018
    if add_transom and top_z > door_h + 0.06:
        _add_local_box(
            mb_walls, dbx, dby, ang, 0.0, 0.0, door_h + 0.055,
            dw + 0.26, max(0.12, wall_thk), top_z - (door_h + 0.055), transom_mat,
        )
    _add_local_box(mb_doors, dbx, dby, ang, 0.0, 0.0, door_h, dw + jamb_w * 2.0, jamb_d, 0.062, frame_mat)
    for face in (-1.0, 1.0):
        _add_local_box(mb_doors, dbx, dby, ang, 0.0, face * (jamb_d * 0.5 + trim_lip * 0.5),
                       door_h + 0.008, dw + trim_w * 2.0, trim_lip, 0.072, frame_mat)
    for sgn in (-1.0, 1.0):
        jx = sgn * (dw * 0.5 + jamb_w * 0.5)
        _add_local_box(mb_doors, dbx, dby, ang, jx, 0.0, 0.0, jamb_w, jamb_d, door_h + 0.042, frame_mat)
        _add_local_box(mb_doors, dbx, dby, ang, sgn * (dw * 0.5 - 0.008), 0.0, 0.0, 0.016, 0.044, door_h, frame_mat)
        for face in (-1.0, 1.0):
            tx = sgn * (dw * 0.5 + trim_w * 0.5)
            _add_local_box(mb_doors, dbx, dby, ang, tx, face * (jamb_d * 0.5 + trim_lip * 0.5),
                           0.0, trim_w, trim_lip, door_h + 0.076, frame_mat)


# =============================================================================
# 家具「聚落保距 × 貼牆對齊」分類邏輯（309 件全覆蓋、桌椅 1:1 零拉散！）
# =============================================================================
def _build_1x_wall_segments_bl(bp):
    """收集 1:1 原版所有牆體與外框在 Blender (X, Y) 的軸對齊／斜向線段供精準貼牆使用。"""
    segs = []
    for k in ("interior_solid_walls", "unit_boundary_walls", "core_rc_walls", "glass_partitions"):
        for w in bp["walls"].get(k, []):
            p1, p2 = w["start_m"], w["end_m"]
            segs.append((p1[0] - BP_CENTER_X, BP_CENTER_Y - p1[1], p2[0] - BP_CENTER_X, BP_CENTER_Y - p2[1], k))
    ext = bp["building_envelope"]["exterior_polygon_m"]
    for i in range(len(ext)):
        p1, p2 = ext[i], ext[(i + 1) % len(ext)]
        segs.append((p1[0] - BP_CENTER_X, BP_CENTER_Y - p1[1], p2[0] - BP_CENTER_X, BP_CENTER_Y - p2[1], "exterior"))
    # 中庭東西落地玻璃
    for x_bp in (47.066, 58.658):
        xb = x_bp - BP_CENTER_X
        segs.append((xb, BP_CENTER_Y - 20.225, xb, BP_CENTER_Y - 38.005, "atrium_glass"))
    return segs


def _snap_to_nearest_wall_axis(bx, by, wall_segs, max_dist=1.05):
    """
    找出 1:1 座標 (bx, by) 最近之水平(EW)或垂直(NS)牆面：
    - 若靠 EW 牆 (y=wy)：保持 (by - wy) 1:1 貼牆距離，回傳 ('EW', wy)
    - 若靠 NS 牆 (x=wx)：保持 (bx - wx) 1:1 貼牆距離，回傳 ('NS', wx)
    """
    best = None
    for x1, y1, x2, y2, k in wall_segs:
        L = math.hypot(x2 - x1, y2 - y1)
        if L < 0.3:
            continue
        is_ew = abs(x2 - x1) >= abs(y2 - y1)
        ux, uy = (x2 - x1) / L, (y2 - y1) / L
        t = (bx - x1) * ux + (by - y1) * uy
        if t < -0.45 or t > L + 0.45:
            continue
        tc = max(0.0, min(L, t))
        px, py = x1 + ux * tc, y1 + uy * tc
        d = math.hypot(bx - px, by - py)
        if d <= max_dist and (best is None or d < best[0]):
            best = (d, "EW" if is_ew else "NS", py if is_ew else px, k)
    return best


def _furniture_cluster_key(name: str):
    """回傳緊密 1:1 聚落鍵名；若回傳 None 代表獨立件。"""
    # 2C 交誼大廳
    if name.startswith("2C_AtriumBooth_"):
        return "2C_AtriumBooth"
    if name in ("2C_Bar_BackPantry", "2C_Bar_Fridge", "2C_Bar_Water", "2C_Bar_Island"):
        return "2C_Bar_Suite"
    if name.startswith("2C_Bistro_"):
        return "2C_Bistro"
    if name in ("2C_Center45_Rug", "2C_Center_Coffee_45", "2C_Center_SlatWB_45", "2C_Center_Sofa_45"):
        return "2C_Center45"
    if name in ("2C_GroupBuy_Counter", "2C_GroupBuy_Fridge"):
        return "2C_GroupBuy"
    if name in ("2C_Guest_SofaE", "2C_Guest_SofaW", "2C_Guest_Tbl"):
        return "2C_Guest"
    if name in ("2C_Lounge_USofa", "2C_Lounge_EarthRug", "2C_Lounge_CoralChair1", "2C_Lounge_CoralChair2", "2C_Lounge_ArcFloorLamp"):
        return "2C_Lounge_USofa_Grp"
    if name in ("2C_Nursing_Chair", "2C_Nursing_MiniFridge"):
        return "2C_Nursing"
    if name.startswith("2C_Showroom_Ped_") or name == "2C_Showroom_LogoWall":
        return "2C_Showroom_WestWall"
    if name.startswith("2C_TownHall_Ch_"):
        return "2C_TownHall"
    if name in ("2C_South_Round3", "2C_South_Round4"):
        return "2C_South_R34"

    # 2D 業務／管理／財務／主管
    m = re.match(r"^2D_Sales_([A-Za-z0-9]+)_\d+$", name)
    if m:
        return f"2D_Sales_{m.group(1)}"
    if name in ("2D_Admin_1", "2D_Admin_2"):
        return "2D_Admin_N"
    if name in ("2D_Fin_0", "2D_Fin_1", "2D_Fin_2", "2D_Fin_3"):
        return "2D_Fin_Quad"
    if name in ("2D_GM_Sofa1", "2D_GM_Coffee", "2D_GM_Rug"):
        return "2D_GM_Lounge"
    if name.startswith("2D_Copy_Printer"):
        return "2D_Copy"
    if name.startswith("2D_PhoneBooth_"):
        return "2D_PhoneBooth"
    if name.startswith("2D_SrvRack_"):
        return "2D_SrvRack"

    # 2E 軟體研發與 Lab
    m = re.match(r"^2E_SW_Mid[NS]_(\d+)$", name)
    if m:
        idx = int(m.group(1))
        return "2E_SW_Mid_W" if idx <= 13 else "2E_SW_Mid_E"
    m = re.match(r"^2E_SW_Bot_(\d+)$", name)
    if m:
        idx = int(m.group(1))
        return "2E_SW_Bot_W" if idx <= 24 else "2E_SW_Bot_E"
    if name.startswith("2E_SW_TopL_"):
        return "2E_SW_TopL"
    if name.startswith("2E_SW_TopR_"):
        return "2E_SW_TopR"
    for pfx in ("2E_SWLab_N_", "2E_SWLab_M_", "2E_SWLab_S_", "2E_SWLab_W_"):
        if name.startswith(pfx):
            return pfx.rstrip("_")
    if name.startswith("2E_MISRoom_Rack"):
        return "2E_MISRoom"
    if name.startswith("2E_MIS_Rack_"):
        return "2E_MIS_Rack"

    # 2F PM／資材／H/W Lab
    m = re.match(r"^2F_PM_Row[NS]_(\d+)$", name)
    if m:
        idx = int(m.group(1))
        return "2F_PM_W" if idx <= 7 else "2F_PM_E"
    if name.startswith("2F_PM_West_"):
        return "2F_PM_West"
    if name.startswith("2F_Mat_W_"):
        return "2F_Mat_W"
    if name in ("2F_Mat_E_0", "2F_Mat_E_1", "2F_Mat_E_2"):
        return "2F_Mat_E_N"
    if name.startswith("2F_HWLab_W_"):
        return "2F_HWLab_W"
    if name.startswith("2F_HWLab_E_"):
        return "2F_HWLab_E"
    if name.startswith("2F_PMStor_"):
        return "2F_PMStor"

    # 2G 智慧小產線／倉庫
    for pfx in ("2G_Prod_Col1_", "2G_Prod_Col2_", "2G_Prod_Col3_", "2G_Prod_North_", "2G_Prod_SE_N_", "2G_Prod_SE_S_"):
        if name.startswith(pfx):
            return pfx.rstrip("_")
    m = re.match(r"^(2G_WHB_R_\d+)_\d+$", name)
    if m:
        return m.group(1)
    m = re.match(r"^(2G_ElecWH_R_\d+)_\d+$", name)
    if m:
        return m.group(1)
    if name.startswith("2G_TempChamber_"):
        return "2G_TempChamber"

    # 2H A 倉與機房
    m = re.match(r"^(2H_WHA_R_\d+)_\d+$", name)
    if m:
        return m.group(1)
    if name.startswith("2H_ServerRack_"):
        return "2H_ServerRack"

    return None


# 需要緊貼原 1:1 所屬牆面的單件物件（避免放大後懸空離開牆壁！）
WALL_FLUSH_SINGLES = {
    "2C_Nordic_HeroWall",
    "2C_DeepBlue_ArtFeature",
    "2C_Backlit_ShowcaseCab",
    "2C_LargeMtg_TV",
    "2C_LargeMtg_WB",
    "2C_SouthWindow_Bar",
    "2C_South_SheerCurtain1",
    "2C_South_SheerCurtain2",
    "2D_GM_SheerCurtain",
    "2D_GM_WallArt",
    "2D_Mtg53_TV",
    "2D_Mtg54_TV",
    "2D_FinArch_Cab",
    "2D_SalesStor_R1",
    "2E_SemiOpen_TV",
    "2E_Director_Cab",
    "2E_FinArch_Cab1",
    "2E_FinArch_Cab2",
    "2E_SWStor_R1",
    "2E_SWStor_R2",
    "2F_Meeting_TV",
    "2G_MIS_ExtRack",
    "Core_Elev_EN_61.6",
    "Core_Elev_EN_64.4",
    "Core_Elev_ES_61.6",
    "Core_Elev_ES_64.4",
    "Core_Elev_WN_41.3",
    "Core_Elev_WN_44.1",
    "Core_Elev_WS_41.3",
    "Core_Elev_WS_44.1",
}

# 需要以代表件緊貼牆面的群組（整個群組維持 1:1 內部相對距離，並把靠牆面貼齊新牆！）
WALL_FLUSH_CLUSTERS = {
    "2C_AtriumBooth": ("2C_AtriumBooth_2", "NS"),
    "2C_Bar_Suite": ("2C_Bar_BackPantry", "EW"),
    "2C_GroupBuy": ("2C_GroupBuy_Counter", "EW"),
    "2C_Showroom_WestWall": ("2C_Showroom_LogoWall", "NS"),
    "2C_Nursing": ("2C_Nursing_MiniFridge", "NS"),
    "2D_Copy": ("2D_Copy_Printer1", "NS"),
    "2D_PhoneBooth": ("2D_PhoneBooth_1", "NS"),
    "2D_SrvRack": ("2D_SrvRack_1", "EW"),
    "2E_MISRoom": ("2E_MISRoom_Rack1", "NS"),
    "2E_MIS_Rack": ("2E_MIS_Rack_1", "EW"),
    "2E_SWLab_N": ("2E_SWLab_N_1", "EW"),
    "2E_SWLab_W": ("2E_SWLab_W_1", "NS"),
    "2F_PMStor": ("2F_PMStor_R1", "NS"),
    "2G_Prod_North": ("2G_Prod_North_1", "EW"),
    "2G_TempChamber": ("2G_TempChamber_1", "NS"),
    "2H_ServerRack": ("2H_ServerRack_1", "EW"),
}


def _reposition_furniture_v63(bp):
    col_furn = bpy.data.collections.get("Office_5F_Furniture")
    objs = _collect_all_objects(col_furn)
    obj_map = {o.name: o for o in objs}
    wall_segs = _build_1x_wall_segments_bl(bp)

    orig_xy = {o.name: (o.location.x, o.location.y) for o in objs}
    clusters = defaultdict(list)
    singles = []
    for o in objs:
        ck = _furniture_cluster_key(o.name)
        if ck:
            clusters[ck].append(o)
        else:
            singles.append(o)

    # 1. 處理 2D 七座 45° 蜂巢業務島（精準同步 DIAMOND_ISLANDS_BP 與 fix-office-desks-and-materials.py）
    for tag, (cx_bp, cy_bp) in DIAMOND_ISLANDS_BP.items():
        ck = f"2D_Sales_{tag}"
        members = clusters.pop(ck, [])
        if not members:
            continue
        old_cx = cx_bp - BP_CENTER_X
        old_cy = BP_CENTER_Y - cy_bp
        new_cx = old_cx * S_XY
        new_cy = old_cy * S_XY
        for o in members:
            ox, oy = orig_xy[o.name]
            o.location.x = new_cx + (ox - old_cx)
            o.location.y = new_cy + (oy - old_cy)

    # 2. 處理其餘緊密 1:1 家具聚落
    for ck, members in clusters.items():
        old_cx = sum(orig_xy[o.name][0] for o in members) / len(members)
        old_cy = sum(orig_xy[o.name][1] for o in members) / len(members)
        shift_x = old_cx * (S_XY - 1.0)
        shift_y = old_cy * (S_XY - 1.0)

        if ck in WALL_FLUSH_CLUSTERS:
            anchor_name, pref_axis = WALL_FLUSH_CLUSTERS[ck]
            if anchor_name in orig_xy:
                ax, ay = orig_xy[anchor_name]
                hit = _snap_to_nearest_wall_axis(ax, ay, wall_segs, max_dist=1.25)
                if hit and hit[1] == pref_axis:
                    _, axis, wcoord, _ = hit
                    if axis == "EW":
                        # 保持 anchor 距 EW 牆之 1:1 垂直距離
                        target_ay = wcoord * S_XY + (ay - wcoord)
                        shift_y = target_ay - ay
                    else:
                        target_ax = wcoord * S_XY + (ax - wcoord)
                        shift_x = target_ax - ax

        for o in members:
            ox, oy = orig_xy[o.name]
            o.location.x = ox + shift_x
            o.location.y = oy + shift_y

    # 3. 處理獨立件（1:1 尺寸，貼牆件自動緊貼新牆！）
    for o in singles:
        ox, oy = orig_xy[o.name]
        nx, ny = ox * S_XY, oy * S_XY
        if o.name in WALL_FLUSH_SINGLES:
            hit = _snap_to_nearest_wall_axis(ox, oy, wall_segs, max_dist=1.15)
            if hit:
                _, axis, wcoord, _ = hit
                if axis == "EW":
                    ny = wcoord * S_XY + (oy - wcoord)
                else:
                    nx = wcoord * S_XY + (ox - wcoord)
        o.location.x = nx
        o.location.y = ny

    # 4. 少量建築裝飾件優雅匹配 1.5× 落地窗與地毯比例（桌椅 100% 嚴格維持 scale=1.0！）
    for cname in ("2C_South_SheerCurtain1", "2C_South_SheerCurtain2", "2D_GM_SheerCurtain"):
        co = obj_map.get(cname)
        if co:
            co.scale.x = 1.38
            co.scale.z = S_Z_5F  # 落地紗簾自然垂掛至 4.44~5.10m 窗頂
    for rname, rsc in (("2C_Lounge_EarthRug", 1.25), ("2C_Center45_Rug", 1.18), ("2D_GM_Rug", 1.18)):
        ro = obj_map.get(rname)
        if ro:
            ro.scale.x = rsc
            ro.scale.y = rsc
    for ename in WALL_FLUSH_SINGLES:
        if ename.startswith("Core_Elev_"):
            eo = obj_map.get(ename)
            if eo:
                eo.scale.x = 1.18
                eo.scale.z = 1.12
    for hname, hsc in (("2C_Nordic_HeroWall", 1.22), ("2C_Showroom_LogoWall", 1.20), ("2C_DeepBlue_ArtFeature", 1.18)):
        ho = obj_map.get(hname)
        if ho:
            ho.scale.x = hsc
            ho.scale.z = hsc  # 等比維持 Logo／畫作不變形！

    # 5. 輸出每件家具在 Three.js GL (X, Z) 座標系之精確位移表（gl_x = bl_x, gl_z = -bl_y）
    deltas = {}
    for o in objs:
        ox, oy = orig_xy[o.name]
        nx, ny = o.location.x, o.location.y
        deltas[o.name] = {
            "old_gl": [round(ox, 4), round(-oy, 4)],
            "new_gl": [round(nx, 4), round(-ny, 4)],
            "dx": round(nx - ox, 4),
            "dz": round((-ny) - (-oy), 4),
            "dim": [round(v, 3) for v in o.dimensions],
        }
    with open(DELTAS_JSON, "w", encoding="utf-8") as f:
        json.dump(deltas, f, ensure_ascii=False, indent=1)
    print(f"[v6.3 FURN] 已完成 {len(objs)} 件 1:1 家具聚落保距＋貼牆重排，並輸出位移表：{DELTAS_JSON}")
    return obj_map


def _reposition_lighting_v63(furn_map):
    """將 44 件吊燈、Wi-Fi 7 AP 與產線線槽貼齊 1.50× 天花板，並僅拉長上方吊桿讓燈球維持正圓！"""
    col_light = bpy.data.collections.get("Office_5F_LightingAndAP")
    if not col_light:
        return
    objs = _collect_all_objects(col_light)
    stretched_meshes = set()

    for o in objs:
        ox, oy, oz = o.location.x, o.location.y, o.location.z
        new_z = FLOOR_ELEVATION_M + (oz - FLOOR_ELEVATION_M) * S_Z_5F

        # 2G 產線懸吊線槽精準對齊 3 排產線中心
        if o.name in ("2G_CableTray_1", "2G_CableTray_2", "2G_CableTray_3"):
            ci = o.name[-1]
            ref = furn_map.get(f"2G_Prod_Col{ci}_2")
            if ref:
                o.location.x = ref.location.x
                o.location.y = ref.location.y
            else:
                o.location.x = ox * S_XY
                o.location.y = oy * S_XY
            o.location.z = FLOOR_ELEVATION_M + 3.25
            continue

        o.location.x = ox * S_XY
        o.location.y = oy * S_XY
        o.location.z = new_z

        # 針對吊燈／線型燈：僅將燈具上方吊桿頂端延伸以貼齊挑高天花，讓下方燈罩／球體保持 1:1 正圓並垂掛於黃金視線高度！
        if o.type == "MESH" and o.data and o.data.name not in stretched_meshes:
            if o.name.startswith(("Light_Pendant_", "2C_Lounge_MolecularChandelier")):
                # 原本 top≈0, bot≈-0.94；挑高多出 +1.46m，將下半部燈球/分子本體下移 -0.58m，頂端底座維持 0 緊貼天花！
                mesh = o.data
                zs = [v.co.z for v in mesh.vertices]
                if zs:
                    zmax, zmin = max(zs), min(zs)
                    if zmax - zmin > 0.35:
                        cut = zmax - 0.14
                        for v in mesh.vertices:
                            if v.co.z < cut:
                                v.co.z -= 0.58
                        mesh.update()
                        stretched_meshes.add(mesh.name)
            elif o.name.startswith(("Light_LinearWarm_", "Light_LinearLab_")):
                mesh = o.data
                zs = [v.co.z for v in mesh.vertices]
                if zs:
                    zmax, zmin = max(zs), min(zs)
                    if zmax - zmin > 0.15:
                        cut = zmax - 0.08
                        for v in mesh.vertices:
                            if v.co.z < cut:
                                v.co.z -= 0.85
                        mesh.update()
                        stretched_meshes.add(mesh.name)

    print(f"[v6.3 LIGHT] 已重排 {len(objs)} 件燈具／AP／線槽（拉伸 {len(stretched_meshes)} 組共用吊桿網格，燈罩維持 1:1 正圓！）")


def _scale_campus_exterior_v63():
    """將 Campus_Exterior 201 件物件無縫放大至 1.50×：主體建築／地形／水池頂點縮放，1F 獨立道具維持 1:1 比例！"""
    col_campus = bpy.data.collections.get("Campus_Exterior")
    if not col_campus:
        raise RuntimeError("找不到 Campus_Exterior 集合！")

    structural_xy_only = {
        "B_LowerFloors_Geo",
        "Campus_Buildings_ACD_Geo",
        "Campus_Landscape_Geo",
        "Campus_Water",
    }
    structural_xy_and_5f_z = {
        "B_UpperFloors_Geo",
        "B_Roof_Geo",
        "B_5F_Highlight_Band",
    }

    objs = _collect_all_objects(col_campus)
    scaled_meshes = set()
    moved_props = 0

    for o in objs:
        if o.type != "MESH" or o.data is None:
            continue
        mesh = o.data
        if o.name in structural_xy_only:
            if mesh.name not in scaled_meshes:
                for v in mesh.vertices:
                    v.co.x *= S_XY
                    v.co.y *= S_XY
                mesh.update()
                scaled_meshes.add(mesh.name)
        elif o.name in structural_xy_and_5f_z:
            if mesh.name not in scaled_meshes:
                for v in mesh.vertices:
                    v.co.x *= S_XY
                    v.co.y *= S_XY
                    z = v.co.z
                    if z > FLOOR_ELEVATION_M:
                        if z <= 23.40:
                            v.co.z = FLOOR_ELEVATION_M + (z - FLOOR_ELEVATION_M) * S_Z_5F
                        else:
                            v.co.z = z + DZ_UPPER_SHIFT
                mesh.update()
                scaled_meshes.add(mesh.name)
        else:
            # 1F 獨立景觀道具（喬木、車輛、接駁車、機車、長椅、路燈、咖啡座等）：位置 ×1.50、本體維持 1:1 寫實尺度！
            lx, ly = o.location.x, o.location.y
            if abs(lx) > 1e-4 or abs(ly) > 1e-4:
                o.location.x = lx * S_XY
                o.location.y = ly * S_XY
                if o.name.startswith("Tree_"):
                    o.scale.x *= 1.18
                    o.scale.y *= 1.18
                    o.scale.z *= 1.15
                moved_props += 1
            elif mesh.name not in scaled_meshes and len(mesh.vertices) > 0:
                # 罕見 loc=(0,0,0) 的獨立合併道具（如 Campus_ShuttleBus / Campus_YouBike2 等）：
                # 若跨幅 > 40m 代表全區散佈道具網格（依頂點 ×1.50），否則整體平移保持 1:1！
                xs = [v.co.x for v in mesh.vertices]
                ys = [v.co.y for v in mesh.vertices]
                span = max(max(xs) - min(xs), max(ys) - min(ys))
                if span > 40.0:
                    for v in mesh.vertices:
                        v.co.x *= S_XY
                        v.co.y *= S_XY
                else:
                    cx = (min(xs) + max(xs)) * 0.5
                    cy = (min(ys) + max(ys)) * 0.5
                    dx, dy = cx * (S_XY - 1.0), cy * (S_XY - 1.0)
                    for v in mesh.vertices:
                        v.co.x += dx
                        v.co.y += dy
                mesh.update()
                scaled_meshes.add(mesh.name)
                moved_props += 1

    bpy.context.view_layer.update()
    print(f"[v6.3 CAMPUS] 主結構縮放 {len(scaled_meshes)} 個網格（5F 區間 Z×{S_Z_5F}、6F–12F 上移 +{DZ_UPPER_SHIFT}m），1F 道具平移 {moved_props} 件！")


def _create_temp_lighting_rig_v63():
    """等比例放大 1.50× 的 Cycles OptiX 物理烘焙照明陣列（能量同步依面積強化以維持溫潤明亮北歐原木反彈光）。"""
    rig = []
    sdata = bpy.data.lights.new("ArchViz_Sun", type="SUN")
    sdata.energy = 4.4
    sdata.color = (1.0, 0.94, 0.85)
    sdata.angle = math.radians(1.4)
    sobj = bpy.data.objects.new("ArchViz_Sun", sdata)
    sobj.rotation_euler = (math.radians(56.0), math.radians(12.0), math.radians(-38.0))
    bpy.context.scene.collection.objects.link(sobj)
    rig.append(sobj)

    e_boost = S_XY * S_XY * 0.92  # 面積放大 2.25×，略收斂至 2.07× 防止暖白橡過曝泛白

    def add_area(name, x_bp, y_bp, dz, energy, sx, sy, color=(1.0, 0.92, 0.80)):
        ld = bpy.data.lights.new(name, type="AREA")
        ld.energy = energy * e_boost
        ld.color = color
        ld.shape = "RECTANGLE"
        ld.size = sx * S_XY
        ld.size_y = sy * S_XY
        lo = bpy.data.objects.new(name, ld)
        sp = scale_bp_pt([x_bp, y_bp])
        lo.location = bp_to_bl_direct(sp[0], sp[1], dz * S_Z_5F)
        bpy.context.scene.collection.objects.link(lo)
        rig.append(lo)

    warm = (1.0, 0.91, 0.78)
    warm_shelf = (1.0, 0.84, 0.62)
    cool = (0.94, 0.97, 1.0)

    add_area("Bake_2C_Hero", 34.8, 25.0, 2.86, 320, 3.4, 2.4, warm)
    add_area("Bake_2C_Bar", 38.6, 26.2, 2.86, 360, 4.4, 2.4, warm)
    add_area("Bake_2C_USofa", 38.5, 31.2, 2.86, 420, 5.2, 3.2, warm)
    add_area("Bake_2C_Showcase", 43.4, 28.9, 2.40, 180, 1.2, 3.2, warm_shelf)
    add_area("Bake_2C_ArtWash", 43.3, 24.1, 2.75, 140, 2.2, 0.8, warm_shelf)
    add_area("Bake_2C_South", 39.2, 37.2, 2.86, 360, 5.5, 3.2, warm)
    add_area("Bake_2C_Showroom", 30.8, 30.6, 2.86, 260, 3.2, 3.6, warm)
    add_area("Bake_2C_LargeMtg", 30.8, 36.8, 2.86, 300, 3.4, 4.8, warm)
    add_area("Bake_2D_SalesW", 13.8, 30.8, 3.12, 480, 6.5, 5.0, warm)
    add_area("Bake_2D_SalesE", 22.8, 30.8, 3.12, 480, 6.5, 5.0, warm)
    add_area("Bake_2D_Mtg", 24.5, 22.6, 3.00, 320, 5.2, 3.4, warm)
    add_area("Bake_2D_SouthExec", 17.5, 38.4, 3.00, 440, 14.0, 3.8, warm)
    add_area("Bake_2D_WestExec", 4.8, 35.8, 3.00, 340, 4.2, 9.0, warm)
    add_area("Bake_2E_SW1", 6.5, 9.5, 3.12, 460, 6.5, 4.5, warm)
    add_area("Bake_2E_SW2", 14.0, 9.8, 3.12, 460, 6.5, 4.5, warm)
    add_area("Bake_2E_Semi", 14.2, 15.9, 3.05, 300, 4.2, 2.8, warm)
    add_area("Bake_2E_Lab", 14.8, 3.1, 3.12, 360, 6.5, 3.8, cool)
    add_area("Bake_2F_PM", 31.5, 9.5, 3.12, 520, 10.0, 5.5, warm)
    add_area("Bake_2F_Mat", 33.8, 14.5, 3.12, 320, 5.0, 4.0, warm)
    add_area("Bake_2F_NorthExec", 30.5, 2.6, 3.00, 380, 11.0, 3.2, warm)
    add_area("Bake_2F_HWLab", 21.8, 5.0, 3.12, 340, 3.2, 7.2, cool)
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


def _rebuild_manifest_v63(colliders):
    src_path = MANIFEST_BACKUP if os.path.exists(MANIFEST_BACKUP) else MANIFEST_PATH
    man = json.load(open(src_path, "r", encoding="utf-8"))

    man["meta"]["widthMeters"] = round(man["meta"]["widthMeters"] * S_XY, 2)
    man["meta"]["depthMeters"] = round(man["meta"]["depthMeters"] * S_XY, 2)
    man["meta"]["floorHeight"] = FLOOR_HEIGHT_V63
    man["meta"]["floorElevationY"] = FLOOR_ELEVATION_M
    man["meta"]["eyeHeight"] = EYE_HEIGHT_V63
    man["meta"]["edition"] = "v6.3 旗艦 1.5× 等比寬敞空間（桌椅 1:1 真實比例）× 北歐自然白橡原木 × 寫實步速 × Flow Music"

    for k in ("minX", "maxX", "minZ", "maxZ"):
        man["bounds"][k] = round(man["bounds"][k] * S_XY, 3)
        if man.get("atriumBounds"):
            man["atriumBounds"][k] = round(man["atriumBounds"][k] * S_XY, 3)

    sp = man["defaultSpawn"]["pos"]
    man["defaultSpawn"]["pos"] = [
        round(sp[0] * S_XY, 3),
        round(FLOOR_ELEVATION_M + EYE_HEIGHT_V63, 3),
        round(sp[2] * S_XY, 3),
    ]

    # 鳥瞰與 5F 掀頂預設鏡頭等比拉遠 ~1.45×，完整收進 156m × 62m 旗艦全景！
    for ap in man.get("aerialPresets", []):
        px, py, pz = ap["pos"]
        tx, ty, tz = ap["target"]
        if ap.get("id") == "dollhouse_5f":
            ap["pos"] = [round(px * 1.45, 2), round(FLOOR_ELEVATION_M + (py - FLOOR_ELEVATION_M) * 1.42, 2), round(pz * 1.45, 2)]
            ap["target"] = [round(tx * S_XY, 2), FLOOR_ELEVATION_M, round(tz * S_XY, 2)]
        else:
            ap["pos"] = [round(px * 1.45, 2), round(py * 1.28, 2), round(pz * 1.45, 2)]
            ap["target"] = [round(tx * S_XY, 2), round(ty + 1.0, 2), round(tz * S_XY, 2)]

    for r in man.get("rooms", []):
        if isinstance(r.get("center"), list) and len(r["center"]) == 3:
            r["center"] = [round(r["center"][0] * S_XY, 3), FLOOR_ELEVATION_M, round(r["center"][2] * S_XY, 3)]
        if isinstance(r.get("spawn"), list) and len(r["spawn"]) == 3:
            r["spawn"] = [round(r["spawn"][0] * S_XY, 3), round(FLOOR_ELEVATION_M + EYE_HEIGHT_V63, 3), round(r["spawn"][2] * S_XY, 3)]
        if isinstance(r.get("polygon2D"), list):
            r["polygon2D"] = [[round(pt[0] * S_XY, 3), round(pt[1] * S_XY, 3)] for pt in r["polygon2D"]]
        # 走廊說明字樣同步反映寬敞度（240cm → 360cm 旗艦寬廊）
        if r.get("name") and "寬240cm" in r["name"]:
            r["name"] = r["name"].replace("寬240cm", "寬360cm（1.5×旗艦寬廊）")

    man["colliders"] = colliders
    if isinstance(man.get("lightmaps"), dict):
        man["lightmaps"]["intensity"] = 0.78

    for mp in (MANIFEST_PATH, OUT_MANIFEST_PATH):
        with open(mp, "w", encoding="utf-8") as f:
            json.dump(man, f, ensure_ascii=False, indent=2)
    print(f"[v6.3 MANIFEST] 已更新 scene_manifest.json：{man['meta']['widthMeters']}m × {man['meta']['depthMeters']}m，eyeHeight={EYE_HEIGHT_V63}m，碰撞箱 {len(colliders)} 個！")


def main():
    t_start = time.time()
    src_blend = BACKUP_BLEND_PATH if os.path.exists(BACKUP_BLEND_PATH) else BLEND_PATH
    print(f"[v6.3 SCALE 1.5x] 讀取原版 1:1 源檔：{src_blend}")
    bpy.ops.wm.open_mainfile(filepath=src_blend)

    with open(BLUEPRINT_JSON, "r", encoding="utf-8") as f:
        bp = json.load(f)

    mats = _build_v62_nordic_wood_materials()
    col_arch = bpy.data.collections.get("Office_5F_Architecture") or bpy.data.collections.get("Office_5F")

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

    # =========================================================================
    # 1. 重建 1.50× 單一無縫北歐自然白橡寬板原木地坪（維持真實 23cm 寬板 UV！）
    # =========================================================================
    ext_poly_bp = [scale_bp_pt(p) for p in bp["building_envelope"]["exterior_polygon_m"]]
    atrium_poly_bp = [scale_bp_pt(p) for p in bp["building_envelope"]["atrium_void_polygon_m"]]
    ext_poly_bl = [(p[0] - BP_CENTER_X, BP_CENTER_Y - p[1]) for p in ext_poly_bp]
    atrium_poly_bl = [(p[0] - BP_CENTER_X, BP_CENTER_Y - p[1]) for p in atrium_poly_bp]

    mb_slab = MeshBuilder("B5F_FloorSlab_And_Finishes", mats)
    _add_extruded_polygon_with_holes(
        mb_slab.bm, ext_poly_bl, [atrium_poly_bl],
        FLOOR_ELEVATION_M - 0.20, FLOOR_ELEVATION_M,
        mb_slab._get_mat_idx("floor_natural_oak"),
    )
    # uv_scale=0.5 採世界座標直接投影 -> 每條橡木寬板自動保持 23cm 真實寬度（3.44m 走廊可見 ~15 條板！）
    floor_obj = replace_obj("B5F_FloorSlab", mb_slab.build(uv_scale=0.5))
    print(f"[v6.3 FLOOR] 5F 原木樓板已等比放大 1.50×（dim={[round(v,2) for v in floor_obj.dimensions]}）")

    # =========================================================================
    # 2. 重建 1.50× 柱位、1.15× 精實柱身、滿高 5.10m 天然直紋白橡木包柱
    # =========================================================================
    mb_cols = MeshBuilder("B5F_StructuralColumns_Mesh", mats)
    colliders = []
    for col_info in bp["structural_grid"]["columns"]:
        scx, scy = scale_bp_pt(col_info["center_m"])
        sx = round(col_info["size_m"][0] * 1.15, 3)
        sy = round(col_info["size_m"][1] * 1.15, 3)
        bx, by, _ = bp_to_bl_direct(scx, scy)
        mb_cols.box_z0(bx, by, FLOOR_ELEVATION_M, sx, sy, CLEAR_H, "wood_oak_wallpanel")
        mb_cols.box_z0(bx, by, FLOOR_ELEVATION_M, sx + 0.036, sy + 0.036, 0.11, "wood_oak_trim")
        mb_cols.box_z0(bx, by, FLOOR_ELEVATION_M + CLEAR_H - 0.06, sx + 0.028, sy + 0.028, 0.06, "wood_oak_trim")
        gx, gz = bp_to_gl_xz_direct(scx, scy)
        colliders.append({
            "minX": round(gx - sx * 0.5 - 0.10, 3),
            "maxX": round(gx + sx * 0.5 + 0.10, 3),
            "minZ": round(gz - sy * 0.5 - 0.10, 3),
            "maxZ": round(gz + sy * 0.5 + 0.10, 3),
            "type": "core",
        })
    cols_obj = replace_obj("B5F_StructuralColumns", mb_cols.build(uv_scale=0.5))
    print(f"[v6.3 COLUMNS] 已重建 {len(bp['structural_grid']['columns'])} 根白橡木包柱（高 {CLEAR_H}m）")

    # =========================================================================
    # 3. 縮放 64 扇精準貼牆門洞清單，同步挖孔實牆、玻璃隔間與碰撞箱！
    # =========================================================================
    emp_pts, node_pts = _load_avoid_points()
    raw_doors = _build_v60_doors(bp, emp_pts, node_pts)
    final_doors = []
    for d in raw_doors:
        nd = dict(d)
        nd["center_m"] = scale_bp_pt(d["center_m"])
        nd["total_width_m"] = scale_door_width(d["type"], float(d["total_width_m"]))
        final_doors.append(nd)

    punch_doors = [
        {"center_m": d["center_m"], "total_width_m": d["total_width_m"], "ew": d["ew"]}
        for d in final_doors
    ]

    mb_walls = MeshBuilder("B5F_InteriorAndCoreWalls", mats)
    mb_glass = MeshBuilder("B5F_GlassPartitionsAndCurtain", mats)
    mb_doors = MeshBuilder("B5F_Doors_NordicArch_Mesh", mats)

    # 3a. 室內隔間實牆（4.53m，108.5cm 白橡半牆護板 + 暖燕麥礦物泥上半牆）
    for w in bp["walls"]["interior_solid_walls"]:
        s1, s2 = scale_bp_pt(w["start_m"]), scale_bp_pt(w["end_m"])
        segs = _punch_wall_by_doors_v60(s1[0], s1[1], s2[0], s2[1], punch_doors, clearance_pad=0.03)
        thk = max(0.12, w.get("thickness_m", 0.10) * 1.15)
        for p1, p2 in segs:
            _add_nordic_wood_wall_v63(mb_walls, p1, p2, thk, INT_WALL_H, full_wood=False)
            colliders.extend(_segment_to_aabb_v63(p1, p2, half_thick=0.12, end_pad=0.02, col_type="wall"))

    # 3b. 分戶牆（滿高 5.10m，同款白橡半牆護板 + 暖燕麥泥牆）
    for w in bp["walls"]["unit_boundary_walls"]:
        s1, s2 = scale_bp_pt(w["start_m"]), scale_bp_pt(w["end_m"])
        segs = _punch_wall_by_doors_v60(s1[0], s1[1], s2[0], s2[1], punch_doors, clearance_pad=0.03)
        thk = max(0.16, w.get("thickness_m", 0.15) * 1.12)
        for p1, p2 in segs:
            _add_nordic_wood_wall_v63(mb_walls, p1, p2, thk, CLEAR_H, full_wood=False)
            colliders.extend(_segment_to_aabb_v63(p1, p2, half_thick=0.14, end_pad=0.02, col_type="wall"))

    # 3c. 核心走廊與電梯廳 RC 牆（滿高 5.10m 天然直紋白橡木護牆板；西／東 #13/#15 短牆延伸自 19.15 由門洞自動精準裁切！）
    core_walls_ext = list(bp["walls"]["core_rc_walls"]) + [
        {"start_m": [7.41, 18.45], "end_m": [7.41, 20.30], "thickness_m": 0.16},
        {"start_m": [98.31, 18.45], "end_m": [98.31, 20.30], "thickness_m": 0.16},
    ]
    for w in core_walls_ext:
        s1, s2 = scale_bp_pt(w["start_m"]), scale_bp_pt(w["end_m"])
        segs = _punch_wall_by_doors_v60(s1[0], s1[1], s2[0], s2[1], punch_doors, clearance_pad=0.03)
        thk = max(0.16, w.get("thickness_m", 0.15) * 1.12)
        for p1, p2 in segs:
            _add_nordic_wood_wall_v63(mb_walls, p1, p2, thk, CLEAR_H, full_wood=True)
            colliders.extend(_segment_to_aabb_v63(p1, p2, half_thick=0.14, end_pad=0.02, col_type="core"))

    # 3d. 透明落地玻璃隔間與中庭玻璃護欄
    for gp in bp["walls"]["glass_partitions"]:
        orig_h = gp.get("height_m", 3.0)
        is_bal = (gp.get("type") == "atrium_glass_balustrade" or orig_h < 1.6)
        h = 1.18 if is_bal else round(orig_h * S_Z_5F, 3)
        f_mat = "metal_champagne_gold" if gp.get("type") == "atrium_glass_balustrade" else "metal_black_frame"
        s1, s2 = scale_bp_pt(gp["start_m"]), scale_bp_pt(gp["end_m"])
        segs = _punch_wall_by_doors_v60(s1[0], s1[1], s2[0], s2[1], punch_doors, clearance_pad=0.03)
        for p1, p2 in segs:
            _add_glass_seg_v63(mb_glass, p1, p2, h, frame_mat=f_mat)
            colliders.extend(_segment_to_aabb_v63(p1, p2, half_thick=0.11, end_pad=0.02, col_type="glass_wall"))

    curve_pts = [scale_bp_pt(p) for p in bp["walls"]["atrium_north_balustrade_curved"]["points_m"]]
    for i in range(len(curve_pts) - 1):
        _add_glass_seg_v63(mb_glass, curve_pts[i], curve_pts[i + 1], 1.18, frame_mat="metal_champagne_gold")
        colliders.extend(_segment_to_aabb_v63(curve_pts[i], curve_pts[i + 1], half_thick=0.14, end_pad=0.04, col_type="glass_wall"))

    # 2E 120cm 霧面玻璃磚屏風（維持 1:1 高度 1.20m、位置 ×1.50、長度 ×1.38）
    gb_obj = bpy.data.objects.get("Rev4_GlassBrickScreen_2E_120cm")
    if gb_obj:
        gb_obj.location.x *= S_XY
        gb_obj.location.y *= S_XY
        gb_obj.scale.x *= 1.38
    gb = bp["walls"]["glass_block_screen_120cm"]
    g1, g2 = scale_bp_pt(gb["start_m"]), scale_bp_pt(gb["end_m"])
    gmx, gmy = (g1[0] + g2[0]) * 0.5, (g1[1] + g2[1]) * 0.5
    ratio_gb = 1.38 / S_XY
    g1_adj = [gmx + (g1[0] - gmx) * ratio_gb, gmy + (g1[1] - gmy) * ratio_gb]
    g2_adj = [gmx + (g2[0] - gmx) * ratio_gb, gmy + (g2[1] - gmy) * ratio_gb]
    colliders.extend(_segment_to_aabb_v63(g1_adj, g2_adj, half_thick=0.12, end_pad=0.02, col_type="glass_wall"))

    # 3e. 外圍 5F 落地玻璃帷幕牆（高 5.10m、暖砂矮窗台＋原木窗台蓋板＋雙橫檔）
    n_ext = len(ext_poly_bp)
    raw_ext = bp["building_envelope"]["exterior_polygon_m"]
    for i in range(n_ext):
        rp1, rp2 = raw_ext[i], raw_ext[(i + 1) % n_ext]
        p1, p2 = ext_poly_bp[i], ext_poly_bp[(i + 1) % n_ext]
        seg_len = math.hypot(p2[0] - p1[0], p2[1] - p1[1])
        if seg_len < 0.20:
            continue
        rmid_x, rmid_y = (rp1[0] + rp2[0]) * 0.5, (rp1[1] + rp2[1]) * 0.5
        if 46.8 < rmid_x < 58.9 and rmid_y > 36.5:
            continue
        _add_wall_seg(mb_walls, p1, p2, 0.26, 0.0, 0.36, "wall_concrete_light")
        _add_wall_seg(mb_walls, p1, p2, 0.31, 0.36, 0.036, "wood_oak_trim")
        _add_wall_seg(mb_walls, p1, p2, 0.28, CLEAR_H - 0.18, 0.18, "ext_alu_dark")
        _add_wall_seg(mb_walls, p1, p2, 0.20, CLEAR_H - 0.30, 0.12, "wood_oak_trim")
        x1, y1, _ = bp_to_bl_direct(p1[0], p1[1])
        x2, y2, _ = bp_to_bl_direct(p2[0], p2[1])
        dx, dy = x2 - x1, y2 - y1
        ang = math.atan2(dy, dx)
        cx, cy = (x1 + x2) * 0.5, (y1 + y2) * 0.5
        mb_glass.box_z0(cx, cy, FLOOR_ELEVATION_M + 0.36, seg_len, 0.032, CLEAR_H - 0.54, "ext_curtain_glass_b2f", rot_z=ang)
        n_m = max(1, int(round(seg_len / 2.10)))
        for k in range(n_m + 1):
            t = k / n_m
            mb_walls.box_z0(x1 + dx * t, y1 + dy * t, FLOOR_ELEVATION_M + 0.36, 0.068, 0.13, CLEAR_H - 0.54, "ext_alu_dark", rot_z=ang)
        for trans_z in (2.55, 3.85):
            mb_walls.box_z0(cx, cy, FLOOR_ELEVATION_M + trans_z, seg_len, 0.095, 0.05, "ext_alu_dark", rot_z=ang)
        colliders.extend(_segment_to_aabb_v63(p1, p2, half_thick=0.22, end_pad=0.05, col_type="exterior_wall"))

    # 中央挑空中庭三側防護碰撞與東西滿高落地玻璃
    for a1, a2, ht in (
        ([47.015, 38.005], [58.712, 38.005], 0.22),
        ([47.015, 20.225], [47.015, 38.005], 0.18),
        ([58.712, 20.225], [58.712, 38.005], 0.18),
    ):
        colliders.extend(_segment_to_aabb_v63(scale_bp_pt(a1), scale_bp_pt(a2), ht, 0.05, "glass_wall"))
    _add_glass_seg_v63(mb_glass, scale_bp_pt([47.066, 20.225]), scale_bp_pt([47.066, 38.005]), CLEAR_H, "metal_black_frame")
    _add_glass_seg_v63(mb_glass, scale_bp_pt([58.658, 20.225]), scale_bp_pt([58.658, 38.005]), CLEAR_H, "metal_black_frame")

    # 3f. 重建全部 64 扇高工藝旗艦北歐原木門與強化玻璃門（門楣齊頂至 4.53m / 5.10m，零細縫！）
    for dr in final_doors:
        dtype = dr["type"]
        dcx, dcy = dr["center_m"]
        dw = dr["total_width_m"]
        ew = dr["ew"]
        wkey = dr["wall_key"]
        wthk = max(0.12, dr["wall_thk"] * 1.12)
        dbx, dby, _ = bp_to_bl_direct(dcx, dcy)
        ang = 0.0 if ew else math.pi * 0.5
        bl_open = -dr["open_side_bp"]
        open_deg = float(dr.get("open_deg", 92.0))
        wall_top_z = CLEAR_H if wkey in ("unit_boundary_walls", "core_rc_walls") else INT_WALL_H
        t_mat = "wood_oak_wallpanel" if wkey == "core_rc_walls" else "wall_matte_ivory"

        if dtype == "fire_door_240cm":
            door_h = 2.72
            mb_walls.box_z0(dbx, dby, FLOOR_ELEVATION_M + door_h, 0.24, dw + 0.28, CLEAR_H - door_h, "wall_matte_ivory")
            _add_casing_v63(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, 0.24, "door_fire_satin", add_transom=False, top_z=CLEAR_H)
            leaf_w = dw * 0.5 - 0.04
            for sgn in (-1.0, 1.0):
                hx = dbx + math.cos(ang) * (sgn * (dw * 0.5 - 0.03))
                hy = dby + math.sin(ang) * (sgn * (dw * 0.5 - 0.03))
                leaf_rot = ang + (-sgn) * math.radians(open_deg)
                sign_dir = -sgn
                _add_local_box(mb_doors, hx, hy, leaf_rot, sign_dir * (leaf_w * 0.5), 0.0, 0.012, leaf_w, 0.054, door_h - 0.03, "door_fire_satin")
                vx = sign_dir * (leaf_w - 0.26)
                _add_local_box(mb_doors, hx, hy, leaf_rot, vx, 0.0, 1.10, 0.18, 0.060, 1.08, "door_glass_frosted")
                for face in (-1.0, 1.0):
                    _add_local_box(mb_doors, hx, hy, leaf_rot, sign_dir * (leaf_w * 0.55), face * 0.054, 1.00, leaf_w * 0.65, 0.036, 0.048, "door_hw_steel")
                for hz in (0.32, 1.35, door_h - 0.30):
                    _add_local_box(mb_doors, hx, hy, leaf_rot, sign_dir * 0.015, 0.0, hz, 0.028, 0.064, 0.115, "door_hw_steel")

        elif dtype in ("corridor_opening", "open_passage"):
            _add_casing_v63(mb_doors, mb_walls, dbx, dby, ang, dw, 2.62, wthk, "door_frame_oak",
                            add_transom=True, top_z=wall_top_z, transom_mat=t_mat)

        elif dtype == "sliding_door":
            door_h = 2.58
            _add_casing_v63(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, wthk, "door_frame_titanium",
                            add_transom=True, top_z=wall_top_z, transom_mat=t_mat)
            rail_y = -0.115
            _add_local_box(mb_doors, dbx, dby, ang, dw * 0.48, rail_y, door_h + 0.095, dw * 2.0 + 0.28, 0.038, 0.052, "door_frame_titanium")
            slide_offset = dw * 0.96
            leaf_cx = dbx + math.cos(ang) * slide_offset - math.sin(ang) * rail_y
            leaf_cy = dby + math.sin(ang) * slide_offset + math.cos(ang) * rail_y
            for rx in (-dw * 0.34, dw * 0.34):
                _add_local_box(mb_doors, leaf_cx, leaf_cy, ang, rx, 0.0, door_h - 0.01, 0.068, 0.058, 0.15, "door_hw_steel")
            lhx = leaf_cx - math.cos(ang) * (dw * 0.5)
            lhy = leaf_cy - math.sin(ang) * (dw * 0.5)
            _add_door_leaf_glass(mb_doors, lhx, lhy, ang, dw, door_h, "door_frame_titanium", "door_hw_gold", sign_dir=1.0)

        elif dtype == "double_swing":
            door_h = 2.64
            is_glass_wall = (wkey == "glass_partitions")
            _add_casing_v63(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, wthk, "door_frame_titanium",
                            add_transom=(not is_glass_wall), top_z=wall_top_z, transom_mat=t_mat)
            if is_glass_wall and wall_top_z > door_h + 0.08:
                # 玻璃隔間上方補齊透明玻璃氣窗
                _add_local_box(mb_glass, dbx, dby, ang, 0.0, 0.0, door_h + 0.06, dw, 0.015, wall_top_z - door_h - 0.10, "glass_clear_partition")
                _add_local_box(mb_glass, dbx, dby, ang, 0.0, 0.0, wall_top_z - 0.06, dw + 0.12, 0.062, 0.062, "metal_black_frame")
            leaf_w = max(0.75, dw * 0.5 - 0.03)
            open_rad = math.radians(open_deg)
            for sgn in (-1.0, 1.0):
                hx = dbx + math.cos(ang) * (sgn * (dw * 0.5 - 0.025))
                hy = dby + math.sin(ang) * (sgn * (dw * 0.5 - 0.025))
                leaf_rot = ang + (-sgn) * bl_open * open_rad
                _add_door_leaf_glass(mb_doors, hx, hy, leaf_rot, leaf_w, door_h - 0.02, "door_frame_titanium", "door_hw_gold", sign_dir=-sgn)
                stop_x = hx + math.cos(leaf_rot) * (-sgn * (leaf_w - 0.09))
                stop_y = hy + math.sin(leaf_rot) * (-sgn * (leaf_w - 0.09))
                mb_doors.box_z0(stop_x, stop_y, FLOOR_ELEVATION_M, 0.048, 0.048, 0.040, "door_hw_steel")

        else:
            door_h = 2.50 if dw < 1.30 else 2.58
            is_glass_wall = (wkey == "glass_partitions")
            frame_mat = "door_frame_titanium" if is_glass_wall else "door_frame_oak"
            _add_casing_v63(mb_doors, mb_walls, dbx, dby, ang, dw, door_h, wthk, frame_mat,
                            add_transom=(not is_glass_wall), top_z=wall_top_z, transom_mat=t_mat)
            if is_glass_wall and wall_top_z > door_h + 0.08:
                _add_local_box(mb_glass, dbx, dby, ang, 0.0, 0.0, door_h + 0.06, dw, 0.015, wall_top_z - door_h - 0.10, "glass_clear_partition")
                _add_local_box(mb_glass, dbx, dby, ang, 0.0, 0.0, wall_top_z - 0.06, dw + 0.12, 0.062, 0.062, "metal_black_frame")
            leaf_w = max(0.80, dw - 0.05)
            h_sgn = dr["hinge_side"]
            hx = dbx + math.cos(ang) * (h_sgn * (dw * 0.5 - 0.025))
            hy = dby + math.sin(ang) * (h_sgn * (dw * 0.5 - 0.025))
            open_rad = math.radians(open_deg)
            leaf_rot = ang + (-h_sgn) * bl_open * open_rad
            if is_glass_wall:
                _add_door_leaf_glass(mb_doors, hx, hy, leaf_rot, leaf_w, door_h - 0.02, "door_frame_titanium", "door_hw_steel", sign_dir=-h_sgn)
            else:
                wood_mat = "door_leaf_walnut" if dr["zone"] in ("2D", "2C") and dw >= 1.10 else "door_leaf_oak"
                _add_door_leaf_wood(mb_doors, hx, hy, leaf_rot, leaf_w, door_h - 0.02, wood_mat, sign_dir=-h_sgn)
            stop_x = hx + math.cos(leaf_rot) * (-h_sgn * (leaf_w - 0.09))
            stop_y = hy + math.sin(leaf_rot) * (-h_sgn * (leaf_w - 0.09))
            mb_doors.box_z0(stop_x, stop_y, FLOOR_ELEVATION_M, 0.045, 0.045, 0.038, "door_hw_steel")

    walls_obj = replace_obj("B5F_Walls_SolidAndFrames", mb_walls.build(uv_scale=0.5))
    replace_obj("B5F_Walls_GlassPartitions", mb_glass.build(uv_scale=0.5))
    replace_obj("B5F_Doors_NordicArch", mb_doors.build(uv_scale=1.0))
    print(f"[v6.3 ARCH] 全層實牆、落地玻璃隔間與 {len(final_doors)} 扇旗艦原木門重建完成（碰撞箱 {len(colliders)} 個）！")

    # =========================================================================
    # 4. 聚落保距 × 貼牆對齊重排 309 件 1:1 家具 ＋ 44 件燈具／AP ＋ 201 件園區外殼
    # =========================================================================
    furn_map = _reposition_furniture_v63(bp)
    _reposition_lighting_v63(furn_map)
    _scale_campus_exterior_v63()

    # 快速檢查 309 件家具中心是否誤撞實牆／柱體碰撞箱
    hits = []
    for name, o in furn_map.items():
        if name in WALL_FLUSH_SINGLES or name.startswith("Core_Elev_"):
            continue
        gx, gz = o.location.x, -o.location.y
        for c in colliders:
            if c["minX"] <= gx <= c["maxX"] and c["minZ"] <= gz <= c["maxZ"]:
                hits.append((name, round(gx, 2), round(gz, 2), c["type"]))
                break
    print(f"[v6.3 SANITY] 非貼牆家具中心落入碰撞箱數：{len(hits)} {hits[:10]}")

    # =========================================================================
    # 5. 更新 scene_manifest.json（156.02m × 62.16m，eyeHeight=1.48m）
    # =========================================================================
    _rebuild_manifest_v63(colliders)

    # =========================================================================
    # 6. 展開雙 UV2 並以 RTX 3070 Cycles OptiX 重烘雙 2K 暖原木光照貼圖！
    # =========================================================================
    wall_bake_targets = [o for o in (walls_obj, cols_obj) if o is not None]
    _unwrap_uv2_lightmap([floor_obj] + wall_bake_targets)

    scene = bpy.context.scene
    _configure_cycles_optix(scene, samples=48)
    _setup_world_sky(scene, use_hdri=True, hdri_strength=1.15)
    bake_rig = _create_temp_lighting_rig_v63()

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
    _bake_single_lightmap([floor_obj], "Lightmap_Floor_5F_v63", lm_floor_out, size=2048)
    _bake_single_lightmap(wall_bake_targets, "Lightmap_Walls_5F_v63", lm_walls_out, size=2048)

    _remove_temp_lights(bake_rig)
    for o in hidden_restore:
        o.hide_render = False
    bpy.context.view_layer.update()

    # =========================================================================
    # 7. 存回 .blend、匯出 BOTH office_5f.glb & campus_exterior.glb 並同步！
    # =========================================================================
    try:
        bpy.ops.file.pack_all()
    except Exception as e:
        print(f"[WARN] pack_all: {e}")

    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)

    col_office = bpy.data.collections.get("Office_5F")
    _export_collection_glb(col_office, OUT_OFFICE_GLB)
    _export_collection_glb(col_campus, OUT_CAMPUS_GLB)

    shutil.copy2(lm_floor_out, os.path.join(WEB_MODELS_DIR, "lightmap_floor_ceil.webp"))
    shutil.copy2(lm_walls_out, os.path.join(WEB_MODELS_DIR, "lightmap_walls.webp"))
    shutil.copy2(OUT_CAMPUS_GLB, os.path.join(WEB_MODELS_DIR, "campus_exterior.glb"))
    os.makedirs(os.path.dirname(PRE_DESKFIX_BAK), exist_ok=True)
    shutil.copy2(OUT_OFFICE_GLB, PRE_DESKFIX_BAK)
    print(f"[v6.3 REBUILD DONE] 雙 2K 光照貼圖與雙 GLB 匯出完成，總耗時 {time.time() - t_start:.1f} 秒！")


if __name__ == "__main__":
    main()
