import * as THREE from 'three';
import {
  AUTO_TOUR_4K_STOPS,
  CHARACTER_STYLES,
  LIGHTING_PRESETS,
  OFFICE_ACTIVITY_MODES,
  VIEW_MODES,
  detectTouchDevice,
} from './engine/constants.js';
import { SceneManager } from './engine/SceneManager.js';
import { ModelLoader } from './engine/ModelLoader.js';
import { CollisionSystem } from './engine/CollisionSystem.js';
import { CameraRig, VIEW_PERSON_MODES } from './engine/CameraRig.js';
import { RoomLabels } from './engine/RoomLabels.js';
import { Minimap } from './engine/Minimap.js';
import { VirtualJoystick } from './engine/VirtualJoystick.js';
import { HudController } from './engine/HudController.js';
import { PeopleSystem } from './engine/PeopleSystem.js';
import { StreetViewSystem, getOutdoorGroundY } from './engine/StreetViewSystem.js';
import { WaterAnimator } from './engine/WaterShader.js';
import { AudioController } from './engine/AudioController.js';
import { CampusDioramaSystem, CAMPUS_LANDMARKS } from './engine/CampusDioramaSystem.js';
import { EMPLOYEE_ROSTER } from './data/employeeRoster.js';
import { AVATAR_EMOTES, PlayerAvatarSystem } from './engine/PlayerAvatarSystem.js';
import { GameAudioSfx } from './engine/GameAudioSfx.js';
import { GAME_STAGES, SHOP_ITEMS, CampusGameSystem } from './engine/CampusGameSystem.js';
import { SwordComboTracker, getPersonUltimate } from './engine/SwordComboUltimate.js';
import { OutdoorParkourSystem } from './engine/OutdoorParkourSystem.js';
import { TeamBattleSystem } from './engine/TeamBattleSystem.js';
import { GtaStyleSystem } from './engine/GtaStyleSystem.js';

function get1FNodeDefaultYaw(node) {
  if (!node) return 0;
  if (node.id === '1f_b_door') return 0.0;
  if (node.id === '1f_clubhouse_711' || node.id === '1f_sculpture' || node.id === '1f_west_arcade') return 0.12;
  if (node.id === '1f_west_100m') return -0.65;
  if (node.id === '1f_boardwalk_s') return 0.62;
  if (node.id === '1f_boardwalk_e') return 1.15;
  if (
    node.id === '1f_south_park' ||
    node.id === '1f_south_west_park' ||
    node.id === '1f_south_plaza_100m' ||
    node.id === '1f_south_edge_100m' ||
    node.id === '1f_south_east_park'
  ) {
    return 0.0;
  }
  if (
    node.id === '1f_north_road_e' ||
    node.id === '1f_north_scooters' ||
    node.id === '1f_north_road_w' ||
    node.id === '1f_north_northpark_100m'
  ) {
    return Math.PI;
  }
  if (node.id === '1f_c_front' || node.id === '1f_innovation_east_bend') return 0.28;
  if (node.id === '1f_parking_bc') return 0.0;
  return Math.atan2(-(0 - node.x), -(0 - node.z));
}

function defaultYieldToPaint() {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => window.setTimeout(resolve, 16));
  });
}

/**
 * 第二階段 3D 總部引擎核心啟動程序（僅於第一階段開場背景動畫 100% 順暢播畢後才動態載入執行！）
 * 每個重度初始化階段之間皆主動讓出繪製幀，確保星芒背景絲滑不卡頓，下方進度條平穩走滿 0% → 100%。
 */
export async function bootstrap3D({
  introAnimator = null,
  setBootProgress = () => {},
  yieldToPaint = defaultYieldToPaint,
  initialProgress = 8,
} = {}) {
  const isTouch = detectTouchDevice();
  const canvasContainer = document.getElementById('canvas-container');
  const roomLabelsLayer = document.getElementById('room-labels-layer');
  const campusLandmarksLayer = document.getElementById('campus-landmarks-layer');
  const peopleBubblesLayer = document.getElementById('people-bubbles-layer');
  const portalsLayer = document.getElementById('portals-layer');
  const minimapCanvas = document.getElementById('minimap-canvas');
  const joystickZone = document.getElementById('joystick-zone');
  const joystickKnob = document.getElementById('joystick-knob');

  const urlParams = new URLSearchParams(window.location.search);
  const initialCharStyle =
    urlParams.get('char') === CHARACTER_STYLES.ACNH
      ? CHARACTER_STYLES.ACNH
      : CHARACTER_STYLES.HEART_ISLAND;
  const initialActivityMode =
    urlParams.get('activity') === OFFICE_ACTIVITY_MODES.WORK_SEATED
      ? OFFICE_ACTIVITY_MODES.WORK_SEATED
      : OFFICE_ACTIVITY_MODES.FREE_ROAM;
  const initialNight = urlParams.get('time') === 'night';
  const isCinemaMode = urlParams.get('cinema') === '1';
  if (isCinemaMode) {
    document.body.classList.add('is-cinema-mode');
  }

  setBootProgress(Math.max(initialProgress, 10), '正在初始化 4K WebGL 光影引擎…');
  await yieldToPaint();

  const sceneManager = new SceneManager(canvasContainer);
  await yieldToPaint();

  setBootProgress(13, '正在準備街景相機、碰撞與互動系統…');
  await yieldToPaint();

  const collisionSystem = new CollisionSystem();
  const cameraRig = new CameraRig(
    sceneManager.camera,
    sceneManager.renderer.domElement,
    sceneManager,
    collisionSystem
  );
  const modelLoader = new ModelLoader();
  const waterAnimator = new WaterAnimator();
  const peopleSystem = new PeopleSystem(
    sceneManager.officeGroup,
    collisionSystem,
    peopleBubblesLayer,
    initialCharStyle,
    initialActivityMode
  );
  const streetView = new StreetViewSystem(sceneManager.streetOverlayGroup, collisionSystem, portalsLayer);
  let campusDiorama = null;
  if (isCinemaMode) {
    sceneManager.streetOverlayGroup.visible = false;
  }
  let audioController = null;

  cameraRig.onResolveOutdoorPoint = (x, z) => streetView.resolveOutdoorPoint(x, z);

  const activatePortal = (portal) => {
    if (!portal || portal.fromMode !== cameraRig.mode) return;
    stopGuidedTour();
    cameraRig.stopAutoTour();
    hud.hidePersonDialog();
    peopleSystem.closeChat();
    hud.setPortalPrompt(null);
    cameraRig.setMode(portal.toMode, {
      immediate: false,
      customSpawn: portal.targetSpawn || null,
    });
  };

  streetView.onPortalClick = (portal) => activatePortal(portal);
  cameraRig.onPortalInteract = () => {
    if (streetView.nearbyPortal) {
      activatePortal(streetView.nearbyPortal);
    }
  };

  let manifest = null;
  let mobileOverlayBlocksJoystick = false;
  let hud = null;
  let gameSfx = null;
  let playerAvatar = null;
  let campusGame = null;
  const _camClipRaycaster = new THREE.Raycaster();
  const _camClipDir = new THREE.Vector3();

  const buildProfileKey = (summary) => {
    if (!summary) return 'guest';
    if (summary.email) return `g_${summary.email.toLowerCase()}`;
    if (summary.empId) return `emp_${summary.empId}`;
    if (summary.isGoogleLinked && summary.displayName) return `hero_${summary.displayName.toLowerCase()}`;
    return 'guest';
  };

  const toHudProfile = (summary) => ({
    isGuest: !summary?.isGoogleLinked,
    email: summary?.email || '',
    pictureUrl: summary?.pictureUrl || '',
    name: summary?.displayName || '園區冒險家',
    englishName: summary?.englishName || '',
    empId: summary?.empId || '',
    role: summary?.badgeTitle || '',
    outfitLabel: summary?.outfitLabel || '',
    style: summary?.style || playerAvatar?.getAvatarStyle() || CHARACTER_STYLES.MINECRAFT,
  });

  const swordCombo = new SwordComboTracker();
  let _ultOrbit = null;

  let startUltimateOrbit = (target, ult) => {
    const ps = cameraRig.getPlayerState();
    const radius = Math.max(1.25, Math.min(2.1, Math.hypot(ps.x - target.x, ps.z - target.z) || 1.55));
    const startAngle = Math.atan2(ps.x - target.x, ps.z - target.z);
    _ultOrbit = {
      target,
      ult,
      cx: target.x,
      cz: target.z,
      radius,
      startAngle,
      elapsed: 0,
      duration: 0.65,
      orbits: ult?.orbits || 1,
    };
  };

  const syncJoystickVisibility = () => {
    if (isCinemaMode) {
      joystick.setVisible(false);
      hud?.el?.actionPad?.classList.add('hidden');
      return;
    }
    const isStreet = cameraRig.isStreetMode();
    const compact = Boolean(isTouch || hud?._isCompactViewport?.());
    const purePad = Boolean(hud?.isPureGamepad);
    const inGame = Boolean(campusGame?.gameMode);
    const showJoy = isStreet && (purePad || compact || inGame) && (!mobileOverlayBlocksJoystick || purePad);
    joystick.setVisible(showJoy);

    const showActionPad =
      isStreet &&
      (purePad || compact || inGame || cameraRig.getViewPersonMode() !== VIEW_PERSON_MODES.FIRST_PERSON) &&
      (!mobileOverlayBlocksJoystick || purePad);
    hud?.el?.actionPad?.classList.toggle('hidden', !showActionPad);
  };

  const stopGuidedTour = () => {
    peopleSystem.stopFollow();
    cameraRig.setFollowProvider(null);
    hud.setFollowTourUI(false);
  };

  const setOfficeActivityMode = (nextMode, showToast = true) => {
    if (nextMode === OFFICE_ACTIVITY_MODES.WORK_SEATED) {
      stopGuidedTour();
      hud.hidePersonDialog();
      peopleSystem.closeChat();
    }
    const res = peopleSystem.setOfficeActivityMode(nextMode);
    const meta = peopleSystem.getAllAgentsMeta();
    minimap.setPeoplePoints(meta);
    hud.updateOfficeActivityUI(res, meta, showToast && res.changed);
    return res;
  };

  const startGuidedTour = (personId = null) => {
    cameraRig.stopAutoTour();
    if (peopleSystem.getOfficeActivityMode() !== OFFICE_ACTIVITY_MODES.FREE_ROAM) {
      setOfficeActivityMode(OFFICE_ACTIVITY_MODES.FREE_ROAM, true);
    }
    if (!peopleSystem.visible) {
      peopleSystem.setVisible(true);
      hud.peopleEnabled = true;
      if (hud.el.chkTogglePeople) hud.el.chkTogglePeople.checked = true;
    }
    const spec = peopleSystem.startFollow(personId);
    if (!spec) return;

    if (cameraRig.mode !== VIEW_MODES.WALK) {
      cameraRig.setMode(VIEW_MODES.WALK, { immediate: false });
    }
    const eyeH = manifest?.meta?.eyeHeight || 1.65;
    cameraRig.setFollowProvider(() => peopleSystem.getFollowCameraPose(eyeH));
    hud.setFollowTourUI(true, `${spec.name}（${spec.englishName}）`);
  };

  const focusEmployee = (empId) => {
    stopGuidedTour();
    cameraRig.stopAutoTour();
    if (!peopleSystem.visible) {
      peopleSystem.setVisible(true);
      hud.peopleEnabled = true;
      if (hud.el.chkTogglePeople) hud.el.chkTogglePeople.checked = true;
    }
    const eyeH = manifest?.meta?.eyeHeight || 1.62;
    const pose = peopleSystem.getFocusCameraPose(empId, eyeH);
    if (!pose) return;

    cameraRig.flyToCustomPose(VIEW_MODES.WALK, pose.pos, pose.yaw, pose.pitch);
    const info = peopleSystem.interactWithAgent(pose.agent, new THREE.Vector3(...pose.pos));
    hud.showPersonDialog(info);
  };

  const toggleAutoTour4K = () => {
    if (cameraRig.autoTour) {
      cameraRig.stopAutoTour();
      return;
    }
    stopGuidedTour();
    hud.hidePersonDialog();
    peopleSystem.closeChat();
    hud.setDrawerOpen(false);

    if (sceneManager.qualityMode !== '4k_ultra') {
      sceneManager.applyQuality('4k_ultra');
      waterAnimator.enabled = true;
      hud.updateQualityUI('4k_ultra', sceneManager.getRenderResolution());
    }
    cameraRig.startAutoTour(AUTO_TOUR_4K_STOPS);
  };

  const roomLabels = new RoomLabels(roomLabelsLayer, (room) => {
    stopGuidedTour();
    cameraRig.flyToRoom(room);
  });

  const minimap = new Minimap(minimapCanvas, (worldX, worldZ, layerMode) => {
    stopGuidedTour();
    cameraRig.stopAutoTour();
    if (layerMode === '1f') {
      const safe1f = streetView.resolveOutdoorPoint(worldX, worldZ);
      cameraRig.teleportTo2DPoint(safe1f.x, safe1f.z, VIEW_MODES.STREET_1F);
    } else {
      cameraRig.teleportTo2DPoint(worldX, worldZ, VIEW_MODES.WALK);
    }
  });

  const joystick = new VirtualJoystick(joystickZone, joystickKnob, (x, y) => {
    cameraRig.setJoystickInput(x, y);
  });

  const setCharacterStyle = (nextStyle) => {
    const valid = Object.values(CHARACTER_STYLES).includes(nextStyle) ? nextStyle : CHARACTER_STYLES.HEART_ISLAND;
    // v10.1：全場景 90 位角色（主角＋5F 69 位同仁＋1F 14 位戶外行人＋7 位園區小夥伴）100% 同步為完全一致的造型風格！
    const res = peopleSystem.setCharacterStyle(valid);
    playerAvatar?.setAvatarStyle(valid);
    campusGame?.setCharacterStyle(valid);
    const activeOutfit = hud.activePersonInfo
      ? (() => {
          const ag = peopleSystem.getAgentById(hud.activePersonInfo.id);
          return ag ? peopleSystem.formatOutfitLabel(ag.spec) : null;
        })()
      : null;
    hud.updateCharacterStyleUI(valid, peopleSystem.getAllAgentsMeta(), activeOutfit);
    if (playerAvatar) {
      hud.updatePlayerProfileUI(toHudProfile(playerAvatar.getProfileSummary()));
    }
    if (valid === CHARACTER_STYLES.MINECRAFT && cameraRig.isStreetMode() && cameraRig.getViewPersonMode() === VIEW_PERSON_MODES.FIRST_PERSON) {
      cameraRig.setViewPersonMode(VIEW_PERSON_MODES.THIRD_PERSON);
    }
    syncJoystickVisibility();
    return { ...res, style: valid };
  };

  const refreshPerfStatsNow = () => {
    if (!hud.perfStatsVisible) return;
    const rs = sceneManager.getRenderStats();
    const totalAnimated =
      (peopleSystem.agents.length || 0) +
      (peopleSystem.outdoorAgents.length || 0) +
      (campusDiorama?.stats?.animatedEntities || 0) +
      (sceneManager.isStormMode ? campusDiorama?.stats?.rainCount || 0 : 0);
    hud.updatePerfStats({
      ...rs,
      animatedEntities: totalAnimated,
      weatherLabel: LIGHTING_PRESETS[sceneManager.lightingMode]?.label || '北歐晴晝',
    });
  };

  const setWeatherLighting = (presetId, showToast = true) => {
    sceneManager.applyLighting(presetId);
    campusDiorama?.setLightingState(sceneManager.lightingMode);
    hud.updateDayNightUI(sceneManager.isNightMode, sceneManager.lightingMode, sceneManager.sunTimeHour, showToast);
    hud.updateRayTracingUI(sceneManager.getRayTracingStatus());
    refreshPerfStatsNow();
    return {
      lightingMode: sceneManager.lightingMode,
      isNight: sceneManager.isNightMode,
      isStorm: sceneManager.isStormMode,
    };
  };

  const setDayNightMode = (mode, showToast = true) => {
    const prevNight = sceneManager.isNightMode;
    const res = sceneManager.setDayNightMode(mode);
    campusDiorama?.setLightingState(res.lightingMode);
    hud.updateDayNightUI(res.isNight, res.lightingMode, res.sunTimeHour, showToast && res.isNight !== prevNight);
    hud.updateRayTracingUI(sceneManager.getRayTracingStatus());
    return res;
  };

  const flyToLandmark = (lm) => {
    if (!lm || !lm.target) return;
    stopGuidedTour();
    cameraRig.stopAutoTour();
    const t = lm.target;
    if (t.roomId && manifest) {
      const rm = manifest.rooms.find((r) => r.id === t.roomId);
      if (rm) {
        cameraRig.flyToRoom(rm);
        return;
      }
    }
    if (t.aerialPreset) {
      cameraRig.setMode(t.mode || VIEW_MODES.CAMPUS, { aerialPreset: t.aerialPreset });
      return;
    }
    if (t.customSpawn) {
      cameraRig.setMode(t.mode || VIEW_MODES.STREET_1F, { immediate: false, customSpawn: t.customSpawn });
      return;
    }
    cameraRig.setMode(t.mode || VIEW_MODES.CAMPUS);
  };

  hud = new HudController(
    {
      onModeSelect: (mode) => {
        cameraRig.stopAutoTour();
        if (mode !== VIEW_MODES.WALK) stopGuidedTour();
        cameraRig.setMode(mode);
      },
      onCharacterStyleChange: (style) => {
        setCharacterStyle(style);
      },
      onOfficeActivityChange: (mode) => {
        setOfficeActivityMode(mode, true);
      },
      onDayNightChange: (mode) => {
        setDayNightMode(mode, true);
      },
      onFocusEmployee: (empId) => {
        focusEmployee(empId);
      },
      onTriggerPeerChat: (agentId) => {
        peopleSystem.triggerPeerInteraction(agentId);
      },
      onSelectStreetNode1F: (node) => {
        if (!node) return;
        stopGuidedTour();
        cameraRig.stopAutoTour();
        const yaw = get1FNodeDefaultYaw(node);
        cameraRig.flyToCustomPose(
          VIEW_MODES.STREET_1F,
          [node.x, getOutdoorGroundY(node.x, node.z) + 1.58, node.z],
          yaw,
          0.08
        );
      },
      onToggleAutoTour4K: () => {
        toggleAutoTour4K();
      },
      onAutoTourNext: () => {
        cameraRig.nextAutoTourStop();
      },
      onAutoTourStop: () => {
        cameraRig.stopAutoTour();
      },
      onToggleRayTracing: (enabled) => {
        sceneManager.setRayTracingEnabled(enabled);
        hud.updateQualityUI(sceneManager.qualityMode, sceneManager.getRenderResolution());
      },
      onToggleMusic: async () => {
        if (!audioController) return false;
        const playing = await audioController.toggle();
        hud.updateMusicUI(audioController.getState(), true);
        return playing;
      },
      onSunTimeChange: (hour) => {
        sceneManager.setSunTimeHour(hour);
        campusDiorama?.setLightingState(sceneManager.lightingMode);
        hud.updateDayNightUI(sceneManager.isNightMode, sceneManager.lightingMode, sceneManager.sunTimeHour, false);
      },
      onAlignNorth: () => {
        cameraRig.alignNorth();
      },
      onZoomIn: () => {
        cameraRig.zoomIn(8);
      },
      onZoomOut: () => {
        cameraRig.zoomOut(8);
      },
      onTogglePeople: (enabled) => {
        peopleSystem.setVisible(enabled);
        if (!enabled) {
          stopGuidedTour();
          hud.hidePersonDialog();
        }
      },
      onToggleGuidedTour: () => {
        if (peopleSystem.followingAgent) {
          stopGuidedTour();
        } else {
          startGuidedTour(null);
        }
      },
      onStopFollowTour: () => {
        stopGuidedTour();
      },
      onFollowPerson: (personId) => {
        startGuidedTour(personId);
      },
      onClosePersonDialog: () => {
        peopleSystem.closeChat();
      },
      onJumpToRoomId: (roomId) => {
        if (!manifest) return;
        const room = manifest.rooms.find((r) => r.id === roomId);
        if (room) {
          stopGuidedTour();
          cameraRig.flyToRoom(room);
        }
      },
      onJumpFromGallery: (item) => {
        if (!manifest || !item) return;
        stopGuidedTour();
        cameraRig.stopAutoTour();
        if (item.targetMode === VIEW_MODES.CAMPUS) {
          const preset =
            manifest.aerialPresets.find((p) => p.id === item.targetPresetId) ||
            manifest.campusPresets[0];
          cameraRig.flyToAerialPreset(preset);
        } else if (item.targetMode === VIEW_MODES.STREET_1F) {
          cameraRig.setMode(VIEW_MODES.STREET_1F);
        } else if (item.targetRoomId) {
          const room = manifest.rooms.find((r) => r.id === item.targetRoomId);
          if (room) cameraRig.flyToRoom(room);
          else cameraRig.setMode(VIEW_MODES.WALK);
        } else {
          cameraRig.setMode(item.targetMode || VIEW_MODES.WALK);
        }
      },
      onToggleLabels: (enabled) => {
        roomLabels.setEnabled(enabled);
      },
      onToggleLandmarks: (enabled) => {
        campusDiorama?.setLandmarksEnabled(enabled);
      },
      onFlyToLandmark: (lm) => {
        flyToLandmark(lm);
      },
      onToggleAutoRotate: () => {
        const next = cameraRig.toggleAutoRotate();
        hud.showActivityToast(
          next ? '🔄 已開啟鳥瞰收藏模型自動環繞展示（滑鼠拖曳可隨時調整角度）' : '⏹️ 已停止自動環繞旋轉',
          'day'
        );
      },
      onToggleCleanRecord: (forceState) => {
        const next = typeof forceState === 'boolean' ? forceState : !hud.isUiHidden;
        hud.setCleanRecordUI(next);
      },
      onTogglePerfStats: () => {
        refreshPerfStatsNow();
      },
      onLightingChange: (presetId, showToast = false) => {
        setWeatherLighting(presetId, Boolean(showToast));
      },
      onQualityChange: (qualityId) => {
        sceneManager.applyQuality(qualityId);
        waterAnimator.enabled = qualityId !== 'performance';
        hud.updateQualityUI(sceneManager.qualityMode, sceneManager.getRenderResolution());
      },
      onMouseSensitivityChange: (mult) => {
        cameraRig.setMouseLookSensitivity(mult, 'ui');
      },
      onAutoPointerLockChange: (enabled) => {
        cameraRig.setAutoPointerLock(enabled);
      },
      onSelectRoom: (room) => {
        stopGuidedTour();
        cameraRig.flyToRoom(room);
      },
      onSelectAerialPreset: (preset) => {
        stopGuidedTour();
        cameraRig.flyToAerialPreset(preset);
      },
      onFlyToLobby: () => {
        if (!manifest) return;
        stopGuidedTour();
        cameraRig.stopAutoTour();
        const lobbyRoom =
          manifest.rooms.find((r) => r.id === manifest.defaultSpawn.roomId) ||
          manifest.rooms[0];
        if (lobbyRoom) {
          cameraRig.flyToRoom(lobbyRoom);
        } else {
          cameraRig.setMode(VIEW_MODES.WALK);
        }
      },
      onExitToOutdoor: () => {
        stopGuidedTour();
        cameraRig.stopAutoTour();
        hud.hidePersonDialog();
        peopleSystem.closeChat();
        cameraRig.setMode(VIEW_MODES.STREET_1F, {
          immediate: false,
          customSpawn: { pos: [0.0, 1.72, 31.5], yaw: 2.68, pitch: 0.04 },
        });
      },
      onActivatePortal: (portal) => {
        activatePortal(portal);
      },
      onMinimapShown: () => {
        requestAnimationFrame(() => minimap.resize());
      },
      onOverlayChange: ({ drawerOpen, minimapOpen, dialogOpen }) => {
        // 手機展開小地圖時不阻擋左下搖桿與右下跳蹲鍵，僅全幅抽屜或彈窗時避讓
        mobileOverlayBlocksJoystick = Boolean(drawerOpen || dialogOpen);
        syncJoystickVisibility();
      },
      onPureGamepadChange: (enabled) => {
        cameraRig.setPureGamepadMode(enabled);
        if (enabled && !cameraRig.isStreetMode()) {
          cameraRig.setMode(VIEW_MODES.WALK);
        }
        if (enabled && cameraRig.getViewPersonMode() === VIEW_PERSON_MODES.FIRST_PERSON) {
          cameraRig.setViewPersonMode(VIEW_PERSON_MODES.THIRD_PERSON);
        }
        syncJoystickVisibility();
        if (enabled) {
          hud.showActivityToast('🕹️ 純搖桿模式：滑鼠不鎖中心，右下跳躍為主鈕、招式道具環繞一圈！', 'day');
        }
      },
      onPlayerJump: () => {
        if (!cameraRig.isStreetMode()) return;
        cameraRig.triggerJump();
      },
      onPlayerCrouch: (nextState) => {
        if (!cameraRig.isStreetMode()) return;
        if (typeof nextState === 'boolean') {
          cameraRig.setCrouch(nextState);
        } else {
          cameraRig.toggleCrouch();
        }
      },
      onPlayerAttack: () => {
        if (!cameraRig.isStreetMode()) return;
        const tap = swordCombo.registerTap();
        playerAvatar?.stopEmote();
        let activeMove = tap.move;
        let ultTarget = null;
        if (tap.isUltimate) {
          const ps = cameraRig.getPlayerState();
          ultTarget = campusGame?.findNearestPerson(ps.x, ps.z, cameraRig.mode, 5.5) || null;
          const ultKey = ultTarget ? (ultTarget.empId || ultTarget.id || ultTarget.name) : (playerAvatar?.profile?.empId || 'player');
          const ult = getPersonUltimate(ultKey, ultTarget?.name || '主角');
          activeMove = {
            ...tap.move,
            name: ult.name,
            color: ult.color,
            orbits: ult.orbits,
          };
          hud.showActivityToast(`🔥 360° 大絕發動！${ultTarget ? `鎖定 ${ultTarget.name}：` : ''}${ult.name}`, 'day');
          if (ultTarget && Number.isFinite(ultTarget.x) && Number.isFinite(ultTarget.z)) {
            const distToTarget = Math.hypot(ultTarget.x - ps.x, ultTarget.z - ps.z);
            if (distToTarget <= 3.0) {
              startUltimateOrbit(ultTarget, ult);
            }
          }
        } else {
          hud.showActivityToast(`${activeMove.icon} ${activeMove.name}（連擊 ×${tap.combo}）`, 'day');
        }
        playerAvatar?.triggerAttackSwing(activeMove);
        if (window.__nordicGtaSystem?.active) {
          window.__nordicGtaSystem.onPlayerPunch(cameraRig, peopleSystem, hud);
        }
        campusGame?.handlePlayerAttack(cameraRig.getPlayerState());
        teamBattle?.handlePlayerSlash(
          cameraRig.getPlayerState(),
          Math.round(28 * (activeMove?.damageMult || 1)),
          campusGame,
          hud
        );
      },
      onPlayerEmote: (emoteId) => {
        if (!playerAvatar) return;
        if (!cameraRig.isStreetMode()) {
          cameraRig.setMode(VIEW_MODES.WALK);
        }
        if (cameraRig.getViewPersonMode() === VIEW_PERSON_MODES.FIRST_PERSON) {
          cameraRig.setViewPersonMode(VIEW_PERSON_MODES.FRONT_SELFIE);
        }
        const currentDance = playerAvatar.getActiveDanceInfo();
        if (currentDance.activeEmote === emoteId) {
          playerAvatar.stopEmote();
          document.querySelectorAll('#emote-wheel-bar [data-emote]').forEach((b) => b.classList.remove('is-active'));
          return;
        }
        playerAvatar.triggerEmote(emoteId);
        document.querySelectorAll('#emote-wheel-bar [data-emote]').forEach((b) => {
          b.classList.toggle('is-active', b.getAttribute('data-emote') === emoteId);
        });
        const meta = AVATAR_EMOTES.find((x) => x.id === emoteId);
        if (meta) {
          hud.showActivityToast(
            meta.isDance
              ? `${meta.fullLabel} 開跳！周圍小夥伴與同事一起跟著韓國節拍伴舞囉！`
              : `✨ 執行動作：${meta.fullLabel}`,
            'music'
          );
        }
      },
      onCycleViewPerson: () => {
        if (!cameraRig.isStreetMode()) {
          cameraRig.setMode(VIEW_MODES.WALK);
        }
        const nextVp = cameraRig.cycleViewPersonMode();
        const labelMap = {
          [VIEW_PERSON_MODES.FIRST_PERSON]: '👁️ 第一人稱實景視角',
          [VIEW_PERSON_MODES.THIRD_PERSON]: '🧱 第三人稱背後全身視角（可看見自己的人物與裝備！）',
          [VIEW_PERSON_MODES.FRONT_SELFIE]: '🤳 正面全身舞台視角（看自己跳韓國舞曲超清楚！）',
        };
        hud.showActivityToast(labelMap[nextVp] || '已切換人物視角', 'day');
      },
      onToggleGameMode: (nextEnabled) => {
        if (!campusGame) return;
        const enabled = typeof nextEnabled === 'boolean' ? nextEnabled : !campusGame.gameMode;
        campusGame.setGameMode(enabled);
        if (enabled) {
          if (!cameraRig.isStreetMode()) {
            cameraRig.setMode(VIEW_MODES.STREET_1F);
          }
          if (cameraRig.getViewPersonMode() === VIEW_PERSON_MODES.FIRST_PERSON) {
            cameraRig.setViewPersonMode(VIEW_PERSON_MODES.THIRD_PERSON);
          }
          hud.openStageModal(campusGame.getStagesState(), campusGame.getWalletState());
        }
        syncJoystickVisibility();
      },
      onOpenStages: () => {
        if (!campusGame) return;
        hud.openStageModal(campusGame.getStagesState(), campusGame.getWalletState());
      },
      onStartStage: (stageId) => {
        if (!campusGame) return;
        if (!campusGame.gameMode) {
          campusGame.setGameMode(true);
        }
        if (cameraRig.getViewPersonMode() === VIEW_PERSON_MODES.FIRST_PERSON) {
          cameraRig.setViewPersonMode(VIEW_PERSON_MODES.THIRD_PERSON);
        }
        playerAvatar?.stopEmote();
        campusGame.startStage(stageId);
        syncJoystickVisibility();
      },
      onAbortStage: () => {
        if (campusGame?.activeMiniGame) {
          campusGame.abortPersonMiniGame();
        } else {
          campusGame?.abortStage();
        }
      },
      onStartPersonMiniGame: (personInfo, gameType) => {
        if (!campusGame || !personInfo) return;
        if (!campusGame.gameMode) {
          campusGame.setGameMode(true);
        }
        if (cameraRig.getViewPersonMode() === VIEW_PERSON_MODES.FIRST_PERSON) {
          cameraRig.setViewPersonMode(VIEW_PERSON_MODES.THIRD_PERSON);
        }
        campusGame.startPersonMiniGame(personInfo, gameType);
        syncJoystickVisibility();
      },
      onOpenNearbyPerson: (personInfo) => {
        if (!personInfo) return;
        if (personInfo.isBuddy) {
          hud.showPersonDialog(personInfo);
          return;
        }
        const ag = peopleSystem.getAgentById(personInfo.id) || peopleSystem.outdoorAgents.find((a) => a.spec.id === personInfo.id);
        if (ag) {
          const info = peopleSystem.interactWithAgent(ag, sceneManager.camera.position);
          hud.showPersonDialog(info);
        } else {
          hud.showPersonDialog(personInfo);
        }
      },
      onRpsChoice: (choice) => {
        campusGame?.submitRpsChoice(choice);
      },
      onDanceBeatTap: () => {
        campusGame?.triggerDanceBeatTap();
      },
      onAbortMiniGame: () => {
        campusGame?.abortPersonMiniGame();
      },
      onOpenShop: () => {
        if (!campusGame) return;
        hud.openShopModal(campusGame.getShopCatalog(), campusGame.getWalletState());
      },
      onShopAction: (itemId, action) => {
        if (!campusGame) return null;
        const ps = cameraRig.getPlayerState();
        const res = campusGame.handleShopAction(itemId, action, ps);
        if (res?.wallet?.equipped) {
          playerAvatar?.setEquippedGear(res.wallet.equipped);
        }
        if (action === 'use' && itemId === 'firework_wand') {
          campusGame.spawnFireworkBurst(ps.x, ps.y + 4.5, ps.z, ps.mode);
        }
        return res;
      },
      onToggleSfx: () => {
        if (!gameSfx) return;
        const muted = gameSfx.toggleMute();
        hud.updateSfxUI(muted);
        hud.showActivityToast(muted ? '🔇 已將遊戲互動音效靜音' : '🔊 已開啟遊戲互動音效與 K-Pop 節拍', 'music');
      },
      onOpenGoogleProfile: () => {
        hud.openGoogleModal(playerAvatar ? toHudProfile(playerAvatar.getProfileSummary()) : null);
      },
      onGoogleProfileChange: (profile) => {
        if (!playerAvatar) return;
        const summary =
          profile && !profile.isGuest
            ? playerAvatar.setGoogleProfile(profile)
            : (() => {
                if (profile?.style) playerAvatar.setAvatarStyle(profile.style);
                return playerAvatar.clearGoogleProfile();
              })();
        peopleSystem.setClaimedPlayerEmpId(summary.empId || null);
        if (profile?.style) {
          setCharacterStyle(profile.style);
        }
        if (cameraRig.isStreetMode() && cameraRig.getViewPersonMode() === VIEW_PERSON_MODES.FIRST_PERSON) {
          cameraRig.setViewPersonMode(VIEW_PERSON_MODES.THIRD_PERSON);
        }
        syncJoystickVisibility();
        hud.showActivityToast(
          summary.isGoogleLinked
            ? `🟢 已取用專屬人物：${summary.displayName}${summary.empId ? `（#${summary.empId}）` : ''}`
            : '🧱 已切換為訪客冒險家',
          'day'
        );
      },
    },
    {
      existingIntroAnimator: introAnimator,
      introAlreadyCompleted: true,
      initialProgress: Math.max(initialProgress, 14),
    }
  );

  audioController = new AudioController('./audio/nordic_flow_music_bgm.mp3?v=61', {
    cinemaMode: isCinemaMode,
    onStateChange: (state) => hud.updateMusicUI(state, false),
  });
  hud.updateMusicUI(audioController.getState(), false);

  // v10.0：初始化零版權合成遊戲音效、Google 連動全身方塊角色與麥塊園區闖關系統
  gameSfx = new GameAudioSfx({
    initialVolume: 0.48,
    onMuteChange: (muted) => hud.updateSfxUI(muted),
  });
  hud.updateSfxUI(gameSfx.isMuted());

  const syncGameStateToSystems = (gState) => {
    if (!gState) return;
    if (gState.multipliers) {
      cameraRig.setMovementMultipliers(gState.multipliers);
    }
    if (gState.wallet?.equipped) {
      playerAvatar?.setEquippedGear(gState.wallet.equipped);
    }
    hud.updateGameHud({
      ...gState,
      visible: Boolean(gState.gameMode || gState.activeStage || (gState.buffs && gState.buffs.length > 0)),
      sfxMuted: gameSfx?.isMuted() ?? false,
      viewPersonMode: cameraRig.getViewPersonMode(),
      isCrouching: cameraRig.isCrouching,
    });
  };

  playerAvatar = new PlayerAvatarSystem(sceneManager.scene, EMPLOYEE_ROSTER, {
    initialStyle: initialCharStyle,
    isTouch,
    onMaterialsChanged: (root) => sceneManager.registerCsmMaterials(root),
    onProfileChange: (summary) => {
      hud.updatePlayerProfileUI(toHudProfile(summary));
      peopleSystem.setClaimedPlayerEmpId(summary.empId || null);
      campusGame?.setProfileKey(buildProfileKey(summary));
    },
    onEmoteChange: (danceInfo) => {
      if (danceInfo?.isDancing && danceInfo.emoteId) {
        gameSfx?.startDanceMusic(danceInfo.emoteId);
      } else {
        gameSfx?.stopDanceMusic();
        if (!danceInfo?.activeEmote) {
          document.querySelectorAll('#emote-wheel-bar [data-emote]').forEach((b) => b.classList.remove('is-active'));
        }
      }
    },
  });

  campusGame = new CampusGameSystem(sceneManager.scene, {
    sfx: gameSfx,
    collisionSystem,
    peopleSystem,
    initialStyle: initialCharStyle,
    getColleaguePositions: (mode) => {
      const list = mode === VIEW_MODES.STREET_1F ? peopleSystem.outdoorAgents : peopleSystem.agents;
      return list
        .filter((a) => !a._claimedHidden)
        .map((a) => ({
          id: a.spec.id,
          empId: a.spec.empId,
          name: a.spec.name,
          englishName: a.spec.englishName,
          role: `${a.spec.deptCode || ''} ${a.spec.deptName || ''} · ${a.spec.title || ''}`.trim(),
          outfitLabel: peopleSystem.formatOutfitLabel(a.spec),
          greeting: a.spec.greeting,
          gender: a.spec.gender,
          isOutdoor: Boolean(a.isOutdoor),
          x: a.group.position.x,
          z: a.group.position.z,
          agent: a,
        }));
    },
    onBonkColleague: (col, nx, nz) => {
      peopleSystem.bonkAgentWithFoamSword(col.id, nx, nz, 1);
    },
    onStartAgentOverride: (info, gameType) => {
      const ps = cameraRig.getPlayerState();
      peopleSystem.startAgentMiniGame(info.id, gameType, { playerX: ps.x, playerZ: ps.z });
    },
    onStopAgentOverride: (info) => {
      peopleSystem.stopAgentMiniGame(info.id);
    },
    onAgentOverrideMove: (info, state) => {
      const ag = peopleSystem.getAgentById(info.id) || peopleSystem.outdoorAgents.find((a) => a.spec.id === info.id);
      if (ag?.group) {
        ag.group.position.set(state.x, state.baseY + (state.yOffset || 0), state.z);
        ag.yaw = state.yaw;
        ag.group.rotation.y = state.yaw;
      }
    },
    onRequestPlayerDance: (emoteId) => {
      if (emoteId) {
        playerAvatar?.triggerEmote(emoteId);
      } else {
        playerAvatar?.stopEmote();
      }
    },
    onStateChange: (gState) => syncGameStateToSystems(gState),
    onToast: (msg) => hud.showActivityToast(msg, 'day'),
    onBouncePlayer: (velY) => cameraRig.applyVerticalBounce(velY),
    onKnockbackPlayer: (vx, vz, vy) => {
      cameraRig.applyKnockbackImpulse(vx, vz, vy);
      playerAvatar?.triggerHitFlash();
    },
    onTeleportPlayer: (spawn) => {
      if (!spawn) return;
      stopGuidedTour();
      cameraRig.stopAutoTour();
      if (spawn.mode && cameraRig.mode !== spawn.mode) {
        cameraRig.setMode(spawn.mode, {
          immediate: true,
          customSpawn: {
            pos: spawn.pos,
            yaw: spawn.yaw ?? 0,
            pitch: spawn.pitch ?? -0.04,
          },
        });
      } else {
        cameraRig.flyToCustomPose(
          spawn.mode || cameraRig.mode,
          spawn.pos,
          spawn.yaw ?? cameraRig.yaw,
          spawn.pitch ?? -0.04
        );
      }
    },
    onMaterialsCreated: (root) => sceneManager.registerCsmMaterials(root),
  });

  campusGame.setProfileKey(buildProfileKey(playerAvatar.getProfileSummary()));
  playerAvatar.setEquippedGear(campusGame.getWalletState().equipped);
  hud.updatePlayerProfileUI(toHudProfile(playerAvatar.getProfileSummary()));
  hud.updateViewPersonUI(cameraRig.getViewPersonMode());
  syncGameStateToSystems(campusGame.getHudState());

  cameraRig.platformHeightResolver = (x, z, mode, currentFootY) =>
    campusGame ? campusGame.resolvePlatformHeight(x, z, mode, currentFootY) : 0;

  cameraRig.cameraClipResolver = (originVec3, targetCamVec3, mode) => {
    const rootTarget = mode === VIEW_MODES.WALK ? sceneManager.officeGroup : sceneManager.campusGroup;
    if (!rootTarget) return null;
    _camClipDir.subVectors(targetCamVec3, originVec3);
    const maxDist = _camClipDir.length();
    if (maxDist < 0.05) return null;
    _camClipDir.divideScalar(maxDist);
    _camClipRaycaster.set(originVec3, _camClipDir);
    _camClipRaycaster.near = 0.08;
    _camClipRaycaster.far = maxDist;
    const hits = _camClipRaycaster.intersectObject(rootTarget, true);
    for (let i = 0; i < hits.length; i += 1) {
      const obj = hits[i].object;
      if (!obj || !obj.visible || obj.userData?.__skipStreetRaycast) continue;
      let cur = obj;
      let skip = false;
      while (cur) {
        if (
          cur === peopleSystem.root ||
          cur === peopleSystem.outdoorRoot ||
          cur === playerAvatar?.root ||
          cur === campusGame?.root
        ) {
          skip = true;
          break;
        }
        cur = cur.parent;
      }
      if (!skip) {
        return { distance: Math.max(0.45, hits[i].distance - 0.22) };
      }
    }
    return null;
  };

  cameraRig.onPlayerJump = () => {
    gameSfx?.playJump();
    playerAvatar?.stopEmote();
  };
  cameraRig.onPlayerCrouchChange = (isCrouching) => {
    gameSfx?.playCrouch();
    hud.setCrouchButtonActive(isCrouching);
  };
  cameraRig.onViewPersonChange = (vpMode) => {
    hud.updateViewPersonUI(vpMode);
    syncJoystickVisibility();
  };

  peopleSystem.onBubblePersonClick = (agent) => {
    if (!agent) return;
    const info = peopleSystem.interactWithAgent(agent, sceneManager.camera.position);
    hud.showPersonDialog(info);
  };
  peopleSystem.onMaterialsRebuilt = () => {
    sceneManager.registerCsmMaterials(sceneManager.scene);
  };

  sceneManager.onFpsUpdate = (fps) => hud.updateFps(fps, sceneManager.getRenderResolution());
  sceneManager.onContextStatusChange = (isLost) => hud.setContextLostUI(isLost);
  sceneManager.onRayTracingStatusChange = (status) => hud.updateRayTracingUI(status);

  campusDiorama = new CampusDioramaSystem(
    sceneManager.scene,
    campusLandmarksLayer,
    (lm) => hud.showLandmarkCard(lm),
    { isMobile: sceneManager.isMobile }
  );

  cameraRig.onAutoRotateChange = (enabled) => {
    hud.updateAutoRotateUI(enabled);
  };

  cameraRig.onModeChange = (mode) => {
    hud.updateModeUI(mode);
    hud.setPortalPrompt(null);
    hud.hideLandmarkCard();
    roomLabels.setMode(mode);
    campusDiorama?.setMode(mode);
    streetView.setMode(mode);
    minimap.setViewMode(mode);
    peopleSystem.setViewOutdoorHidden(mode === VIEW_MODES.STREET_1F || mode === VIEW_MODES.CAMPUS);
    if (mode !== VIEW_MODES.WALK && mode !== VIEW_MODES.STREET_1F) {
      peopleSystem.hoveredAgent = null;
      peopleSystem.closeChat();
    }
    sceneManager.renderer.domElement.classList.remove('is-pointer');
    syncJoystickVisibility();
  };

  cameraRig.onAutoTourUpdate = (state) => {
    hud.updateAutoTourUI(state);
  };

  cameraRig.onPointerLockChange = (locked, reason) => {
    if (locked) {
      streetView.hoverDisc.visible = false;
      streetView.hoveredChevron = null;
      streetView.hoveredPortal = null;
      peopleSystem.hoveredAgent = null;
      hud.setChevronTooltip('');
      sceneManager.renderer.domElement.classList.remove('is-pointer');
    }
    hud.setPointerLockUI(locked, reason);
  };

  cameraRig.onMouseSensitivityChange = (mult, source) => {
    hud.updateMouseSensitivityUI(mult, source === 'keyboard');
  };
  hud.updateMouseSensitivityUI(cameraRig.mouseLookSensitivity, false);

  cameraRig.onManualTakeover = () => {
    peopleSystem.stopFollow();
    hud.setFollowTourUI(false);
  };

  cameraRig.onPointerHover = (clientX, clientY) => {
    const domEl = sceneManager.renderer.domElement;
    let hitAgent = null;
    if (cameraRig.mode === VIEW_MODES.WALK || cameraRig.mode === VIEW_MODES.STREET_1F) {
      const occludeDist = streetView.getSceneOccludeDistance(clientX, clientY, sceneManager.camera, domEl);
      hitAgent = peopleSystem.raycastAtClientPoint(
        clientX,
        clientY,
        sceneManager.camera,
        domEl,
        cameraRig.mode === VIEW_MODES.STREET_1F,
        occludeDist
      );
    }
    peopleSystem.hoveredAgent = hitAgent;

    const hoverRes = streetView.updatePointerHover(
      clientX,
      clientY,
      sceneManager.camera,
      domEl,
      Boolean(hitAgent)
    );

    const clickable = Boolean(hitAgent || hoverRes.portal || hoverRes.chevron || hoverRes.groundPoint);
    domEl.classList.toggle('is-pointer', clickable);
    hud.setChevronTooltip(hoverRes.portal?.label || hoverRes.chevron?.targetNode?.label || '');
  };

  cameraRig.onCanvasTap = (clientX, clientY) => {
    const domEl = sceneManager.renderer.domElement;

    if (cameraRig.mode === VIEW_MODES.WALK || cameraRig.mode === VIEW_MODES.STREET_1F) {
      const occludeDist = streetView.getSceneOccludeDistance(clientX, clientY, sceneManager.camera, domEl);
      const hitAgent = peopleSystem.raycastAtClientPoint(
        clientX,
        clientY,
        sceneManager.camera,
        domEl,
        cameraRig.mode === VIEW_MODES.STREET_1F,
        occludeDist
      );
      if (hitAgent) {
        const info = peopleSystem.interactWithAgent(hitAgent, sceneManager.camera.position);
        hud.showPersonDialog(info, { fromClick: true });
        return;
      }

      const hitBuddy = campusGame?.raycastBuddyAtClientPoint(
        clientX,
        clientY,
        sceneManager.camera,
        domEl,
        cameraRig.mode
      );
      if (hitBuddy) {
        hud.showPersonDialog(hitBuddy, { fromClick: true });
        return;
      }

      const action = streetView.resolveTapAction(clientX, clientY, sceneManager.camera, domEl);
      if (action) {
        if (action.type === 'portal') {
          activatePortal(action.portal);
          return;
        }
        hud.hidePersonDialog();
        peopleSystem.closeChat();
        cameraRig.glideToStreetPoint(action.x, action.z, {
          lookTowardMove: false,
          keepYaw: true,
          waypoints: action.waypoints || null,
        });
      }
    }
  };

  try {
    const loaded = await modelLoader.loadAll(
      sceneManager,
      (pct, msg) => hud.setLoadingProgress(pct, msg),
      waterAnimator
    );
    manifest = loaded.manifest;

    hud.setLoadingProgress(95, '正在配置全公司 69 位實名同仁與 1F 園區行人…');
    await yieldToPaint();
    collisionSystem.updateFromManifest(manifest);
    peopleSystem.configureFromManifest(manifest);
    peopleSystem.setClaimedPlayerEmpId(playerAvatar?.getProfileSummary()?.empId || null);
    // 確保初始風格在主角、83 位同仁／路人與園區小夥伴之間 100% 統一
    const initStyle = playerAvatar?.getAvatarStyle() || initialCharStyle;
    if (peopleSystem.getCharacterStyle() !== initStyle) {
      peopleSystem.setCharacterStyle(initStyle);
    }
    campusGame?.setCharacterStyle(initStyle);
    sceneManager.registerCsmMaterials(sceneManager.scene);
    await yieldToPaint();

    hud.setLoadingProgress(98, '正在建立 3D 防遮擋街景索引與小地圖…');
    await yieldToPaint();
    streetView.configureFromManifest(manifest);
    streetView.setSceneRoots(sceneManager.officeGroup, sceneManager.campusGroup, [
      peopleSystem.root,
      peopleSystem.outdoorRoot,
    ]);
    await yieldToPaint();

    cameraRig.configureFromManifest(manifest);
    roomLabels.configureFromManifest(manifest);
    minimap.configureFromManifest(manifest);
    if (initialNight) {
      sceneManager.setDayNightMode('night');
    }
    campusDiorama?.setLightingState(sceneManager.lightingMode);
    campusDiorama?.setMode(cameraRig.mode);

    // 快捷鍵：H 純淨錄影、I 效能統計、G 純搖桿模式、V 切換 1P/3P/自拍視角、J 揮泡棉劍、1~6 韓國熱舞與動作
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.code === 'KeyH') {
        e.preventDefault();
        hud.setCleanRecordUI(!hud.isUiHidden);
      } else if (e.code === 'KeyI') {
        e.preventDefault();
        hud.setPerfStatsVisible(!hud.perfStatsVisible);
        refreshPerfStatsNow();
      } else if (e.code === 'KeyG') {
        e.preventDefault();
        hud.setPureGamepadMode(!hud.isPureGamepad);
      } else if (e.code === 'KeyJ') {
        if (cameraRig.isStreetMode()) {
          e.preventDefault();
          playerAvatar?.stopEmote();
          playerAvatar?.triggerAttackSwing();
          campusGame?.handlePlayerAttack(cameraRig.getPlayerState());
        }
      } else if (['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].includes(e.code)) {
        if (cameraRig.isStreetMode()) {
          const idx = Number(e.code.replace('Digit', '')) - 1;
          const em = AVATAR_EMOTES[idx];
          if (em) {
            e.preventDefault();
            hud.cb.onPlayerEmote?.(em.id);
          }
        }
      }
    });
    hud.configureFromManifest(manifest, loaded.usedFallback, peopleSystem.getAllAgentsMeta());
    hud.updateCharacterStyleUI(peopleSystem.getCharacterStyle());
    hud.updateOfficeActivityUI(peopleSystem.getOfficeActivitySummary(), null, false);
    hud.updateDayNightUI(sceneManager.isNightMode, sceneManager.lightingMode, sceneManager.sunTimeHour, false);
    hud.updateRayTracingUI(sceneManager.getRayTracingStatus());
    hud.updateQualityUI(sceneManager.qualityMode, sceneManager.getRenderResolution());
    cameraRig.setViewPersonMode(VIEW_PERSON_MODES.THIRD_PERSON);
    cameraRig.onAttackKey = () => hud.cb.onPlayerAttack?.();
    // v10.7 模擬傳說對決布局：預設啟動純搖桿模式，畫面只留左側 360° 搖桿與右側環狀招式
    hud.setPureGamepadMode(true);
    syncJoystickVisibility();

    window.__NORDIC_3D__ = {
      sceneManager,
      cameraRig,
      peopleSystem,
      streetView,
      campusDiorama,
      minimap,
      hud,
      joystick,
      playerAvatar,
      gameSfx,
      campusGame,
      focusEmployee,
      toggleAutoTour4K,
      setCharacterStyle,
      setOfficeActivityMode,
      setDayNightMode,
      setWeatherLighting,
      setPureGamepadMode: (enabled) => hud.setPureGamepadMode(enabled),
      setViewPersonMode: (mode) => cameraRig.setViewPersonMode(mode),
      setGameMode: (enabled) => {
        campusGame.setGameMode(enabled);
        syncJoystickVisibility();
      },
      startGameStage: (stageId) => hud.cb.onStartStage?.(stageId),
      triggerPlayerEmote: (emoteId) => hud.cb.onPlayerEmote?.(emoteId),
      triggerPlayerAttack: () => hud.cb.onPlayerAttack?.(),
      getPersonUltimate: (personKey, fallbackName) => getPersonUltimate(personKey, fallbackName),
      setGoogleProfile: (profile) => hud.cb.onGoogleProfileChange?.(profile),
      toggleAutoRotate: () => cameraRig.toggleAutoRotate(),
      toggleCleanRecordUI: (force) => hud.setCleanRecordUI(typeof force === 'boolean' ? force : !hud.isUiHidden),
      togglePerfStats: (force) => {
        hud.setPerfStatsVisible(typeof force === 'boolean' ? force : !hud.perfStatsVisible);
        refreshPerfStatsNow();
      },
      selectLandmark: (id) => {
        const lm = CAMPUS_LANDMARKS.find((x) => x.id === id);
        if (lm) hud.showLandmarkCard(lm);
        return lm || null;
      },
      replayIntro: (ms = 0) => hud.replayIntro(ms),
      getStats: () => ({
        peopleCount: peopleSystem.agents.length,
        outdoorPeopleCount: peopleSystem.outdoorAgents.length,
        characterStyle: peopleSystem.getCharacterStyle(),
        officeActivity: peopleSystem.getOfficeActivitySummary(),
        dayNightMode: sceneManager.getDayNightMode(),
        lightingMode: sceneManager.lightingMode,
        isStormMode: sceneManager.isStormMode,
        autoRotate: cameraRig.autoRotateEnabled,
        isUiHidden: Boolean(hud.isUiHidden),
        perfStatsVisible: Boolean(hud.perfStatsVisible),
        dioramaStats: campusDiorama?.stats || null,
        mode: cameraRig.mode,
        isMouseLookLocked: cameraRig.isMouseLookLocked(),
        fov: Number(sceneManager.camera.fov.toFixed(1)),
        pos: [
          Number(sceneManager.camera.position.x.toFixed(2)),
          Number(sceneManager.camera.position.y.toFixed(2)),
          Number(sceneManager.camera.position.z.toFixed(2)),
        ],
        compassDeg: Math.round(cameraRig.getCompassBearingDeg()),
        rayTracing: sceneManager.getRayTracingStatus(),
        quality: sceneManager.qualityMode,
        renderRes: sceneManager.getRenderResolution(),
        activeBubbles: peopleSystem._proxBubbles.size,
        isMobile: sceneManager.isMobile,
        mobileAssetMode: Boolean(loaded.mobileAssetMode),
        useComposer: Boolean(sceneManager.useComposer),
        webglMemory: {
          textures: sceneManager.renderer.info.memory.textures,
          geometries: sceneManager.renderer.info.memory.geometries,
        },
      }),
    };

    // v11.4 僅點擊「⚔️ 揮劍」按鈕或按 Enter 才揮劍；點畫面地板恢復正常移動，不誤觸揮劍也不亂瞬移

    const outdoorParkour = new OutdoorParkourSystem(sceneManager.scene, 0);
    // 串聯戶外爬梯／高台／走單槓／階梯到 CameraRig.platformHeightResolver，徹底消除爬梯瞬移與重力打架
    const prevPlatformResolver = cameraRig.platformHeightResolver;
    cameraRig.platformHeightResolver = (x, z, mode, currentFootY) => {
      const baseH = typeof prevPlatformResolver === 'function' ? prevPlatformResolver(x, z, mode, currentFootY) : 0;
      if (mode !== VIEW_MODES.STREET_1F) return baseH;
      const parkourH = outdoorParkour.getPlatformExtraY(x, z, currentFootY, getOutdoorGroundY(x, z));
      return Math.max(baseH || 0, parkourH || 0);
    };
    const teamBattle = new TeamBattleSystem(sceneManager.scene);
    const gtaSystem = new GtaStyleSystem(sceneManager.scene);
    window.__nordicGtaSystem = gtaSystem;
    const btnPeace = document.getElementById('btn-mode-peace');
    const btnBrawl = document.getElementById('btn-mode-brawl');
    const btnRW = document.getElementById('btn-mode-redwhite');
    const btnGta = document.getElementById('btn-mode-gta');
    const btnQuickFloor = document.getElementById('btn-quick-floor');
    const alivePill = document.getElementById('battle-alive-pill');
    const gtaWantedPill = document.getElementById('gta-wanted-pill');
    const gtaActionBar = document.getElementById('gta-action-bar');
    const btnGtaCar = document.getElementById('btn-gta-car');
    const btnGtaNitro = document.getElementById('btn-gta-nitro');
    const btnGtaClearStars = document.getElementById('btn-gta-clear-stars');

    gtaSystem._onUiSync = (st) => {
      if (gtaWantedPill) {
        gtaWantedPill.classList.toggle('hidden', !st.active);
        const filled = '⭐'.repeat(st.wantedStars);
        const empty = '☆'.repeat(5 - st.wantedStars);
        gtaWantedPill.textContent = `🚨 通緝 ${filled}${empty}`;
      }
      if (gtaActionBar) {
        gtaActionBar.classList.toggle('hidden', !st.active);
      }
      if (btnGtaCar) {
        btnGtaCar.classList.toggle('is-driving', st.driving);
        if (st.driving) {
          btnGtaCar.textContent = '🚪 跳車下車 (F)';
        } else if (st.nearbyCarLabel) {
          btnGtaCar.textContent = `${st.nearbyCarLabel} (F)`;
        } else {
          btnGtaCar.textContent = '🚗 走近汽車搶車 (F)';
        }
      }
      btnGtaNitro?.classList.toggle('hidden', !st.driving);
      btnGtaClearStars?.classList.toggle('hidden', st.wantedStars <= 0);
    };

    teamBattle._onAliveCountChange = (summary) => {
      if (!alivePill) return;
      if (summary.mode === 'peace') {
        alivePill.classList.add('hidden');
        return;
      }
      alivePill.classList.remove('hidden');
      if (summary.mode === 'redwhite') {
        alivePill.textContent = `🏢 剩餘 🔴${summary.red} vs ⚪${summary.white}（共 ${summary.total} 人）`;
      } else {
        alivePill.textContent = `🏢 辦公室剩餘 ${summary.total} 人`;
      }
    };
    const syncBattleBtns = () => {
      btnPeace?.classList.toggle('is-active', !gtaSystem.active && teamBattle.mode === 'peace');
      btnBrawl?.classList.toggle('is-active', !gtaSystem.active && teamBattle.mode === 'brawl');
      btnRW?.classList.toggle('is-active', !gtaSystem.active && teamBattle.mode === 'redwhite');
      btnGta?.classList.toggle('is-active', gtaSystem.active);
    };
    btnPeace?.addEventListener('click', () => {
      gtaSystem.setActive(false, cameraRig, playerAvatar, hud);
      teamBattle.setMode('peace', peopleSystem, playerAvatar, hud, cameraRig.getPlayerState(), campusGame);
      syncBattleBtns();
    });
    btnBrawl?.addEventListener('click', () => {
      gtaSystem.setActive(false, cameraRig, playerAvatar, hud);
      teamBattle.setMode('brawl', peopleSystem, playerAvatar, hud, cameraRig.getPlayerState(), campusGame);
      syncBattleBtns();
    });
    btnRW?.addEventListener('click', () => {
      gtaSystem.setActive(false, cameraRig, playerAvatar, hud);
      teamBattle.setMode('redwhite', peopleSystem, playerAvatar, hud, cameraRig.getPlayerState(), campusGame);
      syncBattleBtns();
    });
    btnGta?.addEventListener('click', () => {
      teamBattle.setMode('peace', peopleSystem, playerAvatar, hud, cameraRig.getPlayerState(), campusGame);
      gtaSystem.setActive(!gtaSystem.active, cameraRig, playerAvatar, hud);
      syncBattleBtns();
    });
    btnGtaCar?.addEventListener('click', () => {
      gtaSystem.toggleCar(cameraRig, playerAvatar, hud);
    });
    btnGtaNitro?.addEventListener('click', () => {
      gtaSystem.triggerNitro(hud);
    });
    btnGtaClearStars?.addEventListener('click', () => {
      gtaSystem.clearWanted(hud);
    });
    const syncQuickFloorBtn = () => {
      if (!btnQuickFloor) return;
      const is1F = cameraRig.mode === VIEW_MODES.STREET_1F;
      btnQuickFloor.textContent = is1F ? '🏢 回辦公室' : '🌳 去戶外玩';
    };
    btnQuickFloor?.addEventListener('click', () => {
      if (cameraRig.mode === VIEW_MODES.STREET_1F) {
        if (gtaSystem.drivingCar) gtaSystem.exitCar(cameraRig, playerAvatar, hud, true);
        cameraRig.setMode(VIEW_MODES.WALK, { immediate: true });
        hud.showActivityToast('🏢 已回到 5F 北歐示範辦公室！', 'day');
      } else {
        cameraRig.setMode(VIEW_MODES.STREET_1F, {
          immediate: true,
          customSpawn: { pos: [0.0, getOutdoorGroundY(0, 35.0) + 1.58, 35.0], yaw: Math.PI, pitch: 0.04 },
        });
        hud.showActivityToast('🌳 已來到 1F 戶外遊樂園！', 'day');
      }
      syncQuickFloorBtn();
    });
    syncQuickFloorBtn();
    window.addEventListener('keydown', (ev) => {
      if (ev.code === 'KeyF' && gtaSystem.active) {
        const tag = document.activeElement?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        gtaSystem.toggleCar(cameraRig, playerAvatar, hud);
      }
    });
    // 1F 戶外體能區＋5F 大亂鬥／紅白對決＋俠盜獵車手即時更新迴圈
    let _parkourLastTs = 0;
    const syncOutdoorParkour = () => {
      const now = performance.now();
      const dt = _parkourLastTs > 0 ? Math.min(0.05, (now - _parkourLastTs) / 1000) : 0.016;
      _parkourLastTs = now;

      const is1F = cameraRig.mode === VIEW_MODES.STREET_1F;
      if (btnQuickFloor) {
        const wantText = is1F ? '🏢 回辦公室' : '🌳 去戶外玩';
        if (btnQuickFloor.textContent !== wantText) btnQuickFloor.textContent = wantText;
      }
      outdoorParkour.group.visible = is1F;
      if (is1F && !cameraRig.transition && !gtaSystem.drivingCar) {
        const ps = cameraRig.getPlayerState();
        const baseY = getOutdoorGroundY(ps.x, ps.z);
        outdoorParkour.updateAndInteract(cameraRig, hud, dt, baseY);
      }

      teamBattle.update(dt, cameraRig, peopleSystem, campusGame, hud);
      gtaSystem.update(dt, cameraRig, peopleSystem, playerAvatar, hud);
      requestAnimationFrame(syncOutdoorParkour);
    };
    requestAnimationFrame(syncOutdoorParkour);

    // 繞目標 360° 衝刺大絕更新迴圈（僅在大絕施放期間運行，平時零 CPU/GPU 開銷不拖慢 FPS）
    let _ultRafId = 0;
    let _lastUltTick = 0;
    const tickUltimateOrbit = () => {
      if (!_ultOrbit) {
        _ultRafId = 0;
        return;
      }
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - _lastUltTick) / 1000));
      _lastUltTick = now;
      _ultOrbit.elapsed += dt;
      const p = Math.min(1, _ultOrbit.elapsed / _ultOrbit.duration);
      const angle = _ultOrbit.startAngle + p * Math.PI * 2 * _ultOrbit.orbits;
      const nx = _ultOrbit.cx + Math.sin(angle) * _ultOrbit.radius;
      const nz = _ultOrbit.cz + Math.cos(angle) * _ultOrbit.radius;
      const curX = cameraRig.playerX;
      const curZ = cameraRig.playerZ;
      let stepX = nx - curX;
      let stepZ = nz - curZ;
      // 單幀最大位移上限 0.25m，徹底杜絕大絕瞬間瞬移
      const stepLen = Math.hypot(stepX, stepZ);
      if (stepLen > 0.25) {
        stepX = (stepX / stepLen) * 0.25;
        stepZ = (stepZ / stepLen) * 0.25;
      }
      if (cameraRig.mode === VIEW_MODES.WALK && cameraRig.collision?.resolveMovement) {
        const safe = cameraRig.collision.resolveMovement(curX, curZ, stepX, stepZ, 0.28);
        cameraRig.playerX = safe.x;
        cameraRig.playerZ = safe.z;
      } else {
        cameraRig.playerX = curX + stepX;
        cameraRig.playerZ = curZ + stepZ;
      }
      cameraRig.characterFacingYaw = Math.atan2(_ultOrbit.cx - cameraRig.playerX, _ultOrbit.cz - cameraRig.playerZ);
      if (p >= 1) {
        _ultOrbit = null;
        _ultRafId = 0;
        return;
      }
      _ultRafId = requestAnimationFrame(tickUltimateOrbit);
    };
    const _origStartUlt = startUltimateOrbit;
    startUltimateOrbit = (target, ult) => {
      _origStartUlt(target, ult);
      if (!_ultRafId) {
        _lastUltTick = performance.now();
        _ultRafId = requestAnimationFrame(tickUltimateOrbit);
      }
    };

    window.addEventListener('resize', () => {
      minimap.resize();
      hud.syncResponsiveLayout();
      hud.updateQualityUI(sceneManager.qualityMode, sceneManager.getRenderResolution());
    });

    if (window.__NORDIC_BOOT__) {
      window.__NORDIC_BOOT__.stage = 'ready';
      window.__NORDIC_BOOT__.readyAtMs = Math.round(performance.now());
    }
    hud.hideLoading();
    audioController?.initAfterReady();
  } catch (err) {
    console.error('[3D 引擎初始化異常]', err);
    hud.setLoadingProgress(100, '載入時遇到異常，請重新整理頁面重試');
  }

  const clock = new THREE.Clock();
  let uiFrameTick = 0;
  let cinemaManualMode = false;
  let cinemaElapsed = 0;

  function stepFrame(dt, elapsed, skipUi = false) {
    const isIndoor5F = cameraRig.mode === VIEW_MODES.WALK;
    const isOutdoor1F = cameraRig.mode === VIEW_MODES.STREET_1F;

    peopleSystem.update(dt, elapsed, {
      isIndoor5F,
      isOutdoor1F,
      cameraPos: sceneManager.camera.position,
      cameraForward: cameraRig.getForwardVector(),
    });
    waterAnimator.update(elapsed);
    campusDiorama?.update(dt, elapsed, sceneManager.camera);
    if (campusDiorama) {
      sceneManager.setExternalLightningBoost(campusDiorama.getLightningFlashStrength());
    }
    if (!cinemaManualMode) {
      cameraRig.update(dt);
    }
    const playerState = cameraRig.getPlayerState();
    if (!isCinemaMode) {
      playerAvatar?.update(dt, elapsed, playerState);
      const danceInfo = playerAvatar ? playerAvatar.getActiveDanceInfo() : { isDancing: false };
      campusGame?.update(dt, elapsed, playerState, danceInfo);

      // v10.1：全體同仁與戶外路人同步完整 K-Pop 韓國舞曲骨架編舞（江南騎馬舞 / APT. / 偶像舞）
      peopleSystem.setGlobalDanceSync({
        active: Boolean(danceInfo.isDancing && (isIndoor5F || isOutdoor1F)),
        emoteId: danceInfo.emoteId,
        beatPhase: danceInfo.beatPhase,
        x: playerState.x,
        z: playerState.z,
        isOutdoor: isOutdoor1F,
        radius: 7.5,
      });
    }
    if (!isCinemaMode && !cinemaManualMode) {
      streetView.updateChevrons(sceneManager.camera, elapsed);
    }
    sceneManager.update(dt, elapsed);
    sceneManager.render();

    if (skipUi || isCinemaMode) return;

    const vw = canvasContainer.clientWidth;
    const vh = canvasContainer.clientHeight;
    const suppressScenePins = Boolean(
      cameraRig.getViewPersonMode() === VIEW_PERSON_MODES.SELFIE ||
        playerAvatar?.getActiveDanceInfo()?.isDancing ||
        campusGame?.activeStage
    );
    if (campusLandmarksLayer) {
      campusLandmarksLayer.style.visibility = suppressScenePins ? 'hidden' : '';
    }
    if (portalsLayer) {
      portalsLayer.style.visibility = suppressScenePins ? 'hidden' : '';
    }
    roomLabels.update(sceneManager.camera, vw, vh);
    if (!suppressScenePins) {
      campusDiorama?.renderLandmarks(sceneManager.camera, vw, vh);
      streetView.renderPortalBadges(sceneManager.camera, vw, vh);
    }
    peopleSystem.renderBubbles(sceneManager.camera, vw, vh, isIndoor5F || isOutdoor1F);

    uiFrameTick += 1;
    if (uiFrameTick % 8 === 0 && hud.perfStatsVisible) {
      refreshPerfStatsNow();
    }
    if (uiFrameTick % 2 === 0 && manifest) {
      const pose = cameraRig.getPlayerPose2D();
      if (uiFrameTick % 6 === 0) {
        if (isIndoor5F) {
          minimap.setPeoplePoints(peopleSystem.getAllAgentsMeta());
        } else {
          minimap.setOutdoorPeoplePoints(peopleSystem.getOutdoorAgentsMeta());
        }
      }
      minimap.render(pose);
      hud.updateCompass(pose.compassDeg);
      hud.setPortalPrompt(streetView.nearbyPortal);
      if (uiFrameTick % 4 === 0 && (isIndoor5F || isOutdoor1F) && !campusGame?.activeMiniGame) {
        const nearP = campusGame?.findNearestPerson(pose.x, pose.z, pose.mode, 2.6) || null;
        // v10.8 點人才出現互動視窗與遊戲選項，平常靠近不自動彈出干擾畫面
        hud.setNearbyPersonPrompt(null);
      } else if (!isIndoor5F && !isOutdoor1F) {
        hud.setNearbyPersonPrompt(null);
      }
      const nearest1F =
        pose.mode === VIEW_MODES.STREET_1F
          ? streetView.getNearestNodeLabel(pose.x, pose.z, VIEW_MODES.STREET_1F)
          : '';
      hud.updateCurrentLocation(pose.x, pose.z, nearest1F);
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    if (document.hidden || cinemaManualMode) return;

    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    stepFrame(dt, elapsed, false);
  }

  if (window.__NORDIC_3D__) {
    window.__NORDIC_3D__.audioController = audioController;
    window.__NORDIC_3D__.cinemaSetManual = (enabled) => {
      cinemaManualMode = Boolean(enabled);
      if (cinemaManualMode) {
        sceneManager.streetOverlayGroup.visible = false;
        cameraRig.transition = null;
        cameraRig.orbit.enabled = false;
      }
    };
    window.__NORDIC_3D__.cinemaSetPose = ({ mode = null, pos = null, lookAt = null, yaw = null, pitch = null, fov = null } = {}) => {
      if (mode && cameraRig.mode !== mode) {
        cameraRig.setMode(mode, { immediate: true });
      }
      cameraRig.transition = null;
      cameraRig.orbit.enabled = false;
      sceneManager.streetOverlayGroup.visible = false;
      if (Array.isArray(pos) && pos.length === 3) {
        sceneManager.camera.position.set(pos[0], pos[1], pos[2]);
      }
      if (Number.isFinite(fov)) {
        sceneManager.camera.fov = fov;
        sceneManager.camera.updateProjectionMatrix();
      }
      if (Array.isArray(lookAt) && lookAt.length === 3) {
        sceneManager.camera.up.set(0, 1, 0);
        sceneManager.camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);
      } else if (Number.isFinite(yaw) && Number.isFinite(pitch)) {
        cameraRig.yaw = yaw;
        cameraRig.pitch = pitch;
        sceneManager.camera.rotation.set(pitch, yaw, 0, 'YXZ');
      }
      sceneManager.camera.updateMatrixWorld(true);
    };
    window.__NORDIC_3D__.cinemaStep = (dt = 1 / 30) => {
      cinemaElapsed += dt;
      stepFrame(dt, cinemaElapsed, true);
    };
    const origGetStats = window.__NORDIC_3D__.getStats;
    window.__NORDIC_3D__.getStats = () => ({
      ...origGetStats(),
      audio: audioController ? audioController.getState() : null,
    });
  }

  animate();
}
