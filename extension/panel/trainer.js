import { CLASS_INFO, TRAIN_CLASSES, uciLineToSan } from './analysis.js';
import { isChesuni, trainerCopy } from './personas.js';
import { createAvatarStage, preloadAvatars } from './avatar.js';

const SIDES = [
  { id: 'all', label: '전체' },
  { id: 'w', label: '백' },
  { id: 'b', label: '흑' },
];

const IN_PROGRESS_MESSAGE = '분석이 진행 중입니다. 실수가 감지되면 바로 훈련을 시작할 수 있습니다.';
const NO_MISTAKES_MESSAGE = '🎉 선택한 쪽에 실수·블런더가 없습니다! 훌륭한 대국입니다.';

function josa(word, batchim, noBatchim) {
  const s = String(word || '').replace(/[+#?!]+$/g, '');
  if (!s) return noBatchim;
  const code = s.charCodeAt(s.length - 1);
  if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 ? batchim : noBatchim;
  return noBatchim;
}

export function createTrainer(containerEl, hooks = {}) {
  let onTab = false;
  let side = 'all';
  let items = [];
  let idx = 0;
  let solved = false;
  let revealed = false;
  let hint = null; // hint square, e.g. 'e2'
  let feedback = null; // { ok: boolean, text: string }
  let doneAll = false;
  let correct = 0;
  let lastTrainerKey = '';
  let boundGame = null;
  const solvedSet = new Set();
  const doneSet = new Set();
  const trainerAvatar = createAvatarStage({ size: 'trainer' });

  const getGame = () => hooks.getGame?.() || null;
  const getEvals = () => hooks.getEvals?.() || [];
  const getJudged = () => hooks.getJudged?.() || [];
  const analysisDone = () => !!hooks.isAnalysisDone?.();
  const getPersona = () => hooks.getPersona?.() || 'default';

  function collectItems() {
    const game = getGame();
    if (!game || !Array.isArray(game.moves)) return [];
    const judged = getJudged();
    const out = [];
    for (let i = 0; i < game.moves.length; i++) {
      const j = judged[i];
      const move = game.moves[i];
      if (!j || !move || !TRAIN_CLASSES.has(j.cls)) continue;
      if (side !== 'all' && move.color !== side) continue;
      out.push({ ply: i + 1, move, j, best: getEvals()[i]?.bestmove });
    }
    return out;
  }

  function currentItem() {
    return items[idx] || null;
  }

  function bestUciFor(item) {
    if (!item) return null;
    const ev = getEvals()[item.ply - 1];
    if (!ev) return null;
    return ev.bestmove || (Array.isArray(ev.pv) && ev.pv[0]) || null;
  }

  function secondUciFor(ev) {
    if (!ev || !ev.second) return null;
    return ev.second.bestmove || (Array.isArray(ev.second.pv) && ev.second.pv[0]) || null;
  }

  function bestSanFor(item, bestUci) {
    if (!bestUci) return '';
    const game = getGame();
    const fen = game && Array.isArray(game.positions) ? game.positions[item.ply - 1] : null;
    if (fen) {
      const line = uciLineToSan(fen, [bestUci], 1);
      if (line.length) return line[0];
    }
    return bestUci;
  }

  function countSolvedInItems() {
    let n = 0;
    for (const item of items) {
      if (solvedSet.has(item.ply)) n++;
    }
    return n;
  }

  function forgetRemovedSolved() {
    const plies = new Set(items.map((item) => item.ply));
    for (const ply of [...solvedSet]) {
      if (!plies.has(ply)) solvedSet.delete(ply);
    }
    for (const ply of [...doneSet]) {
      if (!plies.has(ply)) doneSet.delete(ply);
    }
    correct = countSolvedInItems();
  }

  function isActive() {
    return onTab && !doneAll && !!currentItem();
  }

  function isMasking() {
    return isActive() && !solved && !revealed;
  }

  function mistakeCount() {
    if (!getGame()) return 0;
    const judged = getJudged();
    let n = 0;
    for (const j of judged) {
      if (j && TRAIN_CLASSES.has(j.cls)) n++;
    }
    return n;
  }

  function loadItem(nextIdx) {
    const item = items[nextIdx];
    if (!item) return;
    idx = nextIdx;
    solved = false;
    revealed = false;
    hint = null;
    feedback = null;
    doneAll = false;
    hooks.goToPuzzle?.(item.ply, {});
    render();
  }

  function restart() {
    solvedSet.clear();
    doneSet.clear();
    correct = 0;
    doneAll = false;
    solved = false;
    revealed = false;
    hint = null;
    feedback = null;
    boundGame = getGame();
    items = collectItems();
    lastTrainerKey = '';
    if (items.length) {
      idx = 0;
      loadItem(0);
    } else {
      render();
    }
  }

  function enter() {
    onTab = true;
    const game = getGame();
    const sameGame = !!game && boundGame === game;
    if (!sameGame) {
      boundGame = game;
      items = collectItems();
      idx = 0;
      solved = false;
      revealed = false;
      hint = null;
      feedback = null;
      doneAll = false;
      correct = 0;
      solvedSet.clear();
      doneSet.clear();
      lastTrainerKey = '';
      if (items.length) loadItem(0);
      else render();
      return;
    }

    // 같은 대국으로 돌아온 경우: 풀었던 기록과 현재 문제를 유지한 채 목록만 최신화한다.
    const prevPly = items[idx] ? items[idx].ply : null;
    items = collectItems();
    forgetRemovedSolved();

    if (!items.length) {
      idx = 0;
      doneAll = false;
      solved = false;
      revealed = false;
      hint = null;
      feedback = null;
      render();
      return;
    }

    if (doneAll) {
      const unfinishedIdx = items.findIndex((item) => !doneSet.has(item.ply));
      if (unfinishedIdx === -1) {
        render();
        return;
      }
      doneAll = false;
      solved = false;
      revealed = false;
      hint = null;
      feedback = null;
      idx = unfinishedIdx;
      const item = currentItem();
      if (item) hooks.goToPuzzle?.(item.ply, {});
      render();
      return;
    }

    let nextIdx = prevPly === null ? -1 : items.findIndex((item) => item.ply === prevPly);
    if (nextIdx === -1) nextIdx = Math.min(idx, items.length - 1);
    idx = Math.max(0, nextIdx);
    correct = countSolvedInItems();

    const item = currentItem();
    if (item) {
      let opts = {};
      if (revealed) {
        const best = bestUciFor(item);
        if (best) opts = { revealArrow: { from: best.slice(0, 2), to: best.slice(2, 4) } };
      } else if (hint) {
        opts = { hintSquare: hint };
      }
      hooks.goToPuzzle?.(item.ply, opts);
    }
    render();
  }

  function leave() {
    if (!onTab) return;
    const cur = currentItem();
    onTab = false;
    if (!doneAll && cur) hooks.exitPuzzle?.(cur.ply);
  }

  function reset() {
    onTab = false;
    boundGame = null;
    side = 'all';
    items = [];
    idx = 0;
    solved = false;
    revealed = false;
    hint = null;
    feedback = null;
    doneAll = false;
    correct = 0;
    solvedSet.clear();
    doneSet.clear();
    trainerAvatar.reset();
    lastTrainerKey = '';
    if (containerEl) containerEl.replaceChildren();
  }

  function refresh() {
    const nextItems = collectItems();
    if (!onTab) {
      items = nextItems;
      return;
    }

    const prevItems = items;
    items = nextItems;

    if (doneAll) {
      forgetRemovedSolved();
      const unfinished = items.find((item) => !doneSet.has(item.ply));
      if (unfinished) {
        doneAll = false;
        solved = false;
        revealed = false;
        hint = null;
        feedback = null;
        const nextIdx = items.indexOf(unfinished);
        hooks.goToPuzzle?.(unfinished.ply, {});
        idx = nextIdx;
        render();
      } else {
        render();
      }
      return;
    }

    const prevItem = prevItems[idx] || null;
    if (prevItem) {
      const sameIdx = items.findIndex((item) => item.ply === prevItem.ply);
      if (sameIdx !== -1) {
        // 재분석으로 정답이 바뀌면 이미 열린 힌트와 정답 화살표도 맞춘다.
        idx = sameIdx;
        correct = countSolvedInItems();
        const best = items[idx].best;
        if (best && prevItem.best !== best && !solved) {
          if (revealed) showAnswer(items[idx], best);
          else {
            feedback = null;
            if (hint) {
              hint = best.slice(0, 2);
              hooks.goToPuzzle?.(items[idx].ply, { hintSquare: hint });
            }
          }
        }
        render();
        return;
      }

      // 보던 문제가 재판정으로 사라졌다.
      const prevIdx = idx;
      solved = false;
      revealed = false;
      hint = null;
      feedback = null;
      forgetRemovedSolved();
      if (items.length) {
        idx = Math.min(prevIdx, items.length - 1);
        const item = items[idx];
        hooks.goToPuzzle?.(item.ply, {});
        render();
      } else {
        idx = 0;
        hooks.exitPuzzle?.(prevItem.ply);
        render();
      }
      return;
    }

    // 분석 중이라 비어 있던 목록에 새 실수가 들어왔다.
    if (items.length) {
      idx = 0;
      solved = false;
      revealed = false;
      hint = null;
      feedback = null;
      doneAll = false;
      correct = countSolvedInItems();
      hooks.goToPuzzle?.(items[0].ply, {});
    }
    render();
  }

  function showHint() {
    const item = currentItem();
    if (!item || solved || revealed) return;
    const best = bestUciFor(item);
    if (!best) return;
    // 오답 직후에도 코치가 바로 힌트 대사와 표정으로 바뀌게 한다.
    if (feedback && !feedback.ok) feedback = null;
    hint = best.slice(0, 2);
    hooks.onHint?.(hint);
    hooks.goToPuzzle?.(item.ply, { hintSquare: hint });
    render();
  }

  function reveal() {
    const item = currentItem();
    if (!item || solved || revealed) return;
    const best = bestUciFor(item);
    if (!best) return;
    showAnswer(item, best);
    render();
  }

  function showAnswer(item, best) {
    const bestSan = bestSanFor(item, best);
    revealed = true;
    hint = null;
    doneSet.add(item.ply);
    feedback = { ok: true, text: `정답은 ${bestSan}입니다.` };
    hooks.goToPuzzle?.(item.ply, {
      revealArrow: { from: best.slice(0, 2), to: best.slice(2, 4) },
    });
  }

  function nextUnfinishedIndex(fromIdx) {
    for (let i = fromIdx + 1; i < items.length; i++) {
      if (!doneSet.has(items[i].ply)) return i;
    }
    for (let i = 0; i <= fromIdx && i < items.length; i++) {
      if (!doneSet.has(items[i].ply)) return i;
    }
    return -1;
  }

  function advance() {
    const cur = currentItem();
    if (!cur) return;
    const nextIdx = nextUnfinishedIndex(idx);
    if (nextIdx !== -1) {
      loadItem(nextIdx);
      return;
    }
    doneAll = items.every((item) => doneSet.has(item.ply));
    solved = false;
    revealed = false;
    hint = null;
    feedback = null;
    hooks.onHint?.(null);
    hooks.exitPuzzle?.(cur.ply);
    render();
  }

  function skip() {
    const item = currentItem();
    if (!item) return;
    doneSet.add(item.ply);
    advance();
  }

  function changeSide(nextSide) {
    if (nextSide === side) return;
    const prev = currentItem();
    const wasPuzzle = onTab && !doneAll && !!prev;
    side = nextSide;
    boundGame = getGame();
    items = collectItems();
    idx = 0;
    solved = false;
    revealed = false;
    hint = null;
    feedback = null;
    doneAll = false;
    correct = 0;
    solvedSet.clear();
    doneSet.clear();
    if (onTab) {
      if (items.length) {
        loadItem(0);
      } else {
        if (wasPuzzle && prev) hooks.exitPuzzle?.(prev.ply);
        render();
      }
    } else {
      render();
    }
  }

  function handleMove(made) {
    if (!onTab || doneAll || solved || revealed) return false;
    const item = currentItem();
    if (!item || !made || !made.move) return false;

    const lan = made.move.lan;
    const evBefore = getEvals()[item.ply - 1];
    const bestUci = evBefore && (evBefore.bestmove || (Array.isArray(evBefore.pv) && evBefore.pv[0]));
    const secondUci = secondUciFor(evBefore);
    const gap = item.j ? item.j.secondGap : null;

    const isBest = !!bestUci && lan === bestUci;
    const isSecond = !!secondUci && lan === secondUci && (gap === null || gap === undefined || gap < 4);

    if (isBest || isSecond) {
      if (!solvedSet.has(item.ply)) {
        solvedSet.add(item.ply);
        correct++;
      }
      solved = true;
      revealed = false;
      hint = null;
      hooks.onHint?.(null);
      doneSet.add(item.ply);
      feedback = {
        ok: true,
        text: isBest
          ? `정답입니다! 최선수 ${made.move.san}를 찾았습니다.`
          : `정답입니다! ${made.move.san}도 최선과 동등한 좋은 수입니다.`,
      };
      hooks.playSound?.('correct');
      render();
      return true;
    }

    const isPlayedMistake = !!item.move && lan === item.move.lan;
    if (isPlayedMistake) {
      feedback = {
        ok: false,
        text: '실전에서 뒀던 실수와 같은 수입니다! 다른 더 좋은 수를 찾아보세요.',
      };
    } else {
      feedback = {
        ok: false,
        text: `${made.move.san} 수는 최선과 다릅니다. 다시 시도하거나 힌트를 확인해 보세요.`,
      };
    }
    hooks.playSound?.('wrong');
    // 오답이면 판을 실수 직전 자리로 되돌리고, 보던 힌트가 있으면 유지한다.
    hooks.goToPuzzle?.(item.ply, hint ? { hintSquare: hint } : {});
    render();
    return true;
  }

  function makeButton(doc, className, text, onClick) {
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = className;
    btn.textContent = text;
    btn.addEventListener('click', onClick);
    return btn;
  }

  function buildCoachBlock(doc, persona) {
    let kind = 'prompt';
    let vars = {};
    if (doneAll) kind = 'done';
    else if (solved) kind = 'correct';
    else if (feedback && !feedback.ok) kind = 'wrong';
    else if (hint) {
      kind = 'hint';
      vars = { square: hint };
    }
    const copy = trainerCopy(persona, kind, { ...vars, idx });
    if (!copy || revealed) return null;

    const forceAnimate = kind !== 'prompt';
    trainerAvatar.update(copy.mood, { sprite: copy.sprite || copy.mood, forceAnimate });

    const wrap = doc.createElement('div');
    wrap.className = 'train-coach';
    wrap.append(trainerAvatar.el);

    const line = doc.createElement('div');
    line.className = 'train-coach-line';
    const name = doc.createElement('div');
    name.className = 'coach-name';
    name.textContent = persona === 'chesuni-spicy' ? '체순이 · 매운맛' : '체순이';
    const text = doc.createElement('div');
    text.className = 'train-coach-text';
    text.textContent = copy.text;
    line.append(name, text);
    wrap.append(line);
    return wrap;
  }

  function render() {
    if (!containerEl) return;
    const doc = containerEl.ownerDocument || globalThis.document;
    const persona = getPersona();
    const cur = currentItem();
    const doneCount = items.filter((item) => doneSet.has(item.ply)).length;
    // 같은 상태가 백그라운드 갱신으로 다시 들어오면 DOM과 아바타를 붙였다 떼지 않는다.
    const renderKey = JSON.stringify([
      side, idx, doneAll, solved, revealed, hint, correct, doneCount,
      feedback && [feedback.ok, feedback.text],
      items.length,
      cur && [cur.ply, cur.move && cur.move.san, cur.j && [cur.j.cls, cur.j.secondGap], cur.best],
      isChesuni(persona) ? persona : '',
      analysisDone(),
    ]);
    if (renderKey === lastTrainerKey) return;
    lastTrainerKey = renderKey;
    containerEl.replaceChildren();

    // 상단: 쪽 필터 + 진행 상황
    const head = doc.createElement('div');
    head.className = 'train-head';

    const sides = doc.createElement('div');
    sides.className = 'train-sides';
    for (const s of SIDES) {
      const btn = makeButton(
        doc,
        `seg-opt${side === s.id ? ' active' : ''}`,
        s.label,
        () => changeSide(s.id),
      );
      btn.dataset.side = s.id;
      btn.setAttribute('aria-pressed', side === s.id ? 'true' : 'false');
      sides.append(btn);
    }
    head.append(sides);

    const progress = doc.createElement('div');
    progress.className = 'progress-line';
    const progressText = doc.createElement('span');
    if (!items.length) progressText.textContent = `실수 0 / 0 · 정답 ${correct}`;
    else if (doneAll) progressText.textContent = `실수 ${items.length} / ${items.length} · 정답 ${correct}`;
    else progressText.textContent = `완료 ${doneCount} / ${items.length} · 정답 ${correct}`;
    progress.append(progressText);
    head.append(progress);
    containerEl.append(head);

    const bar = doc.createElement('div');
    bar.className = 'bar';
    const fill = doc.createElement('div');
    const pct = items.length ? Math.min(100, (doneCount / items.length) * 100) : 0;
    fill.style.width = `${pct}%`;
    fill.style.height = '100%';
    fill.style.borderRadius = 'inherit';
    fill.style.background = 'linear-gradient(90deg, #6ea33e, var(--accent-hi))';
    fill.style.transition = 'width 0.2s linear';
    bar.append(fill);
    containerEl.append(bar);

    if (isChesuni(persona)) {
      preloadAvatars();
      if (items.length) {
        const coachBlock = buildCoachBlock(doc, persona);
        if (coachBlock) containerEl.append(coachBlock);
      }
    } else {
      trainerAvatar.reset();
    }

    if (!items.length) {
      const done = doc.createElement('div');
      done.className = 'train-done';
      done.textContent = analysisDone() ? NO_MISTAKES_MESSAGE : IN_PROGRESS_MESSAGE;
      containerEl.append(done);
      return;
    }

    if (doneAll) {
      const done = doc.createElement('div');
      done.className = 'train-done';
      const summary = doc.createElement('span');
      summary.textContent = `훈련 완료! ${items.length}문제 중 ${correct}문제 정답`;
      done.append(summary, makeButton(doc, 'primary', '처음부터 다시 훈련', restart));
      containerEl.append(done);
      return;
    }

    const item = currentItem();
    if (!item) return;

    const prompt = doc.createElement('div');
    prompt.className = 'train-prompt';
    const turn = item.move.color === 'w' ? '백' : '흑';
    prompt.textContent = `${item.move.number}${item.move.color === 'w' ? '.' : '…'} (${turn} 차례) 더 좋은 수를 찾아보세요`;
    containerEl.append(prompt);

    const sub = doc.createElement('div');
    sub.className = 'train-sub';
    const clsLabel = CLASS_INFO[item.j.cls]?.label || item.j.cls;
    sub.textContent = `실전에서는 ${item.move.san} (${clsLabel})${josa(clsLabel, '을', '를')} 뒀습니다.`;
    containerEl.append(sub);

    if (feedback) {
      const box = doc.createElement('div');
      box.className = `feedback ${feedback.ok ? 'ok' : 'bad'}`;
      box.setAttribute('aria-live', 'polite');
      box.textContent = feedback.text;
      containerEl.append(box);
    }

    if (hint) {
      const hintLine = doc.createElement('div');
      hintLine.className = 'hint';
      hintLine.textContent = `힌트: ${hint} 칸의 기물을 옮겨 보세요.`;
      containerEl.append(hintLine);
    }

    const actions = doc.createElement('div');
    actions.className = 'train-actions';
    if (!solved && !revealed) {
      actions.append(
        makeButton(doc, 'ghost', '💡 힌트', showHint),
        makeButton(doc, 'ghost', '정답 보기', reveal),
        makeButton(doc, 'ghost', '건너뛰기', skip),
      );
    } else {
      const label = nextUnfinishedIndex(idx) !== -1 ? '다음 실수 ▶' : '결과 보기';
      actions.append(makeButton(doc, 'primary', label, advance));
    }
    containerEl.append(actions);
  }

  return {
    isActive,
    isMasking,
    mistakeCount,
    enter,
    leave,
    reset,
    refresh,
    handleMove,
  };
}
