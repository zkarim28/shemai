import { html, useState, useEffect, useRef, Frame, Btn, IconBtn, Icon, Modal, Seg, Field, Chip, Paw, CatSit, Ring, Stepper, Switch, toast } from '../lib/ui.js';
import { useDay, useDays, useObject, store } from '../lib/store.js';
import { weekOf, fmt, todayKey } from '../lib/dates.js';
import { MOVES, MoveFigure } from '../art/body.js';
import { useStopwatch, isCalm, plural } from './body-shared.js';

// --------------------------------------------------------------- the routine
const LEVELS = {
  gentle: { name: 'Gentle', work: 30, rest: 20, moves: ['arms', 'squat', 'sidebend', 'bridge', 'arch', 'reach', 'birddog'] },
  steady: { name: 'Steady', work: 40, rest: 10, moves: ['squat', 'jacks', 'lunge', 'plank', 'bridge', 'pushup', 'birddog', 'arms'] },
};
/** Rest comes first in each pair, so there is always time to see the next move. Every length is exact. */
export function buildRoutine(minutes, level) {
  const { work, rest, moves } = LEVELS[level], count = Math.floor((minutes * 60) / (work + rest));
  const order = ['march', ...Array.from({ length: count - 2 }, (_, i) => moves[i % moves.length]), 'child'], steps = [];
  let at = 0;
  order.forEach((move, i) => { steps.push({ kind: 'rest', move, i, from: at, to: at + rest }, { kind: 'work', move, i, from: at + rest, to: at + rest + work }); at += rest + work; });
  return { steps, count, total: at, order };
}
const logWorkout = (date, w) => store.patchDay(date, (d) => ({ workouts: [...(d.workouts ?? []), w] }));
const unlog = (date, at) => store.patchDay(date, (d) => { const left = (d.workouts ?? []).filter((w) => w.at !== at); return { workouts: left.length ? left : undefined }; });

let audio;
/** Browsers only allow sound after a click, so this is first called by the Start button. */
function chime(freq = 0, secs = 0.16) {
  try {
    audio ??= new AudioContext(); if (audio.state === 'suspended') audio.resume();
    if (!freq) return;
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = 'sine'; o.frequency.value = freq; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + secs);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + secs + 0.02);
  } catch { /* no sound available, the screen still shows everything */ }
}

/** Shemai showing a move. Runs on its own clock; still pictures swap slowly when animation is off. */
function Demo({ move, playing = true }) {
  const [t, set] = useState(0), secs = MOVES[move].secs;
  useEffect(() => {
    if (!playing) return;
    if (isCalm()) { const k = setInterval(() => set((x) => (x + 0.25) % 1), 1500); return () => clearInterval(k); }
    let f, last = performance.now(); const run = (now) => { const d = (now - last) / 1000; last = now; set((x) => (x + d / secs) % 1); f = requestAnimationFrame(run); };
    f = requestAnimationFrame(run); return () => cancelAnimationFrame(f);
  }, [move, playing]);
  return html`<${MoveFigure} move=${move} t=${t} />`;
}

function Guide({ onClose }) {
  const [settings, patch] = useObject('settings'), prefs = { minutes: 5, level: 'gentle', sound: true, ...settings.workoutGuide };
  const [plan, setPlan] = useState(null), root = useRef(), close = useRef(onClose); close.current = onClose;
  const stage = useRef('setup'), ask = useRef();
  const set = (p) => patch((s) => ({ workoutGuide: { ...prefs, ...s.workoutGuide, ...p } }));
  // If the browser closes the dialog by itself (pressing Escape twice), don't leave a hidden one behind.
  useEffect(() => { const d = root.current.closest('dialog'), f = () => close.current(); d.addEventListener('close', f); return () => d.removeEventListener('close', f); }, []);
  const preview = buildRoutine(prefs.minutes, prefs.level), unique = [...new Set(preview.order)];
  const leave = () => (stage.current === 'running' ? ask.current?.() : onClose());
  return html`<${Modal} full title="Move with Shemai" onClose=${leave}><div class="bd-guide" ref=${root}>
    ${plan ? html`<${Player} plan=${plan} prefs=${prefs} setPrefs=${set} stage=${stage} ask=${ask} onClose=${onClose} />`
    : html`<div class="bd-setup"><div class="hero"><${Demo} move="reach" /></div><div class="col" style="gap:18px">
        <div><h2>A little movement, no equipment</h2><p class="soft" style="margin-top:6px">Copy Shemai, rest when she rests, and skip anything that doesn’t feel right.</p></div>
        <div class="row wrap" style="gap:14px 28px"><div class="field"><span>How long</span><${Seg} label="How long" value=${prefs.minutes} onChange=${(minutes) => set({ minutes })} options=${[5, 10, 15].map((id) => ({ id, name: `${id} min` }))} /></div>
          <div class="field"><span>How lively</span><${Seg} label="How lively" value=${prefs.level} onChange=${(level) => set({ level })} options=${Object.entries(LEVELS).map(([id, l]) => ({ id, name: l.name }))} /></div></div>
        <div class="row"><${Switch} label="Soft sounds" on=${prefs.sound} onChange=${(sound) => set({ sound })} /><span>Soft sounds when it’s time to switch</span></div>
        <div><p class="small muted" style="margin-bottom:8px">${preview.count} rounds: ${LEVELS[prefs.level].work} seconds moving, ${LEVELS[prefs.level].rest} resting</p><div class="row wrap">${unique.map((m) => html`<${Chip} key=${m}>${MOVES[m].name}<//>`)}</div></div>
        <div><${Btn} kind="primary" icon="play" class="bd-go" onClick=${() => { chime(); stage.current = 'running'; setPlan(preview); }}>Start<//></div></div></div>`}</div><//>`;
}

function Player({ plan, prefs, setPrefs, stage, ask, onClose }) {
  const [done, setDone] = useState(null), moved = useRef({ ms: 0, last: 0 }).current, heard = useRef(''), logged = useRef(false), main = useRef();
  const save = (minutes) => { if (logged.current) return; logged.current = true; const date = todayKey(), at = new Date().toISOString(); logWorkout(date, { name: `${LEVELS[prefs.level].name} moves with Shemai`, minutes, at }); return { date, at }; };
  const clock = useStopwatch(plan.total * 1000, () => { const minutes = Math.max(1, Math.round(moved.ms / 60000)); if (prefs.sound) { chime(660, 0.3); setTimeout(() => chime(880, 0.5), 180); } stage.current = 'done'; setDone({ minutes, saved: true }); save(minutes); });
  const s = clock.ms / 1000, idx = Math.max(0, plan.steps.findIndex((x) => s < x.to)), step = plan.steps[idx], left = Math.ceil(step.to - s), isRest = step.kind === 'rest';
  // Only time that really passed counts: skipping ahead adds nothing.
  if (clock.running) { moved.ms += Math.max(0, clock.ms - moved.last); } moved.last = clock.ms;
  const jump = (sec) => { moved.last = sec * 1000; heard.current = ''; clock.seek(sec * 1000); };
  const next = () => { if (idx + 1 < plan.steps.length) jump(step.to); else finish(); };
  const back = () => jump(s - step.from > 3 || idx === 0 ? step.from : plan.steps[idx - 1].from);
  const finish = () => { clock.pause(); const minutes = Math.round(moved.ms / 60000); if (moved.ms < 30000) { onClose(); return; } stage.current = 'done'; setDone({ minutes: Math.max(1, minutes), saved: false }); };
  ask.current = finish;
  useEffect(() => { clock.start(); main.current?.focus(); }, []);
  useEffect(() => {
    if (!clock.running || !prefs.sound) return;
    const key = `${idx}:${left}`; if (heard.current === key) return; const fresh = heard.current.split(':')[0] !== String(idx); heard.current = key;
    if (fresh && idx) chime(isRest ? 520 : 780, 0.32); else if (left <= 3 && left > 0) chime(440);
  }, [idx, left, clock.running]);
  if (done) return html`<div class="bd-done"><${CatSit} size=${190} mood=${5} collar="flower" /><h2>${done.saved ? 'Lovely work' : 'That counts too'}</h2><p class="soft">You moved with Shemai for ${plural(done.minutes, 'minute')}.${done.saved ? ' It’s in today’s log.' : ''}</p>
    <div class="row">${done.saved ? html`<${Btn} kind="primary" onClick=${onClose}>Close<//>` : html`<${Btn} onClick=${onClose}>Don’t save<//><${Btn} kind="primary" onClick=${() => { save(done.minutes); toast('Added to today'); onClose(); }}>Save ${plural(done.minutes, 'minute')}<//>`}</div></div>`;
  const keys = (e) => { if (e.target.closest('button')) return; if (e.key === ' ') { e.preventDefault(); clock.running ? clock.pause() : clock.start(); } if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') back(); };
  return html`<div class="bd-play" tabindex="-1" ref=${main} onKeyDown=${keys}>
    <div class="top" aria-live="polite"><span class="chip">${isRest ? (idx === 0 ? 'Get ready' : 'Rest, then') : `Round ${step.i + 1} of ${plan.count}`}</span><h2>${MOVES[step.move].name}</h2><p class="soft">${MOVES[step.move].cue}</p></div>
    <div class=${`scene ${isRest ? 'resting' : ''}`}><${Demo} move=${step.move} playing=${clock.running} /></div>
    <div class="panel"><${Ring} size=${148} width=${12} color=${isRest ? 'var(--accent-2)' : 'var(--accent)'} value=${(step.to - s) / (step.to - step.from)}><span class="big" role="timer" aria-label=${`${left} seconds left`}>${left}</span><div class="small soft">${clock.running ? (isRest ? 'rest' : 'move') : 'paused'}</div><//>
      <div class="row ctl"><${IconBtn} solid icon="arrow-left" size=${20} label="Back" onClick=${back} /><button type="button" class="bd-main" aria-label=${clock.running ? 'Pause' : 'Continue'} title=${clock.running ? 'Pause' : 'Continue'} onClick=${() => (clock.running ? clock.pause() : (chime(), clock.start()))}><${Icon} name=${clock.running ? 'pause' : 'play'} size=${26} /></button><${IconBtn} solid icon="skip-forward" size=${20} label="Skip" onClick=${next} /></div>
      <div class="row"><${Btn} small icon=${prefs.sound ? 'volume-2' : 'volume-x'} aria-pressed=${prefs.sound} onClick=${() => { chime(); setPrefs({ sound: !prefs.sound }); }}>${prefs.sound ? 'Sound on' : 'Sound off'}<//><${Btn} small onClick=${finish}>End here<//></div></div>
    <div class="bd-rounds" aria-hidden="true">${plan.order.map((_, i) => html`<i key=${i}><b style=${`width:${Math.max(0, Math.min(1, (s - plan.steps[i * 2].from) / (plan.steps[i * 2 + 1].to - plan.steps[i * 2].from))) * 100}%`} /></i>`)}</div></div>`;
}

// --------------------------------------------------------------- the widget
const KINDS = ['Walk', 'Run', 'Yoga', 'Strength', 'Cycling', 'Swim', 'Dancing', 'Stretching'];
function LogOne({ date, onClose }) {
  const [name, setName] = useState(''), [minutes, setMinutes] = useState(30);
  const save = () => { const at = new Date().toISOString(); logWorkout(date, { name: name.trim() || 'Workout', minutes, at }); onClose(); toast('Workout added', { undo: () => unlog(date, at) }); };
  return html`<${Modal} title="Log a workout" onClose=${onClose} foot=${html`<${Btn} onClick=${onClose}>Cancel<//><${Btn} kind="primary" disabled=${!(minutes > 0)} onClick=${save}>Add workout<//>`}>
    <${Field} label="What did you do?"><input class="input" autofocus value=${name} maxlength="60" placeholder="A walk by the river" onInput=${(e) => setName(e.target.value)} onKeyDown=${(e) => e.key === 'Enter' && !e.isComposing && minutes > 0 && save()} /><//>
    <div class="row wrap">${KINDS.map((k) => html`<${Chip} key=${k} on=${name === k} onClick=${() => setName(k)}>${k}<//>`)}</div>
    <div class="field"><span>How long, in minutes</span><${Stepper} label="minutes" value=${minutes || 0} step=${5} min=${5} max=${600} onChange=${setMinutes}><input class="input num" style="width:84px;text-align:center" type="number" min="1" max="600" aria-label="Minutes" value=${minutes || ''} onInput=${(e) => setMinutes(Math.min(600, Math.max(0, Math.round(+e.target.value || 0))))} /><//></div><//>`;
}
function Workout({ date, size }) {
  const [settings] = useObject('settings'), [day] = useDay(date), week = useDays(weekOf(date, settings.weekStart ?? 1)), [open, setOpen] = useState(null);
  const count = week.reduce((a, d) => a + (d.data.workouts?.length ?? 0), 0), minutes = week.reduce((a, d) => a + (d.data.workouts ?? []).reduce((x, w) => x + (w.minutes || 0), 0), 0), list = day.workouts ?? [];
  const remove = (w) => { const before = day.workouts; unlog(date, w.at); toast(`${w.name} removed`, { undo: () => store.patchDay(date, { workouts: before }) }); };
  const dots = html`<div class="bd-week">${week.map(({ date: d, data }) => { const k = data.workouts?.length ?? 0, name = `${fmt(d, { weekday: 'long' })}: ${k ? plural(k, 'workout') : 'none logged'}`; return html`<div key=${d} role="img" aria-label=${name} title=${name} class=${`${k ? 'on' : ''} ${d === date ? 'now' : ''}`}><i><${Paw} size=${14} /></i><span>${fmt(d, { weekday: 'narrow' })}</span></div>`; })}</div>`;
  const total = html`<div class="bd-count"><span class="big">${count}</span><span class="soft">${count === 1 ? 'workout' : 'workouts'} this week</span></div>`;
  const dialogs = html`${open === 'log' && html`<${LogOne} date=${date} onClose=${() => setOpen(null)} />`}${open === 'guide' && html`<${Guide} onClose=${() => setOpen(null)} />`}`;
  const plus = html`<${IconBtn} icon="plus" label="Log a workout" onClick=${() => setOpen('log')} />`;
  if (size === 'small') return html`<${Frame} icon="dumbbell" title="Workouts" class="bd-workout" actions=${html`<${IconBtn} icon="play" label="Start a guided workout" onClick=${() => setOpen('guide')} />${plus}`}>${total}<div style="flex:1" />${dots}${dialogs}<//>`;
  return html`<${Frame} icon="dumbbell" title="Workouts" class="bd-workout" actions=${plus}>${total}${dots}
    <div class="bd-logs">${list.length ? html`<ul>${list.map((w) => html`<li key=${w.at} class="item"><span class="label">${w.name}</span><span class="small muted num">${w.minutes} min</span><${IconBtn} icon="x" size=${14} label=${`Remove ${w.name}`} onClick=${() => remove(w)} /></li>`)}</ul>` : html`<div class="bd-invite"><${MoveFigure} move="arch" t=${0.45} /><span class="small soft">${minutes ? `${plural(minutes, 'minute')} so far. Rest days count too.` : 'A stretch is a fine place to start.'}</span></div>`}</div>
    <${Btn} kind="primary" icon="play" onClick=${() => setOpen('guide')}>Start a workout<//>${dialogs}<//>`;
}
export default { id: 'workout', name: 'Workouts', about: 'Log workouts, or follow Shemai through a short one.', icon: 'dumbbell', group: 'Body', sizes: ['tall', 'small'], View: Workout };
