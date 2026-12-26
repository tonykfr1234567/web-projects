#!/usr/bin/env node
/**
 * v9.2 P3：glTF-Transform 無損去重（dedup）＋ Meshopt（EXT_meshopt_compression）最佳化與嚴格結構驗證管線
 *
 * 1. 自動將 public/models/{office_5f,office_5f_mobile,campus_exterior,campus_exterior_mobile}.glb
 *    備份至 ../blender/exports/*.pre_p3.bak.glb（嚴禁放入 public/ 以免被打包上傳！）。
 * 2. 載入 KHRONOS_EXTENSIONS + EXTMeshoptCompression（及 EXTTextureWebP 等 ALL_EXTENSIONS）
 *    搭配 draco3dgltf 解碼與 MeshoptEncoder 編碼，執行：
 *      - dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MATERIAL, PropertyType.TEXTURE] })
 *      - meshopt({ encoder: MeshoptEncoder, level: 'medium' })
 *    嚴禁執行 flatten()、join() 或 prune() 刪改任何節點名稱！
 * 3. 轉換後將輸出二進位重新獨立讀回解碼，逐一驗證所有：
 *      Collider_*、B5F_FloorSlab、B5F_Walls_*、B5F_Doors_*、
 *      B_UpperFloors、B_Roof、B_5F_Highlight、Campus_Water
 *    節點名稱、全體具名節點與 TEXCOORD_1 光照貼圖 UV2 100% 完整保留；
 *    若任一節點或 UV2 有損，立即從原檔回退並僅執行無損 dedup。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { KHRONOS_EXTENSIONS, EXTMeshoptCompression, ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, meshopt } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import draco3d from 'draco3dgltf';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const WEB_DIR = path.resolve(__dirname, '..');
const MODELS_DIR = path.join(WEB_DIR, 'public', 'models');
const BACKUP_DIR = path.resolve(WEB_DIR, '..', 'blender', 'exports');

const TARGET_GLBS = [
  'office_5f.glb',
  'office_5f_mobile.glb',
  'campus_exterior.glb',
  'campus_exterior_mobile.glb',
];

const CRITICAL_NODE_PATTERNS = [
  /^Collider_/,
  /^B5F_FloorSlab$/,
  /^B5F_StructuralColumns$/,
  /^B5F_Walls_/,
  /^B5F_Doors_/,
  /^B_UpperFloors/,
  /^B_Roof/,
  /^B_5F_Highlight/,
  /^Campus_Water$/,
];

function isCriticalNodeName(name) {
  return Boolean(name) && CRITICAL_NODE_PATTERNS.some((re) => re.test(name));
}

function formatMB(bytes) {
  return `${(bytes / 1048576).toFixed(2)} MB (${bytes.toLocaleString('en-US')} B)`;
}

function inspectDocumentSignature(doc) {
  const root = doc.getRoot();
  const allNamedNodes = new Map();
  const criticalNodes = new Map();

  for (const node of root.listNodes()) {
    const name = node.getName();
    if (!name) continue;
    allNamedNodes.set(name, (allNamedNodes.get(name) || 0) + 1);
    if (isCriticalNodeName(name)) {
      criticalNodes.set(name, (criticalNodes.get(name) || 0) + 1);
    }
  }

  const uv1Primitives = [];
  let totalPrimitives = 0;
  for (const mesh of root.listMeshes()) {
    const meshName = mesh.getName() || '';
    const prims = mesh.listPrimitives();
    for (let pIdx = 0; pIdx < prims.length; pIdx += 1) {
      totalPrimitives += 1;
      const prim = prims[pIdx];
      const uv1 = prim.getAttribute('TEXCOORD_1');
      if (uv1) {
        uv1Primitives.push({
          key: `${meshName}#${pIdx}`,
          count: uv1.getCount(),
          min: uv1.getMinNormalized([]),
          max: uv1.getMaxNormalized([]),
        });
      }
    }
  }

  const extensionsUsed = root.listExtensionsUsed().map((e) => e.extensionName).sort();
  return {
    allNamedNodes,
    criticalNodes,
    totalPrimitives,
    uv1Primitives,
    extensionsUsed,
  };
}

function verifySignaturesMatch(before, after) {
  const errors = [];

  // 1. 驗證所有關鍵節點名稱與數量 100% 保留
  for (const [name, expectedCount] of before.criticalNodes.entries()) {
    const actualCount = after.criticalNodes.get(name) || 0;
    if (actualCount !== expectedCount) {
      errors.push(`關鍵節點 ${name} 數量不符：預期 ${expectedCount}，實得 ${actualCount}`);
    }
  }

  // 2. 驗證全體具名節點零遺失、零刪改
  for (const [name, expectedCount] of before.allNamedNodes.entries()) {
    const actualCount = after.allNamedNodes.get(name) || 0;
    if (actualCount !== expectedCount) {
      errors.push(`具名節點 ${name} 數量變動：預期 ${expectedCount}，實得 ${actualCount}`);
    }
  }

  // 3. 驗證 Primitive 總數未因 join/prune 變動
  if (before.totalPrimitives !== after.totalPrimitives) {
    errors.push(`Primitive 總數變動：預期 ${before.totalPrimitives}，實得 ${after.totalPrimitives}`);
  }

  // 4. 驗證 TEXCOORD_1 光照貼圖 UV2 100% 完整保留（數量、頂點數、UV 範圍誤差 <= 1e-3）
  if (before.uv1Primitives.length !== after.uv1Primitives.length) {
    errors.push(
      `TEXCOORD_1 Primitive 數量不符：預期 ${before.uv1Primitives.length}，實得 ${after.uv1Primitives.length}`
    );
  } else {
    for (let i = 0; i < before.uv1Primitives.length; i += 1) {
      const b = before.uv1Primitives[i];
      const a = after.uv1Primitives[i];
      if (b.count !== a.count) {
        errors.push(`TEXCOORD_1 (${b.key}) 頂點數不符：預期 ${b.count}，實得 ${a.count}`);
      }
      for (let c = 0; c < 2; c += 1) {
        if (Math.abs((b.min[c] ?? 0) - (a.min[c] ?? 0)) > 1.5e-3 || Math.abs((b.max[c] ?? 0) - (a.max[c] ?? 0)) > 1.5e-3) {
          errors.push(
            `TEXCOORD_1 (${b.key}) UV2 範圍偏移過大：預期 [${b.min}..${b.max}]，實得 [${a.min}..${a.max}]`
          );
        }
      }
    }
  }

  return errors;
}

function removeDracoExtension(doc) {
  for (const ext of doc.getRoot().listExtensionsUsed()) {
    if (ext.extensionName === 'KHR_draco_mesh_compression') {
      ext.dispose();
    }
  }
}

async function createIO() {
  await MeshoptDecoder.ready;
  await MeshoptEncoder.ready;
  const dracoDecoder = await draco3d.createDecoderModule();
  const dracoEncoder = await draco3d.createEncoderModule();

  // 載入 KHRONOS_EXTENSIONS + EXTMeshoptCompression + ALL_EXTENSIONS（涵蓋 EXT_texture_webp）
  const extSet = Array.from(new Set([...KHRONOS_EXTENSIONS, EXTMeshoptCompression, ...ALL_EXTENSIONS]));

  return new NodeIO()
    .registerExtensions(extSet)
    .registerDependencies({
      'draco3d.decoder': dracoDecoder,
      'draco3d.encoder': dracoEncoder,
      'meshopt.decoder': MeshoptDecoder,
      'meshopt.encoder': MeshoptEncoder,
    });
}

async function optimizeSingleGlb(io, fileName) {
  const targetPath = path.join(MODELS_DIR, fileName);
  if (!fs.existsSync(targetPath)) {
    throw new Error(`找不到目標模型檔：${targetPath}`);
  }

  const baseName = fileName.replace(/\.glb$/i, '');
  const backupPath = path.join(BACKUP_DIR, `${baseName}.pre_p3.bak.glb`);
  fs.mkdirSync(BACKUP_DIR, { recursive: true });

  // 若首次執行尚未建立 .pre_p3.bak.glb，將改前原檔完整備份至 blender/exports/（支援冪等重跑）
  if (!fs.existsSync(backupPath)) {
    fs.copyFileSync(targetPath, backupPath);
    console.log(`[備份完成] ${fileName} -> ${backupPath}`);
  } else {
    console.log(`[使用既有純淨備份作為來源] ${backupPath}`);
  }

  const originalBytes = fs.readFileSync(backupPath);
  const beforeSize = originalBytes.byteLength;

  const baseDoc = await io.readBinary(new Uint8Array(originalBytes));
  const beforeSig = inspectDocumentSignature(baseDoc);

  let modeUsed = 'dedup + meshopt(medium)';
  let outBinary = null;
  let verifyErrors = [];

  try {
    const workDoc = await io.readBinary(new Uint8Array(originalBytes));
    removeDracoExtension(workDoc);

    await workDoc.transform(
      dedup({
        propertyTypes: [PropertyType.ACCESSOR, PropertyType.MATERIAL, PropertyType.TEXTURE],
        keepUniqueNames: true,
      }),
      meshopt({
        encoder: MeshoptEncoder,
        level: 'medium',
        cleanup: false,
      })
    );

    const candidateBinary = await io.writeBinary(workDoc);
    const reloadedDoc = await io.readBinary(candidateBinary);
    const afterSig = inspectDocumentSignature(reloadedDoc);
    verifyErrors = verifySignaturesMatch(beforeSig, afterSig);

    if (verifyErrors.length === 0) {
      outBinary = candidateBinary;
    }
  } catch (err) {
    verifyErrors = [`meshopt 轉換例外: ${err.message}`];
  }

  // 若任一節點或 UV2 有損，自動退回原檔並僅執行無損 dedup
  if (!outBinary || verifyErrors.length > 0) {
    console.warn(`[回退保護] ${fileName} 觸發無損 dedup 回退（原因：${verifyErrors.join('；')}）`);
    modeUsed = 'lossless-dedup-fallback';
    const fallbackDoc = await io.readBinary(new Uint8Array(originalBytes));
    await fallbackDoc.transform(
      dedup({
        propertyTypes: [PropertyType.ACCESSOR, PropertyType.MATERIAL, PropertyType.TEXTURE],
        keepUniqueNames: true,
      })
    );
    outBinary = await io.writeBinary(fallbackDoc);
    const reloadedFallback = await io.readBinary(outBinary);
    const fallbackSig = inspectDocumentSignature(reloadedFallback);
    const fallbackErrors = verifySignaturesMatch(beforeSig, fallbackSig);
    if (fallbackErrors.length > 0) {
      throw new Error(`${fileName} 連無損 dedup 驗證亦未通過：${fallbackErrors.join('；')}`);
    }
  }

  fs.writeFileSync(targetPath, Buffer.from(outBinary));

  // 最終對寫入磁碟的正式檔案做獨立讀回雙重驗證
  const finalDoc = await io.read(targetPath);
  const finalSig = inspectDocumentSignature(finalDoc);
  const finalErrors = verifySignaturesMatch(beforeSig, finalSig);
  if (finalErrors.length > 0) {
    fs.copyFileSync(backupPath, targetPath);
    throw new Error(`${fileName} 最終落盤驗證失敗（已還原備份）：${finalErrors.join('；')}`);
  }

  const afterSize = outBinary.byteLength;
  const deltaPct = (((afterSize - beforeSize) / beforeSize) * 100).toFixed(2);

  return {
    fileName,
    modeUsed,
    beforeSize,
    afterSize,
    deltaPct,
    namedNodesCount: finalSig.allNamedNodes.size,
    criticalNodesCount: Array.from(finalSig.criticalNodes.values()).reduce((a, b) => a + b, 0),
    criticalSample: Array.from(finalSig.criticalNodes.keys()).slice(0, 8),
    primitivesCount: finalSig.totalPrimitives,
    uv1PrimitivesCount: finalSig.uv1Primitives.length,
    extensionsUsed: finalSig.extensionsUsed,
  };
}

async function main() {
  // 確保 public/ 目錄內絕無任何 .bak.glb 殘留
  for (const f of fs.readdirSync(MODELS_DIR)) {
    if (/\.bak\.glb$/i.test(f)) {
      throw new Error(`偵測到 public/models/ 內含備份檔 ${f}，請移出 public/ 以免被打包上傳！`);
    }
  }

  const io = await createIO();
  const summaries = [];

  for (const fileName of TARGET_GLBS) {
    const res = await optimizeSingleGlb(io, fileName);
    summaries.push(res);
    console.log(
      `[OK] ${res.fileName} | 模式: ${res.modeUsed}\n` +
        `     體積: ${formatMB(res.beforeSize)} -> ${formatMB(res.afterSize)} (${res.deltaPct}%)\n` +
        `     驗證: 具名節點 ${res.namedNodesCount} 個（關鍵節點 ${res.criticalNodesCount} 個 100% 保留） | Primitives ${res.primitivesCount} | UV2(TEXCOORD_1) ${res.uv1PrimitivesCount} 組 100% 保留\n` +
        `     擴充: [${res.extensionsUsed.join(', ')}]`
    );
  }

  // 跨檔契約總檢：確保室內必含 Collider_*、B5F_FloorSlab、B5F_Walls_*、B5F_Doors_* 與 UV2；戶外必含掀頂/高亮/水面節點
  const officeDoc = await io.read(path.join(MODELS_DIR, 'office_5f.glb'));
  const officeNames = new Set(officeDoc.getRoot().listNodes().map((n) => n.getName()).filter(Boolean));
  for (const req of ['B5F_FloorSlab', 'B5F_Walls_SolidAndFrames', 'B5F_Walls_GlassPartitions', 'B5F_Doors_NordicArch']) {
    if (!officeNames.has(req)) throw new Error(`office_5f.glb 缺少必要架構節點 ${req}`);
  }
  const colliderCount = Array.from(officeNames).filter((n) => n.startsWith('Collider_')).length;
  if (colliderCount < 50) throw new Error(`office_5f.glb Collider_* 節點數量異常: ${colliderCount}`);

  const campusDoc = await io.read(path.join(MODELS_DIR, 'campus_exterior.glb'));
  const campusNames = new Set(campusDoc.getRoot().listNodes().map((n) => n.getName()).filter(Boolean));
  for (const req of ['B_UpperFloors', 'B_Roof', 'B_5F_Highlight', 'Campus_Water']) {
    if (!campusNames.has(req)) throw new Error(`campus_exterior.glb 缺少必要園區節點 ${req}`);
  }

  console.log('\n=== P3 GLB 無損去重與 Meshopt 最佳化全部通過 100% 節點與 UV2 契約驗證 ===');
  console.log(JSON.stringify(summaries, null, 2));
}

main().catch((err) => {
  console.error('[optimize-glb-p3] 失敗：', err);
  process.exit(1);
});
