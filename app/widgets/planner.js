// Everything about planning: the quick-entry bar, the edit form and the Plan widgets.
import { html, useState, useEffect, useRef, useMemo, Frame, Icon, IconBtn, Btn, Chip, Seg, Switch, PawCheck, Field, Empty, Modal, CatFace, Paw, toast, onEnter } from '../lib/ui.js';
import { store, useObject, useCollection, useDay, useAllDays } from '../lib/store.js';
import { addDays, dateOf, daysBetween, fmt, fmtTime, fromMin, keyOf, nowHHMM, relDay, todayKey, toMin, useNow, useToday, weekOf, weekStartOf } from '../lib/dates.js';
import { CATEGORIES, planFor, togglePlanItem } from '../lib/derive.js';
import { parseEntry } from '../lib/parse.js';

// ------------------------------------------------------------------- wording
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const cap = (t) => t[0].toUpperCase() + t.slice(1);
export const catName = (id) => CATEGORIES.find((c) => c.id === id)?.name ?? 'Me';
export const catVar = (id) => `--c:var(--c-${CATEGORIES.some((c) => c.id === id) ? id : 'me'})`;
export const Dot = ({ category }) => html`<i class="pl-dot" style=${catVar(category)} />`;
export const spanText = (start, end, h24) => (end ? `${fmtTime(start, h24)} to ${fmtTime(end, h24)}` : fmtTime(start, h24));
const lengthText = (min) => { const h = Math.floor(min / 60), m = min % 60; return [h && `${h} h`, (m || !h) && `${m} min`].filter(Boolean).join(' '); };
const inOrder = (days, weekStart) => [...days].sort((a, b) => ((a - weekStart + 7) % 7) - ((b - weekStart + 7) % 7));
export function repeatText(r, date, weekStart = 1) {
  if (!r) return '';
  const until = r.until ? ` until ${fmt(r.until)}` : '';
  if (r.freq === 'daily') return `Every day${until}`;
  if (r.freq === 'monthly') return `Every month on day ${dateOf(date).getDate()}${until}`;
  if (r.freq === 'yearly') return `Every year on ${fmt(date)}${until}`;
  const d = r.days?.length ? r.days : [dateOf(date).getDay()], key = [...d].sort().join('');
  return (key === '12345' ? 'Every weekday' : key === '06' ? 'Every weekend' : `Every ${inOrder(d, weekStart).map((x) => DAY_NAMES[x]).join(', ')}`) + until;
}
const whenText = (rec, h24) => { const t = rec.start ?? rec.time; return `${relDay(rec.date)}${t ? ` at ${fmtTime(t, h24)}` : ''}`; };

// ------------------------------------------------------------ changing the plan
const LAST = 1439;
export const endOf = (start, minutes) => fromMin(Math.min(toMin(start) + minutes, LAST));
/** Remembers a record so one tap can put it back exactly as it was. */
function snapshot(name, id) {
  const old = store.get(name).find((r) => r.id === id);
  return () => store.update(name, id, (cur) => ({ ...Object.fromEntries(Object.keys(cur).map((k) => [k, undefined])), ...old }));
}
const nameOf = (item) => (item.title.length > 34 ? `${item.title.slice(0, 32)}…` : item.title);

/** Moves a whole series so the time it falls on `from` falls on `to` instead. */
export function moveSeries(ev, from, to) {
  const by = daysBetween(from, to), r = ev.repeat;
  if (!by) return {};
  if (!r || r.freq === 'daily') return { date: addDays(ev.date, by) };
  const until = r.until && by > 0 ? addDays(r.until, by) : r.until ?? null;
  if (r.freq === 'weekly') {
    const was = dateOf(from).getDay(), will = dateOf(to).getDay();
    const days = [...new Set((r.days?.length ? r.days : [dateOf(ev.date).getDay()]).map((d) => (d === was ? will : d)))].sort();
    let date = dateOf(ev.date).getDay() === was ? addDays(ev.date, by) : ev.date;
    while (!days.includes(dateOf(date).getDay())) date = addDays(date, 1);
    return { date, repeat: { ...r, days, until }, skip: (ev.skip ?? []).map((d) => (dateOf(d).getDay() === was ? addDays(d, by) : d)) };
  }
  const [a, b] = [dateOf(from), dateOf(to)], first = dateOf(ev.date);
  const months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(), step = r.freq === 'yearly' ? 12 : 1;
  let d;
  for (let n = 0; n < 60; n += step) { d = new Date(first.getFullYear(), first.getMonth() + months + n, b.getDate(), 12); if (d.getDate() === b.getDate()) break; }
  return { date: keyOf(d), repeat: { ...r, until }, skip: (ev.skip ?? []).map((x) => addDays(x, by)) };
}

/** patch: { title, category, notes, date, start, end, allDay } (tasks use start and minutes). scope: 'one' | 'all' */
export function changeItem(item, on, patch, scope = 'all') {
  const h24 = store.get('settings').h24;
  if (item.kind === 'task') {
    const undo = snapshot('tasks', item.id), { start, end, allDay, ...rest } = patch;
    if ('start' in patch) rest.time = start;
    if (start && end) rest.minutes = Math.max(5, toMin(end) - toMin(start));
    store.update('tasks', item.id, rest);
    toast(`${nameOf(item)} saved`, { undo });
    return;
  }
  const ev = item.source, undo = snapshot('events', ev.id);
  if (ev.repeat && scope === 'one') {
    const { id, createdAt, updatedAt, ...copy } = ev, to = patch.date ?? on;
    const single = store.add('events', { ...copy, ...patch, date: to, repeat: null, skip: [] });
    store.update('events', ev.id, { skip: [...new Set([...(ev.skip ?? []), on])] });
    if (item.done) store.patchDay(to, (d) => ({ doneEvents: [...(d.doneEvents ?? []), single.id] }));
    toast(`Changed for ${relDay(to)} only`, { undo: () => { undo(); store.remove('events', single.id); } });
    return;
  }
  const { date, ...rest } = patch, moved = date && date !== on;
  const series = !ev.repeat ? (moved ? { date } : {}) : moved && (ev.repeat.freq !== 'daily' || on === ev.date) ? moveSeries(ev, on, date) : {};
  store.update('events', ev.id, { ...rest, ...series, ...(patch.repeat !== undefined ? { repeat: patch.repeat && { ...patch.repeat, ...(series.repeat && patch.repeat.freq === 'weekly' ? { days: series.repeat.days } : {}) } } : {}) });
  toast(moved || rest.start ? `${nameOf({ title: patch.title ?? item.title })}: ${ev.repeat ? 'every time changed' : whenText({ date: date ?? on, start: rest.start ?? ev.start }, h24)}` : `${nameOf({ title: patch.title ?? item.title })} saved`, { undo });
}
export function deleteItem(item, on, scope = 'all') {
  const name = item.kind === 'task' ? 'tasks' : 'events';
  if (scope === 'one') {
    const undo = snapshot(name, item.id);
    store.update(name, item.id, { skip: [...new Set([...(item.source.skip ?? []), on])] });
    toast(`${nameOf(item)} skipped ${relDay(on)}`, { undo });
  } else { store.remove(name, item.id); toast(`${nameOf(item)} deleted`, { undo: () => store.restore(name, item.id) }); }
}
const recordOf = (f) => (f.kind === 'task'
  ? { title: f.title, date: f.date || null, time: f.start || null, minutes: f.minutes ?? 30, category: f.category, done: null, notes: f.notes ?? '' }
  : { title: f.title, date: f.date, start: f.start || null, end: f.start ? f.end : null, allDay: !f.start, category: f.category, notes: f.notes ?? '', repeat: f.repeat ?? null, skip: [] });
export function addItem(f) {
  const name = f.kind === 'task' ? 'tasks' : 'events', rec = store.add(name, recordOf(f));
  toast(`${nameOf(rec)} added${rec.date ? ` for ${whenText(rec, store.get('settings').h24)}` : ''}`, { undo: () => store.remove(name, rec.id) });
  return rec;
}
export const isSeries = (item) => item.kind === 'event' && !!item.source.repeat;

/** "Only this day" or "Every time", for anything that repeats. */
export function AskScope({ item, on, verb, onlyOne, onPick, onClose }) {
  return html`<${Modal} title=${`${verb} which ones?`} onClose=${onClose}>
    <p class="soft">${item.title} repeats. ${repeatText(item.source.repeat, item.source.date, store.get('settings').weekStart ?? 1)}.</p>
    <div class="col"><${Btn} kind="primary" icon="calendar-check" onClick=${() => onPick('one')}>Only ${fmt(on, { weekday: 'long', month: 'long', day: 'numeric' })}<//>
      ${!onlyOne && html`<${Btn} icon="repeat" onClick=${() => onPick('all')}>Every time<//>`}
      <${Btn} kind="ghost" onClick=${onClose}>Cancel<//></div><//>`;
}

// --------------------------------------------------------------- the edit form
function TimePick({ label, value, onChange, h24 }) {
  const [h, m] = value.split(':').map(Number), steps = [...new Set([...Array.from({ length: 12 }, (_, i) => i * 5), m])].sort((a, b) => a - b);
  const two = (n) => String(n).padStart(2, '0'), set = (hh, mm) => onChange(`${two(hh)}:${two(mm)}`);
  return html`<div class="field" role="group" aria-label=${label}><span>${label}</span><div class="pl-time">
    <select class="input" aria-label=${`${label} hour`} value=${h} onChange=${(e) => set(+e.target.value, m)}>${Array.from({ length: 24 }, (_, i) => html`<option key=${i} value=${i} selected=${i === h}>${h24 ? two(i) : fmtTime(`${two(i)}:00`)}</option>`)}</select>
    <select class="input" aria-label=${`${label} minutes`} value=${m} onChange=${(e) => set(h, +e.target.value)}>${steps.map((x) => html`<option key=${x} value=${x} selected=${x === m}>:${two(x)}</option>`)}</select></div></div>`;
}
const LENGTHS = [15, 30, 45, 60, 90, 120, 180];
const REPEATS = [{ id: '', name: 'Doesn’t repeat' }, { id: 'daily', name: 'Every day' }, { id: 'weekly', name: 'Every week' }, { id: 'monthly', name: 'Every month' }, { id: 'yearly', name: 'Every year' }];

function startForm(item, on, draft) {
  const s = item?.source ?? draft ?? {}, kind = item?.kind ?? draft?.kind ?? 'event', start = s.start ?? s.time ?? null;
  return {
    kind, title: s.title ?? '', category: s.category ?? 'me', notes: s.notes ?? '',
    date: item && kind === 'event' ? on : s.date ?? (item || kind === 'task' ? '' : on),
    timed: !!start, start: start ?? '09:00', end: s.end ?? endOf(start ?? '09:00', s.minutes ?? 60), minutes: s.minutes ?? 30,
    freq: s.repeat?.freq ?? '', days: s.repeat?.days?.length ? s.repeat.days : [dateOf(s.date ?? on).getDay()], until: s.repeat?.until ?? '',
  };
}
/**
 * The one form for events and to-dos.
 * Edit: <EntryModal item=${planItem} date=${day} onClose />   (planItem comes from planFor)
 * New:  <EntryModal draft=${{ kind, title, date, start, end }} date=${day} onClose />
 */
export function EntryModal({ item, draft, date, onClose }) {
  const [settings] = useObject('settings'), h24 = settings.h24, weekStart = settings.weekStart ?? 1;
  const first = useMemo(() => startForm(item, date, draft), []), [f, setF] = useState(first), [ask, setAsk] = useState(null), [tried, setTried] = useState(false), box = useRef();
  const set = (p) => setF((x) => ({ ...x, ...p })), event = f.kind === 'event';
  useEffect(() => box.current.focus(), []);
  const setStart = (start) => set({ start, end: endOf(start, Math.max(5, toMin(f.end) - toMin(f.start))) });
  const setDate = (d) => set({ date: d, ...(d && f.date && f.days.length === 1 && f.days[0] === dateOf(f.date).getDay() ? { days: [dateOf(d).getDay()] } : {}) });
  const problem = !f.title.trim() ? 'Give it a name first.' : event && !f.date ? 'Pick a day for it.' : event && f.timed && f.end <= f.start ? 'The end needs to be after the start.' : f.timed && !f.date ? 'Pick a day to go with the time.'
    : event && f.freq && f.until && f.until < f.date ? 'The last day needs to be after the first.' : null;

  const repeat = event && f.freq ? { freq: f.freq, days: f.freq === 'weekly' ? [...f.days].sort() : [], until: f.until || null } : null;
  const save = () => {
    setTried(true);
    if (problem) { if (!f.title.trim()) box.current.focus(); return; }
    const base = { title: f.title.trim(), category: f.category, notes: f.notes, date: f.date || null, start: f.timed ? f.start : null };
    if (!item) {
      let day = base.date;
      if (repeat?.freq === 'weekly') while (!repeat.days.includes(dateOf(day).getDay())) day = addDays(day, 1);
      addItem({ ...base, kind: f.kind, date: day, end: f.end, minutes: event ? undefined : f.minutes, repeat }); onClose(); return;
    }
    if (item.kind === 'task') { changeItem(item, date, { ...base, ...(f.timed ? { end: endOf(f.start, f.minutes) } : {}), minutes: f.minutes }); onClose(); return; }
    const patch = { ...base, end: f.timed ? f.end : null, allDay: !f.timed };
    if (JSON.stringify(f) === JSON.stringify(first)) { onClose(); return; }
    if (!first.freq) {
      if (repeat?.freq === 'weekly') while (!repeat.days.includes(dateOf(patch.date).getDay())) patch.date = addDays(patch.date, 1);
      changeItem(item, date, { ...patch, repeat }); onClose(); return;
    }
    if (!repeat) { // Turning a repeat off keeps the days that already happened.
      if (date > item.source.date) { const undo = snapshot('events', item.id), { date: _, ...rest } = patch; store.update('events', item.id, { ...rest, repeat: { ...item.source.repeat, until: date } }); toast(`${nameOf(patch)} stops repeating after ${relDay(date)}`, { undo }); } else changeItem(item, date, { ...patch, repeat: null });
      onClose(); return;
    }
    const followed = f.date !== first.date && first.days.length === 1 && f.days.length === 1 && f.days[0] === dateOf(f.date).getDay();
    if (f.freq !== first.freq || f.until !== first.until || (!followed && [...f.days].sort().join() !== [...first.days].sort().join())) {
      const start = f.freq === first.freq && item.source.date < f.date ? item.source.date : f.date;
      let day = start; if (repeat.freq === 'weekly') while (!repeat.days.includes(dateOf(day).getDay())) day = addDays(day, 1);
      const undo = snapshot('events', item.id); store.update('events', item.id, { ...patch, date: day, repeat }); toast(`${nameOf(patch)} saved`, { undo }); onClose(); return;
    }
    setAsk({ verb: 'Change', onlyOne: f.freq === 'daily' && f.date !== first.date && date !== item.source.date, run: (scope) => changeItem(item, date, patch, scope) });
  };
  const del = () => { if (isSeries(item)) setAsk({ verb: 'Delete', run: (scope) => deleteItem(item, date, scope) }); else { deleteItem(item, date); onClose(); } };

  return html`<${Modal} title=${item ? (event ? 'Edit event' : 'Edit to-do') : event ? 'New event' : 'New to-do'} onClose=${onClose} foot=${html`${item && html`<${Btn} kind="ghost danger" icon="trash-2" class="pl-del" onClick=${del}>Delete<//>`}<${Btn} onClick=${onClose}>Cancel<//><${Btn} kind="primary" icon="check" onClick=${save}>${item ? 'Save' : 'Add'}<//>`}>
    ${!item && html`<div><${Seg} label="Kind" value=${f.kind} onChange=${(kind) => set({ kind, date: kind === 'event' ? f.date || date : f.date })} options=${[{ id: 'event', name: 'Event' }, { id: 'task', name: 'To-do' }]} /></div>`}
    <${Field} label="What is it?"><input ref=${box} class="input" value=${f.title} maxlength="200" onInput=${(e) => set({ title: e.target.value })} onKeyDown=${onEnter(save)} /><//>
    <div class="field" role="group" aria-label="Category"><span>Category</span><div class="row wrap">${CATEGORIES.map((c) => html`<${Chip} key=${c.id} on=${f.category === c.id} onClick=${() => set({ category: c.id })}><${Dot} category=${c.id} />${c.name}<//>`)}</div></div>
    <div class="pl-form"><${Field} label=${event ? 'Day' : 'Day, if it has one'}><input type="date" class="input" value=${f.date} onInput=${(e) => setDate(e.target.value)} /><//>
      <div class="field"><span>${event ? 'All day' : 'Set a time'}</span><div class="pl-switch"><${Switch} label=${event ? 'All day' : 'Set a time'} on=${event ? !f.timed : f.timed} onChange=${(on) => set({ timed: event ? !on : on, date: f.date || (on ? date : f.date) })} /></div></div>
      ${f.timed && html`<${TimePick} label=${event ? 'Starts' : 'Time'} h24=${h24} value=${f.start} onChange=${setStart} />
        ${event ? html`<${TimePick} label="Ends" h24=${h24} value=${f.end} onChange=${(end) => set({ end })} />` : html`<${Field} label="How long"><select class="input" value=${f.minutes} onChange=${(e) => set({ minutes: +e.target.value })}>${[...new Set([...LENGTHS, f.minutes])].sort((a, b) => a - b).map((m) => html`<option key=${m} value=${m} selected=${m === f.minutes}>${lengthText(m)}</option>`)}</select><//>`}`}
      ${event && html`<${Field} label="Repeat"><select class="input" value=${f.freq} onChange=${(e) => set({ freq: e.target.value })}>${REPEATS.map((r) => html`<option key=${r.id} value=${r.id} selected=${r.id === f.freq}>${r.name}</option>`)}</select><//>
        ${f.freq && html`<${Field} label="Last day (optional)"><input type="date" class="input" value=${f.until} min=${f.date} onInput=${(e) => set({ until: e.target.value })} /><//>`}`}</div>
    ${event && f.freq === 'weekly' && html`<div class="field" role="group" aria-label="On these days"><span>On these days</span><div class="pl-week">${inOrder([0, 1, 2, 3, 4, 5, 6], weekStart).map((d) => html`<button type="button" key=${d} aria-pressed=${f.days.includes(d)} aria-label=${DAY_NAMES[d]} onClick=${() => { const days = f.days.includes(d) ? f.days.filter((x) => x !== d) : [...f.days, d]; if (days.length) set({ days }); }}>${DAY_NAMES[d].slice(0, 2)}</button>`)}</div></div>`}
    <${Field} label="Notes"><textarea class="input" rows="3" value=${f.notes} onInput=${(e) => set({ notes: e.target.value })} /><//>
    ${tried && problem && html`<p class="pl-problem" role="alert">${problem}</p>`}<//>
    ${ask && html`<${AskScope} item=${item} on=${date} verb=${ask.verb} onlyOne=${ask.onlyOne} onClose=${() => setAsk(null)} onPick=${(scope) => { ask.run(scope); setAsk(null); onClose(); }} />`}`;
}
/** Keeps one form open at a time: const [form, open] = useEntryForm(date); open(item) or open({ draft }) */
export function useEntryForm(date) {
  const [state, set] = useState(null);
  const open = (x) => set(x?.draft ? { draft: x.draft, date: x.draft.date ?? x.date ?? date } : { item: x, date: x.on ?? date });
  return [state && html`<${EntryModal} key=${state.item?.key ?? 'new'} ...${state} onClose=${() => set(null)} />`, open];
}

// ----------------------------------------------------------------- quick entry
const EXAMPLES = ['Dentist Tuesday 4pm', 'Pilates every Mon Wed 8am', 'Buy flowers', 'Dad’s birthday May 12'];
/** What typed words will become, after the person has had a say about the kind. */
function planOf(r, kind, date) {
  const k = kind ?? r.kind, base = { kind: k, title: r.title, category: r.category, notes: r.notes, start: r.start, minutes: r.minutes };
  return k === 'task' ? { ...base, date: r.date ?? date, repeat: null } : { ...base, date: r.date ?? date, end: r.end, repeat: r.repeat };
}
export function QuickAdd({ date, examples = true }) {
  const today = useToday(), [settings] = useObject('settings'), h24 = settings.h24;
  const events = useCollection('events').items, tasks = useCollection('tasks').items;
  const [text, setText] = useState(''), [kind, setKind] = useState(null), box = useRef(), [form, open] = useEntryForm(date);
  const typed = text.trim(), plan = useMemo(() => (typed ? planOf(parseEntry(typed, { today, h24, now: nowHHMM(), on: date }), kind, date) : null), [typed, kind, date, today, h24]);
  const write = (v) => { setText(v); if (!v.trim()) setKind(null); };
  const add = () => { if (!plan) { box.current.focus(); return; } addItem(plan); write(''); box.current.focus(); };
  const day = plan && (plan.date === today ? 'Today' : plan.date === addDays(today, 1) ? 'Tomorrow' : fmt(plan.date, { weekday: 'short', month: 'short', day: 'numeric', ...(plan.date.slice(0, 4) === today.slice(0, 4) ? {} : { year: 'numeric' }) }));
  return html`<div class=${`pl-quick ${plan ? 'open' : ''}`}>
    <div class="pl-quick-row"><${Paw} size=${18} /><input ref=${box} value=${text} maxlength="300" aria-label="Add to your plan" placeholder="Add anything, like lunch with Ana Friday 1pm" onInput=${(e) => write(e.target.value)} onKeyDown=${(e) => { if (e.key === 'Escape' && text) { e.preventDefault(); write(''); } else onEnter(add)(e); }} />
      ${plan && html`<${Btn} kind="primary" small icon="plus" onClick=${add}>Add<//>`}</div>
    ${plan && html`<div class="pl-quick-info"><${Seg} label="Add as" value=${plan.kind} onChange=${setKind} options=${[{ id: 'event', name: 'Event' }, { id: 'task', name: 'To-do' }]} />
      <b class="ellipsis">${plan.title}</b>
      <${Chip} icon="calendar">${day}<//>${plan.start ? html`<${Chip} icon="clock">${plan.kind === 'event' ? spanText(plan.start, plan.end, h24) : fmtTime(plan.start, h24)}<//>` : plan.kind === 'event' && html`<${Chip} icon="sun">All day<//>`}
      ${plan.repeat && html`<${Chip} icon="repeat">${repeatText(plan.repeat, plan.date, settings.weekStart ?? 1)}<//>`}<${Chip}><${Dot} category=${plan.category} />${catName(plan.category)}<//>
      <${Btn} kind="ghost" small icon="pencil" onClick=${() => { open({ draft: plan }); write(''); }}>More details<//></div>`}
    ${!plan && examples && !events.length && !tasks.length && html`<div class="pl-quick-info"><span class="small soft">Try one:</span>${EXAMPLES.map((x) => html`<${Chip} key=${x} onClick=${() => { write(x); box.current.focus(); }}>${x}<//>`)}</div>`}
    ${form}</div>`;
}

// -------------------------------------------------------------------- Your day
const PARTS = [{ id: 'morning', name: 'Morning', icon: 'sunrise', to: 720 }, { id: 'afternoon', name: 'Afternoon', icon: 'sun', to: 1020 }, { id: 'evening', name: 'Evening', icon: 'moon-star', to: 1441 }];
function usePlan(date) { const events = useCollection('events').items, tasks = useCollection('tasks').items, [day] = useDay(date); return useMemo(() => planFor(date, events, tasks, day), [date, events, tasks, day]); }

function DayView({ date }) {
  const today = useToday(), now = useNow(), [settings] = useObject('settings'), h24 = settings.h24, plan = usePlan(date), [form, open] = useEntryForm(date), list = useRef(), marker = useRef();
  const mins = now.getHours() * 60 + now.getMinutes(), isToday = date === today, timed = plan.filter((p) => p.time), loose = plan.filter((p) => !p.time), done = plan.filter((p) => p.done).length;
  useEffect(() => { const el = marker.current, box = list.current?.parentElement; if (el && box) box.scrollTop = Math.max(0, el.offsetTop - box.offsetTop - box.clientHeight / 3); else if (box) box.scrollTop = 0; }, [date, timed.length > 0]);
  const row = (p) => { const on = isToday && p.time && toMin(p.time) <= mins && toMin(p.time) + p.minutes > mins && !p.done; return html`<li key=${p.key} class=${`pl-line ${p.done ? 'done' : ''} ${on ? 'on' : ''}`} style=${catVar(p.category)}>
    <button type="button" class="pl-open" onClick=${() => open(p)}><span class="pl-when num">${p.time ? fmtTime(p.time, h24) : ''}</span><i class="pl-stripe" /><span class="pl-what"><span class="label">${p.title}</span>${p.time && html`<span class="pl-len small muted">${lengthText(p.minutes)}</span>`}</span>${isSeries(p) && html`<${Icon} name="repeat" size=${13} class="muted" />`}</button>
    <${PawCheck} done=${p.done} label=${`${p.title} done`} onToggle=${() => togglePlanItem(p, date)} /></li>`; };
  const nowLine = html`<li key="now" class="pl-now" ref=${marker}><span class="num">${fmtTime(fromMin(mins), h24)}</span><${CatFace} size=${20} mood=${done && done === plan.length ? 5 : 4} collar=${settings.collar} /><i /></li>`;
  let marked = !isToday || !timed.length;
  const groups = PARTS.map((part, i) => {
    const items = timed.filter((p) => toMin(p.time) < part.to && toMin(p.time) >= (PARTS[i - 1]?.to ?? 0)), rows = [];
    for (const p of items) { if (!marked && toMin(p.time) > mins) { marked = true; rows.push(nowLine); } rows.push(row(p)); }
    if (!marked && mins < part.to) { marked = true; rows.push(nowLine); }
    return rows.length > 0 && html`<section key=${part.id}><h4><${Icon} name=${part.icon} size=${14} />${part.name}</h4><ul>${rows}</ul></section>`;
  });
  return html`<${Frame} icon="calendar-check" title=${isToday ? 'Your day' : cap(relDay(date))} class="pl-day" actions=${html`${plan.length > 0 && html`<span class="small muted">${done} of ${plan.length} done</span>`}<${IconBtn} icon="plus" label="Add to this day" onClick=${() => open({ draft: { kind: 'event', date, start: nextSlot(isToday ? mins : 540) } })} />`}>
    ${plan.length ? html`<div ref=${list} class="pl-groups">${groups}${loose.length > 0 && html`<section key="any"><h4><${Icon} name="clover" size=${14} />Anytime</h4><ul>${loose.map(row)}</ul></section>`}</div>`
      : html`<${Empty} cat="sleep" action=${html`<${Btn} small icon="plus" onClick=${() => open({ draft: { kind: 'event', date, start: nextSlot(isToday ? mins : 540) } })}>Plan something<//>`}>Nothing planned. A good day for a nap in the sun.<//>`}${form}<//>`;
}
/** The next half hour, kept inside the day. */
const nextSlot = (mins) => fromMin(Math.min(Math.ceil((mins + 1) / 30) * 30, 1380));

// --------------------------------------------------------------------- To-dos
const doneOn = (t) => keyOf(new Date(t.done));
function TasksView({ date, size }) {
  const today = useToday(), [settings] = useObject('settings'), h24 = settings.h24, { items, update } = useCollection('tasks'), [form, open] = useEntryForm(date), [text, setText] = useState(''), [showDone, setShowDone] = useState(false);
  const todo = items.filter((t) => !t.done), byTime = (a, b) => ((a.time ?? '99') < (b.time ?? '99') ? -1 : 1);
  const late = date >= today ? todo.filter((t) => t.date && t.date < today).sort((a, b) => (a.date < b.date ? -1 : 1)) : [];
  const mine = todo.filter((t) => t.date === date).sort(byTime), loose = todo.filter((t) => !t.date), done = items.filter((t) => t.done && (t.date === date || (!t.date || t.date < date) && doneOn(t) === date));
  const count = late.length + mine.length + loose.length, small = size === 'small', large = size === 'large';
  const asItem = (t) => ({ key: `t-${t.id}`, kind: 'task', id: t.id, title: t.title, done: !!t.done, source: t });
  const add = () => {
    if (!text.trim()) return;
    const r = parseEntry(text.trim(), { today, h24, now: nowHHMM(), on: date });
    if (r.repeat) addItem(planOf(r, 'event', date));
    else { const rec = store.add('tasks', recordOf({ ...planOf(r, 'task', null), date: r.dated || r.start ? r.date : null })); if (rec.date && rec.date !== date) toast(`${nameOf(rec)} saved for ${relDay(rec.date)}`, { undo: () => store.remove('tasks', rec.id) }); }
    setText('');
  };
  const row = (t) => html`<li key=${t.id} class=${`item pl-task ${t.done ? 'done' : ''}`}><${PawCheck} done=${!!t.done} label=${`${t.title} done`} onToggle=${() => togglePlanItem(asItem(t), date)} />
    <button type="button" class="pl-open" onClick=${() => open(asItem(t))}><span class="label">${t.title}</span>${!t.done && (t.time || (t.date && t.date !== date)) && html`<span class="small muted">${[t.date !== date && relDay(t.date), t.time && fmtTime(t.time, h24)].filter(Boolean).join(', ')}</span>`}<${Dot} category=${t.category} /></button></li>`;
  const group = (name, list, action) => list.length > 0 && html`<section key=${name}><h4>${name}${action}</h4><ul>${list.map(row)}</ul></section>`;
  const bring = () => { const undo = late.map((t) => snapshot('tasks', t.id)); late.forEach((t) => update(t.id, { date: today })); toast(late.length > 1 ? `${late.length} to-dos moved to today` : 'Moved to today', { undo: () => undo.forEach((f) => f()) }); };
  const tidy = html`<${Empty} cat=${small ? null : 'sit'} size=${large ? 54 : 48}>${done.length ? 'All done. Shemai approves.' : 'Nothing to do yet. Add the first thing on your mind.'}<//>`;
  if (small) return html`<${Frame} icon="list-checks" title="To-dos" class="pl-tasks small-size" actions=${html`${count > 2 && html`<span class="small muted">${count} left</span>`}<${IconBtn} icon="plus" label="Add a to-do" onClick=${() => open({ draft: { kind: 'task', date: null }, date })} />`}>${count ? html`<ul>${[...late, ...mine, ...loose].slice(0, 12).map(row)}</ul>` : tidy}${form}<//>`;
  const doneList = done.length > 0 && html`<section key="done"><h4>${large ? `Done (${done.length})` : html`<button type="button" class="pl-more" aria-expanded=${showDone} onClick=${() => setShowDone(!showDone)}>Done (${done.length})<${Icon} name=${showDone ? 'chevron-up' : 'chevron-down'} size=${14} /></button>`}</h4>${(large || showDone) && html`<ul>${done.map(row)}</ul>`}</section>`;
  const open_ = html`${group('From earlier', late, html`<button type="button" class="pl-more" onClick=${bring}>Move to today</button>`)}${group(date === today ? 'Today' : cap(relDay(date)), mine)}${group('Whenever', loose)}`;
  return html`<${Frame} icon="list-checks" title="To-dos" class="pl-tasks" actions=${count > 0 && html`<span class="small muted pl-pad">${count} left</span>`}>
    <div class="pl-add"><${Icon} name="plus" size=${16} /><input value=${text} maxlength="300" placeholder="Add a to-do" aria-label="Add a to-do" onInput=${(e) => setText(e.target.value)} onKeyDown=${onEnter(add)} /></div>
    <div class=${`pl-groups grow ${large && done.length ? 'pl-two' : ''}`}>${large ? html`<div>${count ? open_ : tidy}</div>${done.length > 0 && html`<div>${doneList}</div>`}` : html`${count ? open_ : tidy}${doneList}`}</div>${form}<//>`;
}

// -------------------------------------------------------------------- Up next
function UpNextView({ date, size }) {
  const today = useToday(), now = useNow(15000), [settings] = useObject('settings'), h24 = settings.h24, events = useCollection('events').items, tasks = useCollection('tasks').items, [form, open] = useEntryForm(date);
  useAllDays();
  const mins = now.getHours() * 60 + now.getMinutes(), from = date > today ? date : today, next = [];
  for (let i = 0, d = from; i < 30 && next.length < 3; i++, d = addDays(d, 1)) for (const p of planFor(d, events, tasks)) if (p.time && !p.done && (d > today || toMin(p.time) + p.minutes > mins)) next.push({ ...p, on: d });
  const lead = next[0], when = (p) => `${p.on === today ? '' : `${cap(relDay(p.on))}, `}${fmtTime(p.time, h24)}`;
  if (!lead) return html`<${Frame} icon="bell" title="Up next"><${Empty} cat=${size === 'wide' ? 'sleep' : null} size=${34}>${size === 'wide' ? 'Nothing coming up. ' : 'Nothing coming up. Time to curl up.'}<//><//>`;
  const wait = daysBetween(today, lead.on) * 1440 + toMin(lead.time) - mins, big = wait <= 0 ? 'Now' : wait < 720 ? `In ${lengthText(wait)}` : cap(relDay(lead.on));
  const under = wait <= 0 ? `until ${fmtTime(endOf(lead.time, lead.minutes), h24)}` : wait < 720 ? `at ${when(lead)}` : `at ${fmtTime(lead.time, h24)}`;
  return html`<${Frame} icon="bell" title="Up next" class="pl-next"><div class="pl-next-in"><button type="button" class="pl-lead" style=${catVar(lead.category)} onClick=${() => open(lead)}><span class="big">${big}</span><b>${lead.title}</b><span class="small soft">${under}</span></button>
    ${size === 'wide' && html`<ul>${next.slice(1, 3).map((p) => html`<li key=${p.key + p.on}><button type="button" class="pl-open" onClick=${() => open(p)}><i class="pl-stripe" style=${catVar(p.category)} /><span class="pl-what"><span class="label ellipsis">${p.title}</span><span class="small muted">${when(p)}</span></span></button></li>`)}${next.length < 2 && html`<li class="small muted pl-rest">Then you’re free.</li>`}</ul>`}</div>${form}<//>`;
}

// ------------------------------------------------------------- month and week
const goTo = (d) => { location.hash = `#/week/${d}`; };
/** The six weeks shown for a month. */
export const monthGrid = (date, weekStart = 1) => { const s = weekStartOf(`${date.slice(0, 8)}01`, weekStart); return Array.from({ length: 42 }, (_, i) => addDays(s, i)); };
export const shiftMonth = (date, n) => { const d = dateOf(`${date.slice(0, 8)}01`); d.setMonth(d.getMonth() + n); return keyOf(d); };
const longDay = (d) => fmt(d, { weekday: 'long', month: 'long', day: 'numeric' });

function MonthView({ date }) {
  const today = useToday(), [settings] = useObject('settings'), weekStart = settings.weekStart ?? 1, events = useCollection('events').items, tasks = useCollection('tasks').items, [month, setMonth] = useState(date);
  useEffect(() => setMonth(date), [date]);
  const days = monthGrid(month, weekStart), plans = useMemo(() => days.map((d) => planFor(d, events, tasks)), [days[0], days[41], month, events, tasks]);
  return html`<${Frame} icon="calendar" title=${fmt(month, { month: 'long', year: 'numeric' })} class="pl-month" actions=${html`<${IconBtn} icon="chevron-left" label="Previous month" onClick=${() => setMonth(shiftMonth(month, -1))} /><${IconBtn} icon="chevron-right" label="Next month" onClick=${() => setMonth(shiftMonth(month, 1))} />`}>
    <div class="pl-mini">${days.slice(0, 7).map((d) => html`<span key=${d} class="muted" aria-hidden="true">${fmt(d, { weekday: 'narrow' })}</span>`)}
      ${days.map((d, i) => { const cats = [...new Set(plans[i].map((p) => p.category))].slice(0, 3); return html`<button type="button" key=${d} class=${`${d.slice(0, 7) === month.slice(0, 7) ? '' : 'out'} ${d === today ? 'today' : ''} ${d === date ? 'picked' : ''}`} aria-label=${`${longDay(d)}, ${plans[i].length} planned`} onClick=${() => goTo(d)}><b>${dateOf(d).getDate()}</b><span>${cats.map((c) => html`<i class="pl-dot" key=${c} style=${catVar(c)} />`)}</span></button>`; })}</div><//>`;
}
function WeekView({ date }) {
  const today = useToday(), [settings] = useObject('settings'), days = weekOf(date, settings.weekStart ?? 1), events = useCollection('events').items, tasks = useCollection('tasks').items;
  useAllDays();
  const plans = days.map((d) => planFor(d, events, tasks)), total = plans.reduce((n, p) => n + p.length, 0), done = plans.reduce((n, p) => n + p.filter((x) => x.done).length, 0);
  return html`<${Frame} icon="calendar-days" title=${days.includes(today) ? 'This week' : `Week of ${fmt(days[0])}`} class="pl-glance" actions=${html`<span class="small muted pl-pad">${total ? `${done} of ${total} done` : 'Wide open'}</span>`}>
    <div class="pl-seven">${days.map((d, i) => html`<button type="button" key=${d} class=${`${d === today ? 'today' : ''} ${d === date ? 'picked' : ''}`} aria-label=${`${longDay(d)}, ${plans[i].length} planned`} onClick=${() => goTo(d)}><span class="small">${fmt(d, { weekday: 'short' })}</span><b>${dateOf(d).getDate()}</b>
      <span class="pl-load">${plans[i].slice(0, 4).map((p) => html`<i key=${p.key} class=${p.done ? 'done' : ''} style=${catVar(p.category)} />`)}</span><span class="small pl-n">${plans[i].length ? plans[i].length : 'free'}</span></button>`)}</div><//>`;
}

export default [
  { id: 'day', name: 'Your day', about: 'Everything planned for the day, in order.', icon: 'calendar-check', group: 'Plan', sizes: ['large', 'tall'], View: DayView },
  { id: 'tasks', name: 'To-dos', about: 'Things to do today, and things to do whenever.', icon: 'list-checks', group: 'Plan', sizes: ['tall', 'large', 'small'], View: TasksView },
  { id: 'upnext', name: 'Up next', about: 'What’s coming, and how long until it starts.', icon: 'bell', group: 'Plan', sizes: ['small', 'wide'], View: UpNextView },
  { id: 'minimonth', name: 'Month', about: 'A small calendar with a dot for each kind of plan.', icon: 'calendar', group: 'Plan', sizes: ['tall'], View: MonthView },
  { id: 'weekglance', name: 'Week at a glance', about: 'Seven days and how full each one is.', icon: 'calendar-days', group: 'Plan', sizes: ['wide'], View: WeekView },
];
