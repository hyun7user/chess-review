// 체순이 사전 생성 MP3 보이스 플레이어.
// Web Audio API + fetch + decodeAudioData + 메모리 캐시.
// 빠른 이동(키 연타) 시 디바운스로 마지막 수만 재생하고, 이전 음성은 항상 먼저 끊는다.

export function createVoicePlayer() {
  const cache = new Map(); // voiceId -> AudioBuffer
  const pendingLoads = new Map(); // voiceId -> Promise<AudioBuffer>
  const listeners = new Set();

  let ctx = null;
  let gain = null;
  let volume = 0.9;
  let timer = null;
  let source = null;
  let playing = false;
  let activeVoiceId = null;
  let token = 0;

  function getContext() {
    if (ctx) return ctx;
    const Ctor =
      typeof globalThis !== 'undefined'
        ? globalThis.AudioContext || globalThis.webkitAudioContext
        : null;
    if (!Ctor) return null;
    try {
      ctx = new Ctor();
      gain = ctx.createGain();
      gain.gain.value = volume;
      gain.connect(ctx.destination);
    } catch {
      ctx = null;
      gain = null;
    }
    return ctx;
  }

  function notify() {
    for (const fn of [...listeners]) {
      try {
        fn(playing, activeVoiceId);
      } catch {
        // UI 콜백 오류가 재생을 막지 않게 한다.
      }
    }
  }

  function stopSource() {
    const src = source;
    source = null;
    if (!src) return;
    try {
      src.onended = null;
    } catch {
      // 무시
    }
    try {
      src.stop();
    } catch {
      // 무시
    }
    try {
      src.disconnect();
    } catch {
      // 무시
    }
  }

  function unlock() {
    const c = getContext();
    if (!c) return Promise.resolve(false);
    try {
      if (typeof c.resume === 'function') {
        const p = c.resume();
        if (p && typeof p.then === 'function') {
          return p.then(
            () => true,
            () => false,
          );
        }
      }
      return Promise.resolve(true);
    } catch {
      return Promise.resolve(false);
    }
  }

  function stop() {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    token++;
    stopSource();
    playing = false;
    activeVoiceId = null;
    notify();
  }

  function decodeAudio(c, arrayBuffer) {
    return new Promise((resolve, reject) => {
      let settled = false;
      const ok = (buf) => {
        if (!settled) {
          settled = true;
          resolve(buf);
        }
      };
      const fail = (err) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      };
      try {
        // 최신 브라우저는 Promise, 구형 Safari는 콜백 스타일을 지원한다.
        const ret = c.decodeAudioData(arrayBuffer, ok, fail);
        if (ret && typeof ret.then === 'function') ret.then(ok, fail);
      } catch (err) {
        fail(err);
      }
    });
  }

  function loadBuffer(c, voiceId) {
    if (cache.has(voiceId)) return Promise.resolve(cache.get(voiceId));
    if (pendingLoads.has(voiceId)) return pendingLoads.get(voiceId);

    const url = new URL(
      './characters/chesuni/voices/' + voiceId + '.mp3',
      import.meta.url,
    ).href;

    const p = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error('voice clip not found: ' + voiceId);
      const raw = await res.arrayBuffer();
      const decoded = await decodeAudio(c, raw);
      cache.set(voiceId, decoded);
      return decoded;
    })().finally(() => {
      pendingLoads.delete(voiceId);
    });

    pendingLoads.set(voiceId, p);
    return p;
  }

  async function startVoice(myToken, voiceId) {
    try {
      const c = getContext();
      if (!c) return;
      if (c.state === 'suspended' && typeof c.resume === 'function') {
        try {
          await c.resume();
        } catch {
          // 제스처 밖 resume 실패는 무시
        }
      }
      const buffer = await loadBuffer(c, voiceId);
      if (myToken !== token || !buffer) return;

      stopSource();
      const src = c.createBufferSource();
      src.buffer = buffer;
      if (gain) src.connect(gain);
      else src.connect(c.destination);
      source = src;
      src.onended = () => {
        if (source !== src) return;
        source = null;
        playing = false;
        activeVoiceId = null;
        notify();
      };
      try {
        src.start(0);
      } catch {
        if (source === src) source = null;
        return;
      }
      playing = true;
      activeVoiceId = voiceId;
      notify();
    } catch {
      // 없는 파일·디코딩 실패 등은 조용히 무시한다.
    }
  }

  function play(voiceId, { debounceMs = 180, immediate = false } = {}) {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    if (!voiceId) {
      stop();
      return;
    }

    const myToken = ++token;

    // 이전 음성이 재생 중이면 즉시 끊어 겹치지 않게 한다.
    if (source) {
      stopSource();
      playing = false;
      activeVoiceId = null;
      notify();
    }

    const begin = () => {
      timer = null;
      if (myToken !== token) return;
      startVoice(myToken, voiceId);
    };

    if (immediate || !(Number(debounceMs) > 0)) begin();
    else timer = setTimeout(begin, Number(debounceMs));
  }

  function setVolume(v) {
    const n = Number(v);
    volume = Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0.9;
    if (gain) {
      try {
        gain.gain.value = volume;
      } catch {
        // 무시
      }
    }
    return volume;
  }

  function isPlaying() {
    return playing;
  }

  function onChange(fn) {
    if (typeof fn !== 'function') return () => {};
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  return {
    unlock,
    stop,
    play,
    setVolume,
    isPlaying,
    onChange,
  };
}
