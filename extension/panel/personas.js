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

export function toBanmal(text) {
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
          '어… 스테일메이트 ㅋ 다 이긴 판을 비겨버리네? 이게 진짜 예술이지',
          '스테일메이트?! 상대 킹 감금해놓고 굶겨 비기기 신공이야 뭐야',
        ], p)
      : pick([
          '어어, 스테일메이트네! 상대 킹 갈 데가 없어서 비겨버렸어',
          '헉 스테일메이트야! 아쉽지만 무승부로 마무리됐네',
        ], p);
  }

  if (info.deliveredMate) {
    return spicy
      ? pick([
          '체크메이트 ㅋ 깔끔하게 컷~ 오늘 저녁은 치킨 시켜 먹어라',
          '체크메이트! 정장 다려온 보람 있네, 아주 야무지게 접었어',
          'GG ㅋ 상대 지금 마우스 집어던지는 소리 여기까지 들린다',
        ], p)
      : pick([
          '체크메이트! 와 진짜 깔끔하게 마무리했네, 축하해!',
          '메이트 성공! 정장 입고 박수 쳐줄게, 완전 멋졌어!',
        ], p);
  }

  switch (c) {
    case 'brilliant': {
      const sac = info.sacKo || '';
      if (info.sacType === 'r' || sac === '룩') {
        return spicy
          ? pick([
              '더 룩!! 아니 룩을 그냥 팁으로 던져주네? 낭만 치사량 초과다',
              '더 룩!! 정장 꺼내 입었다, 방금 수 보고 칼슨도 의자 부쉈을 듯',
            ], p)
          : pick([
              '더 룩!! 와 룩을 과감하게 던지네? 진짜 멋있는 탁월함이야!',
              '우와 룩 희생?! 정장 입고 엄지 척 올려줄게, 낭만 넘친다!',
            ], p);
      }
      if (info.sacType === 'q' || sac === '퀸') {
        return spicy
          ? pick([
              '잠깐, 퀸을 버렸다고?! 너 지금 뇌에 스톡피쉬 19 박아놨지, 불어',
              '퀸을 공짜 뷔페처럼 던지는데 그게 정답이네? 오늘 폼 미쳤다',
            ], p)
          : pick([
              '잠깐, 퀸을 희생한 거야?! 대박, 오늘 손이 완전 신들렸네!',
              '와 퀸 희생 탁월함! 이건 두고두고 자랑해도 되겠다!',
            ], p);
      }
      if (sac) {
        return spicy
          ? pick([
              `와 미쳤다, ${josa(sac, '을', '를')} 길바닥에 던지는데 그게 정답이네?`,
              `${josa(sac, '을', '를')} 던지고 웃네… 오늘 그랜드마스터 체험판 켰냐?`,
            ], p)
          : pick([
              `와 쩔어! ${sac} 희생하는 진짜 멋진 탁월한 수야!`,
              `우와 ${josa(sac, '을', '를')} 던지는 전술을 봤네! 완전 고수 같다!`,
            ], p);
      }
      return spicy
        ? pick([
            '와 미쳤다! 방금 수 한 번 더 보려고 안경 새로 맞추고 왔다',
            '이건 반박 불가 탁월함이지, 정장 입은 보람이 있네',
          ], p)
        : pick([
            '와 쩔어! 교과서에 박제해도 될 만한 탁월한 수야!',
            '대박, 이 국면에서 이런 탁월한 수를 찾아내네!',
          ], p);
    }
    case 'great':
      return spicy
        ? pick([
            '어 이걸 찾네? 여기 외나무다리라 삐끗하면 바로 나락이었거든',
            '딱 하나 남은 탈출구를 귀신같이 뚫었네, 오늘 촉 좀 도른 듯',
            '유일수 꽂았네! 못 봤으면 지금쯤 먼지옷 입고 울고 있었음',
          ], p)
        : pick([
            '오, 딱 하나뿐인 유일수를 정확하게 찾아냈어! 대단한데?',
            '여기 엄청 좁은 길이었는데 기가 막히게 살려냈네!',
            '유일수 적중! 이런 순간에 실력이 확 티 나지',
          ], p);
    case 'best':
      return spicy
        ? pick([
            '깔끔하게 최선! 오늘 손가락에 엔진 빙의라도 했냐?',
            '오~ 정확하네, 방금 수는 인정해 줄게. 엄지척 받아가',
            '엔진이랑 텔레파시 통했어? 소름 돋게 똑같이 두네',
            '군더더기 1도 없는 최선, 이 맛에 복기 구경하지~',
          ], p)
        : pick([
            '딱 최선수야! 엄지척! 흐름이 아주 깔끔하네',
            '정확한 최선이야! 지금 집중력 진짜 좋은데?',
            '오 엔진 픽 그대로 뒀네! 아주 탄탄해',
            '깔끔하게 최선! 이 기세 그대로 밀고 가자',
          ], p);
    case 'excellent':
      return spicy
        ? pick([
            '오 좀 치는데? 최선이랑 종이 한 장 차이야',
            '꽤 날카로운데? 상대 지금 땀 뻘뻘 흘리는 소리 들림',
            '나쁘지 않아~ 아니 솔직히 좀 잘 뒀어, 살짝 인정',
          ], p)
        : pick([
            '최선에 거의 붙는 아주 좋은 수야! 잘 두고 있어',
            '오 탄탄한데? 흐름 놓치지 않고 잘 이어갔어',
            '좋아 좋아, 거의 최선급으로 깔끔하게 뒀네',
          ], p);
    case 'good':
      return spicy
        ? pick([
            '무난~ 아직 대형 사고 안 친 것만으로도 장하다',
            '음, 평화롭네. 턱 괴고 구경할 만한 무난한 수야',
            '안정적으로 잘 넘겼어. 폭풍 전야만 아니면 좋겠는데~',
          ], p)
        : pick([
            '무난하고 안정적으로 잘 이어가고 있어!',
            '괜찮은 좋은 수야, 차분하게 잘 풀어가네',
            '좋아, 큰 무리 없이 깔끔하게 넘겼어',
          ], p);
    case 'book':
      if (egg) {
        return spicy
          ? pick([
              `어 ${egg.ko}? 난 ${egg.ko} 좋은데~ 국밥처럼 든든하게 가자고`,
              `${egg.ko} 등판! 돋보기 댈 것도 없이 익숙한 그 맛이지`,
              `오 ${egg.ko} 꺼냈네? 난 ${egg.ko} 좋아, 언제부터 뇌절 오나 구경한다`,
            ], p)
          : pick([
              `오 ${egg.ko} 정석이네! 난 ${egg.ko} 좋은데~ 차분하게 풀어보자`,
              `${egg.ko} 나왔네! 탐정 돋보기 들고 같이 정석 따라가 보자`,
            ], p);
      }
      return spicy
        ? pick([
            '돋보기 꺼냈다~ 아직은 교과서 1페이지 구간이야',
            '정석 구간이네. 외운 티 좀 나는데? 슬슬 네 진짜 실력 나올 타이밍이다',
            '오프닝 책 그대로네~ 여기까진 나도 눈 감고 둔다 ㅋ',
          ], p)
        : pick([
            '정석 이론 구간이야! 아직은 책대로 깔끔하게 가는 중',
            '탐정 모드 온~ 오프닝 정석대로 아주 잘 전개하고 있어',
            '정석 라인 잘 밟고 있네! 준비 꽤 했나 본데?',
          ], p);
    case 'tricky':
      return spicy
        ? pick([
            '엔진 1픽은 아닌데 상대 입장에선 개킹받겠다 ㅋ 함정 잘 팠네',
            '야비하게 잘 비틀었네~ 상대 시간 없으면 바로 낚일 각이야',
            '허접인 척 떡밥 던졌네? 이런 사파 체스 은근 재밌단 말이지',
          ], p)
        : pick([
            '최선은 아니어도 상대가 막기 꽤 까다로운 수야! 센스 있네',
            '오, 은근히 함정 잘 팠는데? 상대가 잠깐 당황했겠다',
            '까다롭게 잘 흔들었어! 실전에선 이런 수가 꽤 잘 먹히지',
          ], p);
    case 'inaccuracy':
      return spicy
        ? pick([
            '어라? 방금 살짝 삐끗했는데? 넥타이 좀 풀어야겠다',
            '허접까진 아니고 반허접? 방금 수 살짝 느슨했다',
            '음… 망한 건 아닌데 더 매운 수가 있었거든, 좀 아쉽네',
          ], p)
        : pick([
            '어라, 살짝 아쉽네! 조금 더 탄탄한 수가 있었어',
            '살짝 삐끗했어~ 그래도 아직 충분히 만회할 만해',
            '음, 나쁘진 않은데 더 좋은 대안이 숨어 있었네',
          ], p);
    case 'mistake':
      return spicy
        ? pick([
            '으악 이건 좀 아픈데? 눈치 보지 말고 최선수 뒀어야지!',
            '잠깐, 방금 마우스에 고양이라도 올라갔어? 흐름 확 기울었잖아',
            '어이구 손이 미끄러졌냐? 상대한테 밥상을 차려줘 버렸네',
          ], p)
        : pick([
            '앗, 이건 좀 아쉬운 실수야! 흐름이 살짝 넘어갔네',
            '어어 잠깐 흔들렸어! 상대 응수를 좀 조심해야겠다',
            '으악 실수 나왔다! 넥타이 풀고 어디가 꼬였는지 같이 보자',
          ], p);
    case 'miss':
      if (info.missedMate) {
        return spicy
          ? pick([
              '야!! 눈앞에 체크메이트가 춤추고 있었는데 그걸 지나쳐?!',
              '체크메이트를 그냥 걸어서 지나갔네… 상대 지금 로또 맞은 기분일 듯',
            ], p)
          : pick([
              '아까워! 눈앞에 체크메이트 기회가 있었는데 아쉽게 지나쳤네',
              '헉 체크메이트 찬스였어! 다음엔 꼭 잡아내자',
            ], p);
      }
      return spicy
        ? pick([
            '아까워!! 상대가 숟가락으로 떠먹여 준 걸 왜 뱉어?!',
            '방금 결정타 꽂을 찬스였는데… 이 좋은 걸 그냥 흘려보내네',
          ], p)
        : pick([
            '아까워! 승기를 확 잡을 수 있는 좋은 기회였는데 놓쳤네',
            '조금만 더 봤으면 대박이었을 텐데 아쉽다!',
          ], p);
    case 'blunder':
      if (info.allowedMate) {
        return spicy
          ? pick([
              '야 김체붕!! 상대한테 체크메이트 고속도로를 깔아줬잖아!! 먼지 뒤집어썼다!!',
              '반박하지 마, 이것이 체평이다… 강제 메이트 대참사 났잖아!!',
            ], p)
          : pick([
              '으아아 먼지 뒤집어썼잖아! 상대한테 강제 메이트를 내줘버렸어',
              '헉 큰일 났다! 방금 수로 메이트 길이 확 열려버렸네',
            ], p);
      }
      return spicy
        ? pick([
            '야 김체붕!! 방금 뭐 둔 거야?! 나까지 탈탈 털려서 옷에 먼지 다 묻었잖아!!',
            '아니 기물을 그냥 자선 기부하네?! 체평 나오는 소리 우주까지 들린다!!',
            '어어 그걸 냅다 던져?! 지금 내 멘탈이랑 옷이랑 같이 너덜너덜해졌어!!',
          ], p)
        : pick([
            '으아아 탈탈 털렸다! 승부가 확 기우는 치명적인 블런더야',
            '헉 이건 좀 많이 아픈 블런더네… 옷에 먼지 털고 다음 판엔 안 당하자',
            '어어 방금 건 너무 컸어! 어디서 놓쳤는지 바로 짚고 넘어가자',
          ], p);
    default:
      return spicy
        ? pick([
            '무난~ 아직 대형 사고 안 친 것만으로도 장하다',
            '음, 평화롭네. 턱 괴고 구경할 만한 무난한 수야',
            '안정적으로 잘 넘겼어. 폭풍 전야만 아니면 좋겠는데~',
          ], p)
        : pick([
            '무난하고 안정적으로 잘 이어가고 있어!',
            '괜찮은 좋은 수야, 차분하게 잘 풀어가네',
            '좋아, 큰 무리 없이 깔끔하게 넘겼어',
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
  const facts = ensureFacts(toBanmal(baseFacts), c, i);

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
          ? '자, 이 국면 최선수 한번 찾아봐! 또 허접 수 두나 지켜본다 ㅋ'
          : '자, 여기서 더 좋은 수 한번 찾아보자! 너라면 금방 찾을걸?',
        mood: 'smug',
      };
    case 'correct':
      return {
        text: spicy
          ? '오 정답! 뇌에 기름칠 좀 했나 본데? 역시 볼 줄 아네'
          : '정답! 딱 최선수 찾아냈네, 엄지척!',
        mood: 'happy',
      };
    case 'wrong':
      return {
        text: spicy
          ? '가짠데요? 다시 생각해 봐, 넥타이 풀기 전에'
          : '앗, 그건 살짝 아쉬워! 다른 좋은 수 한번 더 찾아보자',
        mood: 'sweat',
      };
    case 'hint':
      return {
        text: spicy
          ? `힌트 준다~ 돋보기 대줄 테니까 ${square ? square + ' 칸 ' : ''}기물부터 노려봐!`
          : `힌트! ${square ? square + ' 칸 ' : ''}기물을 한번 유심히 봐봐, 거기가 핵심이야!`,
        mood: 'book',
      };
    case 'done':
      return {
        text: spicy
          ? '훈련 끝! ㅋ 깔끔하게 컷~ 이제 실전에서 먼지옷 입지 마라'
          : '실수 훈련 끝! 깔끔하게 다 풀었네, 수고했어!',
        mood: 'brilliant',
      };
    default:
      return null;
  }
}
