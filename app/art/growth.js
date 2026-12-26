// Drawings for habits, streaks, medals and balance. All SVG, no image files.
import { html, useState } from '../vendor/preact.js';
import { Icon } from '../lib/ui.js';
import { AREAS } from '../lib/derive.js';
import { Paw } from './cat.js';
let n = 0;
const useGid = (p) => useState(() => `${p}${++n}`)[0];

const METAL = { // light, middle, dark, engraving
  copper: ['#ffd9bd', '#e29a70', '#a85a35', '#5f2c14'], silver: ['#ffffff', '#ccd3e2', '#8d97b0', '#3b4560'],
  gold: ['#fff3bf', '#f6c651', '#c4831c', '#66400a'], moon: ['#ffffff', '#cdd2ff', '#8a8fe0', '#373a86'],
};
/** A collar bell. Not earned yet: an outline waiting for its metal. */
export function Bell({ tier = 'copper', icon = 'paw-print', earned = true, size = 56, class: cls = '' }) {
  const id = useGid('bell'), [a, b, c, ink] = METAL[tier];
  return html`<svg class=${`gr-bell ${earned ? '' : 'locked'} ${cls}`} viewBox="0 0 64 72" width=${size * 64 / 72} height=${size} aria-hidden="true">
    <defs><radialGradient id=${id} cx=".36" cy=".28" r=".85"><stop offset="0" stop-color=${a} /><stop offset=".5" stop-color=${b} /><stop offset="1" stop-color=${c} /></radialGradient></defs>
    <path class="gr-collar" d="M5 8 Q32 23 59 8" fill="none" stroke-width="8" stroke-linecap="round" />
    <g class="gr-bell-in"><circle cx="32" cy="20" r="4.500" fill="none" stroke=${earned ? c : 'var(--ink-3)'} stroke-width="2.500" />
      <circle cx="32" cy="45" r="23" fill=${earned ? `url(#${id})` : 'var(--surface-2)'} stroke=${earned ? c : 'var(--ink-3)'} stroke-width=${earned ? 1.2 : 1.5} stroke-dasharray=${earned ? undefined : '3 4'} />
      ${earned && html`<ellipse cx="22" cy="33" rx="6" ry="3.500" fill="#fff" opacity=".6" transform="rotate(-38 22 33)" />`}
      <g style=${`color:${earned ? ink : 'var(--ink-3)'}`} transform="translate(22 29)"><${Icon} name=${icon} size=${20} /></g>
      <g fill="none" stroke=${earned ? ink : 'var(--ink-3)'} stroke-linecap="round" opacity=${earned ? 0.75 : 0.7}><path d="M12.500 53.500 Q32 60 51.500 53.500" stroke-width="1.600" /><path d="M32 61.500 v5" stroke-width="3" /></g></g>
  </svg>`;
}

/** A ball of yarn that gets bigger and gains windings as the streak grows. */
export function Yarn({ days = 0, size = 84 }) {
  const id = useGid('yarn'), r = 13 + 27 * (1 - Math.exp(-days / 12)), cx = 47, cy = 90 - r, s = r / 40;
  const winds = ['M-40 -8 C-20 -34 18 -36 38 -14', 'M-39 8 C-16 -20 20 -22 40 0', 'M-34 22 C-12 -4 20 -6 37 14', 'M-22 -34 C-34 -8 -28 20 -8 39', 'M-6 -40 C-18 -12 -12 18 8 39', 'M10 -39 C-2 -14 4 14 23 33', 'M-37 -16 C-6 -30 28 -18 39 8', 'M-26 30 C-4 34 22 26 36 16'];
  const show = days ? Math.min(winds.length, 3 + Math.floor(days / 3)) : 3;
  return html`<svg class="gr-yarn" viewBox="0 0 100 100" width=${size} height=${size} aria-hidden="true">
    <defs><clipPath id=${id}><circle r="40" /></clipPath></defs>
    <path class="gr-thread" d=${`M${cx + r * 0.5} ${cy + r * 0.84} C${cx + r + 4} 97 ${cx + r + 1} 84 ${Math.min(92, cx + r + 9)} 86 S96 95 98 90`} fill="none" stroke-width="2.600" stroke-linecap="round" />
    <g class="gr-ball" transform=${`translate(${cx} ${cy}) scale(${s})`}><circle r="40" class="gr-yarn-fill" /><g clip-path=${`url(#${id})`} fill="none" stroke-width=${2.6 / Math.sqrt(s)} stroke-linecap="round">${winds.slice(0, show).map((d, i) => html`<path key=${i} class=${i % 2 ? 'lo' : 'hi'} d=${d} />`)}</g></g>
  </svg>`;
}

const pt = (deg, r) => [120 + r * Math.sin(deg * Math.PI / 180), 120 - r * Math.cos(deg * Math.PI / 180)];
const reach = (score) => 24 + score * 6.4;
const petal = (len) => `M0 -15 C-19 ${-len * 0.45 - 6} -17 ${-len} 0 ${-len} C17 ${-len} 19 ${-len * 0.45 - 6} 0 -15 Z`;
/** Eight petals, one per area of life. Longer petal = higher score. `before` draws last month as a thin outline. */
export function BalanceFlower({ scores = {}, before, size = 240, selected, onPick, plain, label }) {
  const box = plain ? '30 30 180 180' : '0 0 240 240';
  return html`<svg class="gr-flower" viewBox=${box} width=${size} height=${size} role=${onPick ? 'group' : 'img'} aria-label=${label}>
    <g fill="none" stroke="var(--line)"><circle cx="120" cy="120" r=${reach(5)} /><circle cx="120" cy="120" r=${reach(10)} /></g>
    ${AREAS.map((a, i) => { const deg = i * 45, v = scores[a.id] ?? 0, [x, y] = pt(deg, 105), [x1, y1] = pt(deg - 22.5, 119), [x2, y2] = pt(deg + 22.5, 119), on = selected === a.id;
      const pick = onPick && { role: 'button', tabindex: 0, 'aria-pressed': on, 'aria-label': `${a.name}: ${v ? `${v} of 10` : 'not rated yet'}`, onClick: () => onPick(a.id), onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(a.id); } } };
      return html`<g key=${a.id} class=${`gr-petal ${on ? 'on' : ''} ${v ? '' : 'none'}`} data-tip=${`${a.name}: ${v ? `${v} of 10` : 'not rated yet'}`} ...${pick}>
        <path d=${`M120 120 L${x1} ${y1} A119 119 0 0 1 ${x2} ${y2} Z`} fill="transparent" />
        <g transform=${`translate(120 120) rotate(${deg})`}>${v ? html`<path class="gr-petal-fill" d=${petal(reach(v))} />` : html`<circle cy="-25" r="4" class="gr-bud" />`}${before?.[a.id] ? html`<path class="gr-petal-before" d=${petal(reach(before[a.id]))} />` : null}</g>
        ${!plain && html`<circle class="gr-petal-spot" cx=${x} cy=${y} r="15" /><g class="gr-petal-icon" transform=${`translate(${x - 9} ${y - 9})`}><${Icon} name=${a.icon} size=${18} /></g>`}</g>`; })}
    <circle cx="120" cy="120" r="15" class="gr-heart" /><g class="gr-heart-paw" transform="translate(111 110.500)"><${Paw} size=${18} /></g>
  </svg>`;
}

/** Three rings, outside in. A null value means nothing was planned: a quiet dotted line, not an empty track. */
export function ThreeRings({ rings, size = 110, children }) {
  return html`<div class="gr-rings" style=${`width:${size}px;height:${size}px`}><svg viewBox="0 0 100 100" width=${size} height=${size} aria-hidden="true">${rings.map((g, i) => { const r = 45 - i * 11, c = 2 * Math.PI * r;
    return g.value === null ? html`<circle key=${g.id} class="none" cx="50" cy="50" r=${r} fill="none" stroke-width="1.500" stroke-dasharray=".1 5" stroke-linecap="round" />`
      : html`<g key=${g.id} fill="none" stroke=${g.color} stroke-width="8"><circle cx="50" cy="50" r=${r} opacity=".22" /><circle class="arc" cx="50" cy="50" r=${r} stroke-linecap="round" transform="rotate(-90 50 50)" stroke-dasharray=${c} stroke-dashoffset=${c * (1 - g.value)} opacity=${g.value ? 1 : 0} /></g>`; })}</svg><div>${children}</div></div>`;
}
