// 읽기 전용 체스판. FEN을 받아 그리고, 마지막 수 강조·화살표·판정 배지를 얹는다.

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
  }

  _xy(square, flipped) {
    const f = FILES.indexOf(square[0]);
    const r = Number(square[1]) - 1;
    return flipped ? { c: 7 - f, r } : { c: f, r: 7 - r };
  }

  render({ fen, flipped = false, lastMove = null, arrow = null, badge = null }) {
    const rows = fen.split(' ')[0].split('/');
    const at = {};
    rows.forEach((row, ri) => {
      let file = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) file += Number(ch);
        else {
          at[FILES[file] + (8 - ri)] = ch;
          file++;
        }
      }
    });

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
        frag.append(sq);
      }
    }
    this.grid.replaceChildren(frag);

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
}
