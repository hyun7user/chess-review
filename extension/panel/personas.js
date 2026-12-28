// 체순이(Chesuni) 페르소나·표정 매핑.
// coach.js / trainer.js / 앱 UI 에서 공용으로 쓰는 순수 모듈 (브라우저·Node 모두 안전).

export const PERSONAS = ['default', 'chesuni-mild', 'chesuni-spicy'];

export const PERSONA_META = {
  default: { label: '기본', isCharacter: false },
  'chesuni-mild': { label: '체순이 (순한맛)', isCharacter: true, track: 'mild' },
  'chesuni-spicy': { label: '체순이 (매운맛)', isCharacter: true, track: 'spicy' },
};

export function isChesuni(persona) {
  return persona === 'chesuni-mild' || persona === 'chesuni-spicy';
}

export function moodFor(cls, info = {}) {
  const c = String(cls || '').toLowerCase();
  if (info?.deliveredMate || c === 'brilliant' || c === 'great') return 'brilliant';
  if (info?.allowedMate || c === 'blunder') return 'panic';
  if (c === 'best' || c === 'excellent') return 'happy';
  if (c === 'book') return 'book';
  if (c === 'tricky' || c === 'good') return 'smug';
  if (c === 'inaccuracy' || c === 'mistake' || c === 'miss') return 'sweat';
  return 'smug';
}

export const SPRITE_GROUPS = {
  smug: ['smug', 'smug_2'],
  brilliant: ['brilliant', 'brilliant_2', 'brilliant_bishop'],
  happy: ['happy', 'happy_2', 'happy_3'],
  book: ['book', 'book_2'],
  sweat: ['sweat', 'sweat_2', 'miss'],
  panic: ['panic', 'panic_2', 'stalemate'],
};
export const AVATAR_SPRITES = Object.values(SPRITE_GROUPS).flat();

const BASE_MOODS = ['smug', 'brilliant', 'happy', 'book', 'sweat', 'panic'];

export function baseMoodOfSprite(spriteId) {
  const map = {
    brilliant_bishop: 'brilliant',
    happy_3: 'happy',
    miss: 'sweat',
    stalemate: 'panic',
  };
  const id = String(spriteId || 'smug');
  const base = map[id] || id.replace(/_2$/, '');
  return BASE_MOODS.includes(base) ? base : 'smug';
}

export function spriteFor(mood, info = {}, ply = 0, cls = '') {
  const m = BASE_MOODS.includes(mood) ? mood : 'smug';
  const c = String(cls || '').toLowerCase();
  const idx = Math.abs(Number(ply) || 0);
  if (info?.isStalemate) return 'stalemate';
  if (c === 'miss') return 'miss';
  const isBishopSac = info?.sacType === 'b' || info?.sacKo === '비숍';
  const isBishopTactic = info?.pieceKo === '비숍' && (info?.givesCheck || info?.fork?.isFork);
  if ((m === 'brilliant' && isBishopSac) || ((c === 'best' || c === 'brilliant') && isBishopTactic)) {
    return 'brilliant_bishop';
  }
  if (m === 'brilliant') {
    if (info?.sacType === 'r' || info?.sacKo === '룩') return 'brilliant';
    if (info?.sacType === 'q' || info?.sacKo === '퀸' || info?.deliveredMate) return 'brilliant_2';
    return idx % 2 ? 'brilliant_2' : 'brilliant';
  }
  if (m === 'happy') return SPRITE_GROUPS.happy[idx % SPRITE_GROUPS.happy.length];
  return idx % 2 ? `${m}_2` : m;
}

export function avatarWebpUrl(spriteId) {
  return `./characters/chesuni/${spriteId}.webp`;
}

// ---------- 인라인 SVG 아바타 (실제 체순이 디자인: 좌우 반반 염색 단발 + 아호게) ----------

const EXPRESSIONS = {
  brilliant: () => {
    const starEye = (cx) => `
      <ellipse cx="${cx}" cy="59" rx="6.4" ry="7.4" fill="#67b8a8" stroke="#2b2d35" stroke-width="1.2"/>
      <path d="M${cx} 53.8 L${cx + 1.5} 57.3 L${cx + 5} 59 L${cx + 1.5} 60.7 L${cx} 64.2 L${cx - 1.5} 60.7 L${cx - 5} 59 L${cx - 1.5} 57.3 Z" fill="#fffdf2"/>`;
    return `
      <g>
        ${starEye(53)}${starEye(75)}
        <path d="M43 43.5 L44.1 46.3 L47 47.4 L44.1 48.5 L43 51.3 L41.9 48.5 L39 47.4 L41.9 46.3 Z" fill="#fff3b0"/>
        <path d="M88 42 L88.8 44.4 L91.2 45.2 L88.8 46 L88 48.4 L87.2 46 L84.8 45.2 L87.2 44.4 Z" fill="#fff3b0"/>
        <path d="M55 71 Q64 82.5 73 71 Q64 75 55 71 Z" fill="#632f3a"/>
        <path d="M59 76.2 Q64 80 69 76.2 Q64 78 59 76.2 Z" fill="#f09ab0"/>
      </g>`;
  },

  happy: () => `
    <g>
      <path d="M46 60 Q53 51 60 60" fill="none" stroke="#67b8a8" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M68 60 Q75 51 82 60" fill="none" stroke="#67b8a8" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M46 60 Q53 53 60 60" fill="none" stroke="#2b2d35" stroke-width="0.9" stroke-linecap="round" opacity="0.5"/>
      <path d="M68 60 Q75 53 82 60" fill="none" stroke="#2b2d35" stroke-width="0.9" stroke-linecap="round" opacity="0.5"/>
      <path d="M55 71 Q64 81 73 71 Z" fill="#fffdf7" stroke="#632f3a" stroke-width="1.4" stroke-linejoin="round"/>
      <path d="M59 76 Q64 78 69 76" fill="none" stroke="#e5b4bb" stroke-width="0.9" stroke-linecap="round"/>
    </g>`,

  book: () => `
    <g>
      <path d="M46 50.5 Q53 47.8 59 50.5" fill="none" stroke="#2b2d35" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M69 50.5 Q75 47.8 82 50.5" fill="none" stroke="#2b2d35" stroke-width="1.6" stroke-linecap="round"/>
      <ellipse cx="53" cy="58.5" rx="7" ry="8" fill="#fffdf7" stroke="#2b2d35" stroke-width="1.2"/>
      <ellipse cx="53" cy="59.5" rx="4.7" ry="5.5" fill="#67b8a8"/>
      <circle cx="51.5" cy="57" r="1.7" fill="#fff"/>
      <ellipse cx="75" cy="58.5" rx="7" ry="8" fill="#fffdf7" stroke="#2b2d35" stroke-width="1.2"/>
      <ellipse cx="75" cy="59.5" rx="4.7" ry="5.5" fill="#67b8a8"/>
      <circle cx="73.5" cy="57" r="1.7" fill="#fff"/>
      <circle cx="64" cy="75.5" r="2.3" fill="#632f3a"/>
      <g transform="rotate(-7 94 99)">
        <path d="M82 92 Q88 89 94 92 L94 104 Q88 101 82 104 Z" fill="#f3f1eb" stroke="#2b2d35" stroke-width="1"/>
        <path d="M94 92 Q100 89 106 92 L106 104 Q100 101 94 104 Z" fill="#e0dbcf" stroke="#2b2d35" stroke-width="1"/>
        <path d="M94 92 L94 104" stroke="#2b2d35" stroke-width="1"/>
        <path d="M85 95 L91 95 M85 98 L91 98 M97 95 L103 95 M97 98 L103 98" fill="none" stroke="#8f93a0" stroke-width="0.9" stroke-linecap="round"/>
      </g>
    </g>`,

  smug: () => `
    <g>
      <path d="M46 58 Q53 55.5 60 58 Q57 64.5 53 64.5 Q49 64.5 46 58 Z" fill="#67b8a8"/>
      <path d="M45.5 57.5 L60.5 57.5" fill="none" stroke="#2b2d35" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="54.5" cy="60.5" r="1.2" fill="#fff" opacity="0.8"/>
      <path d="M68 58 Q75 55.5 82 58 Q79 64.5 75 64.5 Q71 64.5 68 58 Z" fill="#67b8a8"/>
      <path d="M67.5 57.5 L82.5 57.5" fill="none" stroke="#2b2d35" stroke-width="2.2" stroke-linecap="round"/>
      <circle cx="76.5" cy="60.5" r="1.2" fill="#fff" opacity="0.8"/>
      <path d="M47 50.5 Q53 49.5 59 51" fill="none" stroke="#2b2d35" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M69 51 Q75 49.5 81 50.5" fill="none" stroke="#2b2d35" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M57 73 Q65 79 74 71.5" fill="none" stroke="#632f3a" stroke-width="2.2" stroke-linecap="round"/>
    </g>`,

  sweat: () => `
    <g>
      <path d="M46 52.5 Q52 50 59 49" fill="none" stroke="#2b2d35" stroke-width="2" stroke-linecap="round"/>
      <path d="M69 49 Q76 50 82 52.5" fill="none" stroke="#2b2d35" stroke-width="2" stroke-linecap="round"/>
      <ellipse cx="53" cy="59.5" rx="5.3" ry="6" fill="#67b8a8" stroke="#2b2d35" stroke-width="1.1"/>
      <circle cx="51.8" cy="57.2" r="1.5" fill="#fff"/>
      <ellipse cx="75" cy="59.5" rx="5.3" ry="6" fill="#67b8a8" stroke="#2b2d35" stroke-width="1.1"/>
      <circle cx="73.8" cy="57.2" r="1.5" fill="#fff"/>
      <path d="M88 42 C88 42 83.5 49 83.5 52.5 A4.5 4.5 0 0 0 92.5 52.5 C92.5 49 88 42 88 42 Z" fill="#8fd0f2" stroke="#56a8dc" stroke-width="1"/>
      <path d="M85.5 52.5 Q86 54.5 88 55" fill="none" stroke="#d9f1ff" stroke-width="1" stroke-linecap="round"/>
      <path d="M55 75 Q59.5 71 64 75 T73 75" fill="none" stroke="#632f3a" stroke-width="2.2" stroke-linecap="round"/>
    </g>`,

  panic: () => `
    <g>
      <path d="M46 49 Q53 45 59 48" fill="none" stroke="#2b2d35" stroke-width="2" stroke-linecap="round"/>
      <path d="M69 48 Q75 45 82 49" fill="none" stroke="#2b2d35" stroke-width="2" stroke-linecap="round"/>
      <circle cx="53" cy="59" r="7.8" fill="#fffdf7" stroke="#2b2d35" stroke-width="1.3"/>
      <path d="M53 59 C53 57.2 55.8 57.2 55.8 59 C55.8 61.4 50.2 61.4 50.2 59 C50.2 55.4 57.4 55.4 57.4 59" fill="none" stroke="#67b8a8" stroke-width="1.7" stroke-linecap="round"/>
      <circle cx="75" cy="59" r="7.8" fill="#fffdf7" stroke="#2b2d35" stroke-width="1.3"/>
      <path d="M75 59 C75 57.2 77.8 57.2 77.8 59 C77.8 61.4 72.2 61.4 72.2 59 C72.2 55.4 79.4 55.4 79.4 59" fill="none" stroke="#67b8a8" stroke-width="1.7" stroke-linecap="round"/>
      <path d="M42 42 C42 42 38 48 38 51 A4 4 0 0 0 46 51 C46 48 42 42 42 42 Z" fill="#8fd0f2" stroke="#56a8dc" stroke-width="1"/>
      <path d="M91 41 C91 41 87.5 46.5 87.5 49 A3.5 3.5 0 0 0 94.5 49 C94.5 46.5 91 41 91 41 Z" fill="#8fd0f2" stroke="#56a8dc" stroke-width="1"/>
      <path d="M94 54 C94 54 91.5 57.5 91.5 59.5 A2.5 2.5 0 0 0 96.5 59.5 C96.5 57.5 94 54 94 54 Z" fill="#8fd0f2" stroke="#56a8dc" stroke-width="0.9"/>
      <ellipse cx="64" cy="76" rx="6.2" ry="7.6" fill="#5d2a35"/>
      <ellipse cx="64" cy="79" rx="3.2" ry="2.6" fill="#ef8fa5"/>
    </g>`,
};

function buildAvatarSvg(mood) {
  const key = EXPRESSIONS[mood] ? mood : 'smug';
  const expression = EXPRESSIONS[key]();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128" width="128" height="128" role="img" aria-label="Chesuni ${key}">
<defs>
  <radialGradient id="cs-bg" cx="50%" cy="36%" r="72%">
    <stop offset="0" stop-color="#30323b"/>
    <stop offset="1" stop-color="#232429"/>
  </radialGradient>
  <linearGradient id="cs-hair-l" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#383b46"/>
    <stop offset="1" stop-color="#2b2d35"/>
  </linearGradient>
  <linearGradient id="cs-hair-r" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#fbf8f1"/>
    <stop offset="1" stop-color="#f0ece3"/>
  </linearGradient>
  <clipPath id="cs-bob">
    <path d="M64 17 C41 17 33 36 33 58 C33 73 36 83 43 89 L49 83 C45 75 44 65 46 55 C50 41 58 37 64 37 C70 37 78 41 82 55 C84 65 83 75 79 83 L85 89 C92 83 95 73 95 58 C95 36 87 17 64 17 Z"/>
  </clipPath>
</defs>
<circle cx="64" cy="64" r="62" fill="#232429" stroke="#3d404a" stroke-width="2"/>
<circle cx="64" cy="64" r="59" fill="url(#cs-bg)" opacity="0.9"/>
<g clip-path="url(#cs-bob)">
  <rect x="28" y="12" width="36" height="82" fill="url(#cs-hair-l)"/>
  <rect x="64" y="12" width="36" height="82" fill="url(#cs-hair-r)"/>
</g>
<path d="M64 18 C62 10 56 6 50 8 C56 9 60 13 61 19 Z" fill="#f0ece3" stroke="#cfc8ba" stroke-width="0.8" stroke-linejoin="round"/>
<rect x="56" y="79" width="16" height="16" rx="7" fill="#ecc7b5"/>
<ellipse cx="64" cy="59" rx="21.5" ry="23.5" fill="#f8dfd0"/>
<path d="M64 21 C49 21 41 31 39 47 C44 36 54 31 64 31 Z" fill="#2b2d35"/>
<path d="M64 21 C79 21 87 31 89 47 C84 36 74 31 64 31 Z" fill="#f0ece3"/>
<path d="M64 21 L64 31" stroke="#c9c2b5" stroke-width="1" opacity="0.6"/>
<path d="M39 46 C36 58 37 71 42 80 L47 76 C43 68 42 58 44 48 Z" fill="#2b2d35"/>
<path d="M89 46 C92 58 91 71 86 80 L81 76 C85 68 86 58 84 48 Z" fill="#f0ece3"/>
<ellipse cx="42" cy="62" rx="3" ry="5" fill="#f2d2c0"/>
<ellipse cx="86" cy="62" rx="3" ry="5" fill="#f2d2c0"/>
<path d="M21 128 C23 106 39 94 64 94 C89 94 105 106 107 128 Z" fill="#262830"/>
<path d="M29 111 C32 117 34 122 35 128" fill="none" stroke="#f3f1eb" stroke-width="2.4" stroke-linecap="round"/>
<path d="M99 111 C96 117 94 122 93 128" fill="none" stroke="#f3f1eb" stroke-width="2.4" stroke-linecap="round"/>
<path d="M52 95 L64 114 L76 95 Z" fill="#f3f1eb"/>
<path d="M52 95 L60 128 L64 114 Z" fill="#1e2027"/>
<path d="M76 95 L68 128 L64 114 Z" fill="#1e2027"/>
<path d="M64 114 L64 128" stroke="#9ba1b2" stroke-width="1.6" stroke-dasharray="2.5 2.5"/>
<ellipse cx="48" cy="69" rx="5.2" ry="2.6" fill="#f09ab0" opacity="0.55" transform="rotate(-12 48 69)"/>
<ellipse cx="80" cy="69" rx="5.2" ry="2.6" fill="#f09ab0" opacity="0.55" transform="rotate(12 80 69)"/>
${expression}
</svg>`;
}

const avatarUrls = new Map();
export function avatarSvgDataUrl(mood) {
  if (!avatarUrls.has(mood)) {
    avatarUrls.set(mood, 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(buildAvatarSvg(mood)));
  }
  return avatarUrls.get(mood);
}

// 내장 그림을 즉시 보여 주고, 선택형 WebP는 표정마다 한 번만 확인한다.
// 실패한 스프라이트는 캐시에서 지워 다음 기회에 다시 시도할 수 있게 한다.
const webpChecks = new Map();
export function preloadWebp(spriteId) {
  const sprite = String(spriteId || 'smug');
  if (!webpChecks.has(sprite)) {
    if (typeof Image === 'undefined') return Promise.resolve(null);
    const probe = new Image();
    webpChecks.set(sprite, new Promise(resolve => {
      probe.onload = () => resolve(probe.src);
      probe.onerror = () => {
        webpChecks.delete(sprite);
        resolve(null);
      };
      probe.src = avatarWebpUrl(sprite);
    }));
  }
  return webpChecks.get(sprite);
}

let reqSeq = 0;
export function setAvatar(img, spriteId) {
  if (!img) return;
  const sprite = String(spriteId || 'smug');
  const baseMood = baseMoodOfSprite(sprite);
  let req = '';
  if (img.dataset) {
    req = String(++reqSeq);
    img.dataset.sprite = sprite;
    img.dataset.avatarReq = req;
    img.dataset.avatarFallback = '';
  }
  const fallbackUrl = avatarSvgDataUrl(baseMood);
  img.onerror = () => {
    // WebP 표시 실패 시 SVG로 한 번만 폴백한다. (무한 루프 방지)
    if (!img.dataset) return;
    if (img.dataset.avatarFallback === '1') return;
    if (typeof img.src === 'string' && img.src.startsWith('data:image/svg+xml')) return;
    img.dataset.avatarFallback = '1';
    img.onerror = null;
    img.src = avatarSvgDataUrl(baseMoodOfSprite(img.dataset.sprite || sprite));
  };
  img.src = fallbackUrl;
  preloadWebp(sprite).then(url => {
    if (!url) return;
    if (!img.dataset) return;
    if (img.dataset.sprite === sprite && img.dataset.avatarReq === req && img.dataset.avatarFallback !== '1') {
      img.src = url;
    }
  });
}

export function openingEasterEgg(openingName) {
  const name = String(openingName || '');
  // 구체 변형을 상위 오프닝보다 먼저 검사한다. (예: 시실리안 알라핀)
  if (/alapin/i.test(name)) return { key: 'opening_alapin', ko: '알라핀' };
  if (/caro[- ]?kann/i.test(name)) return { key: 'opening_carokann', ko: '카로칸' };
  if (/petrov|petroff|russian/i.test(name)) return { key: 'opening_petrov', ko: '페트로프' };
  if (/scandinavian/i.test(name)) return { key: 'opening_scandinavian', ko: '스칸디' };
  if (/queen'?s gambit/i.test(name)) return { key: 'opening_qg', ko: '퀸즈갬빗' };
  if (/ruy lopez|spanish/i.test(name)) return { key: 'opening_spanish', ko: '스페니시' };
  if (/london/i.test(name)) return { key: 'opening_london', ko: '런던', pyung: '런평...' };
  if (/french/i.test(name)) return { key: 'opening_french', ko: '프렌치', pyung: '프평...' };
  if (/sicilian/i.test(name)) return { key: 'opening_sicilian', ko: '시실리안' };
  if (/indian/i.test(name)) return { key: 'opening_indian', ko: '인디언' };
  if (/italian/i.test(name)) return { key: 'opening_italian', ko: '이탈리안' };
  return null;
}

function josa(word, batchim, noBatchim) {
  const s = String(word || '');
  if (!s) return s;
  const code = s.charCodeAt(s.length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const jong = (code - 0xac00) % 28;
    return s + (jong ? batchim : noBatchim);
  }
  return s + noBatchim;
}

function isNum(v) {
  return v !== null && v !== undefined && Number.isFinite(Number(v));
}


function pick(pool, ply) {
  return pool[Math.abs(Number(ply) || 0) % pool.length];
}

const BANMAL_RULES = [
  [/이 수로 체크메이트가 완성됩니다\./g, '이 수로 체크메이트야!'],
  [/강제 체크메이트(\(M\d+\))?를 허용했습니다\./g, '강제 체크메이트$1를 내줘버렸어.'],
  [/지키고 룩을 전개했습니다\./g, '지키고 룩까지 꺼냈어.'],
  [/승격시켜 전력을 높였습니다\./g, '승격시켜서 화력을 확 올렸어.'],
  [/승격시켰습니다\./g, '승격시켰어.'],
  [/떨어졌습니다/g, '떨어졌어'],
  [/하락했습니다/g, '떨어졌어'],
  [/놓쳤습니다/g, '놓쳤어'],
  [/있었습니다/g, '있었어'],
  [/있습니다/g, '있어'],
  [/못했습니다/g, '못했어'],
  [/무너졌습니다/g, '무너졌어'],
  [/걸었습니다/g, '걸었어'],
  [/포획했습니다/g, '잡았어'],
  [/유지했습니다/g, '지켰어'],
  [/붙잡았습니다/g, '붙잡았어'],
  [/허용했습니다/g, '허용했어'],
  [/예상됩니다/g, '나올 각이야'],
  [/완성됩니다/g, '끝나'],
  [/이어집니다/g, '이어져'],
  [/이어갑니다/g, '이어가는 중이야'],
  [/만듭니다/g, '만들어'],
  [/취합니다/g, '챙겨'],
  [/압박합니다/g, '압박해'],
  [/강제합니다/g, '강제해'],
  [/이끕니다/g, '이끌어'],
  [/수순이었습니다/g, '수순이었어'],
  [/수였습니다/g, '수였어'],
  [/한 수입니다/g, '한 수야'],
  [/수입니다/g, '수야'],
  [/최선 응수는 ([^\s.]+)입니다\./g, '최선 응수는 $1 쪽이야.'],
  [/했습니다\./g, '했어.'],
  [/였습니다\./g, '였어.'],
  [/였습니다/g, '였어'],
];

// 실제 coach.js 문장 어미만 안전하게 반말로 바꾼다.
function banmalPoliteEndings(text) {
  const hasBatchim = (ch) => {
    const code = String(ch || '').charCodeAt(0);
    if (code < 0xac00 || code > 0xd7a3) return false;
    return (code - 0xac00) % 28 !== 0;
  };
  let out = text;
  // ~입니다. → 앞 글자 받침에 따라 이야./야.
  out = out.replace(/입니다\./g, (match, offset, str) => {
    return hasBatchim(str[offset - 1]) ? '이야.' : '야.';
  });
  // ~합니다. → ~해.
  out = out.replace(/([가-힣]+)합니다\./g, '$1해.');
  // ~습니다. → 어미 모음에 맞춰 ~아./~어.
  out = out.replace(/([가-힣]+)습니다\./g, (match, stem) => {
    const code = stem.charCodeAt(stem.length - 1);
    const vowel = Math.floor(((code - 0xac00) % 588) / 28);
    const aLike = vowel === 0 || vowel === 1 || vowel === 2 || vowel === 8 || vowel === 9;
    return `${stem}${aLike ? '아' : '어'}.`;
  });
  return out;
}

export function toBanmal(text, { spicy = false } = {}) {
  let out = String(text || '');
  for (const [re, rep] of BANMAL_RULES) out = out.replace(re, rep);
  out = banmalPoliteEndings(out);
  return out;
}

function chesuniHeadline(persona, cls, info, openingName, ply = 0) {
  const spicy = persona === 'chesuni-spicy';
  const c = String(cls || 'good').toLowerCase();
  const egg = openingEasterEgg(openingName);
  const plyNum = Number(ply) || 0;
  const state = info && typeof info === 'object' ? info : {};
  const hashText = (value) => {
    const text = String(value || '');
    let hash = 0;
    for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
    return hash % 97;
  };
  const hasSeed = state.seed !== undefined && state.seed !== null && state.seed !== '';
  const p = hasSeed ? plyNum + hashText(state.seed) : plyNum;
  const firstMoveKey = [hasSeed ? state.seed : '', openingName || ''].filter(Boolean).join('|');
  const firstMovePly = firstMoveKey ? plyNum + hashText(firstMoveKey) : p;

  if (info.isStalemate) {
    return spicy
      ? pick([
          '스테일메이트 ㅋ',
          '난 무승부 좋은데? …아니 진짜 비겼네',
          '다 이겨놓고 스테일메이트 ㅋ',
          '킹 갈 데를 다 막아버렸네',
          '이긴 게임을 이기는 게 가장 어렵다. -라스커-',
        ], p)
      : pick([
          '난 무승부 좋은데?',
          '어어 스테일메이트네',
          '아쉽게 무승부로 끝났어',
          '끝날 때까지 끝난 게 아니다. -체스 격언-',
        ], p);
  }

  if (info.deliveredMate) {
    return spicy
      ? pick([
          '체크메이트 ㅋ',
          '이게 나야. 체크메이트',
          '이긴 게임을 이기는 게 가장 어렵다. -라스커-',
          '체스는 인생이다. -바비 피셔-',
          '컷',
          'GG',
        ], p)
      : pick([
          '축하해~ 체크메이트!',
          '체크메이트! 위풍당당',
          '깔끔하게 마무리했어!',
          '체스는 아름다움의 예술이다. -체스 격언-',
        ], p);
  }

  if (info.isPromotion && ['best', 'excellent', 'good', 'great'].includes(c)) {
    return spicy
      ? pick([
          '폰이 출세했네 ㅋ',
          '승격 컷',
          '이게 나야. 승격',
        ], p)
      : pick([
          '와 폰 승격이야!',
          '승격 성공! 화력 확 올라갔네',
        ], p);
  }

  switch (c) {
    case 'brilliant': {
      const sac = info.sacKo || '';
      if (info.sacType === 'r' || sac === '룩') {
        return spicy
          ? pick([
              '더 룩!!!!!!!!! -고담체스-',
              '더 룩!! 이게 나야',
              '와아앙 룩 던졌네',
              '룩을 왜 거기다 놔? 어 되네',
              '더 룩. 아니 진짜 버리네',
              '희생에는 두 종류가 있다. 옳은 희생, 그리고 내 희생. -미하일 탈-',
            ], p)
          : pick([
              '더 룩!! 와 쩔어!',
              '탁월!! 룩 희생이야',
              '와아앙 룩을 그냥 던지네',
              '전술은 할 일이 있을 때 무엇을 할지 아는 것이다. -타르타코버-',
            ], p);
      }
      if (info.sacType === 'q' || sac === '퀸') {
        return spicy
          ? pick([
              '탁월!! 퀸을 그냥 던지네',
              '이게 나야. 퀸 희생',
              '퀸을 왜 거기다 놔?! 어 근데 되네',
              '퀸 버리고 이기는 건 반칙 아니냐',
              '희생에는 두 종류가 있다. 옳은 희생, 그리고 내 희생. -미하일 탈-',
            ], p)
          : pick([
              '와 쩔어! 퀸 희생이야',
              '탁월!! 퀸을 버렸네',
              '퀸 희생이 정답이네!',
              '전술은 할 일이 있을 때 무엇을 할지 아는 것이다. -타르타코버-',
            ], p);
      }
      if (info.sacType === 'b' || sac === '비숍') {
        return spicy
          ? pick([
              '비숍 맛 좀 볼래?',
              '탁월!! 비숍 던졌네',
              '은신 비숍 출동 ㅋ',
            ], p)
          : pick([
              '와 쩔어! 비숍 맛 좀 볼래?',
              '탁월!! 비숍 희생',
              '비숍 전술 대박이야',
            ], p);
      }
      if (sac) {
        return spicy
          ? pick([
              `탁월!! ${josa(sac, '을', '를')} 던졌네`,
              `이게 나야. ${sac} 희생`,
              `와아앙 ${josa(sac, '을', '를')} 그냥 주네`,
              `${josa(sac, '을', '를')} 버렸는데 상대가 못 받네`,
              '희생에는 두 종류가 있다. 옳은 희생, 그리고 내 희생. -미하일 탈-',
            ], p)
          : pick([
              `와 쩔어! ${sac} 희생!`,
              `탁월!! ${josa(sac, '을', '를')} 내주네`,
              `와아앙 멋진 ${sac} 희생이야`,
              '전술은 할 일이 있을 때 무엇을 할지 아는 것이다. -타르타코버-',
            ], p);
      }
      return spicy
        ? pick([
            '탁월!! 이게 나야',
            '와아앙 이걸 보네',
            '체스는 스스로 말한다. -한스 니먼-',
            '상대를 어두운 숲으로 끌고 들어가라. 2+2=5인 곳으로. -미하일 탈-',
            '아니 이걸 어떻게 봄',
            '방금 거 찍었지 솔직히',
          ], p)
        : pick([
            '와 쩔어! 탁월!!',
            '와아앙 진짜 탁월함',
            '와 이걸 찾네',
            '체스는 99%가 전술이다. -타이히만-',
          ], p);
    }
    case 'great':
      return spicy
        ? pick([
            '고수',
            '이게 나야',
            '위풍당당',
            '이거 하나밖에 없었는데 찾았네',
            '여기서 이걸 살려?',
            '못 찾았으면 바로 갔는데',
            '핀에 걸린 기물의 수비력은 허상에 불과하다. -님조비치-',
          ], p)
        : pick([
            '고수네! 유일수 찾았어',
            '긍정! 딱 하나 남은 수야',
            '와 쩔어! 유일수',
            '여기서 이걸 살렸네',
            '위협은 실행보다 강하다. -체스 격언-',
          ], p);
    case 'best':
      if (info.pieceKo === '비숍' && (info.givesCheck || info.fork?.isFork)) {
        return spicy
          ? pick([
              '비숍 맛 좀 볼래?',
              '은신 비숍 ㅋ',
              '고수',
            ], p)
          : pick([
              '비숍 맛 좀 볼래? 딱 최선!',
              '우헤헤 비숍 각 좋네',
            ], p);
      }
      if (info.fork?.isFork) {
        return spicy
          ? pick([
              '일루와잇!! 포크 걸렸다 ㅋ',
              '양수걸이 깔끔하네',
              '고수',
            ], p)
          : pick([
              '와 포크 걸었어!',
              '양수걸이 딱 최선이야',
            ], p);
      }
      if (info.isCastle) {
        return spicy
          ? pick([
              '킹 대피 완료',
              '캐슬링 깔끔하네',
              '긍정!',
            ], p)
          : pick([
              '킹 안전하게 숨겼네',
              '캐슬링 아주 깔끔해',
            ], p);
      }
      if (plyNum >= 50) {
        return spicy
          ? pick([
              '난 엔드게임 좋은데?',
              '고수',
              '이긴 게임을 이기는 게 가장 어렵다. -라스커-',
              '킹은 미들게임에서는 엑스트라에 불과하지만, 엔드게임에서는 스타의 반열에 오른다. -님조비치-',
            ], p)
          : pick([
              '난 엔드게임 좋은데~',
              '엔드게임 정확하게 두네',
              '서두르지 마라. 체스는 도망가지 않는다. -카파블랑카-',
            ], p);
      }
      return spicy
        ? pick([
            '고수',
            '위풍당당',
            '체스는 스스로 말한다. -한스 니먼-',
            '체스에서 중요한 건 진실이 아니라 상대가 못 찾는 것이다. -미하일 탈-',
            '이게 나야',
            'ㅇㅇ 최선',
            '오늘 왜 정상적으로 둬?',
            '엔진이랑 똑같네',
          ], p)
        : pick([
            '긍정! 최선이야',
            '우헤헤 딱 최선',
            '고수네',
            '축하해~ 정확한 수야',
            '엔진 픽 그대로네',
            '깔끔하다',
            '기물이 제자리에 있으면 전술은 저절로 나온다. -바비 피셔-',
            '체스는 99%가 전술이다. -타이히만-',
          ], p);
    case 'excellent':
      return spicy
        ? pick([
            '고수네',
            '으흐흐흥',
            '긍정!',
            '거의 최선',
            '오 이건 꽤 매운데',
            '오 잘 뒀네',
            '전략은 할 일이 없을 때 무엇을 할지 아는 것이다. -타르타코버-',
          ], p)
        : pick([
            '우헤헤 탄탄해',
            '난 좋은데?',
            '화이팅!! 흐름 좋다',
            '최선급이네',
            '탄탄하게 뒀네',
            '폰은 체스의 영혼이다. -필리도르-',
          ], p);
    case 'good':
      if (info.isCastle) {
        return spicy
          ? pick([
              '킹 대피 완료',
              '무난하게 캐슬링',
            ], p)
          : pick([
              '캐슬링으로 안정 챙겼네',
              '킹 안전 확보!',
            ], p);
      }
      return spicy
        ? pick([
            '난 좋은데?',
            '범부',
            '으흐흐흥',
            '무난',
            '아직 별일 없네',
            '그냥저냥',
            '나쁜 계획이라도 계획 없는 것보다 낫다. -치고린-',
          ], p)
        : pick([
            '난 좋은데~',
            '긍정! 무난해',
            '화이팅!!',
            '안정적이네',
            '괜찮은 수야',
            '서두르지 마라. 체스는 도망가지 않는다. -카파블랑카-',
          ], p);
    case 'book':
      if (egg) {
        return spicy
          ? pick([
              `난 ${egg.ko} 좋은데?`,
              egg.pyung ? `${egg.ko}… ${egg.pyung}` : `어 ${egg.ko}? 난 ${egg.ko} 좋아`,
              `${egg.ko}네. 어디까지 외웠냐`,
              `또 ${josa(egg.ko, '이야', '야')}? 난 좋은데?`,
            ], p)
          : pick([
              `난 ${egg.ko} 좋은데~`,
              `오 ${egg.ko} 정석이네`,
              `${egg.ko} 출발! 화이팅!!`,
            ], p);
      }
      if (plyNum === 1 && info.san === 'e4') {
        return spicy
          ? pick([
              '님도 e4 할래?',
              '님도 체스 할래?',
            ], firstMovePly)
          : pick([
              'e4 출발! 화이팅!!',
              '난 좋은데~ e4 정석',
            ], firstMovePly);
      }
      if (plyNum === 1 && info.san === 'd4') {
        return spicy
          ? pick([
              '난 d4 좋은데?',
              'd4네. 런던 각이냐',
            ], firstMovePly)
          : pick([
              '난 d4 좋은데~',
              'd4 출발! 화이팅!!',
            ], firstMovePly);
      }
      if (plyNum === 1 && (info.san === 'c4' || info.san === 'Nf3')) {
        return spicy
          ? pick([
              '오 변칙 출발? 난 좋은데?',
              '님도 체스 할래?',
            ], firstMovePly)
          : pick([
              '색다른 출발이네! 화이팅!!',
              '난 좋은데~ 차분하게 가자',
            ], firstMovePly);
      }
      return spicy
        ? pick([
            '난 좋은데?',
            '아직 책 구간',
            '님도 체스 할래?',
            '외운 티 나네',
            '정석이네',
            '이론은 외우는 게 아니라 이해하는 것이다. -카스파로프-',
          ], p)
        : pick([
            '정석 구간이야, 화이팅!!',
            '난 좋은데~ 책대로 가는 중',
            '이론수 깔끔하네',
            '오프닝의 목적은 기물을 전개하는 것이다. -폴 모피-',
            '폰은 체스의 영혼이다. -필리도르-',
          ], p);
    case 'tricky':
      return spicy
        ? pick([
            '으흐흐흥',
            '일루와잇!!',
            '위풍당당 ㅋ 함정 팠네',
            '최선은 아닌데 개귀찮겠네',
            '일부러 꼬아놨네 ㅋ',
            '상대 시간 없으면 걸리겠다',
            '상대를 어두운 숲으로 끌고 들어가라. 2+2=5인 곳으로. -미하일 탈-',
            '실수는 모두 판 위에 있고, 누군가 두기만을 기다린다. -타르타코버-',
          ], p)
        : pick([
            '우헤헤 까다롭게 뒀네',
            '은근히 함정 팠어',
            '상대가 막기 까다롭겠네',
            '까다롭게 흔들었어',
            '위협은 실행보다 강하다. -체스 격언-',
          ], p);
    case 'inaccuracy':
      return spicy
        ? pick([
            '눈치이....',
            '범부',
            '뭐라고?',
            '어 살짝 삐끗',
            '그건 좀 애매한데',
            '반허접',
            '한 번의 나쁜 수는 마흔 번의 좋은 수를 지운다. -호로위츠-',
          ], p)
        : pick([
            '눈치이… 살짝 아쉬워',
            '좋은 수를 찾았다면, 더 나은 수를 찾아봐라. -체스 격언-',
            '조금 느슨했어',
            '살짝 삐끗했어',
            '나쁜 계획이라도 계획 없는 것보다 낫다. -치고린-',
          ], p);
    case 'mistake':
      return spicy
        ? pick([
            egg?.pyung || '체평...',
            '눈치이....',
            '부정!',
            '뭐라고?',
            '어 이거 좀 크다',
            '방금 손 미끄러졌냐',
            '야 그건 좀 아니지',
            '체스에서 이기는 사람은 마지막에서 두 번째 실수를 한 사람이다. -체스 격언-',
          ], p)
        : pick([
            '앗, 눈치이… 실수야',
            '부정! 이건 좀 아파',
            '흐름이 살짝 넘어갔네',
            '앗 이건 좀 크다',
            '기권해서 이긴 사람은 아무도 없다. -타르타코버-',
          ], p);
    case 'miss':
      if (info.missedMate) {
        return spicy
          ? pick([
              '뭘 기대한 거야? 메이트 있었는데',
              '뭐라고? 체크메이트 지나갔네',
              '체평...',
              '야 체크메이트 있었는데',
            ], p)
          : pick([
              '부정! 체크메이트 기회였는데',
              '앗, 메이트가 있었어',
              '눈앞의 메이트를 지나쳤네',
            ], p);
      }
      return spicy
        ? pick([
            '좋은 수를 찾았다면, 더 나은 수를 찾아봐라. -체스 격언-',
            '한 번의 나쁜 수는 마흔 번의 좋은 수를 지운다. -호로위츠-',
            '뭘 기대한 거야?',
            '허접 ㅋㅋㅋ',
            '주는 걸 왜 안 먹어',
            '아 방금 끝낼 수 있었는데',
          ], p)
        : pick([
            '아까워, 더 좋은 수가 있었어',
            '눈치이… 기회 놓쳤네',
            '방금 거 잡았으면 좋았는데',
            '좋은 수를 찾았으면 한 번만 더 의심해 봐. -체스 격언-',
          ], p);
    case 'blunder':
      if (info.allowedMate) {
        return spicy
          ? pick([
              '야 김체붕!! 메이트 줬잖아',
              '체평...',
              '반박하지 마, 이것이 \'체평\'이야',
              '허접 ㅋㅋㅋ',
              '메이트 내줬네. 끝났다',
            ], p)
          : pick([
              '부정! 메이트 허용했어',
              '체평… 강제 메이트야',
              '헉 메이트 길이 열렸어',
            ], p);
      }
      return spicy
        ? pick([
            egg?.pyung || '체평...',
            '허접 ㅋㅋㅋ',
            '야 김체붕!',
            '이게 왜 체평이야 재평이지',
            '뭘 기대한 거야?',
            '기물 그냥 주네 ㅋ',
            '아니 그걸 왜 거기다 놔',
            '탈탈 털렸네',
            '실수는 모두 판 위에 있고, 누군가 두기만을 기다린다. -타르타코버-',
            '체스는 멘탈 게임이다. -카스파로프-',
          ], p)
        : pick([
            '부정! 이건 너무 크다',
            '체평… 다음엔 안 당하면 됨',
            '이긴 경기보다 패배한 경기에서 더 많이 배운다. -님조비치-',
            '탈탈 털렸어',
            '기권해서 이긴 사람은 아무도 없다. -타르타코버-',
            '모든 체스 마스터도 한때는 초보자였다. -체르네브-',
          ], p);
    default:
      return spicy
        ? pick([
            '난 좋은데?',
            '범부',
            '으흐흐흥',
            '나쁜 계획이라도 계획 없는 것보다 낫다. -치고린-',
          ], p)
        : pick([
            '난 좋은데~',
            '긍정! 무난해',
            '화이팅!!',
            '서두르지 마라. 체스는 도망가지 않는다. -카파블랑카-',
          ], p);
  }
}

function effectiveDrop(info, before, after) {
  if (isNum(info.drop)) return Math.max(0, Number(info.drop));
  if (isNum(before) && isNum(after)) return Math.max(0, Number(before) - Number(after));
  return 0;
}

function dropFacts(info) {
  if (info.isBest) return '';
  if (!isNum(info.before) || !isNum(info.after)) return '';
  const before = Math.round(Number(info.before));
  const after = Math.round(Number(info.after));
  const drop = effectiveDrop(info, info.before, info.after);
  if (drop < 5) return '';
  return `승률이 ${before}%에서 ${after}%로 떨어졌어 (-${Math.round(drop)}%p).`;
}

function bestAltFact(cls, info) {
  const san = info.bestAlt?.san;
  if (!san) return '';
  const c = String(cls || 'good').toLowerCase();
  const bad = ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(c);
  if (c === 'best') return info.isBest ? '' : `엔진은 ${san} 쪽도 좋게 봐.`;
  if (c === 'excellent') return `${san} 쪽도 거의 비슷하게 좋아.`;
  if (c === 'good' || c === 'tricky' || c === 'book') {
    return `조금 더 정확하게 두려면 ${san} 쪽도 있어.`;
  }
  if (bad) return `대신 ${san} 쪽이 훨씬 나았어.`;
  return '';
}

function fallbackFacts(cls, info) {
  const parts = [];
  const c = String(cls || 'good').toLowerCase();
  const bad = ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(c);

  const dropText = dropFacts(info);
  if (dropText) parts.push(dropText);
  if (info.missedMate) parts.push('직전 국면의 강제 체크메이트 기회를 놓쳤어.');
  if (info.allowedMate) parts.push('상대에게 강제 체크메이트를 내줘버렸어.');
  if (bad && info.refutation?.san) {
    parts.push(`상대 최선 응수는 ${info.refutation.san} 쪽이야.`);
    if (Array.isArray(info.refutation.line) && info.refutation.line.length >= 2) {
      parts.push(`이어서 ${info.refutation.line.slice(1).join(' ')} 수순이 나올 각이야.`);
    }
  }
  const altText = bestAltFact(c, info);
  if (altText) parts.push(altText);
  if (info.sacKo) parts.push(`${josa(info.sacKo, '을', '를')} 희생하는 수야.`);
  return parts.join(' ');
}

function ensureFacts(explanation, cls, info) {
  let text = String(explanation || '').trim();
  const extra = [];
  const c = String(cls || 'good').toLowerCase();
  const bad = ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(c);

  if (!info.isBest && isNum(info.before) && isNum(info.after)) {
    const before = Math.round(Number(info.before));
    const after = Math.round(Number(info.after));
    const drop = effectiveDrop(info, info.before, info.after);
    if (drop >= 5 && !text.includes(`${after}%`) && !text.includes(`${Math.round(drop)}%p`)) {
      extra.push(`승률이 ${before}%에서 ${after}%로 떨어졌어 (-${Math.round(drop)}%p).`);
    }
  }
  if (bad && info.refutation?.san && !text.includes(info.refutation.san)) {
    extra.push(`상대 최선 응수는 ${info.refutation.san} 쪽이야.`);
  }
  if (info.bestAlt?.san && !text.includes(info.bestAlt.san)) {
    const altText = bestAltFact(c, info);
    if (altText) extra.push(altText);
  }
  if (extra.length) text = text ? `${text} ${extra.join(' ')}` : extra.join(' ');
  return text;
}

export function personaCopy(persona, cls, info = {}, openingName = '', baseExplanation = '', ply = 0) {
  if (!isChesuni(persona)) return null;
  const i = info && typeof info === 'object' ? info : {};
  const c = String(cls || 'good').toLowerCase();
  const headline = chesuniHeadline(persona, c, i, openingName, ply);
  const baseFacts = String(baseExplanation || '').trim() || fallbackFacts(c, i);
  const facts = ensureFacts(toBanmal(baseFacts, { spicy: persona === 'chesuni-spicy' }), c, i);

  const mood = moodFor(c, i);
  return {
    headline,
    explanation: facts,
    mood,
    sprite: spriteFor(mood, i, ply, c),
  };
}

export function trainerCopy(persona, kind, vars = {}) {
  if (!isChesuni(persona)) return null;
  const track = persona === 'chesuni-spicy' ? 'spicy' : 'mild';
  const spicy = track === 'spicy';
  const v = vars && typeof vars === 'object' ? vars : {};
  const square = typeof v.square === 'string' && v.square ? v.square : '';

  const promptSprite = Math.abs(Number(v.idx) || 0) % 2 ? 'smug_2' : 'smug';

  switch (kind) {
    case 'prompt':
      return {
        text: spicy
          ? '일루와잇!! 최선수 찾아봐'
          : '화이팅!! 여기서 더 좋은 수 찾아봐',
        mood: 'smug',
        sprite: promptSprite,
      };
    case 'correct':
      return {
        text: spicy
          ? '고수'
          : '긍정! 정답이야',
        mood: 'happy',
        sprite: 'happy_2',
      };
    case 'wrong':
      return {
        text: spicy
          ? '가짠데? 다시'
          : '부정! 다른 수 눌러봐',
        mood: 'sweat',
        sprite: 'sweat_2',
      };
    case 'hint':
      return {
        text: spicy
          ? `눈치이… ${square ? square + ' 칸 ' : ''}기물부터 봐`
          : `힌트! ${square ? square + ' 칸 ' : ''}기물 쪽을 봐봐`,
        mood: 'book',
        sprite: 'book_2',
      };
    case 'done':
      return {
        text: spicy
          ? '체크메이트 ㅋ 다 풀었네'
          : '축하해~ 실수 훈련 끝!',
        mood: 'brilliant',
        sprite: 'brilliant_2',
      };
    default:
      return null;
  }
}
