// 專業攝影師角色、6 大構圖方案、大師底片色調與內建實景光影模擬場景設定

export const COMPOSITION_SCHEMES = [
  {
    id: 'thirds_portrait',
    persona: 'Romy · 人像氛圍師',
    roleTag: 'Romy · 機位高度與人像引導',
    name: '三分法人像站位',
    aspect: '3:4',
    targetPitch: 4.0, // 手機微蹲略仰 +4 度，修飾身材比例
    targetRoll: 0.0,
    recZoom: 2.0,
    anchor: { x: 0.36, y: 0.38 }, // 人物頭部/上半身視覺黃金點
    poseTip: '請麻豆身體微側 30° 靠向支撐物，雙手自然輕握於腰前，眼神迎向受光側',
    desc: '經典三分線交點＋半身/七分身人像輪廓框，手機微蹲仰拍 4° 拍出自然修長比例。'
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
    anchor: { x: 0.62, y: 0.36 },
    poseTip: '讓陽光從人物後方 45° 勾勒髮絲金邊，下巴微收，點擊臉部鎖定點測光',
    desc: '專攻午後斜射光與木柵欄光影，自動壓低高光保留髮絲輪廓與臉部柔和立體感。'
  },
  {
    id: 'street_perspective',
    persona: 'Nick · 街拍建築師',
    roleTag: 'Nick · 透視延伸與垂直校正',
    name: '透視延伸線街景',
    aspect: '3:4',
    targetPitch: 0.0, // 嚴格平視防建築傾倒變形
    targetRoll: 0.0,
    recZoom: 1.0,
    anchor: { x: 0.5, y: 0.46 },
    poseTip: '將走廊、欄杆或街道線條對準斜向引導線，手機保持 0° 垂直避免建築歪斜',
    desc: '放射狀消失點透視線＋建築垂直防變形準星，一秒避開平庸遊客照。'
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
    anchor: { x: 0.62, y: 0.61 },
    poseTip: '把畫面中最有故事感的主角或光斑放在螺旋收斂圓心，周圍保留呼吸留白',
    desc: '人文街拍與光影小品首選，利用斐波那契螺旋自然引導觀看者視線匯聚。'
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
    anchor: { x: 0.5, y: 0.5 },
    poseTip: '主角置於正中央十字軸，確保左右門框或背景幾何完全水平對稱',
    desc: '16:9 寬銀幕遮幅＋十字中軸線，拍出電影劇照般的莊重儀式感與空間深度。'
  },
  {
    id: 'food_45deg',
    persona: 'Mia · 美食靜物師',
    roleTag: 'Mia · 餐桌立體俯拍引導',
    name: '45° 美食三角構圖',
    aspect: '4:5',
    targetPitch: -32.0, // 向下俯拍 32 度最能呈現食物高度與光澤
    targetRoll: 0.0,
    recZoom: 2.0,
    anchor: { x: 0.48, y: 0.52 },
    poseTip: '主菜放前中圓框、飲品或餐具放右上對角框，盡量靠窗借用側逆自然光',
    desc: '使用 2x 焦段退後半步俯拍 32°，徹底消除廣角餐盤變形與手機陰影遮擋。'
  }
];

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
 * 繪製高擬真動態實景光影模擬場景（讓無相機桌機或室內練習也能即時測試測光、直方圖、斑馬紋與構圖對齊）
 */
export function drawSyntheticScene(ctx, w, h, sceneId, timeSec, subjectOffset = { x: 0, y: 0 }) {
  ctx.save();
  const sway = Math.sin(timeSec * 0.9) * 3;

  if (sceneId === 'fence_sunlight_portrait') {
    // 背景深邃林蔭與午後斜射陽光木柵欄（致敬戶外光影氛圍人像）
    const bgGrad = ctx.createLinearGradient(0, 0, w, h);
    bgGrad.addColorStop(0, '#1e2420');
    bgGrad.addColorStop(0.55, '#3b372f');
    bgGrad.addColorStop(1, '#26201a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // 樹葉散景光斑
    for (let i = 0; i < 16; i++) {
      const bx = ((i * 73) % 100) / 100 * w * 0.65;
      const by = ((i * 47) % 100) / 100 * h * 0.55;
      const r = 10 + (i % 5) * 7;
      ctx.fillStyle = `rgba(218, 232, 185, ${0.08 + (i % 3) * 0.05})`;
      ctx.beginPath();
      ctx.arc(bx + sway * 0.5, by, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 右側透視木柵欄柱與陽光亮面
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

    // 斜射陽光光束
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

    // 地面落葉與水泥台階
    ctx.fillStyle = '#3a2f25';
    ctx.fillRect(0, h * 0.82, w, h * 0.18);

    // 模擬人物主體（可隨滑鼠/觸控微調模擬站位）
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
    // 強逆光夕陽海邊場景（測試強逆光偵測與斑馬紋高光警示）
    const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
    sky.addColorStop(0, '#3b4d7a');
    sky.addColorStop(0.45, '#d97745');
    sky.addColorStop(1, '#fde68a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h * 0.68);

    // 高亮夕陽圓盤（故意接近高光上限以觸發過曝斑馬紋測試）
    const sunGrad = ctx.createRadialGradient(w * 0.72, h * 0.32, 6, w * 0.72, h * 0.32, w * 0.24);
    sunGrad.addColorStop(0, '#ffffff');
    sunGrad.addColorStop(0.28, '#fff7d6');
    sunGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, w, h * 0.68);

    // 海平面波光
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
    // 室內暖黃光咖啡餐桌（測試白平衡偏暖 3400K 偵測與 45 度俯拍美食）
    const room = ctx.createLinearGradient(0, 0, w, h);
    room.addColorStop(0, '#5c3d24');
    room.addColorStop(1, '#2b1b10');
    ctx.fillStyle = room;
    ctx.fillRect(0, 0, w, h);

    // 木紋圓桌
    ctx.fillStyle = '#7c4f2b';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.64, w * 0.48, h * 0.32, 0, 0, Math.PI * 2);
    ctx.fill();

    // 主菜瓷盤與餐點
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

    // 右上拿鐵咖啡杯（對角線配角）
    ctx.fillStyle = '#efe5d5';
    ctx.beginPath();
    ctx.arc(cx + w * 0.24, cy - h * 0.16, w * 0.085, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#92400e';
    ctx.beginPath();
    ctx.arc(cx + w * 0.24, cy - h * 0.16, w * 0.065, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 城市夜色透視長廊（測試低光源高 ISO / 慢快門防手震提醒與透視對稱線）
    const night = ctx.createLinearGradient(0, 0, 0, h);
    night.addColorStop(0, '#090d1a');
    night.addColorStop(0.6, '#131d36');
    night.addColorStop(1, '#0b101d');
    ctx.fillStyle = night;
    ctx.fillRect(0, 0, w, h);

    const vx = w * (0.5 + subjectOffset.x * 0.5);
    const vy = h * (0.46 + subjectOffset.y * 0.5);

    // 透視霓虹燈帶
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

    // 遠處剪影人物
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
  // 長髮後層
  ctx.fillStyle = '#1c1817';
  ctx.beginPath();
  ctx.ellipse(cx, cy - ph * 0.25, pw * 0.28, ph * 0.20, 0, 0, Math.PI * 2);
  ctx.fill();

  // 上衣與雙臂自然交疊腰前
  const bodyGrad = ctx.createLinearGradient(cx - pw * 0.3, cy, cx + pw * 0.3, cy);
  bodyGrad.addColorStop(0, opts.lightFromRight ? '#7e746c' : opts.topColor);
  bodyGrad.addColorStop(1, opts.lightFromRight ? opts.topColor : '#7e746c');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.roundRect(cx - pw * 0.26, cy - ph * 0.14, pw * 0.52, ph * 0.34, pw * 0.14);
  ctx.fill();

  // 長裙
  ctx.fillStyle = opts.skirtColor;
  ctx.beginPath();
  ctx.moveTo(cx - pw * 0.24, cy + ph * 0.18);
  ctx.lineTo(cx + pw * 0.25, cy + ph * 0.18);
  ctx.lineTo(cx + pw * 0.36, cy + ph * 0.56);
  ctx.lineTo(cx - pw * 0.34, cy + ph * 0.56);
  ctx.closePath();
  ctx.fill();

  // 臉部立體明暗光影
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

  // 逆光髮絲金邊
  if (opts.rimGlow) {
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.82)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy - ph * 0.29, pw * 0.17, ph * 0.12, 0, -Math.PI * 0.6, Math.PI * 0.45);
    ctx.stroke();
  }

  // 交疊於腰前的手部高光
  ctx.fillStyle = opts.skinLight;
  ctx.beginPath();
  ctx.ellipse(cx - pw * 0.04, cy + ph * 0.17, pw * 0.10, ph * 0.04, 0.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
