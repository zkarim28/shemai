import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry } from '../app/lib/parse.js';

const TODAY = '2026-12-26'; // a Saturday
const p = (text, opts) => parseEntry(text, { today: TODAY, ...opts });
/** Checks only the fields given. */
const is = (text, want, opts) => { const got = p(text, opts); for (const [k, v] of Object.entries(want)) assert.deepEqual(got[k], v, `"${text}" ${k}: got ${JSON.stringify(got[k])}, wanted ${JSON.stringify(v)}`); };
const task = (text, title = text, date = null, opts) => is(text, { kind: 'task', title, date, start: null, end: null, repeat: null, allDay: false }, opts);
const event = (text, title, date, start, end, extra = {}, opts) => is(text, { kind: 'event', title, date, start, end, allDay: !start, ...extra }, opts);
const weekly = (...days) => ({ repeat: { freq: 'weekly', days, until: null } });
const rep = (freq, until = null) => ({ repeat: { freq, days: [], until } });

test('everyday entries', () => {
  event('dentist tue 4pm', 'dentist', '2026-12-29', '16:00', '17:00', { category: 'health', repeat: null });
  event('team call tomorrow 11:30-12', 'team call', '2026-12-27', '11:30', '12:00', { minutes: 30, category: 'work' });
  event('pilates every mon wed 8am', 'pilates', '2026-12-28', '08:00', '09:00', weekly(1, 3));
  event("mom's birthday dec 20", "mom's birthday", '2027-12-20', null, null, { ...rep('yearly'), category: 'family' });
  event('gym daily 7am', 'gym', TODAY, '07:00', '08:00', rep('daily'));
  event('pay rent every month on the 1st', 'pay rent', '2027-01-01', null, null, rep('monthly'));
  event('call grandma sunday 6pm for 30 min', 'call grandma', '2026-12-27', '18:00', '18:30', { minutes: 30 });
  task('buy flowers');
});

test('titles that look like dates and times are left alone', () => {
  for (const t of ['read chapter 4', 'may call Sam', 'march budget', 'buy 2 lamps', '5 monday blues songs', 'read 1984', 'read chapters 3-5', 'buy 1/2 lb butter',
    "pack tomorrow's lunch", 'buy sun cream', 'lie in the sun', 'sat exam prep', 'watch 9 to 5', 'look at 3 houses', 'fix the monday report', 'open 24/7', 'buy midnight snacks',
    'black friday shopping list', '1:1 notes', 'spend $4.50', 'second draft', 'the 1st draft', 'call 555-1234', 'wait until friday', 'buy everyday shoes', 'weekly report', 'top 5 march songs',
    'march 5 miles', 'size 9-10 shoes', 'buy size 7 shoes', 'plan mon-fri menu', 'water plants every other day', 'one day at a time']) task(t);
});

test('nothing typed is ever lost', () => {
  event('water plants every other monday 8am', 'water plants every other monday', TODAY, '08:00', '09:00', { repeat: null });
  event('weekly review friday 4pm', 'weekly review', '2027-01-01', '16:00', '17:00', weekly(5));
  task('trip dec 28-30', 'trip dec 28-30', '2026-12-28');
  task('move friday meeting to monday', 'move friday meeting to monday', '2026-12-28');
  is('tomorrow 4pm', { title: 'tomorrow 4pm', named: false, date: '2026-12-27', start: '16:00' });
  is('party 10pm-2am', { title: 'party', start: '22:00', end: '23:59', notes: 'Ends at 02:00 the next day.' });
  is('buy yarn #cats', { title: 'buy yarn #cats' });
  is('🎂 party sat 6pm', { title: '🎂 party', date: TODAY });
  is('ミーティング tomorrow 3pm', { title: 'ミーティング', start: '15:00' });
  is('', { title: '', kind: 'task' });
  is('  spaced   out  ', { title: 'spaced out' });
});

test('days', () => {
  task('buy milk today', 'buy milk', TODAY);
  task('call bank tomorrow', 'call bank', '2026-12-27');
  task('submit essay by friday', 'submit essay', '2027-01-01');
  task('clean desk in 3 days', 'clean desk', '2026-12-29');
  task('renew pass in two weeks', 'renew pass', '2027-01-09');
  task('passport jan 5 2027', 'passport', '2027-01-05');
  task('passport 5 january', 'passport', '2027-01-05');
  task('passport on the 5th of jan', 'passport', '2027-01-05');
  task('fireworks 12/31', 'fireworks', '2026-12-31');
  task('renew 2027-03-01', 'renew', '2027-03-01');
  task('tuesday trash out', 'trash out', '2026-12-29');
  task('return books on the 15th', 'return books', '2027-01-15');
  task('call bank next week', 'call bank', '2026-12-28');
  task('hike this weekend', 'hike', TODAY);
  task('call mum day after tomorrow', 'call mum', '2026-12-28');
  task('trip may 5', 'trip', '2027-05-05');
  is('call sam, tomorrow', { title: 'call sam' });
});

test('weekday names', () => {
  task('swim saturday', 'swim', TODAY);                 // said on a Saturday: today
  task('swim next saturday', 'swim', '2027-01-02');
  task('swim this saturday', 'swim', TODAY);
  task('plan next monday', 'plan', '2026-12-28');
  is('plan next friday', { date: '2027-01-01' }, { today: '2026-12-23' });
  is('plan friday', { date: '2026-12-25' }, { today: '2026-12-23' });
  is('swim sat 9am', { date: '2027-01-02' }, { now: '15:00' }); // already gone today
  is('swim sat 5pm', { date: TODAY }, { now: '15:00' });
  event('dentist tuesday downtown 4pm', 'dentist downtown', '2026-12-29', '16:00', '17:00');
});

test('year rollover and leap days', () => {
  is('a jan 5', { date: '2027-01-05' });
  is('a dec 26', { date: TODAY });
  is('a dec 25', { date: '2027-12-25' });
  is('a tomorrow', { date: '2027-01-01' }, { today: '2026-12-31' });
  is('a feb 29', { date: '2028-02-29' });
  is('a feb 30', { title: 'a feb 30', date: null });
  is('a in 2 months', { date: '2027-02-28' }, { today: '2026-12-31' });
  is('a next month', { date: '2027-01-01' });
});

test('times', () => {
  is('a 12am', { start: '00:00', end: '01:00' });
  is('a 12pm', { start: '12:00' });
  is('a 12:30am', { start: '00:30' });
  is('lunch at noon', { title: 'lunch', start: '12:00' });
  is('lunch noon tomorrow', { title: 'lunch', start: '12:00', date: '2026-12-27' });
  is('fireworks dec 31 midnight', { title: 'fireworks', start: '00:00', date: '2027-01-01' });
  is('standup at 9', { title: 'standup', start: '09:00' });
  is('coffee at 3', { start: '15:00' });
  is('dinner at 7', { start: '19:00' });
  is('run at 6', { start: '06:00' });
  is('meet at 9 with Sam', { title: 'meet with Sam', start: '09:00' });
  is('tea 4:30', { start: '16:30' });
  is('tea 4:30', { start: '04:30' }, { h24: true });
  is('tea 16:30', { start: '16:30' });
  is('tea 04:30', { start: '04:30' });
  is('tea 5 p.m.', { title: 'tea', start: '17:00' });
  is('tea 7.30pm', { start: '19:30' });
  is('late 11:30pm', { start: '23:30', end: '23:59' });
  is('gym friday 7', { title: 'gym', start: '07:00', date: '2027-01-01' });
  is('5k saturday 8am', { title: '5k', start: '08:00', date: TODAY });
  is('oven in 30 min', { title: 'oven', start: '15:10', date: TODAY }, { now: '14:40' });
});

test('ranges and lengths', () => {
  is('work mon-fri 9-5', { title: 'work', start: '09:00', end: '17:00', date: '2026-12-28', ...weekly(1, 2, 3, 4, 5) });
  is('lunch 11-1pm', { start: '11:00', end: '13:00' });
  is('class 9-11am', { start: '09:00', end: '11:00' });
  is('class 3pm to 4:30', { start: '15:00', end: '16:30' });
  is('class from 2 to 4', { start: '14:00', end: '16:00' });
  is('class between 2pm and 4pm', { title: 'class', start: '14:00', end: '16:00' });
  is('work 9-5 monday', { title: 'work', start: '09:00', end: '17:00', date: '2026-12-28' });
  is('meeting from 10 to 11 tuesday', { title: 'meeting', start: '10:00', end: '11:00' });
  task('read chapters 3-5 friday', 'read chapters 3-5', '2027-01-01');
  is('every day at 8 take meds', { title: 'take meds', start: '08:00' });
  is('party 9pm-midnight', { start: '21:00', end: '23:59', notes: '' });
  is('call 2pm for an hour and a half', { title: 'call', end: '15:30' });
  is('call 2pm for 1h30', { title: 'call', end: '15:30' });
  is('call 2pm 45min', { title: 'call', end: '14:45' });
  is('read for 20 minutes', { kind: 'task', title: 'read', minutes: 20 });
  is('run 30 min', { kind: 'task', title: 'run 30 min' });
});

test('parts of the day', () => {
  is('movie tonight', { kind: 'event', title: 'movie', date: TODAY, start: '20:00' });
  is('call tonight at 9', { title: 'call', start: '21:00' });
  is('coffee tomorrow morning', { title: 'coffee', date: '2026-12-27', start: '09:00' });
  is('vitamins every morning', { title: 'vitamins', start: '09:00', ...rep('daily') });
  is('dinner friday evening 7:30', { title: 'dinner', date: '2027-01-01', start: '19:30' });
  is('wake at 8 in the morning', { title: 'wake', start: '08:00' });
});

test('repeats', () => {
  is('yoga every tue, thu and sat 7pm', { title: 'yoga', date: TODAY, ...weekly(2, 4, 6) });
  is('yoga mondays 7pm', { title: 'yoga', date: '2026-12-28', ...weekly(1) });
  is('standup every weekday 9:15', { title: 'standup', date: '2026-12-28', ...weekly(1, 2, 3, 4, 5) });
  is('pancakes weekends', { title: 'pancakes', allDay: true, ...weekly(0, 6) });
  is('call home every week friday 6pm', { title: 'call home', date: '2027-01-01', ...weekly(5) });
  is('review every week', { title: 'review', date: TODAY, ...weekly(6) });
  is('rent on the 1st of every month', { title: 'rent', date: '2027-01-01', ...rep('monthly') });
  is('rent every 15th', { title: 'rent', date: '2027-01-15', ...rep('monthly') });
  is('tax every apr 15', { title: 'tax', date: '2027-04-15', ...rep('yearly') });
  is('gym daily 7am until jan 30', { title: 'gym', ...rep('daily', '2027-01-30') });
  is('gym daily 7am for 2 weeks', { title: 'gym', ...rep('daily', '2027-01-08') });
  is('daily standup 9am', { title: 'daily standup', ...rep('daily') });
  is('swim every monday starting jan 5', { title: 'swim', date: '2027-01-11', ...weekly(1) });
  is('our anniversary june 3', { title: 'our anniversary', date: '2027-06-03', ...rep('yearly') });
  task("buy gift for mom's birthday jan 20", "buy gift for mom's birthday", '2027-01-20');
  task('birthday party jan 20', 'birthday party', '2027-01-20');
});

test('categories', () => {
  is('sort receipts #work', { title: 'sort receipts', category: 'work', kind: 'task' });
  is('#Fun mini golf fri 5pm', { title: 'mini golf', category: 'fun' });
  is('dinner with Ana #me', { category: 'me' });
  is('water the plants', { category: 'me' });
});

test('the viewed day is used when none is said', () => {
  is('gym 7am', { date: '2027-01-03', dated: false }, { on: '2027-01-03' });
  is('gym tomorrow 7am', { date: '2026-12-27', dated: true }, { on: '2027-01-03' });
  is('buy flowers', { date: null }, { on: '2027-01-03' });
});
