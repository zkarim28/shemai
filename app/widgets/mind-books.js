import { html, useState, useRef, useEffect, Paw, Icon, IconBtn, Btn, Frame, Field, Seg, Bar, Modal, Empty, toast, onEnter } from '../lib/ui.js';
import { useDay, useCollection, useObject, store } from '../lib/store.js';
import { useToday, relDay } from '../lib/dates.js';
import { goalOf } from '../lib/derive.js';

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const readingNow = (books) => books.filter((b) => b.status === 'reading').sort((a, b) => ((a.pickedAt ?? a.createdAt) < (b.pickedAt ?? b.createdAt) ? 1 : -1));

/** Moves the bookmark and keeps the day's page count in step. day.bookPages remembers how many
    of the day's pages came from each book, so taking pages back never touches another book. */
export function turnPages(date, id, by) {
  const book = store.get('books').find((b) => b.id === id);
  if (!book) return 0;
  const page = book.page ?? 0, moved = clamp(page + by, 0, book.pages || Infinity) - page;
  if (moved) { store.update('books', id, { page: page + moved }); countPages(date, id, moved); }
  return moved;
}
function countPages(date, id, by) {
  store.patchDay(date, (d) => {
    const was = d.bookPages?.[id] ?? 0, now = Math.max(0, was + by);
    return { bookPages: { ...d.bookPages, [id]: now }, pages: Math.max(0, (d.pages ?? 0) + now - was) };
  });
}

/** A button that repeats faster and faster while held. fn(step) */
function Hold({ fn, disabled, ...p }) {
  const timer = useRef(), live = useRef(fn), off = useRef(disabled);
  live.current = fn; off.current = disabled;
  const stop = () => { clearTimeout(timer.current); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); removeEventListener('blur', stop); };
  useEffect(() => () => clearTimeout(timer.current), []);
  const down = (e) => {
    if (e.button || off.current) return;
    let n = 0;
    const go = () => { if (off.current) return stop(); live.current(n > 24 ? 5 : 1); n++; timer.current = setTimeout(go, n === 1 ? 380 : Math.max(55, 170 - n * 9)); };
    addEventListener('pointerup', stop); addEventListener('pointercancel', stop); addEventListener('blur', stop);
    go();
  };
  // detail is 0 when the click came from the keyboard; the pointer is handled above.
  return html`<${IconBtn} solid disabled=${disabled} onPointerDown=${down} onContextMenu=${(e) => e.preventDefault()} onClick=${(e) => { if (!e.detail) fn(1); }} ...${p} />`;
}

const hues = ['family', 'me', 'health', 'goals', 'fun', 'work'];
const hue = (b) => `var(--c-${hues[[...b.title].reduce((n, c) => n + c.codePointAt(0), 0) % 6]})`;
const Cover = ({ book }) => { const v = book.pages ? clamp((book.page ?? 0) / book.pages, 0, 1) : 0; return html`<div class="md-cover" style=${`background-color:${hue(book)}`} aria-hidden="true"><${Paw} size=${34} /><i style=${`height:${18 + v * 58}%`} /></div>`; };

function Reading({ date, size }) {
  const { items: books, update } = useCollection('books'), [day] = useDay(date), [settings] = useObject('settings'), today = useToday(), [shelf, setShelf] = useState(false), [form, setForm] = useState(null);
  const book = readingNow(books)[0], finished = books.filter((b) => b.status === 'done').sort((a, b) => ((a.finishedAt ?? '') < (b.finishedAt ?? '') ? 1 : -1));
  const goal = goalOf('readGoal', settings), total = day.pages ?? 0, mine = book ? day.bookPages?.[book.id] ?? 0 : 0;
  const finish = () => { const before = { status: book.status, finishedAt: book.finishedAt }; update(book.id, { status: 'done', finishedAt: new Date().toISOString() }); toast(`Finished ${book.title}`, { undo: () => update(book.id, before) }); };
  const modals = html`${shelf && html`<${Shelf} onClose=${() => setShelf(false)} onForm=${setForm} current=${book} />`}${form && html`<${BookForm} book=${form} date=${date} onClose=${(gone) => { setForm(null); if (gone === true) setShelf(false); }} />`}`;
  const row = finished.length > 0 ? html`<button type="button" class="md-shelf" aria-label=${`${finished.length} finished ${finished.length > 1 ? 'books' : 'book'}. Open your books`} onClick=${() => setShelf(true)}>${finished.slice(0, 14).map((b) => html`<i key=${b.id} title=${b.title} style=${`background:${hue(b)};height:${clamp(22 + (b.pages || 250) / 28, 24, 44)}px;width:${clamp(7 + (b.pages || 250) / 60, 9, 18)}px`} />`)}<span class="small soft">${finished.length} read</span></button>` : null;
  if (!book) return html`<${Frame} icon="book-open" title="Reading" actions=${books.length > 0 && html`<${IconBtn} icon="library" label="Your books" onClick=${() => setShelf(true)} />`}><div class="md-read-none"><${Empty} cat=${size === 'tall' ? 'sit' : null} size=${74} action=${html`<${Btn} small icon="plus" onClick=${() => setForm({ status: 'reading' })}>Add a book<//>`}>${total ? `${total} pages ${date === today ? 'today' : relDay(date)}. ` : ''}What’s on your nightstand?<//>${size === 'tall' && row}</div>${modals}<//>`;
  const atEnd = book.pages > 0 && (book.page ?? 0) >= book.pages;
  const stepper = html`<div class="stepper md-turn"><${Hold} icon="minus" label="One page back" disabled=${mine <= 0} fn=${(n) => turnPages(date, book.id, -Math.min(n, store.getDay(date).bookPages?.[book.id] ?? 0))} /><div><span class="big">${total}</span><span class="small soft">of ${goal} pages</span></div><${Hold} icon="plus" label="One page more" disabled=${atEnd} fn=${(n) => turnPages(date, book.id, n)} /></div>`;
  const where = atEnd ? html`<${Btn} small kind="primary" icon="flag" onClick=${finish}>Finish this book<//>` : html`<div class="md-where"><${Bar} value=${book.pages ? (book.page ?? 0) / book.pages : 0} /><span class="small muted">Page ${(book.page ?? 0).toLocaleString()}${book.pages ? ` of ${book.pages.toLocaleString()}` : ''}</span></div>`;
  const acts = html`<${IconBtn} icon="library" label="Your books" onClick=${() => setShelf(true)} />`;
  if (size === 'small') return html`<${Frame} icon="book-open" title="Reading" actions=${acts}><div class="md-stack"><button type="button" class="md-booktitle ellipsis" title=${`Edit ${book.title}`} onClick=${() => setForm(book)}>${book.title}</button>${stepper}${where}</div>${modals}<//>`;
  return html`<${Frame} icon="book-open" title="Reading" actions=${acts}><div class="md-read"><button type="button" class="md-bookcard" aria-label=${`Edit ${book.title}`} onClick=${() => setForm(book)}><${Cover} book=${book} /><span><b>${book.title}</b>${book.author && html`<span class="small muted">${book.author}</span>`}${book.pages > 0 && html`<span class="small soft">${Math.floor(((book.page ?? 0) / book.pages) * 100)}% through</span>`}</span></button>
    ${where}${stepper}${row ?? html`<p class="small muted md-shelf-none">Finished books line up here.</p>`}</div>${modals}<//>`;
}

function Shelf({ onClose, onForm, current }) {
  const { items: books, update } = useCollection('books');
  const read = (b) => update(b.id, { status: 'reading', pickedAt: new Date().toISOString(), finishedAt: null });
  const group = (title, list, button) => list.length > 0 && html`<section><h3 style="margin-bottom:4px">${title}</h3>${list.map((b) => html`<div class="item" key=${b.id}><i class="md-spine" style=${`background:${hue(b)}`} /><div class="grow"><div class="ellipsis"><b>${b.title}</b></div><div class="small muted ellipsis">${[b.author, b.pages ? (b.status === 'reading' ? `page ${b.page ?? 0} of ${b.pages}` : `${b.pages} pages`) : ''].filter(Boolean).join(', ') || 'No details yet'}</div></div>${button(b)}<${IconBtn} icon="pencil" label=${`Edit ${b.title}`} onClick=${() => onForm(b)} /></div>`)}</section>`;
  return html`<${Modal} title="Your books" onClose=${onClose} foot=${html`<${Btn} kind="primary" icon="plus" onClick=${() => onForm({ status: current ? 'want' : 'reading' })}>Add a book<//>`}>
    ${group('Reading', readingNow(books), (b) => (b === current ? html`<span class="small soft">Showing</span>` : html`<${Btn} small onClick=${() => read(b)}>Pick up<//>`))}
    ${group('Want to read', books.filter((b) => b.status === 'want'), (b) => html`<${Btn} small onClick=${() => read(b)}>Start<//>`)}
    ${group('Finished', books.filter((b) => b.status === 'done').sort((a, b) => ((a.finishedAt ?? '') < (b.finishedAt ?? '') ? 1 : -1)), (b) => html`<${Btn} small kind="ghost" onClick=${() => read(b)}>Reopen<//>`)}
    ${!books.length && html`<${Empty}>No books yet.<//>`}<//>`;
}

function BookForm({ book, date, onClose }) {
  const isNew = !book.id, [f, set] = useState({ title: book.title ?? '', author: book.author ?? '', pages: book.pages || '', page: book.page || '', status: book.status ?? 'reading' }), p = (x) => set((v) => ({ ...v, ...x }));
  const save = () => {
    if (!f.title.trim()) return;
    const pages = Math.max(0, Math.round(+f.pages) || 0), page = clamp(Math.round(+f.page) || 0, 0, pages || Infinity), now = new Date().toISOString();
    const rec = { title: f.title.trim(), author: f.author.trim(), pages, page, status: f.status, finishedAt: f.status === 'done' ? book.finishedAt ?? now : null };
    if (f.status === 'reading' && book.status !== 'reading') rec.pickedAt = now;
    if (isNew) store.add('books', { ...rec, pickedAt: f.status === 'reading' ? now : null });
    else {
      const was = store.get('books').find((b) => b.id === book.id)?.page ?? 0;
      store.update('books', book.id, rec);
      if (page !== was) countPages(date, book.id, page - was);
    }
    onClose();
  };
  const remove = () => { store.remove('books', book.id); onClose(true); toast(`${book.title} removed`, { undo: () => store.restore('books', book.id) }); };
  return html`<${Modal} title=${isNew ? 'Add a book' : 'Edit book'} onClose=${onClose} foot=${html`${!isNew && html`<${Btn} kind="danger ghost" icon="trash-2" onClick=${remove}>Remove<//><span class="grow" />`}<${Btn} onClick=${onClose}>Cancel<//><${Btn} kind="primary" disabled=${!f.title.trim()} onClick=${save}>${isNew ? 'Add' : 'Save'}<//>`}>
    <${Field} label="Title"><input class="input" autofocus maxlength="140" value=${f.title} onInput=${(e) => p({ title: e.target.value })} onKeyDown=${onEnter(save)} /><//>
    <${Field} label="Author"><input class="input" maxlength="100" value=${f.author} onInput=${(e) => p({ author: e.target.value })} onKeyDown=${onEnter(save)} /><//>
    <div class="row" style="align-items:flex-start;gap:12px"><div class="grow"><${Field} label="You’re on page"><input class="input" type="number" min="0" inputmode="numeric" placeholder="0" value=${f.page} onInput=${(e) => p({ page: e.target.value })} onKeyDown=${onEnter(save)} /><//></div><div class="grow"><${Field} label="Pages in total"><input class="input" type="number" min="0" inputmode="numeric" value=${f.pages} onInput=${(e) => p({ pages: e.target.value })} onKeyDown=${onEnter(save)} /><//></div></div>
    ${!isNew && html`<p class="small muted">If you move the page, the difference counts as read ${relDay(date)}.</p>`}
    <div><${Seg} label="Status" value=${f.status} onChange=${(status) => p({ status })} options=${[{ id: 'reading', name: 'Reading' }, { id: 'want', name: 'Want to read' }, { id: 'done', name: 'Finished' }]} /></div><//>`;
}

export default [{ id: 'reading', name: 'Reading', about: 'Pages today, where you are, and a shelf of finished books.', icon: 'book-open', group: 'Life', sizes: ['small', 'tall'], View: Reading }];
