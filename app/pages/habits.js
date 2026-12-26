import { html, useState, Icon, Btn, IconBtn, Chip, Seg, PawCheck, Bar, Empty, toast } from '../lib/ui.js';
import { store, useCollection, useDays, useNotes, useObject } from '../lib/store.js';
import { AREAS, habitStreak, isHabitDone } from '../lib/derive.js';
import { addDays, dateOf, fmt, useToday, weekOf } from '../lib/dates.js';
import { MEDALS, TIERS, nextMedals, readStats } from '../lib/medals.js';
import { Bell } from '../art/growth.js';
import { HABIT_IDEAS } from '../widgets/growth-data.js';
import { challengeProgress, daysLabel, habitDue } from '../widgets/growth-logic.js';
import { ChallengeShelf, HabitEditor, PawDay, archiveHabit, areaOf, challengeText, leaveChallenge, longDay, newHabit, plural, removeHabit, tickHabit, useChallengeTick, useHabits, useSub } from '../widgets/growth-parts.js';

const TABS = [{ id: 'list', name: 'Habits' }, { id: 'challenges', name: 'Challenges' }, { id: 'medals', name: 'Bells' }];
const INTRO = { list: 'Small things, done often. A missed day is just a day.', challenges: 'Try something for a while. What counts is the days you do it, not the ones you miss.', medals: 'Bells for Shemai’s collar. Once earned, they stay.' };
export function HabitsPage() {
  const [tab, go] = useSub('habits', TABS.map((t) => t.id));
  return html`<div class="page-head"><div><h1>${{ list: 'Habits', challenges: 'Challenges', medals: 'Bells' }[tab]}</h1><p>${INTRO[tab]}</p></div><${Seg} label="Section" options=${TABS} value=${tab} onChange=${go} /></div>
    ${tab === 'list' ? html`<${HabitList} />` : tab === 'challenges' ? html`<${ChallengeTab} />` : html`<${MedalTab} />`}`;
}

function HabitList() {
  const today = useToday(), { active, items } = useHabits(), [settings] = useObject('settings'), ws = settings.weekStart ?? 1, [at, setAt] = useState(null), [edit, setEdit] = useState(null), [area, setArea] = useState('all');
  const day = at ?? today, days = weekOf(day, ws), away = items.filter((h) => h.archived), names = new Set(active.map((h) => h.name)), thisWeek = days.includes(today);
  const ideas = HABIT_IDEAS.filter((h) => area === 'all' || h.area === area);
  const addIdea = ({ about, ...h }) => { const r = store.add('habits', newHabit(h, today)); toast(`“${h.name}” added`, { undo: () => store.remove('habits', r.id) }); };
  return html`<div class="col gr-page">
    <section class="card"><div class="row between wrap gr-gap"><div class="row"><${IconBtn} icon="chevron-left" label="Previous week" onClick=${() => setAt(addDays(day, -7))} /><h2 class="gr-range-title">${thisWeek ? 'This week' : `${fmt(days[0])} to ${fmt(days[6])}`}</h2><${IconBtn} icon="chevron-right" label="Next week" disabled=${thisWeek} onClick=${() => setAt(addDays(day, 7))} />${!thisWeek && html`<${Btn} small kind="ghost" onClick=${() => setAt(null)}>Back to this week<//>`}</div>
        <${Btn} kind="primary" icon="plus" onClick=${() => setEdit({})}>New habit<//></div>
      ${!active.length ? html`<div style="min-height:230px;display:grid"><${Empty} cat="sit">Nothing here yet. Start with one, the smallest you can think of. There are ideas just below.<//></div>`
        : html`<div class="gr-gridwrap"><table class="gr-grid"><thead><tr><th scope="col"><span class="sr">Habit</span></th>${days.map((d) => html`<th scope="col" key=${d} class=${d === today ? 'now' : ''}><span>${fmt(d, { weekday: 'short' })}</span><b>${dateOf(d).getDate()}</b></th>`)}<th scope="col"><span class="sr">Options</span></th></tr></thead>
          <tbody>${active.map((h) => { const run = habitStreak(h, today); return html`<tr key=${h.id}><th scope="row"><div class="row"><span class="gr-disc"><${Icon} name=${h.icon} /></span><div class="grow"><b>${h.name}</b><span class="small muted">${daysLabel(h.days, ws)}${run > 1 ? `, ${run} in a row` : ''}</span></div></div></th>
            ${days.map((d) => { const planned = !h.days?.length || h.days.includes(dateOf(d).getDay()); return html`<td key=${d} class=${d === today ? 'now' : ''}><${PawDay} size=${36} done=${isHabitDone(h.id, d)} off=${!planned} disabled=${d > today} label=${`${h.name}, ${longDay(d)}${planned ? '' : ', not planned'}`} onToggle=${() => tickHabit(h, d)} /></td>`; })}
            <td class="gr-tools"><${IconBtn} icon="pencil" size=${15} label=${`Edit ${h.name}`} onClick=${() => setEdit(h)} /><${IconBtn} icon="archive" size=${15} label=${`Put ${h.name} away`} onClick=${() => archiveHabit(h)} /><${IconBtn} icon="trash-2" size=${15} label=${`Delete ${h.name}`} onClick=${() => removeHabit(h)} /></td></tr>`; })}</tbody>
          <tfoot><tr><th scope="row" class="small muted">Kept</th>${days.map((d) => { const due = active.filter((h) => habitDue(h, d)); return html`<td key=${d} class=${`small muted num ${d === today ? 'now' : ''}`}>${d > today || !due.length ? '' : `${due.filter((h) => isHabitDone(h.id, d)).length}/${due.length}`}</td>`; })}<td></td></tr></tfoot></table></div>
          <p class="small muted gr-hint">Forgot to tick something? Go back and fill it in. Faded paws are days you didn’t plan, but they still count for you.</p>`}
      ${away.length > 0 && html`<details class="gr-away"><summary>Put away (${away.length})</summary>${away.map((h) => html`<div class="item" key=${h.id}><${Icon} name=${h.icon} class="muted" /><span class="label">${h.name}</span><${Btn} small icon="undo-2" onClick=${() => store.update('habits', h.id, { archived: false })}>Bring back<//><${IconBtn} icon="trash-2" size=${15} label=${`Delete ${h.name}`} onClick=${() => removeHabit(h)} /></div>`)}</details>`}</section>
    <section class="card col"><div class="row between wrap gr-gap"><h2>Ideas to borrow</h2></div><div class="row wrap" role="group" aria-label="Filter ideas by area"><${Chip} on=${area === 'all'} onClick=${() => setArea('all')}>All<//>${AREAS.map((a) => html`<${Chip} key=${a.id} icon=${a.icon} on=${area === a.id} onClick=${() => setArea(a.id)}>${a.name}<//>`)}</div>
      <div class="gr-cards slim">${ideas.map((h) => { const has = names.has(h.name); return html`<div class="gr-idea" key=${h.name}><span class="gr-disc"><${Icon} name=${h.icon} /></span><div class="grow"><b>${h.name}</b><p class="small soft">${h.about}${h.days.length ? ` ${daysLabel(h.days, ws)}.` : ''}</p></div><${IconBtn} icon=${has ? 'check' : 'plus'} solid disabled=${has} label=${has ? `${h.name} is on your list` : `Add ${h.name}`} onClick=${() => addIdea(h)} /></div>`; })}</div></section>
    ${edit && html`<${HabitEditor} habit=${edit.id ? edit : { startDate: today }} onClose=${() => setEdit(null)} />`}</div>`;
}

function ChallengeTab() {
  const today = useToday(), { items } = useCollection('challenges'), [tick, won] = useChallengeTick(today);
  const live = items.filter((c) => !c.finishedAt), past = items.filter((c) => c.finishedAt).sort((a, b) => b.finishedAt.localeCompare(a.finishedAt));
  return html`<div class="col gr-page">${live.length > 0 && html`<div class="gr-live">${live.map((c) => { const n = challengeProgress(c), on = c.doneDates?.includes(today), yest = addDays(today, -1), missed = c.startDate <= yest && !c.doneDates?.includes(yest);
      return html`<section class="card gr-chal" key=${c.id}><div class="row"><span class="gr-disc lg"><${Icon} name=${c.icon} size=${22} /></span><div class="grow"><h2>${c.title}</h2><p class="small soft">${challengeText(c)}</p></div><${IconBtn} icon="x" size=${16} label=${`Leave ${c.title}`} onClick=${() => leaveChallenge(c)} /></div>
        <div class="gr-pawtrail" role="img" aria-label=${`${n} of ${c.days} days done`}>${Array.from({ length: c.days }, (_, i) => html`<i key=${i} class=${i < n ? 'on' : ''} />`)}</div>
        <div class="row between wrap"><span class="soft">${n ? `${n} of ${c.days} days done` : `${c.days} days, whenever you’re ready`}</span><div class="row">${missed && html`<${Btn} small kind="ghost" onClick=${() => tick(c, yest)}>I did it yesterday<//>`}<div class="gr-today"><span class="small">${on ? 'Done today' : 'Tick today'}</span><${PawCheck} done=${on} onToggle=${() => tick(c, today)} label=${`${c.title}, done today`} /></div></div></div></section>`; })}</div>`}
    <section class="card col"><h2>${live.length ? 'Pick another' : 'Pick your first'}</h2><${ChallengeShelf} /></section>
    ${past.length > 0 && html`<section class="card"><h2>Finished</h2>${past.map((c) => html`<div class="item" key=${c.id}><${Icon} name=${c.icon} class="muted" /><span class="label">${c.title}</span><span class="small muted">${plural(c.days, 'day')}, finished ${new Date(c.finishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span></div>`)}</section>`}${won}</div>`;
}

function MedalTab() {
  useDays([]); useNotes(); for (const n of ['tasks', 'habits', 'challenges', 'goals', 'balance', 'checkins', 'books', 'people']) useCollection(n);
  const { items } = useCollection('medals'), have = new Map(items.map((x) => [x.key, x])), rest = new Map(nextMedals(readStats(), have).map((x) => [x.medal.key, x])), up = [...rest.values()].slice(0, 3), [ring, setRing] = useState(null), total = MEDALS.filter((x) => have.has(x.key)).length;
  return html`<div class="col gr-page"><section class="card gr-medalhead"><div><span class="big">${total}</span> <span class="soft">of ${MEDALS.length} bells</span></div>${up.length > 0 && html`<div class="gr-up"><h3>Closest to earning</h3>${up.map((x) => html`<div key=${x.medal.key}><div class="row between"><b class="ellipsis">${x.medal.name}</b><span class="small muted num">${x.value} of ${x.medal.target}</span></div><${Bar} value=${x.share} /><p class="small soft">${x.medal.about}</p></div>`)}</div>`}</section>
    ${TIERS.map((t) => { const list = MEDALS.filter((x) => x.tier === t.id); return html`<section class="card" key=${t.id}><div class="row between wrap"><div><h2>${t.name}</h2><p class="small soft">${t.text}</p></div><span class="small muted num">${list.filter((x) => have.has(x.key)).length} of ${list.length}</span></div>
      <div class="gr-shelf-bells">${list.map((x) => { const got = have.get(x.key), left = rest.get(x.key); return html`<button type="button" key=${x.key} class=${`gr-medal ${got ? 'got' : ''} ${ring === x.key ? 'ring' : ''}`} onClick=${() => { setRing(null); requestAnimationFrame(() => setRing(x.key)); }}><${Bell} tier=${x.tier} icon=${x.icon} earned=${!!got} size=${88} /><b>${x.name}</b><span class="small soft">${x.about}</span><span class="small muted">${got ? `Earned ${new Date(got.earnedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}` : `${left?.value ?? x.target} of ${x.target}`}</span></button>`; })}</div></section>`; })}</div>`;
}
