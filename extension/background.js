const api = globalThis.browser ?? globalThis.chrome;

// 도구 막대 아이콘: chess.com 탭이면 그 페이지 옆 패널을 열고 닫는다.
// 다른 사이트에는 패널을 붙일 권한이 없어서, 그때만 분석기를 탭으로 연다.
api.action.onClicked.addListener(async (tab) => {
  try {
    await api.tabs.sendMessage(tab.id, { type: 'toggle-panel' });
  } catch {
    api.tabs.create({ url: api.runtime.getURL('panel/index.html') });
  }
});
