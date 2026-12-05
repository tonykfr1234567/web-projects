/**
 * 第十一主題包：GTA 6 電影級 3D 霓虹跑酷旗艦作品（#101）
 * 「#101 霓虹城市 3D 跑酷王（NEON SCRAMBLE 3D）」
 * 100% 純離線 WebGL 1.0 硬體加速次世代 3D 引擎：
 * - 真實雙光源 Blinn-Phong + 菲涅耳金屬邊緣光（Rim Light）＋大氣地平線散射光暈（Atmospheric Fog Glow）
 * - 10 大主題電影調色：東京雨夜高光水窪倒影、罪惡城粉金夕陽與海風棕櫚樹剪影、六本木／晴空極光夜空
 * - 街道生命力全面升級：迎面跑車柔和車頭燈光錐與底盤霓虹、懸挑 3D 霓虹招牌、路燈體積光暈、終點天空旋轉探照燈
 * - 黃金跑酷主角動態能量圍巾＋加速光翼展開、甩尾慢半拍光環回饋、動態 FOV 俯衝運鏡、Synthwave 音訊強度連動
 * - 100% 精準左右座標投影（按左鍵往左、按右鍵往右，支援鍵盤／滑鼠／iPad 觸控滑動與方向鍵）
 */
(function () {
  const LEVELS = [
    {
      name: '澀谷霓虹雨夜', length: 920, speed: 34,
      accent: [0.15, 0.90, 1.0], accent2: [1.0, 0.45, 0.14],
      skyTop: [0.03, 0.06, 0.15], skyHor: [0.14, 0.21, 0.37],
      sunCol: [0.22, 0.56, 0.92], fogCol: [0.11, 0.18, 0.32],
      mood: 'rain', skyStyle: 0.0, wetness: 1.0, rainRate: 1.0, hasPalms: false,
      curveAmp: 5.2, signA: '明治通り', signB: '澀谷車站'
    },
    {
      name: '罪惡城日落大道', length: 1020, speed: 37,
      accent: [1.0, 0.34, 0.72], accent2: [0.16, 0.95, 0.88],
      skyTop: [0.14, 0.06, 0.28], skyHor: [0.88, 0.38, 0.34],
      sunCol: [1.0, 0.70, 0.30], fogCol: [0.46, 0.22, 0.34],
      mood: 'vice', skyStyle: 1.0, wetness: 0.62, rainRate: 0.0, hasPalms: true,
      curveAmp: 6.2, signA: '海洋大道', signB: '棕櫚海灣'
    },
    {
      name: '台北夜光星城', length: 1120, speed: 40,
      accent: [0.14, 0.95, 0.76], accent2: [1.0, 0.72, 0.20],
      skyTop: [0.03, 0.08, 0.16], skyHor: [0.12, 0.25, 0.36],
      sunCol: [0.20, 0.72, 0.68], fogCol: [0.10, 0.20, 0.30],
      mood: 'rain', skyStyle: 0.0, wetness: 0.90, rainRate: 0.72, hasPalms: true,
      curveAmp: 6.8, signA: '信義商圈', signB: '星光大道'
    },
    {
      name: '邁阿密霓虹海岸', length: 1220, speed: 42,
      accent: [0.20, 0.96, 0.86], accent2: [1.0, 0.36, 0.62],
      skyTop: [0.10, 0.06, 0.26], skyHor: [0.68, 0.26, 0.44],
      sunCol: [1.0, 0.56, 0.42], fogCol: [0.34, 0.16, 0.34],
      mood: 'vice', skyStyle: 1.0, wetness: 0.76, rainRate: 0.18, hasPalms: true,
      curveAmp: 7.4, signA: '星光海岸', signB: '棕櫚高架'
    },
    {
      name: '東京鐵塔極光夜', length: 1320, speed: 44,
      accent: [1.0, 0.42, 0.26], accent2: [0.22, 0.96, 0.78],
      skyTop: [0.04, 0.05, 0.15], skyHor: [0.22, 0.14, 0.28],
      sunCol: [0.95, 0.45, 0.32], fogCol: [0.17, 0.12, 0.24],
      mood: 'aurora', skyStyle: 2.0, wetness: 0.88, rainRate: 0.48, hasPalms: false,
      curveAmp: 8.0, signA: '六本木', signB: '紅塔極光'
    },
    {
      name: '秋葉原霓虹雨街', length: 1420, speed: 46,
      accent: [0.22, 0.88, 1.0], accent2: [1.0, 0.30, 0.64],
      skyTop: [0.03, 0.06, 0.19], skyHor: [0.14, 0.20, 0.40],
      sunCol: [0.36, 0.62, 1.0], fogCol: [0.11, 0.16, 0.33],
      mood: 'rain', skyStyle: 0.0, wetness: 1.0, rainRate: 1.0, hasPalms: false,
      curveAmp: 8.4, signA: '中央通り', signB: '電器大街'
    },
    {
      name: '台場彩虹落日灣', length: 1520, speed: 48,
      accent: [0.28, 0.92, 1.0], accent2: [1.0, 0.56, 0.26],
      skyTop: [0.09, 0.07, 0.24], skyHor: [0.58, 0.30, 0.44],
      sunCol: [1.0, 0.68, 0.34], fogCol: [0.28, 0.19, 0.34],
      mood: 'vice', skyStyle: 1.0, wetness: 0.82, rainRate: 0.22, hasPalms: true,
      curveAmp: 8.8, signA: '彩虹大橋', signB: '海濱公園'
    },
    {
      name: '原宿表參道暮夜', length: 1620, speed: 50,
      accent: [1.0, 0.46, 0.78], accent2: [0.22, 0.94, 0.92],
      skyTop: [0.08, 0.05, 0.20], skyHor: [0.36, 0.17, 0.38],
      sunCol: [0.98, 0.52, 0.74], fogCol: [0.24, 0.14, 0.30],
      mood: 'sunset', skyStyle: 1.0, wetness: 0.70, rainRate: 0.32, hasPalms: false,
      curveAmp: 9.2, signA: '竹下通り', signB: '表參道'
    },
    {
      name: '晴空極光夜道', length: 1720, speed: 52,
      accent: [0.20, 0.98, 0.80], accent2: [0.68, 0.46, 1.0],
      skyTop: [0.02, 0.07, 0.17], skyHor: [0.10, 0.25, 0.38],
      sunCol: [0.26, 0.92, 0.78], fogCol: [0.09, 0.20, 0.32],
      mood: 'aurora', skyStyle: 2.0, wetness: 0.94, rainRate: 0.55, hasPalms: false,
      curveAmp: 9.6, signA: '晴空大道', signB: '極光巨塔'
    },
    {
      name: '霓虹冠軍終極站', length: 1860, speed: 55,
      accent: [1.0, 0.82, 0.22], accent2: [0.16, 0.94, 1.0],
      skyTop: [0.05, 0.05, 0.19], skyHor: [0.28, 0.18, 0.40],
      sunCol: [1.0, 0.74, 0.32], fogCol: [0.20, 0.15, 0.32],
      mood: 'aurora', skyStyle: 2.0, wetness: 0.96, rainRate: 0.38, hasPalms: true,
      curveAmp: 10.2, signA: '冠軍直道', signB: '霓虹大舞台'
    }
  ];

  // =========================================================================
  // 3D 矩陣工具（嚴格確保 +X = 螢幕右側、+Y = 螢幕上方、+Z = 畫面深處前進方向）
  // =========================================================================
  function mat4Perspective(fovyRad, aspect, near, far) {
    const f = 1.0 / Math.tan(fovyRad * 0.5);
    const nf = 1 / (near - far);
    return new Float32Array([
      f / aspect, 0, 0, 0,
      0, f, 0, 0,
      0, 0, (far + near) * nf, -1,
      0, 0, 2 * far * near * nf, 0
    ]);
  }

  function mat4LookAtRoll(eye, center, rollRad) {
    // f = 前方單位向量 (+Z)
    let fx = center[0] - eye[0];
    let fy = center[1] - eye[1];
    let fz = center[2] - eye[2];
    const fl = Math.hypot(fx, fy, fz) || 1;
    fx /= fl; fy /= fl; fz /= fl;

    const ux0 = Math.sin(rollRad || 0);
    const uy0 = Math.cos(rollRad || 0);
    const uz0 = 0;

    // 左手系右向量 s = up × f -> 當 up=(0,1,0), f=(0,0,1) 時 s=(+1,0,0) 精準指向螢幕右邊！
    let sx = uy0 * fz - uz0 * fy;
    let sy = uz0 * fx - ux0 * fz;
    let sz = ux0 * fy - uy0 * fx;
    const sl = Math.hypot(sx, sy, sz) || 1;
    sx /= sl; sy /= sl; sz /= sl;

    // 真實上向量 u = f × s -> 當 f=(0,0,1), s=(1,0,0) 時 u=(0,+1,0) 指向螢幕上方！
    const ux = fy * sz - fz * sy;
    const uy = fz * sx - fx * sz;
    const uz = fx * sy - fy * sx;

    return new Float32Array([
      sx, ux, -fx, 0,
      sy, uy, -fy, 0,
      sz, uz, -fz, 0,
      -(sx * eye[0] + sy * eye[1] + sz * eye[2]),
      -(ux * eye[0] + uy * eye[1] + uz * eye[2]),
      fx * eye[0] + fy * eye[1] + fz * eye[2],
      1
    ]);
  }

  function mat4Mul(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) {
      const b0 = b[c * 4], b1 = b[c * 4 + 1], b2 = b[c * 4 + 2], b3 = b[c * 4 + 3];
      out[c * 4] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
      out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
      out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
      out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
    }
    return out;
  }

  function projectPoint(vp, x, y, z, w, h) {
    const cx = vp[0] * x + vp[4] * y + vp[8] * z + vp[12];
    const cy = vp[1] * x + vp[5] * y + vp[9] * z + vp[13];
    const cw = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    if (cw <= 0.1) return null;
    return {
      x: ((cx / cw) * 0.5 + 0.5) * w,
      y: (0.5 - (cy / cw) * 0.5) * h,
      depth: cw
    };
  }

  // =========================================================================
  // GTA 6 電影級 WebGL 1.0 光影與體積光渲染器（雙光源 Blinn-Phong + 菲涅耳金屬邊緣光 + 動態濕地波紋 + 體積光束）
  // =========================================================================
  function createNeonGLRenderer(canvas) {
    let gl = null;
    try {
      gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' })
        || canvas.getContext('experimental-webgl', { alpha: false, antialias: true });
    } catch (_) {
      gl = null;
    }
    if (!gl) return null;

    // 1. 電影級天空大氣著色器（支援東京雨夜 / Vice Sunset 粉金巨日夕陽 / 極光舞動夜空）
    const skyVsSrc = `
      attribute vec2 aQuad;
      varying vec2 vScreen;
      void main() {
        vScreen = aQuad * 0.5 + 0.5;
        gl_Position = vec4(aQuad, 0.9999, 1.0);
      }
    `;
    const skyFsSrc = `
      precision mediump float;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyHor;
      uniform vec3 uAccent1;
      uniform vec3 uAccent2;
      uniform vec3 uSunCol;
      uniform float uSkyStyle;
      uniform float uTime;
      uniform float uSpeedFactor;
      varying vec2 vScreen;

      float hash21s(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        float h = clamp((vScreen.y - 0.32) / 0.68, 0.0, 1.0);
        vec3 col = mix(uSkyHor, uSkyTop, pow(max(h, 0.0001), 0.70));

        // 地平線大氣散射光暈（Atmospheric Horizon Glow）
        float horBand = exp(-abs(vScreen.y - 0.43) * 6.2);
        float horWide = exp(-abs(vScreen.y - 0.46) * 2.8);
        col += uSunCol * horBand * (0.34 + 0.10 * uSpeedFactor);
        col += mix(uAccent1, uAccent2, vScreen.x) * horWide * 0.14;

        // 柔和遠景雲層光害層次
        float cloudA = sin(vScreen.x * 6.5 + uTime * 0.10) * cos(vScreen.y * 5.2 - uTime * 0.06);
        float cloudB = sin(vScreen.x * 13.0 - uTime * 0.16 + cloudA * 1.1) * 0.5 + 0.5;
        float cloudMask = smoothstep(0.36, 0.78, vScreen.y) * (1.0 - smoothstep(0.75, 0.98, vScreen.y));
        col += mix(uSunCol, uAccent1, 0.45) * cloudB * cloudMask * 0.095;

        // 高空柔圓抗鋸齒星辰（告別方形像素塊！）
        vec2 starUv = vScreen * vec2(115.0, 65.0);
        vec2 starCell = floor(starUv);
        vec2 starLocal = fract(starUv) - 0.5;
        float stRnd = hash21s(starCell);
        if (stRnd > 0.978 && vScreen.y > 0.54) {
          float sDist = length(starLocal);
          float starDot = smoothstep(0.28, 0.03, sDist);
          float twinkle = 0.55 + 0.45 * sin(uTime * 3.2 + stRnd * 90.0);
          float starVis = (uSkyStyle > 0.5 && uSkyStyle < 1.5) ? 0.32 : 1.0;
          col += vec3(0.90, 0.96, 1.0) * starDot * twinkle * starVis * smoothstep(0.54, 0.82, vScreen.y);
        }

        if (uSkyStyle > 0.5 && uSkyStyle < 1.5) {
          // GTA 6 Vice City 標誌性粉金落日巨輪＋復古水平晚霞條紋＋粉紫雲邊散射
          vec2 sunCenter = vec2(0.50, 0.52);
          vec2 dSun = (vScreen - sunCenter) * vec2(1.777, 1.0);
          float dist = length(dSun);
          float sunDisc = smoothstep(0.205, 0.192, dist);
          // 下半部標誌性 80s Outrun 夕陽水平切槽
          float slicePhase = fract((vScreen.y - 0.34) * 28.0);
          float sliceCut = (vScreen.y < 0.515) ? smoothstep(0.18, 0.30, slicePhase + (vScreen.y - 0.34) * 1.1) : 1.0;
          vec3 sunGrad = mix(vec3(1.0, 0.22, 0.52), vec3(1.0, 0.92, 0.42), clamp((vScreen.y - 0.36) / 0.30, 0.0, 1.0));
          col = mix(col, sunGrad, sunDisc * sliceCut * 0.94);
          // 巨日周圍粉金大氣光暈
          float sunHalo = exp(-dist * 4.2);
          col += vec3(1.0, 0.54, 0.32) * sunHalo * 0.56;
        } else if (uSkyStyle >= 1.5) {
          // 極光夜空：壯麗雙層垂幕極光（帶垂直極光射線紋理，從摩天大樓間絢麗垂落！）
          float wave1 = 0.58 + 0.065 * sin(vScreen.x * 5.4 + uTime * 0.55) + 0.03 * cos(vScreen.x * 11.0 - uTime * 0.35);
          float wave2 = 0.67 + 0.055 * cos(vScreen.x * 4.2 - uTime * 0.42) + 0.025 * sin(vScreen.x * 9.0 + uTime * 0.62);
          float rays1 = 0.62 + 0.38 * sin(vScreen.x * 42.0 + uTime * 1.4 + sin(vScreen.x * 13.0));
          float rays2 = 0.62 + 0.38 * cos(vScreen.x * 34.0 - uTime * 1.1);
          float aur1 = exp(-abs(vScreen.y - wave1) * 11.5) * rays1;
          float aur2 = exp(-abs(vScreen.y - wave2) * 12.5) * rays2;
          float aurCurtain = smoothstep(0.42, 0.64, vScreen.y);
          col += mix(vec3(0.10, 1.0, 0.76), uAccent1, 0.28) * max(0.0, aur1) * aurCurtain * 0.88;
          col += mix(vec3(0.70, 0.34, 1.0), uAccent2, 0.35) * max(0.0, aur2) * aurCurtain * 0.78;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    // 2. 主 3D 場景次世代光照＋程式化建築／動態濕滑霓虹路面／體積光束材質著色器
    const vsSrc = `
      precision mediump float;
      attribute vec3 aPos;
      attribute vec3 aNorm;
      attribute vec4 aCol;
      attribute vec2 aUv;
      attribute float aMat;
      uniform mat4 uVP;
      varying vec3 vWorldPos;
      varying vec3 vNorm;
      varying vec4 vCol;
      varying vec2 vUv;
      varying float vMat;
      varying float vDist;
      void main() {
        vec4 clip = uVP * vec4(aPos, 1.0);
        gl_Position = clip;
        vWorldPos = aPos;
        vNorm = aNorm;
        vCol = aCol;
        vUv = aUv;
        vMat = aMat;
        vDist = clip.w;
      }
    `;

    const fsSrc = `
      precision mediump float;
      uniform float uTime;
      uniform vec3 uCamPos;
      uniform vec3 uFogCol;
      uniform vec3 uSunCol;
      uniform vec3 uAccent1;
      uniform vec3 uAccent2;
      uniform float uWetness;
      uniform float uSpeedFactor;
      varying vec3 vWorldPos;
      varying vec3 vNorm;
      varying vec4 vCol;
      varying vec2 vUv;
      varying float vMat;
      varying float vDist;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 N = normalize(vNorm + vec3(0.0001));
        vec3 V = normalize(uCamPos - vWorldPos);
        vec3 L = normalize(vec3(-0.34, 0.80, -0.48));
        vec3 L2 = normalize(vec3(0.75, 0.25, 0.35));
        vec3 H = normalize(L + V);
        vec3 H2 = normalize(L2 + V);

        vec3 col = vCol.rgb;
        float alpha = vCol.a;
        int m = int(vMat + 0.5);

        if (m == 0) {
          // 雙光源 Blinn-Phong + 菲涅耳金屬邊緣光（Metallic Rim Light）＋ 環境高光反照
          float ndl = max(dot(N, L), 0.0);
          float ndl2 = max(dot(N, L2), 0.0);
          float ndv = clamp(dot(N, V), 0.0, 1.0);
          float hemi = N.y * 0.5 + 0.5;
          vec3 ambient = mix(uFogCol * 0.72 + vec3(0.14, 0.16, 0.24), vec3(0.64, 0.70, 0.86), hemi);
          float spec = pow(max(dot(N, H), 0.0001), 36.0) * 0.56;
          float spec2 = pow(max(dot(N, H2), 0.0001), 22.0) * 0.28;
          float fresnel = pow(max(1.0 - ndv, 0.0001), 2.8);
          vec3 rimCol = mix(uAccent1, uAccent2, clamp(N.x * 0.5 + 0.5, 0.0, 1.0));
          col = col * (ambient * 0.70 + vec3(0.82) * ndl + uSunCol * 0.24 * ndl2)
              + mix(vec3(1.0, 0.97, 0.90), uSunCol, 0.32) * spec
              + rimCol * (spec2 + fresnel * (0.46 + 0.18 * uSpeedFactor));
        } else if (m == 1) {
          // 寫實商業摩天大樓（玻璃帷幕夕照反光＋一樓暖黃落地櫥窗＋辦公室暖燈＋霓虹樓頂冠線）
          float seed = floor(vCol.r * 97.0 + vCol.g * 53.0);
          float baseShade = 0.62 + 0.38 * max(dot(N, L), 0.15);
          vec3 wallCol = col * baseShade;
          float floorLine = smoothstep(0.08, 0.0, abs(fract(vUv.y * 18.0) - 0.5) * 2.0 - 0.86);
          wallCol *= (1.0 - floorLine * 0.28);

          if (vUv.y < 0.095) {
            // 一樓溫暖落地櫥窗
            float shopU = fract(vUv.x * 3.0);
            float inShop = step(0.09, shopU) * step(shopU, 0.91) * step(0.012, vUv.y) * step(vUv.y, 0.084);
            float warmGrad = mix(0.68, 1.20, clamp((vUv.y - 0.012) / 0.072, 0.0, 1.0));
            vec3 shopTint = mix(vec3(1.0, 0.86, 0.56), mix(uAccent2, vec3(1.0, 0.90, 0.65), 0.72), step(0.65, fract(seed * 0.23)));
            wallCol = mix(wallCol * 0.58, shopTint * warmGrad, inShop * 0.88);
          } else {
            // 高層細密玻璃帷幕 (8欄 x 20層)
            vec2 grid = vec2(vUv.x * 8.0, vUv.y * 20.0);
            vec2 cell = floor(grid);
            vec2 f = fract(grid);
            float inWin = step(0.14, f.x) * step(f.x, 0.86) * step(0.22, f.y) * step(f.y, 0.80);
            float r1 = hash21(cell + vec2(seed, seed * 0.37));
            float rFloor = hash21(vec2(cell.y, seed));
            float lit = step(0.55, r1 * 0.72 + rFloor * 0.35);
            vec3 litCol = mix(vec3(0.98, 0.86, 0.62), vec3(0.82, 0.93, 1.0), step(0.74, r1));
            litCol *= (0.60 + 0.44 * (1.0 - f.y));
            // 暗面玻璃折射天空與夕陽／霓虹大氣光澤
            float glassSky = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 2.0);
            vec3 darkGlass = vec3(0.08, 0.12, 0.22) + uSunCol * (0.14 + 0.16 * glassSky) * (0.35 + 0.65 * vUv.y);
            vec3 winCol = mix(darkGlass, litCol, lit);
            wallCol = mix(wallCol, winCol, inWin);
          }
          // 樓頂大氣霓虹冠頂邊線
          float topEdge = smoothstep(0.972, 1.0, vUv.y);
          vec3 roofCol = mix(uAccent1, uAccent2, step(0.5, fract(seed * 0.17)));
          col = wallCol + mix(vec3(0.32, 0.38, 0.54), roofCol, 0.68) * topEdge * 0.88;
        } else if (m == 2) {
          // 電影級濕滑雨夜瀝青路面＋動態霓虹反射波紋＋高光水窪鏡面倒影＋標準道路標線
          float u = vUv.x;
          float v = vUv.y;
          float grain = hash21(floor(vec2(u * 92.0, v * 18.0))) * 0.042;
          // 雙層自然有機水窪遮罩
          float puddleWave = sin(v * 0.32 + u * 5.2) * 0.5 + cos(v * 0.19 - u * 7.8) * 0.35;
          float puddle = smoothstep(0.15, 0.78, puddleWave * 0.5 + 0.52) * uWetness;
          vec3 road = vec3(0.048, 0.060, 0.098) + vec3(grain);

          // 動態水波紋擾動（讓霓虹與路燈倒影在濕路面上活起來！）
          float ripple = sin(v * 3.8 - uTime * 3.2 + u * 18.0) * 0.025 + cos(v * 2.1 + uTime * 2.4) * 0.018;
          float sideDist = min(u, 1.0 - u);
          float warmRefl = exp(-sideDist * 6.8) * (0.48 + 0.52 * sin(v * 0.85 + ripple * 12.0)) * (0.45 + 0.55 * puddle);
          float neonL = exp(-abs(u - 0.14 + ripple) * 12.0) * (0.45 + 0.55 * cos(v * 0.52 - uTime * 1.1));
          float neonR = exp(-abs(u - 0.86 - ripple) * 12.0) * (0.45 + 0.55 * sin(v * 0.47 + uTime * 0.9));
          float centerWave = exp(-abs(u - 0.5 + ripple * 1.4) * 5.2) * (0.5 + 0.5 * sin(v * 0.9 - uTime * 2.1));

          road += vec3(0.66, 0.48, 0.24) * max(0.0, warmRefl) * (0.26 + 0.16 * uWetness);
          road += uAccent1 * max(0.0, neonL) * (0.28 + 0.22 * puddle);
          road += uAccent2 * max(0.0, neonR) * (0.28 + 0.22 * puddle);
          // 路面中央映照地平線大氣夕陽／極光鏡面光帶
          road += uSunCol * puddle * (0.22 + 0.28 * centerWave) * (0.55 + 0.45 * (1.0 - abs(u - 0.5) * 1.8));
          // 平滑細膩濕地微光波紋（連續正弦拉絲，徹底無方塊顆粒感！）
          float slickGloss = pow(max(0.5 + 0.5 * sin(u * 26.0 + ripple * 22.0) * cos(v * 1.8 - uTime * 2.2), 0.0001), 6.0) * puddle;
          road += mix(vec3(0.82, 0.92, 1.0), uSunCol, 0.45) * slickGloss * 0.24;

          // 左右白色道路實線與三車道白虛線
          float edgeLine = smoothstep(0.015, 0.005, abs(u - 0.045)) + smoothstep(0.015, 0.005, abs(u - 0.955));
          float dash = step(0.42, fract(v * 0.18));
          float lane1 = smoothstep(0.012, 0.003, abs(u - 0.333)) * dash;
          float lane2 = smoothstep(0.012, 0.003, abs(u - 0.667)) * dash;
          road = mix(road, vec3(0.86, 0.90, 0.96), min(1.0, (edgeLine * 0.74 + (lane1 + lane2) * 0.82)));

          // 十字路口白色斑馬線與停止線
          float zCycle = fract(v * 0.026);
          float crossZone = step(0.88, zCycle) * step(zCycle, 0.96);
          float zebra = step(0.42, fract(u * 11.0)) * crossZone * step(0.07, u) * step(u, 0.93);
          float stopBar = step(0.855, zCycle) * step(zCycle, 0.868) * step(0.06, u) * step(u, 0.94);
          road = mix(road, vec3(0.88, 0.92, 0.97), min(1.0, (zebra * 0.68 + stopBar * 0.75)));

          // 三車道白色直行箭頭
          float arrZone = step(0.76, zCycle) * step(zCycle, 0.84);
          if (arrZone > 0.5) {
            float au = fract(u * 3.0) - 0.5;
            float av = (zCycle - 0.76) / 0.08;
            float stem = step(abs(au), 0.055) * step(av, 0.68);
            float head = step(0.58, av) * step(abs(au), (1.0 - av) * 0.58);
            road = mix(road, vec3(0.84, 0.89, 0.95), max(stem, head) * 0.62);
          }
          col = road;
        } else if (m == 3) {
          // 飛簷走壁半透明電光玻璃軌道＋流動雙色箭頭
          float lines = smoothstep(0.07, 0.01, abs(fract(vUv.y * 6.0) - 0.5));
          float flow = fract(vUv.x * 2.2 - uTime * 2.5);
          float dy = abs(vUv.y - 0.5);
          float chevA = smoothstep(0.085, 0.025, abs(flow - 0.52 + dy * 0.62)) * step(dy, 0.42);
          float chevB = smoothstep(0.085, 0.025, abs(fract(flow + 0.48) - 0.52 + dy * 0.62)) * step(dy, 0.42);
          vec3 baseGlass = vec3(0.05, 0.14, 0.30) + vec3(0.06, 0.24, 0.48) * lines;
          vec3 glowA = mix(vec3(0.18, 0.94, 1.0), uAccent1, 0.35) * chevA * 1.5;
          vec3 glowB = mix(vec3(1.0, 0.88, 0.22), uAccent2, 0.35) * chevB * 1.5;
          float rimEdge = smoothstep(0.09, 0.0, vUv.y) + smoothstep(0.91, 1.0, vUv.y);
          col = baseGlass + glowA + glowB + uAccent1 * rimEdge * 0.95;
          alpha = clamp(0.64 + max(chevA, chevB) * 0.36 + rimEdge * 0.35, 0.0, 0.96);
        } else if (m == 4) {
          // 精緻 3D 霓虹廣告招牌燈箱（霓虹呼吸外框＋掃描紋理＋日式／罪惡城看板圖樣）
          float pulse = 0.88 + 0.12 * sin(uTime * 3.4 + vWorldPos.z * 0.15);
          float border = step(0.90, vUv.x) + step(vUv.x, 0.10) + step(0.94, vUv.y) + step(vUv.y, 0.06);
          float scan = 0.90 + 0.10 * sin(vUv.y * 55.0 - uTime * 6.0);
          float glyphRow = step(0.24, fract(vUv.y * 6.0)) * step(0.22, vUv.x) * step(vUv.x, 0.78);
          float glyphVar = hash21(floor(vec2(vUv.x * 4.0, vUv.y * 12.0)));
          vec3 signBg = col * 0.42 * scan;
          vec3 textGlow = mix(vec3(1.0, 0.97, 0.92), col * 1.45, 0.28) * glyphRow * step(0.30, glyphVar);
          col = (signBg + textGlow * 0.92 + mix(vec3(1.0), col * 1.35, 0.35) * min(1.0, border) * 0.88) * pulse;
        } else if (m == 5) {
          // 炙熱橘紅→電光白核 3D 霓虹能量絲帶（Additive Blending）
          float core = 1.0 - abs(vUv.x - 0.5) * 2.0;
          float glow = pow(max(clamp(core, 0.0, 1.0), 0.0001), 1.40);
          float fade = pow(max(1.0 - clamp(vUv.y, 0.0, 1.0), 0.0001), 1.20);
          vec3 outerCol = mix(vec3(1.0, 0.40, 0.08), uAccent1, 0.25 + 0.25 * uSpeedFactor);
          col = mix(outerCol, vec3(1.0, 0.98, 0.90), smoothstep(0.48, 1.0, core)) * (1.45 + 0.25 * uSpeedFactor);
          alpha *= glow * fade;
        } else if (m == 6) {
          // 終點 3D 演唱會同心發光大舞台（雙層白光環＋脈動霓虹外環）
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          if (r > 0.99) discard;
          float pulse = 0.88 + 0.12 * sin(uTime * 5.0);
          float ringOuter = smoothstep(0.055, 0.012, abs(r - 0.86));
          float ringMid = smoothstep(0.030, 0.008, abs(r - 0.65));
          float ringInner = smoothstep(0.050, 0.012, abs(r - 0.44));
          float glowOuter = exp(-abs(r - 0.86) * 13.0) * 0.55;
          float glowInner = exp(-abs(r - 0.44) * 15.0) * 0.50;
          float floorPlank = 0.04 * sin(vUv.x * 70.0);
          col = vec3(0.06, 0.07, 0.12) + vec3(floorPlank);
          col += vec3(1.0, 0.98, 0.92) * (ringOuter + ringInner) * 1.40;
          col += mix(uAccent1, uAccent2, 0.5 + 0.5 * sin(uTime * 2.4)) * ringMid * 1.15 * pulse;
          col += mix(vec3(0.95, 0.85, 0.65), uAccent1, 0.35) * (glowOuter + glowInner) * pulse;
        } else if (m == 7) {
          // 山手線高架鋼鐵軌道與木質枕木
          float tie = step(0.58, fract(vUv.y * 1.6));
          float rail = smoothstep(0.07, 0.018, abs(vUv.x - 0.22)) + smoothstep(0.07, 0.018, abs(vUv.x - 0.78));
          col = mix(vec3(0.08, 0.09, 0.13), vec3(0.22, 0.20, 0.24), tie);
          col = mix(col, vec3(0.84, 0.90, 0.98), min(1.0, rail));
        } else if (m == 8) {
          // 純自發光霓虹燈管（八角加速環、跑車頭尾燈、終點 3D 霓虹字、角色目鏡）
          float rim = pow(max(1.0 - max(dot(N, V), 0.0), 0.0001), 1.6);
          col = mix(col, vec3(1.0), 0.28 + 0.26 * (1.0 - rim)) * 1.32;
        } else if (m == 9) {
          // 電影級體積光束（車頭燈柔和光錐 / 終點天空旋轉探照燈 / 路燈體積光暈 / 甩尾光環）
          float across = 1.0 - abs(vUv.x - 0.5) * 2.0;
          float softSide = pow(max(clamp(across, 0.0, 1.0), 0.0001), 1.75);
          float along = pow(max(1.0 - clamp(vUv.y, 0.0, 1.0), 0.0001), 1.35) * smoothstep(0.0, 0.08, vUv.y);
          float streak = 0.88 + 0.12 * sin(vUv.x * 16.0 + uTime * 1.8);
          col = col * (1.18 + 0.22 * softSide) * streak;
          alpha *= softSide * along;
        } else if (m == 10) {
          // 熱帶棕櫚樹葉（深翠自然剪影＋夕陽／霓虹透光背光邊緣光）
          float ndl = max(dot(N, L), 0.0);
          float edgeGlow = pow(max(1.0 - abs(dot(N, V)), 0.0001), 2.1);
          float frondRib = smoothstep(0.45, 0.0, abs(vUv.x - 0.5)) * 0.18;
          col = col * (0.42 + 0.58 * ndl) + vec3(0.04, 0.10, 0.06) * frondRib;
          col += mix(uSunCol, uAccent1, 0.35) * edgeGlow * 0.65;
        } else if (m == 11) {
          // 黃金跑酷角色動態能量圍巾與加速光翼（流動電光紋理＋核心輝光）
          float core = 1.0 - abs(vUv.x - 0.5) * 2.0;
          float wave = 0.72 + 0.28 * sin(vUv.y * 14.0 - uTime * 11.0);
          float edge = smoothstep(0.0, 0.30, core);
          float tailFade = pow(max(1.0 - clamp(vUv.y, 0.0, 1.0), 0.0001), 0.75);
          vec3 energyCol = mix(col, vec3(1.0, 0.98, 0.88), smoothstep(0.55, 1.0, core) * 0.72);
          col = energyCol * (1.35 + 0.35 * uSpeedFactor) * wave;
          alpha *= edge * tailFade;
        }

        // 電影級遠距大氣散射霧氣（Atmospheric Fog Glow：近地平線融和夕陽／霓虹輝光，高樓自然融入夜空！）
        float fog = clamp((vDist - 44.0) / 182.0, 0.0, 0.92);
        float horFactor = clamp(1.0 - vWorldPos.y / 38.0, 0.0, 1.0);
        vec3 atmFog = mix(uFogCol, mix(uFogCol, uSunCol, 0.52), horFactor * 0.72);
        float fogStrength = (m == 8 || m == 9 || m == 11) ? 0.42 : 1.0;
        vec3 finalCol = mix(col, atmFog, fog * fogStrength);
        gl_FragColor = vec4(finalCol, alpha);
      }
    `;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const skyVs = compile(gl.VERTEX_SHADER, skyVsSrc);
    const skyFs = compile(gl.FRAGMENT_SHADER, skyFsSrc);
    const vs = compile(gl.VERTEX_SHADER, vsSrc);
    const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
    if (!skyVs || !skyFs || !vs || !fs) return null;

    const skyProg = gl.createProgram();
    gl.attachShader(skyProg, skyVs);
    gl.attachShader(skyProg, skyFs);
    gl.linkProgram(skyProg);
    if (!gl.getProgramParameter(skyProg, gl.LINK_STATUS)) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;

    const skyBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), gl.STATIC_DRAW);

    const STRIDE = 13; // x, y, z, nx, ny, nz, r, g, b, a, u, v, mat
    const MAX_VERTS = 110000;
    const vData = new Float32Array(MAX_VERTS * STRIDE);
    let vCount = 0;

    const buf = gl.createBuffer();
    const locSkyQuad = gl.getAttribLocation(skyProg, 'aQuad');
    const uSkyTop = gl.getUniformLocation(skyProg, 'uSkyTop');
    const uSkyHor = gl.getUniformLocation(skyProg, 'uSkyHor');
    const uSkyAcc1 = gl.getUniformLocation(skyProg, 'uAccent1');
    const uSkyAcc2 = gl.getUniformLocation(skyProg, 'uAccent2');
    const uSkySun = gl.getUniformLocation(skyProg, 'uSunCol');
    const uSkyStyle = gl.getUniformLocation(skyProg, 'uSkyStyle');
    const uSkyTime = gl.getUniformLocation(skyProg, 'uTime');
    const uSkySpeed = gl.getUniformLocation(skyProg, 'uSpeedFactor');

    const locPos = gl.getAttribLocation(prog, 'aPos');
    const locNorm = gl.getAttribLocation(prog, 'aNorm');
    const locCol = gl.getAttribLocation(prog, 'aCol');
    const locUv = gl.getAttribLocation(prog, 'aUv');
    const locMat = gl.getAttribLocation(prog, 'aMat');
    const uVP = gl.getUniformLocation(prog, 'uVP');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uCamPos = gl.getUniformLocation(prog, 'uCamPos');
    const uFogCol = gl.getUniformLocation(prog, 'uFogCol');
    const uSunCol = gl.getUniformLocation(prog, 'uSunCol');
    const uAccent1 = gl.getUniformLocation(prog, 'uAccent1');
    const uAccent2 = gl.getUniformLocation(prog, 'uAccent2');
    const uWetness = gl.getUniformLocation(prog, 'uWetness');
    const uSpeedFactor = gl.getUniformLocation(prog, 'uSpeedFactor');

    function pushVert(x, y, z, nx, ny, nz, r, g, b, a, u, v, mat) {
      if (vCount >= MAX_VERTS) return;
      const o = vCount * STRIDE;
      vData[o] = x; vData[o + 1] = y; vData[o + 2] = z;
      vData[o + 3] = nx; vData[o + 4] = ny; vData[o + 5] = nz;
      vData[o + 6] = r; vData[o + 7] = g; vData[o + 8] = b; vData[o + 9] = a;
      vData[o + 10] = u; vData[o + 11] = v; vData[o + 12] = mat;
      vCount++;
    }

    function pushQuadN(p0, p1, p2, p3, n, col, u0, v0, u1, v1, mat) {
      if (vCount + 6 > MAX_VERTS) return;
      const r = col[0], g = col[1], b = col[2], a = col.length > 3 ? col[3] : 1.0;
      const nx = n[0], ny = n[1], nz = n[2];
      pushVert(p0[0], p0[1], p0[2], nx, ny, nz, r, g, b, a, u0, v0, mat);
      pushVert(p1[0], p1[1], p1[2], nx, ny, nz, r, g, b, a, u1, v0, mat);
      pushVert(p2[0], p2[1], p2[2], nx, ny, nz, r, g, b, a, u1, v1, mat);
      pushVert(p0[0], p0[1], p0[2], nx, ny, nz, r, g, b, a, u0, v0, mat);
      pushVert(p2[0], p2[1], p2[2], nx, ny, nz, r, g, b, a, u1, v1, mat);
      pushVert(p3[0], p3[1], p3[2], nx, ny, nz, r, g, b, a, u0, v1, mat);
    }

    function pushBox(cx, cy, cz, sx, sy, sz, col, mat, yawRad) {
      const hx = sx * 0.5, hy = sy * 0.5, hz = sz * 0.5;
      const cs = yawRad ? Math.cos(yawRad) : 1;
      const sn = yawRad ? Math.sin(yawRad) : 0;
      const pt = (lx, ly, lz) => [cx + lx * cs - lz * sn, cy + ly, cz + lx * sn + lz * cs];
      const nRot = (nx, ny, nz) => [nx * cs - nz * sn, ny, nx * sn + nz * cs];

      const p000 = pt(-hx, -hy, -hz), p100 = pt(hx, -hy, -hz);
      const p110 = pt(hx, hy, -hz), p010 = pt(-hx, hy, -hz);
      const p001 = pt(-hx, -hy, hz), p101 = pt(hx, -hy, hz);
      const p111 = pt(hx, hy, hz), p011 = pt(-hx, hy, hz);

      pushQuadN(p000, p100, p110, p010, nRot(0, 0, -1), col, 0, 0, 1, 1, mat);
      pushQuadN(p101, p001, p011, p111, nRot(0, 0, 1), col, 0, 0, 1, 1, mat);
      pushQuadN(p001, p000, p010, p011, nRot(-1, 0, 0), col, 0, 0, 1, 1, mat);
      pushQuadN(p100, p101, p111, p110, nRot(1, 0, 0), col, 0, 0, 1, 1, mat);
      pushQuadN(p010, p110, p111, p011, nRot(0, 1, 0), col, 0, 0, 1, 1, mat === 1 ? 0 : mat);
    }

    // 光滑球體／橢球體（主角圓頭、圓身體、手腳關節、路燈暖光球）
    function pushSphere(cx, cy, cz, rx, ry, rz, col, mat, rings, segs) {
      const rN = rings || 8;
      const sN = segs || 12;
      const r = col[0], g = col[1], b = col[2], a = col.length > 3 ? col[3] : 1.0;
      for (let i = 0; i < rN; i++) {
        const phi0 = (i / rN) * Math.PI - Math.PI * 0.5;
        const phi1 = ((i + 1) / rN) * Math.PI - Math.PI * 0.5;
        const cp0 = Math.cos(phi0), sp0 = Math.sin(phi0);
        const cp1 = Math.cos(phi1), sp1 = Math.sin(phi1);
        for (let j = 0; j < sN; j++) {
          const th0 = (j / sN) * Math.PI * 2;
          const th1 = ((j + 1) / sN) * Math.PI * 2;
          const ct0 = Math.cos(th0), st0 = Math.sin(th0);
          const ct1 = Math.cos(th1), st1 = Math.sin(th1);

          const n00 = [cp0 * ct0, sp0, cp0 * st0];
          const n10 = [cp0 * ct1, sp0, cp0 * st1];
          const n11 = [cp1 * ct1, sp1, cp1 * st1];
          const n01 = [cp1 * ct0, sp1, cp1 * st0];

          const v00 = [cx + n00[0] * rx, cy + n00[1] * ry, cz + n00[2] * rz];
          const v10 = [cx + n10[0] * rx, cy + n10[1] * ry, cz + n10[2] * rz];
          const v11 = [cx + n11[0] * rx, cy + n11[1] * ry, cz + n11[2] * rz];
          const v01 = [cx + n01[0] * rx, cy + n01[1] * ry, cz + n01[2] * rz];

          pushVert(v00[0], v00[1], v00[2], n00[0], n00[1], n00[2], r, g, b, a, 0, 0, mat);
          pushVert(v10[0], v10[1], v10[2], n10[0], n10[1], n10[2], r, g, b, a, 1, 0, mat);
          pushVert(v11[0], v11[1], v11[2], n11[0], n11[1], n11[2], r, g, b, a, 1, 1, mat);
          pushVert(v00[0], v00[1], v00[2], n00[0], n00[1], n00[2], r, g, b, a, 0, 0, mat);
          pushVert(v11[0], v11[1], v11[2], n11[0], n11[1], n11[2], r, g, b, a, 1, 1, mat);
          pushVert(v01[0], v01[1], v01[2], n01[0], n01[1], n01[2], r, g, b, a, 0, 1, mat);
        }
      }
    }

    // 任意兩點間的光滑圓柱管（四肢、霓虹滑軌、金屬路燈、棕櫚樹幹、舞台桁架、立體霓虹字）
    function pushCylinder(x0, y0, z0, x1, y1, z1, r0, r1, col, mat, segs) {
      const sN = segs || 8;
      let dx = x1 - x0, dy = y1 - y0, dz = z1 - z0;
      const len = Math.hypot(dx, dy, dz);
      if (len < 0.001) return;
      dx /= len; dy /= len; dz /= len;

      let ax = Math.abs(dy) < 0.9 ? 0 : 1;
      let ay = Math.abs(dy) < 0.9 ? 1 : 0;
      let az = 0;
      let ux = ay * dz - az * dy, uy = az * dx - ax * dz, uz = ax * dy - ay * dx;
      const ul = Math.hypot(ux, uy, uz) || 1;
      ux /= ul; uy /= ul; uz /= ul;
      const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;

      const cr = col[0], cg = col[1], cb = col[2], ca = col.length > 3 ? col[3] : 1.0;
      for (let i = 0; i < sN; i++) {
        const a0 = (i / sN) * Math.PI * 2;
        const a1 = ((i + 1) / sN) * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0);
        const c1 = Math.cos(a1), s1 = Math.sin(a1);
        const n0 = [ux * c0 + vx * s0, uy * c0 + vy * s0, uz * c0 + vz * s0];
        const n1 = [ux * c1 + vx * s1, uy * c1 + vy * s1, uz * c1 + vz * s1];

        const p00 = [x0 + n0[0] * r0, y0 + n0[1] * r0, z0 + n0[2] * r0];
        const p10 = [x0 + n1[0] * r0, y0 + n1[1] * r0, z0 + n1[2] * r0];
        const p11 = [x1 + n1[0] * r1, y1 + n1[1] * r1, z1 + n1[2] * r1];
        const p01 = [x1 + n0[0] * r1, y1 + n0[1] * r1, z1 + n0[2] * r1];

        pushVert(p00[0], p00[1], p00[2], n0[0], n0[1], n0[2], cr, cg, cb, ca, 0, 0, mat);
        pushVert(p10[0], p10[1], p10[2], n1[0], n1[1], n1[2], cr, cg, cb, ca, 1, 0, mat);
        pushVert(p11[0], p11[1], p11[2], n1[0], n1[1], n1[2], cr, cg, cb, ca, 1, 1, mat);
        pushVert(p00[0], p00[1], p00[2], n0[0], n0[1], n0[2], cr, cg, cb, ca, 0, 0, mat);
        pushVert(p11[0], p11[1], p11[2], n1[0], n1[1], n1[2], cr, cg, cb, ca, 1, 1, mat);
        pushVert(p01[0], p01[1], p01[2], n0[0], n0[1], n0[2], cr, cg, cb, ca, 0, 1, mat);
      }
    }

    // GTA 6 超跑風格 3D 迎面跑車（低趴寬體＋運動尾翼＋銳利迎面 LED 車頭燈＋車尾霓虹尾燈＋亮銀輪圈）
    function pushSleekCar(cx, cz, len, bodyCol, neonAcc) {
      const w = 2.28;
      // 低趴寬體底盤與主車體
      pushBox(cx, 0.56, cz, w, 0.60, len, bodyCol, 0, 0);
      // 流線斜背車身層次
      pushBox(cx, 0.94, cz + 0.14, w * 0.90, 0.24, len * 0.84, [bodyCol[0] * 0.92, bodyCol[1] * 0.92, bodyCol[2] * 0.92], 0, 0);
      // 反光全景玻璃座艙
      pushBox(cx, 1.30, cz + 0.18, w * 0.78, 0.52, len * 0.44, [0.10, 0.17, 0.28], 0, 0);
      pushBox(cx, 1.58, cz + 0.20, w * 0.66, 0.10, len * 0.34, bodyCol, 0, 0);
      // 帥氣改裝運動尾翼（+Z 車尾）
      pushBox(cx, 1.24, cz + len * 0.44, w * 0.92, 0.08, 0.36, [0.12, 0.14, 0.20], 0, 0);
      pushBox(cx - 0.62, 1.04, cz + len * 0.44, 0.10, 0.34, 0.22, [0.16, 0.18, 0.24], 0, 0);
      pushBox(cx + 0.62, 1.04, cz + len * 0.44, 0.10, 0.34, 0.22, [0.16, 0.18, 0.24], 0, 0);
      // 四顆深黑立體輪胎
      const wheelZ = len * 0.31;
      for (const sx of [-1, 1]) {
        for (const sz of [-wheelZ, wheelZ]) {
          pushSphere(cx + sx * (w * 0.48), 0.36, cz + sz, 0.16, 0.36, 0.36, [0.08, 0.09, 0.12], 0, 5, 8);
        }
      }
      // 迎面銳利雙層暖白 LED 車頭大燈與日行燈眉（面向玩家 -Z 側！）
      pushBox(cx - 0.74, 0.68, cz - len * 0.506, 0.52, 0.17, 0.09, [1.0, 0.97, 0.86], 8, 0);
      pushBox(cx + 0.74, 0.68, cz - len * 0.506, 0.52, 0.17, 0.09, [1.0, 0.97, 0.86], 8, 0);
      // 前保桿霓虹細燈條
      const trim = neonAcc || [0.18, 0.92, 1.0];
      pushBox(cx, 0.36, cz - len * 0.504, w * 0.76, 0.07, 0.07, trim, 8, 0);
      // 車尾連貫霓虹紅尾燈（+Z 側）
      pushBox(cx, 0.76, cz + len * 0.506, w * 0.88, 0.18, 0.09, [1.0, 0.14, 0.22], 8, 0);
    }

    // 迎面跑車前方柔和體積車頭燈光錐＋車底霓虹反光（Additive Pass 專用）
    function pushCarHeadlights(cx, cz, len, underglowCol) {
      const frontZ = cz - len * 0.52;
      const beamLen = 13.0;
      const beamCol = [1.0, 0.96, 0.80, 0.38];
      const beamAirCol = [0.88, 0.95, 1.0, 0.20];
      for (const sx of [-0.74, 0.74]) {
        const bx = cx + sx;
        // 貼近濕滑柏油路面的柔和扇形車燈光錐
        pushQuadN(
          [bx - 0.26, 0.22, frontZ], [bx + 0.26, 0.22, frontZ],
          [bx + 1.58, 0.06, frontZ - beamLen], [bx - 1.58, 0.06, frontZ - beamLen],
          [0, 1, 0], beamCol, 0, 0, 1, 1, 9
        );
        // 立體微傾空間體積光束（增加雨夜霧氣穿射感）
        pushQuadN(
          [bx, 0.80, frontZ], [bx, 0.46, frontZ],
          [bx + sx * 0.38, 0.08, frontZ - beamLen * 0.85], [bx + sx * 0.38, 1.24, frontZ - beamLen * 0.85],
          [1, 0, 0], beamAirCol, 0, 0, 1, 1, 9
        );
      }
      // 柔和霓虹底盤燈路面漫射（Underglow）
      const ug = underglowCol || [0.18, 0.90, 1.0];
      pushQuadN(
        [cx - 1.75, 0.05, cz - len * 0.54], [cx + 1.75, 0.05, cz - len * 0.54],
        [cx + 1.75, 0.05, cz + len * 0.54], [cx - 1.75, 0.05, cz + len * 0.54],
        [0, 1, 0], [ug[0], ug[1], ug[2], 0.36], 0, 0.15, 1, 0.85, 9
      );
    }

    // Vice City 經典 3D 熱帶棕櫚樹（彎曲樹幹＋7 片海風輕搖豐滿立體葉片）
    function pushPalmTree(bx, bz, height, leanDir, swayRad) {
      const trunkCol = [0.24, 0.16, 0.13];
      const x1 = bx + leanDir * 0.55;
      const y1 = height * 0.36;
      const x2 = bx + leanDir * 1.25 + swayRad * 0.45;
      const y2 = height * 0.72;
      const topX = bx + leanDir * 1.75 + swayRad * 1.1;
      const topY = height;
      pushCylinder(bx, 0.15, bz, x1, y1, bz, 0.30, 0.24, trunkCol, 0, 5);
      pushCylinder(x1, y1, bz, x2, y2, bz, 0.24, 0.19, trunkCol, 0, 5);
      pushCylinder(x2, y2, bz, topX, topY, bz, 0.19, 0.14, trunkCol, 0, 5);

      const frondCol = [0.09, 0.32, 0.19];
      for (let f = 0; f < 7; f++) {
        const ang = (f / 7) * Math.PI * 2 + swayRad * 0.25;
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const px = -sa, pz = ca;
        const midLen = 2.25, tipLen = 4.2;
        const midX = topX + ca * midLen, midY = topY + 0.68, midZ = bz + sa * midLen;
        const tipX = topX + ca * tipLen, tipY = topY - 1.25 + swayRad * 0.38, tipZ = bz + sa * tipLen;
        const wBase = 0.26, wMid = 0.68, wTip = 0.08;
        pushQuadN(
          [topX - px * wBase, topY, bz - pz * wBase], [topX + px * wBase, topY, bz + pz * wBase],
          [midX + px * wMid, midY, midZ + pz * wMid], [midX - px * wMid, midY, midZ - pz * wMid],
          [ca * 0.3, 0.9, sa * 0.3], frondCol, 0, 0, 1, 0.5, 10
        );
        pushQuadN(
          [midX - px * wMid, midY, midZ - pz * wMid], [midX + px * wMid, midY, midZ + pz * wMid],
          [tipX + px * wTip, tipY, tipZ + pz * wTip], [tipX - px * wTip, tipY, tipZ - pz * wTip],
          [ca * 0.5, 0.6, sa * 0.5], frondCol, 0, 0.5, 1, 1, 10
        );
      }
    }

    // 路燈柔和暖光體積光暈錐（Additive Pass 專用）
    function pushLampHalo(lx, ly, lz, col) {
      const rTop = 0.45, rBot = 2.65, hBot = 0.15;
      const c = [col[0], col[1], col[2], 0.19];
      pushQuadN(
        [lx - rTop, ly, lz], [lx + rTop, ly, lz],
        [lx + rBot, hBot, lz], [lx - rBot, hBot, lz],
        [0, 0, -1], c, 0, 0, 1, 1, 9
      );
      pushQuadN(
        [lx, ly, lz - rTop], [lx, ly, lz + rTop],
        [lx, hBot, lz + rBot], [lx, hBot, lz - rBot],
        [1, 0, 0], c, 0, 0, 1, 1, 9
      );
    }

    // 終點大舞台天空旋轉探照燈體積光柱（Additive Pass 專用）
    function pushSearchlight(bx, by, bz, tx, ty, tz, rBase, rTop, col) {
      const c = [col[0], col[1], col[2], col.length > 3 ? col[3] : 0.32];
      pushQuadN(
        [bx - rBase, by, bz], [bx + rBase, by, bz],
        [tx + rTop, ty, tz], [tx - rTop, ty, tz],
        [0, 0, -1], c, 0, 0, 1, 1, 9
      );
      pushQuadN(
        [bx, by, bz - rBase], [bx, by, bz + rBase],
        [tx, ty, tz + rTop], [tx, ty, tz - rTop],
        [1, 0, 0], c, 0, 0, 1, 1, 9
      );
    }

    // 甩尾閃車／衝破光環 3D 亮眼擴張衝擊波光環（Additive Pass 專用，內外緣全圓周柔邊羽化）
    function pushShockwaveRing(cx, cy, cz, radius, thickness, col) {
      const segs = 16;
      const rIn = Math.max(0.15, radius - thickness);
      const rOut = radius;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const c0 = Math.cos(a0), s0 = Math.sin(a0);
        const c1 = Math.cos(a1), s1 = Math.sin(a1);
        // u: 0->1 橫跨徑向內外緣做雙邊羽化；v 固定 0.22 確保圓周 360 度連續無接縫！
        pushQuadN(
          [cx + c0 * rIn, cy + s0 * rIn, cz], [cx + c0 * rOut, cy + s0 * rOut, cz],
          [cx + c1 * rOut, cy + s1 * rOut, cz], [cx + c1 * rIn, cy + s1 * rIn, cz],
          [0, 0, -1], col, 0, 0.22, 1, 0.22, 9
        );
      }
    }

    function beginFrame(lvCfg, timeSec, speedFactor) {
      vCount = 0;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clearColor(lvCfg.skyHor[0], lvCfg.skyHor[1], lvCfg.skyHor[2], 1.0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      // 滿螢幕 GTA 6 電影感大氣天空（雨夜／粉金巨日夕陽／極光夜空）
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.useProgram(skyProg);
      gl.bindBuffer(gl.ARRAY_BUFFER, skyBuf);
      gl.enableVertexAttribArray(locSkyQuad);
      gl.vertexAttribPointer(locSkyQuad, 2, gl.FLOAT, false, 0, 0);
      gl.uniform3fv(uSkyTop, lvCfg.skyTop);
      gl.uniform3fv(uSkyHor, lvCfg.skyHor);
      gl.uniform3fv(uSkyAcc1, lvCfg.accent);
      gl.uniform3fv(uSkyAcc2, lvCfg.accent2);
      gl.uniform3fv(uSkySun, lvCfg.sunCol);
      gl.uniform1f(uSkyStyle, lvCfg.skyStyle);
      gl.uniform1f(uSkyTime, timeSec);
      gl.uniform1f(uSkySpeed, speedFactor || 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }

    function flush(vp, camPos, timeSec, lvCfg, speedFactor, mode) {
      if (vCount === 0) return;
      gl.useProgram(prog);
      if (mode === 'additive') {
        gl.depthMask(false);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      } else if (mode === 'translucent') {
        gl.depthMask(false);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      } else {
        gl.depthMask(true);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }

      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, vData.subarray(0, vCount * STRIDE), gl.DYNAMIC_DRAW);

      const bStride = STRIDE * 4;
      gl.enableVertexAttribArray(locPos);
      gl.vertexAttribPointer(locPos, 3, gl.FLOAT, false, bStride, 0);
      gl.enableVertexAttribArray(locNorm);
      gl.vertexAttribPointer(locNorm, 3, gl.FLOAT, false, bStride, 12);
      gl.enableVertexAttribArray(locCol);
      gl.vertexAttribPointer(locCol, 4, gl.FLOAT, false, bStride, 24);
      gl.enableVertexAttribArray(locUv);
      gl.vertexAttribPointer(locUv, 2, gl.FLOAT, false, bStride, 40);
      gl.enableVertexAttribArray(locMat);
      gl.vertexAttribPointer(locMat, 1, gl.FLOAT, false, bStride, 48);

      gl.uniformMatrix4fv(uVP, false, vp);
      gl.uniform3fv(uCamPos, camPos);
      gl.uniform1f(uTime, timeSec);
      gl.uniform3fv(uFogCol, lvCfg.fogCol);
      gl.uniform3fv(uSunCol, lvCfg.sunCol);
      gl.uniform3fv(uAccent1, lvCfg.accent);
      gl.uniform3fv(uAccent2, lvCfg.accent2);
      gl.uniform1f(uWetness, lvCfg.wetness);
      gl.uniform1f(uSpeedFactor, speedFactor || 0);

      gl.drawArrays(gl.TRIANGLES, 0, vCount);
      gl.depthMask(true);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      vCount = 0;
    }

    function dispose() {
      try {
        gl.deleteBuffer(buf);
        gl.deleteBuffer(skyBuf);
        gl.deleteProgram(prog);
        gl.deleteProgram(skyProg);
        gl.deleteShader(vs);
        gl.deleteShader(fs);
        gl.deleteShader(skyVs);
        gl.deleteShader(skyFs);
        const ext = gl.getExtension('WEBGL_lose_context');
        if (ext) ext.loseContext();
      } catch (_) {}
    }

    return {
      gl, pushQuadN, pushBox, pushSphere, pushCylinder,
      pushSleekCar, pushCarHeadlights, pushPalmTree, pushLampHalo, pushSearchlight, pushShockwaveRing,
      beginFrame, flush, dispose
    };
  }

  // 終點 3D 演唱會舞台巨型立體發光霓虹字管 (N E O N)
  function pushNeon3DLetters(glr, centerX, baseY, z) {
    const letters = [
      // N (電光藍)
      {
        col: [0.22, 0.62, 1.0],
        segs: [
          [-1.5, 0, -1.5, 4.4],
          [-1.5, 4.4, 1.5, 0],
          [1.5, 0, 1.5, 4.4]
        ]
      },
      // E (亮桃紅)
      {
        col: [1.0, 0.28, 0.34],
        segs: [
          [-1.4, 0, -1.4, 4.4],
          [-1.4, 4.4, 1.4, 4.4],
          [-1.4, 2.2, 1.0, 2.2],
          [-1.4, 0, 1.4, 0]
        ]
      },
      // O (暖金黃)
      {
        col: [1.0, 0.84, 0.18],
        segs: [
          [-1.4, 0.4, -1.4, 4.0],
          [-1.4, 4.0, 1.4, 4.0],
          [1.4, 4.0, 1.4, 0.4],
          [1.4, 0.4, -1.4, 0.4]
        ]
      },
      // N (翡翠綠)
      {
        col: [0.20, 0.92, 0.50],
        segs: [
          [-1.5, 0, -1.5, 4.4],
          [-1.5, 4.4, 1.5, 0],
          [1.5, 0, 1.5, 4.4]
        ]
      },
      // ! (亮電光青)
      {
        col: [0.18, 0.94, 1.0],
        segs: [
          [0, 1.3, 0, 4.4],
          [0, 0.0, 0, 0.55]
        ]
      }
    ];
    const spacing = 4.6;
    const startX = centerX - ((letters.length - 1) * spacing) * 0.5;
    letters.forEach((lt, idx) => {
      const ox = startX + idx * spacing;
      lt.segs.forEach(s => {
        glr.pushCylinder(ox + s[0], baseY + s[1], z, ox + s[2], baseY + s[3], z, 0.30, 0.30, lt.col, 8, 8);
      });
    });
  }

  // =========================================================================
  // 註冊 #101 霓虹城市 3D 跑酷王（NEON SCRAMBLE 3D）
  // =========================================================================
  registerGame({
    id: 'g101',
    num: 101,
    title: '霓虹城市 3D 跑酷王',
    category: 'arcade',
    icon: '⚡',
    ages: ['3-6', '7-8', '9-10', '11-12'],
    ageLabel: '全齡3D旗艦',
    sourceTag: '3D電影級跑酷',
    bgmTrack: 10,
    bannerGrad: 'linear-gradient(135deg, #0b1120 0%, #1e1b4b 55%, #0284c7 100%)',
    rulesText: '穿梭雨夜東京霓虹都市！按左鍵往左、右鍵往右閃車、跳上霓虹滑軌與飛簷走壁、穿過發光加速環衝上終點 3D 大舞台！',
    setup(api) {
      const lvCfg = LEVELS[(api.level - 1) % LEVELS.length];
      const LANE_W = 3.5;
      // 嚴格對應螢幕左右：lane 0 = 左車道 (-3.5), lane 1 = 中車道 (0), lane 2 = 右車道 (+3.5)
      const LANE_X = [-LANE_W, 0, LANE_W];

      let seed = api.level * 9187 + 1337;
      function rand() {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      }

      function roadCenterX(z) {
        return Math.sin(z * 0.0115 + api.level * 0.8) * lvCfg.curveAmp
          + Math.sin(z * 0.026 + api.level * 1.9) * (lvCfg.curveAmp * 0.34);
      }

      function roadSlopeX(z) {
        return Math.cos(z * 0.0115 + api.level * 0.8) * lvCfg.curveAmp * 0.0115
          + Math.cos(z * 0.026 + api.level * 1.9) * (lvCfg.curveAmp * 0.34) * 0.026;
      }

      const cars = [];
      const rails = [];
      const wallRuns = [];
      const boostRings = [];
      const coins = [];
      const signs = [];
      const buildings = [];

      // 寫實都市商業摩天大樓群（隨關卡氛圍配色：東京雨夜冷灰／罪惡城夕陽暖紫／極光深藍）
      const signPalettes = lvCfg.mood === 'vice'
        ? [[1.0, 0.28, 0.66], [0.14, 0.94, 0.88], [1.0, 0.72, 0.24]]
        : (lvCfg.mood === 'aurora'
          ? [[0.20, 0.96, 0.78], [0.68, 0.42, 1.0], [1.0, 0.56, 0.22]]
          : [[0.84, 0.22, 0.38], [0.18, 0.72, 0.98], [0.98, 0.74, 0.24]]);
      for (let z = -20; z <= lvCfg.length + 110; z += 14) {
        for (const side of [-1, 1]) {
          const w = 7.5 + rand() * 8.5;
          const d = 10.5 + rand() * 4.5;
          const h = 22 + rand() * 42;
          const off = 11.8 + w * 0.5 + rand() * 2.8;
          const tint = rand();
          const baseCol = lvCfg.mood === 'vice'
            ? (tint < 0.33 ? [0.22, 0.16, 0.28] : (tint < 0.66 ? [0.28, 0.19, 0.25] : [0.16, 0.18, 0.28]))
            : (tint < 0.33 ? [0.15, 0.18, 0.25] : (tint < 0.66 ? [0.22, 0.19, 0.22] : [0.12, 0.17, 0.26]));
          const hasNeonSign = rand() > 0.36;
          const hasCantilever = rand() > 0.62;
          const signCol = signPalettes[Math.floor(rand() * signPalettes.length)];
          const signCol2 = signPalettes[Math.floor(rand() * signPalettes.length)];
          buildings.push({
            z, side, w, h, d, off, baseCol, hasNeonSign, hasCantilever, signCol, signCol2,
            signY: 7 + rand() * Math.min(16, h * 0.5),
            signH: 4.0 + rand() * 4.8,
            cantY: 8.5 + rand() * Math.min(12, h * 0.35),
            hasSpire: h > 44 && rand() > 0.55
          });
        }
      }

      for (let z = 110; z < lvCfg.length - 80; z += 175) {
        signs.push({ z, labelA: lvCfg.signA, labelB: lvCfg.signB });
      }

      // 生成豐富公平的跑酷機關段
      let cursorZ = 56;
      let segIdx = 0;
      const carPalettes = [
        { body: [0.76, 0.14, 0.22], neon: [1.0, 0.26, 0.42] }, // 經典酒紅超跑
        { body: [0.16, 0.34, 0.58], neon: [0.18, 0.92, 1.0] }, // 午夜電光藍轎跑
        { body: [0.78, 0.80, 0.88], neon: [0.24, 0.96, 0.84] }, // 珍珠銀超跑
        { body: [0.88, 0.58, 0.12], neon: [1.0, 0.78, 0.20] }, // 黃金計程車跑車
        { body: [0.18, 0.16, 0.26], neon: [0.96, 0.32, 0.82] }  // 罪惡紫黑超跑
      ];
      while (cursorZ < lvCfg.length - 75) {
        const mode = segIdx % 4;
        if (mode === 0) {
          const railLane = Math.floor(rand() * 3);
          const len = 46 + rand() * 22;
          rails.push({ lane: railLane, zStart: cursorZ, zEnd: cursorZ + len, y: 2.35 });
          for (let cz = cursorZ + 6; cz <= cursorZ + len - 4; cz += 7) {
            coins.push({ lane: railLane, z: cz, y: 3.35, taken: false });
          }
          const otherLane = (railLane + 1 + Math.floor(rand() * 2)) % 3;
          const cp = carPalettes[Math.floor(rand() * carPalettes.length)];
          cars.push({
            lane: otherLane,
            z: cursorZ + len * 0.55,
            speed: 8 + rand() * 8,
            len: 4.8,
            col: cp.body,
            neonCol: cp.neon,
            nearMissed: false,
            hit: false
          });
          cursorZ += len + 34;
        } else if (mode === 1) {
          const side = rand() > 0.5 ? 1 : -1;
          const lane = side < 0 ? 0 : 2;
          const len = 46 + rand() * 18;
          wallRuns.push({ side, lane, zStart: cursorZ, zEnd: cursorZ + len, y: 3.1 });
          for (let cz = cursorZ + 8; cz <= cursorZ + len - 6; cz += 8) {
            coins.push({ lane, z: cz, y: 3.25, taken: false });
          }
          boostRings.push({ lane: 1, z: cursorZ + len + 18, y: 2.35, passed: false });
          cursorZ += len + 44;
        } else if (mode === 2) {
          for (let k = 0; k < 2; k++) {
            const safeLane = Math.floor(rand() * 3);
            const cz = cursorZ + k * 28;
            for (let ln = 0; ln < 3; ln++) {
              if (ln === safeLane) {
                coins.push({ lane: ln, z: cz, y: 1.2, taken: false });
              } else if (k === 0 || rand() < 0.72) {
                const cp = carPalettes[Math.floor(rand() * carPalettes.length)];
                cars.push({
                  lane: ln,
                  z: cz,
                  speed: 7 + rand() * 10,
                  len: 4.6 + rand() * 1.1,
                  col: cp.body,
                  neonCol: cp.neon,
                  nearMissed: false,
                  hit: false
                });
              }
            }
          }
          cursorZ += 72;
        } else {
          const ringLane = Math.floor(rand() * 3);
          boostRings.push({ lane: ringLane, z: cursorZ + 10, y: 2.4, passed: false });
          for (let cz = cursorZ; cz <= cursorZ + 32; cz += 8) {
            coins.push({ lane: ringLane, z: cz, y: 1.5 + Math.sin((cz - cursorZ) * 0.1) * 1.1, taken: false });
          }
          cursorZ += 56;
        }
        segIdx++;
      }

      boostRings.push({ lane: 1, z: lvCfg.length - 36, y: 2.45, passed: false });

      let phase = 'MAP_INTRO';
      let phaseTimer = 0;
      let autoPilot = false;
      let photoMode = false;
      let photoOrbit = 0;

      const player = {
        lane: 1,
        laneX: 0,
        z: 0,
        y: 34,
        vy: 0,
        speed: lvCfg.speed,
        boostTimer: 0,
        slideTimer: 0,
        invulnTimer: 0,
        shields: 3,
        maxShields: 3,
        onRail: false,
        onWall: 0,
        camRoll: 0,
        camFov: 60,
        camPitch: 0,
        camZoom: 0,
        wingOpen: 0,
        nearMissSlowTimer: 0,
        nearMissFlash: 0,
        railSparkAcc: 0,
        runCycle: 0,
        score: 0,
        combo: 1,
        comboTimer: 0,
        maxComboTimer: 4.5,
        stunts: 0
      };

      let musicIntensity = 0.24;
      let musicSyncAcc = 0;
      function pushAudioIntensity(val, force) {
        if (!force && musicSyncAcc < 0.12) return;
        musicSyncAcc = 0;
        if (typeof window !== 'undefined' && window.KidsAudio && typeof window.KidsAudio.setIntensity === 'function') {
          try {
            window.KidsAudio.setIntensity(Math.max(0, Math.min(1, val)));
          } catch (_) {}
        }
      }

      const trail = [];
      const sparks = [];
      const shockwaves = [];
      const callouts = [];
      const raindrops = [];
      for (let i = 0; i < 75; i++) {
        raindrops.push({
          x: Math.random() * 888 - 44,
          y: Math.random() * 500,
          len: 12 + Math.random() * 18,
          spd: 560 + Math.random() * 380,
          phase: Math.random() * Math.PI * 2
        });
      }

      let glCanvas = null;
      let hudCanvas = null;
      let hudCtx = null;
      let glr = null;

      if (api.dom && typeof document !== 'undefined' && typeof document.createElement === 'function') {
        try {
          api.dom.innerHTML = '';
          api.dom.style.pointerEvents = 'none';
          const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
          const rw = Math.round(1280 * dpr);
          const rh = Math.round(720 * dpr);

          glCanvas = document.createElement('canvas');
          glCanvas.width = rw;
          glCanvas.height = rh;
          glCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:1;';
          api.dom.appendChild(glCanvas);
          glr = createNeonGLRenderer(glCanvas);

          if (glr) {
            hudCanvas = document.createElement('canvas');
            hudCanvas.width = rw;
            hudCanvas.height = rh;
            hudCanvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;z-index:2;';
            api.dom.appendChild(hudCanvas);
            hudCtx = hudCanvas.getContext('2d');
          } else {
            api.dom.innerHTML = '';
            glCanvas = null;
          }
        } catch (_) {
          glr = null;
          glCanvas = null;
          hudCanvas = null;
          hudCtx = null;
        }
      }

      // 測試探針（供自動化測試驗證按左往左、按右往右投影螢幕座標！）
      if (typeof window !== 'undefined') {
        window.__g101Debug = () => ({
          phase,
          lane: player.lane,
          laneX: Number(player.laneX.toFixed(3)),
          z: Number(player.z.toFixed(2)),
          y: Number(player.y.toFixed(2)),
          screenX: player.__lastScreenX || 400
        });
      }

      api.onCleanup(() => {
        pushAudioIntensity(0.35, true);
        if (glr) glr.dispose();
        if (api.dom) api.dom.innerHTML = '';
        if (typeof window !== 'undefined') delete window.__g101Debug;
      });

      api.enableDPad('all');
      api.setPrompt(`第 ${api.level} 關「${lvCfg.name}」：點「開始跑酷」出發！按左鍵往左、右鍵往右！`, true);
      api.setScore(0, `${lvCfg.length} 公尺`);
      pushAudioIntensity(0.24, true);

      function addCallout(text, color) {
        callouts.push({ text, color: color || '#FACC15', life: 1.55 });
        if (callouts.length > 2) callouts.shift();
      }

      function spawnShockwave(wx, wy, wz, col, maxR) {
        shockwaves.push({
          x: wx, y: wy, z: wz,
          r: 0.7,
          maxR: maxR || 4.8,
          col: col || [0.22, 0.98, 0.76],
          life: 0.45,
          maxLife: 0.45
        });
        if (shockwaves.length > 6) shockwaves.shift();
      }

      function spawnSparks(wx, wy, wz, isFinale, customCol) {
        const pal = [[1.0, 0.85, 0.25], [0.22, 0.94, 1.0], [1.0, 0.35, 0.55], [0.35, 1.0, 0.55]];
        const col = customCol || (isFinale ? pal[Math.floor(Math.random() * pal.length)] : [1.0, 0.88, 0.32]);
        const count = isFinale ? 28 : 18;
        for (let i = 0; i < count; i++) {
          const theta = (i / count) * Math.PI * 2 + Math.random() * 0.3;
          const phi = Math.random() * Math.PI * 0.8;
          const spd = isFinale ? (7 + Math.random() * 14) : (8 + Math.random() * 11);
          sparks.push({
            x: wx + Math.cos(theta) * (isFinale ? 0.2 : 1.5),
            y: wy + Math.sin(theta) * (isFinale ? 0.2 : 1.3),
            z: wz,
            vx: Math.cos(theta) * Math.sin(phi) * spd,
            vy: Math.sin(theta) * Math.sin(phi) * spd + (isFinale ? 5 : 3),
            vz: Math.cos(phi) * (isFinale ? spd : spd * 0.4) + (isFinale ? 0 : 10),
            col,
            len: isFinale ? 0.55 : 0.75,
            life: isFinale ? (1.1 + Math.random() * 0.6) : (0.52 + Math.random() * 0.3)
          });
        }
      }

      function startSkyDrop() {
        if (phase !== 'MAP_INTRO') return;
        phase = 'SKY_DROP';
        phaseTimer = 0;
        player.z = 0;
        player.y = 32;
        player.vy = -12;
        player.lane = 1;
        player.laneX = 0;
        trail.length = 0;
        shockwaves.length = 0;
        api.sfx('magic');
        pushAudioIntensity(0.68, true);
        api.setPrompt(`🚀 高空俯衝！左右鍵／滑動閃車、上鍵跳躍上滑軌，衝向「${lvCfg.name}」大舞台！`, true);
        setupActionHotspots();
      }

      function shiftLane(dir) {
        if (phase !== 'RACING' || photoMode) return;
        const next = Math.max(0, Math.min(2, player.lane + dir));
        if (next !== player.lane) {
          player.lane = next;
          api.sfx('slice');
        }
      }

      function triggerJump() {
        if (phase === 'MAP_INTRO') {
          startSkyDrop();
          return;
        }
        if (phase !== 'RACING' || photoMode) return;
        if (player.y <= 0.12 || player.onRail || player.onWall !== 0) {
          player.vy = 16.5;
          player.onRail = false;
          player.onWall = 0;
          player.slideTimer = 0;
          api.sfx('jump');
        }
      }

      function triggerSlide() {
        if (phase !== 'RACING' || photoMode) return;
        player.slideTimer = 0.65;
        if (player.y > 0.2) player.vy = -26;
        player.onRail = false;
        player.onWall = 0;
        api.sfx('pop');
      }

      function toggleAutoPilot() {
        autoPilot = !autoPilot;
        api.sfx('click');
        api.speak(autoPilot ? '自動駕駛開啟！欣賞電影級霓虹特技吧！' : '切回手動控制囉！按左鍵往左、右鍵往右！', { force: true });
        setupActionHotspots();
      }

      function togglePhotoMode() {
        if (phase === 'MAP_INTRO') return;
        photoMode = !photoMode;
        photoOrbit = 0;
        api.sfx(photoMode ? 'star' : 'click');
        api.speak(photoMode ? '拍照定格模式！再點一下繼續奔跑！' : '繼續奔跑衝刺！', { force: true });
        setupActionHotspots();
      }

      function setupActionHotspots() {
        api.clearHotspots();
        if (phase === 'MAP_INTRO') {
          api.addHotspot('start_3d', 270, 392, 260, 66, '開始霓虹城市 3D 跑酷！', startSkyDrop, false);
          api.addHotspot('auto_btn_intro', 648, 14, 140, 34, autoPilot ? '關閉自動駕駛' : '開啟自動駕駛模式', toggleAutoPilot, false);
        } else {
          api.addHotspot('auto_btn', 562, 12, 114, 30, autoPilot ? '自動駕駛已開啟，點一下切回手動' : '開啟自動駕駛模式', toggleAutoPilot, false);
          api.addHotspot('photo_btn', 682, 12, 108, 30, photoMode ? '結束拍照模式繼續跑' : '拍照模式定格精彩瞬間', togglePhotoMode, false);
        }
      }
      setupActionHotspots();

      let dragStart = null;
      let dragConsumed = false;

      api.onPointerDown((x, y) => {
        if (phase === 'MAP_INTRO') return;
        if (x >= 555 && y <= 50) return;
        dragStart = { x, y };
        dragConsumed = false;
      });

      api.onPointerMove((x, y) => {
        if (!dragStart || dragConsumed || phase !== 'RACING' || photoMode) return;
        const dx = x - dragStart.x;
        const dy = y - dragStart.y;
        if (Math.hypot(dx, dy) > 26) {
          dragConsumed = true;
          if (Math.abs(dx) > Math.abs(dy)) {
            shiftLane(dx > 0 ? 1 : -1);
          } else if (dy < 0) {
            triggerJump();
          } else {
            triggerSlide();
          }
        }
      });

      api.onPointerUp((x, y) => {
        if (dragStart && !dragConsumed && phase === 'RACING' && !photoMode) {
          if (y < 190) triggerJump();
          else if (x < 320) shiftLane(-1);
          else if (x > 480) shiftLane(1);
          else triggerJump();
        }
        dragStart = null;
        dragConsumed = false;
      });

      api.onKeyDown((key) => {
        if (key === 'ArrowLeft' || key === 'a' || key === 'A') shiftLane(-1);
        else if (key === 'ArrowRight' || key === 'd' || key === 'D') shiftLane(1);
        else if (key === 'ArrowUp' || key === 'w' || key === 'W' || key === ' ') triggerJump();
        else if (key === 'ArrowDown' || key === 's' || key === 'S') triggerSlide();
        else if (key === 'Enter' && phase === 'MAP_INTRO') startSkyDrop();
        else if (key === 'p' || key === 'P') togglePhotoMode();
      });

      function runAutoPilotAI() {
        const danger = [false, false, false];
        for (let i = 0; i < cars.length; i++) {
          const c = cars[i];
          const dz = c.z - player.z;
          if (dz > -2 && dz < 32) danger[c.lane] = true;
        }
        for (let i = 0; i < rails.length; i++) {
          const r = rails[i];
          if (r.zStart - player.z > 2 && r.zStart - player.z < 22 && !danger[r.lane]) {
            player.lane = r.lane;
            if (r.zStart - player.z < 8 && player.y < 0.2) triggerJump();
            return;
          }
        }
        for (let i = 0; i < boostRings.length; i++) {
          const b = boostRings[i];
          if (!b.passed && b.z - player.z > 2 && b.z - player.z < 26 && !danger[b.lane]) {
            player.lane = b.lane;
            if (b.z - player.z < 10 && player.y < 0.2) triggerJump();
            return;
          }
        }
        for (let i = 0; i < wallRuns.length; i++) {
          const w = wallRuns[i];
          if (w.zStart - player.z > 1 && w.zStart - player.z < 18 && !danger[w.lane]) {
            player.lane = w.lane;
            if (w.zStart - player.z < 7 && player.y < 0.2) triggerJump();
            return;
          }
        }
        if (danger[player.lane]) {
          for (const ln of [1, 0, 2]) {
            if (!danger[ln]) {
              player.lane = ln;
              return;
            }
          }
          triggerJump();
        }
      }

      let finaleDone = false;
      api.onUpdate((dt) => {
        if (photoMode) {
          photoOrbit += dt * 0.65;
          return;
        }

        // 甩尾閃車電影級微慢動作（子彈時間慢半拍張力，平滑回彈至 1.0）
        if (player.nearMissSlowTimer > 0) {
          player.nearMissSlowTimer = Math.max(0, player.nearMissSlowTimer - dt);
        }
        if (player.nearMissFlash > 0) {
          player.nearMissFlash = Math.max(0, player.nearMissFlash - dt);
        }
        const slowRatio = player.nearMissSlowTimer > 0 ? (0.58 + 0.42 * (1 - player.nearMissSlowTimer / 0.24)) : 1.0;
        const simDt = dt * slowRatio;

        for (let i = 0; i < raindrops.length; i++) {
          const r = raindrops[i];
          if (lvCfg.rainRate > 0.05) {
            r.y += r.spd * simDt * (phase === 'SKY_DROP' ? -1.4 : 1.0);
            r.x -= r.spd * 0.12 * simDt;
          } else {
            // Vice Sunset 溫暖海風飄浮粉金光塵微粒
            r.y -= (24 + (i % 5) * 8) * dt;
            r.x += Math.sin(phaseTimer * 1.4 + r.phase) * 28 * dt;
          }
          if (r.y > 520) { r.y = -20; r.x = Math.random() * 940 - 44; }
          if (r.y < -30) { r.y = 510; r.x = Math.random() * 940 - 44; }
        }

        for (let i = callouts.length - 1; i >= 0; i--) {
          callouts[i].life -= dt;
          if (callouts[i].life <= 0) callouts.splice(i, 1);
        }

        for (let i = shockwaves.length - 1; i >= 0; i--) {
          const sw = shockwaves[i];
          sw.life -= dt;
          const p = 1 - Math.max(0, sw.life / sw.maxLife);
          sw.r = 0.7 + (sw.maxR - 0.7) * (1 - Math.pow(1 - p, 2.4));
          if (phase === 'RACING') {
            const prevZ = sw.z;
            sw.z += player.speed * simDt * 0.78;
            sw.x += roadCenterX(sw.z) - roadCenterX(prevZ);
          }
          if (sw.life <= 0) shockwaves.splice(i, 1);
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
          const f = sparks[i];
          f.x += f.vx * simDt;
          f.y += f.vy * simDt;
          f.z += f.vz * simDt;
          f.vy -= 13 * simDt;
          f.life -= dt;
          if (f.life <= 0) sparks.splice(i, 1);
        }

        musicSyncAcc += dt;
        phaseTimer += dt;
        if (phase === 'MAP_INTRO') {
          musicIntensity += (0.24 - musicIntensity) * Math.min(1, dt * 3);
          pushAudioIntensity(musicIntensity, false);
          return;
        }

        if (phase === 'SKY_DROP') {
          player.z += 22 * dt;
          player.y = Math.max(0, 32 * (1 - Math.pow(Math.min(1, phaseTimer / 1.45), 1.45)));
          player.runCycle += dt * 10;
          player.wingOpen += (1.0 - player.wingOpen) * Math.min(1, dt * 7);
          const wx = roadCenterX(player.z) + player.laneX;
          trail.unshift({ x: wx, y: player.y + 1.15, z: player.z });
          if (trail.length > 34) trail.pop();
          musicIntensity += (0.68 - musicIntensity) * Math.min(1, dt * 4);
          pushAudioIntensity(musicIntensity, false);
          if (phaseTimer >= 1.45) {
            phase = 'RACING';
            phaseTimer = 0;
            player.y = 0;
            player.vy = 0;
            player.boostTimer = 0.95;
            api.sfx('bounce');
            spawnShockwave(roadCenterX(player.z) + player.laneX, 0.8, player.z + 1.0, [1.0, 0.84, 0.24], 5.2);
            addCallout('⚡ 完美著陸・全速衝刺！', '#FACC15');
          }
          return;
        }

        if (phase === 'FINALE') {
          player.runCycle += dt * 12;
          player.y = Math.abs(Math.sin(phaseTimer * 7)) * 1.15;
          player.camRoll += (0 - player.camRoll) * Math.min(1, dt * 6);
          player.wingOpen += (1.0 - player.wingOpen) * Math.min(1, dt * 6);
          musicIntensity += (1.0 - musicIntensity) * Math.min(1, dt * 4);
          pushAudioIntensity(musicIntensity, false);
          if (Math.random() < dt * 3.8) {
            const sx = roadCenterX(lvCfg.length + 18) + (Math.random() - 0.5) * 18;
            spawnSparks(sx, 8 + Math.random() * 9, lvCfg.length + 24 + Math.random() * 10, true);
            api.sfx('pop');
          }
          if (phaseTimer >= 2.2 && !finaleDone) {
            finaleDone = true;
            const stars = player.shields >= 2 ? 3 : (player.shields >= 1 ? 2 : 1);
            api.winLevel(stars, Math.round(player.score), `太帥了！你征服了「${lvCfg.name}」，登上霓虹大舞台獲得 ${Math.round(player.score)} 分！`);
          }
          return;
        }

        if (autoPilot) runAutoPilotAI();

        if (player.boostTimer > 0) player.boostTimer = Math.max(0, player.boostTimer - dt);
        if (player.slideTimer > 0) player.slideTimer = Math.max(0, player.slideTimer - dt);
        if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
        if (player.comboTimer > 0) {
          player.comboTimer -= dt;
          if (player.comboTimer <= 0) player.combo = 1;
        }

        const targetSpeed = lvCfg.speed + (player.boostTimer > 0 ? 23 : 0) + (player.onRail || player.onWall !== 0 ? 9 : 0) + Math.min(6, (player.combo - 1) * 0.7);
        player.speed += (targetSpeed - player.speed) * Math.min(1, dt * 5.2);
        player.z += player.speed * simDt;
        player.score += player.speed * simDt * (1 + player.combo * 0.4);
        player.runCycle += simDt * (player.speed * 0.42);

        const targetLaneX = LANE_X[player.lane];
        player.laneX += (targetLaneX - player.laneX) * Math.min(1, dt * 13);

        // 霓虹滑軌
        let activeRail = null;
        for (let i = 0; i < rails.length; i++) {
          const r = rails[i];
          if (player.z >= r.zStart && player.z <= r.zEnd && Math.abs(player.laneX - LANE_X[r.lane]) < 1.35) {
            if (player.y >= r.y - 1.1 && player.y <= r.y + 2.4 && player.vy <= 4) {
              activeRail = r;
              break;
            }
          }
        }
        if (activeRail) {
          if (!player.onRail) {
            player.onRail = true;
            player.stunts++;
            player.combo = Math.min(12, player.combo + 1);
            player.comboTimer = player.maxComboTimer;
            player.score += 600;
            api.sfx('star');
            addCallout('🔥 霓虹滑軌 RAIL GRIND 2x', '#FB923C');
          }
          player.y = activeRail.y;
          player.vy = 0;
          player.score += 240 * simDt;
          // 滑軌腳底持續迸發電光橘金火花
          player.railSparkAcc += dt;
          if (player.railSparkAcc > 0.09) {
            player.railSparkAcc = 0;
            const rwx = roadCenterX(player.z) + player.laneX;
            sparks.push({
              x: rwx + (Math.random() - 0.5) * 0.35,
              y: player.y + 0.15,
              z: player.z - 0.3,
              vx: (Math.random() - 0.5) * 6,
              vy: 2.5 + Math.random() * 4,
              vz: -4 - Math.random() * 4,
              col: [1.0, 0.72, 0.18],
              len: 0.65,
              life: 0.32
            });
          }
        } else {
          player.onRail = false;
        }

        // 飛簷走壁
        let activeWall = null;
        if (!player.onRail) {
          for (let i = 0; i < wallRuns.length; i++) {
            const w = wallRuns[i];
            if (player.z >= w.zStart && player.z <= w.zEnd && player.lane === w.lane && player.y > 0.35) {
              activeWall = w;
              break;
            }
          }
        }
        if (activeWall) {
          if (player.onWall === 0) {
            player.onWall = activeWall.side;
            player.stunts++;
            player.combo = Math.min(12, player.combo + 1);
            player.comboTimer = player.maxComboTimer;
            player.score += 800;
            api.sfx('magic');
            addCallout('⚡ 飛簷走壁 WALL RUN 2x', '#38BDF8');
          }
          player.y += (activeWall.y - player.y) * Math.min(1, dt * 8);
          player.vy = 0;
          player.score += 280 * simDt;
        } else {
          player.onWall = 0;
        }

        if (!player.onRail && player.onWall === 0) {
          player.y += player.vy * simDt;
          player.vy -= 42 * simDt;
          if (player.y <= 0) {
            player.y = 0;
            player.vy = 0;
          }
        }

        // 電影級動態鏡頭：壓車側傾＋加速光環拉寬 FOV 與微幅俯衝傾角＋飛簷走壁廣角側傾！
        const laneBank = (targetLaneX - player.laneX) * 0.026;
        const targetRoll = player.onWall !== 0
          ? -player.onWall * 0.28
          : (player.onRail ? Math.sin(phaseTimer * 5) * 0.065 : laneBank);
        player.camRoll += (targetRoll - player.camRoll) * Math.min(1, dt * 7);

        const targetFov = player.boostTimer > 0
          ? 74
          : (player.onWall !== 0 ? 68 : (player.onRail ? 66 : (59 + Math.min(5, (player.combo - 1) * 0.7))));
        player.camFov += (targetFov - player.camFov) * Math.min(1, dt * 6.5);

        const targetPitch = player.boostTimer > 0
          ? -0.42
          : (player.onWall !== 0 ? 0.24 : (player.onRail ? -0.18 : 0));
        player.camPitch += (targetPitch - player.camPitch) * Math.min(1, dt * 5.5);

        const targetZoom = player.boostTimer > 0 ? -0.85 : (player.nearMissSlowTimer > 0 ? -0.65 : 0);
        player.camZoom += (targetZoom - player.camZoom) * Math.min(1, dt * 6.0);

        // 黃金跑酷角色動態光翼展開平滑控制（加速／滑軌／飛簷／連擊 >= 4 自動張開！）
        const wingTarget = (player.boostTimer > 0 || player.onRail || player.onWall !== 0)
          ? 1.0
          : (player.combo >= 4 ? Math.min(0.85, 0.35 + (player.combo - 3) * 0.12) : 0.0);
        player.wingOpen += (wingTarget - player.wingOpen) * Math.min(1, dt * 6.5);

        const playerWorldX = roadCenterX(player.z) + player.laneX + (player.onWall !== 0 ? player.onWall * 1.1 : 0);
        trail.unshift({ x: playerWorldX, y: player.y + (player.slideTimer > 0 ? 0.5 : 1.15), z: player.z - 0.25 });
        if (trail.length > 34) trail.pop();

        for (let i = 0; i < coins.length; i++) {
          const c = coins[i];
          if (c.taken) continue;
          if (Math.abs(c.z - player.z) < 2.4 && Math.abs(LANE_X[c.lane] - player.laneX) < 1.8 && Math.abs(c.y - (player.y + 1.0)) < 2.1) {
            c.taken = true;
            player.score += 150 * player.combo;
            api.sfx('coin');
          }
        }

        for (let i = 0; i < boostRings.length; i++) {
          const b = boostRings[i];
          if (b.passed) continue;
          if (Math.abs(b.z - player.z) < 3.2 && Math.abs(LANE_X[b.lane] - player.laneX) < 2.2) {
            b.passed = true;
            player.boostTimer = 2.15;
            player.combo = Math.min(12, player.combo + 1);
            player.comboTimer = player.maxComboTimer;
            player.score += 2000;
            player.stunts++;
            api.sfx('magic');
            addCallout('💫 加速光環 BOOST RING +2,000', '#FACC15');
            const bx = roadCenterX(b.z) + LANE_X[b.lane];
            spawnSparks(bx, b.y, b.z + 3, false, [1.0, 0.88, 0.30]);
            spawnShockwave(bx, b.y, b.z + 0.5, [1.0, 0.88, 0.26], 6.2);
          }
        }

        for (let i = 0; i < cars.length; i++) {
          const c = cars[i];
          c.z -= c.speed * simDt;
          const dz = Math.abs(c.z - player.z);
          const dx = Math.abs(LANE_X[c.lane] - player.laneX);

          if (!c.nearMissed && !c.hit && dz < 3.4 && dx >= 1.5 && dx < 4.5 && player.y < 2.8) {
            c.nearMissed = true;
            player.score += 1000;
            player.combo = Math.min(12, player.combo + 1);
            player.comboTimer = player.maxComboTimer;
            player.stunts++;
            player.nearMissSlowTimer = 0.24;
            player.nearMissFlash = 0.55;
            api.sfx('star');
            const midX = roadCenterX(player.z) + (player.laneX + LANE_X[c.lane]) * 0.5;
            spawnShockwave(midX, player.y + 1.25, player.z + 0.8, [0.22, 0.98, 0.78], 5.4);
            spawnSparks(midX, player.y + 1.1, player.z + 1.0, false, [0.22, 0.98, 0.82]);
            addCallout(`⚡ 甩尾閃車 NEAR MISS ${player.combo}x +1,000`, '#34D399');
          }

          if (!c.hit && player.invulnTimer <= 0 && dz < c.len * 0.55 && dx < 1.35 && player.y < 1.95) {
            c.hit = true;
            player.shields--;
            player.invulnTimer = 1.6;
            player.combo = 1;
            player.comboTimer = 0;
            player.speed = Math.max(22, player.speed * 0.68);
            api.sfx('boom');
            addCallout(player.shields > 0 ? '🛡️ 護盾彈開！小心車流！' : '💥 護盾耗盡！再試一次！', '#FB7185');
            if (player.shields <= 0) {
              api.loseLevel('差一點就抵達霓虹大舞台囉！可開啟右上角「自動駕駛」幫忙或再挑戰一次！');
              return;
            }
          }
        }

        // Synthwave 動態背景音樂強度即時連動（速度＋連擊＋特技＋終點衝刺越跑越燃！）
        const progRatio = Math.max(0, Math.min(1, player.z / lvCfg.length));
        const targetIntensity = Math.min(
          1.0,
          0.32
            + (player.combo - 1) * 0.075
            + (player.boostTimer > 0 ? 0.28 : 0)
            + (player.onRail || player.onWall !== 0 ? 0.18 : 0)
            + progRatio * 0.14
        );
        musicIntensity += (targetIntensity - musicIntensity) * Math.min(1, dt * 3.5);
        pushAudioIntensity(musicIntensity, false);

        const remain = Math.max(0, Math.round(lvCfg.length - player.z));
        api.setScore(`${Math.round(player.score)} 分`, `剩 ${remain} 公尺`);

        if (player.z >= lvCfg.length) {
          phase = 'FINALE';
          phaseTimer = 0;
          player.z = lvCfg.length + 18;
          player.lane = 1;
          player.laneX = 0;
          player.onRail = false;
          player.onWall = 0;
          player.nearMissSlowTimer = 0;
          api.sfx('win');
          pushAudioIntensity(1.0, true);
          api.setPrompt(`🎉 抵達「${lvCfg.name}」霓虹大舞台！璀璨煙火為你歡呼！`, true);
          for (let f = 0; f < 4; f++) {
            spawnSparks(roadCenterX(lvCfg.length + 18) + (f - 1.5) * 6, 10 + f * 2, lvCfg.length + 24, true);
          }
        }
      });

      // =====================================================================
      // GTA 6 電影級 WebGL 3D 場景繪製
      // =====================================================================
      function renderWebGL3D(elapsed) {
        const w = glCanvas.width;
        const h = glCanvas.height;
        const aspect = w / (h || 1);

        const pWorldX = roadCenterX(player.z) + player.laneX + (player.onWall !== 0 ? player.onWall * 1.05 : 0);
        const speedFactor = Math.max(0, Math.min(1,
          (player.speed - lvCfg.speed) / 24
          + (player.boostTimer > 0 ? 0.45 : 0)
          + Math.max(0, player.combo - 1) * 0.05
        ));
        let eye, target, roll = player.camRoll, fov = player.camFov;

        if (phase === 'MAP_INTRO') {
          const lookZ = 40 + Math.sin(elapsed * 0.35) * 18;
          eye = [roadCenterX(lookZ) + Math.sin(elapsed * 0.4) * 12, 22, lookZ - 26];
          target = [roadCenterX(lookZ + 52), 7, lookZ + 52];
          fov = 56;
        } else if (phase === 'SKY_DROP') {
          eye = [pWorldX, player.y + 11.0, player.z - 8.5];
          target = [roadCenterX(player.z + 24), Math.max(0, player.y - 11), player.z + 22];
          fov = 68;
        } else if (phase === 'FINALE') {
          const ang = Math.sin(phaseTimer * 0.7) * 0.42;
          const stageX = roadCenterX(lvCfg.length + 18);
          eye = [stageX + Math.sin(ang) * 15, 6.2, lvCfg.length + 18 - Math.cos(ang) * 16.5];
          target = [stageX, 4.8, lvCfg.length + 22];
          fov = 56;
        } else if (photoMode) {
          const ang = photoOrbit;
          eye = [pWorldX + Math.sin(ang) * 10.5, player.y + 4.2, player.z - Math.cos(ang) * 10.5];
          target = [pWorldX, player.y + 1.8, player.z + 4];
          fov = 54;
        } else {
          const slope = roadSlopeX(player.z + 18);
          // 相機穩重跟隨道路並柔和偏隨主角 42%，左右換車道時在畫面上有超明顯流暢的左右橫移感！
          const camTrackX = roadCenterX(player.z) + player.laneX * 0.42;
          eye = [
            camTrackX - slope * 5.2,
            player.y + 4.9 + player.camPitch * 0.75,
            player.z - 10.6 - player.camZoom
          ];
          target = [
            roadCenterX(player.z + 32) + player.laneX * 0.25,
            player.y + 2.25 + player.camPitch * 1.45,
            player.z + 32
          ];
        }

        const proj = mat4Perspective((fov * Math.PI) / 180, aspect, 0.5, 295);
        const view = mat4LookAtRoll(eye, target, roll);
        const vp = mat4Mul(proj, view);

        // 記錄主角在螢幕上的真實 X 位置（0..800）供除錯驗證
        const projPlayer = projectPoint(vp, pWorldX, player.y + 1.2, player.z, 888.8889, 500);
        if (projPlayer) player.__lastScreenX = Number((projPlayer.x - 44.4444).toFixed(1));

        glr.beginFrame(lvCfg, elapsed, speedFactor);

        // 收集可見路燈與車燈資料供 Pass 3 體積光繪製
        const lampHalos = [];
        const visibleCars = [];

        // 1. 彎曲濕滑柏油大道＋人行道＋白色護欄＋現代弧形路燈＋熱帶棕櫚樹＋山手線高架軌道
        const startSeg = Math.max(-4, Math.floor((player.z - 18) / 4));
        const endSeg = Math.min(Math.floor(lvCfg.length / 4), startSeg + 58);
        const roadHalf = 6.2;
        const lampCol = lvCfg.mood === 'vice' ? [1.0, 0.78, 0.88] : [1.0, 0.94, 0.78];

        for (let s = startSeg; s < endSeg; s++) {
          const z0 = s * 4;
          const z1 = (s + 1) * 4;
          const cx0 = roadCenterX(z0);
          const cx1 = roadCenterX(z1);

          // 濕瀝青路面 (mat = 2)
          glr.pushQuadN(
            [cx0 - roadHalf, 0, z0], [cx0 + roadHalf, 0, z0],
            [cx1 + roadHalf, 0, z1], [cx1 - roadHalf, 0, z1],
            [0, 1, 0], [0.06, 0.08, 0.13, 1.0], 0, z0 * 0.25, 1, z1 * 0.25, 2
          );

          // 兩側人行道石板、護欄、路燈與棕櫚樹
          for (const side of [-1, 1]) {
            const x0a = cx0 + side * roadHalf;
            const x0b = cx0 + side * (roadHalf + 4.8);
            const x1a = cx1 + side * roadHalf;
            const x1b = cx1 + side * (roadHalf + 4.8);
            glr.pushQuadN(
              [x0a, 0.18, z0], [x0b, 0.18, z0], [x1b, 0.18, z1], [x1a, 0.18, z1],
              [0, 1, 0], [0.10, 0.12, 0.17, 1.0], 0, 0, 1, 1, 0
            );
            // 白色東京人行道護欄（每 2 段一次）
            if (s % 2 === 0) {
              const gx0 = cx0 + side * (roadHalf + 0.35);
              const gx1 = cx1 + side * (roadHalf + 0.35);
              glr.pushCylinder(gx0, 0.92, z0, gx1, 0.92, z1, 0.07, 0.07, [0.78, 0.83, 0.90], 0, 5);
              glr.pushCylinder(gx0, 0.18, z0, gx0, 0.96, z0, 0.07, 0.07, [0.72, 0.77, 0.85], 0, 5);
            }
            // 弧形黑色現代路燈＋發光燈泡（每 8 段一次）
            if (s % 8 === 0) {
              const lx = cx0 + side * (roadHalf + 0.8);
              const bulbX = lx - side * 1.95;
              glr.pushCylinder(lx, 0.18, z0, lx, 6.8, z0, 0.11, 0.08, [0.14, 0.16, 0.22], 0, 6);
              glr.pushCylinder(lx, 6.75, z0, lx - side * 1.9, 6.45, z0, 0.08, 0.06, [0.14, 0.16, 0.22], 0, 6);
              glr.pushSphere(bulbX, 6.35, z0, 0.34, 0.18, 0.22, lampCol, 8, 5, 8);
              if (z0 > eye[2] + 5.0 && z0 < player.z + 125) {
                lampHalos.push({ x: bulbX, y: 6.2, z: z0, col: lampCol });
              }
            }
            // GTA 6 Vice City 海風熱帶棕櫚樹剪影（在濱海／夕陽／星城關卡沿街佇立！）
            if (lvCfg.hasPalms && (s % 6 === 3) && z0 < lvCfg.length - 20) {
              const px = cx0 + side * (roadHalf + 3.15);
              const palmH = 9.4 + ((s * 7 + (side > 0 ? 3 : 0)) % 5) * 0.65;
              const sway = Math.sin(elapsed * 1.6 + s * 0.65 + side) * 0.16;
              glr.pushPalmTree(px, z0, palmH, -side * 0.72, sway);
            }
          }

          // 右側上方高架鐵軌＋金屬架空桁架（非濱海純棕櫚關卡顯示，讓海濱夕陽天際更開闊！）
          if (!lvCfg.hasPalms && s % 2 === 0 && z0 < lvCfg.length - 10) {
            const tx0 = cx0 + 9.4, tx1 = cx1 + 9.4;
            glr.pushQuadN(
              [tx0 - 1.5, 5.2, z0], [tx0 + 1.5, 5.2, z0], [tx1 + 1.5, 5.2, z1 + 4], [tx1 - 1.5, 5.2, z1 + 4],
              [0, 1, 0], [0.25, 0.28, 0.36, 1], 0, z0 * 0.4, 1, (z1 + 4) * 0.4, 7
            );
            if (s % 12 === 0) {
              glr.pushCylinder(tx0 - 1.8, 5.2, z0, tx0 - 1.8, 10.2, z0, 0.14, 0.14, [0.36, 0.42, 0.52], 0, 6);
              glr.pushCylinder(tx0 + 1.8, 5.2, z0, tx0 + 1.8, 10.2, z0, 0.14, 0.14, [0.36, 0.42, 0.52], 0, 6);
              glr.pushCylinder(tx0 - 2.0, 10.0, z0, tx0 + 2.0, 10.0, z0, 0.13, 0.13, [0.42, 0.48, 0.60], 0, 6);
            }
          }
        }

        // 2. 兩側都市商業摩天大樓＋3D 霓虹廣告招牌（直式燈箱＋橫向懸挑看板＋頂樓霓虹尖塔）
        for (let i = 0; i < buildings.length; i++) {
          const b = buildings[i];
          if (b.z < player.z - 24 || b.z > player.z + 215) continue;
          const bx = roadCenterX(b.z) + b.side * b.off;
          glr.pushBox(bx, b.h * 0.5, b.z, b.w, b.h, b.d, b.baseCol, 1, 0);
          const facadeX = roadCenterX(b.z) + b.side * (b.off - b.w * 0.5);
          if (b.hasNeonSign) {
            const sx = facadeX - b.side * 0.52;
            glr.pushBox(sx, b.signY, b.z, 0.42, b.signH, 2.35, b.signCol, 4, 0);
            // 霓虹外框細燈管強化立體招牌層次
            glr.pushBox(sx - b.side * 0.12, b.signY + b.signH * 0.52, b.z, 0.22, 0.14, 2.45, b.signCol, 8, 0);
            glr.pushBox(sx - b.side * 0.12, b.signY - b.signH * 0.52, b.z, 0.22, 0.14, 2.45, b.signCol, 8, 0);
          }
          if (b.hasCantilever) {
            // 橫向伸出街道的 3D 霓虹廣告看板＋金屬支架
            const cxSign = facadeX - b.side * 1.95;
            glr.pushCylinder(facadeX, b.cantY + 0.75, b.z - 1.2, cxSign, b.cantY + 0.75, b.z - 1.2, 0.08, 0.08, [0.24, 0.28, 0.36], 0, 4);
            glr.pushBox(cxSign, b.cantY, b.z - 1.2, 2.6, 1.35, 0.32, b.signCol2, 4, 0);
            glr.pushBox(cxSign, b.cantY + 0.72, b.z - 1.2, 2.7, 0.12, 0.36, b.signCol2, 8, 0);
          }
          if (b.hasSpire) {
            // 摩天大樓樓頂霓虹天線尖塔
            glr.pushCylinder(bx, b.h, b.z, bx, b.h + 7.5, b.z, 0.20, 0.05, [0.30, 0.36, 0.48], 0, 5);
            glr.pushSphere(bx, b.h + 7.6, b.z, 0.28, 0.28, 0.28, b.signCol, 8, 4, 6);
          }
        }

        // 3. 高架綠色公路指示牌
        for (let i = 0; i < signs.length; i++) {
          const sg = signs[i];
          if (sg.z < player.z - 12 || sg.z > player.z + 185) continue;
          const scx = roadCenterX(sg.z);
          glr.pushCylinder(scx - 6.8, 0, sg.z, scx - 6.8, 9.6, sg.z, 0.24, 0.22, [0.46, 0.52, 0.62], 0, 6);
          glr.pushCylinder(scx + 6.8, 0, sg.z, scx + 6.8, 9.6, sg.z, 0.24, 0.22, [0.46, 0.52, 0.62], 0, 6);
          glr.pushCylinder(scx - 7.0, 9.2, sg.z, scx + 7.0, 9.2, sg.z, 0.18, 0.18, [0.54, 0.60, 0.70], 0, 6);
          glr.pushBox(scx, 8.95, sg.z - 0.28, 9.4, 2.5, 0.30, [0.05, 0.48, 0.28], 0, 0);
          glr.pushBox(scx, 10.22, sg.z - 0.30, 9.5, 0.14, 0.34, [0.92, 0.96, 1.0], 8, 0);
          glr.pushBox(scx, 7.68, sg.z - 0.30, 9.5, 0.14, 0.34, [0.92, 0.96, 1.0], 8, 0);
        }

        // 4. 光滑發光圓管高架霓虹滑軌（Rail Grind）
        for (let i = 0; i < rails.length; i++) {
          const r = rails[i];
          if (r.zEnd < player.z - 12 || r.zStart > player.z + 190) continue;
          for (let rz = r.zStart; rz < r.zEnd; rz += 4) {
            const rz2 = Math.min(r.zEnd, rz + 4);
            const x0 = roadCenterX(rz) + LANE_X[r.lane];
            const x1 = roadCenterX(rz2) + LANE_X[r.lane];
            glr.pushCylinder(x0, r.y, rz, x1, r.y, rz2, 0.20, 0.20, [1.0, 0.62, 0.14], 8, 7);
            glr.pushCylinder(x0, r.y - 0.35, rz, x1, r.y - 0.35, rz2, 0.10, 0.10, [0.35, 0.42, 0.56], 0, 5);
            if ((Math.floor(rz - r.zStart) % 12) < 4) {
              glr.pushCylinder(x0, 0, rz, x0, r.y - 0.2, rz, 0.12, 0.12, [0.38, 0.44, 0.56], 0, 6);
            }
          }
        }

        // 5. 金屬外框＋純白內燈管 八角形加速光環
        for (let i = 0; i < boostRings.length; i++) {
          const br = boostRings[i];
          if (br.z < player.z - 12 || br.z > player.z + 195) continue;
          const bx = roadCenterX(br.z) + LANE_X[br.lane];
          const rad = 2.25;
          const segs = 8;
          const rot = Math.PI / 8 + elapsed * 0.48;
          const tubeCol = br.passed ? [0.35, 1.0, 0.58] : [0.94, 0.99, 1.0];
          for (let k = 0; k < segs; k++) {
            const a0 = rot + (k / segs) * Math.PI * 2;
            const a1 = rot + ((k + 1) / segs) * Math.PI * 2;
            const rOut = rad + 0.34;
            glr.pushCylinder(
              bx + Math.cos(a0) * rOut, br.y + Math.sin(a0) * rOut, br.z,
              bx + Math.cos(a1) * rOut, br.y + Math.sin(a1) * rOut, br.z,
              0.22, 0.22, [0.16, 0.20, 0.28], 0, 6
            );
            glr.pushCylinder(
              bx + Math.cos(a0) * rad, br.y + Math.sin(a0) * rad, br.z,
              bx + Math.cos(a1) * rad, br.y + Math.sin(a1) * rad, br.z,
              0.15, 0.15, tubeCol, 8, 6
            );
          }
        }

        // 6. 懸浮發光金色星星圓晶
        for (let i = 0; i < coins.length; i++) {
          const c = coins[i];
          if (c.taken || c.z < player.z - 10 || c.z > player.z + 150) continue;
          const cx = roadCenterX(c.z) + LANE_X[c.lane];
          const bob = Math.sin(elapsed * 5 + i) * 0.22;
          glr.pushSphere(cx, c.y + bob, c.z, 0.36, 0.46, 0.36, [1.0, 0.86, 0.22], 8, 6, 8);
        }

        // 7. 精緻超跑級 3D 迎面車流（記錄給 Pass 3 畫柔和車頭燈光錐與底盤光！）
        for (let i = 0; i < cars.length; i++) {
          const c = cars[i];
          if (c.z < player.z - 14 || c.z > player.z + 185) continue;
          const cx = roadCenterX(c.z) + LANE_X[c.lane];
          glr.pushSleekCar(cx, c.z, c.len, c.col, c.neonCol);
          if (c.z > Math.max(player.z - 1, eye[2] + 9.5) && c.z < player.z + 120) {
            visibleCars.push({ x: cx, z: c.z, len: c.len, neonCol: c.neonCol });
          }
        }

        // 8. 終點 3D 演唱會同心發光大舞台＋金屬桁架＋巨型立體彩色霓虹字＋天空旋轉探照燈座
        const stageDist = lvCfg.length - player.z;
        const stageZ = lvCfg.length + 18;
        const stageX = roadCenterX(stageZ);
        if (stageDist < 245) {
          glr.pushQuadN(
            [stageX - 18, 0.08, stageZ - 18], [stageX + 18, 0.08, stageZ - 18],
            [stageX + 18, 0.08, stageZ + 18], [stageX - 18, 0.08, stageZ + 18],
            [0, 1, 0], [1, 1, 1, 1], 0, 0, 1, 1, 6
          );
          for (let tx = -12; tx <= 12; tx += 6) {
            glr.pushCylinder(stageX + tx, 0, stageZ + 11, stageX + tx, 14.5, stageZ + 11, 0.22, 0.22, [0.22, 0.26, 0.34], 0, 6);
          }
          glr.pushCylinder(stageX - 13, 14.2, stageZ + 11, stageX + 13, 14.2, stageZ + 11, 0.24, 0.24, [0.28, 0.32, 0.42], 0, 6);
          glr.pushCylinder(stageX - 13, 6.2, stageZ + 11, stageX + 13, 6.2, stageZ + 11, 0.20, 0.20, [0.24, 0.28, 0.38], 0, 6);
          pushNeon3DLetters(glr, stageX, 7.6, stageZ + 10.2);
          for (let sx = -10; sx <= 10; sx += 4) {
            glr.pushBox(stageX + sx, 0.42, stageZ + 8.5, 0.85, 0.72, 0.65, [0.85, 0.88, 0.94], 0, 0);
            glr.pushSphere(stageX + sx, 0.92, stageZ + 8.5, 0.32, 0.22, 0.32, sx % 8 === 0 ? lvCfg.accent : lvCfg.accent2, 8, 4, 6);
          }
        }

        // 9. 圓潤立體球體／膠囊關節 3D 黃金跑酷主角（升級流線護目鏡＋霓虹科技耳機模組！）
        let pTorsoY = 0;
        let pHeadY = 0;
        if (phase !== 'MAP_INTRO') {
          const rx = pWorldX;
          const ry = player.y;
          const rz = player.z;
          const isSlide = player.slideTimer > 0;
          const blink = player.invulnTimer > 0 && Math.floor(elapsed * 16) % 2 === 0;
          const gold = blink ? [1.0, 1.0, 1.0] : [1.0, 0.80, 0.16];
          const warm = blink ? [1.0, 0.95, 0.85] : [0.98, 0.64, 0.10];
          const swing = Math.sin(player.runCycle);
          const torsoY = ry + (isSlide ? 0.72 : 1.48);
          pTorsoY = torsoY;

          // 圓潤雙腿與動感跑鞋
          const legStride = isSlide ? 0.1 : (player.onRail ? 0.25 : swing * 0.55);
          const lFootY = ry + 0.16 + Math.max(0, legStride * 0.32);
          const rFootY = ry + 0.16 + Math.max(0, -legStride * 0.32);
          glr.pushCylinder(rx - 0.22, torsoY - 0.45, rz, rx - 0.24, lFootY, rz + legStride, 0.19, 0.15, warm, 0, 8);
          glr.pushCylinder(rx + 0.22, torsoY - 0.45, rz, rx + 0.24, rFootY, rz - legStride, 0.19, 0.15, warm, 0, 8);
          glr.pushSphere(rx - 0.24, lFootY, rz + legStride + 0.08, 0.18, 0.15, 0.25, gold, 0, 6, 8);
          glr.pushSphere(rx + 0.24, rFootY, rz - legStride + 0.08, 0.18, 0.15, 0.25, gold, 0, 6, 8);

          // 圓潤膠囊軀幹＋胸背能量核心背飾（光翼展開基座）
          glr.pushSphere(rx, torsoY, rz, 0.44, isSlide ? 0.38 : 0.58, 0.36, gold, 0, 8, 12);
          glr.pushSphere(rx, torsoY + 0.08, rz - 0.34, 0.24, 0.26, 0.12, [0.14, 0.18, 0.28], 0, 5, 8);
          glr.pushSphere(rx, torsoY + 0.08, rz - 0.41, 0.14, 0.16, 0.08, player.boostTimer > 0 ? [1.0, 0.88, 0.25] : lvCfg.accent, 8, 5, 8);

          // 圓潤雙臂
          const spread = (player.onRail || player.y > 0.3 || phase === 'SKY_DROP') ? 0.88 : 0.52;
          const armUp = phase === 'FINALE' ? 0.72 : (player.onRail || phase === 'SKY_DROP' ? 0.22 : -0.25);
          glr.pushCylinder(rx - 0.36, torsoY + 0.22, rz, rx - 0.36 - spread, torsoY + armUp, rz - legStride * 0.6, 0.16, 0.13, gold, 0, 8);
          glr.pushCylinder(rx + 0.36, torsoY + 0.22, rz, rx + 0.36 + spread, torsoY + armUp, rz + legStride * 0.6, 0.16, 0.13, gold, 0, 8);
          glr.pushSphere(rx - 0.36 - spread, torsoY + armUp, rz - legStride * 0.6, 0.16, 0.16, 0.16, gold, 0, 6, 8);
          glr.pushSphere(rx + 0.36 + spread, torsoY + armUp, rz + legStride * 0.6, 0.16, 0.16, 0.16, gold, 0, 6, 8);

          // 可愛大圓頭＋電光科技目鏡＋酷炫發光雙耳霓虹耳機
          const headY = torsoY + (isSlide ? 0.56 : 0.88);
          pHeadY = headY;
          glr.pushSphere(rx, headY, rz, 0.44, 0.44, 0.44, [1.0, 0.86, 0.22], 0, 10, 14);
          glr.pushSphere(rx, headY + 0.04, rz + 0.36, 0.32, 0.14, 0.12, [0.18, 0.95, 1.0], 8, 6, 10);
          // 雙側發光耳機耳罩與頭梁
          glr.pushSphere(rx - 0.44, headY + 0.02, rz, 0.11, 0.19, 0.19, [0.14, 0.18, 0.26], 0, 5, 8);
          glr.pushSphere(rx + 0.44, headY + 0.02, rz, 0.11, 0.19, 0.19, [0.14, 0.18, 0.26], 0, 5, 8);
          glr.pushSphere(rx - 0.51, headY + 0.02, rz, 0.05, 0.12, 0.12, lvCfg.accent, 8, 4, 6);
          glr.pushSphere(rx + 0.51, headY + 0.02, rz, 0.05, 0.12, 0.12, lvCfg.accent, 8, 4, 6);
        }

        // Flush Pass 1：所有不透明 3D 實體
        glr.flush(vp, eye, elapsed, lvCfg, speedFactor, 'opaque');

        // Flush Pass 2：半透明深藍玻璃飛簷走壁箭頭板
        for (let i = 0; i < wallRuns.length; i++) {
          const wr = wallRuns[i];
          if (wr.zEnd < player.z - 12 || wr.zStart > player.z + 195) continue;
          for (let wz = wr.zStart; wz < wr.zEnd; wz += 4) {
            const wz2 = Math.min(wr.zEnd, wz + 4);
            const x0 = roadCenterX(wz) + wr.side * 5.85;
            const x1 = roadCenterX(wz2) + wr.side * 5.85;
            const u0 = (wz - wr.zStart) * 0.08;
            const u1 = (wz2 - wr.zStart) * 0.08;
            glr.pushQuadN(
              [x0, 1.0, wz], [x1, 1.0, wz2], [x1, 5.4, wz2], [x0, 5.4, wz],
              [-wr.side, 0, 0], [0.1, 0.75, 1.0, 0.85], u0, 0, u1, 1, 3
            );
          }
        }
        glr.flush(vp, eye, elapsed, lvCfg, speedFactor, 'translucent');

        // Flush Pass 3：加色混合（Additive Blending）全場景體積光效、能量圍巾、加速光翼、車燈光錐、探照燈！
        // 3A. 迎面跑車柔和體積車頭燈光錐＋霓虹底盤燈
        for (let i = 0; i < visibleCars.length; i++) {
          const vc = visibleCars[i];
          glr.pushCarHeadlights(vc.x, vc.z, vc.len, vc.neonCol);
        }

        // 3B. 街景路燈柔和暖光體積光暈
        for (let i = 0; i < lampHalos.length; i++) {
          const lh = lampHalos[i];
          glr.pushLampHalo(lh.x, lh.y, lh.z, lh.col);
        }

        // 3C. 終點大舞台天空旋轉探照燈光柱（遠遠即見 6 道巨型旋轉光束掃射夜空！）
        if (stageDist < 260) {
          const beamAnchors = [-11.5, -7.2, -3.2, 3.2, 7.2, 11.5];
          for (let b = 0; b < beamAnchors.length; b++) {
            const ax = stageX + beamAnchors[b];
            const az = stageZ + 8.5;
            const sweepAng = Math.sin(elapsed * (1.25 + (b % 3) * 0.32) + b * 1.15) * 0.56;
            const tiltZ = Math.cos(elapsed * 0.85 + b * 0.9) * 14.0;
            const topY = 62.0;
            const tx = ax + Math.sin(sweepAng) * 34.0;
            const tz = az + tiltZ - 6.0;
            const beamCol = (b % 3 === 0)
              ? [lvCfg.accent[0], lvCfg.accent[1], lvCfg.accent[2], 0.44]
              : ((b % 3 === 1)
                ? [lvCfg.accent2[0], lvCfg.accent2[1], lvCfg.accent2[2], 0.42]
                : [1.0, 0.95, 0.76, 0.36]);
            glr.pushSearchlight(ax, 1.0, az, tx, topY, tz, 0.62, 4.9, beamCol);
          }
        }

        // 3D. 黃金跑酷角色動態飄揚霓虹能量圍巾＋加速光翼特效！
        if (phase !== 'MAP_INTRO') {
          const rx = pWorldX;
          const rz = player.z;
          const neckY = pHeadY - 0.32;
          const steerSwing = (LANE_X[player.lane] - player.laneX) * 0.25;
          const scarfCol = lvCfg.mood === 'vice'
            ? [0.16, 0.98, 0.92, 0.94]
            : [lvCfg.accent[0], lvCfg.accent[1], lvCfg.accent[2], 0.94];

          // 動態飄揚霓虹能量圍巾（從頸後拉高側飄 5 節波浪飄帶，與下方炙熱主尾流雙層分色！）
          let sx0 = rx + 0.16, sy0 = neckY, sz0 = rz - 0.22;
          for (let k = 1; k <= 5; k++) {
            const tPrev = (k - 1) / 5;
            const tCur = k / 5;
            const sideBias = 0.22 * k;
            const waveX = sideBias + Math.sin(elapsed * 12.5 - k * 0.95) * (0.20 + k * 0.07) - steerSwing * k * 0.42;
            const waveY = 0.14 * k + Math.cos(elapsed * 10.2 - k * 0.85) * 0.10;
            const sx1 = rx + waveX;
            const sy1 = neckY + waveY;
            const sz1 = rz - 0.22 - k * 0.56;
            const w0 = 0.28 * (1 - tPrev * 0.48);
            const w1 = 0.28 * (1 - tCur * 0.48);
            glr.pushQuadN(
              [sx0, sy0 - w0 * 0.65, sz0], [sx0, sy0 + w0 * 0.65, sz0],
              [sx1, sy1 + w1 * 0.65, sz1], [sx1, sy1 - w1 * 0.65, sz1],
              [1, 0, 0], scarfCol, 0, tPrev, 1, tCur, 11
            );
            glr.pushQuadN(
              [sx0 - w0, sy0, sz0], [sx0 + w0, sy0, sz0],
              [sx1 + w1, sy1, sz1], [sx1 - w1, sy1, sz1],
              [0, 1, 0], scarfCol, 0, tPrev, 1, tCur, 11
            );
            sx0 = sx1; sy0 = sy1; sz0 = sz1;
          }

          // 加速霓虹光翼特效（wingOpen > 0.04 時從雙肩背後優雅展開 3 層電光羽翼！）
          if (player.wingOpen > 0.04) {
            const open = player.wingOpen;
            const flap = Math.sin(elapsed * 13.5) * 0.18 * open;
            const wingColMain = player.boostTimer > 0
              ? [1.0, 0.86, 0.22, 0.86 * open]
              : [lvCfg.accent[0], lvCfg.accent[1], lvCfg.accent[2], 0.82 * open];
            const wingColSub = [lvCfg.accent2[0], lvCfg.accent2[1], lvCfg.accent2[2], 0.72 * open];
            for (const side of [-1, 1]) {
              const bx = rx + side * 0.26;
              const by = pTorsoY + 0.14;
              const bz = rz - 0.36;
              for (let f = 0; f < 3; f++) {
                const span = (2.15 - f * 0.42) * open;
                const lift = (0.95 - f * 0.48 + flap * (1 - f * 0.2)) * open;
                const sweepBack = 0.75 + f * 0.22;
                const rootH = 0.18 - f * 0.03;
                const tipH = 0.06;
                const tipX = bx + side * span;
                const tipY = by + lift;
                const tipZ = bz - sweepBack;
                const colW = f === 1 ? wingColSub : wingColMain;
                glr.pushQuadN(
                  [bx, by + rootH, bz], [bx, by - rootH, bz],
                  [tipX, tipY - tipH, tipZ], [tipX, tipY + tipH, tipZ],
                  [0, 0, -1], colW, 0, 0, 1, 1, 11
                );
              }
            }
          }
        }

        // 3E. 炙熱橘紅→電光白核 3D 能量流光拖尾（近平面剔除防貼臉）
        if (trail.length > 2 && phase !== 'MAP_INTRO') {
          for (let i = 0; i < trail.length - 1; i++) {
            const p0 = trail[i];
            const p1 = trail[i + 1];
            if (p0.z < eye[2] + 2.0 || p1.z < eye[2] + 2.0) continue;
            const t0 = i / (trail.length - 1);
            const t1 = (i + 1) / (trail.length - 1);
            const w0 = (0.56 + speedFactor * 0.18) * (1 - t0 * 0.78);
            const w1 = (0.56 + speedFactor * 0.18) * (1 - t1 * 0.78);
            glr.pushQuadN(
              [p0.x - w0, p0.y, p0.z], [p0.x + w0, p0.y, p0.z],
              [p1.x + w1, p1.y, p1.z], [p1.x - w1, p1.y, p1.z],
              [0, 1, 0], [1, 0.62, 0.18, 0.92], 0, t0, 1, t1, 5
            );
            glr.pushQuadN(
              [p0.x, p0.y - w0 * 0.72, p0.z], [p0.x, p0.y + w0 * 0.72, p0.z],
              [p1.x, p1.y + w1 * 0.72, p1.z], [p1.x, p1.y - w1 * 0.72, p1.z],
              [1, 0, 0], [1, 0.52, 0.14, 0.82], 0, t0, 1, t1, 5
            );
          }
        }

        // 3F. 甩尾閃車／衝破光環 3D 擴張衝擊波光環（嚴格避讓相機近平面＋平滑距離淡出！）
        for (let i = 0; i < shockwaves.length; i++) {
          const sw = shockwaves[i];
          const dz = sw.z - eye[2];
          if (dz < 4.2) continue;
          const nearFade = Math.min(1, (dz - 4.2) / 3.2);
          const a = Math.max(0, Math.min(1, sw.life / sw.maxLife));
          const ringThick = 0.18 + a * 0.16;
          glr.pushShockwaveRing(sw.x, sw.y, sw.z, sw.r, ringThick, [sw.col[0], sw.col[1], sw.col[2], a * nearFade * 0.60]);
        }

        // 3G. 飛濺火花與終點煙火（避讓相機近平面防貼臉白塊）
        for (let i = 0; i < sparks.length; i++) {
          const f = sparks[i];
          const dz = f.z - eye[2];
          if (dz < 3.2) continue;
          const nearFade = Math.min(1, (dz - 3.2) / 2.2);
          const s = Math.max(0.05, f.life * 0.12);
          const tx = f.x - f.vx * 0.04 * f.len;
          const ty = f.y - f.vy * 0.04 * f.len;
          const tz = f.z - f.vz * 0.04 * f.len;
          if (tz < eye[2] + 2.4) continue;
          glr.pushCylinder(f.x, f.y, f.z, tx, ty, tz, s, s * 0.25, [f.col[0], f.col[1], f.col[2], Math.min(1, f.life * 1.4) * nearFade], 8, 4);
        }
        glr.flush(vp, eye, elapsed, lvCfg, speedFactor, 'additive');

        return { vp };
      }

      // 無 WebGL 環境的 2D 透視備援渲染器（左右方向一樣嚴格一致！）
      function renderSoftware3DFallback(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, 500);
        if (lvCfg.mood === 'vice') {
          g.addColorStop(0, '#241046');
          g.addColorStop(0.55, '#c24d66');
          g.addColorStop(1, '#181028');
        } else {
          g.addColorStop(0, '#0b1428');
          g.addColorStop(0.55, '#1d2b48');
          g.addColorStop(1, '#0e1624');
        }
        ctx.fillStyle = g;
        ctx.fillRect(-60, 0, 920, 500);

        const curveOff = Math.sin(player.z * 0.03) * 40;
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.moveTo(400 + curveOff - 48, 240);
        ctx.lineTo(400 + curveOff + 48, 240);
        ctx.lineTo(750, 500);
        ctx.lineTo(50, 500);
        ctx.closePath();
        ctx.fill();

        if (phase !== 'MAP_INTRO') {
          const px = 400 + player.laneX * 42;
          const py = 395 - player.y * 12;
          player.__lastScreenX = px;
          api.draw.glossyBall(ctx, px, py - 24, 18, '#FACC15', '#FFFFFF');
          api.draw.roundRect(ctx, px - 14, py - 8, 28, 36, 10, '#F59E0B', '#FFFFFF', 2);
        }
      }

      // =====================================================================
      // 電影感低干擾毛玻璃 Neon HUD（極簡高級不遮擋主視野＋連擊動能計量條）
      // =====================================================================
      function drawHudOverlay(ctx, elapsed, vp3D) {
        if (phase !== 'MAP_INTRO') {
          ctx.save();
          // 依關卡天氣氛圍渲染：雨夜細雨光絲 vs Vice Sunset 海風溫暖飄浮粉金光塵
          if (lvCfg.rainRate > 0.05) {
            const rainCount = Math.floor(raindrops.length * lvCfg.rainRate);
            ctx.strokeStyle = lvCfg.mood === 'aurora' ? 'rgba(186, 230, 253, 0.24)' : 'rgba(203, 213, 225, 0.26)';
            ctx.lineWidth = 1.2;
            for (let i = 0; i < rainCount; i++) {
              const r = raindrops[i];
              ctx.beginPath();
              ctx.moveTo(r.x, r.y);
              ctx.lineTo(r.x - 3, r.y + r.len);
              ctx.stroke();
            }
          } else {
            for (let i = 0; i < 28; i++) {
              const r = raindrops[i];
              ctx.fillStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.28)' : 'rgba(244, 114, 182, 0.26)';
              ctx.beginPath();
              ctx.arc(r.x, r.y, 1.6 + (i % 3) * 0.7, 0, Math.PI * 2);
              ctx.fill();
            }
          }

          // 甩尾閃車慢半拍亮眼邊緣光暈回饋
          if (player.nearMissFlash > 0 && !photoMode) {
            const fa = Math.min(1, player.nearMissFlash / 0.55) * 0.28;
            const vig = ctx.createRadialGradient(400, 250, 170, 400, 250, 460);
            vig.addColorStop(0, 'rgba(52, 211, 153, 0)');
            vig.addColorStop(1, `rgba(52, 211, 153, ${fa.toFixed(3)})`);
            ctx.fillStyle = vig;
            ctx.fillRect(-50, 0, 900, 500);
          }

          // 加速光環／飛簷走壁／滑軌高速衝刺時的電影動態速度線（Speed Lines）
          const isHighSpeed = player.boostTimer > 0 || player.onRail || player.onWall !== 0 || phase === 'SKY_DROP';
          if (isHighSpeed && !photoMode) {
            const lineCol = player.boostTimer > 0 ? 'rgba(250, 204, 21, 0.44)' : 'rgba(56, 189, 248, 0.36)';
            ctx.strokeStyle = lineCol;
            ctx.lineWidth = 2.4;
            ctx.lineCap = 'round';
            for (let i = 0; i < 16; i++) {
              const ang = (i / 16) * Math.PI * 2 + Math.sin(elapsed * 8 + i) * 0.05;
              const innerR = 305 + ((elapsed * 340 + i * 47) % 75);
              const outerR = innerR + 95;
              ctx.beginPath();
              ctx.moveTo(400 + Math.cos(ang) * innerR, 250 + Math.sin(ang) * innerR * 0.64);
              ctx.lineTo(400 + Math.cos(ang) * outerR, 250 + Math.sin(ang) * outerR * 0.64);
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        // 高架公路綠色路牌文字投影（近距也保持文字完整貼合綠牌中央！）
        if (vp3D && phase !== 'MAP_INTRO') {
          for (let i = 0; i < signs.length; i++) {
            const sg = signs[i];
            if (sg.z < player.z - 2 || sg.z > player.z + 145) continue;
            const scx = roadCenterX(sg.z);
            const p = projectPoint(vp3D, scx, 8.95, sg.z - 0.4, 888.8889, 500);
            if (!p) continue;
            const sx = p.x - 44.4444;
            const sy = p.y;
            const fSize = Math.max(8, Math.min(30, 500 / p.depth));
            if (fSize >= 8.5 && sy > 12 && sy < 445) {
              api.draw.text(ctx, `${sg.labelA}  ⬆  ${sg.labelB}`, sx, sy, fSize, '#FFFFFF', 'center', '#064E3B', 2.4);
            }
          }
        }

        // 階段 0：霓虹都市路線雷達起跑頁
        if (phase === 'MAP_INTRO') {
          ctx.save();
          ctx.fillStyle = 'rgba(8, 13, 26, 0.70)';
          ctx.fillRect(-50, 0, 900, 500);

          const accentHex = lvCfg.mood === 'vice' ? '#F472B6' : (lvCfg.mood === 'aurora' ? '#2DD4BF' : '#38BDF8');
          api.draw.roundRect(ctx, 90, 58, 620, 316, 22, 'rgba(13, 20, 38, 0.86)', accentHex, 2.5);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
          ctx.lineWidth = 1;
          for (let gx = 120; gx < 700; gx += 36) { ctx.beginPath(); ctx.moveTo(gx, 68); ctx.lineTo(gx, 364); ctx.stroke(); }
          for (let gy = 88; gy < 364; gy += 36) { ctx.beginPath(); ctx.moveTo(100, gy); ctx.lineTo(700, gy); ctx.stroke(); }

          const moodSub = lvCfg.mood === 'vice'
            ? '罪惡城粉金夕陽・海風棕櫚大道 3D 跑酷・按左鍵往左、右鍵往右'
            : (lvCfg.mood === 'aurora'
              ? '極光霓虹夜空・高光濕滑瀝青 3D 跑酷・按左鍵往左、右鍵往右'
              : '電影級雨夜東京 3D 跑酷・按左鍵往左、右鍵往右・上鍵跳躍・下鍵滑鏟');
          api.draw.text(ctx, `⚡ NEON SCRAMBLE 3D — 第 ${api.level} 關：${lvCfg.name}`, 400, 94, 24, '#FACC15', 'center', '#0F172A', 4);
          api.draw.text(ctx, moodSub, 400, 124, 14, '#BAE6FD', 'center');

          ctx.save();
          ctx.strokeStyle = accentHex;
          ctx.lineWidth = 6;
          ctx.lineCap = 'round';
          ctx.shadowColor = accentHex;
          ctx.shadowBlur = 12;
          ctx.beginPath();
          for (let i = 0; i <= 40; i++) {
            const frac = i / 40;
            const z = frac * lvCfg.length;
            const mx = 160 + frac * 480;
            const my = 240 + roadCenterX(z) * 4.2;
            if (i === 0) ctx.moveTo(mx, my);
            else ctx.lineTo(mx, my);
          }
          ctx.stroke();
          ctx.restore();

          const nodes = [
            { f: 0.0, label: '🚀 高空起跳', col: '#FACC15' },
            { f: 0.34, label: '🔥 霓虹滑軌', col: '#FB923C' },
            { f: 0.68, label: '⚡ 飛簷走壁', col: '#38BDF8' },
            { f: 1.0, label: '🏁 終點大舞台', col: '#F472B6' }
          ];
          nodes.forEach((nd, idx) => {
            const mx = 160 + nd.f * 480;
            const my = 240 + roadCenterX(nd.f * lvCfg.length) * 4.2;
            const pulseR = 9 + Math.sin(elapsed * 5 + idx) * 3.5;
            ctx.strokeStyle = nd.col;
            ctx.lineWidth = 2.2;
            ctx.beginPath(); ctx.arc(mx, my, pulseR + 5, 0, Math.PI * 2); ctx.stroke();
            ctx.fillStyle = nd.col;
            ctx.beginPath(); ctx.arc(mx, my, 7.5, 0, Math.PI * 2); ctx.fill();
            api.draw.text(ctx, nd.label, mx, my + (idx % 2 === 0 ? -26 : 28), 14.5, '#FFFFFF', 'center', '#0F172A', 3);
          });

          api.draw.text(ctx, '操作：← / → 或 A / D 左右換道、↑ / 空白鍵跳躍、↓ 滑鏟（iPad 支援手指滑動與下方方向鍵）', 400, 346, 14, '#CBD5E1', 'center');
          api.draw.pillButton(ctx, 270, 392, 260, 66, '▶ 開始 3D 跑酷', '#F97316', '#FFFFFF', Math.sin(elapsed * 6) > 0);
          api.draw.pillButton(ctx, 642, 12, 148, 36, autoPilot ? '🤖 自動駕駛：開' : '🤖 自動駕駛：關', autoPilot ? '#10B981' : '#1E293B', '#FFFFFF', false);
          ctx.restore();
          return;
        }

        // 進行中：極簡高級深色毛玻璃 HUD（畫面開闊不遮擋，全面採用 ≥ 14 護眼字級！）
        if (!photoMode) {
          // 左上角精緻毛玻璃資訊橫條（x: 10..384，絕不撞到右側進度條與按鈕）
          api.draw.roundRect(ctx, 10, 10, 374, 34, 12, 'rgba(10, 15, 28, 0.72)', 'rgba(148, 163, 184, 0.36)', 1.5);
          const kmh = Math.round(player.speed * 3.1);
          const shieldIcons = '★'.repeat(player.shields) + '☆'.repeat(player.maxShields - player.shields);
          api.draw.text(ctx, `● ${Math.round(player.score).toLocaleString()}分 | ${kmh}km/h | ${player.combo}x | ${shieldIcons}`, 197, 27, 14, '#F8FAFC', 'center');

          // 纖細連擊動能計量條（深色毛玻璃膠囊底框包覆，抗亮窗吃字且與主 HUD 視覺統一！）
          if (phase !== 'FINALE' && (player.combo > 1 || player.boostTimer > 0)) {
            const momRatio = player.boostTimer > 0
              ? Math.max(0.18, Math.min(1, player.boostTimer / 2.15))
              : Math.max(0.08, Math.min(1, player.comboTimer / player.maxComboTimer));
            const barCol = player.boostTimer > 0 ? '#FACC15' : (player.combo >= 5 ? '#F472B6' : '#34D399');
            api.draw.roundRect(ctx, 10, 50, 374, 22, 11, 'rgba(10, 15, 28, 0.76)', 'rgba(148, 163, 184, 0.34)', 1.1);
            const barW = 166;
            api.draw.roundRect(ctx, 18, 57, barW, 8, 4, 'rgba(255, 255, 255, 0.12)');
            api.draw.roundRect(ctx, 18, 57, Math.max(10, barW * momRatio), 8, 4, barCol);
            const tagText = player.boostTimer > 0
              ? '⚡ 光翼 OVERDRIVE'
              : (player.combo >= 4 ? `🔥 動能 ${player.combo}x 翼展` : `⚡ 動能 ${player.combo}x`);
            api.draw.text(ctx, tagText, 194, 61, 14, barCol, 'left', '#0F172A', 1.8);
          }

          // 頂部細緻賽道進度條（x: 392..552，留足間距不碰右側 x=562 自動按鈕）
          const prog = Math.max(0, Math.min(1, player.z / lvCfg.length));
          const progCol = lvCfg.mood === 'vice' ? '#F472B6' : (lvCfg.mood === 'aurora' ? '#2DD4BF' : '#38BDF8');
          api.draw.roundRect(ctx, 392, 14, 160, 26, 13, 'rgba(10, 15, 28, 0.70)', 'rgba(148, 163, 184, 0.42)', 1.2);
          api.draw.roundRect(ctx, 396, 18, Math.max(14, 152 * prog), 18, 9, progCol);
          api.draw.text(ctx, `${lvCfg.name.slice(0, 4)} ${Math.round(prog * 100)}%`, 472, 27, 14, '#FFFFFF', 'center', '#0F172A', 2);

          // 底部中央精緻特技黑金提示膠囊
          for (let i = 0; i < callouts.length; i++) {
            const c = callouts[i];
            const cy = 468 - i * 34;
            ctx.save();
            ctx.globalAlpha = Math.min(1, c.life * 1.4);
            api.draw.roundRect(ctx, 232, cy - 16, 336, 32, 16, 'rgba(10, 15, 28, 0.80)', c.color, 1.8);
            api.draw.text(ctx, c.text, 400, cy, 14, c.color, 'center');
            ctx.restore();
          }

          // 右下角精緻深色城市路網小地圖
          const mmX = 660, mmY = 364, mmW = 132, mmH = 124;
          api.draw.roundRect(ctx, mmX, mmY, mmW, mmH, 12, 'rgba(10, 15, 28, 0.74)', 'rgba(148, 163, 184, 0.38)', 1.5);
          api.draw.text(ctx, lvCfg.signA, mmX + mmW / 2, mmY + 16, 14, '#94A3B8', 'center');
          ctx.save();
          ctx.strokeStyle = progCol;
          ctx.lineWidth = 3;
          ctx.beginPath();
          for (let i = 0; i <= 24; i++) {
            const f = i / 24;
            const z = f * lvCfg.length;
            const rx = mmX + mmW * 0.5 + roadCenterX(z) * 2.8;
            const ry = mmY + mmH - 14 - f * (mmH - 36);
            if (i === 0) ctx.moveTo(rx, ry);
            else ctx.lineTo(rx, ry);
          }
          ctx.stroke();
          const endX = mmX + mmW * 0.5 + roadCenterX(lvCfg.length) * 2.8;
          ctx.fillStyle = '#F472B6';
          ctx.beginPath(); ctx.arc(endX, mmY + 22, 4.5, 0, Math.PI * 2); ctx.fill();
          const plX = mmX + mmW * 0.5 + roadCenterX(Math.min(lvCfg.length, player.z)) * 2.8;
          const plY = mmY + mmH - 14 - prog * (mmH - 36);
          ctx.fillStyle = '#FACC15';
          ctx.beginPath(); ctx.arc(plX, plY, 5, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        } else {
          api.draw.roundRect(ctx, 230, 452, 340, 32, 16, 'rgba(10, 15, 28, 0.78)', '#FACC15', 1.8);
          api.draw.text(ctx, '📷 拍照定格鑑賞中（點右上角恢復奔跑）', 400, 468, 14, '#FACC15', 'center');
        }

        // 右上角精緻並排雙小膠囊（自動駕駛 & 拍照模式）
        api.draw.pillButton(ctx, 562, 12, 114, 30, autoPilot ? '🤖 自動：開' : '🤖 自動：關', autoPilot ? '#10B981' : 'rgba(15,23,42,0.85)', '#FFFFFF', false);
        api.draw.pillButton(ctx, 682, 12, 108, 30, photoMode ? '▶ 繼續跑' : '📷 拍照', photoMode ? '#F97316' : 'rgba(79,70,229,0.88)', '#FFFFFF', false);

        if (phase === 'FINALE') {
          api.draw.text(ctx, '🎉 抵達 3D 霓虹大舞台！完美通關！ 🎉', 400, 74, 24, '#FACC15', 'center', '#0F172A', 5);
        }
      }

      api.onRender((ctx, elapsed) => {
        if (glr && hudCtx) {
          const { vp } = renderWebGL3D(elapsed);
          const sc = hudCanvas.height / 500;
          const ox = ((500 * 16 / 9) - 800) / 2 * sc;
          hudCtx.setTransform(1, 0, 0, 1, 0, 0);
          hudCtx.clearRect(0, 0, hudCanvas.width, hudCanvas.height);
          hudCtx.setTransform(sc, 0, 0, sc, ox, 0);
          drawHudOverlay(hudCtx, elapsed, vp);
        } else {
          renderSoftware3DFallback(ctx);
          drawHudOverlay(ctx, elapsed, null);
        }
      });
    }
  });
})();
