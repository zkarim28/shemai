import { html, useState, useRef, Frame, Btn, IconBtn } from '../lib/ui.js';
import { useDay, useDays, useObject } from '../lib/store.js';
import { lastDays, fmt } from '../lib/dates.js';
import { goalOf } from '../lib/derive.js';
import { Fishbowl } from '../art/body.js';
import { plural } from './body-shared.js';

const words = (n, goal) => (n === 0 ? 'Your fish is napping' : n < goal * 0.45 ? 'A good start' : n < goal ? 'Happy swimming' : 'Full bowl, happy fish');

/** The last seven days as little tanks. */
const Tanks = ({ date, goal }) => html`<div class="bd-tanks">${useDays(lastDays(date, 7)).map(({ date: d, data }) => { const name = `${fmt(d, { weekday: 'long' })}: ${data.water ? plural(data.water, 'glass', 'glasses') : 'nothing logged'}`; return html`<div key=${d} role="img" aria-label=${name} title=${name} class=${d === date ? 'now' : ''}><i><b style=${`height:${Math.min(1, (data.water ?? 0) / goal) * 100}%`} /></i>${fmt(d, { weekday: 'narrow' })}</div>`; })}</div>`;

function Water({ date, size }) {
  const [day, patch] = useDay(date), [settings] = useObject('settings'), [drop, setDrop] = useState(0), added = useRef([]);
  const n = day.water ?? 0, goal = goalOf('waterGoal', settings), litres = `${(n * goalOf('glassMl', settings) / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })} L`;
  const add = (k) => { added.current.push(k); setDrop((d) => d + 1); patch((d) => ({ water: (d.water ?? 0) + k })); };
  const undo = () => { const k = added.current.pop() ?? 1; patch((d) => ({ water: Math.max(0, (d.water ?? 0) - k) || undefined })); };
  const back = html`<${IconBtn} icon="undo-2" label="Take back the last one" disabled=${!n} onClick=${undo} />`;
  const bowl = html`<button type="button" class="bd-bowlbtn" aria-label=${`Add a glass of water. ${n} of ${plural(goal, 'glass', 'glasses')} so far`} title="Tap to add a glass" onClick=${() => add(1)}><${Fishbowl} level=${Math.min(1, n / goal)} drop=${drop} full=${n >= goal} /></button>`;
  const count = html`<div class="bd-count"><span class="big">${n}</span><span class="soft">of ${plural(goal, 'glass', 'glasses')}</span></div>`;
  if (size === 'small') return html`<${Frame} icon="droplet" title="Water" class="bd-water small" actions=${back}>
    <div class="bd-split">${bowl}<div class="bd-side">${count}<span class="small muted">${litres}</span><div class="row" style="gap:6px"><${IconBtn} solid icon="glass-water" label="Add a glass" onClick=${() => add(1)} /><${IconBtn} solid icon="milk" label="Add a bottle, 2 glasses" onClick=${() => add(2)} /></div></div></div><//>`;
  const buttons = html`<div class="row bd-btns"><${Btn} small icon="plus" onClick=${() => add(1)}>Glass<//><${Btn} small icon="plus" title="Two glasses" aria-label="Add a bottle, 2 glasses" onClick=${() => add(2)}>Bottle<//></div>`;
  if (size === 'wide') return html`<${Frame} icon="droplet" title="Water" class="bd-water wide" actions=${back}><div class="bd-split">${bowl}<div class="bd-side">${count}<span class="small soft">${words(n, goal)}. ${litres} so far.</span>${buttons}</div><${Tanks} date=${date} goal=${goal} /></div><//>`;
  return html`<${Frame} icon="droplet" title="Water" class="bd-water tall" actions=${back}>${bowl}<div class="row between" style="align-items:flex-end">${count}<span class="num soft">${litres}</span></div><span class="small muted">${words(n, goal)}</span>${buttons}<//>`;
}
export default { id: 'water', name: 'Water', about: 'Fill the fishbowl, one glass at a time.', icon: 'droplet', group: 'Body', sizes: ['tall', 'small', 'wide'], View: (p) => html`<${Water} key=${p.date} ...${p} />` };
