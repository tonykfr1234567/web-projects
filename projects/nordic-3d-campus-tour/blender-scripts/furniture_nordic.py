# -*- coding: utf-8 -*-
"""
北歐簡約風（Scandinavian Minimalist）v2 極致擬真 ArchViz 高模家具與寫實資產庫
------------------------------------------------------------------------------
v2 建築級視覺模擬（Twinmotion / ArchDaily 級）升級重點：
1. 全面消滅方塊積木感：沙發坐墊、靠背、皺褶抱枕、橡木桌板與椅墊全面導入真實導角
   （bmesh.ops.bevel），圓球吊燈升級至 28×14 光滑球體零稜角。
2. 螢幕精準 0..1 UV 貼合：所有辦公螢幕（IDE 程式碼／Nordic Wi-Fi 7 儀表板）、
   會議室 75 吋簡報螢幕與展示廳螢幕均具備獨立 0..1 貼圖座標，呈現清晰發光真實 UI。
3. 桌面與吧台生活細節：桌墊、筆電、雙螢幕、鍵鼠、咖啡杯、資料夾與筆記本；吧台配置
   雙孔義式咖啡機、磨豆機、排排馬克杯、玻璃點心罩與黑鐵吊架植栽。
4. 真實植物與行道樹（徹底告別綠球積木！）：
   - 室內琴葉榕／龜背芋／橄欖樹：自然彎曲分枝木幹＋36 片以上微彎曲雙段透明葉片卡片
     （0..1 UV 對應 leaf_fiddle_rgba / leaf_monstera_rgba）＋羅紋陶盆與鵝卵石。
   - 戶外園區大喬木：粗壯分叉樹幹＋多層立體交錯樹葉叢片（tree_foliage_cluster_rgba）。
5. 園區街道寫實細節：現代流線汽車（多車色＋深色車窗＋鋁圈）與北歐暗灰建築路燈。
"""

import math
import bpy
import bmesh
from mathutils import Matrix, Vector


class MeshBuilder:
    """高效率多材質 BMesh 建構器：支援真實導角體、顯式 0..1 UV 卡片、彎曲葉片與世界比例 UV。"""

    def __init__(self, name: str, mats: dict):
        self.name = name
        self.mats = mats
        self.bm = bmesh.new()
        self._mat_list = []
        self._mat_index = {}
        # 儲存已設定顯式 UV 的面（例如螢幕 UI、植物葉片），避免 build() 被立方投影覆蓋
        self._explicit_uv_faces = set()
        self._uv_layer = self.bm.loops.layers.uv.new("UVMap")

    def _get_mat_idx(self, mat_key: str) -> int:
        if mat_key not in self._mat_index:
            mat = self.mats[mat_key]
            idx = len(self._mat_list)
            self._mat_list.append(mat)
            self._mat_index[mat_key] = idx
        return self._mat_index[mat_key]

    def _assign_mat(self, faces, mat_key: str, smooth: bool = False):
        idx = self._get_mat_idx(mat_key)
        for f in faces:
            f.material_index = idx
            if smooth:
                f.smooth = True

    def box(self, cx: float, cy: float, cz: float, sx: float, sy: float, sz: float,
            mat_key: str, rot_z: float = 0.0, rot_x: float = 0.0, rot_y: float = 0.0):
        mat_t = Matrix.Translation((cx, cy, cz))
        mat_r = (
            Matrix.Rotation(rot_z, 4, "Z")
            @ Matrix.Rotation(rot_y, 4, "Y")
            @ Matrix.Rotation(rot_x, 4, "X")
        )
        mat_s = Matrix.Diagonal((sx, sy, sz, 1.0))
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=mat_t @ mat_r @ mat_s)
        verts = set(res["verts"])
        faces = [f for f in self.bm.faces if all(v in verts for v in f.verts)]
        self._assign_mat(faces, mat_key)
        return faces

    def box_z0(self, cx: float, cy: float, z0: float, sx: float, sy: float, sz: float,
               mat_key: str, rot_z: float = 0.0, rot_x: float = 0.0, rot_y: float = 0.0):
        return self.box(cx, cy, z0 + sz * 0.5, sx, sy, sz, mat_key, rot_z=rot_z, rot_x=rot_x, rot_y=rot_y)

    def beveled_box_z0(self, cx: float, cy: float, z0: float, sx: float, sy: float, sz: float,
                       mat_key: str, bevel: float = 0.025, segments: int = 2,
                       rot_z: float = 0.0, rot_x: float = 0.0, rot_y: float = 0.0, smooth: bool = True):
        """建立帶柔順建築導角與光滑高光過渡的圓潤體（沙發、坐墊、靠枕、高工藝橡木桌專用）。"""
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0, matrix=Matrix.Diagonal((sx, sy, sz, 1.0)))
        eff_b = min(bevel, sx * 0.35, sy * 0.35, sz * 0.35)
        if eff_b > 0.001:
            bmesh.ops.bevel(
                tmp, geom=list(tmp.edges), offset=eff_b,
                offset_type="OFFSET", segments=segments, profile=0.55,
                affect="EDGES", clamp_overlap=True,
            )
        xf = (
            Matrix.Translation((cx, cy, z0 + sz * 0.5))
            @ Matrix.Rotation(rot_z, 4, "Z")
            @ Matrix.Rotation(rot_y, 4, "Y")
            @ Matrix.Rotation(rot_x, 4, "X")
        )
        bmesh.ops.transform(tmp, matrix=xf, verts=tmp.verts)
        idx = self._get_mat_idx(mat_key)
        vert_map = [self.bm.verts.new(v.co) for v in tmp.verts]
        new_faces = []
        for f in tmp.faces:
            try:
                nf = self.bm.faces.new([vert_map[v.index] for v in f.verts])
                nf.material_index = idx
                nf.smooth = smooth
                new_faces.append(nf)
            except ValueError:
                pass
        tmp.free()
        return new_faces

    def cylinder(self, cx: float, cy: float, cz: float, r_bottom: float, r_top: float,
                 height: float, mat_key: str, segments: int = 16,
                 rot_x: float = 0.0, rot_y: float = 0.0, rot_z: float = 0.0, smooth: bool = True):
        mat_t = Matrix.Translation((cx, cy, cz))
        mat_r = (
            Matrix.Rotation(rot_z, 4, "Z")
            @ Matrix.Rotation(rot_y, 4, "Y")
            @ Matrix.Rotation(rot_x, 4, "X")
        )
        res = bmesh.ops.create_cone(
            self.bm, cap_ends=True, cap_tris=False, segments=segments,
            radius1=r_bottom, radius2=r_top, depth=height, matrix=mat_t @ mat_r,
        )
        verts = set(res["verts"])
        faces = [f for f in self.bm.faces if all(v in verts for v in f.verts)]
        self._assign_mat(faces, mat_key, smooth=smooth)
        return faces

    def branch_segment(self, p0, p1, r0: float, r1: float, mat_key: str, segments: int = 7):
        """依空間兩點 p0 -> p1 建立自然斜向木質枝幹。"""
        v0, v1 = Vector(p0), Vector(p1)
        diff = v1 - v0
        length = diff.length
        if length < 1e-4:
            return
        mid = (v0 + v1) * 0.5
        q = diff.normalized().to_track_quat("Z", "Y")
        mat = Matrix.Translation(mid) @ q.to_matrix().to_4x4()
        res = bmesh.ops.create_cone(
            self.bm, cap_ends=True, cap_tris=False, segments=segments,
            radius1=r0, radius2=r1, depth=length, matrix=mat,
        )
        verts = set(res["verts"])
        faces = [f for f in self.bm.faces if all(v in verts for v in f.verts)]
        self._assign_mat(faces, mat_key, smooth=True)

    def sphere(self, cx: float, cy: float, cz: float, radius: float, mat_key: str,
               u_segs: int = 24, v_segs: int = 14, scale=(1.0, 1.0, 1.0)):
        """建立光滑 UV 球體（28×14 用於北歐吊燈，完全無多邊形稜角！）。"""
        mat_t = Matrix.Translation((cx, cy, cz))
        mat_s = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        res = bmesh.ops.create_uvsphere(
            self.bm, u_segments=u_segs, v_segments=v_segs, radius=radius, matrix=mat_t @ mat_s,
        )
        verts = set(res["verts"])
        faces = [f for f in self.bm.faces if all(v in verts for v in f.verts)]
        self._assign_mat(faces, mat_key, smooth=True)
        return faces

    def uv_quad(self, center, width: float, height: float, mat_key: str,
                normal_dir="-Y", rot_z: float = 0.0, rot_x: float = 0.0):
        """建立精確 0..1 UV 四邊形（用於高解析發光螢幕 UI 與透明葉片）。"""
        hw, hh = width * 0.5, height * 0.5
        if normal_dir == "-Y":
            # 面向 -Y（觀者站在 -Y 望向 +Y 螢幕正向閱讀）
            pts = [(-hw, 0, -hh), (hw, 0, -hh), (hw, 0, hh), (-hw, 0, hh)]
        elif normal_dir == "+Y":
            # 面向 +Y（觀者站在 +Y 望向 -Y 螢幕正向閱讀）
            pts = [(hw, 0, -hh), (-hw, 0, -hh), (-hw, 0, hh), (hw, 0, hh)]
        else:
            pts = [(-hw, -hh, 0), (hw, -hh, 0), (hw, hh, 0), (-hw, hh, 0)]

        uvs = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
        xf = Matrix.Translation(center) @ Matrix.Rotation(rot_z, 4, "Z") @ Matrix.Rotation(rot_x, 4, "X")
        vs = [self.bm.verts.new(xf @ Vector(p)) for p in pts]
        try:
            f = self.bm.faces.new(vs)
            f.material_index = self._get_mat_idx(mat_key)
            for loop, uv in zip(f.loops, uvs):
                loop[self._uv_layer].uv = uv
            self._explicit_uv_faces.add(f)
            return f
        except ValueError:
            return None

    def arched_leaf_card(self, origin, width: float, length: float, mat_key: str,
                         yaw: float, pitch: float, droop: float = 0.22):
        """建立真實微彎下垂的 2 段式立體植物葉片（0..1 UV，徹底告別硬板與綠球！）。"""
        hw = width * 0.5
        # 葉柄在 (0,0,0)，沿 +Y 伸展並向上拱起再自然微垂
        local_pts = [
            (-hw * 0.72, 0.0, 0.0),
            (hw * 0.72, 0.0, 0.0),
            (-hw, length * 0.48, length * 0.14),
            (hw, length * 0.48, length * 0.14),
            (-hw * 0.78, length, length * (0.14 - droop)),
            (hw * 0.78, length, length * (0.14 - droop)),
        ]
        xf = Matrix.Translation(origin) @ Matrix.Rotation(yaw, 4, "Z") @ Matrix.Rotation(pitch, 4, "X")
        vs = [self.bm.verts.new(xf @ Vector(p)) for p in local_pts]
        idx = self._get_mat_idx(mat_key)
        quads = [
            ((vs[0], vs[1], vs[3], vs[2]), [(0.0, 0.0), (1.0, 0.0), (1.0, 0.52), (0.0, 0.52)]),
            ((vs[2], vs[3], vs[5], vs[4]), [(0.0, 0.52), (1.0, 0.52), (1.0, 1.0), (0.0, 1.0)]),
        ]
        for qv, quv in quads:
            try:
                f = self.bm.faces.new(qv)
                f.material_index = idx
                f.smooth = True
                for loop, uv in zip(f.loops, quv):
                    loop[self._uv_layer].uv = uv
                self._explicit_uv_faces.add(f)
            except ValueError:
                pass

    def build(self, uv_scale: float = 1.0) -> bpy.types.Mesh:
        # 僅對非顯式 UV 看板/葉片面重算外法線，嚴禁翻轉 uv_quad 精準指定的朝外法線！
        recalc_faces = [f for f in self.bm.faces if f not in self._explicit_uv_faces]
        if recalc_faces:
            bmesh.ops.recalc_face_normals(self.bm, faces=recalc_faces)
        uv_layer = self.bm.loops.layers.uv.verify()
        for f in self.bm.faces:
            if f in self._explicit_uv_faces:
                continue
            n = f.normal
            ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
            for loop in f.loops:
                co = loop.vert.co
                if az >= ax and az >= ay:
                    u, v = co.x * uv_scale, co.y * uv_scale
                elif ax >= ay and ax >= az:
                    u, v = co.y * uv_scale, co.z * uv_scale
                else:
                    u, v = co.x * uv_scale, co.z * uv_scale
                loop[uv_layer].uv = (u, v)

        if self.name in bpy.data.meshes:
            mesh = bpy.data.meshes[self.name]
            mesh.clear_geometry()
            mesh.materials.clear()
        else:
            mesh = bpy.data.meshes.new(self.name)

        self.bm.to_mesh(mesh)
        self.bm.free()
        if mesh.uv_layers:
            mesh.uv_layers[0].name = "UVMap"
            mesh.uv_layers[0].active = True
            mesh.uv_layers[0].active_render = True
        for mat in self._mat_list:
            mesh.materials.append(mat)
        mesh.update()
        return mesh


class NordicAssetLibrary:
    """v2 高工藝北歐家具、擬真植物、高畫質螢幕與園區物件共用實例庫。"""

    def __init__(self, mats: dict):
        self.mats = mats
        self.cache = {}

    def _cached(self, key: str, builder_fn):
        if key not in self.cache:
            self.cache[key] = builder_fn()
        return self.cache[key]

    def place(self, mesh: bpy.types.Mesh, name: str, location, rot_z: float = 0.0,
              collection=None, scale=(1.0, 1.0, 1.0)):
        obj = bpy.data.objects.new(name, mesh)
        obj.location = location
        obj.rotation_euler = (0.0, 0.0, rot_z)
        obj.scale = scale
        if collection is None:
            bpy.context.scene.collection.objects.link(obj)
        else:
            collection.objects.link(obj)
        return obj

    # ------------------------------------------------------------------------
    # 1. 高工藝北歐工位（圓角橡木桌面＋桌墊＋發光 UI 螢幕＋鍵鼠＋咖啡杯筆記本＋人體工學椅）
    # ------------------------------------------------------------------------
    def get_workstation_mesh(
        self,
        width: float = 1.60,
        depth: float = 0.70,
        has_side_cab: bool = False,
        side_cab_side: str = "right",
        screen_fabric: str = "fabric_sage",
        with_chair: bool = True,
        with_monitor: bool = True,
        num_monitors: int = 1,
        with_screen: bool = True,
        screen_mat: str = "screen_code_ide",
    ) -> bpy.types.Mesh:
        key = (
            f"WS2_{int(round(width*100))}x{int(round(depth*100))}"
            f"_c{int(has_side_cab)}{side_cab_side[0]}_s{int(with_screen)}_{screen_fabric}"
            f"_ch{int(with_chair)}_m{num_monitors if with_monitor else 0}_{screen_mat}"
        )

        def _build():
            mb = MeshBuilder(key, self.mats)
            h_desk = 0.74
            t_top = 0.028

            # 精緻倒角白橡木桌面
            mb.beveled_box_z0(0.0, 0.0, h_desk - t_top, width, depth, t_top, "wood_oak_desk", bevel=0.008, segments=2)

            # 細黑框金屬斜角門型腳＋桌下理線槽
            leg_x = width * 0.5 - 0.06
            leg_y = depth * 0.5 - 0.055
            leg_h = h_desk - t_top
            for sx_sign in (-1.0, 1.0):
                lx = sx_sign * leg_x
                mb.box_z0(lx, -leg_y, 0.0, 0.036, 0.036, leg_h, "metal_black_frame")
                mb.box_z0(lx, leg_y, 0.0, 0.036, 0.036, leg_h, "metal_black_frame")
                mb.box_z0(lx, 0.0, leg_h - 0.035, 0.036, depth - 0.11, 0.035, "metal_black_frame")
                mb.box_z0(lx, 0.0, 0.015, 0.032, depth - 0.11, 0.022, "metal_black_frame")
            mb.box_z0(0.0, depth * 0.24, h_desk - 0.14, width - 0.28, 0.11, 0.06, "metal_black_frame")

            # CONCEPT 北歐吸音布面＋頂部霧面玻璃半高屏風（總高 44cm，呼應知識庫實拍！）
            if with_screen:
                mb.beveled_box_z0(0.0, depth * 0.5 - 0.02, h_desk - 0.02, width - 0.03, 0.028, 0.30, screen_fabric, bevel=0.008, segments=1)
                mb.box_z0(0.0, depth * 0.5 - 0.02, h_desk + 0.28, width - 0.04, 0.012, 0.14, "glass_frosted_brick")
                mb.box_z0(0.0, depth * 0.5 - 0.02, h_desk + 0.42, width - 0.03, 0.024, 0.016, "metal_brushed_silver")

            # 桌面生活化細節：毛氈桌墊＋高解析發光螢幕（含真實 IDE / Wi-Fi 7 儀表板畫面）＋筆電＋咖啡杯＋資料夾
            if with_monitor:
                seats = 2 if width >= 2.80 else 1
                s_mat_ok = screen_mat if screen_mat in self.mats else "screen_monitor"
                for si in range(seats):
                    cx_seat = 0.0 if seats == 1 else (si - (seats - 1) * 0.5) * (width / seats)
                    # 深暖灰毛氈大桌墊
                    mb.beveled_box_z0(cx_seat, -0.04, h_desk, 0.72, 0.34, 0.004, "fabric_charcoal", bevel=0.002, segments=1)
                    mon_offsets = [0.0] if num_monitors == 1 else [-0.30, 0.30]
                    for mi, mo in enumerate(mon_offsets):
                        mx = cx_seat + mo
                        my = depth * 0.22
                        mb.beveled_box_z0(mx, my, h_desk, 0.21, 0.14, 0.010, "metal_brushed_silver", bevel=0.003, segments=1)
                        mb.box_z0(mx, my + 0.035, h_desk + 0.010, 0.034, 0.022, 0.17, "metal_brushed_silver")
                        mb.beveled_box_z0(mx, my + 0.012, h_desk + 0.135, 0.58, 0.020, 0.34, "metal_black_frame", bevel=0.005, segments=1)
                        # 精準 0..1 UV 發光螢幕面（面向 -Y 坐者方向）
                        sm = s_mat_ok if mi == 0 else ("screen_nordic_wifi7" if "screen_nordic_wifi7" in self.mats else s_mat_ok)
                        mb.uv_quad((mx, my + 0.001, h_desk + 0.305), 0.556, 0.312, sm, normal_dir="-Y")
                    # 極簡無線鍵盤與人體工學滑鼠
                    mb.beveled_box_z0(cx_seat - 0.04, -0.10, h_desk + 0.004, 0.36, 0.125, 0.012, "cabinet_matte_white", bevel=0.003, segments=1)
                    mb.beveled_box_z0(cx_seat + 0.22, -0.10, h_desk + 0.004, 0.064, 0.108, 0.024, "metal_black_frame", bevel=0.010, segments=2)
                    # 左側微開筆電／平板＋筆記本＋右側北歐陶瓷馬克杯
                    mb.beveled_box_z0(cx_seat - 0.50, -0.02, h_desk, 0.24, 0.18, 0.016, "fabric_oatmeal", bevel=0.003, segments=1, rot_z=0.12)
                    mb.cylinder(cx_seat + 0.44, -0.04, h_desk + 0.048, 0.036, 0.041, 0.095, "ceramic_pot", segments=14)
                    mb.box_z0(cx_seat + 0.54, 0.14, h_desk, 0.12, 0.22, 0.24, "wood_oak_dark")

            # 選配 90×45cm 倒角側櫃（抽屜把手細節）
            if has_side_cab:
                sgn = 1.0 if side_cab_side == "right" else -1.0
                cab_w, cab_d, cab_h = 0.45, 0.90, 0.68
                cab_x = sgn * (width * 0.5 + cab_w * 0.5 + 0.01)
                cab_y = -0.10
                mb.beveled_box_z0(cab_x, cab_y, 0.02, cab_w, cab_d, cab_h - 0.045, "cabinet_matte_white", bevel=0.008, segments=1)
                mb.beveled_box_z0(cab_x, cab_y, cab_h - 0.025, cab_w + 0.012, cab_d + 0.012, 0.026, "wood_oak_desk", bevel=0.006, segments=1)
                for dz in (0.22, 0.44):
                    mb.box_z0(cab_x - sgn * (cab_w * 0.5 + 0.003), cab_y, dz, 0.006, cab_d - 0.08, 0.008, "metal_black_frame")

            # 高工藝曲面人體工學辦公椅
            if with_chair:
                seats = 2 if width >= 2.80 else 1
                for si in range(seats):
                    cx_seat = 0.0 if seats == 1 else (si - (seats - 1) * 0.5) * (width / seats)
                    self._add_ergonomic_chair_geom(mb, cx_seat, -depth * 0.5 - 0.25, 0.0, "fabric_charcoal")

            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def _add_ergonomic_chair_geom(self, mb: MeshBuilder, cx: float, cy: float, rot_z: float,
                                  fabric_key: str = "fabric_charcoal"):
        """高擬真北歐人體工學網背辦公椅（五爪滑輪腳＋圓潤倒角坐墊＋曲面腰靠＋頭枕）。"""
        # 氣壓中柱＋五爪金屬底座＋5 顆滑輪
        mb.cylinder(cx, cy, 0.23, 0.028, 0.026, 0.36, "metal_brushed_silver", segments=10)
        for i in range(5):
            ang = rot_z + i * (2.0 * math.pi / 5.0)
            dx, dy = math.cos(ang), math.sin(ang)
            mb.box_z0(cx + dx * 0.14, cy + dy * 0.14, 0.055, 0.28, 0.030, 0.024, "metal_black_frame", rot_z=ang)
            mb.cylinder(cx + dx * 0.26, cy + dy * 0.26, 0.026, 0.024, 0.024, 0.050, "metal_black_frame", segments=8)
        # 圓潤加厚海綿坐墊
        mb.beveled_box_z0(cx, cy, 0.43, 0.49, 0.47, 0.072, fabric_key, bevel=0.026, segments=2, rot_z=rot_z)
        # 微仰人體工學弧形網背＋腰托＋框條
        back_dx = math.sin(rot_z) * 0.23
        back_dy = -math.cos(rot_z) * 0.23
        mb.box_z0(cx + back_dx * 0.9, cy + back_dy * 0.9, 0.46, 0.06, 0.035, 0.22, "metal_black_frame", rot_z=rot_z)
        mb.beveled_box_z0(cx + back_dx * 1.06, cy + back_dy * 1.06, 0.54, 0.46, 0.052, 0.48, fabric_key,
                          bevel=0.020, segments=2, rot_z=rot_z, rot_x=-0.10)
        # 雙側 T 型扶手
        for side in (-1.0, 1.0):
            ax = cx + math.cos(rot_z) * (side * 0.26)
            ay = cy + math.sin(rot_z) * (side * 0.26)
            mb.box_z0(ax, ay, 0.46, 0.028, 0.036, 0.18, "metal_black_frame", rot_z=rot_z)
            mb.beveled_box_z0(ax, ay, 0.64, 0.052, 0.24, 0.028, "metal_black_frame", bevel=0.008, segments=1, rot_z=rot_z)

    def _add_meeting_chair_geom(self, mb: MeshBuilder, cx: float, cy: float, rot_z: float, fabric_key: str):
        """高擬真北歐曲木實木腳布面餐會椅（微斜錐形橡木椅腳＋圓角軟包靠背）。"""
        for sx in (-0.18, 0.18):
            for sy in (-0.18, 0.18):
                lx = cx + sx * math.cos(rot_z) - sy * math.sin(rot_z)
                ly = cy + sx * math.sin(rot_z) + sy * math.cos(rot_z)
                mb.cylinder(lx, ly, 0.215, 0.012, 0.018, 0.43, "wood_oak_dark", segments=8)
        mb.beveled_box_z0(cx, cy, 0.425, 0.46, 0.44, 0.062, fabric_key, bevel=0.024, segments=2, rot_z=rot_z)
        bx = cx + math.sin(rot_z) * 0.20
        by = cy - math.cos(rot_z) * 0.20
        mb.beveled_box_z0(bx, by, 0.48, 0.45, 0.058, 0.34, fabric_key, bevel=0.022, segments=2, rot_z=rot_z, rot_x=-0.08)

    def get_chair_mesh(self, fabric_key: str = "fabric_charcoal", style: str = "office") -> bpy.types.Mesh:
        key = f"Chair2_{style}_{fabric_key}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            if style == "office":
                self._add_ergonomic_chair_geom(mb, 0.0, 0.0, 0.0, fabric_key)
            elif style == "meeting":
                self._add_meeting_chair_geom(mb, 0.0, 0.0, 0.0, fabric_key)
            elif style == "stool":
                for sx in (-0.15, 0.15):
                    for sy in (-0.15, 0.15):
                        mb.cylinder(sx, sy, 0.35, 0.011, 0.015, 0.70, "metal_black_frame", segments=8)
                mb.box_z0(0.0, 0.0, 0.22, 0.30, 0.30, 0.015, "metal_black_frame")
                mb.cylinder(0.0, 0.0, 0.72, 0.185, 0.185, 0.050, fabric_key, segments=18)
                mb.beveled_box_z0(0.0, -0.17, 0.74, 0.33, 0.048, 0.20, "wood_oak_desk", bevel=0.016, segments=2)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    # ------------------------------------------------------------------------
    # 2. 主管辦公桌組
    # ------------------------------------------------------------------------
    def get_executive_desk_mesh(self, width: float = 2.00, depth: float = 0.85,
                                return_side: str = "right") -> bpy.types.Mesh:
        key = f"ExecDesk2_{int(width*100)}x{int(depth*100)}_{return_side}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            h = 0.75
            mb.beveled_box_z0(0.0, 0.0, h - 0.04, width, depth, 0.04, "wood_oak_desk", bevel=0.010, segments=2)
            mb.box_z0(0.0, depth * 0.36, 0.18, width - 0.24, 0.028, h - 0.22, "wood_slat_wall")
            for sx in (-width * 0.5 + 0.08, width * 0.5 - 0.08):
                mb.beveled_box_z0(sx, 0.0, 0.0, 0.055, depth - 0.08, h - 0.04, "metal_black_frame", bevel=0.006, segments=1)
            sgn = 1.0 if return_side == "right" else -1.0
            rx = sgn * (width * 0.5 - 0.24)
            ry = -depth * 0.5 - 0.55
            mb.beveled_box_z0(rx, ry, 0.02, 0.48, 1.10, 0.66, "cabinet_matte_white", bevel=0.008, segments=1)
            mb.beveled_box_z0(rx, ry, 0.68, 0.50, 1.12, 0.032, "wood_oak_desk", bevel=0.008, segments=1)
            # 雙螢幕（貼 Nordic Wi-Fi 7 營運儀表板與簡報）
            sm1 = "screen_nordic_wifi7" if "screen_nordic_wifi7" in self.mats else "screen_monitor"
            sm2 = "screen_presentation" if "screen_presentation" in self.mats else "screen_monitor"
            for mi, mx in enumerate((-0.31, 0.31)):
                mb.beveled_box_z0(mx, 0.16, h, 0.19, 0.14, 0.012, "metal_brushed_silver", bevel=0.003, segments=1)
                mb.box_z0(mx, 0.19, h + 0.012, 0.032, 0.022, 0.16, "metal_brushed_silver")
                mb.beveled_box_z0(mx, 0.17, h + 0.135, 0.58, 0.020, 0.34, "metal_black_frame", bevel=0.005, segments=1)
                mb.uv_quad((mx, 0.159, h + 0.305), 0.556, 0.312, sm1 if mi == 0 else sm2, normal_dir="-Y")
            mb.beveled_box_z0(0.0, -0.14, h, 0.38, 0.13, 0.014, "cabinet_matte_white", bevel=0.003, segments=1)
            # 香檳金北歐穹頂桌燈
            mb.cylinder(-width * 0.38, 0.18, h + 0.015, 0.085, 0.085, 0.03, "metal_champagne_gold", segments=16)
            mb.cylinder(-width * 0.38, 0.18, h + 0.22, 0.010, 0.010, 0.38, "metal_champagne_gold", segments=10)
            mb.sphere(-width * 0.38, 0.18, h + 0.43, 0.11, "light_warm_3200k", u_segs=18, v_segs=10)
            self._add_ergonomic_chair_geom(mb, 0.0, -depth * 0.5 - 0.30, 0.0, "fabric_oatmeal")
            self._add_meeting_chair_geom(mb, -0.48, depth * 0.5 + 0.42, math.pi, "fabric_sage")
            self._add_meeting_chair_geom(mb, 0.48, depth * 0.5 + 0.42, math.pi, "fabric_sage")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    # ------------------------------------------------------------------------
    # 3. 高工藝會議桌、圓桌與發光簡報大螢幕
    # ------------------------------------------------------------------------
    def get_meeting_table_mesh(self, length: float = 3.20, width: float = 1.25,
                               seats_per_side: int = 4, end_seats: bool = True,
                               chair_fabric: str = "fabric_mist_blue") -> bpy.types.Mesh:
        key = f"MeetingTbl2_{int(length*100)}x{int(width*100)}_s{seats_per_side}_e{int(end_seats)}_{chair_fabric}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            h = 0.74
            mb.beveled_box_z0(0.0, 0.0, h - 0.038, length, width, 0.038, "wood_oak_desk", bevel=0.016, segments=2)
            mb.beveled_box_z0(0.0, 0.0, h + 0.001, length * 0.50, 0.13, 0.008, "metal_black_frame", bevel=0.002, segments=1)
            # 桌面會議小物（筆記本＋水杯）
            mb.cylinder(0.18, 0.24, h + 0.045, 0.032, 0.036, 0.09, "ceramic_white", segments=12)
            mb.cylinder(-0.32, -0.22, h + 0.045, 0.032, 0.036, 0.09, "ceramic_pot", segments=12)
            num_legs = 2 if length < 3.6 else 3
            for i in range(num_legs):
                lx = 0.0 if num_legs == 1 else (i / (num_legs - 1) - 0.5) * (length - 0.85)
                mb.beveled_box_z0(lx, 0.0, 0.0, 0.08, width * 0.56, h - 0.038, "metal_black_frame", bevel=0.008, segments=1)
                mb.beveled_box_z0(lx, 0.0, 0.0, 0.24, width * 0.68, 0.032, "metal_black_frame", bevel=0.006, segments=1)
            if seats_per_side > 0:
                spacing = (length - 0.42) / seats_per_side
                for i in range(seats_per_side):
                    cx = -((seats_per_side - 1) * 0.5) * spacing + i * spacing
                    self._add_meeting_chair_geom(mb, cx, -width * 0.5 - 0.30, 0.0, chair_fabric)
                    self._add_meeting_chair_geom(mb, cx, width * 0.5 + 0.30, math.pi, chair_fabric)
            if end_seats:
                self._add_meeting_chair_geom(mb, -length * 0.5 - 0.32, 0.0, -math.pi * 0.5, chair_fabric)
                self._add_meeting_chair_geom(mb, length * 0.5 + 0.32, 0.0, math.pi * 0.5, chair_fabric)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_round_table_mesh(self, diameter: float = 1.05, seats: int = 4,
                             chair_fabric: str = "fabric_oatmeal") -> bpy.types.Mesh:
        key = f"RoundTbl2_{int(diameter*100)}_s{seats}_{chair_fabric}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            r = diameter * 0.5
            mb.cylinder(0.0, 0.0, 0.725, r, r, 0.034, "wood_oak_desk", segments=28)
            mb.cylinder(0.0, 0.0, 0.36, 0.042, 0.042, 0.70, "metal_black_frame", segments=14)
            mb.cylinder(0.0, 0.0, 0.015, r * 0.52, r * 0.48, 0.03, "metal_black_frame", segments=22)
            # 桌面陶瓷杯
            mb.cylinder(0.14, 0.10, 0.785, 0.034, 0.038, 0.088, "ceramic_pot", segments=12)
            for i in range(seats):
                ang = i * (2.0 * math.pi / seats)
                dist = r + 0.32
                cx, cy = math.cos(ang) * dist, math.sin(ang) * dist
                self._add_meeting_chair_geom(mb, cx, cy, ang + math.pi * 0.5, chair_fabric)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_wall_tv_mesh(self, width: float = 1.55, height: float = 0.88) -> bpy.types.Mesh:
        """會議室壁掛顯示器（貼上 1920×1080 企業簡報畫面＋視訊音訊條）。"""
        key = f"WallTV2_{int(width*100)}x{int(height*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.beveled_box_z0(0.0, 0.0, 0.0, width, 0.042, height, "metal_black_frame", bevel=0.008, segments=1)
            sm = "screen_presentation" if "screen_presentation" in self.mats else "screen_tv_nordic"
            mb.uv_quad((0.0, 0.023, height * 0.5), width - 0.045, height - 0.050, sm, normal_dir="+Y")
            mb.beveled_box_z0(0.0, 0.04, -0.095, width * 0.42, 0.062, 0.064, "metal_black_frame", bevel=0.012, segments=2)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    # ------------------------------------------------------------------------
    # 4. 高工藝圓潤北歐沙發組與茶几（分段飽滿坐墊＋倒角靠枕，絕無積木稜角！）
    # ------------------------------------------------------------------------
    def get_sofa_mesh(self, seats: int = 3, fabric_key: str = "fabric_oatmeal",
                      pillow_key: str = "fabric_sage") -> bpy.types.Mesh:
        key = f"Sofa2_{seats}s_{fabric_key}_{pillow_key}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            w = 0.78 * seats + 0.28
            d = 0.86
            mb.beveled_box_z0(0.0, 0.0, 0.14, w, d, 0.065, "wood_oak_dark", bevel=0.012, segments=2)
            for sx in (-w * 0.5 + 0.09, w * 0.5 - 0.09):
                for sy in (-d * 0.5 + 0.09, d * 0.5 - 0.09):
                    mb.cylinder(sx, sy, 0.07, 0.016, 0.026, 0.145, "wood_oak_dark", segments=10)
            # 分段飽滿圓角坐墊（每座獨立飽滿靠墊＋縫隙陰影，瞬間像真實家具！）
            inner_w = w - 0.28
            c_w = inner_w / max(1, seats) - 0.015
            for si in range(seats):
                cx = -inner_w * 0.5 + (si + 0.5) * (inner_w / seats)
                mb.beveled_box_z0(cx, 0.05, 0.20, c_w, d - 0.20, 0.22, fabric_key, bevel=0.055, segments=3)
                mb.beveled_box_z0(cx, -d * 0.5 + 0.22, 0.40, c_w - 0.02, 0.18, 0.39, fabric_key, bevel=0.050, segments=3, rot_x=-0.12)
            # 外框背板與雙側圓潤扶手
            mb.beveled_box_z0(0.0, -d * 0.5 + 0.08, 0.20, w, 0.15, 0.56, fabric_key, bevel=0.032, segments=2)
            for sgn in (-1.0, 1.0):
                mb.beveled_box_z0(sgn * (w * 0.5 - 0.075), 0.0, 0.20, 0.15, d, 0.43, fabric_key, bevel=0.042, segments=2)
            # 斜靠撞色圓潤抱枕
            if seats >= 2:
                for sgn in (-1.0, 1.0):
                    mb.beveled_box_z0(
                        sgn * (w * 0.30), -0.11, 0.41, 0.38, 0.14, 0.34,
                        pillow_key, bevel=0.055, segments=3, rot_z=sgn * 0.22, rot_x=-0.16,
                    )
            return mb.build(uv_scale=1.3)

        return self._cached(key, _build)

    def get_coffee_table_mesh(self, width: float = 1.10, depth: float = 0.60) -> bpy.types.Mesh:
        key = f"CoffeeTbl2_{int(width*100)}x{int(depth*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.beveled_box_z0(0.0, 0.0, 0.39, width, depth, 0.034, "wood_oak_desk", bevel=0.012, segments=2)
            mb.beveled_box_z0(0.0, 0.0, 0.17, width - 0.18, depth - 0.16, 0.022, "wood_oak_dark", bevel=0.008, segments=1)
            for sx in (-width * 0.5 + 0.08, width * 0.5 - 0.08):
                for sy in (-depth * 0.5 + 0.08, depth * 0.5 - 0.08):
                    mb.cylinder(sx, sy, 0.195, 0.014, 0.020, 0.39, "metal_black_frame", segments=10)
            # 藝術雜誌＋陶瓷花器點綴
            mb.beveled_box_z0(-0.18, 0.04, 0.424, 0.26, 0.20, 0.022, "cabinet_matte_white", bevel=0.004, segments=1, rot_z=0.12)
            mb.cylinder(0.22, -0.02, 0.49, 0.042, 0.055, 0.13, "ceramic_pot", segments=14)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    # ------------------------------------------------------------------------
    # 5. 120cm 霧面玻璃磚屏風 & 6. 北歐聲學靜音倉
    # ------------------------------------------------------------------------
    def get_glass_brick_screen_mesh(self, length: float = 2.40, height: float = 1.20,
                                    frame_mat: str = "metal_champagne_gold") -> bpy.types.Mesh:
        key = f"GlassBrick2_{int(length*100)}x{int(height*100)}_{frame_mat}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            t = 0.105
            mb.beveled_box_z0(0.0, 0.0, 0.0, length, t + 0.020, 0.048, frame_mat, bevel=0.005, segments=1)
            mb.beveled_box_z0(0.0, 0.0, height - 0.038, length, t + 0.020, 0.038, frame_mat, bevel=0.005, segments=1)
            for sgn in (-1.0, 1.0):
                mb.beveled_box_z0(sgn * (length * 0.5 - 0.022), 0.0, 0.0, 0.044, t + 0.020, height, frame_mat, bevel=0.005, segments=1)
            mb.box_z0(0.0, 0.0, 0.048, length - 0.088, t, height - 0.086, "glass_frosted_brick")
            return mb.build(uv_scale=1.25)

        return self._cached(key, _build)

    def get_phone_booth_mesh(self, w: float = 1.05, d: float = 1.05, h: float = 2.25) -> bpy.types.Mesh:
        key = f"PhoneBooth2_{int(w*100)}x{int(d*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            t = 0.065
            mb.beveled_box_z0(0.0, 0.0, 0.0, w, d, 0.08, "wood_oak_desk", bevel=0.012, segments=2)
            mb.box_z0(0.0, 0.0, 0.08, w - 0.14, d - 0.14, 0.015, "floor_carpet_nordic")
            mb.beveled_box_z0(0.0, 0.0, h - 0.08, w, d, 0.08, "wood_oak_desk", bevel=0.012, segments=2)
            mb.box_z0(0.0, -d * 0.5 + t * 0.5, 0.08, w, t, h - 0.16, "wood_oak_desk")
            mb.box_z0(0.0, -d * 0.5 + t + 0.015, 0.10, w - 0.16, 0.025, h - 0.22, "fabric_oatmeal")
            for sgn in (-1.0, 1.0):
                mb.box_z0(sgn * (w * 0.5 - t * 0.5), 0.0, 0.08, t, d, h - 0.16, "wood_oak_desk")
                mb.box_z0(sgn * (w * 0.5 - t - 0.012), 0.0, 0.10, 0.022, d - 0.16, h - 0.22, "fabric_oatmeal")
            mb.box_z0(0.0, d * 0.5 - 0.02, 0.09, w - 0.14, 0.018, h - 0.18, "glass_clear_partition")
            mb.cylinder(w * 0.30, d * 0.5 + 0.022, 1.05, 0.014, 0.014, 0.42, "wood_oak_dark", segments=10)
            mb.beveled_box_z0(0.0, -d * 0.24, 0.96, w - 0.22, 0.36, 0.032, "wood_oak_desk", bevel=0.008, segments=1)
            mb.box_z0(0.0, 0.0, h - 0.10, 0.42, 0.42, 0.018, "light_warm_3200k")
            mb.cylinder(0.0, 0.16, 0.34, 0.02, 0.02, 0.66, "metal_black_frame", segments=10)
            mb.cylinder(0.0, 0.16, 0.015, 0.18, 0.16, 0.03, "metal_black_frame", segments=16)
            mb.cylinder(0.0, 0.16, 0.68, 0.17, 0.17, 0.05, "fabric_sage", segments=16)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    # ------------------------------------------------------------------------
    # 7. 精品咖啡吧台（白大理石檯面＋雙孔義式機＋磨豆機＋馬克杯＋玻璃點心罩）
    # ------------------------------------------------------------------------
    def get_bar_counter_mesh(self, length: float = 3.00, depth: float = 0.68,
                             height: float = 1.02, with_stools: bool = True) -> bpy.types.Mesh:
        key = f"BarCounter2_{int(length*100)}x{int(depth*100)}_st{int(with_stools)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            stone_mat = "stone_carrara_bar" if "stone_carrara_bar" in self.mats else "floor_terrazzo"
            mb.box_z0(0.0, -0.05, 0.0, length - 0.06, depth - 0.16, height - 0.055, "wood_slat_wall")
            # 白色卡拉拉大理石吧台檯面＋香檳金下緣收邊＋3200K 懸浮底燈
            mb.beveled_box_z0(0.0, 0.0, height - 0.055, length, depth, 0.055, stone_mat, bevel=0.010, segments=2)
            mb.box_z0(0.0, depth * 0.5 - 0.08, 0.035, length - 0.12, 0.025, 0.025, "light_warm_3200k")
            mb.cylinder(0.0, depth * 0.36, 0.24, 0.014, 0.014, length - 0.16, "metal_champagne_gold", segments=10, rot_y=math.pi * 0.5)
            # 檯面精品點心玻璃罩＋陶瓷杯組
            if length >= 2.6:
                mb.cylinder(-length * 0.28, 0.0, height + 0.012, 0.16, 0.16, 0.024, "wood_oak_desk", segments=18)
                mb.sphere(-length * 0.28, 0.0, height + 0.04, 0.145, "glass_clear_partition", u_segs=18, v_segs=10, scale=(1, 1, 0.9))
                mb.sphere(-length * 0.28, 0.0, height + 0.055, 0.075, "wood_oak_dark", u_segs=10, v_segs=8, scale=(1.2, 0.8, 0.6))
                for ci in range(4):
                    mb.cylinder(length * 0.20 + ci * 0.11, -0.05, height + 0.045, 0.034, 0.038, 0.09, "ceramic_white", segments=12)
            if with_stools:
                n_stools = max(2, int(length // 0.72))
                step = (length - 0.42) / n_stools
                for i in range(n_stools):
                    sx = -((n_stools - 1) * 0.5) * step + i * step
                    sy = depth * 0.5 + 0.29
                    for ox in (-0.13, 0.13):
                        for oy in (-0.13, 0.13):
                            mb.cylinder(sx + ox, sy + oy, 0.35, 0.011, 0.014, 0.70, "metal_black_frame", segments=8)
                    mb.cylinder(sx, sy, 0.72, 0.175, 0.175, 0.048, "fabric_oatmeal", segments=18)
                    mb.beveled_box_z0(sx, sy + 0.16, 0.74, 0.30, 0.04, 0.16, "wood_oak_desk", bevel=0.012, segments=2)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_pantry_unit_mesh(self, length: float = 3.20) -> bpy.types.Mesh:
        """茶水間精品櫥櫃（大理石檯面＋雙孔義式咖啡機＋磨豆機＋排排馬克杯＋黑鐵吊架）。"""
        key = f"PantryUnit2_{int(length*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            stone_mat = "stone_carrara_bar" if "stone_carrara_bar" in self.mats else "floor_terrazzo"
            mb.beveled_box_z0(0.0, 0.0, 0.0, length, 0.62, 0.86, "cabinet_matte_white", bevel=0.006, segments=1)
            mb.beveled_box_z0(0.0, 0.01, 0.86, length + 0.02, 0.66, 0.042, stone_mat, bevel=0.008, segments=1)
            # 不鏽鋼水槽與彎弧鵝頸龍頭
            sx = -length * 0.28
            mb.box_z0(sx, 0.02, 0.898, 0.54, 0.42, 0.012, "metal_brushed_silver")
            mb.cylinder(sx, -0.22, 1.06, 0.014, 0.014, 0.32, "metal_brushed_silver", segments=10)
            mb.box_z0(sx, -0.14, 1.21, 0.022, 0.18, 0.022, "metal_brushed_silver")
            # 上層淺橡木吊櫃＋下方 3200K 檯面洗牆燈帶＋黑鐵杯架
            mb.beveled_box_z0(0.0, -0.12, 1.58, length, 0.36, 0.66, "wood_oak_desk", bevel=0.008, segments=1)
            mb.box_z0(0.0, -0.04, 1.565, length - 0.12, 0.032, 0.014, "light_warm_3200k")
            # 商用雙孔義式咖啡機（不鏽鋼機身＋沖煮頭＋蒸氣管＋壓力錶）
            cx = length * 0.18
            mb.beveled_box_z0(cx, -0.02, 0.902, 0.56, 0.44, 0.44, "metal_brushed_silver", bevel=0.016, segments=2)
            mb.box_z0(cx, 0.16, 0.902, 0.52, 0.14, 0.03, "metal_black_frame")
            for gx in (-0.14, 0.14):
                mb.cylinder(cx + gx, 0.18, 1.18, 0.042, 0.042, 0.07, "metal_black_frame", segments=12)
                mb.cylinder(cx + gx, 0.18, 0.97, 0.030, 0.034, 0.075, "ceramic_white", segments=12)
            # 專業錐刀磨豆機（在咖啡機右側）
            gx2 = cx + 0.44
            mb.beveled_box_z0(gx2, -0.02, 0.902, 0.18, 0.22, 0.34, "metal_black_frame", bevel=0.012, segments=2)
            mb.cylinder(gx2, -0.02, 1.32, 0.035, 0.095, 0.18, "glass_clear_partition", segments=14)
            # 排排整齊馬克杯（左中檯面）
            for mi in range(5):
                mb.cylinder(-0.18 + mi * 0.10, 0.04, 0.945, 0.032, 0.036, 0.085, "ceramic_pot" if mi % 2 else "ceramic_white", segments=12)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_appliance_mesh(self, kind: str = "fridge") -> bpy.types.Mesh:
        key = f"Appliance2_{kind}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            if kind == "fridge":
                mb.beveled_box_z0(0.0, 0.0, 0.0, 0.76, 0.72, 1.85, "metal_brushed_silver", bevel=0.014, segments=2)
                mb.box_z0(0.0, 0.365, 1.12, 0.74, 0.01, 0.012, "metal_black_frame")
                mb.cylinder(-0.30, 0.382, 1.38, 0.012, 0.012, 0.34, "metal_black_frame", segments=8)
                mb.cylinder(-0.30, 0.382, 0.88, 0.012, 0.012, 0.30, "metal_black_frame", segments=8)
            elif kind == "water_dispenser":
                mb.beveled_box_z0(0.0, 0.0, 0.0, 0.42, 0.44, 1.28, "cabinet_matte_white", bevel=0.012, segments=2)
                mb.box_z0(0.0, 0.21, 0.76, 0.32, 0.04, 0.32, "metal_black_frame")
                mb.box_z0(0.0, 0.215, 0.76, 0.30, 0.03, 0.03, "metal_brushed_silver")
            elif kind == "printer":
                mb.beveled_box_z0(0.0, 0.0, 0.0, 0.64, 0.64, 0.96, "cabinet_matte_white", bevel=0.012, segments=2)
                mb.beveled_box_z0(0.0, 0.0, 0.96, 0.64, 0.60, 0.14, "metal_black_frame", bevel=0.008, segments=1)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    # ------------------------------------------------------------------------
    # 8. 接待櫃檯、展示廳展台、Nordic 立體橡木格柵背牆與 格柵+白板
    # ------------------------------------------------------------------------
    def get_reception_desk_mesh(self, length: float = 2.80) -> bpy.types.Mesh:
        key = f"ReceptionDesk2_{int(length*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            stone_mat = "stone_carrara_bar" if "stone_carrara_bar" in self.mats else "floor_terrazzo"
            mb.beveled_box_z0(0.0, 0.0, 0.08, length, 0.72, 0.96, "wood_slat_wall", bevel=0.016, segments=2)
            mb.box_z0(0.0, 0.0, 0.0, length - 0.12, 0.58, 0.08, "metal_black_frame")
            mb.box_z0(0.0, 0.34, 0.065, length - 0.12, 0.025, 0.02, "light_warm_3200k")
            mb.beveled_box_z0(0.0, 0.04, 1.04, length + 0.06, 0.78, 0.055, stone_mat, bevel=0.012, segments=2)
            mb.box_z0(0.0, 0.37, 1.02, length, 0.015, 0.022, "metal_champagne_gold")
            mb.beveled_box_z0(0.0, -0.34, 0.72, length - 0.16, 0.50, 0.032, "wood_oak_desk", bevel=0.008, segments=1)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_showroom_pedestal_mesh(self, w: float = 0.85, d: float = 0.55, h: float = 0.95) -> bpy.types.Mesh:
        key = f"ShowroomPed2_{int(w*100)}x{int(d*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.beveled_box_z0(0.0, 0.0, 0.0, w, d, h - 0.04, "cabinet_matte_white", bevel=0.010, segments=2)
            mb.beveled_box_z0(0.0, 0.0, h - 0.04, w + 0.02, d + 0.02, 0.04, "wood_oak_desk", bevel=0.008, segments=1)
            mb.box_z0(0.0, 0.0, 0.02, w + 0.012, d + 0.012, 0.024, "metal_champagne_gold")
            mb.beveled_box_z0(0.0, 0.0, h, 0.24, 0.24, 0.044, "ceramic_white", bevel=0.016, segments=2)
            mb.box_z0(0.0, 0.116, h + 0.02, 0.085, 0.012, 0.008, "led_green")
            mb.box_z0(0.0, 0.0, h, w - 0.14, d - 0.12, 0.32, "glass_clear_partition")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_nordic_logo_wall_mesh(self, width: float = 3.60, height: float = 2.75) -> bpy.types.Mesh:
        """迎賓／展示廳主視覺背牆：立體真實間距淺橡木格柵＋正向立體 3D 字標 NORDIC＋香檳金洗牆燈。"""
        key = f"NordicLogoWall2_{int(width*100)}x{int(height*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            # 深炭灰吸音毛氈底板＋真實一根根 3D 實體淺橡木立條格柵（近看光影層次超驚人！）
            mb.box_z0(0.0, -0.02, 0.0, width, 0.04, height, "fabric_charcoal")
            n_slats = max(12, int(width / 0.075))
            step = (width - 0.08) / n_slats
            for i in range(n_slats + 1):
                sx = -(width - 0.08) * 0.5 + i * step
                mb.box_z0(sx, 0.018, 0.02, 0.036, 0.042, height - 0.04, "wood_oak_desk")
            mb.box_z0(0.0, 0.045, 0.03, width - 0.08, 0.018, 0.032, "metal_champagne_gold")
            mb.box_z0(0.0, 0.045, height - 0.055, width - 0.08, 0.018, 0.032, "metal_champagne_gold")
            mb.box_z0(0.0, 0.048, height - 0.075, width - 0.18, 0.016, 0.018, "light_warm_3200k")

            letters = {
                "B": [(0, 0, 0.20, 1.0), (0, 0.82, 0.78, 0.18), (0, 0.42, 0.72, 0.16), (0, 0, 0.80, 0.18),
                      (0.62, 0.50, 0.18, 0.40), (0.64, 0.08, 0.18, 0.40)],
                "R": [(0, 0, 0.20, 1.0), (0, 0.82, 0.78, 0.18), (0, 0.42, 0.74, 0.16),
                      (0.60, 0.48, 0.18, 0.42), (0.58, 0.0, 0.20, 0.46)],
                "O": [(0, 0, 0.20, 1.0), (0.62, 0, 0.20, 1.0), (0, 0.82, 0.82, 0.18), (0, 0, 0.82, 0.18)],
                "W": [(0, 0, 0.18, 1.0), (0.34, 0, 0.16, 0.72), (0.68, 0, 0.18, 1.0), (0, 0, 0.86, 0.18)],
                "A": [(0, 0, 0.18, 1.0), (0.64, 0, 0.18, 1.0), (0, 0.82, 0.82, 0.18), (0, 0.38, 0.82, 0.16)],
                "N": [(0, 0, 0.18, 1.0), (0.64, 0, 0.18, 1.0), (0.18, 0.56, 0.24, 0.24), (0.40, 0.22, 0.24, 0.28)],
            }
            word = "NORDIC"
            ch_h, ch_w, gap = 0.29, 0.27, 0.09
            total_w = len(word) * ch_w + (len(word) - 1) * gap
            x0 = total_w * 0.5
            z0 = height * 0.58
            for idx, ch in enumerate(word):
                lx_right = x0 - idx * (ch_w + gap)
                for (rx, rz, rw, rh) in letters[ch]:
                    mb.box_z0(
                        lx_right - (rx + rw * 0.5) * ch_w, 0.058,
                        z0 + rz * ch_h, rw * ch_w, 0.038, rh * ch_h, "nordic_brand_teal",
                    )
            mb.box_z0(0.0, 0.054, z0 - 0.08, total_w * 0.85, 0.020, 0.020, "metal_champagne_gold")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_slat_whiteboard_mesh(self, width: float = 2.60, height: float = 2.25) -> bpy.types.Mesh:
        key = f"SlatWB2_{int(width*100)}x{int(height*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.box_z0(0.0, 0.0, 0.0, width, 0.05, height, "wood_slat_wall")
            wb_w = width * 0.68
            mb.beveled_box_z0(width * 0.08, 0.036, 0.82, wb_w, 0.018, 1.15, "glass_whiteboard", bevel=0.004, segments=1)
            mb.box_z0(width * 0.08, 0.055, 0.79, wb_w * 0.7, 0.055, 0.022, "metal_brushed_silver")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    # ------------------------------------------------------------------------
    # 9~13. 實驗桌、RF Shielding Room、MIS 機櫃、小產線、線槽、倉儲與溫櫃
    # ------------------------------------------------------------------------
    def get_lab_workbench_mesh(self, length: float = 1.80, depth: float = 0.80, lab_type: str = "hw") -> bpy.types.Mesh:
        key = f"LabBench2_{lab_type}_{int(length*100)}x{int(depth*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            h = 0.80
            mb.beveled_box_z0(0.0, 0.0, h - 0.04, length, depth, 0.04, "esd_mat_grey", bevel=0.006, segments=1)
            for sx in (-length * 0.5 + 0.05, length * 0.5 - 0.05):
                for sy in (-depth * 0.5 + 0.05, depth * 0.5 - 0.05):
                    mb.box_z0(sx, sy, 0.0, 0.045, 0.045, h - 0.04, "metal_brushed_silver")
                mb.box_z0(sx, depth * 0.5 - 0.05, h, 0.045, 0.045, 1.05, "metal_brushed_silver")
            mb.box_z0(0.0, 0.0, 0.22, length - 0.12, depth - 0.14, 0.025, "metal_brushed_silver")
            mb.box_z0(0.0, depth * 0.28, 1.40, length - 0.08, 0.34, 0.028, "cabinet_matte_white")
            mb.box_z0(0.0, depth * 0.16, 1.80, length - 0.10, 0.08, 0.035, "metal_brushed_silver")
            mb.box_z0(0.0, depth * 0.16, 1.78, length - 0.18, 0.05, 0.015, "light_lab_4500k")
            sm_w = "screen_nordic_wifi7" if "screen_nordic_wifi7" in self.mats else "screen_tv_nordic"
            sm_c = "screen_code_ide" if "screen_code_ide" in self.mats else "screen_monitor"
            if lab_type == "hw":
                mb.beveled_box_z0(-length * 0.22, depth * 0.12, 1.43, 0.40, 0.26, 0.22, "metal_server_dark", bevel=0.008, segments=1)
                mb.uv_quad((-length * 0.22, depth * 0.12 - 0.132, 1.54), 0.26, 0.15, sm_w, normal_dir="-Y")
                mb.beveled_box_z0(length * 0.22, depth * 0.12, 1.43, 0.34, 0.24, 0.17, "cabinet_matte_white", bevel=0.008, segments=1)
                mb.beveled_box_z0(0.0, -0.04, h, 0.26, 0.20, 0.032, "nordic_brand_teal", bevel=0.006, segments=1)
            else:
                for mi, mx in enumerate((-0.32, 0.32)):
                    mb.box_z0(mx, depth * 0.15, h, 0.16, 0.12, 0.012, "metal_black_frame")
                    mb.box_z0(mx, depth * 0.15, h + 0.12, 0.54, 0.022, 0.32, "metal_black_frame")
                    mb.uv_quad((mx, depth * 0.137, h + 0.28), 0.51, 0.29, sm_c if mi == 0 else sm_w, normal_dir="-Y")
                for dx in (-0.34, 0.0, 0.34):
                    mb.beveled_box_z0(dx, -0.14, h, 0.16, 0.16, 0.035, "ceramic_white", bevel=0.010, segments=2)
                    mb.box_z0(dx, -0.055, h + 0.018, 0.04, 0.008, 0.008, "led_green")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_shielding_room_mesh(self, w: float = 3.20, d: float = 2.60, h: float = 2.60) -> bpy.types.Mesh:
        key = f"ShieldingRoom2_{int(w*100)}x{int(d*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.box_z0(0.0, 0.0, 0.0, w, d, h, "metal_rf_shield")
            n_ribs = max(2, int(round(w / 0.80)))
            for i in range(n_ribs + 1):
                rx = -w * 0.5 + i * (w / n_ribs)
                mb.box_z0(rx, d * 0.5 + 0.012, 0.0, 0.035, 0.024, h, "metal_brushed_silver")
                mb.box_z0(rx, -d * 0.5 - 0.012, 0.0, 0.035, 0.024, h, "metal_brushed_silver")
            door_w, door_h = 0.96, 2.05
            mb.box_z0(0.0, d * 0.5 + 0.04, 0.02, door_w + 0.10, 0.08, door_h + 0.06, "metal_rf_copper")
            mb.box_z0(0.0, d * 0.5 + 0.07, 0.05, door_w, 0.09, door_h, "metal_rf_shield")
            mb.box_z0(door_w * 0.36, d * 0.5 + 0.14, 1.02, 0.05, 0.09, 0.28, "metal_brushed_silver")
            mb.box_z0(door_w * 0.28, d * 0.5 + 0.18, 1.02, 0.22, 0.035, 0.035, "metal_brushed_silver")
            mb.box_z0(-w * 0.32, d * 0.5 + 0.02, 2.15, 0.36, 0.04, 0.26, "metal_server_dark")
            mb.box_z0(w * 0.32, d * 0.5 + 0.02, 1.40, 0.24, 0.05, 0.34, "metal_server_dark")
            mb.box_z0(w * 0.32, d * 0.5 + 0.05, 1.50, 0.04, 0.01, 0.02, "led_green")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_server_rack_mesh(self, w: float = 0.65, d: float = 1.00, h: float = 2.10) -> bpy.types.Mesh:
        key = f"ServerRack2_{int(w*100)}x{int(d*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.beveled_box_z0(0.0, 0.0, 0.0, w, d, h, "metal_server_dark", bevel=0.010, segments=1)
            mb.box_z0(0.0, d * 0.5 + 0.008, 0.08, w - 0.08, 0.015, h - 0.16, "metal_black_frame")
            for u in range(8):
                uz = 0.22 + u * 0.22
                mb.box_z0(0.0, d * 0.5 + 0.018, uz, w - 0.12, 0.012, 0.16, "metal_brushed_silver")
                mb.box_z0(w * 0.26, d * 0.5 + 0.026, uz + 0.08, 0.05, 0.008, 0.015, "led_green")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_production_bench_mesh(self, length: float = 2.20, depth: float = 0.90) -> bpy.types.Mesh:
        key = f"ProdBench2_{int(length*100)}x{int(depth*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            h = 0.82
            mb.beveled_box_z0(0.0, 0.0, h - 0.04, length, depth, 0.04, "esd_mat_grey", bevel=0.006, segments=1)
            for sx in (-length * 0.5 + 0.06, length * 0.5 - 0.06):
                for sy in (-depth * 0.5 + 0.06, depth * 0.5 - 0.06):
                    mb.box_z0(sx, sy, 0.0, 0.05, 0.05, h - 0.04, "warehouse_rack_blue")
                mb.box_z0(sx, 0.0, h, 0.05, 0.05, 1.15, "warehouse_rack_blue")
            mb.box_z0(0.0, 0.0, 1.92, length, 0.09, 0.06, "metal_brushed_silver")
            mb.box_z0(0.0, 0.0, 1.88, length - 0.16, 0.06, 0.02, "light_lab_4500k")
            for i in range(4):
                bx = -length * 0.34 + i * (length * 0.22)
                mb.beveled_box_z0(bx, 0.0, h + 0.36, 0.24, 0.18, 0.12, "warehouse_rack_blue", bevel=0.008, segments=1)
            mb.box_z0(0.0, 0.0, h + 0.33, length - 0.14, 0.22, 0.025, "metal_brushed_silver")
            # 桌上待測 Wi-Fi 7 成品與電源供應器
            mb.beveled_box_z0(-0.22, -0.14, h, 0.20, 0.20, 0.038, "ceramic_white", bevel=0.012, segments=2)
            mb.box_z0(-0.22, -0.04, h + 0.018, 0.05, 0.01, 0.008, "led_green")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_overhead_cable_tray_mesh(self, length: float = 4.00, width: float = 0.32,
                                     drop_h: float = 0.65) -> bpy.types.Mesh:
        key = f"CableTray2_{int(length*100)}x{int(width*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.box_z0(0.0, 0.0, 0.0, length, width, 0.022, "metal_brushed_silver")
            for sy in (-width * 0.5 + 0.012, width * 0.5 - 0.012):
                mb.box_z0(0.0, sy, 0.0, length, 0.024, 0.085, "metal_brushed_silver")
            n_rods = max(2, int(round(length / 1.8)) + 1)
            for i in range(n_rods):
                rx = -length * 0.44 + i * (length * 0.88 / max(1, n_rods - 1))
                for sy in (-width * 0.45, width * 0.45):
                    mb.cylinder(rx, sy, drop_h * 0.5, 0.008, 0.008, drop_h, "metal_brushed_silver", segments=6)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_warehouse_rack_mesh(self, length: float = 2.00, depth: float = 0.65,
                                height: float = 2.20, stocked: bool = True) -> bpy.types.Mesh:
        key = f"WHRack2_{int(length*100)}x{int(depth*100)}_st{int(stocked)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            for sx in (-length * 0.5 + 0.03, length * 0.5 - 0.03):
                for sy in (-depth * 0.5 + 0.03, depth * 0.5 - 0.03):
                    mb.box_z0(sx, sy, 0.0, 0.055, 0.055, height, "warehouse_rack_blue")
            for li, lz in enumerate((0.16, 0.78, 1.40, 2.02)):
                mb.box_z0(0.0, 0.0, lz, length, depth, 0.04, "metal_brushed_silver")
                if stocked and li < 3:
                    for bi in range(3):
                        bx = (bi - 1) * (length * 0.30)
                        bw = length * 0.25
                        bh = 0.34 + ((li + bi) % 2) * 0.08
                        mat_k = "cardboard_box" if (li + bi) % 3 != 0 else "cabinet_matte_white"
                        mb.beveled_box_z0(bx, 0.0, lz + 0.04, bw, depth * 0.78, bh, mat_k, bevel=0.008, segments=1)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_temp_cabinet_mesh(self, w: float = 1.00, d: float = 0.90, h: float = 1.85) -> bpy.types.Mesh:
        key = f"TempCab2_{int(w*100)}x{int(d*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.beveled_box_z0(0.0, 0.0, 0.0, w, d, h, "cabinet_matte_white", bevel=0.012, segments=2)
            mb.box_z0(0.0, d * 0.5 + 0.015, 0.08, w - 0.08, 0.03, h - 0.16, "metal_brushed_silver")
            mb.box_z0(0.0, d * 0.5 + 0.032, 0.95, w * 0.48, 0.012, 0.52, "glass_clear_partition")
            mb.box_z0(w * 0.26, d * 0.5 + 0.034, 1.58, 0.20, 0.012, 0.14, "screen_tv_nordic")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    # ------------------------------------------------------------------------
    # 14. 真實植物室內植栽（徹底告別綠球積木！彎曲分枝＋36 片立體彎曲透明葉片）與光滑圓球吊燈
    # ------------------------------------------------------------------------
    def get_plant_mesh(self, species: str = "fiddle", height: float = 1.60) -> bpy.types.Mesh:
        key = f"PlantBotanical_{species}_{int(height*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            pot_h = 0.42
            # 質感北歐微錐形霧面陶盆＋口緣加厚＋鋪面圓潤鵝卵石
            mb.cylinder(0.0, 0.0, pot_h * 0.5, 0.165, 0.22, pot_h, "ceramic_pot", segments=24)
            mb.cylinder(0.0, 0.0, pot_h - 0.025, 0.228, 0.228, 0.045, "ceramic_pot", segments=24)
            mb.cylinder(0.0, 0.0, pot_h - 0.02, 0.20, 0.20, 0.03, "plant_soil", segments=18)
            for pi in range(9):
                ang = pi * 0.72
                rr = 0.07 + (pi % 3) * 0.042
                mb.sphere(math.cos(ang) * rr, math.sin(ang) * rr, pot_h - 0.005, 0.026, "wall_concrete_light", u_segs=8, v_segs=6, scale=(1.2, 0.9, 0.55))

            # 自然彎曲分枝木質枝幹
            base = (0.0, 0.0, pot_h - 0.02)
            mid_z = pot_h + (height - pot_h) * 0.42
            top_z = height - 0.18
            mb.branch_segment(base, (0.02, -0.02, mid_z), 0.024, 0.016, "ext_tree_bark", segments=8)
            mb.branch_segment((0.02, -0.02, mid_z), (-0.01, 0.03, top_z), 0.016, 0.009, "ext_tree_bark", segments=7)

            leaf_mat = "leaf_fiddle_card" if species == "fiddle" and "leaf_fiddle_card" in self.mats else (
                "leaf_monstera_card" if "leaf_monstera_card" in self.mats else "foliage_fiddle"
            )
            # 5 條自然外展側枝＋每層輻射狀微彎立體真實葉片（共 36 片，剪影自然通透！）
            stems = [
                ((0.02, -0.02, mid_z - 0.05), (0.20, 0.12, mid_z + 0.24)),
                ((0.02, -0.02, mid_z), (-0.21, 0.10, mid_z + 0.28)),
                ((0.01, 0.0, mid_z + 0.08), (0.14, -0.22, mid_z + 0.34)),
                ((0.0, 0.01, mid_z + 0.12), (-0.15, -0.18, mid_z + 0.38)),
                ((-0.01, 0.03, top_z - 0.08), (0.03, 0.02, top_z + 0.12)),
            ]
            for s_idx, (sp0, sp1) in enumerate(stems):
                mb.branch_segment(sp0, sp1, 0.012, 0.006, "ext_tree_bark", segments=6)
                v0, v1 = Vector(sp0), Vector(sp1)
                # 沿每條枝幹中段與頂端生長 7 片不同偏航、仰角與下垂弧度的真實葉片
                for li in range(7):
                    t = 0.42 + (li / 6.0) * 0.58
                    orig = v0.lerp(v1, t)
                    yaw = s_idx * 1.25 + li * 2.39996  # 黃金角分布（自然葉序 Phyllotaxis！）
                    pitch = 0.15 + (li % 3) * 0.24
                    lw = 0.22 if species == "fiddle" else 0.26
                    ll = 0.34 if species == "fiddle" else 0.38
                    sc = 0.78 + (1.0 - t) * 0.32
                    mb.arched_leaf_card(orig, lw * sc, ll * sc, leaf_mat, yaw=yaw, pitch=pitch, droop=0.28)

            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_pendant_globe_mesh(self, drop_len: float = 0.80, radius: float = 0.15) -> bpy.types.Mesh:
        """高細分光滑北歐圓球吊燈（28×14 UV 球體，完全無稜角！）。"""
        key = f"PendantGlobe2_{int(drop_len*100)}_{int(radius*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.cylinder(0.0, 0.0, -0.02, 0.062, 0.062, 0.04, "metal_champagne_gold", segments=20)
            mb.cylinder(0.0, 0.0, -drop_len * 0.5, 0.005, 0.005, drop_len, "metal_black_frame", segments=8)
            mb.cylinder(0.0, 0.0, -drop_len + 0.032, 0.036, 0.022, 0.065, "metal_champagne_gold", segments=18)
            mb.sphere(0.0, 0.0, -drop_len - radius * 0.86, radius, "light_warm_3200k", u_segs=28, v_segs=14)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_linear_light_mesh(self, length: float = 2.40, drop_len: float = 0.35, warm: bool = True) -> bpy.types.Mesh:
        key = f"LinearLight2_{int(length*100)}_w{int(warm)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            light_mat = "light_warm_3200k" if warm else "light_lab_4500k"
            z_bar = -drop_len
            mb.beveled_box_z0(0.0, 0.0, z_bar, length, 0.065, 0.055, "metal_black_frame", bevel=0.006, segments=1)
            mb.box_z0(0.0, 0.0, z_bar - 0.008, length - 0.04, 0.050, 0.014, light_mat)
            for sx in (-length * 0.38, length * 0.38):
                mb.cylinder(sx, 0.0, -drop_len * 0.5, 0.004, 0.004, drop_len, "metal_brushed_silver", segments=6)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    # ------------------------------------------------------------------------
    # 15. 電梯、高櫃、Wi-Fi 7 AP、臨中庭卡座與 2C 超精緻圓潤 U 型沙發
    # ------------------------------------------------------------------------
    def get_elevator_door_mesh(self, width: float = 1.15, height: float = 2.25) -> bpy.types.Mesh:
        key = f"ElevDoor2_{int(width*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.box_z0(0.0, 0.0, 0.0, width + 0.24, 0.14, height + 0.12, "ext_granite_base")
            mb.box_z0(-width * 0.25, 0.03, 0.0, width * 0.49, 0.05, height, "metal_brushed_silver")
            mb.box_z0(width * 0.25, 0.03, 0.0, width * 0.49, 0.05, height, "metal_brushed_silver")
            mb.box_z0(0.0, 0.08, height + 0.02, 0.22, 0.02, 0.08, "screen_tv_nordic")
            mb.box_z0(width * 0.5 + 0.22, 0.07, 1.05, 0.10, 0.02, 0.24, "metal_brushed_silver")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_storage_cabinet_mesh(self, width: float = 1.60, depth: float = 0.45, height: float = 1.20) -> bpy.types.Mesh:
        key = f"StorageCab2_{int(width*100)}x{int(depth*100)}x{int(height*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.beveled_box_z0(0.0, 0.0, 0.0, width, depth, height - 0.03, "cabinet_matte_white", bevel=0.008, segments=1)
            mb.beveled_box_z0(0.0, 0.0, height - 0.03, width + 0.012, depth + 0.012, 0.032, "wood_oak_desk", bevel=0.006, segments=1)
            n_doors = max(2, int(round(width / 0.45)))
            for i in range(1, n_doors):
                dx = -width * 0.5 + i * (width / n_doors)
                mb.box_z0(dx, depth * 0.5 + 0.003, 0.06, 0.006, 0.006, height - 0.12, "metal_black_frame")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_wifi7_ap_mesh(self) -> bpy.types.Mesh:
        key = "Nordic_WiFi7_AP2"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.cylinder(0.0, 0.0, -0.020, 0.115, 0.125, 0.038, "ceramic_white", segments=24)
            mb.cylinder(0.0, 0.0, -0.041, 0.024, 0.024, 0.006, "led_green", segments=14)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_focus_booth_mesh(self, w: float = 1.15, d: float = 0.90) -> bpy.types.Mesh:
        key = f"FocusBooth2_{int(w*100)}x{int(d*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            h_wall, t = 1.32, 0.055
            mb.beveled_box_z0(0.0, d * 0.5 - t * 0.5, 0.0, w, t, h_wall, "wood_oak_desk", bevel=0.012, segments=2)
            for sgn in (-1.0, 1.0):
                mb.beveled_box_z0(sgn * (w * 0.5 - t * 0.5), 0.0, 0.0, t, d, h_wall, "fabric_oatmeal", bevel=0.014, segments=2)
            mb.beveled_box_z0(0.0, 0.12, 0.72, w - 2 * t, 0.54, 0.032, "wood_oak_desk", bevel=0.008, segments=1)
            self._add_meeting_chair_geom(mb, 0.0, -0.22, 0.0, "fabric_sage")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_u_sofa_booth_mesh(self, w: float = 5.40, d: float = 2.60) -> bpy.types.Mesh:
        """2C 中央主角 U 型沙發卡座：倒角橡木低屏＋獨立分段飽滿鼠尾草坐墊＋微斜燕麥抱枕＋雙咖啡桌。"""
        key = f"USofaBooth2_{int(w*100)}x{int(d*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            back_h, seat_h, sd = 0.96, 0.42, 0.72
            # 圓角白橡木外包圍框
            mb.beveled_box_z0(0.0, d * 0.5 - 0.08, 0.0, w, 0.15, back_h, "wood_oak_desk", bevel=0.018, segments=2)
            for sgn in (-1.0, 1.0):
                mb.beveled_box_z0(sgn * (w * 0.5 - 0.08), 0.0, 0.0, 0.15, d, back_h, "wood_oak_desk", bevel=0.018, segments=2)
            # 北側 5 段飽滿導角坐墊＋軟靠墊
            n_seg = 5
            inner_w = w - 0.34
            sw = inner_w / n_seg - 0.02
            for i in range(n_seg):
                cx = -inner_w * 0.5 + (i + 0.5) * (inner_w / n_seg)
                mb.beveled_box_z0(cx, d * 0.5 - 0.16 - sd * 0.5, 0.02, sw, sd, seat_h - 0.02, "fabric_sage", bevel=0.055, segments=3)
                mb.beveled_box_z0(cx, d * 0.5 - 0.25, seat_h - 0.01, sw - 0.02, 0.18, 0.44, "fabric_sage", bevel=0.050, segments=3, rot_x=-0.10)
            # 東西兩翼各 2 段飽滿坐墊＋靠墊
            for sgn in (-1.0, 1.0):
                sx = sgn * (w * 0.5 - 0.16 - sd * 0.5)
                bx = sgn * (w * 0.5 - 0.25)
                for wy in (-0.58, 0.20):
                    mb.beveled_box_z0(sx, wy, 0.02, sd, 0.74, seat_h - 0.02, "fabric_sage", bevel=0.055, segments=3)
                    mb.beveled_box_z0(bx, wy, seat_h - 0.01, 0.18, 0.72, 0.44, "fabric_sage", bevel=0.050, segments=3)
            # 6 顆自然斜靠的燕麥亞麻軟抱枕
            for px, py, rz in [(-1.6, 0.78, 0.18), (-0.4, 0.80, -0.14), (0.8, 0.80, 0.15), (1.7, 0.78, -0.22),
                               (-2.05, -0.35, 1.35), (2.05, -0.35, -1.35)]:
                mb.beveled_box_z0(px, py, seat_h, 0.40, 0.15, 0.34, "fabric_oatmeal", bevel=0.060, segments=3, rot_z=rz, rot_x=-0.16)
            # 中央兩張圓角橡木咖啡茶几（附雜誌與咖啡杯）
            for tx in (-w * 0.17, w * 0.17):
                mb.beveled_box_z0(tx, -0.25, 0.40, 1.12, 0.66, 0.034, "wood_oak_desk", bevel=0.014, segments=2)
                for lx in (-0.44, 0.44):
                    for ly in (-0.24, 0.24):
                        mb.cylinder(tx + lx, -0.25 + ly, 0.20, 0.014, 0.018, 0.40, "metal_black_frame", segments=10)
                mb.cylinder(tx + 0.18, -0.20, 0.478, 0.034, 0.038, 0.088, "ceramic_white", segments=12)
                mb.beveled_box_z0(tx - 0.22, -0.28, 0.434, 0.24, 0.18, 0.020, "cabinet_matte_white", bevel=0.004, segments=1, rot_z=0.14)
            return mb.build(uv_scale=1.1)

        return self._cached(key, _build)

    # ------------------------------------------------------------------------
    # 16. 園區街道寫實物件（原生分枝真實樹葉大喬木、現代汽車、建築路燈）
    # ------------------------------------------------------------------------
    def get_campus_tree_mesh(self, variant: int = 0, height: float = 9.2, crown_r: float = 3.5) -> bpy.types.Mesh:
        """真實立體分枝＋42 片交錯透明樹葉叢片原生大喬木（徹底取代綠球積木！）。"""
        key = f"CampusTreeBotanical_v{variant}_{int(height*10)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            fol_mat = "tree_foliage_card" if "tree_foliage_card" in self.mats else "ext_tree_canopy_1"
            trunk_h = height * 0.42
            # 略帶自然弧度與基部展開的主樹幹
            mb.branch_segment((0, 0, 0), (0.08, -0.06, trunk_h * 0.55), 0.32, 0.22, "ext_tree_bark", segments=8)
            mb.branch_segment((0.08, -0.06, trunk_h * 0.55), (0.0, 0.04, trunk_h), 0.22, 0.16, "ext_tree_bark", segments=8)

            # 6 條自然輻射主枝＋每枝附帶 7 組多角度立體彎曲樹葉叢片（共 42 片立體葉叢！）
            for bi in range(6):
                ang = bi * (2.0 * math.pi / 6.0) + variant * 0.52
                reach = crown_r * (0.62 + (bi % 2) * 0.18)
                top_z = trunk_h + crown_r * (0.75 + (bi % 3) * 0.22)
                p_start = (0.0, 0.04, trunk_h - 0.15)
                p_end = (math.cos(ang) * reach, math.sin(ang) * reach, top_z)
                mb.branch_segment(p_start, p_end, 0.12, 0.045, "ext_tree_bark", segments=6)

                # 在枝幹中段與末端配置交錯立體葉片叢（水平＋斜向交叉，鳥瞰與仰拍皆茂密！）
                v0, v1 = Vector(p_start), Vector(p_end)
                for ci in range(7):
                    t = 0.45 + (ci / 6.0) * 0.65
                    center = v0.lerp(v1, min(1.05, t))
                    yaw = ang + ci * 2.39996
                    pitch = -0.15 + (ci % 3) * 0.35
                    card_w = crown_r * (0.68 + (ci % 2) * 0.18)
                    card_l = crown_r * (0.72 + ((ci + 1) % 2) * 0.16)
                    mb.arched_leaf_card(center, card_w, card_l, fol_mat, yaw=yaw, pitch=pitch, droop=0.18)
            # 樹冠中心頂部補充 6 片飽滿葉冠
            for ti in range(6):
                yaw = ti * (math.pi / 3.0) + variant * 0.4
                mb.arched_leaf_card((0.0, 0.0, trunk_h + crown_r * 0.92), crown_r * 0.85, crown_r * 0.88,
                                    fol_mat, yaw=yaw, pitch=0.12, droop=0.25)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_car_mesh(self, body_mat: str = "cabinet_matte_white") -> bpy.types.Mesh:
        """流線倒角現代房車／休旅車（4.5m×1.85m，附深色玻璃車艙、車燈與四顆輪胎鋁圈）。"""
        key = f"CarModern_{body_mat}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            # 流線底盤＋車身＋斜背玻璃座艙
            mb.beveled_box_z0(0.0, 0.0, 0.24, 4.50, 1.84, 0.64, body_mat, bevel=0.16, segments=2)
            mb.beveled_box_z0(-0.18, 0.0, 0.82, 2.35, 1.56, 0.56, "ext_curtain_glass_opaque", bevel=0.14, segments=2)
            mb.beveled_box_z0(-0.20, 0.0, 1.32, 1.75, 1.46, 0.08, body_mat, bevel=0.03, segments=1)
            # 頭燈與尾燈
            mb.box_z0(2.22, 0.0, 0.52, 0.08, 1.56, 0.14, "light_lab_4500k")
            mb.box_z0(-2.22, 0.0, 0.56, 0.08, 1.58, 0.12, "metal_rf_copper")
            # 四輪＋銀色輪圈
            for wx in (-1.36, 1.36):
                for wy in (-0.88, 0.88):
                    mb.cylinder(wx, wy, 0.34, 0.34, 0.34, 0.24, "metal_black_frame", segments=14, rot_x=math.pi * 0.5)
                    mb.cylinder(wx, wy + (0.04 if wy > 0 else -0.04), 0.34, 0.20, 0.20, 0.18, "metal_brushed_silver", segments=10, rot_x=math.pi * 0.5)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_street_lamp_mesh(self, height: float = 6.2) -> bpy.types.Mesh:
        """示範園區現代極簡暗灰雙臂／單臂 LED 路燈。"""
        key = f"StreetLamp_{int(height*10)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.cylinder(0.0, 0.0, height * 0.5, 0.11, 0.065, height, "ext_alu_dark", segments=10)
            mb.beveled_box_z0(0.55, 0.0, height - 0.12, 1.25, 0.14, 0.09, "ext_alu_dark", bevel=0.02, segments=1)
            mb.box_z0(0.95, 0.0, height - 0.15, 0.42, 0.12, 0.03, "light_warm_3200k")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    # ------------------------------------------------------------------------
    # 17. 北歐風 5 大實景靈魂軟裝（對齊 #33 影片實景標竿：珊瑚紅高背單椅、暖燈高光展示櫃、
    #     長臂黑紗釣魚落地燈、古銅金分子玻璃球吊燈、大地短毛地毯、透光白紗簾、深海藍掛畫牆）
    # ------------------------------------------------------------------------
    def get_coral_wingback_chair_mesh(self, fabric_key: str = "fabric_coral_red") -> bpy.types.Mesh:
        """北歐標誌性珊瑚橘紅高背飛翼單人休閒椅（細斜實木錐腳＋飽滿曲面翼背）。"""
        key = f"CoralWingback_{fabric_key}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            # 四支微斜錐形深橡木細腳
            for sx in (-0.28, 0.28):
                for sy in (-0.26, 0.26):
                    mb.branch_segment((sx * 1.15, sy * 1.15, 0.0), (sx, sy, 0.28), 0.016, 0.026, "wood_oak_dark", segments=10)
            # 飽滿圓潤坐墊與外擴翼形高背＋流線雙扶手
            mb.beveled_box_z0(0.0, 0.02, 0.26, 0.72, 0.70, 0.17, fabric_key, bevel=0.055, segments=3)
            mb.beveled_box_z0(0.0, -0.25, 0.36, 0.74, 0.18, 0.72, fabric_key, bevel=0.065, segments=3, rot_x=-0.16)
            for sgn in (-1.0, 1.0):
                mb.beveled_box_z0(sgn * 0.36, -0.14, 0.62, 0.12, 0.28, 0.40, fabric_key, bevel=0.040, segments=2, rot_z=sgn * 0.25)
                mb.beveled_box_z0(sgn * 0.35, 0.06, 0.38, 0.13, 0.56, 0.24, fabric_key, bevel=0.048, segments=2)
            # 椅背細節小腰枕
            mb.beveled_box_z0(0.0, -0.10, 0.44, 0.38, 0.12, 0.24, "fabric_oatmeal", bevel=0.045, segments=3, rot_x=-0.15)
            return mb.build(uv_scale=1.2)

        return self._cached(key, _build)

    def get_backlit_display_cabinet_mesh(self, width: float = 3.20, height: float = 2.68) -> bpy.types.Mesh:
        """
        北歐實景標竿展示櫃（frame_01 / frame_09）：
        兩側高光烤漆白無把手高櫃門（Roughness 0.14 映出室內光影）＋中央 5 層 2800K 暖白 LED 燈帶開放展格，
        擺滿書籍、白黑雕塑陶瓷花瓶與 Nordic Wi-Fi 7 展示機！
        """
        key = f"BacklitShowcase_{int(width*100)}x{int(height*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            d = 0.44
            side_w = width * 0.26
            mid_w = width - 2 * side_w
            # 兩側高光白烤漆高櫃（略微倒角縫線）
            for sgn in (-1.0, 1.0):
                sx = sgn * (width * 0.5 - side_w * 0.5)
                mb.beveled_box_z0(sx, 0.0, 0.0, side_w - 0.01, d, height, "cabinet_gloss_white", bevel=0.008, segments=1)
            # 中央開放展格背板與頂底板
            mb.box_z0(0.0, -d * 0.5 + 0.02, 0.0, mid_w, 0.04, height, "wall_matte_ivory")
            mb.box_z0(0.0, 0.0, 0.0, mid_w, d, 0.06, "wood_oak_desk")
            mb.box_z0(0.0, 0.0, height - 0.06, mid_w, d, 0.06, "cabinet_gloss_white")
            # 5 層淺橡木層板＋每層內側 2800K 暖白 LED 洗牆燈條＋豐富立體擺飾！
            levels = [0.06, 0.56, 1.06, 1.56, 2.06]
            for li, lz in enumerate(levels):
                if li > 0:
                    mb.beveled_box_z0(0.0, 0.0, lz, mid_w, d - 0.02, 0.032, "wood_oak_desk", bevel=0.005, segments=1)
                # 每層上方底緣隱藏暖白燈帶
                top_z = levels[li + 1] if li + 1 < len(levels) else height - 0.06
                mb.box_z0(0.0, -d * 0.22, top_z - 0.018, mid_w - 0.08, 0.030, 0.014, "light_shelf_2800k")
                base_z = lz + (0.032 if li > 0 else 0.0)
                # 錯落有致的真實軟裝陳列（陶瓷花瓶、直立與平疊精裝書、金屬雕塑、Nordic Wi-Fi 7 展示機）
                if li == 0:
                    mb.beveled_box_z0(-mid_w * 0.26, 0.02, base_z, 0.34, 0.26, 0.22, "wood_oak_dark", bevel=0.012, segments=1)
                    mb.beveled_box_z0(mid_w * 0.22, 0.02, base_z, 0.28, 0.24, 0.18, "cabinet_matte_white", bevel=0.010, segments=1)
                elif li == 1:
                    # 展示NordicTech Wi-Fi 7 AP 產品＋精裝書堆
                    mb.beveled_box_z0(-mid_w * 0.22, 0.04, base_z, 0.24, 0.24, 0.044, "ceramic_white", bevel=0.016, segments=2)
                    mb.box_z0(-mid_w * 0.22, 0.16, base_z + 0.02, 0.08, 0.012, 0.008, "led_green")
                    for bi in range(5):
                        mb.box_z0(0.14 + bi * 0.042, 0.0, base_z, 0.032, 0.20, 0.26 + (bi % 2) * 0.04,
                                  ["wall_nordic_deep_blue", "fabric_oatmeal", "fabric_sage", "wood_oak_dark", "fabric_coral_red"][bi])
                elif li == 2:
                    # 雕塑白陶瓶＋霧黑細頸瓶＋香檳金幾何球
                    mb.cylinder(-mid_w * 0.25, 0.02, base_z + 0.16, 0.06, 0.035, 0.32, "ceramic_white", segments=16)
                    mb.sphere(0.02, 0.02, base_z + 0.11, 0.095, "metal_champagne_gold", u_segs=16, v_segs=10)
                    mb.cylinder(mid_w * 0.28, 0.02, base_z + 0.19, 0.075, 0.028, 0.38, "metal_black_frame", segments=16)
                elif li == 3:
                    for bi in range(6):
                        mb.box_z0(-mid_w * 0.32 + bi * 0.040, 0.0, base_z, 0.030, 0.19, 0.24 + (bi % 3) * 0.03,
                                  ["fabric_oatmeal", "wall_nordic_deep_blue", "cabinet_matte_white", "fabric_sage", "wood_oak_dark", "fabric_mist_blue"][bi])
                    mb.cylinder(mid_w * 0.24, 0.02, base_z + 0.14, 0.055, 0.070, 0.28, "ceramic_pot", segments=14)
                else:
                    mb.cylinder(-mid_w * 0.18, 0.02, base_z + 0.14, 0.08, 0.04, 0.28, "metal_champagne_gold", segments=14)
                    mb.beveled_box_z0(mid_w * 0.20, 0.02, base_z, 0.26, 0.20, 0.04, "ceramic_white", bevel=0.008, segments=1)
                    mb.cylinder(mid_w * 0.20, 0.02, base_z + 0.15, 0.045, 0.055, 0.22, "metal_black_frame", segments=14)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_arc_floor_lamp_mesh(self) -> bpy.types.Mesh:
        """北歐長臂黑紗燈罩釣魚落地燈（frame_01 / frame_09 經典雕塑落地燈）。"""
        key = "NordicArcFloorLamp"

        def _build():
            mb = MeshBuilder(key, self.mats)
            # 重型圓盤霧黑底座＋細長直立桿＋斜挑釣魚臂＋半透明黑紗圓柱燈罩＋內藏暖白燈泡
            mb.cylinder(0.0, 0.0, 0.02, 0.22, 0.20, 0.04, "metal_black_frame", segments=20)
            mb.branch_segment((0.0, 0.0, 0.04), (0.0, -0.05, 1.88), 0.014, 0.012, "metal_black_frame", segments=10)
            mb.branch_segment((0.0, -0.05, 1.88), (0.0, 0.88, 2.02), 0.011, 0.009, "metal_black_frame", segments=10)
            mb.cylinder(0.0, 0.84, 1.90, 0.006, 0.006, 0.22, "metal_black_frame", segments=8)
            mb.cylinder(0.0, 0.84, 1.68, 0.24, 0.17, 0.28, "lamp_shade_black_sheer", segments=24)
            mb.sphere(0.0, 0.84, 1.70, 0.055, "light_warm_3200k", u_segs=14, v_segs=10)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_molecular_chandelier_mesh(self) -> bpy.types.Mesh:
        """古銅香檳金多頭分子玻璃球吊燈（frame_05 餐廳與交誼核心焦點，原點 z=0 在天花板）。"""
        key = "NordicMolecularChandelier"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.cylinder(0.0, 0.0, -0.02, 0.08, 0.08, 0.04, "metal_champagne_gold", segments=16)
            mb.cylinder(0.0, 0.0, -0.34, 0.009, 0.009, 0.64, "metal_champagne_gold", segments=10)
            hub = (0.0, 0.0, -0.68)
            mb.sphere(hub[0], hub[1], hub[2], 0.075, "metal_champagne_gold", u_segs=18, v_segs=12)
            # 10 支立體放射古銅金細枝＋光滑發光 3200K 乳白玻璃球
            arms = [
                (0.46, 0.08, -0.58), (-0.44, -0.10, -0.56), (0.14, 0.45, -0.62), (-0.16, -0.44, -0.60),
                (0.36, -0.32, -0.78), (-0.34, 0.34, -0.76), (0.30, 0.28, -0.48), (-0.28, -0.30, -0.50),
                (0.06, -0.26, -0.88), (-0.08, 0.24, -0.86),
            ]
            for ax, ay, az in arms:
                mb.branch_segment(hub, (ax, ay, az), 0.007, 0.006, "metal_champagne_gold", segments=8)
                mb.sphere(ax, ay, az, 0.068, "light_warm_3200k", u_segs=18, v_segs=10)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_nordic_area_rug_mesh(self, width: float = 5.80, depth: float = 3.40,
                                 mat_key: str = "rug_earth_brown") -> bpy.types.Mesh:
        """極霧短毛／北歐幾何編織大地毯（壓於半亮木地板上創造極強實景質感反差！）。"""
        key = f"NordicRug_{int(width*100)}x{int(depth*100)}_{mat_key}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.beveled_box_z0(0.0, 0.0, 0.0, width, depth, 0.016, mat_key, bevel=0.006, segments=1)
            return mb.build(uv_scale=0.35)

        return self._cached(key, _build)

    def get_sheer_curtain_mesh(self, width: float = 4.20, height: float = 3.15) -> bpy.types.Mesh:
        """落地透光白紗簾（柔和正弦波浪皺摺，柔化大片落地窗自然光！）。"""
        key = f"SheerCurtain_{int(width*100)}x{int(height*100)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            # 以多道柔和波浪垂直簾褶建立真實飄逸白紗質感
            n_folds = max(8, int(width * 5.0))
            step = width / n_folds
            for i in range(n_folds):
                cx = -width * 0.5 + (i + 0.5) * step
                cy = math.sin(i * 1.45) * 0.045
                ang = math.cos(i * 1.45) * 0.35
                mb.box_z0(cx, cy, 0.02, step * 1.15, 0.012, height, "curtain_sheer_white", rot_z=ang)
            return mb.build(uv_scale=0.8)

        return self._cached(key, _build)

    def get_framed_wall_art_mesh(self, width: float = 1.40, height: float = 1.05,
                                 with_deep_blue_panel: bool = False) -> bpy.types.Mesh:
        """北歐大尺幅抽象掛畫（淺橡木細框＋0..1 UV 畫布，選配深海藍 #2B5270 跳色主牆與洗牆光）。"""
        key = f"FramedArt_{int(width*100)}x{int(height*100)}_b{int(with_deep_blue_panel)}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            if with_deep_blue_panel:
                mb.box_z0(0.0, -0.02, 0.0, width + 1.40, 0.05, 2.95, "wall_nordic_deep_blue")
                # 上方暖白洗牆軌道小射燈
                mb.cylinder(0.0, 0.16, 2.84, 0.032, 0.032, 0.09, "metal_black_frame", segments=10, rot_x=0.45)
                mb.cylinder(0.0, 0.14, 2.80, 0.026, 0.026, 0.015, "light_warm_3200k", segments=10, rot_x=0.45)
            zc = 1.62 if with_deep_blue_panel else height * 0.5
            # 細橡木畫框＋正向 0..1 抽象畫布
            mb.beveled_box_z0(0.0, 0.02, zc - height * 0.5, width + 0.06, 0.038, height + 0.06, "wood_oak_desk", bevel=0.006, segments=1)
            mb.uv_quad((0.0, 0.042, zc), width, height, "nordic_art_1", normal_dir="+Y")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    # ------------------------------------------------------------------------
    # 18. 北歐示範園區方圓 100 公尺 Google Maps 實景街道物件（實例化低面數高質感）
    # ------------------------------------------------------------------------
    def get_shuttle_bus_mesh(self) -> bpy.types.Mesh:
        """示範園區往返高鐵示範站／高鐵示範站現代藍白接駁中巴（7.4m×2.25m×2.85m）。"""
        key = "CampusShuttleBus_v3"

        def _build():
            mb = MeshBuilder(key, self.mats)
            # 下層藍白車身＋大面深色景觀窗＋圓角車頂＋空調包
            mb.beveled_box_z0(0.0, 0.0, 0.36, 7.40, 2.25, 1.05, "ext_bus_blue", bevel=0.14, segments=2)
            mb.beveled_box_z0(0.0, 0.0, 1.32, 7.30, 2.20, 1.15, "cabinet_matte_white", bevel=0.12, segments=2)
            mb.box_z0(0.15, 0.0, 1.44, 6.75, 2.24, 0.86, "ext_curtain_glass_opaque")
            mb.beveled_box_z0(-0.30, 0.0, 2.46, 3.20, 1.40, 0.24, "cabinet_matte_white", bevel=0.06, segments=1)
            # 頭燈與尾燈
            mb.box_z0(3.68, 0.0, 0.72, 0.08, 1.85, 0.16, "light_lab_4500k")
            mb.box_z0(-3.68, 0.0, 0.78, 0.08, 1.85, 0.16, "ext_traffic_red")
            # 四顆巴士輪胎
            for wx in (-2.15, 2.15):
                for wy in (-1.08, 1.08):
                    mb.cylinder(wx, wy, 0.44, 0.44, 0.44, 0.28, "metal_black_frame", segments=14, rot_x=math.pi * 0.5)
                    mb.cylinder(wx, wy + (0.04 if wy > 0 else -0.04), 0.44, 0.24, 0.24, 0.20, "metal_brushed_silver", segments=10, rot_x=math.pi * 0.5)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_scooter_mesh(self, body_mat: str = "cabinet_matte_white") -> bpy.types.Mesh:
        """台灣竹科／示範園區員工通勤速克達機車（1.82m×0.66m）。"""
        key = f"CampusScooter_{body_mat}"

        def _build():
            mb = MeshBuilder(key, self.mats)
            # 前後輪
            for wx in (-0.62, 0.62):
                mb.cylinder(wx, 0.0, 0.24, 0.24, 0.24, 0.11, "metal_black_frame", segments=12, rot_x=math.pi * 0.5)
                mb.cylinder(wx, 0.0, 0.24, 0.13, 0.13, 0.12, "metal_brushed_silver", segments=8, rot_x=math.pi * 0.5)
            # 踏板、車尾與坐墊、前斜板與龍頭手把
            mb.beveled_box_z0(0.0, 0.0, 0.26, 1.15, 0.42, 0.12, "metal_server_dark", bevel=0.03, segments=1)
            mb.beveled_box_z0(-0.36, 0.0, 0.36, 0.78, 0.46, 0.34, body_mat, bevel=0.06, segments=1)
            mb.beveled_box_z0(-0.28, 0.0, 0.68, 0.68, 0.36, 0.12, "metal_black_frame", bevel=0.04, segments=1)
            mb.beveled_box_z0(0.46, 0.0, 0.34, 0.34, 0.44, 0.64, body_mat, bevel=0.06, segments=1, rot_y=-0.16)
            mb.cylinder(0.42, 0.0, 0.98, 0.02, 0.02, 0.64, "metal_black_frame", segments=8, rot_x=math.pi * 0.5)
            mb.box_z0(0.60, 0.0, 0.86, 0.08, 0.18, 0.11, "light_lab_4500k")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_traffic_light_mesh(self) -> bpy.types.Mesh:
        """台灣標準懸臂紅綠燈號誌桿＋綠底白字「創新大道 Innovation Blvd.」路名牌。"""
        key = "TaiwanTrafficLight_Innovation"

        def _build():
            mb = MeshBuilder(key, self.mats)
            # 銀灰主立柱＋橫懸臂
            mb.cylinder(0.0, 0.0, 3.10, 0.14, 0.11, 6.20, "ext_mullion_silver", segments=12)
            mb.cylinder(2.60, 0.0, 5.75, 0.08, 0.065, 5.20, "ext_mullion_silver", segments=10, rot_y=math.pi * 0.5)
            # 三燈號誌箱
            mb.beveled_box_z0(3.85, -0.14, 5.38, 1.15, 0.24, 0.38, "metal_black_frame", bevel=0.02, segments=1)
            mb.cylinder(3.48, -0.27, 5.57, 0.10, 0.10, 0.04, "ext_traffic_red", segments=12, rot_x=math.pi * 0.5)
            mb.cylinder(3.85, -0.27, 5.57, 0.10, 0.10, 0.04, "ext_hazard_yellow", segments=12, rot_x=math.pi * 0.5)
            mb.cylinder(4.22, -0.27, 5.57, 0.10, 0.10, 0.04, "ext_traffic_green", segments=12, rot_x=math.pi * 0.5)
            # 綠底白字路牌「創新大道」正反面貼圖
            mb.box_z0(1.75, 0.0, 5.32, 1.50, 0.05, 0.46, "ext_mullion_silver")
            mb.uv_quad((1.75, -0.032, 5.55), 1.46, 0.44, "sign_road_innovation", normal_dir="-Y")
            mb.uv_quad((1.75, 0.032, 5.55), 1.46, 0.44, "sign_road_innovation", normal_dir="+Y")
            # 行人小綠人號誌箱
            mb.box_z0(0.0, -0.22, 2.75, 0.30, 0.20, 0.58, "metal_black_frame")
            mb.box_z0(0.0, -0.33, 2.84, 0.18, 0.02, 0.20, "ext_traffic_green")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_park_bench_mesh(self) -> bpy.types.Mesh:
        """園區林蔭步道／生態池畔花崗岩腳原木條長椅（1.9m）。"""
        key = "CampusParkBench_v3"

        def _build():
            mb = MeshBuilder(key, self.mats)
            for lx in (-0.76, 0.76):
                mb.beveled_box_z0(lx, 0.0, 0.0, 0.14, 0.52, 0.42, "ext_granite_base", bevel=0.015, segments=1)
            for si in range(4):
                sy = -0.18 + si * 0.12
                mb.beveled_box_z0(0.0, sy, 0.42, 1.90, 0.095, 0.045, "ext_boardwalk_wood", bevel=0.008, segments=1)
            for bi in range(2):
                bz = 0.58 + bi * 0.15
                mb.beveled_box_z0(0.0, 0.24, bz, 1.90, 0.04, 0.11, "ext_boardwalk_wood", bevel=0.008, segments=1, rot_x=-0.16)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_cafe_umbrella_set_mesh(self) -> bpy.types.Mesh:
        """D 棟會館北歐手沖咖啡館前戶外米白遮陽傘咖啡桌椅組。"""
        key = "CampusCafeUmbrellaSet_v3"

        def _build():
            mb = MeshBuilder(key, self.mats)
            # 圓桌＋中心傘桿＋八角遮陽傘
            mb.cylinder(0.0, 0.0, 0.37, 0.035, 0.035, 0.74, "metal_black_frame", segments=10)
            mb.cylinder(0.0, 0.0, 0.02, 0.28, 0.26, 0.04, "metal_black_frame", segments=16)
            mb.cylinder(0.0, 0.0, 0.74, 0.54, 0.54, 0.04, "wood_oak_desk", segments=20)
            mb.cylinder(0.0, 0.0, 1.56, 0.024, 0.022, 1.65, "wood_oak_dark", segments=10)
            mb.cylinder(0.0, 0.0, 2.38, 1.38, 0.06, 0.46, "ext_umbrella_cream", segments=8)
            # 兩張戶外咖啡椅
            for sgn in (-1.0, 1.0):
                self._add_meeting_chair_geom(mb, sgn * 0.78, 0.0, sgn * math.pi * 0.5, "fabric_oatmeal")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_bike_rack_mesh(self) -> bpy.types.Mesh:
        """示範園區公共自行車停車架組（含 4 台停放單車）。"""
        key = "CampusBikeRack_v3"

        def _build():
            mb = MeshBuilder(key, self.mats)
            # 不鏽鋼底座與 U 型車架
            mb.box_z0(0.0, 0.0, 0.0, 3.60, 0.55, 0.04, "ext_mullion_silver")
            for i in range(4):
                bx = -1.35 + i * 0.90
                mb.box_z0(bx, -0.22, 0.04, 0.04, 0.04, 0.74, "ext_mullion_silver")
                mb.box_z0(bx, 0.22, 0.04, 0.04, 0.04, 0.74, "ext_mullion_silver")
                mb.box_z0(bx, 0.0, 0.74, 0.04, 0.48, 0.04, "ext_mullion_silver")
                # 簡易俐落自行車（前後輪＋三角車架＋手把坐墊）
                bike_col = ["ext_bus_blue", "fabric_coral_red", "ext_hazard_yellow", "cabinet_matte_white"][i % 4]
                for wy in (-0.52, 0.52):
                    mb.cylinder(bx + 0.16, wy, 0.34, 0.32, 0.32, 0.05, "metal_black_frame", segments=12, rot_y=math.pi * 0.5)
                mb.branch_segment((bx + 0.16, -0.52, 0.34), (bx + 0.16, 0.0, 0.72), 0.02, 0.02, bike_col, segments=6)
                mb.branch_segment((bx + 0.16, 0.52, 0.34), (bx + 0.16, 0.0, 0.72), 0.02, 0.02, bike_col, segments=6)
                mb.branch_segment((bx + 0.16, 0.42, 0.34), (bx + 0.16, 0.42, 0.95), 0.018, 0.018, "metal_brushed_silver", segments=6)
                mb.cylinder(bx + 0.16, 0.42, 0.96, 0.015, 0.015, 0.44, "metal_black_frame", segments=6, rot_y=math.pi * 0.5)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_youbike_station_mesh(self) -> bpy.types.Mesh:
        """台灣示範園區 YouBike 2.0 黃白太陽能公共自行車站（站牌＋5 座停車柱與 YouBike 2.0 單車）。"""
        key = "TaiwanYouBike2Station_v4"

        def _build():
            mb = MeshBuilder(key, self.mats)
            # 淺灰混凝土基座與 YouBike 2.0 站牌立柱
            mb.box_z0(0.0, 0.0, 0.0, 5.20, 0.72, 0.06, "ext_granite_base")
            mb.box_z0(-2.25, 0.0, 0.06, 0.12, 0.12, 2.20, "cabinet_matte_white")
            mb.box_z0(-2.25, 0.0, 0.98, 0.72, 0.10, 1.08, "ext_youbike_yellow")
            if "sign_youbike" in self.mats:
                mb.uv_quad((-2.25, -0.06, 1.52), 0.66, 1.00, "sign_youbike", normal_dir="-Y")
                mb.uv_quad((-2.25, 0.06, 1.52), 0.66, 1.00, "sign_youbike", normal_dir="+Y")
            # 5 座 YouBike 2.0 黃白車柱與單車
            for i in range(5):
                bx = -1.35 + i * 0.88
                mb.beveled_box_z0(bx, -0.22, 0.06, 0.14, 0.14, 0.88, "cabinet_matte_white", bevel=0.02, segments=1)
                mb.box_z0(bx, -0.22, 0.88, 0.16, 0.16, 0.10, "ext_youbike_yellow")
                for wy in (-0.42, 0.56):
                    mb.cylinder(bx + 0.14, wy, 0.34, 0.32, 0.32, 0.05, "metal_black_frame", segments=12, rot_y=math.pi * 0.5)
                mb.branch_segment((bx + 0.14, -0.42, 0.34), (bx + 0.14, 0.06, 0.72), 0.024, 0.024, "ext_youbike_yellow", segments=6)
                mb.branch_segment((bx + 0.14, 0.56, 0.34), (bx + 0.14, 0.06, 0.72), 0.024, 0.024, "cabinet_matte_white", segments=6)
                mb.branch_segment((bx + 0.14, -0.32, 0.34), (bx + 0.14, -0.26, 0.96), 0.02, 0.02, "metal_brushed_silver", segments=6)
                mb.cylinder(bx + 0.14, -0.26, 0.98, 0.016, 0.016, 0.46, "metal_black_frame", segments=6, rot_y=math.pi * 0.5)
                mb.box_z0(bx + 0.14, -0.52, 0.74, 0.28, 0.24, 0.18, "ext_youbike_yellow")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_campus_map_kiosk_mesh(self) -> bpy.types.Mesh:
        """北歐智慧科技園區 100 公尺實景導覽地圖發光立牌。"""
        key = "CampusMapKiosk_v4"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.beveled_box_z0(0.0, 0.0, 0.0, 2.25, 0.42, 0.16, "ext_granite_base", bevel=0.02, segments=1)
            for lx in (-0.98, 0.98):
                mb.box_z0(lx, 0.0, 0.16, 0.12, 0.16, 2.15, "ext_alu_dark")
            mb.beveled_box_z0(0.0, 0.0, 0.88, 2.08, 0.18, 1.32, "ext_alu_dark", bevel=0.02, segments=1)
            if "sign_campus_map" in self.mats:
                mb.uv_quad((0.0, -0.10, 1.54), 1.92, 1.20, "sign_campus_map", normal_dir="-Y")
                mb.uv_quad((0.0, 0.10, 1.54), 1.92, 1.20, "sign_campus_map", normal_dir="+Y")
            mb.box_z0(0.0, 0.0, 2.22, 2.28, 0.48, 0.08, "ext_canopy_grey")
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_convex_mirror_mesh(self) -> bpy.types.Mesh:
        """台灣道路轉角橘色帽緣反光廣角鏡。"""
        key = "TaiwanConvexMirror_v4"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.cylinder(0.0, 0.0, 1.45, 0.045, 0.045, 2.90, "ext_mullion_silver", segments=10)
            mb.cylinder(0.0, -0.08, 2.55, 0.42, 0.42, 0.08, "ext_mirror_orange", segments=18, rot_x=math.pi * 0.5)
            mb.sphere(0.0, -0.11, 2.55, 0.36, "metal_brushed_silver", u_segs=16, v_segs=10, scale=(1.0, 0.25, 1.0))
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_park_bollard_light_mesh(self) -> bpy.types.Mesh:
        """園區景觀步道與木棧道暗灰矮柱暖光庭園燈（0.82m）。"""
        key = "ParkBollardLight_v4"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.cylinder(0.0, 0.0, 0.34, 0.075, 0.075, 0.68, "ext_alu_dark", segments=12)
            mb.cylinder(0.0, 0.0, 0.72, 0.068, 0.068, 0.11, "light_warm_3200k", segments=12)
            mb.cylinder(0.0, 0.0, 0.80, 0.085, 0.085, 0.05, "ext_alu_dark", segments=12)
            return mb.build(uv_scale=1.0)

        return self._cached(key, _build)

    def get_lakeside_boulder_mesh(self) -> bpy.types.Mesh:
        """生態水池畔天然花崗岩景觀石群。"""
        key = "LakesideBoulderCluster_v4"

        def _build():
            mb = MeshBuilder(key, self.mats)
            mb.sphere(0.0, 0.0, 0.32, 0.62, "ext_rock_grey", u_segs=10, v_segs=7, scale=(1.25, 0.92, 0.62))
            mb.sphere(0.58, 0.22, 0.20, 0.38, "ext_rock_grey", u_segs=9, v_segs=6, scale=(1.1, 0.85, 0.58))
            mb.sphere(-0.46, -0.26, 0.16, 0.30, "ext_granite_base", u_segs=8, v_segs=6, scale=(1.15, 0.9, 0.55))
            return mb.build(uv_scale=0.6)

        return self._cached(key, _build)
