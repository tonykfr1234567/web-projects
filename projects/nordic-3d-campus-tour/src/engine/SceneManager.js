import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import { N8AOPostPass } from 'n8ao';
import {
  EffectComposer as PostEffectComposer,
  RenderPass as PostRenderPass,
  EffectPass,
  BloomEffect,
  SMAAEffect,
  SMAAPreset,
  ToneMappingEffect,
  ToneMappingMode,
} from 'postprocessing';
import { LIGHTING_PRESETS, VIEW_MODES, detectMobileDevice, detectTouchDevice } from './constants.js';

/**
 * v3 4K 極致擬真 × 混合即時光影追蹤（Ray-Traced Lighting & Reflections）核心場景管理器：
 * - 電腦端開啟「光影追蹤」：啟用 SSRPass（螢幕空間光線步進地板/水池即時反射）＋ GTAOPass（地景光線步進環境光遮蔽）
 *   ＋ 動態局部 CubeCamera→PMREM 反射探針 ＋ 相機聚焦 4096px 動態日照軟陰影追蹤 ＋ HDR 微光暈 Bloom
 * - iPhone 16 Pro Max 開啟「光影追蹤」：安全行動光追管線（128px CubeCamera 即時反射探針 ＋ 2048px 聚焦軟陰影
 *   ＋ Cycles OptiX 2K 烘焙 GI Lightmap 強化 ＋ 輕量 Bloom），嚴守 Safari VRAM 上限與滿幀 60fps
 * - 支援 06:30～18:30 示範園區物理日照時間滑桿即時追蹤太陽方位角、色溫與建築長短陰影
 */
export class SceneManager {
  constructor(container) {
    this.container = container;
    this.isMobile = detectMobileDevice();
    this.isTouch = detectTouchDevice() || this.isMobile;
    this.qualityMode = 'balanced';
    this.lightingMode = 'nordic_day';
    this._lastDayPreset = 'nordic_day';
    this.isNightMode = false;
    this.isStormMode = false;
    this._nightFactor = 0;
    this._lightningBoost = 0;
    this._baseHorizonHex = 0xebe6dc;
    this._baseSunIntensity = 2.35;
    this.rayTracingEnabled = false;
    this.sunTimeHour = 10.5;
    this.customSunActive = false;
    this.contextLost = false;
    this.hasBakedLightmap = false;
    this.hasRealSkyHdri = false;
    this._skyHdriUrl = null;
    this._skyTexture = null;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      this.isTouch ? 76 : 70,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.08,
      1650
    );

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: this.isMobile ? 'default' : 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = false;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    // 關閉每次子通道自動歸零，改於每幀 render() 起點統一 reset，確保即時效能面板統計整幀真實總 Draw Calls 與三角面數
    this.renderer.info.autoReset = false;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // v9.0 P1：單一合併超級著色器後製管線（pmndrs/postprocessing + N8AO 接觸陰影 + Bloom + Blender AgX + SMAA）
    // 行動端延遲且零配置 HalfFloat FBO，省下 60–80 MB GPU 顯存，直接以原生 THREE.AgXToneMapping 直出！
    this.useComposer = false;
    this.composer = null;
    this.renderPass = null;
    this.n8aoPass = null;
    this.bloomEffect = null;
    this.toneMappingEffect = null;
    this.smaaEffect = null;
    this.mergedEffectPass = null;
    this._lastN8aoQualityMode = null;
    this._reflectiveMeshes = [];
    this._rtPipelineFailed = false;

    // 動態即時局部環境反射探針（CubeCamera -> PMREM）
    this.cubeRenderTarget = null;
    this.cubeCamera = null;
    this._dynamicEnvTarget = null;
    this._lastProbePos = new THREE.Vector3(9999, 9999, 9999);
    this._probeDirty = false;
    this._probeCooldown = 0;

    // 預設離線北歐室內反射環境
    this._buildDefaultEnvironment();

    // 場景根群組
    this.officeGroup = new THREE.Group();
    this.officeGroup.name = 'OfficeFloor_Root';
    this.campusGroup = new THREE.Group();
    this.campusGroup.name = 'CampusExterior_Root';
    this.streetOverlayGroup = new THREE.Group();
    this.streetOverlayGroup.name = 'StreetView_Overlay_Root';
    this.scene.add(this.campusGroup);
    this.scene.add(this.officeGroup);
    this.scene.add(this.streetOverlayGroup);

    // 備援漸層天空穹頂（支援夜晚滿天繁星、柔和月亮與示範園區城市地平線微光！）
    this.skyUniforms = {
      uTopColor: { value: new THREE.Color(0x8eb4d6) },
      uHorizonColor: { value: new THREE.Color(0xebe6dc) },
      uBottomColor: { value: new THREE.Color(0xd9d2c5) },
      uNightFactor: { value: 0.0 },
      uTime: { value: 0.0 },
    };
    this.skyDome = this._createSkyDome();
    this.scene.add(this.skyDome);

    this.scene.fog = new THREE.FogExp2(0xe9e4da, 0.00075);

    // 北歐物理照明組
    this.hemiLight = new THREE.HemisphereLight(0xf6f8fb, 0xd8cbb8, 1.0);
    this.scene.add(this.hemiLight);

    this.indoorAmbient = new THREE.AmbientLight(0xfff4e4, 0.16);
    this.scene.add(this.indoorAmbient);

    this.indoorFollowLight = new THREE.PointLight(0xfff0d8, 0, 26, 1.35);
    this.indoorFollowLight.castShadow = false;
    this.scene.add(this.indoorFollowLight);

    // 夜晚專屬暖光群組（真實 1:1 比例 5F 北歐 3200K 溫馨燈海與 1F 園區路燈／7-11／水池棧道！）
    this.nightIndoorLights = new THREE.Group();
    this.nightIndoorLights.name = 'NightIndoorWarmLights_5F';
    this.nightIndoorLights.visible = false;
    [
      [-15.0, 22.35, 10.5, 0xffd199, 10.0, 28],   // 2C 迎賓吧台與 U 型沙發暖黃光
      [-33.5, 22.35, 11.5, 0xffd7a4, 9.2, 28],    // 2D 蜂巢業務區與主管室
      [-41.5, 22.35, -9.5, 0xffdcb0, 9.8, 30],    // 2E 軟體研發核心區
      [-21.5, 22.35, -9.5, 0xffd7a4, 8.8, 28],    // 2F PM／資材與射頻實驗室
      [21.5, 22.35, -10.5, 0xffdfb8, 8.6, 28],    // 2G 智慧小產線
    ].forEach(([lx, ly, lz, col, intensity, dist]) => {
      const pl = new THREE.PointLight(col, intensity, dist, 1.3);
      pl.position.set(lx, ly, lz);
      pl.castShadow = false;
      this.nightIndoorLights.add(pl);
    });
    this.scene.add(this.nightIndoorLights);

    this.nightCampusLights = new THREE.Group();
    this.nightCampusLights.name = 'NightCampusStreetLights_1F';
    this.nightCampusLights.visible = false;
    [
      [0.0, 5.2, 26.5, 0xffdda8, 22.0, 48],       // B 棟正門挑高雨庇迎賓暖光
      [-62.5, 4.4, 26.5, 0xffd59c, 19.0, 46],     // 中央生態水池木棧道暖黃景觀燈
      [-88.5, 5.0, 24.5, 0xffe8c2, 24.0, 54],     // D 棟 7-11／北歐咖啡館／園區運動館 商圈暖光
      [-10.0, 4.6, 82.0, 0xffd79e, 18.0, 48],     // 南側 100m 公園涼亭與林蔭路燈
      [78.0, 5.0, 28.0, 0xffe0b2, 18.0, 48],      // C 棟前庭與地下停車場入口燈光
    ].forEach(([lx, ly, lz, col, intensity, dist]) => {
      const pl = new THREE.PointLight(col, intensity, dist, 1.2);
      pl.position.set(lx, ly, lz);
      pl.castShadow = false;
      this.nightCampusLights.add(pl);
    });
    this.scene.add(this.nightCampusLights);

    this._emissiveMaterials = [];
    this._lightmapMaterials = [];

    this.viewMode = VIEW_MODES.WALK;
    this.floorElevationY = 19.2;
    this._sunDirUnit = new THREE.Vector3(0.3354, 0.6157, 0.7131).normalize();
    this._sceneCenter = new THREE.Vector3(0, 19.2, 0);

    this.sunLight = new THREE.DirectionalLight(0xfff8ee, 2.25);
    this.sunLight.position.set(78, 118, 66);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.bias = -0.00038;
    this.sunLight.shadow.normalBias = 0.028;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 360;
    this._setShadowFrustum(68);
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // v9.0 P1：桌面端啟用雙段 THREE.CSM 級聯陰影貼圖（近景欄杆／桌椅刀切銳利 ＋ 百公尺戶外建築不斷裂）
    this.csm = null;
    if (!this.isTouch) {
      try {
        this.csm = new CSM({
          maxFar: 460,
          cascades: 2,
          customSplitsCallback: (_amount, _near, _far, target) => {
            target.push(0.13, 1.0);
          },
          parent: this.scene,
          shadowMapSize: 2048,
          lightDirection: this._sunDirUnit.clone().negate(),
          camera: this.camera,
          lightIntensity: 2.25,
          lightNear: 1,
          lightFar: 620,
          lightMargin: 150,
        });
        this.csm.fade = true;
        for (const l of this.csm.lights) {
          l.color.copy(this.sunLight.color);
          l.shadow.bias = -0.00034;
          l.shadow.normalBias = 0.024;
        }
        this.sunLight.visible = false;
        this.sunLight.castShadow = false;
      } catch (err) {
        console.warn('[CSM] 級聯陰影初始化回退單一聚焦太陽燈：', err);
        this.csm = null;
      }
    }

    // B 棟 5F 柔和光框
    this.fallbackHighlightGroup = new THREE.Group();
    this.fallbackHighlightGroup.name = 'Fallback_Highlight_B_5F';
    this.fallbackHighlightGroup.visible = false;
    this.scene.add(this.fallbackHighlightGroup);

    this.nativeHighlightNodes = [];
    this.highlightMaterials = [];
    this.highlightOpacity = 0;
    this.highlightTargetOpacity = 0;

    // 掀頂群組追蹤（B_UpperFloors、B_Roof）
    this.dollhouseTargets = [];
    this.dollhouseHidden = false;
    this.dollhouseAlpha = 1;
    this._dollhouseFade = null;

    this._fpsFrames = 0;
    this._fpsLastTime = performance.now();
    this.currentFps = 60;
    this._lowFpsStreak = 0;
    this.onFpsUpdate = null;
    this.onContextStatusChange = null;
    this.onRayTracingStatusChange = null;

    this._bindWebGLContextEvents();
    this.applyQuality(this.qualityMode);
    this.applyLighting(this.lightingMode);
    this.resize();

    this._resizeObserver = new ResizeObserver(() => this.resize());
    this._resizeObserver.observe(container);
  }

  _setShadowFrustum(halfSpan) {
    const cam = this.sunLight.shadow.camera;
    if (cam.right === halfSpan) return;
    cam.left = -halfSpan;
    cam.right = halfSpan;
    cam.top = halfSpan;
    cam.bottom = -halfSpan;
    cam.updateProjectionMatrix();
  }

  registerCsmMaterials(root = this.scene) {
    if (!this.csm || !root) return;
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!m || m.isMeshBasicMaterial || m.isShaderMaterial || m.isRawShaderMaterial) continue;
        if (m.userData?.__skipCsm) continue;
        if (!this.csm.shaders.has(m)) {
          this.csm.setupMaterial(m);
        }
      }
    });
  }

  _syncCsmLights() {
    if (!this.csm) return;
    this.csm.lightDirection.copy(this._sunDirUnit).negate();
    for (const l of this.csm.lights) {
      l.color.copy(this.sunLight.color);
      l.intensity = this.sunLight.intensity;
    }
  }

  _setAllShadowMapSize(shadowSize) {
    if (this.csm) {
      if (this.csm.shadowMapSize !== shadowSize) {
        this.csm.shadowMapSize = shadowSize;
        for (const l of this.csm.lights) {
          l.shadow.mapSize.set(shadowSize, shadowSize);
          if (l.shadow.map) {
            l.shadow.map.dispose();
            l.shadow.map = null;
          }
        }
      }
      return;
    }
    if (this.sunLight.shadow.mapSize.width !== shadowSize) {
      this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
      if (this.sunLight.shadow.map) {
        this.sunLight.shadow.map.dispose();
        this.sunLight.shadow.map = null;
      }
    }
  }

  _ensureBasePostProcessing() {
    if (this.composer) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    try {
      this.composer = new PostEffectComposer(this.renderer, {
        frameBufferType: THREE.HalfFloatType,
      });
      this.renderPass = new PostRenderPass(this.scene, this.camera);

      this.n8aoPass = new N8AOPostPass(this.scene, this.camera, w, h);
      this.n8aoPass.configuration.aoRadius = 1.25;
      this.n8aoPass.configuration.distanceFalloff = 1.0;
      this.n8aoPass.configuration.intensity = 1.95;
      this.n8aoPass.configuration.color = new THREE.Color(0x1e1a16);
      this.n8aoPass.configuration.transparencyAware = false;
      this.n8aoPass.configuration.gammaCorrection = false;
      this.n8aoPass.configuration.halfRes = true;
      this.n8aoPass.setQualityMode('Medium');
      this._lastN8aoQualityMode = 'Medium';

      this.bloomEffect = new BloomEffect({
        intensity: 0.22,
        luminanceThreshold: 0.94,
        luminanceSmoothing: 0.18,
        mipmapBlur: true,
      });
      this.toneMappingEffect = new ToneMappingEffect({
        mode: ToneMappingMode.AGX,
      });
      this.smaaEffect = new SMAAEffect({
        preset: SMAAPreset.HIGH,
      });
      this.mergedEffectPass = new EffectPass(
        this.camera,
        this.bloomEffect,
        this.toneMappingEffect,
        this.smaaEffect
      );

      this.composer.addPass(this.renderPass);
      this.composer.addPass(this.n8aoPass);
      this.composer.addPass(this.mergedEffectPass);
      this.composer.setSize(w, h, false);
    } catch (err) {
      console.warn('[PostProcessing] N8AO 合併後製初始化失敗，回退原生 AgX 直出：', err);
      this._rtPipelineFailed = true;
      this.composer?.dispose?.();
      this.composer = null;
      this.n8aoPass = null;
    }
  }

  _rebuildComposerStack() {
    // 行動端（iPhone / iPad / Android / WKWebView）與效能優先模式直出原生 THREE.AgXToneMapping，
    // 嚴禁於行動端配置多層 HalfFloat FBO，確保 0 Jetsam OOM 閃退！
    if (this.isMobile || (this.qualityMode === 'performance' && !this.rayTracingEnabled)) {
      this.useComposer = false;
      this.renderer.toneMapping = THREE.AgXToneMapping;
      return;
    }

    if (this._rtPipelineFailed) {
      this.useComposer = false;
      this.renderer.toneMapping = THREE.AgXToneMapping;
      return;
    }

    this._ensureBasePostProcessing();
    if (!this.composer) {
      this.useComposer = false;
      this.renderer.toneMapping = THREE.AgXToneMapping;
      return;
    }

    // PostEffectComposer 的 ToneMappingEffect(AGX) 統一負責最終色調映射，渲染器本體切為 NoToneMapping 防止重複套用
    this.useComposer = false;
    this.renderer.toneMapping = THREE.NoToneMapping;

    if (this.n8aoPass) {
      const highAo = this.rayTracingEnabled || this.qualityMode === '4k_ultra';
      const targetMode = highAo ? 'High' : 'Medium';
      this.n8aoPass.configuration.halfRes = !highAo;
      this.n8aoPass.configuration.aoRadius = this.viewMode === VIEW_MODES.CAMPUS ? 2.4 : 1.15;
      this.n8aoPass.configuration.intensity = this.rayTracingEnabled ? 2.35 : 1.85;
      this.n8aoPass.configuration.gammaCorrection = false;
      if (this._lastN8aoQualityMode !== targetMode) {
        this.n8aoPass.setQualityMode(targetMode);
        this._lastN8aoQualityMode = targetMode;
      }
    }

    if (this.bloomEffect) {
      this.bloomEffect.intensity = this.isNightMode ? 0.42 : this.isStormMode ? 0.28 : 0.18;
      if (this.bloomEffect.luminanceMaterial) {
        this.bloomEffect.luminanceMaterial.threshold = this.isNightMode ? 0.80 : 0.94;
      }
    }
  }

  _ensureCubeProbe() {
    if (this.cubeCamera && this.cubeRenderTarget) return;
    const size = this.isMobile ? 64 : this.isTouch ? 128 : 256;
    this.cubeRenderTarget = new THREE.WebGLCubeRenderTarget(size, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      type: THREE.HalfFloatType,
    });
    this.cubeCamera = new THREE.CubeCamera(0.35, 320, this.cubeRenderTarget);
  }

  /**
   * 單幀拍攝目前所在房間／街景的 360° 動態即時局部環境反射探針（Ray-Traced IBL）。
   */
  refreshLocalReflectionProbe(force = false) {
    if (!this.rayTracingEnabled || this.contextLost) return;
    if (!force && this._probeCooldown > 0) return;

    if (!this.pmremGenerator) {
      this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    }
    this._ensureCubeProbe();
    const pos = this.camera.position;
    if (!force && pos.distanceTo(this._lastProbePos) < 4.5) return;

    const prevOverlayVis = this.streetOverlayGroup.visible;
    this.streetOverlayGroup.visible = false;
    this.cubeCamera.position.copy(pos);
    this.cubeCamera.update(this.renderer, this.scene);
    this.streetOverlayGroup.visible = prevOverlayVis;

    this._dynamicEnvTarget?.dispose();
    this._dynamicEnvTarget = this.pmremGenerator.fromCubemap(this.cubeRenderTarget.texture);
    this.scene.environment = this._dynamicEnvTarget.texture;
    this._lastProbePos.copy(pos);
    this._probeDirty = false;
    this._probeCooldown = 0.85;
  }

  setRayTracingEnabled(enabled) {
    this.rayTracingEnabled = Boolean(enabled);
    this._lowFpsStreak = 0;

    if (this.rayTracingEnabled) {
      // 開啟光影追蹤時提升陰影密度並建立動態反射探針（行動端鎖 1024px 確保 WebKit 記憶體安全）
      const targetShadow = this.isMobile ? 1024 : this.isTouch ? 2048 : 4096;
      this._setAllShadowMapSize(targetShadow);
      this._probeDirty = true;
      this._probeCooldown = 0;
    } else {
      // 還原預設靜態 HDRI / RoomEnvironment 環境反射
      if (this.envRenderTarget) {
        this.scene.environment = this.envRenderTarget.texture;
      }
      this._setShadowFrustum(68);
      this.applyQuality(this.qualityMode);
    }

    this._rebuildComposerStack();
    this.resize();
    this._applyModeLightingBalance();
    this.onRayTracingStatusChange?.(this.getRayTracingStatus());
  }

  getRayTracingStatus() {
    const modeLabel = !this.rayTracingEnabled
      ? this.useComposer
        ? '標準啟用（N8AO 接觸陰影＋CSM 級聯陰影＋AgX）'
        : '已關閉（AgX 直出）'
      : this.isTouch
        ? '行動光追（動態反射探針＋聚焦軟陰影＋2K GI＋AgX）'
        : this._rtPipelineFailed
          ? '混合光追（動態反射探針＋4K 級聯陰影＋2K GI＋AgX）'
          : '全開光影追蹤（全解析 N8AO＋4K 級聯陰影＋動態探針＋AgX）';
    return {
      enabled: this.rayTracingEnabled,
      modeLabel,
      sunTimeHour: this.sunTimeHour,
      renderPixels: this.getRenderResolution(),
    };
  }

  getRenderResolution() {
    const dpr = this.renderer.getPixelRatio();
    return {
      width: Math.round(this.container.clientWidth * dpr),
      height: Math.round(this.container.clientHeight * dpr),
      dpr: Number(dpr.toFixed(2)),
    };
  }

  /**
   * 依示範園區經緯度（24.845°N）與 B 棟方位角，即時追蹤指定時間（06:00 ~ 23:00）之日照或星空夜晚！
   */
  setSunTimeHour(hour) {
    const h = THREE.MathUtils.clamp(Number(hour) || 10.5, 6.0, 23.0);
    this.sunTimeHour = h;
    this.customSunActive = true;

    if (h >= 19.0) {
      // 19:00 ~ 23:00 自動切換為星空夜晚模式
      this.lightingMode = 'nordic_night';
      this.isNightMode = true;
      this._nightFactor = 1.0;
      const preset = LIGHTING_PRESETS.nordic_night;
      this.skyUniforms.uTopColor.value.setHex(preset.skyTop);
      this.skyUniforms.uHorizonColor.value.setHex(preset.skyHorizon);
      this.skyUniforms.uBottomColor.value.setHex(preset.skyBottom);
      this.skyUniforms.uNightFactor.value = 1.0;
      this.scene.fog.color.setHex(preset.fogColor);
      this.scene.fog.density = preset.fogDensity * 0.56;
      this.sunLight.color.setHex(preset.sunColor);
      this.hemiLight.color.setHex(preset.hemiSky);
      this.hemiLight.groundColor.setHex(preset.hemiGround);
      const nightPhase = (h - 19.0) / 4.0;
      this._sunDirUnit.set(-0.52 + nightPhase * 0.35, 0.58, 0.56).normalize();
      this._updateSunLightPosition();
      this._syncSkyAndNightRig();
      this._applyModeLightingBalance();
      this._probeDirty = true;
      return;
    }

    // 白天／黃昏時段（06:00 ~ 18:59）
    this.isNightMode = false;
    const duskBlend = THREE.MathUtils.smoothstep(h, 17.75, 19.0);
    this._nightFactor = duskBlend * 0.72;
    this.lightingMode = h >= 16.0 ? 'warm_evening' : h <= 8.5 ? 'morning_soft' : 'nordic_day';
    this._lastDayPreset = this.lightingMode;

    // 太陽高度角：清晨 6:00=0°、正午 12:15 最高 68°、傍晚 18:30=0°
    const dayPhase = THREE.MathUtils.clamp((h - 6.0) / 12.6, 0, 1);
    const elevRad = Math.max(0.10, Math.sin(dayPhase * Math.PI) * THREE.MathUtils.degToRad(68));
    // 方位角（對齊 B 棟：上午偏東 +X/+Z、下午西曬偏 -X/+Z，精準重現下午西曬 2E/2D 西窗！）
    const azimRad = THREE.MathUtils.lerp(THREE.MathUtils.degToRad(118), THREE.MathUtils.degToRad(-112), dayPhase);

    const cosE = Math.cos(elevRad);
    const sx = Math.sin(azimRad) * cosE;
    const sy = Math.sin(elevRad);
    const sz = Math.cos(azimRad) * cosE * 0.82 + 0.28;
    this._sunDirUnit.set(sx, sy, sz).normalize();

    // 依太陽高度平滑插值色溫與天空顏色
    const warmth = 1 - THREE.MathUtils.smoothstep(sy, 0.12, 0.52);
    const sunCol = new THREE.Color(0xfff9f0).lerp(new THREE.Color(0xff9e56), warmth * 0.85);
    this.sunLight.color.copy(sunCol);

    const skyTop = new THREE.Color(0x88b2d8).lerp(new THREE.Color(0x526486), warmth * 0.72).lerp(new THREE.Color(0x0b1530), duskBlend * 0.8);
    const skyHor = new THREE.Color(0xebe6dc).lerp(new THREE.Color(0xf2b588), warmth * 0.85).lerp(new THREE.Color(0x283558), duskBlend * 0.72);
    const skyBot = new THREE.Color(0xd9d2c5).lerp(new THREE.Color(0xb89d8b), warmth * 0.72).lerp(new THREE.Color(0x141e36), duskBlend * 0.75);
    this.skyUniforms.uTopColor.value.copy(skyTop);
    this.skyUniforms.uHorizonColor.value.copy(skyHor);
    this.skyUniforms.uBottomColor.value.copy(skyBot);
    this.skyUniforms.uNightFactor.value = this._nightFactor;
    this.scene.fog.color.copy(skyHor);

    this._updateSunLightPosition();
    this._syncSkyAndNightRig();
    this._applyModeLightingBalance();
    this._probeDirty = true;
  }

  setDayNightMode(mode) {
    const wantNight = mode === 'night' || mode === true;
    if (wantNight) {
      if (!this.isNightMode) {
        this._lastDayPreset = this.lightingMode && this.lightingMode !== 'nordic_night' ? this.lightingMode : 'nordic_day';
      }
      this.applyLighting('nordic_night');
    } else {
      const targetDay = this._lastDayPreset && this._lastDayPreset !== 'nordic_night' ? this._lastDayPreset : 'nordic_day';
      this.applyLighting(targetDay);
    }
    return {
      isNight: this.isNightMode,
      mode: this.isNightMode ? 'night' : 'day',
      lightingMode: this.lightingMode,
      sunTimeHour: this.sunTimeHour,
    };
  }

  getDayNightMode() {
    return this.isNightMode ? 'night' : 'day';
  }

  _syncSkyAndNightRig() {
    const useStarDome = this.isNightMode || this.isStormMode || this._nightFactor > 0.25 || !this.hasRealSkyHdri;
    this.skyDome.visible = useStarDome;
    if (this.hasRealSkyHdri && this._skyTexture) {
      this.scene.background = useStarDome ? null : this._skyTexture;
    }

    const isIndoorView = this.viewMode === VIEW_MODES.WALK || this.viewMode === VIEW_MODES.DOLLHOUSE;
    const isOutdoorView = this.viewMode === VIEW_MODES.STREET_1F || this.viewMode === VIEW_MODES.CAMPUS;
    this.nightIndoorLights.visible = (this.isNightMode || this.isStormMode) && isIndoorView;
    this.nightCampusLights.visible = (this.isNightMode || this.isStormMode) && isOutdoorView;

    // 夜晚柔和增強燈具、招牌（7-11／北歐咖啡館／園區運動館）與螢幕自發光強度
    const emMult = this.isNightMode ? 1.85 : this.isStormMode ? 1.35 : 1.0;
    for (const mat of this._emissiveMaterials) {
      const base = mat.userData.__baseEmissiveIntensity ?? 1.0;
      mat.emissiveIntensity = base * emMult;
    }

    // 夜晚優先無縫切換 Blender Cycles 烘焙之 5F 專屬夜間 2K 光照貼圖；若尚未載入夜間貼圖則安全回退壓暗 0.30 倍，切回白天或雷雨時自動還原日間貼圖
    const lmNightMult = this.isNightMode ? 0.30 : this.isStormMode ? 0.62 : 1.0;
    for (const mat of this._lightmapMaterials) {
      if (!mat.userData.__dayLightMap && mat.lightMap) {
        mat.userData.__dayLightMap = mat.lightMap;
      }
      const baseLm = mat.userData.__baseLightMapIntensity ?? 1.0;
      if (this.isNightMode && mat.userData.__nightLightMap) {
        if (mat.lightMap !== mat.userData.__nightLightMap) {
          mat.lightMap = mat.userData.__nightLightMap;
          mat.needsUpdate = true;
        }
        mat.lightMapIntensity = mat.userData.__nightLightMapIntensity ?? 1.15;
      } else {
        const dayMap = mat.userData.__dayLightMap || mat.lightMap;
        if (dayMap && mat.lightMap !== dayMap) {
          mat.lightMap = dayMap;
          mat.needsUpdate = true;
        }
        mat.lightMapIntensity = baseLm * lmNightMult;
      }
    }

    this._rebuildComposerStack();
  }

  _updateSunLightPosition() {
    const isTracking = this.viewMode === VIEW_MODES.WALK || this.viewMode === VIEW_MODES.STREET_1F;
    let fx = this._sceneCenter.x;
    let fy = this._sceneCenter.y;
    let fz = this._sceneCenter.z;

    if (!this.csm && isTracking) {
      fx = this.camera.position.x;
      fy = this.viewMode === VIEW_MODES.WALK ? this.floorElevationY : 0;
      fz = this.camera.position.z;
      // 陰影正交視錐紋素鎖定（Texel Snapping），防止第一人稱走動時陰影邊緣高頻閃爍
      const halfSpan = Math.max(1, this.sunLight.shadow.camera.right || 28);
      const mapSize = Math.max(512, this.sunLight.shadow.mapSize.width || 2048);
      const texelWorld = (halfSpan * 2) / mapSize;
      const snapStep = Math.max(0.05, texelWorld * 4);
      fx = Math.round(fx / snapStep) * snapStep;
      fz = Math.round(fz / snapStep) * snapStep;
    }

    this.sunLight.target.position.set(fx, fy, fz);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.position.set(fx, fy, fz).addScaledVector(this._sunDirUnit, 145);
    this._syncCsmLights();
  }

  _buildDefaultEnvironment() {
    this.envRenderTarget?.dispose();
    this.pmremGenerator?.dispose();
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRenderTarget = this.pmremGenerator.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRenderTarget.texture;
    roomEnv.dispose();
  }

  async loadSkyHdri(url) {
    if (!url) return false;
    this._skyHdriUrl = url;
    try {
      const head = await fetch(url, { method: 'HEAD', cache: 'no-cache' });
      const ct = (head.headers.get('content-type') || '').toLowerCase();
      if (!head.ok || ct.includes('text/html')) return false;

      const tex = await new Promise((resolve) => {
        new THREE.TextureLoader().load(url, (t) => resolve(t), undefined, () => resolve(null));
      });
      if (!tex) return false;

      tex.mapping = THREE.EquirectangularReflectionMapping;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;

      this._skyTexture?.dispose();
      this._skyTexture = tex;

      this.envRenderTarget?.dispose();
      if (!this.pmremGenerator) {
        this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      }
      this.envRenderTarget = this.pmremGenerator.fromEquirectangular(tex);
      if (!this.rayTracingEnabled) {
        this.scene.environment = this.envRenderTarget.texture;
      }
      if (this.isMobile && !this.rayTracingEnabled) {
        // 行動端建完環境反射貼圖後立即釋放 PMREM 暫存繪圖管線以節省 GPU 顯存
        this.pmremGenerator.dispose();
        this.pmremGenerator = null;
      }
      this.scene.background = tex;
      if ('backgroundBlurriness' in this.scene) {
        this.scene.backgroundBlurriness = 0.015;
      }

      this.hasRealSkyHdri = true;
      this.skyDome.visible = false;
      this.applyLighting(this.lightingMode);
      return true;
    } catch {
      return false;
    }
  }

  setLightmapActive(active) {
    this.hasBakedLightmap = Boolean(active);
    this._applyModeLightingBalance();
  }

  _bindWebGLContextEvents() {
    const canvas = this.renderer.domElement;
    this._onContextLost = (e) => {
      e.preventDefault();
      this.contextLost = true;
      this.onContextStatusChange?.(true);
    };
    this._onContextRestored = () => {
      this.contextLost = false;
      // 釋放舊 WebGL Context 的動態反射探針與光追通道，避免跨 Context 無效紋理
      this._dynamicEnvTarget?.dispose?.();
      this._dynamicEnvTarget = null;
      this.cubeRenderTarget?.dispose?.();
      this.cubeRenderTarget = null;
      this.cubeCamera = null;
      this.ssrPass?.dispose?.();
      this.gtaoPass?.dispose?.();
      this.ssrPass = null;
      this.gtaoPass = null;
      this._rtPipelineFailed = false;
      this._lastSsrFov = null;
      this._lastSsrAspect = null;

      this._buildDefaultEnvironment();
      if (this._skyHdriUrl) {
        this.loadSkyHdri(this._skyHdriUrl);
      }
      this.applyQuality(this.qualityMode);
      this.applyLighting(this.lightingMode);
      if (this.rayTracingEnabled) {
        this._probeDirty = true;
        this._probeCooldown = 0;
        this._lastProbePos.set(9999, 9999, 9999);
      }
      this._rebuildComposerStack();
      this.resize();
      this.onContextStatusChange?.(false);
    };
    canvas.addEventListener('webglcontextlost', this._onContextLost, false);
    canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);
  }

  _createSkyDome() {
    const geo = new THREE.SphereGeometry(780, 36, 24);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldPosition;
        void main() {
          vec4 worldPosition = modelMatrix * vec4(position, 1.0);
          vWorldPosition = worldPosition.xyz;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uBottomColor;
        uniform float uNightFactor;
        uniform float uTime;
        varying vec3 vWorldPosition;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        vec2 hash22(vec2 p) {
          float n = hash21(p);
          return vec2(n, hash21(p + n + 19.19));
        }

        vec2 starLayer(vec2 uv, float scale, float density, float maxRad, float t) {
          vec2 gv = uv * scale;
          vec2 id = floor(gv);
          vec2 f = fract(gv) - 0.5;
          float rnd = hash21(id);
          float hue = fract(rnd * 31.7);
          if (rnd < density) return vec2(0.0, hue);
          vec2 jitter = (hash22(id + 7.13) - 0.5) * 0.62;
          float d = length(f - jitter);
          float mag = smoothstep(density, 1.0, rnd);
          float rad = mix(maxRad * 0.45, maxRad, mag);
          float core = smoothstep(rad, rad * 0.14, d);
          float twinkle = 0.72 + 0.28 * sin(t * (1.4 + mag * 2.6) + rnd * 62.83);
          return vec2(core * (0.45 + 0.55 * mag) * twinkle, hue);
        }

        void main() {
          vec3 dir = normalize(vWorldPosition);
          float h = dir.y;
          vec3 col = mix(uHorizonColor, uTopColor, pow(max(h, 0.0), 0.55));
          col = mix(col, uBottomColor, smoothstep(0.0, -0.25, h));

          if (uNightFactor > 0.01) {
            // 示範園區城市柔和地平線暖微光
            float horizonGlow = exp(-abs(h - 0.02) * 14.0) * 0.24 * uNightFactor;
            col += vec3(0.24, 0.30, 0.48) * horizonGlow;

            // 採共形立體投影（Stereographic Projection）渲染細緻圓點閃爍繁星，零方塊鋸齒、零極點扭曲
            if (h > 0.03) {
              vec2 skyUv = dir.xz / (1.0 + max(h, 0.0));
              vec2 st1 = starLayer(skyUv, 68.0, 0.964, 0.095, uTime);
              vec2 st2 = starLayer(skyUv + vec2(3.71, -1.93), 128.0, 0.970, 0.088, uTime * 0.85);

              float fadeH = smoothstep(0.03, 0.19, h);
              vec3 tint1 = mix(vec3(0.78, 0.89, 1.0), vec3(1.0, 0.93, 0.76), st1.y);
              vec3 tint2 = mix(vec3(0.84, 0.92, 1.0), vec3(1.0, 0.95, 0.84), st2.y);
              col += (tint1 * st1.x * 1.25 + tint2 * st2.x * 0.82) * fadeH * uNightFactor;
            }

            // 示範園區夜空皎潔滿月與淡藍月暈（自 1F 生態水池／D 棟天際線與 5F 落地窗抬頭皆清晰可見）
            vec3 moonDir = normalize(vec3(-0.56, 0.34, -0.75));
            float mDot = max(dot(dir, moonDir), 0.0);
            float moonDisc = smoothstep(0.99855, 0.99915, mDot);
            float moonCrater = 0.90 + 0.10 * sin(dir.x * 110.0 + dir.z * 70.0) * cos(dir.y * 95.0);
            float moonHalo = pow(mDot, 96.0) * 0.45 + pow(mDot, 18.0) * 0.16;
            col += vec3(0.99, 0.96, 0.87) * moonCrater * moonDisc * 1.45 * uNightFactor;
            col += vec3(0.55, 0.73, 1.0) * moonHalo * uNightFactor;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'NordicSkyDome';
    return mesh;
  }

  configureFromManifest(manifest) {
    const b = manifest.bounds;
    const cx = (b.minX + b.maxX) * 0.5;
    const cz = (b.minZ + b.maxZ) * 0.5;
    const fy = manifest.meta.floorElevationY;
    this.floorElevationY = fy;
    this._sceneCenter.set(cx, fy, cz);

    this._updateSunLightPosition();
    this._buildFallbackHighlightBox(manifest.highlightBox);
  }

  _buildFallbackHighlightBox(boxSpec) {
    while (this.fallbackHighlightGroup.children.length > 0) {
      const child = this.fallbackHighlightGroup.children[0];
      child.geometry?.dispose?.();
      child.material?.dispose?.();
      this.fallbackHighlightGroup.remove(child);
    }
    if (!boxSpec) return;
    const [sx, sy, sz] = boxSpec.size;
    const [cx, cy, cz] = boxSpec.center;

    const bandGeo = new THREE.BoxGeometry(sx + 0.5, sy, sz + 0.5);
    const bandMat = new THREE.MeshBasicMaterial({
      color: 0xd9be9b,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    bandMat.userData.__baseOpacity = 0.24;
    const bandMesh = new THREE.Mesh(bandGeo, bandMat);
    bandMesh.position.set(cx, cy, cz);
    this.fallbackHighlightGroup.add(bandMesh);

    const edgesGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(sx + 0.65, sy + 0.14, sz + 0.65));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xfbf4e6,
      transparent: true,
      opacity: 0.94,
      depthWrite: false,
    });
    lineMat.userData.__baseOpacity = 0.94;
    const lineSegments = new THREE.LineSegments(edgesGeo, lineMat);
    lineSegments.position.set(cx, cy, cz);
    this.fallbackHighlightGroup.add(lineSegments);
  }

  indexSceneNodes(cutawayNames, highlightNodeName) {
    this.dollhouseTargets = [];
    this.nativeHighlightNodes = [];
    this.highlightMaterials = [];
    this._reflectiveMeshes = [];
    this._emissiveMaterials = [];
    this._lightmapMaterials = [];

    const normalizedCutaway = (cutawayNames || ['B_UpperFloors', 'B_Roof']).map((n) => n.toLowerCase());
    const normalizedHighlight = String(highlightNodeName || 'B_5F_Highlight').toLowerCase();
    const seenMats = new Set();
    const seenEmissive = new Set();
    const seenLightmaps = new Set();

    const visit = (root) => {
      root.traverse((obj) => {
        if (obj.isMesh) {
          const n = `${obj.name || ''} ${obj.parent?.name || ''}`.toLowerCase();
          if (n.includes('floorslab') || n.includes('campus_water') || n.includes('bar_island')) {
            this._reflectiveMeshes.push(obj);
          }
          if (obj.material) {
            const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
            for (const m of mats) {
              if (!m) continue;
              if (!seenEmissive.has(m)) {
                const hasEmissive =
                  (m.emissive && (m.emissive.r + m.emissive.g + m.emissive.b) > 0.12) ||
                  Boolean(m.emissiveMap);
                if (hasEmissive && typeof m.emissiveIntensity === 'number' && m.emissiveIntensity > 0) {
                  seenEmissive.add(m);
                  if (m.userData.__baseEmissiveIntensity === undefined) {
                    m.userData.__baseEmissiveIntensity = m.emissiveIntensity;
                  }
                  this._emissiveMaterials.push(m);
                }
              }
              if (!seenLightmaps.has(m) && m.lightMap) {
                seenLightmaps.add(m);
                if (m.userData.__dayLightMap === undefined) {
                  m.userData.__dayLightMap = m.lightMap;
                }
                if (m.userData.__baseLightMapIntensity === undefined) {
                  m.userData.__baseLightMapIntensity = m.lightMapIntensity ?? 1.0;
                }
                this._lightmapMaterials.push(m);
              }
            }
          }
        }

        if (!obj.name) return;
        const lower = obj.name.toLowerCase();

        const isCutaway = normalizedCutaway.some(
          (target) => lower === target || lower.startsWith(`${target}_`) || lower.startsWith(`${target}.`)
        );
        const alreadyCovered = this.dollhouseTargets.some((existing) => {
          let cur = obj.parent;
          while (cur) {
            if (cur === existing) return true;
            cur = cur.parent;
          }
          return false;
        });
        if (isCutaway && !alreadyCovered && !this.dollhouseTargets.includes(obj)) {
          obj.traverse((child) => {
            if (child.isMesh && child.material) {
              const mats = Array.isArray(child.material) ? child.material : [child.material];
              mats.forEach((m) => {
                if (m.userData.__origOpacity === undefined) {
                  m.userData.__origOpacity = m.opacity;
                  m.userData.__origTransparent = m.transparent;
                }
              });
            }
          });
          this.dollhouseTargets.push(obj);
        }

        const isHighlight =
          lower === normalizedHighlight ||
          lower.startsWith(`${normalizedHighlight}_`) ||
          lower.startsWith(`${normalizedHighlight}.`);
        const highlightCovered = this.nativeHighlightNodes.some((existing) => {
          let cur = obj.parent;
          while (cur) {
            if (cur === existing) return true;
            cur = cur.parent;
          }
          return false;
        });
        if (isHighlight && !highlightCovered && !this.nativeHighlightNodes.includes(obj)) {
          obj.traverse((child) => {
            if (child.isMesh && child.material) {
              const mats = Array.isArray(child.material) ? child.material : [child.material];
              mats.forEach((m) => {
                if (seenMats.has(m)) return;
                seenMats.add(m);
                m.transparent = true;
                m.depthWrite = false;
                if (m.userData.__baseOpacity === undefined) {
                  m.userData.__baseOpacity = m.opacity > 0 ? m.opacity : 0.85;
                }
                if ('emissiveIntensity' in m && m.emissiveIntensity) {
                  m.emissiveIntensity = Math.min(3.2, m.emissiveIntensity * 1.3);
                }
                this.highlightMaterials.push(m);
              });
            }
          });
          this.nativeHighlightNodes.push(obj);
        }
      });
    };

    visit(this.campusGroup);
    visit(this.officeGroup);

    if (this.nativeHighlightNodes.length === 0) {
      this.fallbackHighlightGroup.traverse((child) => {
        if (child.material) {
          this.highlightMaterials.push(child.material);
        }
      });
    } else {
      this.fallbackHighlightGroup.visible = false;
    }

    this.registerCsmMaterials(this.scene);
    this.setDollhouseRoofHidden(this.dollhouseHidden, true);
    this._syncSkyAndNightRig();
  }

  setDollhouseRoofHidden(hidden, immediate = false) {
    this.dollhouseHidden = Boolean(hidden);
    const target = this.dollhouseHidden ? 0 : 1;
    if (immediate) {
      this._dollhouseFade = null;
      this.dollhouseAlpha = target;
      this._applyDollhouseAlpha();
    } else {
      this._dollhouseFade = {
        startAlpha: this.dollhouseAlpha,
        targetAlpha: target,
        startTime: performance.now(),
        durationMs: 360,
      };
    }
  }

  setHighlightFloorVisible(visible) {
    this.highlightTargetOpacity = visible ? 1 : 0;
  }

  setViewLightingMode(mode) {
    this.viewMode = mode;
    this._probeDirty = true;
    this._syncSkyAndNightRig();
    this._applyModeLightingBalance();
    this._applyDollhouseAlpha();
  }

  _applyModeLightingBalance() {
    const preset = LIGHTING_PRESETS[this.lightingMode] || LIGHTING_PRESETS.nordic_day;
    const isWalk = this.viewMode === VIEW_MODES.WALK;
    const isStreet1F = this.viewMode === VIEW_MODES.STREET_1F;
    const isDollhouse = this.viewMode === VIEW_MODES.DOLLHOUSE;
    const lmScale = this.hasBakedLightmap ? 0.68 : 1.0;
    const rtBoost = this.rayTracingEnabled ? 1.12 : 1.0;

    this.hemiLight.intensity = isWalk
      ? preset.hemiIntensity * (this.isNightMode ? 0.56 : 0.72 * lmScale)
      : isStreet1F
        ? preset.hemiIntensity * (this.isNightMode ? 1.02 : 0.96)
        : isDollhouse
          ? preset.hemiIntensity * (this.isNightMode ? 0.68 : 0.86)
          : preset.hemiIntensity * 0.88;

    this.indoorAmbient.color.setHex(this.isNightMode ? 0xffcfa0 : 0xfff4e4);
    this.indoorAmbient.intensity = this.isNightMode
      ? isWalk
        ? 0.16
        : isStreet1F
          ? 0.20
          : 0.20
      : isWalk
        ? 0.14 * lmScale
        : isStreet1F
          ? 0.08
          : isDollhouse
            ? 0.1
            : 0.08;

    this.indoorFollowLight.color.setHex(this.isNightMode ? 0xffd29e : 0xfff0d8);
    this.indoorFollowLight.intensity = isWalk
      ? this.isNightMode
        ? 7.8
        : (3.6 + preset.indoorWarmIntensity * 2.2) * (this.hasBakedLightmap ? 0.55 : 1.0)
      : isStreet1F && this.isNightMode
        ? 7.5
        : 0;

    this._baseSunIntensity = isWalk
      ? preset.sunIntensity * (this.isNightMode ? 0.42 : 0.80) * rtBoost
      : isStreet1F
        ? preset.sunIntensity * 1.06 * rtBoost
        : isDollhouse
          ? preset.sunIntensity * 0.92
          : preset.sunIntensity * 0.98;
    this.sunLight.intensity = this._baseSunIntensity;

    if ('environmentIntensity' in this.scene) {
      const baseEnv = isWalk
        ? preset.envIntensity * (this.isNightMode ? 0.52 : this.hasRealSkyHdri ? 0.82 : 0.72)
        : preset.envIntensity * (this.hasRealSkyHdri ? 0.96 : 0.84);
      this.scene.environmentIntensity = baseEnv * (this.rayTracingEnabled ? 1.18 : 1.0);
    }

    if (this.hasRealSkyHdri && 'backgroundIntensity' in this.scene) {
      this.scene.backgroundIntensity = preset.bgIntensity ?? 1.0;
    }

    // AgX 色調曲線高光寬容度更佳，微幅調升曝光讓北歐原木與霧面灰泥呈現自然清透質感
    this.renderer.toneMappingExposure = isWalk
      ? preset.exposure * (this.isNightMode ? 0.84 : 0.94)
      : isStreet1F
        ? preset.exposure * 0.98
        : isDollhouse
          ? preset.exposure * (this.isNightMode ? 0.88 : 0.95)
          : preset.exposure * 0.96;

    if (!this.csm) {
      if (isWalk || isStreet1F) {
        this._setShadowFrustum(isStreet1F ? 42 : 28);
      } else {
        this._setShadowFrustum(68);
      }
    }
    this._syncCsmLights();
    if (this.n8aoPass) {
      this.n8aoPass.configuration.aoRadius = this.viewMode === VIEW_MODES.CAMPUS ? 2.4 : 1.15;
    }
  }

  _applyDollhouseAlpha() {
    const a = this.dollhouseAlpha;
    const isVisible = a > 0.02;
    const allowUpperShadow = (this.viewMode === VIEW_MODES.CAMPUS || this.viewMode === VIEW_MODES.STREET_1F) && a > 0.75;
    // 在園區鳥瞰或 1F 戶外街景且未掀頂時，B 棟外層玻璃帷幕已完整包覆，隱藏封閉室內的 5F 家具避免白跑 CSM 陰影與 N8AO 深度通道
    if (this.officeGroup) {
      this.officeGroup.visible =
        this.viewMode === VIEW_MODES.WALK ||
        this.viewMode === VIEW_MODES.DOLLHOUSE ||
        a < 0.99;
    }
    for (const group of this.dollhouseTargets) {
      group.visible = isVisible;
      group.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = allowUpperShadow;
          const mats = Array.isArray(child.material) ? child.material : [child.material];
          mats.forEach((m) => {
            const origOpacity = m.userData.__origOpacity ?? 1;
            const origTransparent = m.userData.__origTransparent ?? false;
            if (a >= 0.99) {
              m.opacity = origOpacity;
              m.transparent = origTransparent;
            } else {
              m.transparent = true;
              m.opacity = origOpacity * a;
            }
          });
        }
      });
    }
  }

  applyLighting(presetId) {
    const preset = LIGHTING_PRESETS[presetId] || LIGHTING_PRESETS.nordic_day;
    this.lightingMode = preset.id;
    this.isNightMode = Boolean(preset.isNight);
    this.isStormMode = Boolean(preset.isStorm);
    this._nightFactor = this.isNightMode ? 1.0 : 0.0;
    this._lightningBoost = 0;
    this._baseHorizonHex = preset.skyHorizon;
    if (!this.isNightMode && !this.isStormMode) {
      this._lastDayPreset = preset.id;
    }
    this.customSunActive = false;
    this.sunTimeHour = preset.hour ?? 10.5;

    this.skyUniforms.uTopColor.value.setHex(preset.skyTop);
    this.skyUniforms.uHorizonColor.value.setHex(preset.skyHorizon);
    this.skyUniforms.uBottomColor.value.setHex(preset.skyBottom);
    this.skyUniforms.uNightFactor.value = this._nightFactor;

    this.scene.fog.color.setHex(preset.fogColor);
    this.scene.fog.density = preset.fogDensity * 0.56;

    this.sunLight.color.setHex(preset.sunColor);
    this._sunDirUnit.set(preset.sunPosition[0], preset.sunPosition[1], preset.sunPosition[2]).normalize();
    this._updateSunLightPosition();

    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);

    this._probeDirty = true;
    this._syncSkyAndNightRig();
    this._applyModeLightingBalance();
  }

  setExternalLightningBoost(strength = 0) {
    const clamped = Math.max(0, Math.min(1, Number(strength) || 0));
    if (Math.abs(clamped - this._lightningBoost) < 0.005) return;
    this._lightningBoost = clamped;
    if (this.isStormMode) {
      this.sunLight.intensity = this._baseSunIntensity + clamped * 2.8;
      this._syncCsmLights();
      this.skyUniforms.uHorizonColor.value
        .setHex(this._baseHorizonHex)
        .lerp(new THREE.Color(0xcde4ff), clamped * 0.65);
    }
  }

  getRenderStats() {
    const info = this.renderer?.info;
    return {
      fps: this.currentFps,
      frameTimeMs: this.currentFps > 0 ? Number((1000 / this.currentFps).toFixed(1)) : 16.7,
      triangles: info?.render?.triangles || 0,
      calls: info?.render?.calls || 0,
      textures: info?.memory?.textures || 0,
      geometries: info?.memory?.geometries || 0,
    };
  }

  applyQuality(rawMode) {
    const mode = rawMode === 'ultra' ? '4k_ultra' : rawMode === 'auto' ? 'balanced' : rawMode;
    this.qualityMode = mode;

    const rawDpr = window.devicePixelRatio || 1;
    let maxDpr = 2.0;
    let shadowSize = 2048;
    let appliedDpr = Math.min(rawDpr, maxDpr);

    if (mode === 'performance') {
      maxDpr = this.isMobile ? 1.75 : 2.0;
      shadowSize = this.isMobile ? 512 : 1024;
      appliedDpr = Math.min(rawDpr, maxDpr);
    } else if (mode === '4k_ultra') {
      maxDpr = this.isMobile ? 1.75 : this.isTouch ? 2.0 : 2.5;
      shadowSize = this.isMobile ? 1024 : this.isTouch ? 2048 : 4096;
      if (this.isTouch) {
        // iPhone / iPad 嚴格控管 DPR 與陰影尺寸，確保 Safari／WKWebView 記憶體安全與滿幀流暢
        appliedDpr = Math.min(rawDpr, maxDpr);
      } else {
        // 電腦端 4K 極致模式：於 3840×2160 像素預算內主動啟用最高 2x 超採樣，讓 1080p 螢幕也直上真 4K！
        const w = Math.max(1, this.container.clientWidth || 1440);
        const h = Math.max(1, this.container.clientHeight || 900);
        const budgetDpr = Math.sqrt((3840 * 2160) / Math.max(1, w * h));
        const edgeDpr = Math.min(3840 / w, 2160 / h);
        const desiredDpr = Math.max(rawDpr, 2.0);
        appliedDpr = THREE.MathUtils.clamp(Math.min(desiredDpr, budgetDpr, edgeDpr, maxDpr), Math.min(rawDpr, maxDpr), maxDpr);
      }
    } else {
      maxDpr = this.isMobile ? 2.25 : 2.5;
      shadowSize = this.isTouch ? 1024 : 2048;
      appliedDpr = Math.min(rawDpr, maxDpr);
    }

    if (this.rayTracingEnabled) {
      shadowSize = Math.max(shadowSize, this.isMobile ? 1024 : this.isTouch ? 2048 : 4096);
    }

    this.renderer.setPixelRatio(appliedDpr);
    this._setAllShadowMapSize(shadowSize);

    this._rebuildComposerStack();
    this.resize();
  }

  resize() {
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
    this.composer?.setSize(width, height, false);
    this.csm?.updateFrustums();
  }

  update(dt, elapsed) {
    if (this.contextLost) return;

    this.skyDome.position.copy(this.camera.position);
    if (this.skyUniforms.uNightFactor.value > 0.01) {
      this.skyUniforms.uTime.value = elapsed;
    }
    if (this.viewMode === VIEW_MODES.WALK) {
      this.indoorFollowLight.position.set(
        this.camera.position.x,
        this.floorElevationY + 3.05,
        this.camera.position.z
      );
    } else if (this.viewMode === VIEW_MODES.STREET_1F && this.isNightMode) {
      this.indoorFollowLight.position.set(
        this.camera.position.x,
        this.camera.position.y + 2.4,
        this.camera.position.z
      );
    }

    // 桌面級聯陰影或行動端聚焦陰影即時跟隨相機，光影追蹤開啟時按需刷新局部 CubeCamera 反射探針
    if (this.csm) {
      this.camera.updateMatrixWorld();
      this.csm.update();
    } else if (this.viewMode === VIEW_MODES.WALK || this.viewMode === VIEW_MODES.STREET_1F) {
      this._updateSunLightPosition();
    }
    if (this.rayTracingEnabled) {
      if (this._probeCooldown > 0) this._probeCooldown = Math.max(0, this._probeCooldown - dt);
      if (this._probeDirty || this.camera.position.distanceTo(this._lastProbePos) >= 4.5) {
        this.refreshLocalReflectionProbe(this._probeDirty);
      }
    }

    if (this._dollhouseFade) {
      const t = Math.min(1, (performance.now() - this._dollhouseFade.startTime) / this._dollhouseFade.durationMs);
      this.dollhouseAlpha =
        this._dollhouseFade.startAlpha +
        (this._dollhouseFade.targetAlpha - this._dollhouseFade.startAlpha) * t;
      this._applyDollhouseAlpha();
      if (t >= 1) {
        this._dollhouseFade = null;
      }
    }

    if (Math.abs(this.highlightOpacity - this.highlightTargetOpacity) > 0.005) {
      this.highlightOpacity += (this.highlightTargetOpacity - this.highlightOpacity) * Math.min(1, dt * 4.5);
    }
    const showHighlight = this.highlightOpacity > 0.02;
    const pulse = 0.82 + 0.18 * Math.sin(elapsed * 2.5);

    if (this.nativeHighlightNodes.length > 0) {
      this.nativeHighlightNodes.forEach((node) => {
        node.visible = showHighlight;
      });
    } else {
      this.fallbackHighlightGroup.visible = showHighlight;
    }

    if (showHighlight) {
      for (const mat of this.highlightMaterials) {
        const base = mat.userData.__baseOpacity ?? 0.85;
        mat.opacity = base * this.highlightOpacity * pulse;
      }
    }

    this._fpsFrames += 1;
    const now = performance.now();
    if (now - this._fpsLastTime >= 700) {
      this.currentFps = Math.round((this._fpsFrames * 1000) / (now - this._fpsLastTime));
      this._fpsFrames = 0;
      this._fpsLastTime = now;
      this.onFpsUpdate?.(this.currentFps);
    }
  }

  render() {
    if (this.contextLost) return;
    this.renderer.info.reset();
    if (this.useComposer && this.composer) {
      try {
        this.composer.render();
      } catch (err) {
        console.warn('[Composer] N8AO 合併後製通道發生例外，自動回退原生 AgX 渲染：', err);
        this._rtPipelineFailed = true;
        this._rebuildComposerStack();
        this.renderer.render(this.scene, this.camera);
      }
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  dispose() {
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('webglcontextlost', this._onContextLost);
    canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
    this._resizeObserver?.disconnect();
    this._skyTexture?.dispose();
    this.envRenderTarget?.dispose();
    this._dynamicEnvTarget?.dispose();
    this.cubeRenderTarget?.dispose();
    this.pmremGenerator?.dispose();
    if (this.csm) {
      this.csm.remove();
      this.csm.dispose();
    }
    this.n8aoPass?.dispose?.();
    this.composer?.dispose();
    this.renderer?.dispose();
  }
}
