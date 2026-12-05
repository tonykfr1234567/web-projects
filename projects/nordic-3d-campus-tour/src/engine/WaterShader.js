import * as THREE from 'three';

/**
 * 生態水池動態水波反射模組（100% 原生 Three.js MeshPhysicalMaterial 雙法線捲動）：
 * - 自動偵測 campus_exterior.glb 內命名含 Campus_Water / Water / Pond 之水面網格
 * - 優先載入 @archviz-textures 產出之 /textures/water_normal_tile.png，若尚不存在則自動生成無縫程序水波法線
 * - 透過原生 normalMap ＋ clearcoatNormalMap 雙層不同比例反向捲動 offset，
 *   達成交叉水波與高光 Fresnel 天空倒影，零自訂 GLSL 注入、零版本相容風險、100% 0 Shader Error！
 */

function createProceduralWaterNormalTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(size, size);
  const data = img.data;

  const twoPi = Math.PI * 2;
  for (let y = 0; y < size; y += 1) {
    const v = (y / size) * twoPi;
    for (let x = 0; x < size; x += 1) {
      const u = (x / size) * twoPi;
      const dx =
        Math.cos(u * 3 + v * 2) * 0.35 +
        Math.cos(u * 5 - v * 4) * 0.25 +
        Math.sin(u * 8 + v * 7) * 0.14;
      const dy =
        Math.sin(v * 3 - u * 2) * 0.35 +
        Math.cos(v * 6 + u * 3) * 0.25 +
        Math.sin(v * 9 - u * 5) * 0.14;

      const nx = dx * 0.45;
      const ny = dy * 0.45;
      const nz = Math.sqrt(Math.max(0.1, 1 - nx * nx - ny * ny));

      const i = (y * size + x) * 4;
      data[i] = Math.round((nx * 0.5 + 0.5) * 255);
      data[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

export class WaterAnimator {
  constructor() {
    this.waterLayers = [];
    this.enabled = true;
  }

  async enhanceCampusWater(campusGroup, waterNormalUrl = '/textures/water_normal_tile.png', isMobile = false) {
    const waterMeshes = [];
    campusGroup.traverse((obj) => {
      if (!obj.isMesh) return;
      const meshName = String(obj.name || '');
      const matName = String(obj.material?.name || '');
      // 精準匹配真實水面網格／水池鏡面材質，避免誤將 Pond_Boulder_Granite 景觀石或 Pond_Aquatic_Reed 水生蘆葦覆蓋成藍色水面！
      if (/^campus_water/i.test(meshName) || /reflect_pool|water_pool|water_surface/i.test(matName)) {
        waterMeshes.push(obj);
      }
    });

    if (waterMeshes.length === 0) return 0;

    // 優先載入真實 1024px water_normal_tile.png（行動端傳入 null 直接使用超省記憶體的 256px 無縫程序水波法線）
    let normalTexA = waterNormalUrl ? await this._tryLoadTexture(waterNormalUrl) : null;
    if (!normalTexA) {
      normalTexA = createProceduralWaterNormalTexture();
    }
    const aniso = isMobile ? 2 : 4;
    normalTexA.wrapS = THREE.RepeatWrapping;
    normalTexA.wrapT = THREE.RepeatWrapping;
    normalTexA.repeat.set(14, 7);
    normalTexA.anisotropy = aniso;
    normalTexA.needsUpdate = true;

    // 第二層清漆微浪法線：複製同一貼圖、採互質平鋪比例與旋轉打破重複感
    const normalTexB = normalTexA.clone();
    normalTexB.wrapS = THREE.RepeatWrapping;
    normalTexB.wrapT = THREE.RepeatWrapping;
    normalTexB.repeat.set(23, 11);
    normalTexB.rotation = 0.28;
    normalTexB.anisotropy = aniso;
    normalTexB.needsUpdate = true;

    this.waterLayers.push({ texA: normalTexA, texB: normalTexB });

    const waterMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x326a85),
      roughness: 0.08,
      metalness: 0.16,
      reflectivity: 0.96,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      normalMap: normalTexA,
      normalScale: new THREE.Vector2(0.42, 0.42),
      clearcoatNormalMap: normalTexB,
      clearcoatNormalScale: new THREE.Vector2(0.32, 0.32),
      transparent: true,
      opacity: 0.92,
      envMapIntensity: 1.65,
    });

    for (const mesh of waterMeshes) {
      mesh.material = waterMat;
      mesh.castShadow = false;
      mesh.receiveShadow = true;
    }

    return waterMeshes.length;
  }

  async _tryLoadTexture(url) {
    if (!url) return null;
    try {
      const head = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
      const ct = (head.headers.get('content-type') || '').toLowerCase();
      if (!head.ok || ct.includes('text/html')) return null;
      return await new Promise((resolve) => {
        new THREE.TextureLoader().load(
          url,
          (tex) => resolve(tex),
          undefined,
          () => resolve(null)
        );
      });
    } catch {
      return null;
    }
  }

  update(elapsed) {
    if (!this.enabled || this.waterLayers.length === 0) return;
    for (const layer of this.waterLayers) {
      layer.texA.offset.set((elapsed * 0.022) % 1, (elapsed * 0.013) % 1);
      layer.texB.offset.set((1 - ((elapsed * 0.017) % 1)) % 1, (elapsed * 0.019) % 1);
    }
  }
}
