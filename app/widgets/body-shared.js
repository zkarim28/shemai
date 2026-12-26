// Small pieces shared by the Body widgets.
import { html, useState, useEffect, useRef, Btn, IconBtn, Modal, SavedText, Chip, onEnter } from '../lib/ui.js';
import { uid } from '../lib/store.js';
import { toMin, fromMin, fmtTime } from '../lib/dates.js';

/** 450 -> "7 h 30 min" */
export const duration = (min) => { const h = Math.floor(min / 60), m = Math.round(min % 60); return [h ? `${h} h` : '', m || !h ? `${m} min` : ''].filter(Boolean).join(' '); };
/** The same, with small unit letters, for big numbers. */
export const BigTime = ({ minutes }) => html`<span class="big bd-time">${Math.floor(minutes / 60)}<small>h</small>${minutes % 60 > 0 && html` ${minutes % 60}<small>m</small>`}</span>`;
export const plural = (n, one, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;
export const isCalm = () => document.documentElement.dataset.motion === 'calm' || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Understands "22:45", "1045pm", "7", "7.30 am". Returns HH:MM or null. */
export function parseTime(text) {
  const m = /^\s*(\d{1,2})(?:\s*[:.]?\s*(\d{2}))?\s*(a|p)?\.?m?\.?\s*$/i.exec(text);
  if (!m) return null;
  let h = +m[1]; const min = +(m[2] ?? 0), half = m[3]?.toLowerCase();
  if (half && (h < 1 || h > 12)) return null;
  if (half === 'p' && h < 12) h += 12; if (half === 'a' && h === 12) h = 0;
  return h < 24 && min < 60 ? fromMin(h * 60 + min) : null;
}
/** A time you can type any way you like, shown in the clock chosen in Settings. */
export function TimeBox({ value, h24, label, onChange, placeholder }) {
  const shown = value ? fmtTime(value, h24) : '', [text, set] = useState(null);
  const save = () => { if (text === null) return; const t = parseTime(text); set(null); if (t && t !== value) onChange(t); };
  const nudge = (e) => { const by = e.key === 'ArrowUp' ? 15 : e.key === 'ArrowDown' ? -15 : 0; if (by && value) { e.preventDefault(); set(null); onChange(fromMin(toMin(value) + by)); } if (e.key === 'Escape' && text !== null) { e.stopPropagation(); e.preventDefault(); set(null); } };
  return html`<input class="input bd-timebox" aria-label=${label} placeholder=${placeholder} value=${text ?? shown} onFocus=${(e) => e.target.select()} onInput=${(e) => set(e.target.value)} onBlur=${save} onKeyDown=${(e) => { onEnter(() => { save(); e.target.blur(); })(e); nudge(e); }} />`;
}

/** A stopwatch measured by the clock, not by counting ticks, so a slow or hidden tab never drifts.
 *  If the computer sleeps in the middle, it pauses where it was. */
export function useStopwatch(total, onEnd) {
  const c = useRef({ base: 0, at: null, seen: 0 }).current, [, tick] = useState(0), end = useRef(), [running, setRunning] = useState(false);
  end.current = onEnd;
  const read = () => c.base + (c.at === null ? 0 : performance.now() - c.at);
  const stop = (ms) => { c.base = ms; c.at = null; setRunning(false); };
  useEffect(() => {
    if (!running) return;
    let frame, wall = Date.now();
    const step = () => {
      if (c.at === null) return;
      const gap = Date.now() - wall; wall = Date.now();
      if (gap > 90000) { stop(c.seen); return; }
      c.seen = read();
      if (c.seen >= total) { stop(total); end.current?.(); return; }
      tick((n) => n + 1);
    };
    const paint = () => { step(); frame = requestAnimationFrame(paint); };
    paint();
    const t = setInterval(step, 500); // keeps going while the tab is in the background
    return () => { cancelAnimationFrame(frame); clearInterval(t); };
  }, [running, total]);
  return {
    // The last checked time, never a fresh reading: after the computer wakes, a fresh one would include the sleep.
    running, ms: Math.min(total, c.at === null ? c.base : c.seen),
    start() { c.seen = c.base; c.at = performance.now(); setRunning(true); },
    pause() { if (c.at !== null) stop(read() - c.seen > 90000 ? c.seen : Math.min(total, read())); },
    seek(ms) { c.base = Math.max(0, Math.min(total, ms)); c.seen = c.base; if (c.at !== null) c.at = performance.now(); tick((n) => n + 1); },
  };
}

/** Undo inside a dialog. The usual toast can't be clicked while a dialog is open. */
export const Undo = ({ onUndo, children }) => html`<div class="bd-undo" role="status"><span>${children}</span><${Btn} small icon="undo-2" onClick=${onUndo}>Undo<//></div>`;

/** Edit a short list kept in settings. save(fn) gets the current list and returns the new one. */
export function ListEditor({ title, items, save, onClose, placeholder, ideas = [], hint }) {
  const [text, setText] = useState(''), [gone, setGone] = useState(null), left = ideas.filter((x) => !items.some((i) => i.name.toLowerCase() === x.toLowerCase()));
  const add = (name) => { if (name.trim()) save((l) => [...l, { id: uid(), name: name.trim() }]); };
  const move = (i, by) => save((l) => { const n = [...l]; n.splice(i + by, 0, n.splice(i, 1)[0]); return n; });
  const remove = (item, i) => { save((l) => l.filter((x) => x.id !== item.id)); setGone({ item, i }); };
  const putBack = () => { const { item, i } = gone; save((l) => (l.some((x) => x.id === item.id) ? l : [...l.slice(0, i), item, ...l.slice(i)])); setGone(null); };
  return html`<${Modal} title=${title} onClose=${onClose} foot=${html`<${Btn} kind="primary" onClick=${() => { add(text); onClose(); }}>Done<//>`}>
    ${hint && html`<p class="soft">${hint}</p>`}
    ${items.length > 0 && html`<ul class="bd-edit">${items.map((item, i) => html`<li key=${item.id} class="row"><${SavedText} value=${item.name} aria-label=${`Name of ${item.name}`} placeholder=${item.name} maxlength="60" onSave=${(name) => name.trim() && save((l) => l.map((x) => (x.id === item.id ? { ...x, name: name.trim() } : x)))} />
      <${IconBtn} icon="arrow-up" label=${`Move ${item.name} up`} disabled=${i === 0} onClick=${() => move(i, -1)} /><${IconBtn} icon="arrow-down" label=${`Move ${item.name} down`} disabled=${i === items.length - 1} onClick=${() => move(i, 1)} /><${IconBtn} icon="trash-2" label=${`Remove ${item.name}`} onClick=${() => remove(item, i)} /></li>`)}</ul>`}
    ${gone && html`<${Undo} onUndo=${putBack}>${gone.item.name} removed.<//>`}
    <div class="row"><input class="input" value=${text} placeholder=${placeholder} aria-label=${placeholder} maxlength="60" onInput=${(e) => setText(e.target.value)} onKeyDown=${onEnter(() => { add(text); setText(''); })} /><${Btn} icon="plus" disabled=${!text.trim()} onClick=${() => { add(text); setText(''); }}>Add<//></div>
    ${left.length > 0 && html`<div class="row wrap">${left.map((x) => html`<${Chip} key=${x} icon="plus" onClick=${() => add(x)}>${x}<//>`)}</div>`}<//>`;
}
/** Turn an { id: true } tick on or off, dropping the key when off. */
export const ticked = (map, id, on) => { const m = { ...map }; if (on) m[id] = true; else delete m[id]; return m; };
