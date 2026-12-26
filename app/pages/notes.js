import { html, useState, useEffect, useRef, Btn, IconBtn, Icon, Empty, Seg, SavedText, PawCheck, toast } from '../lib/ui.js';
import { useNotes, store, noteActions } from '../lib/store.js';
import { Markdown, plain } from '../lib/markdown.js';
import { TintPicker, tint, titleOf, sortNotes } from '../widgets/notes.js';
import { fmt, keyOf, relDay } from '../lib/dates.js';

const STARTERS = [
  { name: 'Blank', icon: 'file-plus', title: '', body: '' },
  { name: 'Checklist', icon: 'list-checks', title: 'Checklist', body: '- [ ] First thing\n- [ ] Second thing\n' },
  { name: 'Weekly plan', icon: 'calendar-days', title: 'Weekly plan', body: '## This week matters because\n\n\n## Three things to finish\n- [ ] \n- [ ] \n- [ ] \n\n## Something to look forward to\n' },
  { name: 'Recipe', icon: 'utensils', title: 'Recipe', body: '## You need\n- [ ] \n\n## How to make it\n1. \n\n## Next time\n' },
  { name: 'Meeting', icon: 'users', title: 'Meeting notes', body: '## Who and why\n\n\n## Notes\n\n\n## Next steps\n- [ ] \n' },
];
const idFromHash = () => location.hash.split('/')[2];
const go = (id) => { location.hash = id ? `#/notes/${id}` : '#/notes'; };
const when = (n) => (n.updatedAt ? relDay(keyOf(new Date(n.updatedAt))) : '');

export function NotesPage() {
  const { notes, add, remove } = useNotes(), [id, setId] = useState(idFromHash), [q, setQ] = useState(''), [mode, setMode] = useState('write');
  useEffect(() => { const f = () => setId(idFromHash()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const list = sortNotes(notes).filter((n) => { const t = `${n.title}\n${n.body}`.toLowerCase(); return words.every((w) => t.includes(w)); });
  const note = notes.find((n) => n.id === id);
  // Switch at once rather than waiting for the hashchange event, so fast typing never lands in the old note.
  const show = (next) => { go(next); setId(next); };
  const create = (s) => { document.activeElement?.blur(); setQ(''); setMode('write'); show(add({ title: s.title, body: s.body }).id); };
  const del = () => { const gone = remove(note.id); show(); toast('Note moved to Trash', { undo: () => { noteActions.add(gone); show(gone.id); } }); };
  return html`<div class="page-head"><div><h1>Notes</h1><p>${notes.length ? `${notes.length} note${notes.length > 1 ? 's' : ''}, each saved as its own file.` : 'Each one is saved as its own file.'}</p></div><${Btn} kind="primary" icon="plus" onClick=${() => create(STARTERS[0])}>New note<//></div>
  <div class=${`nt-page ${note ? 'open' : ''}`}>
    <div class="nt-side"><div class="nt-search"><${Icon} name="search" size=${16} /><input class="input" type="search" placeholder="Search notes" aria-label="Search notes" value=${q} onInput=${(e) => setQ(e.target.value)} /></div>
      <div class="nt-list">${list.map((n) => html`<button type="button" key=${n.id} class="nt-card" aria-current=${n.id === id ? 'true' : undefined} style=${tint(n)} onClick=${() => show(n.id)}><span class="row"><b class="ellipsis grow">${titleOf(n)}</b>${n.pinned && html`<${Icon} name="pin" size=${14} />`}</span><span class="nt-snip">${plain(n.body).slice(0, 130) || 'Empty note'}</span><span class="small muted">${when(n)}</span></button>`)}
        ${!list.length && notes.length > 0 && html`<p class="soft" style="padding:12px">No notes match “${q}”.</p>`}</div></div>
    <div class="card nt-main" style=${tint(note)}>${note ? html`<${Editor} key=${note.id} note=${note} mode=${mode} setMode=${setMode} onDelete=${del} />`
      : html`<${Empty} cat="sit" size=${80}><h2>${notes.length ? 'Pick a note, or start a new one' : 'Start your first note'}</h2><div class="row wrap" style="justify-content:center;margin-top:14px">${STARTERS.map((s) => html`<${Btn} icon=${s.icon} onClick=${() => create(s)}>${s.name}<//>`)}</div><//>`}</div>
  </div>`;
}

function Editor({ note, mode, setMode, onDelete }) {
  const area = useRef(), save = (p) => noteActions.update(note.id, p);
  // Wrap the selection, or start each selected line with a marker. execCommand keeps Command-Z working.
  const insert = (text, a, b) => { const el = area.current; el.focus(); document.execCommand('insertText', false, text) || el.setRangeText(text); if (a !== undefined) el.setSelectionRange(a, b); };
  const wrap = (m) => { const el = area.current, { selectionStart: a, selectionEnd: b, value } = el, t = value.slice(a, b) || 'text'; insert(m + t + m, a + m.length, a + m.length + t.length); };
  const prefix = (p) => { const el = area.current, a = el.value.lastIndexOf('\n', el.selectionStart - 1) + 1, b = el.selectionEnd; el.setSelectionRange(a, b); insert(el.value.slice(a, b).split('\n').map((l) => p + l).join('\n')); };
  const keys = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'b') { e.preventDefault(); wrap('**'); }
    else if ((e.metaKey || e.ctrlKey) && e.key === 'i') { e.preventDefault(); wrap('*'); }
    else if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      const el = e.target, a = el.value.lastIndexOf('\n', el.selectionStart - 1) + 1, m = /^(\s*)([-*] \[[ xX]\] |[-*] |(\d+)\. )(.*)/.exec(el.value.slice(a, el.selectionStart));
      if (!m || el.selectionStart !== el.selectionEnd) return;
      e.preventDefault();
      if (!m[4].trim()) { el.setSelectionRange(a, el.selectionStart); document.execCommand('delete'); return; }
      insert(`\n${m[1]}${m[3] ? `${+m[3] + 1}. ` : m[2].replace(/\[[xX]\]/, '[ ]')}`);
    }
  };
  return html`<div class="nt-bar"><button type="button" class="iconbtn nt-back" aria-label="All notes" title="All notes" onClick=${() => go()}><${Icon} name="arrow-left" /></button>
      <${Seg} label="View" value=${mode} onChange=${setMode} options=${[{ id: 'write', name: 'Write' }, { id: 'read', name: 'Read' }]} />
      ${mode === 'write' && html`<div class="row" style="gap:0"><${IconBtn} icon="heading" label="Heading" onClick=${() => prefix('## ')} /><${IconBtn} icon="bold" label="Bold" onClick=${() => wrap('**')} /><${IconBtn} icon="italic" label="Italic" onClick=${() => wrap('*')} /><${IconBtn} icon="list" label="List" onClick=${() => prefix('- ')} /><${IconBtn} icon="list-checks" label="Checklist" onClick=${() => prefix('- [ ] ')} /></div>`}
      <span class="grow" /><${TintPicker} value=${note.color} onChange=${(color) => save({ color })} />
      <${IconBtn} icon=${note.pinned ? 'pin-off' : 'pin'} label=${note.pinned ? 'Unpin' : 'Pin to top'} onClick=${() => save({ pinned: !note.pinned })} /><${IconBtn} icon="trash-2" label="Delete note" onClick=${onDelete} /></div>
    <${SavedText} class="nt-title" aria-label="Title" placeholder="Title" maxlength="300" value=${note.title} onSave=${(title) => save({ title })} />
    ${mode === 'write' ? html`<${Body} refEl=${area} note=${note} save=${save} onKeyDown=${keys} />` : note.body.trim() ? html`<div class="nt-read"><${Markdown} text=${note.body} check=${PawCheck} onChange=${(body) => save({ body })} /></div>` : html`<p class="muted" style="padding:8px 2px">Nothing written yet.</p>`}`;
}
const Body = ({ refEl, note, save, onKeyDown }) => {
  const wrapEl = useRef();
  useEffect(() => { refEl.current = wrapEl.current.querySelector('textarea'); }, []);
  return html`<div class="nt-body" ref=${wrapEl}><${SavedText} multiline class="nt-text" aria-label="Note" placeholder="Start writing" value=${note.body} onSave=${(body) => save({ body })} onKeyDown=${onKeyDown} spellcheck="true" /></div>`;
};
