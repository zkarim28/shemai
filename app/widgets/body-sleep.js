import { html, useState, useRef, Frame, Btn, IconBtn, Icon, Modal, CatSleep, toast } from '../lib/ui.js';
import { useDay, useDays, useObject, store } from '../lib/store.js';
import { goalOf } from '../lib/derive.js';
import { lastDays, addDays, fmt, fmtTime, toMin, fromMin, relDay, todayKey } from '../lib/dates.js';
import { NightDome } from '../art/body.js';
import { BigTime, TimeBox, Undo, duration } from './body-shared.js';

const CX = 130, CY = 136, R = 111, FROM = 205, SWEEP = 230, SNAP = 15, DUSK = 18 * 60;
const length = (bed, wake) => (toMin(wake) - toMin(bed) + 1440) % 1440;
/** The arc normally runs 6 pm to noon. Day sleepers get an arc that starts before their own bedtime. */
function windowFor(sleep) {
  const len = length(sleep.bed, sleep.wake), from = (toMin(sleep.bed) - DUSK + 1440) % 1440;
  return from + len <= 1080 ? { start: DUSK, span: 1080 } : { start: Math.floor(toMin(sleep.bed) / 60) * 60 - 120, span: Math.max(1080, len + 240) };
}
// The track is a bit more than half a circle: FROM is its left end in degrees, SWEEP how far it turns.
const point = (f, r = R) => { const a = ((FROM - f * SWEEP) * Math.PI) / 180; return [CX + r * Math.cos(a), CY - r * Math.sin(a)]; };
const arc = (a, b) => { const [x1, y1] = point(a), [x2, y2] = point(b); return `M${x1} ${y1} A${R} ${R} 0 ${(b - a) * SWEEP > 180 ? 1 : 0} 1 ${x2} ${y2}`; };

/** Last night's times are the friendliest suggestion; nothing is saved until it is used. */
function usual(date) {
  for (let i = 1; i <= 14; i++) { const s = store.getDay(addDays(date, -i)).sleep; if (s?.bed && s?.wake) return { bed: s.bed, wake: s.wake }; }
  return { bed: '23:00', wake: '07:00' };
}
function useSleep(date) {
  const [day, patch] = useDay(date), [settings] = useObject('settings'), sleep = day.sleep?.bed && day.sleep?.wake ? day.sleep : null;
  const save = (bed, wake) => { const minutes = length(bed, wake); if (minutes) patch({ sleep: { bed, wake, minutes } }); };
  const clear = () => { const before = day.sleep; patch({ sleep: undefined }); return before; };
  const clearWithToast = () => { const before = clear(); toast('Sleep cleared', { undo: () => patch({ sleep: before }) }); };
  return { sleep, save, clear, clearWithToast, restore: (before) => patch({ sleep: before }), goal: goalOf('sleepGoal', settings) * 60, h24: settings.h24 };
}
function compare(minutes, goal) {
  const d = minutes - goal, by = duration(Math.abs(d));
  return Math.abs(d) <= 15 ? `Right around your ${duration(goal)}` : d < 0 ? `${by} short of your ${duration(goal)}. Go gently today.` : `${by} over your ${duration(goal)}. Cozy.`;
}

function SleepArc({ date, sleep, save, h24, draft, setDraft }) {
  const svg = useRef(), held = useRef(null), guess = useRef(), cur = draft ?? sleep ?? (guess.current ??= usual(date)), win = useRef();
  if (!held.current) win.current = windowFor(cur);
  const { start, span } = win.current, at = (t) => (toMin(t) - start + 2880) % 1440, bed = at(cur.bed), wake = bed + length(cur.bed, cur.wake), blank = !sleep && !draft;
  const put = (which, m) => { m = Math.round(m / SNAP) * SNAP; return which === 'bed' ? { bed: fromMin(start + Math.max(0, Math.min(m, wake - SNAP))), wake: cur.wake } : { bed: cur.bed, wake: fromMin(start + Math.max(bed + SNAP, Math.min(m, span, bed + 1425))) }; };
  const down = (which) => (e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); held.current = { which, moved: false }; };
  const move = (e) => {
    if (!held.current) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse());
    let a = (Math.atan2(CY - p.y, p.x - CX) * 180) / Math.PI; if (a < -90) a += 360;
    const f = Math.max(0, Math.min(1, (FROM - a) / SWEEP)), next = put(held.current.which, f * span);
    if (next.bed !== cur.bed || next.wake !== cur.wake) { held.current.next = next; setDraft(next); }
  };
  // Saved once, when the handle is let go.
  const up = () => { const n = held.current?.next; held.current = null; setDraft(null); if (n) save(n.bed, n.wake); };
  const key = (which) => (e) => {
    const by = { ArrowLeft: -15, ArrowDown: -15, ArrowRight: 15, ArrowUp: 15, PageDown: -60, PageUp: 60 }[e.key]; if (!by) return;
    e.preventDefault(); const n = put(which, (which === 'bed' ? bed : wake) + by); save(n.bed, n.wake);
  };
  const handle = (which, m) => {
    const [x, y] = point(m / span), isBed = which === 'bed';
    return html`<g class=${`bd-handle ${which} ${blank ? 'ghost' : ''}`} transform=${`translate(${x} ${y})`} tabindex="0" role="slider" aria-label=${isBed ? 'Bedtime' : 'Wake-up time'} aria-valuemin=${isBed ? 0 : bed + SNAP} aria-valuemax=${isBed ? wake - SNAP : span} aria-valuenow=${m} aria-valuetext=${`${fmtTime(cur[which], h24)}${blank ? ', not logged yet' : ''}`} onPointerDown=${down(which)} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${() => { held.current = null; setDraft(null); }} onKeyDown=${key(which)}>
      <circle r="19" fill="transparent" /><circle class="focus" r="17.500" /><circle class="knob" r="13.500" /><g transform="translate(-8 -8)"><${Icon} name=${isBed ? 'moon' : 'sun'} size=${16} /></g></g>`;
  };
  const min = length(cur.bed, cur.wake);
  return html`<svg ref=${svg} class="bd-arc" viewBox="0 6 260 187" role="group" aria-label="Sleep times">
    <defs><linearGradient id="bd-night" gradientUnits="userSpaceOnUse" x1="19" x2="241" y1="0" y2="0"><stop offset="0" stop-color="#b79bff" /><stop offset=".55" stop-color="#cdb4ff" /><stop offset="1" stop-color="#ffb893" /></linearGradient></defs>
    <path class=${`track ${blank ? 'ghost' : ''}`} d=${arc(0, 1)} />${!blank && html`<path class="band" d=${arc(bed / span, wake / span)} stroke="url(#bd-night)" />`}
    <${NightDome} awake=${blank} />
    ${blank ? html`<text x="130" y="86" class="bd-hours none">Not logged yet</text>` : html`<text x="130" y="96" class="bd-hours">${Math.floor(min / 60)}<tspan class="unit">h</tspan>${min % 60 > 0 && html`<tspan dx="4">${min % 60}</tspan><tspan class="unit">m</tspan>`}</text>`}
    ${handle('bed', bed)}${handle('wake', wake)}</svg>`;
}

function Editor({ date, s }) {
  const [draft, setDraft] = useState(null), { sleep, save, goal, h24 } = s, cur = draft ?? sleep, guess = usual(date);
  return html`<div class="bd-sleep"><${SleepArc} date=${date} ...${s} draft=${draft} setDraft=${setDraft} />
    ${cur ? html`<div class="bd-times"><label><span>In bed</span><${TimeBox} label="Bedtime" h24=${h24} value=${cur.bed} onChange=${(t) => save(t, cur.wake)} /></label><label><span>Awake</span><${TimeBox} label="Wake-up time" h24=${h24} value=${cur.wake} onChange=${(t) => save(cur.bed, t)} /></label></div><p class="small soft bd-note">${compare(length(cur.bed, cur.wake), goal)}</p>`
    : html`<p class="small soft bd-note">Drag the moon and the sun to when you slept.</p><${Btn} small onClick=${() => save(guess.bed, guess.wake)}>Use ${fmtTime(guess.bed, h24)} to ${fmtTime(guess.wake, h24)}<//>`}</div>`;
}
function Nights({ date, goal }) {
  const days = useDays(lastDays(date, 7)), logged = days.filter((d) => d.data.sleep?.minutes), top = Math.max(goal * 1.15, ...logged.map((d) => d.data.sleep.minutes)), avg = logged.reduce((a, d) => a + d.data.sleep.minutes, 0) / logged.length;
  return html`<div class="bd-nights"><div><h4>Last 7 nights</h4><p class="small soft">${logged.length ? `About ${duration(Math.round(avg / 5) * 5)} a night${logged.length < 7 ? `, from ${logged.length} logged` : ''}` : 'Nights you log will show here'}</p></div>
    <div class="bars">${logged.length > 0 && html`<i class="goal" style=${`bottom:calc(22px + (100% - 40px) * ${goal / top})`} />`}${days.map(({ date: d, data }) => { const m = data.sleep?.minutes, name = `${fmt(d, { weekday: 'long' })}: ${m ? duration(m) : 'not logged'}`; return html`<div key=${d} role="img" aria-label=${name} title=${name} class=${d === date ? 'now' : ''}><div class="slot">${m ? html`<b>${(m / 60).toLocaleString(undefined, { maximumFractionDigits: 1 })}</b><i style=${`height:calc((100% - 18px) * ${m / top})`} />` : html`<i class="none" />`}</div><span>${fmt(d, { weekday: 'short' }).slice(0, 2)}</span></div>`; })}</div></div>`;
}

function Sleep({ date, size }) {
  const s = useSleep(date), [open, setOpen] = useState(false), [gone, setGone] = useState(null), { sleep } = s;
  const clear = sleep && html`<${IconBtn} icon="rotate-ccw" label="Clear this night" onClick=${s.clearWithToast} />`;
  if (size === 'small') return html`<${Frame} icon="moon-star" title="Sleep" actions=${html`<${IconBtn} icon="pencil" label="Edit sleep times" onClick=${() => setOpen(true)} />`}>
    <div class="bd-split"><div class="bd-side">${sleep ? html`<${BigTime} minutes=${length(sleep.bed, sleep.wake)} /><span class="small soft">${fmtTime(sleep.bed, s.h24)} to ${fmtTime(sleep.wake, s.h24)}</span><div class="bd-mini" aria-hidden="true"><i style=${`width:${Math.min(100, length(sleep.bed, sleep.wake) / s.goal * 100)}%`} /></div>` : html`<span class="soft">Not logged yet</span><div><${Btn} small icon="moon" onClick=${() => setOpen(true)}>Log sleep<//></div>`}</div><div class=${sleep ? '' : 'bd-faint'}><${CatSleep} size=${94} /></div></div>
    ${open && html`<${Modal} title=${date === todayKey() ? 'Last night' : `Night before ${relDay(date)}`} onClose=${() => setOpen(false)} foot=${html`${sleep && html`<${Btn} icon="rotate-ccw" onClick=${() => setGone(s.clear())}>Clear<//>`}<${Btn} kind="primary" onClick=${() => setOpen(false)}>Done<//>`}>${gone && !sleep && html`<${Undo} onUndo=${() => { s.restore(gone); setGone(null); }}>Night cleared.<//>`}<div class="bd-inmodal"><${Editor} date=${date} s=${s} /></div><//>`}<//>`;
  if (size === 'large') return html`<${Frame} icon="moon-star" title="Sleep" actions=${clear}><div class="bd-sleeplarge"><${Editor} date=${date} s=${s} /><${Nights} date=${date} goal=${s.goal} /></div><//>`;
  return html`<${Frame} icon="moon-star" title="Sleep" actions=${clear}><${Editor} date=${date} s=${s} /><//>`;
}
export default { id: 'sleep', name: 'Sleep', about: 'Slide the moon and sun to when you slept.', icon: 'moon-star', group: 'Body', sizes: ['tall', 'large', 'small'], View: (p) => html`<${Sleep} key=${p.date} ...${p} />` };
