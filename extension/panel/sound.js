// 기물 놓는 소리. 음원 파일 없이 Web Audio 로 짧은 "탁" 소리를 만든다.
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

  function thock(c, capture) {
    const t = c.currentTime;

    // 나무에 닿는 순간의 마찰음: 아주 짧은 잡음
    const len = Math.floor(c.sampleRate * 0.05);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
    const noise = c.createBufferSource();
    noise.buffer = buf;
    const band = c.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = capture ? 1900 : 1200;
    band.Q.value = 1.1;
    const ng = c.createGain();
    ng.gain.value = capture ? 0.8 : 0.5;
    noise.connect(band).connect(ng).connect(c.destination);
    noise.start(t);

    // 판이 울리는 낮은 소리
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(capture ? 230 : 180, t);
    osc.frequency.exponentialRampToValueAtTime(70, t + 0.07);
    const og = c.createGain();
    og.gain.setValueAtTime(capture ? 0.55 : 0.4, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(og).connect(c.destination);
    osc.start(t);
    osc.stop(t + 0.1);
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
      thock(ctx, !!capture);
      return true;
    },
  };
})();
