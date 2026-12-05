# -*- coding: utf-8 -*-
"""
直接修正 office_5f.glb 的兩大關鍵品質問題（不破壞既有 Draco 幾何、UV2 Lightmap 與碰撞箱）：
1. 全面修正所有辦公桌與非地板物件材質：
   - 員工辦公桌（WS2_*）：改為現代科技辦公桌霧面淺灰白美耐板（#E4E6E9），移除木地板拼縫貼圖
   - 桌上置物盒／主機箱（WS2_* 的 MAT[10]）：改為深炭灰現代主機／文件盒（#3D454F），移除地板法線
   - 主管桌與會議長桌（ExecDesk2_* / MeetingTbl2_*）：改為無拼縫溫潤胡桃木皮（#6E5039）
   - 交誼圓桌與茶几（RoundTbl2_* / CoffeeTbl2_*）：改為柔霧淺岩灰辦公桌面（#DDD9D0）
   - 其餘所有非地板家具／外框／櫃體／靜音倉：全面剝除木地板（wood_oak_plank_*）與地毯（carpet_nordic_grey）貼圖
2. 修正 2D 全部 7 座 45° 蜂巢業務島（23 座）鏡像轉軸錯誤（+45°/-135° → +135°/-45° 背靠背共用中央隔板，
   椅子與同仁改坐於外側走道正面面對電腦螢幕與鍵盤，隔板穩穩在螢幕後方），並一併排除 2F PM 220cm 寬桌與 2E SW Lab 重疊。
"""

import json
import math
import re
import shutil
import struct
from pathlib import Path

BP_CX = 52.005
BP_CY = 20.720
FLOOR_Y = 19.20

GLB_PATH = Path(r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\web\public\models\office_5f.glb")
BACKUP_PATH = Path(r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\blender\exports\office_5f.pre_deskfix.bak.glb")

DIAMOND_ISLANDS = {
    "TopL": (13.25, 28.45),
    "TopM": (17.5, 28.8),
    "TopR": (23.2, 28.8),
    "Bot1": (11.2, 33.4),
    "Bot2": (16.0, 33.4),
    "Bot3": (20.8, 33.4),
    "Bot4": (25.5, 33.4),
}


def pad4(data: bytes, pad_byte: bytes = b"\x00") -> bytes:
    rem = len(data) % 4
    return data if rem == 0 else data + pad_byte * (4 - rem)


def rz_to_quat(rz: float) -> list[float]:
    return [0.0, round(math.sin(rz * 0.5), 7), 0.0, round(math.cos(rz * 0.5), 7)]


def main():
    if not BACKUP_PATH.exists():
        BACKUP_PATH.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(GLB_PATH, BACKUP_PATH)
        print(f"[Backup] 已備份原始 GLB 至 {BACKUP_PATH.name}")

    raw = BACKUP_PATH.read_bytes()
    magic, version, _ = struct.unpack("<4sII", raw[:12])
    assert magic == b"glTF" and version == 2
    jlen, jtype = struct.unpack("<II", raw[12:20])
    assert jtype == 0x4E4F534A
    json_end = 20 + jlen
    gltf = json.loads(raw[20:json_end].decode("utf-8"))
    blen, btype = struct.unpack("<II", raw[json_end : json_end + 8])
    assert btype == 0x004E4942
    bin_bytes = raw[json_end + 8 : json_end + 8 + blen]

    mats = gltf["materials"]
    meshes = gltf["meshes"]
    nodes = gltf["nodes"]

    def find_mat(name: str, required: bool = True) -> int:
        for i, m in enumerate(mats):
            if m.get("name") == name:
                return i
        if required:
            raise KeyError(f"找不到材質 {name}")
        return -1

    idx_desk_old = find_mat("Nordic_Wood_Oak_Desk", required=False)
    idx_warm_old = find_mat("Nordic_Wood_Oak_Warm", required=False)
    idx_carpet = find_mat("Nordic_Floor_Carpet", required=False)

    # 1. 原地改寫 MAT[idx_desk_old] 為「現代科技辦公桌霧面淺灰白美耐板」（零木地板紋理！）
    if idx_desk_old >= 0:
        mats[idx_desk_old] = {
            "name": "Office_Desk_Melamine_PearlGrey",
            "doubleSided": True,
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.77, 0.79, 0.81, 1.0],
                "metallicFactor": 0.02,
                "roughnessFactor": 0.46,
            },
        }

    # 2. 原地改寫 MAT[idx_warm_old] 為「平滑溫潤胡桃木家具腳／飾條」（零地板法線！）
    if idx_warm_old >= 0:
        mats[idx_warm_old] = {
            "name": "Office_Furniture_SmoothWalnut",
            "doubleSided": True,
            "pbrMetallicRoughness": {
                "baseColorFactor": [0.135, 0.070, 0.036, 1.0],
                "metallicFactor": 0.03,
                "roughnessFactor": 0.40,
            },
        }

    # 3. 新增專屬非地板材質（主管／會議胡桃木桌、交誼淺岩灰桌、辦公桌深灰主機盒、家具暖胡桃外殼、櫃體霧面淺石色、靜音倉深藍灰吸音毛氈）
    def add_mat(mat_dict: dict) -> int:
        idx = len(mats)
        mats.append(mat_dict)
        return idx

    idx_exec_walnut = add_mat({
        "name": "Office_Table_SmoothWalnut",
        "doubleSided": True,
        "pbrMetallicRoughness": {
            "baseColorFactor": [0.175, 0.095, 0.050, 1.0],
            "metallicFactor": 0.04,
            "roughnessFactor": 0.36,
        },
    })
    idx_cafe_stone = add_mat({
        "name": "Office_CafeTable_MatteAshGrey",
        "doubleSided": True,
        "pbrMetallicRoughness": {
            "baseColorFactor": [0.72, 0.70, 0.66, 1.0],
            "metallicFactor": 0.02,
            "roughnessFactor": 0.42,
        },
    })
    idx_desk_tower = add_mat({
        "name": "Office_Desk_Tower_Graphite",
        "doubleSided": True,
        "pbrMetallicRoughness": {
            "baseColorFactor": [0.052, 0.064, 0.082, 1.0],
            "metallicFactor": 0.16,
            "roughnessFactor": 0.42,
        },
    })
    idx_furn_walnut = add_mat({
        "name": "Office_Furniture_WarmWalnutShell",
        "doubleSided": True,
        "pbrMetallicRoughness": {
            "baseColorFactor": [0.21, 0.118, 0.062, 1.0],
            "metallicFactor": 0.03,
            "roughnessFactor": 0.42,
        },
    })
    idx_cab_stone = add_mat({
        "name": "Office_Cabinet_MatteStone",
        "doubleSided": True,
        "pbrMetallicRoughness": {
            "baseColorFactor": [0.76, 0.74, 0.70, 1.0],
            "metallicFactor": 0.02,
            "roughnessFactor": 0.45,
        },
    })
    idx_booth_felt = add_mat({
        "name": "Office_PhoneBooth_AcousticFelt",
        "doubleSided": True,
        "pbrMetallicRoughness": {
            "baseColorFactor": [0.075, 0.105, 0.145, 1.0],
            "metallicFactor": 0.0,
            "roughnessFactor": 0.90,
        },
    })

    # 依網格類型精準重新指派材質，確保 100% 桌子為辦公桌色且零物品沿用地板材質
    reassigned = {"ws_desk": 0, "ws_tower": 0, "exec_mtg": 0, "cafe_tbl": 0, "furn_shell": 0, "cab_stone": 0, "booth_felt": 0}
    for m in meshes:
        mname = m.get("name", "")
        for prim in m.get("primitives", []):
            pm = prim.get("material")
            if pm == idx_desk_old:
                if mname.startswith("WS2_"):
                    # 員工辦公桌保留為 Office_Desk_Melamine_PearlGrey（idx_desk_old）
                    reassigned["ws_desk"] += 1
                elif mname.startswith(("ExecDesk2_", "MeetingTbl2_")):
                    prim["material"] = idx_exec_walnut
                    reassigned["exec_mtg"] += 1
                elif mname.startswith(("RoundTbl2_", "CoffeeTbl2_")):
                    prim["material"] = idx_cafe_stone
                    reassigned["cafe_tbl"] += 1
                elif mname.startswith(("StorageCab2_", "ShowroomPed2_", "PantryUnit2_", "ReceptionDesk2_", "BacklitShowcase_", "PhoneBooth2_")):
                    prim["material"] = idx_cab_stone
                    reassigned["cab_stone"] += 1
                else:
                    # USofaBooth2 / FocusBooth2 / BarCounter2 / NordicLogoWall2 / FramedArt / GlassPartitions 飾條
                    prim["material"] = idx_furn_walnut
                    reassigned["furn_shell"] += 1
            elif pm == idx_warm_old:
                if mname.startswith("WS2_"):
                    prim["material"] = idx_desk_tower
                    reassigned["ws_tower"] += 1
            elif pm == idx_carpet and mname.startswith("PhoneBooth2_"):
                prim["material"] = idx_booth_felt
                reassigned["booth_felt"] += 1

    # 4. 修正 2D 全部 7 座 45° 蜂巢業務島（23 座）為正確背靠背配置：
    #    - 隔板（local +Y）背靠背緊貼中央主軸（8cm 背對背），椅子（local -Y）在外側開放走道正面面對螢幕！
    ang45 = math.pi * 0.25
    dx45, dy45 = math.cos(ang45), math.sin(ang45)
    fixed_slots = [
        (-0.82, -0.37, 3.0 * math.pi * 0.25),   # slot 0: NE 排左座，背靠西南隔板，人坐東北面朝西南螢幕
        (0.82, -0.37, 3.0 * math.pi * 0.25),    # slot 1: NE 排右座
        (-0.82, 0.37, -math.pi * 0.25),         # slot 2: SW 排左座，背靠東北隔板，人坐西南面朝東北螢幕
        (0.82, 0.37, -math.pi * 0.25),          # slot 3: SW 排右座
    ]

    # 查找 WS2_160x70_c1r_s1_fabric_sage_... 以替換 2F PM 重疊之 4 張 220cm 寬桌
    ws_160_sage_mesh_idx = None
    for mi, m in enumerate(meshes):
        if m.get("name", "").startswith("WS2_160x70_c1r_s1_fabric_sage"):
            ws_160_sage_mesh_idx = mi
            break

    fixed_sales = 0
    fixed_pm = 0
    fixed_lab = 0
    lab_y_map = {"2E_SWLab_W_0": 1.85, "2E_SWLab_W_1": 3.55, "2E_SWLab_W_2": 5.25}

    for n in nodes:
        name = n.get("name", "")
        m_sales = re.match(r"^2D_Sales_([A-Za-z0-9]+)_(\d)$", name)
        if m_sales:
            tag, si = m_sales.group(1), int(m_sales.group(2))
            cx, cy = DIAMOND_ISLANDS[tag]
            lx, ly, rz = fixed_slots[si]
            wx = cx + lx * dx45 - ly * dy45
            wy = cy + lx * dy45 + ly * dx45
            n["translation"] = [round(wx - BP_CX, 5), FLOOR_Y, round(wy - BP_CY, 5)]
            n["rotation"] = rz_to_quat(rz)
            fixed_sales += 1
        elif name in ("2F_PM_RowN_0", "2F_PM_RowS_1", "2F_PM_RowN_14", "2F_PM_RowS_15") and ws_160_sage_mesh_idx is not None:
            n["mesh"] = ws_160_sage_mesh_idx
            fixed_pm += 1
        elif name in lab_y_map:
            t = n.get("translation", [0.0, FLOOR_Y, 0.0])
            n["translation"] = [t[0], t[1], round(lab_y_map[name] - BP_CY, 5)]
            fixed_lab += 1

    json_bytes = pad4(json.dumps(gltf, separators=(",", ":"), ensure_ascii=False).encode("utf-8"), b" ")
    out_total = 12 + 8 + len(json_bytes) + 8 + len(bin_bytes)
    header = struct.pack("<4sII", b"glTF", 2, out_total)
    json_hdr = struct.pack("<II", len(json_bytes), 0x4E4F534A)
    bin_hdr = struct.pack("<II", len(bin_bytes), 0x004E4942)
    GLB_PATH.write_bytes(header + json_hdr + json_bytes + bin_hdr + bin_bytes)

    print(json.dumps({
        "glb": str(GLB_PATH),
        "reassigned_materials": reassigned,
        "fixed_2d_sales_desks": fixed_sales,
        "fixed_2f_pm_desks": fixed_pm,
        "fixed_2e_swlab_benches": fixed_lab,
        "total_materials": len(mats),
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
