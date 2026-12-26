import { html, useState, useEffect, useRef, useLayoutEffect, useErrorBoundary, Icon, Btn, IconBtn, Modal, Empty, Seg, toast } from '../lib/ui.js';
import { useObject, useCollection, useAllDays, uid } from '../lib/store.js';
import { useToday, useNow, weekOf, addDays, fmt, dateOf, relDay } from '../lib/dates.js';
import { wasActive, planFor } from '../lib/derive.js';
import { WIDGETS, widgetById, GROUPS, SIZES, PRESETS } from '../widgets/registry.js';
import { QuickAdd } from '../widgets/planner.js';

const withIds = (list) => list.filter((w) => widgetById.has(w.id)).map((w) => { const d = widgetById.get(w.id); return { uid: uid(), config: {}, ...w, size: d.sizes.includes(w.size) ? w.size : d.sizes[0] }; });
export const presetLayout = (id) => withIds((PRESETS.find((p) => p.id === id) ?? PRESETS[0]).widgets);

function WidgetGuard({ children, name }) {
  const [error, reset] = useErrorBoundary((e) => console.error(name, e));
  return error ? html`<div class="w-in"><${Empty} action=${html`<${Btn} small onClick=${reset}>Try again<//>`}>${name} ran into a problem.<//></div>` : children;
}

export function Dashboard() {
  const today = useToday(), now = useNow(60000);
  const [settings] = useObject('settings'), [layout, patchLayout] = useObject('layout');
  const [picked, setPicked] = useState(null), date = picked ?? today;
  const [editing, setEditing] = useState(false), [adding, setAdding] = useState(false), [setup, setSetup] = useState(null);
  const board = useRef(), [cols, setCols] = useState(4);
  const widgets = (layout.widgets ?? []).filter((w) => widgetById.has(w.id));
  useAllDays(); useCollection('events'); useCollection('tasks');
  useEffect(() => { if (!layout.widgets) patchLayout({ widgets: presetLayout(layout.preset) }); }, []);
  useLayoutEffect(() => { const o = new ResizeObserver(([e]) => { const w = e.contentRect.width; setCols(w >= 1020 ? 4 : w >= 740 ? 3 : w >= 480 ? 2 : 1); }); o.observe(board.current); return () => o.disconnect(); }, []);

  // Unknown widgets (from a newer version) stay in the file even though they aren't shown.
  const setWidgets = (fn) => patchLayout((l) => ({ widgets: fn(l.widgets ?? []) }));
  const change = (id, p) => setWidgets((ws) => ws.map((w) => (w.uid === id ? { ...w, ...p } : w)));
  const move = (id, over) => setWidgets((ws) => { const a = ws.findIndex((w) => w.uid === id), b = ws.findIndex((w) => w.uid === over); if (a < 0 || b < 0 || a === b) return ws; const n = [...ws]; n.splice(b, 0, n.splice(a, 1)[0]); return n; });
  const nudge = (id, by) => { const i = widgets.findIndex((w) => w.uid === id), t = widgets[i + by]; if (t) move(id, t.uid); };
  const remove = (w) => { const before = layout.widgets; setWidgets((ws) => ws.filter((x) => x.uid !== w.uid)); toast(`${widgetById.get(w.id).name} removed. Its history is kept.`, { undo: () => patchLayout({ widgets: before }) }); };

  const [drag, setDrag] = useState(null), last = useRef(0);
  const down = (e, id) => { if (e.button || e.target.closest('button')) return; e.currentTarget.setPointerCapture(e.pointerId); setDrag(id); };
  const over = (e) => {
    if (!drag || performance.now() - last.current < 140) return;
    const el = document.elementsFromPoint(e.clientX, e.clientY).map((x) => x.closest?.('.widget')).find((x) => x && x.dataset.uid !== drag);
    if (el && board.current.contains(el)) { last.current = performance.now(); move(drag, el.dataset.uid); }
  };

  const hour = now.getHours(), hello = hour < 5 ? 'Still up' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const week = weekOf(date, settings.weekStart ?? 1), left = planFor(date).filter((p) => !p.done).length;
  const setupDef = setup && widgetById.get(setup.id), live = setup && widgets.find((w) => w.uid === setup.uid);
  return html`
    <div class="page-head"><div><h1>${date === today ? `${hello}${settings.name ? `, ${settings.name}` : ''}` : fmt(date, { weekday: 'long', month: 'long', day: 'numeric' })}</h1>
      <p>${date === today ? `${fmt(today, { weekday: 'long', month: 'long', day: 'numeric' })}. ${left ? `${left} thing${left > 1 ? 's' : ''} left on your plan.` : 'Nothing left on your plan.'}` : html`You’re looking at ${relDay(date)}. <a href="#/today" onClick=${(e) => { e.preventDefault(); setPicked(null); }}>Back to today</a>`}</p></div>
      <div class="row"><${IconBtn} icon="chevron-left" label="Previous week" onClick=${() => setPicked(addDays(date, -7))} />
        <div class="days" role="group" aria-label="Choose a day">${week.map((d) => html`<button type="button" key=${d} aria-pressed=${d === date} aria-label=${fmt(d, { weekday: 'long', month: 'long', day: 'numeric' })} onClick=${() => setPicked(d === today ? null : d)}><span>${d === today ? 'Today' : fmt(d, { weekday: 'short' })}</span><b>${dateOf(d).getDate()}</b><i class=${wasActive(d) ? 'on' : ''} /></button>`)}</div>
        <${IconBtn} icon="chevron-right" label="Next week" onClick=${() => setPicked(addDays(date, 7))} /></div></div>
    <div class="dash-bar"><${QuickAdd} date=${date} /><div class="row">
      ${editing ? html`<${Btn} icon="plus" onClick=${() => setAdding(true)}>Add widgets<//><${Btn} kind="primary" icon="check" onClick=${() => setEditing(false)}>Done<//>` : html`<${Btn} icon="layout-grid" onClick=${() => setEditing(true)}>Customize<//>`}</div></div>
    <div ref=${board} class=${`board ${editing ? 'editing' : ''}`} style=${`--cols:${cols}`}>
      ${widgets.map((w) => { const def = widgetById.get(w.id); return html`<section class=${`widget ${drag === w.uid ? 'dragging' : ''}`} key=${w.uid} data-uid=${w.uid} data-size=${w.size} aria-label=${def.name}>
        <${WidgetGuard} name=${def.name}><${def.View} date=${date} size=${w.size} config=${w.config ?? {}} setConfig=${(p) => setWidgets((ws) => ws.map((x) => (x.uid === w.uid ? { ...x, config: { ...x.config, ...p } } : x)))} /><//>
        ${editing && html`<div class="w-edit" onPointerDown=${(e) => down(e, w.uid)} onPointerMove=${over} onPointerUp=${() => setDrag(null)} onPointerCancel=${() => setDrag(null)}>
          <div class="row"><div class="tools"><button type="button" aria-label=${`Move ${def.name} earlier`} title="Move earlier" onClick=${() => nudge(w.uid, -1)}><${Icon} name="arrow-left" size=${14} /></button><span class="w-name">${def.name}</span><button type="button" aria-label=${`Move ${def.name} later`} title="Move later" onClick=${() => nudge(w.uid, 1)}><${Icon} name="arrow-right" size=${14} /></button></div>
            <div class="tools">${def.Setup && html`<button type="button" aria-label=${`${def.name} options`} title="Options" onClick=${() => setSetup(w)}><${Icon} name="settings-2" size=${14} /></button>`}<button type="button" aria-label=${`Remove ${def.name}`} title="Remove" onClick=${() => remove(w)}><${Icon} name="x" size=${14} /></button></div></div>
          ${def.sizes.length > 1 && html`<div class="row"><div class="tools" role="group" aria-label=${`${def.name} size`}>${SIZES.filter((s) => def.sizes.includes(s.id)).map((s) => html`<button type="button" aria-pressed=${s.id === w.size} title=${s.id} aria-label=${s.id} onClick=${() => change(w.uid, { size: s.id })}>${s.name}</button>`)}</div></div>`}</div>`}
      </section>`; })}
    </div>
    ${!widgets.length && html`<div class="card" style="min-height:260px;display:grid"><${Empty} cat="sit" action=${html`<${Btn} kind="primary" icon="plus" onClick=${() => { setEditing(true); setAdding(true); }}>Add widgets<//>`}>Your dashboard is empty. Pick the pieces you want to see each day.<//></div>`}
    ${adding && html`<${Gallery} onClose=${() => setAdding(false)} have=${widgets} onAdd=${(def) => { setWidgets((ws) => [...ws, ...withIds([{ id: def.id, size: def.sizes[0] }])]); toast(`${def.name} added`); }} onPreset=${(id) => { const before = layout.widgets; patchLayout({ widgets: presetLayout(id) }); setAdding(false); toast('Layout changed', { undo: () => patchLayout({ widgets: before }) }); }} />`}
    ${live && html`<${Modal} title=${`${setupDef.name} options`} onClose=${() => setSetup(null)} foot=${html`<${Btn} kind="primary" onClick=${() => setSetup(null)}>Done<//>`}><${setupDef.Setup} config=${live.config ?? {}} setConfig=${(p) => change(live.uid, { config: { ...live.config, ...p } })} /><//>`}`;
}

function Gallery({ onClose, onAdd, onPreset, have }) {
  const [tab, setTab] = useState('widgets'), count = (id) => have.filter((w) => w.id === id).length;
  return html`<${Modal} wide title="Add widgets" onClose=${onClose}>
    <div><${Seg} label="Show" value=${tab} onChange=${setTab} options=${[{ id: 'widgets', name: 'Widgets' }, { id: 'presets', name: 'Ready-made layouts' }]} /></div>
    ${tab === 'presets' ? html`<p class="soft">Choosing one replaces your current layout. Nothing you’ve logged is lost.</p><div class="gallery">${PRESETS.map((p) => html`<button type="button" onClick=${() => onPreset(p.id)}><${Icon} name="layout-dashboard" size=${20} /><span><b>${p.name}</b><span class="small soft">${p.text}</span></span></button>`)}</div>`
      : GROUPS.map((g) => { const list = WIDGETS.filter((w) => w.group === g && (w.many || !count(w.id))); return list.length > 0 && html`<h3>${g}</h3><div class="gallery">${list.map((w) => html`<button type="button" key=${w.id} onClick=${() => onAdd(w)}><${Icon} name=${w.icon} size=${20} /><span><b>${w.name}</b><span class="small soft">${w.about}</span></span></button>`)}</div>`; })}<//>`;
}
