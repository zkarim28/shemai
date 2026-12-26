import { html, Icon, IconBtn, Btn, Frame, PawCheck, SavedText, Paw, CatFace, CatSleep, Switch, toast } from '../lib/ui.js';
import { useDay, useDays, useCollection, useObject, store } from '../lib/store.js';
import { useToday, lastDays, addDays, fmt, relDay } from '../lib/dates.js';
import { Basic } from '../art/mind.js';
import { PROMPTS, QUOTES, pickFor, another } from './mind-text.js';

// ---------------------------------------------------------------- mood
const MOODS = [[1, 'Stormy'], [2, 'Low'], [3, 'Okay'], [4, 'Good'], [5, 'Glowing']];
const moodName = (m) => MOODS[m - 1]?.[1];
function Mood({ date, size }) {
  const [day, patch] = useDay(date), today = useToday(), [settings] = useObject('settings');
  const week = useDays(lastDays(date, 7)), px = size === 'small' ? 37 : size === 'wide' ? 42 : 36;
  const note = html`<${SavedText} key=${date} value=${day.moodNote} maxlength="280" aria-label="A note about your mood" placeholder=${size === 'tall' ? 'What’s behind it? Optional.' : 'Add a few words'} class="input md-line" onSave=${(t) => patch({ moodNote: t.trim() ? t : undefined })} />`;
  const faces = html`<div class=${`md-faces ${day.mood ? 'picked' : ''}`} role="group" aria-label="Mood">${MOODS.map(([m, name]) => html`<button type="button" key=${m} aria-pressed=${day.mood === m} aria-label=${name} title=${name} onClick=${() => patch({ mood: day.mood === m ? undefined : m })}><${CatFace} mood=${m} size=${px} />${size === 'wide' && html`<span>${name}</span>`}</button>`)}</div>`;
  const past = html`<div class="md-week" role="img" aria-label=${`Last 7 days: ${week.map((d) => `${fmt(d.date, { weekday: 'long' })} ${moodName(d.data.mood)?.toLowerCase() ?? 'not logged'}`).join(', ')}`}>${week.map((d) => html`<div key=${d.date} title=${`${fmt(d.date, { weekday: 'long' })}: ${moodName(d.data.mood) ?? 'not logged'}`}>${d.data.mood ? html`<${CatFace} mood=${d.data.mood} size=${24} />` : html`<i />`}<span>${fmt(d.date, { weekday: 'narrow' })}</span></div>`)}</div>`;
  const word = day.mood ? moodName(day.mood) : date === today ? 'How are you feeling?' : 'How did it feel?';
  if (size === 'tall') return html`<${Frame} icon="smile" title="Mood"><div class="md-mood-tall"><div class="md-hero" key=${day.mood}>${day.mood ? html`<${CatFace} mood=${day.mood} size=${84} collar=${settings.collar} />` : html`<${CatSleep} size=${116} />`}</div><p class="md-word">${word}</p>${faces}${note}${past}</div><//>`;
  if (size === 'wide') return html`<${Frame} icon="smile" title="Mood"><div class="md-mood-wide">${faces}<div class="md-side">${past}${note}</div></div><//>`;
  return html`<${Frame} icon="smile" title="Mood"><div class="md-stack">${faces}<p class="md-word sm">${word}</p>${note}</div><//>`;
}

// ---------------------------------------------------------------- energy
const ENERGY = ['Sleepy', 'Slow', 'Steady', 'Bright', 'Zoomies'];
function Energy({ date }) {
  const [day, patch] = useDay(date), e = day.energy ?? 0;
  return html`<${Frame} icon="sun" title="Energy"><div class="md-energy"><div class="md-sun" role="group" aria-label="Energy, 1 to 5">${ENERGY.map((name, i) => html`<button type="button" key=${name} class=${i < e ? 'on' : ''} style=${`--a:${(i - 2) * 38}deg`} aria-pressed=${e === i + 1} aria-label=${`${i + 1}, ${name}`} title=${name} onClick=${() => patch({ energy: e === i + 1 ? undefined : i + 1 })}><i /></button>`)}
    <div class="md-suncat"><${CatFace} size=${50} mood=${e === 1 ? 'sleep' : e === 0 ? 3 : e} /></div></div>
    <div class="md-energy-text">${e ? html`<b class="num">${ENERGY[e - 1]}</b><span class="small muted">${e} of 5</span>` : html`<span class="small soft">How sunny are you? Pick a ray.</span>`}</div></div><//>`;
}

// ---------------------------------------------------------------- journal
function Journal({ date, size, config, setConfig }) {
  const [day, patch] = useDay(date), show = config.prompts !== false;
  const i = config.prompt?.date === date ? config.prompt.i % PROMPTS.length : pickFor(date, PROMPTS.length);
  const words = (day.journal ?? '').trim().split(/\s+/).filter(Boolean).length;
  return html`<${Frame} icon="notebook-pen" title="Journal" actions=${html`${words > 0 && html`<span class="small muted md-count">${words.toLocaleString()} word${words > 1 ? 's' : ''}</span>`}${show && html`<${IconBtn} icon="dice-5" label="Shuffle the question" onClick=${() => setConfig({ prompt: { date, i: another(i, PROMPTS.length) } })} />`}`}>
    ${show && html`<p class=${`md-prompt ${size}`} key=${i}>${PROMPTS[i]}</p>`}
    <${SavedText} key=${date} multiline class="input md-page" aria-label=${`Journal for ${relDay(date)}`} placeholder=${show ? 'Answer it, or write about anything else.' : 'This page is yours.'} value=${day.journal} onSave=${(t) => patch({ journal: t.trim() ? t : undefined })} /><//>`;
}
const JournalSetup = ({ config, setConfig }) => html`<div class="row between"><div><b>Show a question to start from</b><div class="small muted">A new one each day. You can shuffle or ignore it.</div></div><${Switch} label="Show a question" on=${config.prompts !== false} onChange=${(prompts) => setConfig({ prompts })} /></div>`;

// ---------------------------------------------------------------- gratitude
const THANKS = ['Something small', 'Someone nice', 'Something about today'];
function Gratitude({ date, size }) {
  const [day, patch] = useDay(date), list = day.gratitude ?? [];
  const save = (i, t) => patch((d) => { const g = [0, 1, 2].map((k) => (k === i ? (t.trim() ? t : '') : d.gratitude?.[k] ?? '')); return { gratitude: g.some(Boolean) ? g : undefined }; });
  return html`<${Frame} icon="hand-heart" title="Glad about"><div class=${`md-thanks ${size}`}>${[0, 1, 2].map((i) => html`<label key=${`${date}${i}`} class=${list[i] ? 'on' : ''}><${Paw} size=${16} />
    <${SavedText} value=${list[i]} multiline=${size === 'tall'} rows=${size === 'tall' ? 3 : undefined} maxlength="240" class="input md-line" aria-label=${`Glad about, line ${i + 1}`} placeholder=${THANKS[i]} onSave=${(t) => save(i, t)} /></label>`)}</div><//>`;
}

// ---------------------------------------------------------------- quote
function Quote({ date, size, config, setConfig }) {
  const i = config.pick?.date === date ? config.pick.i % QUOTES.length : pickFor(date, QUOTES.length, 9);
  const [settings] = useObject('settings');
  return html`<${Frame} icon="cat" title="Cat wisdom" actions=${html`<${IconBtn} icon="dice-5" label="Another one" onClick=${() => setConfig({ pick: { date, i: another(i, QUOTES.length) } })} />`}>
    <div class=${`md-quote ${size}`}>${size === 'wide' && html`<${CatFace} size=${74} mood="wink" collar=${settings.collar} />`}<blockquote key=${i}>${QUOTES[i]}</blockquote></div><//>`;
}

// ---------------------------------------------------------------- rough day
const BASICS = [['water', 'Water'], ['food', 'Food'], ['rest', 'Rest']];
function RoughDay({ date, size }) {
  const [day, patch] = useDay(date), { items } = useCollection('tasks');
  const left = items.filter((t) => t.date === date && !t.done), next = addDays(date, 1), basics = day.basics ?? {};
  const move = () => {
    const ids = left.map((t) => t.id);
    ids.forEach((id) => store.update('tasks', id, { date: next }));
    toast(`${ids.length} to-do${ids.length > 1 ? 's' : ''} moved to ${relDay(next)}`, { undo: () => ids.forEach((id) => store.update('tasks', id, { date })) });
  };
  if (!day.gentle) return html`<${Frame} icon="umbrella" title="Rough day?"><div class=${`md-rough ${size}`}><${CatSleep} size=${size === 'wide' ? 124 : 74} /><div><p class="soft">${size === 'wide' ? 'It happens. Switch to a gentle day and only the basics will count.' : 'Only the basics have to count.'}</p><${Btn} small onClick=${() => patch({ gentle: true })}>Make it gentle<//></div></div><//>`;
  const enough = BASICS.every(([id]) => basics[id]);
  return html`<${Frame} icon="umbrella" title="Gentle day" actions=${html`<${IconBtn} icon="undo-2" label="Back to a normal day" onClick=${() => patch({ gentle: undefined })} />`}><div class=${`md-gentle ${size}`}>
    <div class="md-basics">${BASICS.map(([id, name]) => html`<button type="button" key=${id} role="checkbox" aria-checked=${!!basics[id]} aria-label=${name} onClick=${() => patch((d) => ({ basics: { ...d.basics, [id]: !d.basics?.[id] } }))}><${Basic} kind=${id} size=${size === 'wide' ? 34 : 28} /><span>${name}</span>${basics[id] && html`<b><${Paw} size=${11} /></b>`}</button>`)}</div>
    <div class="md-gentle-foot">${size === 'wide' && html`<p class="soft">${enough ? 'That is a whole day’s work. Well done.' : 'These three are plenty for today.'}</p>`}${left.length ? html`<${Btn} small icon="arrow-right" onClick=${move}>Move ${left.length} to-do${left.length > 1 ? 's' : ''} to ${relDay(next)}<//>` : size !== 'wide' && html`<p class="small soft">${enough ? 'That is plenty. Rest now.' : 'These three are plenty.'}</p>`}</div></div><//>`;
}

export default [
  { id: 'mood', name: 'Mood', about: 'Pick the cat that matches how you feel.', icon: 'smile', group: 'Mind', sizes: ['small', 'wide', 'tall'], View: Mood },
  { id: 'energy', name: 'Energy', about: 'How much sun you have in you today.', icon: 'sun', group: 'Mind', sizes: ['small'], View: Energy },
  { id: 'journal', name: 'Journal', about: 'One page a day, with a question if you want one.', icon: 'notebook-pen', group: 'Mind', sizes: ['large', 'tall', 'wide'], View: Journal, Setup: JournalSetup },
  { id: 'gratitude', name: 'Glad about', about: 'Three small good things.', icon: 'hand-heart', group: 'Mind', sizes: ['wide', 'tall'], View: Gratitude },
  { id: 'quote', name: 'Cat wisdom', about: 'A line of advice from someone who naps a lot.', icon: 'cat', group: 'Mind', sizes: ['small', 'wide'], View: Quote },
  { id: 'roughday', name: 'Rough day?', about: 'Turns a hard day into a gentle one.', icon: 'umbrella', group: 'Mind', sizes: ['small', 'wide'], View: RoughDay },
];
