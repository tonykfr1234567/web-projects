/**
 * 兒童百款離線遊戲樂園 — 大廳 101 款遊戲「軟 Q 繪本貼紙風」精緻 SVG 封面插畫生成器 (card_art.js)
 * 參考 Toca Boca World × 星之卡比 × Khan Academy Kids 繪本美學：
 * 1. 依 10 大遊戲分類繪製專屬柔和繪本主題場景背景（彩虹雲朵、星海、草原、糖果光芒、音符飄帶等）
 * 2. 針對全球超人氣王牌遊戲與幾何／棋盤類繪製多層次手繪向量主角（暖深棕 #4A2C2A 柔和描邊＋水汪汪雙光點眼神）
 * 3. 其餘圖示自動套用「厚實白邊立體貼紙徽章」與柔光底座，100% 離線零破圖、視覺高度統一！
 */
(function () {
  // 依分類產生柔和繪本背景裝飾圖層（不雜亂、低視覺疲勞）
  function buildCategoryBackdrop(cat) {
    switch (cat) {
      case 'preschool':
        return `
          <path d="M-10,108 Q100,12 210,108" fill="none" stroke="rgba(255,255,255,0.34)" stroke-width="14"/>
          <path d="M-4,114 Q100,26 204,114" fill="none" stroke="rgba(254,240,138,0.35)" stroke-width="8"/>
          <circle cx="30" cy="28" r="14" fill="rgba(255,255,255,0.45)"/>
          <circle cx="44" cy="24" r="17" fill="rgba(255,255,255,0.45)"/>
          <circle cx="58" cy="29" r="12" fill="rgba(255,255,255,0.45)"/>
          <ellipse cx="42" cy="118" rx="74" ry="24" fill="rgba(255,255,255,0.34)"/>
          <ellipse cx="164" cy="120" rx="76" ry="26" fill="rgba(255,255,255,0.28)"/>
        `;
      case 'mobile':
        return `
          <g opacity="0.22" fill="#FFFFFF">
            <polygon points="100,60 15,-10 55,-10"/>
            <polygon points="100,60 145,-10 185,-10"/>
            <polygon points="100,60 215,35 215,75"/>
            <polygon points="100,60 -15,35 -15,75"/>
            <polygon points="100,60 35,128 75,128"/>
            <polygon points="100,60 125,128 165,128"/>
          </g>
          <circle cx="28" cy="30" r="7" fill="rgba(255,255,255,0.42)"/>
          <circle cx="174" cy="88" r="9" fill="rgba(255,255,255,0.38)"/>
          <ellipse cx="100" cy="120" rx="115" ry="22" fill="rgba(255,255,255,0.3)"/>
        `;
      case 'github':
        return `
          <g stroke="rgba(255,255,255,0.22)" stroke-width="1.5" fill="none">
            <rect x="14" y="20" width="18" height="18" rx="4"/>
            <rect x="166" y="72" width="20" height="20" rx="5"/>
            <rect x="24" y="78" width="14" height="14" rx="3"/>
          </g>
          <ellipse cx="100" cy="118" rx="110" ry="22" fill="rgba(255,255,255,0.28)"/>
        `;
      case 'poki':
        return `
          <g opacity="0.24" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round">
            <line x1="12" y1="36" x2="54" y2="20"/>
            <line x1="146" y1="92" x2="190" y2="76"/>
            <line x1="152" y1="26" x2="186" y2="14"/>
          </g>
          <ellipse cx="42" cy="118" rx="76" ry="24" fill="rgba(255,255,255,0.3)"/>
          <ellipse cx="164" cy="120" rx="78" ry="24" fill="rgba(255,255,255,0.24)"/>
        `;
      case 'language':
        return `
          <path d="M0,18 Q50,34 100,20 Q150,34 200,18" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2.5"/>
          <polygon points="36,24 46,26 40,36" fill="rgba(254,240,138,0.65)"/>
          <polygon points="154,26 164,24 160,36" fill="rgba(251,113,133,0.55)"/>
          <ellipse cx="100" cy="120" rx="112" ry="24" fill="rgba(255,255,255,0.32)"/>
        `;
      case 'math':
        return `
          <g fill="rgba(255,255,255,0.38)" font-weight="900" font-size="18" font-family="sans-serif">
            <text x="22" y="42">+</text>
            <text x="166" y="40">×</text>
            <text x="26" y="96">123</text>
            <text x="168" y="96">＝</text>
          </g>
          <ellipse cx="100" cy="120" rx="110" ry="22" fill="rgba(255,255,255,0.28)"/>
        `;
      case 'logic':
        return `
          <circle cx="100" cy="60" r="54" fill="none" stroke="rgba(255,255,255,0.25)" stroke-width="2" stroke-dasharray="6 6"/>
          <circle cx="100" cy="60" r="74" fill="none" stroke="rgba(255,255,255,0.18)" stroke-width="2" stroke-dasharray="4 8"/>
          <ellipse cx="100" cy="120" rx="112" ry="22" fill="rgba(255,255,255,0.28)"/>
        `;
      case 'music_art':
        return `
          <path d="M-8,86 Q50,58 100,82 T208,76" fill="none" stroke="rgba(255,255,255,0.36)" stroke-width="6" stroke-linecap="round"/>
          <circle cx="30" cy="40" r="6" fill="rgba(255,255,255,0.48)"/>
          <line x1="35" y1="40" x2="35" y2="20" stroke="rgba(255,255,255,0.48)" stroke-width="3"/>
          <circle cx="168" cy="36" r="5.5" fill="rgba(255,255,255,0.48)"/>
          <line x1="173" y1="36" x2="173" y2="18" stroke="rgba(255,255,255,0.48)" stroke-width="3"/>
          <ellipse cx="100" cy="120" rx="112" ry="22" fill="rgba(255,255,255,0.3)"/>
        `;
      case 'arcade':
        return `
          <polygon points="100,60 0,0 38,0" fill="rgba(255,255,255,0.18)"/>
          <polygon points="100,60 162,0 200,0" fill="rgba(255,255,255,0.18)"/>
          <polygon points="100,60 0,118 44,118" fill="rgba(255,255,255,0.16)"/>
          <polygon points="100,60 156,118 200,118" fill="rgba(255,255,255,0.16)"/>
          <circle cx="176" cy="24" r="18" fill="rgba(255,255,255,0.22)"/>
        `;
      case 'board_sci':
      default:
        return `
          <circle cx="176" cy="22" r="20" fill="rgba(255,255,255,0.28)"/>
          <ellipse cx="38" cy="118" rx="68" ry="24" fill="rgba(255,255,255,0.3)"/>
          <ellipse cx="164" cy="120" rx="72" ry="26" fill="rgba(255,255,255,0.24)"/>
        `;
    }
  }

  // 共用軟 Q 微笑臉（暖深棕 #4A2C2A 描邊＋水汪汪雙光點大眼＋粉紅柔霧腮紅）
  function svgCuteFace(cx, cy, s) {
    const k = s || 1;
    return `
      <g transform="translate(${cx},${cy}) scale(${k})">
        <ellipse cx="-11.5" cy="3.6" rx="4.4" ry="2.7" fill="rgba(251,113,133,0.56)"/>
        <ellipse cx="11.5" cy="3.6" rx="4.4" ry="2.7" fill="rgba(251,113,133,0.56)"/>
        <ellipse cx="-6.8" cy="-1.5" rx="3.1" ry="3.5" fill="#4A2C2A"/>
        <ellipse cx="6.8" cy="-1.5" rx="3.1" ry="3.5" fill="#4A2C2A"/>
        <circle cx="-8.0" cy="-2.8" r="1.25" fill="#FFFFFF"/>
        <circle cx="-5.8" cy="-0.4" r="0.6" fill="#FFFFFF"/>
        <circle cx="5.6" cy="-2.8" r="1.25" fill="#FFFFFF"/>
        <circle cx="7.8" cy="-0.4" r="0.6" fill="#FFFFFF"/>
        <path d="M-4.3,3 Q0,7.6 4.3,3" fill="none" stroke="#4A2C2A" stroke-width="2.2" stroke-linecap="round"/>
      </g>
    `;
  }

  // 針對全球人氣王牌與幾何／棋盤／特殊符號類遊戲提供超精緻「軟 Q 黏土繪本風」專屬向量主角 SVG
  const CUSTOM_HERO_SVG = {
    // #001 快樂戳氣球（幼兒人氣王）
    g001: `<g transform="translate(100,58)">
      <path d="M-24,18 Q-28,34 -18,46" stroke="#FFFFFF" stroke-width="2.5" fill="none"/>
      <path d="M24,16 Q28,34 20,46" stroke="#FFFFFF" stroke-width="2.5" fill="none"/>
      <path d="M0,22 Q-4,38 4,48" stroke="#FFFFFF" stroke-width="2.8" fill="none"/>
      <ellipse cx="-26" cy="-2" rx="18" ry="22" fill="#38BDF8" stroke="#FFFFFF" stroke-width="3"/>
      <ellipse cx="-32" cy="-10" rx="5" ry="3" fill="rgba(255,255,255,0.75)" transform="rotate(-30,-32,-10)"/>
      <ellipse cx="26" cy="-4" rx="18" ry="22" fill="#FACC15" stroke="#FFFFFF" stroke-width="3"/>
      <ellipse cx="20" cy="-12" rx="5" ry="3" fill="rgba(255,255,255,0.75)" transform="rotate(-30,20,-12)"/>
      <ellipse cx="0" cy="-10" rx="23" ry="27" fill="#FB7185" stroke="#FFFFFF" stroke-width="3.5"/>
      <ellipse cx="-8" cy="-21" rx="7" ry="4" fill="rgba(255,255,255,0.78)" transform="rotate(-30,-8,-21)"/>
      ${svgCuteFace(0, -8, 0.92)}
    </g>`,

    // #002 動物叫聲樂園（軟 Q 小熊＋小兔）
    g002: `<g transform="translate(100,62)">
      <g transform="translate(-24,4)">
        <circle cx="-13" cy="-16" r="8" fill="#D97706" stroke="#FFFFFF" stroke-width="2.5"/>
        <circle cx="13" cy="-16" r="8" fill="#D97706" stroke="#FFFFFF" stroke-width="2.5"/>
        <circle cx="0" cy="0" r="20" fill="#F59E0B" stroke="#FFFFFF" stroke-width="3"/>
        <ellipse cx="0" cy="6" rx="10" ry="8" fill="#FEF3C7"/>
        ${svgCuteFace(0, 1, 0.78)}
      </g>
      <g transform="translate(22,6)">
        <ellipse cx="-8" cy="-24" rx="6" ry="15" fill="#FFFFFF" stroke="#4A2C2A" stroke-width="2" transform="rotate(-10,-8,-24)"/>
        <ellipse cx="8" cy="-24" rx="6" ry="15" fill="#FFFFFF" stroke="#4A2C2A" stroke-width="2" transform="rotate(10,8,-24)"/>
        <ellipse cx="-8" cy="-24" rx="3" ry="9" fill="#FDA4AF" transform="rotate(-10,-8,-24)"/>
        <ellipse cx="8" cy="-24" rx="3" ry="9" fill="#FDA4AF" transform="rotate(10,8,-24)"/>
        <circle cx="0" cy="0" r="19" fill="#FFFDF7" stroke="#FFFFFF" stroke-width="3"/>
        ${svgCuteFace(0, 2, 0.75)}
      </g>
      <text x="-2" y="-26" font-size="18" fill="#FFFFFF" font-weight="900">♪</text>
    </g>`,

    // #004 形狀配對積木
    g004: `<g transform="translate(100,62)">
      <rect x="-48" y="-26" width="96" height="54" rx="14" fill="#F59E0B" stroke="#FFFFFF" stroke-width="3.5"/>
      <circle cx="-25" cy="0" r="13" fill="#FB7185" stroke="#FFFFFF" stroke-width="2.5"/>
      <polygon points="0,-14 14,12 -14,12" fill="#4ADE80" stroke="#FFFFFF" stroke-width="2.5"/>
      <rect x="18" y="-12" width="22" height="22" rx="6" fill="#38BDF8" stroke="#FFFFFF" stroke-width="2.5"/>
      ${svgCuteFace(-25, 0, 0.52)}
    </g>`,

    // #005 小鴨彩虹泡泡浴（夢幻泡泡澡盆＋黃色微笑小鴨＋虹彩透明大泡泡）
    g005: `<g transform="translate(100,64)">
      <ellipse cx="0" cy="30" rx="66" ry="15" fill="rgba(56,189,248,0.42)"/>
      <circle cx="-38" cy="24" r="13" fill="#FFFFFF" opacity="0.92"/>
      <circle cx="-20" cy="28" r="15" fill="#FFFFFF" opacity="0.96"/>
      <circle cx="0" cy="30" r="16" fill="#FFFFFF" opacity="0.96"/>
      <circle cx="22" cy="28" r="15" fill="#FFFFFF" opacity="0.96"/>
      <circle cx="40" cy="23" r="13" fill="#FFFFFF" opacity="0.92"/>
      <g transform="translate(-4,4)">
        <ellipse cx="0" cy="10" rx="28" ry="18" fill="#FACC15" stroke="#FFFFFF" stroke-width="3.2"/>
        <ellipse cx="-14" cy="10" rx="11" ry="7" fill="#FDE047" stroke="#4A2C2A" stroke-width="1.6" transform="rotate(-14,-14,10)"/>
        <circle cx="6" cy="-12" r="19" fill="#FACC15" stroke="#FFFFFF" stroke-width="3.2"/>
        <path d="M4,-31 Q8,-39 14,-32" fill="none" stroke="#F59E0B" stroke-width="3.5" stroke-linecap="round"/>
        <ellipse cx="22" cy="-8" rx="9" ry="5" fill="#FB923C" stroke="#4A2C2A" stroke-width="1.6"/>
        <ellipse cx="-1" cy="-21" rx="6" ry="3.2" fill="rgba(255,255,255,0.65)" transform="rotate(-24,-1,-21)"/>
        ${svgCuteFace(5, -11, 0.72)}
      </g>
      <g>
        <circle cx="-42" cy="-20" r="15" fill="rgba(224,242,254,0.48)" stroke="#FFFFFF" stroke-width="2.5"/>
        <ellipse cx="-47" cy="-25" rx="4.5" ry="2.4" fill="#FFFFFF" opacity="0.85" transform="rotate(-30,-47,-25)"/>
        <circle cx="44" cy="-24" r="12" fill="rgba(251,207,232,0.50)" stroke="#FFFFFF" stroke-width="2.2"/>
        <circle cx="40" cy="-28" r="3" fill="#FFFFFF" opacity="0.88"/>
        <circle cx="52" cy="2" r="8" fill="rgba(167,243,208,0.55)" stroke="#FFFFFF" stroke-width="2"/>
      </g>
    </g>`,

    // #011 合成大西瓜（Switch / iOS 冠軍）
    g011: `<g transform="translate(100,62)">
      <circle cx="4" cy="4" r="34" fill="#22C55E" stroke="#FFFFFF" stroke-width="4"/>
      <path d="M-12,-27 Q-22,4 -10,33" fill="none" stroke="#15803D" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M4,-29 Q-2,4 4,36" fill="none" stroke="#15803D" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M20,-26 Q28,4 18,33" fill="none" stroke="#15803D" stroke-width="4.5" stroke-linecap="round"/>
      <ellipse cx="-10" cy="-14" rx="10" ry="5" fill="rgba(255,255,255,0.55)" transform="rotate(-25,-10,-14)"/>
      ${svgCuteFace(4, 6, 1.05)}
      <circle cx="-36" cy="20" r="14" fill="#FB7185" stroke="#FFFFFF" stroke-width="3"/>
      <ellipse cx="-40" cy="14" rx="4" ry="2.2" fill="rgba(255,255,255,0.65)" transform="rotate(-25,-40,14)"/>
      ${svgCuteFace(-36, 21, 0.52)}
      <circle cx="40" cy="-18" r="11" fill="#FB923C" stroke="#FFFFFF" stroke-width="2.8"/>
      ${svgCuteFace(40, -17, 0.42)}
    </g>`,

    // #012 水果忍者切切樂（發光彩虹刀光＋切開兩半大西瓜）
    g012: `<g transform="translate(100,60)">
      <g transform="translate(-14,-6) rotate(-18)">
        <path d="M-24,0 A24,24 0 0,1 24,0 Z" fill="#FB7185" stroke="#16A34A" stroke-width="5"/>
        <circle cx="-8" cy="-9" r="2.2" fill="#4A2C2A"/><circle cx="0" cy="-12" r="2.2" fill="#4A2C2A"/><circle cx="8" cy="-9" r="2.2" fill="#4A2C2A"/>
      </g>
      <g transform="translate(14,10) rotate(-18)">
        <path d="M-24,0 A24,24 0 0,0 24,0 Z" fill="#FB7185" stroke="#16A34A" stroke-width="5"/>
        <circle cx="-8" cy="9" r="2.2" fill="#4A2C2A"/><circle cx="2" cy="11" r="2.2" fill="#4A2C2A"/><circle cx="10" cy="8" r="2.2" fill="#4A2C2A"/>
      </g>
      <path d="M-46,28 Q0,-6 48,-28" fill="none" stroke="#38BDF8" stroke-width="9" stroke-linecap="round" opacity="0.75"/>
      <path d="M-46,28 Q0,-6 48,-28" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
      <circle cx="-26" cy="24" r="4" fill="#FDE047"/>
      <circle cx="32" cy="-20" r="4.5" fill="#F472B6"/>
    </g>`,

    // #013 割繩子餵怪獸（軟 Q 大眼小綠怪＋紅白條紋棒棒糖）
    g013: `<g transform="translate(100,62)">
      <line x1="-22" y1="-48" x2="-16" y2="-16" stroke="#B45309" stroke-width="3.5" stroke-dasharray="4 3"/>
      <circle cx="-16" cy="-12" r="14" fill="#FFFFFF" stroke="#FB7185" stroke-width="3"/>
      <path d="M-16,-24 Q-6,-12 -16,0 Q-26,-12 -16,-24" fill="#FB7185"/>
      <path d="M-28,-12 Q-16,-2 -4,-12" fill="none" stroke="#F59E0B" stroke-width="3"/>
      <g transform="translate(18,14)">
        <ellipse cx="0" cy="0" rx="25" ry="22" fill="#4ADE80" stroke="#FFFFFF" stroke-width="3.5"/>
        <path d="M0,-22 Q4,-32 10,-26" fill="none" stroke="#16A34A" stroke-width="4" stroke-linecap="round"/>
        <circle cx="-8" cy="-5" r="7.5" fill="#FFFFFF" stroke="#4A2C2A" stroke-width="1.8"/>
        <circle cx="8" cy="-5" r="7.5" fill="#FFFFFF" stroke="#4A2C2A" stroke-width="1.8"/>
        <circle cx="-7" cy="-5" r="3.6" fill="#4A2C2A"/><circle cx="7" cy="-5" r="3.6" fill="#4A2C2A"/>
        <circle cx="-8.5" cy="-6.5" r="1.4" fill="#FFFFFF"/><circle cx="5.5" cy="-6.5" r="1.4" fill="#FFFFFF"/>
        <path d="M-10,6 Q0,16 10,6 Z" fill="#991B1B"/>
        <polygon points="-6,6 -3,10 0,6" fill="#FFFFFF"/>
        <polygon points="3,6 6,10 9,6" fill="#FFFFFF"/>
      </g>
    </g>`,

    // #014 憤怒小鳥彈弓
    g014: `<g transform="translate(100,64)">
      <path d="M-26,30 L-26,4 M-26,6 L-38,-14 M-26,6 L-14,-14" stroke="#92400E" stroke-width="6.5" stroke-linecap="round" fill="none"/>
      <circle cx="-26" cy="-10" r="17" fill="#EF4444" stroke="#FFFFFF" stroke-width="3"/>
      <ellipse cx="-26" cy="0" rx="10" ry="6" fill="#FEF3C7"/>
      <path d="M-35,-16 L-27,-12 M-17,-16 L-25,-12" stroke="#4A2C2A" stroke-width="3" stroke-linecap="round"/>
      <polygon points="-26,-9 -19,-5 -26,-2" fill="#FACC15"/>
      <path d="M-10,-16 Q14,-36 32,-12" fill="none" stroke="#FFFFFF" stroke-width="2.5" stroke-dasharray="5 5"/>
      <g transform="translate(30,6)">
        <circle cx="0" cy="0" r="16" fill="#4ADE80" stroke="#FFFFFF" stroke-width="3"/>
        <ellipse cx="0" cy="2" rx="7" ry="5" fill="#86EFAC" stroke="#15803D" stroke-width="1.5"/>
        <circle cx="-2.5" cy="2" r="1.5" fill="#14532D"/><circle cx="2.5" cy="2" r="1.5" fill="#14532D"/>
        <circle cx="-7" cy="-5" r="3" fill="#FFFFFF"/><circle cx="7" cy="-5" r="3" fill="#FFFFFF"/>
        <circle cx="-7" cy="-5" r="1.5" fill="#4A2C2A"/><circle cx="7" cy="-5" r="1.5" fill="#4A2C2A"/>
      </g>
    </g>`,

    // #015 彩色倒水分類（晶瑩試管＋傾倒流光水柱＋漸層色帶）
    g015: `<g transform="translate(100,64)">
      <!-- 傾倒流光水柱 -->
      <path d="M-12,-24 Q6,-18 14,6" fill="none" stroke="#38BDF8" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M-12,-24 Q6,-18 14,6" fill="none" stroke="#E0F2FE" stroke-width="2.2" stroke-linecap="round"/>
      <!-- 傾斜倒水試管 -->
      <g transform="translate(-30,-16) rotate(42)">
        <rect x="-11" y="-26" width="22" height="52" rx="11" fill="rgba(255,255,255,0.75)" stroke="#FFFFFF" stroke-width="3"/>
        <rect x="-8" y="-4" width="16" height="27" rx="8" fill="#38BDF8"/>
        <rect x="-8" y="10" width="16" height="13" rx="6" fill="#FACC15"/>
        <line x1="-6" y1="-20" x2="-6" y2="14" stroke="rgba(255,255,255,0.8)" stroke-width="2.4" stroke-linecap="round"/>
      </g>
      <!-- 右側目標試管與多層彩虹水 -->
      <g transform="translate(16,6)">
        <rect x="-13" y="-28" width="26" height="58" rx="13" fill="rgba(255,255,255,0.72)" stroke="#FFFFFF" stroke-width="3.2"/>
        <rect x="-10" y="10" width="20" height="17" rx="8" fill="#FB7185"/>
        <rect x="-10" y="-4" width="20" height="16" fill="#38BDF8"/>
        <ellipse cx="0" cy="-4" rx="10" ry="3.2" fill="#BAE6FD"/>
        <line x1="-7" y1="-20" x2="-7" y2="20" stroke="rgba(255,255,255,0.85)" stroke-width="2.5" stroke-linecap="round"/>
      </g>
      <!-- 第三支已完成金光試管 -->
      <g transform="translate(46,10)">
        <rect x="-11" y="-24" width="22" height="50" rx="11" fill="rgba(255,255,255,0.68)" stroke="#FFFFFF" stroke-width="2.8"/>
        <rect x="-8" y="-8" width="16" height="31" rx="7" fill="#4ADE80"/>
        <ellipse cx="0" cy="-8" rx="8" ry="2.6" fill="#BBF7D0"/>
      </g>
      <circle cx="14" cy="-6" r="3" fill="#FFFFFF" opacity="0.9"/>
      <circle cx="22" cy="-12" r="2.2" fill="#BAE6FD"/>
    </g>`,

    // #021 數字合體 2048
    g021: `<g transform="translate(100,60)">
      <rect x="-38" y="-32" width="35" height="35" rx="10" fill="#FEF08A" stroke="#FFFFFF" stroke-width="3"/>
      <text x="-20.5" y="-8" font-size="18" font-weight="900" fill="#854D0E" text-anchor="middle">2</text>
      <rect x="4" y="-32" width="35" height="35" rx="10" fill="#BAE6FD" stroke="#FFFFFF" stroke-width="3"/>
      <text x="21.5" y="-8" font-size="18" font-weight="900" fill="#0369A1" text-anchor="middle">4</text>
      <rect x="-24" y="6" width="56" height="34" rx="11" fill="#FB7185" stroke="#FFFFFF" stroke-width="3.2"/>
      <text x="4" y="29" font-size="18" font-weight="900" fill="#FFFFFF" text-anchor="middle">2048</text>
    </g>`,

    // #022 六角旋轉消消樂
    g022: `<g transform="translate(100,60)">
      <polygon points="0,-36 31,-18 31,18 0,36 -31,18 -31,-18" fill="#A855F7" stroke="#FFFFFF" stroke-width="4"/>
      <polygon points="0,0 0,-36 31,-18" fill="#FB7185"/>
      <polygon points="0,0 31,-18 31,18" fill="#FACC15"/>
      <polygon points="0,0 31,18 0,36" fill="#4ADE80"/>
      <polygon points="0,0 0,36 -31,18" fill="#38BDF8"/>
      <polygon points="0,0 -31,18 -31,-18" fill="#F472B6"/>
      <circle cx="0" cy="0" r="16" fill="#FFFFFF"/>
      ${svgCuteFace(0, 1, 0.62)}
    </g>`,

    // #023 拍拍小鳥飛高高（立體翡翠水管＋振翅微笑小金鳥＋星光風軌）
    g023: `<g transform="translate(100,60)">
      <g transform="translate(36,0)">
        <rect x="-12" y="-60" width="24" height="36" fill="#22C55E" stroke="#FFFFFF" stroke-width="2.5"/>
        <rect x="-16" y="-28" width="32" height="12" rx="4" fill="#4ADE80" stroke="#FFFFFF" stroke-width="2.5"/>
        <rect x="-12" y="26" width="24" height="38" fill="#22C55E" stroke="#FFFFFF" stroke-width="2.5"/>
        <rect x="-16" y="18" width="32" height="12" rx="4" fill="#4ADE80" stroke="#FFFFFF" stroke-width="2.5"/>
      </g>
      <path d="M-56,12 Q-34,4 -16,0" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="4" stroke-linecap="round" stroke-dasharray="6 6"/>
      <g transform="translate(-14,-2)">
        <ellipse cx="0" cy="0" rx="22" ry="18" fill="#FACC15" stroke="#FFFFFF" stroke-width="3.2"/>
        <ellipse cx="-10" cy="3" rx="12" ry="7" fill="#FEF08A" stroke="#4A2C2A" stroke-width="1.6" transform="rotate(-24,-10,3)"/>
        <polygon points="18,-2 30,2 18,8" fill="#F97316" stroke="#4A2C2A" stroke-width="1.6"/>
        <ellipse cx="7" cy="-4" rx="5.5" ry="6" fill="#FFFFFF" stroke="#4A2C2A" stroke-width="1.6"/>
        <circle cx="8.5" cy="-4" r="2.8" fill="#4A2C2A"/><circle cx="7.5" cy="-5.2" r="1.1" fill="#FFFFFF"/>
        <ellipse cx="10" cy="5" rx="4" ry="2.4" fill="rgba(251,113,133,0.6)"/>
      </g>
    </g>`,

    // #025 小恐龍跳仙人掌（夕陽暖沙丘＋飛躍微笑小暴龍＋開花仙人掌）
    g025: `<g transform="translate(100,62)">
      <ellipse cx="0" cy="38" rx="88" ry="16" fill="#FDE68A" opacity="0.88"/>
      <!-- 開花仙人掌 -->
      <g transform="translate(34,12)">
        <rect x="-7" y="-22" width="14" height="42" rx="7" fill="#16A34A" stroke="#FFFFFF" stroke-width="2.4"/>
        <path d="M-7,2 L-17,2 L-17,-10" fill="none" stroke="#16A34A" stroke-width="7.5" stroke-linecap="round" stroke-linejoin="round"/>
        <path d="M7,-4 L16,-4 L16,-14" fill="none" stroke="#16A34A" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="0" cy="-24" r="5" fill="#FB7185" stroke="#FFFFFF" stroke-width="1.4"/>
      </g>
      <!-- 跳躍動作弧線與小煙塵 -->
      <path d="M-46,24 Q-16,-14 6,-16" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="3" stroke-dasharray="5 5"/>
      <circle cx="-48" cy="28" r="6" fill="rgba(255,255,255,0.65)"/>
      <circle cx="-38" cy="30" r="4.5" fill="rgba(255,255,255,0.55)"/>
      <!-- 凌空微笑小綠暴龍 -->
      <g transform="translate(-14,-10) rotate(-10)">
        <polygon points="-14,-18 -9,-26 -5,-17" fill="#FACC15"/>
        <polygon points="-20,-8 -27,-14 -18,-3" fill="#FACC15"/>
        <ellipse cx="-12" cy="10" rx="18" ry="14" fill="#4ADE80" stroke="#FFFFFF" stroke-width="2.8"/>
        <path d="M-26,12 Q-42,16 -46,4 Q-32,6 -24,2" fill="#4ADE80" stroke="#FFFFFF" stroke-width="2.4"/>
        <rect x="-6" y="-20" width="28" height="22" rx="10" fill="#4ADE80" stroke="#FFFFFF" stroke-width="2.8"/>
        <ellipse cx="-10" cy="13" rx="9" ry="7" fill="#FEF9C3"/>
        <circle cx="8" cy="-12" r="3.4" fill="#4A2C2A"/><circle cx="7" cy="-13.2" r="1.2" fill="#FFFFFF"/>
        <ellipse cx="14" cy="-6" rx="3.4" ry="2" fill="rgba(251,113,133,0.6)"/>
        <path d="M8,-3 Q14,1 19,-4" fill="none" stroke="#4A2C2A" stroke-width="2" stroke-linecap="round"/>
      </g>
    </g>`,

    // #026 貪吃毛毛蟲變蝴蝶（彩虹圓胖毛毛蟲＋多汁小紅蘋果＋發光小蝴蝶）
    g026: `<g transform="translate(100,64)">
      <ellipse cx="0" cy="24" rx="74" ry="14" fill="#86EFAC" opacity="0.65"/>
      <!-- 彩虹身體節點 -->
      <circle cx="-42" cy="10" r="13" fill="#A78BFA" stroke="#FFFFFF" stroke-width="2.8"/>
      <circle cx="-26" cy="4" r="14" fill="#38BDF8" stroke="#FFFFFF" stroke-width="2.8"/>
      <circle cx="-10" cy="10" r="15" fill="#4ADE80" stroke="#FFFFFF" stroke-width="2.8"/>
      <circle cx="8" cy="2" r="17" fill="#FACC15" stroke="#FFFFFF" stroke-width="3.2"/>
      <!-- 可愛觸角與微笑 -->
      <path d="M2,-13 Q-3,-25 -8,-23 M12,-13 Q17,-25 22,-23" fill="none" stroke="#4A2C2A" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="-8" cy="-23" r="3" fill="#FB7185"/><circle cx="22" cy="-23" r="3" fill="#FB7185"/>
      ${svgCuteFace(8, 3, 0.72)}
      <!-- 前方誘人紅蘋果 -->
      <g transform="translate(44,10)">
        <circle cx="0" cy="0" r="14" fill="#F43F5E" stroke="#FFFFFF" stroke-width="2.8"/>
        <ellipse cx="-5" cy="-5" rx="4" ry="2.2" fill="rgba(255,255,255,0.65)" transform="rotate(-25,-5,-5)"/>
        <ellipse cx="4" cy="-15" rx="6" ry="3" fill="#22C55E" transform="rotate(-24,4,-15)"/>
      </g>
      <!-- 頭頂夢想小蝴蝶 -->
      <g transform="translate(-32,-26) rotate(-12)">
        <ellipse cx="-8" cy="-2" rx="8" ry="6" fill="#F472B6" stroke="#FFFFFF" stroke-width="1.6"/>
        <ellipse cx="8" cy="-2" rx="8" ry="6" fill="#F472B6" stroke="#FFFFFF" stroke-width="1.6"/>
        <ellipse cx="0" cy="0" rx="2.5" ry="7" fill="#4A2C2A"/>
      </g>
    </g>`,

    // #027 彩色俄羅斯方塊
    g027: `<g transform="translate(100,60)">
      <rect x="-30" y="-10" width="20" height="20" rx="6" fill="#38BDF8" stroke="#FFFFFF" stroke-width="2.5"/>
      <rect x="-10" y="-10" width="20" height="20" rx="6" fill="#38BDF8" stroke="#FFFFFF" stroke-width="2.5"/>
      <rect x="10" y="-10" width="20" height="20" rx="6" fill="#38BDF8" stroke="#FFFFFF" stroke-width="2.5"/>
      <rect x="-10" y="-30" width="20" height="20" rx="6" fill="#F472B6" stroke="#FFFFFF" stroke-width="2.5"/>
      <rect x="-10" y="10" width="20" height="20" rx="6" fill="#FACC15" stroke="#FFFFFF" stroke-width="2.5"/>
      <rect x="10" y="10" width="20" height="20" rx="6" fill="#FACC15" stroke="#FFFFFF" stroke-width="2.5"/>
    </g>`,

    // #028 小精靈吃豆豆
    g028: `<g transform="translate(100,60)">
      <path d="M4,0 L30,-20 A34,34 0 1,0 30,20 Z" fill="#FACC15" stroke="#FFFFFF" stroke-width="3.5"/>
      <circle cx="-4" cy="-14" r="4.5" fill="#4A2C2A"/>
      <circle cx="-5.5" cy="-15.5" r="1.6" fill="#FFFFFF"/>
      <circle cx="26" cy="0" r="5.5" fill="#FEF08A" stroke="#FFFFFF" stroke-width="1.5"/>
      <circle cx="44" cy="0" r="5.5" fill="#FEF08A" stroke="#FFFFFF" stroke-width="1.5"/>
    </g>`,

    // #029 太空泡泡防衛隊（可愛火箭＋星光雷射＋彩色太空泡泡）
    g029: `<g transform="translate(100,62)">
      <circle cx="38" cy="-22" r="15" fill="rgba(244,114,182,0.72)" stroke="#FFFFFF" stroke-width="2.6"/>
      <circle cx="33" cy="-27" r="4" fill="#FFFFFF" opacity="0.82"/>
      <circle cx="14" cy="-30" r="11" fill="rgba(56,189,248,0.72)" stroke="#FFFFFF" stroke-width="2.2"/>
      <line x1="-8" y1="-2" x2="26" y2="-18" stroke="#FEF08A" stroke-width="5" stroke-linecap="round"/>
      <line x1="-8" y1="-2" x2="26" y2="-18" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round"/>
      <g transform="translate(-22,10) rotate(52)">
        <path d="M-8,20 Q0,38 8,20 Z" fill="#F97316"/>
        <path d="M-12,4 L-24,20 L-10,16 Z" fill="#EF4444" stroke="#FFFFFF" stroke-width="2"/>
        <path d="M12,4 L24,20 L10,16 Z" fill="#EF4444" stroke="#FFFFFF" stroke-width="2"/>
        <path d="M0,-28 C14,-14 14,8 10,20 L-10,20 C-14,8 -14,-14 0,-28 Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="2.5"/>
        <path d="M0,-28 C9,-19 11,-12 11,-10 L-11,-10 C-11,-12 -9,-19 0,-28 Z" fill="#FB7185"/>
        <circle cx="0" cy="2" r="8" fill="#38BDF8" stroke="#4A2C2A" stroke-width="1.8"/>
      </g>
    </g>`,

    // #033 快樂深海釣魚王（陽光折射海波＋金釣鉤＋微笑熱帶魚群）
    g033: `<g transform="translate(100,60)">
      <polygon points="-45,-58 -20,-58 10,58 -35,58" fill="rgba(255,255,255,0.14)"/>
      <polygon points="15,-58 40,-58 70,58 25,58" fill="rgba(255,255,255,0.12)"/>
      <!-- 閃亮釣線與黃金鉤 -->
      <line x1="2" y1="-58" x2="2" y2="-6" stroke="#FFFFFF" stroke-width="2.4" opacity="0.88"/>
      <path d="M2,-6 L2,8 A9,9 0 0,0 20,8" fill="none" stroke="#FACC15" stroke-width="4" stroke-linecap="round"/>
      <!-- 可愛橘白小丑魚 -->
      <g transform="translate(-26,16)">
        <polygon points="-16,0 -30,-12 -30,12" fill="#FACC15" stroke="#FFFFFF" stroke-width="2.2"/>
        <ellipse cx="0" cy="0" rx="22" ry="15" fill="#FB923C" stroke="#FFFFFF" stroke-width="3"/>
        <rect x="-6" y="-14" width="7" height="28" fill="#FFFFFF" opacity="0.9"/>
        <circle cx="10" cy="-3" r="3" fill="#4A2C2A"/><circle cx="9" cy="-4.2" r="1.1" fill="#FFFFFF"/>
        <ellipse cx="12" cy="4" rx="3" ry="1.8" fill="rgba(251,113,133,0.65)"/>
      </g>
      <!-- 微笑天藍小魚 -->
      <g transform="translate(36,24) scale(0.76)">
        <polygon points="16,0 30,-11 30,11" fill="#BAE6FD" stroke="#FFFFFF" stroke-width="2.2"/>
        <ellipse cx="0" cy="0" rx="21" ry="14" fill="#38BDF8" stroke="#FFFFFF" stroke-width="3"/>
        <circle cx="-9" cy="-3" r="3" fill="#4A2C2A"/><circle cx="-10" cy="-4.2" r="1.1" fill="#FFFFFF"/>
      </g>
      <circle cx="-46" cy="-14" r="5" fill="rgba(255,255,255,0.45)" stroke="#FFFFFF" stroke-width="1.5"/>
      <circle cx="48" cy="-18" r="6.5" fill="rgba(255,255,255,0.45)" stroke="#FFFFFF" stroke-width="1.5"/>
    </g>`,

    // #037 方塊消消樂 Block Blast
    g037: `<g transform="translate(100,60)">
      <rect x="-34" y="-28" width="22" height="22" rx="6" fill="#FB923C" stroke="#FFFFFF" stroke-width="2.5"/>
      <rect x="-12" y="-28" width="22" height="22" rx="6" fill="#FB923C" stroke="#FFFFFF" stroke-width="2.5"/>
      <rect x="-34" y="-6" width="22" height="22" rx="6" fill="#FB923C" stroke="#FFFFFF" stroke-width="2.5"/>
      <rect x="12" y="-16" width="22" height="22" rx="6" fill="#34D399" stroke="#FFFFFF" stroke-width="2.5"/>
      <rect x="-10" y="6" width="22" height="22" rx="6" fill="#60A5FA" stroke="#FFFFFF" stroke-width="2.5"/>
      <rect x="12" y="6" width="22" height="22" rx="6" fill="#60A5FA" stroke="#FFFFFF" stroke-width="2.5"/>
    </g>`,

    // #038 動物過馬路 Crossy Road
    g038: `<g transform="translate(100,64)">
      <rect x="-66" y="4" width="132" height="28" rx="8" fill="#475569" stroke="#FFFFFF" stroke-width="2.5"/>
      <rect x="-50" y="14" width="18" height="8" rx="3" fill="#FFFFFF"/>
      <rect x="-18" y="14" width="18" height="8" rx="3" fill="#FFFFFF"/>
      <rect x="14" y="14" width="18" height="8" rx="3" fill="#FFFFFF"/>
      <rect x="46" y="14" width="14" height="8" rx="3" fill="#FFFFFF"/>
      <g transform="translate(-24,-10)">
        <rect x="-16" y="-16" width="32" height="30" rx="10" fill="#FEF08A" stroke="#FFFFFF" stroke-width="3"/>
        <path d="M-4,-16 L0,-24 L6,-16 Z" fill="#FB7185"/>
        <polygon points="14,-2 23,1 14,5" fill="#F97316"/>
        ${svgCuteFace(-2, -1, 0.72)}
      </g>
      <g transform="translate(26,-4)">
        <rect x="-20" y="-10" width="40" height="22" rx="8" fill="#FB7185" stroke="#FFFFFF" stroke-width="2.5"/>
        <rect x="-12" y="-18" width="22" height="12" rx="5" fill="#BAE6FD" stroke="#FFFFFF" stroke-width="2"/>
        <circle cx="-11" cy="12" r="5" fill="#1E293B"/><circle cx="11" cy="12" r="5" fill="#1E293B"/>
      </g>
    </g>`,

    // #039 一筆畫線救柴犬（萌萌柴犬＋發光粉筆防護罩＋嗡嗡小蜜蜂）
    g039: `<g transform="translate(100,64)">
      <!-- 守護柴犬的發光手繪防護罩 -->
      <path d="M-38,24 Q-44,-30 0,-32 Q44,-30 38,24" fill="rgba(255,255,255,0.22)" stroke="#38BDF8" stroke-width="8" stroke-linecap="round" opacity="0.65"/>
      <path d="M-38,24 Q-44,-30 0,-32 Q44,-30 38,24" fill="none" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round"/>
      <!-- 圓胖柴犬 -->
      <g transform="translate(0,4)">
        <ellipse cx="-16" cy="-14" rx="7" ry="12" fill="#D97706" stroke="#FFFFFF" stroke-width="2" transform="rotate(-18,-16,-14)"/>
        <ellipse cx="16" cy="-14" rx="7" ry="12" fill="#D97706" stroke="#FFFFFF" stroke-width="2" transform="rotate(18,16,-14)"/>
        <circle cx="0" cy="0" r="21" fill="#F59E0B" stroke="#FFFFFF" stroke-width="3"/>
        <ellipse cx="0" cy="7" rx="13" ry="9" fill="#FFFBEB"/>
        <circle cx="-8" cy="-8" r="2.6" fill="#FEF3C7"/><circle cx="8" cy="-8" r="2.6" fill="#FEF3C7"/>
        ${svgCuteFace(0, 1, 0.78)}
        <ellipse cx="0" cy="3" rx="3.4" ry="2.2" fill="#4A2C2A"/>
      </g>
      <!-- 撞上護盾的小蜜蜂 -->
      <g transform="translate(-44,-24) rotate(-12)">
        <ellipse cx="-2" cy="-7" rx="6" ry="4" fill="#E0F2FE" stroke="#38BDF8" stroke-width="1.2"/>
        <ellipse cx="0" cy="0" rx="10" ry="7.5" fill="#FACC15" stroke="#4A2C2A" stroke-width="1.8"/>
        <line x1="-2" y1="-6" x2="-2" y2="6" stroke="#4A2C2A" stroke-width="2.5"/>
        <line x1="3" y1="-6" x2="3" y2="6" stroke="#4A2C2A" stroke-width="2.5"/>
      </g>
      <g transform="translate(46,-18) rotate(14)">
        <ellipse cx="2" cy="-7" rx="6" ry="4" fill="#E0F2FE" stroke="#38BDF8" stroke-width="1.2"/>
        <ellipse cx="0" cy="0" rx="9" ry="7" fill="#FACC15" stroke="#4A2C2A" stroke-width="1.8"/>
        <line x1="-2" y1="-5" x2="-2" y2="5" stroke="#4A2C2A" stroke-width="2.4"/>
      </g>
    </g>`,

    // #041 注音打地鼠
    g041: `<g transform="translate(100,66)">
      <ellipse cx="0" cy="24" rx="46" ry="12" fill="#92400E" opacity="0.45"/>
      <path d="M-24,24 L-24,-6 A24,24 0 0,1 24,-6 L24,24 Z" fill="#B45309" stroke="#FFFFFF" stroke-width="3.5"/>
      <ellipse cx="0" cy="8" rx="13" ry="9" fill="#FEF3C7"/>
      ${svgCuteFace(0, -4, 0.85)}
      <rect x="8" y="-40" width="58" height="28" rx="8" fill="#FEF08A" stroke="#FFFFFF" stroke-width="2.5"/>
      <text x="37" y="-20" font-size="18" font-weight="900" fill="#92400E" text-anchor="middle">ㄅㄆㄇ</text>
    </g>`,

    // #051 貪吃怪獸餅乾加減法（軟萌藍怪獸＋雙塊巧克力餅乾＋數學加號）
    g051: `<g transform="translate(100,64)">
      <g transform="translate(-14,4)">
        <circle cx="0" cy="0" r="26" fill="#38BDF8" stroke="#FFFFFF" stroke-width="3.4"/>
        <circle cx="-9" cy="-10" r="7.5" fill="#FFFFFF" stroke="#4A2C2A" stroke-width="1.6"/>
        <circle cx="9" cy="-10" r="7.5" fill="#FFFFFF" stroke="#4A2C2A" stroke-width="1.6"/>
        <circle cx="-7.5" cy="-10" r="3.4" fill="#4A2C2A"/><circle cx="7.5" cy="-10" r="3.4" fill="#4A2C2A"/>
        <circle cx="-8.8" cy="-11.3" r="1.2" fill="#FFFFFF"/><circle cx="6.2" cy="-11.3" r="1.2" fill="#FFFFFF"/>
        <path d="M-12,4 Q0,17 12,4 Z" fill="#7F1D1D"/>
      </g>
      <!-- 香脆巧克力餅乾 -->
      <g transform="translate(32,-12)">
        <circle cx="0" cy="0" r="16" fill="#D97706" stroke="#FFFFFF" stroke-width="2.8"/>
        <circle cx="-5" cy="-4" r="2.4" fill="#4A2C2A"/><circle cx="5" cy="-2" r="2.2" fill="#4A2C2A"/>
        <circle cx="-2" cy="6" r="2.4" fill="#4A2C2A"/><circle cx="6" cy="5" r="2" fill="#4A2C2A"/>
      </g>
      <g transform="translate(38,18)">
        <circle cx="0" cy="0" r="13" fill="#F59E0B" stroke="#FFFFFF" stroke-width="2.6"/>
        <circle cx="-4" cy="-3" r="2" fill="#4A2C2A"/><circle cx="4" cy="3" r="2.2" fill="#4A2C2A"/>
      </g>
      <text x="-48" y="-14" font-size="22" font-weight="900" fill="#FFFFFF" opacity="0.9">+</text>
    </g>`,

    // #052 披薩主廚學分數（木托盤＋切分黃金起司披薩＋起司拉絲切片）
    g052: `<g transform="translate(100,60)">
      <circle cx="-4" cy="4" r="34" fill="#F59E0B" stroke="#FFFFFF" stroke-width="3.5"/>
      <circle cx="-4" cy="4" r="28" fill="#FEF08A"/>
      <line x1="-32" y1="4" x2="24" y2="4" stroke="#D97706" stroke-width="2.2"/>
      <line x1="-4" y1="-24" x2="-4" y2="32" stroke="#D97706" stroke-width="2.2"/>
      <circle cx="-16" cy="-6" r="5" fill="#EF4444"/><circle cx="-18" cy="14" r="4.8" fill="#EF4444"/>
      <circle cx="8" cy="16" r="5" fill="#EF4444"/>
      <!-- 抽出的 1/4 分數披薩切片 -->
      <g transform="translate(14,-10)">
        <path d="M0,0 L28,0 A28,28 0 0,0 0,-28 Z" fill="#FACC15" stroke="#FFFFFF" stroke-width="2.8"/>
        <path d="M28,0 A28,28 0 0,0 0,-28" fill="none" stroke="#EA580C" stroke-width="6.5" stroke-linecap="round"/>
        <circle cx="11" cy="-10" r="4.5" fill="#EF4444"/>
      </g>
    </g>`,

    // #054 小小收銀員（錢幣）
    g054: `<g transform="translate(100,60)">
      <circle cx="-14" cy="4" r="24" fill="#FACC15" stroke="#FFFFFF" stroke-width="3.5"/>
      <text x="-14" y="11" font-size="18" font-weight="900" fill="#92400E" text-anchor="middle">$50</text>
      <circle cx="20" cy="-8" r="22" fill="#E2E8F0" stroke="#FFFFFF" stroke-width="3"/>
      <text x="20" y="-1" font-size="18" font-weight="900" fill="#334155" text-anchor="middle">$10</text>
    </g>`,

    // #061 動物翻翻樂記憶卡（立體雙翻轉繪本記憶卡＋金星配對光芒）
    g061: `<g transform="translate(100,62)">
      <!-- 背面星紋卡 -->
      <g transform="translate(-32,4) rotate(-12)">
        <rect x="-22" y="-30" width="44" height="60" rx="11" fill="#6366F1" stroke="#FFFFFF" stroke-width="3.2"/>
        <rect x="-15" y="-23" width="30" height="46" rx="7" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2" stroke-dasharray="4 3"/>
        <text x="0" y="7" font-size="24" font-weight="900" fill="#FEF08A" text-anchor="middle">?</text>
      </g>
      <!-- 翻開的萌兔卡 -->
      <g transform="translate(20,0) rotate(8)">
        <rect x="-24" y="-32" width="48" height="64" rx="12" fill="#FFFDF7" stroke="#FFFFFF" stroke-width="3.4"/>
        <ellipse cx="-7" cy="-14" rx="4.5" ry="11" fill="#FFFFFF" stroke="#4A2C2A" stroke-width="1.6"/>
        <ellipse cx="7" cy="-14" rx="4.5" ry="11" fill="#FFFFFF" stroke="#4A2C2A" stroke-width="1.6"/>
        <ellipse cx="-7" cy="-14" rx="2" ry="6.5" fill="#FDA4AF"/><ellipse cx="7" cy="-14" rx="2" ry="6.5" fill="#FDA4AF"/>
        <circle cx="0" cy="6" r="15" fill="#FFF5F8" stroke="#4A2C2A" stroke-width="1.8"/>
        ${svgCuteFace(0, 7, 0.62)}
      </g>
      <path d="M-2,-34 L1,-26 L9,-23 L1,-20 L-2,-12 L-5,-20 L-13,-23 L-5,-26 Z" fill="#FACC15" stroke="#FFFFFF" stroke-width="1.2"/>
    </g>`,

    // #071 魔法鋼琴塊兒歌版（發光彩虹琴鍵＋落鍵音樂軌）
    g071: `<g transform="translate(100,62)">
      <rect x="-48" y="-38" width="96" height="74" rx="12" fill="#1E293B" stroke="#FFFFFF" stroke-width="3.2"/>
      <rect x="-40" y="-30" width="18" height="22" rx="5" fill="#FB7185"/>
      <rect x="-18" y="-12" width="18" height="22" rx="5" fill="#FACC15"/>
      <rect x="4" y="-26" width="18" height="22" rx="5" fill="#38BDF8"/>
      <rect x="26" y="-8" width="14" height="20" rx="5" fill="#A78BFA"/>
      <!-- 底部黑白鋼琴鍵 -->
      <rect x="-42" y="14" width="14" height="18" rx="3" fill="#FFFFFF"/>
      <rect x="-26" y="14" width="14" height="18" rx="3" fill="#FFFFFF"/>
      <rect x="-10" y="14" width="14" height="18" rx="3" fill="#FFFFFF"/>
      <rect x="6" y="14" width="14" height="18" rx="3" fill="#FFFFFF"/>
      <rect x="22" y="14" width="18" height="18" rx="3" fill="#FFFFFF"/>
      <rect x="-31" y="14" width="9" height="11" rx="2" fill="#334155"/>
      <rect x="-15" y="14" width="9" height="11" rx="2" fill="#334155"/>
      <rect x="17" y="14" width="9" height="11" rx="2" fill="#334155"/>
    </g>`,

    // #072 彩虹塗色本
    g072: `<g transform="translate(100,62)">
      <ellipse cx="-6" cy="2" rx="38" ry="28" fill="#FEF3C7" stroke="#FFFFFF" stroke-width="3.5"/>
      <circle cx="-24" cy="-6" r="6.5" fill="#FB7185"/>
      <circle cx="-10" cy="-16" r="6.5" fill="#FACC15"/>
      <circle cx="8" cy="-14" r="6.5" fill="#4ADE80"/>
      <circle cx="18" cy="-1" r="6.5" fill="#38BDF8"/>
      <circle cx="6" cy="14" r="6.5" fill="#A78BFA"/>
      <circle cx="-18" cy="12" r="7" fill="#E0F2FE" stroke="#FFFFFF" stroke-width="2"/>
      <g transform="translate(26,-10) rotate(35)">
        <rect x="-4" y="-22" width="8" height="36" rx="4" fill="#F97316" stroke="#FFFFFF" stroke-width="2"/>
        <path d="M-5,-22 Q0,-34 5,-22 Z" fill="#EC4899"/>
      </g>
    </g>`,

    // #075 夢幻生日蛋糕甜點店（雙層草莓奶油蛋糕＋發光三蠟燭）
    g075: `<g transform="translate(100,66)">
      <ellipse cx="0" cy="26" rx="48" ry="10" fill="rgba(74,44,42,0.18)"/>
      <rect x="-36" y="-2" width="72" height="28" rx="10" fill="#FDE68A" stroke="#FFFFFF" stroke-width="3"/>
      <rect x="-25" y="-22" width="50" height="22" rx="8" fill="#FFFBEB" stroke="#FFFFFF" stroke-width="2.8"/>
      <path d="M-36,4 Q-24,14 -12,4 Q0,14 12,4 Q24,14 36,4 L36,-2 L-36,-2 Z" fill="#FDA4AF"/>
      <rect x="-15" y="-36" width="5" height="14" rx="2" fill="#38BDF8"/>
      <rect x="-2.5" y="-38" width="5" height="16" rx="2" fill="#F472B6"/>
      <rect x="10" y="-36" width="5" height="14" rx="2" fill="#4ADE80"/>
      <ellipse cx="-12.5" cy="-41" rx="3.5" ry="5.5" fill="#FACC15"/>
      <ellipse cx="0" cy="-43" rx="4" ry="6" fill="#FACC15"/>
      <ellipse cx="12.5" cy="-41" rx="3.5" ry="5.5" fill="#FACC15"/>
      ${svgCuteFace(0, 14, 0.72)}
    </g>`,

    // #079 八音彩虹木琴王（七色彩虹木琴排鍵＋微笑敲擊雙木槌＋飛揚音符）
    g079: `<g transform="translate(100,66)">
      <rect x="-56" y="-10" width="112" height="16" rx="6" fill="#B45309" stroke="#FFFFFF" stroke-width="2.4"/>
      <rect x="-50" y="-32" width="13" height="58" rx="6" fill="#FB7185" stroke="#FFFFFF" stroke-width="2.2"/>
      <rect x="-33" y="-29" width="13" height="52" rx="6" fill="#FB923C" stroke="#FFFFFF" stroke-width="2.2"/>
      <rect x="-16" y="-26" width="13" height="46" rx="6" fill="#FACC15" stroke="#FFFFFF" stroke-width="2.2"/>
      <rect x="1" y="-23" width="13" height="40" rx="6" fill="#4ADE80" stroke="#FFFFFF" stroke-width="2.2"/>
      <rect x="18" y="-20" width="13" height="34" rx="6" fill="#38BDF8" stroke="#FFFFFF" stroke-width="2.2"/>
      <rect x="35" y="-17" width="13" height="28" rx="6" fill="#A78BFA" stroke="#FFFFFF" stroke-width="2.2"/>
      <!-- 銀色釘鈕 -->
      <circle cx="-43.5" cy="-22" r="2.2" fill="#FFFFFF"/><circle cx="-26.5" cy="-20" r="2.2" fill="#FFFFFF"/>
      <circle cx="-9.5" cy="-17" r="2.2" fill="#FFFFFF"/><circle cx="7.5" cy="-14" r="2.2" fill="#FFFFFF"/>
      <circle cx="24.5" cy="-11" r="2.2" fill="#FFFFFF"/><circle cx="41.5" cy="-9" r="2.2" fill="#FFFFFF"/>
      <!-- 可愛木槌與音符 -->
      <line x1="-22" y1="-44" x2="2" y2="-16" stroke="#FDE68A" stroke-width="4" stroke-linecap="round"/>
      <circle cx="4" cy="-14" r="7" fill="#F43F5E" stroke="#FFFFFF" stroke-width="2"/>
      <text x="36" y="-30" font-size="18" font-weight="900" fill="#FFFFFF">♪</text>
    </g>`,

    // #087 臺灣夜市撈金魚（燈籠暖光波紋水池＋圓形紙撈網＋優雅金魚）
    g087: `<g transform="translate(100,62)">
      <ellipse cx="0" cy="14" rx="68" ry="30" fill="rgba(56,189,248,0.48)" stroke="#FFFFFF" stroke-width="3"/>
      <ellipse cx="-14" cy="14" rx="34" ry="14" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
      <!-- 優雅紅金魚 -->
      <g transform="translate(-18,12) rotate(-8)">
        <path d="M-12,0 Q-26,-14 -30,-4 Q-24,0 -30,6 Q-26,14 -12,2 Z" fill="#FB923C" stroke="#FFFFFF" stroke-width="1.8"/>
        <ellipse cx="2" cy="0" rx="16" ry="11" fill="#F97316" stroke="#FFFFFF" stroke-width="2.6"/>
        <circle cx="9" cy="-3" r="2.4" fill="#4A2C2A"/><circle cx="8" cy="-4" r="0.9" fill="#FFFFFF"/>
      </g>
      <!-- 夜市紙撈網（圓框＋粉紅握柄） -->
      <g transform="translate(22,-2) rotate(24)">
        <rect x="-4" y="18" width="8" height="24" rx="4" fill="#FB7185" stroke="#FFFFFF" stroke-width="2"/>
        <circle cx="0" cy="0" r="20" fill="rgba(255,255,255,0.58)" stroke="#FB7185" stroke-width="4.5"/>
        <ellipse cx="-6" cy="-6" rx="7" ry="3.5" fill="rgba(255,255,255,0.75)" transform="rotate(-28,-6,-6)"/>
      </g>
      <!-- 夜市小紅燈籠裝飾 -->
      <circle cx="-62" cy="-26" r="10" fill="#EF4444" stroke="#FACC15" stroke-width="2"/>
      <circle cx="62" cy="-26" r="10" fill="#EF4444" stroke="#FACC15" stroke-width="2"/>
    </g>`,

    // #091 井字過三關
    g091: `<g transform="translate(100,60)">
      <rect x="-36" y="-34" width="72" height="68" rx="14" fill="#FFFFFF" opacity="0.94"/>
      <line x1="-12" y1="-26" x2="-12" y2="26" stroke="#CBD5E1" stroke-width="4" stroke-linecap="round"/>
      <line x1="12" y1="-26" x2="12" y2="26" stroke="#CBD5E1" stroke-width="4" stroke-linecap="round"/>
      <line x1="-28" y1="-8" x2="28" y2="-8" stroke="#CBD5E1" stroke-width="4" stroke-linecap="round"/>
      <line x1="-28" y1="10" x2="28" y2="10" stroke="#CBD5E1" stroke-width="4" stroke-linecap="round"/>
      <circle cx="-21" cy="-17" r="6" fill="none" stroke="#FB7185" stroke-width="3.8"/>
      <circle cx="0" cy="1" r="6" fill="none" stroke="#FB7185" stroke-width="3.8"/>
      <circle cx="21" cy="19" r="6" fill="none" stroke="#FB7185" stroke-width="3.8"/>
      <path d="M16,-22 L26,-12 M26,-22 L16,-12" stroke="#38BDF8" stroke-width="3.8" stroke-linecap="round"/>
    </g>`,

    // #092 四子連線
    g092: `<g transform="translate(100,60)">
      <rect x="-38" y="-28" width="76" height="58" rx="12" fill="#2563EB" stroke="#FFFFFF" stroke-width="3.5"/>
      <circle cx="-20" cy="-10" r="8" fill="#FB7185"/><circle cx="0" cy="-10" r="8" fill="#FACC15"/><circle cx="20" cy="-10" r="8" fill="#E0F2FE"/>
      <circle cx="-20" cy="12" r="8" fill="#FACC15"/><circle cx="0" cy="12" r="8" fill="#FB7185"/><circle cx="20" cy="12" r="8" fill="#FB7185"/>
    </g>`,

    // #093 兒童五子棋
    g093: `<g transform="translate(100,60)">
      <rect x="-36" y="-32" width="72" height="64" rx="12" fill="#FDE68A" stroke="#B45309" stroke-width="3.5"/>
      <line x1="-26" y1="-12" x2="26" y2="-12" stroke="#92400E" stroke-width="2"/>
      <line x1="-26" y1="10" x2="26" y2="10" stroke="#92400E" stroke-width="2"/>
      <line x1="-12" y1="-24" x2="-12" y2="24" stroke="#92400E" stroke-width="2"/>
      <line x1="12" y1="-24" x2="12" y2="24" stroke="#92400E" stroke-width="2"/>
      <circle cx="-12" cy="-12" r="9" fill="#1E293B" stroke="#FFFFFF" stroke-width="1.5"/>
      <circle cx="12" cy="10" r="9" fill="#1E293B" stroke="#FFFFFF" stroke-width="1.5"/>
      <circle cx="12" cy="-12" r="9" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.5"/>
      <circle cx="-12" cy="10" r="9" fill="#FFFFFF" stroke="#94A3B8" stroke-width="1.5"/>
    </g>`,

    // #095 糖果寶石消消樂
    g095: `<g transform="translate(100,60)">
      <circle cx="-24" cy="4" r="17" fill="#FB7185" stroke="#FFFFFF" stroke-width="3"/>
      <circle cx="24" cy="4" r="17" fill="#38BDF8" stroke="#FFFFFF" stroke-width="3"/>
      <polygon points="0,-24 20,-4 0,22 -20,-4" fill="#FACC15" stroke="#FFFFFF" stroke-width="3.5"/>
      ${svgCuteFace(0, -3, 0.65)}
    </g>`,

    // #096 泡泡龍
    g096: `<g transform="translate(100,60)">
      <circle cx="-18" cy="-14" r="14" fill="#FB7185" stroke="#FFFFFF" stroke-width="2.8"/>
      <circle cx="10" cy="-16" r="14" fill="#38BDF8" stroke="#FFFFFF" stroke-width="2.8"/>
      <circle cx="-4" cy="8" r="14" fill="#FACC15" stroke="#FFFFFF" stroke-width="2.8"/>
      <circle cx="22" cy="10" r="12" fill="#4ADE80" stroke="#FFFFFF" stroke-width="2.8"/>
    </g>`,

    // #098 太陽系行星大探險
    g098: `<g transform="translate(100,60) rotate(-18)">
      <ellipse cx="0" cy="0" rx="44" ry="13" fill="none" stroke="#FDE68A" stroke-width="6"/>
      <circle cx="0" cy="0" r="23" fill="#F59E0B" stroke="#FFFFFF" stroke-width="3"/>
      <path d="M-44,0 A44,13 0 0,0 44,0" fill="none" stroke="#FCD34D" stroke-width="6"/>
      ${svgCuteFace(0, 1, 0.72)}
    </g>`,

    // #100 恐龍化石考古
    g100: `<g transform="translate(100,62)">
      <ellipse cx="-8" cy="14" rx="22" ry="18" fill="#4ADE80" stroke="#FFFFFF" stroke-width="3"/>
      <circle cx="8" cy="-12" r="19" fill="#4ADE80" stroke="#FFFFFF" stroke-width="3.2"/>
      <polygon points="-8,-26 -2,-34 2,-24" fill="#FACC15"/>
      <polygon points="-16,-16 -24,-22 -14,-10" fill="#FACC15"/>
      ${svgCuteFace(10, -11, 0.72)}
      <circle cx="-30" cy="-14" r="13" fill="rgba(255,255,255,0.65)" stroke="#F59E0B" stroke-width="4"/>
      <line x1="-40" y1="-4" x2="-48" y2="6" stroke="#B45309" stroke-width="5" stroke-linecap="round"/>
    </g>`,

    // #101 霓虹城市 3D 跑酷王
    g101: `<g>
      <rect x="0" y="0" width="200" height="118" fill="#0B1226"/>
      <rect x="14" y="24" width="32" height="94" fill="#1E293B" stroke="#38BDF8" stroke-width="1.5"/>
      <rect x="20" y="34" width="7" height="7" fill="#FDE047"/><rect x="33" y="34" width="7" height="7" fill="#38BDF8"/>
      <rect x="20" y="48" width="7" height="7" fill="#FB7185"/><rect x="33" y="48" width="7" height="7" fill="#FDE047"/>
      <rect x="152" y="18" width="36" height="100" fill="#1E293B" stroke="#F472B6" stroke-width="1.5"/>
      <rect x="159" y="28" width="8" height="7" fill="#38BDF8"/><rect x="172" y="28" width="8" height="7" fill="#FDE047"/>
      <rect x="159" y="42" width="8" height="7" fill="#FDE047"/><rect x="172" y="42" width="8" height="7" fill="#38BDF8"/>
      <polygon points="48,118 82,66 118,66 152,118" fill="#172554" opacity="0.9"/>
      <polygon points="100,26 124,36 134,60 124,84 100,94 76,84 66,60 76,36" fill="none" stroke="#38BDF8" stroke-width="4.5"/>
      <polygon points="100,26 124,36 134,60 124,84 100,94 76,84 66,60 76,36" fill="none" stroke="#E0F2FE" stroke-width="2"/>
      <path d="M58,116 Q88,92 100,66" stroke="#FB923C" stroke-width="7" fill="none" stroke-linecap="round"/>
      <path d="M58,116 Q88,92 100,66" stroke="#FEF08A" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <g transform="translate(100,58)">
        <circle cx="0" cy="-10" r="8" fill="#FACC15" stroke="#FFFFFF" stroke-width="2"/>
        <rect x="-6" y="-2" width="12" height="15" rx="5" fill="#FACC15" stroke="#FFFFFF" stroke-width="1.8"/>
        <line x1="-6" y1="2" x2="-15" y2="-3" stroke="#FACC15" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="6" y1="2" x2="15" y2="-3" stroke="#FACC15" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="-3" y1="13" x2="-8" y2="23" stroke="#FACC15" stroke-width="4.5" stroke-linecap="round"/>
        <line x1="3" y1="13" x2="9" y2="21" stroke="#FACC15" stroke-width="4.5" stroke-linecap="round"/>
      </g>
    </g>`,

    // #102 拍拍魔法烤雞王（陽光木樑廚房＋金黃 3D 烤雞＋綠色轉換箭頭＋閃亮金幣＋拍拍手）
    g102: `<g>
      <rect x="0" y="0" width="200" height="118" fill="#FEF3C7"/>
      <!-- 斜頂木樑與暖陽背景 -->
      <polygon points="0,0 200,0 200,72 0,72" fill="#FDE68A" opacity="0.55"/>
      <line x1="28" y1="0" x2="72" y2="42" stroke="#78350F" stroke-width="4" opacity="0.55"/>
      <line x1="92" y1="0" x2="128" y2="34" stroke="#78350F" stroke-width="4" opacity="0.55"/>
      <line x1="150" y1="0" x2="180" y2="28" stroke="#78350F" stroke-width="4" opacity="0.55"/>
      <!-- 遠景珊瑚紅門框與薄荷綠轉換櫃＋黃色倒三角 -->
      <rect x="114" y="22" width="32" height="48" rx="3" fill="#EA580C" opacity="0.82"/>
      <rect x="120" y="34" width="20" height="36" rx="2" fill="#6EE7B7"/>
      <polygon points="122,12 138,12 130,24" fill="#FACC15" stroke="#92400E" stroke-width="1.8"/>
      <!-- 溫暖反光原木中島桌 -->
      <polygon points="36,68 164,68 200,118 0,118" fill="#D97706"/>
      <polygon points="48,68 152,68 178,118 22,118" fill="#F59E0B" opacity="0.65"/>
      <!-- 烤雞柔和底影 -->
      <ellipse cx="94" cy="92" rx="44" ry="11" fill="rgba(92,34,14,0.36)"/>
      <!-- 超立體金黃酥脆烤雞 -->
      <g transform="translate(92,72)">
        <!-- 遠端雞腿 -->
        <ellipse cx="-16" cy="-10" rx="18" ry="11" fill="#B45309" transform="rotate(-18,-16,-10)"/>
        <!-- 飽滿烤雞主體 -->
        <ellipse cx="2" cy="0" rx="34" ry="22" fill="#EA580C" stroke="#FFFFFF" stroke-width="2.6"/>
        <ellipse cx="-4" cy="-5" rx="26" ry="15" fill="#F59E0B"/>
        <ellipse cx="-10" cy="-10" rx="14" ry="6" fill="rgba(255,250,224,0.68)" transform="rotate(-14,-10,-10)"/>
        <!-- 近端大雞腿＋白色法式紙褲腳 -->
        <g transform="translate(-16,10) rotate(10)">
          <rect x="-26" y="-4" width="16" height="8" rx="4" fill="#FFFBEB" stroke="#B45309" stroke-width="1.2"/>
          <polygon points="-24,-7 -32,-10 -29,0 -32,10 -24,7" fill="#FFFFFF" stroke="#E5E7EB" stroke-width="1"/>
          <ellipse cx="2" cy="0" rx="18" ry="11" fill="#F97316" stroke="#FFFFFF" stroke-width="2"/>
          <ellipse cx="0" cy="-4" rx="9" ry="3.5" fill="rgba(255,250,224,0.55)"/>
        </g>
        <!-- 近端雞翅 -->
        <ellipse cx="20" cy="6" rx="13" ry="7" fill="#D97706" stroke="#FFFFFF" stroke-width="1.6" transform="rotate(-12,20,6)"/>
        <!-- 迷迭香與檸檬片點綴 -->
        <ellipse cx="32" cy="15" rx="8" ry="4.5" fill="#FDE047" stroke="#FFFFFF" stroke-width="1.2"/>
        <ellipse cx="-30" cy="18" rx="7" ry="3.5" fill="#22C55E"/>
      </g>
      <!-- 右側動感拍拍光波與閃亮金幣 -->
      <circle cx="136" cy="58" r="14" fill="none" stroke="#FEF08A" stroke-width="2.8" stroke-dasharray="6 4"/>
      <circle cx="52" cy="40" r="10" fill="#FACC15" stroke="#FFFFFF" stroke-width="2"/>
      <circle cx="66" cy="28" r="7.5" fill="#FDE047" stroke="#FFFFFF" stroke-width="1.8"/>
      <path d="M148,40 L151,46 L157,49 L151,52 L148,58 L145,52 L139,49 L145,46 Z" fill="#FFFFFF"/>
      <text x="158" y="84" font-size="28" text-anchor="middle">🖐️</text>
    </g>`
  };

  window.KidsCardArt = {
    buildBannerSVG(game) {
      const gid = String((game && game.id) || 'card').replace(/[^A-Za-z0-9_-]/g, '');
      const customHero = CUSTOM_HERO_SVG[game.id];
      const safeIcon = (window.KidsSprites && window.KidsSprites.isBrokenGlyph(game.icon))
        ? '🌟'
        : (game.icon || '🎮');

      const isFullScene = game.id === 'g101' || game.id === 'g102';
      const isG101 = isFullScene;
      const backdrop = isFullScene ? '' : buildCategoryBackdrop(game.category);

      const heroMarkup = customHero || `
        <g class="svg-hero-icon" transform="translate(100, 62)">
          <!-- Toca Boca × 皮克斯厚實白邊光澤立體貼紙底座 -->
          <ellipse cx="0" cy="34" rx="34" ry="8" fill="rgba(74, 44, 42, 0.16)"/>
          <circle cx="0" cy="5.5" r="38" fill="rgba(74, 44, 42, 0.15)"/>
          <circle cx="0" cy="1" r="38" fill="url(#ca-badge-${gid})" stroke="#FFFFFF" stroke-width="5"/>
          <circle cx="0" cy="1" r="33" fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="1.6"/>
          <ellipse cx="-13" cy="-18" rx="14" ry="6.2" fill="rgba(255,255,255,0.88)" transform="rotate(-24,-13,-18)"/>
          <circle cx="2" cy="-24" r="2.6" fill="rgba(255,255,255,0.82)"/>
          <path d="M12,30 A32,32 0 0,0 30,10" fill="none" stroke="rgba(255,252,240,0.65)" stroke-width="3" stroke-linecap="round"/>
          <text x="0" y="3" font-size="45" text-anchor="middle" dominant-baseline="central"
            font-family="'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif">${safeIcon}</text>
        </g>
      `;

      return `
        <svg class="card-art-svg" viewBox="0 0 200 118" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          <defs>
            <radialGradient id="ca-sun-${gid}" cx="22%" cy="14%" r="72%">
              <stop offset="0%" stop-color="rgba(255,253,235,0.44)"/>
              <stop offset="52%" stop-color="rgba(255,255,255,0.10)"/>
              <stop offset="100%" stop-color="rgba(255,255,255,0)"/>
            </radialGradient>
            <linearGradient id="ca-sheen-${gid}" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stop-color="rgba(255,255,255,0.28)"/>
              <stop offset="38%" stop-color="rgba(255,255,255,0)"/>
              <stop offset="100%" stop-color="rgba(74,44,42,0.08)"/>
            </linearGradient>
            <radialGradient id="ca-badge-${gid}" cx="32%" cy="24%" r="74%">
              <stop offset="0%" stop-color="rgba(255,255,255,0.96)"/>
              <stop offset="68%" stop-color="rgba(255,253,247,0.80)"/>
              <stop offset="100%" stop-color="rgba(254,243,199,0.72)"/>
            </radialGradient>
          </defs>
          ${backdrop}
          ${isG101 ? '' : `
            <!-- 電影級柔光斜射高光層與繪本四角星芒 -->
            <rect x="0" y="0" width="200" height="118" fill="url(#ca-sun-${gid})"/>
            <path d="M24,44 L27,50 L33,53 L27,56 L24,62 L21,56 L15,53 L21,50 Z" fill="rgba(255,255,255,0.88)"/>
            <path d="M170,62 L172,66 L176,68 L172,70 L170,74 L168,70 L164,68 L168,66 Z" fill="rgba(255,255,255,0.84)"/>
            <circle cx="164" cy="28" r="2.6" fill="rgba(255,255,255,0.72)"/>
          `}
          ${heroMarkup}
          ${isG101
            ? `<polygon points="0,0 76,0 32,118 0,118" fill="rgba(56,189,248,0.08)"/>`
            : `<rect x="0" y="0" width="200" height="118" fill="url(#ca-sheen-${gid})"/>
               <path d="M-8,18 Q58,-12 124,8 L112,24 Q52,6 -8,32 Z" fill="rgba(255,255,255,0.14)"/>`
          }
        </svg>
      `;
    }
  };
})();
