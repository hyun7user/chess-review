import {
  buildGame, winPercent, evalLabel, judge, summarize, uciLineToSan, runAnalysis, CLASS_INFO,
  tryMove, lineFromUci, legalTargets, isTerminal, toWhite,
} from './analysis.js';
import { Engine } from './engine.js';
import { Board } from './board.js';
import { parseGameLink, fetchGame, LinkError } from './remote.js';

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
const board = new Board($('board'));
const newEngine = () =>
  new Engine(
    new URL('./engine-worker.js', import.meta.url),
    new URL('./vendor/stockfish-19-lite-single.wasm', import.meta.url),
  );

// 기보는 본 기보(game)와, 거기서 갈라진 변화수 하나로 이뤄진다.
// vIdx 가 0 이면 본 기보의 ply 번째 포지션을, 1 이상이면 변화수의 vIdx 번째 수까지 둔 포지션을 보고 있다.
const state = {
  game: null,
  evals: [],
  judged: [],
  ply: 0,
  variation: null, // { base, moves: [...], fens: [...] }  fens[k] = moves[k] 를 둔 뒤
  vIdx: 0,
  flipped: false,
  showBest: false,
  engine: null,
  runId: 0,
  done: false,
  anim: null, // 다음에 판을 그릴 때 한 번 쓰는 이동 애니메이션
};

const inVar = () => state.vIdx > 0;
const curFen = () => (inVar() ? state.variation.fens[state.vIdx - 1] : state.game.positions[state.ply]);
const curMove = () =>
  inVar() ? state.variation.moves[state.vIdx - 1] : state.ply > 0 ? state.game.moves[state.ply - 1] : null;

// ---------- 소리 ----------

const snd = globalThis.chessReviewSound;
let soundOn = true;
try {
  soundOn = localStorage.getItem('chess-review-sound') !== 'off';
} catch {
  // 저장소를 못 쓰는 환경이면 켠 채로 둔다
}
let hostOrigin = null;
const toHost = (msg) => {
  if (embedded) window.parent.postMessage({ source: 'chess-review-panel', ...msg }, hostOrigin || HOST_ORIGINS[0]);
};

function playSound(capture) {
  if (!soundOn || !snd) return;
  if (snd.play(capture)) return;
  // 이 패널에서 아직 소리가 허용되지 않았다. 풀어 보고, 안 되면 키를 누른 chess.com 쪽에 부탁한다.
  snd.unlock();
  setTimeout(() => {
    if (!snd.play(capture)) toHost({ type: 'sound', capture });
  }, 90);
}

if (snd) snd.watch(document);

function renderSoundBtn() {
  $('soundBtn').textContent = soundOn ? '소리 켬' : '소리 끔';
}
$('soundBtn').addEventListener('click', () => {
  soundOn = !soundOn;
  try {
    localStorage.setItem('chess-review-sound', soundOn ? 'on' : 'off');
  } catch {
    // 무시
  }
  renderSoundBtn();
  if (soundOn) playSound(false);
});
renderSoundBtn();

// ---------- 지금 보는 포지션의 엔진 추천(여러 줄) ----------

const LIVE_LINES = 3;
const live = { engine: null, pumping: false, running: false, fen: null, want: null, lines: [], error: '', gen: 0 };

// 한 번 계산한 포지션은 기억해 둔다. 수를 앞뒤로 넘기거나 같은 자리로 돌아오면 다시 계산하지 않는다.
// fen → { lines, done }  done 은 엔진이 한도까지 다 본 경우.
const lineCache = new Map();
const LINE_CACHE_MAX = 600;
function rememberLines(fen, lines, done) {
  lineCache.delete(fen);
  lineCache.set(fen, { lines, done });
  if (lineCache.size > LINE_CACHE_MAX) lineCache.delete(lineCache.keys().next().value);
}

function liveSet(fen) {
  if (live.want === fen) return;
  live.want = fen;
  livePump();
}

async function livePump() {
  if (live.pumping) {
    if (live.running) live.engine.stop();
    return;
  }
  // 이미 다 계산해 둔 포지션이면 엔진을 깨우지 않는다.
  const known = live.want && lineCache.get(live.want);
  if (known && known.done && !live.running) {
    live.fen = live.want;
    live.lines = known.lines.slice();
    scheduleRender();
    return;
  }
  live.pumping = true;
  const gen = live.gen;
  try {
    if (!live.engine) {
      const engine = newEngine();
      await engine.init();
      if (gen !== live.gen) {
        // 준비되는 사이에 기보가 바뀌었다. 이 엔진은 버린다.
        engine.terminate();
        return;
      }
      engine.setOption('MultiPV', LIVE_LINES);
      live.engine = engine;
    }
    while (gen === live.gen && live.want !== live.fen) {
      const fen = live.want;
      const cached = fen ? lineCache.get(fen) : null;
      live.fen = fen;
      live.lines = cached ? cached.lines.slice() : [];
      scheduleRender();
      if (!fen || isTerminal(fen) || (cached && cached.done)) continue;
      live.running = true;
      await live.engine.stream(fen, { depth: 22, movetime: 8000 }, (info) => {
        if (gen !== live.gen || live.want !== fen) return;
        // 전에 보다 만 결과가 있으면, 새 계산이 그 깊이를 넘어설 때까지는 기억한 쪽을 보여 준다.
        const old = live.lines[info.multipv - 1];
        if (old && old.depth > info.depth) return;
        live.lines[info.multipv - 1] = toWhite(info, fen);
        rememberLines(fen, live.lines.slice(), false);
        scheduleRender();
      });
      live.running = false;
      if (gen === live.gen && live.want === fen && live.lines.length) rememberLines(fen, live.lines.slice(), true);
    }
  } catch (err) {
    if (gen === live.gen) {
      live.error = err.message || String(err);
      scheduleRender();
    }
  } finally {
    if (gen === live.gen) {
      live.running = false;
      live.pumping = false;
      // 엔진을 준비하는 동안 요청이 들어와 있었으면 이어서 처리한다.
      if (live.engine && live.want !== live.fen) livePump();
    }
  }
}

function liveStop() {
  if (live.engine) live.engine.terminate();
  Object.assign(live, { engine: null, pumping: false, running: false, fen: null, want: null, lines: [], error: '', gen: live.gen + 1 });
}

// ---------- 전체 분석 결과 저장 ----------
// 같은 게임을 다시 열면(패널을 다시 띄우거나 페이지를 새로 열어도) 분석을 다시 돌리지 않는다.

const STORE_PREFIX = 'chess-review-game:';
const STORE_INDEX = 'chess-review-games';
const STORE_MAX = 30;

function gameKey(game) {
  const text = game.positions[0] + '|' + game.moves.map((m) => m.lan).join(' ');
  let h1 = 5381;
  let h2 = 52711;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = (h1 * 33) ^ c;
    h2 = (h2 * 33) ^ c;
  }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + game.moves.length;
}

function loadAnalysis(game) {
  try {
    const raw = localStorage.getItem(STORE_PREFIX + gameKey(game));
    const evals = raw && JSON.parse(raw);
    return Array.isArray(evals) && evals.length === game.positions.length && evals.every(Boolean) ? evals : null;
  } catch {
    return null;
  }
}

function saveAnalysis(game, evals) {
  try {
    const key = gameKey(game);
    const slim = evals.map((e) => ({ ...e, pv: (e.pv || []).slice(0, 10) }));
    localStorage.setItem(STORE_PREFIX + key, JSON.stringify(slim));
    let index = [];
    try {
      index = JSON.parse(localStorage.getItem(STORE_INDEX)) || [];
    } catch {
      index = [];
    }
    index = [key, ...index.filter((k) => k !== key)];
    for (const old of index.splice(STORE_MAX)) localStorage.removeItem(STORE_PREFIX + old);
    localStorage.setItem(STORE_INDEX, JSON.stringify(index));
  } catch {
    // 저장소를 못 쓰는 환경이면 이번 화면에서만 기억한다
  }
}

// ---------- 시작 ----------

async function startReview(input) {
  let game;
  try {
    game = buildGame(input);
  } catch (err) {
    // 보던 기보가 있으면 지우지 않고, 입력 화면에 오류만 띄운다.
    if (state.game) showLoadError(err.message || '기보를 읽지 못했습니다.');
    else showLoader(err.message || '기보를 읽지 못했습니다.');
    return false;
  }

  const myRun = ++state.runId;
  if (state.engine) state.engine.terminate();
  liveStop();
  Object.assign(state, {
    game,
    evals: new Array(game.positions.length).fill(null),
    judged: new Array(game.moves.length).fill(null),
    ply: game.moves.length,
    variation: null,
    vIdx: 0,
    flipped: !!input.flipped,
    showBest: false,
    done: false,
    engine: null,
    anim: null,
  });
  boardKey = '';

  $('loader').hidden = true;
  $('review').hidden = false;
  $('newGameBtn').hidden = false;
  setOverGame(false);
  $('loadError').hidden = true;
  $('whiteName').textContent = game.white;
  $('blackName').textContent = game.black;
  $('result').textContent = game.result.replace('1/2-1/2', '½-½');
  buildMoveList();

  const saved = loadAnalysis(game);
  if (saved) {
    state.evals = saved;
    state.judged = judge(game, saved);
    state.done = true;
    setProgress('분석 완료 · 저장해 둔 결과', 1);
    render();
    return;
  }

  setProgress('엔진 준비 중…', 0);
  render();

  try {
    const engine = newEngine();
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
          saveAnalysis(game, state.evals);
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
  loadRun++; // 가져오던 링크가 있으면 버린다
  $('analyzeBtn').disabled = false;
  $('loadStatus').hidden = true;
  if (state.engine) state.engine.terminate();
  state.engine = null;
  state.game = null;
  liveStop();
  $('review').hidden = true;
  $('loader').hidden = false;
  $('newGameBtn').hidden = true;
  setOverGame(false);
  $('loadError').hidden = !error;
  $('loadError').textContent = error || '';
}

// 다른 기보 입력: 보던 복기(분석·엔진)는 그대로 두고 입력 화면만 위에 띄운다.
// 새 기보를 실제로 읽어 복기를 시작할 때까지 지금 기보는 남아 있고, 닫기(또는 Esc)로 돌아간다.
let overGame = false;
function setOverGame(value) {
  overGame = value;
  // 따로 연 탭에는 원래 닫기가 없다. 입력 화면이 복기 위에 떠 있을 때만 보인다.
  $('closeBtn').hidden = !(embedded || value);
}

function openLoaderOver() {
  if (!state.game) return showLoader();
  $('review').hidden = true;
  $('loader').hidden = false;
  $('newGameBtn').hidden = true;
  setOverGame(true);
  $('loadError').hidden = true;
  $('pgn').focus();
}

function backToReview() {
  if (!state.game || !overGame) return;
  loadRun++; // 가져오던 링크는 버린다
  $('analyzeBtn').disabled = false;
  $('loadStatus').hidden = true;
  $('loadError').hidden = true;
  $('loader').hidden = true;
  $('review').hidden = false;
  $('newGameBtn').hidden = false;
  setOverGame(false);
  boardKey = '';
  render();
}

function showLoadError(message) {
  $('loader').hidden = false;
  $('loadError').hidden = false;
  $('loadError').textContent = message;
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
  liveSet(curFen());
  renderHints();
  renderBoard();
  renderDetail();
  renderLines();
  renderVariation();
  renderGraph();
  renderSummary();
  renderMoveList();
}

// 지금 포지션의 평가: 본 기보는 일괄 분석 값을, 변화수는 실시간 엔진의 첫 줄을 쓴다.
function curEval() {
  if (!inVar() && state.evals[state.ply]) return state.evals[state.ply];
  if (live.fen === curFen() && live.lines[0]) return live.lines[0];
  return null;
}

function currentBest() {
  // 방금 둔 수(ply-1) 대신 엔진이 권한 수
  const i = state.ply - 1;
  const ev = i >= 0 ? state.evals[i] : null;
  if (!ev || !ev.bestmove) return null;
  return { from: ev.bestmove.slice(0, 2), to: ev.bestmove.slice(2, 4) };
}

// 엔진 추천 수를 판에 화살표로: 1순위가 가장 굵고 진하다.
const HINT_STYLE = [
  { width: 0.2, opacity: 0.9 },
  { width: 0.13, opacity: 0.7 },
  { width: 0.08, opacity: 0.55 },
];
let arrowsOn = true;
try {
  arrowsOn = localStorage.getItem('chess-review-arrows') !== 'off';
} catch {
  // 켠 채로 둔다
}
let hintsKey = '';
function renderHints() {
  const fen = curFen();
  const hints = [];
  if (arrowsOn && !(state.showBest && currentBest()) && live.fen === fen) {
    live.lines.forEach((line, k) => {
      const uci = line && line.pv[0];
      if (uci && k < HINT_STYLE.length) hints.push({ from: uci.slice(0, 2), to: uci.slice(2, 4), ...HINT_STYLE[k] });
    });
  }
  const key = fen + '|' + hints.map((h) => h.from + h.to).join(' ');
  if (key === hintsKey) return;
  hintsKey = key;
  board.setHints(hints);
}

function toggleArrows() {
  arrowsOn = !arrowsOn;
  try {
    localStorage.setItem('chess-review-arrows', arrowsOn ? 'on' : 'off');
  } catch {
    // 무시
  }
  linesKey = '';
  render();
}

function flipBoard() {
  state.flipped = !state.flipped;
  render();
}

let boardKey = '';
function renderBoard() {
  const { game, ply, judged, flipped } = state;
  const move = curMove();
  const j = !inVar() && ply > 0 ? judged[ply - 1] : null;
  const best = !inVar() ? currentBest() : null;
  const showingBest = state.showBest && best;
  const mark = j ? CLASS_INFO[j.cls].mark : '';

  const opts = showingBest
    ? { fen: game.positions[ply - 1], flipped, arrow: best, locked: true }
    : {
        fen: curFen(),
        flipped,
        lastMove: move,
        badge: move && mark ? { square: move.to, text: mark, cls: j.cls } : null,
      };

  // 엔진 갱신 때마다 판을 새로 그리면 고른 기물과 애니메이션이 날아간다. 바뀐 게 있을 때만 그린다.
  const key = JSON.stringify([opts.fen, flipped, !!showingBest, opts.badge && opts.badge.text, move && move.lan]);
  if (key !== boardKey || state.anim) {
    boardKey = key;
    board.render({ ...opts, animate: showingBest ? null : state.anim });
    state.anim = null;
  }

  const ev = curEval();
  const w = ev ? winPercent(ev) : 50;
  $('evalFill').style.height = w + '%';
  $('evalBar').style.transform = flipped ? 'rotate(180deg)' : '';
  const text = $('evalText');
  text.textContent = ev ? evalLabel(ev).replace(/^[+-]/, '') : '';
  text.classList.toggle('black-side', w < 50);
  text.style.transform = flipped ? 'rotate(180deg)' : '';

  const atStart = !inVar() && ply === 0;
  const atEnd = inVar() ? state.vIdx === state.variation.moves.length : ply === game.moves.length;
  $('firstBtn').disabled = $('prevBtn').disabled = atStart;
  $('nextBtn').disabled = atEnd;
  $('lastBtn').disabled = !inVar() && ply === game.moves.length;
}

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

const moveLabel = (m) => `${m.number}${m.color === 'w' ? '.' : '…'} ${m.san}`;

// 평가치를 눈에 띄는 칩으로. 백이 좋으면 흰 바탕, 흑이 좋으면 검은 바탕.
function evalChip(ev) {
  if (!ev) return el('span', 'ev', '…');
  return el('span', 'ev chip ' + (winPercent(ev) >= 50 ? 'w' : 'b'), evalLabel(ev));
}

// 변화수에서 다음에 둘 최선수. 실시간 엔진의 첫 줄을 쓰고, 아직 없으면 이미 이어 붙여 둔 다음 수를 쓴다.
function nextBest() {
  const fen = curFen();
  const top = live.fen === fen ? live.lines[0] : null;
  if (top && top.pv.length) {
    const first = lineFromUci(fen, top.pv, 1)[0];
    if (first) return { san: first.move.san, play: () => playLine(top.pv) };
  }
  const v = state.variation;
  const queued = v && v.moves[state.vIdx];
  if (queued) return { san: queued.san, play: () => step(1) };
  return null;
}

let detailKey = '';
function renderDetail() {
  const { game, ply, judged, evals } = state;
  const box = $('detail');

  // 엔진 갱신 때마다 다시 만들면 누르는 도중에 버튼이 바뀌어 클릭이 씹힌다. 내용이 바뀔 때만 다시 만든다.
  const next = inVar() ? nextBest() : null;
  const jNow = !inVar() && ply > 0 ? judged[ply - 1] : null;
  const key = JSON.stringify([
    state.runId, ply, state.vIdx, state.variation ? state.variation.moves.length : 0,
    jNow && jNow.cls, evalLabel(curEval()), next && next.san, inVar() && isTerminal(curFen()),
    !inVar() && ply > 0 && evals[ply - 1] ? evals[ply - 1].bestmove : null,
  ]);
  if (key === detailKey) return;
  detailKey = key;
  box.replaceChildren();

  if (inVar()) {
    const head = el('div', 'head');
    head.append(el('span', 'mv', moveLabel(curMove())), el('span', 'tag var', '변화수'));
    head.append(evalChip(curEval()));
    box.append(head);
    // 최선수 버튼을 계속 눌러 엔진의 최선 수순을 한 수씩 이어 둘 수 있다.
    const row = el('div', 'best-line');
    if (isTerminal(curFen())) {
      row.append(el('span', 'dim', '더 둘 수가 없는 포지션입니다.'));
    } else {
      row.append(el('span', '', '최선은')); // 본 기보 카드와 같은 문구라 버튼이 같은 자리에 온다
      const btn = el('button', 'best-move', next ? next.san : '계산 중…');
      btn.type = 'button';
      btn.disabled = !next;
      if (next) btn.addEventListener('click', () => next.play());
      row.append(btn);
    }
    box.append(row, el('p', 'dim', '버튼을 계속 누르면 최선 수순이 이어집니다. 판에서 직접 둬도 됩니다.'));
    return;
  }

  if (ply === 0) {
    box.append(el('div', 'mv', '시작 포지션'), el('p', 'dim', '▶ 또는 → 키로 수를 넘기거나, 판에서 기물을 직접 옮겨 보세요.'));
    return;
  }

  const i = ply - 1;
  const move = game.moves[i];
  const j = judged[i];
  const head = el('div', 'head');
  head.append(el('span', 'mv', moveLabel(move)));
  if (j) head.append(el('span', 'tag ' + j.cls, CLASS_INFO[j.cls].label));
  head.append(evalChip(evals[ply]));
  box.append(head);

  if (!j) {
    box.append(el('p', 'dim', '이 수는 아직 분석 중입니다.'));
    return;
  }

  const before = evals[i];
  if (!j.isBest && before.bestmove) {
    const pv = before.pv.length ? before.pv : [before.bestmove];
    const line = uciLineToSan(game.positions[i], pv);
    if (line.length) {
      // 최선수 버튼: 누르면 둔 수 대신 그 수를 두고, 이어지는 수순이 변화수로 붙는다.
      const row = el('div', 'best-line');
      row.append(el('span', '', '최선은'));
      const btn = el('button', 'best-move', line[0]);
      btn.type = 'button';
      btn.title = '이 수를 대신 둬 보기';
      btn.addEventListener('click', () => {
        state.vIdx = 0;
        state.ply = i;
        playLine(pv);
      });
      row.append(btn);
      box.append(row);
      if (line.length > 1) box.append(el('p', 'dim', '이어지는 수순: ' + line.join(' ')));
    }
  }
}

// 엔진 추천: 지금 포지션에서 가장 좋은 수순 몇 줄. 누르면 그 수순이 기보로 이어진다.
let linesKey = '';
function renderLines() {
  const box = $('lines');
  const fen = curFen();
  const ready = live.fen === fen;
  const lines = ready ? live.lines.filter(Boolean) : [];
  const depth = lines.length ? Math.max(...lines.map((l) => l.depth)) : 0;
  const key = JSON.stringify([fen, live.error, lines.map((l) => [l.depth, l.cp, l.mate, l.pv.slice(0, 8).join(' ')])]);
  if (key === linesKey) return;
  linesKey = key;

  box.replaceChildren();
  const head = el('div', 'lines-head');
  const right = el('span', 'lines-tools');
  const arrowBtn = el('button', 'tiny' + (arrowsOn ? ' on' : ''), '화살표');
  arrowBtn.type = 'button';
  arrowBtn.title = '추천 수를 판에 화살표로 보기 (A)';
  arrowBtn.setAttribute('aria-pressed', String(arrowsOn));
  arrowBtn.addEventListener('click', toggleArrows);
  right.append(el('span', '', depth ? '깊이 ' + depth : ''), arrowBtn);
  head.append(el('span', '', '엔진 추천 · 누르면 이어 둠'), right);
  box.append(head);

  if (live.error) {
    box.append(el('div', 'empty', '엔진 오류: ' + live.error));
    return;
  }
  if (isTerminal(fen)) {
    box.append(el('div', 'empty', '더 둘 수가 없는 포지션입니다.'));
    return;
  }
  // 계산 중이어도 칸 수를 그대로 두어 아래 내용이 위아래로 흔들리지 않게 한다.
  let shown = 0;
  for (const line of lines) {
    const sans = lineFromUci(fen, line.pv, 8).map((x) => x.move.san);
    if (!sans.length) continue;
    shown++;
    const btn = el('button', 'line');
    btn.type = 'button';
    btn.append(el('span', 'ev ' + (winPercent(line) >= 50 ? 'w' : 'b'), evalLabel(line)));
    const pv = el('span', 'pv');
    pv.append(el('b', '', sans[0]), ' ' + sans.slice(1).join(' '));
    btn.append(pv);
    btn.addEventListener('click', () => playLine(line.pv));
    box.append(btn);
  }
  for (; shown < LIVE_LINES; shown++) {
    const slot = el('div', 'line placeholder');
    slot.append(el('span', 'ev', '…'), el('span', 'pv', shown === 0 && !lines.length ? '계산 중…' : ''));
    box.append(slot);
  }
}

function renderVariation() {
  const box = $('variation');
  const v = state.variation;
  box.hidden = !v;
  box.replaceChildren();
  if (!v) return;

  const head = el('div', 'var-head');
  const base = v.base > 0 ? moveLabel(state.game.moves[v.base - 1]) + ' 다음부터' : '시작 포지션부터';
  head.append(el('span', '', '변화수 · ' + base));
  const back = el('button', 'ghost', '본 기보로');
  back.addEventListener('click', () => {
    const ply = v.base;
    state.variation = null;
    state.vIdx = 0;
    goTo(ply);
  });
  head.append(back);
  box.append(head);

  const list = el('div', 'var-moves');
  v.moves.forEach((m, k) => {
    if (m.color === 'w' || k === 0) list.append(el('span', 'n', m.number + (m.color === 'w' ? '.' : '…')));
    const btn = el('button', k === state.vIdx - 1 ? 'current' : '', m.san);
    btn.type = 'button';
    btn.addEventListener('click', () => {
      state.ply = v.base;
      state.vIdx = k + 1;
      state.showBest = false;
      render();
    });
    list.append(btn);
  });
  box.append(list);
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
    const here = i === state.ply - 1;
    btn.className = 'ply' + (j ? ' ' + j.cls : '') + (here ? (inVar() ? ' branch' : ' current') : '');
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

// 한 수를 두거나(되돌리거나) 할 때 판에서 움직일 기물들. 캐슬링이면 룩도 같이 움직인다.
function animFor(move, reverse) {
  const pairs = [{ from: move.from, to: move.to }];
  const san = move.san.replace(/[+#]/g, '');
  if (san === 'O-O' || san === 'O-O-O') {
    const rank = move.color === 'w' ? '1' : '8';
    pairs.push(san === 'O-O' ? { from: 'h' + rank, to: 'f' + rank } : { from: 'a' + rank, to: 'd' + rank });
  }
  return reverse ? pairs.map((p) => ({ from: p.to, to: p.from })) : pairs;
}

// 수를 하나 넘긴 뒤: 미끄러지는 애니메이션이 끝날 즈음 "탁" 소리를 낸다.
function afterStep(move, { reverse = false, animate = true } = {}) {
  state.showBest = false;
  state.anim = animate ? animFor(move, reverse) : null;
  render();
  setTimeout(() => playSound(move.capture && !reverse), animate ? 110 : 0);
}

// 본 기보의 ply 번째 포지션으로 간다(변화수에서 빠져나온다).
function goTo(ply) {
  if (!state.game) return;
  const target = Math.max(0, Math.min(state.game.moves.length, ply));
  const from = state.ply;
  const wasVar = inVar();
  state.vIdx = 0;
  state.ply = target;
  if (!wasVar && target === from + 1) return afterStep(state.game.moves[target - 1]);
  if (!wasVar && target === from - 1) return afterStep(state.game.moves[from - 1], { reverse: true });
  state.showBest = false;
  state.anim = null;
  render();
}

function step(dir) {
  if (!state.game) return;
  if (!inVar()) return goTo(state.ply + dir);
  const v = state.variation;
  if (dir > 0) {
    if (state.vIdx >= v.moves.length) return;
    state.vIdx++;
    afterStep(v.moves[state.vIdx - 1]);
  } else {
    const undone = v.moves[state.vIdx - 1];
    state.vIdx--;
    afterStep(undone, { reverse: true });
  }
}

// 판에서 직접 둔 수. 본 기보의 다음 수와 같으면 그냥 넘어가고, 다르면 변화수가 된다.
function userMove(from, to, dragged) {
  if (!state.game) return;
  const made = tryMove(curFen(), from, to);
  if (!made) return;
  const opts = { animate: !dragged };

  if (!inVar()) {
    const next = state.game.moves[state.ply];
    if (next && next.lan === made.move.lan) {
      state.ply++;
      return afterStep(next, opts);
    }
    state.variation = { base: state.ply, moves: [made.move], fens: [made.fen] };
    state.vIdx = 1;
    return afterStep(made.move, opts);
  }

  const v = state.variation;
  const next = v.moves[state.vIdx];
  if (!(next && next.lan === made.move.lan)) {
    v.moves.length = state.vIdx;
    v.fens.length = state.vIdx;
    v.moves.push(made.move);
    v.fens.push(made.fen);
  }
  state.vIdx++;
  afterStep(made.move, opts);
}

// 엔진 추천 수순을 지금 포지션에서 이어 붙이고, 그 첫 수로 간다.
function playLine(uciMoves) {
  if (!state.game) return;
  const line = lineFromUci(curFen(), uciMoves, 12);
  if (!line.length) return;
  if (!inVar()) {
    state.variation = { base: state.ply, moves: [], fens: [] };
    state.vIdx = 0;
  }
  const v = state.variation;
  v.moves.length = state.vIdx;
  v.fens.length = state.vIdx;
  for (const x of line) {
    v.moves.push(x.move);
    v.fens.push(x.fen);
  }
  state.vIdx++;
  afterStep(v.moves[state.vIdx - 1]);
}

board.setHandlers({
  targetsOf: (square) => (state.game && !state.showBest ? legalTargets(curFen(), square) : []),
  onMove: userMove,
});

function jumpBad(dir) {
  const bad = (i) => state.judged[i] && ['inaccuracy', 'mistake', 'blunder'].includes(state.judged[i].cls);
  for (let i = state.ply - 1 + dir; i >= 0 && i < state.game.moves.length; i += dir) {
    if (bad(i)) return goTo(i + 1);
  }
}

$('firstBtn').addEventListener('click', () => goTo(0));
$('prevBtn').addEventListener('click', () => step(-1));
$('nextBtn').addEventListener('click', () => step(1));
$('lastBtn').addEventListener('click', () => goTo(state.game.moves.length));
$('prevBadBtn').addEventListener('click', () => jumpBad(-1));
$('nextBadBtn').addEventListener('click', () => jumpBad(1));
$('flipBtn').addEventListener('click', flipBoard);

$('graph').addEventListener('click', (e) => {
  const rect = $('graph').getBoundingClientRect();
  const ratio = (e.clientX - rect.left) / rect.width;
  goTo(Math.round(ratio * state.game.moves.length));
});

// 처리했으면 true. 패널에 포커스가 없을 때는 chess.com 페이지가 누른 키를 넘겨준다.
function handleKey(key) {
  if (!state.game || $('review').hidden) return false;
  if (key === 'ArrowLeft') step(-1);
  else if (key === 'ArrowRight') step(1);
  else if (key === 'ArrowUp' || key === 'Home') goTo(0);
  else if (key === 'ArrowDown' || key === 'End') goTo(state.game.moves.length);
  else if (key === 'f' || key === 'F') flipBoard();
  else if (key === 'a' || key === 'A') toggleArrows();
  else return false;
  return true;
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && overGame) {
    e.preventDefault();
    return backToReview();
  }
  if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (handleKey(e.key)) e.preventDefault();
});

// ---------- 링크로 기보 받기 ----------

const USER_KEY = 'chess-review-chesscom-user';
try {
  $('ccUser').value = localStorage.getItem(USER_KEY) || '';
} catch {
  // 무시
}

let loadRun = 0;
async function loadInput() {
  const text = $('pgn').value;
  const link = parseGameLink(text);
  if (!link) return startReview({ pgn: text });

  const run = ++loadRun;
  const user = $('ccUser').value.trim();
  if (link.site !== 'chesscom') $('userRow').hidden = true;
  $('analyzeBtn').disabled = true;
  $('loadError').hidden = true;
  $('loadStatus').hidden = false;
  $('loadStatus').textContent = '기보를 가져오는 중…';
  try {
    const input = await fetchGame(link, user);
    if (run !== loadRun) return;
    if (user && link.site === 'chesscom') {
      try {
        localStorage.setItem(USER_KEY, user);
      } catch {
        // 무시
      }
    }
    $('userRow').hidden = true;
    startReview(input); // 분석이 끝날 때까지 기다리지 않는다
  } catch (err) {
    if (run !== loadRun) return;
    if (err instanceof LinkError && err.needUser) {
      $('userRow').hidden = false;
      $('ccUser').focus();
    }
    $('loadError').hidden = false;
    $('loadError').textContent = err.message || String(err);
  } finally {
    if (run === loadRun) {
      $('analyzeBtn').disabled = false;
      $('loadStatus').hidden = true;
    }
  }
}

$('analyzeBtn').addEventListener('click', loadInput);
$('ccUser').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') loadInput();
});
$('sampleBtn').addEventListener('click', () => {
  $('pgn').value = SAMPLE_PGN;
});
$('newGameBtn').addEventListener('click', openLoaderOver);
// 닫기: 복기 위에 입력 화면이 떠 있으면 보던 기보로 돌아가고, 아니면 패널을 닫는다.
$('closeBtn').addEventListener('click', () => (overGame ? backToReview() : toHost({ type: 'close' })));

// ---------- 어디서 열렸는지에 따라 기보 받기 ----------

if (embedded) {
  // chess.com 페이지 옆에 붙은 패널: 부모(content script)가 기보를 보내 준다.
  document.body.classList.add('embed');
  $('closeBtn').hidden = false;
  $('sizeBtn').hidden = false;
  let gotGame = false;
  let hostFailed = false; // 페이지가 준 기보를 읽지 못했다
  let wide = false;
  const renderSize = () => {
    $('sizeBtn').textContent = wide ? '좁게' : '넓게';
  };
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || !HOST_ORIGINS.includes(e.origin)) return;
    const msg = e.data;
    if (!msg || msg.source !== 'chess-review-host') return;
    hostOrigin = e.origin;
    if (msg.type === 'key') {
      handleKey(msg.key);
      return;
    }
    // 화면에서 읽은 수로는 기보를 못 만들었는데 사이트 기록이 뒤늦게 온 경우: 그 기록으로 다시 시작한다.
    // (그 사이 직접 붙여넣어 복기를 시작했다면 건드리지 않는다.)
    const retry = hostFailed && msg.type === 'game' && Array.isArray(msg.game.uci) && $('review').hidden;
    if (gotGame && !retry) return;
    if (msg.type === 'game' || msg.type === 'manual') {
      gotGame = true;
      hostFailed = false;
      wide = !!msg.wide;
      renderSize();
      if (msg.type === 'game') {
        startReview(msg.game).then((ok) => {
          hostFailed = ok === false;
        });
      } else showLoader();
    }
  });
  $('sizeBtn').addEventListener('click', () => {
    wide = !wide;
    renderSize();
    toHost({ type: 'resize', wide });
  });
  // 닫기는 패널을 숨길 뿐이다. 분석 결과와 보던 자리를 그대로 두었다가 다시 열면 이어서 보여 준다.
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
      hostFailed = true;
      showLoader('페이지에서 기보를 받지 못했습니다. PGN을 직접 붙여넣어 주세요.');
    } else announce();
  }, 500);
} else {
  showLoader();
}
