import { Chess } from './vendor/chess.js';
import { isChesuni, moodFor, personaCopy } from './personas.js';

const PIECE_KO = { p: '폰', n: '나이트', b: '비숍', r: '룩', q: '퀸', k: '킹' };
const PIECE_VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const BAD_CLS = new Set(['inaccuracy', 'mistake', 'miss', 'blunder']);
const PROMO_KO = { q: '퀸', r: '룩', b: '비숍', n: '나이트' };

// 한국어 받침에 따라 조사를 붙인다.
function josa(word, batchim, noBatchim) {
  const s = String(word || '');
  if (!s) return s;
  const code = s.charCodeAt(s.length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) {
    const jong = (code - 0xac00) % 28;
    if (batchim === '으로') return s + (jong === 0 || jong === 8 ? '로' : '으로');
    return s + (jong ? batchim : noBatchim);
  }
  return s + noBatchim;
}

// 백 기준 평가를 승률(0~100)로 바꾼다. (analysis.js 와 같은 식)
function winPercent(ev) {
  if (!ev) return 50;
  if (ev.mated) return ev.mated === 'w' ? 0 : 100;
  if (ev.mate !== null && ev.mate !== undefined) return ev.mate > 0 ? 100 : 0;
  const cp = Math.max(-2000, Math.min(2000, Number(ev.cp) || 0));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

function uciToSanList(fen, pv, max = 6) {
  const out = [];
  if (!fen || !Array.isArray(pv)) return out;
  let chess;
  try {
    chess = new Chess(fen);
  } catch {
    return out;
  }
  for (const uci of pv.slice(0, max)) {
    if (typeof uci !== 'string' || uci.length < 4) break;
    try {
      const m = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] || undefined });
      if (!m) break;
      out.push(m.san);
    } catch {
      break;
    }
  }
  return out;
}

// 엔진 평가에서 한쪽(색) 기준 메이트 여부를 읽는다.
function sideEval(ev, color) {
  const res = { mateFor: false, mateAgainst: false, oppMated: false, matedSelf: false };
  if (!ev) return res;
  if (ev.mated) {
    if (ev.mated === color) {
      res.mateAgainst = true;
      res.matedSelf = true;
    } else {
      res.mateFor = true;
      res.oppMated = true;
    }
    return res;
  }
  if (ev.mate !== null && ev.mate !== undefined && Number.isFinite(Number(ev.mate))) {
    const m = Number(ev.mate);
    if (m === 0) return res;
    const forMover = (color === 'w') === (m > 0);
    if (forMover) res.mateFor = true;
    else res.mateAgainst = true;
  }
  return res;
}

function mateAbs(ev) {
  if (!ev || ev.mate === null || ev.mate === undefined) return null;
  const n = Math.abs(Number(ev.mate));
  return Number.isFinite(n) ? n : null;
}

function headlineToLine(fen, ev, max, allowBestmove = true) {
  if (!ev) return null;
  const raw = Array.isArray(ev.pv) ? ev.pv.filter((u) => typeof u === 'string' && u.length >= 4) : [];
  const bm =
    allowBestmove && typeof ev.bestmove === 'string' && ev.bestmove.length >= 4 ? ev.bestmove : null;
  const candidates = [];
  if (raw.length) candidates.push(raw);
  if (bm && (!raw.length || raw[0] !== bm)) candidates.push([bm]);
  for (const cand of candidates) {
    const line = uciToSanList(fen, cand, max);
    if (line.length) return { san: line[0], line, pv: [...cand] };
  }
  return null;
}

function inspectFirstMove(fen, san) {
  if (!fen || !san) return null;
  try {
    const before = new Chess(fen);
    const chess = new Chess(fen);
    const m = chess.move(san);
    if (!m) return null;
    const captured = m.captured || null;
    const targetOwner = m.color === 'w' ? 'b' : 'w';
    const defenders = (before.attackers(m.to, targetOwner) || []).length;
    return {
      san: m.san,
      captured,
      capturedKo: captured ? PIECE_KO[captured] || null : null,
      gain: captured ? PIECE_VAL[captured] || 0 : 0,
      attackerVal: PIECE_VAL[m.piece] || 0,
      undefended: !!captured && defenders === 0,
      promotion: m.promotion || null,
      isMate: m.san.includes('#') || chess.isCheckmate(),
      isCheck: m.san.includes('+') || m.san.includes('#') || chess.isCheck(),
    };
  } catch {
    return null;
  }
}

function moveDetails(fenBefore, move) {
  try {
    const chess = new Chess(fenBefore);
    if (move.san) {
      try {
        const m = chess.move(move.san);
        if (m) return m;
      } catch {
        // SAN 이 안 맞으면 from/to 로 다시 시도한다.
      }
    }
    if (move.from && move.to) {
      return chess.move({ from: move.from, to: move.to, promotion: move.promotion || undefined });
    }
  } catch {
    // 세부 정보를 못 읽으면 호출부에서 기본값을 쓴다.
  }
  return null;
}

function detectFork(fenAfter, move, color) {
  const out = { isFork: false, targets: [] };
  if (!fenAfter || !move?.to) return out;
  let chess;
  try {
    chess = new Chess(fenAfter);
  } catch {
    return out;
  }
  const moved = chess.get(move.to);
  if (!moved) return out;
  const targets = [];
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell || cell.color === color) continue;
      try {
        const attackers = chess.attackers(cell.square, color);
        if (Array.isArray(attackers) && attackers.includes(move.to)) {
          targets.push({ square: cell.square, type: cell.type });
        }
      } catch {
        // 무시
      }
    }
  }
  if (targets.length >= 2) {
    const hasMajor = targets.some((t) => t.type === 'k' || t.type === 'q' || t.type === 'r');
    const significant = targets.filter((t) => t.type === 'k' || (PIECE_VAL[t.type] || 0) >= 3);
    if (hasMajor && significant.length >= 2) {
      out.isFork = true;
      out.targets = targets.sort((a, b) => (PIECE_VAL[b.type] || 0) - (PIECE_VAL[a.type] || 0));
    }
  }
  return out;
}

function findKing(chess, color) {
  for (const row of chess.board()) {
    for (const cell of row) {
      if (cell && cell.color === color && cell.type === 'k') return cell.square;
    }
  }
  return null;
}

function buildHeadline(cls, info, openingName) {
  switch (cls) {
    case 'brilliant':
      if (info.sacKo && (info.deliveredMate || info.moverHasMateAfter)) {
        return `환상적인 ${info.sacKo} 희생! 막을 수 없는 체크메이트를 만드는 탁월한 수입니다.`;
      }
      if (info.sacKo) return `놀라운 ${info.sacKo} 희생! 승부를 가르는 탁월한 수입니다.`;
      if (info.deliveredMate) return '놀라운 전술적 탁월함! 체크메이트로 승리를 확정짓습니다.';
      if (info.moverHasMateAfter) return '놀라운 전술적 탁월함! 강제 체크메이트 수순으로 이어집니다.';
      return '놀라운 전술적 탁월함! 국면을 결정짓는 결정적인 한 수입니다.';
    case 'great':
      if (info.moveCapture || info.givesCheck || info.fork.isFork || info.sacKo) {
        return '상대의 실수를 정확히 응징한 결정적 유일수입니다.';
      }
      return '이 국면을 지키는 유일수를 정확히 찾아냈습니다.';
    case 'book':
      return `${openingName ? openingName + '의 ' : ''}정석 이론수입니다.`;
    case 'best':
      if (info.deliveredMate) return '체크메이트로 승리를 확정짓는 최선수입니다.';
      if (info.moverHasMateAfter) return '강제 체크메이트 수순으로 이어지는 최선수입니다.';
      if (info.fork.isFork) return '포크로 상대 기물을 동시에 위협하는 최선수입니다.';
      if (info.isPromotion) return '폰 승격으로 강력한 기물을 얻는 최선수입니다.';
      if (info.isCastle) return '캐슬링으로 킹을 안전하게 지키는 최선수입니다.';
      return '엔진이 가장 높게 평가한 최선수입니다.';
    case 'tricky':
      return '엔진 최선은 아니지만 상대가 대응하기 매우 까다로운 수입니다.';
    case 'excellent':
      if (info.deliveredMate) return '체크메이트로 승리를 마무리하는 정확한 수입니다.';
      return '최선에 거의 근접한 우수한 수입니다.';
    case 'good':
      if (info.deliveredMate) return '체크메이트로 승리를 마무리하는 결정적인 수입니다.';
      return '국면을 안정적으로 이어가는 좋은 수입니다.';
    case 'inaccuracy':
      if (info.allowedMate) return '부정확한 수! 상대에게 강제 체크메이트를 허용했습니다.';
      return '조금 아쉬운 부정확한 수입니다.';
    case 'miss':
      if (info.missedMate) return '상대가 내준 체크메이트 기회를 놓쳤습니다.';
      return '상대가 내준 결정적 기회를 놓쳤습니다.';
    case 'mistake':
      if (info.allowedMate) return '형세가 크게 기우는 실수! 상대에게 체크메이트를 허용했습니다.';
      return '형세가 크게 기우는 실수입니다.';
    case 'blunder':
      if (info.allowedMate) return '치명적인 블런더! 상대에게 강제 체크메이트를 허용했습니다.';
      if (info.refCaptureCritical) return '치명적인 블런더! 상대에게 기물을 내주는 결정적인 실수입니다.';
      return '승패를 가르는 치명적인 블런더입니다.';
    default:
      if (info.deliveredMate) return '체크메이트로 승리를 마무리하는 결정적인 수입니다.';
      return '국면을 안정적으로 이어가는 좋은 수입니다.';
  }
}

function buildExplanation(cls, info, j, opening, openingName, ply) {
  const parts = [];
  const add = (s) => {
    if (s && !parts.includes(s)) parts.push(s);
  };
  const isBad = BAD_CLS.has(cls);
  const drop = Number(j.drop);
  const hasNum = (v) => v !== null && v !== undefined && Number.isFinite(Number(v));
  const before = hasNum(j.before) ? Number(j.before) : info.before;
  const after = hasNum(j.after) ? Number(j.after) : info.after;

  if (Number.isFinite(drop) && drop >= 5 && !j.isBest) {
    if (Number.isFinite(before) && Number.isFinite(after)) {
      add(`승률이 ${Math.round(before)}%에서 ${Math.round(after)}%로 떨어졌습니다 (-${Math.round(drop)}%p).`);
    } else {
      add(`승률이 약 ${Math.round(drop)}%p 하락했습니다.`);
    }
  }

  if (cls === 'book') {
    const namePart = openingName ? `「${openingName}」${opening?.eco ? `(${opening.eco})` : ''}` : '';
    add(namePart ? `오프닝 ${namePart}의 정석 이론에 나오는 수입니다.` : '오프닝 정석 이론에 나오는 수입니다.');
    add('정석 범위를 유지하며 안정적으로 전개를 이어갑니다.');
    if (info.isCastle) add('캐슬링으로 킹을 안전하게 지키고 룩을 전개했습니다.');
    if (info.isPromotion) add(`폰을 ${josa(info.promoKo, '으로', '로')} 승격시켰습니다.`);
    return parts.join(' ');
  }

  if (isBad) {
    if (info.missedMate) {
      const n = info.mateForBeforeCount ? `(M${info.mateForBeforeCount})` : '';
      add(`직전 국면에는 강제 체크메이트${n} 기회가 있었지만 이 수로 놓쳤습니다.`);
    }
    if (info.allowedMate) {
      const n = info.mateAgainstAfterCount ? `(M${info.mateAgainstAfterCount})` : '';
      add(`상대에게 강제 체크메이트${n}를 허용했습니다.`);
    }
    if (info.moverHasMateAfter && !info.deliveredMate) {
      add('강제 체크메이트 수순은 남아 있지만 더 정확한 수가 있었습니다.');
    }
    if (info.sacKo) add('기물 희생이 충분한 보상을 얻지 못했습니다.');

    if (info.refutation) {
      if (info.refCaptureCritical) {
        add(`상대가 ${info.refutation.san} 수로 응징할 수 있습니다.`);
      } else {
        add(`상대의 최선 응수는 ${info.refutation.san}입니다.`);
      }
      if (info.refutation.line.length >= 2) {
        add(`이어서 ${info.refutation.line.slice(1).join(' ')} 수순이 예상됩니다.`);
      }
    }

    if (info.bestAlt) {
      if (info.missedMate) {
        add(`대신 ${info.bestAlt.line.join(' ')} 수순으로 강제 체크메이트를 만들 수 있었습니다.`);
      } else if (info.bestAltCaptureCritical) {
        add(`대신 ${info.bestAlt.san} 수로 상대 ${josa(info.bestAltCapture.capturedKo, '을', '를')} 잡을 수 있었습니다.`);
      } else if (info.bestAlt.line.length >= 2) {
        add(`가장 좋은 대안은 ${info.bestAlt.line.join(' ')} 수순이었습니다.`);
      } else {
        add(`더 좋은 수는 ${info.bestAlt.san}였습니다.`);
      }
    }

    if (!info.refutation && !info.bestAlt && !info.missedMate && !info.allowedMate) {
      add('이 수로 국면의 균형이 크게 무너졌습니다.');
    }
    return parts.join(' ');
  }

  // 좋은 수 계열
  if (
    openingName &&
    cls !== 'book' &&
    typeof opening?.bookPly === 'number' &&
    ply <= opening.bookPly
  ) {
    add(`오프닝 「${openingName}」 라인을 따르고 있습니다.`);
  }

  if (cls === 'tricky') {
    add('상대가 정확한 유일 응수를 찾지 못하면 크게 흔들리는 압박을 걸었습니다.');
  }

  if (info.sacKo) {
    if (info.deliveredMate || info.moverHasMateAfter) {
      add(`${josa(info.sacKo, '을', '를')} 희생해 체크메이트 수순을 만듭니다.`);
    } else {
      add(`${josa(info.sacKo, '을', '를')} 과감히 내주고 더 큰 전술적 이득을 취합니다.`);
    }
  }

  if (info.deliveredMate) {
    if (!info.sacKo) add('이 수로 체크메이트가 완성됩니다.');
  } else if (info.moverHasMateAfter) {
    const n = info.mateForAfterCount ? `(M${info.mateForAfterCount})` : '';
    add(`이후 강제 체크메이트${n} 수순으로 이어집니다.`);
  }

  if (info.fork.isFork) {
    const names = info.fork.targets.map((t) => `${PIECE_KO[t.type]}(${t.square})`).join(', ');
    add(`이 수로 ${josa(info.pieceKo, '이', '가')} 상대 ${names}에 동시에 위협을 가하는 포크를 걸었습니다.`);
  }

  if (info.givesCheck && !info.deliveredMate && !info.moverHasMateAfter) {
    if (info.discoveredCheck) add('디스커버드 체크로 상대 킹을 압박합니다.');
    else add('체크로 상대의 응수를 강제합니다.');
  }

  if (info.isCastle) add('캐슬링으로 킹을 안전하게 지키고 룩을 전개했습니다.');
  if (info.isPromotion) add(`폰을 ${josa(info.promoKo, '으로', '로')} 승격시켜 전력을 높였습니다.`);

  const hasTactic =
    info.sacKo ||
    info.deliveredMate ||
    info.moverHasMateAfter ||
    info.fork.isFork ||
    info.givesCheck ||
    info.isCastle ||
    info.isPromotion;

  if (info.capturedKo && (!hasTactic || cls === 'tricky')) {
    add(`상대 ${josa(info.capturedKo, '을', '를')} 포획했습니다.`);
  }

  const hasDetail = hasTactic || (!hasTactic && info.capturedKo) || cls === 'tricky';
  if (!hasDetail) {
    if (cls === 'best') add('엔진 평가 기준 최선의 수로 국면을 안정적으로 이끕니다.');
    else if (cls === 'excellent') add('최선수와의 차이가 거의 없어 흐름을 잘 유지했습니다.');
    else if (cls === 'great') add('다른 수로는 흔들릴 수 있는 국면을 정확히 붙잡았습니다.');
    else if (cls === 'brilliant') add('정확한 전술적 판단이 빛나는 한 수입니다.');
    else add('국면을 안정적으로 이어가는 좋은 수입니다.');
  }

  return parts.join(' ');
}

export function explainMove(game, ply, evals, judged, opening, opts = {}) {
  if (!game || !Array.isArray(game.moves) || !Array.isArray(game.positions)) return null;
  if (!Number.isInteger(ply) || ply <= 0 || ply > game.moves.length) return null;

  const move = game.moves[ply - 1];
  if (!move) return null;

  const fenBefore = game.positions[ply - 1];
  const fenAfter = game.positions[ply];
  const evBefore = Array.isArray(evals) ? evals[ply - 1] : null;
  const evAfter = Array.isArray(evals) ? evals[ply] : null;

  const color = move.color === 'b' || move.color === 'w' ? move.color : (fenBefore?.split(' ')[1] || 'w');
  const opp = color === 'w' ? 'b' : 'w';

  let oldChess = null;
  let newChess = null;
  try {
    if (fenBefore) oldChess = new Chess(fenBefore);
  } catch {
    oldChess = null;
  }
  try {
    if (fenAfter) newChess = new Chess(fenAfter);
  } catch {
    newChess = null;
  }

  const details = fenBefore ? moveDetails(fenBefore, move) : null;

  // 판정이 비어 있어도 평가값으로 최소한의 기본값을 만든다.
  let j = Array.isArray(judged) ? judged[ply - 1] : null;
  if (!j) {
    const wb = evBefore ? winPercent(evBefore) : null;
    const wa = evAfter ? winPercent(evAfter) : null;
    const b = wb == null ? null : color === 'w' ? wb : 100 - wb;
    const a = wa == null ? null : color === 'w' ? wa : 100 - wa;
    const isBest = !!(evBefore?.bestmove && move.lan && evBefore.bestmove === move.lan);
    const drop = b != null && a != null ? Math.max(0, b - a) : 0;
    let cls = 'good';
    if (isBest) cls = 'best';
    else if (drop >= 20) cls = 'blunder';
    else if (drop >= 10) cls = 'mistake';
    else if (drop >= 5) cls = 'inaccuracy';
    else if (drop < 2) cls = 'excellent';
    j = { cls, drop, before: b, after: a, isBest };
  }

  const cls = String(j.cls || 'good').toLowerCase();
  const isBad = BAD_CLS.has(cls);
  const isBest = !!j.isBest;

  const beforeSide = sideEval(evBefore, color);
  const afterSide = sideEval(evAfter, color);

  const san = typeof move.san === 'string' ? move.san : '';
  const deliveredMate =
    san.includes('#') ||
    afterSide.oppMated ||
    !!(newChess && newChess.isCheckmate());
  const moverHasMateAfter = !deliveredMate && afterSide.mateFor;
  const moverHadMateBefore = beforeSide.mateFor;
  const oppHadMateBefore = beforeSide.mateAgainst;
  const oppHasMateAfter = afterSide.mateAgainst;

  const missedMate = moverHadMateBefore && !afterSide.mateFor && !deliveredMate;

  const refutation =
    isBad && evAfter ? headlineToLine(fenAfter, evAfter, 5, false) : null;
  const bestAlt =
    !isBest && evBefore ? headlineToLine(fenBefore, evBefore, 6) : null;

  const refCapture = refutation ? inspectFirstMove(fenAfter, refutation.san) : null;
  // bestAlt 첫 수는 fenBefore 에서 다시 두어 포획 여부를 확인한다.
  const bestAltCapture = bestAlt ? inspectFirstMove(fenBefore, bestAlt.san) : null;
  const bestAltGain = bestAltCapture?.gain || 0;

  const allowedMate =
    !deliveredMate &&
    ((!oppHadMateBefore && oppHasMateAfter) ||
      (isBad && !oppHadMateBefore && !!refCapture?.isMate));

  const refUndefended = !!(refCapture && refCapture.captured && refCapture.undefended);
  const refCaptureCritical = !!(
    isBad &&
    refCapture &&
    (refCapture.gain >= 3 ||
      refUndefended ||
      (refCapture.gain > 0 && refCapture.gain > (refCapture.attackerVal || 0)))
  );
  const bestAltCaptureCritical = !!(
    (isBad || Number(j.drop) >= 5) &&
    bestAltCapture &&
    (bestAltGain >= 3 ||
      (bestAltGain > 0 && bestAltGain > (bestAltCapture.attackerVal || 0)))
  );

  const rawPiece = move.piece || details?.piece || oldChess?.get(move.from)?.type;
  let pieceType = typeof rawPiece === 'string' ? rawPiece.toLowerCase() : null;
  if (!pieceType) {
    if (/^[NBRQK]/.test(san)) pieceType = san[0].toLowerCase();
    else if (san.startsWith('O-O')) pieceType = 'k';
    else pieceType = 'p';
  }
  const pieceKo = PIECE_KO[pieceType] || '기물';

  const rawSac = j.sacrifice?.sacrificedPiece;
  const sacType = typeof rawSac === 'string' ? rawSac.toLowerCase() : null;
  const sacKo = j.sacrifice?.isSacrifice ? PIECE_KO[sacType] || PIECE_KO[pieceType] || '기물' : null;

  const fork = deliveredMate ? { isFork: false, targets: [] } : detectFork(fenAfter, move, color);

  const givesCheck =
    !deliveredMate &&
    (san.includes('+') || san.includes('#') || !!(newChess && newChess.isCheck()));

  let discoveredCheck = false;
  if (givesCheck && newChess) {
    try {
      const kingSq = findKing(newChess, opp);
      if (kingSq) {
        const attackers = newChess.attackers(kingSq, color);
        discoveredCheck = !(Array.isArray(attackers) && attackers.includes(move.to));
      }
    } catch {
      discoveredCheck = false;
    }
  }

  const isCastle =
    san.startsWith('O-O') ||
    (typeof move.flags === 'string' && (move.flags.includes('k') || move.flags.includes('q'))) ||
    (pieceType === 'k' && move.from && move.to && Math.abs(move.from.charCodeAt(0) - move.to.charCodeAt(0)) === 2);

  const promoMatch = san.match(/=([QRBN])/);
  const promoPiece =
    promoMatch?.[1] ||
    details?.promotion ||
    (typeof move.promotion === 'string' ? move.promotion : null) ||
    (/^[a-h][1-8][a-h][1-8][qrbn]$/i.test(move.lan || '') ? move.lan[4] : null);
  const isPromotion = !!promoPiece || san.includes('=');
  const promoKo = promoPiece ? PROMO_KO[promoPiece.toLowerCase()] || '퀸' : '퀸';

  const capturedType = move.captured || details?.captured || null;
  const capturedKo = capturedType ? PIECE_KO[capturedType] || null : null;
  const moveCapture = !!(move.capture || capturedType || san.includes('x'));

  // 승률 보정값
  const hasNum = (v) => v !== null && v !== undefined && Number.isFinite(Number(v));
  let beforePct = hasNum(j.before) ? Number(j.before) : null;
  let afterPct = hasNum(j.after) ? Number(j.after) : null;
  if (beforePct == null && evBefore) {
    const w = winPercent(evBefore);
    beforePct = color === 'w' ? w : 100 - w;
  }
  if (afterPct == null && evAfter) {
    const w = winPercent(evAfter);
    afterPct = color === 'w' ? w : 100 - w;
  }

  const info = {
    pieceKo,
    color,
    san,
    moveCapture,
    capturedKo,
    deliveredMate,
    moverHasMateAfter,
    moverHadMateBefore,
    oppHasMateAfter,
    missedMate,
    allowedMate,
    mateForAfterCount: mateAbs(evAfter),
    mateAgainstAfterCount: mateAbs(evAfter),
    mateForBeforeCount: mateAbs(evBefore),
    sacKo,
    fork,
    givesCheck,
    discoveredCheck,
    isCastle,
    isPromotion,
    promoKo,
    refutation,
    refCapture,
    refCaptureCritical,
    bestAlt,
    bestAltCapture,
    bestAltCaptureCritical,
    before: beforePct,
    after: afterPct,
  };

  const openingName = typeof opening?.name === 'string' ? opening.name : '';

  // 모티프: 중요한 순서대로 모으고 중복을 없애 최대 3개.
  const motifs = [];
  const addMotif = (tag) => {
    if (tag && !motifs.includes(tag)) motifs.push(tag);
  };
  if (sacKo) addMotif(`${sacKo} 희생`);
  if (allowedMate) addMotif('체크메이트 허용');
  if (missedMate) addMotif('체크메이트 기회 놓침');
  if (deliveredMate) addMotif('체크메이트');
  else if (moverHasMateAfter) addMotif('체크메이트 수순');
  if (refCaptureCritical) addMotif(refUndefended ? '공짜 기물 허용' : '기물 손실');
  if (bestAltCaptureCritical) addMotif('기물 획득 기회 놓침');
  if (fork.isFork) addMotif('포크(양수걸이)');
  if (givesCheck) addMotif(discoveredCheck ? '디스커버드 체크' : '체크');
  if (isPromotion) addMotif('폰 승격');
  if (isCastle) addMotif('캐슬링');
  if (cls === 'book') addMotif('오프닝 이론');
  if (cls === 'tricky') addMotif('까다로운 압박');

  let headline = buildHeadline(cls, info, openingName);
  let explanation = buildExplanation(cls, info, j, opening, openingName, ply);

  const persona = opts?.persona || 'default';
  const isStalemate = !!(
    newChess &&
    typeof newChess.isStalemate === 'function' &&
    newChess.isStalemate()
  );
  let mood = moodFor(cls, { deliveredMate, allowedMate });
  let sprite = null;

  if (isChesuni(persona)) {
    const personaInfo = {
      ...info,
      sacType,
      isStalemate,
      drop: Number(j.drop),
      isBest: !!j.isBest,
    };
    const copy = personaCopy(persona, cls, personaInfo, openingName, explanation, ply);
    if (copy) {
      headline = copy.headline ?? headline;
      explanation = copy.explanation ?? explanation;
      if (copy.mood) mood = copy.mood;
      if (copy.sprite) sprite = copy.sprite;
    }
  } else if (explanation && explanation === headline) {
    explanation =
      cls === 'good' || cls === 'default'
        ? '큰 손실 없이 다음 계획을 준비할 수 있는 안정적인 선택입니다.'
        : '';
  }

  return {
    headline,
    explanation,
    motifs: motifs.slice(0, 3),
    refutation: refutation ? { san: refutation.san, line: refutation.line, pv: refutation.pv } : null,
    bestAlt: bestAlt ? { san: bestAlt.san, line: bestAlt.line, pv: bestAlt.pv } : null,
    mood,
    sprite,
    persona,
  };
}
