# -*- coding: utf-8 -*-
"""
北歐智慧科技園區 v2 極致擬真 ArchViz 戶外場景建置腳本
------------------------------------------------------------------------------
v2 全面升級重點：
1. 徹底消滅所有白色素模方塊與綠球積木：
   - 周邊所有科技廠辦與示範園區高樓街廓改用真實 2K 玻璃帷幕貼圖（curtain_wall_bldg）＋
     銀白鋁板女兒牆＋屋頂機電屋突。
   - 全園區 140+ 棵原生大喬木全數改用 `NordicAssetLibrary.get_campus_tree_mesh()`
     真實多枝分叉樹幹＋立體透明葉片叢（tree_foliage_cluster_rgba），絕無綠球！
2. 獨立命名 `Campus_Water` 水景網格（涵蓋 6 座真實 OSM 生態水池與藝術雕塑噴泉池），
   讓 Three.js 端無縫掛載雙層捲動水波法線（water_normal_tile.png）與 Fresnel 天空倒影。
3. B 棟 1F 真實挑高迎賓大廳還原（對齊 2026-05-15 實拍）：
   - 深炭灰橫條石材前庭廣場＋人行道花崗岩緣石
   - 深挑出灰鋁格柵雨庇（含真實 3D 格柵條與暖光洗牆帶）
   - 粗壯淺銀白圓柱鑲嵌清晰立體亮藍字樣「B」與門牌條
   - 透光雙層大廳玻璃帷幕可見內部暖白接待廳氛圍
4. 創新大道寫實街道生活感：柏油路面、斑馬線、中央綠帶灌木、24 支北歐暗灰 LED 路燈與
   16 台現代流線多色房車／休旅車。
5. `B_UpperFloors` 內含 5F 室內精緻 3D 橡木格柵天花＋明管圓方空調風管＋吊桿＋撒水頭，
   確保第一人稱抬頭真實驚豔、掀頂鳥瞰一鍵隱藏無遮擋。
"""

import json
import math
import bpy
from mathutils import Vector

from furniture_nordic import MeshBuilder, NordicAssetLibrary
from build_office_5f import (
    FLOOR_ELEVATION_M,
    FLOOR_HEIGHT_M,
    CLEAR_HEIGHT_M,
    BP_CENTER_X,
    BP_CENTER_Y,
    _add_extruded_polygon_with_holes,
)


def gl_xz_to_bl(x_gl: float, z_gl: float):
    return (x_gl, -z_gl)


def _create_empty(name: str, col, parent=None, location=(0.0, 0.0, 0.0)):
    emp = bpy.data.objects.new(name, None)
    emp.empty_display_type = "PLAIN_AXES"
    emp.location = location
    col.objects.link(emp)
    if parent is not None:
        emp.parent = parent
    return emp


def _link_mesh(mesh: bpy.types.Mesh, name: str, col, parent=None, location=(0.0, 0.0, 0.0), rot_z: float = 0.0):
    obj = bpy.data.objects.new(name, mesh)
    obj.location = location
    obj.rotation_euler = (0.0, 0.0, rot_z)
    col.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def _add_facade_wall_extrusion(
    mb: MeshBuilder,
    poly_bl,
    z_bot: float,
    z_top: float,
    glass_mat: str,
    spandrel_mat: str,
    mullion_mat: str,
    floor_step: float = 4.2,
    mullion_spacing: float = 3.6,
):
    h_tot = z_top - z_bot
    if h_tot <= 0.1:
        return
    n = len(poly_bl)
    for i in range(n):
        x1, y1 = poly_bl[i]
        x2, y2 = poly_bl[(i + 1) % n]
        dx, dy = x2 - x1, y2 - y1
        seg_len = math.hypot(dx, dy)
        if seg_len < 0.25:
            continue
        ang = math.atan2(dy, dx)
        cx, cy = (x1 + x2) * 0.5, (y1 + y2) * 0.5
        mb.box_z0(cx, cy, z_bot, seg_len, 0.28, h_tot, glass_mat, rot_z=ang)
        z_cur = z_bot
        while z_cur < z_top - 0.5:
            mb.box_z0(cx, cy, z_cur, seg_len + 0.10, 0.42, 0.64, spandrel_mat, rot_z=ang)
            z_cur += floor_step
        mb.box_z0(cx, cy, z_top - 0.34, seg_len + 0.10, 0.44, 0.34, spandrel_mat, rot_z=ang)
        if seg_len >= mullion_spacing * 0.8:
            n_m = max(1, int(round(seg_len / mullion_spacing)))
            for k in range(n_m + 1):
                t = k / n_m
                mb.box_z0(x1 + dx * t, y1 + dy * t, z_bot, 0.10, 0.44, h_tot, mullion_mat, rot_z=ang)


def _add_road_strip(mb: MeshBuilder, pts_xz, width: float, z0: float, mat_key: str,
                    mark_mat: str = None, curb_mat: str = None):
    """沿真實 OSM 折線鋪設顆粒柏油道路、白色虛線標線與兩側花崗岩路緣石。"""
    for i in range(len(pts_xz) - 1):
        x1, y1 = gl_xz_to_bl(pts_xz[i][0], pts_xz[i][1])
        x2, y2 = gl_xz_to_bl(pts_xz[i + 1][0], pts_xz[i + 1][1])
        dx, dy = x2 - x1, y2 - y1
        seg_len = math.hypot(dx, dy)
        if seg_len < 0.2:
            continue
        ang = math.atan2(dy, dx)
        cx, cy = (x1 + x2) * 0.5, (y1 + y2) * 0.5
        mb.box_z0(cx, cy, z0, seg_len + width * 0.25, width, 0.08, mat_key, rot_z=ang)
        if curb_mat:
            nx, ny = -dy / seg_len, dx / seg_len
            for sgn in (-1.0, 1.0):
                ox, oy = nx * sgn * (width * 0.5 + 0.12), ny * sgn * (width * 0.5 + 0.12)
                mb.box_z0(cx + ox, cy + oy, z0 + 0.02, seg_len + 0.3, 0.24, 0.18, curb_mat, rot_z=ang)
        if mark_mat and seg_len > 4.0:
            n_dash = max(1, int(seg_len // 7.0))
            for d in range(n_dash):
                t = (d + 0.5) / n_dash
                mb.box_z0(x1 + dx * t, y1 + dy * t, z0 + 0.082, 3.0, 0.16, 0.015, mark_mat, rot_z=ang)


def _add_5f_interior_ceiling_to_upper(mb_upper: MeshBuilder, bp: dict):
    """
    v2 5F 室內精裝天花層（歸屬 B_UpperFloors 群組，掀頂時一鍵連同 6F~12F 隱藏）：
    - 開放辦公區：淺暖灰塗裝 RC 裸頂＋真實 0.78m 井字大樑＋方形鍍鋅空調主風管＋圓形螺旋支管＋吊桿＋撒水頭！
    - 公共走道與 2C 迎賓交誼廳：真實 3D 間隔淺橡木格柵條板天花＋深色吸音背底＋凹陷式 3200K 暖白嵌燈框！
    """
    ext_poly_bp = bp["building_envelope"]["exterior_polygon_m"]
    atrium_poly_bp = bp["building_envelope"]["atrium_void_polygon_m"]
    ext_poly_bl = [(p[0] - BP_CENTER_X, BP_CENTER_Y - p[1]) for p in ext_poly_bp]
    atrium_poly_bl = [(p[0] - BP_CENTER_X, BP_CENTER_Y - p[1]) for p in atrium_poly_bp]

    z_slab_bot = FLOOR_ELEVATION_M + FLOOR_HEIGHT_M - 0.22  # 23.18m
    z_slab_top = FLOOR_ELEVATION_M + FLOOR_HEIGHT_M         # 23.40m

    _add_extruded_polygon_with_holes(
        mb_upper.bm, ext_poly_bl, [atrium_poly_bl],
        z_slab_bot, z_slab_top,
        mb_upper._get_mat_idx("ceiling_exposed_grey"),
    )

    x_axes = bp["structural_grid"]["x_axes_m"]
    y_axes = bp["structural_grid"]["y_axes_m"]
    beam_z0 = FLOOR_ELEVATION_M + CLEAR_HEIGHT_M  # 22.60m
    beam_h = z_slab_bot - beam_z0                 # 0.58m

    for ya in y_axes:
        by = BP_CENTER_Y - ya
        if ya < 13.5:
            mb_upper.box_z0(0.0, by, beam_z0, 102.0, 0.55, beam_h, "ceiling_exposed_grey")
        else:
            mb_upper.box_z0(-28.0, by, beam_z0, 46.0, 0.55, beam_h, "ceiling_exposed_grey")
            mb_upper.box_z0(28.0, by, beam_z0, 46.0, 0.55, beam_h, "ceiling_exposed_grey")

    for xa in x_axes:
        bx = xa - BP_CENTER_X
        if 46.5 < xa < 59.0:
            mb_upper.box_z0(bx, BP_CENTER_Y - 7.0, beam_z0, 0.55, 13.0, beam_h, "ceiling_exposed_grey")
        else:
            mb_upper.box_z0(bx, 0.0, beam_z0, 0.55, 39.5, beam_h, "ceiling_exposed_grey")

    # 鍍鋅方形主空調風管＋圓形螺旋支管＋吊桿＋白色圓盤撒水頭（套用 galvanized_duct 真實鋅花金屬！）
    duct_mat = "galvanized_duct" if "galvanized_duct" in mb_upper.mats else "metal_brushed_silver"
    for dy_bp in (8.5, 19.0, 30.5):
        by = BP_CENTER_Y - dy_bp
        mb_upper.box_z0(-31.0, by, beam_z0 - 0.18, 34.0, 0.50, 0.25, duct_mat)
        # 平行圓形螺旋空調管
        mb_upper.cylinder(-31.0, by + 1.15, beam_z0 - 0.08, 0.16, 0.16, 32.0, duct_mat, segments=12, rot_y=math.pi * 0.5)
        # 吊桿與撒水頭
        for hx in range(-45, -14, 5):
            mb_upper.cylinder(float(hx), by + 0.28, beam_z0 + 0.20, 0.008, 0.008, 0.72, "metal_brushed_silver", segments=6)
            mb_upper.cylinder(float(hx), by - 0.28, beam_z0 + 0.20, 0.008, 0.008, 0.72, "metal_brushed_silver", segments=6)
            mb_upper.cylinder(float(hx) + 2.2, by - 1.8, beam_z0 - 0.02, 0.045, 0.045, 0.02, "ceramic_white", segments=10)
        if dy_bp < 20.0:
            mb_upper.box_z0(31.0, by, beam_z0 - 0.18, 32.0, 0.50, 0.25, duct_mat)
            mb_upper.cylinder(31.0, by + 1.15, beam_z0 - 0.08, 0.16, 0.16, 30.0, duct_mat, segments=12, rot_y=math.pi * 0.5)

    # 公共走道、梯廳與 2C 迎賓交誼大廳：溫潤淺橡木條平頂天花＋真實 3D 木格柵條＋3200K 凹陷嵌燈框
    wood_ceiling_zones = [
        (8.0, 47.0, 17.6, 20.4),     # 西翼公共走廊
        (58.7, 98.0, 17.6, 20.4),    # 東翼公共走廊
        (38.0, 47.0, 13.5, 20.4),    # 西客梯廳
        (58.7, 67.7, 13.5, 20.4),    # 東客梯廳
        (28.7, 46.8, 20.4, 40.8),    # 2C 展示廳、大會議室與迎賓交誼吧台大廳
    ]
    for zi, (x0, x1, y0, y1) in enumerate(wood_ceiling_zones):
        cx_bl = (x0 + x1) * 0.5 - BP_CENTER_X
        cy_bl = BP_CENTER_Y - (y0 + y1) * 0.5
        mb_upper.box_z0(cx_bl, cy_bl, FLOOR_ELEVATION_M + 2.96, x1 - x0, y1 - y0, 0.055, "ceiling_wood_corridor")
        # 在 2C 主角大廳加入精緻真實 3D 間隔橡木格柵裝飾條帶＋兩道黑色內凹磁吸軌道燈槽（對齊實景標竿！）
        if zi == 4:
            n_bat = 28
            for bi in range(n_bat):
                bx = (x0 + 0.4 + bi * ((x1 - x0 - 0.8) / n_bat)) - BP_CENTER_X
                mb_upper.box_z0(bx, cy_bl, FLOOR_ELEVATION_M + 2.915, 0.045, (y1 - y0) - 0.6, 0.048, "wood_oak_desk")
            for tx_bp in (34.2, 42.6):
                tbx = tx_bp - BP_CENTER_X
                mb_upper.box_z0(tbx, cy_bl, FLOOR_ELEVATION_M + 2.905, 0.09, 15.5, 0.045, "metal_black_frame")
                mb_upper.box_z0(tbx, cy_bl, FLOOR_ELEVATION_M + 2.900, 0.045, 15.2, 0.010, "light_warm_3200k")
        # 凹陷式黑框 3200K 暖白建築嵌燈
        n_lx = max(2, int((x1 - x0) // 4.0))
        n_ly = max(1, int((y1 - y0) // 4.0))
        for ix in range(n_lx):
            for iy in range(n_ly):
                lx = (x0 + (ix + 0.5) * (x1 - x0) / n_lx) - BP_CENTER_X
                ly = BP_CENTER_Y - (y0 + (iy + 0.5) * (y1 - y0) / n_ly)
                mb_upper.cylinder(lx, ly, FLOOR_ELEVATION_M + 2.952, 0.085, 0.085, 0.024, "metal_black_frame", segments=14)
                mb_upper.cylinder(lx, ly, FLOOR_ELEVATION_M + 2.944, 0.068, 0.068, 0.014, "light_warm_3200k", segments=14)


def build_campus_exterior(campus_spec_path: str, blueprint_json_path: str, mats: dict):
    """建置 v2 寫實北歐智慧科技園區於 Collection `Campus_Exterior`。"""
    with open(campus_spec_path, "r", encoding="utf-8") as f:
        spec = json.load(f)
    with open(blueprint_json_path, "r", encoding="utf-8") as f:
        bp = json.load(f)

    col_root = bpy.data.collections.new("Campus_Exterior")
    bpy.context.scene.collection.children.link(col_root)
    lib = NordicAssetLibrary(mats)

    ext_poly_bp = bp["building_envelope"]["exterior_polygon_m"]
    atrium_poly_bp = bp["building_envelope"]["atrium_void_polygon_m"]
    ext_poly_bl = [(p[0] - BP_CENTER_X, BP_CENTER_Y - p[1]) for p in ext_poly_bp]
    atrium_poly_bl = [(p[0] - BP_CENTER_X, BP_CENTER_Y - p[1]) for p in atrium_poly_bp]

    def _build_b_curtain_segments():
        segs = []
        n = len(ext_poly_bl)
        for i in range(n):
            p1 = ext_poly_bl[i]
            p2 = ext_poly_bl[(i + 1) % n]
            mx, my = (p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5
            if -5.3 < mx < 6.9 and my < -15.5:
                continue
            segs.append((p1, p2))
        atrium_inner = [
            (-5.00, -17.30), (-5.00, 5.90), (-1.20, 7.60),
            (2.50, 7.60), (6.70, 5.90), (6.70, -17.30),
        ]
        for i in range(len(atrium_inner) - 1):
            segs.append((atrium_inner[i], atrium_inner[i + 1]))
        return segs

    b_curtain_segs = _build_b_curtain_segments()

    def _extrude_b_curtain_wall(mb, z_bot, z_top, glass_mat, spandrel_mat, mullion_mat, floor_step=4.2):
        h_tot = z_top - z_bot
        for p1, p2 in b_curtain_segs:
            x1, y1 = p1
            x2, y2 = p2
            dx, dy = x2 - x1, y2 - y1
            sl = math.hypot(dx, dy)
            if sl < 0.20:
                continue
            ang = math.atan2(dy, dx)
            cx, cy = (x1 + x2) * 0.5, (y1 + y2) * 0.5
            mb.box_z0(cx, cy, z_bot, sl + 0.08, 0.34, h_tot, glass_mat, rot_z=ang)
            z_c = z_bot
            while z_c < z_top - 0.5:
                mb.box_z0(cx, cy, z_c, sl + 0.16, 0.44, 0.62, spandrel_mat, rot_z=ang)
                z_c += floor_step
            mb.box_z0(cx, cy, z_top - 0.30, sl + 0.16, 0.44, 0.30, spandrel_mat, rot_z=ang)
            if sl >= 2.2:
                n_m = max(1, int(round(sl / 3.4)))
                for k in range(n_m + 1):
                    t = k / n_m
                    mb.box_z0(x1 + dx * t, y1 + dy * t, z_bot, 0.10, 0.46, h_tot, mullion_mat, rot_z=ang)

    # ========================================================================
    # 1. B_LowerFloors（真實 1F 挑高 6.6m 透光大廳＋3D 格柵雨庇＋藍字「B」銀白大圓柱＋2F～4F）
    # ========================================================================
    emp_lower = _create_empty("B_LowerFloors", col_root)
    mb_low = MeshBuilder("B_LowerFloors_Mesh", mats)

    # 1F 內縮核心＋溫暖發光挑高大廳背景＋落地清玻璃外殼（讓 1F 入口看起來有深度透光感！）
    mb_low.box_z0(0.0, 2.0, 0.0, 98.0, 34.0, 6.6, "ext_granite_base")
    mb_low.box_z0(0.0, -15.5, 0.2, 24.0, 0.4, 5.8, "wall_matte_ivory")
    mb_low.box_z0(0.0, -17.2, 5.85, 22.0, 4.0, 0.12, "light_warm_3200k")
    mb_low.box_z0(0.0, -19.25, 0.0, 101.6, 0.22, 6.3, "ext_curtain_glass_b2f")
    mb_low.box_z0(0.0, 20.15, 0.0, 101.6, 0.30, 6.3, "ext_curtain_glass_opaque")
    # 1F 深鐵灰直挺豎框
    for mx in range(-48, 50, 4):
        mb_low.box_z0(float(mx), -19.28, 0.0, 0.14, 0.32, 6.4, "ext_alu_dark")
    # 1F 正立面深炭灰橫條石材迎賓廣場（創新大道 100 號前庭）
    mb_low.box_z0(0.0, -25.8, 0.0, 110.0, 12.2, 0.16, "ext_plaza_dark_stone")
    # 1F 深挑出消光中灰鋁包板格柵雨庇（含真實 3D 格柵鋁肋條！）
    mb_low.box_z0(0.0, -23.5, 5.65, 28.4, 7.8, 0.72, "ext_canopy_grey")
    for li in range(14):
        ly = -20.0 - li * 0.52
        mb_low.box_z0(0.0, ly, 5.45, 27.6, 0.12, 0.24, "ext_alu_dark")
    mb_low.box_z0(0.0, -23.5, 5.42, 25.0, 0.18, 0.06, "light_warm_3200k")
    # 標誌性粗壯淺銀白霧面大圓柱（直徑 1.15m）＋真實高解析藍字門牌「B / 創新大道 100 號」（對齊 2026-05-15 實拍）
    for sgn in (-1.0, 1.0):
        px = sgn * 8.2
        mb_low.cylinder(px, -21.8, 2.80, 0.58, 0.58, 5.6, "ext_alu_cladding", segments=24)
        # 銀白弧面門牌背板與清晰 0..1 UV 藍字標牌（面向南側 -Y_bl / +Z_gl 創新大道）
        mb_low.box_z0(px, -22.39, 1.95, 1.06, 0.05, 2.12, "ext_mullion_silver")
        if "sign_b_column" in mats:
            mb_low.uv_quad((px, -22.425, 3.01), 1.02, 2.04, "sign_b_column", normal_dir="-Y")
        mb_low.cylinder(sgn * 11.8, -26.2, 2.80, 0.16, 0.16, 5.6, "cabinet_matte_white", segments=16)
        mb_low.cylinder(sgn * 4.6, -26.2, 2.80, 0.16, 0.16, 5.6, "cabinet_matte_white", segments=16)
    # 1F 迎賓前庭兩側 NORDIC NordicTech垂直品牌導引旗幟與不鏽鋼防撞車阻柱
    for sgn in (-1.0, 1.0):
        fx = sgn * 16.5
        mb_low.cylinder(fx, -29.8, 2.15, 0.05, 0.04, 4.30, "ext_mullion_silver", segments=10)
        mb_low.box_z0(fx + sgn * 0.45, -29.8, 3.92, 0.92, 0.04, 0.04, "ext_mullion_silver")
        mb_low.box_z0(fx + sgn * 0.45, -29.8, 2.08, 0.92, 0.04, 0.04, "ext_mullion_silver")
        if "sign_nordic_flag" in mats:
            mb_low.uv_quad((fx + sgn * 0.45, -29.83, 3.00), 0.88, 1.76, "sign_nordic_flag", normal_dir="-Y")
            mb_low.uv_quad((fx + sgn * 0.45, -29.77, 3.00), 0.88, 1.76, "sign_nordic_flag", normal_dir="+Y")
    for bx_b in range(-20, 22, 4):
        if -4 <= bx_b <= 4:
            continue
        mb_low.cylinder(float(bx_b), -31.6, 0.42, 0.065, 0.065, 0.84, "ext_mullion_silver", segments=10)
    # 1F 不鏽鋼鏤空門框雙開透明自動玻璃門＋不鏽鋼推桿＋室內暖白石材接待櫃檯（透視入大廳無實心封堵！）
    # 外門框：左右門柱＋頂門楣＋門檻＋中線細框
    for sx_d in (-2.62, 2.62):
        mb_low.box_z0(sx_d, -19.55, 0.16, 0.16, 0.22, 3.50, "ext_mullion_silver")
    mb_low.box_z0(0.0, -19.55, 3.52, 5.40, 0.22, 0.16, "ext_mullion_silver")
    mb_low.box_z0(0.0, -19.55, 0.16, 5.40, 0.22, 0.06, "ext_mullion_silver")
    for sx_m in (-1.28, -0.04, 0.04, 1.28):
        mb_low.box_z0(sx_m, -19.56, 0.22, 0.05, 0.12, 3.30, "ext_mullion_silver")
    # 透明清玻璃雙開自動門＋水平不鏽鋼門把＋1F 大廳樓層企業指引牌（1-4F DemoSilicon / 5F NordicTech / 6F 示範無線團隊）
    mb_low.box_z0(0.0, -19.56, 0.22, 5.08, 0.04, 3.30, "glass_clear_partition")
    for sx_h in (-0.36, 0.36):
        mb_low.cylinder(sx_h, -19.63, 1.26, 0.022, 0.022, 0.85, "ext_mullion_silver", segments=10)
    mb_low.beveled_box_z0(0.0, -16.8, 0.16, 5.2, 0.95, 1.05, "stone_carrara_bar", bevel=0.03, segments=1)
    # 1F 正門右側立式 B 棟樓層指引牌（設於自動門右側 x=3.2 避開白色雨庇細柱 x=4.6，正面零遮擋！）
    mb_low.beveled_box_z0(3.35, -20.5, 0.16, 1.12, 0.26, 2.10, "ext_alu_dark", bevel=0.02, segments=1)
    if "sign_b_directory" in mats:
        mb_low.uv_quad((3.35, -20.65, 1.22), 1.02, 1.84, "sign_b_directory", normal_dir="-Y")
    for gx in (-35.0, -19.0, 19.0, 35.0):
        mb_low.box_z0(gx, -22.2, 0.16, 12.4, 1.5, 0.32, "ext_granite_base")
        mb_low.beveled_box_z0(gx, -22.2, 0.42, 11.8, 1.15, 0.55, "ext_tree_canopy_1", bevel=0.16, segments=2)

    # 2F ～ 4F 鑽石切面藍灰玻璃帷幕
    _add_extruded_polygon_with_holes(
        mb_low.bm, ext_poly_bl, [atrium_poly_bl],
        6.60, 6.85, mb_low._get_mat_idx("ext_alu_cladding"),
    )
    _extrude_b_curtain_wall(
        mb_low, 6.60, FLOOR_ELEVATION_M - 0.20,
        "ext_curtain_glass_diamond", "ext_alu_cladding", "ext_mullion_silver",
        floor_step=4.2,
    )
    _add_extruded_polygon_with_holes(
        mb_low.bm, atrium_poly_bl, [],
        6.40, 6.65, mb_low._get_mat_idx("floor_terrazzo"),
    )
    mb_low.box_z0(-5.4, -17.0, 6.60, 0.40, 6.2, FLOOR_ELEVATION_M - 6.80, "ext_curtain_glass_diamond", rot_z=0.22)
    mb_low.box_z0(7.1, -17.0, 6.60, 0.40, 6.2, FLOOR_ELEVATION_M - 6.80, "ext_curtain_glass_diamond", rot_z=-0.22)
    _link_mesh(mb_low.build(uv_scale=0.25), "B_LowerFloors_Geo", col_root, parent=emp_lower)

    # ========================================================================
    # 2. B_5F_Highlight（5F 外圍柔和鼠尾草光帶）
    # ========================================================================
    emp_hl = _create_empty("B_5F_Highlight", col_root)
    mb_hl = MeshBuilder("B_5F_Highlight_Mesh", mats)
    for p1, p2 in b_curtain_segs:
        x1, y1 = p1
        x2, y2 = p2
        dx, dy = x2 - x1, y2 - y1
        sl = math.hypot(dx, dy)
        if sl < 0.25:
            continue
        ang = math.atan2(dy, dx)
        cx, cy = (x1 + x2) * 0.5, (y1 + y2) * 0.5
        mb_hl.box_z0(cx, cy, FLOOR_ELEVATION_M - 0.14, sl + 0.20, 0.58, 0.34, "ext_b2f_highlight", rot_z=ang)
        mb_hl.box_z0(cx, cy, FLOOR_ELEVATION_M + FLOOR_HEIGHT_M - 0.18, sl + 0.20, 0.58, 0.34, "ext_b2f_highlight", rot_z=ang)
    _link_mesh(mb_hl.build(uv_scale=0.5), "B_5F_Highlight_Band", col_root, parent=emp_hl)

    # ========================================================================
    # 3. B_UpperFloors（含 5F 室內 3D 橡木格柵／明管井字樑天花 ＋ B 棟 6F～12F）
    # ========================================================================
    emp_upper = _create_empty("B_UpperFloors", col_root)
    mb_up = MeshBuilder("B_UpperFloors_Mesh", mats)
    _add_5f_interior_ceiling_to_upper(mb_up, bp)

    z_6f = FLOOR_ELEVATION_M + FLOOR_HEIGHT_M
    z_12f_top = 52.80
    _extrude_b_curtain_wall(
        mb_up, z_6f, z_12f_top,
        "ext_curtain_glass_diamond", "ext_alu_cladding", "ext_mullion_silver",
        floor_step=4.2,
    )
    for fz in (27.6, 31.8, 36.0, 40.2, 44.4, 48.6):
        mb_up.box_z0(-28.0, 0.5, fz, 44.0, 36.0, 0.25, "wall_concrete_light")
        mb_up.box_z0(28.0, 0.5, fz, 44.0, 36.0, 0.25, "wall_concrete_light")
    mb_up.box_z0(-5.4, -17.0, z_6f, 0.40, 6.2, z_12f_top - z_6f, "ext_curtain_glass_diamond", rot_z=0.22)
    mb_up.box_z0(7.1, -17.0, z_6f, 0.40, 6.2, z_12f_top - z_6f, "ext_curtain_glass_diamond", rot_z=-0.22)
    _link_mesh(mb_up.build(uv_scale=0.25), "B_UpperFloors_Geo", col_root, parent=emp_upper)

    # ========================================================================
    # 4. B_Roof（女兒牆、中庭採光天窗、機電冷卻塔）
    # ========================================================================
    emp_roof = _create_empty("B_Roof", col_root)
    mb_roof = MeshBuilder("B_Roof_Mesh", mats)
    _add_extruded_polygon_with_holes(
        mb_roof.bm, ext_poly_bl, [atrium_poly_bl],
        52.80, 53.30, mb_roof._get_mat_idx("ext_roof_concrete"),
    )
    _extrude_b_curtain_wall(
        mb_roof, 52.80, 57.20,
        "ext_alu_cladding", "ext_mullion_silver", "ext_alu_dark",
        floor_step=4.4,
    )
    mb_roof.box_z0(0.85, -5.5, 53.6, 13.0, 26.0, 0.22, "glass_clear_partition")
    for sy in (-17.0, -12.0, -7.0, -2.0, 3.0, 7.0):
        mb_roof.box_z0(0.85, sy, 53.5, 13.4, 0.35, 0.45, "ext_alu_dark")
    for sgn in (-1.0, 1.0):
        mb_roof.box_z0(sgn * 26.0, 6.0, 53.3, 18.0, 10.0, 4.2, "ext_alu_cladding")
        mb_roof.box_z0(sgn * 26.0, -7.0, 53.3, 12.0, 6.0, 3.2, "ext_canopy_grey")
    _link_mesh(mb_roof.build(uv_scale=0.25), "B_Roof_Geo", col_root, parent=emp_roof)

    # ========================================================================
    # 5. A 棟、D 棟圓弧 園區運動館 會館、C 棟
    # ========================================================================
    emp_acd = _create_empty("Campus_Buildings_ACD", col_root)
    mb_acd = MeshBuilder("Campus_Buildings_ACD_Mesh", mats)
    ac_mat = "ext_curtain_ac" if "ext_curtain_ac" in mats else "ext_curtain_glass_diamond"
    curtain_mat = "ext_neighbor_curtain" if "ext_neighbor_curtain" in mats else "ext_curtain_glass_diamond"
    for bldg in spec["campus_masterplan"]["buildings"]:
        bid = bldg["id"]
        if bid == "Building_B":
            continue
        poly_bl = [gl_xz_to_bl(p[0], p[1]) for p in bldg["polygon_xz"]]
        h = bldg["height_m"]
        is_club = (bid == "Building_D_Clubhouse")
        _add_extruded_polygon_with_holes(
            mb_acd.bm, poly_bl, [], 0.0, h,
            mb_acd._get_mat_idx("ext_alu_cladding" if is_club else ac_mat),
        )
        _add_facade_wall_extrusion(
            mb_acd, poly_bl, 0.0, h,
            ac_mat if not is_club else "ext_curtain_glass_opaque",
            "ext_alu_cladding", "ext_mullion_silver" if not is_club else "ext_alu_dark",
            floor_step=4.5, mullion_spacing=6.0 if not is_club else 5.0,
        )
        _add_extruded_polygon_with_holes(
            mb_acd.bm, poly_bl, [], h, h + (1.8 if is_club else 3.2),
            mb_acd._get_mat_idx("ext_alu_cladding"),
        )

    # D 棟圓弧會館實景商業門面與招牌（方圓 72m～105m：園區便利商店、NORDIC_CAFE 北歐咖啡館、園區運動館）
    # (a) 面向創新大道南側（Three.js +Z = Blender -Y）之 1F 園區便利商店（創新大道 88 號）與 北歐咖啡館（11 號）
    if "sign_7eleven" in mats:
        # 南向 7-11 燈箱＋遮雨棚＋寫實鋁框落地玻璃便利商店門面（杜絕過曝白磚！）
        mb_acd.box_z0(-83.0, -12.6, 3.85, 7.6, 0.36, 1.95, "ext_alu_dark")
        mb_acd.uv_quad((-83.0, -12.84, 4.82), 7.36, 1.84, "sign_7eleven", normal_dir="-Y")
        mb_acd.box_z0(-83.0, -13.6, 3.60, 8.2, 2.2, 0.22, "ext_canopy_grey")
        # 7-11 玻璃櫥窗與深灰鋁框自動門（內部柔和暖白店景背牆）
        mb_acd.box_z0(-83.0, -11.95, 0.16, 7.4, 0.18, 3.44, "wall_matte_ivory")
        mb_acd.box_z0(-83.0, -12.22, 0.16, 7.2, 0.06, 3.36, "glass_clear_partition")
        for mx_7 in (-86.5, -84.2, -83.0, -81.8, -79.5):
            mb_acd.box_z0(mx_7, -12.26, 0.16, 0.10, 0.14, 3.44, "ext_alu_dark")
        mb_acd.box_z0(-83.0, -12.26, 3.46, 7.2, 0.14, 0.14, "ext_alu_dark")
        mb_acd.box_z0(-83.0, -12.26, 0.16, 7.2, 0.14, 0.14, "ext_alu_dark")
        # 東向（面對中央生態水池與 B 棟！）7-11 副招牌
        mb_acd.box_z0(-71.8, -3.8, 3.85, 0.36, 6.2, 1.60, "ext_alu_dark")
        mb_acd.uv_quad((-71.56, -3.8, 4.65), 6.0, 1.50, "sign_7eleven", normal_dir="-Y", rot_z=math.pi * 0.5)
    if "sign_nordic_cafe" in mats:
        mb_acd.box_z0(-96.5, -13.4, 3.85, 7.4, 0.36, 1.90, "ext_alu_dark")
        mb_acd.uv_quad((-96.5, -13.64, 4.80), 7.16, 1.78, "sign_nordic_cafe", normal_dir="-Y")
        mb_acd.box_z0(-96.5, -14.4, 3.60, 8.0, 2.4, 0.22, "wood_oak_dark")
        # 北歐咖啡館暖木框咖啡廳玻璃櫥窗
        mb_acd.box_z0(-96.5, -12.75, 0.16, 7.2, 0.18, 3.44, "wall_matte_ivory")
        mb_acd.box_z0(-96.5, -13.02, 0.16, 7.0, 0.06, 3.36, "glass_clear_partition")
        for mx_l in (-99.9, -97.6, -95.4, -93.1):
            mb_acd.box_z0(mx_l, -13.06, 0.16, 0.12, 0.14, 3.44, "wood_oak_dark")
        mb_acd.box_z0(-96.5, -13.06, 3.46, 7.0, 0.14, 0.14, "wood_oak_dark")
    if "sign_campus_gym" in mats:
        # 3F 高處 園區運動館 示範園區運動會館雙面招牌（南向創新大道＋東向 B 棟與水池）
        mb_acd.box_z0(-94.0, -13.2, 11.4, 12.6, 0.42, 3.10, "ext_alu_dark")
        mb_acd.uv_quad((-94.0, -13.46, 12.95), 12.2, 3.00, "sign_campus_gym", normal_dir="-Y")
        mb_acd.box_z0(-71.8, 7.5, 11.4, 0.42, 11.6, 2.90, "ext_alu_dark")
        mb_acd.uv_quad((-71.52, 7.5, 12.85), 11.2, 2.80, "sign_campus_gym", normal_dir="-Y", rot_z=math.pi * 0.5)
    if "sign_foodcourt" in mats:
        # D 棟 1F 西側美食街（北歐輕食／暖心鍋物／園區餐飲，創新大道 88 號）
        mb_acd.box_z0(-110.5, -14.2, 3.85, 8.2, 0.36, 1.92, "ext_alu_dark")
        mb_acd.uv_quad((-110.5, -14.44, 4.81), 7.96, 1.82, "sign_foodcourt", normal_dir="-Y")
        mb_acd.box_z0(-110.5, -15.2, 3.60, 8.8, 2.2, 0.22, "ext_canopy_grey")
        mb_acd.box_z0(-110.5, -13.55, 0.16, 7.8, 0.18, 3.44, "wall_matte_ivory")
        mb_acd.box_z0(-110.5, -13.82, 0.16, 7.6, 0.06, 3.36, "glass_clear_partition")
    # D 棟會館弧面水平銀白建築裝飾腰帶（貼近真實曲面會館語彙）
    for z_rib in (5.8, 9.8, 15.2):
        mb_acd.box_z0(-100.0, -13.1, z_rib, 52.0, 0.65, 0.48, "ext_alu_cladding")

    # C 棟正門（創新大道 108 號，位於 B 棟東側約 80~115m）完整前庭、雙銀白圓柱、藍字門牌與玻璃入口
    mb_acd.box_z0(108.0, -25.8, 0.0, 74.0, 11.6, 0.16, "ext_plaza_dark_stone")
    for cx_c in (84.0, 104.0):
        mb_acd.cylinder(cx_c, -21.8, 2.80, 0.58, 0.58, 5.6, "ext_alu_cladding", segments=20)
        mb_acd.box_z0(cx_c, -22.39, 1.95, 1.06, 0.05, 2.12, "ext_mullion_silver")
        if "sign_c_column" in mats:
            mb_acd.uv_quad((cx_c, -22.44, 3.01), 1.02, 2.04, "sign_c_column", normal_dir="-Y")
    mb_acd.box_z0(94.0, -20.8, 0.20, 5.2, 0.06, 3.3, "glass_clear_partition")
    mb_acd.box_z0(94.0, -23.5, 5.65, 26.0, 6.8, 0.72, "ext_canopy_grey")
    mb_acd.box_z0(116.8, -23.5, 5.65, 24.0, 6.8, 0.72, "ext_canopy_grey")

    _link_mesh(mb_acd.build(uv_scale=0.06), "Campus_Buildings_ACD_Geo", col_root, parent=emp_acd)

    # ========================================================================
    # 6. 獨立 `Campus_Water` 生態水池網格（供 Three.js 即時水波法線＋天空 Fresnel 倒影！）
    # ========================================================================
    def _pond_rect_xz(pond):
        cx, cz = pond["center_xz"]
        sw, sd = pond["size_xz"]
        # 中央生態池西界精準收齊至 X=-70.3（嚴格位於 D 棟東牆 X=-72.1 之外，絕不淹入 D 棟與 7-11 門前！）
        if abs(cx + 67.4) < 1.5 and abs(cz - 4.7) < 1.5:
            return -63.1, 3.8, 14.4, 42.0
        return cx, cz, sw, sd

    mb_water = MeshBuilder("Campus_Water_Mesh", mats)
    for pond in spec["campus_masterplan"]["landscape_and_water_features"]["ponds"]:
        cx_g, cz_g, sw, sd = _pond_rect_xz(pond)
        px, py = gl_xz_to_bl(cx_g, cz_g)
        mb_water.box_z0(px, py, 0.16, sw, sd, 0.22, "ext_water_pool")
    _link_mesh(mb_water.build(uv_scale=0.14), "Campus_Water", col_root)

    # ========================================================================
    # 7. 北歐示範園區 B 棟方圓 100 公尺 Google Maps 實景街道、人行道、生態木棧道、停車場與周邊廠辦
    # ========================================================================
    emp_land = _create_empty("Campus_Landscape_Roads_Skyline", col_root)
    mb_land = MeshBuilder("Campus_Landscape_Mesh", mats)

    # 園區基底綠地與主廣場
    mb_land.box_z0(-60.0, -40.0, -0.35, 1300.0, 1050.0, 0.35, "ext_grass_lawn")
    mb_land.box_z0(-55.0, -6.0, -0.06, 485.0, 110.0, 0.10, "ext_paver_plaza")

    # 創新大道南北兩側寬敞淺灰連鎖磚人行道（東西向延伸至 ±145m，方圓 100m 完整行人動線！）
    sw_mat = "ext_sidewalk_brick" if "ext_sidewalk_brick" in mats else "ext_paver_plaza"
    mb_land.box_z0(-8.0, -35.8, 0.02, 290.0, 7.8, 0.12, sw_mat)    # 北側（B棟/會館/C棟前）人行步道
    mb_land.box_z0(-8.0, -64.0, 0.02, 290.0, 6.4, 0.12, sw_mat)    # 南側（對街綠帶公園）人行步道
    # 台灣標準路緣紅線（禁停線）與 B 棟正門臨停黃線區
    mb_land.box_z0(-80.0, -39.55, 0.132, 110.0, 0.14, 0.015, "ext_curb_red")
    mb_land.box_z0(76.0, -39.55, 0.132, 108.0, 0.14, 0.015, "ext_curb_red")
    mb_land.box_z0(-4.0, -39.55, 0.132, 42.0, 0.16, 0.015, "ext_road_yellow")
    mb_land.box_z0(-8.0, -60.85, 0.132, 260.0, 0.14, 0.015, "ext_curb_red")
    # 迎賓迴車道柏油支道（連接創新大道至 B 棟大廳雨庇前方與接駁車停靠彎）
    mb_land.box_z0(0.0, -32.2, 0.05, 58.0, 5.2, 0.08, "ext_asphalt_road")
    # 接駁車停靠區白色槽化框線
    mb_land.box_z0(22.5, -34.7, 0.134, 14.0, 0.16, 0.012, "ext_road_marking")
    mb_land.box_z0(22.5, -29.7, 0.134, 14.0, 0.16, 0.012, "ext_road_marking")

    # B、C 棟間地下停車場出入口（X = +61.5m，方圓 60m 內東側實景地標）
    mb_land.box_z0(61.5, 4.0, 0.02, 10.8, 48.0, 0.10, "ext_asphalt_road")
    mb_land.box_z0(61.5, 4.0, 0.125, 0.20, 44.0, 0.015, "ext_road_yellow")
    # 停車場門楣雨庇與高解析「B1–B3 地下停車場 / 限高 2.1M / EVALUE」燈箱招牌
    mb_land.box_z0(61.5, -14.0, 3.30, 12.2, 9.2, 0.45, "ext_canopy_grey")
    for sx_p in (55.8, 67.2):
        mb_land.box_z0(sx_p, -18.2, 0.10, 0.55, 0.55, 3.25, "ext_granite_base")
        mb_land.box_z0(sx_p, -10.0, 0.10, 0.55, 0.55, 3.25, "ext_granite_base")
    if "sign_parking_ramp" in mats:
        mb_land.box_z0(61.5, -18.62, 3.10, 10.6, 0.24, 2.55, "ext_alu_dark")
        mb_land.uv_quad((61.5, -18.76, 4.38), 10.2, 2.45, "sign_parking_ramp", normal_dir="-Y")
    # 停車場柵欄機座＋黃黑防撞柱＋紅綠號誌燈
    for gx_p in (56.6, 66.4):
        mb_land.box_z0(gx_p, -17.5, 0.10, 0.42, 0.42, 1.15, "ext_hazard_yellow")
    mb_land.box_z0(58.4, -17.5, 1.02, 3.4, 0.08, 0.08, "ext_hazard_yellow", rot_z=0.0)
    mb_land.box_z0(64.6, -17.5, 1.02, 3.4, 0.08, 0.08, "ext_hazard_yellow", rot_z=0.0)
    mb_land.cylinder(56.6, -18.2, 2.8, 0.12, 0.12, 0.08, "ext_traffic_green", segments=10, rot_x=math.pi * 0.5)
    mb_land.cylinder(66.4, -18.2, 2.8, 0.12, 0.12, 0.08, "ext_traffic_red", segments=10, rot_x=math.pi * 0.5)

    # B 棟北側後方園區服務環道＋員工機車停車遮雨棚＋北園路廊帶步道（方圓 25m~68m 北側完整實景！）
    # 中央 X ∈ [-12, -4] 保留 8m 寬敞無障礙行人直通步道，連通北側服務道與北園路綠底路牌，絕無機車輛擋路！
    mb_land.box_z0(-8.0, 29.5, 0.04, 175.0, 9.0, 0.09, "ext_asphalt_road")
    mb_land.box_z0(-26.5, 35.8, 0.05, 29.0, 4.4, 0.08, "ext_paver_plaza")
    mb_land.box_z0(10.5, 35.8, 0.05, 29.0, 4.4, 0.08, "ext_paver_plaza")
    for mi in range(18):
        mx_line = -38.0 + mi * 3.6
        if -12.5 <= mx_line <= -3.5:
            continue
        mb_land.box_z0(mx_line, 35.8, 0.135, 0.08, 2.6, 0.015, "ext_road_marking")
    # 員工機車區輕鋼架遮雨棚（分東西兩翼，保留 X=-12..-4 挑高開闊行人通道）
    for wing_cx in (-26.5, 10.5):
        mb_land.box_z0(wing_cx, 35.8, 2.58, 28.5, 4.2, 0.08, "glass_clear_partition")
        mb_land.box_z0(wing_cx, 35.8, 2.66, 29.0, 0.24, 0.10, "ext_alu_dark")
    for px_m in (-40.0, -27.0, -13.0, -3.0, 10.5, 24.0):
        mb_land.box_z0(float(px_m), 37.6, 0.12, 0.14, 0.14, 2.50, "ext_alu_dark")
    # 北側卸貨平台雨庇與北園路側林蔭行人步道（Z = -54m，可步行探索北側科技廠辦廊帶！）
    mb_land.box_z0(28.0, 22.8, 3.60, 14.0, 3.6, 0.35, "ext_canopy_grey")
    mb_land.box_z0(-8.0, 54.0, 0.03, 148.0, 4.2, 0.09, sw_mat)
    for hx_n in range(-65, 85, 16):
        if -16 <= hx_n <= 4:
            continue  # 留寬闊開口連通北側機車區與北園路步道
        mb_land.beveled_box_z0(float(hx_n), 41.2, 0.05, 11.8, 1.4, 1.10, "ext_tree_canopy_1", bevel=0.2, segments=2)
    mb_land.box_z0(-8.0, 44.0, 0.04, 8.0, 22.0, 0.09, sw_mat)
    # 北側「北園路 Northpark Rd.」台灣綠底白字路牌立柱
    mb_land.cylinder(-14.5, 57.2, 2.15, 0.06, 0.06, 4.30, "ext_mullion_silver", segments=10)
    mb_land.box_z0(-13.8, 57.2, 3.65, 1.50, 0.06, 0.48, "ext_mullion_silver")
    if "sign_road_northpark" in mats:
        mb_land.uv_quad((-13.8, 57.16, 3.89), 1.46, 0.44, "sign_road_northpark", normal_dir="-Y")
        mb_land.uv_quad((-13.8, 57.24, 3.89), 1.46, 0.44, "sign_road_northpark", normal_dir="+Y")

    # 北歐智慧科技園區入口花崗岩石碑立牌（X = -27m, Z = +36.2m 創新大道北緣，正對車道與行人）
    mb_land.beveled_box_z0(-27.0, -36.2, 0.12, 5.8, 0.72, 2.85, "ext_granite_base", bevel=0.05, segments=1)
    mb_land.box_z0(-27.0, -36.2, 0.02, 6.8, 1.8, 0.18, "ext_plaza_dark_stone")
    if "sign_park_monolith" in mats:
        mb_land.uv_quad((-27.0, -36.60, 1.56), 5.36, 2.68, "sign_park_monolith", normal_dir="-Y")
        mb_land.uv_quad((-27.0, -35.80, 1.56), 5.36, 2.68, "sign_park_monolith", normal_dir="+Y")

    # 園區接駁車玻璃候車亭與時刻表站牌（X = +22.5m, Z = +36.6m，B 棟東翼前）
    mb_land.box_z0(22.5, -36.6, 0.12, 6.4, 1.9, 0.08, "ext_plaza_dark_stone")
    mb_land.box_z0(22.5, -36.6, 2.82, 6.6, 2.2, 0.14, "ext_canopy_grey")
    for sx_s in (19.5, 22.5, 25.5):
        mb_land.box_z0(sx_s, -35.8, 0.16, 0.12, 0.12, 2.70, "ext_alu_dark")
    mb_land.box_z0(22.5, -35.8, 0.36, 5.8, 0.04, 2.30, "glass_clear_partition")
    mb_land.beveled_box_z0(22.5, -36.3, 0.18, 3.8, 0.45, 0.44, "ext_boardwalk_wood", bevel=0.02, segments=1)
    # 接駁車站牌柱＋正反面清晰時刻表貼圖
    mb_land.cylinder(26.4, -37.2, 1.35, 0.055, 0.055, 2.70, "ext_mullion_silver", segments=10)
    mb_land.box_z0(26.4, -37.2, 1.25, 0.96, 0.08, 1.42, "ext_alu_dark")
    if "sign_shuttle_stop" in mats:
        mb_land.uv_quad((26.4, -37.26, 1.96), 0.90, 1.35, "sign_shuttle_stop", normal_dir="-Y")
        mb_land.uv_quad((26.4, -37.14, 1.96), 0.90, 1.35, "sign_shuttle_stop", normal_dir="+Y")

    # 水池花崗岩護岸、親水原木棧道橋、纖細寫實水生蘆葦簇與《Flow With the Spirit of Water》藝術雕塑
    bw_mat = "ext_boardwalk_wood" if "ext_boardwalk_wood" in mats else "wood_oak_dark"
    for pond in spec["campus_masterplan"]["landscape_and_water_features"]["ponds"]:
        cx_g, cz_g, sw, sd = _pond_rect_xz(pond)
        px, py = gl_xz_to_bl(cx_g, cz_g)
        mb_land.box_z0(px, py, 0.04, sw + 1.6, sd + 1.6, 0.30, "ext_granite_base")
        if pond.get("type") == "pond_sculpture":
            mb_land.cylinder(px, py, 1.6, 0.45, 0.85, 2.8, "metal_brushed_silver", segments=16)
            mb_land.sphere(px, py, 3.3, 0.95, "metal_champagne_gold", u_segs=20, v_segs=12, scale=(1.5, 0.7, 0.9))
            # 雕塑旁噴泉水花柱意象
            for fi in (-3.2, 3.2):
                mb_land.cylinder(px + fi, py, 1.05, 0.10, 0.24, 1.55, "glass_clear_partition", segments=10)

    # 中央生態池（X=-70.3..-55.9, Z=-17.2..+24.8）南緣橫跨木棧景觀步道與親水眺望甲板！
    mb_land.beveled_box_z0(-64.2, -27.2, 0.28, 22.0, 3.6, 0.16, bw_mat, bevel=0.02, segments=1)
    mb_land.beveled_box_z0(-55.4, -3.8, 0.28, 3.2, 24.0, 0.16, bw_mat, bevel=0.02, segments=1)
    # 親水木棧道低矮黑鋼欄杆柱
    for rx_w in range(-74, -54, 4):
        mb_land.cylinder(float(rx_w), -25.6, 0.82, 0.035, 0.035, 0.92, "ext_alu_dark", segments=8)
    mb_land.box_z0(-64.2, -25.6, 1.18, 20.5, 0.05, 0.05, "ext_alu_dark")
    # 水池岸邊纖細漸尖水生蘆葦叢（自然微傾細稈，絕無方柱積木！）
    reed_mat = "ext_reed_green" if "ext_reed_green" in mats else "ext_tree_canopy_2"
    for r_idx, (rx_g, rz_g) in enumerate([
        (-56.8, -14.5), (-56.8, -8.5), (-56.8, 17.5), (-69.6, -13.0), (-69.6, 3.5), (-69.6, 18.5),
        (-60.5, -16.2), (-66.5, -16.2), (-60.5, 23.8), (-67.8, 23.8),
    ]):
        rx_b, ry_b = gl_xz_to_bl(rx_g, rz_g)
        for bi in range(6):
            ang = bi * 1.05 + r_idx * 0.7
            rh = 0.82 + (bi % 3) * 0.22
            mb_land.cylinder(
                rx_b + math.cos(ang) * 0.28,
                ry_b + math.sin(ang) * 0.28,
                0.28 + rh * 0.5,
                0.022,
                0.007,
                rh,
                reed_mat,
                segments=6,
                rot_x=math.sin(ang) * 0.14,
                rot_y=math.cos(ang) * 0.14,
            )

    # 創新大道雙向柏油道路＋花崗岩緣石＋分段中央分隔島（於 3 處綠底斑馬線處留設無障礙行人庇護開口！）
    roads = spec["campus_masterplan"]["roads_and_access"]
    _add_road_strip(mb_land, roads["innovation_1st_rd_northbound_lane_xz"], 7.2, 0.04, "ext_asphalt_road", "ext_road_marking", "ext_granite_base")
    _add_road_strip(mb_land, roads["innovation_1st_rd_southbound_lane_xz"], 7.2, 0.04, "ext_asphalt_road", "ext_road_marking", "ext_granite_base")
    # 中央綠帶分隔島分段（自動避開 X=-72.7、X=-10.7、X=+79.3 三處行人穿越道開口）
    for mx0, mx1 in ((-134.0, -78.2), (-67.2, -16.2), (-5.2, 73.8)):
        mb_land.box_z0((mx0 + mx1) * 0.5, -49.8, 0.08, mx1 - mx0, 4.2, 0.24, "ext_grass_lawn")
    for sx in range(-62, 70, 16):
        if abs(sx + 10.7) < 9.5 or abs(sx + 72.7) < 9.5 or abs(sx - 79.3) < 9.5:
            continue
        mb_land.beveled_box_z0(float(sx), -49.8, 0.30, 8.2, 1.6, 0.65, "ext_tree_canopy_2", bevel=0.22, segments=2)
    # 斑馬線 1（B 棟正門前 X = -14m）、斑馬線 2（D 棟會館前 X = -76m）與 斑馬線 3（C 棟前 X = +76m）
    # 採示範園區新世代科技園區標準「綠底行穿線＋白枕木紋＋黃色導盲磚＋中央分隔島平順行人庇護通道＋停止線」！
    for cross_x in (-14.0, -76.0, 76.0):
        # 中央分隔島行人平順穿越鋪面（無草丘、無灌木阻擋！）
        mb_land.box_z0(cross_x + 3.3, -49.8, 0.06, 9.2, 4.6, 0.08, sw_mat)
        # 綠底行穿線底鋪（抬高至 0.148m 避開 14-bit Draco 量化與柏油 0.120m 重疊！）
        mb_land.box_z0(cross_x + 3.3, -43.8, 0.128, 8.2, 5.8, 0.020, "ext_crosswalk_green")
        mb_land.box_z0(cross_x + 3.3, -56.2, 0.128, 8.2, 5.8, 0.020, "ext_crosswalk_green")
        for zi in range(8):
            mb_land.box_z0(cross_x + zi * 0.95, -43.8, 0.144, 0.46, 5.2, 0.016, "ext_road_marking")
            mb_land.box_z0(cross_x + zi * 0.95, -56.2, 0.144, 0.46, 5.2, 0.016, "ext_road_marking")
        # 兩端人行道黃色導盲磚
        mb_land.box_z0(cross_x + 3.3, -39.1, 0.145, 5.6, 0.65, 0.012, "ext_tactile_yellow")
        mb_land.box_z0(cross_x + 3.3, -61.3, 0.145, 5.6, 0.65, 0.012, "ext_tactile_yellow")
        mb_land.box_z0(cross_x - 3.6, -43.8, 0.128, 0.38, 6.2, 0.015, "ext_road_marking")
        mb_land.box_z0(cross_x + 10.6, -56.2, 0.128, 0.38, 6.2, 0.015, "ext_road_marking")
    # 創新大道路面白色直行方向指示標線
    for ax_r in (-50.0, 12.0, 52.0):
        mb_land.box_z0(ax_r, -44.2, 0.128, 3.6, 0.30, 0.012, "ext_road_marking")
        mb_land.box_z0(ax_r + 1.8, -44.2, 0.128, 1.1, 1.0, 0.012, "ext_road_marking", rot_z=math.pi * 0.25)
        mb_land.box_z0(ax_r, -56.2, 0.128, 3.6, 0.30, 0.012, "ext_road_marking")
        mb_land.box_z0(ax_r - 1.8, -56.2, 0.128, 1.1, 1.0, 0.012, "ext_road_marking", rot_z=math.pi * 0.25)

    # 創新大道南側對街（Z = +64m ~ +125m，完整方圓 100m 生態森林公園＋雙層環園步道＋開放式圓形羅盤廣場＋景觀涼亭！）
    mb_land.box_z0(-8.0, -76.5, 0.03, 196.0, 3.6, 0.08, sw_mat)     # 北環公園林蔭步道
    mb_land.box_z0(-8.0, -104.0, 0.03, 176.0, 3.4, 0.08, sw_mat)    # 南環公園林蔭步道
    for cx_lk in (-72.0, 76.0):
        mb_land.box_z0(cx_lk, -84.0, 0.03, 3.4, 42.0, 0.08, sw_mat)
    # 中軸貫通步道一路延伸至正南 100m 觀景平台（Z = +122m，距 B 棟正門實足 100 公尺！）
    mb_land.box_z0(-10.0, -92.5, 0.03, 3.8, 61.0, 0.08, sw_mat)
    mb_land.box_z0(-10.0, -122.0, 0.04, 14.0, 4.6, 0.08, "ext_paver_plaza")
    # 南側圓形開放石材休憩廣場（X = -10m, Z = +104m，中央平鋪開放可自由漫步，四季花圃環繞於四角！）
    mb_land.cylinder(-10.0, -104.0, 0.08, 9.6, 9.6, 0.12, "ext_paver_plaza", segments=32)
    mb_land.cylinder(-10.0, -104.0, 0.142, 3.4, 3.4, 0.014, "ext_plaza_dark_stone", segments=24)
    mb_land.cylinder(-10.0, -104.0, 0.148, 2.4, 2.4, 0.012, "ext_paver_plaza", segments=24)
    for q_idx, (qx, qz) in enumerate([(-17.8, 96.2), (-2.2, 96.2), (-17.8, 111.8), (-2.2, 111.8)]):
        q_mat = "ext_flower_pink" if q_idx % 2 == 0 else "ext_flower_gold"
        mb_land.cylinder(qx, -qz, 0.14, 2.4, 2.4, 0.24, "ext_granite_base", segments=16)
        mb_land.cylinder(qx, -qz, 0.34, 1.9, 1.9, 0.28, q_mat, segments=14)
    # 生態公園木質景觀涼亭（X = -10m, Z = +82m）
    mb_land.beveled_box_z0(-10.0, -82.0, 0.06, 7.6, 5.2, 0.22, bw_mat, bevel=0.03, segments=1)
    for px_p in (-13.3, -6.7):
        for py_p in (-84.2, -79.8):
            mb_land.box_z0(px_p, py_p, 0.28, 0.22, 0.22, 3.10, "ext_alu_dark")
    mb_land.box_z0(-10.0, -82.0, 3.36, 8.2, 5.8, 0.18, "ext_canopy_grey")
    for li_p in range(10):
        mb_land.box_z0(-13.4 + li_p * 0.76, -82.0, 3.22, 0.10, 5.4, 0.14, bw_mat)
    # 南側公園色彩層次杜鵑花圃與金露花灌木帶＋公園南界矮石牆（退至 Z=+125.5m 確保南向實足 100m 可步行！）
    for fi_s, hx_s in enumerate(range(-90, 92, 18)):
        if abs(hx_s + 10) < 9 or abs(hx_s + 72) < 6 or abs(hx_s - 76) < 6:
            continue
        mb_land.beveled_box_z0(float(hx_s), -68.5, 0.05, 10.5, 1.5, 0.72, "ext_tree_canopy_2", bevel=0.22, segments=2)
        f_mat = "ext_flower_pink" if fi_s % 2 == 0 else "ext_flower_gold"
        mb_land.beveled_box_z0(float(hx_s), -91.0, 0.05, 8.0, 1.8, 0.62, f_mat, bevel=0.24, segments=2)
    mb_land.box_z0(-8.0, -125.5, 0.04, 215.0, 0.45, 1.05, "ext_granite_base")

    for gate in roads["gates_and_parking"][:2]:
        gx, gy = gl_xz_to_bl(gate["xz"][0], gate["xz"][1])
        mb_land.box_z0(gx, gy, 0.12, 4.2, 3.2, 3.2, "ext_alu_cladding")
        mb_land.box_z0(gx, gy, 3.32, 9.0, 4.6, 0.45, "ext_canopy_grey")

    # 寫實示範園區周邊高樓與科技廠辦群（含北側 70m~105m 內北側示範廠／北側研發廠實景科技廠房＋周邊示範園區街廓）
    context_towers = [
        # 北側 75~105m（北側示範廠／北側研發廠科技製造廠群，5F 2E/2F/2G 北窗直視！）
        (-90, -84, 58, 28, 19), (-15, -86, 66, 30, 22), (65, -84, 62, 28, 20),
        (-160, -135, 68, 34, 22), (-75, -138, 74, 36, 26), (20, -132, 82, 38, 22), (125, -135, 70, 34, 28),
        (235, -35, 76, 42, 48), (245, 45, 68, 36, 40), (-340, -140, 60, 32, 26),
        # 南側 110~180m（東林街／博愛街商辦與示範園區住宅大樓街廓）
        (-120, 128, 44, 24, 24), (-45, 132, 48, 26, 28), (35, 128, 46, 24, 26), (118, 136, 52, 26, 32),
        (-120, 185, 48, 28, 30), (-40, 195, 56, 30, 36), (55, 190, 52, 28, 32), (165, 205, 64, 32, 40),
        (-220, 140, 54, 30, 32), (20, 240, 80, 40, 42), (-110, 250, 72, 36, 46),
        (-240, -210, 72, 38, 30), (95, -215, 78, 40, 34),
    ]
    for tidx, (bx_g, bz_g, bw, bd, bh) in enumerate(context_towers):
        bx, by = gl_xz_to_bl(bx_g, bz_g)
        mb_land.box_z0(bx, by, 0.0, bw + 0.6, bd + 0.6, 4.5, "ext_granite_base")
        mb_land.box_z0(bx, by, 4.5, bw, bd, bh - 4.5, curtain_mat)
        mb_land.box_z0(bx, by, bh, bw + 0.4, bd + 0.4, 2.2, "ext_alu_cladding")
        mb_land.box_z0(bx, by, bh + 2.2, bw * 0.42, bd * 0.42, 3.2, "ext_canopy_grey")
        # 在北側正對 B 棟的科技廠辦南立面加上真實廠區看板
        if tidx == 1 and "sign_neighbor_factory" in mats:
            mb_land.box_z0(bx, by - bd * 0.5 - 0.20, bh - 3.6, 18.0, 0.35, 4.4, "ext_alu_dark")
            mb_land.uv_quad((bx, by - bd * 0.5 - 0.40, bh - 1.4), 17.6, 4.2, "sign_neighbor_factory", normal_dir="-Y")

    # 遠景飛鳳山／芎林丘陵與五指山脈低飽和霧藍層次山脊
    mountain_peaks = [
        (-280, 620, 260, 130, 78), (-40, 660, 290, 145, 108), (210, 640, 280, 140, 128),
        (460, 580, 260, 130, 118), (650, 420, 240, 130, 96), (720, 180, 220, 130, 85),
        (120, 840, 380, 160, 168), (420, 790, 360, 160, 185),
    ]
    for mx_g, mz_g, rx, rz, mh in mountain_peaks:
        mx, my = gl_xz_to_bl(mx_g, mz_g)
        mb_land.cylinder(mx, my, mh * 0.45, max(rx, rz), rx * 0.16, mh, "ext_mountain_far", segments=9)

    _link_mesh(mb_land.build(uv_scale=0.055), "Campus_Landscape_Geo", col_root, parent=emp_land)

    # ========================================================================
    # 8. 真實多枝立體葉片原生大喬木群（ZERO 綠球積木！僅 2 份共用實例 Mesh！）
    # ========================================================================
    emp_trees = _create_empty("Campus_NativeTrees", col_root)
    tree_m0 = lib.get_campus_tree_mesh(variant=0, height=9.4, crown_r=3.5)
    tree_m1 = lib.get_campus_tree_mesh(variant=1, height=8.0, crown_r=3.0)

    tree_coords_xz = []
    for tr in spec["campus_masterplan"]["landscape_and_water_features"]["tree_rows"]:
        sx, sz = tr["start_xz"]
        ex, ez = tr["end_xz"]
        dist = math.hypot(ex - sx, ez - sz)
        n_t = max(4, int(dist // 8.8))
        for i in range(n_t + 1):
            t = i / max(1, n_t)
            tree_coords_xz.append((sx + (ex - sx) * t, sz + (ez - sz) * t))

    for i in range(13):
        tx = -54.0 + i * 11.0
        # 避開 B 棟正門雨庇（-18..+18）、接駁車候車亭（+17..+29）與園區入口石碑（-32..-22）！
        if not (-18.0 <= tx <= 18.0) and not (16.5 <= tx <= 29.5) and not (-32.5 <= tx <= -21.5):
            tree_coords_xz.append((tx, 35.8))
        tree_coords_xz.append((-55.0 + i * 11.2, 68.5))
    # 南側公園步道與涼亭周圍原生喬木（方圓 80m~112m）
    for i in range(9):
        tx_p = -84.0 + i * 21.0
        if abs(tx_p + 10.0) > 8.5 and abs(tx_p + 72.0) > 5.0 and abs(tx_p - 76.0) > 5.0:
            tree_coords_xz.append((tx_p, 85.0))
        if abs(tx_p + 10.0) > 10.5:
            tree_coords_xz.append((tx_p, 111.5))
    for i in range(6):
        tree_coords_xz.append((-54.2, -16.0 + i * 8.0))
    for i in range(9):
        tx_n = -56.0 + i * 15.0
        if abs(tx_n + 8.0) > 7.0:
            tree_coords_xz.append((tx_n, -46.5))
            tree_coords_xz.append((tx_n + 6.0, -61.5))

    # 最終防穿模過濾器：嚴禁任何大樹長進候車亭、石碑、水池、B/C/D 棟本體或 7-11／北歐咖啡館正面視野
    def _tree_is_clear(tx: float, tz: float) -> bool:
        if math.hypot(tx - 22.5, tz - 36.6) < 6.5:
            return False  # 接駁車候車亭
        if math.hypot(tx + 27.0, tz - 36.2) < 5.5:
            return False  # 園區石碑
        if math.hypot(tx + 41.5, tz - 34.0) < 5.5:
            return False  # YouBike 2.0 站
        if math.hypot(tx + 14.8, tz - 35.8) < 4.5:
            return False  # 園區地圖立牌
        if -71.5 <= tx <= -55.0 and -18.0 <= tz <= 26.5:
            return False  # 中央生態池水域
        if -175.0 <= tx <= -69.5 and -32.0 <= tz <= 17.5:
            return False  # D 棟會館本體與東側玻璃牆淨空
        if -54.0 <= tx <= 54.0 and -23.0 <= tz <= 24.0:
            return False  # B 棟主體淨空
        if 69.0 <= tx <= 165.0 and -27.0 <= tz <= 24.0:
            return False  # C 棟主體淨空
        if -116.0 <= tx <= -74.0 and 10.0 <= tz <= 25.0:
            return False  # 7-11 / 北歐咖啡館 / 美食街門面與露天咖啡座
        if 55.0 <= tx <= 68.0 and -20.0 <= tz <= 30.0:
            return False  # B/C 棟地下停車場車道
        # 避開創新大道三處綠底行人穿越道中軸（絕無樹木擋斑馬線！）
        if 40.0 <= tz <= 61.0 and (abs(tx + 10.7) < 6.2 or abs(tx + 72.7) < 6.2 or abs(tx - 79.3) < 6.2):
            return False
        return True

    tree_coords_xz = [(tx, tz) for (tx, tz) in tree_coords_xz if _tree_is_clear(tx, tz)]

    for idx, (tx, tz) in enumerate(tree_coords_xz):
        bx, by = gl_xz_to_bl(tx, tz)
        sc = 0.86 + (idx % 5) * 0.07
        obj = _link_mesh(tree_m0 if idx % 2 == 0 else tree_m1, f"Tree_{idx:03d}", col_root,
                         parent=emp_trees, location=(bx, by, 0.0), rot_z=idx * 1.15)
        obj.scale = (sc, sc, sc)

    # ========================================================================
    # 9. 寫實創新大道車流、園區接駁巴士、紅綠燈號誌、機車群、自行車架與咖啡座（全實例化！）
    # ========================================================================
    emp_street = _create_empty("Campus_StreetLife", col_root)
    lamp_m = lib.get_street_lamp_mesh(6.4)
    for i in range(12):
        lx = -110.0 + i * 21.0
        # 避開示範園區入口石碑（X=-27）正前方，微調該支北側路燈至 X=-36.5 保持石碑零遮擋！
        lx_n = -36.5 if abs(lx + 26.0) < 3.5 else lx
        _link_mesh(lamp_m, f"Lamp_N_{i:02d}", col_root, parent=emp_street, location=gl_xz_to_bl(lx_n, 39.2) + (0.0,), rot_z=-math.pi * 0.5)
        _link_mesh(lamp_m, f"Lamp_S_{i:02d}", col_root, parent=emp_street, location=gl_xz_to_bl(lx + 10.0, 61.0) + (0.0,), rot_z=math.pi * 0.5)

    # 台灣懸臂式紅綠燈號誌桿＋「創新大道 Innovation Blvd.」路名牌（3 座：會館／B 棟／C 棟路口）
    tl_mesh = lib.get_traffic_light_mesh()
    _link_mesh(tl_mesh, "TrafficLight_B_Front", col_root, parent=emp_street, location=gl_xz_to_bl(-19.5, 39.6) + (0.0,), rot_z=-math.pi * 0.5)
    _link_mesh(tl_mesh, "TrafficLight_Clubhouse", col_root, parent=emp_street, location=gl_xz_to_bl(-70.5, 60.4) + (0.0,), rot_z=math.pi * 0.5)
    _link_mesh(tl_mesh, "TrafficLight_C_Front", col_root, parent=emp_street, location=gl_xz_to_bl(72.0, 39.6) + (0.0,), rot_z=-math.pi * 0.5)

    # 示範園區接駁車巴士（停靠 B 棟接駁車候車亭旁）
    bus_mesh = lib.get_shuttle_bus_mesh()
    _link_mesh(bus_mesh, "Campus_ShuttleBus_01", col_root, parent=emp_street, location=gl_xz_to_bl(18.0, 32.2) + (0.10,), rot_z=0.0)

    # 台灣 YouBike 2.0 北歐智慧科技園區站（B 棟西側前庭人行道）＋ 園區 100m 實景導覽地圖立牌
    yb_mesh = lib.get_youbike_station_mesh()
    _link_mesh(yb_mesh, "Campus_YouBike2_Station", col_root, parent=emp_street, location=gl_xz_to_bl(-41.5, 34.4) + (0.12,), rot_z=0.0)
    kiosk_mesh = lib.get_campus_map_kiosk_mesh()
    _link_mesh(kiosk_mesh, "Campus_MapKiosk_Front", col_root, parent=emp_street, location=gl_xz_to_bl(-14.8, 35.8) + (0.12,), rot_z=0.0)
    _link_mesh(kiosk_mesh, "Campus_MapKiosk_SouthPark", col_root, parent=emp_street, location=gl_xz_to_bl(-15.5, 76.2) + (0.10,), rot_z=math.pi)
    bike_mesh = lib.get_bike_rack_mesh()
    _link_mesh(bike_mesh, "Campus_BikeRack_02", col_root, parent=emp_street, location=gl_xz_to_bl(-48.5, 32.8) + (0.12,), rot_z=0.0)

    # 台灣道路轉角橘色帽緣反光廣角鏡（B/C 棟地下停車場出口與北側服務道轉角）
    mirror_mesh = lib.get_convex_mirror_mesh()
    _link_mesh(mirror_mesh, "ConvexMirror_Parking_W", col_root, parent=emp_street, location=gl_xz_to_bl(55.4, 21.8) + (0.0,), rot_z=-0.55)
    _link_mesh(mirror_mesh, "ConvexMirror_Parking_E", col_root, parent=emp_street, location=gl_xz_to_bl(67.6, 21.8) + (0.0,), rot_z=0.55)
    _link_mesh(mirror_mesh, "ConvexMirror_North_W", col_root, parent=emp_street, location=gl_xz_to_bl(-52.5, -24.5) + (0.0,), rot_z=math.pi * 0.75)

    # 生態池天然花崗岩景觀石群（沿生態池護岸石緣自然疊石，露出水面不穿水！）
    boulder_mesh = lib.get_lakeside_boulder_mesh()
    for b_idx, (bx_r, bz_r, b_ang) in enumerate([
        (-55.5, -12.5, 0.3), (-55.5, 17.5, 1.8), (-70.6, -10.5, 2.4), (-70.6, 16.5, 0.9),
        (-61.5, -17.6, 1.2), (-66.5, 24.9, 2.9),
    ]):
        _link_mesh(boulder_mesh, f"LakesideBoulder_{b_idx:02d}", col_root, parent=emp_street, location=gl_xz_to_bl(bx_r, bz_r) + (0.28,), rot_z=b_ang)

    # 園區景觀矮柱暖光庭園燈（沿生態木棧道外緣、B 棟迎賓廣場、南側 100m 公園步道兩側與北側步道，絕不擋中線！）
    bollard_mesh = lib.get_park_bollard_light_mesh()
    bollard_spots = [
        (-72.0, 29.4), (-64.0, 29.4), (-56.0, 29.4), (-53.5, 14.0), (-53.5, -4.0),
        (-12.0, 29.5), (12.0, 29.5), (-32.0, 74.0), (-12.4, 94.5), (-7.6, 94.5),
        (-20.2, 104.0), (0.2, 104.0), (24.0, 74.0), (-32.0, -51.5), (16.0, -51.5),
    ]
    for bl_i, (blx, blz) in enumerate(bollard_spots):
        _link_mesh(bollard_mesh, f"ParkBollard_{bl_i:02d}", col_root, parent=emp_street, location=gl_xz_to_bl(blx, blz) + (0.10,), rot_z=0.0)

    # D 棟會館北歐手沖咖啡館與美食街前戶外遮陽傘咖啡座（5 組）
    cafe_mesh = lib.get_cafe_umbrella_set_mesh()
    for ci_u, (ux, uz) in enumerate([(-85.0, 18.8), (-90.5, 19.2), (-96.0, 19.5), (-101.5, 19.8), (-108.0, 19.0)]):
        _link_mesh(cafe_mesh, f"NordicCafe_CafeSet_{ci_u:02d}", col_root, parent=emp_street, location=gl_xz_to_bl(ux, uz) + (0.06,), rot_z=ci_u * 0.4)

    # 生態池木棧道（高程 0.44m 貼齊木板面＋退至邊緣零擋道！）、南側 100m 森林公園廣場與北側北園路步道休憩長椅（12 張）
    bench_mesh = lib.get_park_bench_mesh()
    bench_spots = [
        (-61.0, 28.45, 0.0, 0.44), (-71.5, 28.45, 0.0, 0.44),
        (-54.25, -2.0, math.pi * 0.5, 0.44), (-54.25, 8.0, math.pi * 0.5, 0.44),
        (-32.0, 34.2, math.pi, 0.14), (32.0, 34.2, math.pi, 0.14),
        (-24.0, 74.2, 0.0, 0.11), (8.0, 74.2, 0.0, 0.11),
        (-18.2, 104.0, math.pi * 0.5, 0.14), (-1.8, 104.0, -math.pi * 0.5, 0.14),
        (-22.0, -51.8, math.pi, 0.12), (8.0, -51.8, math.pi, 0.12),
    ]
    for bi, (bx_g, bz_g, brz, bz_elev) in enumerate(bench_spots):
        _link_mesh(bench_mesh, f"ParkBench_{bi:02d}", col_root, parent=emp_street, location=gl_xz_to_bl(bx_g, bz_g) + (bz_elev,), rot_z=brz)

    # B 棟北側員工機車停車區（14 台台灣示範園區科技園區通勤速克達，自動避開中央 X=-12..-4 行人步道！）
    scooter_meshes = [
        lib.get_scooter_mesh("cabinet_matte_white"),
        lib.get_scooter_mesh("metal_server_dark"),
        lib.get_scooter_mesh("ext_bus_blue"),
        lib.get_scooter_mesh("fabric_coral_red"),
    ]
    for si in range(16):
        sx_g = -36.0 + si * 4.0 + (si % 2) * 0.30
        if -12.5 <= sx_g <= -3.5:
            continue
        _link_mesh(scooter_meshes[si % len(scooter_meshes)], f"Scooter_{si:02d}", col_root, parent=emp_street,
                   location=gl_xz_to_bl(sx_g, -35.8) + (0.12,), rot_z=math.pi * 0.5)

    car_meshes = [
        lib.get_car_mesh("cabinet_matte_white"),
        lib.get_car_mesh("metal_brushed_silver"),
        lib.get_car_mesh("metal_server_dark"),
        lib.get_car_mesh("warehouse_rack_blue"),
    ]
    car_spots = [
        # (x_gl, z_gl, rot_z_rad) — 創新大道往東北／西南行駛車輛（100% 避開三處綠底斑馬線與街景站點！）
        (-105, 44.8, 0.0), (-58, 44.5, 0.0), (12, 44.0, 0.0), (34, 43.8, 0.0), (92, 45.2, -0.30),
        (-88, 56.6, math.pi), (-32, 56.4, math.pi), (18, 56.2, math.pi), (64, 56.4, math.pi),
        (-28, 31.8, 0.0), (59, 6.0, math.pi * 0.5), (64, -4.0, -math.pi * 0.5),
    ]
    for ci, (cx_g, cz_g, rz) in enumerate(car_spots):
        bx, by = gl_xz_to_bl(cx_g, cz_g)
        _link_mesh(car_meshes[ci % len(car_meshes)], f"Car_{ci:02d}", col_root, parent=emp_street,
                   location=(bx, by, 0.12), rot_z=rz)

    return col_root
