// The focus timer itself. It lives outside any widget, so it keeps going when you change
// pages, reload, or remove the widget. Everything is worked out from saved times, never counted.
import { useState, useEffect } from '../vendor/preact.js';
import { store } from '../lib/store.js';
import { todayKey } from '../lib/dates.js';
import { toast } from '../lib/ui.js';

const KEY = 'shemai-focus', MIN = 60000;
const listeners = new Set();
const newId = () => crypto.randomUUID();
const tabId = (() => { try { const id = sessionStorage.getItem('shemai-tab') ?? newId(); sessionStorage.setItem('shemai-tab', id); return id; } catch { return newId(); } })();

/** run: { id, kind: 'focus'|'break', total ms, endsAt|null, left ms when paused, date, tab, doneAt|null, logged } */
const read = () => { try { const r = JSON.parse(localStorage.getItem(KEY)); return r?.id && r.total > 0 ? r : null; } catch { return null; } };
let run = read();
function write(next) { run = next; if (next) localStorage.setItem(KEY, JSON.stringify(next)); else localStorage.removeItem(KEY); refresh(); }
// One tab at a time may change the timer, so a session is never logged twice.
const locked = (fn) => (navigator.locks ? navigator.locks.request('shemai-focus', () => { run = read(); return fn(); }) : Promise.resolve(fn()));

export const leftOf = (r, now = Date.now()) => (!r ? 0 : r.doneAt ? 0 : r.endsAt ? Math.max(0, Math.min(r.total, r.endsAt - now)) : r.left);
export const clockText = (ms) => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`; };
export const prefs = (s = store.get('settings')) => ({ minutes: 25, rest: 5, mute: false, ...s.focusTimer });
export const setPrefs = (p) => store.patchObject('settings', (s) => ({ focusTimer: { ...prefs(s), ...p } }));

function credit(r, minutes) {
  // focusLast is a second lock: another tab can see it even if its copy of the timer is stale.
  if (r.kind !== 'focus' || minutes < 1 || store.getDay(r.date).focusLast === r.id) return 0;
  store.patchDay(r.date, (d) => ({ focusMinutes: (d.focusMinutes ?? 0) + minutes, focusSessions: (d.focusSessions ?? 0) + 1, focusLast: r.id }));
  return minutes;
}
const finish = () => locked(() => {
  if (!run || run.doneAt || !run.endsAt || Date.now() < run.endsAt) { refresh(); return; }
  const late = Date.now() - run.endsAt, logged = credit(run, Math.round(run.total / MIN));
  write({ ...run, doneAt: run.endsAt, logged, loggedAt: Date.now() });
  if (late < 90000 && !prefs().mute) chime();
});

export const timer = {
  start: (kind, minutes) => { wakeSound(); return locked(() => { if (run && !run.doneAt) { refresh(); return; } const total = Math.max(1, Math.round(minutes)) * MIN; write({ id: newId(), kind, total, endsAt: Date.now() + total, left: total, date: todayKey(), tab: tabId, doneAt: null, logged: 0 }); }); },
  pause: () => locked(() => { if (run?.endsAt && !run.doneAt) write({ ...run, left: leftOf(run), endsAt: null }); }),
  resume: () => { wakeSound(); return locked(() => { if (run && !run.endsAt && !run.doneAt) write({ ...run, endsAt: Date.now() + run.left, tab: tabId }); }); },
  clear: () => locked(() => { if (run?.doneAt) write(null); }),
  /** Ends now and keeps the whole minutes so far. */
  finishEarly: () => locked(() => {
    if (!run || run.doneAt) return;
    const was = run, left = leftOf(run), minutes = credit(run, Math.floor((run.total - left) / MIN));
    write(null);
    const undo = () => locked(() => {
      if (run && !run.doneAt) { toast('Another timer is already going.'); return; }
      if (minutes) store.patchDay(was.date, (d) => ({ focusMinutes: Math.max(0, (d.focusMinutes ?? 0) - minutes), focusSessions: Math.max(0, (d.focusSessions ?? 0) - 1), focusLast: undefined }));
      write({ ...was, id: newId(), left, endsAt: was.endsAt ? Date.now() + left : null });
    });
    toast(was.kind === 'break' ? 'Break over' : minutes ? `${minutes} minute${minutes > 1 ? 's' : ''} logged` : 'Stopped before the first minute', { undo });
  }),
};

// ---------------------------------------------------------------- sound
let audio = null;
function wakeSound() { try { audio ??= new AudioContext(); if (audio.state === 'suspended') audio.resume(); } catch { audio = null; } }
/** Two soft bell notes, like a collar bell. */
export function chime() {
  wakeSound();
  if (!audio) return;
  const t = audio.currentTime + 0.05;
  [[659.3, 0], [987.8, 0.22], [783.99, 0.55]].forEach(([hz, at]) => {
    [[1, 0.13], [2.76, 0.025]].forEach(([mult, loud]) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'sine'; o.frequency.value = hz * mult;
      g.gain.setValueAtTime(0.0001, t + at); g.gain.exponentialRampToValueAtTime(loud, t + at + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + at + 1.7);
      o.connect(g).connect(audio.destination); o.start(t + at); o.stop(t + at + 1.8);
    });
  });
}

// ---------------------------------------------------------------- ticking
let pageTitle = null, ourTitle = null, worker = null, fallback = null, ticking = false;
function setTicking(on) {
  if (on === ticking) return;
  ticking = on;
  const slow = () => { clearInterval(fallback); fallback = ticking ? setInterval(tick, 1000) : null; };
  if (!worker && on) { try { worker = new Worker('/widgets/mind-tick.js'); worker.onmessage = tick; worker.onerror = () => { worker = { postMessage: slow }; slow(); }; } catch { worker = { postMessage: slow }; } }
  worker?.postMessage(on);
}
function paintTitle() {
  if (run && !run.doneAt) {
    if (document.title !== ourTitle) pageTitle = document.title; // the page changed its own title
    ourTitle = `${run.endsAt ? '' : 'Paused '}${clockText(leftOf(run))} · ${run.kind === 'break' ? 'Break' : 'Focus'}`;
    document.title = ourTitle;
  } else if (ourTitle) { if (document.title === ourTitle) document.title = pageTitle; ourTitle = pageTitle = null; }
}
let ready = false;
/** If a tab was closed between marking a session done and saving the day, the day is missing it. */
const recover = () => locked(() => { if (run?.doneAt && run.logged && Date.now() - run.loggedAt < 864e5) credit(run, run.logged); });
function tick() {
  // The tab that started the timer rings; the others step in only if it is gone.
  if (ready && run?.endsAt && !run.doneAt && Date.now() >= run.endsAt + (run.tab === tabId ? 0 : 1500)) finish();
  paintTitle(); listeners.forEach((f) => f());
}
function refresh() { setTicking(!!run && !run.doneAt); paintTitle(); listeners.forEach((f) => f()); }

addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { run = read(); refresh(); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) return; run = read(); refresh(); tick(); });
addEventListener('pagehide', () => { ready = false; }); // a page that is closing can't save any more
addEventListener('pageshow', (e) => { if (e.persisted) ready = true; });
addEventListener('pointerdown', () => { if (run && !run.doneAt) wakeSound(); }, { passive: true });
// Wait for the saved days before logging anything, or a total could be overwritten.
(function begin() { if (document.querySelector('#app .app')) { ready = true; recover(); refresh(); tick(); } else setTimeout(begin, 100); })();

export function useTimer() {
  const [, redraw] = useState(0);
  useEffect(() => { const f = () => redraw((n) => n + 1); listeners.add(f); return () => listeners.delete(f); }, []);
  return { run, left: leftOf(run) };
}
