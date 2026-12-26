// Shemai herself. Everything is drawn here as SVG; there are no image files.
import { html } from '../vendor/preact.js';
let n = 0;
const INK = '#4b3346', FUR = '#fffdfb', SHADE = '#eadfe6', PINK = '#ffb3bf', BLUSH = '#ffc9cf', EDGE = '#d9c3d0';

const ear = html`<path d="M22 47 C17 27 19 12 25 10 C31 9 43 19 50 29 Z" /><path d="M78 47 C83 27 81 12 75 10 C69 9 57 19 50 29 Z" />`;
const innerEar = html`<g fill=${PINK}><path d="M27 35 C24.5 25 25 18.500 27.500 18 C30.500 17.600 36 22.500 39.500 27.500 Z" /><path d="M73 35 C75.500 25 75 18.500 72.500 18 C69.500 17.600 64 22.500 60.500 27.500 Z" /></g>`;
const line = { fill: 'none', stroke: INK, 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };

// mood: 1 stormy, 2 low, 3 okay, 4 good, 5 glowing; also 'sleep', 'wink', 'happy'
function Eyes({ mood }) {
  const dot = (x, r = 4.300) => html`<g><ellipse cx=${x} cy="56" rx=${r} ry=${r * 1.180} fill=${INK} /><circle cx=${x + 1.500} cy="53.800" r="1.500" fill="#fff" /></g>`;
  if (mood === 'sleep') return html`<g ...${line}><path d="M29 56 q5 4.500 10 0" /><path d="M61 56 q5 4.500 10 0" /></g>`;
  if (mood === 5 || mood === 'happy') return html`<g ...${line}><path d="M29 58 q5 -7 10 0" /><path d="M61 58 q5 -7 10 0" /></g>`;
  if (mood === 'wink') return html`<g>${dot(34)}<path ...${line} d="M61 57 q5 -5 10 0" /></g>`;
  if (mood === 1) return html`<g><g ...${line}><path d="M28 50 l10 4" /><path d="M72 50 l-10 4" /></g>${dot(34.500, 3.400)}${dot(65.500, 3.400)}</g>`;
  if (mood === 2) return html`<g><g ...${line} stroke-width="2.200"><path d="M29 49.500 l8 -3" /><path d="M71 49.500 l-8 -3" /></g>${dot(34, 3.800)}${dot(66, 3.800)}</g>`;
  return html`<g>${dot(34)}${dot(66)}</g>`;
}
function Mouth({ mood }) {
  const nose = html`<path d="M47.200 62.500 q2.800 -1.600 5.600 0 q-.6 3 -2.800 3.600 q-2.200 -.6 -2.800 -3.600 Z" fill="#ff93a6" />`;
  const d = mood === 1 ? 'M44 72 q6 -5 12 0' : mood === 2 ? 'M45 71 q5 -3 10 0' : mood === 3 ? 'M46 70 h8' : 'M42.500 67.500 q3.750 4.800 7.500 0 q3.750 4.800 7.500 0';
  return html`<g>${mood === 5 && html`<path d="M45.500 69.500 q4.500 9 9 0 Z" fill="#ff8fa3" />`}${nose}<path ...${line} stroke-width="2.200" d=${d} /></g>`;
}
function Collar({ kind }) {
  if (kind === 'bow') return html`<g fill="#ff7f9f" stroke="#d95c80" stroke-width="1.200" stroke-linejoin="round"><path d="M76 24 C68 15 61 17 63 25 C64 31 71 30 76 26 Z" /><path d="M76 24 C82 13 91 14 90 23 C89 30 82 30 76 26 Z" /><circle cx="76" cy="25" r="3.600" /></g>`;
  if (kind === 'flower') return html`<g>${[0, 72, 144, 216, 288].map((a) => html`<ellipse cx="75" cy="18" rx="4.200" ry="5.800" fill="#ffd1e0" stroke="#f29ab8" stroke-width=".8" transform=${`rotate(${a} 75 24)`} />`)}<circle cx="75" cy="24" r="3.400" fill="#ffc94d" /></g>`;
  if (kind === 'crown') return html`<path d="M38 24 L36 9 L44 16 L50 6 L56 16 L64 9 L62 24 Z" fill="#ffd166" stroke="#dea23a" stroke-width="1.500" stroke-linejoin="round" />`;
  if (kind === 'leaf') return html`<g><path d="M50 26 C49 18 52 12 60 9 C62 17 58 23 50 26 Z" fill="#8fcf8a" stroke="#5fa765" stroke-width="1.200" /><path d="M50 26 L57 14" stroke="#5fa765" stroke-width="1.200" fill="none" /></g>`;
  return null;
}
/** The head on its own: logo, mood picker, avatars. */
export function CatFace({ mood = 4, size = 48, collar, title, class: cls = '' }) {
  const id = `cf${useId()}`;
  return html`<svg class=${`cat ${cls}`} viewBox="0 0 100 92" width=${size} height=${size * 0.92} role=${title ? 'img' : undefined} aria-label=${title} aria-hidden=${title ? undefined : 'true'}>
    <defs><radialGradient id=${id} cx=".42" cy=".3" r=".85"><stop offset=".45" stop-color=${FUR} /><stop offset="1" stop-color=${SHADE} /></radialGradient></defs>
    <g fill=${`url(#${id})`} stroke=${EDGE} stroke-width="1.6" stroke-linejoin="round" paint-order="stroke">${ear}<path d="M50 24 C73 24 88 38 88 57 C88 76 72 87 50 87 C28 87 12 76 12 57 C12 38 27 24 50 24 Z" /></g>
    ${innerEar}
    <g fill=${BLUSH} opacity=${mood === 1 ? 0.3 : 0.85}><ellipse cx="25" cy="66" rx="6.500" ry="4" /><ellipse cx="75" cy="66" rx="6.500" ry="4" /></g>
    <g class="cat-eyes"><${Eyes} mood=${mood} /></g><${Mouth} mood=${mood} />
    <g stroke="#cdbbc7" stroke-width="1.400" stroke-linecap="round" fill="none"><path d="M17 58 L5 55.500 M17 63 L5.500 64.500 M83 58 L95 55.500 M83 63 L94.500 64.500" /></g>
    <${Collar} kind=${collar} />
  </svg>`;
}
/** Sitting cat, for headers and empty states. */
export function CatSit({ mood = 4, size = 120, collar, class: cls = '' }) {
  const id = `cs${useId()}`;
  return html`<svg class=${`cat cat-sit ${cls}`} viewBox="0 0 120 150" width=${size * 0.8} height=${size} aria-hidden="true">
    <defs><linearGradient id=${id} x1="0" y1="0" x2="0" y2="1"><stop offset=".3" stop-color=${FUR} /><stop offset="1" stop-color=${SHADE} /></linearGradient></defs>
    <path class="cat-tail" d="M86 134 C112 136 116 112 105 101 C100 96 94 101 98 107 C103 115 98 122 84 120" fill=${`url(#${id})`} stroke=${EDGE} stroke-width="1.4" />
    <path d="M60 72 C84 72 93 100 92 124 C91.500 139 82 142 60 142 C38 142 28.500 139 28 124 C27 100 36 72 60 72 Z" fill=${`url(#${id})`} stroke=${EDGE} stroke-width="1.4" />
    <g fill=${FUR} stroke="#ded0d9" stroke-width="1.300"><ellipse cx="49" cy="138" rx="10" ry="6.500" /><ellipse cx="71" cy="138" rx="10" ry="6.500" /></g>
    <g stroke="#ded0d9" stroke-width="1.300" stroke-linecap="round"><path d="M46 138 v3 M50 138 v3 M68 138 v3 M72 138 v3" /></g>
    <g transform="translate(10 2)"><${CatHead} mood=${mood} collar=${collar} gid=${id} /></g>
  </svg>`;
}
/** Curled up asleep. `breath` 0..1 swells the body (for breathing exercises). */
export function CatSleep({ size = 120, class: cls = '', breath }) {
  const id = `cz${useId()}`;
  const s = breath === undefined ? undefined : `transform:scale(${1 + breath * 0.1},${1 + breath * 0.22});transform-origin:92px 92px`;
  return html`<svg class=${`cat cat-sleep ${cls}`} viewBox="0 0 160 100" width=${size} height=${size * 0.625} aria-hidden="true">
    <defs><linearGradient id=${id} x1="0" y1="0" x2="0" y2="1"><stop offset=".35" stop-color=${FUR} /><stop offset="1" stop-color=${SHADE} /></linearGradient></defs>
    <g class=${breath === undefined ? 'cat-belly' : ''} style=${s}><path d="M34 94 C32 58 58 30 94 30 C130 30 153 56 151 82 C150 91 144 95 134 95 Z" fill=${`url(#${id})`} stroke=${EDGE} stroke-width="1.4" /><path d="M104 92 C96 72 110 56 128 60" fill="none" stroke=${EDGE} stroke-width="1.6" stroke-linecap="round" /></g>
    <path d="M149 74 C160 92 142 99 122 98 L70 98 C60 98 60 87 70 87 L118 88 C130 88 137 84 138 74 C139 67 146 67 149 74 Z" fill=${FUR} stroke=${EDGE} stroke-width="1.4" stroke-linejoin="round" />
    <g transform="translate(4 30) scale(.72)"><${CatHead} mood="sleep" gid=${id} /></g>
  </svg>`;
}
function CatHead({ mood, collar, gid }) {
  return html`<g><g fill=${`url(#${gid})`} stroke=${EDGE} stroke-width="1.6" stroke-linejoin="round" paint-order="stroke">${ear}<path d="M50 24 C73 24 88 38 88 57 C88 76 72 87 50 87 C28 87 12 76 12 57 C12 38 27 24 50 24 Z" fill=${FUR} /></g>${innerEar}
    <g fill=${BLUSH} opacity=".85"><ellipse cx="25" cy="66" rx="6.500" ry="4" /><ellipse cx="75" cy="66" rx="6.500" ry="4" /></g>
    <g class="cat-eyes"><${Eyes} mood=${mood} /></g><${Mouth} mood=${mood === 'sleep' ? 4 : mood} /><${Collar} kind=${collar} /></g>`;
}
export const Paw = ({ size = 16, class: cls = '' }) => html`<svg class=${cls} viewBox="0 0 24 24" width=${size} height=${size} fill="currentColor" aria-hidden="true"><ellipse cx="5" cy="11.500" rx="2.300" ry="3" transform="rotate(-22 5 11.500)" /><ellipse cx="9.500" cy="6.200" rx="2.400" ry="3.300" transform="rotate(-6 9.500 6.200)" /><ellipse cx="14.500" cy="6.200" rx="2.400" ry="3.300" transform="rotate(6 14.500 6.200)" /><ellipse cx="19" cy="11.500" rx="2.300" ry="3" transform="rotate(22 19 11.500)" /><path d="M12 11.500c3.200 0 6.300 3.300 6.300 6 0 2-1.500 3-3.200 3-1.300 0-2-.6-3.100-.6s-1.800.6-3.100.6c-1.700 0-3.200-1-3.200-3 0-2.700 3.100-6 6.300-6Z" /></svg>`;

import { useState } from '../vendor/preact.js';
function useId() { const [id] = useState(() => ++n); return id; }
