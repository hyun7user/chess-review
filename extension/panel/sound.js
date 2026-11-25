// 기물 놓는 소리. lichess 의 sfx 음원(Enigmahack, AGPLv3+ — sounds/LICENSE.txt)을 틀고,
// 음원을 아직 못 받았거나 받지 못하면 Web Audio 로 만든 나무 "딱" 소리를 대신 낸다.
// 패널(확장 페이지)과 chess.com 쪽 content script 가 같이 쓴다:
// 브라우저는 사용자가 직접 누른 문서에서만 소리를 허용해서, 누른 쪽이 소리를 낸다.

(() => {
  let ctx = null;

  function get() {
    if (!ctx) {
      const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AC) return null;
      try {
        ctx = new AC();
      } catch {
        return null;
      }
      loadSamples(ctx);
    }
    return ctx;
  }

  // 음원 주소: content script 에서는 확장 주소로, 패널 페이지에서는 자기 옆 폴더로 찾는다.
  function sampleUrl(name) {
    const api = globalThis.browser ?? globalThis.chrome;
    if (api && api.runtime && api.runtime.getURL) return api.runtime.getURL('panel/sounds/' + name);
    return new URL('sounds/' + name, location.href).href;
  }

  // 잡는 소리도 놓는 소리 음원을 조금 높고 세게 틀어서 낸다.
  const samples = { move: null };
  function loadSamples(c) {
    for (const [key, file] of [['move', 'Move.mp3']]) {
      fetch(sampleUrl(file))
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error('HTTP ' + res.status))))
        // Safari 옛 버전은 decodeAudioData 가 Promise 를 돌려주지 않아서 콜백으로 받는다.
        .then((data) => new Promise((resolve, reject) => c.decodeAudioData(data, resolve, reject)))
        .then((buf) => {
          samples[key] = buf;
        })
        .catch(() => {
          // 못 받으면 합성 소리를 계속 쓴다
        });
    }
  }

  function playSample(c, buf, capture) {
    const src = c.createBufferSource();
    src.buffer = buf;
    if (capture) src.playbackRate.value = 1.15;
    const g = c.createGain();
    g.gain.value = capture ? 1.0 : 0.8;
    src.connect(g).connect(c.destination);
    src.start();
  }

  // 나무 기물이 나무 판에 닿는 소리.
  // 아주 짧은 충격(잡음 한 번)을 Q 가 높은 대역 필터 여러 개에 넣으면, 각 필터가 나무의 고유 진동처럼
  // 잠깐 울렸다 사라진다. 여기에 판이 울리는 낮은 "툭"을 조금 섞는다.
  const WOOD = [
    // [주파수 Hz, Q, 세기]
    [620, 9, 1.0],
    [1150, 12, 0.75],
    [1870, 14, 0.5],
    [2950, 16, 0.3],
  ];

  // 겹쳐도 찢어지지 않을 만큼 전체 세기를 한 곳에서 맞춘다.
  let master = null;
  function out(c) {
    if (master && master.context === c) return master;
    master = c.createGain();
    master.gain.value = 0.9;
    master.connect(c.destination);
    return master;
  }

  let impulse = null;
  function burst(c) {
    if (impulse && impulse.sampleRate === c.sampleRate) return impulse;
    const len = Math.floor(c.sampleRate * 0.004);
    impulse = c.createBuffer(1, len, c.sampleRate);
    const data = impulse.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    return impulse;
  }

  // 한 번 "딱". pitch 는 음높이 배율, level 은 세기.
  function knock(c, t, pitch, level) {
    const dest = out(c);
    const jitter = () => 1 + (Math.random() - 0.5) * 0.06;

    const src = c.createBufferSource();
    src.buffer = burst(c);

    // 표면에 닿는 순간의 짧고 밝은 딸깍
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 3500;
    const cg = c.createGain();
    cg.gain.value = 0.35 * level;
    src.connect(hp).connect(cg).connect(dest);

    // 나무의 울림
    for (const [f, q, g] of WOOD) {
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = f * pitch * jitter();
      bp.Q.value = q;
      const mg = c.createGain();
      mg.gain.value = g * level * 10;
      src.connect(bp).connect(mg).connect(dest);
    }
    src.start(t);

    // 판이 울리는 낮은 소리: 아주 짧게
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160 * pitch * jitter(), t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.05);
    const og = c.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(0.35 * level, t + 0.003);
    og.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
    osc.connect(og).connect(dest);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  function thock(c, capture) {
    const t = c.currentTime + 0.005;
    // 잡을 때는 한 번만, 조금 더 밝고 세게 친다.
    if (capture) knock(c, t, 1.15, 1.0);
    else knock(c, t, 1, 0.9);
  }

  // 사용자가 누르는 순간에 부른다. Safari 는 그 순간에 resume 과 함께 소리(무음이라도)를 실제로 시작해야
  // 이후 재생을 허용한다.
  function unlock() {
    const c = get();
    if (!c || c.state === 'running') return;
    try {
      const p = c.resume();
      if (p && p.catch) p.catch(() => {});
      const src = c.createBufferSource();
      src.buffer = c.createBuffer(1, 1, c.sampleRate);
      src.connect(c.destination);
      src.start(0);
    } catch {
      // 허용되지 않으면 다음 누름에서 다시 시도한다
    }
  }

  // 브라우저마다 "사용자가 눌렀다"로 쳐 주는 이벤트가 달라서 넓게 건다(Safari 는 pointerdown 을 안 쳐 준다).
  const GESTURES = ['pointerdown', 'mousedown', 'mouseup', 'click', 'pointerup', 'touchend', 'keydown', 'keyup'];

  globalThis.chessReviewSound = {
    unlock,
    // target(문서나 창)에서 사용자가 누를 때마다 소리를 풀어 둔다. when() 이 false 면 건너뛴다.
    watch(target, when) {
      for (const type of GESTURES) {
        target.addEventListener(type, () => (!when || when()) && unlock(), true);
      }
    },
    ready() {
      return !!ctx && ctx.state === 'running';
    },
    play(capture) {
      if (!ctx || ctx.state !== 'running') return false;
      if (samples.move) playSample(ctx, samples.move, !!capture);
      else thock(ctx, !!capture);
      return true;
    },
  };
})();
