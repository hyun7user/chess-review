import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { canReuseAnalysis, buildGame, exportAnnotatedPgn, runAnalysis } from '../extension/panel/analysis.js';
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
