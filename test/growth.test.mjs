import test from 'node:test';
import assert from 'node:assert/strict';
import { addMonths, challengeProgress, dayThings, goalShare, habitDue, heatLevel, longestRun, lowestArea, moveItem, nextStep, sortGoals, tasksDoneByDay, tickChallenge, weekColumns, weekReport } from '../app/widgets/growth-logic.js';
import { AREA_CATEGORY, CHALLENGES, HABIT_IDEAS, TINY_STEPS, guessHabit } from '../app/widgets/growth-data.js';
// medals.js also holds a component, and that pulls in browser code. Two small stand-ins let it load here.
globalThis.window ??= {}; globalThis.addEventListener ??= () => {};
const { MEDALS, TIERS, earnedKeys, medalMessage, medalStats, nextMedals } = await import('../app/lib/medals.js');
const today = '2026-03-10', day = (date, data) => ({ date, data });

test('a challenge counts days done, never punishes a gap, and can be unticked', () => {
  let c = { days: 3, startDate: '2026-03-01', doneDates: [], finishedAt: null };
  for (const d of ['2026-03-01', '2026-03-04', '2026-03-09']) c = { ...c, ...tickChallenge(c, d, 'now') };
  assert.equal(c.finishedAt, 'now'); assert.equal(challengeProgress(c), 3);
  c = { ...c, ...tickChallenge(c, '2026-03-04', 'later') };
  assert.equal(c.finishedAt, null); assert.deepEqual(c.doneDates, ['2026-03-01', '2026-03-09']);
});
test('longest run survives month ends, clock changes and unsorted input', () => {
  assert.equal(longestRun([]), 0);
  assert.equal(longestRun(['2026-03-01', '2026-02-27', '2026-02-28', '2026-02-28', '2026-03-05']), 3);
  assert.equal(longestRun(['2026-03-07', '2026-03-08', '2026-03-09', '2026-03-28', '2026-03-29', '2026-03-30', '2026-03-31']), 4);
});
test('habits are due only on their days, after they start, and not when put away', () => {
  const h = { id: 'a', days: [2], startDate: '2026-03-03' };
  assert.ok(habitDue(h, '2026-03-10')); assert.ok(!habitDue(h, '2026-03-11')); assert.ok(!habitDue(h, '2026-02-24')); assert.ok(!habitDue({ ...h, archived: true }, '2026-03-10'));
});
test('day totals and heat levels', () => {
  assert.deepEqual(dayThings(), { count: 0, kinds: 0 });
  assert.deepEqual(dayThings({ habits: { a: true, b: false }, water: 3, gratitude: ['', ''], mood: 4 }, 2), { count: 5, kinds: 4 });
  assert.deepEqual([0, 1, 3, 6, 10].map((n) => heatLevel(n)), [0, 1, 2, 3, 4]); assert.equal(heatLevel(0.1, 1), 1); assert.equal(heatLevel(1, 1), 4);
  assert.equal(tasksDoneByDay([{ done: 'x', date: today }, { done: null, date: today }]).get(today), 1);
  const cols = weekColumns(today, 3, 1); assert.equal(cols.length, 3); assert.equal(cols[2][0], '2026-03-09'); assert.ok(cols[2].includes(today));
});
test('goals: next step, share, order, moving', () => {
  const g = { steps: [{ id: 1, done: true }, { id: 2, done: false }] };
  assert.equal(nextStep(g).id, 2); assert.equal(goalShare(g), 0.5); assert.equal(goalShare({ steps: [] }), 0); assert.equal(goalShare({ done: 'x' }), 1);
  assert.deepEqual(sortGoals([{ id: 'n' }, { id: 'b', due: '2026-05-01' }, { id: 'a', due: '2026-04-01' }]).map((x) => x.id), ['a', 'b', 'n']);
  assert.deepEqual(moveItem([1, 2, 3], 0, 1), [2, 1, 3]); assert.deepEqual(moveItem([1, 2], 0, -1), [1, 2]);
});
test('balance: months and the area that needs care', () => {
  assert.equal(addMonths('2026-01', -1), '2025-12'); assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(lowestArea({}), null); assert.equal(lowestArea({ body: 4, mind: 4, love: 9 }, { body: 4, mind: 7 }), 'mind');
});
test('the week report averages only logged days and admits when there is little', () => {
  const dates = ['2026-03-09', '2026-03-10', '2026-03-11', '2026-03-12', '2026-03-13', '2026-03-14', '2026-03-15'], days = { '2026-03-09': { water: 4, sleep: { minutes: 420 }, habits: { h: true } } };
  const run = (upTo) => weekReport({ dates, upTo, dayOf: (d) => days[d] ?? {}, habits: [{ id: 'h', name: 'H', days: [] }], tasks: [] });
  let r = run(today); assert.equal(r.loggedDays, 1); assert.equal(r.best, null); assert.equal(r.water.avg, 4); assert.equal(r.water.days, 1); assert.equal(r.kept.due, 2);
  days['2026-03-10'] = { mood: 5, water: 8 }; r = run(today);
  assert.equal(r.best.date, '2026-03-09'); assert.equal(r.water.avg, 6); assert.equal(r.mood[1].value, 5);
  assert.equal(run('2026-03-01').pastDays, 0);
});
test('starter content is complete and well formed', () => {
  assert.ok(HABIT_IDEAS.length >= 30); assert.ok(CHALLENGES.length >= 24); assert.equal(new Set(CHALLENGES.map((c) => c.key)).size, CHALLENGES.length);
  for (const c of CHALLENGES) assert.ok([7, 14, 21, 30].includes(c.days) && ['easy', 'steady', 'bold'].includes(c.level) && TINY_STEPS[c.area]);
  assert.deepEqual(Object.keys(TINY_STEPS), Object.keys(AREA_CATEGORY)); assert.equal(guessHabit('Drink more water').icon, 'glass-water'); assert.equal(guessHabit('zzz').icon, 'paw-print');
});

test('medals: enough of them, unique, each tied to a real number', () => {
  assert.ok(MEDALS.length >= 40); assert.equal(new Set(MEDALS.map((m) => m.key)).size, MEDALS.length); assert.equal(new Set(MEDALS.map((m) => m.name)).size, MEDALS.length);
  const stats = medalStats({ today }); for (const m of MEDALS) { assert.equal(stats[m.stat], 0, m.key); assert.ok(TIERS.some((t) => t.id === m.tier)); }
  assert.deepEqual(earnedKeys(stats), []);
});
test('medals: streaks, habit runs and full days from real records', () => {
  const habits = [{ id: 'h', days: [], startDate: '2026-03-01' }, { id: 'tue', days: [2], startDate: '2026-03-01' }];
  const days = [day('2026-03-01', { habits: { h: true } }), day('2026-03-02', { habits: { h: true } }), day('2026-03-03', { habits: { h: true, tue: true } }), day('2026-03-09', { habits: { h: true }, water: 8, sleep: { minutes: 480 } }), day('2026-03-11', { mood: 5 })];
  const s = medalStats({ today, days, habits });
  assert.equal(s.habitTicks, 5); assert.equal(s.bestHabitRun, 3); assert.equal(s.bestStreak, 3); assert.equal(s.perfectDays, 4); assert.equal(s.waterDays, 1); assert.equal(s.sleepGoalDays, 1);
  assert.equal(s.moodDays, 0, 'days ahead of today do not count');
  assert.equal(s.comebacks, 0); assert.equal(medalStats({ today, days: [day('2026-02-01', { mood: 3 }), day(today, { mood: 3 })] }).comebacks, 1);
  assert.ok(earnedKeys(s).includes('three-sunbeams')); assert.ok(!earnedKeys(s).includes('week-of-sun'));
});
test('medals: what is next leaves out bells already earned, and many arrive as one message', () => {
  const s = medalStats({ today, days: [day(today, { mood: 3 })] }), next = nextMedals(s, new Set(['whisker-check']));
  assert.ok(!next.some((x) => x.medal.key === 'whisker-check')); assert.ok(next[0].share >= next.at(-1).share); assert.ok(next.every((x) => x.share < 1));
  assert.match(medalMessage(['first-paw']), /First paw/); assert.match(medalMessage(['first-paw', 'full-bowl', 'big-stretch']), /^3 new bells/);
});
