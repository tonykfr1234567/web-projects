import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FALLBACK_MANIFEST, normalizeManifest } from '../data/fallbackManifest.js';
import { detectMobileDevice } from './constants.js';

/**
 * v9.2 P3：建立 128×128 可無縫平鋪（RepeatWrapping）的程序化微顆粒法線 DataTexture，
 * 供近距 30 公分貼近觀看原本無 normalMap 的室內灰泥牆／門框／櫃體霧面材質時呈現細膩真實觸感。
 */
function createSeamlessMicroGrainNormalMap(size = 128) {
  const mask = size - 1;
  const hash2D = (ix, iy, seed) => {
    const x = ix & mask;
    const y = iy & mask;
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) >>> 0;
    n = Math.imul(n, 1274126177) >>> 0;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
  };

  const samplePeriodicValueNoise = (fx, fy, cellStep, seed) => {
    const period = Math.max(1, Math.floor(size / cellStep));
    const gx = fx / cellStep;
    const gy = fy / cellStep;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const tx = gx - x0;
    const ty = gy - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);

    const ix0 = ((x0 % period) + period) % period;
    const iy0 = ((y0 % period) + period) % period;
    const ix1 = (ix0 + 1) % period;
    const iy1 = (iy0 + 1) % period;

    const v00 = hash2D(ix0, iy0, seed);
    const v10 = hash2D(ix1, iy0, seed);
    const v01 = hash2D(ix0, iy1, seed);
    const v11 = hash2D(ix1, iy1, seed);

    const nx0 = v00 + (v10 - v00) * sx;
    const nx1 = v01 + (v11 - v01) * sx;
    return nx0 + (nx1 - nx0) * sy;
  };

  // 三頻段疊加：高頻微砂粒 + 中頻礦物灰泥肌理 + 平緩塗層微起伏（邊界 100% 週期無縫）
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const fine = hash2D(x, y, 17) * 0.46;
      const mid = samplePeriodicValueNoise(x, y, 2, 53) * 0.36;
      const soft = samplePeriodicValueNoise(x, y, 4, 97) * 0.18;
      heights[y * size + x] = fine + mid + soft;
    }
  }

  const data = new Uint8Array(size * size * 4);
  const bumpGain = 0.85;
  for (let y = 0; y < size; y += 1) {
    const ym1 = (y - 1 + size) & mask;
    const yp1 = (y + 1) & mask;
    for (let x = 0; x < size; x += 1) {
      const xm1 = (x - 1 + size) & mask;
      const xp1 = (x + 1) & mask;
      const dhx = (heights[y * size + xp1] - heights[y * size + xm1]) * bumpGain;
      const dhy = (heights[yp1 * size + x] - heights[ym1 * size + x]) * bumpGain;
      const nx = -dhx;
      const ny = -dhy;
      const nz = 1.0;
      const invLen = 1.0 / Math.hypot(nx, ny, nz);
      const offset = (y * size + x) * 4;
      data[offset] = Math.max(0, Math.min(255, Math.round((nx * invLen * 0.5 + 0.5) * 255)));
      data[offset + 1] = Math.max(0, Math.min(255, Math.round((ny * invLen * 0.5 + 0.5) * 255)));
      data[offset + 2] = Math.max(0, Math.min(255, Math.round((nz * invLen * 0.5 + 0.5) * 255)));
      data[offset + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.name = 'Procedural_MicroPlaster_Normal128';
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function yieldToPaint() {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(() => window.setTimeout(resolve, 16));
    } else {
      setTimeout(resolve, 16);
    }
  });
}

function deriveMobileAssetUrl(url) {
  if (!url || typeof url !== 'string') return null;
  if (url.endsWith('sky_nordic_4k_hdri.png')) {
    return url.replace('sky_nordic_4k_hdri.png', 'sky_nordic_mobile.webp');
  }
  if (url.endsWith('.glb')) {
    return url.replace(/\.glb$/i, '_mobile.glb');
  }
  if (url.endsWith('.webp') && !url.endsWith('_mobile.webp')) {
    return url.replace(/\.webp$/i, '_mobile.webp');
  }
  return null;
}

/**
 * 雙段漸進式 3D 模型載入器（對齊 #10 B 棟 5F 契約，支援行動端低顯存版自動分流）：
 * 1. 讀取 /models/scene_manifest.json
 * 2. 優先載入 office_5f.glb，再載入 campus_exterior.glb（行動端自動切換 _mobile.glb 並限制單條 Draco Worker，解完即釋放 WASM 記憶體）
 * 3. 若正式 GLB 尚未放置，自動建構等比（104m×41m、5F=19.2m）北歐預覽場景供完整驗收
 */
export class ModelLoader {
  constructor() {
    this.isMobile = detectMobileDevice();
    this.dracoLoader = new DRACOLoader();
    this.dracoLoader.setDecoderPath('/draco/');
    this.dracoLoader.setDecoderConfig({ type: 'wasm' });
    if (this.isMobile && typeof this.dracoLoader.setWorkerLimit === 'function') {
      // 行動端嚴格鎖定 1 條 Draco WASM Worker（避免預設 4 條同時吃掉 ~100 MB RAM 觸發 iOS WebKit 重載）
      this.dracoLoader.setWorkerLimit(1);
    }

    this.gltfLoader = new GLTFLoader();
    this.gltfLoader.setDRACOLoader(this.dracoLoader);
    this.gltfLoader.setMeshoptDecoder(MeshoptDecoder);
    this._microDetailNormalMap = null;
  }

  _getMicroDetailNormalMap(maxAnisotropy = 4) {
    if (!this._microDetailNormalMap) {
      this._microDetailNormalMap = createSeamlessMicroGrainNormalMap(128);
      this._microDetailNormalMap.anisotropy = Math.min(maxAnisotropy, 4);
    }
    return this._microDetailNormalMap;
  }

  async loadAll(sceneManager, onProgress = () => {}, waterAnimator = null) {
    const useMobileAssets = Boolean(this.isMobile || sceneManager?.isMobile);
    const maxAnisotropy = Math.min(16, sceneManager?.renderer?.capabilities?.getMaxAnisotropy?.() || 8);
    onProgress(16, '正在讀取空間清單與碰撞資訊…');
    await yieldToPaint();

    let manifestRaw = null;
    let manifestFound = false;
    try {
      const res = await fetch('/models/scene_manifest.json', { cache: 'no-cache' });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        manifestRaw = await res.json();
        manifestFound = true;
      }
    } catch {
      manifestFound = false;
    }

    const manifest = normalizeManifest(
      manifestFound ? { ...manifestRaw, isFallback: false } : FALLBACK_MANIFEST
    );

    sceneManager.configureFromManifest(manifest);

    // 階段一：載入 B 棟 5F 室內模型（行動端優先載入 1.67 MB / 27.9 MB VRAM 行動輕量版）
    onProgress(22, `正在載入 B 棟 ${manifest.meta.floorShort} 北歐辦公室模型…`);
    await yieldToPaint();
    let interiorLoaded = false;
    let mobileInteriorUsed = false;
    const interiorMobileUrl = useMobileAssets ? deriveMobileAssetUrl(manifest.models.interior) : null;
    let interiorResult = interiorMobileUrl
      ? await this._tryLoadGlb(interiorMobileUrl, (ratio) => {
          onProgress(22 + Math.round(ratio * 36), `正在載入 B 棟 ${manifest.meta.floorShort} 行動輕量模型…`);
        })
      : null;
    if (interiorResult) {
      mobileInteriorUsed = true;
    } else {
      interiorResult = await this._tryLoadGlb(manifest.models.interior, (ratio) => {
        onProgress(22 + Math.round(ratio * 36), `正在載入 B 棟 ${manifest.meta.floorShort} 北歐辦公室模型…`);
      });
    }

    if (interiorResult) {
      this._prepareLoadedModel(interiorResult.scene, useMobileAssets, maxAnisotropy, true);
      sceneManager.officeGroup.add(interiorResult.scene);
      interiorResult = null;
      interiorLoaded = true;
      // 讓背景動畫先順暢繪製一幀並回收暫存緩衝，再接續載入第二份模型
      await yieldToPaint();
      if (useMobileAssets) {
        await new Promise((r) => setTimeout(r, 60));
      }
    } else {
      onProgress(52, '尚未偵測到正式室內 GLB，正在建立北歐測試場景…');
      const fallbackInterior = this._buildFallbackInterior(manifest);
      this._prepareLoadedModel(fallbackInterior, useMobileAssets, maxAnisotropy, true);
      sceneManager.officeGroup.add(fallbackInterior);
    }

    // 階段二：載入北歐智慧科技園區戶外模型（行動端優先載入 1.03 MB / 34.8 MB VRAM 行動輕量版）
    onProgress(60, '正在載入北歐智慧科技園區外觀…');
    await yieldToPaint();
    let exteriorLoaded = false;
    let mobileExteriorUsed = false;
    const exteriorMobileUrl = useMobileAssets ? deriveMobileAssetUrl(manifest.models.exterior) : null;
    let exteriorResult = exteriorMobileUrl
      ? await this._tryLoadGlb(exteriorMobileUrl, (ratio) => {
          onProgress(60 + Math.round(ratio * 22), '正在載入北歐示範園區行動輕量外觀…');
        })
      : null;
    if (exteriorResult) {
      mobileExteriorUsed = true;
    } else {
      exteriorResult = await this._tryLoadGlb(manifest.models.exterior, (ratio) => {
        onProgress(60 + Math.round(ratio * 22), '正在載入北歐智慧科技園區外觀…');
      });
    }

    if (exteriorResult) {
      this._prepareLoadedModel(exteriorResult.scene, useMobileAssets, maxAnisotropy);
      sceneManager.campusGroup.add(exteriorResult.scene);
      exteriorLoaded = true;
      await yieldToPaint();
    } else {
      onProgress(82, '尚未偵測到園區 GLB，正在建立示範園區等比預覽…');
      sceneManager.campusGroup.add(this._buildFallbackCampus(manifest));
    }

    // 雙 GLB 幾何解碼完成後立刻釋放 Draco WASM Worker，將記憶體歸還系統（對 iOS Safari／WKWebView 至關重要）
    try {
      this.dracoLoader.dispose();
    } catch {
      // 忽略清理例外
    }

    // 階段三：循序掛載天空球 HDRI、Blender Cycles 烘焙光追 Lightmap 與生態水池動態水波（每步讓出畫面幀避免瞬卡）
    onProgress(85, useMobileAssets ? '正在啟用行動輕量天空反射…' : '正在啟用 4K 天空環境反射…');
    await yieldToPaint();
    let hdriLoaded = false;
    let lightmapCount = 0;

    if (useMobileAssets) {
      const mobileSkyUrl = deriveMobileAssetUrl(manifest.skyHdri);
      hdriLoaded = (mobileSkyUrl && (await sceneManager.loadSkyHdri(mobileSkyUrl))) || false;
      if (!hdriLoaded) {
        hdriLoaded = await sceneManager.loadSkyHdri(manifest.skyHdri);
      }
    } else {
      hdriLoaded = await sceneManager.loadSkyHdri(manifest.skyHdri);
    }

    onProgress(90, '正在掛載 Cycles 光追烘焙貼圖與水波…');
    await yieldToPaint();
    lightmapCount = await this._applyBakedLightmaps(
      sceneManager.officeGroup,
      sceneManager.campusGroup,
      manifest,
      useMobileAssets
    );

    if (lightmapCount > 0) {
      sceneManager.setLightmapActive(true);
    }
    if (waterAnimator) {
      await yieldToPaint();
      // 行動端直接使用超輕量 256px 程序水波法線（0.33 MB），桌機維持 1024px 實景法線貼圖
      await waterAnimator.enhanceCampusWater(
        sceneManager.campusGroup,
        useMobileAssets ? null : manifest.waterNormal,
        useMobileAssets
      );
    }

    // v9.0 P0：將數千個同材質靜態家具／樹木／街景小物件合併為低呼叫批次網格，同時於 Layer 2 保留原始家具獨立射線包圍盒
    this._batchStaticSceneMeshes(sceneManager.officeGroup, sceneManager.campusGroup, useMobileAssets);

    // 綁定可掀頂隱藏之 B_UpperFloors / B_Roof 與 5F 高亮光條 B_5F_Highlight
    sceneManager.indexSceneNodes(manifest.cutawayNodes, manifest.highlightNode);

    const usedFallback = !(interiorLoaded && exteriorLoaded);
    onProgress(94, usedFallback ? '北歐預覽場景就緒…' : '3D 模型與光追貼圖就緒，正在配置 69 位北歐示範同仁…');
    await yieldToPaint();

    return {
      manifest,
      usedFallback,
      interiorLoaded,
      exteriorLoaded,
      hdriLoaded,
      lightmapCount,
      mobileAssetMode: Boolean(useMobileAssets && (mobileInteriorUsed || mobileExteriorUsed)),
    };
  }

  /**
   * 自動讀取 scene_manifest.json 的 lightmaps 宣告，將 RTX 3070 Cycles 烘焙之 AO/GI 貼圖掛載至 UV2（channel 1）。
   * 支援三種契約結構：陣列 [{ url, targets, intensity }]、節點鍵值表 { NodeName: url }、或雙檔鍵值 { floorCeil, walls }。
   */
  async _applyBakedLightmaps(officeGroup, campusGroup, manifest, useMobileAssets = false) {
    const raw = manifest.lightmaps;
    if (!raw) return 0;

    const specs = [];
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (item?.url) {
          const rawNightUrl =
            typeof item.nightUrl === 'string' && item.nightUrl.trim() ? item.nightUrl.trim() : null;
          specs.push({
            url: item.url.startsWith('./') ? `/${item.url.slice(2)}` : item.url,
            nightUrl: rawNightUrl
              ? rawNightUrl.startsWith('./')
                ? `/${rawNightUrl.slice(2)}`
                : rawNightUrl
              : null,
            targets: Array.isArray(item.targets) ? item.targets : ['*'],
            intensity: Number.isFinite(Number(item.intensity)) ? Number(item.intensity) : 1.05,
            nightIntensity: Number.isFinite(Number(item.nightIntensity)) ? Number(item.nightIntensity) : 1.15,
          });
        }
      }
    } else if (typeof raw === 'object') {
      const baseIntensity = Number.isFinite(Number(raw.intensity)) ? Number(raw.intensity) : 1.05;
      for (const [key, val] of Object.entries(raw)) {
        if (key === 'intensity' || typeof val !== 'string') continue;
        const url = val.startsWith('./') ? `/${val.slice(2)}` : val;
        if (key === 'floorCeil') {
          specs.push({ url, nightUrl: null, targets: ['Floor', 'Slab', 'Ceiling', 'B_UpperFloors'], intensity: baseIntensity, nightIntensity: 1.15 });
        } else if (key === 'walls') {
          specs.push({ url, nightUrl: null, targets: ['Wall', 'Column', 'Core'], intensity: baseIntensity, nightIntensity: 1.15 });
        } else {
          specs.push({ url, nightUrl: null, targets: [key], intensity: baseIntensity, nightIntensity: 1.15 });
        }
      }
    }

    if (specs.length === 0) return 0;

    let appliedMeshes = 0;
    const loader = new THREE.TextureLoader();

    for (const spec of specs) {
      const mobileUrl = useMobileAssets ? deriveMobileAssetUrl(spec.url) : null;
      let tex = mobileUrl ? await this._tryLoadLightmapTexture(loader, mobileUrl) : null;
      if (!tex) {
        tex = await this._tryLoadLightmapTexture(loader, spec.url);
      }
      if (!tex) continue;

      let nightTex = null;
      if (spec.nightUrl) {
        const mobileNightUrl = useMobileAssets ? deriveMobileAssetUrl(spec.nightUrl) : null;
        nightTex = mobileNightUrl ? await this._tryLoadLightmapTexture(loader, mobileNightUrl) : null;
        if (!nightTex) {
          nightTex = await this._tryLoadLightmapTexture(loader, spec.nightUrl);
        }
      }

      const applyToRoot = (root) => {
        root.traverse((obj) => {
          if (!obj.isMesh || !obj.geometry?.attributes?.uv1) return;
          const lineageParts = [];
          let cur = obj;
          while (cur && cur !== root) {
            if (cur.name) lineageParts.push(cur.name);
            cur = cur.parent;
          }
          const nameLower = lineageParts.join(' ').toLowerCase();
          const matched = spec.targets.some(
            (t) => t === '*' || nameLower.includes(String(t).toLowerCase())
          );
          if (!matched) return;

          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (!m || m.transparent || m.opacity < 0.85) return;
            if ('lightMap' in m) {
              m.lightMap = tex;
              m.lightMapIntensity = spec.intensity;
              m.userData.__dayLightMap = tex;
              m.userData.__baseLightMapIntensity = spec.intensity;
              if (nightTex) {
                m.userData.__nightLightMap = nightTex;
                m.userData.__nightLightMapIntensity = spec.nightIntensity || 1.15;
              }
              m.needsUpdate = true;
              appliedMeshes += 1;
            }
          });
        });
      };

      applyToRoot(officeGroup);
      applyToRoot(campusGroup);
    }

    return appliedMeshes;
  }

  async _tryLoadLightmapTexture(loader, url) {
    if (!url) return null;
    const versionedUrl = url.includes('?') ? `${url}&v=69` : `${url}?v=69`;
    try {
      const head = await fetch(versionedUrl, { method: 'HEAD', cache: 'no-cache' });
      const ct = (head.headers.get('content-type') || '').toLowerCase();
      if (!head.ok || ct.includes('text/html')) return null;

      return await new Promise((resolve) => {
        loader.load(
          versionedUrl,
          (tex) => {
            tex.flipY = false;
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.channel = 1;
            tex.needsUpdate = true;
            resolve(tex);
          },
          undefined,
          () => resolve(null)
        );
      });
    } catch {
      return null;
    }
  }

  async _tryLoadGlb(url, onProgress) {
    if (!url) return null;
    const versionedUrl = url.includes('?') ? `${url}&v=69` : `${url}?v=69`;
    try {
      const probe = await fetch(versionedUrl, { method: 'HEAD', cache: 'no-cache' });
      const contentType = (probe.headers.get('content-type') || '').toLowerCase();
      if (!probe.ok || contentType.includes('text/html')) {
        return null;
      }

      return await new Promise((resolve) => {
        this.gltfLoader.load(
          versionedUrl,
          (gltf) => resolve(gltf),
          (event) => {
            if (event.lengthComputable && event.total > 0) {
              onProgress(Math.min(1, event.loaded / event.total));
            }
          },
          () => resolve(null)
        );
      });
    } catch {
      return null;
    }
  }

  _prepareLoadedModel(root, isMobile = false, maxAnisotropy = 8, isInterior = false) {
    const texKeys = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'];
    const microNormalTex = isInterior ? this._getMicroDetailNormalMap(isMobile ? 2 : maxAnisotropy) : null;
    const oakNormalRe = /(natural_oak|oak_wallpanel|oak_trim|nordicoak|wood_slat|wood_wallpanel|plank|parquet)/i;
    const skipMicroNormalRe = /(glass|curtain|highlight|screen|light|led|tv|whiteboard|mirror|chrome|collider|water)/i;

    root.traverse((obj) => {
      if (String(obj.name || '').startsWith('Collider_') || String(obj.parent?.name || '').startsWith('Collider_')) {
        obj.visible = false;
        obj.castShadow = false;
        obj.receiveShadow = false;
        return;
      }
      if (!obj.isMesh) return;
      const hasUv0 = Boolean(obj.geometry?.attributes?.uv);
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      let isTranslucentGlass = false;
      mats.forEach((m) => {
        if (!m) return;
        for (const tk of texKeys) {
          if (!m[tk]) continue;
          if (isMobile) {
            if (m[tk].anisotropy > 2) m[tk].anisotropy = 2;
          } else if (m[tk].anisotropy < maxAnisotropy) {
            m[tk].anisotropy = maxAnisotropy;
            m[tk].needsUpdate = true;
          }
        }
        const name = String(m.name || '').toLowerCase();
        const isGlass =
          m.transparent ||
          (m.transmission && m.transmission > 0.25) ||
          m.opacity < 0.85 ||
          /glass|curtain|highlight/i.test(name);
        if (isGlass) {
          isTranslucentGlass = true;
          if (m.opacity < 0.9) {
            m.depthWrite = false;
          }
        }

        // v9.2 P3 近距 30cm 微細節表面法線質感：
        // 1. 已有專屬 PBR normalMap 的原木地板與原木護牆板，微調 normalScale 至清晰溫潤的 1.12
        // 2. 原本沒有 normalMap 的室內灰泥牆／門框／櫃體霧面標準材質，自動補掛 128×128 無縫微顆粒法線 (0.08, 0.08)
        if (isInterior && m.isMeshStandardMaterial && !isGlass) {
          if (m.normalMap) {
            if (
              m.normalMap !== microNormalTex &&
              (oakNormalRe.test(name) || (/oak|wood/i.test(name) && /floor|wall|panel|trim|door|slat/i.test(name)))
            ) {
              if (m.normalScale) {
                m.normalScale.set(1.12, 1.12);
              } else {
                m.normalScale = new THREE.Vector2(1.12, 1.12);
              }
            }
          } else if (
            microNormalTex &&
            hasUv0 &&
            !m.transparent &&
            (m.opacity === undefined || m.opacity >= 0.95) &&
            (m.roughness === undefined || m.roughness >= 0.35) &&
            (m.metalness === undefined || m.metalness < 0.72) &&
            !skipMicroNormalRe.test(name)
          ) {
            m.normalMap = microNormalTex;
            if (m.normalScale) {
              m.normalScale.set(0.08, 0.08);
            } else {
              m.normalScale = new THREE.Vector2(0.08, 0.08);
            }
            m.needsUpdate = true;
          }
        }

        // 依北歐 5 大實景元素規格分級調校 envMapIntensity，拉開木地板半亮×白烤漆高光×霧牆地毯極霧之反差
        if ('envMapIntensity' in m) {
          if (isGlass || /lacquer|gloss|chrome|metal|alum|steel|mirror/i.test(name) || (m.roughness !== undefined && m.roughness < 0.22)) {
            m.envMapIntensity = 1.35;
          } else if (/natural_oak|oak_wallpanel|oak_trim|microcement/i.test(name)) {
            // 北歐自然白橡原木地坪與直紋原木護牆板：柔和溫潤木油緞光，保留豐富天然木紋絕不泛白
            m.envMapIntensity = /wallpanel|trim/i.test(name) ? 0.36 : 0.46;
          } else if (/wood|oak|plank|floor|marble|carrara|terrazzo|stone|tile|counter/i.test(name)) {
            m.envMapIntensity = 0.78;
          } else if (/wall|plaster|clay|brick|carpet|fabric|sofa|cloth|linen|leaf|plant|foliage|tree|lawn/i.test(name) || (m.roughness !== undefined && m.roughness > 0.78)) {
            m.envMapIntensity = 0.20;
          } else {
            m.envMapIntensity = 0.65;
          }
        }
      });
      obj.castShadow = !isTranslucentGlass;
      obj.receiveShadow = true;
    });
  }

  _mergeStaticMeshList(meshes, targetContainer, namePrefix, extraUserData = {}) {
    if (!meshes || meshes.length < 2) return [];
    targetContainer.updateWorldMatrix(true, false);
    const invParent = targetContainer.matrixWorld.clone().invert();
    const buckets = new Map();

    for (const mesh of meshes) {
      if (!mesh.geometry || Array.isArray(mesh.material) || !mesh.material) continue;
      const attrNames = Object.keys(mesh.geometry.attributes).sort().join(',');
      if (!attrNames.includes('position')) continue;
      const isIndexed = Boolean(mesh.geometry.index);
      const key = `${mesh.material.uuid}|${isIndexed ? 'idx' : 'non'}|${attrNames}|${mesh.castShadow ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
      if (!buckets.has(key)) {
        buckets.set(key, {
          material: mesh.material,
          castShadow: mesh.castShadow,
          receiveShadow: mesh.receiveShadow,
          items: [],
        });
      }
      buckets.get(key).items.push(mesh);
    }

    const created = [];
    const relMat = new THREE.Matrix4();
    const ensureFloat32Attributes = (geo) => {
      for (const [attrName, attr] of Object.entries(geo.attributes)) {
        if (!attr || (!attr.normalized && attr.array instanceof Float32Array)) continue;
        if (attr.isInterleavedBufferAttribute || attr.normalized || !(attr.array instanceof Float32Array)) {
          const itemSize = attr.itemSize;
          const count = attr.count;
          const out = new Float32Array(count * itemSize);
          for (let i = 0; i < count; i += 1) {
            const base = i * itemSize;
            out[base] = attr.getX(i);
            if (itemSize > 1) out[base + 1] = attr.getY(i);
            if (itemSize > 2) out[base + 2] = attr.getZ(i);
            if (itemSize > 3) out[base + 3] = attr.getW(i);
          }
          geo.setAttribute(attrName, new THREE.BufferAttribute(out, itemSize, false));
        }
      }
    };

    for (const bucket of buckets.values()) {
      if (bucket.items.length < 2) continue;
      const clones = [];
      for (const m of bucket.items) {
        const g = m.geometry.clone();
        ensureFloat32Attributes(g);
        relMat.multiplyMatrices(invParent, m.matrixWorld);
        g.applyMatrix4(relMat);
        clones.push({ geo: g, source: m });
      }
      let mergedGeo = null;
      try {
        mergedGeo = mergeGeometries(clones.map((c) => c.geo), false);
      } catch {
        mergedGeo = null;
      }
      for (const c of clones) c.geo.dispose();
      if (!mergedGeo) continue;

      mergedGeo.computeBoundingBox();
      mergedGeo.computeBoundingSphere();
      const matLabel = String(bucket.material.name || 'Mat').replace(/[^a-zA-Z0-9_]/g, '_');
      const mergedMesh = new THREE.Mesh(mergedGeo, bucket.material);
      mergedMesh.name = `${namePrefix}_${matLabel}`;
      mergedMesh.castShadow = bucket.castShadow;
      mergedMesh.receiveShadow = bucket.receiveShadow;
      Object.assign(mergedMesh.userData, extraUserData);
      targetContainer.add(mergedMesh);
      created.push({ mergedMesh, sources: bucket.items });
    }
    return created;
  }

  _batchStaticSceneMeshes(officeGroup, campusGroup, isMobile = false) {
    const getLineage = (obj, stopRoot) => {
      const parts = [];
      let cur = obj;
      while (cur && cur !== stopRoot) {
        if (cur.name) parts.push(cur.name);
        cur = cur.parent;
      }
      return parts.join(' ');
    };

    // 1. 5F 室內：保留結構樓板／柱牆／門組獨立，將約 1,930 個靜態辦公家具子網格按材質合併為 ~50 個渲染批次，
    //    原家具移至 Layer 2（WebGL 與陰影圖 0 繪製呼叫，但 StreetViewSystem 射線仍 100% 精準命中原單張桌椅包圍盒！）
    if (officeGroup) {
      officeGroup.updateWorldMatrix(true, true);
      const archKeepRe = /(Collider_|B5F_FloorSlab|B5F_StructuralColumns|Rev4_GlassBrickScreen|B5F_Walls_|B5F_Doors_|Water)/i;
      const furnitureCandidates = [];
      officeGroup.traverse((obj) => {
        if (!obj.isMesh || !obj.visible || Array.isArray(obj.material)) return;
        const lineage = getLineage(obj, officeGroup);
        if (archKeepRe.test(lineage)) return;
        furnitureCandidates.push(obj);
      });

      if (furnitureCandidates.length >= 2) {
        const batchGroup = new THREE.Group();
        batchGroup.name = 'B5F_BatchedFurniture_RenderGroup';
        officeGroup.add(batchGroup);
        const batches = this._mergeStaticMeshList(
          furnitureCandidates,
          batchGroup,
          'B5F_MergedFurn',
          { __skipStreetRaycast: true }
        );
        for (const b of batches) {
          for (const src of b.sources) {
            src.layers.set(2);
            if (isMobile && src.geometry) {
              // 行動端僅保留射線所需的 position/index，省下額外屬性記憶體
              src.geometry = src.geometry.clone();
              for (const k of Object.keys(src.geometry.attributes)) {
                if (k !== 'position') src.geometry.deleteAttribute(k);
              }
            }
          }
        }
      }
    }

    // 2. 1F 戶外園區：將 Campus_NativeTrees、Campus_StreetLife 與靜態建築外殼按材質合併並移除碎網格（保留掀頂、高亮、水面與可行走道路獨立）
    if (campusGroup) {
      campusGroup.updateWorldMatrix(true, true);
      // v14.2 徹底修復戶外斑馬線與綠色穿越道深度衝突（Z-Fighting 閃爍）
      campusGroup.traverse((obj) => {
        if (!obj.isMesh || !obj.material) return;
        const nm = `${obj.name || ''} ${obj.material?.name || ''}`.toLowerCase();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        if (/(zebra|crosswalk|stripe|marking|road_line|lane|white_line|arrow)/.test(nm)) {
          obj.position.y += 0.026;
          for (const m of mats) {
            m.polygonOffset = true;
            m.polygonOffsetFactor = -3;
            m.polygonOffsetUnits = -3;
          }
        } else if (/(green_cross|cross_pad|ped_green|green_walk|crosswalk_bg)/.test(nm)) {
          obj.position.y += 0.012;
          for (const m of mats) {
            m.polygonOffset = true;
            m.polygonOffsetFactor = -1;
            m.polygonOffsetUnits = -1;
          }
        } else if (/(landscape_roads|road)/.test(nm)) {
          // 檢查是否為綠色穿越道底板或白色標線（依材質顏色自動分層，確保所有 GLB 命名都適用）
          const c = mats[0]?.color;
          if (c) {
            const isGreenPad = c.g > 0.35 && c.g > c.r * 1.4 && c.g > c.b * 1.1;
            const isWhiteStripe = c.r > 0.78 && c.g > 0.78 && c.b > 0.78;
            if (isWhiteStripe) {
              obj.position.y += 0.026;
              for (const m of mats) {
                m.polygonOffset = true;
                m.polygonOffsetFactor = -3;
                m.polygonOffsetUnits = -3;
              }
            } else if (isGreenPad) {
              obj.position.y += 0.012;
              for (const m of mats) {
                m.polygonOffset = true;
                m.polygonOffsetFactor = -1;
                m.polygonOffsetUnits = -1;
              }
            }
          }
        }
      });

      const propRe = /(Campus_NativeTrees|Campus_StreetLife|B_LowerFloors|Campus_Buildings_ACD)/i;
      const specialSkipRe = /(Collider_|B_UpperFloors|B_Roof|B_5F_Highlight|Water|Landscape_Roads)/i;
      const propCandidates = [];
      campusGroup.traverse((obj) => {
        if (!obj.isMesh || !obj.visible || Array.isArray(obj.material)) return;
        const lineage = getLineage(obj, campusGroup);
        if (specialSkipRe.test(lineage) || !propRe.test(lineage)) return;
        propCandidates.push(obj);
      });

      if (propCandidates.length >= 2) {
        const campusBatchGroup = new THREE.Group();
        campusBatchGroup.name = 'Campus_Batched_Tree_Car_Bench_Props';
        campusGroup.add(campusBatchGroup);
        const batches = this._mergeStaticMeshList(
          propCandidates,
          campusBatchGroup,
          'Campus_Tree_Bench_Car_Merged'
        );
        for (const b of batches) {
          for (const src of b.sources) {
            src.parent?.remove(src);
          }
        }
      }
    }
  }

  /**
   * 開發期 B 棟 5F（104m × 41.44m、Y=19.2m）北歐預覽室內場景。
   */
  _buildFallbackInterior(manifest) {
    const group = new THREE.Group();
    group.name = 'Fallback_Office5F';
    const y0 = manifest.meta.floorElevationY;
    const h = manifest.meta.floorHeight - 0.6;
    const b = manifest.bounds;
    const width = b.maxX - b.minX;
    const depth = b.maxZ - b.minZ;
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;

    const matOakFloor = new THREE.MeshStandardMaterial({ color: 0xd9be9b, roughness: 0.72, metalness: 0.04 });
    const matStoneTile = new THREE.MeshStandardMaterial({ color: 0xe5e2dc, roughness: 0.65, metalness: 0.05 });
    const matWall = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.88 });
    const matCoreWall = new THREE.MeshStandardMaterial({ color: 0xe8e3da, roughness: 0.84 });
    const matGlass = new THREE.MeshPhysicalMaterial({
      color: 0xd7e6ec,
      roughness: 0.14,
      metalness: 0.05,
      transparent: true,
      opacity: 0.34,
    });
    const matDarkFrame = new THREE.MeshStandardMaterial({ color: 0x32363b, roughness: 0.48, metalness: 0.65 });
    const matDeskOak = new THREE.MeshStandardMaterial({ color: 0xc9a97e, roughness: 0.58 });
    const matSageFabric = new THREE.MeshStandardMaterial({ color: 0x8fa693, roughness: 0.9 });
    const matBlueFabric = new THREE.MeshStandardMaterial({ color: 0x7e93a6, roughness: 0.9 });
    const matOatFabric = new THREE.MeshStandardMaterial({ color: 0xe4ded3, roughness: 0.92 });
    const matShield = new THREE.MeshStandardMaterial({ color: 0xb7bdc2, roughness: 0.38, metalness: 0.68 });
    const matPlantPot = new THREE.MeshStandardMaterial({ color: 0xdfd7cb, roughness: 0.85 });
    const matLeaf = new THREE.MeshStandardMaterial({ color: 0x607a64, roughness: 0.78 });

    // 主樓板（104m × 41.44m）
    const floor = new THREE.Mesh(new THREE.BoxGeometry(width + 0.4, 0.28, depth + 0.4), matOakFloor);
    floor.position.set(cx, y0 - 0.14, cz);
    floor.receiveShadow = true;
    group.add(floor);

    // 2A/2B 預留開放空間淺色拋光地磚鋪面
    const reserveSlab = new THREE.Mesh(new THREE.BoxGeometry(43.0, 0.03, 19.6), matStoneTile);
    reserveSlab.position.set(30.0, y0 + 0.015, 10.3);
    reserveSlab.receiveShadow = true;
    group.add(reserveSlab);

    // 2C 接待大廳石紋地磚
    const lobbySlab = new THREE.Mesh(new THREE.BoxGeometry(17.5, 0.03, 14.5), matStoneTile);
    lobbySlab.position.set(-17.2, y0 + 0.015, 12.8);
    lobbySlab.receiveShadow = true;
    group.add(lobbySlab);

    // 依 colliders 建置外圍帷幕、中庭玻璃護欄與內部分區牆
    for (const col of manifest.colliders) {
      const sx = Math.max(0.14, col.maxX - col.minX);
      const sz = Math.max(0.14, col.maxZ - col.minZ);
      const px = (col.minX + col.maxX) * 0.5;
      const pz = (col.minZ + col.maxZ) * 0.5;

      if (col.type === 'exterior_wall') {
        const sill = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.45, sz), matWall);
        sill.position.set(px, y0 + 0.225, pz);
        group.add(sill);

        const curtain = new THREE.Mesh(new THREE.BoxGeometry(sx * 0.6, h - 0.45, sz * 0.6), matGlass);
        curtain.position.set(px, y0 + 0.45 + (h - 0.45) * 0.5, pz);
        group.add(curtain);
      } else if (col.type === 'core') {
        // 中央挑空中庭玻璃護欄（高度 1.15m 保持通透感）
        const guard = new THREE.Mesh(new THREE.BoxGeometry(sx, 1.15, sz), matGlass);
        guard.position.set(px, y0 + 0.575, pz);
        group.add(guard);

        const rail = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.1, 0.08, sz + 0.1), matDarkFrame);
        rail.position.set(px, y0 + 1.18, pz);
        group.add(rail);
      } else if (col.type === 'glass_wall') {
        const glassMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, h - 0.2, sz), matGlass);
        glassMesh.position.set(px, y0 + (h - 0.2) * 0.5, pz);
        group.add(glassMesh);

        const topRail = new THREE.Mesh(new THREE.BoxGeometry(sx + 0.05, 0.08, sz + 0.05), matDarkFrame);
        topRail.position.set(px, y0 + h - 0.16, pz);
        group.add(topRail);
      } else {
        const wallMesh = new THREE.Mesh(new THREE.BoxGeometry(sx, h, sz), matCoreWall);
        wallMesh.position.set(px, y0 + h * 0.5, pz);
        wallMesh.castShadow = true;
        wallMesh.receiveShadow = true;
        group.add(wallMesh);
      }
    }

    // 接待區北歐木格柵背牆與吧台
    const barDesk = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.02, 0.9), matDeskOak);
    barDesk.position.set(-16.5, y0 + 0.51, 9.6);
    barDesk.castShadow = true;
    group.add(barDesk);

    for (let i = -5; i <= 5; i += 1) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.8, 0.12), matDeskOak);
      slat.position.set(-16.5 + i * 0.42, y0 + 1.4, 6.2);
      slat.castShadow = true;
      group.add(slat);
    }

    // 快速生成辦公桌陣列（支援 45° 斜排蜂巢島）
    const addDeskGrid = (startX, startZ, cols, rows, chairMat, rotY = 0) => {
      const cluster = new THREE.Group();
      cluster.position.set(startX, y0, startZ);
      cluster.rotation.y = rotY;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const dx = c * 1.9;
          const dz = r * 2.5;
          const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.72), matDeskOak);
          top.position.set(dx, 0.74, dz);
          top.castShadow = true;
          top.receiveShadow = true;
          cluster.add(top);

          const chair = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.5, 0.48), chairMat);
          chair.position.set(dx, 0.45, dz + 0.65);
          chair.castShadow = true;
          cluster.add(chair);
        }
      }
      group.add(cluster);
    };

    // 2E S/W 研發、2D Sales 45° 斜排蜂巢、2F PM/資材、2G 小產線
    addDeskGrid(-47.5, -16.0, 6, 4, matBlueFabric, 0);
    addDeskGrid(-44.0, 8.5, 4, 3, matSageFabric, Math.PI * 0.25);
    addDeskGrid(11.5, -16.0, 5, 3, matOatFabric, 0);
    addDeskGrid(31.5, -16.0, 6, 3, matShield, 0);

    // 2E Lab 雙座 RF Shielded Rooms
    for (let i = 0; i < 2; i += 1) {
      const shield = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.55, 3.6), matShield);
      shield.position.set(-21.0 + i * 5.2, y0 + 1.275, -16.2);
      shield.castShadow = true;
      group.add(shield);
    }

    // 2E 120cm 霧面玻璃磚屏風
    const glassBrick = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.2, 0.16), matGlass);
    glassBrick.position.set(-34.0, y0 + 0.6, -4.5);
    group.add(glassBrick);

    // 北歐陶盆植栽
    const plants = [[-22, 16.5], [-11, 16.5], [12, 16.5], [44, 16.5], [-44, -4], [22, -4]];
    for (const [px, pz] of plants) {
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.5, 12), matPlantPot);
      pot.position.set(px, y0 + 0.25, pz);
      group.add(pot);
      const leaf = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 1), matLeaf);
      leaf.position.set(px, y0 + 1.05, pz);
      group.add(leaf);
    }

    return group;
  }

  /**
   * 開發期北歐智慧科技園區等比預覽（B 棟地上 12F 含 1F 挑高 6.6m、5F=19.2m、6F~12F B_UpperFloors 與 B_Roof）。
   */
  _buildFallbackCampus(manifest) {
    const campus = new THREE.Group();
    campus.name = 'Fallback_NordicCampus';
    const y5F = manifest.meta.floorElevationY;
    const floorH = manifest.meta.floorHeight;
    const bW = manifest.meta.widthMeters + 0.8;
    const bD = manifest.meta.depthMeters + 0.8;

    const matGround = new THREE.MeshStandardMaterial({ color: 0xdedad0, roughness: 0.94 });
    const matWater = new THREE.MeshPhysicalMaterial({ color: 0x89a9b5, roughness: 0.12, metalness: 0.15 });
    const matLawn = new THREE.MeshStandardMaterial({ color: 0x96a88e, roughness: 0.92 });
    const matRoad = new THREE.MeshStandardMaterial({ color: 0x5c6066, roughness: 0.88 });
    const matStone = new THREE.MeshStandardMaterial({ color: 0xe6e2da, roughness: 0.72 });
    const matCurtain = new THREE.MeshPhysicalMaterial({
      color: 0x90aab9,
      roughness: 0.2,
      metalness: 0.28,
      transparent: true,
      opacity: 0.78,
    });
    const matAlum = new THREE.MeshStandardMaterial({ color: 0x575e66, roughness: 0.44, metalness: 0.55 });
    const matNeighbor = new THREE.MeshStandardMaterial({ color: 0xd6d3cc, roughness: 0.78 });
    const matMountain = new THREE.MeshStandardMaterial({ color: 0xb7c2be, roughness: 0.96 });
    const matTree = new THREE.MeshStandardMaterial({ color: 0x6c8466, roughness: 0.86 });
    const matTrunk = new THREE.MeshStandardMaterial({ color: 0x7b6551, roughness: 0.9 });

    // 大地基座
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(980, 980), matGround);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.04;
    ground.receiveShadow = true;
    campus.add(ground);

    // 創新大道車道（位於 B 棟南側 +Z 方向）
    const road = new THREE.Mesh(new THREE.BoxGeometry(620, 0.08, 18), matRoad);
    road.position.set(-40, 0.04, 54);
    road.receiveShadow = true;
    campus.add(road);

    // 中央生態水池與景觀綠帶（依 #9 座標約 x=-67.4, z=+4.7）
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(92, 0.08, 66), matLawn);
    lawn.position.set(-78, 0.04, 6);
    lawn.receiveShadow = true;
    campus.add(lawn);

    const pond = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 0.14, 28), matWater);
    pond.scale.set(1.2, 1, 0.75);
    pond.position.set(-67.4, 0.09, 4.7);
    campus.add(pond);

    // B 棟 1F~4F 下層量體（高度 19.2m，固定顯示不隨 5F 掀頂消失）
    const lowerGroup = new THREE.Group();
    lowerGroup.name = 'B_LowerFloors';
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(bW, y5F - 0.18, bD), matStone);
    lowerBody.position.set(0, (y5F - 0.18) * 0.5, 0);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    lowerGroup.add(lowerBody);

    const lowerGlass = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.2, y5F - 1.4, bD + 0.2), matCurtain);
    lowerGlass.position.set(0, y5F * 0.52, 0);
    lowerGroup.add(lowerGlass);

    // 入口深挑出灰鋁格柵雨庇
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(24, 0.65, 6.5), matAlum);
    canopy.position.set(0, 6.6, bD * 0.5 + 3.1);
    canopy.castShadow = true;
    lowerGroup.add(canopy);
    campus.add(lowerGroup);

    // B 棟 6F~12F 上層建築（命名 B_UpperFloors 供 5F 掀頂模式自動淡出！）
    const upperGroup = new THREE.Group();
    upperGroup.name = 'B_UpperFloors';
    const upperStartY = y5F + floorH;
    const upperCount = 7;

    for (let f = 0; f < upperCount; f += 1) {
      const fy = upperStartY + f * floorH;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.4, 0.42, bD + 0.4), matStone);
      slab.position.set(0, fy + 0.21, 0);
      slab.castShadow = true;
      slab.receiveShadow = true;
      upperGroup.add(slab);

      const glassBand = new THREE.Mesh(new THREE.BoxGeometry(bW - 0.2, floorH - 0.42, bD - 0.2), matCurtain);
      glassBand.position.set(0, fy + 0.42 + (floorH - 0.42) * 0.5, 0);
      glassBand.castShadow = true;
      upperGroup.add(glassBand);
    }
    campus.add(upperGroup);

    // B 棟屋頂女兒牆與機電層（命名 B_Roof 供 5F 掀頂模式自動淡出！）
    const roofGroup = new THREE.Group();
    roofGroup.name = 'B_Roof';
    const roofY = upperStartY + upperCount * floorH;
    const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(bW + 0.7, 1.1, bD + 0.7), matStone);
    roofSlab.position.set(0, roofY + 0.55, 0);
    roofSlab.castShadow = true;
    roofGroup.add(roofSlab);

    const penthouse = new THREE.Mesh(new THREE.BoxGeometry(28, 4.8, 16), matAlum);
    penthouse.position.set(0, roofY + 3.4, 0);
    penthouse.castShadow = true;
    roofGroup.add(penthouse);
    campus.add(roofGroup);

    // 園區鄰棟（依 #9 OSM 實測相對座標）
    const addBuilding = (name, x, z, w, h, d, isRound = false) => {
      const g = new THREE.Group();
      g.name = name;
      const geo = isRound ? new THREE.CylinderGeometry(w * 0.5, w * 0.5, h, 28) : new THREE.BoxGeometry(w, h, d);
      const body = new THREE.Mesh(geo, matNeighbor);
      body.position.set(x, h * 0.5, z);
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);
      campus.add(g);
    };

    addBuilding('Campus_Building_A', -270.5, -68.7, 96, 54, 44);
    addBuilding('Campus_Building_C', 116.8, -1.6, 102, 54, 44);
    addBuilding('Campus_Clubhouse_D', -136.5, 5.0, 42, 16, 42, true);

    // 創新大道中央大樹列與中庭植栽
    for (let tx = -220; tx <= 180; tx += 28) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 2.8, 8), matTrunk);
      trunk.position.set(tx, 1.4, 40);
      campus.add(trunk);
      const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 1), matTree);
      crown.position.set(tx, 4.3, 40);
      campus.add(crown);
    }

    // 示範園區遠方飛鳳山天際線剪影
    const hills = [
      [-260, -290, 150, 62],
      [-70, -320, 180, 78],
      [130, -300, 165, 68],
      [290, -270, 145, 56],
    ];
    for (const [mx, mz, mr, mh] of hills) {
      const hill = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 7), matMountain);
      hill.position.set(mx, mh * 0.45, mz);
      campus.add(hill);
    }

    return campus;
  }

  dispose() {
    this.dracoLoader.dispose();
    if (this._microDetailNormalMap) {
      this._microDetailNormalMap.dispose();
      this._microDetailNormalMap = null;
    }
  }
}
