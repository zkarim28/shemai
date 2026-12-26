import { html, useState, Icon, Btn, IconBtn, Seg, PawCheck, Bar, Empty, Field, SavedText, CatFace, CatSleep, toast, onEnter } from '../lib/ui.js';
import { store, useCollection, useObject } from '../lib/store.js';
import { daysBetween } from '../lib/derive.js';
import { addDays, fmt, relDay, useToday, weekStartOf } from '../lib/dates.js';
import { BalanceFlower } from '../art/growth.js';
import { AREA_CATEGORY, TINY_STEPS } from '../widgets/growth-data.js';
import { addMonths, goalShare, lowestArea, moveItem, sortGoals } from '../widgets/growth-logic.js';
import { BalanceRater, GoalEditor, TipArea, addStep, areaOf, goalLine, monthName, monthOf, removeGoal, setStep, useBalance, useGoalFinish, useSub } from '../widgets/growth-parts.js';

const TABS = [{ id: 'goals', name: 'Goals' }, { id: 'balance', name: 'Life balance' }, { id: 'checkin', name: 'Weekly check-in' }];
const INTRO = { goals: 'Big things, cut into steps small enough for paws.', balance: 'Eight parts of life, rated once a month. There is no perfect flower.', checkin: 'Two quiet minutes to notice how the week went.' };
export function GoalsPage() {
  const [tab, go] = useSub('goals', TABS.map((t) => t.id));
  return html`<div class="page-head"><div><h1>${TABS.find((t) => t.id === tab).name}</h1><p>${INTRO[tab]}</p></div><${Seg} label="Section" options=${TABS} value=${tab} onChange=${go} /></div>
    ${tab === 'goals' ? html`<${GoalList} />` : tab === 'balance' ? html`<${BalanceTab} />` : html`<${CheckinTab} />`}`;
}

// ------------------------------------------------------------------ goals
function GoalList() {
  const today = useToday(), { items } = useCollection('goals'), [edit, setEdit] = useState(null), [finish, won] = useGoalFinish();
  const open = sortGoals(items.filter((g) => !g.done)), past = items.filter((g) => g.done).sort((a, b) => b.done.localeCompare(a.done));
  return html`<div class="col gr-page">${open.length > 0 && html`<div><${Btn} kind="primary" icon="plus" onClick=${() => setEdit({})}>New goal<//></div>`}
    ${!open.length && html`<section class="card" style="min-height:280px;display:grid"><${Empty} cat="sit" action=${html`<${Btn} kind="primary" icon="target" onClick=${() => setEdit({})}>Set a goal<//>`}>${past.length ? 'No goals on the go. Enjoy the quiet, or pick the next one.' : 'What would you love to have done a few months from now?'}<//></section>`}
    <div class="gr-goalgrid">${open.map((g) => html`<${GoalCard} key=${g.id} g=${g} today=${today} onEdit=${() => setEdit(g)} finish=${finish} />`)}</div>
    ${past.length > 0 && html`<section class="card"><h2>Reached</h2>${past.map((g) => html`<div class="item" key=${g.id}><${Icon} name="trophy" class="gr-gold" /><span class="label">${g.title}</span><span class="small muted">${new Date(g.done).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</span><${Btn} small kind="ghost" onClick=${() => store.update('goals', g.id, { done: null })}>Reopen<//><${IconBtn} icon="trash-2" size=${15} label=${`Delete ${g.title}`} onClick=${() => removeGoal(g)} /></div>`)}</section>`}
    ${edit && html`<${GoalEditor} goal=${edit.id ? edit : null} onClose=${() => setEdit(null)} />`}${won}</div>`;
}
function GoalCard({ g, today, onEdit, finish }) {
  const [text, set] = useState(''), steps = g.steps ?? [], area = areaOf(g.area), left = g.due ? daysBetween(today, g.due) : null, all = steps.length > 0 && steps.every((s) => s.done);
  const add = () => { const t = text.trim(); if (t) { addStep(g, t); set(''); } };
  const move = (i, by) => store.update('goals', g.id, (x) => ({ steps: moveItem(x.steps, i, by) }));
  const drop = (s, i) => { store.update('goals', g.id, (x) => ({ steps: x.steps.filter((y) => y.id !== s.id) })); toast('Step removed', { undo: () => store.update('goals', g.id, (x) => ({ steps: [...x.steps.slice(0, i), s, ...x.steps.slice(i)] })) }); };
  return html`<section class="card gr-goal"><div class="row gr-top"><span class="gr-disc lg"><${Icon} name=${area.icon} size=${20} /></span><div class="grow"><h2>${g.title}</h2><p class="small muted">${area.name}${g.due ? html`<span>, ${left < 0 ? `was due ${fmt(g.due)}. Move the date if you like.` : left === 0 ? 'due today' : `by ${relDay(g.due, today)}${left > 6 ? `, ${left} days away` : ''}`}</span>` : ''}</p></div>
      <div class="row gr-tight"><${IconBtn} icon="pencil" size=${15} label=${`Edit ${g.title}`} onClick=${onEdit} /><${IconBtn} icon="trash-2" size=${15} label=${`Delete ${g.title}`} onClick=${() => removeGoal(g)} /></div></div>
    ${g.why && html`<p class="gr-why">${g.why}</p>`}
    <div class="row"><div class="grow"><${Bar} value=${goalShare(g)} /></div><span class="small muted num">${goalLine(g)}</span></div>
    <div>${steps.map((s, i) => html`<div class=${`item gr-stepline ${s.done ? 'done' : ''}`} key=${s.id}><${PawCheck} done=${s.done} label=${s.title} onToggle=${(done) => setStep(g, s.id, { done })} /><${SavedText} multiline rows="1" class="gr-steptext" aria-label="Step" maxlength="160" value=${s.title} onKeyDown=${onEnter((e) => e.target.blur())} onSave=${(v) => v.trim() && setStep(g, s.id, { title: v.replace(/\s*\n\s*/g, ' ').trim() })} />
      <div class="row gr-tight gr-faint"><${IconBtn} icon="chevron-up" size=${15} label=${`Move “${s.title}” up`} disabled=${i === 0} onClick=${() => move(i, -1)} /><${IconBtn} icon="chevron-down" size=${15} label=${`Move “${s.title}” down`} disabled=${i === steps.length - 1} onClick=${() => move(i, 1)} /><${IconBtn} icon="x" size=${15} label=${`Remove “${s.title}”`} onClick=${() => drop(s, i)} /></div></div>`)}
      <div class="gr-quick"><input class="input" maxlength="160" aria-label=${`Add a step to ${g.title}`} placeholder=${steps.length ? 'Add another step' : 'What is the very first small step?'} value=${text} onInput=${(e) => set(e.target.value)} onKeyDown=${onEnter(add)} />${text.trim() && html`<${IconBtn} icon="plus" solid label="Add step" onClick=${add} />`}</div></div>
    <div class="row gr-end"><${Btn} small kind=${all ? 'primary' : ''} icon="check" onClick=${() => finish(g)}>${all ? 'Finish this goal' : 'Mark as reached'}<//></div></section>`;
}

// ---------------------------------------------------------------- balance
function BalanceTab() {
  const today = useToday(), now = monthOf(today), [month, setMonth] = useState(now), prev = addMonths(month, -1), { scores, rate, items } = useBalance(month), before = items.find((b) => b.id === prev)?.scores;
  const [sel, setSel] = useState(null), rated = Object.values(scores).filter(Boolean).length, avg = rated ? Object.values(scores).reduce((a, b) => a + (b || 0), 0) / rated : 0;
  return html`<div class="gr-baltab"><section class="card col"><div class="row"><${IconBtn} icon="chevron-left" label="Previous month" onClick=${() => setMonth(prev)} /><h2 class="gr-range-title">${monthName(month, true)}</h2><${IconBtn} icon="chevron-right" label="Next month" disabled=${month >= now} onClick=${() => setMonth(addMonths(month, 1))} /></div>
      <div class="gr-balance page"><div class="gr-flowerbox"><${TipArea}><${BalanceFlower} scores=${scores} before=${before} size=${330} selected=${sel} onPick=${setSel} label=${`Life balance for ${monthName(month, true)}`} /><//>
        <div class="gr-legend small soft"><span><i class="now" />${monthName(month)}</span>${before && html`<span><i class="was" />${monthName(prev)}</span>`}${rated > 0 && html`<span>Average ${avg.toFixed(1)}</span>`}</div></div>
      <div class="grow"><p class="soft">1 is thirsty, 10 is in full bloom. Go with your first thought.</p><${BalanceRater} scores=${scores} before=${before} onRate=${rate} selected=${sel} onSelect=${setSel} />${before && html`<p class="small muted gr-hint">The last column compares with ${monthName(prev)}.</p>`}</div></div></section>
    ${month === now && html`<${Focus} key=${now} scores=${scores} before=${before} rated=${rated} today=${today} />`}</div>`;
}
function Focus({ scores, before, rated, today }) {
  const [i, setI] = useState(0), id = rated >= 3 ? lowestArea(scores, before) : null;
  if (!id) return html`<section class="card gr-focus"><${CatFace} size=${64} mood=${4} /><div class="grow"><h2>Focus this week</h2><p class="soft">Rate at least three petals and Shemai will suggest one small thing to try.</p></div></section>`;
  const area = areaOf(id), step = TINY_STEPS[id][i % TINY_STEPS[id].length];
  const add = () => { const t = store.add('tasks', { title: step, date: today, time: null, minutes: 15, category: AREA_CATEGORY[id], done: null, notes: '' }); toast('Added to today’s to-dos', { undo: () => store.remove('tasks', t.id) }); };
  return html`<section class="card gr-focus"><${CatFace} size=${64} mood="wink" /><div class="grow"><p class="small muted">Focus this week</p><h2>${area.name}</h2><p>${step}.</p></div><div class="row wrap"><${Btn} kind="ghost" icon="refresh-cw" onClick=${() => setI(i + 1)}>Another idea<//><${Btn} kind="primary" icon="plus" onClick=${add}>Add to today<//></div></section>`;
}

// --------------------------------------------------------------- check-in
const ASK = [{ id: 'energy', name: 'Energy', lo: 'Flat', hi: 'Buzzing' }, { id: 'stress', name: 'Stress', lo: 'Calm', hi: 'Frazzled' }, { id: 'meTime', name: 'Time for me', lo: 'None', hi: 'Plenty' }];
function CheckinTab() {
  const today = useToday(), [settings] = useObject('settings'), ws = settings.weekStart ?? 1, now = weekStartOf(today, ws), [picked, setPicked] = useState(null), week = picked ?? now, { items } = useCollection('checkins');
  const rec = items.find((c) => c.id === week) ?? {}, save = (p) => (store.get('checkins').some((c) => c.id === week) ? store.update('checkins', week, p) : store.add('checkins', { id: week, energy: null, stress: null, meTime: null, word: '', win: '', ...p }));
  const range = (s) => `${fmt(s)} to ${fmt(addDays(s, 6))}`, past = items.filter((c) => c.id !== week && (c.energy || c.stress || c.meTime || c.word || c.win)).sort((a, b) => b.id.localeCompare(a.id));
  return html`<div class="col gr-page"><section class="card col gr-checkin"><div class="row wrap"><${IconBtn} icon="chevron-left" label="Previous week" onClick=${() => setPicked(addDays(week, -7))} /><h2 class="gr-range-title">${week === now ? 'This week' : range(week)}</h2><${IconBtn} icon="chevron-right" label="Next week" disabled=${week >= now} onClick=${() => setPicked(addDays(week, 7))} />${week === now ? html`<span class="small muted">${range(week)}</span>` : html`<${Btn} small kind="ghost" onClick=${() => setPicked(null)}>Back to this week<//>`}</div>
      <div class="gr-asks">${ASK.map((q) => html`<div key=${q.id} role="group" aria-label=${q.name}><b>${q.name}</b><div class="gr-five">${[1, 2, 3, 4, 5].map((v) => html`<button type="button" key=${v} aria-pressed=${rec[q.id] === v} class=${v <= (rec[q.id] ?? 0) ? 'fill' : ''} aria-label=${`${q.name}: ${v} of 5`} onClick=${() => save({ [q.id]: rec[q.id] === v ? null : v })}>${v}</button>`)}</div><div class="row between small muted"><span>${q.lo}</span><span>${q.hi}</span></div></div>`)}</div>
      <div class="gr-words"><${Field} label="The week in one word"><${SavedText} key=${`w${week}`} maxlength="30" placeholder="Sunlit" value=${rec.word ?? ''} onSave=${(word) => save({ word })} /><//><${Field} label="A win, however small"><${SavedText} key=${`v${week}`} maxlength="240" placeholder="I finally fixed the squeaky door" value=${rec.win ?? ''} onSave=${(win) => save({ win })} /><//></div></section>
    <section class="card"><h2>Weeks gone by</h2>${!past.length ? html`<div class="gr-side-empty" style="padding:16px 0"><${CatSleep} size=${96} /><p class="soft">Your past check-ins will gather here, so you can look back and see how things moved.</p></div>`
      : html`<div class="gr-gridwrap"><table class="gr-weeks"><thead><tr><th scope="col">Week</th>${ASK.map((q) => html`<th scope="col" key=${q.id}>${q.name}</th>`)}<th scope="col">One word</th><th scope="col">A win</th></tr></thead><tbody>${past.map((c) => html`<tr key=${c.id}><th scope="row"><button type="button" class="gr-link" aria-label=${`Open the week of ${range(c.id)}`} onClick=${() => { setPicked(c.id); scrollTo({ top: 0 }); }}>${range(c.id)}</button></th>${ASK.map((q) => html`<td key=${q.id}>${c[q.id] ? html`<span class="gr-pip5" role="img" aria-label=${`${c[q.id]} of 5`} title=${`${c[q.id]} of 5`}>${[1, 2, 3, 4, 5].map((v) => html`<i key=${v} class=${v <= c[q.id] ? 'on' : ''} />`)}</span>` : html`<span class="muted">–</span>`}</td>`)}<td><b>${c.word || '–'}</b></td><td class="soft">${c.win || '–'}</td></tr>`)}</tbody></table></div>`}</section></div>`;
}
