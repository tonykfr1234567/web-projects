# -*- coding: utf-8 -*-
"""
快速重建並匯出北歐示範園區方圓 100 公尺 Google Maps 實景版 campus_exterior.glb（v3）
- 保留已光追烘焙 UV2 之 office_5f.glb 與 2K Lightmaps 不重工
- 同步更新主檔 nordic_campus_office_campus.blend 之 Campus_Exterior 集合
- 匯出 Draco 14/10/12 + WebP 高壓縮 campus_exterior.glb（嚴守 < 25 MiB）並複製至 web/public/models/
"""
import os
import sys
import time
import shutil
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from materials_nordic import create_nordic_materials
from build_campus_exterior import build_campus_exterior
from build_all import (
    BLUEPRINT_JSON,
    CAMPUS_SPEC_JSON,
    OUT_DIR,
    _export_collection_glb,
)

WEB_MODELS_DIR = os.path.normpath(os.path.join(SCRIPT_DIR, "..", "..", "web", "public", "models"))


def _remove_collection_recursive(col):
    for child in list(col.children):
        _remove_collection_recursive(child)
    for obj in list(col.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    bpy.data.collections.remove(col)


def main():
    t0 = time.time()
    # 步驟 1：在乾淨環境獨立建置並匯出純淨版 v3 campus_exterior.glb
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = create_nordic_materials()
    col_campus = build_campus_exterior(CAMPUS_SPEC_JSON, BLUEPRINT_JSON, mats)

    glb_out = os.path.join(OUT_DIR, "campus_exterior.glb")
    size_mb = _export_collection_glb(col_campus, glb_out)
    assert size_mb < 24.0, f"campus_exterior.glb 超出 24 MB 上限：{size_mb:.2f} MB"

    os.makedirs(WEB_MODELS_DIR, exist_ok=True)
    web_glb = os.path.join(WEB_MODELS_DIR, "campus_exterior.glb")
    shutil.copy2(glb_out, web_glb)
    print(f"[SYNC] 已同步至 {web_glb} ({size_mb:.2f} MB)")

    # 步驟 2：開啟既有主檔 nordic_campus_office_campus.blend 僅置換 Campus_Exterior 並存檔
    blend_path = os.path.join(OUT_DIR, "nordic_campus_office_campus.blend")
    if os.path.exists(blend_path):
        bpy.ops.wm.open_mainfile(filepath=blend_path)
        old_col = bpy.data.collections.get("Campus_Exterior")
        if old_col is not None:
            _remove_collection_recursive(old_col)
        bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
        mats2 = create_nordic_materials()
        build_campus_exterior(CAMPUS_SPEC_JSON, BLUEPRINT_JSON, mats2)
        try:
            bpy.ops.file.pack_all()
        except Exception as e:
            print(f"[WARN] pack_all: {e}")
        bpy.ops.wm.save_as_mainfile(filepath=blend_path)
        print(f"[BLEND v3] 已更新 {blend_path} ({os.path.getsize(blend_path)/(1024*1024):.2f} MB)")

    print(f"[DONE] v3 北歐示範園區方圓 100 公尺實景重建完稿！耗時 {time.time() - t0:.2f} 秒")


if __name__ == "__main__":
    main()
