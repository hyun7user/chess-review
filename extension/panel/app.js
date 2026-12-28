import { recentGames, readAnalysis, recordGame, clearGames } from './history.js';
import {
  buildGame, winPercent, evalLabel, judge, summarize, uciLineToSan, runAnalysis, CLASS_INFO,
  BAD_CLASSES, TRAIN_CLASSES, DEPTH_PRESETS, detectPhases, exportAnnotatedPgn,
  tryMove, needsPromotion, kingInCheckSquare, materialState, lineFromUci, legalTargets,
  isTerminal, canReuseAnalysis, normalizeEval, preferEvaluation, searchPosition, variationPosition, collectLines,
} from './analysis.js';
import { detectGameOpening } from './openings.js';
import { explainMove } from './coach.js';
import { renderSummaryTab, renderEvalGraph, bindEvalGraph } from './summary-view.js';
import { createTrainer } from './trainer.js';
import { Engine, nullMoveFen } from './engine.js';
import { Board } from './board.js';
import { PIECES } from './pieces.js';
import { parseGameLink, fetchGame, fetchRecentGames, LinkError } from './remote.js';
import { PERSONAS, PERSONA_META, isChesuni } from './personas.js';
import { createAvatarStage, preloadAvatars } from './avatar.js';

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

const SAMPLE_TACTIC_PGN = `[Event "Club Game"]
[White "Alex"]
[Black "Min"]
[Result "1-0"]

1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+ 7. Nc3 Nxe4
8. O-O Nxc3 9. bxc3 Bxc3 10. Qb3 Bxa1 11. Bxf7+ Kf8 12. Bg5 Ne7 13. Ne5 d5
14. Qf3 Bf5 15. Be6 Ke8 16. Bxf5 Rf8 17. Qh5+ g6 18. Nxg6 hxg6 19. Bxg6+ Kd7
20. Qg4+ Kc6 21. Rc1+ Kb6 22. Qe6+ c6 23. Bxe7 Qc7 24. Bc5+ Ka6 25. Bd3+ b5
26. Bxb5+ Kxb5 27. Qe2+ Ka5 28. Qd2+ Kb5 29. Qb4+ Ka6 30. Qa4+ Kb7 31. Qa6+ Kb8
32. Rb1+ Qb6 33. Bxb6 1-0`;

const $ = (id) => document.getElementById(id);

const readStore = (key, fallback) => {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v;
  } catch {
    return fallback;
  }
};
const writeStore = (key, value) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // 저장소를 못 쓰는 환경이면 이번 화면에서만 기억한다
  }
};

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
const detailAvatar = createAvatarStage({ size: 'detail' });
const formatResult = (result) => String(result || '').replace('1/2-1/2', '½-½');
const formatWhen = (ms) => {
  if (!ms) return '';
  const d = new Date(ms);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('ko-KR', { year: '2-digit', month: 'numeric', day: 'numeric' });
};

// ---------- 설정 ----------

const THEME_KEY = 'chess-review-theme';
const LAYOUT_KEY = 'chess-review-layout';
const DEPTH_KEY = 'chess-review-depth';
const LINES_KEY = 'chess-review-lines';
const SOUND_KEY = 'chess-review-sound';
const ARROWS_KEY = 'chess-review-arrows';
const PERSONA_KEY = 'chess-review-persona';
const THEMES = ['classic', 'wood', 'blue', 'slate', 'chesuni'];
const LAYOUTS = ['auto', 'mobile', 'tablet', 'desktop'];

let theme = readStore(THEME_KEY, 'classic');
if (!THEMES.includes(theme)) theme = 'classic';
let layoutMode = readStore(LAYOUT_KEY, 'auto');
if (!LAYOUTS.includes(layoutMode)) layoutMode = 'auto';
let depthPreset = readStore(DEPTH_KEY, 'standard');
if (!DEPTH_PRESETS[depthPreset]) depthPreset = 'standard';
let liveLines = Number(readStore(LINES_KEY, '3'));
if (![1, 2, 3].includes(liveLines)) liveLines = 3;
let soundOn = readStore(SOUND_KEY, 'on') !== 'off';
let arrowsOn = readStore(ARROWS_KEY, 'on') !== 'off';
let persona = readStore(PERSONA_KEY, 'default');
if (!PERSONAS.includes(persona)) persona = 'default';
if (isChesuni(persona)) preloadAvatars();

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
  summary: null,
  phases: null,
  opening: null,
  ply: 0,
  variation: null, // { base, moves: [...], fens: [...] }  fens[k] = moves[k] 를 둔 뒤
  vIdx: 0,
  flipped: false,
  showBest: false,
  engine: null,
  runId: 0,
  done: false,
  anim: null, // 다음에 판을 그릴 때 한 번 쓰는 이동 애니메이션
  preset: depthPreset,
  tab: 'review',
  auto: false,
  threatOn: false,
  trainHint: null,
  trainRevealArrow: null,
};

const inVar = () => state.vIdx > 0;
const curFen = () => (inVar() ? state.variation.fens[state.vIdx - 1] : state.game.positions[state.ply]);
const curMove = () =>
  inVar() ? state.variation.moves[state.vIdx - 1] : state.ply > 0 ? state.game.moves[state.ply - 1] : null;

function paintTheme() {
  document.body.dataset.theme = theme;
  document.querySelectorAll('.theme-swatch').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === theme);
  });
}
function setTheme(name) {
  theme = THEMES.includes(name) ? name : 'classic';
  writeStore(THEME_KEY, theme);
  paintTheme();
  if (theme === 'chesuni' && persona === 'default') {
    setPersona('chesuni-mild');
    showToast('체순이 테마와 코치가 켜졌습니다!');
  }
}

function paintPersona() {
  document.querySelectorAll('#personaGroup .seg-opt').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.persona === persona);
  });
}
function setPersona(name) {
  persona = PERSONAS.includes(name) ? name : 'default';
  writeStore(PERSONA_KEY, persona);
  paintPersona();
  if (isChesuni(persona)) preloadAvatars();
  else detailAvatar.reset();
  if (state.tab === 'train') syncTrainer();
  detailKey = '';
  if (state.game) scheduleRender();
}

function paintLayout() {
  document.body.dataset.layout = layoutMode;
  document.querySelectorAll('#layoutGroup .seg-opt').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.layout === layoutMode);
  });
}
function setLayout(mode) {
  layoutMode = LAYOUTS.includes(mode) ? mode : 'auto';
  writeStore(LAYOUT_KEY, layoutMode);
  paintLayout();
  if (state.game) {
    boardKey = '';
    scheduleRender();
  }
}

function paintDepth() {
  document.querySelectorAll('#depthGroup .seg-opt').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.depth === depthPreset);
  });
}
function setDepth(name) {
  depthPreset = DEPTH_PRESETS[name] ? name : 'standard';
  writeStore(DEPTH_KEY, depthPreset);
  paintDepth();
}

function paintLines() {
  document.querySelectorAll('#linesGroup .seg-opt').forEach((btn) => {
    btn.classList.toggle('active', Number(btn.dataset.lines) === liveLines);
  });
}

// ---------- 토스트 ----------

let toastTimer = 0;
function showToast(msg) {
  const box = $('toast');
  box.textContent = msg;
  box.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    box.hidden = true;
  }, 2200);
}

// ---------- 소리 ----------

const snd = globalThis.chessReviewSound;
let hostOrigin = null;
const toHost = (msg) => {
  if (embedded) window.parent.postMessage({ source: 'chess-review-panel', ...msg }, hostOrigin || HOST_ORIGINS[0]);
};

function playSoundKind(kind, capture = false) {
  if (!soundOn || !snd) return;
  if (snd.play(kind)) return;
  // 이 패널에서 아직 소리가 허용되지 않았다. 풀어 보고, 안 되면 키를 누른 chess.com 쪽에 부탁한다.
  snd.unlock();
  setTimeout(() => {
    if (soundOn && !snd.play(kind)) toHost({ type: 'sound', capture });
  }, 90);
}

function playMoveSound(move, cls, reverse = false) {
  if (!soundOn || !snd || !move) return;
  const kind = reverse
    ? 'move'
    : move.mate
      ? 'end'
      : cls === 'brilliant'
        ? 'brilliant'
        : move.promotion
          ? 'promote'
          : move.check
            ? 'check'
            : move.castle
              ? 'castle'
              : move.capture
                ? 'capture'
                : 'move';
  playSoundKind(kind, !!move.capture);
}

if (snd) snd.watch(document);

function renderSoundBtn() {
  $('soundBtn').textContent = soundOn ? '소리 켬' : '소리 끔';
}

// ---------- 지금 보는 포지션의 엔진 추천(여러 줄) ----------

const live = { engine: null, pumping: false, running: false, want: null, lines: [], error: '', gen: 0 };
const lineCache = new Map();
const LINE_CACHE_MAX = 600;

function atTerminalEnd() {
  return !!state.game?.terminal && !inVar() && state.ply === state.game.moves.length;
}

// 수 판정, 해설, 요약, 훈련은 같은 평가 배열을 읽는다.
function acceptEvaluation(ply, candidate, fromLive) {
  const old = state.evals[ply];
  const next = preferEvaluation(old, candidate, fromLive);
  if (old === next) return;
  state.evals[ply] = next;
  if (fromLive && state.done) {
    clearTimeout(pendingSave);
    pendingSave = setTimeout(flushLiveAnalysis, 500);
  }
  state.judged = judge(state.game, state.evals, state.opening);
  syncTrainer();
  scheduleRender();
}

// 일괄 분석이 더 깊으면 실시간 탐색이 따라잡을 때까지 그 수순을 표시한다.
function recommendationLines() {
  if (atTerminalEnd()) return [];
  const top = !inVar() && state.evals[state.ply];
  if (!top?.pv?.length) return live.lines.slice(0, liveLines);
  // 같은 탐색에서 나온 후보만 한 세트로 보여 준다.
  const lines = live.lines[0]?.pv === top.pv ? live.lines : [top, top.second];
  return lines.filter(Boolean).slice(0, liveLines);
}

function liveSet(fen) {
  const ply = inVar() ? null : state.ply;
  const pos = ply === null ? variationPosition(state.game, state.variation, state.vIdx) : null;
  const key = atTerminalEnd() || state.tab === 'summary' ? null : pos ? 'var|' + pos.fen + '|' + pos.moves.join(' ') : 'main|' + ply;
  if ((live.want?.key ?? null) === key) return;
  const cached = lineCache.get(key);
  live.want = key ? { key, fen, ply, pos, done: !!cached } : null;
  live.lines = cached || [];
  live.error = '';
  if (live.running) live.engine.stop();
  clearTimeout(live.timer);
  if (live.want && !cached) {
    // 연속 이동 중 지나가는 칸에서는 탐색을 시작하지 않는다.
    const request = live.want;
    live.timer = setTimeout(() => {
      if (live.want !== request) return;
      request.ready = true;
      if (!live.pumping) livePump();
    }, 100);
  }
}

async function livePump() {
  live.pumping = true;
  const gen = live.gen;
  let request = live.want;
  try {
    if (!live.engine) {
      const engine = newEngine();
      await engine.init();
      if (gen !== live.gen) {
        engine.terminate();
        return;
      }
      live.engine = engine;
    }
    while (gen === live.gen && live.want?.ready && !live.want.done) {
      request = live.want;
      const { key, fen, ply } = request;
      if (isTerminal(fen)) {
        request.done = true;
        break;
      }
      const pos = request.pos || searchPosition(state.game, ply);
      // 차선과의 점수 차이가 판정에 필요하므로 한 줄 표시에서도 두 후보를 분석한다.
      const multiPv = ply === null ? liveLines : Math.max(2, liveLines);
      const receive = collectLines(fen, multiPv, lines => {
        if (gen !== live.gen || live.want !== request) return;
        live.lines = lines;
        if (ply !== null) acceptEvaluation(ply, { ...lines[0], second: lines[1] || null }, true);
        scheduleRender();
      });
      live.running = true;
      await live.engine.stream(pos.fen, { moves: pos.moves, depth: 22, movetime: 8000, multiPv }, receive);
      if (gen !== live.gen) return;
      live.running = false;
      if (live.want !== request) continue;
      request.done = true;
      live.error = '';
      if (live.lines.length) {
        lineCache.set(key, live.lines);
        if (lineCache.size > LINE_CACHE_MAX) lineCache.delete(lineCache.keys().next().value);
      }
    }
  } catch (err) {
    if (gen === live.gen) {
      live.engine?.terminate();
      live.engine = null;
      // 다른 포지션으로 이미 넘어갔다면 이전 탐색의 실패는 새 탐색을 막지 않는다.
      if (request && live.want === request) {
        live.error = err.message || String(err);
        request.failures = (request.failures || 0) + 1;
        if (request.failures >= 2) request.done = true;
      }
    }
  } finally {
    if (gen === live.gen) {
      live.running = false;
      live.pumping = false;
      const pending = live.want;
      if (pending && pending.ready && !pending.done) livePump();
      scheduleRender();
    }
  }
}

function liveStop() {
  clearTimeout(live.timer);
  if (live.engine) live.engine.terminate();
  lineCache.clear();
  Object.assign(live, { engine: null, pumping: false, running: false, want: null, lines: [], error: '', gen: live.gen + 1 });
}

function setLines(n, { persist = true } = {}) {
  const next = [1, 2, 3].includes(Number(n)) ? Number(n) : 3;
  liveLines = next;
  paintLines();
  if (persist) writeStore(LINES_KEY, String(liveLines));
  threatCache.clear();
  liveStop();
  if (state.game) {
    linesKey = '';
    render();
  }
}

// ---------- 상대 위협 화살표 ----------

const threatCache = new Map();
let threatEngine = null;
let threatBusy = false;
let threatBroken = false;
let threatEpoch = 0;
let threatBoardKey = '__init__';

function applyBoardThreat(threat) {
  const key = threat && threat.from && threat.to ? threat.from + threat.to : '';
  if (key === threatBoardKey) return;
  threatBoardKey = key;
  board.setThreat(threat || null);
}

function rememberThreat(fen, threat) {
  threatCache.delete(fen);
  threatCache.set(fen, threat);
  if (threatCache.size > 400) threatCache.delete(threatCache.keys().next().value);
}

function threatEligible(fen) {
  if (!state.game || !fen) return false;
  if (trainer.isMasking()) return false;
  if (atTerminalEnd() || isTerminal(fen)) return false;
  if (kingInCheckSquare(fen)) return false;
  return !!nullMoveFen(fen);
}

function stopThreat() {
  threatEpoch++;
  threatEngine?.terminate();
  threatEngine = null;
  threatBusy = threatBroken = false;
}

async function requestThreat(fen) {
  if (threatBusy || threatBroken || threatCache.has(fen)) return;
  const nullFen = nullMoveFen(fen);
  if (!nullFen) {
    rememberThreat(fen, null);
    return;
  }
  threatBusy = true;
  const epoch = threatEpoch;
  try {
    if (!threatEngine) {
      const eng = newEngine();
      await eng.init();
      if (epoch !== threatEpoch) {
        eng.terminate();
        return;
      }
      eng.setOption('MultiPV', 1);
      threatEngine = eng;
    }
    const info = await threatEngine.evaluate(nullFen, { depth: 12, movetime: 900, multiPv: 1 });
    if (epoch !== threatEpoch) return;
    const uci = info && (info.bestmove || (Array.isArray(info.pv) && info.pv[0]));
    const threat = typeof uci === 'string' && uci.length >= 4 ? { from: uci.slice(0, 2), to: uci.slice(2, 4) } : null;
    rememberThreat(fen, threat);
  } catch {
    if (epoch === threatEpoch) threatBroken = true;
  } finally {
    if (epoch === threatEpoch) {
      threatBusy = false;
      if (state.game) scheduleRender();
    }
  }
}

function syncThreat() {
  if (!state.game) {
    applyBoardThreat(null);
    return;
  }
  if (!state.threatOn) {
    applyBoardThreat(null);
    return;
  }
  const fen = curFen();
  if (!threatEligible(fen)) {
    applyBoardThreat(null);
    return;
  }
  if (threatCache.has(fen)) {
    applyBoardThreat(threatCache.get(fen));
    return;
  }
  applyBoardThreat(null);
  if (threatBusy || threatBroken) return;
  requestThreat(fen);
}

function renderThreatBtn() {
  const btn = $('threatBtn');
  btn.classList.toggle('active', state.threatOn);
  btn.setAttribute('aria-pressed', String(state.threatOn));
}

function toggleThreat() {
  state.threatOn = !state.threatOn;
  renderThreatBtn();
  if (!state.threatOn) {
    stopThreat();
    applyBoardThreat(null);
    board.setThreat(null);
  } else if (state.game) {
    scheduleRender();
  }
}

// ---------- 전체 분석 결과 저장 ----------

// 같은 게임을 다시 열면(패널을 다시 띄우거나 페이지를 새로 열어도) 분석을 다시 돌리지 않는다.
let historyEnabled = true;
function storageError() {
  if (historyEnabled) showToast('복기 기록을 저장할 수 없습니다. 브라우저의 저장 공간과 권한을 확인해 주세요.');
  historyEnabled = false;
}

// 연속 갱신은 한 번에 기록하고, 사용자가 지운 기록은 되살리지 않는다.
let pendingSave = null;
function flushLiveAnalysis() {
  if (pendingSave === null) return;
  clearTimeout(pendingSave);
  pendingSave = null;
  if (state.done && state.game && historyEnabled) {
    saveAnalysis(state.game, state.evals);
  }
}
window.addEventListener('pagehide', flushLiveAnalysis);

function loadAnalysis(game) {
  try {
    const obj = readAnalysis(localStorage, game);
    if (canReuseAnalysis(obj, game, state.preset)) {
      $('progressMeta').textContent = game.moves.length + '수 · ' + DEPTH_PRESETS[obj.preset].label;
      state.preset = obj.preset;
      return obj.evals.map(normalizeEval);
    }
    return null;
  } catch {
    return null;
  }
}

function saveAnalysis(game, evals, cached = false) {
  if (!historyEnabled) return;
  try {
    const opening = state.opening;
    const slimEvals = !cached && evals.map((e) => {
      if (!e) return e;
      const out = { ...e, pv: (e.pv || []).slice(0, 10) };
      if (e.second) out.second = { ...e.second, pv: (e.second.pv || []).slice(0, 4) };
      return out;
    });
    const summary = ensureSummary();
    const meta = {
      flipped: state.flipped,
      eco: opening?.eco || '',
      openingName: opening?.name || '',
      whiteAcc: summary.w?.accuracy ?? null,
      blackAcc: summary.b?.accuracy ?? null,
    };
    recordGame(localStorage, game, meta, cached ? null : { v: 4, preset: state.preset, evals: slimEvals });
    if (!$('loader').hidden) renderRecentGames();
  } catch {
    storageError();
  }
}

function renderRecentGames() {
  const box = $('recentGames');
  if (!box) return;
  box.replaceChildren();
  let metas = [];
  try { metas = recentGames(localStorage); } catch { storageError(); }
  $('recentWrap').hidden = metas.length === 0;
  const accText = (a) => (typeof a === 'number' && Number.isFinite(a) ? Math.round(a) + '%' : '–');
  for (const meta of metas) {
    const btn = el('button');
    btn.type = 'button';
    btn.append(el('span', 'game-main', `${meta.white || '백'} vs ${meta.black || '흑'}`));
    if (meta.openingName) btn.append(el('span', 'game-meta', meta.openingName));
    btn.append(el('span', 'game-meta', `W ${accText(meta.whiteAcc)} / B ${accText(meta.blackAcc)}`));
    btn.append(el('span', 'result', formatResult(meta.result)));
    btn.title = `${meta.white || '백'} vs ${meta.black || '흑'}${meta.openingName ? ' · ' + meta.openingName : ''}`;
    btn.addEventListener('click', () => {
      if (!Array.isArray(meta.uci)) return;
      startReview({ sourceId: meta.sourceId, flipped: meta.flipped, fen: meta.fen, uci: meta.uci, white: meta.white, black: meta.black, result: meta.result });
    });
    box.append(btn);
  }
}

// ---------- 요약·코치 메모 ----------

let summaryMemo = { game: null, judged: null, value: null };
function ensureSummary() {
  if (!state.game) return null;
  if (summaryMemo.game === state.game && summaryMemo.judged === state.judged && summaryMemo.value) {
    return summaryMemo.value;
  }
  const value = summarize(state.game, state.judged, state.evals, state.phases);
  summaryMemo = { game: state.game, judged: state.judged, value };
  state.summary = value;
  return value;
}

let coachMemo = { game: null, ply: -1, judged: null, persona: null, value: null };
function coachForCurrent() {
  const { game, ply, judged, evals } = state;
  if (coachMemo.game === game && coachMemo.ply === ply && coachMemo.judged === judged && coachMemo.persona === persona) {
    return coachMemo.value;
  }
  const value = explainMove(game, ply, evals, judged, state.opening, { persona });
  coachMemo = { game, ply, judged, persona, value };
  return value;
}

// ---------- 탭 ----------

const TABS = {
  review: { btn: 'tabReviewBtn', pane: 'paneReview' },
  summary: { btn: 'tabSummaryBtn', pane: 'paneSummary' },
  train: { btn: 'tabTrainBtn', pane: 'paneTrain' },
};

function applyTab(tab) {
  if (!TABS[tab]) tab = 'review';
  state.tab = tab;
  for (const [name, ids] of Object.entries(TABS)) {
    const btn = $(ids.btn);
    const pane = $(ids.pane);
    const on = name === tab;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', String(on));
    pane.hidden = !on;
  }
}

function setTab(tab) {
  if (!TABS[tab]) tab = 'review';
  if (state.tab === tab) return;
  const prev = state.tab;
  stopAuto();
  applyTab(tab);
  if (prev === 'train') trainer.leave();
  if (tab === 'train') trainer.enter();
  if (state.game) render();
}

// ---------- 트레이너 ----------

function goToPuzzle(ply, opts = {}) {
  if (!state.game) return;
  stopAuto();
  state.vIdx = 0;
  state.variation = null;
  state.ply = Math.max(0, Math.min(state.game.moves.length, (Number(ply) || 1) - 1));
  state.showBest = false;
  state.anim = null;
  state.trainHint = opts.hintSquare || null;
  state.trainRevealArrow = opts.revealArrow || null;
  render();
}

function exitPuzzle() {
  state.trainHint = null;
  state.trainRevealArrow = null;
  if (state.variation && state.variation.temp) {
    state.variation = null;
    state.vIdx = 0;
  }
  state.anim = null;
  if (state.game) render();
}

const trainer = createTrainer($('trainCard'), {
  getGame: () => state.game,
  getEvals: () => state.evals,
  getJudged: () => state.judged,
  isAnalysisDone: () => state.done,
  goToPuzzle,
  exitPuzzle,
  onHint: (square) => {
    state.trainHint = square || null;
    if (!square) state.trainRevealArrow = null;
    if (state.game) scheduleRender();
  },
  playSound: (kind) => playSoundKind(kind === 'correct' ? 'correct' : 'wrong', false),
  getPersona: () => persona,
});

function syncTrainer() {
  let count = 0;
  try {
    trainer.refresh();
    count = trainer.mistakeCount();
  } catch {
    count = 0;
  }
  const badge = $('trainCount');
  badge.textContent = String(count);
  badge.hidden = count === 0;
}

// ---------- 시작 ----------

let activeLoad = null;
function cancelLoads() {
  activeLoad?.abort();
  activeLoad = null;
  $('analyzeBtn').disabled = false;
  $('fetchGamesBtn').disabled = false;
  $('loadStatus').hidden = true;
}

async function startReview(input) {
  cancelLoads();
  let game;
  try {
    game = buildGame(input);
  } catch (err) {
    // 보던 기보가 있으면 지우지 않고, 입력 화면에 오류만 띄운다.
    const msg = err.message || '기보를 읽지 못했습니다.';
    if (state.game) showLoadError(msg);
    else showLoader(msg);
    return false;
  }

  flushLiveAnalysis();
  historyEnabled = true;
  const myRun = ++state.runId;
  if (state.engine) state.engine.terminate();
  liveStop();
  stopAuto();
  stopThreat();
  threatBoardKey = '__init__';
  trainer.reset();

  let opening = null;
  try {
    opening = detectGameOpening(game.positions) || null;
  } catch {
    opening = null;
  }
  const phases = detectPhases(game, (opening && opening.bookPly) || 0);

  Object.assign(state, {
    game,
    opening,
    phases,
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
    preset: depthPreset,
    trainHint: null,
    trainRevealArrow: null,
  });
  applyTab('review');
  boardKey = '';
  detailKey = '';
  linesKey = '';
  detailAvatar.reset();
  lastDetailNavKey = '';
  summaryMemo = { game: null, judged: null, value: null };
  coachMemo = { game: null, ply: -1, judged: null, persona: null, value: null };
  summaryRenderedGame = null;
  summaryRenderedJudged = null;
  lastScrolledPly = -1;

  $('loader').hidden = true;
  $('review').hidden = false;
  $('newGameBtn').hidden = false;
  setOverGame(false);
  $('loadError').hidden = true;
  $('loadStatus').hidden = true;
  $('result').textContent = formatResult(game.result);
  $('progressMeta').textContent = `${game.moves.length}수 · ${DEPTH_PRESETS[state.preset]?.label || state.preset}`;
  buildMoveList();
  syncTrainer();

  const saved = input.force ? null : loadAnalysis(game);
  if (saved) {
    state.evals = saved;
    state.judged = judge(game, saved, state.opening);
    state.done = true;
    saveAnalysis(game, saved, true);
    setProgress('분석 완료 · 저장해 둔 결과', 1);
    syncTrainer();
    render();
    return true;
  }

  setProgress('엔진 준비 중…', 0);
  render();

  try {
    const engine = newEngine();
    state.engine = engine;
    await engine.init();
    if (myRun !== state.runId) {
      engine.terminate();
      return;
    }
    await runAnalysis(game, engine, {
      preset: state.preset,
      opening: state.opening,
      isCancelled: () => myRun !== state.runId,
      onEval: (i, ev) => {
        if (myRun !== state.runId) return;
        acceptEvaluation(i, ev, false);
      },
      onPhase: ({ phase, done, total }) => {
        if (myRun !== state.runId) return;
        if (phase === 1) setProgress(`전체 훑는 중 ${done}/${total}`, total ? (done / total) * 0.7 : 0);
        else if (phase === 2) setProgress(`의심 가는 수 깊게 보는 중 ${done}/${total}`, 0.7 + (total ? (done / total) * 0.3 : 0.3));
        else {
          state.done = true;
          setProgress('분석 완료', 1);
          saveAnalysis(game, state.evals);
          syncTrainer();
          scheduleRender();
        }
      },
    });
  } catch (err) {
    if (myRun === state.runId) setProgress('엔진 오류: ' + (err.message || err), 0);
  } finally {
    if (myRun === state.runId) {
      state.engine?.terminate();
      state.engine = null;
    }
  }
  return true;
}

function showLoader(error) {
  flushLiveAnalysis();
  state.runId++;
  cancelLoads();
  if (state.engine) state.engine.terminate();
  state.engine = null;
  state.game = null;
  state.evals = [];
  state.judged = [];
  state.summary = null;
  state.phases = null;
  state.opening = null;
  state.variation = null;
  state.vIdx = 0;
  state.done = false;
  state.trainHint = null;
  state.trainRevealArrow = null;
  stopAuto();
  liveStop();
  stopThreat();
  threatBoardKey = '__init__';
  applyBoardThreat(null);
  board.setThreat(null);
  trainer.reset();
  detailAvatar.reset();
  lastDetailNavKey = '';
  applyTab('review');
  $('trainCount').hidden = true;
  $('trainCount').textContent = '0';
  $('evalBar').classList.remove('masked');
  $('review').hidden = true;
  $('loader').hidden = false;
  $('newGameBtn').hidden = true;
  setOverGame(false);
  $('loadError').hidden = !error;
  $('loadError').textContent = error || '';
  renderRecentGames();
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
  stopAuto();
  setLoadTab('pgn');
  $('review').hidden = true;
  $('loader').hidden = false;
  $('newGameBtn').hidden = true;
  setOverGame(true);
  $('loadError').hidden = true;
  renderRecentGames();
  $('pgn').focus();
}

function backToReview() {
  if (!state.game || !overGame) return;
  cancelLoads();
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
  if (!state.game || $('review').hidden) return;
  liveSet(curFen());
  ensureSummary();
  renderHints();
  renderBoard();
  if (state.tab === 'review') {
    renderDetail();
    renderLines();
    renderVariation();
    renderGraph();
    renderMoveList();
  } else if (state.tab === 'summary') renderSummary();
}

// 지금 포지션의 평가: 본 기보는 일괄 분석 값을, 변화수는 실시간 엔진의 첫 줄을 쓴다.
function curEval() {
  if (atTerminalEnd()) return state.game.terminal;
  if (!inVar() && state.evals[state.ply]) return state.evals[state.ply];
  if (live.lines[0]) return live.lines[0];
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
let hintsKey = '';
function renderHints() {
  const fen = curFen();
  const masked = trainer.isMasking();
  const hints = [];
  if (!masked && !state.trainRevealArrow && arrowsOn && !(state.showBest && currentBest())) {
    recommendationLines().forEach((line, k) => {
      const uci = line && line.pv[0];
      if (uci && k < HINT_STYLE.length) hints.push({ from: uci.slice(0, 2), to: uci.slice(2, 4), ...HINT_STYLE[k] });
    });
  }
  const key = (masked ? 'M|' : '') + fen + '|' + hints.map((h) => h.from + h.to).join(' ');
  if (key === hintsKey) return;
  hintsKey = key;
  board.setHints(hints);
}

function toggleArrows() {
  arrowsOn = !arrowsOn;
  writeStore(ARROWS_KEY, arrowsOn ? 'on' : 'off');
  linesKey = '';
  render();
}

function flipBoard() {
  if (!state.game) return;
  state.flipped = !state.flipped;
  render();
}

function renderPlayerStrip(which, color, game, summary, mat) {
  const dot = $(which + 'Dot');
  dot.className = 'dot ' + color;
  $(which + 'Name').textContent = color === 'w' ? game.white : game.black;

  const s = summary[color];
  const accEl = $(which + 'Acc');
  if (s && s.accuracy !== null && s.accuracy !== undefined) {
    accEl.hidden = false;
    accEl.textContent = s.accuracy.toFixed(1) + '%';
  } else {
    accEl.hidden = true;
    accEl.textContent = '';
  }

  const eloEl = $(which + 'Elo');
  if (state.done && s && s.estimatedElo) {
    eloEl.hidden = false;
    eloEl.textContent = '~' + s.estimatedElo;
  } else {
    eloEl.hidden = true;
    eloEl.textContent = '';
  }

  const capEl = $(which + 'Captured');
  capEl.replaceChildren();
  const captured = color === 'w' ? mat.capturedByWhite : mat.capturedByBlack;
  const oppColor = color === 'w' ? 'b' : 'w';
  for (const p of captured) {
    const img = document.createElement('img');
    img.src = PIECES[oppColor + String(p).toUpperCase()];
    img.alt = '';
    capEl.append(img);
  }

  const matEl = $(which + 'Mat');
  const ahead = color === 'w' ? mat.diff > 0 : mat.diff < 0;
  matEl.textContent = ahead ? '+' + Math.abs(mat.diff) : '';
}

function renderOpening(game) {
  const open = state.opening;
  const o = open && Array.isArray(open.plyOpenings) ? open.plyOpenings[state.ply] || open : open;
  const ecoEl = $('openingEco');
  if (o && o.eco) {
    ecoEl.hidden = false;
    ecoEl.textContent = o.eco;
  } else {
    ecoEl.hidden = true;
    ecoEl.textContent = '';
  }
  $('openingName').textContent = o && o.name ? o.name : '';
  $('result').textContent = formatResult(game.result);
}

let boardKey = '';
function renderBoard() {
  const { game, ply, judged, flipped } = state;
  const summary = ensureSummary();
  const move = curMove();
  const j = !inVar() && ply > 0 ? judged[ply - 1] : null;
  const best = !inVar() ? currentBest() : null;
  const showingBest = state.showBest && best;
  const mark = j ? CLASS_INFO[j.cls].mark : '';
  const fen = showingBest ? game.positions[ply - 1] : curFen();
  const checkSquare = kingInCheckSquare(curFen());
  const masked = trainer.isMasking();
  const arrow = state.trainRevealArrow || (state.showBest && currentBest()) || null;

  const opts = showingBest
    ? {
        fen,
        flipped,
        arrow,
        locked: true,
        checkSquare,
        hintSquare: state.trainHint,
      }
    : {
        fen,
        flipped,
        lastMove: move,
        arrow,
        badge: move && mark ? { square: move.to, text: mark, cls: j.cls } : null,
        checkSquare,
        hintSquare: state.trainHint,
      };

  // 엔진 갱신 때마다 판을 새로 그리면 고른 기물과 애니메이션이 날아간다. 바뀐 게 있을 때만 그린다.
  const key = JSON.stringify([
    opts.fen,
    flipped,
    !!showingBest,
    opts.badge ? [opts.badge.square, opts.badge.text, opts.badge.cls] : null,
    move && move.lan,
    opts.checkSquare,
    opts.hintSquare,
    arrow ? [arrow.from, arrow.to] : null,
  ]);
  if (key !== boardKey || state.anim) {
    boardKey = key;
    board.render({ ...opts, animate: showingBest ? null : state.anim });
    state.anim = null;
  }

  const mat = materialState(fen);
  const topColor = flipped ? 'w' : 'b';
  const botColor = flipped ? 'b' : 'w';
  renderPlayerStrip('top', topColor, game, summary, mat);
  renderPlayerStrip('bot', botColor, game, summary, mat);
  renderOpening(game);

  const ev = masked ? null : curEval();
  const w = ev ? winPercent(ev) : 50;
  $('evalBar').classList.toggle('masked', masked);
  $('evalFill').style.height = w + '%';
  $('evalBar').style.transform = flipped ? 'rotate(180deg)' : '';
  const text = $('evalText');
  text.textContent = masked ? '?' : ev ? evalLabel(ev).replace(/^[+-]/, '') : '';
  text.classList.toggle('black-side', !masked && w < 50);
  text.style.transform = flipped ? 'rotate(180deg)' : '';

  syncThreat();

  const atStart = !inVar() && ply === 0;
  const atEnd = inVar() ? state.vIdx === state.variation.moves.length : ply === game.moves.length;
  const training = state.tab === 'train';
  for (const id of ['autoBtn', 'prevBadBtn', 'nextBadBtn']) $(id).disabled = training;
  $('firstBtn').disabled = $('prevBtn').disabled = training || atStart;
  $('nextBtn').disabled = training || atEnd;
  $('lastBtn').disabled = training || (!inVar() && ply === game.moves.length);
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
  const top = recommendationLines()[0];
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
let lastDetailNavKey = '';

function detailHead(move, j, ev) {
  const head = el('div', 'head');
  head.append(el('span', 'mv', moveLabel(move)));
  if (j) head.append(el('span', 'tag ' + j.cls, CLASS_INFO[j.cls]?.label || j.cls));
  head.append(evalChip(ev));
  return head;
}

function fillDetailMeta(meta, coach, ply) {
  meta.replaceChildren();
  if (Array.isArray(coach.motifs) && coach.motifs.length) {
    const row = el('div', 'motif-row');
    for (const m of coach.motifs) row.append(el('span', 'motif', m));
    meta.append(row);
  }
  if (coach.bestAlt || coach.refutation) {
    const row = el('div', 'best-line');
    if (coach.bestAlt) {
      const btn = el('button', 'best-move', `최선은 ${coach.bestAlt.san}`);
      btn.type = 'button';
      btn.title = '이 수를 대신 둬 보기';
      btn.addEventListener('click', () => playPvFrom(ply - 1, coach.bestAlt.pv));
      row.append(btn);
    }
    if (coach.refutation) {
      const btn = el('button', 'refute-move', `응징 보기: ${coach.refutation.san}`);
      btn.type = 'button';
      btn.title = '응징 수순 보기';
      btn.addEventListener('click', () => playPvFrom(ply, coach.refutation.pv));
      row.append(btn);
    }
    meta.append(row);
  }
  return meta;
}

function detailBubble(coach, persona, animate) {
  const bubble = el('div', 'coach-bubble' + (animate ? ' anim-bubble' : ''));
  if (animate) bubble.addEventListener('animationend', () => bubble.classList.remove('anim-bubble'), { once: true });
  const nameRow = el('div', 'coach-name-row');
  const name = el('span', 'coach-name', persona === 'chesuni-spicy' ? '체순이 · 매운맛' : '체순이');
  name.title = PERSONA_META[persona]?.label || persona;
  nameRow.append(name);
  bubble.append(nameRow);

  const pCoach = el('p', 'coach');
  pCoach.append(el('strong', '', coach.headline || ''));
  bubble.append(pCoach);
  if (coach.explanation) bubble.append(el('p', 'explain', coach.explanation));
  return bubble;
}

function updateDetailBubble(bubble, coach, persona) {
  const name = bubble.querySelector('.coach-name');
  if (name) {
    name.textContent = persona === 'chesuni-spicy' ? '체순이 · 매운맛' : '체순이';
    name.title = PERSONA_META[persona]?.label || persona;
  }
  const pCoach = bubble.querySelector('.coach');
  if (pCoach) {
    let strong = pCoach.querySelector('strong');
    if (!strong) {
      strong = el('strong');
      pCoach.replaceChildren(strong);
    }
    strong.textContent = coach.headline || '';
  }
  let explain = bubble.querySelector('.explain');
  if (coach.explanation) {
    if (!explain) {
      explain = el('p', 'explain');
      bubble.append(explain);
    }
    explain.textContent = coach.explanation;
  } else if (explain) {
    explain.remove();
  }
}

function renderDetail() {
  const { game, ply, judged, evals } = state;
  const box = $('detail');
  const navKey = `${state.runId}|${ply}|${persona}`;
  const navigated = navKey !== lastDetailNavKey;

  if (inVar()) {
    lastDetailNavKey = '';
    const next = nextBest();
    const key = JSON.stringify([
      'var', state.runId, state.vIdx, ply, state.variation.moves.length, curFen(),
      evalLabel(curEval()), next && next.san, next && next.pv, isTerminal(curFen()),
    ]);
    if (key === detailKey) return;
    detailKey = key;
    box.replaceChildren();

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
      if (next) {
        btn.addEventListener('click', () => {
          const fresh = nextBest();
          if (fresh) fresh.play();
        });
      }
      row.append(btn);
    }
    box.append(row, el('p', 'dim', '버튼을 계속 누르면 최선 수순이 이어집니다. 판에서 직접 둬도 됩니다.'));
    return;
  }

  if (ply === 0) {
    lastDetailNavKey = '';
    const key = JSON.stringify(['start', state.runId]);
    if (key === detailKey) return;
    detailKey = key;
    box.replaceChildren();
    box.append(el('div', 'mv', '시작 포지션'), el('p', 'dim', '▶ 또는 → 키로 수를 넘기거나, 판에서 기물을 직접 옮겨 보세요.'));
    return;
  }

  const move = game.moves[ply - 1];
  const j = judged[ply - 1];
  const coach = coachForCurrent();
  const key = JSON.stringify([
    'main', state.runId, ply, move && move.san,
    persona,
    j && [j.cls, j.drop, j.isBest],
    evalLabel(evals[ply]),
    coach && coach.headline,
    coach && coach.explanation,
    coach && coach.motifs,
    coach && coach.mood,
    coach && coach.sprite,
    coach && coach.bestAlt && [coach.bestAlt.san, coach.bestAlt.pv],
    coach && coach.refutation && [coach.refutation.san, coach.refutation.pv],
  ]);
  if (key === detailKey) return;
  detailKey = key;

  if (!j || !coach) {
    lastDetailNavKey = '';
    box.replaceChildren(detailHead(move, j, evals[ply]));
    box.append(el('p', 'dim', '이 수는 아직 분석 중입니다.'));
    return;
  }

  if (!isChesuni(persona)) {
    lastDetailNavKey = '';
    detailAvatar.reset();
    box.replaceChildren(detailHead(move, j, evals[ply]));
    const pCoach = el('p', 'coach');
    pCoach.append(el('strong', '', coach.headline || ''));
    box.append(pCoach);

    if (coach.explanation) box.append(el('p', 'explain', coach.explanation));
    box.append(fillDetailMeta(el('div', 'detail-meta'), coach, ply));
    return;
  }

  const mood = coach.mood || 'smug';
  const head = box.querySelector('.head');
  const wrap = box.querySelector('.coach-wrap');
  const bubble = wrap && wrap.querySelector('.coach-bubble');
  const meta = box.querySelector('.detail-meta');

  // 같은 수에서 엔진 평가·깊이만 갱신되는 경우: DOM(특히 아바타)을 붙였다 떼지 않고 제자리 갱신.
  if (!navigated && head && wrap && bubble && meta && wrap.contains(detailAvatar.el)) {
    head.replaceChildren(...detailHead(move, j, evals[ply]).childNodes);
    detailAvatar.update(mood, { sprite: coach.sprite || mood, navKey });
    updateDetailBubble(bubble, coach, persona);
    fillDetailMeta(meta, coach, ply);
    return;
  }

  lastDetailNavKey = navKey;
  detailAvatar.update(mood, { sprite: coach.sprite || mood, navKey });

  const nextHead = detailHead(move, j, evals[ply]);
  const nextMeta = fillDetailMeta(el('div', 'detail-meta'), coach, ply);
  const nextBubble = detailBubble(coach, persona, navigated);

  // 이전 수의 코치 아바타가 이미 같은 .coach-wrap 안에 있으면 래퍼를 통째로 다시 만들지 않는다.
  if (wrap && wrap.parentNode === box && wrap.contains(detailAvatar.el)) {
    for (const child of [...wrap.children]) {
      if (child !== detailAvatar.el) child.remove();
    }
    wrap.append(nextBubble);
    for (const child of [...box.children]) {
      if (child !== wrap) child.remove();
    }
    box.insertBefore(nextHead, wrap);
    box.append(nextMeta);
    return;
  }

  const nextWrap = el('div', 'coach-wrap');
  nextWrap.append(detailAvatar.el, nextBubble);
  box.replaceChildren(nextHead, nextWrap, nextMeta);
}

// 엔진 추천: 지금 포지션에서 가장 좋은 수순 몇 줄. 누르면 그 수순이 기보로 이어진다.
let linesKey = '';
function renderLines() {
  const box = $('lines');
  const fen = curFen();
  const lines = recommendationLines();
  const depth = lines.length ? Math.max(...lines.map((l) => l.depth)) : 0;
  const key = JSON.stringify([
    fen, atTerminalEnd(), liveLines, live.error,
    lines.map((l) => [l.depth, l.cp, l.mate, l.pv.slice(0, 12).join(' ')]),
  ]);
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

  if (atTerminalEnd() && state.game.terminal.cp === 0) {
    box.append(el('div', 'empty', '무승부로 끝난 포지션입니다.'));
    return;
  }
  if (live.error) {
    box.append(el('div', 'empty', '엔진 오류: ' + live.error));
    if (!lines.length) return;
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
  for (; shown < liveLines; shown++) {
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
      stopAuto();
      state.ply = v.base;
      state.vIdx = k + 1;
      state.showBest = false;
      render();
    });
    list.append(btn);
  });
  box.append(list);
}

function renderGraph() {
  renderEvalGraph($('graph'), { ...state, phases: state.phases });
}

let summaryRenderedGame = null;
let summaryRenderedJudged = null;

function jumpToClass(side, cls) {
  if (!state.game) return;
  const { moves } = state.game;
  const { judged } = state;
  const n = moves.length;
  if (!n) return;
  let target = null;
  for (let k = 1; k <= n; k++) {
    const i = (state.ply + k - 1) % n;
    const j = judged[i];
    const m = moves[i];
    if (j && j.cls === cls && m.color === side) {
      target = i + 1;
      break;
    }
  }
  if (target === null) return;
  stopAuto();
  setTab('review');
  goTo(target);
}

function renderSummary() {
  if (!state.game) return;
  const summary = ensureSummary();
  if (summaryRenderedGame === state.game && summaryRenderedJudged === state.judged) return;
  summaryRenderedGame = state.game;
  summaryRenderedJudged = state.judged;
  renderSummaryTab(
    {
      hero: $('summaryHero'),
      phaseCard: $('phaseCard'),
      summaryBody: $('summaryBody'),
      momentsList: $('momentsList'),
    },
    { ...state, summary, phases: state.phases },
    {
      onJumpPly: (ply) => {
        stopAuto();
        setTab('review');
        goTo(ply);
      },
      onJumpClass: (side, cls) => jumpToClass(side, cls),
    },
  );
}

let plyButtons = [];
let lastScrolledPly = -1;

function buildMoveList() {
  const box = $('moves');
  box.replaceChildren();
  plyButtons = [];
  lastScrolledPly = -1;
  const { moves } = state.game;
  moves.forEach((move, i) => {
    if (move.color === 'w' || i === 0) {
      box.append(el('span', 'num', move.number + '.'));
      if (move.color === 'b') box.append(el('span'));
    }
    const btn = el('button', 'ply');
    btn.append(el('span', '', move.san), el('span', 'm'));
    btn.addEventListener('click', () => {
      stopAuto();
      goTo(i + 1);
    });
    box.append(btn);
    plyButtons.push(btn);
  });
}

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
function afterStep(move, { reverse = false, animate = true, cls = null } = {}) {
  state.showBest = false;
  state.anim = animate ? animFor(move, reverse) : null;
  render();
  setTimeout(() => playMoveSound(move, cls, reverse), animate ? 110 : 0);
}

// 본 기보의 ply 번째 포지션으로 간다(변화수에서 빠져나온다).
function goTo(ply) {
  if (!state.game) return;
  const target = Math.max(0, Math.min(state.game.moves.length, ply));
  const from = state.ply;
  const wasVar = inVar();
  state.vIdx = 0;
  state.ply = target;
  if (!wasVar && target === from + 1) {
    const cls = state.judged[target - 1]?.cls || null;
    return afterStep(state.game.moves[target - 1], { cls });
  }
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
function userMove(from, to, dragged, promotion) {
  if (!state.game || (state.tab === 'train' && !trainer.isMasking())) return;
  stopAuto();
  const made = tryMove(curFen(), from, to, promotion);
  if (!made) return;
  const opts = { animate: !dragged };

  const handled = trainer.handleMove(made);
  if (handled) {
    // 훈련 정답이면 찾은 수를 판에 잠시 보여 준다(변화수 탭을 벗어나면 지운다).
    if (!trainer.isMasking() && !inVar()) {
      state.variation = { base: state.ply, moves: [made.move], fens: [made.fen], temp: true };
      state.vIdx = 1;
      state.anim = animFor(made.move, false);
      state.showBest = false;
      render();
    }
    return;
  }

  if (!inVar()) {
    const next = state.game.moves[state.ply];
    if (next && next.lan === made.move.lan) {
      state.ply++;
      const cls = state.judged[state.ply - 1]?.cls || null;
      return afterStep(next, { ...opts, cls });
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
  stopAuto();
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

function playPvFrom(basePly, pv) {
  if (!state.game || !Array.isArray(pv) || !pv.length) return;
  stopAuto();
  state.ply = Math.max(0, Math.min(state.game.moves.length, basePly));
  state.vIdx = 0;
  state.variation = null;
  state.showBest = false;
  state.anim = null;
  playLine(pv);
}

board.setHandlers({
  targetsOf: (square) => (state.game && !state.showBest && (state.tab !== 'train' || trainer.isMasking()) ? legalTargets(curFen(), square) : []),
  needsPromotion: (from, to) => (state.game ? needsPromotion(curFen(), from, to) : false),
  onMove: userMove,
});

function jumpBad(dir) {
  if (!state.game) return;
  for (let i = state.ply - 1 + dir; i >= 0 && i < state.game.moves.length; i += dir) {
    const j = state.judged[i];
    if (j && BAD_CLASSES.has(j.cls)) return goTo(i + 1);
  }
}

// ---------- 자동 재생 ----------

let autoTimer = 0;

function isAtEnd() {
  if (!state.game) return true;
  if (inVar()) return state.vIdx >= state.variation.moves.length;
  return state.ply >= state.game.moves.length;
}

function stopAuto() {
  if (autoTimer) {
    clearInterval(autoTimer);
    autoTimer = 0;
  }
  state.auto = false;
  const btn = $('autoBtn');
  if (btn) {
    btn.classList.remove('active');
    btn.setAttribute('aria-pressed', 'false');
  }
}

function startAuto() {
  if (!state.game || state.tab !== 'review' || state.auto) return;
  if (isAtEnd()) {
    if (inVar()) return;
    goTo(0);
  }
  state.auto = true;
  const btn = $('autoBtn');
  btn.classList.add('active');
  btn.setAttribute('aria-pressed', 'true');
  autoTimer = setInterval(() => {
    if (!state.auto || !state.game || state.tab !== 'review') {
      stopAuto();
      return;
    }
    if (isAtEnd()) {
      stopAuto();
      return;
    }
    step(1);
    if (isAtEnd()) stopAuto();
  }, 900);
}

function toggleAuto() {
  if (state.auto) stopAuto();
  else startAuto();
}

// ---------- 내보내기 ----------

async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 아래 대체 방법을 쓴다
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function downloadText(filename, text) {
  const blob = new Blob([text], { type: 'application/x-chess-pgn;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeFilenamePart(s, fallback) {
  const cleaned = String(s || '')
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '')
    .replace(/\s+/g, '_');
  return cleaned || fallback;
}

// ---------- 설정 창·도움말 ----------

function closeSettings() {
  $('settingsPopover').hidden = true;
  $('settingsBtn').setAttribute('aria-expanded', 'false');
}

function toggleSettings() {
  const open = $('settingsPopover').hidden;
  $('settingsPopover').hidden = !open;
  $('settingsBtn').setAttribute('aria-expanded', String(open));
}

let helpPrevFocus = null;
function setHelpOpen(open) {
  const modal = $('helpModal');
  if (open) {
    if (!modal.hidden) return;
    helpPrevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    modal.hidden = false;
    $('closeHelpBtn')?.focus();
    return;
  }
  if (modal.hidden) return;
  modal.hidden = true;
  const prev = helpPrevFocus;
  helpPrevFocus = null;
  if (prev && prev.isConnected && typeof prev.focus === 'function') prev.focus();
}

function toggleHelp() {
  setHelpOpen($('helpModal').hidden);
}

// ---------- 키보드 ----------

// 처리했으면 true. 패널에 포커스가 없을 때는 chess.com 페이지가 누른 키를 넘겨준다.
function handleKey(key) {
  if (!$('helpModal').hidden) return true;
  if (key === '?') {
    toggleHelp();
    return true;
  }
  if (!state.game || $('review').hidden) return false;
  if (state.tab === 'train' && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'b', 'B'].includes(key)) return true;
  if (key === 'ArrowLeft') {
    stopAuto();
    step(-1);
  } else if (key === 'ArrowRight') {
    stopAuto();
    step(1);
  } else if (key === 'ArrowUp' || key === 'Home') {
    stopAuto();
    goTo(0);
  } else if (key === 'ArrowDown' || key === 'End') {
    stopAuto();
    goTo(state.game.moves.length);
  } else if (key === ' ') {
    toggleAuto();
  } else if (key === 'f' || key === 'F') {
    flipBoard();
  } else if (key === 'a' || key === 'A') {
    toggleArrows();
  } else if (key === 't' || key === 'T') {
    toggleThreat();
  } else if (key === 'b' || key === 'B') {
    stopAuto();
    jumpBad(1);
  } else {
    return false;
  }
  return true;
}

// ---------- 링크로 기보 받기 ----------

const USER_KEY = 'chess-review-chesscom-user';
const FETCH_SITE_KEY = 'chess-review-fetch-site';
const FETCH_USER_KEY = 'chess-review-fetch-user';

try {
  $('ccUser').value = localStorage.getItem(USER_KEY) || '';
} catch {
  // 무시
}

const savedFetchSite = readStore(FETCH_SITE_KEY, 'chesscom');
if (savedFetchSite === 'chesscom' || savedFetchSite === 'lichess') $('fetchSite').value = savedFetchSite;
$('fetchUser').value = readStore(FETCH_USER_KEY, '');

function beginLoad() {
  cancelLoads();
  activeLoad = new AbortController();
  return activeLoad.signal;
}

async function loadInput() {
  const text = $('pgn').value;
  const link = parseGameLink(text);
  if (!link) return startReview({ pgn: text });

  const signal = beginLoad();
  const user = $('ccUser').value.trim();
  if (link.site !== 'chesscom') $('userRow').hidden = true;
  $('analyzeBtn').disabled = true;
  $('loadError').hidden = true;
  $('loadStatus').hidden = false;
  $('loadStatus').textContent = '기보를 가져오는 중…';
  try {
    const input = await fetchGame(link, user, signal);
    if (signal.aborted) return;
    if (user && link.site === 'chesscom') writeStore(USER_KEY, user);
    $('userRow').hidden = true;
    startReview(input); // 분석이 끝날 때까지 기다리지 않는다
  } catch (err) {
    if (signal.aborted) return;
    if (err instanceof LinkError && err.needUser) {
      $('userRow').hidden = false;
      $('ccUser').focus();
    }
    $('loadError').hidden = false;
    $('loadError').textContent = err.message || String(err);
  } finally {
    if (!signal.aborted) {
      $('analyzeBtn').disabled = false;
      $('loadStatus').hidden = true;
    }
  }
}

function setLoadTab(tab) {
  cancelLoads();
  const isUser = tab === 'user';
  $('loadTabPgn').classList.toggle('active', !isUser);
  $('loadTabUser').classList.toggle('active', isUser);
  $('loadTabPgn').setAttribute('aria-selected', String(!isUser));
  $('loadTabUser').setAttribute('aria-selected', String(isUser));
  $('loadPanePgn').hidden = isUser;
  $('loadPaneUser').hidden = !isUser;
  $('loadError').hidden = true;
}

function renderFetchedGames(games) {
  const box = $('fetchedGames');
  box.replaceChildren();
  for (const g of games) {
    const btn = el('button');
    btn.type = 'button';
    const white = `${g.white || '백'}${g.whiteRating ? ` (${g.whiteRating})` : ''}`;
    const black = `${g.black || '흑'}${g.blackRating ? ` (${g.blackRating})` : ''}`;
    btn.append(el('span', 'game-main', `${white} vs ${black}`));
    if (g.timeClass) btn.append(el('span', 'game-meta', g.timeClass));
    btn.append(el('span', 'result', formatResult(g.result)));
    const when = formatWhen(g.endTime);
    if (when) btn.append(el('span', 'game-meta', when));
    btn.title = [g.opening, g.white, 'vs', g.black].filter(Boolean).join(' ');
    btn.addEventListener('click', () => {
      startReview({
        pgn: g.pgn,
        sourceId: g.url || g.id,
        white: g.white,
        black: g.black,
        result: g.result,
        flipped: g.userSide === 'b',
      });
    });
    box.append(btn);
  }
}

async function fetchUserGames() {
  const site = $('fetchSite').value;
  const user = $('fetchUser').value.trim();
  writeStore(FETCH_SITE_KEY, site);
  writeStore(FETCH_USER_KEY, user);
  const signal = beginLoad();
  const status = $('loadStatus');
  const list = $('fetchedGames');
  $('loadError').hidden = true;
  list.replaceChildren();
  status.hidden = false;
  status.textContent = '최근 대국을 불러오는 중…';
  $('fetchGamesBtn').disabled = true;
  try {
    const games = await fetchRecentGames(site, user, 10, signal);
    if (signal.aborted) return;
    if (games.length) {
      renderFetchedGames(games);
      status.hidden = true;
    } else {
      status.hidden = false;
      status.textContent = '최근 끝난 대국이 없습니다.';
    }
  } catch (err) {
    if (signal.aborted) return;
    status.hidden = true;
    $('loadError').hidden = false;
    $('loadError').textContent = err.message || String(err);
  } finally {
    if (!signal.aborted) $('fetchGamesBtn').disabled = false;
  }
}

// ---------- 이벤트 연결 ----------

$('settingsBtn').addEventListener('click', toggleSettings);
document.addEventListener('click', (e) => {
  const pop = $('settingsPopover');
  if (pop.hidden) return;
  if (pop.contains(e.target) || $('settingsBtn').contains(e.target)) return;
  closeSettings();
});
document.querySelectorAll('.theme-swatch').forEach((btn) => {
  btn.addEventListener('click', () => setTheme(btn.dataset.theme));
});
document.querySelectorAll('#personaGroup .seg-opt').forEach((btn) => {
  btn.addEventListener('click', () => setPersona(btn.dataset.persona));
});
document.querySelectorAll('#layoutGroup .seg-opt').forEach((btn) => {
  btn.addEventListener('click', () => setLayout(btn.dataset.layout));
});
document.querySelectorAll('#depthGroup .seg-opt').forEach((btn) => {
  btn.addEventListener('click', () => setDepth(btn.dataset.depth));
});
document.querySelectorAll('#linesGroup .seg-opt').forEach((btn) => {
  btn.addEventListener('click', () => setLines(Number(btn.dataset.lines)));
});
$('soundBtn').addEventListener('click', () => {
  soundOn = !soundOn;
  writeStore(SOUND_KEY, soundOn ? 'on' : 'off');
  renderSoundBtn();
  if (soundOn) {
    snd?.unlock();
    playSoundKind('move', false);
  }
});
$('reanalyzeBtn').addEventListener('click', () => {
  closeSettings();
  const game = state.game;
  if (!game) {
    showToast('다시 분석할 게임이 없습니다.');
    return;
  }
  const input = {
    fen: game.positions[0],
    uci: game.moves.map((m) => m.lan),
    white: game.white,
    black: game.black,
    result: game.result,
    flipped: state.flipped,
    sourceId: game.sourceId,
    force: true,
  };
  showToast('현재 게임을 다시 분석합니다.');
  startReview(input);
});

$('helpBtn').addEventListener('click', toggleHelp);
$('closeHelpBtn').addEventListener('click', () => setHelpOpen(false));
$('helpModal').addEventListener('click', (e) => {
  if (e.target === $('helpModal')) setHelpOpen(false);
});

$('loadTabPgn').addEventListener('click', () => setLoadTab('pgn'));
$('loadTabUser').addEventListener('click', () => setLoadTab('user'));
$('analyzeBtn').addEventListener('click', loadInput);
$('ccUser').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') loadInput();
});
$('sampleBtn').addEventListener('click', () => {
  $('pgn').value = SAMPLE_PGN;
  $('pgn').focus();
});
$('sampleTacticBtn').addEventListener('click', () => {
  $('pgn').value = SAMPLE_TACTIC_PGN;
  $('pgn').focus();
});
$('fetchSite').addEventListener('change', () => writeStore(FETCH_SITE_KEY, $('fetchSite').value));
$('fetchUser').addEventListener('input', () => writeStore(FETCH_USER_KEY, $('fetchUser').value));
$('fetchGamesBtn').addEventListener('click', fetchUserGames);
$('fetchUser').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') fetchUserGames();
});
$('clearHistoryBtn').addEventListener('click', () => {
  try {
    clearGames(localStorage);
    historyEnabled = false;
  } catch {
    showToast('기록을 지우지 못했습니다. 저장소 권한을 확인해 주세요.');
    return;
  }
  renderRecentGames();
  showToast('최근 복기 기록을 지웠습니다.');
});

$('newGameBtn').addEventListener('click', openLoaderOver);
// 닫기: 복기 위에 입력 화면이 떠 있으면 보던 기보로 돌아가고, 아니면 패널을 닫는다.
$('closeBtn').addEventListener('click', () => (overGame ? backToReview() : toHost({ type: 'close' })));

$('firstBtn').addEventListener('click', () => {
  stopAuto();
  if (state.game) goTo(0);
});
$('prevBtn').addEventListener('click', () => {
  stopAuto();
  step(-1);
});
$('autoBtn').addEventListener('click', toggleAuto);
$('nextBtn').addEventListener('click', () => {
  stopAuto();
  step(1);
});
$('lastBtn').addEventListener('click', () => {
  stopAuto();
  if (state.game) goTo(state.game.moves.length);
});
$('flipBtn').addEventListener('click', flipBoard);
$('threatBtn').addEventListener('click', toggleThreat);
$('prevBadBtn').addEventListener('click', () => {
  stopAuto();
  jumpBad(-1);
});
$('nextBadBtn').addEventListener('click', () => {
  stopAuto();
  jumpBad(1);
});

$('tabReviewBtn').addEventListener('click', () => setTab('review'));
$('tabSummaryBtn').addEventListener('click', () => setTab('summary'));
$('tabTrainBtn').addEventListener('click', () => setTab('train'));

$('copyPgnBtn').addEventListener('click', async () => {
  if (!state.game) return;
  const pgn = exportAnnotatedPgn(state.game, state.evals, state.judged, state.opening);
  const ok = await copyText(pgn);
  showToast(ok ? '주석 PGN을 복사했습니다.' : '복사하지 못했습니다.');
});
$('dlPgnBtn').addEventListener('click', () => {
  if (!state.game) return;
  const pgn = exportAnnotatedPgn(state.game, state.evals, state.judged, state.opening);
  const name = `${safeFilenamePart(state.game.white, 'white')}_vs_${safeFilenamePart(state.game.black, 'black')}.pgn`;
  downloadText(name, pgn);
  showToast('PGN 파일을 저장했습니다.');
});
$('copyFenBtn').addEventListener('click', async () => {
  if (!state.game) return;
  const ok = await copyText(curFen());
  showToast(ok ? '현재 FEN을 복사했습니다.' : '복사하지 못했습니다.');
});
$('openLichessBtn').addEventListener('click', () => {
  if (!state.game) return;
  const fen = curFen().replace(/ /g, '_');
  window.open(`https://lichess.org/analysis/standard/${fen}`, '_blank', 'noopener');
  showToast('Lichess 분석을 새 창에서 엽니다.');
});

bindEvalGraph($('graph'), $('graphTip'), () => state, (p) => {
  stopAuto();
  goTo(p);
});

document.addEventListener('keydown', (e) => {
  if (e.defaultPrevented) return;
  if (!$('helpModal').hidden) {
    if (e.key === 'Escape') {
      e.preventDefault();
      setHelpOpen(false);
    }
    return;
  }
  if (e.key === 'Escape') {
    if (!$('settingsPopover').hidden) {
      e.preventDefault();
      closeSettings();
      return;
    }
    if (overGame) {
      e.preventDefault();
      backToReview();
      return;
    }
  }
  const target = e.target;
  if (
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  ) {
    return;
  }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.key === ' ') {
    const active = document.activeElement;
    if (active instanceof Element && active.matches('button, [role="button"], a, summary')) return;
  }
  if (handleKey(e.key)) e.preventDefault();
});

// 초기 설정 반영
paintTheme();
paintLayout();
paintDepth();
paintLines();
paintPersona();
renderSoundBtn();
renderThreatBtn();
stopAuto();
applyTab('review');
setLoadTab('pgn');
renderRecentGames();

// ---------- 어디서 열렸는지에 따라 기보 받기 ----------

if (embedded) {
  // chess.com 페이지 옆에 붙은 패널: 부모(content script)가 기보를 보내 준다.
  document.body.classList.add('embed');
  $('closeBtn').hidden = false;
  $('sizeBtn').hidden = false;
  $('panelSizeRow').hidden = false;
  let gotGame = false;
  let hostFailed = false; // 페이지가 준 기보를 읽지 못했다
  const PANEL_SIZE_ORDER = ['narrow', 'medium', 'wide', 'full'];
  const PANEL_SIZE_LABELS = { narrow: '좁게', medium: '보통', wide: '넓게', full: '전체' };
  let panelSize = { preset: 'narrow', width: null };
  const parsePanelSize = (value) => {
    if (!value || typeof value !== 'object') return null;
    if (PANEL_SIZE_ORDER.includes(value.preset)) return { preset: value.preset, width: null };
    if (value.preset === 'custom' && typeof value.width === 'number' && Number.isFinite(value.width)) {
      return { preset: 'custom', width: Math.round(value.width) };
    }
    return null;
  };
  const renderSize = () => {
    const preset = panelSize.preset;
    const width = Number.isFinite(Number(panelSize.width)) ? Math.round(Number(panelSize.width)) : 0;
    $('sizeBtn').textContent = preset === 'custom'
      ? `크기: ${width}px`
      : `크기: ${PANEL_SIZE_LABELS[preset] || PANEL_SIZE_LABELS.narrow}`;
    document.querySelectorAll('#panelSizeGroup .seg-opt').forEach((btn) => {
      btn.classList.toggle('active', preset === btn.dataset.panelSize);
    });
    $('panelSizeHint').textContent = preset === 'custom'
      ? `직접 조절 (${width}px)`
      : '테두리 드래그 가능';
  };
  renderSize();
  window.addEventListener('message', (e) => {
    if (e.source !== window.parent || !HOST_ORIGINS.includes(e.origin)) return;
    const msg = e.data;
    if (!msg || msg.source !== 'chess-review-host') return;
    hostOrigin = e.origin;
    if (msg.type === 'key') {
      handleKey(msg.key);
      return;
    }
    if (msg.type === 'panel-size') {
      const next = parsePanelSize(msg.panelSize);
      if (next) {
        panelSize = next;
        renderSize();
      }
      return;
    }
    // 화면에서 읽은 수로는 기보를 못 만들었는데 사이트 기록이 뒤늦게 온 경우: 그 기록으로 다시 시작한다.
    // (그 사이 직접 붙여넣어 복기를 시작했다면 건드리지 않는다.)
    const retry = hostFailed && msg.type === 'game' && Array.isArray(msg.game.uci) && $('review').hidden;
    if (gotGame && !retry) return;
    if (msg.type === 'game' || msg.type === 'manual') {
      gotGame = true;
      hostFailed = false;
      panelSize = parsePanelSize(msg.panelSize) || { preset: msg.wide ? 'wide' : 'narrow', width: null };
      renderSize();
      if (msg.type === 'game') {
        startReview(msg.game).then((ok) => {
          hostFailed = ok === false;
        });
      } else showLoader();
    }
  });
  $('sizeBtn').addEventListener('click', () => {
    let preset;
    if (panelSize.preset === 'custom') {
      const width = Number(panelSize.width) || 0;
      preset = width < 530 ? 'medium' : width < 810 ? 'wide' : width < 1120 ? 'full' : 'narrow';
    } else {
      const i = PANEL_SIZE_ORDER.indexOf(panelSize.preset);
      preset = PANEL_SIZE_ORDER[(i + 1) % PANEL_SIZE_ORDER.length];
    }
    panelSize = { preset, width: null };
    renderSize();
    toHost({ type: 'resize', preset, wide: preset === 'wide' || preset === 'full' });
  });
  document.querySelectorAll('#panelSizeGroup .seg-opt').forEach((btn) => {
    btn.addEventListener('click', () => {
      const preset = btn.dataset.panelSize;
      if (!PANEL_SIZE_ORDER.includes(preset)) return;
      panelSize = { preset, width: null };
      renderSize();
      toHost({ type: 'resize', preset, wide: preset === 'wide' || preset === 'full' });
    });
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
