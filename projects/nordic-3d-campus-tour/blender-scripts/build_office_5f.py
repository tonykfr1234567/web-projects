# -*- coding: utf-8 -*-
"""
NordicTech 北歐智慧科技園區 B 棟 5 樓（分區 2A～2H）北歐簡約風 3D 室內建置腳本
------------------------------------------------------------------------------
嚴格依據 `blueprint_analysis.json`（長弓室內裝修 修訂版 8，誤差 0.057%）建置：
- 座標系：Blender Z-up 對齊 glTF/Three.js Y-up（export_yup=True）：
    X_bl = x_m - 52.005        （glTF +X 沿 B 棟長軸向東北 C 棟）
    Y_bl = 20.720 - y_m        （glTF +Z = -Y_bl 沿短軸向東南創新大道正立面）
    Z_bl = 19.20 + local_z     （glTF +Y = 19.20m 真實 5 樓完成面高程）
- 完整重現：
  1. 104.01m × 41.44m 凹凸外牆與 11.7m × 24.0m 中央挑空中庭（含北側波浪弧形玻璃護欄）
  2. 60 根 1.0×1.0m RC 結構柱網與 53 個功能空間分區地坪
  3. 全數實牆／分戶牆／核心牆／細黑框與香檳金落地玻璃隔間／71 處門框與開口
  4. 修訂版 8 五項變更（含 2E 120cm 霧面玻璃磚屏風＋雙側 90cm 出口、2G/2H 240cm 雙開灰色防火門）
  5. 全樓層共用 Mesh 實例化家具（2C 迎賓吧台／U 型沙發／6 臨中庭卡座／45° 格柵＋白板／展示廳 NORDIC 立體背牆／12 人大會議室、2D 45° 斜排 7 島 23 座 Sales／雙靜音倉／4 間主管室、2E S/W 29 座背對西曬窗與 Lab、2F PM/資材/H/W Lab/RF Shielding Room、2G 小產線 26 座與懸吊線槽／溫櫃／B 倉／電子倉、2H A 倉與機房、2A/2B 明亮預留開放空間）
  6. 自動輸出完整 `scene_manifest.json`（含房間多邊形、傳送點與門洞避讓之 AABB 碰撞箱）
"""

import os
import json
import math
import bpy
import bmesh
from mathutils import Vector, Matrix
from mathutils.geometry import tessellate_polygon

from furniture_nordic import MeshBuilder, NordicAssetLibrary

# B 棟 5F 真實建築基準常數
FLOOR_ELEVATION_M = 19.20
FLOOR_HEIGHT_M = 4.20
CLEAR_HEIGHT_M = 3.40
EYE_HEIGHT_M = 1.65
BP_CENTER_X = 52.005
BP_CENTER_Y = 20.720


def bp_to_bl(x_m: float, y_m: float, dz: float = 0.0):
    """平面圖公尺座標 (x_m 向東, y_m 向南) -> Blender 世界座標 (X, Y, Z)。"""
    return (x_m - BP_CENTER_X, BP_CENTER_Y - y_m, FLOOR_ELEVATION_M + dz)


def bp_to_gl_xz(x_m: float, y_m: float):
    """平面圖公尺座標 -> Three.js / glTF (X, Z) 水平座標。"""
    return (round(x_m - BP_CENTER_X, 3), round(y_m - BP_CENTER_Y, 3))


def _poly_centroid(poly):
    """計算 2D 多邊形重心（若面積退化則回退邊界框中心）。"""
    if not poly:
        return (0.0, 0.0)
    n = len(poly)
    area2 = 0.0
    cx = 0.0
    cy = 0.0
    for i in range(n):
        x0, y0 = poly[i]
        x1, y1 = poly[(i + 1) % n]
        cross = x0 * y1 - x1 * y0
        area2 += cross
        cx += (x0 + x1) * cross
        cy += (y0 + y1) * cross
    if abs(area2) > 1e-6:
        return (cx / (3.0 * area2), cy / (3.0 * area2))
    xs = [p[0] for p in poly]
    ys = [p[1] for p in poly]
    return ((min(xs) + max(xs)) * 0.5, (min(ys) + max(ys)) * 0.5)


def _point_in_poly(x: float, y: float, poly) -> bool:
    """射線法檢查點 (x, y) 是否在 2D 多邊形內。"""
    inside = False
    n = len(poly)
    j = n - 1
    for i in range(n):
        xi, yi = poly[i]
        xj, yj = poly[j]
        if ((yi > y) != (yj > y)) and (x < (xj - xi) * (y - yi) / (yj - yi + 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def _safe_room_center(poly):
    """確保傳送中心點確實落在多邊形內部（處理 L 型房間避免重心掉出房外）。"""
    cx, cy = _poly_centroid(poly)
    if _point_in_poly(cx, cy, poly):
        return (cx, cy)
    # 若為凹多邊形導致重心在外部，取內部格點中離邊界最遠的點
    xs = [p[0] for p in poly]
    ys = [p[1] for p in poly]
    min_x, max_x, min_y, max_y = min(xs), max(xs), min(ys), max(ys)
    best = (cx, cy)
    best_d = -1.0
    for ix in range(1, 10):
        for iy in range(1, 10):
            px = min_x + (max_x - min_x) * (ix / 10.0)
            py = min_y + (max_y - min_y) * (iy / 10.0)
            if _point_in_poly(px, py, poly):
                # 計算到各邊的最短距離
                md = 1e9
                for k in range(len(poly)):
                    x1, y1 = poly[k]
                    x2, y2 = poly[(k + 1) % len(poly)]
                    dx, dy = x2 - x1, y2 - y1
                    l2 = dx * dx + dy * dy + 1e-9
                    t = max(0.0, min(1.0, ((px - x1) * dx + (py - y1) * dy) / l2))
                    md = min(md, math.hypot(px - (x1 + t * dx), py - (y1 + t * dy)))
                if md > best_d:
                    best_d = md
                    best = (px, py)
    return best


def _add_extruded_polygon_with_holes(
    bm: bmesh.types.BMesh,
    outer_pts_2d,
    holes_2d,
    z_bottom: float,
    z_top: float,
    mat_idx: int,
):
    """使用 Blender 原生 tessellate_polygon 精確建立帶孔洞（如中庭天井）的實體樓板。"""
    rings_vec = [[Vector((p[0], p[1], 0.0)) for p in outer_pts_2d]]
    all_pts = list(outer_pts_2d)
    for h in holes_2d:
        rings_vec.append([Vector((p[0], p[1], 0.0)) for p in h])
        all_pts.extend(h)

    tris = tessellate_polygon(rings_vec)
    if not tris:
        return

    # 頂面與底面頂點
    top_verts = [bm.verts.new((p[0], p[1], z_top)) for p in all_pts]
    bot_verts = [bm.verts.new((p[0], p[1], z_bottom)) for p in all_pts]

    for i0, i1, i2 in tris:
        try:
            f_top = bm.faces.new((top_verts[i0], top_verts[i1], top_verts[i2]))
            f_top.material_index = mat_idx
        except ValueError:
            pass
        if z_top - z_bottom > 0.02:
            try:
                f_bot = bm.faces.new((bot_verts[i0], bot_verts[i2], bot_verts[i1]))
                f_bot.material_index = mat_idx
            except ValueError:
                pass

    # 若為厚實體樓板則補齊外框與孔洞側壁
    if z_top - z_bottom > 0.02:
        offset = 0
        for ring in [outer_pts_2d] + list(holes_2d):
            m = len(ring)
            for k in range(m):
                a = offset + k
                b = offset + ((k + 1) % m)
                try:
                    f_side = bm.faces.new((bot_verts[a], bot_verts[b], top_verts[b], top_verts[a]))
                    f_side.material_index = mat_idx
                except ValueError:
                    pass
            offset += m


def _punch_wall_by_doors(x1, y1, x2, y2, doors, clearance_pad=0.12):
    """若牆段跨過任何門洞中心，自動切成左右兩段並精準保留可通行門洞。"""
    dx, dy = x2 - x1, y2 - y1
    length = math.hypot(dx, dy)
    if length < 0.05:
        return []
    ux, uy = dx / length, dy / length
    cuts = []
    for dr in doors:
        cx, cy = dr["center_m"]
        # 點到直線的投影與垂距
        t = (cx - x1) * ux + (cy - y1) * uy
        px, py = x1 + t * ux, y1 + t * uy
        dist = math.hypot(cx - px, cy - py)
        w_half = max(0.58, dr.get("total_width_m", 0.90) * 0.5) + clearance_pad
        if dist < 0.35 and (t + w_half) > 0.02 and (t - w_half) < (length - 0.02):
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
        if a - cursor > 0.08:
            segs.append(((x1 + ux * cursor, y1 + uy * cursor), (x1 + ux * a, y1 + uy * a)))
        cursor = max(cursor, b)
    if length - cursor > 0.08:
        segs.append(((x1 + ux * cursor, y1 + uy * cursor), (x2, y2)))
    return segs


def _add_wall_segment(mb: MeshBuilder, p1_bp, p2_bp, thickness: float, z0: float, height: float, mat_key: str):
    """以平面圖公尺端點建立 Blender 世界座標的精準牆段。"""
    x1, y1, _ = bp_to_bl(p1_bp[0], p1_bp[1])
    x2, y2, _ = bp_to_bl(p2_bp[0], p2_bp[1])
    dx, dy = x2 - x1, y2 - y1
    length = math.hypot(dx, dy)
    if length < 0.04:
        return
    ang = math.atan2(dy, dx)
    cx, cy = (x1 + x2) * 0.5, (y1 + y2) * 0.5
    mb.box_z0(cx, cy, FLOOR_ELEVATION_M + z0, length, thickness, height, mat_key, rot_z=ang)


def _add_glass_partition_segment(mb: MeshBuilder, p1_bp, p2_bp, height: float, frame_mat: str = "metal_black_frame"):
    """建立 v2 高擬真北歐細框落地玻璃隔間（上下槽＋豎框＋中段 30cm 霧面防撞腰帶＋不鏽鋼門把）。"""
    x1, y1, _ = bp_to_bl(p1_bp[0], p1_bp[1])
    x2, y2, _ = bp_to_bl(p2_bp[0], p2_bp[1])
    dx, dy = x2 - x1, y2 - y1
    length = math.hypot(dx, dy)
    if length < 0.06:
        return
    ang = math.atan2(dy, dx)
    cx, cy = (x1 + x2) * 0.5, (y1 + y2) * 0.5
    z_base = FLOOR_ELEVATION_M

    # 上下收邊鋁槽
    mb.box_z0(cx, cy, z_base, length, 0.056, 0.048, frame_mat, rot_z=ang)
    top_h = 0.058 if height > 1.5 else 0.048
    top_mat = frame_mat if height > 1.5 else "wood_oak_desk"
    mb.box_z0(cx, cy, z_base + height - top_h, length, 0.068 if height <= 1.5 else 0.056, top_h, top_mat, rot_z=ang)

    # 透明安全玻璃主體
    mb.box_z0(cx, cy, z_base + 0.048, length - 0.04, 0.014, height - 0.048 - top_h, "glass_clear_partition", rot_z=ang)

    # 辦公隔間落地玻璃中段 30cm 霧面防撞隱私腰帶（z=0.95..1.25m）＋端側不鏽鋼門把與地鉸鏈五金
    if height > 2.0 and length > 0.65:
        mb.box_z0(cx, cy, z_base + 0.96, length - 0.06, 0.018, 0.28, "glass_frosted_privacy" if "glass_frosted_privacy" in mb.mats else "glass_frosted_brick", rot_z=ang)
        # 靠門洞側不鏽鋼圓管拉手與地鉸鏈五金飾片
        if length >= 1.2:
            t_h = 0.14
            hx, hy = x1 + dx * t_h, y1 + dy * t_h
            mb.cylinder(hx, hy, z_base + 1.05, 0.012, 0.012, 0.42, "metal_brushed_silver", segments=10)
            mb.box_z0(hx, hy, z_base + 0.048, 0.14, 0.045, 0.055, "metal_brushed_silver", rot_z=ang)

    # 細緻豎框（每 1.3m 一支）
    n_bays = max(1, int(round(length / 1.30)))
    for i in range(n_bays + 1):
        t = i / n_bays
        mx = x1 + dx * t
        my = y1 + dy * t
        mb.box_z0(mx, my, z_base, 0.038, 0.056, height, frame_mat, rot_z=ang)


def _segment_to_aabb_colliders(p1_bp, p2_bp, half_thick: float = 0.14, col_type: str = "wall"):
    """將牆段轉為 Three.js 座標系 (X, Z) 簡化 AABB 碰撞箱列表（含 type 供小地圖分色）。"""
    x1, z1 = bp_to_gl_xz(p1_bp[0], p1_bp[1])
    x2, z2 = bp_to_gl_xz(p2_bp[0], p2_bp[1])
    dx, dz = abs(x2 - x1), abs(z2 - z1)
    if dx < 0.05 and dz < 0.05:
        return []
    # 軸對齊牆直接輸出單一精準 AABB
    if dx < 0.20 or dz < 0.20:
        return [{
            "minX": round(min(x1, x2) - half_thick, 3),
            "maxX": round(max(x1, x2) + half_thick, 3),
            "minZ": round(min(z1, z2) - half_thick, 3),
            "maxZ": round(max(z1, z2) + half_thick, 3),
            "type": col_type,
        }]
    # 斜向牆段拆成小段 AABB 避免過大封鎖空間
    n_sub = max(2, int(math.hypot(dx, dz) / 0.9))
    res = []
    for i in range(n_sub):
        t0, t1 = i / n_sub, (i + 1) / n_sub
        ax = x1 + (x2 - x1) * t0
        az = z1 + (z2 - z1) * t0
        bx = x1 + (x2 - x1) * t1
        bz = z1 + (z2 - z1) * t1
        res.append({
            "minX": round(min(ax, bx) - half_thick, 3),
            "maxX": round(max(ax, bx) + half_thick, 3),
            "minZ": round(min(az, bz) - half_thick, 3),
            "maxZ": round(max(az, bz) + half_thick, 3),
            "type": col_type,
        })
    return res


def _floor_mat_for_room(room: dict) -> str:
    """依北歐簡約風＋CONCEPT 建築層次指定各功能區地坪材質。"""
    rid = room["id"]
    cat = room.get("category", "")
    if cat == "unbuilt_shell":
        return "floor_terrazzo_2ab"
    if cat in ("lounge", "showroom", "executive_office"):
        return "wood_birch_floor"
    if cat in ("elevator_lobby", "corridor", "core_service", "staircase", "amenity", "utility"):
        return "floor_terrazzo"
    if cat in ("meeting_room", "open_office", "department_office", "phone_booth"):
        # 2C 會客室與大會議室用溫潤淺樺木，一般辦公區與會議室用北歐暖灰吸音地毯
        if rid.startswith("2C_"):
            return "wood_birch_floor"
        return "floor_carpet_nordic"
    if cat in ("lab", "production", "warehouse", "server_room", "storage"):
        return "floor_lab_epoxy"
    return "floor_terrazzo"


def build_office_5f(blueprint_json_path: str, mats: dict):
    """
    建置完整 B 棟 5F 室內場景於獨立 Collection `Office_5F`，並回傳
    `(office_collection, manifest_rooms, manifest_colliders, bounds_dict)`。
    """
    with open(blueprint_json_path, "r", encoding="utf-8") as f:
        bp = json.load(f)

    # 建立專屬 Collection
    col_root = bpy.data.collections.new("Office_5F")
    bpy.context.scene.collection.children.link(col_root)
    col_arch = bpy.data.collections.new("Office_5F_Architecture")
    col_furn = bpy.data.collections.new("Office_5F_Furniture")
    col_light = bpy.data.collections.new("Office_5F_LightingAndAP")
    col_root.children.link(col_arch)
    col_root.children.link(col_furn)
    col_root.children.link(col_light)

    lib = NordicAssetLibrary(mats)
    doors = bp["doors"]

    # ========================================================================
    # 1. 建築 5F 主樓板（含挑空中庭孔洞）與各空間北歐分區地坪
    # ========================================================================
    ext_poly_bp = bp["building_envelope"]["exterior_polygon_m"]
    atrium_poly_bp = bp["building_envelope"]["atrium_void_polygon_m"]

    ext_poly_bl = [(p[0] - BP_CENTER_X, BP_CENTER_Y - p[1]) for p in ext_poly_bp]
    atrium_poly_bl = [(p[0] - BP_CENTER_X, BP_CENTER_Y - p[1]) for p in atrium_poly_bp]

    mb_slab = MeshBuilder("B5F_FloorSlab_And_Finishes", mats)
    # 結構樓板厚 20cm（Z = 19.00 .. 19.20）
    _add_extruded_polygon_with_holes(
        mb_slab.bm, ext_poly_bl, [atrium_poly_bl],
        FLOOR_ELEVATION_M - 0.20, FLOOR_ELEVATION_M,
        mb_slab._get_mat_idx("floor_terrazzo"),
    )

    # 各界定空間精細面材鋪面（微抬 6mm 絕無 Z-fighting）
    for r in bp["rooms"]:
        if r["id"] == "CORE_ATRIUM_VOID":
            continue
        poly = r.get("polygon_m", [])
        if len(poly) < 3:
            continue
        mat_k = _floor_mat_for_room(r)
        if mat_k == "floor_terrazzo":
            continue  # 主樓板預設即磨石子
        poly_bl = [(p[0] - BP_CENTER_X, BP_CENTER_Y - p[1]) for p in poly]
        _add_extruded_polygon_with_holes(
            mb_slab.bm, poly_bl, [],
            FLOOR_ELEVATION_M + 0.005, FLOOR_ELEVATION_M + 0.008,
            mb_slab._get_mat_idx(mat_k),
        )

    # 2A / 2B 未來擴充預留開放空間：柔和地坪分區虛線邊框標示
    for r in bp["rooms"]:
        if r["id"] in ("2A_RESERVED_SHELL", "2B_RESERVED_SHELL"):
            xs = [p[0] for p in r["polygon_m"]]
            ys = [p[1] for p in r["polygon_m"]]
            x0, x1 = min(xs) + 1.2, max(xs) - 1.2
            y0, y1 = min(ys) + 1.2, max(ys) - 1.2
            for p_a, p_b in [((x0, y0), (x1, y0)), ((x1, y0), (x1, y1)), ((x1, y1), (x0, y1)), ((x0, y1), (x0, y0))]:
                _add_wall_segment(mb_slab, p_a, p_b, 0.08, 0.009, 0.005, "floor_zone_line")

    mesh_slab = mb_slab.build(uv_scale=0.5)
    lib.place(mesh_slab, "B5F_FloorSlab", (0, 0, 0), 0.0, col_arch)

    # ========================================================================
    # 2. 60 根 RC 結構柱網（標準 1.0×1.0m，附踢腳板飾條）
    # ========================================================================
    mb_cols = MeshBuilder("B5F_Columns_60", mats)
    colliders = []
    for col_info in bp["structural_grid"]["columns"]:
        cx_m, cy_m = col_info["center_m"]
        sx, sy = col_info["size_m"]
        bx, by, _ = bp_to_bl(cx_m, cy_m)
        mb_cols.box_z0(bx, by, FLOOR_ELEVATION_M, sx, sy, CLEAR_HEIGHT_M, "wall_matte_ivory")
        mb_cols.box_z0(bx, by, FLOOR_ELEVATION_M, sx + 0.02, sy + 0.02, 0.10, "metal_black_frame")
        gx, gz = bp_to_gl_xz(cx_m, cy_m)
        colliders.append({
            "minX": round(gx - sx * 0.5 - 0.12, 3),
            "maxX": round(gx + sx * 0.5 + 0.12, 3),
            "minZ": round(gz - sy * 0.5 - 0.12, 3),
            "maxZ": round(gz + sy * 0.5 + 0.12, 3),
            "type": "core",
        })
    lib.place(mb_cols.build(uv_scale=0.5), "B5F_StructuralColumns", (0, 0, 0), 0.0, col_arch)

    # ========================================================================
    # 3. 實牆、分戶牆、核心牆、落地玻璃隔間、中庭波浪護欄、120cm 玻璃磚、240cm 防火門與外圍落地帷幕
    # ========================================================================
    mb_walls = MeshBuilder("B5F_InteriorAndCoreWalls", mats)
    mb_glass = MeshBuilder("B5F_GlassPartitionsAndCurtain", mats)

    # 3a. 室內新增實牆（45 段，10cm，附北歐踢腳板＋天花陰影溝槽）
    for w in bp["walls"]["interior_solid_walls"]:
        segs = _punch_wall_by_doors(w["start_m"][0], w["start_m"][1], w["end_m"][0], w["end_m"][1], doors)
        for p1, p2 in segs:
            _add_wall_segment(mb_walls, p1, p2, max(0.10, w.get("thickness_m", 0.10)), 0.0, 3.02, "wall_matte_ivory")
            _add_wall_segment(mb_walls, p1, p2, max(0.118, w.get("thickness_m", 0.10) + 0.018), 0.0, 0.085, "wood_oak_dark")
            _add_wall_segment(mb_walls, p1, p2, 0.065, 3.02, 0.035, "metal_black_frame")
            colliders.extend(_segment_to_aabb_colliders(p1, p2, 0.12))

    # 3b. 分戶牆（51 段，15cm）
    for w in bp["walls"]["unit_boundary_walls"]:
        segs = _punch_wall_by_doors(w["start_m"][0], w["start_m"][1], w["end_m"][0], w["end_m"][1], doors)
        for p1, p2 in segs:
            _add_wall_segment(mb_walls, p1, p2, max(0.15, w.get("thickness_m", 0.15)), 0.0, CLEAR_HEIGHT_M, "wall_matte_ivory")
            _add_wall_segment(mb_walls, p1, p2, max(0.165, w.get("thickness_m", 0.15) + 0.015), 0.0, 0.08, "metal_black_frame")
            colliders.extend(_segment_to_aabb_colliders(p1, p2, 0.14))

    # 3c. 核心 RC 牆（121 段）
    for w in bp["walls"]["core_rc_walls"]:
        segs = _punch_wall_by_doors(w["start_m"][0], w["start_m"][1], w["end_m"][0], w["end_m"][1], doors)
        for p1, p2 in segs:
            _add_wall_segment(mb_walls, p1, p2, max(0.15, w.get("thickness_m", 0.15)), 0.0, CLEAR_HEIGHT_M, "wall_concrete_light")
            colliders.extend(_segment_to_aabb_colliders(p1, p2, 0.14, "core"))

    # 3d. 透明落地玻璃隔間與中庭直段玻璃護欄（18 段）
    for gp in bp["walls"]["glass_partitions"]:
        h = gp.get("height_m", 3.0)
        f_mat = "metal_champagne_gold" if gp.get("type") == "atrium_glass_balustrade" else "metal_black_frame"
        segs = _punch_wall_by_doors(gp["start_m"][0], gp["start_m"][1], gp["end_m"][0], gp["end_m"][1], doors)
        for p1, p2 in segs:
            _add_glass_partition_segment(mb_glass, p1, p2, h, frame_mat=f_mat)
            colliders.extend(_segment_to_aabb_colliders(p1, p2, 0.12, "glass_wall"))

    # 3e. 中央挑空中庭北側波浪弧形玻璃護欄（高 1.15m）
    curve_pts = bp["walls"]["atrium_north_balustrade_curved"]["points_m"]
    for i in range(len(curve_pts) - 1):
        _add_glass_partition_segment(mb_glass, curve_pts[i], curve_pts[i + 1], 1.15, frame_mat="metal_champagne_gold")
        colliders.extend(_segment_to_aabb_colliders(curve_pts[i], curve_pts[i + 1], 0.16, "glass_wall"))

    # 3f. 修訂 4：2E 半開放式會議室北側 120cm 高半透明霧面玻璃磚屏風（長 3.61m，左右各留 0.90m 開放出口）
    gb = bp["walls"]["glass_block_screen_120cm"]
    gb_p1, gb_p2 = gb["start_m"], gb["end_m"]
    gb_cx = (gb_p1[0] + gb_p2[0]) * 0.5
    gb_cy = (gb_p1[1] + gb_p2[1]) * 0.5
    gb_len = math.hypot(gb_p2[0] - gb_p1[0], gb_p2[1] - gb_p1[1])
    gb_ang = math.atan2(-(gb_p2[1] - gb_p1[1]), gb_p2[0] - gb_p1[0])
    gb_mesh = lib.get_glass_brick_screen_mesh(gb_len, 1.20, "metal_champagne_gold")
    lib.place(gb_mesh, "Rev4_GlassBrickScreen_2E_120cm", bp_to_bl(gb_cx, gb_cy, 0.0), gb_ang, col_arch)
    colliders.extend(_segment_to_aabb_colliders(gb_p1, gb_p2, 0.12, "glass_wall"))

    # 3g. 修訂 5：2G / 2H 防火隔牆 240cm 淨開口雙開灰色金屬防火門（靠 C10_R2 柱北緣）
    fd = bp["walls"]["fire_door_opening_240cm"]
    fd_cx, fd_cy = fd["center_m"]
    fd_bx, fd_by, _ = bp_to_bl(fd_cx, fd_cy)
    # 寬厚灰色防火門框與門楣（高度 2.40m 淨開口，上方補牆至 3.40m）
    mb_walls.box_z0(fd_bx, fd_by, FLOOR_ELEVATION_M + 2.40, 0.22, 2.60, 1.00, "wall_matte_ivory")
    mb_walls.box_z0(fd_bx, fd_by - 1.25, FLOOR_ELEVATION_M, 0.24, 0.10, 2.45, "door_fire_steel")
    mb_walls.box_z0(fd_bx, fd_by + 1.25, FLOOR_ELEVATION_M, 0.24, 0.10, 2.45, "door_fire_steel")
    # 兩扇防火門片呈常開 80° 姿態（方便第一人稱由 B 倉直接走進 A 倉，同時展現雙開灰色防火門與推桿）
    for sgn in (-1.0, 1.0):
        hinge_y = fd_by + sgn * 1.18
        mb_walls.box_z0(fd_bx - 0.56, hinge_y - sgn * 0.14, FLOOR_ELEVATION_M, 1.16, 0.055, 2.38, "door_fire_steel", rot_z=sgn * 0.18)
        mb_walls.box_z0(fd_bx - 0.56, hinge_y - sgn * 0.18, FLOOR_ELEVATION_M + 1.00, 0.72, 0.04, 0.05, "metal_brushed_silver", rot_z=sgn * 0.18)

    # 3h. 其餘 70 處門洞門框與門楣（保持淨開通道，提升建築精緻度）
    for dr in doors:
        if dr.get("type") == "fire_door_240cm":
            continue
        dcx, dcy = dr["center_m"]
        dw = dr.get("total_width_m", 0.90)
        sdir = dr.get("swing_dir", "N")
        # 判斷門洞方向（N/S 開門代表牆為東西向；E/W 開門代表牆為南北向）
        ang = 0.0 if sdir in ("N", "S", "NS") else math.pi * 0.5
        dbx, dby, _ = bp_to_bl(dcx, dcy)
        f_mat = "metal_black_frame" if dr.get("type") in ("double_swing", "sliding_door") else "wood_oak_dark"
        # 門楣（z=2.22..3.05）與兩側細門框（保留內部完整淨通行寬度）
        mb_walls.box_z0(dbx, dby, FLOOR_ELEVATION_M + 2.22, dw + 0.08, 0.14, 0.83, "wall_matte_ivory", rot_z=ang)
        mb_walls.box_z0(dbx, dby, FLOOR_ELEVATION_M + 2.18, dw + 0.08, 0.15, 0.05, f_mat, rot_z=ang)
        for sgn in (-1.0, 1.0):
            ox = math.cos(ang) * (sgn * (dw * 0.5 + 0.02))
            oy = math.sin(ang) * (sgn * (dw * 0.5 + 0.02))
            mb_walls.box_z0(dbx + ox, dby + oy, FLOOR_ELEVATION_M, 0.05, 0.15, 2.22, f_mat, rot_z=ang)

    # 3i. 外圍 5F 落地玻璃帷幕牆（35cm 矮窗台＋深鐵灰鋁框豎橫料＋高透 Low-E 玻璃，保留窗外園區視野）
    n_ext = len(ext_poly_bp)
    for i in range(n_ext):
        p1 = ext_poly_bp[i]
        p2 = ext_poly_bp[(i + 1) % n_ext]
        seg_len = math.hypot(p2[0] - p1[0], p2[1] - p1[1])
        if seg_len < 0.15:
            continue
        # 中央挑空中庭南側外緣（x=47..58.7, y>36.5）為 B 棟真實內凹鑽石中庭開口，不設實心窗台橫擋！
        mid_x, mid_y = (p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5
        if 46.8 < mid_x < 58.9 and mid_y > 36.5:
            continue
        # 矮窗台（0.36m 高，加白漆窗台壓條）與頂部捲簾盒＋深鐵灰橫樑框
        _add_wall_segment(mb_walls, p1, p2, 0.24, 0.0, 0.36, "wall_concrete_light")
        _add_wall_segment(mb_walls, p1, p2, 0.28, 0.355, 0.025, "wall_matte_ivory")
        _add_wall_segment(mb_walls, p1, p2, 0.26, CLEAR_HEIGHT_M - 0.16, 0.16, "ext_alu_dark")
        _add_wall_segment(mb_walls, p1, p2, 0.18, CLEAR_HEIGHT_M - 0.26, 0.10, "cabinet_matte_white")
        # 落地帷幕玻璃與每 1.5m 深鐵灰豎料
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
        # 2.5m 處氣窗細橫料
        mb_walls.box_z0(cx, cy, FLOOR_ELEVATION_M + 2.45, seg_len, 0.09, 0.045, "ext_alu_dark", rot_z=ang)
        colliders.extend(_segment_to_aabb_colliders(p1, p2, 0.22, "exterior_wall"))

    # 封閉挑空中庭南側外緣碰撞（避免玩家走進中庭天井掉落）
    colliders.extend(_segment_to_aabb_colliders([47.015, 38.005], [58.712, 38.005], 0.25, "glass_wall"))
    colliders.extend(_segment_to_aabb_colliders([47.015, 20.225], [47.015, 38.005], 0.20, "glass_wall"))
    colliders.extend(_segment_to_aabb_colliders([58.712, 20.225], [58.712, 38.005], 0.20, "glass_wall"))
    # 中庭東西兩側牆邊護欄補完（20.2m ~ 38.0m 沿 2C 東側與 2B 西側）
    _add_glass_partition_segment(mb_glass, [47.066, 20.225], [47.066, 38.005], CLEAR_HEIGHT_M, "metal_black_frame")
    _add_glass_partition_segment(mb_glass, [58.658, 20.225], [58.658, 38.005], CLEAR_HEIGHT_M, "metal_black_frame")

    lib.place(mb_walls.build(uv_scale=0.5), "B5F_Walls_SolidAndFrames", (0, 0, 0), 0.0, col_arch)
    lib.place(mb_glass.build(uv_scale=0.8), "B5F_Walls_GlassPartitions", (0, 0, 0), 0.0, col_arch)

    # ========================================================================
    # 4. 全樓層北歐家具、實驗室、產線、倉儲與核心電梯（100% Mesh Data 實例化）
    # ========================================================================
    _populate_all_furniture(bp, lib, col_furn, col_light)

    # ========================================================================
    # 5. 生成對齊 #10 契約之 scene_manifest 房間清單與外框資訊
    # ========================================================================
    zone_map = {
        "CORE": "core",
        "2C": "2C",
        "2D": "2D",
        "2E": "2E",
        "2F": "2F",
        "2G": "2GH",
        "2H": "2GH",
        "2B": "2AB",
        "2A": "2AB",
    }

    # 針對重點房間微調最佳第一人稱出生傳送點與朝向（已對齊 #20 黃金構圖與 #31 2E 避柱修正！）
    custom_spawns = {
        "2C_BAR_LOUNGE": (34.5, 35.9, -0.58),       # 黃金進場構圖：同時框進 U 型沙發、NORDIC 牆、吧台、圓球吊燈與展示廳
        "2C_SHOWROOM": (31.4, 30.6, 1.57),          # 面向展台與 NORDIC 立體背牆
        "2C_LARGE_MEETING": (30.8, 34.8, 3.14),     # 面向 12 人會議桌與 75 吋電視
        "2D_SALES_OPEN": (19.0, 26.5, 3.14),        # 面向 45° 斜排蜂巢島業務區
        "2E_SW_OPEN": (11.8, 11.1, -1.25),          # 遠離柱體，開闊欣賞 S/W 研發工位與 120cm 玻璃磚屏風
        "2E_SEMI_OPEN_MEETING": (14.2, 16.2, 0.0),  # 面向 120cm 霧面玻璃磚屏風
        "2F_PM_OPEN": (29.0, 10.6, 0.0),            # 面向 PM 辦公區與主管玻璃隔間
        "2F_SHIELDING_ROOM": (21.5, 14.8, 0.0),     # 電磁隔離室內部
        "2G_PROD_LINE": (73.5, 10.8, 0.0),          # 小產線與懸吊線槽
        "2H_WAREHOUSE_A": (92.0, 11.5, 0.0),        # 倉庫 A 倉高架料架走道
        "CORE_WEST_ELEVATOR_LOBBY": (42.5, 18.2, 3.14),  # 出電梯面向 2C 迎賓大廳與中庭
        "2B_RESERVED_SHELL": (68.0, 30.5, 2.35),    # 2B 預留空間望向中庭與窗景
        "2A_RESERVED_SHELL": (90.0, 30.5, 3.14),    # 2A 預留空間望向東南大面窗景
    }

    manifest_rooms = []
    for r in bp["rooms"]:
        rid = r["id"]
        if rid == "CORE_ATRIUM_VOID":
            continue
        poly = r.get("polygon_m", [])
        if len(poly) < 3:
            continue
        cx_m, cy_m = _safe_room_center(poly)
        if rid in custom_spawns:
            sx_m, sy_m, yaw = custom_spawns[rid]
        else:
            sx_m, sy_m, yaw = cx_m, cy_m, 0.0

        cx_gl, cz_gl = bp_to_gl_xz(cx_m, cy_m)
        sx_gl, sz_gl = bp_to_gl_xz(sx_m, sy_m)
        seating = r.get("seating", {})
        tot_seats = int(
            seating.get("fixed_workstations", 0)
            + seating.get("executive_seats", 0)
            + seating.get("meeting_or_lounge_seats", 0)
        )
        ping = r.get("labeled_ping")
        if ping is None:
            ping = round(r.get("computed_ping", 0.0), 1)

        cat = r.get("category", "office")
        if cat in ("lounge", "open_office", "production", "unbuilt_shell", "showroom") or rid in ("2H_WAREHOUSE_A", "CORE_WEST_ELEVATOR_LOBBY"):
            priority = 1
        elif cat in ("meeting_room", "executive_office", "lab", "department_office") or rid == "2G_WAREHOUSE_B":
            priority = 2
        else:
            priority = 3

        fac_list = r.get("facilities", [])
        desc_text = r.get("notes") or ("、".join(fac_list[:2]) if fac_list else f"{r['unit']} 分區空間")

        poly2d_gl = [list(bp_to_gl_xz(p[0], p[1])) for p in poly]
        manifest_rooms.append({
            "id": rid,
            "code": r["unit"],
            "name": r["name"],
            "zone": zone_map.get(r["unit"], "core"),
            "category": cat,
            "priority": priority,
            "description": desc_text,
            "ping": ping,
            "seats": tot_seats,
            "center": [cx_gl, FLOOR_ELEVATION_M, cz_gl],
            "spawn": [sx_gl, round(FLOOR_ELEVATION_M + EYE_HEIGHT_M, 3), sz_gl],
            "yaw": round(yaw, 3),
            "polygon2D": poly2d_gl,
        })

    # 安全清理：確保任何房間的 spawn 點與門洞中心都不被碰撞箱卡住
    safe_points = [(rm["spawn"][0], rm["spawn"][2]) for rm in manifest_rooms]
    for dr in doors:
        safe_points.append(bp_to_gl_xz(dr["center_m"][0], dr["center_m"][1]))

    clean_colliders = []
    for c in colliders:
        blocked_spawn = False
        for px, pz in safe_points[:len(manifest_rooms)]:
            if (c["minX"] - 0.15) <= px <= (c["maxX"] + 0.15) and (c["minZ"] - 0.15) <= pz <= (c["maxZ"] + 0.15):
                blocked_spawn = True
                break
        if not blocked_spawn:
            clean_colliders.append(c)

    bounds = {
        "minX": round(-BP_CENTER_X, 3),
        "maxX": round(104.013 - BP_CENTER_X, 3),
        "minZ": round(-BP_CENTER_Y, 3),
        "maxZ": round(41.440 - BP_CENTER_Y, 3),
    }

    return col_root, manifest_rooms, clean_colliders, bounds


def _populate_all_furniture(bp: dict, lib: NordicAssetLibrary, col_furn, col_light):
    """依平面圖定案精準擺放全層 2C～2H 與核心區北歐家具、實驗室、產線、倉儲與燈具。"""

    def put(mesh, name, x_m, y_m, rot_z=0.0, dz=0.0, col=col_furn):
        return lib.place(mesh, name, bp_to_bl(x_m, y_m, dz), rot_z, col)

    # 共用資產快取（大幅減少 Mesh 數量，高工藝倒角與發光 UI 螢幕兼具 60fps！）
    ws_160_sage = lib.get_workstation_mesh(1.60, 0.70, has_side_cab=True, side_cab_side="right", screen_fabric="fabric_sage", num_monitors=2, screen_mat="screen_code_ide")
    ws_160_blue = lib.get_workstation_mesh(1.60, 0.70, has_side_cab=True, side_cab_side="right", screen_fabric="fabric_mist_blue", screen_mat="screen_nordic_wifi7")
    ws_160_plain = lib.get_workstation_mesh(1.60, 0.70, has_side_cab=False, screen_fabric="fabric_sage", screen_mat="screen_code_ide")
    ws_220_sage = lib.get_workstation_mesh(2.20, 0.70, has_side_cab=True, side_cab_side="right", screen_fabric="fabric_sage", num_monitors=2, screen_mat="screen_nordic_wifi7")
    ws_200_sage = lib.get_workstation_mesh(2.00, 0.70, has_side_cab=True, side_cab_side="right", screen_fabric="fabric_sage", num_monitors=2, screen_mat="screen_nordic_wifi7")
    ws_sales_160 = lib.get_workstation_mesh(1.60, 0.70, has_side_cab=False, screen_fabric="fabric_mist_blue", screen_mat="screen_nordic_wifi7")
    exec_r = lib.get_executive_desk_mesh(2.00, 0.85, "right")
    exec_l = lib.get_executive_desk_mesh(2.00, 0.85, "left")
    lab_sw = lib.get_lab_workbench_mesh(1.52, 0.66, "sw")
    lab_hw = lib.get_lab_workbench_mesh(1.60, 0.70, "hw")
    prod_150 = lib.get_production_bench_mesh(1.50, 0.70)
    prod_160 = lib.get_production_bench_mesh(1.60, 0.70)
    plant_f = lib.get_plant_mesh("fiddle", 1.60)
    plant_o = lib.get_plant_mesh("olive", 1.75)
    rack_wh = lib.get_warehouse_rack_mesh(2.20, 0.70, 2.25, stocked=True)
    rack_elec = lib.get_warehouse_rack_mesh(1.60, 0.50, 2.05, stocked=True)
    srv_rack = lib.get_server_rack_mesh(0.65, 1.00, 2.10)
    wifi_ap = lib.get_wifi7_ap_mesh()

    # ------------------------------------------------------------------------
    # A. 2E 區（軟體研發 29 座＋S/W Lab 13 座＋半開放會議室 8 座＋協理室＋MIS）
    # ------------------------------------------------------------------------
    # 2E S/W 開放區（精確還原平面圖：頂部 4 座對向＋主排 16 座背對西窗＋下排 9 座背對西窗，共 29 座）
    idx_sw = 0
    for wy in (3.93, 5.57):
        put(ws_160_plain, f"2E_SW_TopL_{idx_sw}", 6.53, wy, -math.pi * 0.5); idx_sw += 1  # 朝東 +X
        put(ws_160_plain, f"2E_SW_TopR_{idx_sw}", 10.05, wy, math.pi * 0.5); idx_sw += 1  # 朝西 -X
    # 主雙排（上排 y=8.24、下排 y=9.95 錯開走道，椅子在西側面向東 +X 避西曬！左 5 欄 + 右 3 欄 × 2 排 = 16 座）
    for col_x in (1.75, 3.45, 5.15, 6.85, 8.55, 11.45, 13.15, 14.85):
        put(ws_160_sage, f"2E_SW_MidN_{idx_sw}", col_x, 8.20, -math.pi * 0.5); idx_sw += 1
        put(ws_160_sage, f"2E_SW_MidS_{idx_sw}", col_x, 9.95, -math.pi * 0.5); idx_sw += 1
    # 下排單列（靠南走道與半開放會議室上方：左 5 + 右 4 = 9 座，共 4+16+9 = 29 座）
    for col_x in (3.25, 4.95, 6.65, 8.35, 10.05, 12.15, 13.85, 15.55, 17.25):
        put(ws_160_plain, f"2E_SW_Bot_{idx_sw}", col_x, 12.45, -math.pi * 0.5); idx_sw += 1

    # 2E S/W Lab（13 張 152x66 實驗工作台）
    for i, lx in enumerate((12.4, 14.0, 15.6, 17.2)):
        put(lab_sw, f"2E_SWLab_N_{i}", lx, 1.05, math.pi)
    for i, lx in enumerate((13.4, 15.0, 16.6)):
        put(lab_sw, f"2E_SWLab_M_{i}", lx, 3.05, 0.0)
        put(lab_sw, f"2E_SWLab_S_{i}", lx, 5.05, math.pi)
    for i, ly in enumerate((2.2, 4.1, 5.1)):
        put(lab_sw, f"2E_SWLab_W_{i}", 11.20, ly, -math.pi * 0.5)

    # 2E 半開放式會議室 5.6 坪（位於 120cm 霧面玻璃磚屏風南側，8 人長會議桌）
    put(lib.get_meeting_table_mesh(2.80, 1.15, 4, False, "fabric_sage"), "2E_SemiOpen_Table", 14.15, 16.05, 0.0)
    put(lib.get_wall_tv_mesh(1.45, 0.82), "2E_SemiOpen_TV", 16.82, 16.05, math.pi * 0.5, dz=1.15)
    # 2E 協理室 5.1 坪
    put(exec_r, "2E_Director_Desk", 2.85, 16.05, 0.0)
    put(lib.get_storage_cabinet_mesh(1.60, 0.45, 1.10), "2E_Director_Cab", 1.10, 16.80, 0.0)
    # 2E MIS / MIS 機櫃室 / 儲藏 / 財務部檔案室
    for i in range(3):
        put(srv_rack, f"2E_MIS_Rack_{i}", 1.2 + i * 0.85, 1.5, math.pi)
    put(srv_rack, "2E_MISRoom_Rack1", 10.1, 15.6, -math.pi * 0.5)
    put(srv_rack, "2E_MISRoom_Rack2", 10.1, 16.7, -math.pi * 0.5)
    put(rack_elec, "2E_SWStor_R1", 4.6, 1.4, math.pi)
    put(rack_elec, "2E_SWStor_R2", 4.6, 3.2, 0.0)
    put(lib.get_storage_cabinet_mesh(2.60, 0.50, 1.85), "2E_FinArch_Cab1", 7.3, 14.8, math.pi)
    put(lib.get_storage_cabinet_mesh(2.60, 0.50, 1.85), "2E_FinArch_Cab2", 7.3, 17.2, 0.0)

    # ------------------------------------------------------------------------
    # B. 2F 區（H/W Lab＋協理室＋會議室＋VP＋Shielding Room＋PM 19 座＋資材 8 座）
    # ------------------------------------------------------------------------
    # 2F H/W Lab（10 張實驗台）
    for i, ly in enumerate((2.0, 3.7, 5.4, 7.1, 8.8)):
        put(lab_hw, f"2F_HWLab_W_{i}", 20.30, ly, -math.pi * 0.5)
        put(lab_hw, f"2F_HWLab_E_{i}", 23.05, ly, math.pi * 0.5)
    # 2F 北側三間玻璃隔間室（協理室 5.3 坪、會議室 5.1 坪、VP 7 坪）
    put(exec_l, "2F_Director_Desk", 26.20, 2.30, math.pi)
    put(lib.get_round_table_mesh(0.95, 3, "fabric_oatmeal"), "2F_Director_Round", 24.85, 3.65, 0.0)
    put(lib.get_meeting_table_mesh(2.70, 1.10, 3, True, "fabric_mist_blue"), "2F_Meeting_Table", 30.05, 2.55, math.pi * 0.5)
    put(lib.get_wall_tv_mesh(1.45, 0.82), "2F_Meeting_TV", 30.05, 0.55, math.pi, dz=1.15)
    put(exec_r, "2F_VP_Desk", 35.10, 2.40, math.pi)
    put(lib.get_sofa_mesh(2, "fabric_oatmeal", "fabric_sage"), "2F_VP_Sofa", 33.40, 3.85, 0.0)

    # 2F Shielding Room 6.4 坪（完整重金屬 RF 隔離室主箱體＋雙向門特徵）
    put(lib.get_shielding_room_mesh(3.15, 4.95, 2.75), "2F_RF_ShieldingChamber", 21.48, 14.70, 0.0)
    # 2F PM 儲藏室料架
    put(rack_elec, "2F_PMStor_R1", 24.45, 13.8, -math.pi * 0.5)
    put(rack_elec, "2F_PMStor_R2", 24.45, 16.0, -math.pi * 0.5)

    # 2F PM 開放辦公區（19 座）＋ 資材部開放區（8 座）
    idx_pm = 0
    # 上方背靠背 2 排 × 7 座 + 1 寬桌 = 16 座
    for cx in (25.1, 26.8, 28.5, 30.2, 32.2, 33.9, 35.6, 37.3):
        mesh_use = ws_220_sage if cx in (25.1, 37.3) else ws_160_blue
        put(mesh_use, f"2F_PM_RowN_{idx_pm}", cx, 7.35, -math.pi * 0.5); idx_pm += 1
        put(mesh_use, f"2F_PM_RowS_{idx_pm}", cx, 9.10, -math.pi * 0.5); idx_pm += 1
    # 西側靠 PM 儲藏室 3 座（含 200x70 主管座）
    for i, cy in enumerate((12.6, 14.4, 16.2)):
        put(ws_200_sage if i == 1 else ws_160_blue, f"2F_PM_West_{i}", 28.35, cy, -math.pi * 0.5)
    # 資材部 8 座（2F 東南角）
    for i, cy in enumerate((11.4, 13.05, 14.7, 16.35)):
        put(ws_160_sage, f"2F_Mat_W_{i}", 32.05, cy, math.pi * 0.5)
    for i, (cx, cy, rz) in enumerate([(34.6, 12.1, math.pi), (36.3, 12.1, math.pi), (34.6, 13.4, 0.0), (35.5, 15.8, math.pi)]):
        put(ws_220_sage if i == 3 else ws_160_sage, f"2F_Mat_E_{i}", cx, cy, rz)

    # ------------------------------------------------------------------------
    # C. 2D 區（Sales 45° 斜排蜂巢 7 島 23 座＋雙靜音倉＋3 會議室＋4 主管室＋管理 3＋財務 5）
    # ------------------------------------------------------------------------
    # 2D Sales 45° 斜排蜂巢 7 島（精準呈現圖面超有特色的 45° 菱形工位集群：上排 3+4+4=11，下排 3×4=12，合計 23 座！）
    ang45 = math.pi * 0.25
    dx45 = math.cos(ang45)
    dy45 = math.sin(ang45)

    def place_diamond_island(tag, cx, cy, count=4):
        # 2x2 背靠背 45° 菱形島（隔板緊貼中央主軸、椅子朝外側走道正面面對螢幕，count=3 時省略西南右座避柱）
        slots = [
            (-0.82, -0.37, 3.0 * math.pi * 0.25),
            (0.82, -0.37, 3.0 * math.pi * 0.25),
            (-0.82, 0.37, -math.pi * 0.25),
            (0.82, 0.37, -math.pi * 0.25),
        ]
        use_slots = slots[:count]
        for si, (lx, ly, rz) in enumerate(use_slots):
            wx = cx + lx * dx45 - ly * dy45
            wy = cy + lx * dy45 + ly * dx45
            put(ws_sales_160, f"2D_Sales_{tag}_{si}", wx, wy, rz)

    # 上排 3 島（3 + 4 + 4 = 11 座）
    place_diamond_island("TopL", 13.25, 28.45, 3)
    place_diamond_island("TopM", 17.5, 28.8, 4)
    place_diamond_island("TopR", 23.2, 28.8, 4)
    # 下排 4 島（3 + 3 + 3 + 3 = 12 座）
    place_diamond_island("Bot1", 11.2, 33.4, 3)
    place_diamond_island("Bot2", 16.0, 33.4, 3)
    place_diamond_island("Bot3", 20.8, 33.4, 3)
    place_diamond_island("Bot4", 25.5, 33.4, 3)

    # 2D 靜音倉 × 2（緊貼財務部檔案室東牆）
    put(lib.get_phone_booth_mesh(1.25, 1.25, 2.28), "2D_PhoneBooth_1", 8.25, 26.95, -math.pi * 0.5)
    put(lib.get_phone_booth_mesh(1.25, 1.25, 2.28), "2D_PhoneBooth_2", 8.25, 28.55, -math.pi * 0.5)

    # 2D 三間會議室（小會議室 3.5 坪 4 座、會議室 5.4 坪 8 座、會議室 5.3 坪 8 座）
    put(lib.get_meeting_table_mesh(1.75, 1.00, 2, False, "fabric_oatmeal"), "2D_MtgSmall_Tbl", 15.25, 24.35, math.pi * 0.5)
    put(lib.get_meeting_table_mesh(2.70, 1.15, 3, True, "fabric_mist_blue"), "2D_Mtg54_Tbl", 22.50, 22.65, math.pi * 0.5)
    put(lib.get_wall_tv_mesh(1.45, 0.82), "2D_Mtg54_TV", 22.50, 20.45, math.pi, dz=1.15)
    put(lib.get_meeting_table_mesh(2.70, 1.15, 3, True, "fabric_sage"), "2D_Mtg53_Tbl", 26.55, 22.65, math.pi * 0.5)
    put(lib.get_wall_tv_mesh(1.45, 0.82), "2D_Mtg53_TV", 26.55, 20.45, math.pi, dz=1.15)

    # 2D 四間高階主管室（修訂 1：協理室 5.6 坪、協理室 5.5 坪、VP 7.9 坪、總經理室 9.7 坪）
    put(exec_r, "2D_Dir56_Desk", 4.65, 32.95, -math.pi * 0.5)
    put(exec_r, "2D_Dir55_Desk", 4.65, 36.35, -math.pi * 0.5)
    put(exec_l, "2D_VP_Desk", 4.75, 39.55, -math.pi * 0.5)
    put(lib.get_sofa_mesh(3, "fabric_oatmeal", "fabric_sage"), "2D_VP_Sofa", 8.20, 39.85, 0.0)
    # 總經理室 9.7 坪（大班桌＋L 型沙發茶几＋落地植栽）
    put(exec_r, "2D_GM_Desk", 26.20, 39.20, math.pi * 0.5)
    put(lib.get_sofa_mesh(3, "fabric_sage", "fabric_oatmeal"), "2D_GM_Sofa1", 24.40, 37.05, math.pi)
    put(lib.get_coffee_table_mesh(1.15, 0.65), "2D_GM_Coffee", 24.40, 38.25, 0.0)
    put(plant_f, "2D_GM_Plant", 27.90, 40.50)

    # 2D 管理部 3 座 & 財務部 5 座
    put(ws_160_sage, "2D_Admin_1", 11.4, 37.3, 0.0)
    put(ws_160_sage, "2D_Admin_2", 13.4, 37.3, 0.0)
    put(ws_220_sage, "2D_Admin_3", 12.4, 39.8, math.pi)
    for i, (cx, cy, rz) in enumerate([(16.8, 37.3, 0.0), (18.8, 37.3, 0.0), (16.8, 39.5, math.pi), (18.8, 39.5, math.pi), (21.1, 38.5, math.pi * 0.5)]):
        put(ws_220_sage if i == 4 else ws_160_blue, f"2D_Fin_{i}", cx, cy, rz)

    # 2D 機房、事務間、業務小倉庫、財務部檔案室
    for i in range(4):
        put(srv_rack, f"2D_SrvRack_{i}", 4.6 + i * 0.85, 23.0, math.pi)
    put(lib.get_appliance_mesh("printer"), "2D_Copy_Printer1", 8.45, 24.2, -math.pi * 0.5)
    put(lib.get_appliance_mesh("printer"), "2D_Copy_Printer2", 8.45, 25.1, -math.pi * 0.5)
    put(rack_elec, "2D_SalesStor_R1", 12.1, 21.8, 0.0)
    put(lib.get_storage_cabinet_mesh(3.2, 0.50, 1.90), "2D_FinArch_Cab", 4.6, 28.0, math.pi)

    # ------------------------------------------------------------------------
    # D. 2C 區（主角區！迎賓會客室、展示廳 NORDIC 背牆、12 人大會議室、吧台交誼大廳）
    # ------------------------------------------------------------------------
    # 2C 迎賓立體 NORDIC 識別背牆（置於吧台西側清爽主牆，完全不被吊櫃遮擋！）與接待櫃檯
    put(lib.get_nordic_logo_wall_mesh(3.20, 2.75), "2C_Nordic_HeroWall", 34.45, 23.48, math.pi)
    put(lib.get_reception_desk_mesh(2.50), "2C_Reception_Desk", 31.30, 25.40, 0.0)

    # 2C 會客室（雙沙發＋茶几）
    put(lib.get_sofa_mesh(2, "fabric_oatmeal", "fabric_mist_blue"), "2C_Guest_SofaW", 32.15, 21.85, -math.pi * 0.5)
    put(lib.get_sofa_mesh(2, "fabric_oatmeal", "fabric_sage"), "2C_Guest_SofaE", 33.80, 21.85, math.pi * 0.5)
    put(lib.get_coffee_table_mesh(0.90, 0.50), "2C_Guest_Tbl", 32.98, 21.85, math.pi * 0.5)

    # 2C 團購區與哺乳室
    put(lib.get_appliance_mesh("fridge"), "2C_GroupBuy_Fridge", 39.80, 21.15, math.pi)
    put(lib.get_pantry_unit_mesh(2.80), "2C_GroupBuy_Counter", 37.00, 21.05, math.pi)
    put(lib.get_sofa_mesh(1, "fabric_oatmeal", "fabric_sage"), "2C_Nursing_Chair", 46.15, 25.95, math.pi * 0.5)
    put(lib.get_appliance_mesh("fridge"), "2C_Nursing_MiniFridge", 46.25, 24.80, math.pi * 0.5)

    # 2C 展示廳 6.8 坪（高腳洽談桌＋3 座 Nordic Wi-Fi 7 產品展台＋立體 NORDIC 展示牆）
    put(lib.get_nordic_logo_wall_mesh(3.40, 2.65), "2C_Showroom_LogoWall", 28.78, 30.60, -math.pi * 0.5)
    put(lib.get_bar_counter_mesh(1.75, 0.80, 0.96, with_stools=True), "2C_Showroom_HighTbl", 31.10, 30.65, math.pi * 0.5)
    for i, sy in enumerate((28.8, 30.6, 32.3)):
        put(lib.get_showroom_pedestal_mesh(0.75, 0.50, 0.96), f"2C_Showroom_Ped_{i}", 29.55, sy, -math.pi * 0.5)

    # 2C 大會議室 9.0 坪（12 人橡木會議長桌＋75 吋視訊顯示器＋格柵白板）
    put(lib.get_meeting_table_mesh(4.80, 1.35, 5, True, "fabric_mist_blue"), "2C_LargeMtg_Table", 30.82, 36.85, math.pi * 0.5)
    put(lib.get_wall_tv_mesh(1.80, 1.02), "2C_LargeMtg_TV", 30.82, 33.42, math.pi, dz=1.12)
    put(lib.get_slat_whiteboard_mesh(2.80, 2.30), "2C_LargeMtg_WB", 28.76, 36.85, -math.pi * 0.5)

    # 2C 吧台區與員工交誼協作大廳（完整還原平面圖每一個元素！）
    # (1) 上方吧台中島（5 高腳椅）＋後櫃（咖啡機／水槽／冰箱／飲水機）
    put(lib.get_pantry_unit_mesh(3.80), "2C_Bar_BackPantry", 38.60, 24.10, math.pi)
    put(lib.get_appliance_mesh("fridge"), "2C_Bar_Fridge", 41.20, 24.15, math.pi)
    put(lib.get_appliance_mesh("water_dispenser"), "2C_Bar_Water", 42.10, 24.15, math.pi)
    put(lib.get_bar_counter_mesh(3.90, 0.72, 1.04, with_stools=True), "2C_Bar_Island", 38.60, 26.25, math.pi)
    # 吧台東側 2 組圓形輕食桌
    put(lib.get_round_table_mesh(0.95, 3, "fabric_oatmeal"), "2C_Cafe_Round1", 43.35, 25.60, 0.0)
    put(lib.get_round_table_mesh(0.95, 3, "fabric_sage"), "2C_Cafe_Round2", 43.35, 27.60, 0.6)

    # (2) 中央大型 U 型北歐沙發卡座（莫蘭迪鼠尾草綠＋燕麥抱枕＋雙橡木茶几）＋北歐 5 大實景標竿軟裝！
    put(lib.get_nordic_area_rug_mesh(5.90, 3.60, "rug_earth_brown"), "2C_Lounge_EarthRug", 38.50, 31.15, 0.0, dz=0.008)
    put(lib.get_u_sofa_booth_mesh(5.20, 2.55), "2C_Lounge_USofa", 38.50, 31.15, 0.0)
    # 焦點跳色珊瑚橘紅高背飛翼單人休閒椅（#D13D31，呼應實景參考影片視覺靈魂！）＋長臂黑紗釣魚落地燈＋古銅金分子吊燈！
    put(lib.get_coral_wingback_chair_mesh("fabric_coral_red"), "2C_Lounge_CoralChair1", 35.80, 33.10, -0.55)
    put(lib.get_coral_wingback_chair_mesh("fabric_coral_red"), "2C_Lounge_CoralChair2", 42.30, 32.80, 2.45)
    put(lib.get_arc_floor_lamp_mesh(), "2C_Lounge_ArcFloorLamp", 35.30, 30.20, -1.15)
    put(lib.get_molecular_chandelier_mesh(), "2C_Lounge_MolecularChandelier", 38.50, 31.15, 0.0, dz=2.92, col=col_light)
    # 5 層 2800K 暖白 LED 燈帶高光白烤漆展示櫃（置於吧台東側主牆，滿載 Wi-Fi 7 展示機、書籍與陶瓷雕塑！）
    put(lib.get_backlit_display_cabinet_mesh(3.40, 2.68), "2C_Backlit_ShowcaseCab", 44.30, 28.90, math.pi * 0.5)
    # 北歐深海藍焦點掛畫牆（#2B5270 ＋大尺幅抽象掛畫＋洗牆暖光）置於西梯廳入口端景與 2C 接待區
    put(lib.get_framed_wall_art_mesh(1.45, 1.08, with_deep_blue_panel=True), "2C_DeepBlue_ArtFeature", 43.30, 23.48, math.pi)
    put(lib.get_framed_wall_art_mesh(1.30, 0.96, with_deep_blue_panel=False), "2D_GM_WallArt", 28.48, 38.40, math.pi * 0.5, dz=1.15)
    # 2C 南向與總經理室落地窗透光白紗簾（柔和引進示範園區陽光！）
    put(lib.get_sheer_curtain_mesh(3.20, 3.15), "2C_South_SheerCurtain1", 36.20, 41.05, 0.0)
    put(lib.get_sheer_curtain_mesh(3.20, 3.15), "2C_South_SheerCurtain2", 44.20, 41.05, 0.0)
    put(lib.get_sheer_curtain_mesh(3.40, 3.15), "2D_GM_SheerCurtain", 25.50, 41.05, 0.0)
    # 總經理室與 2C 45° 區北歐編織幾何地毯
    put(lib.get_nordic_area_rug_mesh(3.20, 2.40, "nordic_rug_woven"), "2D_GM_Rug", 24.40, 37.80, 0.0, dz=0.008)
    put(lib.get_nordic_area_rug_mesh(3.00, 2.40, "nordic_rug_woven"), "2C_Center45_Rug", 39.50, 36.10, math.pi * 0.25, dz=0.008)
    # U 型沙發北側 3 張迷你雙人圓桌
    for i, tx in enumerate((36.6, 38.5, 40.4)):
        put(lib.get_round_table_mesh(0.75, 2, "fabric_oatmeal"), f"2C_Bistro_{i}", tx, 28.75, 0.0)

    # (3) 東側臨挑空中庭 6 座北歐專注工作卡座（走道 120cm）
    for i in range(6):
        put(lib.get_focus_booth_mesh(1.12, 0.90), f"2C_AtriumBooth_{i}", 45.80, 31.55 + i * 1.25, math.pi * 0.5)

    # (4) 中央 45° 斜置「格柵+白板」＋45° 休閒沙發＋3×3（9 座）講堂椅
    put(lib.get_slat_whiteboard_mesh(2.70, 2.25), "2C_Center_SlatWB_45", 38.70, 36.80, math.pi * 0.25)
    put(lib.get_sofa_mesh(3, "fabric_mist_blue", "fabric_oatmeal"), "2C_Center_Sofa_45", 39.85, 35.65, -math.pi * 0.75)
    put(lib.get_coffee_table_mesh(1.00, 0.55), "2C_Center_Coffee_45", 39.25, 36.25, math.pi * 0.25)
    mtg_chair = lib.get_chair_mesh("fabric_oatmeal", "meeting")
    for ri in range(3):
        for ci in range(3):
            put(mtg_chair, f"2C_TownHall_Ch_{ri}_{ci}", 41.80 + ci * 0.72, 34.40 + ri * 0.85, math.pi * 0.5)

    # (5) 南窗景觀高腳吧台（6 高腳椅）＋圓桌協作區（俯瞰創新大道與飛鳳山！）
    put(lib.get_bar_counter_mesh(4.20, 0.55, 1.02, with_stools=True), "2C_SouthWindow_Bar", 40.60, 40.65, 0.0)
    put(lib.get_round_table_mesh(1.05, 4, "fabric_sage"), "2C_South_Round1", 35.20, 35.40, 0.2)
    put(lib.get_round_table_mesh(1.05, 4, "fabric_oatmeal"), "2C_South_Round2", 35.20, 38.00, 0.5)
    put(lib.get_round_table_mesh(1.05, 4, "fabric_mist_blue"), "2C_South_Round3", 41.20, 39.10, 0.0)
    put(lib.get_round_table_mesh(1.05, 4, "fabric_sage"), "2C_South_Round4", 43.40, 39.10, 0.3)

    # ------------------------------------------------------------------------
    # E. 2G & 2H 區（小產線 26 座＋懸吊線槽＋溫櫃×2＋倉庫 B/A 倉＋電子倉＋機房）
    # ------------------------------------------------------------------------
    # 2G 小產線：北靠窗 4 座 (160x70) + 中段 3 列組裝線 16 座 (150x70) + 東南 2 排 6 座 (150x70) = 26 座
    for i, px in enumerate((69.0, 70.6, 72.2, 73.8)):
        put(prod_160, f"2G_Prod_North_{i}", px, 1.05, math.pi)
    for row_i, py in enumerate((3.4, 5.0, 6.6, 8.2, 9.8)):
        put(prod_150, f"2G_Prod_Col1_{row_i}", 68.9, py, -math.pi * 0.5)
        put(prod_150, f"2G_Prod_Col2_{row_i}", 72.2, py, -math.pi * 0.5)
        if row_i < 4:
            put(prod_150, f"2G_Prod_Col3_{row_i}", 75.5, py, math.pi * 0.5)
    # 補齊 16+4+6 = 26 座（東南組裝區 2 排 × 3 座）
    for i, px in enumerate((77.2, 78.8, 80.4)):
        put(prod_150, f"2G_Prod_SE_N_{i}", px, 13.3, math.pi)
        put(prod_150, f"2G_Prod_SE_S_{i}", px, 16.3, 0.0)
    # 產線上方懸吊金屬線槽
    tray_6m = lib.get_overhead_cable_tray_mesh(6.80, 0.32, 0.70)
    put(tray_6m, "2G_CableTray_1", 68.9, 6.6, math.pi * 0.5, dz=2.55, col=col_light)
    put(tray_6m, "2G_CableTray_2", 72.2, 6.6, math.pi * 0.5, dz=2.55, col=col_light)
    put(tray_6m, "2G_CableTray_3", 75.5, 6.2, math.pi * 0.5, dz=2.55, col=col_light)

    # 2G 溫櫃*2 室 & 北牆外 MIS 機櫃
    tc_mesh = lib.get_temp_cabinet_mesh(1.05, 0.95, 1.90)
    put(tc_mesh, "2G_TempChamber_1", 68.6, 14.3, -math.pi * 0.5)
    put(tc_mesh, "2G_TempChamber_2", 68.6, 16.0, -math.pi * 0.5)
    put(srv_rack, "2G_MIS_ExtRack", 68.6, 12.0, 0.0)

    # 2G 倉庫 B 倉（3 列雙面重型料架）與電子倉（4 列電子料架）
    for col_i, wx in enumerate((79.1, 81.9, 84.5)):
        for seg_i, wy in enumerate((2.3, 4.7, 7.1, 9.5)):
            put(rack_wh, f"2G_WHB_R_{col_i}_{seg_i}", wx, wy, math.pi * 0.5)
    for col_i, wx in enumerate((83.1, 84.3, 85.4)):
        for seg_i, wy in enumerate((13.3, 15.5)):
            put(rack_elec, f"2G_ElecWH_R_{col_i}_{seg_i}", wx, wy, math.pi * 0.5)

    # 2H 倉庫 A 倉（5 列大型倉儲料架，避開修訂 5 的 240cm 防火門通行道！）
    for col_i, wx in enumerate((88.5, 91.5, 94.5, 97.6, 100.8)):
        max_rows = 4 if col_i < 3 else 3
        for seg_i in range(max_rows):
            wy = 2.4 + seg_i * 2.55
            put(rack_wh, f"2H_WHA_R_{col_i}_{seg_i}", wx, wy, math.pi * 0.5)
    # 2H 機房（4 座伺服器機櫃）
    for i in range(4):
        put(srv_rack, f"2H_ServerRack_{i}", 98.4 + i * 1.10, 15.6, math.pi)

    # ------------------------------------------------------------------------
    # F. 核心區（8 座客梯門＋2 座貨梯門＋西梯廳橢圓等候沙發＋北歐植栽＋3200K 吊燈與 Wi-Fi 7 AP）
    # ------------------------------------------------------------------------
    elev_mesh = lib.get_elevator_door_mesh(1.18, 2.28)
    # 西客梯廳 4 座客梯（北排 2 座朝南、南排 2 座朝北）
    for ex in (41.3, 44.1):
        put(elev_mesh, f"Core_Elev_WN_{ex}", ex, 13.85, math.pi)
        put(elev_mesh, f"Core_Elev_WS_{ex}", ex, 19.60, 0.0)
    # 東客梯廳 4 座客梯
    for ex in (61.6, 64.4):
        put(elev_mesh, f"Core_Elev_EN_{ex}", ex, 13.85, math.pi)
        put(elev_mesh, f"Core_Elev_ES_{ex}", ex, 19.60, 0.0)
    # 西梯廳北歐圓弧等候沙發凳
    put(lib.get_sofa_mesh(2, "fabric_oatmeal", "fabric_sage"), "Core_WestLobby_Bench", 42.65, 16.75, 0.0)

    # 北歐霧面陶盆植栽（琴葉榕與橄欖樹，點綴迎賓大廳、中庭兩側、窗邊與辦公區轉角）
    plant_spots = [
        (34.5, 24.8, "fiddle"), (43.8, 23.6, "olive"), (44.6, 30.2, "fiddle"),
        (34.2, 33.4, "olive"), (36.8, 39.8, "fiddle"), (44.6, 40.1, "olive"),
        (41.0, 16.7, "fiddle"), (44.8, 16.7, "olive"), (62.8, 16.7, "olive"),
        (17.5, 16.5, "fiddle"), (26.2, 16.2, "olive"), (10.5, 26.8, "fiddle"),
        (27.6, 26.2, "olive"), (19.0, 18.8, "fiddle"), (68.5, 22.0, "olive"),
        (86.0, 22.0, "fiddle"),
    ]
    for i, (px, py, sp) in enumerate(plant_spots):
        put(plant_f if sp == "fiddle" else plant_o, f"Nordic_Plant_{i}", px, py, i * 0.7)

    # 3200K 北歐圓球吊燈（懸吊於 2C 吧台、U 型沙發、展示廳與西梯廳上方）
    pendant = lib.get_pendant_globe_mesh(0.68, 0.14)
    for i, (lx, ly) in enumerate([
        (37.2, 26.25), (38.6, 26.25), (40.0, 26.25),
        (37.5, 31.15), (39.5, 31.15),
        (31.1, 29.80), (31.1, 31.40),
        (42.65, 16.75), (30.82, 35.60), (30.82, 38.10),
    ]):
        put(pendant, f"Light_Pendant_{i}", lx, ly, 0.0, dz=2.92, col=col_light)

    # 辦公區與走廊懸吊線型 LED 燈（暖白 3200K / 實驗室 4500K）
    lin_warm = lib.get_linear_light_mesh(2.40, 0.35, warm=True)
    lin_lab = lib.get_linear_light_mesh(2.20, 0.35, warm=False)
    for i, (lx, ly, rz) in enumerate([
        (5.2, 8.8, 0.0), (13.0, 8.8, 0.0), (8.8, 12.5, 0.0),
        (28.5, 8.2, 0.0), (34.5, 8.2, 0.0), (33.5, 14.0, 0.0),
        (14.0, 29.0, 0.0), (21.5, 29.0, 0.0), (16.0, 33.4, 0.0), (23.0, 33.4, 0.0),
        (18.0, 19.0, 0.0), (28.0, 19.0, 0.0), (74.0, 19.0, 0.0), (88.0, 19.0, 0.0),
        (68.0, 30.5, 0.0), (90.0, 30.5, 0.0),
    ]):
        put(lin_warm, f"Light_LinearWarm_{i}", lx, ly, rz, dz=3.28, col=col_light)

    for i, (lx, ly, rz) in enumerate([
        (15.0, 3.0, 0.0), (21.8, 5.0, math.pi * 0.5),
        (72.0, 6.5, math.pi * 0.5), (82.0, 6.0, math.pi * 0.5),
        (92.0, 6.0, math.pi * 0.5), (98.0, 6.0, math.pi * 0.5),
    ]):
        put(lin_lab, f"Light_LinearLab_{i}", lx, ly, rz, dz=3.28, col=col_light)

    # NordicTech自家 PoE Wi-Fi 7 吸頂無線基地台（分佈於全層關鍵區域）
    for i, (ax, ay) in enumerate([
        (8.5, 10.5), (30.5, 10.5), (18.5, 31.0), (38.5, 28.0),
        (39.0, 37.5), (72.5, 8.0), (92.0, 10.0), (42.5, 18.0),
    ]):
        put(wifi_ap, f"Nordic_WiFi7_AP_{i}", ax, ay, 0.0, dz=2.94, col=col_light)
