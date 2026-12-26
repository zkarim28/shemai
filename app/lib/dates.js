// Days are always local 'YYYY-MM-DD' keys. Never use toISOString() for a day: it shifts by time zone.
import { useState, useEffect } from '../vendor/preact.js';
const pad = (n) => String(n).padStart(2, '0');
export const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const dateOf = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d, 12); };
export const todayKey = () => keyOf(new Date());
export const addDays = (key, n) => { const d = dateOf(key); d.setDate(d.getDate() + n); return keyOf(d); };
export const daysBetween = (a, b) => Math.round((dateOf(b) - dateOf(a)) / 864e5);
/** First day of the week holding `key`. weekStart: 1 = Monday (default), 0 = Sunday. */
export const weekStartOf = (key, weekStart = 1) => addDays(key, -((dateOf(key).getDay() - weekStart + 7) % 7));
export const weekOf = (key, weekStart = 1) => { const s = weekStartOf(key, weekStart); return Array.from({ length: 7 }, (_, i) => addDays(s, i)); };
export const lastDays = (key, n) => Array.from({ length: n }, (_, i) => addDays(key, i - n + 1));
/** fmt('2026-12-26', { weekday: 'short' }) */
export const fmt = (key, opts = { month: 'short', day: 'numeric' }) => dateOf(key).toLocaleDateString(undefined, opts);
/** '16:05' in the user's preferred clock. */
export const fmtTime = (hhmm, h24 = false) => { const [h, m] = hhmm.split(':').map(Number); return h24 ? `${pad(h)}:${pad(m)}` : `${h % 12 || 12}${m ? ':' + pad(m) : ''} ${h < 12 ? 'am' : 'pm'}`; };
export const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
export const fromMin = (min) => { const t = ((Math.round(min) % 1440) + 1440) % 1440; return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`; };
export const nowHHMM = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
/** "today", "tomorrow", "Fri", "Jan 4" */
export const relDay = (key, from = todayKey()) => { const n = daysBetween(from, key); return n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 1 && n < 7 ? fmt(key, { weekday: 'long' }) : fmt(key); };

/** Re-renders at midnight and when the tab wakes up. */
export function useToday() {
  const [key, set] = useState(todayKey);
  useEffect(() => {
    const check = () => set(todayKey());
    const t = setInterval(check, 30000);
    addEventListener('focus', check); document.addEventListener('visibilitychange', check);
    return () => { clearInterval(t); removeEventListener('focus', check); document.removeEventListener('visibilitychange', check); };
  }, []);
  return key;
}
/** Current time as a Date, refreshed every `ms`. */
export function useNow(ms = 30000) {
  const [now, set] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => set(new Date()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}
