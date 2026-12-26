import { html, useState, Frame, Icon, Btn, IconBtn, PawCheck, Bar, Empty, Field, CatFace, onEnter, toast } from '../lib/ui.js';
import { store, useCollection, useDays, useNotes, useObject } from '../lib/store.js';
import { activeStreak, dayProgress, habitStreak, habitsOn, isHabitDone, wasActive } from '../lib/derive.js';
import { addDays, dateOf, fmt, lastDays, relDay, todayKey, weekOf } from '../lib/dates.js';
import { MEDALS, medalByKey, nextMedals, readStats } from '../lib/medals.js';
import { BalanceFlower, Bell, ThreeRings, Yarn } from '../art/growth.js';
import { HABIT_IDEAS, guessHabit } from './growth-data.js';
import { dayThings, fmtMinutes, goalShare, habitDue, heatLevel, longestRun, lowestArea, nextStep, sortGoals, tasksDoneByDay, weekColumns, weekReport } from './growth-logic.js';
import { BalanceModal, ChallengeModal, ChallengeRow, GoalEditor, HabitEditor, PawDay, Rate, BalanceRater, TipArea, addStep, areaOf, goalLine, longDay, monthName, monthOf, newHabit, plural, setStep, tickHabit, useBalance, useChallengeTick, useGoalFinish, useHabits } from './growth-parts.js';

const Go = ({ to, label }) => html`<${IconBtn} icon="arrow-up-right" size=${15} label=${label} onClick=${() => { location.hash = `#/${to}`; }} />`;
const future = (d) => d > todayKey();

// ----------------------------------------------------------------- habits
function HabitQuickAdd({ date }) {
  const [text, set] = useState('');
  const add = () => { const name = text.trim(); if (!name) return; const h = store.add('habits', newHabit({ name, ...guessHabit(name) }, future(date) ? todayKey() : date)); set(''); toast(`“${name}” added, every day`, { undo: () => store.remove('habits', h.id) }); };
  return html`<div class="gr-quick"><input class="input" maxlength="80" aria-label="Add a habit" placeholder="Add a habit" value=${text} onInput=${(e) => set(e.target.value)} onKeyDown=${onEnter(add)} />${text.trim() && html`<${IconBtn} icon="plus" solid label="Add habit" onClick=${add} />`}</div>`;
}
function Habits({ date, size }) {
  const { active } = useHabits(), list = habitsOn(date, active), done = list.filter((h) => isHabitDone(h.id, date)).length, wait = future(date), [making, setMaking] = useState(false);
  const actions = html`${list.length > 0 && html`<span class="small muted num">${done} of ${list.length}</span>`}<${Go} to="habits" label="Open habits" />`;
  const none = active.length ? 'Nothing due today. Resting counts too.' : 'Small things, done often. What would you like to do each day?';
  if (size === 'small') {
    const fit = list.length > 10 ? 9 : 10;
    return html`<${Frame} icon="sprout" title="Habits" actions=${actions}>${!list.length ? html`<div class="gr-mini-empty"><p class="small soft">${active.length ? none : 'Small things, done often.'}</p>${!active.length && html`<${Btn} small icon="plus" onClick=${() => setMaking(true)}>Add a habit<//>`}</div>`
      : html`<div class="gr-dots">${list.slice(0, fit).map((h) => { const on = isHabitDone(h.id, date); return html`<button type="button" key=${h.id} class="gr-hdot" role="checkbox" aria-checked=${on} aria-label=${h.name} title=${h.name} disabled=${wait} onClick=${() => tickHabit(h, date)}><${Icon} name=${on ? 'check' : h.icon} size=${18} /></button>`; })}${list.length > fit && html`<a class="gr-hdot more num" href="#/habits" aria-label=${`${list.length - fit} more habits`}>+${list.length - fit}</a>`}</div>`}
      ${making && html`<${HabitEditor} habit=${{ startDate: wait ? todayKey() : date }} onClose=${() => setMaking(false)} />`}<//>`;
  }
  return html`<${Frame} icon="sprout" title="Habits" actions=${actions}>
    ${!list.length ? html`<div class="grow gr-scroll"><${Empty} cat=${active.length ? 'sleep' : 'face'}>${none}<//></div>${!active.length && html`<div class="gr-suggest">${[HABIT_IDEAS[0], HABIT_IDEAS[8], HABIT_IDEAS[27], HABIT_IDEAS[2]].slice(0, size === 'large' ? 4 : 2).map((h) => html`<button type="button" key=${h.name} class="gr-sugg" onClick=${() => { const { about, ...rest } = h; store.add('habits', newHabit(rest, wait ? todayKey() : date)); }}><${Icon} name=${h.icon} size=${15} /><span class="ellipsis">${h.name}</span><${Icon} name="plus" size=${14} /></button>`)}</div>`}`
      : html`<div class=${`gr-scroll grow fade-edge ${size === 'large' ? 'gr-two' : ''}`}>${list.map((h) => { const on = isHabitDone(h.id, date), run = habitStreak(h, date); return html`<div key=${h.id} class=${`item gr-hrow ${on ? 'done' : ''}`}>${wait ? html`<span class="gr-disc sm"><${Icon} name=${h.icon} size=${15} /></span>` : html`<${PawCheck} done=${on} label=${h.name} onToggle=${() => tickHabit(h, date)} />`}<span class="label">${h.name}</span>${run > 1 ? html`<span class="gr-run num" title=${`${run} in a row`}><${Icon} name="flame" size=${13} />${run}</span>` : !wait && html`<${Icon} name=${h.icon} size=${15} class="muted" />`}</div>`; })}</div>`}
    ${wait && list.length > 0 && html`<p class="small muted gr-wait">These will be ready to tick when the day comes.</p>`}
    <${HabitQuickAdd} date=${date} /><//>`;
}

function HabitWeek({ date, size, config, setConfig }) {
  const { active } = useHabits(), [settings] = useObject('settings'), [making, setMaking] = useState(false), today = todayKey();
  const h = config.habitId ? active.find((x) => x.id === config.habitId) : active[0];
  if (!h) return html`<${Frame} icon="calendar-check" title="Habit week"><div class="gr-mini-empty">${active.length ? html`<p class="small soft">That habit is no longer here.</p><${HabitSelect} label="Habit to follow" value="" habits=${active} onChange=${(habitId) => setConfig({ habitId })} />` : html`<p class="small soft">Follow one habit through the week, paw by paw.</p><${Btn} small icon="plus" onClick=${() => setMaking(true)}>Add a habit<//>`}</div>${making && html`<${HabitEditor} onClose=${() => setMaking(false)} />`}<//>`;
  const days = weekOf(date, settings.weekStart ?? 1), done = days.filter((d) => isHabitDone(h.id, d)).length, run = habitStreak(h, date > today ? today : date), big = size === 'wide';
  return html`<${Frame} icon=${h.icon} title=${h.name} actions=${big && html`<span class="small muted">${done ? `${plural(done, 'day')} this week` : 'A fresh week'}${run > 1 ? `, ${run} in a row` : ''}</span>`}>
    <div class=${`gr-week ${big ? 'big' : ''}`}>${days.map((d) => { const on = isHabitDone(h.id, d), off = h.days?.length > 0 && !h.days.includes(dateOf(d).getDay()); return html`<div key=${d} class=${d === date ? 'now' : ''}><span>${fmt(d, { weekday: big ? 'short' : 'narrow' })}</span><${PawDay} size=${big ? 46 : 29} done=${on} off=${off} disabled=${d > today} label=${`${longDay(d)}${off ? ', not planned' : ''}`} onToggle=${() => tickHabit(h, d)} /></div>`; })}</div>
    ${!big && html`<p class="small muted gr-foot">${done ? `${plural(done, 'day')} this week${run > 1 ? `, ${run} in a row` : ''}` : 'A fresh week'}</p>`}<//>`;
}
const HabitSelect = ({ value, habits, onChange, label }) => html`<select class="input" aria-label=${label} value=${value} onChange=${(e) => onChange(e.target.value)}>${!value && html`<option value="" disabled selected>Choose a habit</option>`}${habits.map((h) => html`<option key=${h.id} value=${h.id}>${h.name}</option>`)}</select>`;
function HabitWeekSetup({ config, setConfig }) {
  const { active } = useHabits();
  return active.length ? html`<${Field} label="Habit to follow"><${HabitSelect} value=${config.habitId ?? active[0].id} habits=${active} onChange=${(habitId) => setConfig({ habitId })} /><//>` : html`<p class="soft">Add a habit first, on the Habits page.</p>`;
}

// ------------------------------------------------------------------ rings
function Rings({ date, size }) {
  useDays([]); useCollection('tasks'); useCollection('events'); useCollection('habits'); useObject('settings');
  const p = dayProgress(date), rings = [
    { id: 'plan', name: 'Plan', icon: 'list-checks', color: 'var(--gr-1)', value: p.plan, text: p.planTotal ? `${p.planDone} of ${p.planTotal}` : 'Nothing planned' },
    { id: 'habits', name: 'Habits', icon: 'sprout', color: 'var(--gr-2)', value: p.habits, text: p.habitsTotal ? `${p.habitsDone} of ${p.habitsTotal}` : 'None due' },
    { id: 'water', name: 'Water', icon: 'droplet', color: 'var(--gr-3)', value: p.water, text: `${p.waterDone} of ${p.waterTotal}` }];
  const live = rings.filter((r) => r.value !== null), avg = live.reduce((a, r) => a + r.value, 0) / live.length, full = live.length > 0 && live.every((r) => r.value >= 1);
  return html`<${Frame} icon="circle-dot" title="Rings" actions=${size !== 'small' && html`<span class="small muted">${full ? 'All full. Nap time.' : relDay(date) === 'today' ? 'Today so far' : fmt(date)}</span>`}>
    <div class=${`gr-ringbox ${size}`}><${ThreeRings} rings=${rings} size=${size === 'tall' ? 184 : 112}><${CatFace} size=${size === 'tall' ? 46 : 28} mood=${full ? 5 : avg > 0.5 ? 4 : 3} /><//>
      <ul>${rings.map((r) => html`<li key=${r.id} class=${r.value === null ? 'none' : ''}><i style=${`background:${r.value === null ? 'none' : r.color}`} /><span>${r.name}</span><b class="num">${r.value === null && size === 'small' ? 'none' : r.text}</b></li>`)}</ul></div><//>`;
}

// ----------------------------------------------------------------- streak
function Streak({ date, size }) {
  useDays([]); useCollection('tasks');
  const upTo = future(date) ? todayKey() : date, n = activeStreak(upTo), days = lastDays(upTo, 14), wide = size === 'wide', on = days.map(wasActive), here = on.at(-1);
  const line = n === 0 ? 'Any small thing starts a new ball.' : here ? 'The yarn is safe and growing.' : 'Log one thing to keep it rolling.';
  const best = wide ? longestRun([...store.allDays().map((d) => d.date), ...store.get('tasks').filter((t) => t.done && t.date).map((t) => t.date)].filter((d) => d <= upTo && wasActive(d))) : 0;
  return html`<${Frame} icon="flame" title="Streak" actions=${wide && best > n && html`<span class="small muted">Longest so far: ${best}</span>`}>
    <div class=${`gr-streak ${size}`}><${Yarn} days=${n} size=${wide ? 112 : 76} /><div class="gr-streak-n"><div><span class="big">${n}</span> <span class="soft">${n === 1 ? 'day' : 'days'}${wide ? ' in a row' : ''}</span></div>${wide ? html`<p class="small soft">${line}</p>` : html`<p class="small muted">${n ? 'in a row' : 'A new ball waits'}</p>`}</div>
      <${TipArea} class="gr-14"><div role="img" aria-label=${`${on.filter(Boolean).length} of the last 14 days have something logged`}>${days.map((d, i) => html`<i key=${d} class=${`${on[i] ? 'on' : ''} ${i === 13 ? 'now' : ''}`} data-tip=${`${fmt(d, { weekday: 'short', month: 'short', day: 'numeric' })}: ${on[i] ? 'something logged' : 'a quiet day'}`} />`)}</div>${wide && html`<p class="small muted">Last two weeks</p>`}<//></div><//>`;
}

// ------------------------------------------------------------- challenges
function Challenges({ date, size }) {
  const { items } = useCollection('challenges'), live = items.filter((c) => !c.finishedAt || c.doneDates?.at(-1) === date), [pick, setPick] = useState(false), [tick, won] = useChallengeTick(date);
  return html`<${Frame} icon="flag" title="Challenges" actions=${html`<${IconBtn} icon="plus" size=${16} label="Pick a challenge" onClick=${() => setPick(true)} /><${Go} to="habits/challenges" label="Open challenges" />`}>
    ${!live.length ? (size === 'wide' ? html`<div class="gr-side-empty"><${CatFace} size=${62} mood="wink" /><div><p class="soft">A week of something new? Missed days don’t count against you.</p><${Btn} small icon="flag" onClick=${() => setPick(true)}>Pick a challenge<//></div></div>`
      : html`<${Empty} action=${html`<${Btn} small icon="flag" onClick=${() => setPick(true)}>Pick a challenge<//>`}>A week of something new? Missed days don’t count against you.<//>`)
      : html`<div class=${`gr-scroll grow ${size === 'wide' ? 'gr-two' : 'fade-edge'}`}>${live.map((c) => html`<${ChallengeRow} key=${c.id} c=${c} date=${date} tick=${tick} />`)}</div>`}
    ${pick && html`<${ChallengeModal} onClose=${() => setPick(false)} />`}${won}<//>`;
}

// ----------------------------------------------------------------- medals
function Medals({ size }) {
  useDays([]); useNotes(); for (const n of ['tasks', 'habits', 'challenges', 'goals', 'balance', 'checkins', 'books', 'people']) useCollection(n);
  const { items } = useCollection('medals'), mine = items.filter((x) => medalByKey.has(x.key)).sort((a, b) => b.earnedAt.localeCompare(a.earnedAt) || MEDALS.indexOf(medalByKey.get(b.key)) - MEDALS.indexOf(medalByKey.get(a.key))), have = new Set(mine.map((x) => x.key)), next = nextMedals(readStats(), have), wide = size === 'wide';
  const Next = ({ x }) => html`<div class="gr-next"><div class="row between"><span class="ellipsis"><span class="muted">Next: </span>${x.medal.name}</span><span class="muted num">${x.value} of ${x.medal.target}</span></div><${Bar} value=${x.share} /></div>`;
  return html`<${Frame} icon="bell" title="Bells" actions=${html`<span class="small muted num">${mine.length} of ${MEDALS.length}</span><${Go} to="habits/medals" label="See every bell" />`}>
    <a class=${`gr-medals ${size}`} href="#/habits/medals" aria-label="See every bell"><div class="gr-bells">${mine.slice(0, 4).map((x) => { const m = medalByKey.get(x.key); return html`<span key=${x.key} title=${m.name}><${Bell} tier=${m.tier} icon=${m.icon} size=${wide ? 74 : 56} />${wide && html`<small>${m.name}</small>`}</span>`; })}
      ${!mine.length && next.slice(0, wide ? 3 : 1).map((x) => html`<span key=${x.medal.key}><${Bell} earned=${false} tier=${x.medal.tier} icon=${x.medal.icon} size=${wide ? 74 : 56} /></span>`)}${!mine.length && !wide && html`<span class="small soft">Your first bell is close.</span>`}</div>
      <div class="gr-nexts">${next.slice(0, wide ? 3 : 1).map((x) => html`<${Next} key=${x.medal.key} x=${x} />`)}${!next.length && html`<p class="small soft">Every bell is on the collar. What a sound.</p>`}</div></a><//>`;
}

// ------------------------------------------------------------------ goals
function Goals({ size }) {
  const { items } = useCollection('goals'), open = sortGoals(items.filter((g) => !g.done)), [making, setMaking] = useState(false), [finish, won] = useGoalFinish(), top = open.slice(0, size === 'tall' ? 5 : 2);
  return html`<${Frame} icon="target" title="Goals" actions=${html`<${IconBtn} icon="plus" size=${16} label="Set a goal" onClick=${() => setMaking(true)} /><${Go} to="goals" label="Open goals" />`}>
    ${!open.length ? (size === 'wide' ? html`<div class="gr-side-empty"><${CatFace} size=${62} mood=${4} /><div><p class="soft">Something you would love to reach, cut into steps small enough for paws.</p><${Btn} small icon="target" onClick=${() => setMaking(true)}>Set a goal<//></div></div>` : html`<${Empty} action=${html`<${Btn} small icon="target" onClick=${() => setMaking(true)}>Set a goal<//>`}>Something you would love to reach, cut into steps small enough for paws.<//>`)
      : html`<div class=${`gr-scroll grow gr-goals ${size === 'wide' ? 'gr-two' : 'fade-edge'}`}>${top.map((g) => html`<${GoalMini} key=${g.id} g=${g} finish=${finish} />`)}${open.length > top.length && html`<a class="small" href="#/goals">${open.length - top.length} more</a>`}</div>`}
    ${making && html`<${GoalEditor} onClose=${() => setMaking(false)} />`}${won}<//>`;
}
function GoalMini({ g, finish }) {
  const step = nextStep(g), [text, set] = useState(''), add = () => { if (text.trim()) { addStep(g, text.trim()); set(''); } };
  const tick = () => { setStep(g, step.id, { done: true }); toast(`“${step.title}” done`, { undo: () => setStep(g, step.id, { done: false }) }); };
  return html`<div class="gr-gmini"><div class="row"><${Icon} name=${areaOf(g.area).icon} size=${15} class="muted" /><b class="grow ellipsis" title=${g.title}>${g.title}</b><span class="small muted num">${g.steps?.length ? goalLine(g) : g.due ? relDay(g.due) : ''}</span></div><${Bar} value=${goalShare(g)} />
    ${step ? html`<div class="row gr-step"><${PawCheck} key=${step.id} done=${false} label=${step.title} onToggle=${tick} /><span class="small soft">${step.title}</span></div>`
      : g.steps?.length ? html`<div class="row gr-step between"><span class="small soft">Every step is done.</span><${Btn} small icon="check" onClick=${() => finish(g)}>Finish goal<//></div>`
        : html`<input class="input gr-stepin" aria-label=${`First step for ${g.title}`} placeholder="Add a small first step" value=${text} onInput=${(e) => set(e.target.value)} onKeyDown=${onEnter(add)} />`}</div>`;
}

// ---------------------------------------------------------------- balance
function Balance({ date, size }) {
  const month = monthOf(date), { scores, rate } = useBalance(month), [picked, setPicked] = useState(null), [open, setOpen] = useState(false);
  const rated = Object.values(scores).filter(Boolean).length, low = lowestArea(scores), sel = picked, area = sel && areaOf(sel), title = 'Life balance';
  const link = html`<${Go} to="goals/balance" label="Open life balance" />`;
  if (size === 'small') return html`<${Frame} icon="flower-2" title=${title} actions=${link}><div class="gr-bsmall"><button type="button" class="gr-bopen" aria-label="Rate the parts of your life" onClick=${() => setOpen(true)}><${BalanceFlower} plain scores=${scores} size=${116} label=${title} /></button>
    <div class="col"><p class="small soft">${!rated ? 'Eight petals, one for each part of life.' : low && rated > 2 ? html`<span class="muted">Could use water</span><br /><b>${areaOf(low).name}</b>` : `${rated} of 8 rated`}</p><${Btn} small onClick=${() => setOpen(true)}>${rated ? 'Update' : 'Rate'}<//></div></div>${open && html`<${BalanceModal} month=${month} onClose=${() => setOpen(false)} />`}<//>`;
  if (size === 'large') return html`<${Frame} icon="flower-2" title=${title} actions=${html`<span class="small muted">${monthName(month)}</span>${link}`}><div class="gr-balance fit"><${TipArea}><${BalanceFlower} scores=${scores} size=${246} selected=${sel} onPick=${setPicked} label=${title} /><//><${BalanceRater} scores=${scores} onRate=${rate} selected=${sel} onSelect=${setPicked} /></div><//>`;
  return html`<${Frame} icon="flower-2" title=${title} actions=${html`<span class="small muted">${monthName(month)}</span>${link}`}><div class="gr-btall"><${TipArea}><${BalanceFlower} scores=${scores} size=${228} selected=${sel} onPick=${setPicked} label=${title} /><//>
    <div class="gr-brate">${area ? html`<div class="row between"><b>${area.name}</b><span class="num soft">${scores[sel] ? `${scores[sel]} of 10` : 'Slide to rate'}</span></div><${Rate} area=${area} value=${scores[sel]} onRate=${(v) => rate(sel, v)} />`
      : html`<p class="small soft">${rated ? (low && rated > 2 ? html`<b>${areaOf(low).name}</b> could use a little water.` : `${rated} of 8 petals rated.`) : 'Tap a petal and say how that part of life feels.'}</p>`}</div></div><//>`;
}

// ------------------------------------------------------------ week report
const MOODS = ['Stormy', 'Low', 'Okay', 'Good', 'Glowing'];
function MoodLine({ mood, large, date }) {
  const x = (i) => ((i + 0.5) / 7) * 100, y = (v) => 100 - ((v - 1) / 4) * 100, parts = [];
  for (const [i, m] of mood.entries()) if (m.value && mood[i - 1]?.value) parts.push(`M${x(i - 1)} ${y(mood[i - 1].value)} L${x(i)} ${y(m.value)}`);
  return html`<${TipArea} class=${`gr-mood ${large ? 'big' : ''}`}>${large && html`<div class="gr-mood-y" aria-hidden="true"><span>Glowing</span><span>Okay</span><span>Stormy</span></div>`}${!large && html`<span class="gr-mood-tag">Mood</span>`}<div class="gr-mood-x"><div class="gr-mood-plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${[1, 3, 5].map((v) => html`<line key=${v} x1="0" x2="100" y1=${y(v)} y2=${y(v)} class="grid" />`)}<path d=${parts.join(' ')} class="line" /></svg>
      ${mood.map((m, i) => m.value && html`<span key=${m.date} class="gr-mood-dot" tabindex="0" role="img" aria-label=${`${longDay(m.date)}: ${MOODS[m.value - 1]}`} style=${`left:${x(i)}%;top:${y(m.value)}%`} data-tip=${`${fmt(m.date, { weekday: 'long' })}: ${MOODS[m.value - 1].toLowerCase()}`}>${large ? html`<${CatFace} mood=${m.value} size=${30} />` : html`<i />`}</span>`)}</div>
    <div class="gr-mood-days" aria-hidden="true">${mood.map((m) => html`<span key=${m.date} class=${m.date === date ? 'now' : ''}>${fmt(m.date, { weekday: large ? 'short' : 'narrow' })}</span>`)}</div></div><//>`;
}
function WeekReport({ date, size }) {
  useDays([]); const { items: habits } = useCollection('habits'), { items: tasks } = useCollection('tasks'), [settings] = useObject('settings'), today = todayKey(), dates = weekOf(date, settings.weekStart ?? 1), large = size === 'large';
  const r = weekReport({ dates, upTo: today, dayOf: store.getDay, habits, tasks }), thisWeek = dates.includes(today), title = thisWeek ? 'Your week' : `Week of ${fmt(dates[0])}`;
  if (r.loggedDays < 2) return html`<${Frame} icon="chart-line" title=${title}><div class="gr-side-empty"><${CatFace} size=${large ? 84 : 62} mood=${r.pastDays ? 3 : 'sleep'} /><div><p class="soft">${!r.pastDays ? 'This week hasn’t happened yet. No spoilers.' : thisWeek ? `${r.loggedDays ? 'One day logged so far.' : 'Nothing logged yet.'} Two days are enough for a first report.` : `${r.loggedDays ? 'Only one day was logged' : 'Nothing was logged'} this week, so there isn’t much to say. That’s fine.`}</p></div></div><//>`;
  const facts = [
    { label: 'Fullest day', value: fmt(r.best.date, { weekday: large ? 'long' : 'short' }), sub: `${plural(r.best.count, 'thing')} logged` },
    { label: 'Most kept', value: r.kept?.habit.name ?? 'None yet', sub: r.kept ? `${r.kept.done} of ${plural(r.kept.due, 'time')}` : 'No habits ticked', text: true },
    { label: 'Sleep', value: r.sleep.avg ? fmtMinutes(r.sleep.avg) : 'No nights', sub: r.sleep.days ? `average, ${plural(r.sleep.days, 'night')}` : 'logged yet', text: !r.sleep.avg },
    { label: 'Water', value: r.water.avg ? plural(Math.round(r.water.avg * 10) / 10, 'glass', 'glasses') : 'No glasses', sub: r.water.days ? `average, ${plural(r.water.days, 'day')}` : 'logged yet', text: !r.water.avg }];
  return html`<${Frame} icon="chart-line" title=${title} actions=${html`<span class="small muted">${r.loggedDays} of ${plural(r.pastDays, 'day')} logged</span>`}><div class=${`gr-report ${size}`}>
    <dl>${facts.map((f) => html`<div key=${f.label}><dt>${f.label}</dt><dd class=${f.text ? 'text' : ''} title=${f.value}>${f.value}</dd><small>${f.sub}</small></div>`)}</dl>
    ${large && html`<h4>Mood</h4>`}${r.moodDays ? html`<${MoodLine} mood=${r.mood} large=${large} date=${date} />` : html`<p class="small muted gr-nomood">No moods noted this week. They would draw a line here.</p>`}</div><//>`;
}

// ---------------------------------------------------------------- heatmap
function Heatmap({ date, size, config }) {
  useDays([]); const { items: tasks } = useCollection('tasks'), { active } = useHabits(), [settings] = useObject('settings'), [cur, setCur] = useState(null);
  const today = todayKey(), end = date > today ? today : date, ws = settings.weekStart ?? 1, metric = config.metric ?? 'all', one = active.find((h) => h.id === metric), large = size === 'large';
  const cols = weekColumns(end, large ? 52 : 34, ws), done = tasksDoneByDay(tasks);
  const read = (d) => {
    const day = store.getDay(d);
    if (one) { const on = !!day.habits?.[one.id]; return { level: on ? 4 : 0, text: on ? 'done' : 'not ticked', any: on }; }
    if (metric === 'habits') { const due = active.filter((h) => habitDue(h, d)), n = due.filter((h) => day.habits?.[h.id]).length; return { level: heatLevel(due.length ? n / due.length : 0, 1), text: due.length ? `${n} of ${plural(due.length, 'habit')}` : 'no habits due', any: n > 0 }; }
    const { count } = dayThings(day, done.get(d) ?? 0); return { level: heatLevel(count), text: count ? `${plural(count, 'thing')} logged` : 'a quiet day', any: count > 0 };
  };
  const rows = large ? [cols.slice(0, 26), cols.slice(26)] : [cols], P = large ? 19 : 15, S = P - 3, W = rows[0].length * P, blockH = 7 * P + 17;
  let total = 0; const cells = new Map(); for (const c of cols) for (const d of c) if (d <= end) { const v = read(d); cells.set(d, v); total += v.any; }
  const tipOf = (d) => `${fmt(d, { weekday: 'short', month: 'short', day: 'numeric' })}: ${cells.get(d).text}`;
  const key = (e) => { const by = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[e.key]; if (!by) return; e.preventDefault(); const to = addDays(cur ?? end, by); if (cells.has(to)) setCur(to); };
  return html`<${Frame} icon="calendar-days" title=${one ? one.name : metric === 'habits' ? 'Habits over time' : 'Days with something in them'} actions=${html`<span class="gr-scale small muted" aria-hidden="true">${one ? '' : html`Less ${[1, 2, 3, 4].map((l) => html`<i key=${l} class=${`l${l}`} />`)} More`}</span>`}>
    <${TipArea} class=${`gr-heat ${size}`}><div role="application" tabindex="0" aria-label=${`Activity map. ${plural(total, 'day')} with something logged. Use the arrow keys to look through the days.`} onKeyDown=${key} onBlur=${() => setCur(null)}>${rows.map((block, b) => html`<svg key=${b} viewBox=${`-1.5 0 ${W} ${blockH - 1}`} aria-hidden="true">
      ${block.map((c, i) => { const first = c.find((d) => dateOf(d).getDate() <= 7 && d === c[0]); return first && i < block.length - 1 && (i > 0 || dateOf(c[0]).getDate() <= 7) ? html`<text key=${c[0]} x=${i * P} y="11">${fmt(first, { month: 'short' })}</text>` : null; })}
      ${block.map((c, i) => c.map((d, j) => cells.has(d) && html`<rect key=${d} class=${`l${cells.get(d).level} ${d === date ? 'now' : ''} ${d === cur ? 'cur' : ''}`} x=${i * P} y=${17 + j * P} width=${S} height=${S} rx="3.500" data-tip=${tipOf(d)} />`))}</svg>`)}</div>
      <p class="sr" aria-live="polite">${cur ? tipOf(cur) : ''}</p>${cur && html`<p class="gr-heat-cur small">${tipOf(cur)}</p>`}<//><//>`;
}
function HeatmapSetup({ config, setConfig }) {
  const { active } = useHabits();
  return html`<${Field} label="What to color in"><select class="input" value=${config.metric ?? 'all'} onChange=${(e) => setConfig({ metric: e.target.value })}><option value="all">Everything I log</option><option value="habits">All my habits</option>${active.map((h) => html`<option key=${h.id} value=${h.id}>${h.name}</option>`)}</select><//>`;
}

const w = (id, name, about, icon, sizes, View, more) => ({ id, name, about, icon, group: 'Growth', sizes, View, ...more });
export default [
  w('habits', 'Habits', 'Tick off the day’s habits, one paw at a time.', 'sprout', ['tall', 'large', 'small'], Habits),
  w('habitweek', 'Habit week', 'One habit across seven days. Add one for each habit you care about.', 'calendar-check', ['wide', 'small'], HabitWeek, { many: true, Setup: HabitWeekSetup }),
  w('rings', 'Rings', 'Plan, habits and water at a glance.', 'circle-dot', ['small', 'wide', 'tall'], Rings),
  w('streak', 'Streak', 'A ball of yarn that grows every day you show up.', 'flame', ['small', 'wide'], Streak),
  w('challenges', 'Challenges', 'Try something for a week or a month.', 'flag', ['tall', 'wide'], Challenges),
  w('medals', 'Bells', 'The newest bells on the collar, and which is next.', 'bell', ['small', 'wide'], Medals),
  w('goals', 'Goals', 'Your goals and the very next step for each.', 'target', ['tall', 'wide'], Goals),
  w('balance', 'Life balance', 'A flower with a petal for each part of life.', 'flower-2', ['tall', 'small', 'large'], Balance),
  w('weekreport', 'Your week', 'Your fullest day, best-kept habit, sleep, water and mood.', 'chart-line', ['wide', 'large'], WeekReport),
  w('heatmap', 'Activity map', 'Months of days, colored by how much was in them.', 'calendar-days', ['wide', 'large'], Heatmap, { many: true, Setup: HeatmapSetup }),
];
