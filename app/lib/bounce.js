// The bubbly bits: buttons that squish, little puffs and sparkles. Nothing here runs when animation is off.

const lessMotion = matchMediaSafe('(prefers-reduced-motion: reduce)');
function matchMediaSafe(q) { return globalThis.matchMedia ? matchMedia(q) : { matches: false, addEventListener() {} }; } // tests run without a window
/** settings.motion is 'lively' or 'calm' once someone chooses. Until then Shemai does what the Mac is set to. */
export const macWantsCalm = () => lessMotion.matches;
export const motionFor = (choice) => choice ?? (macWantsCalm() ? 'calm' : 'lively');
export const onMacMotion = (fn) => { lessMotion.addEventListener('change', fn); return () => lessMotion.removeEventListener('change', fn); };
/** main.js keeps data-motion up to date, so styles and scripts only ever look there. */
export const isCalm = () => document.documentElement.dataset.motion === 'calm';

/** Throws small dots out from a point. `bits` are [x, y, dx, dy, size]; the dots clean up after themselves. */
function scatter(host, bits, { ms, fixed, gravity = 0 }) {
  bits.forEach(([x, y, dx, dy, size], i) => {
    const el = document.createElement('i');
    el.className = 'bit'; el.style.cssText = `position:${fixed ? 'fixed' : 'absolute'};left:${x - size / 2}px;top:${y - size / 2}px;width:${size}px;height:${size}px;${i % 3 === 1 ? 'background:var(--accent-2)' : ''}`;
    host.append(el);
    el.animate([{ transform: 'scale(.3)', opacity: 1 }, { transform: `translate(${dx * .75}px,${dy * .75}px) scale(1)`, opacity: .9, offset: .35 }, { transform: `translate(${dx}px,${dy + gravity}px) scale(0)`, opacity: 0 }],
      { duration: ms * (.8 + (i % 4) * .13), easing: 'cubic-bezier(.16,.8,.4,1)', fill: 'forwards' }).onfinish = () => el.remove();
  });
}
/** Dust from under something that just landed. */
export function puff(host, { x, y, w, h }) {
  const n = Math.min(16, 8 + Math.round(w / 80)), bits = [];
  for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, k = Math.floor(i / 2) / (n / 2); bits.push([x + w / 2 + side * w * (.5 - k * .22), y + h - 6, side * (52 - k * 22), -10 - k * 30, 22 - k * 9]); }
  scatter(host, bits, { ms: 520 });
}
/** A ring of dots flying off, for something that went away. */
export const poof = (host, { x, y, w, h }) => scatter(host, Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return [x + w / 2 + Math.cos(a) * w * .2, y + h / 2 + Math.sin(a) * h * .2, Math.cos(a) * w * .34, Math.sin(a) * h * .34, 10 + (i % 3) * 5]; }), { ms: 560 });
/** Sparkles around something just ticked. */
export function burst(el) {
  if (isCalm()) return;
  const r = el.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2;
  scatter(el.closest('dialog') ?? document.body, Array.from({ length: 9 }, (_, i) => { const a = i / 9 * Math.PI * 2 - .4, d = 30 + (i % 2) * 14; return [x, y, Math.cos(a) * d, Math.sin(a) * d, 8 + (i % 3) * 3]; }), { ms: 560, fixed: true, gravity: 8 });
}

/** Every button squishes when pressed and springs back. The squish is a few pixels, whatever the button's size. */
export function startBounce() {
  const PRESS = 'button:not(:disabled), a.nav, summary';
  let held;
  const back = ({ el, x, y }) => el.animate([{ scale: `${1 - x} ${1 - y}` }, { scale: `${1 + x * .8} ${1 + y * .5}`, offset: .3 }, { scale: `${1 - x * .35} ${1 + y * .3}`, offset: .58 }, { scale: '1 1' }], { duration: 460, easing: 'ease-out' });
  const squish = (el) => ({ el, x: Math.min(.1, 5 / (el.offsetWidth || 50)), y: Math.min(.12, 5 / (el.offsetHeight || 50)) });
  const release = (e) => { if (!held || (e?.type === 'blur' && e.target !== window)) return; const h = held; held = null; h.anim.cancel(); back(h); };
  addEventListener('pointerdown', (e) => {
    const el = e.target.closest?.(PRESS); if (!el || e.button || isCalm()) return;
    release(); held = squish(el);
    held.anim = el.animate([{ scale: `${1 - held.x} ${1 - held.y}` }], { duration: 80, easing: 'ease-out', fill: 'forwards' });
  }, true);
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, release, true);
  // Pressed from the keyboard
  addEventListener('click', (e) => { const el = !e.detail && e.isTrusted && e.target.closest?.(PRESS); if (el && !isCalm()) back(squish(el)); }, true);
}
