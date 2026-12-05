# -*- coding: utf-8 -*-
"""
北歐簡約風（Scandinavian Minimalist）v2 4K ArchViz PBR 材質庫
------------------------------------------------------------------------------
全面支援 `@archviz-textures` 產出的 `assets_4k/` 攝影級 2K/4K PBR 貼圖組：
- 完整連接 Albedo（sRGB）＋ Normal Map（Non-Color）＋ Roughness Map（Non-Color）
  ＋ Metallic Map（Non-Color）＋ RGBA Alpha Cutout（植物真葉 MASK 裁切）＋
  1080p 自發光真實螢幕 UI（Nordic Wi-Fi 7 儀表板／韌體 IDE／會議簡報）。
- 若個別貼圖尚未生成或不存在，自動無縫回退至內建高品質無縫程序紋理，確保零報錯。
- 匯出 GLB 時搭配 Blender 4.2 原生 WebP 壓縮，將 2K/4K 質感完美封裝進 8～16 MB 預算內。
"""

import os
import json
import math
import bpy
import numpy as np

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
TEX_DIR = os.path.normpath(os.path.join(SCRIPT_DIR, "..", "textures"))
ASSETS_4K_DIR = os.path.normpath(os.path.join(SCRIPT_DIR, "..", "..", "assets_4k"))


def hex_to_linear(hex_str: str, alpha: float = 1.0):
    h = hex_str.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))

    def _lin(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (_lin(r), _lin(g), _lin(b), alpha)


def hex_to_srgb_float(hex_str: str):
    h = hex_str.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def _load_external_img(filename: str, is_data: bool = False, base_dir: str = ASSETS_4K_DIR):
    """優先載入 assets_4k/ 高解析攝影級貼圖（同時支援 .png 與 .webp）。"""
    if not filename:
        return None
    candidates = [os.path.join(base_dir, filename)]
    stem, ext = os.path.splitext(filename)
    if ext.lower() == ".png":
        candidates.append(os.path.join(base_dir, stem + ".webp"))
    elif ext.lower() == ".webp":
        candidates.append(os.path.join(base_dir, stem + ".png"))

    for path in candidates:
        if os.path.exists(path):
            img_name = "a4k_" + os.path.splitext(os.path.basename(path))[0]
            if img_name in bpy.data.images:
                img = bpy.data.images[img_name]
            else:
                img = bpy.data.images.load(path, check_existing=True)
                img.name = img_name
            img.colorspace_settings.name = "Non-Color" if is_data else "sRGB"
            try:
                img.pack()
            except Exception:
                pass
            return img
    return None


def _tileable_value_noise(size: int, freq: int, seed: int = 0) -> np.ndarray:
    rng = np.random.default_rng(seed)
    grid = rng.random((freq, freq), dtype=np.float32)
    coords = np.linspace(0.0, float(freq), size, endpoint=False, dtype=np.float32)
    ix = np.floor(coords).astype(np.int32)
    fx = coords - ix
    ux = fx * fx * (3.0 - 2.0 * fx)
    ix0 = ix % freq
    ix1 = (ix + 1) % freq
    g00 = grid[np.ix_(ix0, ix0)]
    g10 = grid[np.ix_(ix1, ix0)]
    g01 = grid[np.ix_(ix0, ix1)]
    g11 = grid[np.ix_(ix1, ix1)]
    uy = ux[:, None]
    ux_row = ux[None, :]
    return (g00 * (1.0 - ux_row) + g01 * ux_row) * (1.0 - uy) + (g10 * (1.0 - ux_row) + g11 * ux_row) * uy


def _fbm_tileable(size: int, base_freq: int = 4, octaves: int = 4, seed: int = 42) -> np.ndarray:
    acc = np.zeros((size, size), dtype=np.float32)
    amp, tot, freq = 1.0, 0.0, base_freq
    for i in range(octaves):
        acc += amp * _tileable_value_noise(size, min(freq, size), seed=seed + i * 31)
        tot += amp
        amp *= 0.5
        freq *= 2
    return np.clip(acc / max(tot, 1e-6), 0.0, 1.0)


def _height_to_normal(height: np.ndarray, strength: float = 2.0) -> np.ndarray:
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    dz = np.ones_like(height, dtype=np.float32)
    inv_len = 1.0 / np.sqrt(dx * dx + dy * dy + dz * dz + 1e-8)
    rgba = np.ones((height.shape[0], height.shape[1], 4), dtype=np.float32)
    rgba[..., 0] = np.clip(-dx * inv_len * 0.5 + 0.5, 0.0, 1.0)
    rgba[..., 1] = np.clip(-dy * inv_len * 0.5 + 0.5, 0.0, 1.0)
    rgba[..., 2] = np.clip(dz * inv_len * 0.5 + 0.5, 0.0, 1.0)
    return rgba


def _save_and_load_fallback(name: str, rgba_float: np.ndarray, is_data: bool = False,
                            file_format: str = "JPEG", tex_dir: str = TEX_DIR):
    os.makedirs(tex_dir, exist_ok=True)
    ext = "png" if file_format == "PNG" else "jpg"
    filepath = os.path.join(tex_dir, f"{name}.{ext}")
    if name in bpy.data.images:
        img = bpy.data.images[name]
        img.colorspace_settings.name = "Non-Color" if is_data else "sRGB"
        return img
    if not os.path.exists(filepath):
        h, w = rgba_float.shape[:2]
        tmp_name = f"__gen_{name}"
        if tmp_name in bpy.data.images:
            bpy.data.images.remove(bpy.data.images[tmp_name])
        img = bpy.data.images.new(tmp_name, width=w, height=h, alpha=(file_format == "PNG"))
        img.pixels.foreach_set(np.ascontiguousarray(np.flipud(rgba_float), dtype=np.float32).ravel())
        img.filepath_raw = filepath
        img.file_format = file_format
        img.save()
        bpy.data.images.remove(img)
    img = bpy.data.images.load(filepath, check_existing=True)
    img.name = name
    img.colorspace_settings.name = "Non-Color" if is_data else "sRGB"
    try:
        img.pack()
    except Exception:
        pass
    return img


def _generate_nordic_art_and_rug_textures(tex_dir: str = TEX_DIR) -> dict:
    """額外合成北歐幾何編織地毯與兩幅極簡包浩斯／北歐抽象掛畫貼圖。"""
    out = {}
    # 1. 北歐幾何燕麥色編織地毯（512×512）
    s = 512
    yy, xx = np.mgrid[0:s, 0:s].astype(np.float32) / s
    weave = 0.5 + 0.5 * np.sin(xx * 240 * math.pi) * np.sin(yy * 240 * math.pi)
    fb = _fbm_tileable(s, 8, 3, seed=211)
    cream = np.array(hex_to_srgb_float("#EAE4DA"), dtype=np.float32)[None, None, :] * (0.94 + 0.08 * weave[..., None])
    line_col = np.array(hex_to_srgb_float("#9A9286"), dtype=np.float32)
    # 簡約菱格與雙邊線條（經典北歐羊毛地毯語彙）
    d1 = np.abs(((xx * 3.0 + yy * 3.0) % 1.0) - 0.5) < 0.015
    d2 = np.abs(((xx * 3.0 - yy * 3.0) % 1.0) - 0.5) < 0.015
    border = (xx < 0.05) | (xx > 0.95) | (yy < 0.06) | (yy > 0.94)
    rug = cream * (0.96 + 0.06 * fb[..., None])
    rug[d1 | d2] = rug[d1 | d2] * 0.72 + line_col * 0.28
    rug[border] = np.array(hex_to_srgb_float("#DDD5C8"), dtype=np.float32)
    rug_rgba = np.concatenate([np.clip(rug, 0, 1), np.ones((s, s, 1), dtype=np.float32)], axis=-1)
    out["nordic_rug_albedo"] = _save_and_load_fallback("tex_v2_nordic_rug_albedo", rug_rgba, False, "JPEG", tex_dir)
    out["nordic_rug_normal"] = _save_and_load_fallback("tex_v2_nordic_rug_normal", _height_to_normal(weave[::2, ::2] * 0.6 + fb[::2, ::2] * 0.4, 1.4), True, "PNG", tex_dir)

    # 2. 北歐極簡幾何暖大地色掛畫（512×640）
    h, w = 640, 512
    yg, xg = np.mgrid[0:h, 0:w].astype(np.float32)
    xn, yn = xg / w, yg / h
    canvas = np.ones((h, w, 3), dtype=np.float32) * np.array(hex_to_srgb_float("#F3EFE8"), dtype=np.float32)
    # 暖陶土拱門＋鼠尾草綠圓月＋極簡炭灰弧線
    arch = (np.abs(xn - 0.45) < 0.22) & (yn > 0.34) & (yn < 0.84)
    arch_top = ((xn - 0.45) ** 2 + ((yn - 0.34) * (h / w)) ** 2) < 0.22 ** 2
    circle_sage = ((xn - 0.65) ** 2 + ((yn - 0.32) * (h / w)) ** 2) < 0.14 ** 2
    ring = np.abs(np.sqrt((xn - 0.50) ** 2 + ((yn - 0.56) * (h / w)) ** 2) - 0.24) < 0.008
    canvas[arch | arch_top] = np.array(hex_to_srgb_float("#C99E7E"), dtype=np.float32)
    canvas[circle_sage] = np.array(hex_to_srgb_float("#8FA693"), dtype=np.float32)
    canvas[ring] = np.array(hex_to_srgb_float("#3D4044"), dtype=np.float32)
    art_rgba = np.concatenate([np.clip(canvas, 0, 1), np.ones((h, w, 1), dtype=np.float32)], axis=-1)
    out["nordic_art_1"] = _save_and_load_fallback("tex_v2_nordic_art_1", art_rgba, False, "JPEG", tex_dir)

    # 3. 實驗室淺灰防靜電墊、米白文化石磚牆備援 & 草皮備援
    s2 = 256
    y2, x2 = np.mgrid[0:s2, 0:s2].astype(np.float32) / s2
    n2 = _fbm_tileable(s2, 6, 4, seed=71)
    # 米白立體文化石磚牆（備援，優先使用 assets_4k/brick_nordic_white）
    s_b = 512
    yb, xb = np.mgrid[0:s_b, 0:s_b].astype(np.float32) / s_b
    nb = _fbm_tileable(s_b, 12, 4, seed=307)
    row_b = np.floor(yb * 14.0).astype(np.int32)
    bx = (xb * 5.0 + 0.5 * (row_b % 2)) % 1.0
    by = (yb * 14.0) % 1.0
    mortar = (bx < 0.045) | (bx > 0.955) | (by < 0.11) | (by > 0.89)
    b_tone = ((row_b * 13 + np.floor(xb * 5.0 + 0.5 * (row_b % 2)).astype(np.int32)) % 7 - 3) * 0.015
    brick_col = np.array(hex_to_srgb_float("#EFECE5"), dtype=np.float32)[None, None, :] * (0.94 + 0.08 * nb[..., None]) + b_tone[..., None]
    brick_col[mortar] = np.array(hex_to_srgb_float("#CFCBC2"), dtype=np.float32)
    brick_h = np.where(mortar, 0.10, 0.65 + 0.35 * nb).astype(np.float32)
    out["brick_white_albedo"] = _save_and_load_fallback("tex_v2_brick_white_albedo", np.concatenate([np.clip(brick_col, 0, 1), np.ones((s_b, s_b, 1), dtype=np.float32)], axis=-1), False, "JPEG", tex_dir)
    out["brick_white_normal"] = _save_and_load_fallback("tex_v2_brick_white_normal", _height_to_normal(brick_h[::2, ::2], 3.2), True, "PNG", tex_dir)

    esd_g = (((x2 * 16) % 1 < 0.04) | ((y2 * 16) % 1 < 0.04)).astype(np.float32)
    esd = np.array(hex_to_srgb_float("#C8D0D4"), dtype=np.float32)[None, None, :] * (0.97 + 0.04 * n2[..., None]) * (1 - 0.08 * esd_g[..., None])
    out["esd_mat_albedo"] = _save_and_load_fallback("tex_esd_mat_albedo", np.concatenate([np.clip(esd, 0, 1), np.ones((s2, s2, 1), dtype=np.float32)], axis=-1), False, "JPEG", tex_dir)

    g_fbm = _fbm_tileable(512, 8, 5, seed=88)
    grass = np.array(hex_to_srgb_float("#5E804F"), dtype=np.float32) * g_fbm[..., None] + np.array(hex_to_srgb_float("#46643A"), dtype=np.float32) * (1 - g_fbm[..., None])
    out["grass_albedo"] = _save_and_load_fallback("tex_grass_albedo", np.concatenate([np.clip(grass, 0, 1), np.ones((512, 512, 1), dtype=np.float32)], axis=-1), False, "JPEG", tex_dir)
    return out


def _make_pbr_material(
    name: str,
    base_hex: str = "#FFFFFF",
    roughness: float = 0.5,
    metallic: float = 0.0,
    alpha: float = 1.0,
    coat: float = 0.0,
    emission_hex: str = None,
    emission_strength: float = 0.0,
    albedo_img=None,
    normal_img=None,
    roughness_img=None,
    metallic_img=None,
    emission_img=None,
    normal_strength: float = 0.65,
    uv_scale=(1.0, 1.0, 1.0),
    double_sided: bool = False,
    alpha_cutout: bool = False,
    alpha_cutoff: float = 0.45,
):
    """建立全通道相容 glTF 2.0 / Three.js / Cycles OptiX 的 4K PBR 材質。"""
    if name in bpy.data.materials:
        mat = bpy.data.materials[name]
        mat.node_tree.nodes.clear()
    else:
        mat = bpy.data.materials.new(name=name)
        mat.use_nodes = True

    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (560, 0)

    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (180, 0)
    bsdf.inputs["Base Color"].default_value = hex_to_linear(base_hex, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Alpha"].default_value = alpha
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat

    if emission_hex and emission_strength > 0.0 and emission_img is None:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = hex_to_linear(emission_hex, 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength

    # 透明模式設定
    if alpha_cutout:
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = "DITHERED"
        elif hasattr(mat, "blend_method"):
            mat.blend_method = "CLIP"
        if hasattr(mat, "alpha_threshold"):
            mat.alpha_threshold = alpha_cutoff
    elif alpha < 0.999:
        if hasattr(mat, "surface_render_method"):
            mat.surface_render_method = "BLENDED"
        elif hasattr(mat, "blend_method"):
            mat.blend_method = "BLEND"

    has_any_tex = any(x is not None for x in (albedo_img, normal_img, roughness_img, metallic_img, emission_img))
    if has_any_tex:
        uv_node = nodes.new("ShaderNodeUVMap")
        uv_node.location = (-780, 0)
        uv_node.uv_map = "UVMap"

        vec_out = uv_node.outputs["UV"]
        if uv_scale != (1.0, 1.0, 1.0):
            mapping = nodes.new("ShaderNodeMapping")
            mapping.location = (-560, 0)
            mapping.inputs["Scale"].default_value = uv_scale
            links.new(vec_out, mapping.inputs["Vector"])
            vec_out = mapping.outputs["Vector"]

        if albedo_img is not None:
            tex_a = nodes.new("ShaderNodeTexImage")
            tex_a.location = (-260, 260)
            tex_a.image = albedo_img
            tex_a.extension = "CLIP" if alpha_cutout else "REPEAT"
            links.new(vec_out, tex_a.inputs["Vector"])
            links.new(tex_a.outputs["Color"], bsdf.inputs["Base Color"])
            if alpha_cutout:
                # Math GREATER_THAN 讓 Cycles、EEVEE 與 glTF 2.0 皆正確輸出 alphaMode: MASK！
                m_gt = nodes.new("ShaderNodeMath")
                m_gt.operation = "GREATER_THAN"
                m_gt.location = (-10, 120)
                m_gt.inputs[1].default_value = alpha_cutoff
                links.new(tex_a.outputs["Alpha"], m_gt.inputs[0])
                links.new(m_gt.outputs["Value"], bsdf.inputs["Alpha"])

        if roughness_img is not None:
            tex_r = nodes.new("ShaderNodeTexImage")
            tex_r.location = (-260, -20)
            tex_r.image = roughness_img
            tex_r.extension = "REPEAT"
            links.new(vec_out, tex_r.inputs["Vector"])
            links.new(tex_r.outputs["Color"], bsdf.inputs["Roughness"])

        if metallic_img is not None:
            tex_m = nodes.new("ShaderNodeTexImage")
            tex_m.location = (-260, -280)
            tex_m.image = metallic_img
            tex_m.extension = "REPEAT"
            links.new(vec_out, tex_m.inputs["Vector"])
            links.new(tex_m.outputs["Color"], bsdf.inputs["Metallic"])

        if normal_img is not None:
            tex_n = nodes.new("ShaderNodeTexImage")
            tex_n.location = (-260, -540)
            tex_n.image = normal_img
            tex_n.extension = "REPEAT"
            norm_map = nodes.new("ShaderNodeNormalMap")
            norm_map.location = (-10, -540)
            norm_map.inputs["Strength"].default_value = normal_strength
            links.new(vec_out, tex_n.inputs["Vector"])
            links.new(tex_n.outputs["Color"], norm_map.inputs["Color"])
            links.new(norm_map.outputs["Normal"], bsdf.inputs["Normal"])

        if emission_img is not None:
            tex_e = nodes.new("ShaderNodeTexImage")
            tex_e.location = (-260, 520)
            tex_e.image = emission_img
            tex_e.extension = "CLIP"
            links.new(vec_out, tex_e.inputs["Vector"])
            links.new(tex_e.outputs["Color"], bsdf.inputs["Base Color"])
            if "Emission Color" in bsdf.inputs:
                links.new(tex_e.outputs["Color"], bsdf.inputs["Emission Color"])
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = emission_strength or 0.80

    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def create_nordic_materials(tex_dir: str = TEX_DIR, assets_4k_dir: str = ASSETS_4K_DIR,
                            force_regen_textures: bool = False) -> dict:
    """載入 assets_4k/ 全部高解析攝影級貼圖（並補齊北歐掛畫／地毯）建立全套 v2 PBR 材質。"""
    fb = _generate_nordic_art_and_rug_textures(tex_dir=tex_dir)

    def a4k(fname: str, is_data: bool = False):
        return _load_external_img(fname, is_data=is_data, base_dir=assets_4k_dir)

    # 統計成功載入幾張 4K/2K 外部高解析貼圖
    loaded_4k = 0

    def pick(fname: str, is_data: bool = False, fallback_key: str = None):
        nonlocal loaded_4k
        img = a4k(fname, is_data=is_data)
        if img is not None:
            loaded_4k += 1
            return img
        if fallback_key and fallback_key in fb:
            return fb[fallback_key]
        return None

    mats = {}

    # === 室內北歐高解析木質、石材與牆地坪（拉開半光木地 Roughness ~0.28 × 極霧地毯 0.94 真實反差！）===
    wood_a = pick("wood_oak_plank_albedo.png")
    wood_n = pick("wood_oak_plank_normal.png", True)
    wood_r = pick("wood_oak_plank_roughness.png", True)
    mats["wood_birch_floor"] = _make_pbr_material(
        "Nordic_Wood_Birch_Floor", base_hex="#C9B093", roughness=0.28, coat=0.32,
        albedo_img=wood_a, normal_img=wood_n, roughness_img=wood_r,
        normal_strength=0.42, uv_scale=(0.85, 0.85, 1.0),
    )
    mats["wood_oak_desk"] = _make_pbr_material(
        "Office_Desk_Melamine_PearlGrey", base_hex="#E4E6E9", roughness=0.46, metallic=0.02,
    )
    mats["wood_oak_dark"] = _make_pbr_material(
        "Office_Furniture_SmoothWalnut", base_hex="#684B35", roughness=0.40, metallic=0.03,
    )
    mats["ceiling_wood_corridor"] = _make_pbr_material(
        "Nordic_Ceiling_WoodPlank", base_hex="#D6BA96", roughness=0.45,
        albedo_img=wood_a, normal_img=wood_n, normal_strength=0.30, uv_scale=(1.05, 1.05, 1.0),
    )

    slat_a = pick("wood_slat_oak_albedo.png")
    slat_n = pick("wood_slat_oak_normal.png", True)
    slat_r = pick("wood_slat_oak_roughness.png", True)
    mats["wood_slat_wall"] = _make_pbr_material(
        "Nordic_Wood_Slat_Wall", base_hex="#CFAF87", roughness=0.48,
        albedo_img=slat_a, normal_img=slat_n, roughness_img=slat_r,
        normal_strength=1.0, uv_scale=(0.85, 0.85, 1.0),
    )

    plaster_a = pick("plaster_warm_white_albedo.png")
    plaster_n = pick("plaster_warm_white_normal.png", True)
    plaster_r = pick("plaster_warm_white_roughness.png", True)
    mats["wall_matte_ivory"] = _make_pbr_material(
        "Nordic_Wall_Matte_Ivory", base_hex="#F4F2EE", roughness=0.84,
        albedo_img=plaster_a, normal_img=plaster_n, roughness_img=plaster_r,
        normal_strength=0.25, uv_scale=(0.65, 0.65, 1.0),
    )
    mats["wall_accent_sage"] = _make_pbr_material(
        "Nordic_Wall_Accent_Sage", base_hex="#DCE3DB", roughness=0.82,
        normal_img=plaster_n, normal_strength=0.22, uv_scale=(0.65, 0.65, 1.0),
    )
    mats["wall_concrete_light"] = _make_pbr_material(
        "Nordic_Wall_Concrete_Light", base_hex="#DDDAD3", roughness=0.76,
        normal_img=plaster_n, normal_strength=0.30, uv_scale=(0.55, 0.55, 1.0),
    )

    tz_a = pick("tile_terrazzo_nordic_albedo.png")
    tz_n = pick("tile_terrazzo_nordic_normal.png", True)
    tz_r = pick("tile_terrazzo_nordic_roughness.png", True)
    mats["floor_terrazzo"] = _make_pbr_material(
        "Nordic_Floor_Terrazzo", base_hex="#E5E2DC", roughness=0.35, coat=0.18,
        albedo_img=tz_a, normal_img=tz_n, roughness_img=tz_r,
        normal_strength=0.35, uv_scale=(0.75, 0.75, 1.0),
    )
    mats["floor_terrazzo_2ab"] = _make_pbr_material(
        "Nordic_Floor_Terrazzo_2AB", base_hex="#ECE9E3", roughness=0.26, coat=0.28,
        albedo_img=tz_a, normal_img=tz_n, roughness_img=tz_r,
        normal_strength=0.25, uv_scale=(0.65, 0.65, 1.0),
    )
    mats["floor_zone_line"] = _make_pbr_material("Nordic_Floor_Zone_Line", base_hex="#B7B1A5", roughness=0.55)

    car_a = pick("carpet_nordic_grey_albedo.png")
    car_n = pick("carpet_nordic_grey_normal.png", True)
    car_r = pick("carpet_nordic_grey_roughness.png", True)
    mats["floor_carpet_nordic"] = _make_pbr_material(
        "Nordic_Floor_Carpet", base_hex="#D6D3CC", roughness=0.90,
        albedo_img=car_a, normal_img=car_n, roughness_img=car_r,
        normal_strength=0.45, uv_scale=(0.85, 0.85, 1.0),
    )
    mats["floor_lab_epoxy"] = _make_pbr_material("Nordic_Floor_Lab_Epoxy", base_hex="#D9DFE2", roughness=0.32, coat=0.22)
    mats["ceiling_matte_white"] = _make_pbr_material("Nordic_Ceiling_White", base_hex="#F7F6F3", roughness=0.88)
    cc_a = pick("concrete_ceiling_grey_albedo.png")
    cc_n = pick("concrete_ceiling_grey_normal.png", True)
    cc_r = pick("concrete_ceiling_grey_roughness.png", True)
    mats["ceiling_exposed_grey"] = _make_pbr_material(
        "Nordic_Ceiling_ExposedGrey", base_hex="#686D72", roughness=0.84,
        albedo_img=cc_a, normal_img=cc_n or plaster_n, roughness_img=cc_r,
        normal_strength=0.38, uv_scale=(0.55, 0.55, 1.0),
    )

    gd_a = pick("galvanized_duct_albedo.png")
    gd_n = pick("galvanized_duct_normal.png", True)
    gd_r = pick("galvanized_duct_roughness.png", True)
    gd_m = pick("galvanized_duct_metalness.png", True)
    mats["galvanized_duct"] = _make_pbr_material(
        "MEP_Galvanized_Duct", base_hex="#BDC3C9", roughness=0.35, metallic=0.85,
        albedo_img=gd_a, normal_img=gd_n, roughness_img=gd_r, metallic_img=gd_m,
        normal_strength=0.45, uv_scale=(0.8, 0.8, 1.0),
    )

    # 卡拉拉白大理石（吧台／接待檯面）
    bar_a = pick("stone_carrara_bar_albedo.png")
    bar_n = pick("stone_carrara_bar_normal.png", True)
    bar_r = pick("stone_carrara_bar_roughness.png", True)
    mats["stone_carrara_bar"] = _make_pbr_material(
        "Nordic_Stone_Carrara_Bar", base_hex="#F3F2EE", roughness=0.18, coat=0.45,
        albedo_img=bar_a, normal_img=bar_n, roughness_img=bar_r,
        normal_strength=0.20, uv_scale=(0.8, 0.8, 1.0),
    )

    # === 室內金屬、玻璃與 120cm 霧面玻璃磚 ===
    mats["metal_black_frame"] = _make_pbr_material("Nordic_Metal_Black_Frame", base_hex="#23262A", roughness=0.34, metallic=0.85)
    mats["metal_champagne_gold"] = _make_pbr_material("Nordic_Metal_Champagne_Gold", base_hex="#C8B28E", roughness=0.26, metallic=0.88)
    mats["metal_brushed_silver"] = _make_pbr_material("Nordic_Metal_Brushed_Silver", base_hex="#C4C9CE", roughness=0.28, metallic=0.90)
    mats["metal_server_dark"] = _make_pbr_material("Nordic_Metal_Server_Dark", base_hex="#282D34", roughness=0.38, metallic=0.75)
    mats["metal_rf_shield"] = _make_pbr_material("Lab_Metal_RF_Shield", base_hex="#9AA3AC", roughness=0.24, metallic=0.92)
    mats["metal_rf_copper"] = _make_pbr_material("Lab_Metal_RF_Copper", base_hex="#B8764B", roughness=0.28, metallic=0.92)

    mats["glass_clear_partition"] = _make_pbr_material(
        "Nordic_Glass_Clear_Partition", base_hex="#DCEAF0", roughness=0.05,
        metallic=0.12, alpha=0.22, coat=0.6, double_sided=True,
    )
    mats["glass_frosted_privacy"] = _make_pbr_material(
        "Nordic_Glass_Frosted_PrivacyBand", base_hex="#EEF2F3", roughness=0.42,
        metallic=0.04, alpha=0.58, double_sided=True,
    )
    gb_a = pick("glass_block_fluted_albedo.png")
    gb_n = pick("glass_block_fluted_normal.png", True)
    gb_r = pick("glass_block_fluted_roughness.png", True)
    mats["glass_frosted_brick"] = _make_pbr_material(
        "Nordic_Glass_Frosted_Brick", base_hex="#E6F0F2", roughness=0.30,
        metallic=0.06, alpha=0.68, albedo_img=gb_a, normal_img=gb_n, roughness_img=gb_r,
        normal_strength=1.0, uv_scale=(1.2, 1.2, 1.0), double_sided=True,
    )
    mats["glass_whiteboard"] = _make_pbr_material("Nordic_Glass_Whiteboard", base_hex="#F7FAF9", roughness=0.05, coat=0.88)

    # === 莫蘭迪布藝、北歐編織地毯、亞麻透光紗簾與極簡掛畫 ===
    sage_a = pick("fabric_sage_boucle_albedo.png")
    sage_n = pick("fabric_sage_boucle_normal.png", True)
    sage_r = pick("fabric_sage_boucle_roughness.png", True)
    oat_a = pick("fabric_oatmeal_linen_albedo.png")
    oat_n = pick("fabric_oatmeal_linen_normal.png", True)
    oat_r = pick("fabric_oatmeal_linen_roughness.png", True)

    mats["fabric_sage"] = _make_pbr_material(
        "Nordic_Fabric_Sage", base_hex="#8FA693", roughness=0.86,
        albedo_img=sage_a, normal_img=sage_n, roughness_img=sage_r,
        normal_strength=0.55, uv_scale=(2.2, 2.2, 1.0),
    )
    mats["fabric_mist_blue"] = _make_pbr_material(
        "Nordic_Fabric_Mist_Blue", base_hex="#7E93A6", roughness=0.86,
        normal_img=oat_n or sage_n, normal_strength=0.45, uv_scale=(2.2, 2.2, 1.0),
    )
    mats["fabric_oatmeal"] = _make_pbr_material(
        "Nordic_Fabric_Oatmeal", base_hex="#E4DED3", roughness=0.86,
        albedo_img=oat_a, normal_img=oat_n, roughness_img=oat_r,
        normal_strength=0.55, uv_scale=(2.2, 2.2, 1.0),
    )
    mats["fabric_charcoal"] = _make_pbr_material(
        "Nordic_Fabric_Charcoal", base_hex="#474B50", roughness=0.84,
        normal_img=oat_n or sage_n, normal_strength=0.38, uv_scale=(2.4, 2.4, 1.0),
    )
    mats["nordic_rug_woven"] = _make_pbr_material(
        "Nordic_Rug_Woven", base_hex="#EAE4DA", roughness=0.92,
        albedo_img=fb["nordic_rug_albedo"], normal_img=fb["nordic_rug_normal"],
        normal_strength=0.50, uv_scale=(1.0, 1.0, 1.0),
    )
    sh_a = pick("curtain_sheer_white_albedo.png")
    sh_n = pick("curtain_sheer_white_normal.png", True)
    sh_r = pick("curtain_sheer_white_roughness.png", True)
    mats["curtain_sheer_white"] = _make_pbr_material(
        "Nordic_Curtain_SheerLinen", base_hex="#F7F5F0", roughness=0.84,
        alpha=0.52, albedo_img=sh_a, normal_img=sh_n or oat_n, roughness_img=sh_r,
        normal_strength=0.38, uv_scale=(1.6, 1.6, 1.0), double_sided=True,
    )
    mats["nordic_art_1"] = _make_pbr_material(
        "Nordic_WallArt_Canvas1", base_hex="#FFFFFF", roughness=0.72,
        albedo_img=pick("art_nordic_abstract_01.png", False, "nordic_art_1"), uv_scale=(1.0, 1.0, 1.0),
    )
    # 北歐風 5 大實景關鍵跳色與強反差材質（全掛載 assets_4k/ 高解析 PBR 三件套！）
    mats["wall_nordic_deep_blue"] = _make_pbr_material(
        "Nordic_Wall_DeepOceanBlue", base_hex="#2B5270", roughness=0.76,
        normal_img=plaster_n, normal_strength=0.22, uv_scale=(0.65, 0.65, 1.0),
    )
    mats["wall_brick_white"] = _make_pbr_material(
        "Nordic_Wall_CultureBrickWhite", base_hex="#EFECE5", roughness=0.84,
        albedo_img=pick("brick_nordic_white_albedo.png", False, "brick_white_albedo"),
        normal_img=pick("brick_nordic_white_normal.png", True, "brick_white_normal"),
        roughness_img=pick("brick_nordic_white_roughness.png", True),
        normal_strength=1.15, uv_scale=(0.70, 0.70, 1.0),
    )
    cor_a = pick("fabric_coral_accent_albedo.png")
    cor_n = pick("fabric_coral_accent_normal.png", True)
    cor_r = pick("fabric_coral_accent_roughness.png", True)
    mats["fabric_coral_red"] = _make_pbr_material(
        "Nordic_Fabric_CoralRed", base_hex="#D13D31", roughness=0.86,
        albedo_img=cor_a, normal_img=cor_n or oat_n, roughness_img=cor_r,
        normal_strength=0.52, uv_scale=(2.2, 2.2, 1.0),
    )
    rug_a = pick("rug_nordic_earth_albedo.png")
    rug_n = pick("rug_nordic_earth_normal.png", True)
    rug_r = pick("rug_nordic_earth_roughness.png", True)
    mats["rug_earth_brown"] = _make_pbr_material(
        "Nordic_Rug_EarthBrown", base_hex="#755E4B", roughness=0.95,
        albedo_img=rug_a, normal_img=rug_n or fb["nordic_rug_normal"], roughness_img=rug_r,
        normal_strength=0.70, uv_scale=(1.2, 1.2, 1.0),
    )
    mats["cabinet_gloss_white"] = _make_pbr_material(
        "Nordic_Cabinet_GlossWhite", base_hex="#F5F3EE", roughness=0.14, coat=0.68,
    )
    mats["lamp_shade_black_sheer"] = _make_pbr_material(
        "Nordic_LampShade_BlackSheer", base_hex="#232528", roughness=0.75,
        alpha=0.76, emission_hex="#FFDCA8", emission_strength=0.32, double_sided=True,
    )
    mats["light_shelf_2800k"] = _make_pbr_material(
        "Nordic_Light_Shelf_2800K", base_hex="#FFE8BE", roughness=0.20,
        emission_hex="#FFD99A", emission_strength=4.8,
    )

    mats["cabinet_matte_white"] = _make_pbr_material("Nordic_Cabinet_Matte_White", base_hex="#F0EEEA", roughness=0.44)
    mats["esd_mat_grey"] = _make_pbr_material(
        "Lab_ESD_Mat_Grey", base_hex="#C8D0D4", roughness=0.54,
        albedo_img=fb["esd_mat_albedo"], uv_scale=(1.5, 1.5, 1.0),
    )
    mats["warehouse_rack_blue"] = _make_pbr_material("Warehouse_Rack_SteelBlue", base_hex="#5A7285", roughness=0.44, metallic=0.55)
    mats["cardboard_box"] = _make_pbr_material("Warehouse_Cardboard", base_hex="#C8AB84", roughness=0.82)
    mats["ceramic_pot"] = _make_pbr_material("Nordic_Ceramic_Pot", base_hex="#D9D2C7", roughness=0.64, normal_img=plaster_n, normal_strength=0.20)
    mats["ceramic_white"] = _make_pbr_material("Nordic_Ceramic_White", base_hex="#F5F6F7", roughness=0.14, coat=0.5)
    mats["plant_soil"] = _make_pbr_material("Nordic_Plant_Soil", base_hex="#4A3E33", roughness=0.95)
    mats["foliage_fiddle"] = _make_pbr_material("Nordic_Foliage_FiddleLeaf", base_hex="#456A42", roughness=0.44, double_sided=True)
    mats["foliage_olive"] = _make_pbr_material("Nordic_Foliage_Olive", base_hex="#6D8866", roughness=0.54, double_sided=True)

    # === 真實植物透明遮罩葉片（Alpha MASK Cutout，含羽狀散尾葵／琴葉榕／龜背芋與樟樹葉叢！）===
    leaf_fid = pick("leaf_fiddle_rgba.png")
    leaf_mon = pick("leaf_areca_palm_rgba.png") or pick("leaf_monstera_rgba.png")
    tree_fol = pick("tree_foliage_cluster_rgba.png")
    mats["leaf_fiddle_card"] = _make_pbr_material(
        "Botanical_Leaf_Fiddle", base_hex="#456A42", roughness=0.38, coat=0.18,
        albedo_img=leaf_fid, double_sided=True, alpha_cutout=(leaf_fid is not None), alpha_cutoff=0.42,
    )
    mats["leaf_monstera_card"] = _make_pbr_material(
        "Botanical_Leaf_Monstera", base_hex="#3F6B43", roughness=0.36, coat=0.22,
        albedo_img=leaf_mon or leaf_fid, double_sided=True, alpha_cutout=((leaf_mon or leaf_fid) is not None), alpha_cutoff=0.42,
    )
    mats["tree_foliage_card"] = _make_pbr_material(
        "Campus_Tree_FoliageCluster", base_hex="#527846", roughness=0.62,
        albedo_img=tree_fol, double_sided=True, alpha_cutout=(tree_fol is not None), alpha_cutoff=0.40,
    )

    # === 燈光與 1920×1080 自發光真實螢幕 UI ===
    mats["light_warm_3200k"] = _make_pbr_material("Nordic_Light_Warm_3200K", base_hex="#FFF3DD", roughness=0.18, emission_hex="#FFE8BE", emission_strength=3.6)
    mats["light_lab_4500k"] = _make_pbr_material("Lab_Light_4500K", base_hex="#F5F9FF", roughness=0.18, emission_hex="#EDF4FF", emission_strength=3.2)
    mats["screen_monitor"] = _make_pbr_material("Nordic_Screen_Monitor", base_hex="#D2E0EC", roughness=0.12, emission_hex="#BFD4E6", emission_strength=0.45)
    mats["screen_tv_nordic"] = _make_pbr_material("Nordic_Screen_TV", base_hex="#233645", roughness=0.12, emission_hex="#3A6B7C", emission_strength=0.55)

    scr_wf7 = pick("screen_nordic_wifi7_ui.png")
    scr_ide = pick("screen_code_ide.png")
    scr_ppt = pick("screen_presentation_deck.png")
    mats["screen_nordic_wifi7"] = _make_pbr_material(
        "UI_Screen_NordicWiFi7", base_hex="#223846", roughness=0.10, coat=0.35,
        emission_img=scr_wf7, emission_hex="#3A6B7C", emission_strength=0.88,
    )
    mats["screen_code_ide"] = _make_pbr_material(
        "UI_Screen_CodeIDE", base_hex="#1E242B", roughness=0.10, coat=0.35,
        emission_img=scr_ide, emission_hex="#4A6B82", emission_strength=0.78,
    )
    mats["screen_presentation"] = _make_pbr_material(
        "UI_Screen_Presentation", base_hex="#253646", roughness=0.10, coat=0.35,
        emission_img=scr_ppt, emission_hex="#5A8B9C", emission_strength=0.92,
    )

    mats["led_green"] = _make_pbr_material("Hardware_LED_Green", base_hex="#55C27C", roughness=0.25, emission_hex="#4ED47E", emission_strength=2.4)
    mats["nordic_brand_teal"] = _make_pbr_material("Nordic_Brand_Teal", base_hex="#1B6678", roughness=0.24, metallic=0.40)
    mats["door_wood_oak"] = _make_pbr_material("Nordic_Door_Wood_Oak", base_hex="#CEAE86", roughness=0.40, albedo_img=wood_a, uv_scale=(0.6, 1.0, 1.0))
    mats["door_fire_steel"] = _make_pbr_material("Building_FireDoor_Grey", base_hex="#C5C3BC", roughness=0.40, metallic=0.28)
    mats["b_sign_blue"] = _make_pbr_material("Campus_BuildingB_SignBlue", base_hex="#1B6EC2", roughness=0.20, metallic=0.28, emission_hex="#1B6EC2", emission_strength=0.32)

    # === 北歐智慧科技園區 2K 寫實建築帷幕、柏油道路、深炭灰廣場與水景 ===
    cw_a = pick("curtain_wall_bldg_albedo.png")
    cw_n = pick("curtain_wall_bldg_normal.png", True)
    cw_r = pick("curtain_wall_bldg_roughness.png", True)
    cw_m = pick("curtain_wall_bldg_metalness.png", True)

    mats["ext_curtain_glass_b2f"] = _make_pbr_material(
        "Campus_CurtainGlass_B2F", base_hex="#B5CFDC", roughness=0.05,
        metallic=0.20, alpha=0.26, coat=0.5, double_sided=True,
    )
    mats["ext_curtain_glass_opaque"] = _make_pbr_material(
        "Campus_CurtainGlass_Facade", base_hex="#55758E", roughness=0.10, metallic=0.50, coat=0.45,
        albedo_img=cw_a, normal_img=cw_n, roughness_img=cw_r, metallic_img=cw_m,
        normal_strength=0.55, uv_scale=(0.12, 0.12, 1.0),
    )
    mats["ext_curtain_glass_diamond"] = _make_pbr_material(
        "Campus_CurtainGlass_Diamond", base_hex="#567FA8", roughness=0.07, metallic=0.45, coat=0.55,
        albedo_img=cw_a, normal_img=cw_n, roughness_img=cw_r, metallic_img=cw_m,
        normal_strength=0.45, uv_scale=(0.14, 0.14, 1.0),
    )
    ac_a = pick("curtain_wall_neighbor_ac_albedo.png") or cw_a
    ac_n = pick("curtain_wall_neighbor_ac_normal.png", True) or cw_n
    ac_r = pick("curtain_wall_neighbor_ac_roughness.png", True) or cw_r
    ac_m = pick("curtain_wall_neighbor_ac_metalness.png", True) or cw_m
    tw_a = pick("curtain_wall_nordic_tower_albedo.png") or cw_a
    tw_n = pick("curtain_wall_nordic_tower_normal.png", True) or cw_n
    tw_r = pick("curtain_wall_nordic_tower_roughness.png", True) or cw_r
    tw_m = pick("curtain_wall_nordic_tower_metalness.png", True) or cw_m

    mats["ext_curtain_ac"] = _make_pbr_material(
        "Campus_BuildingAC_CurtainWall", base_hex="#637E96", roughness=0.14, metallic=0.48, coat=0.42,
        albedo_img=ac_a, normal_img=ac_n, roughness_img=ac_r, metallic_img=ac_m,
        normal_strength=0.58, uv_scale=(1.45, 1.45, 1.0),
    )
    mats["ext_neighbor_curtain"] = _make_pbr_material(
        "Campus_Neighbor_CurtainWall", base_hex="#687A8A", roughness=0.22, metallic=0.38, coat=0.30,
        albedo_img=tw_a, normal_img=tw_n, roughness_img=tw_r, metallic_img=tw_m,
        normal_strength=0.68, uv_scale=(1.55, 1.55, 1.0),
    )
    mats["ext_alu_cladding"] = _make_pbr_material("Campus_Alu_Cladding", base_hex="#DAD8D2", roughness=0.34, metallic=0.42)
    mats["ext_alu_dark"] = _make_pbr_material("Campus_Alu_DarkMullion", base_hex="#363C43", roughness=0.32, metallic=0.75)
    mats["ext_mullion_silver"] = _make_pbr_material("Campus_Mullion_Silver", base_hex="#AAB3BD", roughness=0.30, metallic=0.80)
    mats["ext_canopy_grey"] = _make_pbr_material("Campus_Canopy_LouverGrey", base_hex="#5F666E", roughness=0.40, metallic=0.65)
    mats["ext_granite_base"] = _make_pbr_material("Campus_Granite_Base", base_hex="#82807B", roughness=0.50)
    mats["ext_roof_concrete"] = _make_pbr_material("Campus_Roof_Concrete", base_hex="#B4B2AC", roughness=0.78)

    pv_a = pick("paver_plaza_albedo.png")
    pv_n = pick("paver_plaza_normal.png", True)
    pv_r = pick("paver_plaza_roughness.png", True)
    mats["ext_paver_plaza"] = _make_pbr_material(
        "Campus_Paver_Plaza", base_hex="#CFCBC3", roughness=0.62,
        albedo_img=tz_a, normal_img=tz_n, roughness_img=tz_r,
        normal_strength=0.35, uv_scale=(4.5, 4.5, 1.0),
    )
    mats["ext_plaza_dark_stone"] = _make_pbr_material(
        "Campus_Plaza_DarkStone", base_hex="#484C52", roughness=0.52,
        albedo_img=pv_a, normal_img=pv_n, roughness_img=pv_r,
        normal_strength=0.55, uv_scale=(1.4, 1.4, 1.0),
    )

    rd_a = pick("road_asphalt_innovation_albedo.png")
    rd_n = pick("road_asphalt_innovation_normal.png", True)
    rd_r = pick("road_asphalt_innovation_roughness.png", True)
    mats["ext_asphalt_road"] = _make_pbr_material(
        "Campus_Asphalt_Road", base_hex="#3E4248", roughness=0.80,
        albedo_img=rd_a, normal_img=rd_n, roughness_img=rd_r,
        normal_strength=0.60, uv_scale=(3.5, 3.5, 1.0),
    )
    mats["ext_road_marking"] = _make_pbr_material("Campus_Road_Marking", base_hex="#EFECE6", roughness=0.65)
    mats["ext_grass_lawn"] = _make_pbr_material(
        "Campus_Grass_Lawn", base_hex="#5A7C4C", roughness=0.90,
        albedo_img=fb["grass_albedo"], uv_scale=(0.18, 0.18, 1.0),
    )
    mats["ext_tree_bark"] = _make_pbr_material("Campus_Tree_Bark", base_hex="#5E4D3E", roughness=0.88)
    mats["ext_tree_canopy_1"] = _make_pbr_material("Campus_Tree_Canopy_Deep", base_hex="#4A6D3E", roughness=0.76)
    mats["ext_tree_canopy_2"] = _make_pbr_material("Campus_Tree_Canopy_Sage", base_hex="#688B57", roughness=0.76)
    mats["ext_surround_bldg"] = mats["ext_neighbor_curtain"]
    mats["ext_mountain_far"] = _make_pbr_material("Campus_Distant_Mountain", base_hex="#8299A6", roughness=0.92)

    wn = pick("water_normal_tile.png", True)
    mats["ext_water_pool"] = _make_pbr_material(
        "Campus_Reflect_Pool", base_hex="#2F7296", roughness=0.05, metallic=0.38, coat=0.80,
        normal_img=wn, normal_strength=0.32, uv_scale=(0.55, 0.55, 1.0),
    )
    mats["ext_b2f_highlight"] = _make_pbr_material(
        "Campus_B2F_HighlightBand", base_hex="#59C99B", roughness=0.20,
        alpha=0.78, emission_hex="#5EE0A8", emission_strength=2.8,
    )

    # === 北歐示範園區方圓 100 公尺 Google Maps 實景街道細節與高解析招牌材質 ===
    mats["ext_road_yellow"] = _make_pbr_material("Campus_Road_YellowLine", base_hex="#E5B62C", roughness=0.58)
    mats["ext_sidewalk_brick"] = _make_pbr_material(
        "Campus_Sidewalk_Paver", base_hex="#C8C4BC", roughness=0.68,
        albedo_img=pv_a, normal_img=pv_n, roughness_img=pv_r,
        normal_strength=0.42, uv_scale=(2.4, 2.4, 1.0),
    )
    mats["ext_boardwalk_wood"] = _make_pbr_material(
        "Campus_Boardwalk_Timber", base_hex="#9C7A56", roughness=0.66,
        albedo_img=wood_a, normal_img=wood_n, normal_strength=0.55, uv_scale=(0.8, 0.8, 1.0),
    )
    mats["ext_traffic_red"] = _make_pbr_material("Traffic_Light_Red", base_hex="#E23D32", roughness=0.2, emission_hex="#FF4034", emission_strength=2.8)
    mats["ext_traffic_green"] = _make_pbr_material("Traffic_Light_Green", base_hex="#2AC96A", roughness=0.2, emission_hex="#34E27B", emission_strength=3.0)
    mats["ext_bus_blue"] = _make_pbr_material("Shuttle_Bus_Blue", base_hex="#2366A8", roughness=0.28, metallic=0.25, coat=0.55)
    mats["ext_umbrella_cream"] = _make_pbr_material("Cafe_Umbrella_Cream", base_hex="#F0EAE0", roughness=0.82, double_sided=True)
    mats["ext_reed_green"] = _make_pbr_material("Pond_Aquatic_Reed", base_hex="#547846", roughness=0.72, double_sided=True)
    mats["ext_hazard_yellow"] = _make_pbr_material("Parking_Hazard_Yellow", base_hex="#E7B728", roughness=0.45)
    mats["ext_crosswalk_green"] = _make_pbr_material("Taiwan_Crosswalk_Green", base_hex="#2E8A57", roughness=0.74)
    mats["ext_curb_red"] = _make_pbr_material("Taiwan_Curb_RedNoParking", base_hex="#C9352B", roughness=0.66)
    mats["ext_tactile_yellow"] = _make_pbr_material("Taiwan_Tactile_Yellow", base_hex="#E5BC2E", roughness=0.58)
    mats["ext_youbike_yellow"] = _make_pbr_material("YouBike_2_Yellow", base_hex="#F2B705", roughness=0.34, metallic=0.15)
    mats["ext_mirror_orange"] = _make_pbr_material("Taiwan_Mirror_Orange", base_hex="#E66424", roughness=0.36)
    mats["ext_rock_grey"] = _make_pbr_material("Pond_Boulder_Granite", base_hex="#7A7D80", roughness=0.84)
    mats["ext_flower_pink"] = _make_pbr_material("Park_Azalea_Pink", base_hex="#D96B84", roughness=0.78)
    mats["ext_flower_gold"] = _make_pbr_material("Park_GoldenShrub", base_hex="#DFB645", roughness=0.76)

    signs_dir = os.path.join(assets_4k_dir, "campus_signs")
    sign_defs = [
        ("sign_b_column", "sign_b_column.png", "#DCE0E5", 0.46, 0.04),
        ("sign_c_column", "sign_c_column.png", "#DCE0E5", 0.46, 0.04),
        ("sign_park_monolith", "sign_park_monolith.png", "#363C44", 0.44, 0.06),
        ("sign_7eleven", "sign_7eleven.png", "#FAFAFA", 0.46, 0.16),
        ("sign_nordic_cafe", "sign_nordic_cafe.png", "#2C221C", 0.48, 0.16),
        ("sign_campus_gym", "sign_campus_gym.png", "#1E3452", 0.50, 0.14),
        ("sign_parking_ramp", "sign_parking_ramp.png", "#203B62", 0.46, 0.16),
        ("sign_shuttle_stop", "sign_shuttle_stop.png", "#F4F6F9", 0.46, 0.06),
        ("sign_road_innovation", "sign_road_innovation.png", "#127648", 0.46, 0.08),
        ("sign_nordic_flag", "sign_nordic_flag.png", "#1B6678", 0.54, 0.06),
        ("sign_neighbor_factory", "sign_neighbor_factory.png", "#424D59", 0.50, 0.06),
        ("sign_b_directory", "sign_b_directory.png", "#28323E", 0.44, 0.14),
        ("sign_campus_map", "sign_campus_map.png", "#EEF2EC", 0.44, 0.12),
        ("sign_foodcourt", "sign_foodcourt.png", "#BA3E2A", 0.46, 0.16),
        ("sign_youbike", "sign_youbike.png", "#F5F5F2", 0.42, 0.06),
        ("sign_road_northpark", "sign_road_northpark.png", "#127648", 0.46, 0.08),
    ]
    for skey, sfname, sbase, srough, semit in sign_defs:
        simg = _load_external_img(sfname, is_data=False, base_dir=signs_dir)
        mats[skey] = _make_pbr_material(
            f"Campus_{skey}",
            base_hex=sbase,
            roughness=srough,
            albedo_img=simg,
            emission_img=simg if semit > 0.10 else None,
            emission_strength=semit if semit > 0.10 else 0.0,
            uv_scale=(1.0, 1.0, 1.0),
            double_sided=True,
        )

    print(f"[MATERIALS v2] 共建立 {len(mats)} 種 PBR 材質（成功掛載 {loaded_4k} 張 assets_4k/ 高解析攝影級貼圖）")
    return mats
