import io
import json
import struct
from pathlib import Path
from PIL import Image

PUBLIC_DIR = Path(r"%USERPROFILE%\AppData\Local\DemoRuntime\nordic-3d-campus-tour\web\public")


def pad4(data: bytes, pad_byte: bytes = b"\x00") -> bytes:
    rem = len(data) % 4
    return data if rem == 0 else data + pad_byte * (4 - rem)


def target_size_for_image(name: str, w: int, h: int) -> tuple[int, int, int]:
    """依貼圖用途決定行動端（iOS WebKit / Safari）黃金解析度與 WebP 品質，兼顧招牌清晰度與超低 GPU 顯存。"""
    low = (name or "").lower()
    is_sign_or_screen = any(k in low for k in ("sign_", "screen_", "art_"))
    is_pbr_aux = any(k in low for k in ("normal", "roughness", "metalness"))
    is_subtle = any(
        k in low
        for k in (
            "plaster_",
            "concrete_",
            "curtain_sheer",
            "glass_block",
            "tex_esd",
            "tex_v2_nordic_rug",
            "tex_grass",
        )
    )

    if is_sign_or_screen:
        max_edge = 512
        quality = 85
    elif is_pbr_aux:
        max_edge = 256
        quality = 78
    elif is_subtle:
        max_edge = 256
        quality = 80
    else:
        max_edge = 512
        quality = 82

    longest = max(w, h)
    if longest <= max_edge:
        return w, h, quality

    scale = max_edge / float(longest)
    nw = max(16, int(round(w * scale)))
    nh = max(16, int(round(h * scale)))
    # 對齊 4 的倍數以利行動 GPU 貼圖上傳
    nw = max(16, (nw // 4) * 4)
    nh = max(16, (nh // 4) * 4)
    return nw, nh, quality


def optimize_glb_for_mobile(src_path: Path, dst_path: Path) -> dict:
    raw = src_path.read_bytes()
    magic, version, total_len = struct.unpack("<4sII", raw[:12])
    assert magic == b"glTF" and version == 2, f"非合法 GLB：{src_path}"

    json_len, json_type = struct.unpack("<II", raw[12:20])
    assert json_type == 0x4E4F534A, "缺少 JSON chunk"
    json_end = 20 + json_len
    gltf = json.loads(raw[20:json_end].decode("utf-8"))

    bin_len, bin_type = struct.unpack("<II", raw[json_end : json_end + 8])
    assert bin_type == 0x004E4942, "缺少 BIN chunk"
    bin_data = raw[json_end + 8 : json_end + 8 + bin_len]

    # 檢查 image bufferView 沒有和任何幾何 / Draco bufferView 共用
    non_image_bvs = set()
    for acc in gltf.get("accessors", []):
        if "bufferView" in acc:
            non_image_bvs.add(acc["bufferView"])
        if "sparse" in acc:
            sp = acc["sparse"]
            if "indices" in sp and "bufferView" in sp["indices"]:
                non_image_bvs.add(sp["indices"]["bufferView"])
            if "values" in sp and "bufferView" in sp["values"]:
                non_image_bvs.add(sp["values"]["bufferView"])
    for mesh in gltf.get("meshes", []):
        for prim in mesh.get("primitives", []):
            draco = prim.get("extensions", {}).get("KHR_draco_mesh_compression")
            if draco and "bufferView" in draco:
                non_image_bvs.add(draco["bufferView"])

    image_bv_to_meta = {}
    for idx, im in enumerate(gltf.get("images", [])):
        bv_idx = im.get("bufferView")
        if bv_idx is not None:
            assert bv_idx not in non_image_bvs, f"Image {idx} bufferView {bv_idx} 與幾何共用！"
            image_bv_to_meta[bv_idx] = (idx, im)

    new_bin = bytearray()
    orig_gpu_mb = 0.0
    new_gpu_mb = 0.0

    for bv_idx, bv in enumerate(gltf.get("bufferViews", [])):
        off = bv.get("byteOffset", 0)
        length = bv["byteLength"]
        chunk = bin_data[off : off + length]

        if bv_idx in image_bv_to_meta:
            _, im_meta = image_bv_to_meta[bv_idx]
            pil = Image.open(io.BytesIO(chunk))
            ow, oh = pil.size
            orig_gpu_mb += (ow * oh * 4 / (1024 * 1024)) * 1.33

            nw, nh, quality = target_size_for_image(im_meta.get("name", ""), ow, oh)
            has_alpha = pil.mode in ("RGBA", "LA") or (pil.mode == "P" and "transparency" in pil.info)
            pil_conv = pil.convert("RGBA" if has_alpha else "RGB")
            if (nw, nh) != (ow, oh):
                pil_conv = pil_conv.resize((nw, nh), Image.Resampling.LANCZOS)

            buf = io.BytesIO()
            pil_conv.save(buf, format="WEBP", quality=quality, method=5)
            out_bytes = buf.getvalue()
            im_meta["mimeType"] = "image/webp"

            new_gpu_mb += (nw * nh * 4 / (1024 * 1024)) * 1.33
            payload = out_bytes
        else:
            payload = chunk

        # 4-byte align start offset
        while len(new_bin) % 4 != 0:
            new_bin.append(0)
        bv["byteOffset"] = len(new_bin)
        bv["byteLength"] = len(payload)
        new_bin.extend(payload)

    while len(new_bin) % 4 != 0:
        new_bin.append(0)

    gltf["buffers"][0]["byteLength"] = len(new_bin)
    json_bytes = pad4(json.dumps(gltf, separators=(",", ":"), ensure_ascii=False).encode("utf-8"), b" ")
    bin_bytes = bytes(new_bin)

    out_total = 12 + 8 + len(json_bytes) + 8 + len(bin_bytes)
    header = struct.pack("<4sII", b"glTF", 2, out_total)
    json_hdr = struct.pack("<II", len(json_bytes), 0x4E4F534A)
    bin_hdr = struct.pack("<II", len(bin_bytes), 0x004E4942)

    dst_path.write_bytes(header + json_hdr + json_bytes + bin_hdr + bin_bytes)
    return {
        "src": src_path.name,
        "dst": dst_path.name,
        "src_disk_mb": round(len(raw) / 1e6, 2),
        "dst_disk_mb": round(out_total / 1e6, 2),
        "orig_gpu_mb": round(orig_gpu_mb, 1),
        "new_gpu_mb": round(new_gpu_mb, 1),
        "image_count": len(image_bv_to_meta),
    }


def optimize_external_texture(src_path: Path, dst_path: Path, target_w: int, target_h: int, quality: int = 84) -> dict:
    im = Image.open(src_path)
    orig_gpu = (im.width * im.height * 4 / (1024 * 1024)) * 1.33
    im_rgb = im.convert("RGB")
    resized = im_rgb.resize((target_w, target_h), Image.Resampling.LANCZOS)
    resized.save(dst_path, format="WEBP", quality=quality, method=5)
    new_gpu = (target_w * target_h * 4 / (1024 * 1024)) * 1.33
    return {
        "src": src_path.name,
        "dst": dst_path.name,
        "src_disk_mb": round(src_path.stat().st_size / 1e6, 2),
        "dst_disk_mb": round(dst_path.stat().st_size / 1e6, 2),
        "orig_gpu_mb": round(orig_gpu, 1),
        "new_gpu_mb": round(new_gpu, 1),
    }


def main():
    results = []
    results.append(
        optimize_glb_for_mobile(
            PUBLIC_DIR / "models" / "office_5f.glb",
            PUBLIC_DIR / "models" / "office_5f_mobile.glb",
        )
    )
    results.append(
        optimize_glb_for_mobile(
            PUBLIC_DIR / "models" / "campus_exterior.glb",
            PUBLIC_DIR / "models" / "campus_exterior_mobile.glb",
        )
    )
    results.append(
        optimize_external_texture(
            PUBLIC_DIR / "textures" / "sky_nordic_4k_hdri.png",
            PUBLIC_DIR / "textures" / "sky_nordic_mobile.webp",
            1024,
            512,
            84,
        )
    )
    results.append(
        optimize_external_texture(
            PUBLIC_DIR / "models" / "lightmap_floor_ceil.webp",
            PUBLIC_DIR / "models" / "lightmap_floor_ceil_mobile.webp",
            512,
            512,
            82,
        )
    )
    results.append(
        optimize_external_texture(
            PUBLIC_DIR / "models" / "lightmap_walls.webp",
            PUBLIC_DIR / "models" / "lightmap_walls_mobile.webp",
            512,
            512,
            82,
        )
    )

    tot_orig_disk = sum(r["src_disk_mb"] for r in results)
    tot_new_disk = sum(r["dst_disk_mb"] for r in results)
    tot_orig_gpu = sum(r["orig_gpu_mb"] for r in results)
    tot_new_gpu = sum(r["new_gpu_mb"] for r in results)

    print(json.dumps({
        "assets": results,
        "summary": {
            "orig_disk_mb": round(tot_orig_disk, 2),
            "mobile_disk_mb": round(tot_new_disk, 2),
            "orig_gpu_vram_mb": round(tot_orig_gpu, 1),
            "mobile_gpu_vram_mb": round(tot_new_gpu, 1),
            "vram_reduction_x": round(tot_orig_gpu / max(0.1, tot_new_gpu), 1),
        }
    }, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
