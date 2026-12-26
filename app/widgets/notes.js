import { html, Frame, IconBtn, Btn, Empty, SavedText, Icon, Field, PawCheck, useEffect } from '../lib/ui.js';
import { useNotes } from '../lib/store.js';
import { Markdown, plain } from '../lib/markdown.js';

export const TINTS = [{ id: 'none', name: 'Plain' }, { id: 'me', name: 'Lilac' }, { id: 'family', name: 'Peach' }, { id: 'fun', name: 'Butter' }, { id: 'health', name: 'Mint' }, { id: 'work', name: 'Sky' }, { id: 'goals', name: 'Pink' }];
export const tint = (n) => (n?.color && n.color !== 'none' ? `--tint:var(--c-${n.color})` : '');
export const titleOf = (n) => n.title || plain(n.body).split('\n')[0]?.slice(0, 60) || 'Untitled';
export const sortNotes = (list) => [...list].sort((a, b) => (!!b.pinned - !!a.pinned) || ((a.updatedAt ?? '') < (b.updatedAt ?? '') ? 1 : -1));
const open = (id) => { location.hash = `#/notes/${id}`; };

function Sticky({ config, setConfig }) {
  const { notes, add, update } = useNotes();
  const note = notes.find((n) => n.id === config.noteId);
  if (!note) return html`<${Frame} icon="sticky-note" title="Sticky note"><${Empty} size=${44} action=${html`<${Btn} small icon="plus" onClick=${() => setConfig({ noteId: add({ title: 'Sticky note', color: 'fun' }).id })}>Start a note<//>`}>A spot for a quick thought.<//><//>`;
  return html`<div class=${`w-in nt-sticky ${tint(note) ? 'tinted' : ''}`} style=${tint(note)}><header class="w-head"><${Icon} name="sticky-note" /><h3>${titleOf(note)}</h3><div class="w-act"><${IconBtn} icon="arrow-up-right" size=${15} label="Open in Notes" onClick=${() => open(note.id)} /></div></header>
    <${SavedText} multiline class="nt-stickytext" aria-label=${titleOf(note)} placeholder="Write anything" value=${note.body} onSave=${(body) => update(note.id, { body })} /></div>`;
}
const StickySetup = ({ config, setConfig }) => {
  const { notes, update } = useNotes(), note = notes.find((n) => n.id === config.noteId);
  return html`<${Field} label="Show this note"><select class="input" value=${config.noteId ?? ''} onChange=${(e) => setConfig({ noteId: e.target.value || undefined })}><option value="">A new note</option>${sortNotes(notes).map((n) => html`<option value=${n.id}>${titleOf(n)}</option>`)}</select><//>
    ${note && html`<${Field} label="Title"><${SavedText} value=${note.title} onSave=${(title) => update(note.id, { title })} /><//><${TintPicker} value=${note.color} onChange=${(color) => update(note.id, { color })} />`}`;
};
export const TintPicker = ({ value = 'none', onChange }) => html`<div class="row" role="group" aria-label="Color">${TINTS.map((t) => html`<button type="button" key=${t.id} class="nt-dot" title=${t.name} aria-label=${t.name} aria-pressed=${value === t.id} style=${t.id === 'none' ? '' : `background:var(--c-${t.id})`} onClick=${() => onChange(t.id)} />`)}</div>`;

function Recent({ size }) {
  const { notes, add } = useNotes(), list = sortNotes(notes).slice(0, size === 'wide' ? 3 : 7);
  return html`<${Frame} icon="notebook-pen" title="Notes" actions=${html`<${IconBtn} icon="plus" label="New note" onClick=${() => open(add().id)} />`}>
    ${list.length ? html`<div class="nt-recent">${list.map((n) => html`<button type="button" key=${n.id} style=${tint(n)} onClick=${() => open(n.id)}><i /><span class="grow"><b class="ellipsis">${titleOf(n)}</b><span class="small muted ellipsis">${plain(n.body).replace(/\s+/g, ' ').slice(0, 90) || 'Empty note'}</span></span>${n.pinned && html`<${Icon} name="pin" size=${13} />`}</button>`)}</div>` : html`<${Empty} size=${46} action=${html`<${Btn} small icon="plus" onClick=${() => open(add().id)}>New note<//>`}>Ideas, plans, recipes. They all fit here.<//>`}<//>`;
}
export default [
  { id: 'sticky', name: 'Sticky note', about: 'A little note you can type on right here.', icon: 'sticky-note', group: 'Notes', sizes: ['small', 'wide', 'tall', 'large'], many: true, View: Sticky, Setup: StickySetup },
  { id: 'notes', name: 'Recent notes', about: 'Pinned and latest notes, one tap away.', icon: 'notebook-pen', group: 'Notes', sizes: ['tall', 'wide'], View: Recent },
];
