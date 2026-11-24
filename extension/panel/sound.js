// 기물 놓는 소리. 음원 파일 없이 짧고 또렷한 "딱" 소리를 계산해서 만든다.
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
    }
    return ctx;
  }

  // 소리 한 번을 미리 계산해 둔다. 나무 기물이 판에 닿는 소리는
  // "아주 짧은 타격 + 몇 개의 울림(각자 빠르게 사그라드는 사인파)"으로 이뤄진다.
  // 울림을 400~1500Hz 대에 두고 5ms 안에 대부분 꺼지게 해서 낮게 웅웅거리지 않고 또렷하게 들리게 했다.
  // 잡는 수는 더 밝은 울림에, 잡힌 기물이 빠지는 두 번째 작은 타격을 붙인다.
  function hit(out, sr, at, modes, level, noise) {
    const start = Math.floor(at * sr);
    let seed = 12345 + start;
    const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x3fffffff) - 1;
    for (let i = start; i < out.length; i++) {
      const t = (i - start) / sr;
      const attack = Math.min(1, t / 0.0004);
      let v = 0;
      for (const [freq, amp, fast, slow] of modes) {
        // 빠르게 꺼지는 타격 성분 + 조금 남는 여운
        v += amp * Math.sin(2 * Math.PI * freq * t) * (0.91 * Math.exp(-t / fast) + 0.09 * Math.exp(-t / slow));
      }
      v += noise * rand() * Math.exp(-t / 0.0012);
      out[i] += level * attack * v;
    }
  }

  function renderHit(sr, capture) {
    const out = new Float32Array(Math.floor(sr * (capture ? 0.2 : 0.13)));
    if (capture) {
      hit(out, sr, 0, [[850, 0.6, 0.0022, 0.012], [1125, 0.6, 0.0022, 0.012], [1450, 1, 0.002, 0.009], [1900, 0.9, 0.0018, 0.007], [2275, 0.3, 0.0015, 0.005]], 1, 0.5);
      hit(out, sr, 0.035, [[600, 0.9, 0.003, 0.014], [850, 1, 0.003, 0.012], [1100, 0.9, 0.0025, 0.01], [1425, 0.6, 0.002, 0.008]], 0.22, 0.15);
    } else {
      hit(out, sr, 0, [[475, 1, 0.0026, 0.016], [675, 0.8, 0.0024, 0.016], [850, 0.5, 0.0022, 0.012], [1200, 0.25, 0.002, 0.008], [1525, 0.28, 0.0018, 0.006]], 1, 0.3);
    }
    let peak = 0;
    for (const v of out) peak = Math.max(peak, Math.abs(v));
    for (let i = 0; i < out.length; i++) out[i] *= 0.85 / peak;
    return out;
  }

  const buffers = {};
  function thock(c, capture) {
    const key = capture ? 'capture' : 'move';
    if (!buffers[key]) {
      const data = renderHit(c.sampleRate, capture);
      const buf = c.createBuffer(1, data.length, c.sampleRate);
      buf.getChannelData(0).set(data);
      buffers[key] = buf;
    }
    const src = c.createBufferSource();
    src.buffer = buffers[key];
    const gain = c.createGain();
    gain.gain.value = 0.7;
    src.connect(gain);
    gain.connect(c.destination);
    src.start();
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
    render: renderHit, // 시험용: 파형만 계산한다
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
      thock(ctx, !!capture);
      return true;
    },
  };
})();
