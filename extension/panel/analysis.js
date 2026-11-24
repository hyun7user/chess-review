import { Chess } from './vendor/chess.js';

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

function playUci(list) {
  const chess = new Chess();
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
    number: Number(v.before.split(' ')[5]) || 1,
    capture: !!v.captured,
  };
}

// ---------- 판에서 직접 두기 ----------

// 둘 수 없는 수면 null. 승격은 퀸으로 한다.
export function tryMove(fen, from, to) {
  try {
    const v = new Chess(fen).move({ from, to, promotion: 'q' });
    return { move: shape(v), fen: v.after };
  } catch {
    return null;
  }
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

  if (Array.isArray(input.uci) || Array.isArray(input.sans)) {
    let ok = false;
    for (const play of [() => playUci(input.uci), () => playSans(input.sans)]) {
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
    const text = String(input.pgn || '').trim();
    if (!text) throw new Error('기보가 비어 있습니다.');
    try {
      chess.loadPgn(text);
      headers = (chess.getHeaders ? chess.getHeaders() : chess.header()) || {};
    } catch {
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

  // 마지막 포지션에 둘 수가 없으면 엔진에 넣지 않고 직접 판정한다.
  let terminal = null;
  if (chess.moves().length === 0) {
    terminal = chess.isCheckmate()
      ? { depth: 99, cp: null, mate: null, mated: chess.turn(), pv: [], bestmove: null }
      : { depth: 99, cp: 0, mate: null, pv: [], bestmove: null };
  }

  const name = (v) => (v && v !== '?' ? v : '');
  return {
    positions,
    moves,
    terminal,
    white: name(input.white) || name(headers.White) || '백',
    black: name(input.black) || name(headers.Black) || '흑',
    result: input.result || (headers.Result && headers.Result !== '*' ? headers.Result : ''),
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
  return {
    depth: raw.depth,
    cp: raw.cp === null ? null : raw.cp * sign,
    mate: raw.mate === null ? null : raw.mate * sign,
    pv: raw.pv,
    bestmove: raw.bestmove,
  };
}

// ---------- 수 판정 ----------

export const CLASS_INFO = {
  best: { label: '최선', mark: '★' },
  excellent: { label: '아주 좋음', mark: '' },
  good: { label: '무난', mark: '' },
  inaccuracy: { label: '부정확', mark: '?!' },
  mistake: { label: '실수', mark: '?' },
  blunder: { label: '블런더', mark: '??' },
};

// 승률 하락폭(%p) 기준. 기대 승점 모델의 0.05 / 0.10 / 0.20 과 같다.
const INACCURACY = 5;
const MISTAKE = 10;
const BLUNDER = 20;

export function judge(game, evals) {
  return game.moves.map((move, i) => {
    const a = evals[i];
    const b = evals[i + 1];
    if (!a || !b) return null;
    const wa = winPercent(a);
    const wb = winPercent(b);
    const before = move.color === 'w' ? wa : 100 - wa;
    const after = move.color === 'w' ? wb : 100 - wb;
    const isBest = a.bestmove === move.lan;
    const drop = isBest ? 0 : Math.max(0, before - after);
    let cls = 'good';
    if (isBest) cls = 'best';
    else if (drop >= BLUNDER) cls = 'blunder';
    else if (drop >= MISTAKE) cls = 'mistake';
    else if (drop >= INACCURACY) cls = 'inaccuracy';
    else if (drop < 2) cls = 'excellent';
    const acc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * drop) - 3.1669));
    return { cls, drop, before, after, isBest, acc };
  });
}

export function summarize(game, judged) {
  const side = () => ({ inaccuracy: 0, mistake: 0, blunder: 0, accSum: 0, n: 0 });
  const out = { w: side(), b: side() };
  judged.forEach((j, i) => {
    if (!j) return;
    const s = out[game.moves[i].color];
    if (j.cls in s) s[j.cls]++;
    s.accSum += j.acc;
    s.n++;
  });
  for (const s of [out.w, out.b]) s.accuracy = s.n ? s.accSum / s.n : null;
  return out;
}

// UCI 수순을 SAN으로 바꾼다. 중간에 안 맞는 수가 나오면 거기서 끊는다.
export function uciLineToSan(fen, uciMoves, max = 6) {
  const chess = new Chess(fen);
  const out = [];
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

const PASS1 = { depth: 14, movetime: 1500 };
const PASS2 = { depth: 20, movetime: 3000 };

// 1차로 전체를 얕게 훑고, 실수로 보이는 수의 앞뒤 포지션만 깊게 다시 본다.
export async function runAnalysis(game, engine, { isCancelled, onEval, onPhase }) {
  const n = game.positions.length;
  const evals = new Array(n).fill(null);

  const evalAt = async (i, limits) => {
    if (i === n - 1 && game.terminal) return game.terminal;
    return toWhite(await engine.evaluate(game.positions[i], limits), game.positions[i]);
  };

  onPhase?.({ phase: 1, done: 0, total: n });
  for (let i = 0; i < n; i++) {
    if (isCancelled()) return;
    evals[i] = await evalAt(i, PASS1);
    if (isCancelled()) return;
    onEval(i, evals[i]);
    onPhase?.({ phase: 1, done: i + 1, total: n });
  }

  const targets = new Set();
  judge(game, evals).forEach((j, i) => {
    if (j && !j.isBest && j.drop >= INACCURACY - 1) {
      targets.add(i);
      targets.add(i + 1);
    }
  });
  const list = [...targets].sort((x, y) => x - y);
  onPhase?.({ phase: 2, done: 0, total: list.length });
  for (let k = 0; k < list.length; k++) {
    if (isCancelled()) return;
    const i = list[k];
    const ev = await evalAt(i, PASS2);
    if (isCancelled()) return;
    if (ev.depth >= evals[i].depth) {
      evals[i] = ev;
      onEval(i, ev);
    }
    onPhase?.({ phase: 2, done: k + 1, total: list.length });
  }
  onPhase?.({ phase: 3, done: 1, total: 1 });
}
