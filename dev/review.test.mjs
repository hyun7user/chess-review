import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import vm from 'node:vm';
import { recentGames, recordGame, readAnalysis, clearGames, gameKey } from '../extension/panel/history.js';
import { explainMove } from '../extension/panel/coach.js';
import {
  AVATAR_SPRITES, avatarSvgDataUrl, openingEasterEgg, personaCopy, spriteFor, toBanmal, trainerCopy,
} from '../extension/panel/personas.js';
import { MOODS, createAvatarStage, preloadAvatars } from '../extension/panel/avatar.js';
import { createTrainer } from '../extension/panel/trainer.js';
import {
  canReuseAnalysis, buildGame, exportAnnotatedPgn, runAnalysis, normalizeEval,
  collectLines, preferEvaluation, judge, summarize, searchPosition, variationPosition,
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

test('체순이 해설: 순한맛·매운맛 문구, 표정과 분석 사실 유지', () => {
  const validMoods = new Set(['brilliant', 'happy', 'book', 'smug', 'sweat', 'panic']);

  // 런던 시스템 정석 이론수 → 오프닝 이스터에그
  const LondonGame = buildGame({ pgn: '1. d4 d5 2. Bf4 Nf6 3. e3 e6 1-0' });
  const LondonEvals = LondonGame.positions.map(() => ({ cp: 25, pv: [], depth: 12, mate: null }));
  const LondonJudged = LondonGame.moves.map(() => ({ cls: 'good', drop: 0, before: 50, after: 50 }));
  LondonJudged[0] = { cls: 'book', drop: 0, before: 50, after: 50 };
  const london = { name: 'London System', eco: 'D02', bookPly: 6 };
  const mildBook = explainMove(LondonGame, 1, LondonEvals, LondonJudged, london, { persona: 'chesuni-mild' });
  const spicyBook = explainMove(LondonGame, 1, LondonEvals, LondonJudged, london, { persona: 'chesuni-spicy' });
  assert.notEqual(mildBook.headline, spicyBook.headline);
  assert.equal(mildBook.mood, 'book');
  assert.equal(spicyBook.mood, 'book');
  assert.match(mildBook.headline, /런던/);
  assert.match(spicyBook.headline, /런던/);

  // 룩 희생 브릴리언트 → 표정 brilliant
  const sacGame = buildGame({ pgn: '1. e4 e5 2. Nf3 Nc6 3. Bb5 a6 4. Ba4 Nf6 5. O-O Be7 6. Re1 b5 1-0' });
  const sacEvals = sacGame.positions.map(() => ({ cp: 20, pv: [], depth: 12, mate: null }));
  const sacJudged = sacGame.moves.map(() => ({ cls: 'good', drop: 0, before: 50, after: 50 }));
  const sacPly = 11;
  assert.equal(sacGame.moves[sacPly - 1].san, 'Re1');
  sacJudged[sacPly - 1] = {
    cls: 'brilliant',
    drop: 0,
    before: 50,
    after: 50,
    sacrifice: { isSacrifice: true, sacrificedPiece: 'r' },
  };
  const mildSac = explainMove(sacGame, sacPly, sacEvals, sacJudged, null, { persona: 'chesuni-mild' });
  const spicySac = explainMove(sacGame, sacPly, sacEvals, sacJudged, null, { persona: 'chesuni-spicy' });
  assert.notEqual(mildSac.headline, spicySac.headline);
  assert.equal(mildSac.mood, 'brilliant');
  assert.equal(spicySac.mood, 'brilliant');
  assert.ok(validMoods.has(mildSac.mood) && validMoods.has(spicySac.mood));

  // 블런더 해설에도 승률 하락·응징 SAN·대안 SAN 이 그대로 남는다.
  const badGame = mateGame();
  const badEvals = Array(badGame.positions.length).fill(null);
  badEvals[5] = preferEvaluation(score('g8f6', 10), score('g7g6', 22), true);
  badEvals[6] = preferEvaluation(score('h5h4', 10), { ...score('h5f7', 22), cp: null, mate: 1 }, true);
  const badJudged = judge(badGame, badEvals);
  const mildBad = explainMove(badGame, 6, badEvals, badJudged, null, { persona: 'chesuni-mild' });
  const spicyBad = explainMove(badGame, 6, badEvals, badJudged, null, { persona: 'chesuni-spicy' });
  assert.notEqual(mildBad.headline, spicyBad.headline);
  assert.doesNotMatch(mildBad.explanation, /큰일 났어요/);
  assert.equal(mildBad.mood, 'panic');
  assert.equal(spicyBad.mood, 'panic');
  assert.ok(spicyBad.explanation.includes('Qxf7#'));
  assert.ok(spicyBad.explanation.includes('g6'));
  assert.match(spicyBad.explanation, /승률이 .*%/);

  // 순한맛·매운맛 모두 자연스러운 반말만 사용한다.
  const polite = /합니다|습니다|입니다|예요|어요/;
  for (const copy of [mildBook, spicyBook, mildSac, spicySac, mildBad, spicyBad]) {
    assert.doesNotMatch(copy.headline, polite);
    assert.doesNotMatch(copy.explanation, polite);
  }
  for (const persona of ['chesuni-mild', 'chesuni-spicy']) {
    for (const kind of ['prompt', 'correct', 'wrong', 'hint', 'done']) {
      const copy = trainerCopy(persona, kind, { square: 'e4' });
      assert.ok(copy && copy.text.length > 0, `${persona} ${kind}`);
      assert.doesNotMatch(copy.text, polite, `${persona} ${kind}`);
    }
  }

  // 해설의 존댓말 사실 문장도 반말로 변환되고 수순·응징 SAN은 유지된다.
  const banmalFacts = personaCopy(
    'chesuni-spicy', 'best', {}, '', '가장 좋은 대안은 g6 수였습니다.', 1,
  );
  assert.equal(banmalFacts.explanation, '가장 좋은 대안은 g6 수였어.');
  assert.match(banmalFacts.explanation, /g6/);

  // 같은 판정이어도 ply에 따라 결정론적으로 바리에이션이 나온다.
  for (const persona of ['chesuni-mild', 'chesuni-spicy']) {
    const a = personaCopy(persona, 'best', {}, '', '', 0);
    const b = personaCopy(persona, 'best', {}, '', '', 1);
    const again = personaCopy(persona, 'best', {}, '', '', 0);
    assert.notEqual(a.headline, b.headline, `${persona} variation`);
    assert.equal(a.headline, again.headline, `${persona} deterministic`);
  }

  // 기본 페르소나는 기존 문구를 그대로 유지한다.
  const base = explainMove(badGame, 6, badEvals, badJudged, null);
  assert.equal(base.persona, 'default');
  assert.equal(base.headline, '치명적인 블런더! 상대에게 강제 체크메이트를 허용했습니다.');
});

test('체순이 SVG 아바타가 6개 표정별 유효한 데이터 URL 생성', () => {
  const moods = ['brilliant', 'happy', 'book', 'smug', 'sweat', 'panic'];
  const prefix = 'data:image/svg+xml;charset=utf-8,';
  const urls = moods.map((m) => avatarSvgDataUrl(m));
  urls.forEach((url, i) => {
    assert.ok(url.startsWith(prefix), `${moods[i]} prefix`);
    const svg = decodeURIComponent(url.slice(prefix.length));
    assert.ok(svg.startsWith('<svg'), `${moods[i]} svg open`);
    assert.ok(svg.endsWith('</svg>'), `${moods[i]} svg close`);
    assert.ok(svg.includes('viewBox="0 0 128 128"'), `${moods[i]} viewBox`);
    assert.ok(svg.includes('#67b8a8'), `${moods[i]} mint eyes`);
    assert.ok(svg.includes('#f09ab0'), `${moods[i]} pink blush`);
    assert.ok(svg.includes('#2b2d35') && svg.includes('#f0ece3'), `${moods[i]} split hair`);
  });
  assert.equal(new Set(urls).size, moods.length);
});

test('체순이 아바타 모듈과 6종 WebP 복장 일러스트 파일이 준비됨', () => {
  assert.deepEqual(MOODS, ['smug', 'brilliant', 'happy', 'book', 'sweat', 'panic']);
  assert.doesNotThrow(() => preloadAvatars());
  for (const mood of MOODS) {
    const file = new URL(`../extension/panel/characters/chesuni/${mood}.webp`, import.meta.url);
    assert.ok(existsSync(file), `${mood}.webp exists`);
    assert.ok(statSync(file).size > 0, `${mood}.webp non-empty`);
  }
});

test('체순이 16종 복장 WebP 전부 존재하고 스프라이트 분기가 정확함', () => {
  assert.equal(AVATAR_SPRITES.length, 16);
  for (const sprite of AVATAR_SPRITES) {
    const file = new URL(`../extension/panel/characters/chesuni/${sprite}.webp`, import.meta.url);
    assert.ok(existsSync(file), `${sprite}.webp exists`);
    assert.ok(statSync(file).size > 0, `${sprite}.webp non-empty`);
  }
  // 룩 희생 → 화이트 룩 brilliant, 퀸 희생/체크메이트 → 퀸 윙크 brilliant_2
  assert.equal(spriteFor('brilliant', { sacType: 'r', sacKo: '룩' }, 0), 'brilliant');
  assert.equal(spriteFor('brilliant', { sacType: 'r' }, 1), 'brilliant');
  assert.equal(spriteFor('brilliant', { sacKo: '룩' }, 1), 'brilliant');
  assert.equal(spriteFor('brilliant', { sacType: 'q' }, 0), 'brilliant_2');
  assert.equal(spriteFor('brilliant', { sacKo: '퀸' }, 0), 'brilliant_2');
  assert.equal(spriteFor('brilliant', { deliveredMate: true }, 0), 'brilliant_2');
  assert.equal(spriteFor('brilliant', {}, 0), 'brilliant');
  assert.equal(spriteFor('brilliant', {}, 1), 'brilliant_2');
  // 신규 특수 스프라이트: 스테일메이트·놓침·비숍 전술
  assert.equal(spriteFor('smug', { isStalemate: true }, 0), 'stalemate');
  assert.equal(spriteFor('panic', { isStalemate: true }, 1), 'stalemate');
  assert.equal(spriteFor('sweat', {}, 0, 'miss'), 'miss');
  assert.equal(spriteFor('sweat', {}, 1, 'MISS'), 'miss');
  assert.equal(spriteFor('brilliant', { sacType: 'b', sacKo: '비숍' }, 0), 'brilliant_bishop');
  assert.equal(spriteFor('brilliant', { sacKo: '비숍' }, 1), 'brilliant_bishop');
  assert.equal(spriteFor('happy', { pieceKo: '비숍', givesCheck: true }, 0, 'best'), 'brilliant_bishop');
  assert.equal(spriteFor('smug', { pieceKo: '비숍', fork: { isFork: true } }, 1, 'best'), 'brilliant_bishop');
  assert.equal(spriteFor('happy', { pieceKo: '비숍', givesCheck: true }, 0, 'brilliant'), 'brilliant_bishop');
  // happy는 3종, 나머지 표정은 ply 홀짝으로 결정론적 교대
  assert.equal(spriteFor('happy', {}, 0), 'happy');
  assert.equal(spriteFor('happy', {}, 1), 'happy_2');
  assert.equal(spriteFor('happy', {}, 2), 'happy_3');
  assert.equal(spriteFor('happy', {}, 3), 'happy');
  for (const mood of ['smug', 'book', 'sweat', 'panic']) {
    assert.equal(spriteFor(mood, {}, 0), mood);
    assert.equal(spriteFor(mood, {}, 1), `${mood}_2`);
    assert.equal(spriteFor(mood, {}, 2), mood);
  }
  assert.equal(spriteFor('unknown', {}, 1), 'smug_2');
  assert.equal(spriteFor('', {}, 0), 'smug');

  // personaCopy가 cls를 spriteFor에 전달함
  assert.equal(personaCopy('chesuni-spicy', 'miss', {}, '', '', 0).sprite, 'miss');
  assert.equal(personaCopy('chesuni-mild', 'good', { isStalemate: true }, '', '', 0).sprite, 'stalemate');
  assert.equal(personaCopy('chesuni-mild', 'brilliant', { sacType: 'b' }, '', '', 0).sprite, 'brilliant_bishop');
  assert.equal(personaCopy('chesuni-mild', 'best', { pieceKo: '비숍', givesCheck: true }, '', '', 0).sprite, 'brilliant_bishop');

  // personaCopy / coach / trainer 응답에 sprite 전달
  const copy = personaCopy('chesuni-mild', 'brilliant', { sacType: 'q' }, '', '', 0);
  assert.equal(copy.sprite, 'brilliant_2');
  const coach = explainMove(
    buildGame({ pgn: '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7# 1-0' }), 7,
    Array(8).fill(null),
    Array(7).fill({ cls: 'good' }),
    null,
    { persona: 'chesuni-mild' },
  );
  assert.equal(coach.sprite, 'brilliant_2');
  assert.equal(explainMove(mateGame(), 7, Array(8).fill(null), Array(7).fill({ cls: 'good' })).sprite, null);
  assert.equal(trainerCopy('chesuni-mild', 'correct').sprite, 'happy_2');
  assert.equal(trainerCopy('chesuni-spicy', 'wrong').sprite, 'sweat_2');
  assert.equal(trainerCopy('chesuni-mild', 'hint').sprite, 'book_2');
  assert.equal(trainerCopy('chesuni-spicy', 'done').sprite, 'brilliant_2');
  assert.ok(['smug', 'smug_2'].includes(trainerCopy('chesuni-mild', 'prompt').sprite));
});

test('체순이 훈련 코치 문구가 트랙별로 구분됨', () => {
  const validMoods = new Set(['brilliant', 'happy', 'book', 'smug', 'sweat', 'panic']);
  assert.equal(trainerCopy('default', 'correct'), null);
  const kinds = ['prompt', 'correct', 'wrong', 'hint', 'done'];
  for (const kind of kinds) {
    const mild = trainerCopy('chesuni-mild', kind, { square: 'e4' });
    const spicy = trainerCopy('chesuni-spicy', kind, { square: 'e4' });
    assert.ok(mild && spicy, kind);
    assert.ok(mild.text.length > 0 && spicy.text.length > 0, `${kind} text`);
    assert.notEqual(mild.text, spicy.text, `${kind} distinct`);
    assert.ok(validMoods.has(mild.mood) && validMoods.has(spicy.mood), `${kind} mood`);
  }
});

test('체순이 디시콘 대사: 오프닝 확장·e4/d4·비숍·런평 반영', () => {
  const polite = /합니다|습니다|입니다|예요|어요/;
  for (const [name, ko] of [
    ['Petrov Defense', '페트로프'],
    ['Scandinavian Defense', '스칸디'],
    ['Alapin Variation', '알라핀'],
    ['Indian Defense', '인디언'],
  ]) {
    const egg = openingEasterEgg(name);
    assert.ok(egg, name);
    assert.equal(egg.ko, ko, name);
  }
  assert.equal(openingEasterEgg('London System').pyung, '런평...');
  assert.equal(openingEasterEgg('French Defense').pyung, '프평...');

  for (const ply of [0, 1, 2, 3]) {
    const mildE4 = personaCopy('chesuni-mild', 'book', { san: 'e4' }, '', '', ply);
    const spicyE4 = personaCopy('chesuni-spicy', 'book', { san: 'e4' }, '', '', ply);
    assert.notEqual(mildE4.headline, spicyE4.headline);
    assert.doesNotMatch(mildE4.headline, polite);
    assert.doesNotMatch(spicyE4.headline, polite);
  }
  const mildE4 = personaCopy('chesuni-mild', 'book', { san: 'e4' }, '', '', 1);
  const spicyE4 = personaCopy('chesuni-spicy', 'book', { san: 'e4' }, '', '', 1);
  assert.match(mildE4.headline, /e4/);
  assert.match(spicyE4.headline, /e4|체스/);

  const mildD4 = personaCopy('chesuni-mild', 'book', { san: 'd4' }, '', '', 1);
  const spicyD4 = personaCopy('chesuni-spicy', 'book', { san: 'd4' }, '', '', 1);
  assert.match(mildD4.headline, /d4/);
  assert.match(spicyD4.headline, /d4/);
  assert.notEqual(mildD4.headline, spicyD4.headline);

  const mildBishop = personaCopy('chesuni-mild', 'best', { pieceKo: '비숍', givesCheck: true }, '', '', 0);
  const spicyBishop = personaCopy('chesuni-spicy', 'best', { pieceKo: '비숍', givesCheck: true }, '', '', 0);
  assert.match(mildBishop.headline, /비숍 맛 좀 볼래\?/);
  assert.match(spicyBishop.headline, /비숍 맛 좀 볼래\?/);
  assert.notEqual(mildBishop.headline, spicyBishop.headline);

  const mildBlunder = personaCopy('chesuni-mild', 'blunder', {}, 'London System', '', 0);
  const spicyBlunder = personaCopy('chesuni-spicy', 'blunder', {}, 'London System', '', 0);
  assert.match(spicyBlunder.headline, /런평\.\.\./);
  assert.notEqual(mildBlunder.headline, spicyBlunder.headline);
  assert.doesNotMatch(mildBlunder.headline, polite);
  assert.doesNotMatch(spicyBlunder.headline, polite);
});

test('체순이 16종 복장·포즈 대사 확장: 오프닝 11종, 전술 트리거, 모든 분기 mild≠spicy·존댓말 0', () => {
  const polite = /합니다|습니다|입니다|예요|어요/;

  // 오프닝 이스터에그 11종
  const openings = [
    ['London System', 'opening_london', '런던'],
    ['French Defense', 'opening_french', '프렌치'],
    ['Caro-Kann Defense', 'opening_carokann', '카로칸'],
    ['Sicilian Defense', 'opening_sicilian', '시실리안'],
    ['Petrov Defense', 'opening_petrov', '페트로프'],
    ['Scandinavian Defense', 'opening_scandinavian', '스칸디'],
    ['Alapin Variation', 'opening_alapin', '알라핀'],
    ['Indian Defense', 'opening_indian', '인디언'],
    ['Italian Game', 'opening_italian', '이탈리안'],
    ["Queen's Gambit Declined", 'opening_qg', '퀸즈갬빗'],
    ['Ruy Lopez', 'opening_spanish', '스페니시'],
    ['Spanish Opening', 'opening_spanish', '스페니시'],
  ];
  for (const [name, key, ko] of openings) {
    const egg = openingEasterEgg(name);
    assert.ok(egg, name);
    assert.equal(egg.key, key, name);
    assert.equal(egg.ko, ko, name);
  }
  assert.equal(openingEasterEgg('Unknown Opening'), null);

  // 전술/상황 특수 트리거와 확장 대사 풀
  const fork = { isFork: true, targets: [] };
  const cases = [
    ['stalemate', 'good', { isStalemate: true }, null, /스테일메이트/],
    ['mate', 'best', { deliveredMate: true }, null, /체크메이트/],
    ['promotion', 'best', { isPromotion: true, promoKo: '퀸' }, null, /승격/],
    ['rookSac', 'brilliant', { sacType: 'r', sacKo: '룩' }, null, /더 룩/],
    ['queenSac', 'brilliant', { sacType: 'q', sacKo: '퀸' }, null, /퀸/],
    ['bishopSac', 'brilliant', { sacType: 'b', sacKo: '비숍' }, null, /비숍/],
    ['otherSac', 'brilliant', { sacType: 'n', sacKo: '나이트' }, null, /나이트/],
    ['brilliant', 'brilliant', {}, null, /탁월|와아앙|와 쩔어|체스는/],
    ['great', 'great', {}, null, /유일수|고수|위풍당당|이게 나야/],
    ['bishopCheck', 'best', { pieceKo: '비숍', givesCheck: true }, null, /비숍/],
    ['fork', 'best', { fork }, null, /포크|양수걸이/],
    ['castle', 'best', { isCastle: true }, null, /캐슬링|킹/],
    ['endgame', 'best', {}, null, /엔드게임|라스커|고수/],
    ['best', 'best', {}, null, /최선|고수|정확/],
    ['excellent', 'excellent', {}, null, /고수|긍정|탄탄|최선|흐름|매운데|잘 뒀네/],
    ['goodCastle', 'good', { isCastle: true }, null, /캐슬링|킹/],
    ['good', 'good', {}, null, /좋은데|무난|긍정|안정|괜찮/],
    ['bookEgg', 'book', {}, 'London System', /런던/],
    ['bookFrench', 'book', {}, 'French Defense', /프렌치/],
    ['e4', 'book', { san: 'e4' }, null, /e4|체스/],
    ['d4', 'book', { san: 'd4' }, null, /d4|런던/],
    ['c4', 'book', { san: 'c4' }, null, /출발|체스|차분|변칙|좋은데/],
    ['nf3', 'book', { san: 'Nf3' }, null, /출발|체스|차분|변칙|좋은데/],
    ['book', 'book', { san: 'e5' }, null, /정석|좋은데|체스|책|이론/],
    ['tricky', 'tricky', {}, null, /함정|까다|일루와잇|으흐흐흥|귀찮|꼬아|시간/],
    ['inaccuracy', 'inaccuracy', {}, null, /눈치이|범부|뭐라고|삐끗|애매|반허접|라스커|느슨/],
    ['mistake', 'mistake', {}, null, /눈치이|부정|뭐라고|크다|미끄러|아니지|실수|아파|넘어갔/],
    ['missedMate', 'miss', { missedMate: true }, null, /메이트/],
    ['miss', 'miss', {}, null, /라스커|허접|뭘 기대|안 먹어|끝낼|아까워|눈치이|잡았으면/],
    ['allowedMate', 'blunder', { allowedMate: true }, null, /메이트|체평/],
    ['blunder', 'blunder', {}, null, /체평|허접|김체붕|재평|뭘 기대|기물|거기다|탈탈|부정|님조비치/],
    ['default', 'weird', {}, null, /좋은데|무난|범부|으흐흐흥|긍정|화이팅/],
  ];

  for (const [label, cls, info, opening, pattern] of cases) {
    const mildHeads = [];
    const spicyHeads = [];
    for (const ply of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]) {
      const mild = personaCopy('chesuni-mild', cls, info, opening || '', '', ply);
      const spicy = personaCopy('chesuni-spicy', cls, info, opening || '', '', ply);
      assert.notEqual(mild.headline, spicy.headline, `${label} ply ${ply} mild≠spicy`);
      assert.doesNotMatch(mild.headline, polite, `${label} ply ${ply} mild polite`);
      assert.doesNotMatch(spicy.headline, polite, `${label} ply ${ply} spicy polite`);
      assert.doesNotMatch(mild.explanation, polite, `${label} ply ${ply} mild explanation polite`);
      assert.doesNotMatch(spicy.explanation, polite, `${label} ply ${ply} spicy explanation polite`);
      mildHeads.push(mild.headline);
      spicyHeads.push(spicy.headline);
    }
    assert.ok(mildHeads.some(h => pattern.test(h)), `${label} mild pattern`);
    assert.ok(spicyHeads.some(h => pattern.test(h)), `${label} spicy pattern`);
  }

  // 미스매치·블런더의 런평/프평 분기 확인
  for (const [opening, pyung] of [['London System', /런평\.\.\./], ['French Defense', /프평\.\.\./]]) {
    for (const cls of ['mistake', 'blunder']) {
      const spicy = personaCopy('chesuni-spicy', cls, {}, opening, '', 0);
      assert.match(spicy.headline, pyung, `${opening} ${cls}`);
    }
  }

  // 페르소나별 스프라이트도 mood/ply와 함께 결정론적으로 붙는다.
  for (const ply of [0, 1]) {
    const copy = personaCopy('chesuni-mild', 'best', {}, '', '', ply);
    assert.ok(AVATAR_SPRITES.includes(copy.sprite), `sprite ${copy.sprite} valid`);
    assert.equal(copy.sprite, spriteFor(copy.mood, {}, ply));
  }
});

test('무승부 기호 호환과 잘못된 승패 거절', () => {
  assert.equal(buildGame({ pgn: '1. e4 e5 ½-½' }).result, '1/2-1/2');
  assert.equal(buildGame({ pgn: '[Result "½-½"]\n\n1. e4 e5 ½-½' }).result, '1/2-1/2');
  assert.throws(() => buildGame({ pgn: '1. f3 e5 2. g4 Qh4# 1-0' }), /마지막 판/);
  assert.throws(() => buildGame({ pgn: '[Result "1-0"]\n\n1. e4 e5 0-1' }), /헤더/);
});

test('변화수에서도 반복 이력을 넘기고 폰 이동 후에는 기준 위치를 갱신', () => {
  const game = buildGame({ pgn: '1. Nf3 Nf6 2. Ng1 Ng8 3. e4 1-0' });
  const branch = { base: 2, moves: game.moves.slice(2), fens: game.positions.slice(3) };
  assert.deepEqual(variationPosition(game, branch, 2), searchPosition(game, 4));
  assert.deepEqual(variationPosition(game, branch, 3), { fen: game.positions[5], moves: [] });
});

function memoryStore() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
    key: i => [...data.keys()][i],
    get length() { return data.size; },
  };
}

test('같은 수순의 다른 대국은 평가 하나와 각각의 기록으로 저장', () => {
  const store = memoryStore();
  const game = mateGame();
  recordGame(store, game, {}, { v: 4, evals: [1] });
  recordGame(store, { ...game, white: '다른 선수' }, {}, null);
  assert.deepEqual(recentGames(store).map(row => row.white), ['다른 선수', game.white]);
  assert.equal(store.length, 2);
  for (let i = 1; i <= 35; i++) recordGame(store, { ...game, sourceId: String(i) }, {}, null);
  assert.equal(recentGames(store).length, 30);
  assert.deepEqual(readAnalysis(store, game).evals, [1]);
  store.setItem('theme', 'chesuni');
  clearGames(store);
  assert.equal(store.length, 1);
});

test('이전 버전 기록을 읽고 새 목록으로 변환해도 기존 분석 유지', () => {
  const store = memoryStore();
  const game = mateGame();
  const key = gameKey(game);
  const meta = { key, white: game.white, black: game.black, result: game.result, uci: game.moves.map(m => m.lan) };
  store.setItem('chess-review-games', JSON.stringify([key]));
  store.setItem('chess-review-game:' + key, JSON.stringify({ meta, v: 4, evals: [7] }));
  assert.deepEqual(recentGames(store), [meta]);
  recordGame(store, game, {}, null);
  assert.equal(recentGames(store).length, 1);
  assert.deepEqual(readAnalysis(store, game).evals, [7]);
});

test('다른 판을 선택해 링크 조회가 취소되면 월별 조회도 중단', async t => {
  const c = new AbortController();
  let calls = 0;
  t.mock.method(globalThis, 'fetch', async (_, { signal }) => {
    calls++;
    assert.equal(signal, c.signal);
    c.abort();
    signal.throwIfAborted();
  });
  await assert.rejects(fetchGame(parseGameLink('chess.com/game/live/123'), 'user', c.signal), { name: 'AbortError' });
  assert.equal(calls, 1);
});

test('지난 대국 결과가 화면에 남아도 서버가 진행 중으로 확인한 대국에서는 열리지 않음', async () => {
  let toggle, attempts = 0;
  const node = { querySelector: () => null, childNodes: [{ nodeType: 3, textContent: 'e4' }] };
  const env = {
    location: { pathname: '/game/live/456' }, Node: { TEXT_NODE: 3 },
    window: { addEventListener() {} },
    document: {
      querySelectorAll: () => [node],
      querySelector: s => s.includes('game-result') ? { textContent: '1-0' } : null,
      createElement() { attempts++; },
    },
    chrome: { runtime: { onMessage: { addListener(fn) { toggle = fn; } } } },
    MutationObserver: class { observe() {} },
    fetch: async () => Response.json({ game: { isFinished: false, moveList: 'mC' } }),
    setTimeout() { return 1; },
  };
  vm.runInNewContext(readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8'), env);
  for (let i = 0; i < 2; i++) {
    toggle({ type: 'toggle-panel' });
    await new Promise(resolve => setImmediate(resolve));
  }
  assert.equal(attempts, 0);
});

test('H-01/H-02 서버 429·네트워크 오류로도 남은 결과 1-0만 보고 패널을 열지 않음', async () => {
  const cases = [
    ['429', async () => new Response('', { status: 429 })],
    ['network', async () => { throw new TypeError('network down'); }],
  ];
  for (const [label, fetchImpl] of cases) {
    let toggle, attempts = 0;
    const node = { querySelector: () => null, childNodes: [{ nodeType: 3, textContent: 'e4' }] };
    const env = {
      location: { pathname: '/game/live/123' }, Node: { TEXT_NODE: 3, ELEMENT_NODE: 1 },
      window: { addEventListener() {} },
      document: {
        querySelectorAll: () => [node],
        querySelector: s => s.includes('game-result') ? { textContent: '1-0' } : null,
        createElement() { attempts++; },
      },
      chrome: { runtime: { onMessage: { addListener(fn) { toggle = fn; } } } },
      MutationObserver: class { observe() {} },
      fetch: fetchImpl,
      setTimeout() { return 1; },
    };
    vm.runInNewContext(readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8'), env);
    toggle({ type: 'toggle-panel' });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(attempts, 0, label);
  }
});

test('H-01/H-02 /play/online 링크로 찾은 게임 번호가 진행 중이면 패널을 열지 않음', async () => {
  let toggle, attempts = 0;
  const node = { querySelector: () => null, childNodes: [{ nodeType: 3, textContent: 'e4' }] };
  const link = { getAttribute: name => name === 'href' ? '/game/live/789' : null };
  const env = {
    location: { pathname: '/play/online' }, Node: { TEXT_NODE: 3, ELEMENT_NODE: 1 },
    window: { addEventListener() {} },
    document: {
      querySelectorAll: s => s.includes('game/') ? [link] : [node],
      querySelector: s => s.includes('game-result') ? { textContent: '1-0' } : null,
      createElement() { attempts++; },
    },
    chrome: { runtime: { onMessage: { addListener(fn) { toggle = fn; } } } },
    MutationObserver: class { observe() {} },
    fetch: async () => Response.json({ game: { isFinished: false, moveList: 'mC' } }),
    setTimeout() { return 1; },
  };
  vm.runInNewContext(readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8'), env);
  toggle({ type: 'toggle-panel' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(attempts, 0);
});

test('M-09 best/excellent 판정에서 대안 수가 있어도 모순 문구가 나오지 않음', () => {
  const game = buildGame({ pgn: '1. e4 e5 2. Nf3 Nc6 1-0' });
  for (const cls of ['best', 'excellent']) {
    const evals = game.positions.map(() => null);
    evals[0] = { cp: 20, mate: null, depth: 12, pv: ['d2d4'], bestmove: 'd2d4' };
    const judged = game.moves.map(() => ({ cls: 'good', drop: 0, before: 50, after: 50 }));
    judged[0] = { cls, drop: 0, before: 50, after: 50, isBest: false };
    for (const persona of ['chesuni-mild', 'chesuni-spicy']) {
      const copy = explainMove(game, 1, evals, judged, null, { persona });
      assert.ok(copy.bestAlt, `${cls} ${persona} bestAlt`);
      assert.equal(copy.bestAlt.san, 'd4');
      assert.doesNotMatch(copy.explanation, /훨씬 나았어/, `${cls} ${persona}`);
    }
    for (const persona of ['chesuni-mild', 'chesuni-spicy']) {
      const info = { isBest: false, bestAlt: { san: 'd4', line: ['d4'], pv: ['d2d4'] } };
      const copy = personaCopy(persona, cls, info, '', '', 1);
      assert.doesNotMatch(copy.explanation, /훨씬 나았어/, `${cls} ${persona} fallback`);
    }
  }
});

test('L-01 Sicilian Defense: Alapin Variation은 알라핀으로 먼저 인식', () => {
  const egg = openingEasterEgg('Sicilian Defense: Alapin Variation');
  assert.equal(egg?.key, 'opening_alapin');
  assert.equal(egg?.ko, '알라핀');
  for (const persona of ['chesuni-mild', 'chesuni-spicy']) {
    for (let ply = 0; ply < 12; ply++) {
      const copy = personaCopy(persona, 'book', {}, 'Sicilian Defense: Alapin Variation', '', ply);
      assert.match(copy.headline, /알라핀/, `${persona} ply ${ply}`);
      assert.doesNotMatch(copy.headline, /시실리안/, `${persona} ply ${ply}`);
    }
  }
});

test('L-02 런던 오프닝 대사에 "또 런던야?" 조사 깨짐이 없고 "또 런던이야?"가 생성됨', () => {
  const heads = [];
  for (let ply = 0; ply < 12; ply++) {
    const spicy = personaCopy('chesuni-spicy', 'book', {}, 'London System', '', ply);
    assert.doesNotMatch(spicy.headline, /또 런던야\?/, `ply ${ply}`);
    heads.push(spicy.headline);
  }
  assert.ok(heads.includes('또 런던이야? 난 좋은데?'));
  assert.ok(heads.some(h => /또 런던이야\?/.test(h)));
});

test('L-03 ply>=50 엔드게임 best 분기는 존댓말 없이 mild≠spicy', () => {
  const polite = /합니다|습니다|입니다|예요|어요/;
  const mildHeads = new Set();
  const spicyHeads = new Set();
  for (let ply = 50; ply < 62; ply++) {
    const mild = personaCopy('chesuni-mild', 'best', {}, '', '', ply);
    const spicy = personaCopy('chesuni-spicy', 'best', {}, '', '', ply);
    assert.notEqual(mild.headline, spicy.headline, `ply ${ply} mild≠spicy`);
    assert.doesNotMatch(mild.headline, polite, `ply ${ply} mild headline polite`);
    assert.doesNotMatch(spicy.headline, polite, `ply ${ply} spicy headline polite`);
    assert.doesNotMatch(mild.explanation, polite, `ply ${ply} mild explanation polite`);
    assert.doesNotMatch(spicy.explanation, polite, `ply ${ply} spicy explanation polite`);
    mildHeads.add(mild.headline);
    spicyHeads.add(spicy.headline);
  }
  assert.ok([...mildHeads].some(h => /엔드게임/.test(h)));
  assert.ok([...spicyHeads].some(h => /엔드게임/.test(h)));
});

test('L-04 toBanmal 체크메이트 문장이 "체크메이트가 끝나."로 바뀌지 않음', () => {
  const converted = toBanmal('이 수로 체크메이트가 완성됩니다.');
  assert.equal(converted, '이 수로 체크메이트야!');
  assert.doesNotMatch(converted, /체크메이트가 끝나/);

  const mate = buildGame({ pgn: '1. f3 e5 2. g4 Qh4# 0-1' });
  const evals = mate.positions.map(() => ({ cp: 0, pv: [], depth: 12, mate: null }));
  const judged = mate.moves.map(() => ({ cls: 'good' }));
  judged[3] = { cls: 'best', drop: 0, before: 50, after: 50, isBest: true };
  for (const persona of ['chesuni-mild', 'chesuni-spicy']) {
    const copy = explainMove(mate, 4, evals, judged, null, { persona });
    assert.ok(copy.explanation.includes('체크메이트'), persona);
    assert.doesNotMatch(copy.explanation, /체크메이트가 끝나/, persona);
  }
});

function createMemoryDocument() {
  const makeElement = (tag) => {
    const attrs = new Map();
    const classes = new Set();
    const listeners = {};
    const el = {
      tagName: String(tag).toUpperCase(),
      dataset: {},
      childNodes: [],
      style: {},
      textContent: '',
      eventListeners: listeners,
      ownerDocument: null,
      get className() { return [...classes].join(' '); },
      set className(value) {
        classes.clear();
        for (const name of String(value).split(/\s+/).filter(Boolean)) classes.add(name);
      },
      classList: {
        add: (...names) => names.forEach(name => classes.add(name)),
        remove: (...names) => names.forEach(name => classes.delete(name)),
        contains: name => classes.has(name),
        toggle: (name, force) => {
          const on = force === undefined ? !classes.has(name) : !!force;
          if (on) classes.add(name);
          else classes.delete(name);
          return on;
        },
        [Symbol.iterator]: () => classes[Symbol.iterator](),
      },
      setAttribute(name, value) { attrs.set(name, String(value)); },
      getAttribute(name) { return attrs.has(name) ? attrs.get(name) : null; },
      hasAttribute(name) { return attrs.has(name); },
      removeAttribute(name) { attrs.delete(name); },
      append(...nodes) { this.childNodes.push(...nodes); },
      replaceChildren(...nodes) { this.childNodes = [...nodes]; },
      addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
      dispatch(type, event = {}) {
        for (const fn of listeners[type] || []) fn(event);
      },
    };
    Object.defineProperty(el, 'src', {
      get() { return attrs.get('src') ?? ''; },
      set(value) { attrs.set('src', String(value)); },
      enumerable: true,
      configurable: true,
    });
    return el;
  };
  const document = {
    createElement(tag) {
      const el = makeElement(tag);
      el.ownerDocument = document;
      return el;
    },
  };
  return { document };
}

function textOf(node) {
  const own = typeof node.textContent === 'string' ? node.textContent : '';
  return [own, ...(node.childNodes || []).map(textOf)].filter(Boolean).join(' ');
}

function findNode(root, predicate) {
  if (predicate(root)) return root;
  for (const child of root.childNodes || []) {
    const hit = findNode(child, predicate);
    if (hit) return hit;
  }
  return null;
}

function clickButton(root, label) {
  const btn = findNode(root, node => node.tagName === 'BUTTON' && node.textContent === label);
  assert.ok(btn, `button ${label}`);
  btn.dispatch('click', {});
}

function withMemoryDocument(fn) {
  const { document } = createMemoryDocument();
  const prevDocument = globalThis.document;
  globalThis.document = document;
  try {
    return fn(document);
  } finally {
    if (prevDocument === undefined) delete globalThis.document;
    else globalThis.document = prevDocument;
  }
}

test('M-04/M-05/M-10 아바타 스테이지 수동 포즈 유지·navKey 변경·reset·Space 키', () => {
  withMemoryDocument(document => {
    const stage = createAvatarStage();
    const el = stage.el;
    const frame = el.childNodes[0];
    const prev = frame.childNodes[0];
    const curr = frame.childNodes[1];
    try {
      stage.update('smug', { sprite: 'smug_2', navKey: '1|1|chesuni-spicy' });
      assert.equal(el.dataset.mood, 'smug');
      assert.equal(el.dataset.sprite, 'smug_2');
      assert.equal(curr.dataset.sprite, 'smug_2');

      el.dispatch('click', {});
      assert.equal(el.dataset.sprite, 'smug');
      assert.equal(curr.dataset.sprite, 'smug');

      stage.update('smug', { sprite: 'smug_2', navKey: '1|1|chesuni-spicy' });
      assert.equal(el.dataset.sprite, 'smug');
      assert.equal(curr.dataset.sprite, 'smug');

      stage.update('smug', { sprite: 'smug_2', navKey: '1|2|chesuni-spicy' });
      assert.equal(el.dataset.sprite, 'smug_2');
      assert.equal(curr.dataset.sprite, 'smug_2');

      stage.reset();
      assert.ok(!('mood' in el.dataset));
      assert.ok(!('sprite' in el.dataset));
      assert.ok(!('sprite' in curr.dataset));
      assert.equal(curr.src, '');
      assert.equal(prev.src, '');
      assert.equal(curr.hasAttribute('src'), false);
      assert.equal(prev.hasAttribute('src'), false);

      let prevented = 0;
      let stopped = 0;
      el.dispatch('keydown', {
        key: ' ',
        preventDefault() { prevented++; },
        stopPropagation() { stopped++; },
      });
      assert.equal(prevented, 1);
      assert.equal(stopped, 1);
      assert.equal(el.dataset.sprite, 'smug');
    } finally {
      stage.reset();
    }
  });
});

test('M-06 같은 게임에서 문제를 맞힌 뒤 leave→enter 재진입해도 정답 기록 유지', () => {
  withMemoryDocument(document => {
    const container = document.createElement('div');
    const game = buildGame({ pgn: '1. e4 e5 2. Nf3 Nc6 1-0' });
    const judged = game.moves.map(() => ({ cls: 'good' }));
    judged[0] = { cls: 'mistake', drop: 20, before: 60, after: 40, secondGap: null };
    judged[1] = { cls: 'blunder', drop: 30, before: 60, after: 30, secondGap: null };
    const evals = game.positions.map(() => null);
    evals[0] = { bestmove: 'e2e4', pv: ['e2e4'], depth: 12, cp: 20 };
    evals[1] = { bestmove: 'e7e5', pv: ['e7e5'], depth: 12, cp: 0 };
    const visited = [];
    const trainer = createTrainer(container, {
      getGame: () => game,
      getEvals: () => evals,
      getJudged: () => judged,
      isAnalysisDone: () => true,
      getPersona: () => 'default',
      goToPuzzle: ply => visited.push(ply),
    });
    try {
      trainer.enter();
      assert.equal(trainer.handleMove({ move: { lan: 'e2e4', san: 'e4' } }), true);
      assert.match(textOf(container), /완료 1 \/ 2 · 정답 1/);

      trainer.leave();
      trainer.enter();
      assert.match(textOf(container), /완료 1 \/ 2 · 정답 1/);
      assert.equal(visited[visited.length - 1], 1);
    } finally {
      trainer.reset();
    }
  });
});

test('M-07 뒤쪽 문제 완료 뒤 앞쪽에 새 실수가 추가되면 완료 화면 대신 ply 1로 이동', () => {
  for (const mode of ['skip', 'solve']) {
    withMemoryDocument(document => {
      const container = document.createElement('div');
      const game = buildGame({ pgn: '1. e4 e5 2. Nf3 Nc6 1-0' });
      const judged = game.moves.map(() => ({ cls: 'good' }));
      judged[1] = { cls: 'mistake', drop: 15, before: 55, after: 40, secondGap: null };
      const evals = game.positions.map(() => null);
      evals[0] = { bestmove: 'e2e4', pv: ['e2e4'], depth: 12, cp: 20 };
      evals[1] = { bestmove: 'e7e5', pv: ['e7e5'], depth: 12, cp: 0 };
      const visited = [];
      const trainer = createTrainer(container, {
        getGame: () => game,
        getEvals: () => evals,
        getJudged: () => judged,
        isAnalysisDone: () => true,
        getPersona: () => 'default',
        goToPuzzle: ply => visited.push(ply),
      });
      try {
        trainer.enter();
        assert.equal(visited[visited.length - 1], 2, `${mode} starts at ply 2`);
        if (mode === 'skip') {
          clickButton(container, '건너뛰기');
        } else {
          assert.equal(trainer.handleMove({ move: { lan: 'e7e5', san: 'e5' } }), true);
          clickButton(container, '결과 보기');
        }
        assert.match(textOf(container), /훈련 완료/, `${mode} completion`);

        judged[0] = { cls: 'blunder', drop: 30, before: 60, after: 30, secondGap: null };
        if (mode === 'skip') {
          trainer.refresh();
        } else {
          trainer.leave();
          trainer.enter();
        }
        const text = textOf(container);
        assert.doesNotMatch(text, /훈련 완료/, `${mode} no completion`);
        assert.equal(visited[visited.length - 1], 1, `${mode} moved to ply 1`);
        assert.match(text, /1\. \(백 차례\)/, `${mode} ply 1 prompt`);
      } finally {
        trainer.reset();
      }
    });
  }
});

test('M-08 오답 뒤 힌트 요청 시 코치가 book 상태가 되고 정답 입력 시 onHint(null)', () => {
  withMemoryDocument(document => {
    const container = document.createElement('div');
    const game = buildGame({ pgn: '1. e4 e5 2. Nf3 Nc6 1-0' });
    const judged = game.moves.map(() => ({ cls: 'good' }));
    judged[0] = { cls: 'mistake', drop: 20, before: 60, after: 40, secondGap: null };
    const evals = game.positions.map(() => null);
    evals[0] = { bestmove: 'e2e4', pv: ['e2e4'], depth: 12, cp: 20 };
    const hints = [];
    const trainer = createTrainer(container, {
      getGame: () => game,
      getEvals: () => evals,
      getJudged: () => judged,
      isAnalysisDone: () => true,
      getPersona: () => 'chesuni-mild',
      onHint: value => hints.push(value),
      goToPuzzle() {},
    });
    try {
      trainer.enter();
      assert.equal(trainer.handleMove({ move: { lan: 'g1f3', san: 'Nf3' } }), true);
      let avatarEl = findNode(container, node => node.classList?.contains?.('coach-avatar-box'));
      assert.ok(avatarEl);
      assert.equal(avatarEl.dataset.mood, 'sweat');

      clickButton(container, '💡 힌트');
      avatarEl = findNode(container, node => node.classList?.contains?.('coach-avatar-box'));
      assert.ok(avatarEl);
      assert.equal(avatarEl.dataset.mood, 'book');
      assert.equal(avatarEl.dataset.sprite, 'book_2');
      assert.deepEqual(hints, ['e2']);
      assert.match(textOf(container), /힌트: e2 칸/);

      assert.equal(trainer.handleMove({ move: { lan: 'e2e4', san: 'e4' } }), true);
      assert.deepEqual(hints, ['e2', null]);
    } finally {
      trainer.reset();
    }
  });
});

// ---------- 호스트 패널 크기 조절(content.js) ----------

function createContentEnv({ wide = null } = {}) {
  const store = memoryStore();
  if (wide !== null) store.setItem('chess-review-wide', wide);

  const makeElement = (tag) => {
    const attrs = new Map();
    const classes = new Set();
    const listeners = {};
    const style = {
      props: new Map(),
      userSelect: '',
      cursor: '',
      setProperty(name, value) { this.props.set(name, String(value)); },
      removeProperty(name) { this.props.delete(name); },
      getPropertyValue(name) { return this.props.get(name) || ''; },
    };
    const el = {
      tagName: String(tag).toUpperCase(),
      id: '',
      dataset: {},
      childNodes: [],
      parentNode: null,
      style,
      textContent: '',
      tabIndex: -1,
      capturedPointer: null,
      eventListeners: listeners,
      get className() { return [...classes].join(' '); },
      set className(value) {
        classes.clear();
        for (const name of String(value).split(/\s+/).filter(Boolean)) classes.add(name);
      },
      classList: {
        add: (...names) => names.forEach(name => classes.add(name)),
        remove: (...names) => names.forEach(name => classes.delete(name)),
        contains: name => classes.has(name),
        toggle: (name, force) => {
          const on = force === undefined ? !classes.has(name) : !!force;
          if (on) classes.add(name);
          else classes.delete(name);
          return on;
        },
        [Symbol.iterator]: () => classes[Symbol.iterator](),
      },
      setAttribute(name, value) { attrs.set(name, String(value)); },
      getAttribute(name) { return attrs.has(name) ? attrs.get(name) : null; },
      hasAttribute(name) { return attrs.has(name); },
      removeAttribute(name) { attrs.delete(name); },
      append(...nodes) {
        for (const node of nodes) {
          node.parentNode = this;
          this.childNodes.push(node);
        }
      },
      remove() {
        if (this.parentNode) {
          const i = this.parentNode.childNodes.indexOf(this);
          if (i >= 0) this.parentNode.childNodes.splice(i, 1);
          this.parentNode = null;
        }
      },
      addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
      dispatch(type, event = {}) {
        for (const fn of listeners[type] || []) fn(event);
      },
      setPointerCapture(pointerId) { this.capturedPointer = pointerId; },
      releasePointerCapture() { this.capturedPointer = null; },
    };
    if (tags(tag) === 'IFRAME') {
      el.contentWindow = {
        messages: [],
        postMessage(msg, origin) { this.messages.push({ msg, origin }); },
      };
    }
    return el;
  };

  const plyNode = { querySelector: () => null, childNodes: [{ nodeType: 3, textContent: 'e4' }] };
  let result = '1-0';
  const document = {
    documentElement: makeElement('html'),
    createElement: makeElement,
    querySelectorAll(selector) {
      if (selector.includes('main-line-ply')) return [plyNode];
      return [];
    },
    querySelector(selector) {
      if (selector.includes('game-result')) return result ? { textContent: result } : null;
      return null;
    },
  };
  document.documentElement.ownerDocument = document;

  const win = {
    innerWidth: 1000,
    listeners: {},
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
  };
  let toggle = null;
  const env = {
    window: win,
    document,
    localStorage: store,
    location: { pathname: '/game/analysis' },
    Node: { TEXT_NODE: 3, ELEMENT_NODE: 1 },
    chrome: {
      runtime: {
        onMessage: { addListener(fn) { toggle = fn; } },
        getURL: path => 'chrome-extension://test/' + path,
      },
    },
    MutationObserver: class { observe() {} },
    fetch: async () => new Response('', { status: 404 }),
    setTimeout() { return 1; },
    clearTimeout() {},
  };
  vm.runInNewContext(readFileSync(new URL('../extension/content.js', import.meta.url), 'utf8'), env);

  const byId = (rootNode, id) => {
    if (rootNode.id === id) return rootNode;
    for (const child of rootNode.childNodes || []) {
      const hit = byId(child, id);
      if (hit) return hit;
    }
    return null;
  };
  return {
    store,
    win,
    doc: document,
    toggle() { toggle({ type: 'toggle-panel' }); },
    setResult(value) { result = value; },
    panel() {
      return document.documentElement.childNodes.find(node => node.id === 'chess-review-root') || null;
    },
    byId(id) {
      const rootNode = this.panel();
      return rootNode ? byId(rootNode, id) : null;
    },
    frame() {
      const rootNode = this.panel();
      return rootNode ? rootNode.childNodes.find(node => node.tagName === 'IFRAME') || null : null;
    },
    sendFromPanel(data) {
      const frame = this.frame();
      for (const fn of win.listeners.message || []) {
        fn({ source: frame.contentWindow, data: { source: 'chess-review-panel', ...data } });
      }
    },
  };
}

function tags(tag) {
  return String(tag).toUpperCase();
}

// vm 컨텍스트에서 넘어온 객체는 프로토타입이 달라 deepStrictEqual 이 실패하므로 일반 객체로 바꾼다.
const plain = value => JSON.parse(JSON.stringify(value));

test('패널 크기: 구 wide 저장값 마이그레이션과 4단계 resize 메시지 반영·저장', () => {
  const env = createContentEnv({ wide: '1' });
  env.toggle();
  const root = env.panel();
  assert.ok(root);
  assert.equal(root.classList.contains('size-wide'), true);
  assert.equal(root.classList.contains('wide'), true);
  assert.equal(root.style.getPropertyValue('--cr-panel-width'), '');
  assert.deepEqual(JSON.parse(env.store.getItem('chess-review-size')), { preset: 'wide', width: null });

  const frame = env.frame();
  const cases = [
    ['narrow', 'size-narrow', '0'],
    ['medium', 'size-medium', '0'],
    ['wide', 'size-wide', '1'],
    ['full', 'size-full', '1'],
  ];
  for (const [preset, cls, wideFlag] of cases) {
    env.sendFromPanel({ type: 'resize', preset });
    for (const other of ['size-narrow', 'size-medium', 'size-wide', 'size-full', 'size-custom']) {
      assert.equal(root.classList.contains(other), other === cls, `${preset} ${other}`);
    }
    assert.equal(root.classList.contains('wide'), wideFlag === '1');
    assert.equal(root.style.getPropertyValue('--cr-panel-width'), '');
    assert.deepEqual(JSON.parse(env.store.getItem('chess-review-size')), { preset, width: null });
    assert.equal(env.store.getItem('chess-review-wide'), wideFlag);
    const last = frame.contentWindow.messages.at(-1).msg;
    assert.equal(last.type, 'panel-size');
    assert.deepEqual(plain(last.panelSize), { preset, width: null });
    assert.equal(last.wide, wideFlag === '1');
  }

  // 구버전 wide-only 메시지도 계속 반영한다
  env.sendFromPanel({ type: 'resize', wide: false });
  assert.equal(root.classList.contains('size-narrow'), true);
  assert.equal(env.store.getItem('chess-review-wide'), '0');

  // custom 너비는 유효 범위로 클램핑해 적용·저장한다
  env.sendFromPanel({ type: 'resize', preset: 'custom', width: 700 });
  assert.equal(root.classList.contains('size-custom'), true);
  assert.equal(root.style.getPropertyValue('--cr-panel-width'), '700px');
  assert.deepEqual(JSON.parse(env.store.getItem('chess-review-size')), { preset: 'custom', width: 700 });
  env.sendFromPanel({ type: 'resize', preset: 'custom', width: 100 });
  assert.equal(root.style.getPropertyValue('--cr-panel-width'), '340px');
  assert.deepEqual(JSON.parse(env.store.getItem('chess-review-size')), { preset: 'custom', width: 340 });

  // 알 수 없는 프리셋은 무시한다
  env.sendFromPanel({ type: 'resize', preset: 'bogus', width: 500 });
  assert.equal(root.classList.contains('size-custom'), true);
  assert.equal(root.style.getPropertyValue('--cr-panel-width'), '340px');
});

test('패널 크기: 리사이저 포인터 드래그 클램핑·전체 스냅·저장·panel-size 통지', () => {
  const env = createContentEnv();
  env.toggle();
  const root = env.panel();
  const resizer = env.byId('chess-review-resizer');
  const tip = env.byId('chess-review-size-tip');
  const frame = env.frame();
  const html = env.doc.documentElement;
  assert.ok(resizer);
  assert.ok(tip);

  resizer.dispatch('pointerdown', { button: 0, pointerId: 1, clientX: 500, preventDefault() {} });
  assert.equal(root.classList.contains('resizing'), true);
  assert.equal(html.style.userSelect, 'none');
  assert.equal(html.style.cursor, 'ew-resize');
  assert.equal(resizer.capturedPointer, 1);

  resizer.dispatch('pointermove', { pointerId: 1, clientX: 500 }); // 500px
  assert.equal(root.classList.contains('size-custom'), true);
  assert.equal(root.style.getPropertyValue('--cr-panel-width'), '500px');
  assert.equal(tip.textContent, '500px');

  resizer.dispatch('pointermove', { pointerId: 1, clientX: 950 }); // 50px → 최소 340px
  assert.equal(root.style.getPropertyValue('--cr-panel-width'), '340px');
  assert.equal(tip.textContent, '340px');

  resizer.dispatch('pointermove', { pointerId: 1, clientX: 400 }); // 600px
  assert.equal(root.style.getPropertyValue('--cr-panel-width'), '600px');

  resizer.dispatch('pointermove', { pointerId: 1, clientX: 10 }); // 왼쪽 16px 이내 → 전체
  assert.equal(root.classList.contains('size-full'), true);
  assert.equal(root.classList.contains('size-custom'), false);
  assert.equal(root.style.getPropertyValue('--cr-panel-width'), '');
  assert.equal(tip.textContent, '전체');

  resizer.dispatch('pointerup', { pointerId: 1 });
  assert.equal(root.classList.contains('resizing'), false);
  assert.equal(html.style.userSelect, '');
  assert.equal(html.style.cursor, '');
  assert.deepEqual(JSON.parse(env.store.getItem('chess-review-size')), { preset: 'full', width: null });
  assert.equal(env.store.getItem('chess-review-wide'), '1');
  assert.deepEqual(plain(frame.contentWindow.messages.at(-1).msg), {
    source: 'chess-review-host',
    type: 'panel-size',
    panelSize: { preset: 'full', width: null },
    wide: true,
  });

  // 두 번째 드래그: custom 600px 저장, wide 플래그는 0
  resizer.dispatch('pointerdown', { button: 0, pointerId: 2, clientX: 500, preventDefault() {} });
  resizer.dispatch('pointermove', { pointerId: 2, clientX: 400 });
  resizer.dispatch('pointerup', { pointerId: 2 });
  assert.deepEqual(JSON.parse(env.store.getItem('chess-review-size')), { preset: 'custom', width: 600 });
  assert.equal(env.store.getItem('chess-review-wide'), '0');
  const last = frame.contentWindow.messages.at(-1).msg;
  assert.equal(last.type, 'panel-size');
  assert.deepEqual(plain(last.panelSize), { preset: 'custom', width: 600 });
  assert.equal(last.wide, false);
});

test('패널 크기: 리사이저 더블클릭 순환과 드래그 중 패널 제거 시 스타일 복원', () => {
  const env = createContentEnv();
  env.toggle();
  const root = env.panel();
  const resizer = env.byId('chess-review-resizer');
  const html = env.doc.documentElement;

  for (const preset of ['medium', 'wide', 'full', 'narrow']) {
    resizer.dispatch('dblclick', {});
    assert.equal(root.classList.contains('size-' + preset), true, preset);
    assert.deepEqual(JSON.parse(env.store.getItem('chess-review-size')), { preset, width: null });
    assert.equal(env.store.getItem('chess-review-wide'), preset === 'wide' || preset === 'full' ? '1' : '0');
  }

  resizer.dispatch('pointerdown', { button: 0, pointerId: 3, clientX: 700, preventDefault() {} });
  resizer.dispatch('pointermove', { pointerId: 3, clientX: 400 });
  assert.equal(root.classList.contains('resizing'), true);
  assert.equal(html.style.userSelect, 'none');
  assert.equal(html.style.cursor, 'ew-resize');

  env.setResult(null); // 진행 중 대국 화면처럼 바뀌면 check()가 패널을 내린다
  env.toggle();
  assert.equal(env.panel(), null);
  assert.equal(html.style.userSelect, '');
  assert.equal(html.style.cursor, '');
  assert.equal(root.classList.contains('resizing'), false);

  // 제거 뒤 옛 핸들로 들어오는 포인터 이벤트는 상태를 바꾸지 않는다
  resizer.dispatch('pointermove', { pointerId: 3, clientX: 250 });
  assert.deepEqual(JSON.parse(env.store.getItem('chess-review-size')), { preset: 'narrow', width: null });
});

test('패널 크기: 리사이저 키보드 조절(좌우 32px, Home/End)과 페이지 방향키 충돌 방지', () => {
  const env = createContentEnv();
  env.toggle();
  const root = env.panel();
  const resizer = env.byId('chess-review-resizer');
  const frame = env.frame();
  const press = (key) => {
    const event = {
      key,
      target: resizer,
      prevented: false,
      stopped: false,
      preventDefault() { event.prevented = true; },
      stopPropagation() { event.stopped = true; },
    };
    resizer.dispatch('keydown', event);
    return event;
  };

  const first = press('ArrowLeft'); // 420 + 32 = 452
  assert.equal(first.prevented, true);
  assert.equal(first.stopped, true);
  assert.deepEqual(JSON.parse(env.store.getItem('chess-review-size')), { preset: 'custom', width: 452 });
  assert.equal(root.style.getPropertyValue('--cr-panel-width'), '452px');

  press('ArrowRight'); // 420
  assert.equal(root.style.getPropertyValue('--cr-panel-width'), '420px');
  press('ArrowRight'); // 388
  press('ArrowRight'); // 356
  press('ArrowRight'); // 340
  press('ArrowRight'); // 340 (최소값 유지)
  assert.equal(root.style.getPropertyValue('--cr-panel-width'), '340px');

  press('Home');
  assert.equal(root.classList.contains('size-full'), true);
  assert.deepEqual(JSON.parse(env.store.getItem('chess-review-size')), { preset: 'full', width: null });

  press('End');
  assert.equal(root.classList.contains('size-narrow'), true);
  assert.deepEqual(JSON.parse(env.store.getItem('chess-review-size')), { preset: 'narrow', width: null });

  // 호스트 페이지의 전역 방향키 핸들러가 리사이저 키를 가로채 패널로 보내지 않는다
  let prevented = 0;
  for (const fn of env.win.listeners.keydown || []) {
    fn({
      key: 'ArrowLeft',
      target: resizer,
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      preventDefault() { prevented++; },
      stopImmediatePropagation() {},
    });
  }
  assert.equal(prevented, 0);
  assert.equal(frame.contentWindow.messages.some(entry => entry.msg.type === 'key'), false);
});
