import { html, useState, Frame, Btn, IconBtn, onEnter } from '../lib/ui.js';
import { useDay, useObject } from '../lib/store.js';
import { goalOf } from '../lib/derive.js';
import { PawTrail } from '../art/body.js';

function Steps({ date, size }) {
  const [day, patch] = useDay(date), [settings] = useObject('settings'), [text, setText] = useState(null);
  const n = day.steps ?? 0, goal = goalOf('stepGoal', settings), wide = size === 'wide';
  const set = (v) => patch({ steps: Math.max(0, Math.min(200000, Math.round(v))) || undefined });
  const add = (k) => patch((d) => ({ steps: Math.min(200000, (d.steps ?? 0) + k) }));
  const save = () => { if (text === null) return; const v = Number(text.replace(/[^\d]/g, '')); if (text.trim() !== '' && Number.isFinite(v)) set(v); setText(null); };
  return html`<${Frame} icon="footprints" title="Steps" class="bd-steps" actions=${text === null && html`<${IconBtn} icon="pencil" label="Type your steps" onClick=${() => setText(n ? String(n) : '')} />`}>
    <div class="bd-steptop">${text !== null ? html`<div class="row grow"><input class="input num" inputmode="numeric" aria-label="Steps for the day" placeholder="How many?" maxlength="9" value=${text} ref=${(el) => { if (el && !el.dataset.on) { el.dataset.on = 1; el.focus(); el.select(); } }} onInput=${(e) => setText(e.target.value)} onKeyDown=${(e) => { onEnter(save)(e); if (e.key === 'Escape') setText(null); }} onBlur=${save} /><${Btn} small kind="primary" onMouseDown=${(e) => e.preventDefault()} onClick=${save}>Save<//></div>`
      : html`<div class="bd-count"><span class="big">${n.toLocaleString()}</span><span class="soft">of ${goal.toLocaleString()}</span></div>`}
      ${wide && html`<div class="row"><${Btn} small aria-label="Add 500 steps" onClick=${() => add(500)}>+500<//><${Btn} small aria-label="Add 1,000 steps" onClick=${() => add(1000)}>+1,000<//></div>`}</div>
    <div class="bd-trailbox"><${PawTrail} value=${n / goal} count=${wide ? 20 : 10} width=${wide ? 500 : 230} height=${wide ? 48 : 38} /></div>
    ${!wide && html`<div class="row bd-btns"><${Btn} small aria-label="Add 500 steps" onClick=${() => add(500)}>+500<//><${Btn} small aria-label="Add 1,000 steps" onClick=${() => add(1000)}>+1,000<//></div>`}<//>`;
}
export default { id: 'steps', name: 'Steps', about: 'A trail of paw prints toward your step goal.', icon: 'footprints', group: 'Body', sizes: ['small', 'wide'], View: (p) => html`<${Steps} key=${p.date} ...${p} />` };
