import { html, useState, useRef, Btn, Seg, Field, SavedText, Stepper, Modal, CatFace, CatSit, Icon, toast, onEnter } from '../lib/ui.js';
import { useObject, useStatus, store } from '../lib/store.js';
import { goalOf } from '../lib/derive.js';
import { todayKey } from '../lib/dates.js';
import { PRESETS } from '../widgets/registry.js';
import { presetLayout } from './today.js';
import { macWantsCalm } from '../lib/bounce.js';
import { isApp, UpdateSettings, exportFile, requestChange } from '../lib/desktop.js';

export const THEMES = [{ id: 'dusk', name: 'Dusk' }, { id: 'midnight', name: 'Midnight' }, { id: 'forest', name: 'Forest' }, { id: 'sakura', name: 'Sakura' }, { id: 'milk', name: 'Warm milk' }, { id: 'sky', name: 'Sky' }];
const COLLARS = [{ id: 'none', name: 'Nothing' }, { id: 'bow', name: 'Bow' }, { id: 'flower', name: 'Flower' }, { id: 'leaf', name: 'Leaf' }, { id: 'crown', name: 'Crown' }];
const ThemePicker = () => { const [s, patch] = useObject('settings'); return html`<div class="swatches">${THEMES.map((t) => html`<button type="button" class="swatch" aria-pressed=${(s.theme ?? 'dusk') === t.id} onClick=${() => patch({ theme: t.id })}><div data-theme=${t.id}><${CatFace} size=${36} collar=${s.collar} /></div>${t.name}</button>`)}</div>`; };
const CollarPicker = () => { const [s, patch] = useObject('settings'); return html`<div class="swatches">${COLLARS.map((c) => html`<button type="button" class="swatch" aria-pressed=${(s.collar ?? 'none') === c.id} onClick=${() => patch({ collar: c.id })}><div><${CatFace} size=${46} collar=${c.id} /></div>${c.name}</button>`)}</div>`; };
const Row = ({ label, hint, children }) => html`<div class="item" style="min-height:54px"><div class="grow"><b>${label}</b>${hint && html`<div class="small muted">${hint}</div>`}</div>${children}</div>`;

export function SettingsPage() {
  const [s, patch] = useObject('settings'), status = useStatus(), picker = useRef(), [pending, setPending] = useState(null);
  const goal = (key, step, unit, min, max) => html`<${Stepper} label=${unit} value=${goalOf(key, s)} step=${step} min=${min} max=${max} onChange=${(v) => patch({ [key]: v })}><span class="num" style="min-width:92px;text-align:center">${goalOf(key, s).toLocaleString()} ${unit}</span><//>`;
  const save = async () => {
    try {
      if (isApp) return await exportFile();
      const blob = new Blob([JSON.stringify(await store.exportAll(), null, 2)], { type: 'application/json' });
      const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `Shemai ${todayKey()}.json` });
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    } catch (e) { toast(e.message); }
  };
  const read = async (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const b = JSON.parse(await f.text()); if (b.app !== 'shemai') throw 0; setPending(b); } catch { toast('That file isn’t a Shemai export.'); }
  };
  return html`<div class="page-head"><div><h1>Settings</h1><p>Make Shemai yours.</p></div></div>
  <div class="col" style="gap:16px;max-width:860px">
    <section class="card col"><h2>You</h2><${Field} label="What should Shemai call you?"><${SavedText} value=${s.name} placeholder="Your name" maxlength="40" onSave=${(name) => patch({ name: name.trim() })} /><//></section>
    <section class="card col"><h2>Look</h2><${ThemePicker} /><h3>Shemai wears</h3><${CollarPicker} />
      <${Row} label="Cards"><${Seg} label="Cards" value=${s.cards ?? 'glass'} onChange=${(cards) => patch({ cards })} options=${[{ id: 'glass', name: 'Glass' }, { id: 'solid', name: 'Solid' }, { id: 'outline', name: 'Outline' }]} /><//>
      <${Row} label="Corners"><${Seg} label="Corners" value=${s.corners ?? 'round'} onChange=${(corners) => patch({ corners })} options=${[{ id: 'round', name: 'Round' }, { id: 'soft', name: 'Subtle' }]} /><//>
      <${Row} label="Text size"><${Seg} label="Text size" value=${s.text ?? 'normal'} onChange=${(text) => patch({ text })} options=${[{ id: 'normal', name: 'Normal' }, { id: 'large', name: 'Large' }]} /><//>
      <${Row} label="Animation" hint=${!s.motion && macWantsCalm() ? 'Your Mac has Reduce Motion on, so Shemai keeps still. Choose Bouncy to change that here only.' : 'Shemai blinks, buttons squish and tiles bounce.'}><${Seg} label="Animation" value=${s.motion ?? 'mac'} onChange=${(v) => patch({ motion: v === 'mac' ? null : v })} options=${[{ id: 'mac', name: 'Match Mac' }, { id: 'lively', name: 'Bouncy' }, { id: 'calm', name: 'Off' }]} /><//></section>
    <section class="card col" style="gap:0"><h2 style="margin-bottom:8px">Daily goals</h2>
      <${Row} label="Water" hint="One glass is 250 ml.">${goal('waterGoal', 1, 'glasses', 1, 20)}<//><${Row} label="Sleep">${goal('sleepGoal', 0.5, 'hours', 4, 12)}<//><${Row} label="Steps">${goal('stepGoal', 500, 'steps', 500, 50000)}<//><${Row} label="Reading">${goal('readGoal', 5, 'pages', 5, 500)}<//><${Row} label="Focus">${goal('focusGoal', 25, 'minutes', 25, 600)}<//></section>
    <section class="card col" style="gap:0"><h2 style="margin-bottom:8px">Dates and times</h2>
      <${Row} label="Week starts on"><${Seg} label="Week starts on" value=${s.weekStart ?? 1} onChange=${(weekStart) => patch({ weekStart })} options=${[{ id: 1, name: 'Monday' }, { id: 0, name: 'Sunday' }]} /><//>
      <${Row} label="Clock"><${Seg} label="Clock" value=${s.h24 ? '24' : '12'} onChange=${(v) => patch({ h24: v === '24' })} options=${[{ id: '12', name: '4 pm' }, { id: '24', name: '16:00' }]} /><//></section>
    <section class="card col"><h2>Your data</h2><p class="soft">Everything is saved as readable files in <b>${status.folder}</b>. Nothing is sent anywhere. Shemai keeps a copy from each of the last 14 days you used her.</p>
      <div class="row wrap"><${Btn} icon="folder-open" onClick=${() => store.revealFolder().catch((e) => toast(e.message))}>Open the folder<//><${Btn} icon="download" onClick=${save}>Export everything<//><${Btn} icon="upload" onClick=${() => picker.current.click()}>Import<//><input ref=${picker} type="file" accept="application/json,.json" hidden onChange=${read} /></div></section>
    ${isApp && html`<${UpdateSettings} />`}
    <section class="card col"><h2>Want something changed?</h2><p class="soft">Say what you’d like added or fixed. This opens a form on GitHub, where anyone can read it.</p><div><${Btn} icon="message-circle" onClick=${requestChange}>Request a change<//></div></section>
    <p class="small muted">Shemai ${status.version}. Icons by Lucide. Fonts are Fredoka and Figtree.</p>
  </div>
  ${pending && html`<${Modal} title="Replace everything?" onClose=${() => setPending(null)} foot=${html`<${Btn} onClick=${() => setPending(null)}>Cancel<//><${Btn} kind="primary" onClick=${() => store.importAll(pending).catch((e) => { setPending(null); toast(e.message); })}>Replace with import<//>`}><p>This export has ${Object.keys(pending.days ?? {}).length} days and ${pending.notes?.length ?? 0} notes. It will replace what’s in Shemai now. A full copy of what you have goes to the Backups folder first.</p><//>`}`;
}

export function Welcome() {
  const [step, setStep] = useState(0), [name, setName] = useState(''), [preset, setPreset] = useState('balanced'), [s, patch] = useObject('settings'), [, patchLayout] = useObject('layout');
  const finish = () => { patchLayout({ widgets: presetLayout(preset) }); patch({ name: name.trim(), onboarded: true }); location.hash = '#/today'; };
  return html`<div style="min-height:100vh;display:grid;place-items:center;padding:24px"><div class="card col" style="width:min(600px,100%);padding:34px;gap:20px;align-items:center;text-align:center">
    <${CatSit} size=${150} mood=${step === 2 ? 5 : 4} collar=${s.collar} />
    ${step === 0 ? html`<div><h1>Hi, I’m Shemai</h1><p class="soft" style="margin-top:8px">I’ll keep your days, habits and notes tidy. Everything stays on this computer.</p></div><input class="input" style="max-width:300px;text-align:center" autofocus aria-label="Your name" placeholder="What’s your name?" maxlength="40" value=${name} onInput=${(e) => setName(e.target.value)} onKeyDown=${onEnter(() => setStep(1))} /><${Btn} kind="primary" onClick=${() => setStep(1)}>Continue<//>`
    : step === 1 ? html`<div><h1>Pick a mood</h1><p class="soft" style="margin-top:8px">You can change this any time.</p></div><div style="width:100%"><${ThemePicker} /></div><div style="width:100%"><${CollarPicker} /></div><div class="row"><${Btn} onClick=${() => setStep(0)}>Back<//><${Btn} kind="primary" onClick=${() => setStep(2)}>Continue<//></div>`
    : html`<div><h1>Choose a starting point</h1><p class="soft" style="margin-top:8px">Then add, remove and rearrange widgets however you like.</p></div><div class="gallery" style="width:100%">${PRESETS.map((p) => html`<button type="button" aria-pressed=${preset === p.id} style=${preset === p.id ? 'border-color:var(--accent);background:var(--accent-soft)' : ''} onClick=${() => setPreset(p.id)}><${Icon} name=${preset === p.id ? 'circle-check' : 'circle'} size=${20} /><span><b>${p.name}</b><span class="small soft">${p.text}</span></span></button>`)}</div><div class="row"><${Btn} onClick=${() => setStep(1)}>Back<//><${Btn} kind="primary" onClick=${finish}>Open my organizer<//></div>`}
  </div></div>`;
}
