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

export function avatarWebpUrl(mood) {
  return new URL('./characters/chesuni/' + mood + '.webp', import.meta.url).href;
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
const webpChecks = new Map();
export function setAvatar(img, mood) {
  img.src = avatarSvgDataUrl(mood);
  if (!webpChecks.has(mood)) {
    const probe = new Image();
    webpChecks.set(mood, new Promise(resolve => {
      probe.onload = () => resolve(probe.src);
      probe.onerror = () => resolve(null);
      probe.src = avatarWebpUrl(mood);
    }));
  }
  webpChecks.get(mood).then(url => { if (url && img.isConnected) img.src = url; });
}

export function openingEasterEgg(openingName) {
  const name = String(openingName || '');
  if (/london/i.test(name)) return { key: 'opening_london', ko: '런던' };
  if (/french/i.test(name)) return { key: 'opening_french', ko: '프렌치' };
  if (/caro[- ]?kann/i.test(name)) return { key: 'opening_carokann', ko: '카로칸' };
  if (/sicilian/i.test(name)) return { key: 'opening_sicilian', ko: '시실리안' };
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
  [/입니다\./g, '이야.'],
  [/했습니다\./g, '했어.'],
  [/였습니다\./g, '였어.'],
  [/였습니다/g, '였어'],
  [/습니다\./g, '어.'],
];

export function toBanmal(text, { spicy = false } = {}) {
  let out = String(text || '');
  for (const [re, rep] of BANMAL_RULES) out = out.replace(re, rep);
  return out;
}

function chesuniHeadline(persona, cls, info, openingName, ply = 0) {
  const spicy = persona === 'chesuni-spicy';
  const c = String(cls || 'good').toLowerCase();
  const egg = openingEasterEgg(openingName);
  const p = Number(ply) || 0;

  if (info.isStalemate) {
    return spicy
      ? pick([
          '어 스테일메이트네. 다 이겨놓고',
          '스테일메이트 ㅋ',
        ], p)
      : pick([
          '어어 스테일메이트네',
          '킹 갈 데가 없어서 비겼어',
        ], p);
  }

  if (info.deliveredMate) {
    return spicy
      ? pick([
          '체크메이트 ㅋ',
          '컷',
          'GG',
        ], p)
      : pick([
          '체크메이트! 깔끔해',
          '메이트 성공!',
        ], p);
  }

  switch (c) {
    case 'brilliant': {
      const sac = info.sacKo || '';
      if (info.sacType === 'r' || sac === '룩') {
        return spicy
          ? pick([
              '더 룩. 아니 진짜 던졌네',
              '룩을 왜 거기다 놔? 어 되네',
              '미친 룩을 그냥 버리네',
            ], p)
          : pick([
              '더 룩! 진짜 던졌네',
              '와 룩 희생이야',
            ], p);
      }
      if (info.sacType === 'q' || sac === '퀸') {
        return spicy
          ? pick([
              '퀸을 왜 거기다 놔?! 어 근데 되네',
              '퀸 버리고 이기는 건 반칙 아니냐',
            ], p)
          : pick([
              '퀸을 버렸는데 정답이네',
              '와 퀸 희생',
            ], p);
      }
      if (sac) {
        return spicy
          ? pick([
              `${josa(sac, '을', '를')} 그냥 줘? 근데 이게 맞네`,
              `야 ${sac} 버렸는데 상대가 못 받네`,
            ], p)
          : pick([
              `와 ${sac} 희생!`,
              `${josa(sac, '을', '를')} 과감하게 내주네`,
            ], p);
      }
      return spicy
        ? pick([
            '아니 이걸 어떻게 봄',
            '방금 거 찍었지 솔직히',
          ], p)
        : pick([
            '와 이걸 찾네',
            '이건 진짜 탁월함',
          ], p);
    }
    case 'great':
      return spicy
        ? pick([
            '이거 하나밖에 없었는데 찾았네',
            '여기서 이걸 살려?',
            '못 찾았으면 바로 갔는데',
          ], p)
        : pick([
            '딱 하나 있는 수 찾았네',
            '유일수 적중',
            '여기서 이걸 살렸네',
          ], p);
    case 'best':
      return spicy
        ? pick([
            'ㅇㅇ 최선',
            '오늘 왜 정상적으로 둬?',
            '엔진이랑 똑같네',
            '이건 맞지',
          ], p)
        : pick([
            '딱 최선',
            '정확해',
            '엔진 픽 그대로네',
            '깔끔하다',
          ], p);
    case 'excellent':
      return spicy
        ? pick([
            '거의 최선',
            '오 이건 꽤 매운데',
            '오 잘 뒀네',
          ], p)
        : pick([
            '최선급이네',
            '탄탄하게 뒀네',
            '흐름 좋다',
          ], p);
    case 'good':
      return spicy
        ? pick([
            '무난',
            '아직 별일 없네',
            '그냥저냥',
          ], p)
        : pick([
            '무난해',
            '안정적이네',
            '괜찮은 수야',
          ], p);
    case 'book':
      if (egg) {
        return spicy
          ? pick([
              `어 ${egg.ko}? 난 ${egg.ko} 좋은데`,
              `${egg.ko}네. 어디까지 외웠냐`,
              `또 ${egg.ko}야? 뭐 좋지`,
            ], p)
          : pick([
              `오 ${egg.ko}! 난 ${egg.ko} 좋아`,
              `${egg.ko} 정석이네`,
            ], p);
      }
      return spicy
        ? pick([
            '아직 책 구간',
            '외운 티 나네',
            '정석이네',
          ], p)
        : pick([
            '정석 구간이야',
            '책대로 깔끔하네',
            '이론수',
          ], p);
    case 'tricky':
      return spicy
        ? pick([
            '최선은 아닌데 개귀찮겠네',
            '일부러 꼬아놨네 ㅋ',
            '상대 시간 없으면 걸리겠다',
          ], p)
        : pick([
            '상대가 막기 까다롭겠네',
            '은근히 함정 팠네',
            '까다롭게 흔들었어',
          ], p);
    case 'inaccuracy':
      return spicy
        ? pick([
            '어 살짝 삐끗',
            '그건 좀 애매한데',
            '반허접',
          ], p)
        : pick([
            '살짝 아쉽네',
            '조금 느슨했어',
            '살짝 삐끗했어',
          ], p);
    case 'mistake':
      return spicy
        ? pick([
            '어 이거 좀 크다',
            '방금 손 미끄러졌냐',
            '야 그건 좀 아니지',
          ], p)
        : pick([
            '앗 이건 좀 크다',
            '흐름이 살짝 넘어갔네',
            '실수 나왔어',
          ], p);
    case 'miss':
      if (info.missedMate) {
        return spicy
          ? pick([
              '야 체크메이트 있었는데',
              '메이트를 그냥 지나가네',
            ], p)
          : pick([
              '앗 체크메이트 기회였는데',
              '메이트가 있었어',
            ], p);
      }
      return spicy
        ? pick([
            '주는 걸 왜 안 먹어',
            '아 방금 끝낼 수 있었는데',
          ], p)
        : pick([
            '아까워, 좋은 기회였는데',
            '방금 거 잡았으면 좋았는데',
          ], p);
    case 'blunder':
      if (info.allowedMate) {
        return spicy
          ? pick([
              '야 김체붕!! 메이트 줬잖아!!',
              '반박하지 마 이게 체평이야',
              '메이트 내줬네. 끝났다',
            ], p)
          : pick([
              '헉 메이트 허용했어',
              '강제 메이트 길이 열렸어',
            ], p);
      }
      return spicy
        ? pick([
            '야 김체붕!! 방금 뭐 둔 거야!!',
            '기물 그냥 주네 ㅋ',
            '아니 그걸 왜 거기다 놔',
            '탈탈 털렸네',
          ], p)
        : pick([
            '으아 이건 너무 크다',
            '탈탈 털렸어',
            '치명적인 블런더야',
          ], p);
    default:
      return spicy
        ? pick([
            '무난',
            '아직 별일 없네',
            '그냥저냥',
          ], p)
        : pick([
            '무난해',
            '안정적이네',
            '괜찮은 수야',
          ], p);
  }
}

function fallbackFacts(cls, info) {
  const parts = [];
  const c = String(cls || 'good').toLowerCase();
  const bad = ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(c);

  if (isNum(info.before) && isNum(info.after)) {
    const before = Math.round(Number(info.before));
    const after = Math.round(Number(info.after));
    const drop = Math.max(0, before - after);
    if (drop >= 5) parts.push(`승률이 ${before}%에서 ${after}%로 떨어졌어 (-${Math.round(drop)}%p).`);
  }
  if (info.missedMate) parts.push('직전 국면의 강제 체크메이트 기회를 놓쳤어.');
  if (info.allowedMate) parts.push('상대에게 강제 체크메이트를 내줘버렸어.');
  if (bad && info.refutation?.san) {
    parts.push(`상대 최선 응수는 ${info.refutation.san} 쪽이야.`);
    if (Array.isArray(info.refutation.line) && info.refutation.line.length >= 2) {
      parts.push(`이어서 ${info.refutation.line.slice(1).join(' ')} 수순이 나올 각이야.`);
    }
  }
  if (info.bestAlt?.san) {
    parts.push(`대신 ${info.bestAlt.san} 두는 게 훨씬 나았어.`);
  }
  if (info.sacKo) parts.push(`${josa(info.sacKo, '을', '를')} 희생하는 수야.`);
  return parts.join(' ');
}

function ensureFacts(explanation, cls, info) {
  let text = String(explanation || '').trim();
  const extra = [];
  const c = String(cls || 'good').toLowerCase();
  const bad = ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(c);

  if (isNum(info.before) && isNum(info.after)) {
    const before = Math.round(Number(info.before));
    const after = Math.round(Number(info.after));
    const drop = Math.max(0, before - after);
    if (drop >= 5 && !text.includes(`${after}%`) && !text.includes(`${Math.round(drop)}%p`)) {
      extra.push(`승률이 ${before}%에서 ${after}%로 떨어졌어 (-${Math.round(drop)}%p).`);
    }
  }
  if (bad && info.refutation?.san && !text.includes(info.refutation.san)) {
    extra.push(`상대 최선 응수는 ${info.refutation.san} 쪽이야.`);
  }
  if (info.bestAlt?.san && !text.includes(info.bestAlt.san)) {
    extra.push(`대신 ${info.bestAlt.san} 두는 게 훨씬 나았어.`);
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

  return {
    headline,
    explanation: facts,
    mood: moodFor(c, i),
  };
}

export function trainerCopy(persona, kind, vars = {}) {
  if (!isChesuni(persona)) return null;
  const track = persona === 'chesuni-spicy' ? 'spicy' : 'mild';
  const spicy = track === 'spicy';
  const v = vars && typeof vars === 'object' ? vars : {};
  const square = typeof v.square === 'string' && v.square ? v.square : '';

  switch (kind) {
    case 'prompt':
      return {
        text: spicy
          ? '최선수 찾아봐. 이상한 거 누르지 말고'
          : '여기서 더 좋은 수 찾아봐',
        mood: 'smug',
      };
    case 'correct':
      return {
        text: spicy
          ? '오 맞췄네'
          : '정답!',
        mood: 'happy',
      };
    case 'wrong':
      return {
        text: spicy
          ? '가짠데요? 다시'
          : '앗 땡, 다른 수 눌러봐',
        mood: 'sweat',
      };
    case 'hint':
      return {
        text: spicy
          ? `${square ? square + ' 칸 ' : ''}기물부터 봐`
          : `${square ? square + ' 칸 ' : ''}기물 쪽을 봐봐`,
        mood: 'book',
      };
    case 'done':
      return {
        text: spicy
          ? '끝. 실전에서도 좀 이렇게 둬'
          : '훈련 끝! 수고했어',
        mood: 'brilliant',
      };
    default:
      return null;
  }
}
