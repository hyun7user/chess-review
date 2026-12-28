import { Chess } from './vendor/chess.js';
import { detectGameOpening } from './openings.js';

// ---------- 기보 읽기 ----------

function tokensToSans(text) {
  return text
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\$\d+/g, ' ')
    .replace(/\d+\.(\.\.)?/g, ' ')
    .split(/\s+/)
    .filter((t) => t && !/^(1-0|0-1|1\/2-1\/2|½-½|\*)$/.test(t));
}

function playUci(list, fen) {
  const chess = new Chess(fen);
  for (const uci of list) {
    chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  }
  return chess;
}

function playSans(list) {
  const chess = new Chess();
  for (const san of list) chess.move(san);
  return chess;
}

// 화면에서 쓰는 수 한 개의 모양
function shape(v) {
  return {
    san: v.san,
    lan: v.lan,
    from: v.from,
    to: v.to,
    color: v.color,
    piece: v.piece,
    captured: v.captured || null,
    promotion: v.promotion || null,
    flags: v.flags || '',
    number: Number(v.before.split(' ')[5]) || 1,
    capture: !!v.captured,
    check: v.san.includes('+') || v.san.includes('#'),
    mate: v.san.includes('#'),
    castle: (v.flags || '').includes('k') || (v.flags || '').includes('q'),
  };
}

// ---------- 판에서 직접 두기 ----------

// 둘 수 없는 수면 null. 승격 기물을 지정할 수 있다(기본 퀸).
export function tryMove(fen, from, to, promotion = 'q') {
  try {
    const v = new Chess(fen).move({ from, to, promotion: promotion || 'q' });
    return { move: shape(v), fen: v.after };
  } catch {
    return null;
  }
}

export function needsPromotion(fen, from, to) {
  try {
    const chess = new Chess(fen);
    return chess.moves({ square: from, verbose: true }).some((m) => m.to === to && !!m.promotion);
  } catch {
    return false;
  }
}

export function kingInCheckSquare(fen) {
  try {
    const chess = new Chess(fen);
    if (!chess.isCheck()) return null;
    const turn = chess.turn();
    for (const row of chess.board()) {
      for (const cell of row) {
        if (cell && cell.type === 'k' && cell.color === turn) return cell.square;
      }
    }
    return null;
  } catch {
    return null;
  }
}

// ---------- FEN 판 읽기 도우미 ----------

const MATERIAL_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const START_COUNTS = { q: 1, r: 2, b: 2, n: 2, p: 8 };
const CAPTURE_ORDER = ['q', 'r', 'b', 'n', 'p'];

function boardPieces(fen) {
  const rows = String(fen || '').split(' ')[0].split('/');
  const out = [];
  for (let r = 0; r < 8; r++) {
    let file = 0;
    for (const ch of rows[r] || '') {
      if (ch >= '1' && ch <= '8') {
        file += Number(ch);
        continue;
      }
      const lower = ch.toLowerCase();
      if (!(lower in MATERIAL_VALUES)) continue;
      const color = ch === ch.toUpperCase() ? 'w' : 'b';
      out.push({
        type: lower,
        color,
        square: 'abcdefgh'[file] + (8 - r),
        rank: 8 - r,
        file,
      });
      file++;
    }
  }
  return out;
}

function materialBalance(fen, color) {
  let white = 0;
  let black = 0;
  for (const p of boardPieces(fen)) {
    if (p.type === 'k') continue;
    if (p.color === 'w') white += MATERIAL_VALUES[p.type];
    else black += MATERIAL_VALUES[p.type];
  }
  const diff = white - black;
  return color === 'w' ? diff : -diff;
}

export function materialState(fen) {
  const whiteCounts = { q: 0, r: 0, b: 0, n: 0, p: 0 };
  const blackCounts = { q: 0, r: 0, b: 0, n: 0, p: 0 };
  for (const p of boardPieces(fen)) {
    if (p.type === 'k') continue;
    if (p.color === 'w') whiteCounts[p.type]++;
    else blackCounts[p.type]++;
  }
  const capturedByWhite = [];
  const capturedByBlack = [];
  for (const t of CAPTURE_ORDER) {
    for (let k = 0; k < Math.max(0, START_COUNTS[t] - blackCounts[t]); k++) capturedByWhite.push(t);
    for (let k = 0; k < Math.max(0, START_COUNTS[t] - whiteCounts[t]); k++) capturedByBlack.push(t);
  }
  const sum = (arr) => arr.reduce((s, t) => s + MATERIAL_VALUES[t], 0);
  const whitePts = sum(capturedByWhite);
  const blackPts = sum(capturedByBlack);
  return {
    capturedByWhite,
    capturedByBlack,
    diff: whitePts - blackPts,
    whitePts,
    blackPts,
  };
}

// 엔진 수순(e2e4 꼴)을 [{ move, fen }] 로 바꾼다. 안 맞는 수가 나오면 거기서 끊는다.
export function lineFromUci(fen, uciMoves, max = 10) {
  const out = [];
  let chess;
  try {
    chess = new Chess(fen);
  } catch {
    return out;
  }
  for (const uci of uciMoves.slice(0, max)) {
    try {
      const v = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      out.push({ move: shape(v), fen: v.after });
    } catch {
      break;
    }
  }
  return out;
}

export function legalTargets(fen, square) {
  try {
    return new Chess(fen).moves({ square, verbose: true }).map((m) => m.to);
  } catch {
    return [];
  }
}

export function isTerminal(fen) {
  try {
    return new Chess(fen).moves().length === 0;
  } catch {
    return true;
  }
}

// input: { pgn } 또는 { uci: [...] } 또는 { sans: [...] }. 나머지 필드(white, black, result)는 그대로 얹는다.
// uci(사이트 기록)와 sans(화면에서 읽은 글자)가 같이 오면 uci를 먼저 쓰고, 안 맞으면 sans로 넘어간다.
export function buildGame(input) {
  let chess = new Chess();
  let headers = {};
  let pgnResult;

  if (Array.isArray(input.uci) || Array.isArray(input.sans)) {
    let ok = false;
    for (const play of [() => playUci(input.uci, input.fen), () => playSans(input.sans)]) {
      try {
        chess = play();
        ok = chess.history().length > 0;
      } catch {
        ok = false;
      }
      if (ok) break;
    }
    if (!ok) throw new Error('페이지의 수 목록을 읽지 못했습니다. PGN을 직접 붙여넣어 주세요.');
  } else {
    const text = String(input.pgn || '').trim()
      .replace(/\[Result\s+"½-½"\s*\]/gi, '[Result "1/2-1/2"]')
      .replace(/(^|\s)½-½(?=\s|$)/g, (_, space) => space + '1/2-1/2');
    if (!text) throw new Error('기보가 비어 있습니다.');
    const body = text.replace(/\{[^}]*\}|;[^\n]*/g, ' ').trim();
    if (/\[Result\s+"\*"\s*\]/i.test(body) || body.endsWith('*')) {
      throw new Error('진행 중인 기보입니다. 대국이 끝난 뒤 최종 결과가 있는 PGN을 넣어 주세요.');
    }
    const declared = body.match(/\[Result\s+"([^"]+)"\s*\]/i)?.[1];
    const end = body.match(/(?:^|\s)(1-0|0-1|1\/2-1\/2)$/)?.[1];
    pgnResult = end || declared;
    if (declared && end && declared !== end) throw new Error('PGN의 Result 헤더와 마지막 결과가 다릅니다.');
    try {
      chess.loadPgn(text);
      headers = (chess.getHeaders ? chess.getHeaders() : chess.header()) || {};
    } catch {
      if (/\[FEN\s/i.test(text)) throw new Error('시작 위치와 기보가 일치하지 않습니다.');
      chess = new Chess();
    }
    if (chess.history().length === 0) {
      chess = new Chess();
      for (const san of tokensToSans(text)) {
        try {
          chess.move(san);
        } catch {
          throw new Error(`"${san}" 을(를) 수로 읽지 못했습니다. PGN이나 수 목록이 맞는지 확인해 주세요.`);
        }
      }
    }
  }

  const verbose = chess.history({ verbose: true });
  if (verbose.length === 0) throw new Error('수를 하나도 읽지 못했습니다.');

  const positions = [verbose[0].before, ...verbose.map((v) => v.after)];
  const moves = verbose.map(shape);

  let result = input.result || pgnResult || headers.Result || '';
  if (result === '½-½') result = '1/2-1/2';
  if (!['1-0', '0-1', '1/2-1/2'].includes(result)) result = '';

  const forced = chess.isCheckmate() ? (chess.turn() === 'w' ? '0-1' : '1-0')
    : chess.isStalemate() || chess.isInsufficientMaterial() ? '1/2-1/2' : null;
  if (forced && result && result !== forced) throw new Error('기보의 결과가 마지막 판과 다릅니다. 결과를 확인해 주세요.');

  if (forced) result = forced;
  if (!result && input.pgn) throw new Error('기보 끝에 대국 결과가 필요합니다. 1-0, 0-1 또는 1/2-1/2를 확인해 주세요.');

  // 반복과 50수 규칙은 실제로 무승부가 확정된 경우에만 적용한다.
  const drawn = result === '1/2-1/2' && chess.isDraw();
  let terminal = null;
  if (drawn || forced) {
    terminal = chess.isCheckmate()
      ? { depth: 99, cp: null, mate: null, mated: chess.turn(), pv: [], bestmove: null, second: null }
      : { depth: 99, cp: 0, mate: null, pv: [], bestmove: null, second: null };
  }

  const name = (v) => (v && v !== '?' ? v : '');
  return {
    positions,
    moves,
    terminal,
    sourceId: input.sourceId || headers.Link || [headers.Site, headers.Date, headers.UTCTime, headers.Round]
      .filter(v => v && !/^[?.]+$/.test(v)).join('|'),
    white: name(input.white) || name(headers.White) || '백',
    black: name(input.black) || name(headers.Black) || '흑',
    result,
  };
}

// ---------- 평가값 ----------

// 평가는 모두 백 기준. 반환값은 백의 승률(0~100).
export function winPercent(ev) {
  if (ev.mated) return ev.mated === 'w' ? 0 : 100;
  if (ev.mate !== null && ev.mate !== undefined) return ev.mate > 0 ? 100 : 0;
  const cp = Math.max(-2000, Math.min(2000, ev.cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function evalLabel(ev) {
  if (!ev) return '…';
  if (ev.mated) return '#';
  if (ev.mate !== null && ev.mate !== undefined) return (ev.mate > 0 ? '' : '-') + 'M' + Math.abs(ev.mate);
  const v = ev.cp / 100;
  return (v > 0 ? '+' : '') + v.toFixed(1);
}

export function toWhite(raw, fen) {
  const sign = fen.split(' ')[1] === 'w' ? 1 : -1;
  const conv = (v) => (v === null || v === undefined ? null : v * sign);
  const norm = (r) => ({
    depth: r.depth ?? raw.depth,
    cp: conv(r.cp),
    mate: conv(r.mate),
    pv: r.pv || [],
    bestmove: r.bestmove,
  });
  return normalizeEval({ ...norm(raw), second: raw.second && norm(raw.second) });
}

// 점수가 붙은 실제 수순을 기준으로 삼는다. 다른 수순의 꼬리를 이어 붙이지 않는다.
export function normalizeEval(ev) {
  const first = ev.pv?.[0] || ev.bestmove || null;
  const second = ev.second && ev.second.depth === ev.depth ? normalizeEval(ev.second) : null;
  return {
    ...ev, bestmove: first, pv: ev.pv?.length ? ev.pv : first ? [first] : [],
    second: second?.bestmove && second.bestmove !== first ? second : null,
  };
}

// 전체 분석과 실시간 추천 모두 마지막 비가역 수 이후의 같은 이력을 사용한다.
export function searchPosition(game, ply) {
  let start = ply;
  while (start > 0 && game.positions[start].split(' ')[4] !== '0') start--;
  return { fen: game.positions[start], moves: game.moves.slice(start, ply).map(m => m.lan) };
}

export function variationPosition(game, variation, index) {
  const start = searchPosition(game, variation.base);
  for (let i = 0; i < index; i++) {
    if (variation.fens[i].split(' ')[4] === '0') {
      start.fen = variation.fens[i];
      start.moves = [];
    } else start.moves.push(variation.moves[i].lan);
  }
  return start;
}

export function preferEvaluation(current, candidate, live = false) {
  if (!current || candidate.depth > current.depth) return candidate;
  if (live && candidate.depth === current.depth && candidate.pv?.length) return candidate;
  return current;
}

// 한 깊이의 후보들이 모두 모였을 때만 순위를 교체한다.
export function collectLines(fen, count, publish) {
  const size = Math.min(count, new Chess(fen).moves().length);
  let pending = [];
  return info => {
    if (info.multipv === 1) pending = [];
    if (info.multipv !== pending.length + 1 || !info.pv?.length) return;
    if (pending.length && pending[0].depth !== info.depth) return;
    const line = toWhite(info, fen);
    if (pending.some(other => other.bestmove === line.bestmove)) return;
    pending.push(line);
    if (pending.length === size) publish(pending);
  };
}

// ---------- 기물 희생 감지 ----------

const NO_SACRIFICE = { isSacrifice: false, sacrificedPiece: null, square: null, netCost: 0 };

// 같은 칸에서 이어지는 교환만 본다(고전적인 SEE). side 차례에 sq의 상대 기물을 잡을 때의 순이득.
function seeGain(chess, sq, side, depth) {
  if (depth <= 0) return 0;
  let caps;
  try {
    caps = chess.moves({ verbose: true }).filter((m) => m.to === sq && m.captured);
  } catch {
    return 0;
  }
  if (!caps.length) return 0;
  let best = 0; // 안 잡아도 된다
  for (const m of caps) {
    const gain = MATERIAL_VALUES[m.captured] || 0;
    let next;
    try {
      next = new Chess(chess.fen());
      next.move({ from: m.from, to: m.to, promotion: m.promotion });
    } catch {
      continue;
    }
    const opp = side === 'w' ? 'b' : 'w';
    const value = gain - seeGain(next, sq, opp, depth - 1);
    if (value > best) best = value;
  }
  return best;
}

// 움직이기 전에 그 칸의 기물이 이미 '이득이 되는' 공격을 받고 있었는지.
function wasProfitablyCapturableBefore(beforeChess, square, owner) {
  const piece = beforeChess.get(square);
  if (!piece || piece.color !== owner) return false;
  const opp = owner === 'w' ? 'b' : 'w';
  const attackers = beforeChess.attackers(square, opp) || [];
  if (!attackers.length) return false;
  const defenders = beforeChess.attackers(square, owner) || [];
  const value = MATERIAL_VALUES[piece.type] || 0;
  if (!defenders.length) return true;
  let minAttacker = Infinity;
  for (const sq of attackers) {
    const a = beforeChess.get(sq);
    if (a) minAttacker = Math.min(minAttacker, MATERIAL_VALUES[a.type] || 0);
  }
  return minAttacker < value;
}

// 희생 판정: 기물을 내주고도 즉시 같은 칸에서 동등 이상의 기물을 되잡지 못하는 경우.
export function detectSacrifice(fenBefore, move, fenAfter) {
  if (!fenBefore || !move || !fenAfter) return { ...NO_SACRIFICE };
  let beforeChess;
  let afterChess;
  try {
    beforeChess = new Chess(fenBefore);
    afterChess = new Chess(fenAfter);
  } catch {
    return { ...NO_SACRIFICE };
  }

  const mover = move.color || beforeChess.turn();
  let legalCount = 0;
  try {
    legalCount = beforeChess.moves().length;
  } catch {
    legalCount = 2;
  }
  if (legalCount <= 1) return { ...NO_SACRIFICE };

  const beforeBal = materialBalance(fenBefore, mover);
  const pieceOnSquare = new Map();
  for (const p of boardPieces(fenAfter)) {
    if (p.color === mover) pieceOnSquare.set(p.square, p.type);
  }

  let oppCaps = [];
  try {
    oppCaps = afterChess.moves({ verbose: true }).filter((m) => m.captured);
  } catch {
    return { ...NO_SACRIFICE };
  }

  let best = null;
  for (const cap of oppCaps) {
    const targetType = pieceOnSquare.get(cap.to);
    if (!targetType) continue;
    const lostVal = MATERIAL_VALUES[targetType] || 0;
    if (lostVal < 3) continue; // 나이트/비숍/룩/퀸만 희생 후보

    const isMovedPiece = cap.to === move.to;
    if (!isMovedPiece && wasProfitablyCapturableBefore(beforeChess, cap.to, mover)) continue;

    let afterCap;
    try {
      afterCap = new Chess(fenAfter);
      afterCap.move({ from: cap.from, to: cap.to, promotion: cap.promotion });
    } catch {
      continue;
    }

    const afterCapBal = materialBalance(afterCap.fen(), mover);
    // 상대가 잡아간 기물의 가치가 내가 잃은 기물과 같거나 클 때만 되잡기 보상을 인정한다.
    const capPieceVal = MATERIAL_VALUES[cap.piece] || 0;
    let compensation = 0;
    if (capPieceVal >= lostVal) {
      compensation = seeGain(afterCap, cap.to, mover, 4);
      if (compensation < 0) compensation = 0;
    }
    const finalBal = afterCapBal + compensation;
    let netCost = beforeBal - finalBal;
    if (netCost < 0) netCost = 0;

    if (!best || netCost > best.netCost) {
      best = { netCost, square: cap.to, sacrificedPiece: targetType };
    }
  }

  if (!best || best.netCost < 2) return { ...NO_SACRIFICE };
  // 이미 크게 뒤지고 있어 어쩔 수 없이 교환하는 경우는 제외한다.
  if (beforeBal <= -6 && best.netCost <= 3 && move.captured) return { ...NO_SACRIFICE };

  return {
    isSacrifice: true,
    sacrificedPiece: best.sacrificedPiece,
    square: best.square,
    netCost: Math.round(best.netCost * 100) / 100,
  };
}

// ---------- 수 판정 ----------

export const CLASS_INFO = {
  brilliant: { label: '탁월함', mark: '!!', order: 0 },
  great: { label: '유일수', mark: '!', order: 1 },
  best: { label: '최선', mark: '★', order: 2 },
  excellent: { label: '우수함', mark: '', order: 3 },
  good: { label: '좋은 수', mark: '', order: 4 },
  book: { label: '이론수', mark: '📖', order: 5 },
  tricky: { label: '까다로움', mark: '!?', order: 6 },
  inaccuracy: { label: '부정확', mark: '?!', order: 7 },
  mistake: { label: '실수', mark: '?', order: 8 },
  miss: { label: '놓침', mark: '✕', order: 9 },
  blunder: { label: '블런더', mark: '??', order: 10 },
};

export const BAD_CLASSES = new Set(['inaccuracy', 'mistake', 'miss', 'blunder']);
export const TRAIN_CLASSES = new Set(['mistake', 'miss', 'blunder']);
const ALL_CLASSES = Object.keys(CLASS_INFO);

// 승률 하락폭(%p) 기준. 기대 승점 모델의 0.05 / 0.10 / 0.20 과 같다.
const INACCURACY = 5;
const MISTAKE = 10;
const BLUNDER = 20;

function evalToCp(ev) {
  if (!ev) return 0;
  if (ev.mated) return ev.mated === 'w' ? -1000 : 1000;
  if (ev.mate !== null && ev.mate !== undefined) return ev.mate > 0 ? 1000 : -1000;
  const cp = Number.isFinite(ev.cp) ? ev.cp : 0;
  return Math.max(-1000, Math.min(1000, cp));
}

// 이 수를 둔 쪽 기준의 메이트 방향: +1 이면 두는 쪽이 메이트, -1 이면 상대가 메이트.
function mateForSide(ev, color) {
  if (!ev) return 0;
  const opp = color === 'w' ? 'b' : 'w';
  if (ev.mated) {
    if (ev.mated === opp) return 1;
    if (ev.mated === color) return -1;
  }
  if (ev.mate !== null && ev.mate !== undefined && ev.mate !== 0) {
    return Math.sign(ev.mate) * (color === 'w' ? 1 : -1);
  }
  return 0;
}

function lichessAccuracy(drop) {
  return Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
}

export function judge(game, evals, opening = null) {
  const open = opening || game._opening || (game._opening = detectGameOpening(game.positions));
  const bookPly = (open && open.bookPly) || 0;

  if (!game._legalCounts) {
    game._legalCounts = game.positions.map((fen) => {
      try {
        return new Chess(fen).moves().length;
      } catch {
        return 0;
      }
    });
  }
  const legalCounts = game._legalCounts;
  if (!game._sacs) game._sacs = new Array(game.moves.length).fill(undefined);

  const sacAt = (i) => {
    if (game._sacs[i] === undefined) {
      const lc = legalCounts[i] ?? 2;
      game._sacs[i] =
        lc <= 1
          ? { ...NO_SACRIFICE }
          : detectSacrifice(game.positions[i], game.moves[i], game.positions[i + 1]);
    }
    return game._sacs[i];
  };

  // 1차: 수마다 기본 수치 계산
  const raw = game.moves.map((move, i) => {
    const a = evals[i];
    const b = evals[i + 1];
    if (!a || !b) return null;
    const color = move.color;
    const wa = winPercent(a);
    const wb = winPercent(b);
    const before = color === 'w' ? wa : 100 - wa;
    const after = color === 'w' ? wb : 100 - wb;
    const isBest = a.bestmove === move.lan || (Array.isArray(a.pv) && a.pv[0] === move.lan);
    const drop = isBest ? 0 : Math.max(0, before - after);

    const cpBefore = color === 'w' ? evalToCp(a) : -evalToCp(a);
    const cpAfter = color === 'w' ? evalToCp(b) : -evalToCp(b);
    const cpl = isBest ? 0 : Math.max(0, Math.min(1000, cpBefore - cpAfter));

    let secondGap = null;
    if (a.second) {
      const sw = winPercent(a.second);
      const secondWin = color === 'w' ? sw : 100 - sw;
      secondGap = Math.max(0, before - secondWin);
    }

    const mateBefore = mateForSide(a, color);
    const mateAfter = mateForSide(b, color);
    return {
      before,
      after,
      isBest,
      drop,
      cpl,
      secondGap,
      mateBefore,
      mateAfter,
      oppHadMate: mateBefore < 0,
      oppNowHasMate: mateAfter < 0,
    };
  });

  // 2차: 분류
  return game.moves.map((move, i) => {
    const r = raw[i];
    if (!r) return null;
    const color = move.color;
    const moverSign = color === 'w' ? 1 : -1;
    const a = evals[i];
    const b = evals[i + 1];
    const lc = legalCounts[i] ?? 0;
    const prevDrop = i > 0 && raw[i - 1] ? raw[i - 1].drop : 0;
    const sac = sacAt(i);

    const isBook =
      i + 1 <= bookPly &&
      r.drop < 5 &&
      !(a && a.mate && Math.sign(a.mate) === moverSign);

    const allowedMate = !r.oppHadMate && r.oppNowHasMate;
    let cls = 'good';
    if (isBook) {
      cls = 'book';
    } else if (lc > 1 && (r.isBest || r.drop <= 1.5) && sac.isSacrifice) {
      const afterOk = r.after >= 45 || (r.before < 35 && r.after >= 40);
      const mateCond = !!(
        move.san.includes('#') ||
        (b && b.mate !== null && b.mate !== undefined && Math.sign(b.mate) === moverSign && Math.abs(b.mate) <= 3)
      );
      const majorMateSac =
        mateCond && (sac.sacrificedPiece === 'q' || sac.sacrificedPiece === 'r') && sac.netCost >= 4;
      const beforeOk = r.before < 92 || (r.before < 94 && mateCond) || majorMateSac;
      const secondOk = r.secondGap === null || r.secondGap >= 3 || majorMateSac;
      if (afterOk && beforeOk && secondOk) cls = 'brilliant';
    }

    if (cls === 'good') {
      let isGreat = false;
      if (
        lc > 1 &&
        (r.isBest || r.drop <= 1.0) &&
        r.secondGap !== null &&
        r.secondGap >= 11 &&
        ((r.before >= 18 && r.before <= 90) || prevDrop >= 12)
      ) {
        isGreat = true;
      }
      if (isGreat) {
        cls = 'great';
      } else if (r.isBest || r.drop === 0) {
        cls = 'best';
      } else {
        const hadShot = (i > 0 && prevDrop >= 10) || r.before >= 70;
        const isMiss = hadShot && r.drop >= 10 && r.after >= 38 && !allowedMate;
        if ((r.drop >= BLUNDER && !isMiss) || allowedMate) cls = 'blunder';
        else if (isMiss) cls = 'miss';
        else if (r.drop >= MISTAKE) cls = 'mistake';
        else if (r.drop >= INACCURACY) cls = 'inaccuracy';
        else if (r.drop < 2) cls = 'excellent';
        else cls = 'good';
      }
    }

    // 까다로움(!?): 최선은 아니지만 상대가 정확한 유일 응수를 찾기 어려운 압박 수.
    let oppSecondGap = null;
    if (
      cls !== 'book' &&
      cls !== 'brilliant' &&
      cls !== 'great' &&
      cls !== 'best' &&
      !allowedMate &&
      r.drop > 0 &&
      r.drop < 9
    ) {
      if (b && b.second && (legalCounts[i + 1] ?? 0) > 1) {
        const oppBest = color === 'w' ? 100 - winPercent(b) : winPercent(b);
        const oppSecond = color === 'w' ? 100 - winPercent(b.second) : winPercent(b.second);
        oppSecondGap = Math.max(0, oppBest - oppSecond);
        if (
          oppSecondGap >= 12 &&
          r.after >= 25 &&
          r.after <= 88 &&
          (move.check || move.capture || sac.isSacrifice || oppSecondGap >= 18)
        ) {
          cls = 'tricky';
        }
      }
    }

    const acc = r.isBest || cls === 'book' ? 100 : lichessAccuracy(r.drop);

    return {
      cls,
      drop: r.drop,
      cpl: r.cpl,
      before: r.before,
      after: r.after,
      isBest: r.isBest,
      acc,
      secondGap: r.secondGap,
      oppSecondGap,
      sacrifice: sac,
    };
  });
}

// ---------- 게임 단계 ----------

function boardPhaseInfo(fen) {
  const pieces = boardPieces(fen);
  let nonPawnMat = 0;
  let queens = 0;
  let leftBackRank = 0;
  for (const p of pieces) {
    if (p.type === 'p' || p.type === 'k') continue;
    if (p.type === 'q') {
      queens++;
      nonPawnMat += 9;
    } else if (p.type === 'r') nonPawnMat += 5;
    else if (p.type === 'b' || p.type === 'n') nonPawnMat += 3;
    const homeRank = p.color === 'w' ? 1 : 8;
    if (p.rank !== homeRank) leftBackRank++;
  }
  return { nonPawnMat, noQueens: queens === 0, leftBackRank };
}

export function detectPhases(game, bookPly = 0) {
  const n = game.moves.length;
  let openingEnd = Math.min(16, Math.max(bookPly || 0, 6), n);

  const earlyLimit = Math.min(16, n);
  for (let k = 1; k <= earlyLimit; k++) {
    if (k >= openingEnd) break;
    const info = boardPhaseInfo(game.positions[k]);
    if (info.noQueens && info.leftBackRank >= 4) {
      openingEnd = k;
      break;
    }
  }

  let endgameStart = n + 1;
  for (let k = 1; k <= n; k++) {
    const info = boardPhaseInfo(game.positions[k]);
    if (info.nonPawnMat <= 24 || (info.noQueens && info.nonPawnMat <= 20)) {
      endgameStart = k;
      break;
    }
  }

  if (endgameStart <= openingEnd) openingEnd = Math.max(0, endgameStart - 1);

  return {
    openingEnd,
    endgameStart,
    phaseOf(ply) {
      if (ply <= openingEnd) return 'opening';
      if (ply >= endgameStart) return 'endgame';
      return 'middlegame';
    },
  };
}

// ---------- 요약 ----------

function newSideStats() {
  const s = { n: 0, accSum: 0, cplSum: 0, accuracy: null, acpl: null, estimatedElo: null };
  for (const c of ALL_CLASSES) s[c] = 0;
  return s;
}

function estimateElo(stats, side, result) {
  if (!stats.n || stats.accuracy === null || stats.acpl === null) return null;
  const acc = Math.max(0, Math.min(1, stats.accuracy / 100));
  const fromAcc = 350 + 2450 * Math.pow(acc, 2.2);
  const fromAcpl = 2900 - 380 * Math.log(Math.max(1, stats.acpl) + 4);
  let est = 0.55 * fromAcc + 0.45 * fromAcpl;
  let bonus = 0;
  if (result === '1-0') bonus = side === 'w' ? 80 : -80;
  else if (result === '0-1') bonus = side === 'w' ? -80 : 80;
  const short = Math.min(1, stats.n / 6);
  est += bonus * short;
  est = Math.max(400, Math.min(2850, est));
  return Math.round(est / 50) * 50;
}

export function summarize(game, judged, evals = null, phases = null) {
  const out = { w: newSideStats(), b: newSideStats() };
  const phase = phases || detectPhases(game);
  const phaseAcc = {
    opening: { sum: 0, n: 0 },
    middlegame: { sum: 0, n: 0 },
    endgame: { sum: 0, n: 0 },
  };
  const sidePhaseAcc = {
    w: { opening: { sum: 0, n: 0 }, middlegame: { sum: 0, n: 0 }, endgame: { sum: 0, n: 0 } },
    b: { opening: { sum: 0, n: 0 }, middlegame: { sum: 0, n: 0 }, endgame: { sum: 0, n: 0 } },
  };

  judged.forEach((j, i) => {
    if (!j) return;
    const color = game.moves[i].color;
    const s = out[color];
    if (j.cls in s) s[j.cls]++;
    s.accSum += j.acc;
    s.cplSum += typeof j.cpl === 'number' ? j.cpl : 0;
    s.n++;

    const ph = phase.phaseOf(i + 1);
    if (phaseAcc[ph]) {
      phaseAcc[ph].sum += j.acc;
      phaseAcc[ph].n++;
      sidePhaseAcc[color][ph].sum += j.acc;
      sidePhaseAcc[color][ph].n++;
    }
  });

  for (const side of ['w', 'b']) {
    const s = out[side];
    s.accuracy = s.n ? s.accSum / s.n : null;
    s.acpl = s.n ? Math.round(s.cplSum / s.n) : null;
    s.estimatedElo = estimateElo(s, side, game.result || '');
    s.phases = {};
    for (const key of ['opening', 'middlegame', 'endgame']) {
      const p = sidePhaseAcc[side][key];
      s.phases[key] = { acc: p.n ? p.sum / p.n : null, n: p.n };
    }
  }

  const phasesOut = { openingEnd: phase.openingEnd, endgameStart: phase.endgameStart };
  for (const key of ['opening', 'middlegame', 'endgame']) {
    const p = phaseAcc[key];
    phasesOut[key] = { acc: p.n ? p.sum / p.n : null, n: p.n };
  }

  return { w: out.w, b: out.b, phases: phasesOut };
}

// ---------- 주요 장면 ----------

const KEY_LABELS = {
  brilliant: '탁월함 — 기물을 내주고도 승부를 가른 수',
  great: '유일수 — 흐름을 지키거나 바꾼 결정적 한 수',
  tricky: '까다로움 — 상대가 대응하기 어려운 압박 수',
  blunder: '블런더 — 승부를 넘긴 실수',
  miss: '놓침 — 결정적 기회를 놓친 수',
  mistake: '실수 — 흐름이 바뀐 수',
};

function momentScore(j) {
  let score = 0;
  if (j.cls === 'brilliant') score += 35;
  else if (j.cls === 'great') score += 20;
  else if (j.cls === 'tricky') score += 14;
  else if (j.cls === 'blunder') score += 30 + j.drop * 0.5;
  else if (j.cls === 'miss') score += 24 + j.drop * 0.4;
  else if (j.cls === 'mistake') score += 15 + j.drop * 0.3;
  const crossed = (j.before - 50) * (j.after - 50) < 0;
  if (crossed) score += 12;
  return score;
}

export function findKeyMoments(game, judged, evals, limit = 5) {
  const candidates = [];
  judged.forEach((j, i) => {
    if (!j) return;
    const score = momentScore(j);
    if (score > 0) candidates.push({ i, score, j });
  });
  candidates.sort((x, y) => y.score - x.score || x.i - y.i);

  const picked = [];
  for (const cand of candidates) {
    if (picked.length >= limit) break;
    const near = picked.find((p) => Math.abs(p.i - cand.i) <= 1);
    if (near && (near.score < 30 || cand.score < 30)) continue;
    picked.push(cand);
  }
  picked.sort((x, y) => x.i - y.i);

  return picked.map(({ i, j }) => {
    const move = game.moves[i];
    return {
      ply: i + 1,
      move,
      san: move.san,
      cls: j.cls,
      drop: j.drop,
      before: j.before,
      after: j.after,
      label: KEY_LABELS[j.cls] || `${CLASS_INFO[j.cls].label} — 전환점`,
    };
  });
}

// UCI 수순을 SAN으로 바꾼다. 중간에 안 맞는 수가 나오면 거기서 끊는다.
export function uciLineToSan(fen, uciMoves, max = 6) {
  const out = [];
  let chess;
  try {
    chess = new Chess(fen);
  } catch {
    return out;
  }
  for (const uci of uciMoves.slice(0, max)) {
    try {
      const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
      out.push(m.san);
    } catch {
      break;
    }
  }
  return out;
}

// ---------- 분석 실행 ----------

export const DEPTH_PRESETS = {
  fast: {
    label: '빠름',
    pass1: { depth: 11, movetime: 900, multiPv: 2 },
    pass2: { depth: 16, movetime: 1800, multiPv: 2 },
  },
  standard: {
    label: '표준',
    pass1: { depth: 13, movetime: 1300, multiPv: 2 },
    pass2: { depth: 18, movetime: 2600, multiPv: 2 },
  },
  deep: {
    label: '정밀',
    pass1: { depth: 15, movetime: 1800, multiPv: 2 },
    pass2: { depth: 21, movetime: 4000, multiPv: 2 },
  },
};

export function canReuseAnalysis(saved, game, preset) {
  const modes = ['fast', 'standard', 'deep'];
  return saved?.v === 4 && modes.includes(preset) &&
    modes.indexOf(saved.preset) >= modes.indexOf(preset) &&
    saved.meta?.result === game.result &&
    Array.isArray(saved.evals) && saved.evals.length === game.positions.length &&
    saved.evals.every(e => e && (Number.isFinite(e.cp) || Number.isFinite(e.mate) || e.mated));
}

// 1차로 전체를 얕게 훑고, 의심 가는 수의 앞뒤 포지션만 깊게 다시 본다.
export async function runAnalysis(game, engine, { preset = 'standard', opening = null, isCancelled, onEval, onPhase } = {}) {
  const limits = DEPTH_PRESETS[preset] || DEPTH_PRESETS.standard;
  const n = game.positions.length;
  const evals = new Array(n).fill(null);
  const cancelled = () => (typeof isCancelled === 'function' ? !!isCancelled() : false);

  const evalAt = async (i, lim) => {
    if (i === n - 1 && game.terminal) return game.terminal;
    const { fen, moves } = searchPosition(game, i);
    const raw = await engine.evaluate(fen, { ...lim, moves });
    return toWhite(raw, game.positions[i]);
  };

  onPhase?.({ phase: 1, done: 0, total: n });
  for (let i = 0; i < n; i++) {
    if (cancelled()) return;
    evals[i] = await evalAt(i, limits.pass1);
    if (cancelled()) return;
    onEval?.(i, evals[i]);
    onPhase?.({ phase: 1, done: i + 1, total: n });
  }

  const judged = judge(game, evals, opening);
  const open = opening || game._opening || detectGameOpening(game.positions);
  const bookPly = (open && open.bookPly) || 0;
  const targets = new Set();

  judged.forEach((j, i) => {
    if (!j) return;
    const a = evals[i];
    const b = evals[i + 1];
    const mateChanged = !!(a && b) && (!!a.mate !== !!b.mate);
    const isBook = j.cls === 'book' && i + 1 <= bookPly;
    if (isBook) return;
    if (j.drop >= 4 || j.cls === 'brilliant' || j.cls === 'great' || mateChanged) {
      targets.add(i);
      targets.add(i + 1);
    }
  });

  const list = [...targets].sort((x, y) => x - y);
  onPhase?.({ phase: 2, done: 0, total: list.length });
  for (let k = 0; k < list.length; k++) {
    if (cancelled()) return;
    const i = list[k];
    const ev = await evalAt(i, limits.pass2);
    if (cancelled()) return;
    if (!evals[i] || ev.depth >= evals[i].depth) {
      evals[i] = ev;
      onEval?.(i, ev);
    }
    onPhase?.({ phase: 2, done: k + 1, total: list.length });
  }
  onPhase?.({ phase: 3, done: 1, total: 1 });
}

// ---------- 주석 PGN 내보내기 ----------

const NAG_BY_CLASS = {
  brilliant: '$3',
  great: '$1',
  tricky: '$5',
  inaccuracy: '$6',
  mistake: '$2',
  blunder: '$4',
};

function evalComment(ev) {
  if (!ev) return '';
  if (ev.mated) return ev.mated === 'w' ? '{[%eval -#0]}' : '{[%eval #0]}';
  if (ev.mate !== null && ev.mate !== undefined) {
    const abs = Math.abs(ev.mate);
    return `{[%eval ${ev.mate > 0 ? '#' : '-#'}${abs}]}`;
  }
  if (ev.cp === null || ev.cp === undefined) return '';
  const v = ev.cp / 100;
  const sign = v >= 0 ? '+' : '-';
  return `{[%eval ${sign}${Math.abs(v).toFixed(2)}]}`;
}

function pgnHeader(key, value) {
  const safe = String(value ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"');
  return `[${key} "${safe}"]`;
}

export function exportAnnotatedPgn(game, evals, judged, opening = null) {
  const open = opening || game._opening || detectGameOpening(game.positions);
  const result =
    game.result === '1-0' || game.result === '0-1' || game.result === '1/2-1/2' || game.result === '*'
      ? game.result
      : '*';
  const headers = [
    pgnHeader('Event', '체스 복기 분석'),
    pgnHeader('Site', '?'),
    pgnHeader('Date', '????.??.??'),
    pgnHeader('Round', '?'),
    pgnHeader('White', game.white || '백'),
    pgnHeader('Black', game.black || '흑'),
    pgnHeader('Result', result),
    pgnHeader('Annotator', '체스 복기 (Stockfish 19 lite)'),
  ];
  if (game.positions[0] !== new Chess().fen()) {
    headers.push(pgnHeader('SetUp', '1'), pgnHeader('FEN', game.positions[0]));
  }
  if (open && open.eco) headers.push(pgnHeader('ECO', open.eco));
  if (open && open.name) headers.push(pgnHeader('Opening', open.name));

  const chunks = [];
  game.moves.forEach((move, i) => {
    const j = judged ? judged[i] : null;
    const prefix = move.color === 'w' ? `${move.number}.` : i === 0 ? `${move.number}...` : '';
    let token = `${prefix ? prefix + ' ' : ''}${move.san}`;
    const nag = j ? NAG_BY_CLASS[j.cls] : '';
    if (nag) token += ` ${nag}`;
    const comment = evalComment(evals ? evals[i + 1] : null);
    if (comment) token += ` ${comment}`;
    chunks.push(token);
  });
  chunks.push(result);

  // 80자 안팎으로 줄바꿈
  const lines = [];
  let line = '';
  for (const chunk of chunks) {
    if (!line) line = chunk;
    else if (line.length + 1 + chunk.length > 80) {
      lines.push(line);
      line = chunk;
    } else {
      line += ' ' + chunk;
    }
  }
  if (line) lines.push(line);

  return headers.join('\n') + '\n\n' + lines.join('\n') + '\n';
}
