const api = globalThis.browser ?? globalThis.chrome;

const PANEL = 'panel/index.html';

// 도구 막대 아이콘: PGN을 직접 붙여넣는 분석기를 새 탭으로 연다.
api.action.onClicked.addListener(() => {
  api.tabs.create({ url: api.runtime.getURL(PANEL) });
});

// 페이지 옆에 패널을 못 붙였을 때 content script가 부탁하는 경로.
api.runtime.onMessage.addListener((msg) => {
  if (!msg || msg.type !== 'open-tab' || !msg.game) return;
  api.storage.local.set({ pendingGame: msg.game }).then(() => {
    api.tabs.create({ url: api.runtime.getURL(PANEL + '?from=storage') });
  });
});
