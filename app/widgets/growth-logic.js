// Pure maths for habits, challenges, goals and reports. No storage, no DOM: everything arrives as arguments.
import { addDays, dateOf, daysBetween, keyOf } from '../lib/dates.js';

const some = (o) => Object.values(o ?? {}).filter(Boolean).length;
/** The day a finished task counts towards: the day it was planned for, else the day it was ticked. */
export const taskDay = (t) => (t.done ? t.date ?? keyOf(new Date(t.done)) : null);
export function tasksDoneByDay(tasks) { const m = new Map(); for (const t of tasks) { const d = taskDay(t); if (d) m.set(d, (m.get(d) ?? 0) + 1); } return m; }

/** How much was logged in a day: { count } of things done and { kinds } of different sorts. */
export function dayThings(day = {}, tasksDone = 0) {
  const parts = [tasksDone + (day.doneEvents?.length ?? 0), some(day.habits), +!!day.water, +!!day.sleep, +!!day.mood, +!!day.steps, day.workouts?.length ?? 0, +(some(day.meals) > 0), +(some(day.vitamins) > 0),
    +!!day.gratitude?.some(Boolean), +!!day.journal, +!!day.pages, +!!(day.focusMinutes || day.focusSessions), +!!day.breaths, +!!day.sidequest?.done, +(some(day.selfcare) > 0), +!!day.noSpend];
  return { count: parts.reduce((a, b) => a + b, 0), kinds: parts.filter(Boolean).length };
}
/** Heat level 0-4. For shares (0..1) pass max = 1. */
export function heatLevel(value, max) {
  if (!value) return 0;
  if (max) return Math.min(4, Math.max(1, Math.ceil((value / max) * 4)));
  return value < 3 ? 1 : value < 6 ? 2 : value < 10 ? 3 : 4;
}
/** Whole weeks ending with the week that holds `end`: [[7 dates], ...] */
export function weekColumns(end, weeks, weekStart = 1) {
  const last = addDays(end, -((dateOf(end).getDay() - weekStart + 7) % 7));
  return Array.from({ length: weeks }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(last, (w - weeks + 1) * 7 + d)));
}
/** Longest run of back-to-back days in a list of dates. */
export function longestRun(dates) {
  let best = 0, run = 0, prev = null;
  for (const d of [...new Set(dates)].sort()) { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; }
  return best;
}
export const habitDue = (h, date) => !h.archived && (!h.startDate || h.startDate <= date) && (!h.days?.length || h.days.includes(dateOf(date).getDay()));
export const daysLabel = (days = [], weekStart = 1) => {
  const s = [...new Set(days)].sort().join('');
  if (!s || s.length === 7) return 'Every day';
  if (s === '12345') return 'Weekdays'; if (s === '06') return 'Weekends';
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return Array.from({ length: 7 }, (_, i) => (i + weekStart) % 7).filter((d) => days.includes(d)).map((d) => names[d]).join(', ');
};

// ------------------------------------------------------------- challenges
export const challengeProgress = (c) => Math.min(c.doneDates?.length ?? 0, c.days);
/** Patch that ticks or unticks a day. Finishing is by number of days done, so a missed day never ends a challenge. */
export function tickChallenge(c, date, now = new Date().toISOString()) {
  const has = c.doneDates?.includes(date), doneDates = has ? c.doneDates.filter((d) => d !== date) : [...(c.doneDates ?? []), date].sort();
  return { doneDates, finishedAt: doneDates.length >= c.days ? c.finishedAt ?? now : null };
}

// ------------------------------------------------------------------ goals
export const nextStep = (g) => g.steps?.find((s) => !s.done) ?? null;
export const goalShare = (g) => (g.done ? 1 : g.steps?.length ? g.steps.filter((s) => s.done).length / g.steps.length : 0);
export function sortGoals(goals) { return [...goals].sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || (a.createdAt ?? '').localeCompare(b.createdAt ?? '')); }
export function moveItem(list, from, by) { const to = from + by; if (from < 0 || to < 0 || to >= list.length) return list; const n = [...list]; n.splice(to, 0, n.splice(from, 1)[0]); return n; }

// ---------------------------------------------------------------- balance
export const monthOf = (date) => date.slice(0, 7);
export const addMonths = (ym, n) => { const [y, m] = ym.split('-').map(Number), t = y * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
/** Lowest-rated area, or null when nothing is rated. Ties go to the one that dropped most since last month. */
export function lowestArea(scores = {}, before = {}) {
  const rated = Object.entries(scores).filter(([, v]) => v);
  if (!rated.length) return null;
  const drop = (id) => (before[id] ? scores[id] - before[id] : 0);
  return rated.sort((a, b) => a[1] - b[1] || drop(a[0]) - drop(b[0]))[0][0];
}

// ------------------------------------------------------------ weekly report
const mean = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
/** Averages use only the days that were actually logged, and say how many that was. */
export function weekReport({ dates, upTo, dayOf, habits, tasks }) {
  const past = dates.filter((d) => d <= upTo), done = tasksDoneByDay(tasks);
  const things = past.map((d) => ({ date: d, ...dayThings(dayOf(d), done.get(d) ?? 0) }));
  const logged = things.filter((t) => t.count > 0);
  const best = logged.length > 1 ? logged.reduce((a, b) => (b.count > a.count ? b : a)) : null;
  const kept = habits.map((h) => { const due = past.filter((d) => habitDue(h, d)); return { habit: h, due: due.length, done: due.filter((d) => dayOf(d).habits?.[h.id]).length }; })
    .filter((x) => x.done > 0).sort((a, b) => b.done / b.due - a.done / a.due || b.done - a.done)[0] ?? null;
  const sleep = past.map((d) => dayOf(d).sleep?.minutes).filter(Boolean), water = past.map((d) => dayOf(d).water).filter(Boolean);
  return {
    loggedDays: logged.length, pastDays: past.length, best, kept, total: things.reduce((a, t) => a + t.count, 0),
    sleep: { avg: mean(sleep), days: sleep.length }, water: { avg: mean(water), days: water.length },
    mood: dates.map((d) => ({ date: d, value: d <= upTo ? dayOf(d).mood ?? null : null })), moodDays: past.filter((d) => dayOf(d).mood).length,
  };
}
export const fmtMinutes = (m) => { const t = Math.round(m); return `${Math.floor(t / 60)}h${t % 60 ? ` ${t % 60}m` : ''}`; };
export { daysBetween };
