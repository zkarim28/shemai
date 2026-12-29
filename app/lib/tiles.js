// Picking up, carrying and dropping dashboard tiles. The page decides the order; this makes the tiles move.
// Each tile sits in the grid and springs drive how far it is drawn from there, so a tile that changes
// place starts where it was and bounces to its new spot.
import { isCalm, puff, poof } from './bounce.js';

/** Where a dense CSS grid puts each { w, h } tile, in cells. Must match `.board` in shell.css. */
export function pack(tiles, cols) {
  const taken = new Set();
  return tiles.map((t) => {
    const w = Math.min(t.w, cols);
    for (let row = 0; ; row++) for (let col = 0; col + w <= cols; col++) {
      const cells = [];
      for (let y = 0; y < t.h; y++) for (let x = 0; x < w; x++) cells.push(`${row + y},${col + x}`);
      if (cells.some((c) => taken.has(c))) continue;
      cells.forEach((c) => taken.add(c));
      return { col, row };
    }
  });
}
/** The place in the order that puts `tile` nearest to a point. `at(cell)` turns a cell into a position. */
export function nearest(others, tile, cols, now, x, y, at) {
  const far = (i) => { const p = at(pack([...others.slice(0, i), tile, ...others.slice(i)], cols)[i]); return Math.hypot(p.x - x, p.y - y); };
  let best = now, least = far(now) - 20; // staying put wins unless somewhere else is clearly nearer
  for (let i = 0; i <= others.length; i++) { const d = far(i); if (d < least - .5 || (Math.abs(d - least) <= .5 && best !== now && Math.abs(i - now) < Math.abs(best - now))) { best = i; least = d; } }
  return best;
}
export const span = (size) => ({ w: size === 'wide' || size === 'large' ? 2 : 1, h: size === 'tall' || size === 'large' ? 2 : 1 });

const KEYS = ['x', 'y', 'turn', 'lift', 'squash', 'sx', 'sy'];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mid = (b) => [b.x + b.w / 2, b.y + b.h / 2];

export class Tiles {
  /** onOrder(uid, index) while carrying; onDrop(uid, index), with index null if it should go back. */
  constructor(board, air, { onOrder, onDrop }) { Object.assign(this, { board, air, onOrder, onDrop, all: new Map(), list: [], held: null }); this.frame = this.frame.bind(this); }

  /** Call after every render, before paint. */
  sync(list, cols) {
    const key = `${cols}|${list.map((t) => t.uid + t.size)}`, moved = key !== this.key, calm = isCalm(), first = !this.all.size, seen = new Set();
    this.key = key; this.list = list; this.cols = cols;
    for (const el of this.board.querySelectorAll(':scope > [data-uid]')) {
      const id = el.dataset.uid, box = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
      let t = this.all.get(id); seen.add(id);
      if (!t) {
        t = { id, wait: 0 }; for (const k of KEYS) t[k] = t['v' + k] = 0;
        if (!calm && first) { const i = list.findIndex((x) => x.uid === id); t.y = 34; t.sx = t.sy = -.08; t.wait = i * .024; el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, delay: i * 24, fill: 'backwards' }); }
        else if (!calm) t.sx = t.sy = -.7;
        this.all.set(id, t);
      } else if (moved && !calm) {
        const [ax, ay] = mid(t.box), [bx, by] = mid(box);
        t.x += ax - bx; t.y += ay - by; t.sx += clamp(t.box.w / box.w - 1, -.4, .5); t.sy += clamp(t.box.h / box.h - 1, -.4, .5);
      }
      t.el = el; t.box = box;
    }
    for (const id of this.all.keys()) if (!seen.has(id)) this.all.delete(id);
    const slot = this.board.querySelector('.slot'), h = this.held && this.all.get(this.held.id);
    if (slot && h) Object.assign(slot.style, { left: `${h.box.x}px`, top: `${h.box.y}px`, width: `${h.box.w}px`, height: `${h.box.h}px` });
    this.draw(); this.wake();
  }

  /** The window changed size: learn the new places without animating. */
  resync() { this.sync(this.list, this.cols); }

  pick(e, id) {
    const t = this.all.get(id); if (!t || this.held) return;
    const b = this.board.getBoundingClientRect(), css = getComputedStyle(this.board), [cx, cy] = mid(t.box);
    const from = this.list.findIndex((x) => x.uid === id);
    this.held = { id, from, index: from, pointer: e.pointerId, px: e.clientX, py: e.clientY, gx: e.clientX - b.x - cx - t.x, gy: e.clientY - b.y - cy - t.y, gap: parseFloat(css.columnGap), row: parseFloat(css.gridAutoRows), last: 0, t0: performance.now() };
    t.el.dataset.air = 'held'; t.falling = false; if (!isCalm()) { t.vsquash = -2.6; t.vlift = .5; }
    document.documentElement.classList.add('carrying');
    try { this.board.setPointerCapture(e.pointerId); } catch { /* the pointer is already up */ }
    const mine = (f) => (ev) => { if (ev.pointerId === this.held?.pointer) f(ev); };
    const on = { pointermove: mine((ev) => { this.held.px = ev.clientX; this.held.py = ev.clientY; }), pointerup: mine(() => this.drop()), pointercancel: mine(() => this.drop()), blur: (ev) => ev.target === window && this.drop(), keydown: (ev) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); this.drop(true); } } };
    for (const k in on) addEventListener(k, on[k], true);
    this.off = () => { for (const k in on) removeEventListener(k, on[k], true); };
    this.onOrder(id, from); this.wake();
  }
  drop(cancel) {
    const h = this.held, t = h && this.all.get(h.id); if (!h) return;
    if (!cancel) this.choose(true);
    this.held = null; this.off(); document.documentElement.classList.remove('carrying');
    if (t) { t.falling = true; t.el.dataset.air = 'falling'; }
    this.onDrop(h.id, cancel || h.index === h.from ? null : h.index); this.wake();
  }
  /** Which place is the carried tile nearest to? */
  choose(now) {
    const h = this.held, t = h && this.all.get(h.id), i = h ? this.list.findIndex((x) => x.uid === h.id) : -1;
    if (!t || i < 0 || (!now && performance.now() - h.last < 110)) return;
    const b = this.board.getBoundingClientRect(), cell = (b.width - h.gap * (this.cols - 1)) / this.cols;
    const x = h.px - b.x - h.gx - t.box.w / 2, y = h.py - b.y - h.gy - t.box.h / 2;
    const size = (w) => span(w.size), others = this.list.filter((_, j) => j !== i).map(size);
    const to = nearest(others, size(this.list[i]), this.cols, i, x, y, (c) => ({ x: c.col * (cell + h.gap), y: c.row * (h.row + h.gap) }));
    if (to !== h.index) { h.index = to; h.last = performance.now(); this.onOrder(h.id, to); }
  }

  /** A happy little hop, to point something out. */
  hop(id) { const t = this.all.get(id); if (!t || isCalm()) return; t.vy = -260; t.vsquash = -2; this.wake(); }
  /** Call just before removing a tile: a copy of it pops where it was. */
  pop(id) {
    const t = this.all.get(id); if (!t || isCalm()) return;
    const ghost = t.el.cloneNode(true); ghost.removeAttribute('data-uid'); ghost.inert = true; ghost.classList.add('ghost');
    ghost.style.cssText = `position:absolute;left:${t.box.x}px;top:${t.box.y}px;width:${t.box.w}px;height:${t.box.h}px`;
    this.air.append(ghost);
    ghost.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09) rotate(1.5deg)', offset: .4 }, { transform: 'scale(.1) rotate(-9deg)', opacity: 0 }], { duration: 300, easing: 'ease-in', fill: 'forwards' }).onfinish = () => ghost.remove();
    setTimeout(() => poof(this.air, t.box), 190);
  }

  wake() { if (!this.raf) { this.then = performance.now(); this.raf = requestAnimationFrame(this.frame); } }
  frame(now) {
    this.raf = 0;
    const dt = Math.min(.034, Math.max(.001, (now - this.then) / 1000)), calm = isCalm(), h = this.held; this.then = now;
    if (h) {
      // Near the top or bottom of the window, the page scrolls along
      const edge = 100, up = clamp((edge - h.py) / edge, 0, 1), more = this.board.getBoundingClientRect().bottom > innerHeight - edge, down = more ? clamp((h.py - innerHeight + edge) / edge, 0, 1) : 0;
      if (up || down) scrollBy({ top: (down - up) * 1000 * dt, behavior: 'instant' });
      this.choose();
      const b = this.board.getBoundingClientRect(); h.x = h.px - b.x - h.gx; h.y = h.py - b.y - h.gy;
    }
    let busy = !!h;
    for (const t of this.all.values()) {
      if (t.wait > 0) { t.wait -= dt; busy = true; continue; }
      const held = h?.id === t.id;
      if (calm) { for (const k of KEYS) t[k] = t['v' + k] = 0; if (held) { t.x = h.x - mid(t.box)[0]; t.y = h.y - mid(t.box)[1]; } else if (t.falling) this.land(t, true); continue; }
      for (let left = dt; left > 0; left -= 1 / 240) this.step(t, held ? h : null, Math.min(left, 1 / 240), now / 1000);
      if (t.falling && Math.abs(t.lift) < .015 && Math.hypot(t.x, t.y) < 9) this.land(t);
      if (!held) { if (t.falling || KEYS.some((k) => Math.abs(t[k]) > (k.length === 1 ? .1 : .0008) || Math.abs(t['v' + k]) > (k.length === 1 ? 2 : .02))) busy = true; else for (const k of KEYS) t[k] = t['v' + k] = 0; }
    }
    this.draw();
    if (busy) this.raf = requestAnimationFrame(this.frame);
  }
  step(t, h, dt, now) {
    const pull = (k, to, stiff, drag) => { const v = 'v' + k; t[v] += ((to - t[k]) * stiff - t[v] * drag) * dt; t[k] += t[v] * dt; };
    if (h) {
      const [cx, cy] = mid(t.box), air = now - h.t0 / 1000;
      // Floats a little above the board, trails behind the pointer and swings as it is carried
      pull('x', h.x - cx, 560, 34); pull('y', h.y - cy - 10 + Math.sin(air * 3.1) * 3, 560, 34);
      pull('turn', clamp(t.vx * .009, -11, 11) + Math.sin(air * 2.3) * .7, 170, 11); pull('lift', .06, 420, 17);
      t.squash += clamp((Math.abs(t.vx) - Math.abs(t.vy)) * .000032, -.05, .05) * dt * 18;
    } else {
      const [stiff, drag] = t.falling ? [420, 32] : [210, 17];
      pull('x', 0, stiff, drag); pull('y', 0, stiff, drag); pull('turn', 0, 300, 20); pull('lift', 0, 560, 36);
    }
    pull('squash', 0, 480, 14); pull('sx', 0, 260, 17); pull('sy', 0, 260, 17);
  }
  land(t, quiet) {
    t.falling = false; delete t.el.dataset.air; if (quiet) return;
    t.vsquash = 2.3; puff(this.air, t.box);
    const [x, y] = mid(t.box);
    for (const o of this.all.values()) { if (o === t) continue; const [a, b] = mid(o.box), d = Math.hypot(a - x, b - y) || 1, f = 330 * Math.exp(-d / 330); o.vx += (a - x) / d * f; o.vy += (b - y) / d * f; }
  }
  draw() {
    for (const t of this.all.values()) {
      const still = KEYS.every((k) => t[k] === 0);
      t.el.toggleAttribute('data-moving', Math.hypot(t.x, t.y) > 14); // solid, so text doesn't show through other tiles
      t.el.style.transform = still ? '' : `translate(${t.x.toFixed(2)}px,${t.y.toFixed(2)}px) rotate(${t.turn.toFixed(3)}deg) scale(${(1 + t.lift + t.sx + t.squash).toFixed(4)},${(1 + t.lift + t.sy - t.squash).toFixed(4)})`;
    }
  }
  stop() { cancelAnimationFrame(this.raf); this.raf = 0; if (this.held) { this.off(); this.held = null; document.documentElement.classList.remove('carrying'); } }
}
