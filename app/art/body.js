// Drawings for the Body widgets. Plain SVG, moved by css/body.css or by numbers passed in.
import { html, useState } from '../vendor/preact.js';
import { CatFace, CatSleep, Paw } from './cat.js';
let n = 0;
const useId = (p) => useState(() => `${p}${++n}`)[0];
const FUR = '#fffdfb', SHADE = '#eadfe6', EDGE = '#c9afbf', INK = '#4b3346';

// ------------------------------------------------------------------ fishbowl
const BOWL = 'M52.6 38 C8 62 4 130 46 158 C74 180 126 180 154 158 C196 130 192 62 147.400 38 Z';
const wave = (h) => `M-100 0 ${Array.from({ length: 8 }, () => `q12.500 ${-h} 25 0 t25 0`).join(' ')} V200 H-100 Z`;

function Goldfish({ mood }) {
  const line = { fill: 'none', stroke: INK, 'stroke-width': 1.7, 'stroke-linecap': 'round' };
  return html`<g stroke-linejoin="round">
    <g class="bd-fishtail"><path d="M-14 0 C-24 -13 -34 -13 -36 -8 C-33 -4 -32 -1 -32 0 C-32 1 -33 5 -36 9 C-33 13 -23 12 -14 0 Z" fill="#ffbe8f" stroke="#e8814b" stroke-width="1" /><path d="M-19 0 L-30 -5 M-19 1 L-30 6" stroke="#f29a63" stroke-width="1" stroke-linecap="round" /></g>
    <path d="M-8 -10 C-5 -20 6 -20 10 -10 Z" fill="#ffbe8f" stroke="#e8814b" stroke-width="1" />
    <path d="M20 0 C17 -13 -5 -17 -17 0 C-5 17 17 13 20 0 Z" fill="#ff9f63" stroke="#e8814b" stroke-width="1" />
    <path d="M18.500 3 C12 12 -4 13 -14 3 C-4 7 9 7 18.500 3 Z" fill="#ffd9b8" />
    <path class="bd-fishfin" d="M-1 3 C-8 5 -10 11 -6 12 C-1 12 3 8 3 4 Z" fill="#ffbe8f" stroke="#e8814b" stroke-width="1" />
    ${mood === 0 ? html`<path ...${line} d="M7 -2 q3 2.600 6 0" />` : mood === 3 ? html`<path ...${line} d="M7 -1 q3 -4.600 6 0" />` : html`<g><circle cx="10" cy="-3" r="2.900" fill=${INK} /><circle cx="11" cy="-4" r="1" fill="#fff" /></g>`}
    <ellipse cx="6.500" cy="3.600" rx="2.500" ry="1.600" fill="#ff7d6e" opacity=".55" />
    <path ...${line} stroke-width="1.400" d=${mood === 0 ? 'M14.500 4 h2.500' : mood === 1 ? 'M14 3.500 q1.500 1 3 0' : 'M13 3 q2 3 4.600 .2'} /></g>`;
}
/** level 0..1. `drop` changes each time water is added, which lets one drop fall in. */
export function Fishbowl({ level, drop, full }) {
  const id = useId('bowl'), y = 143 - 85 * level, mood = level === 0 ? 0 : level < 0.45 ? 1 : level < 1 ? 2 : 3;
  const fishY = y + (163 - y) * (level < 0.2 ? 0.55 : 0.45), swim = 26 + 22 * Math.min(1, level * 1.6);
  return html`<svg class="bd-bowl" viewBox="0 0 200 184" aria-hidden="true">
    <defs><clipPath id=${`${id}c`}><path d=${BOWL} /></clipPath>
      <linearGradient id=${`${id}w`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--water)" stop-opacity=".62" /><stop offset=".65" stop-color="color-mix(in oklab, var(--water) 78%, #3557c4)" stop-opacity=".8" /></linearGradient>
      <radialGradient id=${`${id}g`} cx=".35" cy=".25" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".3" /><stop offset=".6" stop-color="#fff" stop-opacity=".06" /><stop offset="1" stop-color="#fff" stop-opacity=".2" /></radialGradient></defs>
    <ellipse cx="100" cy="175" rx="60" ry="7" fill="#1a081f" opacity=".16" />
    <path d=${BOWL} fill=${`url(#${id}g)`} />
    <g clip-path=${`url(#${id}c)`}>
      <g class="bd-level" style=${`transform:translateY(${y}px)`}><path class="bd-wave back" d=${wave(5)} fill="var(--water)" opacity=".4" /><path class="bd-wave" d=${wave(4)} fill=${`url(#${id}w)`} /></g>
      <g class="bd-weed" fill="none" stroke="#6fbf8f" stroke-linecap="round" stroke-width="4.500"><path d="M146 172 C138 158 154 150 146 136" /><path d="M155 170 C152 160 162 154 157 146" stroke="#8ed3a5" stroke-width="3.500" /></g>
      <g transform="translate(0 -7)"><ellipse cx="60" cy="172" rx="17" ry="8" fill="#f3c9b4" /><ellipse cx="86" cy="175" rx="18" ry="8" fill="#d8b7e0" /><ellipse cx="115" cy="175" rx="17" ry="7" fill="#f7dcb0" /><ellipse cx="141" cy="172" rx="17" ry="8" fill="#eab3c0" /><ellipse cx="100" cy="179" rx="30" ry="7" fill="#c9a6bb" /></g>
      <g class="bd-level" style=${`transform:translateY(${fishY}px)`}><g class=${`bd-swim ${mood === 0 ? 'nap' : ''}`} style=${`--swim:${swim}px`}><g class="bd-bob"><${Goldfish} mood=${mood} /></g></g></g>
      ${mood > 1 && html`<g class="bd-bubbles" fill="#fff" opacity=".65"><circle cx="72" cy="150" r="2.600" /><circle cx="84" cy="156" r="1.800" /><circle cx="124" cy="152" r="2.200" /></g>`}
    </g>
    ${drop > 0 && html`<g key=${drop} class="bd-drop"><path d="M100 2 C105 10 108 13 108 18 A8 8 0 0 1 92 18 C92 13 95 10 100 2 Z" fill="var(--water)" stroke="#fff" stroke-opacity=".5" /></g><ellipse key=${`r${drop}`} class="bd-ripple" cx="100" cy=${y} rx="26" ry="5" fill="none" stroke="#fff" stroke-width="2" />`}
    <path d=${BOWL} fill="none" stroke="var(--ink)" stroke-opacity=".34" stroke-width="2.200" />
    <ellipse cx="100" cy="37" rx="50" ry="7.500" fill="#ffffff1f" stroke="var(--ink)" stroke-opacity=".42" stroke-width="2.600" />
    <g fill="none" stroke="#fff" stroke-linecap="round"><path d="M30 78 C22 98 24 122 36 138" stroke-width="6" opacity=".5" /><path d="M42 148 q3 3 5 4" stroke-width="5" opacity=".45" /><path d="M166 66 C173 76 176 86 176 96" stroke-width="3" opacity=".4" /></g>
    ${full && html`<g class="bd-glints" fill="var(--warn)"><path d="M22 40 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 Z" /><path d="M180 34 l2.200 5 5 2.200 -5 2.200 -2.200 5 -2.200 -5 -5 -2.200 5 -2.200 Z" /></g>`}
  </svg>`;
}

// ---------------------------------------------------------------- night dome
const STARS = [[62, 92, 1.4], [78, 66, 1.8], [101, 53, 1.2], [160, 51, 1.6], [186, 70, 1.3], [203, 98, 1.6], [55, 122, 1.2], [68, 142, 1], [192, 128, 1.1], [142, 60, 1], [116, 60, 1], [212, 116, 1]];
/** The sky under the sleep arc. `awake` draws the pale, unlogged version. */
export function NightDome({ awake }) {
  const id = useId('dome');
  return html`<g><defs><linearGradient id=${id} x1="0" x2="1" y1=".2" y2="0"><stop offset="0" stop-color="#a0567f" /><stop offset=".3" stop-color="#4a3580" /><stop offset=".68" stop-color="#3f3f92" /><stop offset="1" stop-color="#d98a86" /></linearGradient></defs>
    <path d="M45.300 172 A92 92 0 1 1 214.700 172 Z" fill=${`url(#${id})`} opacity=${awake ? 0.62 : 1} />
    <g class="bd-stars" fill="#fff4dc">${STARS.map(([x, y, r], i) => html`<circle cx=${x} cy=${y} r=${r} style=${`animation-delay:${-i * 0.7}s`} opacity=${awake ? 0.4 : 0.9} />`)}</g>
    <ellipse cx="130" cy="173" rx="72" ry="9" fill="#ffb3bf" /><ellipse cx="130" cy="171" rx="67" ry="7" fill="#ffd0d6" />
    <g transform="translate(76 104)"><${CatSleep} size=${108} /></g></g>`;
}

// ---------------------------------------------------------------- paw trail
/** `value` 0..1 fills the prints from left to right. */
export function PawTrail({ value, count = 10, width = 230, height = 40 }) {
  const end = 38, gap = (width - end - 12) / (count - 1), on = value >= 1 ? count : Math.floor(value * count + 0.001), part = value * count - on;
  return html`<svg class="bd-trail" viewBox=${`0 0 ${width} ${height}`} aria-hidden="true">
    ${Array.from({ length: count }, (_, i) => {
      const x = 7 + i * gap, t = (i / count) * Math.PI * 2, y = height / 2 + Math.sin(t) * height * 0.13 + (i % 2 ? 6.5 : -6.5), a = 90 + Math.cos(t) * 9;
      return html`<g key=${i} transform=${`translate(${x} ${y}) rotate(${a})`}><g class=${`bd-print ${i < on ? 'on' : ''}`} style=${`--d:${(i % 5) * 60}ms;${i === on && part > 0.15 ? 'opacity:.62;color:var(--accent)' : ''}`}><g transform="translate(-7.500 -7.500)"><${Paw} size=${15} /></g></g></g>`;
    })}
    <g transform=${`translate(${width - 27} ${height / 2 - 12})`}>${value >= 1 ? html`<g class="bd-pop"><${CatFace} size=${27} mood=${5} /></g>` : html`<g transform="translate(13 12)"><path d="M12 0 C8 -8 -3 -8 -8 -1 L-13 -6 C-14 -2 -14 2 -13 6 L-8 1 C-3 8 8 8 12 0 Z" fill="var(--c-family)" stroke="var(--c-ink)" stroke-opacity=".35" /><circle cx="6.500" cy="-1.500" r="1.300" fill="var(--c-ink)" /></g>`}</g></svg>`;
}

// --------------------------------------------------------------------- bell
const METAL = [['#c7bcc6', '#8d8190', '#5f5464'], ['#e8b99a', '#b9795a', '#804a36'], ['#f0c48c', '#c98a45', '#8c5826'], ['#f4f4fb', '#b9bdd2', '#777c99'], ['#ffe9a8', '#efbb4a', '#b07a1b'], ['#fff3c4', '#ffcf57', '#c58a1c']];
/** A collar bell that gets shinier: `tier` 0..9 is the number of milestones reached. */
export function Bell({ tier = 0, size = 90 }) {
  const id = useId('bell'), [a, b, c] = METAL[Math.min(5, Math.ceil(tier * 0.62))], shine = 0.18 + Math.min(1, tier / 7) * 0.72;
  return html`<svg class="bd-bell" viewBox="0 0 100 100" width=${size} height=${size} aria-hidden="true">
    <defs><radialGradient id=${id} cx=".36" cy=".3" r=".8"><stop offset="0" stop-color=${a} /><stop offset=".55" stop-color=${b} /><stop offset="1" stop-color=${c} /></radialGradient></defs>
    <path d="M6 14 C32 27 68 27 94 14 L94 24 C68 37 32 37 6 24 Z" fill="#ff8fab" stroke="#d95c80" stroke-width="1.200" /><path d="M10 19.500 C34 31 66 31 90 19.500" fill="none" stroke="#ffd3de" stroke-width="1.500" stroke-dasharray="3 4" />
    <g class="bd-swing"><circle cx="50" cy="31" r="6" fill="none" stroke=${c} stroke-width="3.500" />
      <circle cx="50" cy="62" r="27" fill=${`url(#${id})`} stroke=${c} stroke-width="1.200" />
      <path d="M23.500 60 C35 66 65 66 76.500 60 L76.300 66 C65 71.500 35 71.500 23.700 66 Z" fill=${c} opacity=".45" />
      <circle cx="50" cy="75" r="4.200" fill="#3c2536" /><path d="M50 77 V88" stroke="#3c2536" stroke-width="3" stroke-linecap="round" />
      <path d="M32 54 C33 46 38 41 45 40" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=${shine} /></g>
    ${tier > 1 && html`<g class="bd-glints" fill="var(--warn)"><path d="M84 42 l2.400 6 6 2.400 -6 2.400 -2.400 6 -2.400 -6 -6 -2.400 6 -2.400 Z" />${tier > 3 && html`<path d="M15 66 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" />`}${tier > 5 && html`<path d="M78 82 l1.600 4 4 1.600 -4 1.600 -1.600 4 -1.600 -4 -4 -1.600 4 -1.600 Z" />`}</g>`}</svg>`;
}
/** A two-tone capsule for the vitamin list. */
export const Capsule = ({ color, size = 24 }) => html`<svg width=${size} height=${size} viewBox="0 0 24 24" aria-hidden="true" style="flex:none"><g transform="rotate(-38 12 12)" stroke="var(--c-ink)" stroke-opacity=".35"><path d="M12 7 H18 a5 5 0 0 1 0 10 H12 Z" fill="#fffdfb" /><path d="M12 7 H6 a5 5 0 0 0 0 10 H12 Z" fill=${color} /></g></svg>`;

// ------------------------------------------------- Shemai showing exercises
// A pose is a flat list of numbers, so any two can be blended.
const pose = (p) => [p.head[0], p.head[1], p.head[2] ?? 0, ...p.neck, ...(p.mid ?? [(p.neck[0] + p.hip[0]) / 2, (p.neck[1] + p.hip[1]) / 2]), ...p.hip, ...p.armL, ...p.armR, ...p.legL, ...p.legR, ...(p.tail ?? [p.hip[0] + 34, p.hip[1] - 8])];
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const ease = (t) => (1 - Math.cos(Math.PI * t)) / 2;
/** Moves through the poses in a loop, resting briefly on each. t runs 0..1. */
const loop = (...ps) => (t) => { const x = t * ps.length, i = Math.floor(x) % ps.length, f = x - Math.floor(x); return lerp(ps[i], ps[(i + 1) % ps.length], ease(Math.min(1, f / 0.8))); };
const M = 240;
const flip = (p) => pose({ head: [M - p.head[0], p.head[1], -(p.head[2] ?? 0)], neck: [M - p.neck[0], p.neck[1]], mid: p.mid && [M - p.mid[0], p.mid[1]], hip: [M - p.hip[0], p.hip[1]], armL: fx(p.armR), armR: fx(p.armL), legL: fx(p.legR), legR: fx(p.legL), tail: p.tail });
const fx = (l) => l.map((v, i) => (i % 2 ? v : M - v));
const swap = (p) => pose({ ...p, armL: p.armR, armR: p.armL, legL: p.legR, legR: p.legL });
const stand = { head: [120, 60, 0], neck: [120, 96], hip: [120, 136], armL: [96, 114, 90, 134], armR: [144, 114, 150, 134], legL: [107, 164, 105, 190], legR: [133, 164, 135, 190], tail: [156, 126] };
const S = pose(stand);
const four = { head: [184, 112, 0], neck: [158, 136], hip: [88, 138], armL: [150, 164, 150, 190], armR: [164, 164, 164, 190], legL: [94, 188, 62, 190], legR: [82, 188, 50, 190], tail: [52, 112] };
const side = { ...stand, armL: [110, 116, 118, 136], armR: [108, 118, 120, 138], legL: [118, 164, 118, 190], legR: [123, 164, 123, 190], tail: [84, 126] };
const bend = { ...stand, head: [142, 66, 18], neck: [131, 98], mid: [121, 116], armL: [92, 74, 118, 34], armR: [158, 114, 138, 132] };
const march = { ...stand, legL: [96, 146, 101, 170], armR: [146, 108, 142, 88], armL: [98, 116, 98, 136] };
const lunge = { ...side, head: [124, 78, 0], neck: [122, 112], hip: [120, 150], armL: [106, 128, 118, 146], armR: [104, 130, 118, 148], legR: [160, 154, 160, 190], legL: [104, 184, 70, 188], tail: [82, 138] };
const dog = { ...four, head: [178, 106, 0], armR: [192, 144, 231, 138], legL: [60, 138, 24, 128] };
const kneel = { head: [186, 114, 0], neck: [160, 134], hip: [98, 156], armL: [154, 160, 158, 190], armR: [160, 162, 164, 190], legL: [68, 186, 44, 176], legR: [64, 188, 38, 178], tail: [64, 134] };
const plank = { head: [190, 130, 0], neck: [164, 148], hip: [108, 152], armL: [160, 186, 180, 190], armR: [166, 188, 188, 190], legL: [76, 166, 44, 184], legR: [74, 170, 40, 188], tail: [74, 128] };
const rest = { head: [174, 172, 14], neck: [148, 170], mid: [118, 146], hip: [88, 166], armL: [180, 188, 206, 188], armR: [184, 190, 212, 190], legL: [118, 188, 74, 190], legR: [114, 190, 68, 190], tail: [48, 152] };
const down = { head: [50, 164, -14], neck: [78, 176], hip: [130, 178], armL: [98, 188, 120, 190], armR: [100, 190, 124, 190], legL: [160, 146, 168, 190], legR: [166, 146, 176, 190], tail: [128, 190] };
const circle = (t) => { const a = t * Math.PI * 2 - Math.PI / 2, x = Math.cos(a), y = Math.sin(a); return pose({ ...stand, armR: [140 + 22 * x, 100 + 22 * y, 140 + 46 * x, 100 + 46 * y], armL: [100 - 22 * x, 100 + 22 * y, 100 - 46 * x, 100 + 46 * y] }); };
// secs: one full repeat. far: the left limbs are behind the body (side view).
export const MOVES = {
  march: { name: 'March on the spot', cue: 'Lift each knee and let your arms swing.', secs: 1.9, at: loop(pose(march), flip(march)) },
  arms: { name: 'Arm circles', cue: 'Big slow circles, shoulders soft.', secs: 3.4, at: circle },
  sidebend: { name: 'Side bends', cue: 'Reach up and over, one side and then the other.', secs: 5.6, at: loop(S, pose(bend), S, flip(bend)) },
  squat: { name: 'Squats', cue: 'Sit back as if there’s a cushion behind you.', secs: 3.2, at: loop(pose({ ...stand, legL: [104, 164, 100, 190], legR: [136, 164, 140, 190] }), pose({ head: [120, 88, 0], neck: [120, 124], hip: [120, 160], armL: [98, 134, 110, 118], armR: [142, 134, 130, 118], legL: [88, 166, 98, 190], legR: [152, 166, 142, 190], tail: [160, 154] })) },
  reach: { name: 'Reach up tall', cue: 'Rise onto your toes as your arms go up.', secs: 4, at: loop(S, pose({ ...stand, head: [120, 52, 0], neck: [120, 87], hip: [120, 127], armL: [84, 72, 86, 36], armR: [156, 72, 154, 36], legL: [107, 156, 106, 188], legR: [133, 156, 134, 188], tail: [158, 112] })) },
  arch: { name: 'Cat stretch', cue: 'Round your back, then let it sink. Shemai’s favourite.', secs: 5.2, far: true, at: loop(pose({ ...four, head: [186, 150, 20], mid: [122, 92], tail: [54, 158] }), pose({ ...four, head: [188, 104, -12], mid: [122, 162], tail: [56, 92] })) },
  bridge: { name: 'Bridge', cue: 'Press through your feet and lift your hips.', secs: 3.6, far: true, at: loop(pose(down), pose({ ...down, hip: [134, 144], mid: [106, 160], tail: [128, 178] })) },
  birddog: { name: 'Reach and balance', cue: 'Opposite arm and leg. Slow and steady.', secs: 6, far: true, at: loop(pose(four), pose(dog), pose(four), swap(dog)) },
  jacks: { name: 'Star jumps', cue: 'Step out instead of jumping if you like.', secs: 1.5, at: loop(S, pose({ ...stand, head: [120, 52, 0], neck: [120, 88], hip: [120, 128], armL: [86, 76, 66, 48], armR: [154, 76, 174, 48], legL: [96, 158, 80, 188], legR: [144, 158, 160, 188], tail: [160, 110] })) },
  lunge: { name: 'Lunges', cue: 'Step forward, dip, and swap legs.', secs: 5, far: true, at: loop(pose(side), pose(lunge), pose(side), swap(lunge)) },
  pushup: { name: 'Knee push-ups', cue: 'Lower slowly, push the floor away.', secs: 3.2, far: true, at: loop(pose(kneel), pose({ ...kneel, head: [188, 148, 4], neck: [162, 166], hip: [100, 172], armL: [136, 158, 158, 190], armR: [140, 160, 164, 190], tail: [64, 148] })) },
  plank: { name: 'Plank', cue: 'Hold still like a very focused cat.', secs: 4, far: true, at: loop(pose(plank), pose({ ...plank, neck: [164, 146], hip: [108, 149], head: [190, 127, 0], tail: [70, 122] })) },
  child: { name: 'Resting stretch', cue: 'Sink back, arms long, slow breaths.', secs: 6, far: true, at: loop(pose(rest), pose({ ...rest, mid: [118, 138], head: [173, 170, 12], tail: [46, 146] })) },
};
/** One moment of a move: t is 0..1 through the repeat. */
export function MoveFigure({ move, t }) {
  const m = MOVES[move], p = m.at(((t % 1) + 1) % 1), dx = m.far ? 3 : 13, hx = m.far ? 3 : 10;
  const [x, y, r, nx, ny, mx, my, px, py] = p, L = p.slice(9, 13), R = p.slice(13, 17), KL = p.slice(17, 21), KR = p.slice(21, 25), T = p.slice(25);
  const joint = (sx, sy, a) => `M${sx} ${sy} L${a[0]} ${a[1]} L${a[2]} ${a[3]}`;
  const body = `M${nx} ${ny} Q${mx} ${my} ${px} ${py}`;
  const armR = joint(nx + dx, ny + 4, R), legR = joint(px + hx, py + 2, KR), armL = joint(nx - dx, ny + 4, L), legL = joint(px - hx, py + 2, KL);
  const stroke = { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' };
  const near = m.far ? [armR, legR] : [armL, legL, armR, legR], far = m.far ? [armL, legL] : [];
  const tail = `M${px} ${py + 6} Q${(px + T[0]) / 2 + (T[0] > px ? 12 : -12)} ${py + 14} ${T[0]} ${T[1]}`;
  return html`<svg class="bd-figure" viewBox="0 14 240 194" aria-hidden="true">
    <ellipse cx="120" cy="197" rx="112" ry="9" fill="var(--accent-2)" opacity=".5" /><ellipse cx="120" cy="196" rx="100" ry="6" fill="var(--accent-2)" opacity=".5" />
    <path d=${tail} ...${stroke} stroke=${EDGE} stroke-width="13" /><path d=${tail} ...${stroke} stroke=${SHADE} stroke-width="10" />
    ${far.map((d) => html`<path d=${d} ...${stroke} stroke=${EDGE} stroke-width="17" />`)}${far.map((d) => html`<path d=${d} ...${stroke} stroke=${SHADE} stroke-width="14" />`)}
    ${near.map((d) => html`<path d=${d} ...${stroke} stroke=${EDGE} stroke-width="18" />`)}<path d=${body} ...${stroke} stroke=${EDGE} stroke-width="43" />
    ${near.map((d) => html`<path d=${d} ...${stroke} stroke=${FUR} stroke-width="15" />`)}<path d=${body} ...${stroke} stroke=${FUR} stroke-width="40" />
    ${(m.far ? [armR] : [armL, armR]).map((d) => html`<path d=${d} ...${stroke} stroke=${EDGE} stroke-opacity=".42" stroke-width="17.500" /><path d=${d} ...${stroke} stroke=${FUR} stroke-width="15" />`)}
    <path d=${`M${nx - dx + 5} ${ny + 5} H${nx + dx - 5}`} ...${stroke} stroke=${FUR} stroke-width="19" />
    <g transform=${`translate(${x} ${y}) rotate(${r}) translate(-36 -36)`}><${CatFace} size=${72} mood=${move === 'child' ? 'sleep' : 4} />
      <path d="M12.500 27.500 C24 17.500 48 17.500 59.500 27.500 L61.500 33 C49 22.500 23 22.500 10.500 33 Z" fill="#ff8fab" stroke="#d95c80" stroke-width="1" stroke-linejoin="round" /></g></svg>`;
}
