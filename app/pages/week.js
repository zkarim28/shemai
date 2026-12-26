// The calendar: a week of hours, or a month at a time.
// Links: #/week, #/week/2026-12-26 (that week), #/week/2026-12-26/month
import { html, useState, useEffect, useLayoutEffect, useRef, useMemo, Icon, Btn, IconBtn, Chip, Seg, PawCheck, Paw } from '../lib/ui.js';
import { store, useObject, useCollection, useAllDays } from '../lib/store.js';
import { addDays, dateOf, fmt, fmtTime, fromMin, keyOf, toMin, useNow, useToday, weekOf } from '../lib/dates.js';
import { CATEGORIES, planFor, togglePlanItem } from '../lib/derive.js';
import { AskScope, Dot, QuickAdd, catVar, changeItem, endOf, isSeries, monthGrid, shiftMonth, spanText, useEntryForm } from '../widgets/planner.js';

const HOUR = 54, SNAP = 15, SHORTEST = 24; // px per hour, minutes, minutes a block looks like at least
const snap = (n) => Math.round(n / SNAP) * SNAP, clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const lengthOf = (p) => (p.source?.end === '23:59' ? p.minutes + 1 : p.minutes);

/** Side-by-side columns for things that overlap: adds { col, cols, wide } to each. */
export function layoutDay(items) {
  const list = items.map((p) => ({ p, a: toMin(p.time), b: toMin(p.time) + Math.max(p.minutes, SHORTEST) })).sort((x, y) => x.a - y.a || y.b - x.b), out = [];
  let group = [], end = -1;
  const close = () => {
    const cols = Math.max(0, ...group.map((g) => g.col + 1));
    for (const g of group) { // stretch into free space on the right
      let wide = 1;
      while (g.col + wide < cols && !group.some((o) => o.col === g.col + wide && o.a < g.b && o.b > g.a)) wide++;
      out.push({ ...g.p, col: g.col, cols, wide });
    }
    group = [];
  };
  for (const g of list) {
    if (g.a >= end) { close(); end = -1; }
    g.col = 0; while (group.some((o) => o.col === g.col && o.b > g.a)) g.col++;
    group.push(g); end = Math.max(end, g.b);
  }
  close();
  return out;
}

function readRoute() {
  const m = /^#\/week\/(\d{4}-\d\d-\d\d)(?:\/(\w+))?/.exec(location.hash);
  return m && keyOf(dateOf(m[1])) === m[1] ? { date: m[1], view: m[2] === 'month' ? 'month' : 'week' } : null;
}

export function WeekPage() {
  const today = useToday(), [settings, patchSettings] = useObject('settings'), h24 = settings.h24, weekStart = settings.weekStart ?? 1;
  const events = useCollection('events').items, tasks = useCollection('tasks').items;
  useAllDays();
  const [{ date, view }, setPlace] = useState(() => readRoute() ?? { date: today, view: settings.calendarView ?? 'week' });
  // A layout effect, so a link followed right after the page appears is never missed.
  useLayoutEffect(() => { const f = () => { if (location.hash.startsWith('#/week')) setPlace(readRoute() ?? { date: today, view: settings.calendarView ?? 'week' }); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, [today, settings.calendarView]);
  const go = (d, v = view) => { history.replaceState(null, '', `#/week/${d}${v === 'month' ? '/month' : ''}`); setPlace({ date: d, view: v }); if (v !== view) patchSettings({ calendarView: v }); };
  const [only, setOnly] = useState([]), [form, open] = useEntryForm(date), [ask, setAsk] = useState(null);

  const days = view === 'week' ? weekOf(date, weekStart) : monthGrid(date, weekStart);
  const plans = useMemo(() => new Map(days.map((d) => [d, planFor(d, events, tasks).filter((p) => !only.length || only.includes(p.category)).map((p) => ({ ...p, on: d }))])), [days[0], days.length, events, tasks, only, ...days.map((d) => planDoneKey(d))]);
  const shown = view === 'week' ? days : days.filter((d) => d.slice(0, 7) === date.slice(0, 7)), all = shown.flatMap((d) => plans.get(d)), done = all.filter((p) => p.done).length;
  const step = (n) => go(view === 'week' ? addDays(date, n * 7) : shiftMonth(date, n));
  const title = view === 'month' ? fmt(date, { month: 'long', year: 'numeric' }) : `${fmt(days[0], { month: 'long', day: 'numeric' })} to ${fmt(days[6], days[0].slice(0, 7) === days[6].slice(0, 7) ? { day: 'numeric' } : { month: 'long', day: 'numeric' })}`;
  const create = (d, start = null, minutes = 60) => open({ draft: { kind: 'event', date: d, start, end: start && endOf(start, minutes), category: only.length === 1 ? only[0] : 'me' } });

  /** Every move and resize ends here, whether it came from a drag or the keyboard. */
  const change = (item, patch, settle = () => {}) => {
    if (!isSeries(item)) { changeItem(item, item.on, patch); settle(); return; }
    const onlyDay = patch.date && patch.date !== item.on && patch.start === (item.time ?? undefined);
    setAsk({ item, verb: patch.date === item.on && patch.start === item.time ? 'Change' : 'Move', onlyOne: item.source.repeat.freq === 'daily' && onlyDay && item.on !== item.source.date, run: (scope) => { changeItem(item, item.on, patch, scope); settle(); }, settle });
  };
  return html`<div class="pl-page">
    <div class="page-head"><div><h1>${title}</h1><p>${all.length ? `${all.length} planned, ${done} done.` : view === 'week' ? 'Nothing planned this week yet.' : 'Nothing planned this month yet.'}</p></div>
      <div class="row wrap"><${Seg} label="View" value=${view} onChange=${(v) => go(date, v)} options=${[{ id: 'week', name: 'Week' }, { id: 'month', name: 'Month' }]} />
        <${IconBtn} solid icon="chevron-left" label=${`Previous ${view}`} onClick=${() => step(-1)} /><${Btn} onClick=${() => go(today)}>Today<//><${IconBtn} solid icon="chevron-right" label=${`Next ${view}`} onClick=${() => step(1)} />
        <${Btn} kind="primary" icon="plus" onClick=${() => create(days.includes(today) && view === 'week' ? today : date, '09:00')}>New<//></div></div>
    <div class="pl-bar"><${QuickAdd} date=${days.includes(today) && view === 'week' ? today : date} examples=${false} />
      <div class="row wrap" role="group" aria-label="Show categories"><${Chip} on=${!only.length} onClick=${() => setOnly([])}>Everything<//>
        ${CATEGORIES.map((c) => html`<${Chip} key=${c.id} on=${only.includes(c.id)} onClick=${() => setOnly(only.includes(c.id) ? only.filter((x) => x !== c.id) : [...only, c.id])}><${Dot} category=${c.id} />${c.name}<//>`)}</div></div>
    ${view === 'week' ? html`<${WeekGrid} days=${days} date=${date} today=${today} plans=${plans} h24=${h24} onOpen=${open} onCreate=${create} onChange=${change} onPick=${(d) => go(d)} />
      <p class="small muted pl-hint">Drag to move, or pull the bottom edge to change the length. On the keyboard, hold Option and press an arrow to move, and add Shift to change the length.</p>`
      : html`<${MonthPage} days=${days} date=${date} today=${today} plans=${plans} h24=${h24} onOpen=${open} onCreate=${create} onChange=${change} onPick=${(d) => go(d, 'week')} />`}
    ${form}${ask && html`<${AskScope} item=${ask.item} on=${ask.item.on} verb=${ask.verb} onlyOne=${ask.onlyOne} onClose=${() => { ask.settle(); setAsk(null); }} onPick=${(scope) => { ask.run(scope); setAsk(null); }} />`}</div>`;
}

const planDoneKey = (d) => store.getDay(d).doneEvents;

// ------------------------------------------------------------------- week view
function WeekGrid({ days, date, today, plans, h24, onOpen, onCreate, onChange, onPick }) {
  const scroller = useRef(), grid = useRef(), head = useRef(), live = useRef(null), swallow = useRef(false), refocus = useRef(null);
  const [drag, setDrag] = useState(null), now = useNow(), mins = now.getHours() * 60 + now.getMinutes();
  useLayoutEffect(() => {
    const first = Math.min(...days.flatMap((d) => plans.get(d).filter((p) => p.time).map((p) => toMin(p.time))), days.includes(today) ? Math.max(0, mins - 60) : 1440, 9 * 60);
    scroller.current.scrollTop = Math.max(0, (days.includes(today) ? clamp(mins - 90, 0, 1440) : first - 30) / 60 * HOUR);
  }, [days[0]]);
  useEffect(() => { if (refocus.current) { grid.current.querySelector(`[data-key="${refocus.current}"] .pl-ev-main`)?.focus(); refocus.current = null; } });

  const place = (x, y) => { // pointer position -> day and minute
    const r = grid.current.getBoundingClientRect();
    return { date: days[clamp(Math.floor((x - r.left) / (r.width / 7)), 0, 6)], min: clamp((y - r.top) / HOUR * 60, 0, 1440) };
  };
  const track = () => {
    const d = live.current; if (!d) return;
    const at = place(d.x, d.y);
    let g;
    if (d.mode === 'new') { const a = Math.min(d.from, at.min), b = Math.max(d.from, at.min), start = Math.floor(a / SNAP) * SNAP; g = { date: d.date, start, minutes: Math.max(SNAP, Math.ceil(b / SNAP) * SNAP - start) }; }
    else if (d.mode === 'resize') { const start = toMin(d.item.time); g = { date: d.item.on, start, minutes: clamp(snap(at.min) - start, SNAP, 1440 - start) }; }
    else if (d.mode === 'day') g = { date: at.date };
    else { const long = lengthOf(d.item); g = { date: at.date, start: clamp(snap(at.min - d.grab), 0, Math.max(0, 1440 - Math.max(long, SNAP))), minutes: long }; }
    d.ghost = g;
    setDrag((o) => (o && o.item === d.item && o.date === g.date && o.start === g.start && o.minutes === g.minutes ? o : { ...g, item: d.item, mode: d.mode }));
  };
  const stop = () => { const d = live.current; live.current = null; clearInterval(d?.timer); removeEventListener('keydown', escape, true); return d; };
  const escape = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); if (live.current?.moved) swallow.current = true; stop(); setDrag(null); } };
  useEffect(() => () => { stop(); }, []);
  const down = (e) => {
    if (e.button || e.target.closest('.pawcheck')) return;
    swallow.current = false;
    const block = e.target.closest('[data-key]'), item = block && [...plans.values()].flat().find((p) => p.key === block.dataset.key && p.on === block.dataset.on), col = e.target.closest('.pl-col');
    if (!item && !col) return;
    const at = place(e.clientX, e.clientY), mode = !item ? 'new' : e.target.closest('.pl-grip') ? 'resize' : item.time ? 'move' : 'day';
    if (!item) e.preventDefault();
    live.current = { mode, item, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, date: at.date, from: at.min, grab: item?.time ? at.min - toMin(item.time) : 0, id: e.pointerId, el: e.currentTarget };
  };
  const move = (e) => {
    const d = live.current; if (!d) return;
    d.x = e.clientX; d.y = e.clientY;
    if (!d.moved) {
      if (Math.hypot(d.x - d.x0, d.y - d.y0) < 5) return;
      d.moved = true; d.el.setPointerCapture(d.id); addEventListener('keydown', escape, true);
      // Keep scrolling while the pointer rests near an edge.
      d.timer = setInterval(() => { const box = scroller.current.getBoundingClientRect(), top = box.top + head.current.offsetHeight; if (d.mode === 'day') return; const by = d.y < top + 24 ? -9 : d.y > box.bottom - 24 ? 9 : 0; if (by) { scroller.current.scrollTop += by; track(); } }, 16);
    }
    track();
  };
  const up = () => {
    const d = stop(); if (!d) return;
    if (!d.moved) { if (d.mode === 'new') onCreate(d.date, fromMin(Math.min(Math.floor(d.from / 30) * 30, 1410))); return; }
    swallow.current = true;
    const g = d.ghost, clear = () => setDrag(null);
    if (d.mode === 'new') { clear(); onCreate(g.date, fromMin(g.start), g.minutes); return; }
    if (d.mode === 'day') { if (g.date === d.item.on) clear(); else onChange(d.item, { date: g.date }, clear); return; }
    if (g.date === d.item.on && g.start === toMin(d.item.time) && g.minutes === lengthOf(d.item)) { clear(); return; }
    onChange(d.item, { date: g.date, start: fromMin(g.start), end: endOf(fromMin(g.start), g.minutes) }, clear);
  };
  const cancel = () => { stop(); setDrag(null); };
  const click = (p) => { if (swallow.current) { swallow.current = false; return; } onOpen(p); };
  const keys = (e, p) => {
    if (!e.altKey || !e.key.startsWith('Arrow')) return;
    e.preventDefault();
    const side = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0, by = e.key === 'ArrowUp' ? -SNAP : e.key === 'ArrowDown' ? SNAP : 0, long = lengthOf(p);
    refocus.current = p.key;
    if (!p.time) { if (side) onChange(p, { date: addDays(p.on, side) }); return; }
    const a = toMin(p.time), start = e.shiftKey ? a : clamp(a + by, 0, 1440 - long), minutes = e.shiftKey ? clamp(long + by, SNAP, 1440 - a) : long;
    if (e.shiftKey ? !by : !side && start === a) return;
    onChange(p, { date: e.shiftKey ? p.on : addDays(p.on, side), start: fromMin(start), end: endOf(fromMin(start), minutes) });
  };
  const handlers = { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: cancel };
  const held = (p) => drag?.item && drag.item.key === p.key && drag.item.on === p.on;
  const allDay = days.map((d) => plans.get(d).filter((p) => !p.time));

  return html`<div class="card pl-cal" ref=${scroller}><div class="pl-cal-in" ...${handlers}>
    <div class="pl-cal-head" ref=${head}><div class="pl-cols"><span />${days.map((d) => html`<button type="button" key=${d} class=${`pl-dayname ${d === today ? 'today' : ''} ${d === date ? 'picked' : ''}`} aria-label=${fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })} aria-current=${d === today ? 'date' : undefined} onClick=${() => onPick(d)}><span>${fmt(d, { weekday: 'short' })}</span><b>${dateOf(d).getDate()}</b></button>`)}</div>
      ${(allDay.some((l) => l.length) || drag?.mode === 'day') && html`<div class="pl-cols pl-allday"><span class="small muted">Anytime</span>${days.map((d, i) => html`<div key=${d} class=${drag?.mode === 'day' && drag.date === d ? 'over' : ''}>${allDay[i].map((p) => html`<div key=${p.key} class=${`pl-pill ${p.kind} ${p.done ? 'done' : ''} ${held(p) ? 'held' : ''}`} style=${catVar(p.category)} data-key=${p.key} data-on=${p.on}><${PawCheck} done=${p.done} label=${`${p.title} done`} onToggle=${() => togglePlanItem(p, p.on)} /><button type="button" class="pl-ev-main" title=${p.title} onKeyDown=${(e) => keys(e, p)} onClick=${() => click(p)}>${p.title}</button></div>`)}</div>`)}</div>`}</div>
    <div class="pl-hours"><div class="pl-gutter" aria-hidden="true">${Array.from({ length: 23 }, (_, i) => html`<span key=${i} style=${`top:${(i + 1) * HOUR}px`}>${fmtTime(fromMin((i + 1) * 60), h24)}</span>`)}</div>
      <div class="pl-grid" ref=${grid} style=${`height:${24 * HOUR}px;--hour:${HOUR}px`}>${days.map((d) => html`<div key=${d} class=${`pl-col ${d === today ? 'today' : ''}`} data-date=${d}>
        ${layoutDay(plans.get(d).filter((p) => p.time)).map((p) => { const a = toMin(p.time), tall = Math.max(p.minutes, SHORTEST) / 60 * HOUR - 2, lines = Math.max(1, Math.floor((tall - 26) / 16)); return html`<div key=${p.key} data-key=${p.key} data-on=${p.on} class=${`pl-ev ${p.kind} ${p.done ? 'done' : ''} ${held(p) ? 'held' : ''} ${tall < 40 ? 'slim' : ''}`} style=${`${catVar(p.category)};top:${Math.min(a, 1440 - SHORTEST) / 60 * HOUR + 1}px;height:${tall}px;left:calc(${p.col / p.cols * 100}% + 2px);width:calc(${p.wide / p.cols * 100}% - 4px);--lines:${lines}`}>
          <button type="button" class="pl-ev-main" aria-label=${`${p.title}, ${spanText(p.time, endOf(p.time, p.minutes), h24)}`} title=${`${p.title}, ${spanText(p.time, endOf(p.time, p.minutes), h24)}`} onKeyDown=${(e) => keys(e, p)} onClick=${() => click(p)}><b>${p.title}</b><span>${fmtTime(p.time, h24)}${isSeries(p) && html`<${Icon} name="repeat" size=${11} />`}</span></button>
          <${PawCheck} done=${p.done} label=${`${p.title} done`} onToggle=${() => togglePlanItem(p, p.on)} /><i class="pl-grip" aria-hidden="true" /></div>`; })}
        ${drag && drag.mode !== 'day' && drag.date === d && html`<div class="pl-ghost" style=${`${catVar(drag.item?.category ?? 'me')};top:${drag.start / 60 * HOUR + 1}px;height:${Math.max(drag.minutes, SNAP) / 60 * HOUR - 2}px`}><b>${drag.item?.title ?? 'New'}</b><span>${spanText(fromMin(drag.start), endOf(fromMin(drag.start), drag.minutes), h24)}</span></div>`}
        ${d === today && html`<div class="pl-nowline" style=${`top:${mins / 60 * HOUR}px`}><${Paw} size=${13} /></div>`}</div>`)}</div></div></div></div>`;
}

// ------------------------------------------------------------------ month view
function MonthPage({ days, date, today, plans, h24, onOpen, onCreate, onChange, onPick }) {
  const live = useRef(null), swallow = useRef(false), [drag, setDrag] = useState(null);
  const cellAt = (e) => document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest?.('.pl-cell')).find(Boolean)?.dataset.date;
  const down = (e) => { swallow.current = false; const el = e.target.closest('[data-key]'); if (e.button || !el) return; live.current = { item: plans.get(el.dataset.on).find((p) => p.key === el.dataset.key), x: e.clientX, y: e.clientY }; };
  const move = (e) => { const d = live.current; if (!d) return; if (!d.moved) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return; d.moved = true; e.currentTarget.setPointerCapture(e.pointerId); } setDrag({ item: d.item, over: cellAt(e), x: e.clientX, y: e.clientY }); };
  const up = (e) => { const d = live.current; live.current = null; setDrag(null); if (!d?.moved) return; swallow.current = true; const to = cellAt(e); if (to && to !== d.item.on) onChange(d.item, { date: to, ...(d.item.time ? { start: d.item.time, end: endOf(d.item.time, lengthOf(d.item)) } : {}) }); };
  const cancel = () => { live.current = null; setDrag(null); };
  useEffect(() => { const f = (e) => { if (e.key === 'Escape' && live.current?.moved) { e.preventDefault(); swallow.current = true; cancel(); } }; addEventListener('keydown', f, true); return () => removeEventListener('keydown', f, true); }, []);
  // Weeks that belong entirely to a neighbouring month are left out.
  const rows = days.filter((_, i) => { const w = i - (i % 7); return days.slice(w, w + 7).some((d) => d.slice(0, 7) === date.slice(0, 7)); });
  const act = (fn) => (e) => { e.stopPropagation(); if (swallow.current) { swallow.current = false; return; } fn(); };
  return html`<div class="card pl-monthpage" onPointerDown=${down} onPointerMove=${move} onPointerUp=${up} onPointerCancel=${cancel}>
    <div class="pl-monthnames">${days.slice(0, 7).map((d) => html`<span key=${d}>${fmt(d, { weekday: 'short' })}</span>`)}</div>
    <div class="pl-monthgrid">${rows.map((d) => { const list = plans.get(d), room = list.length > 3 ? 2 : 3; return html`<div key=${d} data-date=${d} class=${`pl-cell ${d.slice(0, 7) === date.slice(0, 7) ? '' : 'out'} ${d === today ? 'today' : ''} ${drag && drag.over === d ? 'over' : ''}`} onClick=${act(() => onCreate(d, '09:00'))}>
      <button type="button" class="pl-daynum" aria-label=${`Open the week of ${fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })}`} onClick=${act(() => onPick(d))}>${dateOf(d).getDate()}</button>
      ${list.slice(0, room).map((p) => html`<button type="button" key=${p.key} data-key=${p.key} data-on=${d} class=${`pl-tag ${p.kind} ${p.done ? 'done' : ''} ${drag?.item === p ? 'held' : ''}`} style=${catVar(p.category)} title=${`${p.title}${p.time ? `, ${fmtTime(p.time, h24)}` : ''}`} onClick=${act(() => onOpen(p))}><b>${p.title}</b>${p.time && html`<span>${fmtTime(p.time, h24)}</span>`}</button>`)}
      ${list.length > room && html`<button type="button" class="pl-tagmore small" onClick=${act(() => onPick(d))}>${list.length - room} more</button>`}</div>`; })}</div>
    ${drag && html`<div class="pl-carry" style=${`${catVar(drag.item.category)};left:${drag.x}px;top:${drag.y}px`}>${drag.item.title}</div>`}</div>`;
}
