import { html, useState, useRef, Icon, IconBtn, Btn, Frame, Field, Seg, Switch, Modal, Empty, PawCheck, SavedText, CatFace, toast, onEnter } from '../lib/ui.js';
import { useDay, useCollection, useObject, store, uid } from '../lib/store.js';
import { useToday, useNow, addDays, daysBetween, dateOf, fmt, relDay } from '../lib/dates.js';
import { CatClock } from '../art/mind.js';
import { QUESTS, pickFor, another } from './mind-text.js';

const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
/** The next time a 'MM-DD' comes round, on or after `from`. Feb 29 is kept on Feb 28 in short years. */
export function nextYearly(mmdd, from) {
  const y = +from.slice(0, 4), inYear = (yr) => `${yr}-${mmdd === '02-29' && !leap(yr) ? '02-28' : mmdd}`;
  return inYear(y) >= from ? inYear(y) : inYear(y + 1);
}
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const IconPicker = ({ icons, value, onChange }) => html`<div class="md-icons" role="group" aria-label="Icon">${icons.map((i) => html`<button type="button" key=${i} aria-pressed=${i === value} aria-label=${i.replaceAll('-', ' ')} onClick=${() => onChange(i)}><${Icon} name=${i} size=${18} /></button>`)}</div>`;

// ---------------------------------------------------------------- people
const EVERY = [[7, 'Every week'], [14, 'Every two weeks'], [30, 'Every month'], [90, 'Every few months'], [180, 'Twice a year'], [365, 'Once a year']];
const hellos = (p) => [...new Set([...(p.touches ?? []), p.last].filter(Boolean))].sort();
const lastHi = (p, date) => hellos(p).filter((d) => d <= date).pop() ?? null;
const ago = (n) => (n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 14 ? `${n} days ago` : n < 60 ? `${Math.round(n / 7)} weeks ago` : n < 360 ? `${Math.round(n / 30)} months ago` : 'a good while ago');
function People({ date, size }) {
  const { items, update } = useCollection('people'), [edit, setEdit] = useState(null);
  const list = items.map((p) => { const last = lastHi(p, date), since = last ? daysBetween(last, date) : null; return { p, last, since, pull: since === null ? 1 : since / (p.every || 30) }; }).sort((a, b) => b.pull - a.pull || a.p.name.localeCompare(b.p.name));
  const bdays = items.filter((p) => p.birthday).map((p) => { const on = nextYearly(p.birthday, date); return { p, on, n: daysBetween(date, on) }; }).filter((b) => b.n <= 45).sort((a, b) => a.n - b.n).slice(0, 2);
  const hi = (p) => {
    const before = { touches: p.touches, last: p.last }, all = hellos(p);
    if (all.includes(date)) { const rest = all.filter((d) => d !== date); update(p.id, { touches: rest, last: rest.at(-1) ?? null }); return; }
    const touches = [...all, date].sort();
    update(p.id, { touches, last: touches.at(-1) });
    toast(`Said hi to ${p.name}`, { undo: () => update(p.id, before) });
  };
  const add = html`<${IconBtn} icon="user-plus" label="Add someone" onClick=${() => setEdit({})} />`;
  return html`<${Frame} icon="heart-handshake" title="People I love" actions=${items.length > 0 && add}>
    ${!items.length ? html`<${Empty} cat=${size === 'tall' ? 'sit' : null} size=${70} action=${html`<${Btn} small icon="user-plus" onClick=${() => setEdit({})}>Add someone<//>`}>Friends, family, anyone you like to keep close.<//>` : html`<div class=${`md-people ${size}`}>
      ${bdays.length > 0 && html`<div class="md-bdays">${bdays.map(({ p, on, n }) => html`<div key=${p.id}><${Icon} name="cake" size=${15} /><span class="ellipsis"><b>${p.name}</b>, ${n < 7 ? relDay(on, date) : `in ${n} days`}</span></div>`)}</div>`}
      <ul>${list.map(({ p, since }) => html`<li key=${p.id}><button type="button" class="md-person" aria-label=${`Edit ${p.name}`} onClick=${() => setEdit(p)}><i style=${`background:var(--c-${['family', 'me', 'health', 'goals', 'fun', 'work'][[...p.name].reduce((n, c) => n + c.codePointAt(0), 0) % 6]})`}>${[...p.name.trim()][0]?.toUpperCase()}</i><span><b class="ellipsis">${p.name}</b><span class="small muted ellipsis">${since === null ? 'Whenever you like' : `Last hi ${ago(since)}`}</span></span></button>
        <button type="button" class="md-hi" aria-pressed=${since === 0} aria-label=${since === 0 ? `Said hi to ${p.name}. Take it back` : `Said hi to ${p.name}`} onClick=${() => hi(p)}>${since === 0 ? html`<${Icon} name="heart" size=${14} />Hi` : 'Said hi'}</button></li>`)}</ul></div>`}
    ${edit && html`<${PersonForm} person=${edit} date=${date} onClose=${() => setEdit(null)} />`}<//>`;
}
function PersonForm({ person, date, onClose }) {
  const isNew = !person.id, [f, set] = useState({ name: person.name ?? '', every: person.every ?? 30, last: person.id ? hellos(person).at(-1) ?? '' : '', month: person.birthday?.slice(0, 2) ?? '', day: person.birthday?.slice(3) ?? '' });
  const p = (x) => set((v) => ({ ...v, ...x })), days = f.month ? new Date(2024, +f.month, 0).getDate() : 31;
  const save = () => {
    if (!f.name.trim()) return;
    const touches = [...new Set([...hellos(person).filter((d) => f.last && d < f.last), f.last].filter(Boolean))];
    const rec = { name: f.name.trim(), every: +f.every, last: f.last || null, touches, birthday: f.month && f.day ? `${f.month}-${String(Math.min(+f.day, days)).padStart(2, '0')}` : null };
    if (isNew) store.add('people', rec); else store.update('people', person.id, rec);
    onClose();
  };
  const remove = () => { store.remove('people', person.id); onClose(); toast(`${person.name} removed`, { undo: () => store.restore('people', person.id) }); };
  return html`<${Modal} title=${isNew ? 'Someone you love' : person.name} onClose=${onClose} foot=${html`${!isNew && html`<${Btn} kind="danger ghost" icon="trash-2" onClick=${remove}>Remove<//><span class="grow" />`}<${Btn} onClick=${onClose}>Cancel<//><${Btn} kind="primary" disabled=${!f.name.trim()} onClick=${save}>${isNew ? 'Add' : 'Save'}<//>`}>
    <${Field} label="Name"><input class="input" autofocus maxlength="60" value=${f.name} onInput=${(e) => p({ name: e.target.value })} onKeyDown=${onEnter(save)} /><//>
    <${Field} label="Nice to say hi"><select class="input" value=${f.every} onChange=${(e) => p({ every: +e.target.value })}>${EVERY.map(([n, t]) => html`<option value=${n} selected=${n === f.every}>${t}</option>`)}</select><//>
    <${Field} label="Last time you talked, if you remember"><input class="input" type="date" max=${date} value=${f.last} onInput=${(e) => p({ last: e.target.value })} /><//>
    <div class="field"><span>Birthday</span><div class="row"><select class="input" aria-label="Birthday month" value=${f.month} onChange=${(e) => p({ month: e.target.value, day: e.target.value ? f.day || '01' : '' })}><option value="">Not set</option>${Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) => html`<option value=${m} selected=${m === f.month}>${fmt(`2024-${m}-01`, { month: 'long' })}</option>`)}</select>
      ${f.month && html`<select class="input" style="width:96px" aria-label="Birthday day" value=${f.day} onChange=${(e) => p({ day: e.target.value })}>${Array.from({ length: days }, (_, i) => String(i + 1).padStart(2, '0')).map((d) => html`<option value=${d} selected=${d === f.day}>${+d}</option>`)}</select>`}</div></div><//>`;
}

// ---------------------------------------------------------------- side quest
function SideQuest({ date, size }) {
  const [day, patch] = useDay(date), saved = QUESTS.findIndex((q) => q.id === day.sidequest?.id), i = saved < 0 ? pickFor(date, QUESTS.length, 3) : saved, q = QUESTS[i], done = saved >= 0 && !!day.sidequest.done;
  return html`<${Frame} icon="map" title="Side quest" actions=${!done && html`<${IconBtn} icon="dice-5" label="Another one" onClick=${() => patch({ sidequest: { id: QUESTS[another(i, QUESTS.length)].id, done: false } })} />`}>
    <div class=${`md-quest ${size} ${done ? 'done' : ''}`}>${size === 'wide' && html`<div class="md-quest-cat"><${CatFace} size=${72} mood=${done ? 'happy' : 4} collar="leaf" /></div>`}<div><p key=${q.id}>${q.text}</p>
      <${Btn} small kind=${done ? '' : 'primary'} icon=${done ? 'flag' : 'check'} aria-pressed=${done} onClick=${() => patch({ sidequest: { id: q.id, done: !done } })}>${done ? 'Quest complete' : 'I did it'}<//></div></div><//>`;
}

// ---------------------------------------------------------------- countdown
const CD_ICONS = ['party-popper', 'plane', 'cake', 'heart', 'graduation-cap', 'briefcase', 'house', 'music', 'tent', 'gift', 'baby', 'flag', 'star', 'snowflake', 'sun', 'cat'];
const cdDate = (c, date) => (c.yearly && c.date < date ? nextYearly(c.date.slice(5), date) : c.date);
const cdSorted = (items, date) => items.map((c) => { const on = cdDate(c, date); return { c, on, n: daysBetween(date, on) }; }).sort((a, b) => (a.n < 0) - (b.n < 0) || (a.n < 0 ? b.n - a.n : a.n - b.n) || a.c.title.localeCompare(b.c.title));
const cdText = (n) => (n === 0 ? 'today' : n === 1 ? 'day to go' : n > 1 ? 'days to go' : n === -1 ? 'day ago' : 'days ago');
function Countdown({ date, size, config, setConfig }) {
  const { items } = useCollection('countdowns'), [form, setForm] = useState(null), [all, setAll] = useState(false);
  const list = cdSorted(items, date), pinned = list.find((x) => x.c.id === config.id), first = pinned ?? list.find((x) => x.n >= 0) ?? list[0], rest = list.filter((x) => x !== first && x.n >= 0).slice(0, 3);
  const modals = html`${all && html`<${Modal} title="Countdowns" onClose=${() => setAll(false)} foot=${html`<${Btn} kind="primary" icon="plus" onClick=${() => setForm({})}>New countdown<//>`}>
      <div>${list.map(({ c, on, n }) => html`<div class="item" key=${c.id}><${Icon} name=${c.icon} /><div class="grow"><div class="ellipsis"><b>${c.title}</b></div><div class="small muted">${fmt(on, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}${c.yearly ? ', every year' : ''}</div></div><span class="num">${n === 0 ? 'Today' : n > 0 ? plural(n, 'day') : `${plural(-n, 'day')} ago`}</span>
        <${IconBtn} icon=${config.id === c.id ? 'pin-off' : 'pin'} label=${config.id === c.id ? 'Unpin from this widget' : 'Pin to this widget'} onClick=${() => setConfig({ id: config.id === c.id ? undefined : c.id })} /><${IconBtn} icon="pencil" label=${`Edit ${c.title}`} onClick=${() => setForm(c)} /></div>`)}${!list.length && html`<${Empty}>Nothing to count down to yet.<//>`}</div><//>`}
    ${form && html`<${CountdownForm} item=${form} date=${date} onClose=${(gone) => { setForm(null); if (gone === true) setAll(false); }} />`}`;
  if (!first) return html`<${Frame} icon="hourglass" title="Countdown"><${Empty} cat=${null} action=${html`<${Btn} small icon="plus" onClick=${() => setForm({})}>Add a date<//>`}>A trip, a birthday, the last exam.<//>${modals}<//>`;
  const n = Math.abs(first.n);
  return html`<${Frame} icon=${first.c.icon} title=${first.n === 0 ? 'Today is the day' : 'Countdown'} actions=${html`<${IconBtn} icon="plus" label="New countdown" onClick=${() => setForm({})} /><${IconBtn} icon="list" label="All countdowns" onClick=${() => setAll(true)} />`}>
    <div class=${`md-count ${size}`}><button type="button" class="md-count-main" aria-label=${`Edit ${first.c.title}`} onClick=${() => setForm(first.c)}>${first.n === 0 ? html`<${CatFace} size=${58} mood="happy" collar="bow" />` : html`<span class="md-count-n"><span class="big">${n.toLocaleString()}</span><span class="small soft">${cdText(first.n)}</span></span>`}<b>${first.c.title}</b><span class="small muted">${fmt(first.on, { weekday: 'long', month: 'short', day: 'numeric' })}</span></button>
      ${size === 'wide' && html`<ul>${rest.map(({ c, n }) => html`<li key=${c.id}><button type="button" aria-label=${`Edit ${c.title}`} onClick=${() => setForm(c)}><${Icon} name=${c.icon} size=${15} /><span class="ellipsis grow">${c.title}</span><b class="num">${n === 0 ? 'today' : plural(n, 'day')}</b></button></li>`)}${!rest.length && html`<li class="small muted md-count-more">Anything else on the way will line up here.</li>`}</ul>`}</div>${modals}<//>`;
}
function CountdownForm({ item, date, onClose }) {
  const isNew = !item.id, [f, set] = useState({ title: item.title ?? '', date: item.date ?? addDays(date, 7), icon: item.icon ?? CD_ICONS[0], yearly: !!item.yearly }), p = (x) => set((v) => ({ ...v, ...x })), ok = f.title.trim() && f.date;
  const save = () => { if (!ok) return; const rec = { ...f, title: f.title.trim() }; if (isNew) store.add('countdowns', rec); else store.update('countdowns', item.id, rec); onClose(); };
  const remove = () => { store.remove('countdowns', item.id); onClose(true); toast('Countdown deleted', { undo: () => store.restore('countdowns', item.id) }); };
  return html`<${Modal} title=${isNew ? 'New countdown' : 'Edit countdown'} onClose=${onClose} foot=${html`${!isNew && html`<${Btn} kind="danger ghost" icon="trash-2" onClick=${remove}>Delete<//><span class="grow" />`}<${Btn} onClick=${onClose}>Cancel<//><${Btn} kind="primary" disabled=${!ok} onClick=${save}>${isNew ? 'Add' : 'Save'}<//>`}>
    <${Field} label="What are you waiting for?"><input class="input" autofocus maxlength="80" value=${f.title} onInput=${(e) => p({ title: e.target.value })} onKeyDown=${onEnter(save)} /><//>
    <${Field} label="Date"><input class="input" type="date" value=${f.date} onInput=${(e) => p({ date: e.target.value })} /><//>
    <div class="field"><span>Icon</span><${IconPicker} icons=${CD_ICONS} value=${f.icon} onChange=${(icon) => p({ icon })} /></div>
    <div class="row between"><b>Repeats every year</b><${Switch} label="Repeats every year" on=${f.yearly} onChange=${(yearly) => p({ yearly })} /></div><//>`;
}
function CountdownSetup({ config, setConfig }) {
  const { items } = useCollection('countdowns');
  return html`<${Field} label="Show in this widget"><select class="input" value=${config.id ?? ''} onChange=${(e) => setConfig({ id: e.target.value || undefined })}><option value="">Whatever is nearest</option>${items.map((c) => html`<option value=${c.id} selected=${c.id === config.id}>${c.title}</option>`)}</select><//>`;
}

// ---------------------------------------------------------------- lists
const LIST_ICONS = ['shopping-basket', 'plane', 'gift', 'house', 'book-open', 'utensils', 'headphones', 'shirt', 'pill', 'sprout', 'wrench', 'heart', 'list-checks', 'cat'];
const STARTERS = [['Groceries', 'shopping-basket'], ['Packing', 'plane'], ['Gift ideas', 'gift']];
function Lists({ size, config, setConfig }) {
  const { items: lists, add, update, restore } = useCollection('lists'), [text, setText] = useState(''), [manage, setManage] = useState(false), [form, setForm] = useState(null), box = useRef();
  const list = lists.find((l) => l.id === config.listId) ?? lists[0], items = list?.items ?? [], ticked = items.filter((x) => x.done), shown = [...items.filter((x) => !x.done), ...ticked];
  const change = (fn) => update(list.id, (l) => ({ items: fn(l.items ?? []) }));
  const addItem = () => { const t = text.trim(); if (!t) return; change((xs) => [...xs, { id: uid(), text: t, done: false }]); setText(''); box.current?.focus(); };
  // Undo puts items back where they were without losing anything added since.
  const putBack = (id, before, gone) => update(id, (l) => { const now = l.items ?? [], kept = new Map(now.map((x) => [x.id, x])), ids = new Set(before.map((x) => x.id)); return { items: [...before.filter((x) => kept.has(x.id) || gone.includes(x.id)).map((x) => kept.get(x.id) ?? x), ...now.filter((x) => !ids.has(x.id))] }; });
  const drop = (gone, message) => { const before = items, id = list.id; change((xs) => xs.filter((x) => !gone.includes(x.id))); toast(message, { undo: () => putBack(id, before, gone) }); };
  const make = (name, icon) => { const l = add({ name, icon, items: [] }); setConfig({ listId: l.id }); };
  const modals = html`${manage && html`<${Modal} title="Lists" onClose=${() => setManage(false)} foot=${html`<${Btn} kind="primary" icon="plus" onClick=${() => setForm({})}>New list<//>`}><div>${lists.map((l) => { const n = (l.items ?? []).filter((x) => !x.done).length; return html`<div class="item" key=${l.id}><button type="button" class="md-listpick" aria-pressed=${l === list} onClick=${() => { setConfig({ listId: l.id }); setManage(false); }}><${Icon} name=${l.icon} /><span class="grow"><b class="ellipsis">${l.name}</b><span class="small muted">${n ? `${n} to get through` : 'All clear'}</span></span>${l === list && html`<span class="small soft">Showing</span>`}</button><${IconBtn} icon="pencil" label=${`Edit ${l.name}`} onClick=${() => setForm(l)} /></div>`; })}${!lists.length && html`<${Empty}>No lists yet.<//>`}</div><//>`}
    ${form && html`<${ListForm} list=${form} onClose=${(gone) => { setForm(null); if (gone === true) setManage(false); }} onMake=${(name, icon) => { make(name, icon); setForm(null); setManage(false); }} />`}`;
  if (!list) return html`<${Frame} icon="list" title="Lists"><${Empty} cat=${size === 'tall' ? 'sit' : null} size=${70} action=${html`<div class="row wrap" style="justify-content:center;gap:6px">${STARTERS.map(([name, icon]) => html`<${Btn} small icon=${icon} onClick=${() => make(name, icon)}>${name}<//>`)}${size === 'wide' && html`<${Btn} small icon="plus" onClick=${() => setForm({})}>Something else<//>`}</div>`}>Start with one of these, rename it later.<//>${modals}<//>`;
  return html`<${Frame} icon=${list.icon} title=${list.name} actions=${html`${ticked.length > 0 && html`<button type="button" class="md-clear" onClick=${() => drop(ticked.map((x) => x.id), `${plural(ticked.length, 'item')} cleared`)}>Clear ${ticked.length} ticked</button>`}<${IconBtn} icon="ellipsis" label="Lists and names" onClick=${() => setManage(true)} />`}>
    <div class="md-listadd"><input ref=${box} class="input" maxlength="200" placeholder="Add an item" aria-label=${`Add to ${list.name}`} value=${text} onInput=${(e) => setText(e.target.value)} onKeyDown=${onEnter(addItem)} /><${IconBtn} icon="plus" solid label="Add item" disabled=${!text.trim()} onClick=${addItem} /></div>
    <ul class=${`md-list ${size}`} key=${list.id}>${shown.map((x) => html`<li key=${x.id} class=${x.done ? 'done' : ''}><${PawCheck} done=${x.done} label=${x.text} onToggle=${(done) => change((xs) => xs.map((y) => (y.id === x.id ? { ...y, done } : y)))} /><span class="label">${x.text}</span><${IconBtn} icon="x" size=${14} label=${`Remove ${x.text}`} onClick=${() => drop([x.id], 'Item removed')} /></li>`)}${!shown.length && html`<li class="md-list-none soft small">Nothing on it. Type above and press Return.</li>`}</ul>${modals}<//>`;
}
function ListForm({ list, onClose, onMake }) {
  const isNew = !list.id, [name, setName] = useState(list.name ?? ''), [icon, setIcon] = useState(list.icon ?? LIST_ICONS[0]);
  const save = () => { if (!name.trim()) return; if (isNew) onMake(name.trim(), icon); else { store.update('lists', list.id, { name: name.trim(), icon }); onClose(); } };
  const remove = () => { store.remove('lists', list.id); onClose(true); toast(`${list.name} deleted`, { undo: () => store.restore('lists', list.id) }); };
  return html`<${Modal} title=${isNew ? 'New list' : 'Edit list'} onClose=${onClose} foot=${html`${!isNew && html`<${Btn} kind="danger ghost" icon="trash-2" onClick=${remove}>Delete<//><span class="grow" />`}<${Btn} onClick=${onClose}>Cancel<//><${Btn} kind="primary" disabled=${!name.trim()} onClick=${save}>${isNew ? 'Make it' : 'Save'}<//>`}>
    <${Field} label="Name"><input class="input" autofocus maxlength="50" placeholder="Groceries, packing, films to see" value=${name} onInput=${(e) => setName(e.target.value)} onKeyDown=${onEnter(save)} /><//><div class="field"><span>Icon</span><${IconPicker} icons=${LIST_ICONS} value=${icon} onChange=${setIcon} /></div><//>`;
}
function ListSetup({ config, setConfig }) {
  const { items } = useCollection('lists');
  return html`<${Field} label="List to show"><select class="input" value=${config.listId ?? items[0]?.id ?? ''} onChange=${(e) => setConfig({ listId: e.target.value })}>${items.map((l) => html`<option value=${l.id} selected=${l.id === config.listId}>${l.name}</option>`)}</select><//>`;
}

// ---------------------------------------------------------------- clock
const HOURS = [[5, 'Everyone else is asleep'], [9, 'Morning stretch'], [12, 'Sunny window hours'], [14, 'Something nice for lunch'], [17, 'Prime napping light'], [20, 'Evening zoomies'], [23, 'Time to wind down'], [24, 'The moon is out']];
function Clock({ size }) {
  const now = useNow(1000), [settings] = useObject('settings'), h = now.getHours(), m = now.getMinutes(), asleep = h >= 23 || h < 6, min = String(m).padStart(2, '0');
  return html`<${Frame} icon="clock" title=${size === 'wide' ? HOURS.find(([to]) => h < to)[1] : 'Clock'}><div class=${`md-clock ${size}`}><${CatClock} hour=${h} minute=${m} size=${size === 'wide' ? 114 : 98} mood=${asleep ? 'sleep' : h < 9 ? 'wink' : 4} collar=${settings.collar} />
    <time datetime=${`${String(h).padStart(2, '0')}:${min}`}><span class="md-clock-t">${settings.h24 ? String(h).padStart(2, '0') : h % 12 || 12}<i>:</i>${min}${!settings.h24 && html`<small>${h < 12 ? 'am' : 'pm'}</small>`}</span><span class="small soft">${now.toLocaleDateString(undefined, size === 'wide' ? { weekday: 'long', month: 'long', day: 'numeric' } : { weekday: 'short', month: 'short', day: 'numeric' })}</span></time></div><//>`;
}

export default [
  { id: 'people', name: 'People I love', about: 'Who might like to hear from you, and birthdays coming up.', icon: 'heart-handshake', group: 'Life', sizes: ['tall', 'wide'], View: People },
  { id: 'sidequest', name: 'Side quest', about: 'One tiny adventure a day, if you feel like it.', icon: 'map', group: 'Life', sizes: ['small', 'wide'], View: SideQuest },
  { id: 'countdown', name: 'Countdown', about: 'Days until the things you’re waiting for.', icon: 'hourglass', group: 'Life', sizes: ['small', 'wide'], many: true, View: Countdown, Setup: CountdownSetup },
  { id: 'list', name: 'Lists', about: 'Groceries, packing, films to see.', icon: 'list', group: 'Life', sizes: ['tall', 'wide'], many: true, View: Lists, Setup: ListSetup },
  { id: 'clock', name: 'Clock', about: 'Shemai’s tail shows the minutes, her bell shows the hour.', icon: 'clock', group: 'Life', sizes: ['small', 'wide'], View: Clock },
];
