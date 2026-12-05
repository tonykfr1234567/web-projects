# -*- coding: utf-8 -*-
"""
v6.2 北歐自然木頭風（Scandinavian Natural White Oak × Warm Oatmeal Clay）高解析無縫 PBR 貼圖合成器
- 徹底去除舊版粗黑線條與醫院死白，打造溫潤、一致、極具天然肌理的三套北歐建築材質：
  1. tex_v62_natural_oak_floor_*  (2048x2048 Albedo + 1024x1024 Normal/Roughness)：
     全公司單一統一「北歐自然白橡寬板原木地坪」（超微細自然導角縫、柔和年輪山紋與導管細絲、零粗黑線）
  2. tex_v62_oak_wallpanel_*     (2048x2048 Albedo + 1024x1024 Normal/Roughness)：
     全層結構柱＋105cm 原木護牆板與踢腳線「北歐天然直紋白橡飾面板」（細膩柔和建築企口線、溫潤直木紋）
  3. tex_v62_warm_clay_wall_*    (1024x1024 Albedo + 512x512 Normal/Roughness)：
     全層上半牆與門楣「北歐暖燕麥亞麻礦物泥牆」（溫潤砂燕麥大地色、有機手工抹泥微雲霧肌理，徹底告別慘白）
"""

import math
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont

TEX_DIR = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\blender\textures"
PREVIEW_OUT = r"%USERPROFILE%\.gemini\antigravity\brain\<SESSION_ID>\v62_textures_preview.png"


def hex_rgb(h: str) -> np.ndarray:
    h = h.lstrip("#")
    return np.array([int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)], dtype=np.float32) / 255.0


def tileable_noise_2d(h: int, w: int, fy: int, fx: int, seed: int) -> np.ndarray:
    rng = np.random.default_rng(seed)
    grid = rng.random((fy, fx), dtype=np.float32)
    cy = np.linspace(0.0, float(fy), h, endpoint=False, dtype=np.float32)
    cx = np.linspace(0.0, float(fx), w, endpoint=False, dtype=np.float32)
    iy = np.floor(cy).astype(np.int32)
    ix = np.floor(cx).astype(np.int32)
    ty = cy - iy
    tx = cx - ix
    uy = ty * ty * (3.0 - 2.0 * ty)
    ux = tx * tx * (3.0 - 2.0 * tx)
    iy0, iy1 = iy % fy, (iy + 1) % fy
    ix0, ix1 = ix % fx, (ix + 1) % fx
    g00 = grid[np.ix_(iy0, ix0)]
    g10 = grid[np.ix_(iy1, ix0)]
    g01 = grid[np.ix_(iy0, ix1)]
    g11 = grid[np.ix_(iy1, ix1)]
    return (g00 * (1.0 - ux[None, :]) + g01 * ux[None, :]) * (1.0 - uy[:, None]) + (
        g10 * (1.0 - ux[None, :]) + g11 * ux[None, :]
    ) * uy[:, None]


def fbm_aniso(h: int, w: int, fy0: int, fx0: int, octaves: int, seed: int) -> np.ndarray:
    acc = np.zeros((h, w), dtype=np.float32)
    amp, tot = 1.0, 0.0
    fy, fx = fy0, fx0
    for i in range(octaves):
        acc += amp * tileable_noise_2d(h, w, min(fy, h), min(fx, w), seed + i * 37)
        tot += amp
        amp *= 0.52
        fy *= 2
        fx *= 2
    return np.clip(acc / max(tot, 1e-6), 0.0, 1.0)


def height_to_normal_u8(height: np.ndarray, strength: float = 1.6) -> np.ndarray:
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    dz = np.ones_like(height, dtype=np.float32)
    inv = 1.0 / np.sqrt(dx * dx + dy * dy + dz * dz + 1e-8)
    rgb = np.empty((height.shape[0], height.shape[1], 3), dtype=np.uint8)
    rgb[..., 0] = np.clip((-dx * inv * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    rgb[..., 1] = np.clip((-dy * inv * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    rgb[..., 2] = np.clip((dz * inv * 0.5 + 0.5) * 255.0, 0, 255).astype(np.uint8)
    return rgb


def save_rgb(path: str, arr_f01: np.ndarray, fmt: str = "JPEG", quality: int = 93):
    u8 = np.clip(arr_f01 * 255.0, 0, 255).astype(np.uint8)
    im = Image.fromarray(u8, mode="RGB")
    if fmt == "JPEG":
        im.save(path, format="JPEG", quality=quality, subsampling=0)
    else:
        im.save(path, format="PNG", optimize=True)
    return im


def build_natural_oak_floor():
    """2048x2048 北歐自然白橡寬板原木地坪（沿東西走廊 X 軸橫向鋪陳 12 條寬板、柔和無黑框微導角、有機木紋與細緻導管）"""
    S = 2048
    n_planks = 12  # 每張貼圖 12 條寬板（配合 UV 縮放後每板約 23cm 寬，沿建築 104m 東西主軸自然延伸！）
    rng = np.random.default_rng(6201)

    # 交換軸向使寬板沿 U(X) 東西走廊長軸延伸，法線圖直接由真實橫板高度場計算零失真！
    xx_long, yy_across = np.mgrid[0:S, 0:S].astype(np.float32) / float(S)
    # xx_long = row/Y -> 寬板分條軸；yy_across = col/X -> 木板長度延伸軸
    yy = yy_across   # 沿木板長向（X）
    xx = xx_long     # 跨木板寬向（Y）

    warp_lo = fbm_aniso(S, S, 10, 3, 4, seed=6211)
    warp_hi = fbm_aniso(S, S, 28, 8, 3, seed=6217)
    pores = fbm_aniso(S, S, 240, 24, 3, seed=6223)   # 沿木板長向（X 軸）拉伸的橡木導管細紋
    rays = fbm_aniso(S, S, 18, 64, 2, seed=6229)     # 橡木特有溫潤髓線微光

    plank_x = xx * n_planks
    col_idx = np.floor(plank_x).astype(np.int32) % n_planks
    u_in_plank = plank_x - np.floor(plank_x)  # 0..1 within plank width

    # 每條寬板有錯開的自然長板接頭（每條長 1.0 或 0.5 隨機交錯，確保水平垂直皆 100% 無縫！）
    end_offsets = rng.uniform(0.08, 0.92, size=n_planks).astype(np.float32)
    y_shifted = (yy + end_offsets[col_idx]) % 1.0
    row_sub = np.floor(y_shifted * 2.0).astype(np.int32)  # 每板 2 段長木板錯開
    v_in_board = (y_shifted * 2.0) % 1.0

    board_id = col_idx * 2 + row_sub
    n_boards = n_planks * 2

    # 每塊實木板擁有極柔和、高度一致的北歐天然白橡色溫微差（僅 ±4.2%，絕不花雜拼接！）
    board_luma = rng.uniform(-0.042, 0.042, size=n_boards).astype(np.float32)
    board_warm = rng.uniform(-0.014, 0.014, size=n_boards).astype(np.float32)
    board_phase = rng.uniform(0.0, 2.0 * math.pi, size=n_boards).astype(np.float32)
    board_freq = rng.uniform(4.2, 7.8, size=n_boards).astype(np.float32)
    board_shift_x = rng.uniform(-0.35, 0.35, size=n_boards).astype(np.float32)

    # 自然橡木年輪山紋（Cathedral / Quarter-sawn 混合流線，柔和自然絕不誇張）
    px_loc = (u_in_plank - 0.5 + board_shift_x[board_id]) * board_freq[board_id]
    # 沿長向以 2*pi 週期輕微曲線流動，保證 Y=0 與 Y=1 邊界完全無縫平鋪
    flow_y = 0.55 * np.sin(yy * 2.0 * math.pi + board_phase[board_id]) + 0.25 * np.cos(yy * 4.0 * math.pi + board_phase[board_id] * 1.7)
    ring_coord = px_loc + flow_y * 1.15 + (warp_lo - 0.5) * 3.4 + (warp_hi - 0.5) * 0.85
    rings = 0.5 + 0.5 * np.sin(ring_coord * math.pi * 2.2)
    # 柔化木紋對比，保留細膩早材／晚材層次
    rings = np.power(np.clip(rings, 0.0, 1.0), 0.72)

    # 偶發極少量柔和天然小木節（僅 4 處極溫潤自然小節，融進年輪色調不突兀）
    knot_mask = np.zeros((S, S), dtype=np.float32)
    for k in range(4):
        kc = (k * 3 + 1) % n_planks
        ku = 0.28 + 0.44 * rng.random()
        kv = 0.22 + 0.56 * rng.random()
        dx_k = (u_in_plank - ku) * 1.0
        dy_k = (v_in_board - kv) * 3.8
        dist_k = np.sqrt(dx_k * dx_k + dy_k * dy_k)
        is_c = (col_idx == kc) & (row_sub == (k % 2))
        km = np.exp(-((dist_k / 0.11) ** 2)) * is_c.astype(np.float32)
        knot_mask = np.maximum(knot_mask, km)

    # 正宗北歐自然白橡暖木色譜（#CEB18A 早材淺白橡 ↔ #B59369 晚材蜂蜜橡木）
    c_light = hex_rgb("#D2B691")
    c_mid = hex_rgb("#C4A57D")
    c_dark = hex_rgb("#AE8B62")
    c_knot = hex_rgb("#8F6E48")

    # 組合年輪 + 導管細絲 + 髓線微光
    grain_mix = np.clip(rings * 0.62 + pores * 0.28 + warp_lo * 0.10, 0.0, 1.0)
    base = c_dark[None, None, :] * (1.0 - grain_mix[..., None]) + c_light[None, None, :] * grain_mix[..., None]
    # 混入中調讓整體更沉穩溫潤
    base = base * 0.78 + c_mid[None, None, :] * 0.22
    # 橡木溫潤細微髓線亮澤
    base += (rays[..., None] - 0.5) * 0.025
    # 每板極柔和天然微差
    base += board_luma[board_id][..., None]
    base[..., 0] += board_warm[board_id]
    base[..., 2] -= board_warm[board_id] * 0.7
    # 柔和融入天然小木節
    base = base * (1.0 - 0.42 * knot_mask[..., None]) + c_knot[None, None, :] * (0.42 * knot_mask[..., None])

    # 超細微自然實木微導角縫（絕非黑線！僅 0.012 板寬柔和深橡陰影，遠看一體無縫、近看高級實木！）
    edge_x = np.minimum(u_in_plank, 1.0 - u_in_plank)
    edge_y = np.minimum(v_in_board, 1.0 - v_in_board)
    seam_x = np.clip(1.0 - edge_x / 0.016, 0.0, 1.0) ** 2.2
    seam_y = np.clip(1.0 - edge_y / 0.0055, 0.0, 1.0) ** 2.2
    seam = np.maximum(seam_x, seam_y * 0.72)

    seam_col = hex_rgb("#967652")
    albedo = base * (1.0 - 0.34 * seam[..., None]) + seam_col[None, None, :] * (0.34 * seam[..., None])
    albedo = np.clip(albedo, 0.0, 1.0)

    # 高度圖 → 法線貼圖（1024x1024）與天然柔霧木油粗糙度（0.50 ~ 0.64）
    h_full = (0.55 * pores + 0.30 * rings + 0.15 * warp_hi) * (1.0 - 0.45 * seam) - 0.35 * seam
    h_half = h_full[::2, ::2]
    norm_u8 = height_to_normal_u8(h_half, strength=1.55)

    rough = np.clip(0.52 + 0.09 * (1.0 - grain_mix[::2, ::2]) + 0.12 * seam[::2, ::2], 0.48, 0.72)
    rough_rgb = np.stack([rough, rough, rough], axis=-1)

    os.makedirs(TEX_DIR, exist_ok=True)
    im_a = save_rgb(os.path.join(TEX_DIR, "tex_v62_natural_oak_floor_albedo.jpg"), albedo, "JPEG", 94)
    Image.fromarray(norm_u8, mode="RGB").save(os.path.join(TEX_DIR, "tex_v62_natural_oak_floor_normal.png"), format="PNG", optimize=True)
    save_rgb(os.path.join(TEX_DIR, "tex_v62_natural_oak_floor_roughness.png"), rough_rgb, "PNG")
    return im_a


def build_oak_wallpanel():
    """2048x2048 北歐天然直紋白橡護牆板／包柱飾面板（溫潤清雅直木紋＋極細建築V型企口槽，絕無黑條紋！）"""
    S = 2048
    n_panels = 10  # 每張貼圖 10 片直紋建築實木企口護牆板
    rng = np.random.default_rng(6251)

    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32) / float(S)
    warp_lo = fbm_aniso(S, S, 2, 12, 4, seed=6257)
    pores = fbm_aniso(S, S, 16, 260, 3, seed=6263)
    silk = fbm_aniso(S, S, 48, 22, 2, seed=6269)

    px = xx * n_panels
    p_idx = np.floor(px).astype(np.int32) % n_panels
    u = px - np.floor(px)

    # 較清雅均勻的直紋白橡木（Quarter-sawn Straight Grain，專用於護牆板與結構柱包覆）
    p_luma = rng.uniform(-0.028, 0.028, size=n_panels).astype(np.float32)
    p_phase = rng.uniform(0.0, 2.0 * math.pi, size=n_panels).astype(np.float32)
    p_freq = rng.uniform(5.5, 8.5, size=n_panels).astype(np.float32)

    straight_ring = 0.5 + 0.5 * np.sin(
        (u * p_freq[p_idx] + 0.25 * np.sin(yy * 2.0 * math.pi + p_phase[p_idx]) + (warp_lo - 0.5) * 1.65) * math.pi * 2.0
    )
    straight_ring = np.power(np.clip(straight_ring, 0.0, 1.0), 0.78)

    # 比地板略清雅明亮半階的北歐直紋原木（#D6BD9A ↔ #BD9E77），與地板形成優雅天然木質層次！
    c_hi = hex_rgb("#D9C2A1")
    c_mid = hex_rgb("#CCAFA0") * 0.0 + hex_rgb("#CCB08A")
    c_lo = hex_rgb("#B99A73")

    gmix = np.clip(straight_ring * 0.55 + pores * 0.33 + warp_lo * 0.12, 0.0, 1.0)
    base = c_lo[None, None, :] * (1.0 - gmix[..., None]) + c_hi[None, None, :] * gmix[..., None]
    base = base * 0.80 + c_mid[None, None, :] * 0.20
    base += p_luma[p_idx][..., None] + (silk[..., None] - 0.5) * 0.018

    # 柔和建築企口淺槽（僅 2.2% 寬度的溫潤暗橡溝槽，增添直向建築韻律與立體陰影，絕不刺眼！）
    edge = np.minimum(u, 1.0 - u)
    groove = np.clip(1.0 - edge / 0.022, 0.0, 1.0) ** 2.0
    groove_col = hex_rgb("#967855")
    albedo = base * (1.0 - 0.44 * groove[..., None]) + groove_col[None, None, :] * (0.44 * groove[..., None])
    albedo = np.clip(albedo, 0.0, 1.0)

    h_full = (0.50 * pores + 0.35 * straight_ring + 0.15 * warp_lo) * (1.0 - 0.4 * groove) - 0.55 * groove
    norm_u8 = height_to_normal_u8(h_full[::2, ::2], strength=1.85)
    rough = np.clip(0.56 + 0.08 * (1.0 - gmix[::2, ::2]) + 0.15 * groove[::2, ::2], 0.52, 0.76)
    rough_rgb = np.stack([rough, rough, rough], axis=-1)

    im_a = save_rgb(os.path.join(TEX_DIR, "tex_v62_oak_wallpanel_albedo.jpg"), albedo, "JPEG", 94)
    Image.fromarray(norm_u8, mode="RGB").save(os.path.join(TEX_DIR, "tex_v62_oak_wallpanel_normal.png"), format="PNG", optimize=True)
    save_rgb(os.path.join(TEX_DIR, "tex_v62_oak_wallpanel_roughness.png"), rough_rgb, "PNG")
    return im_a


def build_warm_clay_wall():
    """1024x1024 北歐天然暖燕麥亞麻礦物泥牆（徹底消除慘白，與原木護牆板和橡木地板絕配！）"""
    S = 1024
    fb_macro = fbm_aniso(S, S, 4, 4, 5, seed=6281)
    fb_mid = fbm_aniso(S, S, 12, 12, 4, seed=6287)
    fb_fine = fbm_aniso(S, S, 44, 44, 3, seed=6293)
    # 細微天然礦物灰泥抹刀微霧感
    cloud = np.clip(fb_macro * 0.54 + fb_mid * 0.31 + fb_fine * 0.15, 0.0, 1.0)

    # 溫潤天然北歐燕麥砂灰泥（#E1D5C1 ↔ #CEBFA7，溫暖自然、絕不死白、久看不累！）
    c_hi = hex_rgb("#E1D5C1")
    c_lo = hex_rgb("#CEBFA7")
    albedo = c_lo[None, None, :] * (1.0 - cloud[..., None]) + c_hi[None, None, :] * cloud[..., None]
    albedo = np.clip(albedo, 0.0, 1.0)

    h_half = (fb_mid * 0.45 + fb_fine * 0.55)[::2, ::2]
    norm_u8 = height_to_normal_u8(h_half, strength=0.85)
    rough = np.clip(0.82 + 0.08 * (1.0 - cloud[::2, ::2]), 0.78, 0.92)
    rough_rgb = np.stack([rough, rough, rough], axis=-1)

    im_a = save_rgb(os.path.join(TEX_DIR, "tex_v62_warm_clay_wall_albedo.jpg"), albedo, "JPEG", 93)
    Image.fromarray(norm_u8, mode="RGB").save(os.path.join(TEX_DIR, "tex_v62_warm_clay_wall_normal.png"), format="PNG", optimize=True)
    save_rgb(os.path.join(TEX_DIR, "tex_v62_warm_clay_wall_roughness.png"), rough_rgb, "PNG")
    return im_a


def main():
    im_floor = build_natural_oak_floor()
    im_panel = build_oak_wallpanel()
    im_clay = build_warm_clay_wall()

    # 產出三聯視覺對比預覽卡供目視審核
    tile = 640
    canvas = Image.new("RGB", (tile * 3 + 40, tile + 70), (28, 25, 22))
    draw = ImageDraw.Draw(canvas)
    font = None
    for fp in (r"C:\Windows\Fonts\msjhbd.ttc", r"C:\Windows\Fonts\msjh.ttc"):
        if os.path.exists(fp):
            font = ImageFont.truetype(fp, 24)
            break

    items = [
        ("1. 全公司統一：北歐自然白橡寬板地坪", im_floor),
        ("2. 結構柱＋半牆護板：直紋白橡木飾面", im_panel),
        ("3. 全層上半牆：北歐暖燕麥礦物泥牆", im_clay),
    ]
    for i, (label, im) in enumerate(items):
        x0 = 10 + i * (tile + 10)
        canvas.paste(im.resize((tile, tile), Image.Resampling.LANCZOS), (x0, 56))
        draw.text((x0 + 8, 14), label, fill=(245, 238, 226), font=font)

    canvas.save(PREVIEW_OUT, quality=94)
    print(f"[v6.2 TEX OK] Saved 3 PBR texture sets + preview -> {PREVIEW_OUT}")


if __name__ == "__main__":
    main()
