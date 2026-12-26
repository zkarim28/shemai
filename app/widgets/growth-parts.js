// Pieces shared by the growth widgets and by the Habits and Goals pages.
import { html, useState, useEffect, useLayoutEffect, useRef, Icon, Btn, IconBtn, Chip, Seg, PawCheck, Field, Modal, CatSit, Paw, Bar, toast, onEnter } from '../lib/ui.js';
import { store, uid, useCollection, useDays, useObject } from '../lib/store.js';
import { AREAS, toggleHabit } from '../lib/derive.js';
import { todayKey, fmt, addDays } from '../lib/dates.js';
import { BalanceFlower } from '../art/growth.js';
import { CHALLENGES, LEVELS, PICK_ICONS, guessHabit } from './growth-data.js';
import { challengeProgress, tickChallenge, goalShare, monthOf } from './growth-logic.js';

export const areaOf = (id) => AREAS.find((a) => a.id === id) ?? AREAS[1];
export const longDay = (d) => fmt(d, { weekday: 'long', month: 'long', day: 'numeric' });
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The part of the address after the page name, e.g. #/habits/medals -> 'medals'. */
export function useSub(page, tabs) {
  const read = () => location.hash.slice(2).split('/').slice(1), [parts, set] = useState(read);
  useEffect(() => { const f = () => { if (location.hash.slice(2).split('/')[0] === page) set(read()); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, [page]);
  return [tabs.includes(parts[0]) ? parts[0] : tabs[0], (t) => { location.hash = `#/${page}/${t}`; }];
}

/** Anything inside with data-tip gets a small label on hover and keyboard focus. */
export function TipArea({ children, class: cls = '', ...p }) {
  const box = useRef(), [tip, set] = useState(null);
  const show = (e) => { const el = e.target.closest?.('[data-tip]'); if (!el) { set(null); return; } const r = el.getBoundingClientRect(); set({ text: el.dataset.tip, x: r.left + r.width / 2, y: r.top }); };
  useLayoutEffect(() => { const el = box.current; if (!tip) { if (el.matches(':popover-open')) el.hidePopover(); return; } if (!el.matches(':popover-open')) el.showPopover(); const w = el.offsetWidth / 2 + 8; el.style.left = `${Math.max(w, Math.min(innerWidth - w, tip.x))}px`; el.style.top = `${tip.y - 8}px`; }, [tip]);
  return html`<div class=${`gr-tiparea ${cls}`} onPointerOver=${show} onPointerLeave=${() => set(null)} onFocusIn=${show} onFocusOut=${() => set(null)} ...${p}>${children}<div class="gr-tip" popover="manual" ref=${box} aria-hidden="true">${tip?.text}</div></div>`;
}

export function IconPicker({ value, onChange }) {
  const box = useRef();
  // Keep the chosen icon in view when typing a name picks one further down.
  useEffect(() => { const b = box.current, el = b.querySelector('[aria-pressed="true"]'); if (el && (el.offsetTop < b.scrollTop || el.offsetTop + el.offsetHeight > b.scrollTop + b.clientHeight)) b.scrollTop = el.offsetTop - 44; }, [value]);
  return html`<div ref=${box} class="gr-icons" role="group" aria-label="Icon">${PICK_ICONS.map((i) => html`<button type="button" key=${i} aria-label=${i.replaceAll('-', ' ')} aria-pressed=${i === value} onClick=${() => onChange(i)}><${Icon} name=${i} /></button>`)}</div>`;
}
const AreaChips = ({ value, onChange }) => html`<div class="field"><span>Area of life</span><div class="row wrap" role="group" aria-label="Area of life">${AREAS.map((a) => html`<${Chip} key=${a.id} icon=${a.icon} on=${a.id === value} onClick=${() => onChange(a.id)}>${a.name}<//>`)}</div></div>`;

// ----------------------------------------------------------------- habits
/** Habits plus a re-render whenever any day changes. */
export function useHabits() { useDays([]); const c = useCollection('habits'); return { ...c, active: c.items.filter((h) => !h.archived) }; }
export const newHabit = (h, startDate = todayKey()) => ({ name: '', icon: 'paw-print', area: 'mind', days: [], startDate, archived: false, ...h });
/** Tick or untick any past day. Filling in a day from before the habit began moves its beginning back. */
export function tickHabit(h, date) {
  if (h.startDate && date < h.startDate && !store.getDay(date).habits?.[h.id]) store.update('habits', h.id, { startDate: date });
  toggleHabit(h.id, date);
}
export function removeHabit(h) { store.remove('habits', h.id); toast(`“${h.name}” deleted`, { undo: () => store.restore('habits', h.id) }); }
export function archiveHabit(h) { store.update('habits', h.id, { archived: true }); toast(`“${h.name}” put away. Its history is kept.`, { undo: () => store.update('habits', h.id, { archived: false }) }); }

export function HabitEditor({ habit, onClose }) {
  const [settings] = useObject('settings'), ws = settings.weekStart ?? 1, [h, set] = useState(() => ({ ...newHabit(), ...habit })), isNew = !habit?.id, picked = useRef(!!habit?.icon);
  const p = (x) => set((o) => ({ ...o, ...x })), order = Array.from({ length: 7 }, (_, i) => (i + ws) % 7), dayName = (d) => fmt(addDays('2026-02-01', d), { weekday: 'short' });
  const save = () => { const name = h.name.trim(); if (!name) return; const rec = { ...h, name, days: h.days.length === 7 ? [] : [...h.days].sort() }; if (isNew) store.add('habits', rec); else store.update('habits', habit.id, rec); onClose(); if (isNew) toast(`“${name}” added`); };
  return html`<${Modal} title=${isNew ? 'New habit' : 'Edit habit'} onClose=${onClose} foot=${html`<${Btn} kind="ghost" onClick=${onClose}>Cancel<//><${Btn} kind="primary" disabled=${!h.name.trim()} onClick=${save}>${isNew ? 'Add habit' : 'Save'}<//>`}>
    <${Field} label="What would you like to do?"><input class="input" autofocus maxlength="80" value=${h.name} placeholder="Stretch before bed" onInput=${(e) => { const name = e.target.value; p(picked.current || !isNew ? { name } : { name, ...guessHabit(name) }); }} onKeyDown=${onEnter(save)} /><//>
    <div class="field"><span>Icon</span><${IconPicker} value=${h.icon} onChange=${(icon) => { picked.current = true; p({ icon }); }} /></div>
    <div class="field"><span>Which days? Leave them all off for every day.</span><div class="gr-dayset" role="group" aria-label="Days of the week">${order.map((d) => html`<button type="button" key=${d} aria-pressed=${h.days.includes(d)} onClick=${() => p({ days: h.days.includes(d) ? h.days.filter((x) => x !== d) : [...h.days, d] })}>${dayName(d)}</button>`)}</div></div>
    <${AreaChips} value=${h.area} onChange=${(area) => { picked.current = true; p({ area }); }} />
    <${Field} label="Counting from"><input type="date" class="input" style="max-width:190px" value=${h.startDate} onInput=${(e) => e.target.value && p({ startDate: e.target.value })} /><//>
  <//>`;
}
/** One day of a habit as a big paw. `off` days are not planned but can still be ticked. */
export const PawDay = ({ done, off, disabled, label, onToggle, size = 30 }) => html`<button type="button" class=${`gr-paw ${off ? 'off' : ''}`} style=${`--s:${size}px`} role="checkbox" aria-checked=${!!done} aria-label=${label} title=${label} disabled=${disabled} onClick=${onToggle}><${Paw} size=${Math.round(size * 0.56)} /></button>`;

// ------------------------------------------------------------- celebrating
export function Celebrate({ title, children, onClose, onUndo }) {
  return html`<${Modal} title=${title} onClose=${onClose} foot=${html`${onUndo && html`<${Btn} kind="ghost" onClick=${onUndo}>Not finished yet<//>`}<${Btn} kind="primary" onClick=${onClose}>Lovely<//>`}>
    <div class="gr-party"><div class="gr-confetti" aria-hidden="true">${Array.from({ length: 14 }, (_, i) => html`<i key=${i} style=${`left:${4 + i * 7}%;animation-delay:${(i * 37) % 60 / 100}s;color:var(--c-${['work', 'family', 'health', 'goals', 'fun', 'me'][i % 6]})`}><${Paw} size=${12 + (i * 5) % 10} /></i>`)}</div>
      <${CatSit} mood=${5} size=${150} collar="crown" /><p>${children}</p></div><//>`;
}

// -------------------------------------------------------------- challenges
export const challengeText = (c) => CHALLENGES.find((x) => x.key === c.key)?.text ?? 'Your own challenge.';
export function startChallenge({ key, title, icon, days }, startDate = todayKey()) {
  const c = store.add('challenges', { key, title, icon, days, startDate, doneDates: [], finishedAt: null });
  toast(`“${title}” started. Shemai is watching from the sofa.`, { undo: () => store.remove('challenges', c.id) });
}
export function leaveChallenge(c) { store.remove('challenges', c.id); toast(`You left “${c.title}”`, { undo: () => store.restore('challenges', c.id) }); }
/** [tick(challenge), celebration] */
export function useChallengeTick(date) {
  const [won, setWon] = useState(null);
  const tick = (c, day = date) => { const patch = tickChallenge(c, day); store.update('challenges', c.id, patch); if (patch.finishedAt && !c.finishedAt) setWon({ ...c, day }); };
  const undo = () => { store.update('challenges', won.id, (c) => ({ doneDates: c.doneDates.filter((d) => d !== won.day), finishedAt: null })); setWon(null); };
  return [tick, won && html`<${Celebrate} title="Challenge finished" onClose=${() => setWon(null)} onUndo=${undo}>You did “${won.title}” on ${plural(won.days, 'day')}. That deserves a long nap in the sun.<//>`];
}
export function ChallengeShelf({ onStart }) {
  const { items } = useCollection('challenges'), [level, setLevel] = useState('all'), [days, setDays] = useState(0), [own, setOwn] = useState(false);
  const list = CHALLENGES.filter((c) => (level === 'all' || c.level === level) && (!days || c.days === days)), running = new Set(items.filter((c) => !c.finishedAt).map((c) => c.key));
  const begin = (c) => { startChallenge(c); onStart?.(); };
  return html`<div class="col gr-shelf"><div class="row wrap between"><div class="row wrap"><${Seg} label="How hard" value=${level} onChange=${setLevel} options=${[{ id: 'all', name: 'All' }, ...LEVELS]} /><${Seg} label="How long" value=${days} onChange=${setDays} options=${[{ id: 0, name: 'Any length' }, ...[7, 14, 21, 30].map((d) => ({ id: d, name: `${d} days` }))]} /></div>
      <${Btn} icon=${own ? 'x' : 'pencil'} onClick=${() => setOwn(!own)}>${own ? 'Never mind' : 'Make your own'}<//></div>
    ${own && html`<${OwnChallenge} onStart=${(c) => { setOwn(false); begin(c); }} />`}
    <div class="gr-cards">${list.map((c) => { const on = running.has(c.key); return html`<div class="gr-idea" key=${c.key}><span class="gr-disc"><${Icon} name=${c.icon} /></span><div class="grow"><b>${c.title}</b><p class="small soft">${c.text}</p>
      <div class="gr-idea-foot"><span class="small muted">${c.days} days, ${LEVELS.find((l) => l.id === c.level).name.toLowerCase()}, ${areaOf(c.area).name.toLowerCase()}</span><${Btn} small icon=${on ? 'check' : 'plus'} disabled=${on} aria-label=${on ? `${c.title} is under way` : `Start ${c.title}`} onClick=${() => begin(c)}>${on ? 'Under way' : 'Start'}<//></div></div></div>`; })}
      ${!list.length && html`<p class="soft">Nothing with both of those. Try another length, or make your own.</p>`}</div></div>`;
}
function OwnChallenge({ onStart }) {
  const [title, setTitle] = useState(''), [days, setDays] = useState(7), [icon, setIcon] = useState('paw-print'), go = () => title.trim() && onStart({ key: `own-${uid()}`, title: title.trim(), icon, days });
  return html`<div class="gr-own"><${Field} label="Each day I will"><input class="input" autofocus maxlength="70" value=${title} placeholder="Learn one chord" onInput=${(e) => setTitle(e.target.value)} onKeyDown=${onEnter(go)} /><//>
    <${IconPicker} value=${icon} onChange=${setIcon} /><div class="row wrap between"><${Seg} label="How long" value=${days} onChange=${setDays} options=${[7, 14, 21, 30].map((d) => ({ id: d, name: `${d} days` }))} /><${Btn} kind="primary" disabled=${!title.trim()} onClick=${go}>Start challenge<//></div></div>`;
}
export const ChallengeModal = ({ onClose }) => html`<${Modal} wide title="Pick a challenge" onClose=${onClose}><${ChallengeShelf} onStart=${onClose} /><//>`;
/** One running challenge: tick, name, progress. */
export function ChallengeRow({ c, date, tick }) {
  const n = challengeProgress(c), done = c.doneDates?.includes(date), early = date < c.startDate;
  return html`<div class="item gr-crow">${early || date > todayKey() ? html`<span class="gr-disc sm"><${Icon} name=${c.icon} size=${15} /></span>` : html`<${PawCheck} done=${done} onToggle=${() => tick(c)} label=${`${c.title}, done on ${longDay(date)}`} />`}
    <div class="grow"><div class="gr-ctitle" title=${c.title}>${c.title}</div><div class="row"><div class="grow"><${Bar} value=${n / c.days} /></div><span class="small muted num">${n} of ${c.days}</span></div></div>
    ${!c.finishedAt && html`<${IconBtn} icon="x" size=${14} class="gr-faint" label=${`Leave ${c.title}`} onClick=${() => leaveChallenge(c)} />`}</div>`;
}

// ------------------------------------------------------------------- goals
export const setStep = (goal, id, patch) => store.update('goals', goal.id, (g) => ({ steps: (g.steps ?? []).map((s) => (s.id === id ? { ...s, ...patch } : s)) }));
export const addStep = (goal, title) => store.update('goals', goal.id, (g) => ({ steps: [...(g.steps ?? []), { id: uid(), title, done: false }] }));
export function removeGoal(g) { store.remove('goals', g.id); toast(`“${g.title}” deleted`, { undo: () => store.restore('goals', g.id) }); }
/** [finish(goal), celebration] */
export function useGoalFinish() {
  const [won, setWon] = useState(null);
  const finish = (g) => { store.update('goals', g.id, { done: new Date().toISOString() }); setWon(g); };
  return [finish, won && html`<${Celebrate} title="Goal reached" onClose=${() => setWon(null)} onUndo=${() => { store.update('goals', won.id, { done: null }); setWon(null); }}>“${won.title}” is done. Shemai has knocked something off a shelf in your honor.<//>`];
}
export function GoalEditor({ goal, onClose }) {
  const [g, set] = useState(() => ({ title: '', area: 'mind', why: '', due: null, ...goal })), [lines, setLines] = useState(''), isNew = !goal?.id, p = (x) => set((o) => ({ ...o, ...x }));
  const save = () => {
    const title = g.title.trim(); if (!title) return;
    const rec = { title, area: g.area, why: g.why.trim(), due: g.due || null };
    if (isNew) store.add('goals', { ...rec, done: null, steps: lines.split('\n').map((s) => s.trim()).filter(Boolean).map((s) => ({ id: uid(), title: s, done: false })) });
    else store.update('goals', goal.id, rec);
    onClose();
  };
  return html`<${Modal} title=${isNew ? 'New goal' : 'Edit goal'} onClose=${onClose} foot=${html`<${Btn} kind="ghost" onClick=${onClose}>Cancel<//><${Btn} kind="primary" disabled=${!g.title.trim()} onClick=${save}>${isNew ? 'Set this goal' : 'Save'}<//>`}>
    <${Field} label="What are you reaching for?"><input class="input" autofocus maxlength="120" value=${g.title} placeholder="Run five kilometers without stopping" onInput=${(e) => p({ title: e.target.value })} onKeyDown=${onEnter(save)} /><//>
    <${Field} label="Why it matters to you"><textarea class="input" rows="2" value=${g.why} placeholder="So the stairs stop winning" onInput=${(e) => p({ why: e.target.value })} /><//>
    ${isNew && html`<${Field} label="First small steps, one per line"><textarea class="input" rows="3" value=${lines} placeholder=${'Find my shoes\nWalk for ten minutes\nAsk Sam to join'} onInput=${(e) => setLines(e.target.value)} /><//>`}
    <${AreaChips} value=${g.area} onChange=${(area) => p({ area })} />
    <div class="row"><${Field} label="By when, if you like"><input type="date" class="input" style="width:190px" value=${g.due ?? ''} onInput=${(e) => p({ due: e.target.value || null })} /><//>${g.due && html`<${Btn} kind="ghost" small class="gr-low" onClick=${() => p({ due: null })}>No date<//>`}</div>
  <//>`;
}
export const goalLine = (g) => { const all = g.steps?.length ?? 0, n = g.steps?.filter((s) => s.done).length ?? 0; return all ? `${n} of ${all}` : 'No steps yet'; };
export { goalShare };

// ----------------------------------------------------------------- balance
export function useBalance(month) {
  const { items } = useCollection('balance'), rec = items.find((b) => b.id === month);
  const rate = (area, v) => (store.get('balance').some((b) => b.id === month) ? store.update('balance', month, (b) => ({ scores: { ...b.scores, [area]: v } })) : store.add('balance', { id: month, scores: { [area]: v } }));
  return { scores: rec?.scores ?? {}, rate, items };
}
export const monthName = (ym, long) => fmt(`${ym}-01`, long ? { month: 'long', year: 'numeric' } : { month: 'long' });
/** A 1-10 slider that also knows how to look "not rated yet". */
export function Rate({ area, value, onRate }) {
  const set = (e) => { const v = +e.target.value; if (v !== value) onRate(v); };
  return html`<input type="range" class=${`gr-range ${value ? '' : 'unset'}`} min="1" max="10" step="1" value=${value || 5} style=${`--v:${value ? ((value - 1) / 9) * 100 : 0}%`} aria-label=${`${area.name}, 1 to 10`} aria-valuetext=${value ? `${value} of 10` : 'Not rated yet'} onInput=${set} onPointerUp=${set} onKeyDown=${(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(e); } }} />`;
}
export function BalanceRater({ scores, before, onRate, selected, onSelect }) {
  return html`<div class="gr-rater">${AREAS.map((a) => { const v = scores[a.id], d = v && before?.[a.id] ? v - before[a.id] : null; return html`<div key=${a.id} class=${selected === a.id ? 'on' : ''} onPointerDown=${() => onSelect?.(a.id)} onFocusIn=${() => onSelect?.(a.id)}><${Icon} name=${a.icon} size=${16} /><span class="ellipsis">${a.name}</span><${Rate} area=${a} value=${v} onRate=${(x) => onRate(a.id, x)} /><b class="num">${v ?? '–'}</b>${before && html`<small class="num" title="Compared with last month">${d === null ? '' : d > 0 ? `+${d}` : d < 0 ? `−${-d}` : 'same'}</small>`}</div>`; })}</div>`;
}
export function BalanceModal({ month, onClose }) {
  const { scores, rate } = useBalance(month), [sel, setSel] = useState(null);
  return html`<${Modal} wide title=${`Life balance in ${monthName(month)}`} onClose=${onClose} foot=${html`<${Btn} kind="primary" onClick=${onClose}>Done<//>`}><p class="soft">How does each part of life feel right now? 1 is thirsty, 10 is in full bloom. Go with your first thought.</p>
    <div class="gr-balance"><${BalanceFlower} scores=${scores} size=${250} selected=${sel} onPick=${setSel} label="Life balance" /><${BalanceRater} scores=${scores} onRate=${rate} selected=${sel} onSelect=${setSel} /></div><//>`;
}
export { monthOf };
