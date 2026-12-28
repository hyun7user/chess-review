// 체순이 아바타 스테이지: 영속 DOM, 2중 레이어 무깜빡임 크로스페이드, 표정별 모션·이펙트.
import { AVATAR_SPRITES, SPRITE_GROUPS, avatarWebpUrl, setAvatar } from './personas.js';

export const MOODS = ['smug', 'brilliant', 'happy', 'book', 'sweat', 'panic'];

let preloaded = false;
export function preloadAvatars() {
  if (preloaded) return;
  if (typeof Image === 'undefined') return;
  preloaded = true;
  for (const sprite of AVATAR_SPRITES) {
    const img = new Image();
    img.src = avatarWebpUrl(sprite);
    const p = img.decode?.();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }
}

function buildFx(doc, mood) {
  const make = (tag, cls, text) => {
    const node = doc.createElement(tag);
    node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  if (mood === 'brilliant') {
    return [make('span', 'fx-star s1', '✦'), make('span', 'fx-star s2', '✦'), make('span', 'fx-star s3', '✦')];
  }
  if (mood === 'sweat') return [make('span', 'fx-drop')];
  if (mood === 'panic') return [make('span', 'fx-shock')];
  if (mood === 'happy') return [make('span', 'fx-glow')];
  return [];
}

export function createAvatarStage({ size = 'detail' } = {}) {
  const doc = globalThis.document;
  const el = doc.createElement('div');
  el.className = `coach-avatar-box size-${size}`;
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  el.setAttribute('aria-label', '체순이 다른 포즈 보기');

  const frame = doc.createElement('div');
  frame.className = 'coach-avatar-frame';

  const prev = doc.createElement('img');
  prev.className = 'coach-avatar avatar-layer prev';
  prev.alt = '';
  prev.setAttribute('aria-hidden', 'true');

  const curr = doc.createElement('img');
  curr.className = 'coach-avatar avatar-layer curr';
  curr.alt = '체순이';

  const fx = doc.createElement('div');
  fx.className = 'coach-avatar-fx';
  fx.setAttribute('aria-hidden', 'true');

  frame.append(prev, curr);
  el.append(frame, fx);

  let currentMood = '';
  let currentSprite = '';
  let prevTimer = 0;
  let motionTimer = 0;
  let fxTimer = 0;

  function clearMoodClasses() {
    for (const cls of [...frame.classList]) {
      if (cls.startsWith('mood-')) frame.classList.remove(cls);
    }
  }

  function clearMotionClasses() {
    for (const cls of [...frame.classList]) {
      if (cls.startsWith('motion-')) frame.classList.remove(cls);
    }
  }

  function spawnFx(mood) {
    clearTimeout(fxTimer);
    fxTimer = 0;
    fx.replaceChildren();
    const nodes = buildFx(doc, mood);
    if (!nodes.length) return;
    fx.append(...nodes);
    fxTimer = setTimeout(() => {
      fx.replaceChildren();
      fxTimer = 0;
    }, 520);
  }

  function triggerMotion(mood) {
    clearTimeout(motionTimer);
    motionTimer = 0;
    clearMotionClasses();
    frame.classList.remove('is-idle');
    void frame.offsetWidth;
    frame.classList.add(`motion-${mood}`);
    spawnFx(mood);
    motionTimer = setTimeout(() => {
      frame.classList.remove(`motion-${mood}`);
      frame.classList.add('is-idle');
      motionTimer = 0;
    }, 420);
  }

  function update(mood, { sprite, forceAnimate = false } = {}) {
    const nextMood = MOODS.includes(mood) ? mood : 'smug';
    const nextSprite = AVATAR_SPRITES.includes(sprite) ? sprite : nextMood;
    el.dataset.mood = nextMood;
    el.dataset.sprite = nextSprite;
    clearMoodClasses();
    frame.classList.add(`mood-${nextMood}`);

    if (!currentSprite) {
      clearTimeout(prevTimer);
      prevTimer = 0;
      setAvatar(curr, nextSprite);
      curr.classList.add('entered');
      prev.classList.remove('show');
      currentMood = nextMood;
      currentSprite = nextSprite;
      triggerMotion(nextMood);
      return;
    }

    if (nextSprite !== currentSprite) {
      prev.src = curr.currentSrc || curr.src;
      prev.classList.add('show');
      clearTimeout(prevTimer);
      prevTimer = setTimeout(() => {
        prev.classList.remove('show');
        prevTimer = 0;
      }, 190);
      curr.classList.remove('entered');
      setAvatar(curr, nextSprite);
      void curr.offsetWidth;
      curr.classList.add('entered');
      currentMood = nextMood;
      currentSprite = nextSprite;
      triggerMotion(nextMood);
      return;
    }

    currentMood = nextMood;
    currentSprite = nextSprite;
    if (forceAnimate) triggerMotion(nextMood);
  }

  function reactivate() {
    const m = currentMood || 'smug';
    const group = SPRITE_GROUPS[m] || [m];
    const pos = group.indexOf(currentSprite);
    const nextSprite = group[(pos + 1) % group.length];
    update(m, { sprite: nextSprite, forceAnimate: true });
  }

  el.addEventListener('click', reactivate);
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault();
      reactivate();
    }
  });

  function reset() {
    clearTimeout(prevTimer);
    clearTimeout(motionTimer);
    clearTimeout(fxTimer);
    prevTimer = 0;
    motionTimer = 0;
    fxTimer = 0;
    currentMood = '';
    currentSprite = '';
    prev.classList.remove('show');
    clearMotionClasses();
    frame.classList.remove('is-idle');
    fx.replaceChildren();
  }

  return { el, update, reset };
}
