// Drawings for the Mind and Life widgets.
import { html, useState } from '../lib/ui.js';
import { CatFace } from './cat.js';
let n = 0;
const useId = (p) => useState(() => `${p}${++n}`)[0];

/** A ball of yarn. left: 1 is a full ball, 0 is all unrolled. */
export function YarnBall({ left = 1, size = 96, color = 'var(--accent)' }) {
  const id = useId('yb'), v = Math.max(0, Math.min(1, left)), k = v ? 0.3 + 0.7 * Math.sqrt(v) : 0, r = 38 * k;
  const light = `color-mix(in srgb, ${color} 58%, #fff)`, deep = `color-mix(in srgb, ${color} 74%, #2a1030)`;
  return html`<svg class="md-yarn" viewBox="10 4 118 88" width=${size} height=${(size * 88) / 118} aria-hidden="true">
    <defs><clipPath id=${id}><circle r="38" /></clipPath></defs>
    <ellipse cx=${50} cy="87" rx=${10 + r * 0.8} ry="3.500" fill="var(--c-ink)" opacity=".16" />
    <path d="M50 86 C66 87 72 79 82 81 C92 83 88 91 97 89 C108 87 101 74 111 74 C120 74 118 84 125 82" pathLength="100" fill="none" stroke=${deep} stroke-width="3.600" stroke-linecap="round" stroke-dasharray=${`${12 + 88 * (1 - v)} 200`} />
    ${k > 0 && html`<g transform=${`translate(50 ${87 - r}) scale(${k})`}><circle r="38" fill=${color} />
      <g clip-path=${`url(#${id})`} fill="none" stroke-width="3" stroke-linecap="round" transform=${`rotate(${(1 - v) * 900})`}>
        <g stroke=${deep} opacity=".75"><path d="M-40 -8 C-20 -34 14 -38 34 -20" /><path d="M-42 4 C-18 -26 20 -28 42 -6" /><path d="M-40 17 C-16 -14 22 -16 42 8" /></g>
        <g stroke=${light}><path d="M-14 -40 C8 -20 10 16 -8 40" /><path d="M-2 -40 C20 -20 22 16 6 40" /><path d="M10 -40 C32 -20 34 12 20 36" /></g>
        <g stroke=${deep} opacity=".75"><path d="M-36 24 C-22 6 -2 6 6 38" /><path d="M-40 34 C-28 18 -14 18 -8 42" /></g></g></g>`}
  </svg>`;
}

const at = (deg, r) => [60 + r * Math.sin((deg * Math.PI) / 180), 60 - r * Math.cos((deg * Math.PI) / 180)].map((x) => x.toFixed(2));
/** Shemai's clock: her tail curls round to the minute and the bell sits on the hour. */
export function CatClock({ hour, minute, size = 110, mood = 4, collar }) {
  const deg = Math.max(5, minute * 6), [x, y] = at(deg, 51), [bx, by] = at((hour % 12) * 30 + minute / 2, 37);
  const tail = `M60 9 A51 51 0 ${deg > 180 ? 1 : 0} 1 ${x} ${y}`;
  return html`<svg class="md-dial" viewBox="0 0 120 120" width=${size} height=${size} aria-hidden="true">
    <circle cx="60" cy="60" r="51" fill="none" stroke="var(--surface-3)" stroke-width="10" opacity=".45" />${Array.from({ length: 12 }, (_, i) => { const [cx, cy] = at(i * 30, 51); return html`<circle cx=${cx} cy=${cy} r=${i % 3 ? 1.8 : 2.8} fill="var(--ink-3)" opacity=${i % 3 ? 0.65 : 1} />`; })}
    <path d=${tail} fill="none" stroke="#d9c3d0" stroke-width="12.500" stroke-linecap="round" /><path d=${tail} fill="none" stroke="#fffdfb" stroke-width="10" stroke-linecap="round" />
    <circle cx=${x} cy=${y} r="4" fill="#eadfe6" />
    <g transform="translate(31 34)"><${CatFace} size=${58} mood=${mood} collar=${collar} /></g>
    <g transform=${`translate(${bx} ${by})`}><circle r="6.500" fill="#ffd166" stroke="#c98a2b" stroke-width="1.400" /><path d="M-6 -.8 h12" stroke="#c98a2b" stroke-width="1.300" /><circle cy="2.800" r="1.400" fill="#7a4d12" /></g>
  </svg>`;
}

/** Three small drawings for the gentle day list. */
export const Basic = ({ kind, size = 30 }) => html`<svg viewBox="0 0 40 40" width=${size} height=${size} aria-hidden="true" stroke-linejoin="round" stroke-linecap="round">
  ${kind === 'water' ? html`<path d="M10 7 h20 l-2.600 25 q-.3 2.500 -2.800 2.500 h-9.200 q-2.500 0 -2.800 -2.500 Z" fill="#ffffff" stroke="#8aa9c9" stroke-width="1.600" /><path d="M11.300 16 q4.300 -2.500 8.700 0 t8.700 0 l-1.700 15.600 q-.2 1.500 -1.800 1.500 h-10.400 q-1.600 0 -1.800 -1.500 Z" fill="#8fd0ff" />`
    : kind === 'food' ? html`<path d="M5 19 h30 q0 14 -11 15.500 h-8 Q5 33 5 19 Z" fill="#ffb3bf" stroke="#c96a80" stroke-width="1.600" /><path d="M9 19 q2 -7 8 -5.500 q4 -5 8.500 -.5 q6 -.5 6 6 Z" fill="#fff6e6" stroke="#d5b98d" stroke-width="1.600" /><path d="M15 26.500 q3.600 -3.600 7.500 0 q-3.900 3.600 -7.500 0 Z M22.500 26.500 l3.200 -2.400 v4.800 Z" fill="#fff" />`
    : html`<path d="M4 20 q0 -9 8 -8 q8 -3 16 0 q8 -1 8 8 q0 10 -8 8.500 q-8 2.500 -16 0 q-8 1.500 -8 -8.500 Z" fill="#e2d2ff" stroke="#9a80cc" stroke-width="1.600" /><path d="M14 20.500 q2.200 2 4.400 0 M22 20.500 q2.200 2 4.400 0" fill="none" stroke="#6b4f9e" stroke-width="1.700" />`}</svg>`;
