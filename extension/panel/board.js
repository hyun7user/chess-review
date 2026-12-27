// 체스판. FEN을 받아 그리고, 마지막 수 강조·화살표·판정 배지·이동 애니메이션을 얹는다.
// setHandlers 를 주면 마우스로 기물을 집어 옮길 수 있다(눌러서 끌기, 또는 기물 → 칸 차례로 누르기).

import { PIECES } from './pieces.js';

const FILES = 'abcdefgh';
const SVG_NS = 'http://www.w3.org/2000/svg';
const MARK_COLORS = ['green', 'red', 'blue', 'yellow'];
const USER_ARROW_FILL = {
  green: '#2e9e4f',
  red: '#d94a4a',
  blue: '#3d7ee8',
  yellow: '#e5b93c',
};

export class Board {
  constructor(el) {
    this.el = el;
    el.classList.add('cb');
    this.grid = document.createElement('div');
    this.grid.className = 'cb-grid';
    this.svg = document.createElementNS(SVG_NS, 'svg');
    this.svg.setAttribute('viewBox', '0 0 8 8');
    this.svg.setAttribute('class', 'cb-arrows');
    this.badge = document.createElement('div');
    this.badge.className = 'cb-badge';
    this.badge.hidden = true;
    el.append(this.grid, this.svg, this.badge);

    this.sq = {};
    this.opts = null;
    this.handlers = null;
    this.selected = null;
    this.targets = [];
    this.drag = null;
    this.pending = null;
    this.checkSquare = null;
    this.hintSquare = null;
    this.threat = null;
    this.userMarks = new Map();
    this.userArrows = [];
    this._lastFen = null;
    this.rightDrag = null;
    this._promo = null;
    this._promoOutside = null;
    this._promoKey = null;

    this.grid.addEventListener('pointerdown', (e) => this._down(e));
    this.grid.addEventListener('pointermove', (e) => this._drag(e));
    this.grid.addEventListener('pointerup', (e) => this._up(e));
    this.grid.addEventListener('pointercancel', () => this._cancel());
    // 브라우저 오른쪽 클릭 메뉴를 막는다(오른쪽 클릭은 판에 표시를 남기는 데 쓴다).
    this.el.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // targetsOf(square) → 그 칸의 기물이 갈 수 있는 칸 목록
  // onMove(from, to, dragged, promotion) — promotion 은 승격이 아니면 undefined
  // needsPromotion(from, to) → 승격 선택 창이 필요한지 여부(선택)
  setHandlers(handlers) {
    this.handlers = handlers;
  }

  _xy(square, flipped) {
    const f = FILES.indexOf(square[0]);
    const r = Number(square[1]) - 1;
    return flipped ? { c: 7 - f, r } : { c: f, r: 7 - r };
  }

  _squareAt(x, y) {
    const rect = this.grid.getBoundingClientRect();
    const c = Math.floor(((x - rect.left) / rect.width) * 8);
    const r = Math.floor(((y - rect.top) / rect.height) * 8);
    if (c < 0 || c > 7 || r < 0 || r > 7) return null;
    const flipped = this.opts.flipped;
    return FILES[flipped ? 7 - c : c] + (flipped ? r + 1 : 8 - r);
  }

  // opts: { fen, flipped, lastMove, arrow, badge, locked, checkSquare, hintSquare, animate: [{from, to}] }
  render(opts) {
    if (this.drag) {
      // 끌고 있는 중에는 판을 다시 그리지 않고, 놓은 뒤에 반영한다.
      this.pending = opts;
      return;
    }
    const fenChanged = this._lastFen !== opts.fen;
    if (fenChanged) {
      // 국면(FEN)이 바뀌면 사용자가 남긴 표시를 지운다.
      // 엔진 갱신처럼 같은 FEN으로 다시 그릴 때는 그대로 둔다.
      this.userMarks.clear();
      this.userArrows = [];
      this._closePromotion(false);
      this._lastFen = opts.fen;
    }
    this.opts = opts;
    this.selected = null;
    this.targets = [];
    const {
      fen, flipped = false, lastMove = null, arrow = null, badge = null,
      checkSquare = null, hintSquare = null,
    } = opts;
    this.checkSquare = checkSquare || null;
    this.hintSquare = hintSquare || null;

    const at = {};
    fen.split(' ')[0].split('/').forEach((row, ri) => {
      let file = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) file += Number(ch);
        else {
          at[FILES[file] + (8 - ri)] = ch;
          file++;
        }
      }
    });

    this.sq = {};
    const frag = document.createDocumentFragment();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const file = flipped ? 7 - c : c;
        const rank = flipped ? r + 1 : 8 - r;
        const name = FILES[file] + rank;
        const sq = document.createElement('div');
        const cls = ['cb-sq', (file + rank) % 2 === 0 ? 'dark' : 'light'];
        if (lastMove && (lastMove.from === name || lastMove.to === name)) cls.push('last');
        if (this.checkSquare === name) cls.push('check');
        if (this.hintSquare === name) cls.push('hint-sq');
        const mark = this.userMarks.get(name);
        if (mark) cls.push('mark-' + mark);
        sq.className = cls.join(' ');
        if (c === 0) {
          const lab = document.createElement('span');
          lab.className = 'cb-rank';
          lab.textContent = rank;
          sq.append(lab);
        }
        if (r === 7) {
          const lab = document.createElement('span');
          lab.className = 'cb-file';
          lab.textContent = FILES[file];
          sq.append(lab);
        }
        const p = at[name];
        if (p) {
          const img = document.createElement('img');
          const color = p === p.toUpperCase() ? 'w' : 'b';
          img.src = PIECES[color + p.toUpperCase()];
          img.alt = '';
          img.draggable = false;
          sq.append(img);
        }
        this.sq[name] = sq;
        frag.append(sq);
      }
    }
    this.grid.replaceChildren(frag);

    // 방금 움직인 기물을 출발 칸에서 미끄러져 오게 한다.
    const size = this.grid.clientWidth / 8;
    for (const a of opts.animate || []) {
      const sq = this.sq[a.to];
      const img = sq && sq.querySelector('img');
      if (!img || !size) continue;
      const from = this._xy(a.from, flipped);
      const to = this._xy(a.to, flipped);
      sq.classList.add('lift');
      img.style.transition = 'none';
      img.style.transform = `translate(${(from.c - to.c) * size}px, ${(from.r - to.r) * size}px)`;
      img.getBoundingClientRect();
      img.style.transition = 'transform 150ms ease-out';
      img.style.transform = '';
      // 다 움직이면 칸을 다시 내려놓는다(올려 둔 채면 옆 칸의 표시를 가린다).
      setTimeout(() => sq.classList.remove('lift'), 200);
    }

    this._drawArrows();

    if (badge && badge.text) {
      const p = this._xy(badge.square, flipped);
      this.badge.hidden = false;
      this.badge.textContent = badge.text;
      this.badge.className = 'cb-badge ' + badge.cls;
      // 오른쪽 위 모서리 안쪽에 붙이되, 판 밖으로 잘리지 않도록 clamp 한다.
      this.badge.style.left = `max(2px, calc(${(p.c + 1) * 12.5}% - 2.1em))`;
      this.badge.style.top = `min(calc(${p.r * 12.5}% + 2px), calc(100% - 1.7em))`;
    } else {
      this.badge.hidden = true;
    }
  }

  // 판은 그대로 두고 덧그리는 화살표만 바꾼다(엔진 추천처럼 자주 바뀌는 것).
  // hints: [{ from, to, width, opacity }]  앞의 것이 위에 그려진다.
  setHints(hints) {
    this.hints = hints || [];
    if (this.opts) this._drawArrows();
  }

  // 체크 칸 강조(예: 'e8'). null 이면 해제.
  setCheckSquare(square) {
    if (this.checkSquare && this.sq[this.checkSquare]) this.sq[this.checkSquare].classList.remove('check');
    this.checkSquare = square || null;
    if (this.checkSquare && this.sq[this.checkSquare]) this.sq[this.checkSquare].classList.add('check');
  }

  // 힌트 칸 강조(Retry Mistakes 훈련용). null 이면 해제.
  setHintSquare(square) {
    if (this.hintSquare && this.sq[this.hintSquare]) this.sq[this.hintSquare].classList.remove('hint-sq');
    this.hintSquare = square || null;
    if (this.hintSquare && this.sq[this.hintSquare]) this.sq[this.hintSquare].classList.add('hint-sq');
  }

  // 위협 화살표. threat: { from, to } | null
  setThreat(threat) {
    this.threat = threat && threat.from && threat.to ? threat : null;
    if (this.opts) this._drawArrows();
  }

  // 오른쪽 클릭으로 남긴 마크·화살표를 모두 지운다.
  clearAnnotations() {
    this.userMarks.clear();
    this.userArrows = [];
    this._applyMarks();
    if (this.opts) this._drawArrows();
  }

  _applyMarks() {
    for (const [name, sq] of Object.entries(this.sq)) {
      for (const color of MARK_COLORS) sq.classList.remove('mark-' + color);
      const color = this.userMarks.get(name);
      if (color) sq.classList.add('mark-' + color);
    }
  }

  _drawArrows() {
    if (!this.opts) return;
    const { arrow = null, flipped = false } = this.opts;
    this.svg.replaceChildren();
    const addArrow = (h) => {
      if (!h || !h.from || !h.to) return;
      const a = this._xy(h.from, flipped);
      const b = this._xy(h.to, flipped);
      const x1 = a.c + 0.5, y1 = a.r + 0.5, x2 = b.c + 0.5, y2 = b.r + 0.5;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      // 몸통과 머리를 한 도형으로: 꼬리는 평평하게, 머리는 가는 화살표에서도 너무 작아지지 않게.
      const w = h.width;
      const head = Math.min(0.16 + w * 1.1, len * 0.5);
      const half = 0.09 + w * 0.65;
      const sx = x1 + ux * 0.36, sy = y1 + uy * 0.36; // 꼬리: 기물을 가리지 않게 칸 가장자리 쪽에서 시작
      const bx = x2 - ux * head, by = y2 - uy * head; // 머리 밑변
      const nx = -uy, ny = ux; // 옆 방향
      const p = (x, y, s) => `${(x + nx * s).toFixed(3)},${(y + ny * s).toFixed(3)}`;
      const shape = document.createElementNS(SVG_NS, 'polygon');
      shape.setAttribute('points', [
        p(sx, sy, w / 2), p(bx, by, w / 2), p(bx, by, half), p(x2, y2, 0),
        p(bx, by, -half), p(bx, by, -w / 2), p(sx, sy, -w / 2),
      ].join(' '));
      shape.setAttribute('opacity', h.opacity);
      if (h.cls) shape.setAttribute('class', h.cls);
      if (h.fill) shape.setAttribute('fill', h.fill);
      this.svg.append(shape);
    };

    if (arrow) {
      addArrow({ ...arrow, width: 0.17, opacity: 0.9, cls: 'best' });
    } else {
      // 굵은(더 좋은) 화살표가 위에 오도록 거꾸로 그린다.
      for (const h of (this.hints || []).slice().reverse()) addArrow(h);
      if (this.threat) {
        addArrow({ ...this.threat, width: 0.16, opacity: 0.78, cls: 'threat', fill: '#dc143c' });
      }
    }
    // 사용자 화살표는 맨 위에 그린다.
    for (const u of this.userArrows) {
      addArrow({
        ...u,
        width: 0.17,
        opacity: 0.85,
        cls: 'user-' + u.color,
        fill: USER_ARROW_FILL[u.color],
      });
    }
  }

  // ---------- 마우스로 옮기기 ----------

  _mark() {
    for (const [name, sq] of Object.entries(this.sq)) {
      sq.classList.toggle('sel', name === this.selected);
      sq.classList.toggle('target', this.targets.includes(name));
    }
  }

  _clear() {
    this.selected = null;
    this.targets = [];
    this._mark();
  }

  _down(e) {
    if (e.button === 2) {
      this._rightDown(e);
      return;
    }
    // 왼쪽 클릭으로 판을 누르면 사용자 표시를 지운다.
    if (e.button === 0) this.clearAnnotations();
    if (e.button > 0) return;
    if (!this.handlers || !this.opts || this.opts.locked) return;
    const name = this._squareAt(e.clientX, e.clientY);
    if (!name) return;

    // 기물을 골라 둔 상태에서 갈 수 있는 칸을 누르면 그대로 둔다.
    if (this.selected && this.targets.includes(name)) {
      const from = this.selected;
      this._clear();
      this._completeMove(from, name, false);
      return;
    }

    const targets = this.handlers.targetsOf(name);
    if (!targets.length) {
      this._clear();
      return;
    }
    this.selected = name;
    this.targets = targets;
    this._mark();
    const img = this.sq[name].querySelector('img');
    if (!img) return;
    this.drag = { name, img, x: e.clientX, y: e.clientY, moved: false, id: e.pointerId };
    this.grid.setPointerCapture(e.pointerId);
    e.preventDefault();
  }

  _drag(e) {
    const d = this.drag;
    if (!d) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.hypot(dx, dy) < 5) return;
    d.moved = true;
    this.sq[d.name].classList.add('lift');
    d.img.style.transition = 'none';
    d.img.style.transform = `translate(${dx}px, ${dy}px) scale(1.1)`;
  }

  _up(e) {
    if (e.button === 2 || this.rightDrag) {
      this._rightUp(e);
      return;
    }
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    if (this.grid.hasPointerCapture(d.id)) this.grid.releasePointerCapture(d.id);
    let move = null;
    if (d.moved) {
      const name = this._squareAt(e.clientX, e.clientY);
      d.img.style.transform = '';
      this.sq[d.name].classList.remove('lift');
      if (name && this.targets.includes(name)) move = { from: d.name, to: name };
    }
    const pending = this.pending;
    this.pending = null;
    if (move) {
      this._clear();
      if (pending) this.render(pending);
      this._completeMove(move.from, move.to, true);
    } else if (pending) {
      this.render(pending);
    }
  }

  _cancel() {
    if (this.rightDrag) {
      try {
        if (this.grid.hasPointerCapture(this.rightDrag.id)) {
          this.grid.releasePointerCapture(this.rightDrag.id);
        }
      } catch {
        // 이미 풀렸으면 무시
      }
      this.rightDrag = null;
    }
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    d.img.style.transform = '';
    const pending = this.pending;
    this.pending = null;
    this._clear();
    if (pending) this.render(pending);
  }

  // ---------- 승격 선택 ----------

  _completeMove(from, to, dragged) {
    if (this.handlers.needsPromotion && this.handlers.needsPromotion(from, to)) {
      this._openPromotion(from, to, dragged);
      return;
    }
    this.handlers.onMove(from, to, dragged);
  }

  _openPromotion(from, to, dragged) {
    this._closePromotion(false);
    const fen = this.opts && this.opts.fen;
    const color = fen && fen.split(' ')[1] === 'b' ? 'b' : 'w';
    const flipped = !!(this.opts && this.opts.flipped);
    const p = this._xy(to, flipped);

    const box = document.createElement('div');
    box.className = 'cb-promo';
    box.style.position = 'absolute';
    box.style.left = `${p.c * 12.5}%`;
    box.style.width = '12.5%';
    box.style.zIndex = '20';
    box.style.display = 'flex';
    if (p.r === 0) {
      // 맨 위 줄이면 위에서 아래로 펼친다.
      box.style.top = '0';
      box.style.flexDirection = 'column';
    } else if (p.r === 7) {
      // 맨 아래 줄이면 아래에서 위로 펼친다.
      box.style.bottom = '0';
      box.style.flexDirection = 'column-reverse';
    } else if (p.r < 4) {
      box.style.top = `${p.r * 12.5}%`;
      box.style.flexDirection = 'column';
    } else {
      box.style.bottom = `${(7 - p.r) * 12.5}%`;
      box.style.flexDirection = 'column-reverse';
    }
    box.style.background = 'rgba(255, 255, 255, 0.92)';
    box.style.borderRadius = '4px';
    box.style.boxShadow = '0 2px 8px rgba(0, 0, 0, 0.45)';

    for (const promo of ['q', 'r', 'b', 'n']) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cb-promo-piece';
      btn.dataset.promotion = promo;
      btn.style.display = 'block';
      btn.style.width = '100%';
      btn.style.aspectRatio = '1';
      btn.style.padding = '0';
      btn.style.border = '0';
      btn.style.background = 'transparent';
      btn.style.cursor = 'pointer';
      const img = document.createElement('img');
      img.src = PIECES[color + promo.toUpperCase()];
      img.alt = promo.toUpperCase();
      img.draggable = false;
      img.style.width = '100%';
      img.style.height = '100%';
      img.style.pointerEvents = 'none';
      btn.append(img);
      btn.addEventListener('pointerdown', (ev) => ev.stopPropagation());
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this._closePromotion(false);
        this.handlers.onMove(from, to, dragged, promo);
      });
      box.append(btn);
    }

    this.el.append(box);
    this._promo = { el: box, from, to, dragged };
    // 이번 포인터 이벤트가 끝난 뒤에 바깥 클릭·Escape 취소를 붙인다.
    setTimeout(() => {
      if (!this._promo || this._promo.el !== box) return;
      this._promoOutside = (ev) => {
        if (box.contains(ev.target)) return;
        ev.preventDefault();
        ev.stopPropagation();
        this._closePromotion(true);
      };
      this._promoKey = (ev) => {
        if (ev.key !== 'Escape') return;
        ev.preventDefault();
        ev.stopPropagation();
        this._closePromotion(true);
      };
      document.addEventListener('pointerdown', this._promoOutside, true);
      document.addEventListener('keydown', this._promoKey, true);
    }, 0);
  }

  _closePromotion(renderPending) {
    if (this._promo) {
      this._promo.el.remove();
      this._promo = null;
    }
    if (this._promoOutside) {
      document.removeEventListener('pointerdown', this._promoOutside, true);
      this._promoOutside = null;
    }
    if (this._promoKey) {
      document.removeEventListener('keydown', this._promoKey, true);
      this._promoKey = null;
    }
    if (renderPending && this.pending) {
      const pending = this.pending;
      this.pending = null;
      this.render(pending);
    }
  }

  // ---------- 오른쪽 클릭 표시 ----------

  _rightDown(e) {
    if (!this.opts) return;
    const name = this._squareAt(e.clientX, e.clientY);
    if (!name) return;
    const color = e.shiftKey ? 'red'
      : e.altKey ? 'blue'
        : (e.ctrlKey || e.metaKey) ? 'yellow'
          : 'green';
    this.rightDrag = { from: name, color, id: e.pointerId };
    try {
      this.grid.setPointerCapture(e.pointerId);
    } catch {
      // 캡처를 못 해도 pointerup 은 그리드에서 받는다
    }
    e.preventDefault();
  }

  _rightUp(e) {
    const r = this.rightDrag;
    if (!r) return;
    this.rightDrag = null;
    try {
      if (this.grid.hasPointerCapture(r.id)) this.grid.releasePointerCapture(r.id);
    } catch {
      // 이미 풀렸으면 무시
    }
    const to = this._squareAt(e.clientX, e.clientY);
    if (!to) return;
    e.preventDefault();
    if (to === r.from) {
      // 같은 칸이면 칸 표시를 토글한다(같은 색이면 지우고, 다른 색이면 바꾼다).
      if (this.userMarks.get(to) === r.color) this.userMarks.delete(to);
      else this.userMarks.set(to, r.color);
      this._applyMarks();
    } else {
      // 다른 칸이면 화살표를 토글한다.
      const i = this.userArrows.findIndex(
        (a) => a.from === r.from && a.to === to && a.color === r.color,
      );
      if (i >= 0) this.userArrows.splice(i, 1);
      else this.userArrows.push({ from: r.from, to, color: r.color });
      if (this.opts) this._drawArrows();
    }
  }
}
