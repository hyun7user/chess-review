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

  function playSample(c, buf, { rate = 1, gain = 0.8, delay = 0 } = {}) {
    const src = c.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = c.createGain();
    g.gain.value = gain;
    src.connect(g).connect(c.destination);
    src.start(c.currentTime + delay);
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

  // 한 음을 부드럽게 울린다. endFreq 를 주면 그쪽으로 미끄러진다.
  function tone(c, { freq, endFreq = 0, type = 'sine', at = 0, dur = 0.15, gain = 0.08, attack = 0.006 }) {
    const t = c.currentTime + at;
    const osc = c.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(out(c));
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  // 기물 놓기 소리를 delay 뒤에 낸다. soft 는 성(castling)처럼 살짝 여리게 칠 때.
  function moveSound(c, { at = 0, capture = false, soft = false } = {}) {
    if (samples.move) {
      playSample(c, samples.move, {
        rate: capture ? 1.15 : 1,
        gain: capture ? 1.0 : soft ? 0.5 : 0.8,
        delay: at,
      });
    } else {
      const t = c.currentTime + 0.005 + at;
      if (capture) knock(c, t, 1.15, 1.0);
      else knock(c, t, soft ? 0.95 : 1, soft ? 0.55 : 0.9);
    }
  }

  function playEffect(c, kind) {
    switch (kind) {
      case 'move':
        moveSound(c);
        break;
      case 'capture':
        moveSound(c, { capture: true });
        break;
      case 'castle':
        // 킹과 룩이 차례로 내려앉는 느낌으로 65ms 간격의 여린 두 번.
        moveSound(c, { at: 0, soft: true });
        moveSound(c, { at: 0.065, soft: true });
        break;
      case 'check':
        // 놓는 소리 뒤에 짧고 은은한 금속성 울림(880→660Hz).
        moveSound(c);
        tone(c, { freq: 880, endFreq: 660, type: 'triangle', at: 0.01, dur: 0.09, gain: 0.085, attack: 0.004 });
        tone(c, { freq: 1320, endFreq: 990, type: 'sine', at: 0.01, dur: 0.07, gain: 0.025, attack: 0.004 });
        break;
      case 'promote':
        // 놓는 소리 뒤에 523Hz → 784Hz 로 올라가는 두 음 차임.
        moveSound(c);
        tone(c, { freq: 523.25, type: 'triangle', at: 0.05, dur: 0.12, gain: 0.07 });
        tone(c, { freq: 783.99, type: 'triangle', at: 0.14, dur: 0.16, gain: 0.075 });
        break;
      case 'brilliant':
        // C6-E6-G6 아르페지오. 짧고 수수하게 빛나는 느낌.
        moveSound(c);
        [1046.5, 1318.51, 1567.98].forEach((freq, i) => {
          tone(c, {
            freq,
            type: i === 1 ? 'triangle' : 'sine',
            at: 0.03 + i * 0.045,
            dur: 0.11,
            gain: 0.05,
            attack: 0.004,
          });
        });
        break;
      case 'correct':
        // 되짚기 정답용 따뜻한 두 음 확인음.
        tone(c, { freq: 587.33, type: 'triangle', at: 0, dur: 0.14, gain: 0.06 });
        tone(c, { freq: 783.99, type: 'triangle', at: 0.1, dur: 0.2, gain: 0.065 });
        break;
      case 'wrong':
        // 되짚기 오답용 낮고 둔탁한 두 번의 "툭".
        tone(c, { freq: 150, endFreq: 75, type: 'sine', at: 0, dur: 0.14, gain: 0.14, attack: 0.008 });
        tone(c, { freq: 130, endFreq: 65, type: 'sine', at: 0.11, dur: 0.15, gain: 0.12, attack: 0.008 });
        break;
      case 'end':
        // 마무리용 은은한 화음.
        [261.63, 523.25, 659.25, 783.99].forEach((freq, i) => {
          tone(c, { freq, type: 'sine', at: i * 0.01, dur: 0.9 - i * 0.04, gain: 0.045, attack: 0.02 });
        });
        break;
      default:
        moveSound(c);
        break;
    }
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
    play(kind) {
      if (!ctx || ctx.state !== 'running') return false;
      // 예전 boolean 호출(play(true)=잡기)도 그대로 받는다.
      const name = typeof kind === 'string' ? kind : kind ? 'capture' : 'move';
      playEffect(ctx, name);
      return true;
    },
  };
})();
