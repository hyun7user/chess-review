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
  if (spicy) {
    out = out.replace(/떨어졌습니다/g, '꼬라박았어').replace(/하락했습니다/g, '꼬라박았어');
  }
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
          '어… 스테일메이트 ㅋ 다 이긴 판을 비겨버리네?! 진짜 전설의 개그 한 편 찍었다!',
          '스테일메이트?!?! 킹을 감옥에 가둬놓고 밥 안 줘서 비겨버리네, 이 광기 뭐냐 진짜 ㅋ',
        ], p)
      : pick([
          '어어 스테일메이트야?! 킹 갈 데를 싹 막아놓고 비겨버렸네 ㅋㅋ',
          '헉 스테일메이트! 이길 뻔한 판이 요상하게 무승부로 끝나버렸어!',
        ], p);
  }

  if (info.deliveredMate) {
    return spicy
      ? pick([
          '체크메이트 ㅋ 깔끔하게 컷!! 상대 킹 포장해서 택배로 보내버렸네, 오늘 치킨 시켜라!',
          'GG!! 정장 입고 기립박수 쳐준다!! 상대 지금 모니터 끄고 천장 보고 누웠을 듯 ㅋ',
          '체크메이트!! 숨도 못 쉬게 틀어막았네, 이 맛에 체스 두지!!',
        ], p)
      : pick([
          '체크메이트!! 와 깔끔하게 접어버렸네, 정장 입고 박수 백 번 쳐줄게!',
          '메이트 성공!! 상대 킹 꼼짝도 못 하네, 완전 멋지게 끝냈어!',
        ], p);
  }

  switch (c) {
    case 'brilliant': {
      const sac = info.sacKo || '';
      if (info.sacType === 'r' || sac === '룩') {
        return spicy
          ? pick([
              '더 룩!!!! 야 미쳤냐 룩을 그냥 창밖으로 던져버리네?! 당장 정장 입고 네 앞에 무릎 꿇는다!!',
              '아니 룩을 갖다 바쳐?! 네 뇌 구조 뜯어보고 싶어서 미치겠네 진짜, 이게 광기의 체스지!!',
              '더 룩!! 기물 아까운 줄 모르고 폭죽 터뜨리네?! 칼슨도 이거 보고 체스판 엎고 도망갔다!!',
            ], p)
          : pick([
              '더 룩!! 아니 룩을 거기다 던지네?! 나 방금 체스판에 절할 뻔했잖아!',
              '우와 룩 희생?! 정장 꺼내 입고 엄지 두 개 다 올려줄게, 낭만 치사량이다!',
            ], p);
      }
      if (info.sacType === 'q' || sac === '퀸') {
        return spicy
          ? pick([
              '야!! 퀸을 왜 거기다 던져!! 미친놈아 그게 정답이네?! 너 스톡피쉬 인간형이지, 당장 불어!!',
              '퀸을 국밥 깍두기처럼 던지네?! 오늘 네 손가락에 체스 귀신 세 마리 빙의했냐?!',
            ], p)
          : pick([
              '잠깐, 퀸을 버렸다고?! 아니 그게 정답이네!! 오늘 손 완전 신들렸어!',
              '와 퀸 희생 탁월함!! 이거 액자 만들어서 방에 걸어놔도 되겠는데?!',
            ], p);
      }
      if (sac) {
        return spicy
          ? pick([
              `야 미쳤어?! ${josa(sac, '을', '를')} 쓰레기통에 버렸는데 그게 천재 수라고?! 나 지금 정장 찢고 날아갈 뻔!!`,
              `${josa(sac, '을', '를')} 공짜로 던지고 쪼개고 있네?! 이 광기 어쩔 거야, 상대 지금 영혼 가출했다!!`,
            ], p)
          : pick([
              `와 미쳤다! ${josa(sac, '을', '를')} 과감하게 던져버리네?! 나도 이런 수 한 번만 둬보고 싶다!`,
              `우와 ${sac} 희생!! 상대 머릿속에 물음표 백 개 뜨는 소리 들린다!`,
            ], p);
      }
      return spicy
        ? pick([
            '야 너 방금 뭐 눌렀어?! 미쳤다 진짜, 내 눈알 지금 별 모양으로 고정돼서 안 풀려!!',
            '이걸 사람이 둔다고?! 솔직히 말해, 책상 밑에 알파제로 묶어놨지?!',
          ], p)
        : pick([
            '와 쩔어!! 교과서 찢어먹는 미친 탁월함이 나왔네!',
            '대박, 이 국면에서 이걸 본다고?! 너 오늘 천재 모드 켜졌어!',
          ], p);
    }
    case 'great':
      return spicy
        ? pick([
            '어 이걸 찾아?! 외나무다리에서 눈 감고 백덤블링해서 살아남았네 미친 거 아님?!',
            '야 여기 한 끗만 삐끗했으면 바로 화장장 직행이었는데 귀신같이 살았네?! 소름 돋아!',
            '유일수 딱 꽂았네! 나 방금 먼지옷 갈아입으려다 급브레이크 밟아서 목 꺾일 뻔!!',
          ], p)
        : pick([
            '우와 딱 하나뿐인 유일수를 귀신같이 찾아냈네?! 엄청 좁은 길이었는데 대박!',
            '여기 진짜 벼랑 끝이었는데 기가 막히게 살려냈어! 촉 완전 살아있네!',
            '유일수 적중!! 나 방금 심장 철렁했다가 안심했잖아!',
          ], p);
    case 'best':
      return spicy
        ? pick([
            '깔끔하게 최선! 야 너 오늘 머리에서 기계음 들리는데 배터리 어디 꽂았냐?',
            '오~ 정답! 인간 탈 쓴 스톡피쉬네, 엄지 두 개 다 꺾이게 올려준다!',
            '어? 왜 이렇게 잘 둬?! 평소랑 달라서 좀 무서운데? 혹시 남의 계정 훔쳤냐?',
            '엔진이랑 뇌 동기화 100% 찍었네, 이거 체스판이 아니라 AI 쇼케이스냐?',
          ], p)
        : pick([
            '딱 최선수야! 엄지척 발사~ 지금 집중력 완전 폼 올라왔는데?',
            '오 엔진 픽이랑 소름 돋게 똑같이 뒀네! 오늘 감 진짜 좋다!',
            '깔끔하게 최선! 머릿속에 체스판 떠다니는 거 아님?!',
            '정확해! 군더더기 하나 없이 아주 시원하게 뒀네!',
          ], p);
    case 'excellent':
      return spicy
        ? pick([
            '오 좀 치네? 최선이랑 머리카락 한 올 차이야, 상대 지금 손톱 다 물어뜯었을 듯',
            '꽤 매운데? 이거 상대 멘탈에 살살 금 가기 시작하는 소리 들린다 ㅋ',
            '나쁘지 않아~ 아니 솔직히 좀 꼴받게 잘 뒀네, 인정해 줄게',
          ], p)
        : pick([
            '최선에 거의 찰싹 붙은 좋은 수야! 아주 튼튼하게 잘 가고 있어!',
            '오 날카로운데? 상대 입장에선 은근히 숨 막히겠다!',
            '좋아 좋아, 이 기세로 계속 압박 넣어보자!',
          ], p);
    case 'good':
      return spicy
        ? pick([
            '음~ 무난하네. 아직 폭탄 안 터져서 살짝 심심한데? 언제쯤 사고 쳐줄 거야?',
            '턱 괴고 구경 중~ 평화롭네, 이러다 갑자기 퀸 던지는 거 아니지?',
            '큰 사고 없이 넘겼네! 생존 신고 확인 완료~ 계속 둬봐',
          ], p)
        : pick([
            '무난하게 잘 넘겼어! 아직 평화로운 체스판이네~',
            '괜찮은 좋은 수야, 턱 괴고 여유롭게 구경할 만해!',
            '안정적으로 잘 이어가고 있어! 다음엔 어떤 수 꺼낼지 궁금하네',
          ], p);
    case 'book':
      if (egg) {
        return spicy
          ? pick([
              `어 ${egg.ko}?! 난 ${egg.ko} 좋은데!! 탐정 돋보기 켰다, 오늘도 국밥처럼 진하게 우려먹자고!`,
              `${egg.ko} 등판!! 이 맛에 체스 두지~ 근데 책 끝나자마자 뇌절하면 바로 웃어준다 ㅋ`,
              `오 ${egg.ko} 꺼냈네? 취향 아주 변태적이고 좋아! 어디까지 외웠나 돋보기로 탈탈 털어본다`,
            ], p)
          : pick([
              `오 ${egg.ko} 나왔다!! 난 ${egg.ko} 좋은데~ 탐정 돋보기 들고 같이 파보자!`,
              `${egg.ko} 정석이네! 나 이거 좋아해, 아주 든든하게 출발한다!`,
            ], p);
      }
      return spicy
        ? pick([
            '돋보기 켰다~ 아직은 교과서 복붙 구간이네, 외운 티 너무 나서 웃김 ㅋ',
            '아직 정석 책 1페이지야~ 진짜 광기는 책 덮는 순간부터 시작이지, 기대된다',
            '어디서 유튜브 강의 10분 보고 왔네? 정석 그대로 두는 거 딱 걸렸다 ㅋ',
          ], p)
        : pick([
            '탐정 모드 온~ 아직은 교과서대로 깔끔하게 밟아가는 중이야!',
            '정석 이론 구간이네! 오프닝 책 한 권 찢어먹고 왔나 본데?',
            '오 정석 라인 잘 따라가고 있어! 이제 슬슬 본격적인 싸움 시작이다!',
          ], p);
    case 'tricky':
      return spicy
        ? pick([
            '엔진 1픽은 아닌데 상대 입장에선 개열받겠네 ㅋ 아주 사악하게 함정 파놨어!',
            '허접인 척 떡밥 툭 던졌네?! 이런 사파 날먹 체스 너무 좋아서 박수 나온다 ㅋ',
            '야비함 수치 100%! 상대 지금 머리 쥐어뜯고 있을 생각 하니까 벌써 웃기네',
          ], p)
        : pick([
            '최선은 아니어도 상대 입장에선 엄청 까다롭겠는데?! 센스 있게 함정 팠네!',
            '오 은근히 낚시질 잘한다? 상대가 잠깐 멍 때리면 바로 걸려들겠어!',
            '실전에선 이런 비틀기가 진짜 무섭지! 재미있는 수야!',
          ], p);
    case 'inaccuracy':
      return spicy
        ? pick([
            '어라? 방금 살짝 나사 풀렸는데? 넥타이 풀고 진지하게 묻는다, 그거 진심이었냐?',
            '허접까진 아니고 반허접~ 방금 수 살짝 미지근해서 상대가 하품하겠다',
            '음… 망한 건 아닌데 더 지독한 수가 있었거든? 좀 더 잔인하게 뒀어야지!',
          ], p)
        : pick([
            '어라 살짝 삐끗했다! 넥타이 좀 풀고 더 좋은 수 없었나 같이 보자',
            '앗 조금 느슨했네~ 그래도 아직 크게 안 다쳤으니까 괜찮아!',
            '살짝 아쉽다! 옆에 더 맛있는 수가 숨어 있었는데~',
          ], p);
    case 'mistake':
      return spicy
        ? pick([
            '으악 뭐야!! 방금 마우스에 고양이가 뛰어내렸냐?! 흐름 다 갖다 바쳤잖아!!',
            '야!! 넥타이 확 풀어버렸다, 상대한테 밥상에 수저까지 쥐여주면 어떡해?!',
            '어이구 손가락 미끄러졌냐? 방금 수 보고 내 체스판도 같이 땀 흘리는 중이야',
          ], p)
        : pick([
            '으악 이건 좀 아픈 실수야! 괜찮아 나도 어제 퀸 공짜로 줬음, 다음 수로 만회하자!',
            '앗 흐름이 확 넘어갔네! 넥타이 풀고 어디서 꼬였는지 바로 체크해 보자',
            '어어 잠깐 흔들렸다! 상대 반격이 좀 매서운데 정신 바짝 차리자!',
          ], p);
    case 'miss':
      if (info.missedMate) {
        return spicy
          ? pick([
              '야!!!! 눈앞에 체크메이트가 네온사인 켜고 춤추고 있었는데 그걸 쌩까고 지나가?!',
              '체크메이트를 문 앞까지 배달해 줬는데 문 닫고 들어가네?! 상대 지금 로또 1등 맞은 기분일 듯!!',
            ], p)
          : pick([
              '으아아 아까워!! 눈앞에 체크메이트가 손 흔들고 있었는데 그냥 지나쳐버렸네!',
              '헉 체크메이트 찬스 놓쳤다! 나 방금 소리 지를 뻔했잖아!',
            ], p);
      }
      return spicy
        ? pick([
            '아까워 죽겠네!! 상대가 입에 떠먹여 준 걸 왜 퉤 뱉어버려?!',
            '방금 상대 뚝배기 깰 찬스였는데… 그걸 그냥 방생해 주네, 보살이냐 너?!',
          ], p)
        : pick([
            '아까워! 승기 확 잡을 대박 기회였는데 아슬아슬하게 스쳐 지나갔네!',
            '앗 방금 거 잡았으면 게임 끝날 뻔했는데 아쉽다!',
          ], p);
    case 'blunder':
      if (info.allowedMate) {
        return spicy
          ? pick([
              '야 김체붕!!!! 상대한테 체크메이트 8차선 고속도로를 뚫어줬잖아!! 나까지 먼지폭탄 맞았다고!!',
              '반박하지 마, 이것이 체평이다!! 강제 메이트 대참사 터져서 내 옷이랑 멘탈이랑 같이 폭발했어!!',
              '끄아아악!! 킹한테 목줄 채워서 상대 앞에 배달해 줬네?! 먼지 뒤집어쓰고 기절한다 진짜!!',
            ], p)
          : pick([
              '으아아 먼지폭풍 맞았어!! 상대한테 강제 메이트 길이 확 뚫려버렸잖아!!',
              '헉 큰일 났다!! 기물들아 다 도망쳐, 강제 메이트 대참사 났어!!',
            ], p);
      }
      return spicy
        ? pick([
            '야 김체붕!!!! 방금 뭐 둔 거야?! 나까지 탈탈 털려서 옷에 먼지랑 그을음 범벅 됐잖아!!',
            '아니 기물을 그냥 길바닥에 자선 기부하네?! 체평 나오는 소리 안드로메다까지 울려 퍼진다!!',
            '미쳤냐?! 방금 수 두고 안 부끄러워?! 내 멘탈이 산산조각 나서 먼지 구름 됐다고!!',
            '어어 그걸 냅다 갖다 바쳐?! 상대 지금 고맙다고 큰절 올리는 중이야, 아 내 옷 다 버렸어!!',
          ], p)
        : pick([
            '으아아 탈탈 털렸어!! 나까지 먼지 뒤집어썼잖아, 이건 좀 많이 치명적이야!',
            '헉 대참사 블런더!! 일단 옷 먼지부터 털고 어디서 터졌는지 같이 보자!',
            '어어 방금 건 심장에 안 좋다!! 다음 판엔 절대 이 각 안 주면 됨!',
          ], p);
    default:
      return spicy
        ? pick([
            '음~ 무난하네. 아직 폭탄 안 터져서 살짝 심심한데? 언제쯤 사고 쳐줄 거야?',
            '턱 괴고 구경 중~ 평화롭네, 이러다 갑자기 퀸 던지는 거 아니지?',
            '큰 사고 없이 넘겼네! 생존 신고 확인 완료~ 계속 둬봐',
          ], p)
        : pick([
            '무난하게 잘 넘겼어! 아직 평화로운 체스판이네~',
            '괜찮은 좋은 수야, 턱 괴고 여유롭게 구경할 만해!',
            '안정적으로 잘 이어가고 있어! 다음엔 어떤 수 꺼낼지 궁금하네',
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
          ? '자, 이 국면 최선수 찾아봐! 또 이상한 거 눌러서 나 먼지옷 입히면 가만 안 둔다 ㅋ'
          : '자 여기서 최선수 한번 찾아보자! 이상한 데 누르기 없기~',
        mood: 'smug',
      };
    case 'correct':
      return {
        text: spicy
          ? '오 정답!! 뇌에 기름칠 좀 하고 왔네?! 오늘따라 제정신이라 깜짝 놀랐잖아!'
          : '정답!! 와 바로 찾네, 엄지척 백 개 받아가!',
        mood: 'happy',
      };
    case 'wrong':
      return {
        text: spicy
          ? '가짠데요?! 땡!! 아니 그걸 왜 눌러, 넥타이 풀고 다시 눈 똑바로 뜨고 봐!'
          : '앗 땡! 살짝 아쉬워~ 심호흡 한 번 하고 다른 수 눌러보자!',
        mood: 'sweat',
      };
    case 'hint':
      return {
        text: spicy
          ? `에휴 힌트 준다~ 탐정 돋보기 빌려줄 테니까 ${square ? square + ' 칸 ' : ''}기물부터 째려봐!`
          : `힌트 발사! ${square ? square + ' 칸 ' : ''}기물을 유심히 봐봐, 거기서 답이 튀어나올걸?`,
        mood: 'book',
      };
    case 'done':
      return {
        text: spicy
          ? '훈련 끝!! 깔끔하게 다 찢었네 ㅋ 이제 실전에서 먼지 뒤집어쓰고 울지 마라!'
          : '실수 훈련 클리어!! 깔끔하게 다 풀었네, 이제 실전 가서 찢고 와!',
        mood: 'brilliant',
      };
    default:
      return null;
  }
}
