// 專業攝影師角色、6 大構圖方案、8 組模特兒擺姿骨架模版、大師底片色調與內建實景光影模擬場景設定

export const COMPOSITION_SCHEMES = [
  {
    id: 'thirds_portrait',
    persona: 'Romy · 人像氛圍師',
    roleTag: 'Romy · 機位高度與人像引導',
    name: '三分法人像站位',
    aspect: '3:4',
    targetPitch: 4.0,
    targetRoll: 0.0,
    recZoom: 2.0,
    recAperture: 1.8,
    defaultPoseId: 'lean_rail',
    anchor: { x: 0.36, y: 0.38 },
    poseTip: '請麻豆身體微側 30° 靠向支撐物，雙手自然輕握於腰前，眼神迎向受光側',
    desc: '經典三分線交點＋半身/七分身人像輪廓框，手機微蹲仰拍 4° 搭配 f/1.8 拍出修長立體比例。'
  },
  {
    id: 'backlight_glow',
    persona: 'Romy · 人像氛圍師',
    roleTag: 'Romy · 逆光髮絲光引導',
    name: '側逆光氛圍特寫',
    aspect: '3:4',
    targetPitch: 1.5,
    targetRoll: 0.0,
    recZoom: 2.0,
    recAperture: 1.4,
    defaultPoseId: 'closeup_hand',
    anchor: { x: 0.62, y: 0.36 },
    poseTip: '讓陽光從人物後方 45° 勾勒髮絲金邊，下巴微收，點擊臉部鎖定點測光',
    desc: '專攻午後斜射光與木柵欄光影，f/1.4 大光圈散景加上壓低高光保留髮絲輪廓。'
  },
  {
    id: 'fullbody_legs',
    persona: 'Romy · 人像氛圍師',
    roleTag: 'Romy · 全身顯高長腿引導',
    name: '全身交叉步顯高',
    aspect: '3:4',
    targetPitch: 6.5,
    targetRoll: 0.0,
    recZoom: 1.5,
    recAperture: 2.2,
    defaultPoseId: 'cross_legs',
    anchor: { x: 0.50, y: 0.32 },
    poseTip: '腳底貼近畫面下緣留白一指寬，一腳往鏡頭前交叉延伸，頭頂留白 30%',
    desc: '手機蹲低至腰腹高度微仰 +6.5°，腳尖貼底線構圖，不用修圖就拍出自然大長腿。'
  },
  {
    id: 'street_perspective',
    persona: 'Nick · 街拍建築師',
    roleTag: 'Nick · 透視延伸與垂直校正',
    name: '透視延伸線街景',
    aspect: '3:4',
    targetPitch: 0.0,
    targetRoll: 0.0,
    recZoom: 1.0,
    recAperture: 5.6,
    defaultPoseId: 'street_walk',
    anchor: { x: 0.5, y: 0.46 },
    poseTip: '將走廊、欄杆或街道線條對準斜向引導線，手機保持 0° 垂直避免建築歪斜',
    desc: '放射狀消失點透視線＋f/5.6 中等光圈確保人物與深邃街景同步清晰。'
  },
  {
    id: 'golden_spiral',
    persona: 'Leo · 底片光影師',
    roleTag: 'Leo · 斐波那契黃金螺旋',
    name: '黃金螺旋焦點',
    aspect: '3:4',
    targetPitch: 2.0,
    targetRoll: 0.0,
    recZoom: 1.5,
    recAperture: 2.8,
    defaultPoseId: 'seated_diag',
    anchor: { x: 0.62, y: 0.58 },
    poseTip: '把畫面中最有故事感的主角或光斑放在螺旋收斂圓心，周圍保留呼吸留白',
    desc: '人文街拍與咖啡館坐姿首選，利用斐波那契螺旋自然引導觀看者視線匯聚。'
  },
  {
    id: 'cinema_symmetry',
    persona: 'Leo · 底片光影師',
    roleTag: 'Leo · 電影感中心對稱',
    name: '電影中心對稱',
    aspect: '16:9',
    targetPitch: 0.0,
    targetRoll: 0.0,
    recZoom: 1.5,
    recAperture: 4.0,
    defaultPoseId: 'duo_pyramid',
    anchor: { x: 0.5, y: 0.5 },
    poseTip: '主角或雙人置於正中央十字軸，確保左右門框或背景幾何完全水平對稱',
    desc: '16:9 寬銀幕遮幅＋十字中軸線，拍出電影劇照般的莊重儀式感與空間深度。'
  },
  {
    id: 'food_45deg',
    persona: 'Mia · 美食靜物師',
    roleTag: 'Mia · 餐桌立體俯拍引導',
    name: '45° 美食三角構圖',
    aspect: '4:5',
    targetPitch: -32.0,
    targetRoll: 0.0,
    recZoom: 2.0,
    recAperture: 2.4,
    defaultPoseId: 'food_trio',
    anchor: { x: 0.48, y: 0.52 },
    poseTip: '主菜放前中圓框、飲品或餐具放右上對角框，盡量靠窗借用側逆自然光',
    desc: '使用 2x 焦段退後半步俯拍 32°，徹底消除廣角餐盤變形與手機陰影遮擋。'
  }
];

/**
 * 8 組攝影師實戰擺姿 AR 骨架模版（相對錨點 anchor 的正規化關節點與連線，讓被攝者直接對位站好）
 */
export const POSE_TEMPLATES = [
  {
    id: 'none',
    name: '純構圖線',
    tip: '僅顯示幾何構圖輔助線與黃金焦點圓環'
  },
  {
    id: 'lean_rail',
    name: '側靠回眸',
    tip: '身體側轉 30° 輕靠欄杆，雙手自然交疊於腰前，臉朝受光側微收下巴',
    // 每個關節相對於 anchor(x,y) 的偏移 [dx, dy]（以畫面寬高比例為單位）
    head: [0, -0.09, 0.055],
    joints: [
      [[-0.08, 0.0], [0.07, 0.01]],          // 雙肩微斜
      [[-0.08, 0.0], [-0.11, 0.14], [-0.02, 0.21]], // 左手自然垂握腰前
      [[0.07, 0.01], [0.09, 0.14], [-0.01, 0.21]],  // 右手交疊腰前
      [[0.0, 0.01], [-0.01, 0.22]],          // 脊椎微曲線
      [[-0.06, 0.22], [0.06, 0.22]],         // 骨盆
      [[-0.05, 0.22], [-0.06, 0.44]],        // 重心腿
      [[0.05, 0.22], [0.09, 0.43]]           // 放鬆延伸腿
    ]
  },
  {
    id: 'cross_legs',
    name: '交叉顯腿長',
    tip: '重心放後腳，前腳往鏡頭斜前方交叉點地，一手插腰拉高腰線',
    head: [0, -0.10, 0.048],
    joints: [
      [[-0.08, -0.01], [0.08, 0.01]],
      [[-0.08, -0.01], [-0.14, 0.09], [-0.07, 0.17]], // 左手插腰三角空隙
      [[0.08, 0.01], [0.11, 0.16], [0.13, 0.27]],     // 右手自然順擺
      [[0.0, 0.0], [0.0, 0.19]],
      [[-0.06, 0.19], [0.06, 0.19]],
      [[0.04, 0.19], [0.03, 0.39], [0.03, 0.56]],     // 後支撐腿
      [[-0.04, 0.19], [0.05, 0.38], [0.11, 0.58]]     // 前交叉延伸長腿（腳尖貼底）
    ]
  },
  {
    id: 'closeup_hand',
    name: '特寫撥髮眼神',
    tip: '單手輕撩耳後髮絲形成手肘三角形，肩膀放鬆下沉，眼神看鏡頭上方一點點',
    head: [0, -0.04, 0.082],
    joints: [
      [[-0.14, 0.11], [0.14, 0.13]],
      [[-0.14, 0.11], [-0.22, -0.02], [-0.08, -0.05]], // 抬手輕撥耳後髮絲
      [[0.14, 0.13], [0.18, 0.34]],
      [[0.0, 0.12], [0.0, 0.38]]
    ]
  },
  {
    id: 'seated_diag',
    name: '坐姿斜延伸',
    tip: '只坐椅子前 1/3 挺直腰背，雙腿往畫面左下對角線一長一短延伸',
    head: [0.04, -0.15, 0.052],
    joints: [
      [[-0.04, -0.05], [0.11, -0.04]],
      [[0.04, -0.04], [0.02, 0.14]],
      [[-0.04, -0.05], [-0.08, 0.08], [-0.02, 0.15]],
      [[0.11, -0.04], [0.14, 0.11], [0.05, 0.15]],
      [[0.02, 0.14], [-0.12, 0.24], [-0.24, 0.42]], // 對角長腿延伸
      [[0.04, 0.14], [-0.04, 0.26], [-0.08, 0.40]]
    ]
  },
  {
    id: 'street_walk',
    name: '街拍行走抓拍',
    tip: '自然跨步走動並突然回頭看鏡頭，搭配 1/500s 快門凝結衣角與髮絲飄動',
    head: [0.0, -0.11, 0.050],
    joints: [
      [[-0.07, -0.01], [0.08, 0.0]],
      [[-0.07, -0.01], [-0.13, 0.12], [-0.17, 0.22]],
      [[0.08, 0.0], [0.14, 0.11], [0.09, 0.21]],
      [[0.0, 0.0], [0.0, 0.20]],
      [[0.0, 0.20], [-0.09, 0.37], [-0.15, 0.54]],
      [[0.0, 0.20], [0.08, 0.38], [0.14, 0.54]]
    ]
  },
  {
    id: 'duo_pyramid',
    name: '雙人金字塔',
    tip: '兩人一高一低微向中間靠攏，頭頂形成穩定斜線金字塔，互動對看更自然',
    head: [-0.09, -0.11, 0.048],
    head2: [0.09, -0.06, 0.046],
    joints: [
      [[-0.17, -0.01], [-0.01, 0.0]],
      [[-0.09, 0.0], [-0.09, 0.26]],
      [[0.02, 0.04], [0.17, 0.05]],
      [[0.09, 0.04], [0.09, 0.28]]
    ]
  },
  {
    id: 'food_trio',
    name: '美食對角三點',
    tip: '主盤放左下主焦點、飲料杯放右上高點、刀叉或小點心放右下平衡畫面',
    joints: [
      [[0.0, 0.04], [0.23, -0.16], [0.19, 0.14], [0.0, 0.04]]
    ]
  }
];

export const APERTURE_STEPS = [1.4, 1.8, 2.2, 2.8, 4.0, 5.6, 8.0, 11.0, 16.0];

export const FILM_FILTERS = [
  {
    id: 'clean_portrait',
    name: '清透人像',
    contrast: 1.03,
    saturate: 1.04,
    shadowLift: 10,
    highlightRoll: 8,
    warmShift: 2,
    tintShift: -1,
    grain: 0
  },
  {
    id: 'fuji_air',
    name: '日系清透青',
    contrast: 0.98,
    saturate: 1.06,
    shadowLift: 16,
    highlightRoll: 10,
    warmShift: -8,
    tintShift: -4,
    grain: 0.02
  },
  {
    id: 'warm_gold',
    name: '暖陽琥珀金',
    contrast: 1.06,
    saturate: 1.12,
    shadowLift: 8,
    highlightRoll: 12,
    warmShift: 14,
    tintShift: 3,
    grain: 0.03
  },
  {
    id: 'ccd_retro',
    name: '復古 CCD',
    contrast: 1.11,
    saturate: 1.14,
    shadowLift: 4,
    highlightRoll: 5,
    warmShift: 6,
    tintShift: 5,
    grain: 0.04
  },
  {
    id: 'cinema_teal',
    name: '電影青橙',
    contrast: 1.12,
    saturate: 1.08,
    shadowLift: 6,
    highlightRoll: 14,
    warmShift: 8,
    tintShift: -6,
    grain: 0.025
  },
  {
    id: 'leica_bw',
    name: '人文黑白',
    contrast: 1.22,
    saturate: 0.0,
    shadowLift: 4,
    highlightRoll: 12,
    warmShift: 0,
    tintShift: 0,
    grain: 0.05
  }
];

export const DEMO_SCENES = [
  {
    id: 'fence_sunlight_portrait',
    title: '午後木柵欄斜射光人像',
    defaultSubject: { x: 0.35, y: 0.43 }
  },
  {
    id: 'sunset_backlight',
    title: '夕陽逆光海濱剪影',
    defaultSubject: { x: 0.60, y: 0.42 }
  },
  {
    id: 'cafe_warm_indoor',
    title: '咖啡館窗邊暖光美食與人像',
    defaultSubject: { x: 0.48, y: 0.52 }
  },
  {
    id: 'night_neon_street',
    title: '城市夜色透視長廊',
    defaultSubject: { x: 0.50, y: 0.48 }
  }
];

/**
 * 繪製高擬真動態實景光影模擬場景
 */
export function drawSyntheticScene(ctx, w, h, sceneId, timeSec, subjectOffset = { x: 0, y: 0 }) {
  ctx.save();
  const sway = Math.sin(timeSec * 0.9) * 3;

  if (sceneId === 'fence_sunlight_portrait') {
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#1e2420');
    bgGrad.addColorStop(0.55, '#3b372f');
    bgGrad.addColorStop(1, '#26201a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 16; i++) {
      const bx = ((i * 73) % 100) / 100 * w * 0.65;
      const by = ((i * 47) % 100) / 100 * h * 0.55;
      const r = 10 + (i % 5) * 7;
      ctx.fillStyle = `rgba(218, 232, 185, ${0.08 + (i % 3) * 0.05})`;
      ctx.beginPath();
      ctx.arc(bx + sway * 0.5, by, r, 0, Math.PI * 2);
      ctx.fill();
    }

    const slats = 6;
    for (let i = 0; i < slats; i++) {
      const x = w * (0.44 + i * 0.10);
      const slatW = w * (0.048 + i * 0.008);
      const g = ctx.createLinearGradient(x, 0, x + slatW, 0);
      g.addColorStop(0, '#cfc8bc');
      g.addColorStop(0.55, '#f5efe4');
      g.addColorStop(1, '#8c8478');
      ctx.fillStyle = g;
      ctx.fillRect(x, h * 0.03, slatW, h * 0.82);
    }

    const beam = ctx.createLinearGradient(w * 0.95, h * 0.05, w * 0.18, h * 0.78);
    beam.addColorStop(0, 'rgba(255, 248, 225, 0.34)');
    beam.addColorStop(0.6, 'rgba(255, 242, 204, 0.14)');
    beam.addColorStop(1, 'rgba(255, 242, 204, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(w, 0);
    ctx.lineTo(w, h * 0.55);
    ctx.lineTo(w * 0.12, h * 0.88);
    ctx.lineTo(w * 0.08, h * 0.32);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#3a2f25';
    ctx.fillRect(0, h * 0.82, w, h * 0.18);

    const px = w * (0.34 + subjectOffset.x) + sway * 0.4;
    const py = h * (0.44 + subjectOffset.y);
    drawStylizedPerson(ctx, px, py, w * 0.24, h * 0.58, {
      topColor: '#b9ada3',
      skirtColor: '#191b1f',
      skinLight: '#f6d8c4',
      skinShadow: '#c79c84',
      lightFromRight: true
    });
  } else if (sceneId === 'sunset_backlight') {
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
    sky.addColorStop(0, '#3b4d7a');
    sky.addColorStop(0.45, '#d97745');
    sky.addColorStop(1, '#fde68a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.68);

    const sunGrad = ctx.createRadialGradient(w * 0.72, h * 0.32, 6, w * 0.72, h * 0.32, w * 0.24);
    sunGrad.addColorStop(0, '#ffffff');
    sunGrad.addColorStop(0.28, '#fff7d6');
    sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h * 0.68);

    const sea = ctx.createLinearGradient(0, h * 0.66, 0, h);
    sea.addColorStop(0, '#7c4a32');
    sea.addColorStop(1, '#1a2234');
    ctx.fillStyle = sea;
    ctx.fillRect(0, h * 0.66, w, h * 0.34);

    const px = w * (0.58 + subjectOffset.x);
    const py = h * (0.45 + subjectOffset.y);
    drawStylizedPerson(ctx, px, py, w * 0.23, h * 0.56, {
      topColor: '#4a3d3b',
      skirtColor: '#171923',
      skinLight: '#d8a88e',
      skinShadow: '#6d4c3d',
      lightFromRight: true,
      rimGlow: true
    });
  } else if (sceneId === 'cafe_warm_indoor') {
    const room = ctx.createLinearGradient(0, 0, w, h);
    room.addColorStop(0, '#5c3d24');
    room.addColorStop(1, '#2b1b10');
    ctx.fillStyle = room;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#7c4f2b';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.64, w * 0.48, h * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    const cx = w * (0.48 + subjectOffset.x);
    const cy = h * (0.55 + subjectOffset.y);
    ctx.fillStyle = '#f5ebd6';
    ctx.beginPath();
    ctx.ellipse(cx, cy, w * 0.23, h * 0.13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.arc(cx - w * 0.03, cy - h * 0.01, w * 0.09, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#65a30d';
    ctx.beginPath();
    ctx.arc(cx + w * 0.06, cy + h * 0.01, w * 0.05, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#efe5d5';
    ctx.beginPath();
    ctx.arc(cx + w * 0.24, cy - h * 0.16, w * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.arc(cx + w * 0.24, cy - h * 0.16, w * 0.065, 0, Math.PI * 2);
    ctx.fill();
  } else {
    const night = ctx.createLinearGradient(0, 0, 0, h);
    night.addColorStop(0, '#090d1a');
    night.addColorStop(0.6, '#131d36');
    night.addColorStop(1, '#0b101d');
    ctx.fillStyle = night;
    ctx.fillRect(0, 0, w, h);

    const vx = w * (0.5 + subjectOffset.x * 0.5);
    const vy = h * (0.46 + subjectOffset.y * 0.5);

    const colors = ['#38bdf8', '#f472b6', '#fbbf24', '#34d399'];
    for (let i = 0; i < 4; i++) {
      ctx.strokeStyle = colors[i];
      ctx.lineWidth = 3;
      ctx.beginPath();
      const sx = i % 2 === 0 ? 0 : w;
      const sy = i < 2 ? h * 0.12 : h * 0.88;
      ctx.moveTo(sx, sy);
      ctx.lineTo(vx, vy);
      ctx.stroke();
    }

    drawStylizedPerson(ctx, vx, vy + h * 0.12, w * 0.13, h * 0.34, {
      topColor: '#1e293b',
      skirtColor: '#0f172a',
      skinLight: '#94a3b8',
      skinShadow: '#334155',
      lightFromRight: false,
      rimGlow: true
    });
  }

  ctx.restore();
}

function drawStylizedPerson(ctx, cx, cy, pw, ph, opts) {
  ctx.save();
  ctx.fillStyle = '#1c1817';
  ctx.beginPath();
  ctx.ellipse(cx, cy - ph * 0.25, pw * 0.28, ph * 0.20, 0, 0, Math.PI * 2);
  ctx.fill();

  const bodyGrad = ctx.createLinearGradient(cx - pw * 0.3, cy, cx + pw * 0.3, cy);
  bodyGrad.addColorStop(0, opts.lightFromRight ? '#7e746c' : opts.topColor);
  bodyGrad.addColorStop(1, opts.lightFromRight ? opts.topColor : '#7e746c');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(cx - pw * 0.26, cy - ph * 0.14, pw * 0.52, ph * 0.34, pw * 0.14);
  ctx.fill();

  ctx.fillStyle = opts.skirtColor;
  ctx.beginPath();
  ctx.moveTo(cx - pw * 0.24, cy + ph * 0.18);
  ctx.lineTo(cx + pw * 0.25, cy + ph * 0.18);
  ctx.lineTo(cx + pw * 0.36, cy + ph * 0.56);
  ctx.lineTo(cx - pw * 0.34, cy + ph * 0.56);
  ctx.closePath();
  ctx.fill();

  const faceGrad = ctx.createLinearGradient(cx - pw * 0.16, cy - ph * 0.30, cx + pw * 0.16, cy - ph * 0.30);
  if (opts.lightFromRight) {
    faceGrad.addColorStop(0, opts.skinShadow);
    faceGrad.addColorStop(0.55, opts.skinLight);
    faceGrad.addColorStop(1, '#fff1e6');
  } else {
    faceGrad.addColorStop(0, '#fff1e6');
    faceGrad.addColorStop(0.55, opts.skinLight);
    faceGrad.addColorStop(1, opts.skinShadow);
  }
  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.ellipse(cx, cy - ph * 0.29, pw * 0.15, ph * 0.105, 0, 0, Math.PI * 2);
  ctx.fill();

  if (opts.rimGlow) {
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.82)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy - ph * 0.29, pw * 0.17, ph * 0.12, 0, -Math.PI * 0.6, Math.PI * 0.45);
    ctx.stroke();
  }

  ctx.fillStyle = opts.skinLight;
  ctx.beginPath();
  ctx.ellipse(cx - pw * 0.04, cy + ph * 0.17, pw * 0.10, ph * 0.04, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
