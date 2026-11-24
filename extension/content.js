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

  // ---------- 패널 ----------

  let root = null;
  let frame = null;
  let fab = null;
  let readyTimer = null;
  let currentGame = null;
  let shownKey = null; // 지금 패널에 떠 있는 게임
  let dismissedKey = null; // 사용자가 닫은 게임(다시 자동으로 열지 않는다)
  let stickyKey = null; // 한 번 끝난 걸 확인한 게임
  let frameBlocked = false; // 페이지 정책 때문에 패널을 못 붙이는 환경

  function removePanel() {
    clearTimeout(readyTimer);
    root?.remove();
    root = frame = null;
    shownKey = null;
  }

  function removeFab() {
    fab?.remove();
    fab = null;
  }

  function showFab(label, onClick) {
    removeFab();
    fab = document.createElement('button');
    fab.id = 'chess-review-fab';
    fab.type = 'button';
    fab.textContent = label;
    fab.addEventListener('click', onClick);
    document.documentElement.append(fab);
  }

  function openInTab(game) {
    api.runtime.sendMessage({ type: 'open-tab', game });
  }

  function openPanel(game, key) {
    removePanel();
    removeFab();
    currentGame = game;
    shownKey = key;

    if (frameBlocked) {
      showFab('복기 열기', () => openInTab(game));
      return;
    }

    root = document.createElement('div');
    root.id = 'chess-review-root';
    frame = document.createElement('iframe');
    frame.title = '체스 복기';
    frame.src = api.runtime.getURL('panel/index.html?embed=1');
    root.append(frame);
    document.documentElement.append(root);

    // 패널이 "준비됨"을 끝내 알려 오지 않으면 페이지가 확장 프레임을 막은 것이다. 새 탭 방식으로 바꾼다.
    readyTimer = setTimeout(() => {
      frameBlocked = true;
      removePanel();
      shownKey = key;
      showFab('복기 열기', () => openInTab(game));
    }, 10000);
  }

  window.addEventListener('message', (e) => {
    // 보낸 쪽은 "우리가 만든 그 프레임의 창인지"로 가린다.
    // Safari는 확장 주소(safari-web-extension://)의 origin 문자열을 다르게 내놓아서 문자열 비교로는 맞지 않는다.
    if (!frame || e.source !== frame.contentWindow) return;
    const msg = e.data;
    if (!msg || msg.source !== 'chess-review-panel') return;
    if (msg.type === 'ready') {
      clearTimeout(readyTimer);
      // 받는 창을 직접 지정해서 보내고, 내용도 끝난 게임의 수 목록뿐이라 대상 origin은 열어 둔다.
      frame.contentWindow.postMessage({ source: 'chess-review-host', type: 'game', game: currentGame }, '*');
    } else if (msg.type === 'close') {
      const key = shownKey;
      const game = currentGame;
      removePanel();
      dismissedKey = key;
      showFab('복기', () => {
        dismissedKey = null;
        openPanel(game, key);
      });
    }
  });

  // ---------- 감시 ----------

  function check() {
    if (!onGamePage()) {
      stickyKey = dismissedKey = null;
      removePanel();
      removeFab();
      return;
    }

    const sans = readMoves();
    const key = location.pathname + '|' + sans.join(' ');
    const result = readResult();
    const finished =
      sans.length > 0 && (result || document.querySelector(SELECTORS.gameOverModal) || key === stickyKey);

    if (!finished) {
      // 진행 중이거나 새 대국이 시작됐다. 엔진이 돌고 있었다면 여기서 같이 꺼진다.
      stickyKey = dismissedKey = null;
      removePanel();
      removeFab();
      return;
    }

    stickyKey = key;
    if (key === shownKey || key === dismissedKey) return;
    openPanel({ sans, result, ...readPlayers() }, key);
  }

  let timer = null;
  // 대국 중에는 시계 때문에 DOM이 쉬지 않고 바뀐다. 미루기(debounce)가 아니라 0.5초에 한 번만 본다.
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
