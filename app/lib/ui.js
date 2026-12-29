// Shared building blocks. Import html and hooks from here too.
import { html, h, render, Component, createContext, useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useContext, useReducer, useErrorBoundary } from '../vendor/preact.js';
import ICONS from './icons.js';
import { burst } from './bounce.js';
import { CatFace, CatSit, CatSleep, Paw } from '../art/cat.js';
export { html, h, render, Component, createContext, useState, useEffect, useLayoutEffect, useRef, useMemo, useCallback, useContext, useReducer, useErrorBoundary, CatFace, CatSit, CatSleep, Paw };

export const Icon = ({ name, size = 18, class: cls = '' }) => html`<svg class=${`icon ${cls}`} width=${size} height=${size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" dangerouslySetInnerHTML=${{ __html: ICONS[name] ?? ICONS['paw-print'] }} />`;
export const iconNames = Object.keys(ICONS);

/** Every widget returns exactly one of these. actions: small buttons at the top right. */
export const Frame = ({ icon, title, actions, children, class: cls = '' }) => html`<div class=${`w-in ${cls}`}>
  <header class="w-head">${icon && html`<${Icon} name=${icon} />`}<h3>${title}</h3>${actions && html`<div class="w-act">${actions}</div>`}</header><div class="w-body">${children}</div></div>`;

export const Btn = ({ icon, kind = '', small, children, class: cls = '', ...p }) => html`<button type="button" class=${`btn ${kind} ${small ? 'sm' : ''} ${cls}`} ...${p}>${icon && html`<${Icon} name=${icon} size=${small ? 14 : 16} />`}${children}</button>`;
/** label is required: it is the tooltip and the screen-reader name. */
export const IconBtn = ({ icon, label, size = 17, solid, class: cls = '', ...p }) => html`<button type="button" class=${`iconbtn ${solid ? 'solid' : ''} ${cls}`} aria-label=${label} title=${label} ...${p}><${Icon} name=${icon} size=${size} /></button>`;
export const Chip = ({ on, icon, children, ...p }) => (p.onClick ? html`<button type="button" class=${`chip ${on ? 'on' : ''}`} aria-pressed=${on === undefined ? undefined : !!on} ...${p}>${icon && html`<${Icon} name=${icon} size=${14} />`}${children}</button>` : html`<span class=${`chip ${on ? 'on' : ''}`} ...${p}>${icon && html`<${Icon} name=${icon} size=${14} />`}${children}</span>`);
/** options: [{ id, name }] */
export const Seg = ({ options, value, onChange, label }) => html`<div class="seg" role="group" aria-label=${label}>${options.map((o) => html`<button type="button" key=${o.id} aria-pressed=${o.id === value} onClick=${() => onChange(o.id)}>${o.name}</button>`)}</div>`;
export const Switch = ({ on, onChange, label }) => html`<button type="button" class="switch" role="switch" aria-checked=${!!on} aria-label=${label} onClick=${() => onChange(!on)} />`;
/** The paw-print tick used for everything completable. */
export const PawCheck = ({ done, onToggle, label }) => html`<button type="button" class="pawcheck" role="checkbox" aria-checked=${!!done} aria-label=${label} onClick=${(e) => { e.stopPropagation(); if (!done) burst(e.currentTarget); onToggle(!done); }}><${Paw} size=${15} /></button>`;
export const Field = ({ label, children }) => html`<label class="field"><span>${label}</span>${children}</label>`;
export const Bar = ({ value, color }) => html`<div class="bar"><i style=${`width:${Math.max(0, Math.min(1, value || 0)) * 100}%;${color ? `background:${color}` : ''}`} /></div>`;
export const Pips = ({ value, total, color }) => html`<div class="pips">${Array.from({ length: Math.min(total, 24) }, (_, i) => html`<i class=${i < value ? 'on' : ''} style=${i < value && color ? `background:${color}` : ''} />`)}</div>`;
export const Ring = ({ value, size = 84, width = 9, color = 'var(--accent)', children }) => { const r = (size - width) / 2, c = 2 * Math.PI * r, v = Math.max(0, Math.min(1, value || 0)); return html`<div class="ring" style=${`width:${size}px;height:${size}px`}><svg width=${size} height=${size} aria-hidden="true"><circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke="var(--surface-3)" stroke-width=${width} /><circle cx=${size / 2} cy=${size / 2} r=${r} fill="none" stroke=${color} stroke-width=${width} stroke-linecap="round" stroke-dasharray=${c} stroke-dashoffset=${c * (1 - v)} opacity=${v ? 1 : 0} /></svg><div>${children}</div></div>`; };
export const Stepper = ({ value, onChange, min = 0, max = Infinity, step = 1, label, children }) => html`<div class="stepper"><${IconBtn} icon="minus" solid label=${`Less ${label}`} disabled=${value <= min} onClick=${() => onChange(Math.max(min, value - step))} />${children ?? html`<span class="big">${value}</span>`}<${IconBtn} icon="plus" solid label=${`More ${label}`} disabled=${value >= max} onClick=${() => onChange(Math.min(max, value + step))} /></div>`;
/** A friendly blank state. Say what belongs here and offer the button that adds it. */
export const Empty = ({ children, action, cat = 'face', size = 54 }) => html`<div class="empty">${cat === 'sleep' ? html`<${CatSleep} size=${size * 1.7} />` : cat === 'sit' ? html`<${CatSit} size=${size * 1.7} />` : cat ? html`<${CatFace} size=${size} mood=${3} />` : null}<div>${children}</div>${action}</div>`;

/** <${Modal} title onClose foot=${buttons}>...<//> Render it only while it should be open. */
const openDialogs = [];
export function Modal({ title, onClose, children, foot, wide, full }) {
  const ref = useRef(), close = useRef(); close.current = onClose;
  // Before paint, so a quick Escape never arrives before the dialog is really open.
  useLayoutEffect(() => { const d = ref.current, gone = () => close.current();
    d.showModal(); openDialogs.push(d); placeToasts();
    d.addEventListener('close', gone); // Chrome closes on a second Escape without asking first
    return () => { d.removeEventListener('close', gone); openDialogs.splice(openDialogs.indexOf(d), 1); placeToasts(); d.close(); };
  }, []);
  return html`<dialog ref=${ref} class=${`modal ${wide ? 'wide' : ''} ${full ? 'full' : ''}`} aria-label=${title} onCancel=${(e) => { if (e.target !== ref.current) return; e.preventDefault(); onClose(); }} onMouseDown=${(e) => { if (e.target === ref.current) onClose(); }}>
    <div class="modal-head"><h2>${title}</h2><${IconBtn} icon="x" label="Close" onClick=${onClose} /></div><div class="modal-body">${children}</div>${foot && html`<div class="modal-foot">${foot}</div>`}</dialog>`;
}

let toasts = [], paint = () => {};
/** toast('Task deleted', { undo: () => restore(id) }) */
export function toast(text, { undo, ms = undo ? 7000 : 3500 } = {}) { const t = { id: Math.random(), text, undo }; toasts = [...toasts.slice(-2), t]; paint(); setTimeout(() => drop(t), ms); }
const drop = (t) => { toasts = toasts.filter((x) => x !== t); paint(); };
// Messages live in their own element. An open dialog blocks clicks on everything outside it,
// so the element moves into the front dialog while one is open: Undo always works.
let toastHost;
function placeToasts() {
  if (!toastHost) return;
  const home = openDialogs.at(-1) ?? document.body, el = toastHost.firstElementChild;
  if (toastHost.parentNode !== home) home.append(toastHost);
  if (el.matches(':popover-open')) el.hidePopover();
  if (toasts.length) el.showPopover();
}
function ToastList() {
  const [, tick] = useState(0);
  paint = () => tick((n) => n + 1);
  useEffect(placeToasts, [toasts]);
  return html`<div class="toasts" popover="manual" role="status">${toasts.map((t) => html`<div class=${`toast ${t.undo ? '' : 'plain'}`} key=${t.id}><span>${t.text}</span>${t.undo && html`<button type="button" onClick=${() => { t.undo(); drop(t); }}>Undo</button>`}</div>`)}</div>`;
}
export function Toasts() { useEffect(() => { if (toastHost) return; toastHost = document.createElement('div'); document.body.append(toastHost); render(html`<${ToastList} />`, toastHost); }, []); return null; }
/** Runs fn on Enter (but not while an input method is composing). */
export const onEnter = (fn) => (e) => { if (e.key === 'Enter' && !e.isComposing && !e.shiftKey) { e.preventDefault(); fn(e); } };
/** Text box that keeps what you type locally and saves shortly after you pause. */
export function SavedText({ value = '', onSave, multiline, delay = 500, ...p }) {
  const [text, set] = useState(value), timer = useRef(), latest = useRef(value), save = useRef(onSave);
  save.current = onSave;
  const pending = useRef(false);
  const commit = () => { clearTimeout(timer.current); if (pending.current) { pending.current = false; save.current(latest.current); } };
  useEffect(() => { if (!pending.current) { latest.current = value; set(value); } }, [value]);
  useEffect(() => { addEventListener('pagehide', commit, true); addEventListener('shemai-commit', commit); return () => { removeEventListener('pagehide', commit, true); removeEventListener('shemai-commit', commit); commit(); }; }, []);
  const props = { class: 'input', value: text, onInput: (e) => { latest.current = e.target.value; set(e.target.value); pending.current = true; clearTimeout(timer.current); timer.current = setTimeout(commit, delay); }, onBlur: commit, ...p };
  return multiline ? html`<textarea ...${props} />` : html`<input ...${props} />`;
}
