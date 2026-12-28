// 체순이(Chesuni) 페르소나·표정·보이스 클립 매핑.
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

function altIndex(ply) {
  const n = Number(ply);
  const v = Number.isFinite(n) ? Math.abs(Math.trunc(n)) : 0;
  return (v % 2) + 1;
}

export function voiceClipId(persona, cls, info = {}, openingName = '', ply = 0) {
  if (!isChesuni(persona)) return null;
  const track = persona === 'chesuni-spicy' ? 'spicy' : 'mild';
  const c = String(cls || '').toLowerCase();
  const i = info && typeof info === 'object' ? info : {};
  const n = altIndex(ply);

  if (i.deliveredMate) return `${track}/mate_1`;
  if (i.isStalemate) return `${track}/stalemate_1`;

  switch (c) {
    case 'brilliant':
      if (i.sacType === 'r') return `${track}/brilliant_rook`;
      if (i.sacType === 'q') return `${track}/brilliant_queen`;
      return `${track}/brilliant_${n}`;
    case 'great':
      return `${track}/great_${n}`;
    case 'best':
      return `${track}/best_${n}`;
    case 'excellent':
      return `${track}/excellent_1`;
    case 'good':
      return `${track}/good_1`;
    case 'book': {
      const egg = openingEasterEgg(openingName);
      return egg ? `${track}/${egg.key}` : `${track}/book_1`;
    }
    case 'tricky':
      return `${track}/tricky_1`;
    case 'inaccuracy':
      return `${track}/inaccuracy_1`;
    case 'mistake':
      return `${track}/mistake_1`;
    case 'miss':
      return `${track}/miss_1`;
    case 'blunder':
      return `${track}/blunder_${n}`;
    default:
      return null;
  }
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

function chesuniHeadline(persona, cls, info, openingName) {
  const spicy = persona === 'chesuni-spicy';
  const c = String(cls || 'good').toLowerCase();
  const egg = openingEasterEgg(openingName);

  if (info.isStalemate) {
    return spicy
      ? '어, 스테일메이트! 이긴 판을 비겨버리네?'
      : '어어, 스테일메이트로 무승부가 됐어요!';
  }

  if (info.deliveredMate) {
    return spicy
      ? '체크메이트 ㅋ 깔끔하게 컷~'
      : '체크메이트! 축하해요, 정말 깔끔하게 마무리했어요!';
  }

  switch (c) {
    case 'brilliant': {
      const sac = info.sacKo || '';
      if (info.sacType === 'r' || sac === '룩') {
        return spicy
          ? '더 룩!! 룩을 그냥 던져버리네?! 낭만 지렸다!'
          : '와 쩔어요! 룩을 희생하는 진짜 탁월한 수예요!';
      }
      if (info.sacType === 'q' || sac === '퀸') {
        return spicy
          ? '잠깐, 퀸을 희생했다고? 와, 오늘 폼 미쳤네!'
          : '잠깐, 퀸을 희생했다고요? 대단해요, 완전 탁월해요!';
      }
      if (sac) {
        return spicy
          ? `와 미쳤다! ${josa(sac, '을', '를')} 그냥 던져버리네? 이게 고수지!`
          : `와 쩔어요! ${sac} 희생! 정말 멋진 전술이에요!`;
      }
      return spicy
        ? '와 미쳤다! 이건 진짜 반박 불가 탁월함이네!'
        : '와 쩔어요! 진짜 탁월한 수예요!';
    }
    case 'great':
      return spicy
        ? '유일수 정확하게 꽂았네! 이거 하나만 살았어.'
        : '이 국면에서 딱 하나뿐인 유일수를 정확히 찾아냈어요!';
    case 'best':
      return spicy
        ? '깔끔하게 최선! 오늘 엔진 빙의라도 했어?'
        : '엔진이 추천한 최선수예요! 아주 깔끔해요.';
    case 'excellent':
      return spicy
        ? '오, 꽤 치는데? 거의 최선급이야.'
        : '최선에 거의 근접한 아주 탄탄한 수예요.';
    case 'good':
      return spicy
        ? '나쁘지 않은 좋은 수야. 아직 큰 사고는 없네.'
        : '무난하고 안정적으로 국면을 잘 이어가고 있어요.';
    case 'book':
      if (egg) {
        return spicy
          ? `어, ${egg.ko}? 난 ${egg.ko} 좋은데~`
          : `오, ${egg.ko} 정석이네요! 난 ${egg.ko} 좋은데~`;
      }
      return spicy
        ? '정석 이론 구간이야. 아직은 책 보고 두는 느낌이네!'
        : '정석 이론대로 아주 깔끔하게 전개하고 있어요.';
    case 'tricky':
      return spicy
        ? '최선은 아닌데 상대 입장에선 진짜 까다롭겠는데? 함정 잘 팠다!'
        : '최선은 아니지만 상대가 막기 꽤 까다로운 수예요!';
    case 'inaccuracy':
      return spicy
        ? '어라? 거기서 그 수는 살짝 삐끗했는데? 좀 아쉽다.'
        : '아까워요! 조금 아쉬운 부정확한 수예요.';
    case 'mistake':
      return spicy
        ? '으악, 이건 좀 크다! 눈치 보지 말고 최선수 뒀어야지!'
        : '앗, 흐름이 기우는 실수예요. 상대 응수를 조심해야 해요.';
    case 'miss':
      if (info.missedMate) {
        return spicy
          ? '아까워! 체크메이트 기회를 왜 놓쳐?'
          : '아까워요! 승기를 잡을 수 있는 체크메이트 기회를 놓쳤어요.';
      }
      return spicy
        ? '아까워! 상대가 떠먹여 준 기회를 왜 놓쳐?'
        : '아까워요! 좋은 기회를 놓쳤어요.';
    case 'blunder':
      if (info.allowedMate) {
        return spicy
          ? '야 김체붕!! 방금 뭐 둔 거야?! 체평 나오는 소리 들린다!!'
          : '큰일 났어요! 상대에게 강제 체크메이트를 허용했어요.';
      }
      return spicy
        ? '야 김체붕!! 방금 뭐 둔 거야?! 체평 나오는 소리 들린다!!'
        : '앗, 이건 너무 치명적인 블런더예요! 다음엔 꼭 조심해요.';
    default:
      return spicy
        ? '나쁘지 않은 좋은 수야. 아직 큰 사고는 없네.'
        : '국면을 안정적으로 이어가는 좋은 수예요.';
  }
}

function chesuniReaction(persona, cls, info, openingName) {
  const spicy = persona === 'chesuni-spicy';
  const c = String(cls || 'good').toLowerCase();
  const egg = openingEasterEgg(openingName);

  if (info.isStalemate) {
    return spicy
      ? '어, 스테일메이트! 이긴 판을 비겨버리네?'
      : '어어, 스테일메이트로 무승부가 됐어요!';
  }
  if (info.deliveredMate) {
    return spicy
      ? '체크메이트 ㅋ 깔끔하게 컷~ 수고했어!'
      : '체크메이트! 축하해요, 정말 깔끔하게 마무리했어요!';
  }

  switch (c) {
    case 'brilliant':
      return spicy
        ? '와 미쳤다! 이런 수는 판을 뒤집어 놓는 진짜 낭만이지.'
        : '와 쩔어요! 이런 수는 진짜 교과서에 남겨도 될 만해요.';
    case 'great':
      return spicy
        ? '이걸 찾아낸다고? 한 끗 차이에서 살아남은 느낌이네.'
        : '유일수를 정확히 짚었어요! 이런 순간이 진짜 실력이죠.';
    case 'best':
      return spicy
        ? '이거 엔진이랑 싱크로율 장난 아닌데? 깔끔하게 최선!'
        : '딱 엔진이 가리킨 최선수예요. 믿음직스럽네요.';
    case 'excellent':
      return spicy
        ? '꽤 치는데? 흐름 놓치지 않고 잘 갔어.'
        : '최선에 거의 붙는 아주 좋은 수예요.';
    case 'good':
      return spicy
        ? '나쁘지 않아. 아직 큰 사고는 없네.'
        : '무난하게 잘 이어가고 있어요.';
    case 'book':
      if (egg) {
        return spicy
          ? `어, ${egg.ko}? 난 ${egg.ko} 좋은데~ 책대로만 두다간 한 방 맞을 수도 있지.`
          : `난 ${egg.ko} 좋은데~ 정석대로 차분하게 전개해 봐요.`;
      }
      return spicy
        ? '아직은 책 보고 두는 느낌이네. 정석 구간이야.'
        : '정석 이론 구간이에요. 차분하게 전개해 봐요.';
    case 'tricky':
      return spicy
        ? '함정 잘 팠네. 상대가 정확히 못 막으면 바로 흔들려.'
        : '최선은 아니어도 상대가 꽤 까다로워할 수예요.';
    case 'inaccuracy':
      return spicy
        ? '어라? 거기서 그 수는 살짝 삐끗했는데~'
        : '아까워요! 조금 더 탄탄한 수가 있었어요.';
    case 'mistake':
      return spicy
        ? '으악, 이건 좀 크다! 눈치 보지 말고 최선수 뒀어야지.'
        : '앗, 흐름이 기우는 실수예요. 다음엔 더 조심해 봐요.';
    case 'miss':
      return spicy
        ? '아까워! 떠먹여 준 기회를 왜 놓쳐?'
        : '아까워요! 좋은 기회를 그냥 흘려보냈어요.';
    case 'blunder':
      if (info.allowedMate) {
        return spicy
          ? '야 김체붕!! 방금 뭐 둔 거야?! 체평 나오는 소리 들린다!!'
          : '큰일 났어요! 상대에게 체크메이트를 허용했어요.';
      }
      return spicy
        ? '야 김체붕!! 방금 뭐 둔 거야?! 체평 나오는 소리 들린다!!'
        : '큰일 났어요! 이 수는 너무 치명적이에요.';
    default:
      return spicy
        ? '나쁘지 않아. 아직 큰 사고는 없네.'
        : '무난하게 잘 이어가고 있어요.';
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
    if (drop >= 5) parts.push(`승률이 ${before}%에서 ${after}%로 떨어졌습니다 (-${Math.round(drop)}%p).`);
  }
  if (info.missedMate) parts.push('직전 국면의 강제 체크메이트 기회를 놓쳤습니다.');
  if (info.allowedMate) parts.push('상대에게 강제 체크메이트를 허용했습니다.');
  if (bad && info.refutation?.san) {
    parts.push(`상대의 최선 응수는 ${info.refutation.san}입니다.`);
    if (Array.isArray(info.refutation.line) && info.refutation.line.length >= 2) {
      parts.push(`이어서 ${info.refutation.line.slice(1).join(' ')} 수순이 예상됩니다.`);
    }
  }
  if (info.bestAlt?.san) {
    parts.push(`가장 좋은 대안은 ${info.bestAlt.san} 수였습니다.`);
  }
  if (info.sacKo) parts.push(`${josa(info.sacKo, '을', '를')} 희생하는 수입니다.`);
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
      extra.push(`승률이 ${before}%에서 ${after}%로 떨어졌습니다 (-${Math.round(drop)}%p).`);
    }
  }
  if (bad && info.refutation?.san && !text.includes(info.refutation.san)) {
    extra.push(`상대의 최선 응수는 ${info.refutation.san}입니다.`);
  }
  if (info.bestAlt?.san && !text.includes(info.bestAlt.san)) {
    extra.push(`가장 좋은 대안은 ${info.bestAlt.san} 수였습니다.`);
  }
  if (extra.length) text = text ? `${text} ${extra.join(' ')}` : extra.join(' ');
  return text;
}

export function personaCopy(persona, cls, info = {}, openingName = '', baseExplanation = '', ply = 0) {
  if (!isChesuni(persona)) return null;
  const i = info && typeof info === 'object' ? info : {};
  const c = String(cls || 'good').toLowerCase();
  const headline = chesuniHeadline(persona, c, i, openingName);
  const rawReaction = chesuniReaction(persona, c, i, openingName);
  const reaction = rawReaction === headline || i.allowedMate ? '' : rawReaction;
  const baseFacts = String(baseExplanation || '').trim() || fallbackFacts(c, i);
  const facts = ensureFacts(baseFacts, c, i);
  const explanation = [reaction, facts].filter(Boolean).join(' ').trim();

  return {
    headline,
    explanation,
    mood: moodFor(c, i),
    voiceId: voiceClipId(persona, c, i, openingName, ply),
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
          ? '자, 이 국면 최선수 한번 찾아봐! 어디 한번 보여줘!'
          : '이 국면에서 최선의 수를 찾아볼까요?',
        mood: 'smug',
        voiceId: null,
      };
    case 'correct':
      return {
        text: spicy
          ? '오, 정답! 이번엔 제대로 봤네! 역시 고수야.'
          : '정답이에요! 역시 최선수를 딱 찾으시네요!',
        mood: 'happy',
        voiceId: `${track}/train_correct`,
      };
    case 'wrong':
      return {
        text: spicy
          ? '가짠데요? 다시 한번 제대로 생각해 봐!'
          : '앗, 아쉬워요! 다른 더 좋은 수를 찾아볼까요?',
        mood: 'sweat',
        voiceId: `${track}/train_wrong`,
      };
    case 'hint':
      return {
        text: spicy
          ? `힌트 줄게, ${square ? square + ' 칸 ' : ''}기물부터 움직여 봐!`
          : `여기를 한번 눈여겨보세요${square ? ' (' + square + ')' : ''}! 이 기물이 핵심이에요.`,
        mood: 'book',
        voiceId: `${track}/train_hint`,
      };
    case 'done':
      return {
        text: spicy
          ? '체크메이트 ㅋ 깔끔하게 컷~ 수고했어!'
          : '체크메이트! 축하해요, 정말 깔끔하게 마무리했어요!',
        mood: 'brilliant',
        voiceId: `${track}/mate_1`,
      };
    default:
      return null;
  }
}
