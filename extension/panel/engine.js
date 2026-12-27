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

// FEN의 차례를 뒤집고 앙파상 칸을 지운 '널무브' FEN을 만든다.
// 차례인 쪽이 체크 상태가 아닐 때만 써야 한다(호출자가 확인).
export function nullMoveFen(fen) {
  if (typeof fen !== 'string') return null;
  const parts = fen.trim().split(/\s+/);
  if (parts.length < 4) return null;
  const rows = parts[0].split('/');
  if (rows.length !== 8) return null;
  for (const row of rows) {
    let files = 0;
    for (const ch of row) {
      if (/[1-8]/.test(ch)) files += Number(ch);
      else if (/[pnbrqkPNBRQK]/.test(ch)) files += 1;
      else return null;
    }
    if (files !== 8) return null;
  }
  const side = parts[1];
  if (side !== 'w' && side !== 'b') return null;
  parts[1] = side === 'w' ? 'b' : 'w';
  parts[3] = '-';
  return parts.join(' ');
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
    this._multiPv = 1;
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

  // MultiPV 옵션이 이미 원하는 값이면 다시 보내지 않는다.
  _ensureMultiPv(n) {
    const target = Number(n) || 1;
    if (this._multiPv === target) return;
    this._send(`setoption name MultiPV value ${target}`);
    this._multiPv = target;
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

  // 결과 점수는 "둘 차례인 쪽" 기준이다. { depth, cp, mate, pv, bestmove, second }
  evaluate(fen, { depth, movetime, multiPv = 1 }) {
    this._ensureMultiPv(multiPv);
    return new Promise((resolve, reject) => {
      const byPv = new Map();
      this._fail = reject;
      this._on = (line) => {
        if (line.startsWith('info ') && line.includes(' pv ')) {
          const info = parseInfo(line);
          if (!info) return;
          const k = info.multipv || 1;
          const prev = byPv.get(k);
          // 확정(비 bound) 점수를 우선하고, bound 줄뿐이면 임시로 남겨 둔다.
          if (!prev || !info.bound || prev.bound) byPv.set(k, info);
        } else if (line.startsWith('bestmove')) {
          this._on = null;
          this._fail = null;
          const best = line.split(/\s+/)[1];
          const pv1 = byPv.get(1) || null;
          const pv2 = multiPv > 1 ? byPv.get(2) || null : null;
          resolve({
            depth: pv1 ? pv1.depth : 0,
            cp: pv1 ? pv1.cp : null,
            mate: pv1 ? pv1.mate : null,
            pv: pv1 ? pv1.pv : [],
            bestmove: best && best !== '(none)' ? best : (pv1?.pv?.[0] || null),
            second: pv2 ? {
              depth: pv2.depth,
              cp: pv2.cp,
              mate: pv2.mate,
              pv: pv2.pv,
              bestmove: pv2.pv?.[0] || null,
            } : null,
          });
        }
      };
      this._send('position fen ' + fen);
      this._send('go depth ' + depth + (movetime ? ' movetime ' + movetime : ''));
    });
  }

  setOption(name, value) {
    if (String(name).toLowerCase() === 'multipv') {
      this._multiPv = Number(value) || 1;
    }
    this._send(`setoption name ${name} value ${value}`);
  }

  // 한 포지션을 계속 파면서 줄(multipv)마다 갱신을 알려 준다. stop() 을 부르거나 한도에 닿으면 끝난다.
  stream(fen, { depth, movetime, multiPv }, onInfo) {
    if (multiPv) this._ensureMultiPv(multiPv);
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
