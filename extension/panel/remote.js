// 게임 링크(chess.com·lichess)로 끝난 게임의 기보를 받아 온다.
// 끝나지 않은 게임은 받지 않는다. 두 사이트 모두 끝난 게임만 내주는 경로를 쓰고, 결과가 없으면 거절한다.

export class LinkError extends Error {
  constructor(message, { needUser = false } = {}) {
    super(message);
    this.needUser = needUser;
  }
}

// lichess 주소 중 게임 번호처럼 생긴 여덟 글자 경로
const LICHESS_PAGES = new Set(['analysis', 'training', 'practice', 'streamer', 'tutorial', 'features', 'insights', 'password']);

// 붙여넣은 글이 게임 링크면 { site, ... }, 아니면 null(PGN으로 읽는다).
export function parseGameLink(text) {
  const raw = String(text || '').trim();
  if (!raw || /\s/.test(raw)) return null;
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw);
  } catch {
    return null;
  }
  const host = url.hostname.replace(/^www\.|^m\./, '');
  const path = url.pathname;

  if (host === 'chess.com') {
    const m = path.match(/(?:^|\/)(?:game\/(?:(live|daily)\/)?(\d+)|(live|daily)\/game\/(\d+))/);
    if (m) return { site: 'chesscom', kind: m[1] || m[3] || null, id: m[2] || m[4] };
    return { site: 'chesscom', bad: true };
  }

  if (host === 'lichess.org') {
    // 대회 중계·스터디의 한 판: /broadcast/{대회}/{라운드}/{라운드id}/{판id}, /study/{스터디id}/{판id}
    let m = path.match(/^\/broadcast\/[^/]+\/[^/]+\/([A-Za-z0-9]{8})\/([A-Za-z0-9]{8})/) ||
      path.match(/^\/study\/([A-Za-z0-9]{8})\/([A-Za-z0-9]{8})/);
    if (m) return { site: 'lichess-study', study: m[1], chapter: m[2] };
    // 일반 대국: /{8자}, 대국자용 /{12자}, 뒤에 /white·/black, 내보내기 주소 /game/export/{8자}
    m = path.match(/^\/(?:game\/export\/)?([A-Za-z0-9]{8})(?:[A-Za-z0-9]{4})?(?:\/(white|black))?\/?$/);
    if (m && !LICHESS_PAGES.has(m[1].toLowerCase())) return { site: 'lichess', id: m[1], black: m[2] === 'black' };
    return { site: 'lichess', bad: true };
  }
  return null;
}

const headerOf = (pgn, name) => (pgn.match(new RegExp(`\\[${name} "([^"]*)"\\]`)) || [])[1] || '';

function requireFinished(pgn) {
  const result = headerOf(pgn, 'Result');
  if (!result || result === '*') throw new LinkError('아직 끝나지 않았거나 취소된 게임입니다. 끝난 게임만 복기합니다.');
  const variant = headerOf(pgn, 'Variant');
  if (variant && !/^(standard|from position)$/i.test(variant)) throw new LinkError(`${variant} 변형 체스는 지원하지 않습니다.`);
}

async function getText(url, accept) {
  let res;
  try {
    res = await fetch(url, { headers: accept ? { Accept: accept } : {}, credentials: 'omit' });
  } catch {
    return { status: 0, text: '' };
  }
  return { status: res.status, text: res.ok ? await res.text() : '' };
}

// ---------- lichess ----------

async function fromLichess(link) {
  const url = link.site === 'lichess-study'
    ? `https://lichess.org/api/study/${link.study}/${link.chapter}.pgn?clocks=false&comments=false&variations=false`
    : `https://lichess.org/game/export/${link.id}?clocks=false&evals=false&opening=false&literate=false`;
  const { status, text } = await getText(url, 'application/x-chess-pgn');
  if (status === 404) throw new LinkError('lichess에서 그 게임을 찾지 못했습니다. 링크를 확인해 주세요.');
  if (status === 429) throw new LinkError('lichess가 잠시 요청을 막았습니다. 1분쯤 뒤에 다시 해 주세요.');
  if (!text) throw new LinkError('lichess에서 기보를 받지 못했습니다. 인터넷 연결을 확인해 주세요.');
  requireFinished(text);
  return { pgn: text, flipped: !!link.black };
}

// ---------- chess.com ----------
// 1) 게임 번호로 사이트 기록을 먼저 본다(비공식 주소라 막히거나 바뀔 수 있다).
// 2) 안 되면 공식 공개 API에서, 그 게임을 둔 사용자의 월별 기록을 최근 달부터 뒤져 번호로 찾는다.

const TCN = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?{~}(^)[_]@#$,./&-*++=';
const sq = (i) => 'abcdefgh'[i % 8] + (Math.floor(i / 8) + 1);

// chess.com의 수 목록 부호(두 글자에 한 수)를 e2e4 꼴로 푼다. content.js 와 같은 풀이.
function decodeMoveList(text) {
  const out = [];
  for (let i = 0; i + 1 < text.length; i += 2) {
    const from = TCN.indexOf(text[i]);
    let to = TCN.indexOf(text[i + 1]);
    if (from < 0 || from > 63 || to < 0) return null;
    let promo = '';
    if (to > 63) {
      promo = 'qnrbkp'[Math.floor((to - 64) / 3)];
      to = from + (from < 16 ? -8 : 8) + ((to - 1) % 3) - 1;
    }
    out.push(sq(from) + sq(to) + promo);
  }
  return out;
}

const sameName = (a, b) => !!a && !!b && a.toLowerCase() === b.toLowerCase();

// 결과: { game } 받음 / { unfinished: true } 진행 중 / null 못 받음(막힘·없음)
async function chesscomRecord(link) {
  for (const kind of link.kind ? [link.kind] : ['live', 'daily']) {
    const { status, text } = await getText(`https://www.chess.com/callback/${kind}/game/${link.id}`);
    if (status !== 200) continue;
    let g;
    try {
      g = JSON.parse(text).game;
    } catch {
      continue;
    }
    if (!g || typeof g.moveList !== 'string') continue;
    if (!g.isFinished) return { unfinished: true };
    const uci = decodeMoveList(g.moveList);
    if (!uci || !uci.length) continue;
    const h = g.pgnHeaders || {};
    if (h.Variant && !/^standard$/i.test(h.Variant)) throw new LinkError(`${h.Variant} 변형 체스는 지원하지 않습니다.`);
    return { game: { uci, white: h.White || '', black: h.Black || '', result: h.Result || '' } };
  }
  return null;
}

const MONTHS_BACK = 36;

async function chesscomArchive(link, user) {
  const base = `https://api.chess.com/pub/player/${encodeURIComponent(user.toLowerCase())}/games`;
  const list = await getText(base + '/archives');
  if (list.status === 404) throw new LinkError(`chess.com에 "${user}" 사용자가 없습니다.`, { needUser: true });
  let months;
  try {
    months = JSON.parse(list.text).archives;
  } catch {
    months = null;
  }
  if (!Array.isArray(months)) throw new LinkError('chess.com 공개 기록을 받지 못했습니다. 잠시 뒤에 다시 해 주세요.', { needUser: true });

  const target = Number(link.id);
  for (const month of months.slice(-MONTHS_BACK).reverse()) {
    const res = await getText(month);
    let games;
    try {
      games = JSON.parse(res.text).games || [];
    } catch {
      games = [];
    }
    let newest = 0;
    for (const g of games) {
      const m = String(g.url || '').match(/\/game\/(live|daily)\/(\d+)$/);
      if (!m || (link.kind && m[1] !== link.kind)) continue;
      if (m[2] === link.id) {
        if (g.rules && g.rules !== 'chess') throw new LinkError('변형 체스는 지원하지 않습니다.');
        requireFinished(g.pgn || '');
        return { pgn: g.pgn, flipped: sameName(g.black?.username, user) };
      }
      if (link.kind) newest = Math.max(newest, Number(m[2]));
    }
    // 번호는 종류(live·daily)별로 시간 순으로 커진다. 그 달의 마지막 번호보다 크면 더 옛날 달에는 없다.
    if (newest && newest < target) break;
  }
  throw new LinkError(
    `"${user}"의 공개 기록에서 이 게임을 찾지 못했습니다. 이 게임을 둔 사람의 이름인지 확인해 주세요. ` +
      '막 끝난 게임이면 기록에 올라오기까지 시간이 걸릴 수 있고, 진행 중인 게임은 받지 않습니다.',
    { needUser: true },
  );
}

async function fromChesscom(link, user) {
  const rec = await chesscomRecord(link);
  if (rec && rec.unfinished) throw new LinkError('아직 끝나지 않은 게임입니다. 끝난 게임만 복기합니다.');
  if (rec && rec.game) return { ...rec.game, flipped: sameName(rec.game.black, user) };
  if (!user) {
    throw new LinkError(
      'chess.com에서 이 게임을 번호로 바로 받지 못했습니다. 이 게임을 둔 사람의 chess.com 이름을 넣으면 공개 기록에서 찾습니다.',
      { needUser: true },
    );
  }
  return chesscomArchive(link, user);
}

// 링크에서 buildGame 에 넣을 입력을 만든다. user 는 chess.com 이름(없어도 된다).
export async function fetchGame(link, user) {
  if (link.bad) {
    throw new LinkError(link.site === 'chesscom'
      ? 'chess.com 게임 링크가 아닙니다. 주소에 게임 번호가 있어야 합니다(예: chess.com/game/live/123…).'
      : 'lichess 게임 링크가 아닙니다(예: lichess.org/AbCd1234).');
  }
  return link.site === 'chesscom' ? fromChesscom(link, (user || '').trim()) : fromLichess(link);
}
