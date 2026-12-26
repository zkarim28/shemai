import { html, useState, useRef, useMemo, Icon, IconBtn, Btn, Frame, Field, Seg, Modal, Empty, toast, onEnter } from '../lib/ui.js';
import { useDay, useAllDays, useCollection, useObject, store } from '../lib/store.js';
import { fmt, dateOf, keyOf } from '../lib/dates.js';
import { parseAmount, toUnits, sumUnits, moneyFormat, currencyFor, CURRENCIES } from './mind-cents.js';

const OUT = [['food', 'Food', 'utensils'], ['home', 'Home', 'house'], ['travel', 'Travel', 'train-front'], ['health', 'Health', 'heart-pulse'], ['fun', 'Fun', 'party-popper'], ['shopping', 'Shops', 'shopping-bag'], ['gifts', 'Gifts', 'gift'], ['other', 'Other', 'ellipsis']];
const IN = [['pay', 'Pay', 'briefcase'], ['gift', 'Gift', 'gift'], ['refund', 'Refund', 'undo-2'], ['other', 'Other', 'coins']];
const catOf = (r) => (r.kind === 'in' ? IN : OUT).find((c) => c[0] === r.category) ?? ['other', r.category || 'Other', 'coins'];
const useMoney = () => { const [s] = useObject('settings'), code = s.currency ?? currencyFor(navigator.language); return useMemo(() => ({ code, ...moneyFormat(code) }), [code]); };
const monthName = (date) => fmt(date, { month: 'long', ...(date.slice(0, 4) !== String(new Date().getFullYear()) && { year: 'numeric' }) });

/** Everything a month needs, all in whole units. */
export function monthOf(records, month) {
  const list = records.filter((r) => r.date?.startsWith(month)), out = list.filter((r) => r.kind !== 'in');
  const cats = new Map();
  for (const r of out) { const id = catOf(r)[0]; cats.set(id, (cats.get(id) ?? 0) + toUnits(r.amount)); }
  return { list, spent: sumUnits(out), got: sumUnits(list.filter((r) => r.kind === 'in')), cats: OUT.map(([id, name, icon]) => ({ id, name, icon, units: cats.get(id) ?? 0 })).filter((c) => c.units).sort((a, b) => b.units - a.units) };
}
// Spending on a no-spend day simply lifts the mark; undo puts both back.
function log(rec) {
  const lifted = rec.kind !== 'in' && store.getDay(rec.date).noSpend, r = store.add('money', rec);
  if (lifted) store.patchDay(rec.date, { noSpend: undefined });
  return () => { store.remove('money', r.id); if (lifted) store.patchDay(rec.date, { noSpend: true }); };
}

function Money({ date, size }) {
  const { items } = useCollection('money'), [day, patch] = useDay(date), days = useAllDays(), m = useMoney(), [form, setForm] = useState(null), [ledger, setLedger] = useState(false), [text, setText] = useState(''), [nudge, setNudge] = useState(0), box = useRef();
  const month = date.slice(0, 7), sum = useMemo(() => monthOf(items, month), [items, month]);
  const spentToday = items.some((r) => r.date === date && r.kind !== 'in'), quiet = days.filter((d) => d.date.startsWith(month) && d.data.noSpend).length;
  const quick = (category) => {
    const amount = parseAmount(text, m);
    if (!amount) { setNudge((n) => n + 1); box.current?.focus(); return; }
    const undo = log({ date, amount, label: '', category, kind: 'out' });
    setText(''); toast(`${m.show(toUnits(amount))} on ${catOf({ category })[1].toLowerCase()}`, { undo });
  };
  const total = m.show(sum.spent);
  const head = html`<div class="md-spent"><div><span class=${`big ${total.length > 9 ? 'long' : ''} ${total.length > 13 ? 'longer' : ''}`}>${total}</span><span class="small soft">spent in ${monthName(date)}${sum.got ? `, ${m.show(sum.got)} in` : ''}</span></div></div>`;
  const calm = html`<button type="button" class="md-nospend" aria-pressed=${!!day.noSpend} disabled=${spentToday} title=${spentToday ? 'There is spending on this day' : 'Mark this as a day without spending'} onClick=${() => patch({ noSpend: day.noSpend ? undefined : true })}><${Icon} name=${day.noSpend ? 'leaf' : 'piggy-bank'} size=${15} />No-spend day${size !== 'small' && quiet > 0 && html`<span class="num">${quiet}<span class="sr"> this month</span></span>`}</button>`;
  const fast = html`<div class="md-fast"><label class=${`md-amount ${nudge ? (nudge % 2 ? 'shake-a' : 'shake-b') : ''}`}><span>${m.symbol}</span><input ref=${box} inputmode="decimal" autocomplete="off" maxlength="16" placeholder="Amount, then tap" aria-label="Amount spent" value=${text} onInput=${(e) => setText(e.target.value)} onKeyDown=${onEnter(() => { const amount = parseAmount(text, m); if (amount) setForm({ amount }); })} /></label>
    <div class="md-cats">${OUT.map(([id, name, icon]) => html`<button type="button" key=${id} aria-label=${`Spent on ${name.toLowerCase()}`} onClick=${() => quick(id)}><${Icon} name=${icon} size=${17} /><span>${name}</span></button>`)}</div></div>`;
  const none = 'What you spend this month will be sorted here.', bars = sum.cats.length ? html`<${Bars} cats=${size === 'tall' ? sum.cats.slice(0, 3) : sum.cats} m=${m} />` : size === 'large' ? html`<${Empty} cat="sleep" size=${64}>${none}<//>` : html`<p class="small muted">${none}</p>`;
  const acts = html`<${IconBtn} icon="receipt" label="See the month" onClick=${() => setLedger(true)} /><${IconBtn} icon="plus" label="Add with details" onClick=${() => setForm({})} />`;
  const modals = html`${ledger && html`<${Ledger} start=${month} m=${m} onEdit=${setForm} onClose=${() => setLedger(false)} />`}${form && html`<${MoneyForm} item=${form} date=${date} m=${m} onClose=${(saved, gone) => { setForm(null); if (gone) setLedger(false); if (saved && !form.id) setText(''); }} />`}`;
  if (size === 'small') return html`<${Frame} icon="wallet" title="Money" actions=${acts}><div class="md-stack">${head}<div class="row">${calm}</div></div>${modals}<//>`;
  if (size === 'large') { const recent = [...sum.list].sort(newest).slice(0, Math.min(4, Math.max(1, Math.floor((300 - 33 * sum.cats.length) / 34)))); return html`<${Frame} icon="wallet" title="Money" actions=${acts}><div class="md-money large"><div>${head}${fast}${calm}</div><div>${bars}${recent.length > 0 && html`<div class="md-recent"><h4 class="small soft">Lately</h4>${recent.map((r) => html`<${Entry} key=${r.id} r=${r} m=${m} onEdit=${setForm} />`)}</div>`}</div></div>${modals}<//>`; }
  return html`<${Frame} icon="wallet" title="Money" actions=${acts}><div class="md-money tall">${head}${fast}${bars}${calm}</div>${modals}<//>`;
}
const Bars = ({ cats, m }) => html`<div class="md-bars">${cats.map((c) => html`<div key=${c.id}><span>${c.name}</span><b class="num">${m.show(c.units)}</b><i><em style=${`width:${Math.max(2, (c.units / cats[0].units) * 100)}%`} /></i></div>`)}</div>`;
const newest = (a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1);
const Entry = ({ r, m, onEdit }) => { const c = catOf(r); return html`<button type="button" class="md-entry" aria-label=${`Edit ${r.label || c[1]}, ${m.show(toUnits(r.amount))}`} onClick=${() => onEdit(r)}><${Icon} name=${c[2]} size=${16} /><span class="grow ellipsis">${r.label || c[1]}</span><b class=${`num ${r.kind === 'in' ? 'in' : ''}`}>${r.kind === 'in' ? '+' : ''}${m.show(toUnits(r.amount))}</b></button>`; };

function Ledger({ start, m, onEdit, onClose }) {
  const { items } = useCollection('money'), [month, setMonth] = useState(start), sum = monthOf(items, month), days = [...new Set(sum.list.map((r) => r.date))].sort().reverse();
  const step = (n) => { const d = dateOf(`${month}-15`); d.setMonth(d.getMonth() + n); setMonth(keyOf(d).slice(0, 7)); };
  return html`<${Modal} title="Money" onClose=${onClose}><div class="row between"><${IconBtn} icon="chevron-left" label="Month before" onClick=${() => step(-1)} /><h3>${fmt(`${month}-15`, { month: 'long', year: 'numeric' })}</h3><${IconBtn} icon="chevron-right" label="Month after" onClick=${() => step(1)} /></div>
    <div class="md-sums"><div><span class="small soft">Spent</span><b class="num">${m.show(sum.spent)}</b></div><div><span class="small soft">Came in</span><b class="num">${m.show(sum.got)}</b></div><div><span class="small soft">Difference</span><b class="num">${m.show(sum.got - sum.spent)}</b></div></div>
    ${sum.cats.length > 0 && html`<${Bars} cats=${sum.cats} m=${m} />`}
    ${days.map((d) => html`<section key=${d}><h4 class="small muted" style="margin-bottom:2px">${fmt(d, { weekday: 'long', month: 'short', day: 'numeric' })}</h4>${sum.list.filter((r) => r.date === d).sort(newest).map((r) => html`<${Entry} key=${r.id} r=${r} m=${m} onEdit=${onEdit} />`)}</section>`)}
    ${!days.length && html`<${Empty}>Nothing written down for this month.<//>`}<//>`;
}

const plain = (n, m) => (n ? String(Number.isInteger(n) ? n : n.toFixed(m.digits)).replace('.', m.decimal) : '');
// A dialog blocks clicks on the undo message, so after deleting, the list behind this form closes too.
function MoneyForm({ item, date, m, onClose }) {
  const isNew = !item.id, [f, set] = useState({ kind: item.kind ?? 'out', amount: plain(item.amount, m), label: item.label ?? '', category: item.category ?? 'food', date: item.date ?? date }), p = (x) => set((v) => ({ ...v, ...x }));
  const amount = parseAmount(f.amount, m), ok = amount && f.date, cats = f.kind === 'in' ? IN : OUT;
  const save = () => {
    if (!ok) return;
    const rec = { kind: f.kind, amount, label: f.label.trim(), category: cats.some((c) => c[0] === f.category) ? f.category : cats[0][0], date: f.date };
    if (isNew) { const undo = log(rec); toast(`${m.show(toUnits(amount))} ${f.kind === 'in' ? 'came in' : 'logged'}`, { undo }); }
    else { store.update('money', item.id, rec); if (rec.kind === 'out' && store.getDay(rec.date).noSpend) store.patchDay(rec.date, { noSpend: undefined }); }
    onClose(true);
  };
  const remove = () => { store.remove('money', item.id); onClose(false, true); toast('Entry deleted', { undo: () => store.restore('money', item.id) }); };
  return html`<${Modal} title=${isNew ? 'Add to money' : 'Edit entry'} onClose=${() => onClose()} foot=${html`${!isNew && html`<${Btn} kind="danger ghost" icon="trash-2" onClick=${remove}>Delete<//><span class="grow" />`}<${Btn} onClick=${() => onClose()}>Cancel<//><${Btn} kind="primary" disabled=${!ok} onClick=${save}>${isNew ? 'Add' : 'Save'}<//>`}>
    <div><${Seg} label="Direction" value=${f.kind} onChange=${(kind) => p({ kind, category: kind === 'in' ? 'pay' : 'food' })} options=${[{ id: 'out', name: 'Spent' }, { id: 'in', name: 'Came in' }]} /></div>
    <${Field} label="Amount"><span class="md-amount big"><span>${m.symbol}</span><input inputmode="decimal" autofocus autocomplete="off" maxlength="16" placeholder="0" value=${f.amount} onInput=${(e) => p({ amount: e.target.value })} onKeyDown=${onEnter(save)} /></span><//>
    <div class="field"><span>Category</span><div class="md-cats form" role="group" aria-label="Category">${cats.map(([id, name, icon]) => html`<button type="button" key=${id} aria-pressed=${f.category === id} onClick=${() => p({ category: id })}><${Icon} name=${icon} size=${18} /><span>${name}</span></button>`)}</div></div>
    <${Field} label="What was it?"><input class="input" maxlength="100" placeholder="Optional" value=${f.label} onInput=${(e) => p({ label: e.target.value })} onKeyDown=${onEnter(save)} /><//>
    <${Field} label="Date"><input class="input" type="date" value=${f.date} onInput=${(e) => p({ date: e.target.value })} /><//><//>`;
}
function MoneySetup() {
  const [s, patch] = useObject('settings'), here = currencyFor(navigator.language), code = s.currency ?? here, names = useMemo(() => new Intl.DisplayNames(undefined, { type: 'currency' }), []);
  return html`<${Field} label="Currency"><select class="input" value=${code} onChange=${(e) => patch({ currency: e.target.value })}>${[...new Set([here, ...CURRENCIES, code])].map((c) => html`<option value=${c} selected=${c === code}>${names.of(c)} (${moneyFormat(c).symbol})</option>`)}</select><//><p class="small muted">This changes the symbol only. Amounts you’ve already logged aren’t converted.</p>`;
}

export default [{ id: 'money', name: 'Money', about: 'What you spent this month, sorted gently.', icon: 'wallet', group: 'Life', sizes: ['tall', 'large', 'small'], View: Money, Setup: MoneySetup }];
