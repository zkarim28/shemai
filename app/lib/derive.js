// Shared read-only maths, so every widget agrees about what "done" means.
import { store } from './store.js';
import { addDays, dateOf, daysBetween, keyOf, todayKey, toMin } from './dates.js';

export const AREAS = [
  { id: 'body', name: 'Body', icon: 'dumbbell' }, { id: 'mind', name: 'Mind', icon: 'brain' },
  { id: 'love', name: 'Love', icon: 'heart' }, { id: 'family', name: 'Family & friends', icon: 'users' },
  { id: 'work', name: 'Work & study', icon: 'briefcase' }, { id: 'money', name: 'Money', icon: 'wallet' },
  { id: 'home', name: 'Home', icon: 'house' }, { id: 'fun', name: 'Fun', icon: 'party-popper' },
];
// Colours are CSS variables, so they follow the theme: background var(--c-work), text var(--c-ink).
export const CATEGORIES = [
  { id: 'work', name: 'Work' }, { id: 'family', name: 'Family' }, { id: 'health', name: 'Health' },
  { id: 'goals', name: 'Goals' }, { id: 'fun', name: 'Fun' }, { id: 'me', name: 'Me' },
];
export const GOALS = { waterGoal: 8, glassMl: 250, sleepGoal: 8, stepGoal: 8000, readGoal: 20, focusGoal: 50 };
/** A number from settings with a sensible default: goalOf('waterGoal') */
export const goalOf = (key, settings = store.get('settings')) => settings[key] ?? GOALS[key];

// The 31st of a short month means its last day; Feb 29 means Feb 28 in ordinary years.
const fitDay = (d, want) => d.getDate() === Math.min(want, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate());
/** Does this event happen on this date? Handles repeats and skipped dates. */
export function occursOn(ev, date) {
  if (date < ev.date || ev.skip?.includes(date)) return false;
  if (date === ev.date) return true;
  const r = ev.repeat;
  if (!r || (r.until && date > r.until)) return false;
  const d = dateOf(date), s = dateOf(ev.date);
  if (r.freq === 'daily') return true;
  if (r.freq === 'weekly') return (r.days?.length ? r.days : [s.getDay()]).includes(d.getDay());
  if (r.freq === 'monthly') return fitDay(d, s.getDate());
  if (r.freq === 'yearly') return d.getMonth() === s.getMonth() && fitDay(d, s.getDate());
  return false;
}
/** Everything planned for a day, in time order; untimed items come last.
 *  -> [{ key, kind: 'event'|'task', id, title, time, minutes, category, done, source }] */
export function planFor(date, events = store.get('events'), tasks = store.get('tasks'), day = store.getDay(date)) {
  const out = events.filter((e) => occursOn(e, date)).map((e) => ({
    key: `e-${e.id}`, kind: 'event', id: e.id, title: e.title, time: e.allDay ? null : e.start ?? null,
    minutes: e.start && e.end ? Math.max(5, toMin(e.end) - toMin(e.start)) : 60, category: e.category ?? 'me', done: !!day.doneEvents?.includes(e.id), source: e,
  }));
  for (const t of tasks) if (t.date === date) out.push({ key: `t-${t.id}`, kind: 'task', id: t.id, title: t.title, time: t.time ?? null, minutes: t.minutes ?? 30, category: t.category ?? 'me', done: !!t.done, source: t });
  return out.sort((a, b) => (a.time ?? '99') < (b.time ?? '99') ? -1 : (a.time ?? '99') > (b.time ?? '99') ? 1 : a.title.localeCompare(b.title));
}
export function togglePlanItem(item, date) {
  if (item.kind === 'task') store.update('tasks', item.id, { done: item.done ? null : new Date().toISOString() });
  else store.patchDay(date, (d) => ({ doneEvents: item.done ? (d.doneEvents ?? []).filter((x) => x !== item.id) : [...(d.doneEvents ?? []), item.id] }));
}
export const habitsOn = (date, habits = store.get('habits')) => habits.filter((h) => !h.archived && (!h.startDate || h.startDate <= date) && (!h.days?.length || h.days.includes(dateOf(date).getDay())));
export const isHabitDone = (id, date) => !!store.getDay(date).habits?.[id];
export const toggleHabit = (id, date) => store.patchDay(date, (d) => ({ habits: { ...d.habits, [id]: !d.habits?.[id] } }));
/** Consecutive scheduled days done, ending today. An unfinished today doesn't break it. */
export function habitStreak(habit, upTo = todayKey()) {
  let n = 0;
  for (let i = 0, d = upTo; i < 1000; i++, d = addDays(d, -1)) {
    if (habit.startDate && d < habit.startDate) break;
    if (habit.days?.length && !habit.days.includes(dateOf(d).getDay())) continue;
    if (isHabitDone(habit.id, d)) n++; else if (d !== upTo) break;
  }
  return n;
}
/** Share of the day finished, each 0..1, or null when nothing was planned. */
export function dayProgress(date) {
  const plan = planFor(date), habits = habitsOn(date), day = store.getDay(date);
  const share = (list, fn) => (list.length ? list.filter(fn).length / list.length : null);
  return {
    plan: share(plan, (p) => p.done), planDone: plan.filter((p) => p.done).length, planTotal: plan.length,
    habits: share(habits, (h) => day.habits?.[h.id]), habitsDone: habits.filter((h) => day.habits?.[h.id]).length, habitsTotal: habits.length,
    water: Math.min(1, (day.water ?? 0) / goalOf('waterGoal')), waterDone: day.water ?? 0, waterTotal: goalOf('waterGoal'),
  };
}
/** Did the user do anything at all that day? Used by the main streak. */
export function wasActive(date) {
  const d = store.getDay(date);
  return !!(d.water || d.mood || d.sleep || d.steps || d.pages || d.journal || d.focusMinutes || d.breaths || d.workouts?.length || d.gratitude?.some(Boolean) || d.doneEvents?.length || Object.values(d.habits ?? {}).some(Boolean))
    || store.get('tasks').some((t) => t.done && (t.date === date || keyOf(new Date(t.done)) === date));
}
export function activeStreak(upTo = todayKey()) {
  let n = wasActive(upTo) ? 1 : 0;
  for (let d = addDays(upTo, -1); wasActive(d) && n < 5000; d = addDays(d, -1)) n++;
  return n;
}
export { daysBetween };
