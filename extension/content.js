// chess.com 페이지에서 "게임이 끝났는지"만 지켜보다가, 끝나면 수 목록을 읽어 복기 패널을 띄운다.
// 진행 중인 대국에서는 아무것도 하지 않고, 새 대국이 시작되면 패널(엔진 포함)을 바로 내린다.
//
// chess.com의 DOM 구조에 기대는 코드는 전부 이 파일의 SELECTORS 와 read* 함수에 모여 있다.
// 사이트가 개편돼서 안 뜨면 여기만 고치면 된다. (2026-11 기준 확인)

(() => {
  if (window.__chessReviewLoaded) return;
  window.__chessReviewLoaded = true;

  const api = globalThis.browser ?? globalThis.chrome;

  const SELECTORS = {
    ply: '.main-line-row .node.main-line-ply',
    plyText: '.node-highlight-content',
    result: '.main-line-row.result-row .game-result, .move-list .game-result',
    gameOverModal: '.game-over-modal-header-component',
    board: 'wc-chess-board, chess-board',
    username: '.cc-user-username-component, [data-test-element="user-tagline-username"]',
  };

  const RESULT_RE = /^(1-0|0-1|1\/2-1\/2|½-½)$/;
  const onGamePage = () => /^\/(game|play)(\/|$)/.test(location.pathname);

  // 기물 아이콘 표기(figurine)를 켠 계정은 기물 글자가 아이콘의 data-figurine 에 들어 있다.
  // 속성이 없으면 아이콘 클래스 이름(knight-white 등)에서 기물을 알아낸다.
  const PIECE_BY_CLASS = [['knight', 'N'], ['bishop', 'B'], ['rook', 'R'], ['queen', 'Q'], ['king', 'K']];

  function figurineOf(el) {
    if (el.hasAttribute('data-figurine')) return el.getAttribute('data-figurine');
    const cls = typeof el.className === 'string' ? el.className : '';
    if (!/icon-font-chess|figurine/.test(cls)) return null;
    const hit = PIECE_BY_CLASS.find(([name]) => cls.includes(name));
    return hit ? hit[1] : null;
  }

  function textWithFigurines(node) {
    let out = '';
    for (const child of node.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) out += child.textContent;
      else if (child.nodeType === Node.ELEMENT_NODE) out += figurineOf(child) ?? textWithFigurines(child);
    }
    return out;
  }

  function readMoves() {
    return Array.from(document.querySelectorAll(SELECTORS.ply), (node) =>
      textWithFigurines(node.querySelector(SELECTORS.plyText) || node).trim(),
    ).filter(Boolean);
  }

  function readResult() {
    const text = document.querySelector(SELECTORS.result)?.textContent.trim() || '';
    return RESULT_RE.test(text) ? text.replace('½-½', '1/2-1/2') : '';
  }

  function readPlayers() {
    const name = (side) =>
      document.querySelector(`.player-${side}`)?.querySelector(SELECTORS.username)?.textContent.trim() || '';
    const flipped = !!document.querySelector(SELECTORS.board)?.classList.contains('flipped');
    const top = name('top');
    const bottom = name('bottom');
    return flipped ? { white: top, black: bottom, flipped } : { white: bottom, black: top, flipped };
  }

  // ---------- 사이트 기록으로 기보 받기 ----------
  // 화면 글자는 표기 설정(기물 아이콘 등)에 따라 달라져서, 게임 번호가 있으면 chess.com이 주는 기록을 쓴다.
  // 끝난 게임으로 확인된 뒤에만 부른다.

  const TCN = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!?{~}(^)[_]@#$,./&-*++=';
  const sq = (i) => 'abcdefgh'[i % 8] + (Math.floor(i / 8) + 1);

  // chess.com의 수 목록 부호(두 글자에 한 수)를 e2e4 꼴로 푼다.
  function decodeMoveList(text) {
    const out = [];
    for (let i = 0; i + 1 < text.length; i += 2) {
      const from = TCN.indexOf(text[i]);
      let to = TCN.indexOf(text[i + 1]);
      if (from < 0 || from > 63 || to < 0) return null;
      let promo = '';
      if (to > 63) {
        promo = 'qnrbkp'[Math.floor((to - 64) / 3)];
        to = from + (from < 16 ? -8 : 8) + ((to - 1) % 3) - 1;
      }
      out.push(sq(from) + sq(to) + promo);
    }
    return out;
  }

  // 주소에서 게임 번호를 찾는다: /game/live/123, /game/daily/123, /game/123, /analysis/game/live/123, /live/game/123
  function gameRef() {
    const m = location.pathname.match(/(?:^|\/)(?:game\/(?:(live|daily)\/)?(\d+)|(live|daily)\/game\/(\d+))/);
    return m ? { kind: m[1] || m[3] || null, id: m[2] || m[4] } : null;
  }

  // 주소에 번호가 없을 때(/play/online 등): 페이지 안의 게임 링크가 전부 한 게임을 가리키면 그 번호를 쓴다.
  function gameRefFromLinks() {
    const found = new Map();
    for (const a of document.querySelectorAll('a[href*="/game/"]')) {
      const m = (a.getAttribute('href') || '').match(/\/game\/(live|daily)\/(\d+)/);
      if (m) found.set(m[2], { kind: m[1], id: m[2] });
      if (found.size > 1) return null;
    }
    return found.size === 1 ? [...found.values()][0] : null;
  }

  const recordKey = ref => (ref.kind || 'game') + ':' + ref.id;
  let retryAfter = 0;
  async function fetchRecord(ref) {
    if (Date.now() < retryAfter) return null;
    retryAfter = 0;
    for (const kind of ref.kind ? [ref.kind] : ['live', 'daily']) {
      try {
        const res = await fetch(`/callback/${kind}/game/${ref.id}`, { credentials: 'include' });
        if (res.status === 429) {
          retryAfter = Date.now() + 60000;
          return null;
        }
        if (!res.ok) continue;
        const data = await res.json();
        const g = data && data.game;
        if (g?.isFinished === false) return { playing: true };
        if (!g || !g.isFinished || typeof g.moveList !== 'string') continue;
        const uci = decodeMoveList(g.moveList);
        if (!uci || uci.length === 0) continue;
        const h = g.pgnHeaders || {};
        return { uci, sourceId: 'https://www.chess.com/game/' + kind + '/' + ref.id, white: h.White || '', black: h.Black || '', result: h.Result || '' };
      } catch {
        // 다음 종류로 넘어간다
      }
    }
    return null;
  }

  // 받은 기록은 게임 번호별로 기억한다. 끝나지 않은 게임은 RETRY_MS 에 한 번만 다시 물어본다.
  const RETRY_MS = 30000;
  const records = new Map(); // 번호 → { at, pending, rec }

  function peekRecord(ref) {
    return records.get(recordKey(ref))?.rec || null;
  }

  function requestRecord(ref, force) {
    let r = records.get(recordKey(ref));
    if (r?.rec) return Promise.resolve(r.rec);
    if (r?.pending) return r.pending;
    if (r && !force && Date.now() - r.at < RETRY_MS) return Promise.resolve(null);
    if (!r) records.set(recordKey(ref), (r = {}));
    r.at = Date.now();
    r.pending = fetchRecord(ref).then((rec) => {
      r.pending = null;
      r.at = Date.now();
      if (rec?.playing) {
        r.playing = true;
        schedule();
        return null;
      }
      if (rec) {
        r.playing = false;
        r.rec = rec;
        schedule(); // 끝난 게임으로 확인됐으니 화면을 다시 살핀다
      }
      return rec;
    });
    return r.pending;
  }

  function gameFromRecord(rec, sans) {
    const seen = readPlayers();
    return {
      sans,
      uci: rec.uci,
      sourceId: rec.sourceId,
      recordTried: true,
      result: rec.result,
      white: rec.white || seen.white,
      black: rec.black || seen.black,
      flipped: seen.flipped,
    };
  }

  let stickyKey = null; // 한 번 끝난 걸 확인한 게임
  let stickyMoves = 0; // 그때의 수 개수(수가 더 생기면 끝난 게임이 아니다)

  // 서버 조회가 실패했거나 요청 제한(429)에 걸렸을 때, 쿨다운과 백오프를 지켜 다시 확인한다.
  function scheduleRecordRetry(ref, status) {
    if (status.timer) return;
    const cooldown = Math.max(0, retryAfter - Date.now());
    const delay = Math.max(cooldown, status.retryDelay || 3000);
    status.retryDelay = Math.min(RETRY_MS, (status.retryDelay || 3000) * 2);
    status.timer = setTimeout(() => {
      status.timer = null;
      const cur = gameRef() || gameRefFromLinks();
      const entry = records.get(recordKey(ref));
      if (!cur || recordKey(cur) !== recordKey(ref) || !entry || entry.rec) return;
      requestRecord(ref, true).then(schedule);
    }, delay);
  }

  // unknown은 대국 화면이지만 아직 종료 여부를 확인할 수 없는 상태다.
  // 게임 번호가 있으면 사이트 기록이 "끝났다"고 확인한 경우에만 끝난 것으로 보고,
  // 번호를 찾지 못하면 실제 수 목록과 명백한 종료 결과가 함께 있을 때만 끝난 것으로 본다.
  function readState() {
    const urlRef = gameRef();
    const ref = urlRef || gameRefFromLinks();
    const page = onGamePage() || !!ref;
    const sans = page ? readMoves() : [];
    const rec = ref ? peekRecord(ref) : null;
    const status = ref ? records.get(recordKey(ref)) : null;

    if (sans.length === 0) {
      // 수 목록을 못 읽는 화면(구조가 다른 보기 등)이라도 기록이 있으면 그걸로 띄운다.
      if (rec) return { kind: 'finished', key: 'game|' + recordKey(ref), moves: 0, game: gameFromRecord(rec, []) };
      if (ref) requestRecord(ref);
      // 대국 화면이 로딩 중이거나 기록 확인에 실패하면 수동 패널도 닫는다.
      return { kind: page ? 'unknown' : 'none' };
    }

    const result = readResult();
    const modal = document.querySelector(SELECTORS.gameOverModal);
    const finishedUI = !!result || !!modal;

    if (ref && status?.playing) {
      // 서버가 진행 중이라고 답한 대국은 화면에 이전 결과가 남아 있어도 절대 열지 않는다.
      if (finishedUI) scheduleRecordRetry(ref, status);
      return { kind: 'unknown' };
    }

    const key = ref ? 'game|' + recordKey(ref) : location.pathname + '|' + sans.join(' ');

    if (ref && !rec) {
      // 게임 번호가 있는 대국은 서버가 종료를 명시적으로 확인하기 전에는
      // 화면에 남은 이전 결과나 종료 모달만으로 끝났다고 보지 않는다.
      if (finishedUI) {
        status && (status.checkedEnd = true); // 조회 시도 기록 용도로만 쓴다
        // 쿨다운이 끝난 뒤에는 예약된 타이머가 남아 있어도 다시 확인을 시도한다.
        const cooldownOver = retryAfter > 0 && Date.now() >= retryAfter;
        if (!status?.pending && (!status?.timer || cooldownOver) && Date.now() >= retryAfter) {
          requestRecord(ref, true).then(schedule);
        }
        const current = records.get(recordKey(ref));
        if (current) scheduleRecordRetry(ref, current);
        return { kind: 'unknown' };
      }
      requestRecord(ref);
      return { kind: 'unknown' };
    }

    if (!ref) {
      // 게임 번호를 찾지 못한 화면: 빈 기보나 진행 중 기보, 종료 모달만 있는 화면은 차단한다.
      // 실제 수 목록과 명백한 종료 결과가 모두 있을 때만 허용한다.
      if (result) {
        return { kind: 'finished', key, moves: sans.length, game: { sans, result, ...readPlayers() } };
      }
      return { kind: modal ? 'unknown' : 'playing' };
    }

    // ref && rec: 서버가 끝난 게임으로 확인했다.
    return { kind: 'finished', key, moves: sans.length, game: gameFromRecord(rec, sans) };
  }

  // ---------- 패널 ----------

  const MANUAL = 'manual'; // 도구 막대 아이콘으로 연 빈 패널(기보 직접 붙여넣기)

  let root = null;
  let frame = null;
  let fab = null;
  let resizer = null;
  let sizeTip = null;
  let dragging = false;
  let dragPointerId = null;
  let currentGame = null;
  let shownKey = null; // 지금 패널에 떠 있는 게임
  let dismissedKey = null; // 사용자가 닫은 게임(다시 자동으로 열지 않는다)
  let hidden = false; // 닫기를 눌러 숨겨 둔 상태(패널과 분석 결과는 살아 있다)

  // 패널 너비: 좁게/보통/넓게/전체 프리셋과 왼쪽 드래그로 정한 임의 너비(custom).
  const SIZE_KEY = 'chess-review-size';
  const WIDE_KEY = 'chess-review-wide';
  const PANEL_PRESETS = { narrow: 420, medium: 640, wide: 980, full: null };
  const MIN_PANEL_WIDTH = 340;
  const PRESET_ORDER = ['narrow', 'medium', 'wide', 'full'];

  function clampPanelWidth(width) {
    const n = Number(width);
    if (!Number.isFinite(n)) return PANEL_PRESETS.narrow;
    return Math.max(MIN_PANEL_WIDTH, Math.min(window.innerWidth, Math.round(n)));
  }

  function readStoredPanelSize() {
    try {
      const saved = JSON.parse(localStorage.getItem(SIZE_KEY) || 'null');
      if (saved && typeof saved === 'object') {
        if (Object.prototype.hasOwnProperty.call(PANEL_PRESETS, saved.preset)) {
          return { preset: saved.preset, width: null };
        }
        if (saved.preset === 'custom' && typeof saved.width === 'number' && Number.isFinite(saved.width)) {
          return { preset: 'custom', width: clampPanelWidth(saved.width) };
        }
      }
    } catch {
      // 잘못된 저장값은 아래 기본값으로 넘어간다
    }
    try {
      if (localStorage.getItem(WIDE_KEY) === '1') {
        localStorage.setItem(SIZE_KEY, JSON.stringify({ preset: 'wide', width: null }));
        return { preset: 'wide', width: null };
      }
    } catch {
      // 저장소를 못 쓰면 기본 너비
    }
    return { preset: 'narrow', width: null };
  }

  let panelSize = readStoredPanelSize();

  function isWide() {
    return panelSize.preset === 'wide' || panelSize.preset === 'full' || (Number(panelSize.width) >= 800);
  }

  function getPublicPanelSize() {
    return { preset: panelSize.preset, width: panelSize.preset === 'custom' ? panelSize.width : null };
  }

  function applyPanelSize() {
    if (!root) return;
    const preset = panelSize.preset;
    root.classList.toggle('size-narrow', preset === 'narrow');
    root.classList.toggle('size-medium', preset === 'medium');
    root.classList.toggle('size-wide', preset === 'wide');
    root.classList.toggle('size-full', preset === 'full');
    root.classList.toggle('size-custom', preset === 'custom');
    root.classList.toggle('wide', isWide());
    if (preset === 'custom') {
      const clamped = clampPanelWidth(panelSize.width);
      panelSize.width = clamped;
      root.style.setProperty('--cr-panel-width', clamped + 'px');
    } else {
      root.style.removeProperty('--cr-panel-width');
    }
  }

  function savePanelSize() {
    try {
      localStorage.setItem(SIZE_KEY, JSON.stringify({ preset: panelSize.preset, width: panelSize.preset === 'custom' ? panelSize.width : null }));
      localStorage.setItem(WIDE_KEY, isWide() ? '1' : '0');
    } catch {
      // 저장소를 못 쓰면 이번 화면에서만 기억한다
    }
  }

  function notifyPanelSize() {
    const target = frame?.contentWindow;
    if (!target) return;
    target.postMessage({
      source: 'chess-review-host',
      type: 'panel-size',
      panelSize: getPublicPanelSize(),
      wide: isWide(),
    }, '*');
  }

  function stopDrag() {
    dragging = false;
    dragPointerId = null;
    root?.classList.remove('resizing');
    const html = document.documentElement;
    if (html) {
      html.style.userSelect = '';
      html.style.cursor = '';
    }
  }

  const sound = globalThis.chessReviewSound;
  // 패널이 떠 있는 동안 이 페이지에서 누른 것도 소리 허용으로 쓴다(방향키로 넘길 때 소리를 여기서 낸다).
  if (sound) sound.watch(window, () => !!frame && !hidden);

  function removePanel() {
    stopDrag();
    root?.remove();
    root = frame = resizer = sizeTip = null;
    shownKey = null;
    hidden = false;
  }

  function setHidden(value) {
    hidden = value;
    if (root) root.style.display = value ? 'none' : '';
  }

  function removeFab() {
    fab?.remove();
    fab = null;
  }

  function showFab(onClick) {
    removeFab();
    fab = document.createElement('button');
    fab.id = 'chess-review-fab';
    fab.type = 'button';
    fab.textContent = '복기';
    fab.addEventListener('click', onClick);
    document.documentElement.append(fab);
  }

  // game 이 null 이면 패널이 기보 입력 화면으로 뜬다.
  function openPanel(game, key) {
    removePanel();
    removeFab();
    currentGame = game;
    shownKey = key;

    root = document.createElement('div');
    root.id = 'chess-review-root';

    resizer = document.createElement('div');
    resizer.id = 'chess-review-resizer';
    resizer.setAttribute('role', 'separator');
    resizer.setAttribute('aria-orientation', 'vertical');
    resizer.setAttribute('aria-label', '패널 너비 조절 (드래그 또는 좌우 화살표, 더블클릭으로 단계 전환)');
    resizer.tabIndex = 0;

    sizeTip = document.createElement('div');
    sizeTip.id = 'chess-review-size-tip';
    sizeTip.setAttribute('aria-hidden', 'true');

    const currentWidth = () => {
      if (panelSize.preset === 'custom') return clampPanelWidth(panelSize.width);
      if (panelSize.preset === 'full') return window.innerWidth;
      return clampPanelWidth(PANEL_PRESETS[panelSize.preset] ?? PANEL_PRESETS.narrow);
    };

    const showSizeTip = () => {
      if (!sizeTip) return;
      if (panelSize.preset === 'full') sizeTip.textContent = '전체';
      else if (panelSize.preset === 'custom') sizeTip.textContent = Math.round(panelSize.width) + 'px';
      else sizeTip.textContent = currentWidth() + 'px';
    };

    resizer.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 && e.pointerType !== 'touch') return;
      dragging = true;
      dragPointerId = e.pointerId ?? null;
      resizer.setPointerCapture?.(e.pointerId);
      root.classList.add('resizing');
      document.documentElement.style.userSelect = 'none';
      document.documentElement.style.cursor = 'ew-resize';
      showSizeTip();
      e.preventDefault?.();
    });

    resizer.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      if (dragPointerId !== null && e.pointerId !== undefined && e.pointerId !== dragPointerId) return;
      const raw = Math.round(window.innerWidth - e.clientX);
      if (window.innerWidth - raw <= 16) {
        panelSize = { preset: 'full', width: null };
        if (sizeTip) sizeTip.textContent = '전체';
      } else {
        const clamped = clampPanelWidth(raw);
        panelSize = { preset: 'custom', width: clamped };
        if (sizeTip) sizeTip.textContent = clamped + 'px';
      }
      applyPanelSize();
    });

    const endDrag = (e) => {
      if (!dragging) return;
      if (dragPointerId !== null && e?.pointerId !== undefined && e.pointerId !== dragPointerId) return;
      stopDrag();
      savePanelSize();
      notifyPanelSize();
    };
    resizer.addEventListener('pointerup', endDrag);
    resizer.addEventListener('pointercancel', endDrag);

    resizer.addEventListener('dblclick', () => {
      let next;
      if (panelSize.preset === 'custom') {
        const width = Number(panelSize.width) || 0;
        next = width < 530 ? 'medium' : width < 810 ? 'wide' : width < 1120 ? 'full' : 'narrow';
      } else {
        const i = PRESET_ORDER.indexOf(panelSize.preset);
        next = PRESET_ORDER[(i + 1) % PRESET_ORDER.length];
      }
      panelSize = { preset: next, width: null };
      applyPanelSize();
      savePanelSize();
      notifyPanelSize();
    });

    resizer.addEventListener('keydown', (e) => {
      const key = e.key;
      if (key === 'ArrowLeft') {
        panelSize = { preset: 'custom', width: clampPanelWidth(currentWidth() + 32) };
      } else if (key === 'ArrowRight') {
        panelSize = { preset: 'custom', width: clampPanelWidth(currentWidth() - 32) };
      } else if (key === 'Home') {
        panelSize = { preset: 'full', width: null };
      } else if (key === 'End') {
        panelSize = { preset: 'narrow', width: null };
      } else {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      applyPanelSize();
      savePanelSize();
      notifyPanelSize();
    });

    frame = document.createElement('iframe');
    frame.title = '체스 복기';
    frame.allow = 'autoplay';
    frame.src = api.runtime.getURL('panel/index.html?embed=1');
    root.append(resizer, sizeTip, frame);
    applyPanelSize();
    document.documentElement.append(root);
  }

  // 닫기: 패널을 없애지 않고 숨긴다. 분석 결과와 보던 자리가 남아서 다시 열면 바로 이어진다.
  // (새 대국이 시작되면 check() 가 숨겨 둔 패널까지 완전히 없앤다.)
  function closePanel() {
    if (!root) return;
    if (shownKey === MANUAL) return removePanel(); // 직접 연 빈 패널은 남길 게 없다
    setHidden(true);
    dismissedKey = shownKey;
    showFab(reopenPanel);
  }

  function reopenPanel() {
    removeFab();
    dismissedKey = null;
    setHidden(false);
  }

  window.addEventListener('message', (e) => {
    // 보낸 쪽은 "우리가 만든 그 프레임의 창인지"로 가린다.
    // Safari는 확장 주소(safari-web-extension://)의 origin 문자열을 다르게 내놓아서 문자열 비교로는 맞지 않는다.
    if (!frame || e.source !== frame.contentWindow) return;
    const msg = e.data;
    if (!msg || msg.source !== 'chess-review-panel') return;
    if (msg.type === 'ready') {
      // 받는 창을 직접 지정해서 보내고, 내용도 끝난 게임의 수 목록뿐이라 대상 origin은 열어 둔다.
      const target = frame;
      const game = currentGame;
      const sizeFields = () => ({ wide: isWide(), panelSize: getPublicPanelSize() });
      if (!game) {
        target.contentWindow.postMessage({ source: 'chess-review-host', type: 'manual', ...sizeFields() }, '*');
        return;
      }
      if (game.pending) return; // 기록을 받아 오는 중. 패널이 곧 다시 물어본다.
      if (readState().kind !== 'finished') {
        // 진행 중이거나 종료를 확인할 수 없는 상태면 기보를 보내지 않고 패널을 닫는다.
        removePanel();
        return;
      }
      if (game.uci || game.recordTried) {
        target.contentWindow.postMessage({ source: 'chess-review-host', type: 'game', game, ...sizeFields() }, '*');
        return;
      }
      // 주소에 번호가 없으면 페이지 안의 링크에서 찾되, 그때는 화면의 수 개수와 맞는 기록만 믿는다.
      const urlRef = gameRef();
      const ref = urlRef || gameRefFromLinks();
      const send = () => {
        game.pending = false;
        game.recordTried = true;
        if (frame !== target || currentGame !== game) return;
        // 보내기 직전에 종료 상태를 다시 확인한다. 진행 중이거나 종료를 확인할 수 없으면 보내지 않고 패널을 닫는다.
        if (readState().kind !== 'finished') {
          removePanel();
          return;
        }
        target.contentWindow.postMessage({ source: 'chess-review-host', type: 'game', game, ...sizeFields() }, '*');
      };
      if (!ref) return send();
      // 게임이 끝난 직후에는 사이트 기록이 아직 "진행 중"으로 나올 때가 있다.
      // 처음 몇 초는 1초마다 다시 물어보고, 그래도 없으면 화면에서 읽은 수로 먼저 보낸다.
      // 그 뒤에도 한동안 더 물어봐서, 기록이 오면 다시 보낸다(패널이 화면의 수를 못 읽었을 때 그걸로 바꾼다).
      game.pending = true;
      const QUICK = 3;
      const MAX = 25;
      const attempt = (n) => {
        if (frame !== target || currentGame !== game) return;
        requestRecord(ref, true).then((rec) => {
          if (frame !== target || currentGame !== game) return;
          if (records.get(recordKey(ref))?.playing) {
            removePanel();
            return;
          }
          if (rec && (urlRef || rec.uci.length === game.sans.length)) {
            game.uci = rec.uci;
            game.sourceId = rec.sourceId;
            game.white = rec.white || game.white;
            game.black = rec.black || game.black;
            game.result = rec.result || game.result;
            return send();
          }
          if (n === QUICK - 1) send();
          if (n + 1 < MAX) setTimeout(() => attempt(n + 1), n + 1 < QUICK ? 1000 : 3000);
        });
      };
      attempt(0);
    } else if (msg.type === 'close') {
      closePanel();
    } else if (msg.type === 'resize') {
      if (Object.prototype.hasOwnProperty.call(PANEL_PRESETS, msg.preset)) {
        panelSize = { preset: msg.preset, width: null };
      } else if (msg.preset === 'custom' && typeof msg.width === 'number' && Number.isFinite(msg.width)) {
        panelSize = { preset: 'custom', width: clampPanelWidth(msg.width) };
      } else if (msg.preset == null && typeof msg.wide === 'boolean') {
        // 구버전 패널과의 호환: wide=true/false 만 보내는 경우
        panelSize = { preset: msg.wide ? 'wide' : 'narrow', width: null };
      } else {
        return;
      }
      applyPanelSize();
      savePanelSize();
      notifyPanelSize();
    } else if (msg.type === 'sound') {
      // 방향키를 이 페이지에서 눌렀을 때는 패널 쪽에서 소리를 낼 수 없어서 여기서 낸다.
      if (sound && !sound.play(msg.capture)) {
        sound.unlock();
        setTimeout(() => sound.play(msg.capture), 90);
      }
    }
  });

  // 패널이 떠 있는 동안 방향키는 패널의 복기 화면을 넘긴다.
  // 포커스가 chess.com 페이지에 있어서 패널(프레임)은 키를 직접 못 받기 때문에 여기서 넘겨준다.
  const NAV_KEYS = [
    'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End',
    ' ', 'f', 'F', 'a', 'A', 't', 'T', 'b', 'B',
  ];
  window.addEventListener(
    'keydown',
    (e) => {
      if (!frame || hidden || !currentGame || !NAV_KEYS.includes(e.key)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (resizer && e.target === resizer) return;
      const t = e.target;
      if (t instanceof Element && (t.closest('input, textarea, select, #chess-review-resizer') || t.isContentEditable)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (sound) sound.unlock();
      frame.contentWindow.postMessage({ source: 'chess-review-host', type: 'key', key: e.key }, '*');
    },
    true,
  );

  // 도구 막대 아이콘: 패널을 열고 닫는다. 대국 중에는 열지 않는다.
  api.runtime.onMessage?.addListener((msg) => {
    if (!msg || msg.type !== 'toggle-panel') return;
    if (root) {
      check();
      if (root) return hidden ? reopenPanel() : closePanel();
      return;
    }
    const open = (state) => {
      stickyKey = state.key;
      stickyMoves = state.moves;
      dismissedKey = null;
      openPanel(state.game, state.key);
    };
    const state = readState();
    if (state.kind === 'finished') return open(state);
    // 화면으로는 끝난 게임인지 모를 때: 게임 번호가 있으면 사이트 기록을 바로 물어보고 끝난 게임이면 연다.
    const ref = gameRef() || gameRefFromLinks();
    if (!ref) {
      if (state.kind === 'none') openPanel(null, MANUAL);
      return;
    }
    requestRecord(ref, true).then(() => {
      const nowRef = gameRef() || gameRefFromLinks();
      if (root || !nowRef || nowRef.id !== ref.id) return;
      const now = readState();
      if (now.kind === 'finished') open(now);
    });
  });

  // ---------- 감시 ----------

  function check() {
    const state = readState();

    if (state.kind === 'playing' || state.kind === 'unknown') {
      // 진행 중이거나 새 대국이 시작됐다. 엔진이 돌고 있었다면 여기서 같이 꺼진다.
      stickyKey = dismissedKey = null;
      removePanel();
      removeFab();
      return;
    }

    if (state.kind === 'none') {
      if (shownKey === MANUAL) return;
      stickyKey = dismissedKey = null;
      removePanel();
      removeFab();
      return;
    }

    stickyKey = state.key;
    stickyMoves = state.moves;
    if (state.key === shownKey || state.key === dismissedKey) return;
    openPanel(state.game, state.key);
  }

  // 대국 중에는 시계 때문에 DOM이 쉬지 않고 바뀐다. 미루기(debounce)가 아니라 0.5초에 한 번만 본다.
  let timer = null;
  const schedule = () => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      check();
    }, 500);
  };

  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true });
  schedule();
})();
