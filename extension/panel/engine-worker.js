// 스톡피쉬를 감싸는 Worker.
//
// 스톡피쉬 로더는 WASM 파일 주소를 location.origin 으로 만들고 스트리밍 컴파일만 시도한다.
// Safari 확장(safari-web-extension://) 안에서는 origin 이 "null" 로 나오는 등 이 방식이 통하지 않아
// 엔진이 말없이 멈춘다. 그래서 WASM 은 패널 페이지가 직접 받아서 넘겨주고,
// 여기서는 로더가 무엇을 요청하든 그 바이트를 돌려주게 한다.

const ERROR_PREFIX = 'chess-review-error ';
const report = (what) => postMessage(ERROR_PREFIX + what);

self.addEventListener('error', (e) => report(e.message || '엔진 스크립트 오류'));
self.addEventListener('unhandledrejection', (e) => report(String((e.reason && e.reason.message) || e.reason)));

const queued = [];

function start(wasm) {
  const realFetch = self.fetch.bind(self);
  self.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (/\.wasm([?#]|$)/i.test(url)) {
      return Promise.resolve(new Response(wasm, { status: 200, headers: { 'Content-Type': 'application/wasm' } }));
    }
    return realFetch(input, init);
  };

  // 스트리밍 컴파일은 응답의 MIME 형식에 까다롭다. 바이트를 다 받은 뒤 컴파일한다.
  WebAssembly.instantiateStreaming = async (source, imports) => {
    const res = await source;
    return WebAssembly.instantiate(await res.arrayBuffer(), imports);
  };

  try {
    importScripts('vendor/stockfish-19-lite-single.js');
  } catch (err) {
    report('엔진 스크립트를 불러오지 못했습니다: ' + (err && err.message));
    return;
  }

  // 로더가 onmessage 를 달았으니, 그 전에 온 명령을 순서대로 넘긴다.
  self.removeEventListener('message', onEarlyMessage);
  for (const data of queued.splice(0)) self.onmessage({ data });
}

function onEarlyMessage(e) {
  if (e.data && e.data.wasm instanceof ArrayBuffer) setTimeout(() => start(e.data.wasm), 0);
  else queued.push(e.data);
}

self.addEventListener('message', onEarlyMessage);
