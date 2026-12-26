import { html, useState, Frame, Btn, IconBtn, Icon, Modal, Field, SavedText, Bar, toast, onEnter } from '../lib/ui.js';
import { useCollection } from '../lib/store.js';
import { addDays, daysBetween, fmt, keyOf, relDay, todayKey, useToday } from '../lib/dates.js';
import { Bell } from '../art/body.js';
import { plural, Undo } from './body-shared.js';

const BELLS = [1, 3, 7, 14, 30, 60, 90, 180, 365];
const IDEAS = [{ name: 'Sugar', icon: 'candy-off' }, { name: 'Smoking', icon: 'cigarette-off' }, { name: 'Alcohol', icon: 'wine-off' }, { name: 'Late-night scrolling', icon: 'smartphone' }];
const nextBell = (n) => BELLS.find((b) => b > n) ?? (Math.floor(n / 365) + 1) * 365;
const long = { month: 'short', day: 'numeric', year: 'numeric' };

/** Finished runs, oldest first. Each reset ends one and starts the next. */
const runs = (c) => { const starts = [c.firstStart ?? (c.resets?.length ? keyOf(new Date(c.createdAt)) : c.startDate), ...(c.resets ?? [])]; return starts.slice(0, -1).map((s, i) => ({ from: s, to: starts[i + 1], days: Math.max(0, daysBetween(s, starts[i + 1])) })); };
/** Where the count stood on any date, so looking back at an earlier day shows that day's number. */
function countOn(c, date) {
  if (date >= c.startDate) return daysBetween(c.startDate, date);
  const run = runs(c).findLast((r) => r.from <= date);
  return run ? daysBetween(run.from, date) : null;
}

function Chooser({ setConfig, onDone }) {
  const { items, add } = useCollection('counters'), today = useToday(), [name, setName] = useState(''), [since, setSince] = useState(today);
  const use = (id) => { setConfig({ counterId: id }); onDone?.(); };
  const create = (n, icon = 'leaf') => { const day = since && since <= today ? since : today; use(add({ name: n, icon, startDate: day, firstStart: day, best: 0, resets: [] }).id); };
  return html`${items.length > 0 && html`<div class="field"><span>Counters you already have</span><div class="bd-choices">${items.map((c) => html`<button type="button" key=${c.id} onClick=${() => use(c.id)}><${Icon} name=${c.icon} /><span class="ellipsis">${c.name}</span><small class="num">${plural(Math.max(0, countOn(c, today) ?? 0), 'day')}</small></button>`)}</div></div>`}
    <${Field} label="Counting since"><input class="input" type="date" max=${today} value=${since} onInput=${(e) => setSince(e.target.value)} /><//>
    <div class="field"><span>Start a new one</span><div class="bd-choices">${IDEAS.map((p) => html`<button type="button" key=${p.name} onClick=${() => create(p.name, p.icon)}><${Icon} name=${p.icon} /><span>${p.name}</span></button>`)}</div></div>
    <div class="row"><input class="input" aria-label="Something else" placeholder="Something else, for example Fizzy drinks" maxlength="60" value=${name} onInput=${(e) => setName(e.target.value)} onKeyDown=${onEnter(() => name.trim() && create(name.trim()))} /><${Btn} kind="primary" disabled=${!name.trim()} onClick=${() => create(name.trim())}>Start<//></div>`;
}

function StartFresh({ counter: c, onClose }) {
  const { update } = useCollection('counters'), today = useToday(), [day, setDay] = useState(today), days = Math.max(0, daysBetween(c.startDate, day || today)), ok = day && day <= today && day >= c.startDate;
  const go = () => { const before = { startDate: c.startDate, best: c.best, resets: c.resets, firstStart: c.firstStart }; update(c.id, { startDate: day, best: Math.max(c.best ?? 0, days), resets: [...(c.resets ?? []), day], firstStart: c.firstStart ?? runs(c)[0]?.from ?? c.startDate }); onClose(); toast('A fresh start', { undo: () => update(c.id, before) }); };
  return html`<${Modal} title="Start fresh?" onClose=${onClose} foot=${html`<${Btn} onClick=${onClose}>Not now<//><${Btn} kind="primary" disabled=${!ok} onClick=${go}>Start fresh<//>`}><p>${days > 0 ? `Those ${plural(days, 'day')} still happened, and they stay in your history.` : 'Every start counts.'} The count begins again from the day you choose.</p><${Field} label="Begin again from"><input class="input" type="date" min=${c.startDate} max=${today} value=${day} onInput=${(e) => setDay(e.target.value)} /><//><//>`;
}

function Counter({ date: viewed, size, config, setConfig }) {
  const today = useToday(), date = viewed > today ? today : viewed; // tomorrow hasn’t been counted yet
  const { items } = useCollection('counters'), c = items.find((x) => x.id === config.counterId), [open, setOpen] = useState(null), small = size === 'small';
  if (!c) return html`<${Frame} icon="bell" title="Days without"><div class="bd-choosenow">${!small && html`<${Bell} tier=${4} size=${92} />`}<span class="soft">What would you like to take a break from?</span><${Btn} small kind="primary" onClick=${() => setOpen('choose')}>Choose<//></div>${open === 'choose' && html`<${Modal} title="Days without" onClose=${() => setOpen(null)}><${Chooser} setConfig=${setConfig} onDone=${() => setOpen(null)} /><//>`}<//>`;
  const n = countOn(c, date), days = n ?? 0, goal = nextBell(days), prev = [0, ...BELLS].findLast((b) => b <= days) ?? 0, base = days >= 365 ? goal - 365 : prev, tier = BELLS.filter((b) => b <= days).length, best = Math.max(c.best ?? 0, daysBetween(c.startDate, date)), rang = days > 0 && (BELLS.includes(days) || days % 365 === 0);
  const label = html`<div class="bd-count"><span class="big">${n === null ? 'Soon' : days.toLocaleString()}</span>${n !== null && html`<span class="soft">${days === 1 ? 'day' : 'days'}</span>`}</div>`;
  const next = n === null ? `Starts ${relDay(c.startDate, date)}` : rang ? 'A shinier bell today' : goal - days === 1 ? (days ? `The ${goal}-day bell is tomorrow` : 'First bell tomorrow') : `${plural(goal - days, 'day')} to the ${goal}-day bell`;
  const reset = open === 'reset' && html`<${StartFresh} counter=${c} onClose=${() => setOpen(null)} />`, bell = html`<button type="button" class=${`bd-bellbtn ${rang ? 'rang' : ''}`} aria-label=${`Bell, ${plural(tier, 'milestone')} reached. See history`} title="See your history" onClick=${() => setOpen('history')}><${Bell} tier=${tier} size=${small ? 84 : 118} /></button>`;
  const past = runs(c), history = open === 'history' && html`<${Modal} title=${`Without ${c.name}`} onClose=${() => setOpen(null)}><div class="row" style="gap:18px"><${Bell} tier=${tier} size=${86} /><div class="col" style="gap:4px"><span><b class="num">${plural(Math.max(0, daysBetween(c.startDate, todayKey())), 'day')}</b> since ${fmt(c.startDate, long)}</span><span class="soft">Best so far: ${plural(Math.max(c.best ?? 0, daysBetween(c.startDate, todayKey())), 'day')}</span></div></div>
    <div class="bd-bells">${BELLS.map((b) => html`<span key=${b} class=${days >= b ? 'on' : ''}><${Icon} name="bell" size=${15} />${b}</span>`)}</div>${past.length ? html`<div><h3 style="margin-bottom:6px">Earlier runs</h3><ul>${past.reverse().map((r) => html`<li class="item"><span class="label">${fmt(r.from, long)} to ${fmt(r.to, long)}</span><span class="num soft">${plural(r.days, 'day')}</span></li>`)}</ul></div>` : html`<p class="small soft">This is your first run. If you ever start fresh, earlier runs are kept here.</p>`}<//>`;
  const again = html`<${IconBtn} icon="rotate-ccw" label="Start fresh" onClick=${() => setOpen('reset')} />`;
  if (small) return html`<${Frame} icon=${c.icon} title=${`Without ${c.name}`} actions=${again}><div class="bd-split">${bell}<div class="bd-side">${label}<span class="small muted">${next}</span></div></div>${reset}${history}<//>`;
  return html`<${Frame} icon=${c.icon} title="Days without" actions=${again}><div class="bd-counter">${bell}<b class="bd-cname" title=${c.name}>${c.name}</b>${label}<div style="width:100%"><${Bar} value=${n === null ? 0 : rang ? 1 : (days - base) / (goal - base)} /></div><span class="small soft">${next}</span><span class="small muted">${best > days ? `Best so far: ${plural(best, 'day')}` : `Since ${fmt(c.startDate, long)}`}</span></div>${reset}${history}<//>`;
}
function Setup({ config, setConfig }) {
  const { items, update, remove, restore } = useCollection('counters'), c = items.find((x) => x.id === config.counterId), today = useToday(), [gone, setGone] = useState(null);
  if (!c) return html`${gone && html`<${Undo} onUndo=${() => { restore(gone.id); setConfig({ counterId: gone.id }); setGone(null); }}>${gone.name} deleted.<//>`}<${Chooser} setConfig=${setConfig} />`;
  const start = (d) => d && d <= today && update(c.id, { startDate: d, ...(c.resets?.length ? { resets: [...c.resets.slice(0, -1), d] } : { firstStart: d }) });
  const floor = c.resets?.length ? c.resets.at(-2) ?? runs(c)[0].from : undefined;
  return html`<${Field} label="Name"><${SavedText} key=${c.id} value=${c.name} maxlength="60" placeholder=${c.name} onSave=${(name) => name.trim() && update(c.id, { name: name.trim() })} /><//>
    <${Field} label="Counting since"><input class="input" type="date" min=${floor} max=${today} value=${c.startDate} onChange=${(e) => (!floor || e.target.value >= floor) && start(e.target.value)} /><//>
    <div class="row wrap"><${Btn} icon="repeat" onClick=${() => setConfig({ counterId: undefined })}>Show a different counter<//><${Btn} kind="danger" icon="trash-2" onClick=${() => { setGone(c); remove(c.id); }}>Delete this counter<//></div>`;
}
export default { id: 'counters', name: 'Days without', about: 'Count days free of something, with a bell that gets shinier.', icon: 'bell', group: 'Body', sizes: ['small', 'tall'], many: true, View: Counter, Setup };
