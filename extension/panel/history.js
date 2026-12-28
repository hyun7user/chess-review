// 평가 데이터는 수순별로 한 번만 보관하고 대국 정보만 최근 목록에 넣는다.
const PREFIX = 'chess-review-game:';
const INDEX = 'chess-review-games';
const LIMIT = 30;

export function gameKey(game) {
  const text = game.positions[0] + '|' + game.moves.map(m => m.lan).join(' ');
  let h1 = 5381;
  let h2 = 52711;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    h1 = (h1 * 33) ^ c;
    h2 = (h2 * 33) ^ c;
  }
  return (h1 >>> 0).toString(36) + (h2 >>> 0).toString(36) + game.moves.length;
}

function parse(raw) {
  try { return JSON.parse(raw); } catch { return null; }
}

export function recentGames(store) {
  const index = parse(store.getItem(INDEX));
  if (!Array.isArray(index)) return [];
  // v0.3.2까지는 목록에 키만 있었고 기보 정보가 평가 데이터 안에 있었다.
  return index.slice(0, LIMIT).map(row => typeof row === 'string'
    ? parse(store.getItem(PREFIX + row))?.meta : row)
    .filter(row => typeof row?.key === 'string' && Array.isArray(row.uci));
}

export function readAnalysis(store, game) {
  const key = gameKey(game);
  const saved = parse(store.getItem(PREFIX + key + ':' + game.result));
  return saved || parse(store.getItem(PREFIX + key));
}

export function recordGame(store, game, meta, analysis) {
  const old = recentGames(store);
  const base = gameKey(game);
  const key = base + ':' + game.result;
  const same = row => (row.key === base || row.key === key) && row.white === game.white &&
    row.black === game.black && row.result === game.result && (row.sourceId || '') === (game.sourceId || '');
  const row = {
    ...meta, key, sourceId: game.sourceId, white: game.white, black: game.black, result: game.result,
    fen: game.positions[0], uci: game.moves.map(m => m.lan), moves: game.moves.length, savedAt: Date.now(),
  };
  const others = old.filter(entry => !same(entry)).map(entry => entry.key === key
    ? { ...entry, whiteAcc: meta.whiteAcc, blackAcc: meta.blackAcc } : entry);
  const next = [row, ...others].slice(0, LIMIT);
  const previous = store.getItem(PREFIX + key);
  if (analysis || !previous) {
    // 이전 형식에서 가져온 평가도 새 키로 옮겨 둔다.
    const data = analysis || readAnalysis(store, game);
    if (data) store.setItem(PREFIX + key, JSON.stringify({ ...data, meta: { result: game.result } }));
  }
  try {
    store.setItem(INDEX, JSON.stringify(next));
  } catch (err) {
    if (!previous) store.removeItem(PREFIX + key);
    throw err;
  }
  const retained = new Set(next.map(entry => entry.key));
  for (const entry of old) if (!retained.has(entry.key)) store.removeItem(PREFIX + entry.key);
}

export function clearGames(store) {
  for (let i = store.length - 1; i >= 0; i--) {
    const key = store.key(i);
    if (key?.startsWith(PREFIX)) store.removeItem(key);
  }
  store.removeItem(INDEX);
}
