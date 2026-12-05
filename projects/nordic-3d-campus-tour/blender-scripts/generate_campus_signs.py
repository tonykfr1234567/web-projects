# -*- coding: utf-8 -*-
"""
產生北歐智慧科技園區 B 棟周遭方圓 100 公尺 Google Maps 實景招牌與道路指標貼圖
輸出至 assets_4k/campus_signs/*.png，供 Blender 4.2 貼附並以 WebP 封裝進 campus_exterior.glb。
"""
import os
from PIL import Image, ImageDraw, ImageFont

OUT_DIR = r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\assets_4k\campus_signs"
os.makedirs(OUT_DIR, exist_ok=True)

FONT_BOLD_CANDIDATES = [
    r"C:\Windows\Fonts\msjhbd.ttc",
    r"C:\Windows\Fonts\msjh.ttc",
    r"C:\Windows\Fonts\kaiu.ttf",
]
FONT_REG_CANDIDATES = [
    r"C:\Windows\Fonts\msjh.ttc",
    r"C:\Windows\Fonts\msjhbd.ttc",
]


def get_font(size: int, bold: bool = True):
    cands = FONT_BOLD_CANDIDATES if bold else FONT_REG_CANDIDATES
    for path in cands:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def draw_centered(draw, text, cx, y, font, fill):
    bbox = draw.textbbox((0, 0), text, font=font)
    tw = bbox[2] - bbox[0]
    draw.text((cx - tw / 2, y), text, font=font, fill=fill)


def make_bldg_column_sign(letter: str, addr_num: str, fname: str):
    """對齊 2026-05-15 B 棟實拍照片：淺銀白鋁板柱面＋立體亮藍字「B / 創新大道 / 100 號」。"""
    w, h = 512, 1024
    img = Image.new("RGB", (w, h), (222, 226, 231))
    d = ImageDraw.Draw(img)
    # 輕微水平鋁板接縫線
    for y in (120, 440, 760):
        d.line([(0, y), (w, y)], fill=(196, 202, 209), width=3)
    blue = (24, 106, 194)
    shadow = (165, 175, 188)
    f_big = get_font(235, bold=True)
    f_mid = get_font(62, bold=True)
    f_num = get_font(58, bold=True)
    # 微微立體陰影
    draw_centered(d, letter, w / 2 + 5, 145, f_big, shadow)
    draw_centered(d, letter, w / 2, 140, f_big, blue)
    # 分隔藍條
    d.rectangle([(88, 468), (w - 88, 478)], fill=blue)
    draw_centered(d, "創 新 大 道", w / 2, 520, f_mid, blue)
    draw_centered(d, addr_num, w / 2, 622, f_num, blue)
    f_en = get_font(30, bold=False)
    draw_centered(d, "INNOVATION BLVD.", w / 2, 710, f_en, (82, 102, 126))
    img.save(os.path.join(OUT_DIR, fname), "PNG")


def make_park_monolith():
    """北歐智慧科技園區 入口深灰花崗岩與香檳銀立碑招牌。"""
    w, h = 1024, 512
    img = Image.new("RGB", (w, h), (48, 54, 62))
    d = ImageDraw.Draw(img)
    # 左側品牌幾何線條
    d.rectangle([(0, 0), (w, 18)], fill=(45, 124, 196))
    d.rectangle([(42, 68), (58, 444)], fill=(142, 176, 152))
    d.rectangle([(0, h - 18), (w, h)], fill=(180, 188, 196))
    d.text((92, 92), "北歐智慧科技園區", font=get_font(96, True), fill=(244, 246, 248))
    d.text((96, 224), "NORDIC INNOVATION PARK · DEMO CAMPUS", font=get_font(36, True), fill=(176, 202, 224))
    d.line([(96, 292), (940, 292)], fill=(95, 106, 118), width=3)
    d.text((96, 326), "B 棟  創新大道 100 號 ｜ NordicTech 5F", font=get_font(40, True), fill=(224, 210, 184))
    d.text((96, 392), "A 棟 80 號 · D 棟會館 88 號 · C 棟 108 號", font=get_font(30, False), fill=(192, 198, 206))
    img.save(os.path.join(OUT_DIR, "sign_park_monolith.png"), "PNG")


def make_7eleven():
    """D 棟會館 1F 實景地標：園區便利商店（創新大道 88 號）。"""
    w, h = 1024, 256
    img = Image.new("RGB", (w, h), (250, 250, 248))
    d = ImageDraw.Draw(img)
    d.rectangle([(0, 0), (w, 46)], fill=(235, 116, 38))
    d.rectangle([(0, 46), (w, 92)], fill=(0, 129, 97))
    d.rectangle([(0, 92), (w, 126)], fill=(214, 38, 45))
    # 中央招牌底色框
    d.rounded_rectangle([(46, 134), (978, 240)], radius=14, fill=(255, 255, 255), outline=(220, 224, 228), width=2)
    d.text((78, 148), "7-ELEVEN", font=get_font(74, True), fill=(0, 129, 97))
    d.text((488, 154), "園區門市", font=get_font(58, True), fill=(44, 48, 52))
    d.text((755, 174), "創新大道 88 號", font=get_font(30, True), fill=(104, 110, 116))
    img.save(os.path.join(OUT_DIR, "sign_7eleven.png"), "PNG")


def make_nordic_cafe():
    """D 棟會館 1F 實景地標：NORDIC COFFEE 北歐手沖咖啡館（創新大道 88 號）。"""
    w, h = 1024, 256
    img = Image.new("RGB", (w, h), (42, 32, 26))
    d = ImageDraw.Draw(img)
    d.rectangle([(0, 0), (w, 26)], fill=(229, 107, 36))
    d.rectangle([(0, h - 18), (w, h)], fill=(229, 107, 36))
    d.ellipse([(52, 54), (196, 198)], fill=(229, 107, 36))
    draw_centered(d, "L", 124, 72, get_font(94, True), (255, 248, 240))
    d.text((228, 56), "NORDIC COFFEE", font=get_font(72, True), fill=(250, 245, 238))
    d.text((232, 150), "北歐手沖咖啡館 · 北歐示範園區門市（創新大道 88 號）", font=get_font(36, True), fill=(238, 186, 136))
    img.save(os.path.join(OUT_DIR, "sign_nordic_cafe.png"), "PNG")


def make_campus_gym():
    """D 棟會館 3F 實景地標：園區運動館 示範園區運動會館。"""
    w, h = 1024, 256
    img = Image.new("RGB", (w, h), (26, 46, 74))
    d = ImageDraw.Draw(img)
    d.rectangle([(0, h - 22), (w, h)], fill=(78, 182, 224))
    d.text((64, 42), "園區運動館", font=get_font(86, True), fill=(246, 250, 255))
    d.text((64, 152), "示範園區運動會館 · 健身房 / 溫水泳池 / 綜合球場（創新大道 88 號 3F）", font=get_font(28, True), fill=(170, 218, 242))
    img.save(os.path.join(OUT_DIR, "sign_campus_gym.png"), "PNG")


def make_parking_ramp():
    """B、C 棟間地下停車場出入口門楣招牌。"""
    w, h = 1024, 256
    img = Image.new("RGB", (w, h), (30, 56, 94))
    d = ImageDraw.Draw(img)
    # 兩側黃黑警示斜條
    for x0 in (0, w - 100):
        d.rectangle([(x0, 0), (x0 + 100, h)], fill=(235, 192, 36))
        for y in range(-100, h + 100, 44):
            d.polygon([(x0, y), (x0 + 100, y + 60), (x0 + 100, y + 82), (x0, y + 22)], fill=(34, 36, 40))
    draw_centered(d, "P  B1–B3 地下停車場出入口", w / 2, 34, get_font(60, True), (255, 255, 255))
    draw_centered(d, "限高 2.1M ｜ EVALUE 電動車充電站 ｜ 請減速慢行", w / 2, 146, get_font(34, True), (252, 214, 88))
    img.save(os.path.join(OUT_DIR, "sign_parking_ramp.png"), "PNG")


def make_shuttle_stop():
    """園區接駁車站牌。"""
    w, h = 512, 768
    img = Image.new("RGB", (w, h), (245, 247, 250))
    d = ImageDraw.Draw(img)
    d.rectangle([(0, 0), (w, 165)], fill=(26, 98, 168))
    draw_centered(d, "園區接駁車", w / 2, 24, get_font(58, True), (255, 255, 255))
    draw_centered(d, "SHUTTLE BUS STOP", w / 2, 102, get_font(30, True), (195, 224, 250))
    draw_centered(d, "B 棟 創新大道 100 號", w / 2, 200, get_font(36, True), (36, 44, 54))
    d.line([(40, 265), (w - 40, 265)], fill=(190, 200, 212), width=3)
    stops = [
        ("高鐵示範站（4號出口）", "07:40 – 19:20"),
        ("台鐵示範園區火車站（後站）", "每 15 分鐘一班"),
        ("示範園區 A 棟 ↔ B 棟", "步行 3 分鐘"),
        ("示範園區 D 棟會館", "7-11 / 北歐咖啡館"),
    ]
    y = 298
    for title, sub in stops:
        d.ellipse([(48, y + 10), (72, y + 34)], fill=(45, 134, 112))
        d.text((92, y), title, font=get_font(32, True), fill=(42, 48, 56))
        d.text((92, y + 44), sub, font=get_font(24, False), fill=(102, 110, 120))
        y += 102
    img.save(os.path.join(OUT_DIR, "sign_shuttle_stop.png"), "PNG")


def make_road_innovation():
    """台灣標準綠底白字路牌：創新大道 Innovation Blvd."""
    w, h = 512, 160
    img = Image.new("RGB", (w, h), (16, 118, 72))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([(8, 8), (w - 8, h - 8)], radius=14, outline=(248, 250, 248), width=6)
    draw_centered(d, "創 新 大 道", w / 2, 18, get_font(64, True), (255, 255, 255))
    draw_centered(d, "Innovation Blvd.", w / 2, 100, get_font(32, True), (234, 246, 238))
    img.save(os.path.join(OUT_DIR, "sign_road_innovation.png"), "PNG")


def make_nordic_flag():
    """B 棟大廳門前垂直品牌旗幟。"""
    w, h = 512, 1024
    img = Image.new("RGB", (w, h), (27, 102, 120))
    d = ImageDraw.Draw(img)
    d.rectangle([(0, 0), (w, 40)], fill=(201, 169, 126))
    d.rectangle([(0, h - 40), (w, h)], fill=(201, 169, 126))
    draw_centered(d, "NORDIC", w / 2, 140, get_font(86, True), (255, 255, 255))
    draw_centered(d, "北歐示範科技", w / 2, 268, get_font(74, True), (240, 224, 198))
    d.line([(80, 388), (w - 80, 388)], fill=(180, 210, 214), width=4)
    draw_centered(d, "B 棟 5F", w / 2, 445, get_font(94, True), (255, 255, 255))
    draw_centered(d, "Wi-Fi 7 & IoT", w / 2, 588, get_font(48, True), (195, 232, 236))
    draw_centered(d, "示範園區營運研發總部", w / 2, 682, get_font(44, True), (242, 246, 248))
    draw_centered(d, "創新大道 100 號 5 樓", w / 2, 780, get_font(34, False), (212, 232, 236))
    img.save(os.path.join(OUT_DIR, "sign_nordic_flag.png"), "PNG")


def make_neighbor_factory():
    """北側科技廠辦街廓指標（北側示範廠／北側科技廊帶）。"""
    w, h = 1024, 256
    img = Image.new("RGB", (w, h), (62, 72, 84))
    d = ImageDraw.Draw(img)
    d.rectangle([(0, 16), (w, 24)], fill=(120, 152, 182))
    draw_centered(d, "示範園區科技產業廊帶 · 北園路側廠區", w / 2, 48, get_font(54, True), (240, 244, 248))
    draw_centered(d, "北側示範廠 / 北側研發廠 / 北側光電示範廠周邊廠辦", w / 2, 144, get_font(36, False), (190, 206, 220))
    img.save(os.path.join(OUT_DIR, "sign_neighbor_factory.png"), "PNG")


def make_b_directory():
    """B 棟 1F 大廳門前樓層企業指引牌（創新大道 100 號）。"""
    w, h = 512, 896
    img = Image.new("RGB", (w, h), (34, 42, 52))
    d = ImageDraw.Draw(img)
    d.rectangle([(0, 0), (w, 160)], fill=(24, 106, 194))
    draw_centered(d, "B 棟 樓層指引", w / 2, 26, get_font(56, True), (255, 255, 255))
    draw_centered(d, "創新大道 100 號", w / 2, 102, get_font(32, True), (214, 232, 252))
    rows = [
        ("6F", "示範無線團隊 DemoRF", (200, 210, 220)),
        ("5F", "NordicTech NORDIC", (112, 230, 186)),
        ("1F–4F", "美商DemoSilicon", (200, 210, 220)),
        ("1F", "挑高迎賓大廳・換證處", (236, 222, 190)),
        ("B1–B3", "地下停車場・EVALUE", (175, 190, 206)),
    ]
    y = 200
    for fl, name, col in rows:
        is_nordic = fl == "5F"
        if is_nordic:
            d.rounded_rectangle([(24, y - 14), (w - 24, y + 98)], radius=14, fill=(24, 86, 98), outline=(112, 230, 186), width=3)
        d.text((44, y + 6), fl, font=get_font(42, True), fill=(255, 255, 255) if is_nordic else (130, 188, 240))
        d.text((178, y + 10), name, font=get_font(32, True), fill=col)
        d.line([(36, y + 112), (w - 36, y + 112)], fill=(64, 74, 86), width=2)
        y += 132
    img.save(os.path.join(OUT_DIR, "sign_b_directory.png"), "PNG")


def make_campus_map():
    """北歐智慧科技園區 B 棟方圓 100 公尺 Google 街景全區導覽立牌。"""
    w, h = 1024, 640
    img = Image.new("RGB", (w, h), (242, 246, 240))
    d = ImageDraw.Draw(img)
    d.rectangle([(0, 0), (w, 94)], fill=(38, 66, 92))
    d.text((34, 20), "北歐智慧科技園區 · 方圓 100m 實景導覽圖", font=get_font(44, True), fill=(255, 255, 255))
    # 地圖元素：創新大道、B/C/D 棟、水池、南側公園
    d.rectangle([(36, 396), (988, 466)], fill=(96, 104, 114))
    d.line([(36, 431), (988, 431)], fill=(235, 198, 70), width=4)
    draw_centered(d, "創 新 大 道   INNOVATION BLVD.", w / 2, 412, get_font(28, True), (255, 255, 255))
    # D 棟會館
    d.rounded_rectangle([(56, 170), (270, 340)], radius=18, fill=(214, 224, 234), outline=(74, 102, 130), width=4)
    draw_centered(d, "D 棟會館", 163, 205, get_font(34, True), (36, 52, 70))
    draw_centered(d, "7-11 / 北歐咖啡館", 163, 256, get_font(26, True), (192, 74, 34))
    draw_centered(d, "園區運動館", 163, 294, get_font(24, True), (34, 88, 138))
    # 中央生態池
    d.rounded_rectangle([(292, 182), (382, 348)], radius=16, fill=(106, 178, 214), outline=(56, 120, 158), width=3)
    draw_centered(d, "生態池", 337, 246, get_font(26, True), (255, 255, 255))
    # B 棟（您在此處）
    d.rounded_rectangle([(406, 162), (710, 344)], radius=14, fill=(44, 128, 214), outline=(18, 76, 146), width=5)
    draw_centered(d, "B 棟（100 號）", 558, 196, get_font(38, True), (255, 255, 255))
    draw_centered(d, "NordicTech 5F", 558, 252, get_font(30, True), (255, 236, 168))
    draw_centered(d, "★ 您在此處 YOU ARE HERE", 558, 298, get_font(22, True), (255, 255, 255))
    # C 棟
    d.rounded_rectangle([(776, 168), (976, 342)], radius=14, fill=(214, 224, 234), outline=(74, 102, 130), width=4)
    draw_centered(d, "C 棟", 876, 215, get_font(36, True), (36, 52, 70))
    draw_centered(d, "108 號", 876, 266, get_font(28, True), (72, 86, 102))
    draw_centered(d, "P車道", 743, 255, get_font(22, True), (58, 66, 76))
    # 南側公園
    d.rounded_rectangle([(80, 492), (944, 608)], radius=18, fill=(186, 218, 174), outline=(92, 142, 86), width=3)
    draw_centered(d, "南側林蔭生態公園 · 景觀木涼亭與環園步道（100m 探索區）", w / 2, 532, get_font(30, True), (36, 76, 40))
    img.save(os.path.join(OUT_DIR, "sign_campus_map.png"), "PNG")


def make_foodcourt():
    """D 棟會館 1F 美食街招牌（北歐輕食／暖心鍋物／園區餐飲）。"""
    w, h = 1024, 256
    img = Image.new("RGB", (w, h), (186, 62, 42))
    d = ImageDraw.Draw(img)
    d.rectangle([(0, 0), (w, 22)], fill=(242, 198, 92))
    d.rectangle([(0, h - 22), (w, h)], fill=(242, 198, 92))
    draw_centered(d, "示範園區會館美食街  FOOD COURT", w / 2, 42, get_font(62, True), (255, 252, 245))
    draw_centered(d, "北歐輕食 ・ 暖心鍋物 ・ 園區餐飲（創新大道 88 號 1F）", w / 2, 142, get_font(34, True), (255, 232, 184))
    img.save(os.path.join(OUT_DIR, "sign_foodcourt.png"), "PNG")


def make_youbike():
    """台灣 YouBike 2.0 公共自行車站牌（北歐智慧科技園區站）。"""
    w, h = 512, 768
    img = Image.new("RGB", (w, h), (250, 250, 248))
    d = ImageDraw.Draw(img)
    d.rectangle([(0, 0), (w, 220)], fill=(242, 183, 5))
    draw_centered(d, "YouBike 2.0", w / 2, 46, get_font(74, True), (36, 36, 36))
    draw_centered(d, "北歐示範市公共自行車", w / 2, 144, get_font(34, True), (64, 52, 14))
    draw_centered(d, "北歐智慧科技園區站", w / 2, 268, get_font(46, True), (34, 42, 52))
    draw_centered(d, "創新大道 100 號前廣場", w / 2, 340, get_font(32, False), (92, 102, 114))
    d.rounded_rectangle([(56, 420), (w - 56, 670)], radius=20, fill=(242, 245, 248), outline=(220, 224, 230), width=4)
    draw_centered(d, "悠遊卡 / 一卡通 / 掃碼借還", w / 2, 468, get_font(30, True), (42, 114, 178))
    draw_centered(d, "往返示範園區火車站 5 分鐘", w / 2, 540, get_font(30, True), (58, 128, 86))
    draw_centered(d, "24H 開放租借", w / 2, 604, get_font(28, False), (104, 110, 118))
    img.save(os.path.join(OUT_DIR, "sign_youbike.png"), "PNG")


def make_road_northpark():
    """台灣標準綠底白字路牌：北園路 Northpark Rd."""
    w, h = 512, 160
    img = Image.new("RGB", (w, h), (16, 118, 72))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([(8, 8), (w - 8, h - 8)], radius=14, outline=(248, 250, 248), width=6)
    draw_centered(d, "北 園 路", w / 2, 18, get_font(64, True), (255, 255, 255))
    draw_centered(d, "Northpark Rd.", w / 2, 100, get_font(32, True), (234, 246, 238))
    img.save(os.path.join(OUT_DIR, "sign_road_northpark.png"), "PNG")


if __name__ == "__main__":
    make_bldg_column_sign("B", "100 號", "sign_b_column.png")
    make_bldg_column_sign("C", "108 號", "sign_c_column.png")
    make_park_monolith()
    make_7eleven()
    make_nordic_cafe()
    make_campus_gym()
    make_parking_ramp()
    make_shuttle_stop()
    make_road_innovation()
    make_nordic_flag()
    make_neighbor_factory()
    make_b_directory()
    make_campus_map()
    make_foodcourt()
    make_youbike()
    make_road_northpark()
    print("[SIGNS] 已產生 16 張北歐示範園區方圓 100 公尺實景招牌貼圖於：", OUT_DIR)
