import { html, useState, Icon, IconBtn, Btn, Frame, Bar, Modal, Switch, Stepper, Field, CatFace } from '../lib/ui.js';
import { useObject, useDay } from '../lib/store.js';
import { useToday, relDay } from '../lib/dates.js';
import { goalOf } from '../lib/derive.js';
import { YarnBall } from '../art/mind.js';
import { timer, useTimer, clockText, prefs, setPrefs, chime } from './mind-timer.js';

const LENGTHS = [15, 25, 50];
const mins = (m) => (m < 100 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);

function Options() {
  const [settings] = useObject('settings'), p = prefs(settings);
  return html`<div class="col" style="gap:14px"><${Field} label="Focus for"><${Stepper} label="focus time" value=${p.minutes} min=${5} max=${180} step=${5} onChange=${(minutes) => setPrefs({ minutes })}><input class="input md-num" type="number" min="1" max="180" aria-label="Focus minutes" value=${p.minutes} onChange=${(e) => setPrefs({ minutes: Math.max(1, Math.min(180, Math.round(+e.target.value) || 25)) })} /><//><//>
    <${Field} label="Then rest for"><${Stepper} label="break time" value=${p.rest} min=${1} max=${60} onChange=${(rest) => setPrefs({ rest })}><span class="num" style="min-width:74px;text-align:center">${p.rest} min</span><//><//>
    <div class="row between"><div><b>Chime at the end</b><div class="small muted">Two soft bells, once.</div></div><div class="row"><${Btn} small icon="bell" onClick=${chime}>Hear it<//><${Switch} label="Chime at the end" on=${!p.mute} onChange=${(v) => setPrefs({ mute: !v })} /></div></div></div>`;
}

function Focus({ date, size }) {
  const { run, left } = useTimer(), [settings] = useObject('settings'), [day] = useDay(date), today = useToday(), [open, setOpen] = useState(false);
  const p = prefs(settings), goal = goalOf('focusGoal', settings), total = day.focusMinutes ?? 0, active = run && !run.doneAt, done = run?.doneAt, rest = run?.kind === 'break';
  const share = active ? left / run.total : done ? (rest ? 0 : 1) : 0;
  // A focus session unrolls the ball; a break rolls it back up.
  const yarn = html`<${YarnBall} size=${size === 'tall' ? 172 : size === 'wide' ? 142 : 94} left=${active ? (rest ? 1 - share : share) : done && !rest ? 0 : 1} color=${rest ? 'var(--accent-2)' : 'var(--accent)'} />`;
  const pick = html`<div class="md-lengths" role="group" aria-label="Minutes">${LENGTHS.map((m) => html`<button type="button" key=${m} aria-pressed=${p.minutes === m} aria-label=${`${m} minutes`} onClick=${() => setPrefs({ minutes: m })}>${m}</button>`)}<button type="button" aria-pressed=${!LENGTHS.includes(p.minutes)} aria-label=${LENGTHS.includes(p.minutes) ? 'Choose your own length' : `${p.minutes} minutes, change`} title="Your own length" onClick=${() => setOpen(true)}>${LENGTHS.includes(p.minutes) ? html`<${Icon} name="pencil" size=${13} />` : p.minutes}</button></div>`;
  const startBtn = html`<${Btn} kind="primary" small=${size !== 'tall'} icon="play" onClick=${() => timer.start('focus', p.minutes)}>Start<//>`;
  const controls = active ? html`<div class="row md-ctl"><${Btn} small=${size !== 'tall'} kind=${run.endsAt ? '' : 'primary'} icon=${run.endsAt ? 'pause' : 'play'} onClick=${run.endsAt ? timer.pause : timer.resume}>${run.endsAt ? 'Pause' : 'Resume'}<//><${IconBtn} solid icon=${rest ? 'skip-forward' : 'check'} label=${rest ? 'End the break' : 'Finish early'} onClick=${timer.finishEarly} /></div>`
    : done && !rest ? html`<div class="row md-ctl"><${Btn} kind="primary" small=${size !== 'tall'} icon="coffee" onClick=${() => timer.start('break', p.rest)}>Rest ${p.rest}${size === 'small' ? '' : ' min'}<//><${IconBtn} solid icon="rotate-ccw" label="Back to the start" onClick=${timer.clear} /></div>`
    : size === 'tall' ? startBtn : html`<div class="row md-ctl">${startBtn}</div>`;
  const time = active ? html`<div class="big md-time" role="timer" aria-label=${`${clockText(left)} left`}>${clockText(left)}</div>`
    : done && !rest ? html`<div class="md-done"><b class="num">${run.logged ? `${mins(run.logged)} done` : 'All done'}</b></div>` : null;
  const totalText = `${mins(total)} ${date === today ? 'today' : relDay(date)}`;
  const state = active ? (!run.endsAt ? 'Paused' : rest ? 'Rest your paws' : 'Unwinding') : done ? (rest ? 'Rested and rolled up' : 'The whole ball, unrolled') : null;
  const foot = html`<div class="md-focus-foot"><div class="row between small"><span class="soft">${totalText}</span><span class="muted">${day.focusSessions ? `${day.focusSessions} session${day.focusSessions > 1 ? 's' : ''}` : `goal ${mins(goal)}`}</span></div><${Bar} value=${total / goal} /></div>`;
  const title = active ? (rest ? 'Break' : 'Focus') : 'Focus';
  return html`<${Frame} icon="timer" title=${title} actions=${html`<${IconBtn} icon=${p.mute ? 'volume-x' : 'volume-2'} label=${p.mute ? 'Turn the chime on' : 'Mute the chime'} onClick=${() => setPrefs({ mute: !p.mute })} />${size !== 'small' && html`<${IconBtn} icon="settings-2" label="Timer options" onClick=${() => setOpen(true)} />`}`}>
    <div class=${`md-focus ${size}`}><div class="md-focus-art">${yarn}${done && !rest && html`<div class="md-focus-cat"><${CatFace} size=${size === 'tall' ? 62 : size === 'wide' ? 54 : 38} mood="happy" collar=${settings.collar} /></div>`}</div>
      <div class="md-focus-main">${time}${size !== 'small' && state && html`<p class="small soft">${state}</p>`}${!active && !(done && !rest) && pick}${controls}${size === 'small' ? !active && html`<span class="small muted ellipsis">${totalText}</span>` : size === 'wide' && foot}</div>${size === 'tall' && foot}</div>
    ${open && html`<${Modal} title="Focus options" onClose=${() => setOpen(false)} foot=${html`<${Btn} kind="primary" onClick=${() => setOpen(false)}>Done<//>`}><${Options} /><//>`}<//>`;
}

export default [{ id: 'focus', name: 'Focus timer', about: 'A ball of yarn that unrolls while you work.', icon: 'timer', group: 'Mind', sizes: ['small', 'tall', 'wide'], View: Focus, Setup: Options }];
