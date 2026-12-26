// The one place that reads and writes data. Pages and widgets use the hooks below
// and never call fetch() themselves, so storage can change without touching them.
import { useState, useEffect, useMemo } from '../vendor/preact.js';

const OBJECT_DOCS = new Set(['settings', 'layout']);
const SAVE_DELAY = 250;
const entries = new Map();   // key -> { data, base, rev, dirty, saving, timer }
const listeners = new Map(); // key -> Set<fn>
const EMPTY_LIST = Object.freeze([]), EMPTY = Object.freeze({});
const noteTimers = new Map();
const NOTES = 'notes', STATUS = 'status', ALLDAYS = 'days';
let notes = [];
let status = { ready: false, online: true, saving: false, error: null, folder: '', version: '', problems: [] };

// randomUUID is missing on pages the browser doesn't call secure, which can include the Mac app.
export const uid = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (+c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (+c / 4)))).toString(16));
const same = (a, b) => a === b || JSON.stringify(a) === JSON.stringify(b);
const channel = 'BroadcastChannel' in window ? new BroadcastChannel('shemai') : null;

function emit(key) { listeners.get(key)?.forEach((f) => f()); if (key.startsWith('day/')) listeners.get(ALLDAYS)?.forEach((f) => f()); }
function subscribe(key, fn) { if (!listeners.has(key)) listeners.set(key, new Set()); listeners.get(key).add(fn); return () => listeners.get(key).delete(fn); }
function useKey(key) { const [, tick] = useState(0); useEffect(() => subscribe(key, () => tick((n) => n + 1)), [key]); }
function setStatus(p) { status = { ...status, ...p }; emit(STATUS); }

async function call(method, url, body, opts = {}) {
  let res;
  try { res = await fetch(`/api/${url}`, { method, headers: { 'content-type': 'application/json', 'x-shemai': '1' }, body: body === undefined ? undefined : JSON.stringify(body), ...opts }); }
  catch { throw Object.assign(new Error('Shemai’s helper isn’t running.'), { offline: true }); }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.error || 'Something went wrong.'), { status: res.status, current: json.current });
  return json;
}

const blank = (key) => (key.startsWith('day/') || OBJECT_DOCS.has(key.slice(4)) ? EMPTY : EMPTY_LIST);
function entry(key) { let e = entries.get(key); if (!e) entries.set(key, (e = { data: blank(key), base: blank(key), rev: 0, dirty: false })); return e; }

// Combine two versions of the same document (for example from two open tabs).
export function merge(base, local, remote) {
  if (remote == null) return local;
  if (Array.isArray(local)) {
    const out = new Map(remote.map((r) => [r.id, r]));
    for (const r of local) { const o = out.get(r.id); if (!o || (r.updatedAt ?? '') >= (o.updatedAt ?? '')) out.set(r.id, r); }
    return [...out.values()];
  }
  const out = { ...remote };
  for (const k of new Set([...Object.keys(local), ...Object.keys(base ?? {})])) if (!same(local[k], base?.[k])) { if (k in local) out[k] = local[k]; else delete out[k]; }
  return out;
}

function put(key, data) {
  const e = entry(key);
  if (e.data === data) return;
  e.data = data; e.dirty = true;
  emit(key); schedule(key);
}
function schedule(key, delay = SAVE_DELAY) { const e = entry(key); clearTimeout(e.timer); e.timer = setTimeout(() => flush(key), delay); }

const refreshSaving = () => setStatus({ saving: [...entries.values()].some((x) => x.dirty || x.saving) || noteTimers.size > 0 });

async function flush(key, opts) {
  const e = entry(key);
  clearTimeout(e.timer);
  if (!e.dirty || e.saving) return;
  e.saving = true;
  setStatus({ saving: true });
  let failed = false;
  while (e.dirty && !failed) {
    const sent = e.data;
    e.dirty = false;
    try {
      const { rev } = await call('PUT', key, { baseRev: e.rev, data: sent }, opts);
      e.rev = rev; e.base = sent;
      channel?.postMessage({ key, rev, data: sent });
      setStatus({ online: true, error: null });
    } catch (err) {
      e.dirty = true;
      if (err.status === 409) {
        // Someone else (another tab) saved first: combine both, then try again.
        const remote = err.current.data;
        e.data = merge(e.base, e.data, remote); e.base = remote ?? blank(key); e.rev = err.current.rev;
        emit(key);
      } else { failed = true; setStatus({ online: !err.offline, error: err.message }); }
    }
  }
  e.saving = false;
  if (failed) schedule(key, 3000);
  refreshSaving();
}

channel?.addEventListener('message', ({ data: m }) => {
  if (m.notes) { notes = m.notes; emit(NOTES); return; }
  if (m.reload) { location.reload(); return; }
  const e = entry(m.key);
  if (m.rev <= e.rev) return;
  e.data = e.dirty || e.saving ? merge(e.base, e.data, m.data) : m.data;
  e.base = m.data; e.rev = m.rev; emit(m.key);
});

export async function loadAll() {
  const s = await call('GET', 'state');
  for (const [k, v] of Object.entries(s.docs)) entries.set(`doc/${k}`, { data: v.data, base: v.data, rev: v.rev, dirty: false });
  for (const [k, v] of Object.entries(s.days)) entries.set(`day/${k}`, { data: v.data, base: v.data, rev: v.rev, dirty: false });
  notes = s.notes;
  setStatus({ ready: true, online: true, folder: s.folder, version: s.version, problems: s.problems });
}
addEventListener('pagehide', () => { for (const [k, e] of entries) if (e.dirty) flush(k, { keepalive: true }); for (const id of [...noteTimers.keys()]) saveNote(id, { keepalive: true }); });
/** Saves everything now, including text still being typed. True when it all reached the disk. */
export async function flushAll(ms = 4000) {
  dispatchEvent(new Event('shemai-commit'));
  const waiting = () => [...entries].filter(([, e]) => e.dirty || e.saving), until = Date.now() + ms;
  for (;;) {
    await Promise.all([...waiting().map(([k]) => flush(k)), ...[...noteTimers.keys()].map((id) => saveNote(id))]);
    if (!waiting().length && !noteTimers.size) return true;
    if (Date.now() > until || status.error) return false;
    await new Promise((r) => setTimeout(r, 60));
  }
}
addEventListener('beforeunload', (ev) => { if (status.error && status.saving) ev.preventDefault(); });

// ---------------------------------------------------------------- plain access
export const store = {
  get: (name) => (OBJECT_DOCS.has(name) ? entry(`doc/${name}`).data : entry(`doc/${name}`).data.filter((r) => !r.deletedAt)),
  /** True even for a deleted record, for things that must only ever happen once. */
  has: (name, id) => entry(`doc/${name}`).data.some((r) => r.id === id),
  getDay: (date) => entry(`day/${date}`).data,
  /** patch: partial object, or (current) => partial. A key set to undefined is removed. */
  patchObject(name, patch) { const cur = entry(`doc/${name}`).data; put(`doc/${name}`, { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) }); },
  patchDay(date, patch) { const cur = entry(`day/${date}`).data; put(`day/${date}`, { ...cur, ...(typeof patch === 'function' ? patch(cur) : patch) }); },
  add(name, record) { const t = new Date().toISOString(); const r = { id: uid(), createdAt: t, updatedAt: t, ...record }; put(`doc/${name}`, [...entry(`doc/${name}`).data, r]); return r; },
  update(name, id, patch) { put(`doc/${name}`, entry(`doc/${name}`).data.map((r) => (r.id === id ? { ...r, ...(typeof patch === 'function' ? patch(r) : patch), id, updatedAt: new Date().toISOString() } : r))); },
  /** Keeps the record with a deletedAt mark, so restore() can undo it. */
  remove(name, id) { store.update(name, id, { deletedAt: new Date().toISOString() }); },
  restore(name, id) { store.update(name, id, { deletedAt: undefined }); },
  /** Every day that has data, oldest first: [{ date, data }] */
  allDays: () => [...entries].filter(([k, e]) => k.startsWith('day/') && Object.keys(e.data).length).map(([k, e]) => ({ date: k.slice(4), data: e.data })).sort((a, b) => (a.date < b.date ? -1 : 1)),
  notes: () => notes,
  exportAll: () => call('GET', 'export'),
  importAll: async (bundle) => { await call('POST', 'import', bundle); channel?.postMessage({ reload: true }); location.reload(); },
  revealFolder: () => call('POST', 'reveal', {}),
};

// ----------------------------------------------------------------------- hooks
/** Settings / layout: const [settings, patchSettings] = useObject('settings') */
export function useObject(name) { useKey(`doc/${name}`); return [store.get(name), (p) => store.patchObject(name, p)]; }
/** Lists: const { items, add, update, remove, restore } = useCollection('tasks') */
export function useCollection(name) {
  useKey(`doc/${name}`);
  const raw = entry(`doc/${name}`).data;
  const items = useMemo(() => raw.filter((r) => !r.deletedAt), [raw]);
  return useMemo(() => ({ items, add: (r) => store.add(name, r), update: (id, p) => store.update(name, id, p), remove: (id) => store.remove(name, id), restore: (id) => store.restore(name, id) }), [items, name]);
}
/** One day's log: const [day, patchDay] = useDay(date) */
export function useDay(date) { useKey(`day/${date}`); return [store.getDay(date), (p) => store.patchDay(date, p)]; }
/** Several days at once: useDays(['2026-12-25', ...]) -> [{ date, data }] in the same order */
export function useDays(keys) { useKey(ALLDAYS); return keys.map((date) => ({ date, data: store.getDay(date) })); }
/** All days with data, for streaks and history. */
export function useAllDays() { useKey(ALLDAYS); return store.allDays(); }
export function useStatus() { useKey(STATUS); return status; }

// ----------------------------------------------------------------------- notes
async function saveNote(id, opts) {
  clearTimeout(noteTimers.get(id));
  const n = notes.find((x) => x.id === id);
  if (!n) { noteTimers.delete(id); return; }
  try {
    await call('PUT', `note/${id}`, n, opts);
    if (notes.find((x) => x.id === id) === n) noteTimers.delete(id);
    channel?.postMessage({ notes }); setStatus({ online: true, error: null, saving: noteTimers.size > 0 });
  } catch (e) { setStatus({ online: !e.offline, error: e.message, saving: true }); noteTimers.set(id, setTimeout(() => saveNote(id), 3000)); }
}
const touchNote = (id) => { clearTimeout(noteTimers.get(id)); noteTimers.set(id, setTimeout(() => saveNote(id), 400)); setStatus({ saving: true }); };
export const noteActions = {
  add(n = {}) { const t = new Date().toISOString(); const note = { id: uid(), title: '', body: '', pinned: false, createdAt: t, updatedAt: t, ...n }; notes = [note, ...notes]; emit(NOTES); touchNote(note.id); return note; },
  update(id, patch) { notes = notes.map((n) => (n.id === id ? { ...n, ...patch, updatedAt: new Date().toISOString() } : n)); emit(NOTES); touchNote(id); },
  /** Moves the file to Trash. Returns the note so it can be re-added to undo. */
  remove(id) { const n = notes.find((x) => x.id === id); clearTimeout(noteTimers.get(id)); noteTimers.delete(id); notes = notes.filter((x) => x.id !== id); emit(NOTES); call('DELETE', `note/${id}`).then(() => channel?.postMessage({ notes })).catch((e) => setStatus({ online: !e.offline, error: e.message })); return n; },
};
export function useNotes() { useKey(NOTES); return { notes, ...noteActions }; }
