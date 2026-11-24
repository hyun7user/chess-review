// 체스판. FEN을 받아 그리고, 마지막 수 강조·화살표·판정 배지·이동 애니메이션을 얹는다.
// setHandlers 를 주면 마우스로 기물을 집어 옮길 수 있다(눌러서 끌기, 또는 기물 → 칸 차례로 누르기).

const FILES = 'abcdefgh';
const SVG_NS = 'http://www.w3.org/2000/svg';

export class Board {
  constructor(el, pieceBase) {
    this.el = el;
    this.pieceBase = pieceBase;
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

    this.grid.addEventListener('pointerdown', (e) => this._down(e));
    this.grid.addEventListener('pointermove', (e) => this._drag(e));
    this.grid.addEventListener('pointerup', (e) => this._up(e));
    this.grid.addEventListener('pointercancel', () => this._cancel());
  }

  // targetsOf(square) → 그 칸의 기물이 갈 수 있는 칸 목록, onMove(from, to, dragged)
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

  // opts: { fen, flipped, lastMove, arrow, badge, locked, animate: [{from, to}] }
  render(opts) {
    if (this.drag) {
      // 끌고 있는 중에는 판을 다시 그리지 않고, 놓은 뒤에 반영한다.
      this.pending = opts;
      return;
    }
    this.opts = opts;
    this.selected = null;
    this.targets = [];
    const { fen, flipped = false, lastMove = null, arrow = null, badge = null } = opts;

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
        sq.className = 'cb-sq ' + ((file + rank) % 2 === 0 ? 'dark' : 'light');
        if (lastMove && (lastMove.from === name || lastMove.to === name)) sq.classList.add('last');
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
          img.src = `${this.pieceBase}${color}${p.toUpperCase()}.svg`;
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

    this.svg.replaceChildren();
    if (arrow) {
      const a = this._xy(arrow.from, flipped);
      const b = this._xy(arrow.to, flipped);
      const x1 = a.c + 0.5, y1 = a.r + 0.5, x2 = b.c + 0.5, y2 = b.r + 0.5;
      const len = Math.hypot(x2 - x1, y2 - y1) || 1;
      const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
      const head = 0.42;
      const bx = x2 - ux * head, by = y2 - uy * head;
      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', x1 + ux * 0.2);
      line.setAttribute('y1', y1 + uy * 0.2);
      line.setAttribute('x2', bx);
      line.setAttribute('y2', by);
      const tip = document.createElementNS(SVG_NS, 'polygon');
      const w = 0.26;
      tip.setAttribute(
        'points',
        `${x2},${y2} ${bx - uy * w},${by + ux * w} ${bx + uy * w},${by - ux * w}`,
      );
      this.svg.append(line, tip);
    }

    if (badge && badge.text) {
      const p = this._xy(badge.square, flipped);
      this.badge.hidden = false;
      this.badge.textContent = badge.text;
      this.badge.className = 'cb-badge ' + badge.cls;
      this.badge.style.left = `calc(${(p.c + 1) * 12.5}% - 1.15em)`;
      this.badge.style.top = `calc(${p.r * 12.5}% - 0.35em)`;
    } else {
      this.badge.hidden = true;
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
    if (!this.handlers || !this.opts || this.opts.locked || e.button > 0) return;
    const name = this._squareAt(e.clientX, e.clientY);
    if (!name) return;

    // 기물을 골라 둔 상태에서 갈 수 있는 칸을 누르면 그대로 둔다.
    if (this.selected && this.targets.includes(name)) {
      const from = this.selected;
      this._clear();
      this.handlers.onMove(from, name, false);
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
      this.handlers.onMove(move.from, move.to, true);
    } else if (pending) {
      this.render(pending);
    }
  }

  _cancel() {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    d.img.style.transform = '';
    const pending = this.pending;
    this.pending = null;
    this._clear();
    if (pending) this.render(pending);
  }
}
