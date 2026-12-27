import { CLASS_INFO, findKeyMoments, winPercent, evalLabel } from './analysis.js';

const CLASS_ORDER = [
  'brilliant',
  'great',
  'best',
  'excellent',
  'good',
  'book',
  'tricky',
  'inaccuracy',
  'mistake',
  'miss',
  'blunder',
];

const GRAPH_MARK_CLASSES = ['brilliant', 'great', 'tricky', 'inaccuracy', 'mistake', 'miss', 'blunder'];

const PHASE_ROWS = [
  ['opening', '오프닝'],
  ['middlegame', '미들게임'],
  ['endgame', '엔드게임'],
];

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function accuracyText(acc) {
  return acc !== null && acc !== undefined ? acc.toFixed(1) : '–';
}

function moveLabel(move) {
  if (!move) return '시작';
  return `${move.number}${move.color === 'w' ? '.' : '…'} ${move.san}`;
}

function renderHero(hero, game, summary) {
  if (!hero) return;
  hero.replaceChildren();

  const grid = make('div', 'hero-grid');
  const sides = [
    { key: 'w', label: `백 · ${game?.white ?? ''}` },
    { key: 'b', label: `흑 · ${game?.black ?? ''}` },
  ];

  for (const { key, label } of sides) {
    const s = summary?.[key] || {};
    const card = make('div', `hero-side ${key}`);

    card.append(make('div', 'label', label));

    const big = make('div', 'big', accuracyText(s.accuracy));
    big.append(make('small', '', '%'));
    card.append(big);

    const meta = make('div', 'meta');

    const eloStat = make('span', 'stat');
    eloStat.append('예상 레이팅 ', make('b', '', String(s.estimatedElo ?? '–')));
    meta.append(eloStat);

    const acplStat = make('span', 'stat');
    acplStat.append('ACPL ', make('b', '', String(s.acpl ?? '–')));
    meta.append(acplStat);

    card.append(meta);
    grid.append(card);
  }

  hero.append(grid);
}

function renderPhaseCard(phaseCard, summary) {
  if (!phaseCard) return;
  phaseCard.replaceChildren();
  phaseCard.append(make('h2', '', '국면별 정확도'));

  const table = make('table');
  const thead = make('thead');
  const headRow = make('tr');
  for (const text of ['국면', '백', '흑']) headRow.append(make('th', '', text));
  thead.append(headRow);
  table.append(thead);

  const tbody = make('tbody');
  for (const [key, label] of PHASE_ROWS) {
    const tr = make('tr');
    tr.append(make('td', '', label));

    for (const side of ['w', 'b']) {
      const acc = summary?.[side]?.phases?.[key]?.acc ?? null;
      const td = make('td');
      if (acc === null) {
        td.classList.add('dim');
        td.textContent = '–';
      } else {
        const text = `${acc.toFixed(1)}%`;
        if (acc >= 85) td.append(make('b', '', text));
        else td.textContent = text;
      }
      tr.append(td);
    }
    tbody.append(tr);
  }
  table.append(tbody);
  phaseCard.append(table);
}

function renderClassTable(tbody, summary, callbacks) {
  if (!tbody) return;
  tbody.replaceChildren();

  for (const cls of CLASS_ORDER) {
    const info = CLASS_INFO[cls] || { label: cls, mark: '' };
    const tr = make('tr', cls);
    tr.append(make('td', '', `${info.mark ? info.mark + ' ' : ''}${info.label}`));

    for (const side of ['w', 'b']) {
      const s = summary?.[side] || { n: 0 };
      const td = make('td');

      if (!s.n) {
        td.textContent = '–';
      } else {
        const count = s[cls] || 0;
        td.textContent = String(count);
        if (count > 0) {
          td.classList.add('clickable');
          td.title = '클릭해 해당 수로 이동';
          td.style.cursor = 'pointer';
          td.addEventListener('click', () => callbacks?.onJumpClass?.(side, cls));
        } else {
          td.classList.add('zero');
        }
      }
      tr.append(td);
    }
    tbody.append(tr);
  }
}

function renderMoments(listEl, state, callbacks) {
  if (!listEl) return;
  listEl.replaceChildren();

  const game = state.game;
  const moments = game
    ? findKeyMoments(game, state.judged || [], state.evals || [], 6)
    : [];

  for (const m of moments) {
    const info = CLASS_INFO[m.cls] || { label: m.cls, mark: '' };
    const btn = make('button');
    btn.type = 'button';

    btn.append(make('span', `tag ${m.cls}`, info.mark || info.label));
    btn.append(make('span', 'moment-move', moveLabel(m.move)));
    btn.append(make('span', 'moment-desc', m.label));

    btn.addEventListener('click', () => callbacks?.onJumpPly?.(m.ply));
    listEl.append(btn);
  }
}

export function renderSummaryTab(els, state, callbacks) {
  const summary = state?.summary || { w: {}, b: {}, phases: {} };
  renderHero(els?.hero, state?.game, summary);
  renderPhaseCard(els?.phaseCard, summary);
  renderClassTable(els?.summaryBody, summary, callbacks);
  renderMoments(els?.momentsList, state || {}, callbacks);
}

const GW = 300;
const GH = 84;

export function renderEvalGraph(svgEl, state) {
  if (!svgEl) return;

  const game = state?.game;
  const evals = state?.evals || [];
  const judged = state?.judged || [];
  const movesCount = game?.moves?.length || 0;

  const x = (ply) => (movesCount > 0 ? (ply / movesCount) * GW : 0);
  const y = (winPct) => GH - (winPct / 100) * GH;

  const phases = state?.phases || state?.summary?.phases || null;
  let bands = '';

  if (phases && Number.isFinite(phases.openingEnd)) {
    const openingEnd = Math.max(0, Math.min(movesCount, phases.openingEnd));
    if (openingEnd > 0) {
      const ox = x(openingEnd).toFixed(2);
      bands += `<rect x="0" y="0" width="${ox}" height="${GH}" fill="rgba(200,162,106,0.08)"/>`;
      bands += `<line x1="${ox}" y1="0" x2="${ox}" y2="${GH}" stroke="rgba(255,255,255,0.12)" stroke-dasharray="2,2"/>`;
    }
  }

  if (phases && Number.isFinite(phases.endgameStart)) {
    const endgameStart = Math.max(0, Math.min(movesCount, phases.endgameStart));
    if (endgameStart < movesCount) {
      const ex = x(endgameStart).toFixed(2);
      const ew = Math.max(0, GW - Number(ex)).toFixed(2);
      bands += `<rect x="${ex}" y="0" width="${ew}" height="${GH}" fill="rgba(92,139,176,0.09)"/>`;
      bands += `<line x1="${ex}" y1="0" x2="${ex}" y2="${GH}" stroke="rgba(255,255,255,0.12)" stroke-dasharray="2,2"/>`;
    }
  }

  let area = '';
  let lastX = 0;
  const points = [];
  for (let i = 0; i < evals.length; i++) {
    const ev = evals[i];
    if (!ev) break;
    const px = x(i);
    const py = y(winPercent(ev));
    points.push(`${px.toFixed(2)},${py.toFixed(2)}`);
    lastX = px;
  }
  if (points.length) {
    const d = `M0,${GH} L${points.join(' L')} L${lastX.toFixed(2)},${GH} Z`;
    area = `<path class="white-area" d="${d}"/>`;
  }

  const mid = `<line class="mid" x1="0" y1="${GH / 2}" x2="${GW}" y2="${GH / 2}"/>`;

  const wanted = new Set(GRAPH_MARK_CLASSES);
  let marks = '';
  judged.forEach((j, i) => {
    if (!j || !wanted.has(j.cls)) return;
    const ev = evals[i + 1] || evals[i];
    if (!ev) return;
    const px = x(i + 1).toFixed(2);
    const py = y(winPercent(ev));
    const y1 = Math.max(0, py - 3).toFixed(2);
    const y2 = Math.min(GH, py + 3).toFixed(2);
    marks += `<line class="mark ${j.cls}" x1="${px}" y1="${y1}" x2="${px}" y2="${y2}"/>`;
  });

  const currentPly = Number.isFinite(state?.ply) ? state.ply : 0;
  const cx = x(Math.max(0, Math.min(movesCount, currentPly))).toFixed(2);
  const cursor = `<line class="cursor" x1="${cx}" y1="0" x2="${cx}" y2="${GH}"/>`;

  svgEl.setAttribute('viewBox', `0 0 ${GW} ${GH}`);
  svgEl.innerHTML = bands + area + mid + marks + cursor;
}

export function bindEvalGraph(svgEl, tipEl, getState, onSelectPly) {
  if (!svgEl) return;

  let dragging = false;
  let lastPly = null;
  let suppressClick = false;

  svgEl.style.touchAction = 'none';
  if (tipEl) tipEl.hidden = true;

  const currentState = () => {
    const st = typeof getState === 'function' ? getState() : getState;
    return st && st.game ? st : null;
  };

  const locate = (e, st) => {
    const rect = svgEl.getBoundingClientRect();
    if (!rect.width) return { ply: 0, ratio: 0 };
    const raw = (e.clientX - rect.left) / rect.width;
    const ratio = Math.max(0, Math.min(1, raw));
    const moves = st?.game?.moves || [];
    return { ply: Math.round(ratio * moves.length), ratio };
  };

  const showTip = (ply, ratio, st) => {
    if (!tipEl) return;
    const moves = st?.game?.moves || [];
    const move = ply > 0 ? moves[ply - 1] : null;
    const ev = st?.evals?.[ply] ?? null;
    const judged = ply > 0 ? st?.judged?.[ply - 1] : null;

    tipEl.replaceChildren();
    tipEl.append(make('span', '', move ? moveLabel(move) : '시작'));
    tipEl.append(' · ', make('span', '', evalLabel(ev)));

    const info = judged ? CLASS_INFO[judged.cls] : null;
    if (judged && info) {
      const badge = make('span', `tag ${judged.cls}`, `${info.label}${info.mark ? ' ' + info.mark : ''}`);
      tipEl.append(' ', badge);
    }

    const left = Math.max(12, Math.min(88, ratio * 100));
    tipEl.style.left = `${left.toFixed(2)}%`;
    tipEl.style.top = '0';
    tipEl.hidden = false;
  };

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    const st = currentState();
    if (!st) return;

    dragging = true;
    lastPly = null;
    try {
      svgEl.setPointerCapture?.(e.pointerId);
    } catch {
      // 캡처를 지원하지 않는 환경은 일반 이동 이벤트로 계속 처리한다
    }

    const { ply, ratio } = locate(e, st);
    showTip(ply, ratio, st);
    lastPly = ply;
    onSelectPly?.(ply);
    if (e.cancelable) e.preventDefault();
  };

  const onPointerMove = (e) => {
    const st = currentState();
    if (!st) return;

    const { ply, ratio } = locate(e, st);
    showTip(ply, ratio, st);
    if (dragging && ply !== lastPly) {
      lastPly = ply;
      onSelectPly?.(ply);
    }
  };

  const stopDrag = (e) => {
    if (!dragging) return;
    dragging = false;
    suppressClick = true;
    setTimeout(() => {
      suppressClick = false;
    }, 0);
    if (e && e.pointerId !== undefined) {
      try {
        if (svgEl.hasPointerCapture?.(e.pointerId)) svgEl.releasePointerCapture(e.pointerId);
      } catch {
        // 무시
      }
    }
  };

  const onPointerUp = (e) => {
    if (!dragging) return;
    const st = currentState();
    if (st) {
      const { ply } = locate(e, st);
      if (ply !== lastPly) {
        lastPly = ply;
        onSelectPly?.(ply);
      }
    }
    stopDrag(e);
  };

  const onPointerLeave = () => {
    if (!dragging && tipEl) tipEl.hidden = true;
  };

  const onClick = (e) => {
    if (suppressClick) {
      suppressClick = false;
      return;
    }
    const st = currentState();
    if (!st) return;
    const { ply } = locate(e, st);
    onSelectPly?.(ply);
  };

  svgEl.addEventListener('pointerdown', onPointerDown);
  svgEl.addEventListener('pointermove', onPointerMove);
  svgEl.addEventListener('pointerup', onPointerUp);
  svgEl.addEventListener('pointercancel', stopDrag);
  svgEl.addEventListener('pointerleave', onPointerLeave);
  svgEl.addEventListener('click', onClick);
}
