// Turns "dentist tue 4pm" into a plan. Plain pattern matching, no DOM and no network.
// Rule of thumb: when a word might belong to the title, it stays in the title.
import { addDays, dateOf, fromMin, toMin, weekStartOf } from './dates.js';

const TAKEN = '\u0001'; // understood, so removed from the title
const KEPT = '\u0002';  // stays in the title, but nothing else may read it as a date or time
const MONTH = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DAY = '(?:(?:mon|tues|wednes|thurs|fri|satur|sun)days?|mon|tues?|weds?|thu(?:rs?)?|fri|sat|sun)';
const PART = '(morning|afternoon|evening|night)';
const COUNT = '(\\d{1,3}|an?|one|two|three|four|five|six|seven|eight|nine|ten)';
const LEAD = '(?:(on|by|due on|due by|due|for|starting on|starting|beginning)\\s+)?';
const TIME = '(?:(\\d{1,2})(?:([:.])(\\d{2}))?(?:\\s?([ap])\\.?m\\b\\.?)?|(noon|midday|midnight))';
const PRE = "(?<![\\w'’$€£.:/#–-])", POST = "(?![\\w'’])";
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const PART_TIME = { morning: '09:00', afternoon: '14:00', evening: '18:00', night: '20:00' };
const FREQ = { day: 'daily', daily: 'daily', week: 'weekly', weekly: 'weekly', month: 'monthly', monthly: 'monthly', year: 'yearly', yearly: 'yearly', annually: 'yearly' };
const CATEGORY_IDS = ['work', 'family', 'health', 'goals', 'fun', 'me'];
const HINTS = [
  ['work', /\b(meetings?|stand-?up|clients?|team|deadline|interview|presentation|invoice|office|boss|manager|shift|homework|lecture|exam|essay|class|study|seminar|report)\b/i],
  ['health', /\b(dentist|doctor|dr|gym|run|yoga|pilates|workout|physio|therapy|therapist|vitamins?|medicine|meds|swim|walk|hike|checkup|check-up|optician|vet|stretch|spin|dance)\b/i],
  ['family', /\b(mom|mum|mama|dad|papa|grandma|granny|grandpa|nana|sister|brother|kids?|son|daughter|aunt|uncle|cousin|family|birthday|b-?day|anniversary)\b/i],
  ['fun', /\b(party|movie|cinema|concert|drinks|brunch|dinner|lunch|game|picnic|museum|festival|karaoke|beach|trip|date night)\b/i],
  ['goals', /\b(practi[cs]e|goals?|course|lesson|learn|budget|savings?|portfolio)\b/i],
];
const EVENING_THINGS = /\b(dinner|party|movie|cinema|drinks|club|concert|gig|show|date night|theat(?:er|re)|bedtime)\b/i;
const MORNING_THINGS = /\b(breakfast|sunrise|wake up|run|jog)\b/i;
const UNITS = /^\s*(?:miles?|km|kms|people|times|minutes?|mins?|hours?|days?|weeks?|steps|laps|cups?|lbs?|tsp|tbsp|teaspoons?|tablespoons?|of|off|price|marathon|songs?|items?|things)\b/i;

const NUMBERED = /\b(?:chapters?|ch|pages?|pp?|sizes?|ages?|rooms?|units?|parts?|episodes?|levels?|lessons?|numbers?|nos?|weeks?|steps?|questions?|problems?|exercises?)\.?\s*$/i;

const pad = (n) => String(n).padStart(2, '0');
const count = (w) => WORDS[w.toLowerCase()] ?? Number(w);
const dow = (key) => dateOf(key).getDay();
const dayIndex = (w) => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(w.slice(0, 3).toLowerCase());
const monthIndex = (w) => 'janfebmaraprmayjunjulaugsepoctnovdec'.indexOf(w.slice(0, 3).toLowerCase()) / 3 + 1;
const valid = (y, m, d) => m >= 1 && m <= 12 && d >= 1 && d <= new Date(y, m, 0).getDate();
const key = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const daysIn = (text) => [...new Set((text.match(new RegExp(DAY, 'gi')) ?? []).map(dayIndex))].sort((a, b) => a - b);

/** The next date with this month and day, today included. */
function upcoming(today, m, d, year) {
  if (year) { const y = year < 100 ? 2000 + year : year; return valid(y, m, d) ? key(y, m, d) : null; }
  for (let y = Number(today.slice(0, 4)), n = 0; n < 9; n++, y++) if (valid(y, m, d) && key(y, m, d) >= today) return key(y, m, d);
  return null;
}
/** The next month that has this day number. */
function upcomingDay(today, d) {
  let [y, m] = today.split('-').map(Number);
  for (let n = 0; n < 13; n++) { if (valid(y, m, d) && key(y, m, d) >= today) return key(y, m, d); if (++m > 12) { m = 1; y++; } }
  return null;
}
function addMonths(from, n) {
  const [y, m, d] = from.split('-').map(Number), t = new Date(y, m - 1 + n, 1);
  return key(t.getFullYear(), t.getMonth() + 1, Math.min(d, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
}

/** A clock reading from the five groups of TIME, or null when it can't be one. */
function clock(m, i) {
  const [h, sep, mm, half, word] = m.slice(i, i + 5);
  if (word) return { word: word.toLowerCase(), explicit: true };
  if (h === undefined) return null;
  const hour = Number(h), min = Number(mm ?? 0);
  if (min > 59 || hour > 23 || (half && (hour < 1 || hour > 12)) || (sep === '.' && !half)) return null;
  return { hour, min, half: half?.toLowerCase(), literal: h.length === 2 && h[0] === '0', colon: sep === ':', explicit: !!half || sep === ':' };
}

/**
 * parseEntry('dentist tue 4pm', { today: '2026-12-26' })
 * h24: read "4:30" as written instead of guessing pm. now: 'HH:MM', so times already gone can roll on.
 * on: the day to use when none is mentioned (default today).
 * -> { kind, title, date, start, end, minutes, category, repeat, allDay, dated, notes }
 */
export function parseEntry(text, { today, h24 = false, now = null, on = today }) {
  const raw = String(text ?? '').replace(/[\u0001\u0002]/g, '').replace(/\s+/g, ' ').trim();
  let s = raw, category = null, minutes = null, from = null, to = null, part = null, repeat = null, picked = null, shift = 0;
  const mask = (i, len, how = TAKEN) => { s = s.slice(0, i) + s.slice(i, i + len).replace(/\S/g, how).replace(/ /g, how) + s.slice(i + len); };
  /** Runs fn on each match until one is accepted: true removes the words, 'keep' leaves them in the title. */
  const find = (pattern, fn) => { for (const m of s.matchAll(new RegExp(pattern, 'gi'))) { const r = fn(m, m.index + m[0].length); if (r) { mask(m.index, m[0].length, r === 'keep' ? KEPT : TAKEN); return true; } } return false; };
  const ends = (i) => /^\s*(?:$|[,;.!?)\u0001])/.test(s.slice(i));
  const timeNext = (i) => /^\s*(?:at\s+|@\s*)?\d{1,2}(?:\s*[-–]\s*\d{1,2})?\s*(?:$|[,;\u0001])/i.test(s.slice(i));
  const soft = (i) => ends(i) || /^\s*(?:with|at|from|for|in|on|about|@)(?!\w)/i.test(s.slice(i));

  // --- category
  find(`(?<!\\S)#(${CATEGORY_IDS.join('|')})(?![\\w-])`, (m) => { category = m[1].toLowerCase(); return true; });

  // --- how long
  const LONG = '(?:(\\d{1,3}(?:\\.\\d+)?)\\s?(hours?|hrs?|h|minutes?|mins?|m)(?:\\s?(?:and\\s)?(\\d{1,2})\\s?(?:minutes?|mins?|m)?)?)';
  const length = (n, unit, extra) => Math.round(/^h/i.test(unit) ? n * 60 + Number(extra ?? 0) : Number(n));
  find(`${PRE}for\\s+(?:${LONG}|(half an hour|an hour and a half|an? hour))${POST}`, (m) => {
    const n = m[4] ? { half: 30, 'an hour and a half': 90 }[/^half/i.test(m[4]) ? 'half' : m[4].toLowerCase()] ?? 60 : length(m[1], m[2], m[3]);
    if (n < 1 || n > 1439) return false;
    minutes = n; return true;
  });

  // --- clear times: "4pm", "11:30-12", "noon"
  const span = (m, i, after) => {
    const a = clock(m, i), b = clock(m, i + 5);
    if (!a || !b || new RegExp(`${MONTH}\\s*$`, 'i').test(s.slice(0, m.index))) return false;
    if (!a.explicit && !b.explicit && !(m[1] && /from|between/i.test(m[1]) && a.hour <= 12 && b.hour <= 12 && ends(after))) return false;
    from = a; to = b; return true;
  };
  find(`${PRE}(?:(from|at|@)\\s*)?${TIME}\\s*(?:[-–—]|\\b(?:to|till?|until)\\b)\\s*${TIME}(?![\\w:/%-])`, (m, e) => span(m, 2, e))
    || find(`${PRE}(between)\\s+${TIME}\\s+and\\s+${TIME}(?![\\w:/%-])`, (m, e) => span(m, 2, e))
    || find(`${PRE}(?:(at|@|by|from|around|until|till)\\s*)?${TIME}(?![\\w:/%])`, (m, e) => {
      const t = clock(m, 2);
      if (!t?.explicit) return false;
      if (/^un|^ti/i.test(m[1] ?? '')) return 'keep';
      if (t.word && !m[1] && !ends(e) && !(m.index === 0 && t.word !== 'midnight') && !new RegExp(`^\\s*(?:${DAY}|today|tomorrow|on|with)\\b`, 'i').test(s.slice(e))) return false;
      from = t; return true;
    });
  if (!from && now) find(`${PRE}in\\s+(?:${COUNT}|(half an))\\s+(hours?|hrs?|minutes?|mins?)${POST}`, (m) => {
    const n = m[2] ? 30 : count(m[1]) * (/^h/i.test(m[3]) ? 60 : 1), at = toMin(now) + n;
    shift = Math.floor(at / 1440); picked = { date: addDays(today, shift) }; shift = 0;
    from = { hour: Math.floor((at % 1440) / 60), min: at % 60, literal: true, explicit: true }; return true;
  });
  const timed = () => !!from;

  // --- repeats
  const every = (freq, days = []) => { repeat = { freq, days, until: null }; return true; };
  // "every other week" can't be stored yet, so it stays in the title untouched.
  find(`${PRE}(?:every|each)\\s+(?:other|second|third|fourth|last|first|two|three|four|five|six|few|\\d+(?:st|nd|rd|th)?(?=\\s+(?:${DAY}|days?|weeks?|months?|years?|hours?|minutes?|mins?)\\b))\\s+\\w+`, () => 'keep')
  || find(`${PRE}(?:every|each)\\s+${PART}${POST}`, (m) => { part = m[1].toLowerCase(); return every('daily'); })
  || find(`${PRE}(?:every day|each day)${POST}|${PRE}everyday${POST}`, (m, e) => (/\s/.test(m[0]) || ends(e)) && every('daily'))
  || find(`${PRE}(?:(every|each|on)\\s+)?(weekdays?|weekends?)${POST}`, (m, e) => ((/^e/i.test(m[1] ?? '') || (/s$/i.test(m[2]) && (m[1] || ends(e) || timeNext(e))))) && every('weekly', /day/i.test(m[2]) ? [1, 2, 3, 4, 5] : [0, 6]))
  || find(`${PRE}(?:(every|each)\\s+)?(${DAY})\\s*(?:-|–|to|thru|through)\\s*(${DAY})${POST}`, (m, e) => {
    if (!m[1] && !timed() && !timeNext(e)) return 'keep';
    const days = []; for (let d = dayIndex(m[2]), z = dayIndex(m[3]); ; d = (d + 1) % 7) { days.push(d); if (d === z) break; }
    return every('weekly', days.sort((a, b) => a - b));
  })
  || find(`${PRE}(?:(every|each|on)\\s+)?(${DAY}(?:(?:\\s*[,&/+]\\s*(?:and\\s+)?|\\s+and\\s+|\\s+)${DAY})*)(?:\\s+${PART})?${POST}`, (m, e) => {
    const days = daysIn(m[2]), always = /^e/i.test(m[1] ?? ''), plural = /days\b/i.test(m[2]);
    if (!always && !plural && days.length < 2) return false;
    if (!always && !plural && !timed() && !timeNext(e)) return 'keep';
    if (m[3]) part = m[3].toLowerCase();
    return every('weekly', days);
  })
  || find(`${PRE}(?:of\\s+)?(?:every|each)\\s+(week|month|year)${POST}`, (m) => every(FREQ[m[1].toLowerCase()]))
  || find(`${PRE}(?:every|each)\\s+(?=(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)\\b(?!\\s+(?:of\\s+)?${MONTH}))`, () => every('monthly'))
  || find(`${PRE}(?:every|each)\\s+(?=${MONTH}\\s+\\d|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}\\b)`, () => every('yearly'))
  || find(`${PRE}(daily|weekly|monthly|yearly|annually)${POST}`, (m, e) => {
    if (ends(e) || timeNext(e) || new RegExp(`^\\s*(?:on|from|starting|until|till|for|${DAY})\\b`, 'i').test(s.slice(e))) return every(FREQ[m[1].toLowerCase()]);
    // "weekly review friday 4pm": it repeats, and the word is part of the name.
    return m.index === 0 && timed() && every(FREQ[m[1].toLowerCase()]) && 'keep';
  });

  // --- dates. Every reading is collected, then the most certain one wins.
  function readings() {
    const out = [];
    const scan = (pattern, fn) => { for (const m of s.matchAll(new RegExp(pattern, 'gi'))) { const r = fn(m, m.index + m[0].length); if (r?.date) out.push({ i: m.index, len: m[0].length, score: 3, ...r }); } };
    const fresh = (m) => m[1] || m.index === 0;
    scan(`${PRE}${LEAD}(\\d{4})-(\\d{1,2})-(\\d{1,2})(?![\\w-])`, (m) => ({ date: upcoming(today, +m[3], +m[4], +m[2]) }));
    scan(`${PRE}${LEAD}(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?(?![\\w/])`, (m, e) => {
      let a = +m[2], b = +m[3];
      if ((a === 24 && b === 7) || UNITS.test(s.slice(e)) || !(m[4] || m[1] || soft(e) || (m.index === 0 && b > 9))) return null;
      if (a > 12) [a, b] = [b, a];
      return { date: upcoming(today, a, b, m[4] && +m[4]) };
    });
    scan(`${PRE}${LEAD}(${MONTH})\\.?\\s+(\\d{1,2})(st|nd|rd|th)?(?:,?\\s+(20\\d\\d))?(\\s?[-–]\\s?\\d{1,2}(?!\\d*:))?(?![\\w:/%])`, (m, e) => {
      if (UNITS.test(s.slice(e))) return null;
      if (/^(may|march)$/i.test(m[2]) && !(fresh(m) || m[4] || m[5] || m[6] || soft(e))) return null;
      return { date: upcoming(today, monthIndex(m[2]), +m[3], m[5] && +m[5]), keep: !!m[6] };
    });
    scan(`${PRE}${LEAD}(?:the\\s+)?(\\d{1,2})(st|nd|rd|th)?\\s+(of\\s+)?(${MONTH})(?:,?\\s+(20\\d\\d))?${POST}`, (m, e) => (/^(may|mar|march|dec|jan)$/i.test(m[5]) && !(m[3] || m[4] || m[6] || m[1] || ends(e)) ? null : { date: upcoming(today, monthIndex(m[5]), +m[2], m[6] && +m[6]) }));
    scan(`${PRE}${LEAD}(the\\s+)?(\\d{1,2})(?:st|nd|rd|th)${POST}`, (m, e) => ((m[1] && ends(e)) || (repeat?.freq === 'monthly' && soft(e)) ? { date: upcomingDay(on, +m[3]) } : null));
    scan(`${PRE}${LEAD}(day after tomorrow|the day after tomorrow|today|tonight|tomorrow|tmrw|tmr|yesterday)(?:\\s+${PART})?${POST}`, (m) => {
      const w = m[2].toLowerCase(), n = w.includes('after') ? 2 : w[0] === 'y' ? -1 : w === 'today' || w === 'tonight' ? 0 : 1;
      return { date: addDays(today, n), part: w === 'tonight' ? 'night' : m[3] };
    });
    scan(`${PRE}this\\s+(morning|afternoon|evening)${POST}`, (m) => ({ date: today, part: m[1] }));
    scan(`${PRE}(?:in\\s+${COUNT}\\s+(days?|weeks?|months?)|${COUNT}\\s+(days?|weeks?|months?)\\s+from\\s+(?:now|today))${POST}`, (m) => {
      const n = count(m[1] ?? m[3]), u = (m[2] ?? m[4]).toLowerCase();
      return { date: u[0] === 'm' ? addMonths(today, n) : addDays(today, u[0] === 'w' ? n * 7 : n) };
    });
    const nextWeek = addDays(weekStartOf(today, 1), 7), inNextWeek = (w) => addDays(nextWeek, (dayIndex(w) + 6) % 7);
    scan(`${PRE}${LEAD}(?:next week(?:\\s+(?:on\\s+)?(${DAY}))?|(${DAY})\\s+next week)${POST}`, (m) => ({ date: m[2] || m[3] ? inNextWeek(m[2] || m[3]) : nextWeek, score: 4 }));
    scan(`${PRE}${LEAD}next month${POST}`, () => ({ date: `${addMonths(today, 1).slice(0, 8)}01` }));
    scan(`${PRE}${LEAD}(this|next|the)\\s+weekend${POST}`, (m) => { const sat = addDays(nextWeek, 5); return /next/i.test(m[2]) ? { date: sat } : m[2].toLowerCase() === 'the' && !soft(m.index + m[0].length) ? null : { date: dow(today) === 0 ? today : addDays(sat, -7) }; });
    scan(`${PRE}${LEAD}(?:(next|this|coming)\\s+)?(${DAY})(?:\\s+${PART})?${POST}`, (m, e) => {
      const [, lead, mod, name, bit] = m, before = s.slice(0, m.index), short = !/day/i.test(name), risky = /^(sun|sat|wed|mon)$/i.test(name);
      if (/\b(black|good|easter|ash|shrove|cyber|palm|giving|casual|fat|super|last)\s*$/i.test(before) || /^\s*(?:blues|live)\b/i.test(s.slice(e))) return null;
      if (/\b(the|a|an|my|our|your|his|her|their|every|each)\s*$/i.test(before) && (short || !ends(e))) return null;
      if (short && /\b(in|some)\s*$/i.test(before)) return null;
      const sure = ends(e) || timeNext(e), wd = dayIndex(name);
      let score = 0;
      if ((lead && !/^for$/i.test(lead)) || mod || (bit && !/\d\s*$/.test(before)) || sure) score = 3;
      else if (soft(e) && (m.index > 0 || !risky)) score = 2;
      else if (m.index === 0 && !risky) score = 2;
      else if (timed() && !risky && !lead && !/\d\s*$/.test(before)) score = 1;
      if (!score) return null;
      return { date: /next/i.test(mod ?? '') ? inNextWeek(name) : addDays(today, (wd - dow(today) + 7) % 7), score, part: bit, weekday: !mod, keep: /\bto\s*$/i.test(before) };
    });
    return out.sort((a, b) => b.score - a.score || a.i - b.i || b.len - a.len);
  }
  // "until jan 30" ends a repeat. Without a repeat it is just words.
  for (const r of readings()) {
    const lead = /\b(?:until|till|til|through|ending)\s+$/i.exec(s.slice(0, r.i));
    if (!lead) continue;
    if (repeat) repeat.until = r.date;
    mask(lead.index, r.i + r.len - lead.index, repeat ? TAKEN : KEPT); break;
  }
  let run = 0;
  if (repeat && !repeat.until) find(`${PRE}for\\s+(?:the next\\s+)?${COUNT}\\s+(days?|weeks?|months?)${POST}`, (m) => { run = { n: count(m[1]), unit: m[2][0].toLowerCase() }; return true; });
  const best = readings()[0];
  let dateEnd = -1;
  if (best) { picked = best; if (best.part) part = best.part.toLowerCase(); mask(best.i, best.len, best.keep ? KEPT : TAKEN); dateEnd = best.i + best.len; }

  // --- short times that only make sense beside other clues: "at 9", "mon-fri 9-5", "friday 7"
  if (!from) {
    const beside = (i) => (repeat || picked) && (/\u0001\s*$/.test(s.slice(0, i)) || i - 1 === dateEnd);
    find(`${PRE}(?:(at|from)\\s+)?(\\d{1,2})\\s*(?:-|–|to)\\s*(\\d{1,2})(?![\\w:/%-])`, (m, e) => {
      const dayAfter = !!picked && /^\s*\u0001/.test(s.slice(e)) && !NUMBERED.test(s.slice(0, m.index));
      if (!(m[1] || beside(m.index) || dayAfter) || !ends(e) || +m[2] > 23 || +m[3] > 23) return false;
      from = { hour: +m[2], min: 0 }; to = { hour: +m[3], min: 0 }; return true;
    })
    || find(`${PRE}(?:(?:at\\s+|@\\s*)(\\d{1,2})(?:\\s*o['’]?clock)?|(\\d{1,2})\\s*o['’]?clock)(?![\\w:/%])`, (m, e) => { const h = +(m[1] ?? m[2]); if (h > 23 || !(soft(e) || beside(m.index))) return false; from = { hour: h, min: 0, literal: m[1]?.[0] === '0' }; return true; })
    || find(`${PRE}(\\d{1,2})(?![\\w:/%])`, (m, e) => { if (+m[1] < 1 || +m[1] > 12 || !beside(m.index) || !ends(e)) return false; from = { hour: +m[1], min: 0 }; return true; });
  }
  if (from) {
    find(`${PRE}(?:in the ${PART}|at (night))${POST}`, (m) => { part = (m[1] ?? m[2]).toLowerCase(); return true; });
    if (minutes === null && !to) find(`${PRE}${LONG}${POST}`, (m) => { const n = length(m[1], m[2], m[3]); if (n < 1 || n > 1439) return false; minutes = n; return true; });
  }

  // --- what is left is the title
  let title = s.split('').map((c, i) => (c === TAKEN ? ' ' : raw[i])).join('');
  if (s.includes(TAKEN)) title = title.replace(/\(\s*\)/g, ' ').replace(/\s+([,;.!?)])/g, '$1').replace(/([,;])[,;.]+/g, '$1').replace(/^[\s,;:.–—-]+|[\s,;:–—-]+$/g, '');
  title = title.replace(/\s+/g, ' ').trim();
  const named = !!title;
  if (!named) title = raw;

  // --- settle the clock
  const inMinutes = (t) => {
    if (t.word) return t.word === 'midnight' ? 1440 : 720;
    let h = t.hour;
    if (t.half) h = (h % 12) + (t.half === 'p' ? 12 : 0);
    else if (!(t.literal || h > 12 || h === 0 || (h24 && t.colon))) {
      const late = part ? part !== 'morning' : EVENING_THINGS.test(raw) ? h >= 4 : MORNING_THINGS.test(raw) ? h < 4 : h < 7;
      h = late && h < 12 ? h + 12 : h;
    }
    return h * 60 + t.min;
  };
  let start = null, end = null, notes = '';
  if (from) {
    let a = inMinutes(from);
    if (to) {
      let b = inMinutes(to);
      const loose = (t) => !t.word && !t.half && !t.literal && t.hour >= 1 && t.hour <= 12 && !(h24 && t.colon);
      if (loose(from) && to.half) { a = (from.hour % 12) * 60 + from.min + (to.half === 'p' ? 720 : 0); if (a >= b && b > 0) a = (a + 720) % 1440; }
      else if (loose(to)) { b = (to.hour % 12) * 60 + to.min; while (b <= a) b += 720; }
      if (b <= a) b += 1440;
      if (b > 1440) notes = `Ends at ${fromMin(b)} the next day.`;
      minutes = Math.min(b, 1439) - a; if (b === 1440) minutes = 1440 - a;
    }
    if (a >= 1440) { shift = 1; a -= 1440; }
    start = a;
  } else if (part) start = toMin(PART_TIME[part]);
  if (start !== null) end = Math.min(start + (minutes ?? 60), 1439);

  // --- settle the day
  const birthday = !!picked && start === null && !repeat && /(?:^|\s)(?:birthday|b-?day|anniversary)$/i.test(title) && !/^(?:buy|get|plan|order|book|call|send|make|bake|wrap|organi[sz]e|prepare|find|choose|pick|remember|write|mail|post|shop|text|gift|present)\b/i.test(title);
  if (birthday) every('yearly');
  let date = picked?.date ?? on;
  if (picked?.weekday && !repeat && now && date === today && start !== null && start < toMin(now)) date = addDays(date, 7);
  if (repeat?.freq === 'weekly') { if (!repeat.days.length) repeat.days = [dow(date)]; while (!repeat.days.includes(dow(date))) date = addDays(date, 1); }
  date = addDays(date, shift);
  if (run) repeat.until = addDays(run.unit === 'm' ? addMonths(date, run.n) : addDays(date, run.n * (run.unit === 'w' ? 7 : 1)), -1);
  if (repeat?.until && repeat.until < date) repeat.until = null;

  const kind = start !== null || repeat ? 'event' : 'task';
  return {
    kind, title, date: kind === 'event' || picked ? date : null,
    start: start === null ? null : fromMin(start), end: end === null ? null : fromMin(end),
    minutes: start !== null ? end - start : minutes ?? 30,
    category: category ?? HINTS.find(([, re]) => re.test(raw))?.[0] ?? 'me',
    repeat, allDay: kind === 'event' && start === null, dated: !!picked, named, notes,
  };
}
