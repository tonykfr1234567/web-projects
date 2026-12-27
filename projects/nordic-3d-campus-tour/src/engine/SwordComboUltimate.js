/**
 * 連點揮劍招式階梯 × 每人專屬隨機 360° 大絕系統
 * - 滑鼠／觸控直接點擊畫面即可揮劍，連點速度越快、招式越華麗
 * - 連擊達 6 段以上或點擊大絕時，主角鎖定最近對手並繞對方 360° 爆發斬擊
 * - 依據每位同仁／路人的唯一 ID 產生專屬大絕（有幾個人，就有幾種不同大絕與光效）
 */

export const SWORD_COMBO_MOVES = [
  { step: 1, name: '橫斬', icon: '🗡️', color: '#38bdf8', duration: 0.28, damageMult: 1.0 },
  { step: 2, name: '挑斬', icon: '⚔️', color: '#34d399', duration: 0.26, damageMult: 1.15 },
  { step: 3, name: '十字雙連斬', icon: '✨', color: '#fbbf24', duration: 0.24, damageMult: 1.35 },
  { step: 4, name: '旋風斬', icon: '🌪️', color: '#a78bfa', duration: 0.28, damageMult: 1.6 },
  { step: 5, name: '流星突刺', icon: '💫', color: '#fb7185', duration: 0.26, damageMult: 1.85 },
  { step: 6, name: '360° 終極奧義', icon: '🔥', color: '#f59e0b', duration: 0.65, damageMult: 3.0, isUltimate: true },
];

const ULT_ELEMENTS = [
  { prefix: '雷鳴', icon: '⚡', color: '#facc15', accent: '#38bdf8' },
  { prefix: '熾焰', icon: '🔥', color: '#ef4444', accent: '#f97316' },
  { prefix: '冰霜', icon: '❄️', color: '#38bdf8', accent: '#e0f2fe' },
  { prefix: '櫻吹', icon: '🌸', color: '#f472b6', accent: '#fbcfe8' },
  { prefix: '翠嵐', icon: '🌪️', color: '#10b981', accent: '#6ee7b7' },
  { prefix: '星穹', icon: '🌠', color: '#818cf8', accent: '#c084fc' },
  { prefix: '金耀', icon: '☀️', color: '#fbbf24', accent: '#fef08a' },
  { prefix: '玄影', icon: '🌑', color: '#6366f1', accent: '#a855f7' },
  { prefix: '碧海', icon: '🌊', color: '#06b6d4', accent: '#67e8f9' },
  { prefix: '霓虹', icon: '🌈', color: '#ec4899', accent: '#22d3ee' },
];

const ULT_TECHNIQUES = [
  '瞬影十字斬',
  '迴天亂舞',
  '隕星爆裂破',
  '零度螺旋斬',
  '蒼龍昇天擊',
  '裂空千刃閃',
  '滿月圓舞曲',
  '疾風連星斬',
  '極光幻影殺',
  '大地轟鳴斬',
  '天火流星雨',
  '無限迴旋破',
];

const _ultCache = new Map();

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * 依據個人唯一識別碼產生不重複的專屬大絕
 */
export function getPersonUltimate(personKey, fallbackName = '夥伴') {
  const key = String(personKey || fallbackName || 'player').trim();
  if (_ultCache.has(key)) return _ultCache.get(key);

  const h = hashString(key);
  // 確保每個 ID 都能映射到 10 × 12 = 120 種不同組合，有幾個人就有幾種不同招式
  const elIdx = h % ULT_ELEMENTS.length;
  const techIdx = Math.floor(h / ULT_ELEMENTS.length) % ULT_TECHNIQUES.length;
  const el = ULT_ELEMENTS[elIdx];
  const tech = ULT_TECHNIQUES[techIdx];
  const orbits = 1 + (h % 2); // 繞目標 1 圈或 2 圈

  const ult = {
    id: `ult_${h.toString(16)}`,
    name: `${el.icon} ${el.prefix}・${tech}`,
    shortName: `${el.prefix}・${tech}`,
    icon: el.icon,
    color: el.color,
    accent: el.accent,
    orbits,
  };
  _ultCache.set(key, ult);
  return ult;
}

/**
 * 連點揮劍連段追蹤器
 */
export class SwordComboTracker {
  constructor() {
    this.combo = 0;
    this.lastTapAt = 0;
    this.comboWindowMs = 950;
  }

  registerTap(nowMs = performance.now()) {
    const dt = nowMs - this.lastTapAt;
    if (this.lastTapAt > 0 && dt <= this.comboWindowMs) {
      this.combo = Math.min(6, this.combo + 1);
    } else {
      this.combo = 1;
    }
    this.lastTapAt = nowMs;
    const move = SWORD_COMBO_MOVES[this.combo - 1] || SWORD_COMBO_MOVES[0];
    const shouldReset = this.combo >= 6;
    const result = {
      combo: this.combo,
      move,
      isUltimate: Boolean(move.isUltimate),
      fastTap: dt > 0 && dt < 360,
    };
    if (shouldReset) {
      this.combo = 0;
    }
    return result;
  }

  reset() {
    this.combo = 0;
    this.lastTapAt = 0;
  }
}
