import {
  buildGame, winPercent, evalLabel, judge, summarize, uciLineToSan, runAnalysis, CLASS_INFO,
} from './analysis.js';
import { Engine } from './engine.js';
import { Board } from './board.js';

const params = new URLSearchParams(location.search);
const embedded = params.has('embed');
const HOST_ORIGINS = ['https://www.chess.com'];
// 개발용 목업 페이지에서 띄웠을 때만 같은 출처의 부모도 받아 준다.
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) HOST_ORIGINS.push(location.origin);

const SAMPLE_PGN = `[Event "Paris"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7
8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7
14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`;

const $ = (id) => document.getElementById(id);
const board = new Board($('board'), new URL('./pieces/', import.meta.url).href);

const state = {
  game: null,
  evals: [],
  judged: [],
  ply: 0,
  flipped: false,
  showBest: false,
  engine: null,
  runId: 0,
  done: false,
};

// ---------- 시작 ----------

async function startReview(input) {
  let game;
  try {
    game = buildGame(input);
  } catch (err) {
    showLoader(err.message || '기보를 읽지 못했습니다.');
    return;
  }

  const myRun = ++state.runId;
  if (state.engine) state.engine.terminate();
  Object.assign(state, {
    game,
    evals: new Array(game.positions.length).fill(null),
    judged: new Array(game.moves.length).fill(null),
    ply: game.moves.length,
    flipped: !!input.flipped,
    showBest: false,
    done: false,
    engine: null,
  });

  $('loader').hidden = true;
  $('review').hidden = false;
  $('newGameBtn').hidden = false;
  $('whiteName').textContent = game.white;
  $('blackName').textContent = game.black;
  $('result').textContent = game.result.replace('1/2-1/2', '½-½');
  buildMoveList();
  setProgress('엔진 준비 중…', 0);
  render();

  try {
    const engine = new Engine(
      new URL('./engine-worker.js', import.meta.url),
      new URL('./vendor/stockfish-19-lite-single.wasm', import.meta.url),
    );
    state.engine = engine;
    await engine.init();
    if (myRun !== state.runId) return;
    await runAnalysis(game, engine, {
      isCancelled: () => myRun !== state.runId,
      onEval: (i, ev) => {
        state.evals[i] = ev;
        state.judged = judge(game, state.evals);
        scheduleRender();
      },
      onPhase: ({ phase, done, total }) => {
        if (phase === 1) setProgress(`전체 훑는 중 ${done}/${total}`, total ? (done / total) * 0.7 : 0);
        else if (phase === 2) setProgress(`의심 가는 수 깊게 보는 중 ${done}/${total}`, 0.7 + (total ? (done / total) * 0.3 : 0.3));
        else {
          state.done = true;
          setProgress('분석 완료', 1);
          scheduleRender();
        }
      },
    });
  } catch (err) {
    if (myRun === state.runId) setProgress('엔진 오류: ' + (err.message || err), 0);
  }
}

function showLoader(error) {
  state.runId++;
  if (state.engine) state.engine.terminate();
  state.engine = null;
  $('review').hidden = true;
  $('loader').hidden = false;
  $('newGameBtn').hidden = true;
  $('loadError').hidden = !error;
  $('loadError').textContent = error || '';
}

function setProgress(text, ratio) {
  $('progressText').textContent = text;
  $('progressFill').style.width = Math.round(ratio * 100) + '%';
  $('progress').classList.toggle('done', ratio >= 1);
}

// ---------- 그리기 ----------

let renderQueued = false;
function scheduleRender() {
  if (renderQueued) return;
  renderQueued = true;
  requestAnimationFrame(() => {
    renderQueued = false;
    render();
  });
}

function render() {
  if (!state.game) return;
  renderBoard();
  renderDetail();
  renderGraph();
  renderSummary();
  renderMoveList();
}

function currentBest() {
  // 방금 둔 수(ply-1) 대신 엔진이 권한 수
  const i = state.ply - 1;
  const ev = i >= 0 ? state.evals[i] : null;
  if (!ev || !ev.bestmove) return null;
  return { from: ev.bestmove.slice(0, 2), to: ev.bestmove.slice(2, 4) };
}

function renderBoard() {
  const { game, ply, judged, evals, flipped } = state;
  const move = ply > 0 ? game.moves[ply - 1] : null;
  const j = ply > 0 ? judged[ply - 1] : null;
  const best = currentBest();

  if (state.showBest && best) {
    board.render({ fen: game.positions[ply - 1], flipped, arrow: best });
  } else {
    const mark = j ? CLASS_INFO[j.cls].mark : '';
    board.render({
      fen: game.positions[ply],
      flipped,
      lastMove: move,
      badge: move && mark ? { square: move.to, text: mark, cls: j.cls } : null,
    });
  }

  const ev = evals[ply];
  const w = ev ? winPercent(ev) : 50;
  $('evalFill').style.height = w + '%';
  $('evalBar').style.transform = flipped ? 'rotate(180deg)' : '';
  const text = $('evalText');
  text.textContent = ev ? evalLabel(ev).replace(/^[+-]/, '') : '';
  text.classList.toggle('black-side', w < 50);
  text.style.transform = flipped ? 'rotate(180deg)' : '';

  $('firstBtn').disabled = $('prevBtn').disabled = ply === 0;
  $('lastBtn').disabled = $('nextBtn').disabled = ply === game.moves.length;
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderDetail() {
  const { game, ply, judged, evals } = state;
  const box = $('detail');
  box.replaceChildren();

  if (ply === 0) {
    box.append(el('div', 'mv', '시작 포지션'), el('p', 'dim', '▶ 또는 → 키로 수를 넘겨 보세요.'));
    return;
  }

  const i = ply - 1;
  const move = game.moves[i];
  const j = judged[i];
  const head = el('div', 'head');
  head.append(el('span', 'mv', `${move.number}${move.color === 'w' ? '.' : '…'} ${move.san}`));
  if (j) head.append(el('span', 'tag ' + j.cls, CLASS_INFO[j.cls].label));
  head.append(el('span', 'ev', evalLabel(evals[ply])));
  box.append(head);

  if (!j) {
    box.append(el('p', 'dim', '이 수는 아직 분석 중입니다.'));
    return;
  }

  const who = move.color === 'w' ? '백' : '흑';
  box.append(el('p', 'dim', `${who} 승률 ${j.before.toFixed(0)}% → ${j.after.toFixed(0)}%`));

  const before = evals[i];
  if (!j.isBest && before.bestmove) {
    const line = uciLineToSan(game.positions[i], before.pv.length ? before.pv : [before.bestmove]);
    if (line.length) {
      const row = el('div', 'best-line');
      const label = el('span');
      label.append('최선은 ', el('strong', '', line[0]));
      row.append(label);
      const btn = el('button', state.showBest ? 'on' : '', state.showBest ? '둔 수로 돌아가기' : '판에서 보기');
      btn.addEventListener('click', () => {
        state.showBest = !state.showBest;
        render();
      });
      row.append(btn);
      box.append(row);
      if (line.length > 1) box.append(el('p', 'dim', '이어지는 수순: ' + line.join(' ')));
    }
  }
}

const GW = 300;
const GH = 80;

function renderGraph() {
  const { game, evals, judged, ply } = state;
  const n = game.positions.length;
  const x = (i) => (n > 1 ? (i / (n - 1)) * GW : 0);
  const y = (w) => GH - (w / 100) * GH;

  let d = `M0,${GH}`;
  let lastX = 0;
  let any = false;
  for (let i = 0; i < n; i++) {
    if (!evals[i]) break;
    d += ` L${x(i).toFixed(2)},${y(winPercent(evals[i])).toFixed(2)}`;
    lastX = x(i);
    any = true;
  }
  d += ` L${lastX.toFixed(2)},${GH} Z`;

  let marks = '';
  judged.forEach((j, i) => {
    if (!j || !['inaccuracy', 'mistake', 'blunder'].includes(j.cls)) return;
    const px = x(i + 1).toFixed(2);
    const py = y(winPercent(evals[i + 1])).toFixed(2);
    marks += `<line class="mark ${j.cls}" x1="${px}" y1="${py}" x2="${px}" y2="${py}"/>`;
  });

  const cx = x(ply).toFixed(2);
  $('graph').innerHTML =
    (any ? `<path class="white-area" d="${d}"/>` : '') +
    `<line class="mid" x1="0" y1="${GH / 2}" x2="${GW}" y2="${GH / 2}"/>` +
    marks +
    `<line class="cursor" x1="${cx}" y1="0" x2="${cx}" y2="${GH}"/>`;
}

function renderSummary() {
  const s = summarize(state.game, state.judged);
  const acc = (v) => (v === null ? '–' : v.toFixed(1));
  const cnt = (side, key) => (side.n ? String(side[key]) : '–');
  $('sumAccW').textContent = acc(s.w.accuracy);
  $('sumAccB').textContent = acc(s.b.accuracy);
  $('sumInaW').textContent = cnt(s.w, 'inaccuracy');
  $('sumInaB').textContent = cnt(s.b, 'inaccuracy');
  $('sumMisW').textContent = cnt(s.w, 'mistake');
  $('sumMisB').textContent = cnt(s.b, 'mistake');
  $('sumBluW').textContent = cnt(s.w, 'blunder');
  $('sumBluB').textContent = cnt(s.b, 'blunder');
  $('whiteAcc').textContent = state.done && s.w.accuracy !== null ? s.w.accuracy.toFixed(1) : '';
  $('blackAcc').textContent = state.done && s.b.accuracy !== null ? s.b.accuracy.toFixed(1) : '';
}

let plyButtons = [];

function buildMoveList() {
  const box = $('moves');
  box.replaceChildren();
  plyButtons = [];
  const { moves } = state.game;
  moves.forEach((move, i) => {
    if (move.color === 'w' || i === 0) {
      box.append(el('span', 'num', move.number + '.'));
      if (move.color === 'b') box.append(el('span'));
    }
    const btn = el('button', 'ply');
    btn.append(el('span', '', move.san), el('span', 'm'));
    btn.addEventListener('click', () => goTo(i + 1));
    box.append(btn);
    plyButtons.push(btn);
  });
}

let lastScrolledPly = -1;
function renderMoveList() {
  plyButtons.forEach((btn, i) => {
    const j = state.judged[i];
    btn.className = 'ply' + (j ? ' ' + j.cls : '') + (i === state.ply - 1 ? ' current' : '');
    btn.lastChild.textContent = j ? CLASS_INFO[j.cls].mark : '';
  });
  if (lastScrolledPly !== state.ply) {
    lastScrolledPly = state.ply;
    const cur = plyButtons[state.ply - 1];
    const box = $('moves');
    if (cur) {
      const top = cur.offsetTop - box.offsetTop;
      if (top < box.scrollTop || top > box.scrollTop + box.clientHeight - 30) {
        box.scrollTop = Math.max(0, top - box.clientHeight / 2);
      }
    } else box.scrollTop = 0;
  }
}

// ---------- 이동 ----------

function goTo(ply) {
  if (!state.game) return;
  state.ply = Math.max(0, Math.min(state.game.moves.length, ply));
  state.showBest = false;
  render();
}

function jumpBad(dir) {
  const bad = (i) => state.judged[i] && ['inaccuracy', 'mistake', 'blunder'].includes(state.judged[i].cls);
  for (let i = state.ply - 1 + dir; i >= 0 && i < state.game.moves.length; i += dir) {
    if (bad(i)) return goTo(i + 1);
  }
}

$('firstBtn').addEventListener('click', () => goTo(0));
$('prevBtn').addEventListener('click', () => goTo(state.ply - 1));
$('nextBtn').addEventListener('click', () => goTo(state.ply + 1));
$('lastBtn').addEventListener('click', () => goTo(state.game.moves.length));
$('prevBadBtn').addEventListener('click', () => jumpBad(-1));
$('nextBadBtn').addEventListener('click', () => jumpBad(1));
$('flipBtn').addEventListener('click', () => {
  state.flipped = !state.flipped;
  render();
});

$('graph').addEventListener('click', (e) => {
  const rect = $('graph').getBoundingClientRect();
  const ratio = (e.clientX - rect.left) / rect.width;
  goTo(Math.round(ratio * state.game.moves.length));
});

// 처리했으면 true. 패널에 포커스가 없을 때는 chess.com 페이지가 누른 키를 넘겨준다.
function handleKey(key) {
  if (!state.game || $('review').hidden) return false;
  if (key === 'ArrowLeft') goTo(state.ply - 1);
  else if (key === 'ArrowRight') goTo(state.ply + 1);
  else if (key === 'ArrowUp' || key === 'Home') goTo(0);
  else if (key === 'ArrowDown' || key === 'End') goTo(state.game.moves.length);
  else return false;
  return true;
}

document.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLTextAreaElement) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (handleKey(e.key)) e.preventDefault();
});

$('analyzeBtn').addEventListener('click', () => startReview({ pgn: $('pgn').value }));
$('sampleBtn').addEventListener('click', () => {
  $('pgn').value = SAMPLE_PGN;
});
$('newGameBtn').addEventListener('click', () => showLoader());

// ---------- 어디서 열렸는지에 따라 기보 받기 ----------

if (embedded) {
  // chess.com 페이지 옆에 붙은 패널: 부모(content script)가 기보를 보내 준다.
  document.body.classList.add('embed');
  $('closeBtn').hidden = false;
  let hostOrigin = null;
  let gotGame = false;
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || !HOST_ORIGINS.includes(e.origin)) return;
    const msg = e.data;
    if (!msg || msg.source !== 'chess-review-host') return;
    hostOrigin = e.origin;
    if (msg.type === 'key') {
      handleKey(msg.key);
      return;
    }
    if (gotGame) return;
    if (msg.type === 'game') {
      gotGame = true;
      startReview(msg.game);
    } else if (msg.type === 'manual') {
      gotGame = true;
      showLoader();
    }
  });
  $('closeBtn').addEventListener('click', () => {
    state.runId++;
    if (state.engine) state.engine.terminate();
    window.parent.postMessage({ source: 'chess-review-panel', type: 'close' }, hostOrigin || HOST_ORIGINS[0]);
  });
  // 부모가 아직 듣고 있지 않을 수 있으니 기보를 받을 때까지 "준비됨"을 몇 번 되풀이한다.
  const announce = () => {
    for (const origin of HOST_ORIGINS) {
      window.parent.postMessage({ source: 'chess-review-panel', type: 'ready' }, origin);
    }
  };
  announce();
  let tries = 0;
  const again = setInterval(() => {
    if (gotGame) clearInterval(again);
    else if (++tries > 16) {
      // 끝내 못 받으면 빈 화면으로 두지 않고 직접 붙여넣을 수 있게 한다.
      clearInterval(again);
      gotGame = true;
      showLoader('페이지에서 기보를 받지 못했습니다. PGN을 직접 붙여넣어 주세요.');
    } else announce();
  }, 500);
} else {
  showLoader();
}
