import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { explainMove } from '../extension/panel/coach.js';
import {
  canReuseAnalysis, buildGame, exportAnnotatedPgn, runAnalysis, normalizeEval,
  collectLines, preferEvaluation, judge, summarize, searchPosition,
} from '../extension/panel/analysis.js';
import { fetchGame, parseGameLink } from '../extension/panel/remote.js';
import { Engine } from '../extension/panel/engine.js';

const repetition = '1. Nf3 Nf6 2. Ng1 Ng8 3. Nf3 Nf6 4. Ng1 Ng8';

test('미완료 PGN 거절과 체크메이트 인식', () => {
  for (const pgn of ['1. e4 e5 *', '[Result "*"]\n\n1. e4', '1. e4 e5']) {
    assert.throws(() => buildGame({ pgn }), /기보/);
  }
  assert.equal(buildGame({ pgn: '1. f3 e5 2. g4 Qh4#' }).terminal.mated, 'w');
});

test('시작 위치를 PGN과 최근 기록에서 복원', () => {
  const game = buildGame({ pgn: '[SetUp "1"]\n[FEN "7k/P7/8/8/8/8/8/7K w - - 0 34"]\n\n34. a8=Q+ 1-0' });
  const pgn = exportAnnotatedPgn(game);
  assert.match(pgn, /SetUp "1"/);
  assert.deepEqual(buildGame({ pgn }).positions, game.positions);
  assert.deepEqual(buildGame({ fen: game.positions[0], uci: ['a7a8q'] }).positions, game.positions);
});

test('반복 이력 전달 및 확정된 무승부만 0점 처리', async () => {
  const game = buildGame({ pgn: repetition + ' 1/2-1/2' });
  assert.equal(game.terminal.cp, 0);
  assert.equal(buildGame({ pgn: repetition + ' 1-0' }).terminal, null);
  const seen = [];
  await runAnalysis(game, { evaluate(fen, { moves }) {
    seen.push(moves);
    return { cp: 0, mate: null, depth: 12, pv: [] };
  } });
  assert.deepEqual(seen[2], ['g1f3', 'g8f6']);
  assert.equal(seen.length, 8);
});

test('50수 규칙과 기물 부족', () => {
  for (const [fen, move] of [['7k/8/8/8/8/8/R7/7K w - - 99 51', 'Ra3'],
    ['7k/8/8/8/8/8/6r1/7K w - - 0 51', 'Kxg2']]) {
    assert.equal(buildGame({ pgn: `[SetUp "1"]\n[FEN "${fen}"]\n\n51. ${move} 1/2-1/2` }).terminal.cp, 0);
  }
});

test('월별 기록 조회는 첫 요청 제한에서 중단', async t => {
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async url => {
    calls++;
    if (url.includes('/callback/')) return new Response('', { status: 404 });
    if (url.endsWith('archives')) return Response.json({ archives: ['old', 'new'] });
    return new Response('', { status: 429 });
  });
  await assert.rejects(fetchGame(parseGameLink('chess.com/game/live/123'), 'user'), /요청이 너무/);
  assert.equal(calls, 3);
});

test('엔진 점수 누락, 취소, 시간 초과 처리', async t => {
  const engine = Object.create(Engine.prototype);
  engine._multiPv = 1;
  engine.worker = { postMessage() {}, terminate() {} };
  const limits = { depth: 10, movetime: 1000 };
  const noScore = engine.evaluate('fen', limits);
  engine._on('bestmove e2e4');
  await assert.rejects(noScore, /점수/);
  const cancelled = engine.stream('fen', limits, () => {});
  engine.terminate();
  await assert.rejects(cancelled, /취소/);
  const other = Object.assign(Object.create(Engine.prototype), { worker: engine.worker, _multiPv: 1 });
  let expire;
  t.mock.method(globalThis, 'setTimeout', fn => { expire = fn; });
  const pending = other.evaluate('fen', limits);
  expire();
  await assert.rejects(pending, /응답/);
});

test('서버가 진행 중이라고 답한 빈 대국 화면에서 패널 생성 차단', async () => {
  let toggle, attempts = 0;
  const env = {
    location: { pathname: '/game/live/123' },
    window: { addEventListener() {} },
    document: { querySelectorAll: () => [], createElement() { attempts++; } },
    chrome: { runtime: { onMessage: { addListener(fn) { toggle = fn; } } } },
    MutationObserver: class { observe() {} },
    fetch: async () => Response.json({ game: { isFinished: false, moveList: 'mC' } }),
    setTimeout() {},
  };
  vm.runInNewContext(readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8'), env);
  toggle({ type: 'toggle-panel' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(attempts, 0);
});

test('분석 모드, 대국 결과, 점수가 유효한 경우에만 저장된 평가 재사용', () => {
  const game = buildGame({ pgn: repetition + ' 1/2-1/2' });
  const saved = { v: 4, preset: 'fast', meta: { result: game.result }, evals: game.positions.map(() => ({ cp: 0 })) };
  assert.equal(canReuseAnalysis(saved, game, 'deep'), false);
  saved.preset = 'deep';
  assert.equal(canReuseAnalysis(saved, game, 'fast'), true);
  assert.equal(canReuseAnalysis(saved, { ...game, result: '1-0' }, 'fast'), false);
  saved.evals[0] = { cp: null, mate: null };
  assert.equal(canReuseAnalysis(saved, game, 'fast'), false);
});

const mateGame = () => buildGame({ pgn: '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0' });
const score = (move, depth, cp = 0) => normalizeEval({ pv: [move], depth, cp, mate: null });

test('저장된 최선 수와 평가 수순이 다르면 해설과 훈련 모두 평가 수순을 사용', () => {
  const ev = normalizeEval({ bestmove: 'd8e7', pv: ['g7g6', 'h5f3'], depth: 18 });
  assert.equal(ev.bestmove, 'g7g6');
  assert.equal(ev.bestmove, ev.pv[0]);
  assert.deepEqual(normalizeEval({ bestmove: 'g7g6' }).pv, ['g7g6']);
  assert.deepEqual(normalizeEval(mateGame().terminal).pv, []);
});

test('후보 한 세트를 같은 깊이에서만 갱신하고 흑의 평가를 백 기준으로 변환', () => {
  const frames = [];
  const receive = collectLines(mateGame().positions[5], 2, lines => frames.push(lines));
  const push = (depth, multipv, uci) => receive({ depth, multipv, pv: [uci], cp: 45 });
  push(16, 1, 'd8e7');
  push(15, 2, 'g7g6');
  push(17, 1, 'g7g6');
  push(17, 2, 'g7g6');
  assert.equal(frames.length, 0);
  push(17, 2, 'd8e7');
  assert.deepEqual(frames[0].map(e => [e.bestmove, e.cp]), [['g7g6', -45], ['d8e7', -45]]);
});

test('늦게 도착한 일괄 분석이 같은 깊이 또는 더 깊은 실시간 결과를 덮어쓰지 않음', () => {
  const deep = score('g7g6', 22);
  const tie = score('d8e7', 22);
  const shallow = score('d8e7', 12);
  assert.equal(preferEvaluation(deep, shallow, true), deep);
  assert.equal(preferEvaluation(deep, tie, false), deep);
  assert.equal(preferEvaluation(tie, deep, true), deep);
  assert.equal(preferEvaluation(shallow, deep, false), deep);
});

test('Nf6 직전 최선과 직후 응징을 구분하고 판정과 정확도를 다시 계산', () => {
  const game = mateGame();
  const evals = Array(game.positions.length).fill(null);
  evals[5] = score('g8f6', 10);
  evals[6] = score('h5h4', 10);
  const old = summarize(game, judge(game, evals));
  evals[5] = preferEvaluation(evals[5], score('g7g6', 22), true);
  evals[6] = preferEvaluation(evals[6], { ...score('h5f7', 22), cp: null, mate: 1 }, true);
  const judged = judge(game, evals);
  const coach = explainMove(game, 6, evals, judged);
  assert.equal(judged[5].cls, 'blunder');
  assert.equal(coach.bestAlt.san, 'g6');
  assert.equal(coach.bestAlt.pv[0], evals[5].bestmove);
  assert.equal(coach.refutation.san, 'Qxf7#');
  assert.equal(coach.refutation.pv[0], evals[6].bestmove);
  assert.ok(summarize(game, judged).b.accuracy < old.b.accuracy);
  assert.deepEqual(searchPosition(game, 6).moves, ['f1c4', 'b8c6', 'd1h5', 'g8f6']);
});
