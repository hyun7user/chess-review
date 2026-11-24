// 스톡피쉬 Web Worker를 UCI로 다루는 얇은 래퍼.
// 한 번에 명령 하나만 기다린다(분석 루프가 순차로 호출한다).

function parseInfo(line) {
  const t = line.split(/\s+/);
  const out = { depth: 0, multipv: 1, cp: null, mate: null, pv: [], bound: false };
  for (let i = 1; i < t.length; i++) {
    const k = t[i];
    if (k === 'depth') out.depth = Number(t[++i]);
    else if (k === 'multipv') out.multipv = Number(t[++i]);
    else if (k === 'score') {
      const kind = t[++i];
      const val = Number(t[++i]);
      if (kind === 'cp') out.cp = val;
      else if (kind === 'mate') out.mate = val;
    } else if (k === 'lowerbound' || k === 'upperbound') out.bound = true;
    else if (k === 'pv') {
      out.pv = t.slice(i + 1);
      break;
    }
  }
  return out.cp === null && out.mate === null ? null : out;
}

const ERROR_PREFIX = 'chess-review-error ';

export class Engine {
  // workerUrl: engine-worker.js, wasmUrl: 스톡피쉬 WASM 파일
  constructor(workerUrl, wasmUrl) {
    this.wasmUrl = wasmUrl;
    this.worker = new Worker(workerUrl);
    this._on = null;
    this._fail = null;
    this._error = null;
    this.worker.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : String(e.data);
      if (line.startsWith(ERROR_PREFIX)) {
        this._error = new Error(line.slice(ERROR_PREFIX.length));
        if (this._fail) this._fail(this._error);
        return;
      }
      if (this._on) this._on(line);
    };
    this.worker.onerror = (e) => {
      if (this._fail) this._fail(new Error(e.message || '엔진을 불러오지 못했습니다'));
    };
  }

  _send(cmd) {
    this.worker.postMessage(cmd);
  }

  _wait(test, timeoutMs) {
    return new Promise((resolve, reject) => {
      const timer = timeoutMs
        ? setTimeout(() => reject(new Error('엔진 응답이 없습니다')), timeoutMs)
        : null;
      this._fail = (err) => {
        clearTimeout(timer);
        reject(err);
      };
      this._on = (line) => {
        if (!test(line)) return;
        clearTimeout(timer);
        this._on = null;
        this._fail = null;
        resolve(line);
      };
    });
  }

  async init() {
    // WASM 은 페이지에서 받아 Worker 로 넘긴다(Worker 안에서는 확장 주소를 제대로 못 만든다).
    let wasm;
    try {
      const res = await fetch(this.wasmUrl);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      wasm = await res.arrayBuffer();
    } catch (err) {
      throw new Error('엔진 파일을 받지 못했습니다 (' + (err.message || err) + ')');
    }
    this.worker.postMessage({ wasm }, [wasm]);
    if (this._error) throw this._error;

    const ok = this._wait((l) => l === 'uciok', 30000);
    this._send('uci');
    await ok;
    this._send('setoption name Hash value 64');
    const ready = this._wait((l) => l === 'readyok', 30000);
    this._send('isready');
    await ready;
  }

  // 결과 점수는 "둘 차례인 쪽" 기준이다. { depth, cp, mate, pv, bestmove }
  evaluate(fen, { depth, movetime }) {
    return new Promise((resolve, reject) => {
      let last = null;
      this._fail = reject;
      this._on = (line) => {
        if (line.startsWith('info ') && line.includes(' pv ')) {
          const info = parseInfo(line);
          if (info && (!info.bound || !last)) last = info;
        } else if (line.startsWith('bestmove')) {
          this._on = null;
          this._fail = null;
          const best = line.split(/\s+/)[1];
          resolve({
            depth: last ? last.depth : 0,
            cp: last ? last.cp : null,
            mate: last ? last.mate : null,
            pv: last ? last.pv : [],
            bestmove: best && best !== '(none)' ? best : null,
          });
        }
      };
      this._send('position fen ' + fen);
      this._send('go depth ' + depth + (movetime ? ' movetime ' + movetime : ''));
    });
  }

  setOption(name, value) {
    this._send(`setoption name ${name} value ${value}`);
  }

  // 한 포지션을 계속 파면서 줄(multipv)마다 갱신을 알려 준다. stop() 을 부르거나 한도에 닿으면 끝난다.
  stream(fen, { depth, movetime }, onInfo) {
    return new Promise((resolve, reject) => {
      this._fail = reject;
      this._on = (line) => {
        if (line.startsWith('info ') && line.includes(' pv ')) {
          const info = parseInfo(line);
          if (info && !info.bound) onInfo(info);
        } else if (line.startsWith('bestmove')) {
          this._on = null;
          this._fail = null;
          resolve();
        }
      };
      this._send('position fen ' + fen);
      this._send('go depth ' + depth + (movetime ? ' movetime ' + movetime : ''));
    });
  }

  stop() {
    this._send('stop');
  }

  terminate() {
    this._on = null;
    this._fail = null;
    this.worker.terminate();
  }
}
