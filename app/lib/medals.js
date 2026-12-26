// Bells for Shemai's collar. Every bell is "a number reached a target", worked out from what is
// already saved. Bells are only ever added: nothing here removes one.
import { useEffect, useRef, toast } from './ui.js';
import { store, useCollection, useDays, useNotes, useObject } from './store.js';
import { addDays, dateOf, daysBetween, todayKey } from './dates.js';
import { goalOf } from './derive.js';
import { dayThings, longestRun, tasksDoneByDay } from '../widgets/growth-logic.js';

export const TIERS = [
  { id: 'copper', name: 'Copper', text: 'For beginnings.' }, { id: 'silver', name: 'Silver', text: 'For coming back again and again.' },
  { id: 'gold', name: 'Gold', text: 'For things that took a season.' }, { id: 'moon', name: 'Moonstone', text: 'Rare. For the long, quiet work.' },
];
const m = (tier, key, name, icon, stat, target, about) => ({ tier, key, name, icon, stat, target, about });
/** key is permanent: it is the id saved in people's folders. */
export const MEDALS = [
  m('copper', 'first-paw', 'First paw', 'paw-print', 'habitTicks', 1, 'Tick a habit for the first time.'),
  m('copper', 'off-the-table', 'Off the table', 'check', 'planDone', 1, 'Finish one thing on your plan.'),
  m('copper', 'full-bowl', 'Full bowl', 'droplet', 'waterDays', 1, 'Reach your water goal in a day.'),
  m('copper', 'soft-landing', 'Soft landing', 'bed', 'sleepNights', 1, 'Log a night of sleep.'),
  m('copper', 'whisker-check', 'Whisker check', 'smile', 'moodDays', 1, 'Note how you feel.'),
  m('copper', 'small-purr', 'Small purr', 'heart', 'gratitudeDays', 1, 'Write down something good.'),
  m('copper', 'ink-on-paws', 'Ink on the paws', 'notebook-pen', 'journalDays', 1, 'Write your first journal entry.'),
  m('copper', 'slow-blink', 'Slow blink', 'wind', 'breathMinutes', 3, 'Breathe quietly for three minutes in all.'),
  m('copper', 'big-stretch', 'Big stretch', 'dumbbell', 'workouts', 1, 'Log a workout.'),
  m('copper', 'good-box', 'A good box', 'target', 'goalsMade', 1, 'Set a goal. Every cat needs a box to aim for.'),
  m('copper', 'curious-nose', 'Curious nose', 'compass', 'sidequests', 1, 'Finish a side quest.'),
  m('copper', 'paper-nest', 'Paper nest', 'sticky-note', 'notes', 3, 'Keep three notes.'),
  m('copper', 'back-on-the-sill', 'Back on the sill', 'house', 'comebacks', 1, 'Return after a week or more away. Welcome back.'),
  m('copper', 'three-sunbeams', 'Three sunbeams', 'sun', 'bestStreak', 3, 'Show up three days in a row.'),
  m('copper', 'eight-petals', 'Eight petals', 'flower-2', 'balanceMonths', 1, 'Rate all eight areas of life in one month.'),
  m('copper', 'weekly-paper', 'The weekly paper', 'file-text', 'checkins', 1, 'Do a weekly check-in.'),

  m('silver', 'week-of-sun', 'A week of sun', 'calendar-check', 'bestStreak', 7, 'Show up seven days in a row.'),
  m('silver', 'steady-tail', 'Steady tail', 'repeat', 'bestHabitRun', 7, 'Keep one habit seven times running.'),
  m('silver', 'clean-whiskers', 'Clean whiskers', 'sparkles', 'perfectDays', 5, 'Finish every habit of the day, on five days.'),
  m('silver', 'fifty-paws', 'Fifty little paws', 'footprints', 'habitTicks', 50, 'Tick habits fifty times.'),
  m('silver', 'clear-shelf', 'Clear shelf', 'list-checks', 'planDone', 50, 'Finish fifty things on your plan.'),
  m('silver', 'river-cat', 'River cat', 'waves', 'waterDays', 14, 'Reach your water goal on fourteen days.'),
  m('silver', 'deep-nap', 'Deep nap', 'moon', 'sleepGoalDays', 10, 'Sleep as long as you hoped on ten nights.'),
  m('silver', 'weather-watcher', 'Weather watcher', 'cloud-sun', 'moodDays', 30, 'Note your mood on thirty days.'),
  m('silver', 'warm-lap', 'Warm lap', 'hand-heart', 'gratitudeDays', 14, 'Write down good things on fourteen days.'),
  m('silver', 'lamplight', 'Lamplight', 'lamp', 'journalDays', 14, 'Write in your journal on fourteen days.'),
  m('silver', 'page-turner', 'Page batter', 'book-open', 'pages', 300, 'Read three hundred pages.'),
  m('silver', 'last-page', 'Last page', 'book', 'booksDone', 1, 'Finish a book.'),
  m('silver', 'unblinking', 'Unblinking', 'timer', 'focusMinutes', 600, 'Spend ten hours in focus.'),
  m('silver', 'dare-taken', 'Dare taken', 'flag', 'challengesDone', 1, 'Finish a challenge.'),
  m('silver', 'box-conquered', 'Box conquered', 'trophy', 'goalsDone', 1, 'Finish a goal.'),
  m('silver', 'stepping-stones', 'Stepping stones', 'mountain', 'stepsDone', 20, 'Tick twenty small steps towards your goals.'),
  m('silver', 'head-bump', 'Head bump', 'users', 'touches', 10, 'Get in touch with your people ten times.'),
  m('silver', 'many-lives', 'Many lives in a day', 'rainbow', 'bestKinds', 8, 'Log eight different kinds of things in one day.'),

  m('gold', 'moon-cycle', 'Full moon', 'moon-star', 'bestStreak', 30, 'Show up thirty days in a row.'),
  m('gold', 'worn-path', 'A worn path', 'map', 'bestHabitRun', 30, 'Keep one habit thirty times running.'),
  m('gold', 'five-hundred-paws', 'Five hundred paws', 'paw-print', 'habitTicks', 500, 'Tick habits five hundred times.'),
  m('gold', 'spotless', 'Spotless', 'sparkle', 'perfectDays', 30, 'Finish every habit of the day, on thirty days.'),
  m('gold', 'tower-of-boxes', 'Tower of boxes', 'archive', 'planDone', 300, 'Finish three hundred things on your plan.'),
  m('gold', 'still-water', 'Still water', 'droplets', 'waterDays', 60, 'Reach your water goal on sixty days.'),
  m('gold', 'dream-keeper', 'Dream keeper', 'cloud', 'sleepNights', 90, 'Log ninety nights of sleep.'),
  m('gold', 'long-story', 'The long story', 'book-open-text', 'journalDays', 75, 'Write in your journal on seventy-five days.'),
  m('gold', 'five-dares', 'Five dares', 'flame', 'challengesDone', 5, 'Finish five challenges.'),
  m('gold', 'strong-legs', 'Rooftop legs', 'activity', 'workouts', 50, 'Log fifty workouts.'),
  m('gold', 'library-cat', 'Library cat', 'library', 'booksDone', 10, 'Finish ten books.'),
  m('gold', 'half-a-year-of-petals', 'Six months of petals', 'flower', 'balanceMonths', 6, 'Rate all eight areas of life in six different months.'),

  m('moon', 'hundred-suns', 'A hundred suns', 'sunrise', 'bestStreak', 100, 'Show up a hundred days in a row.'),
  m('moon', 'second-nature', 'Second nature', 'leaf', 'bestHabitRun', 100, 'Keep one habit a hundred times running.'),
  m('moon', 'four-seasons', 'Four seasons', 'snowflake', 'activeDays', 365, 'Log something on 365 different days.'),
  m('moon', 'nine-goals', 'Nine lives, nine goals', 'crown', 'goalsDone', 9, 'Finish nine goals.'),
  m('moon', 'night-library', 'Ten thousand pages', 'bookmark', 'pages', 10000, 'Read ten thousand pages.'),
  m('moon', 'whole-year-of-weeks', 'Fifty-two papers', 'calendar-heart', 'checkins', 52, 'Do fifty-two weekly check-ins.'),
];
export const medalByKey = new Map(MEDALS.map((x) => [x.key, x]));

/** All the numbers bells are based on. Takes plain records (deleted ones already left out). */
export function medalStats({ days = [], tasks = [], habits = [], challenges = [], goals = [], balance = [], checkins = [], books = [], notes = [], people = [], today, waterGoal = 8, sleepGoal = 8 }) {
  const past = days.filter((d) => d.date <= today), byDate = new Map(past.map((d) => [d.date, d.data])), done = tasksDoneByDay(tasks);
  const s = { habitTicks: 0, waterDays: 0, sleepNights: 0, sleepGoalDays: 0, moodDays: 0, gratitudeDays: 0, journalDays: 0, breathMinutes: 0, workouts: 0, sidequests: 0, pages: 0, focusMinutes: 0, bestKinds: 0, perfectDays: 0, bestHabitRun: 0, comebacks: 0 };
  s.planDone = tasks.filter((t) => t.done).length;
  const active = new Set(tasks.filter((t) => t.done && t.date && t.date <= today).map((t) => t.date));
  for (const { date, data: d } of past) {
    const things = dayThings(d, done.get(date) ?? 0);
    if (things.count) active.add(date);
    s.bestKinds = Math.max(s.bestKinds, things.kinds);
    s.habitTicks += Object.values(d.habits ?? {}).filter(Boolean).length; s.planDone += d.doneEvents?.length ?? 0;
    s.waterDays += +((d.water ?? 0) >= waterGoal); s.sleepNights += +!!d.sleep?.minutes; s.sleepGoalDays += +((d.sleep?.minutes ?? 0) >= sleepGoal * 60);
    s.moodDays += +!!d.mood; s.gratitudeDays += +!!d.gratitude?.some(Boolean); s.journalDays += +!!d.journal?.trim?.();
    s.breathMinutes += d.breaths || 0; s.workouts += d.workouts?.length ?? 0; s.sidequests += +!!d.sidequest?.done; s.pages += d.pages || 0; s.focusMinutes += d.focusMinutes || 0;
  }
  const dates = [...active].sort();
  s.activeDays = dates.length; s.bestStreak = longestRun(dates);
  for (let i = 1; i < dates.length; i++) if (daysBetween(dates[i - 1], dates[i]) > 7) s.comebacks++;

  // One walk over the calendar for habit runs and full days. An unfinished today never breaks a run.
  const live = habits.map((h) => ({ h, run: 0 }));
  if (past.length && live.length) {
    let week = dateOf(past[0].date).getDay();
    for (let d = past[0].date; d <= today; d = addDays(d, 1), week = (week + 1) % 7) {
      const ticks = byDate.get(d)?.habits; let due = 0, kept = 0;
      for (const x of live) {
        if ((x.h.startDate && d < x.h.startDate) || (x.h.days?.length && !x.h.days.includes(week))) continue;
        if (!x.h.archived) due++;
        if (ticks?.[x.h.id]) { if (!x.h.archived) kept++; s.bestHabitRun = Math.max(s.bestHabitRun, ++x.run); } else if (d !== today) x.run = 0;
      }
      if (due > 0 && kept === due) s.perfectDays++;
    }
  }
  s.challengesDone = challenges.filter((c) => c.finishedAt).length;
  s.goalsMade = goals.length; s.goalsDone = goals.filter((g) => g.done).length; s.stepsDone = goals.reduce((n, g) => n + (g.steps?.filter((x) => x.done).length ?? 0), 0);
  s.balanceMonths = balance.filter((b) => Object.values(b.scores ?? {}).filter(Boolean).length >= 8).length;
  s.checkins = checkins.filter((c) => c.energy || c.stress || c.meTime || c.word || c.win).length;
  s.booksDone = books.filter((b) => b.status === 'done').length; s.notes = notes.length;
  s.touches = people.reduce((n, p) => n + (p.touches?.length ?? 0), 0);
  return s;
}
/** Keys of every bell these numbers have reached. */
export const earnedKeys = (stats) => MEDALS.filter((x) => (stats[x.stat] ?? 0) >= x.target).map((x) => x.key);
/** What is left to earn, nearest first: [{ medal, value, share }] */
export function nextMedals(stats, have) {
  return MEDALS.filter((x) => !have.has(x.key)).map((medal, i) => { const value = Math.min(stats[medal.stat] ?? 0, medal.target); return { medal, value, share: value / medal.target, i }; }).filter((x) => x.share < 1)
    .sort((a, b) => b.share - a.share || a.i - b.i);
}
/** One line however many bells arrive at once, so an import or a first visit stays calm. */
export function medalMessage(keys) {
  const names = keys.map((k) => medalByKey.get(k)?.name).filter(Boolean);
  if (names.length === 1) return `A new bell for the collar: ${names[0]}`;
  if (names.length === 2) return `Two new bells: ${names[0]} and ${names[1]}`;
  return `${names.length} new bells are waiting in your collection`;
}

export function readStats() {
  const get = store.get, settings = get('settings');
  return medalStats({ days: store.allDays(), tasks: get('tasks'), habits: get('habits'), challenges: get('challenges'), goals: get('goals'), balance: get('balance'), checkins: get('checkins'), books: get('books'), notes: store.notes(), people: get('people'), today: todayKey(), waterGoal: goalOf('waterGoal', settings), sleepGoal: goalOf('sleepGoal', settings) });
}
/** Awards whatever has been reached and is not on file yet. Returns the new keys. */
export function awardMedals() {
  const fresh = earnedKeys(readStats()).filter((k) => !store.has('medals', k)), earnedAt = new Date().toISOString();
  for (const key of fresh) store.add('medals', { id: key, key, earnedAt });
  return fresh;
}

/** Sits quietly in the page. Waits for a pause in what someone is doing, then checks once. */
export function MedalWatcher() {
  const timer = useRef();
  useDays([]); useNotes(); useObject('settings');
  for (const n of WATCHED) useCollection(n);
  useEffect(() => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { const fresh = awardMedals(); if (fresh.length) toast(medalMessage(fresh), { ms: 5000 }); }, 1600);
  });
  useEffect(() => () => clearTimeout(timer.current), []);
  return null;
}
const WATCHED = ['tasks', 'habits', 'challenges', 'goals', 'balance', 'checkins', 'books', 'people'];
