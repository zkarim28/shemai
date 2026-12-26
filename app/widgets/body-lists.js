// Meals, vitamins and self-care: simple things to note or tick each day.
import { html, useState, Frame, Btn, IconBtn, Icon, PawCheck, SavedText, Paw, Empty } from '../lib/ui.js';
import { useDay, useObject, store } from '../lib/store.js';
import { Capsule } from '../art/body.js';
import { ListEditor, ticked } from './body-shared.js';

const MEALS = [{ id: 'breakfast', name: 'Breakfast', icon: 'egg-fried', hint: 'Toast, eggs…' }, { id: 'lunch', name: 'Lunch', icon: 'sandwich', hint: 'What did you have?' }, { id: 'dinner', name: 'Dinner', icon: 'soup', hint: 'Something warm?' }, { id: 'snack', name: 'Snacks', icon: 'cookie', hint: 'Little bites' }];
const TICKS = [{ id: 'veggies', name: 'Veggies' }, { id: 'protein', name: 'Protein' }, { id: 'homeCooked', name: 'Home-cooked' }];
function Meals({ date, size }) {
  const [day, patch] = useDay(date), meals = day.meals ?? {}, wide = size === 'wide';
  const set = (id, v) => patch((d) => { const m = { ...d.meals }; if (v) m[id] = v; else delete m[id]; return { meals: Object.keys(m).length ? m : undefined }; });
  const ticks = html`<div class="bd-ticks" role="group" aria-label="Today had">${TICKS.map((t) => html`<button type="button" key=${t.id} aria-pressed=${!!meals[t.id]} onClick=${() => set(t.id, !meals[t.id])}><${Paw} size=${12} />${t.name}</button>`)}</div>`;
  return html`<${Frame} icon="utensils" title="Meals" actions=${wide && ticks}><div class=${`bd-meals ${size}`}>${MEALS.map((m) => html`<label key=${m.id} class=${meals[m.id]?.trim() ? 'has' : ''}><span class="dot"><${Icon} name=${m.icon} size=${16} /></span><span class="name">${m.name}</span><${SavedText} multiline=${wide} rows="2" class="bd-line" value=${meals[m.id]} placeholder=${m.hint} maxlength="300" onSave=${(v) => set(m.id, v.trim() ? v : '')} /></label>`)}</div>${!wide && ticks}<//>`;
}

/** A daily tick list whose items live in settings[key]. */
function TickList({ date, size, name, icon, field, starter, editor, empty, art }) {
  const [day, patch] = useDay(date), [settings] = useObject('settings'), [editing, setEditing] = useState(false);
  const items = settings[field] ?? starter, on = day[field] ?? {}, done = items.filter((i) => on[i.id]).length;
  const toggle = (id, v) => patch((d) => ({ [field]: ticked(d[field], id, v) }));
  const save = (fn) => store.patchObject('settings', (s) => ({ [field]: fn(s[field] ?? starter) }));
  const modal = editing && html`<${ListEditor} ...${editor} items=${items} save=${save} onClose=${() => setEditing(false)} />`;
  const actions = items.length > 0 && html`<span class="small muted num">${done} of ${items.length}</span><${IconBtn} icon="pencil" label=${`Edit ${name.toLowerCase()}`} onClick=${() => setEditing(true)} />`;
  if (!items.length) return html`<${Frame} icon=${icon} title=${name}>${size === 'small' ? html`<div class="bd-side" style="flex:1;justify-content:center"><span class="soft">${empty}</span><div><${Btn} small icon="plus" onClick=${() => setEditing(true)}>Add one<//></div></div>` : html`<${Empty} action=${html`<${Btn} small icon="plus" onClick=${() => setEditing(true)}>Add one<//>`}>${empty}<//>`}${modal}<//>`;
  if (size === 'small') return html`<${Frame} icon=${icon} title=${name} actions=${actions}><div class="bd-pills">${items.map((i) => html`<button type="button" class="chip" key=${i.id} role="checkbox" aria-checked=${!!on[i.id]} title=${i.name} onClick=${() => toggle(i.id, !on[i.id])}><${Paw} size=${13} /><span class="ellipsis">${i.name}</span></button>`)}</div>${modal}<//>`;
  return html`<${Frame} icon=${icon} title=${name} actions=${actions}><ul class="bd-list">${items.map((i, k) => html`<li key=${i.id} class=${`item ${on[i.id] ? 'done' : ''}`} onClick=${() => toggle(i.id, !on[i.id])}><${PawCheck} done=${on[i.id]} label=${i.name} onToggle=${(v) => toggle(i.id, v)} /><span class="label">${i.name}</span>${art?.(k)}</li>`)}</ul>${done === items.length && html`<p class="small soft bd-foot">All done for the day. Lovely.</p>`}${modal}<//>`;
}
const HUES = ['var(--c-family)', 'var(--c-health)', 'var(--c-goals)', 'var(--c-work)', 'var(--c-fun)', 'var(--c-me)'];
const STARTER = [{ id: 'skincare', name: 'Skincare' }, { id: 'stretch', name: 'A little stretch' }, { id: 'sunlight', name: 'Ten minutes of daylight' }, { id: 'warmdrink', name: 'A warm drink, slowly' }];
export default [
  { id: 'meals', name: 'Meals', about: 'A line about what you ate. No numbers.', icon: 'utensils', group: 'Body', sizes: ['tall', 'wide'], View: (p) => html`<${Meals} key=${p.date} ...${p} />` },
  { id: 'vitamins', name: 'Vitamins', about: 'Tick off what you take each day.', icon: 'pill', group: 'Body', sizes: ['tall', 'small'],
    View: (p) => html`<${TickList} ...${p} name="Vitamins" icon="pill" field="vitamins" starter=${[]} empty="Add anything you take daily and tick it off here." art=${(k) => html`<${Capsule} color=${HUES[k % 6]} />`} editor=${{ title: 'Your vitamins', placeholder: 'Name, for example Vitamin D', ideas: ['Vitamin D', 'Vitamin C', 'Iron', 'Omega-3', 'Magnesium', 'B12'], hint: 'Just a reminder list. Shemai doesn’t give advice on what to take.' }} />` },
  { id: 'selfcare', name: 'Self-care', about: 'Small kind things to do for yourself.', icon: 'bath', group: 'Body', sizes: ['tall'],
    View: (p) => html`<${TickList} ...${p} name="Self-care" icon="bath" field="selfcare" starter=${STARTER} empty="Add a few small things that make you feel looked after." editor=${{ title: 'Your self-care list', placeholder: 'Something kind for yourself', ideas: ['Skincare', 'Long shower', 'Go outside', 'Tea without a screen', 'Early night', 'Call someone'] }} />` },
];
