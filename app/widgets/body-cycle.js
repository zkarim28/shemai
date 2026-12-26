import { html, Frame, IconBtn, Icon, CatSleep, Btn } from '../lib/ui.js';
import { useDay, useAllDays } from '../lib/store.js';
import { addDays, daysBetween, fmt, todayKey } from '../lib/dates.js';

const FLOWS = [{ id: 'spotting', name: 'Spots', long: 'Spotting' }, { id: 'light', name: 'Light' }, { id: 'medium', name: 'Medium' }, { id: 'heavy', name: 'Heavy' }];
const FEELS = ['Cramps', 'Tired', 'Headache', 'Bloated', 'Tender', 'Moody', 'Achy back', 'Skin'];

/** First days of each logged period up to `date`. A gap of two days or less is the same period; spotting alone doesn't start one. */
export function periodStarts(days, date) {
  const bleeding = days.filter((d) => d.date <= date && d.data.cycle?.flow && d.data.cycle.flow !== 'spotting').map((d) => d.date), starts = [];
  bleeding.forEach((d, i) => { if (!i || daysBetween(bleeding[i - 1], d) > 3) starts.push(d); });
  return starts;
}
/** Needs two full cycles (three starts). Very long gaps are probably unlogged months, so they are left out. */
export function estimateNext(starts) {
  const spans = starts.slice(1).map((d, i) => daysBetween(starts[i], d)).filter((n) => n >= 15 && n <= 60).slice(-6);
  if (spans.length < 2) return null;
  const avg = Math.round(spans.reduce((a, n) => a + n, 0) / spans.length), give = Math.max(2, Math.ceil((Math.max(...spans) - Math.min(...spans)) / 2));
  return { avg, give, date: addDays(starts.at(-1), avg), from: spans.length };
}
function Cycle({ date, config, setConfig }) {
  const [day, patch] = useDay(date), all = useAllDays(), cycle = day.cycle ?? {}, starts = periodStarts(all, date), last = starts.at(-1), n = last ? daysBetween(last, date) + 1 : null, guess = estimateNext(starts), old = n > 90;
  const set = (p) => patch((d) => { const c = { ...d.cycle, ...p }; for (const k in c) if (!c[k]?.length) delete c[k]; return { cycle: Object.keys(c).length ? c : undefined }; });
  const feel = (f) => { const s = cycle.symptoms ?? []; set({ symptoms: s.includes(f) ? s.filter((x) => x !== f) : [...s, f] }); };
  const actions = html`<${IconBtn} icon=${config.hidden ? 'eye' : 'eye-off'} label=${config.hidden ? 'Show' : 'Hide from view'} onClick=${() => setConfig({ hidden: !config.hidden })} />`;
  if (config.hidden) return html`<${Frame} icon="lock" title="Private" actions=${actions}><div class="empty"><${CatSleep} size=${110} /><div>Shemai is lying on this one.</div><${Btn} small onClick=${() => setConfig({ hidden: false })}>Show<//></div><//>`;
  const beads = guess && !old ? guess.avg : 0, shown = Math.min(n ?? 0, beads);
  return html`<${Frame} icon="flower-2" title="Cycle" actions=${actions}><div class="bd-cycle">
    <div class="top"><svg viewBox="0 0 90 90" width="86" height="86" aria-hidden="true">${beads ? Array.from({ length: beads }, (_, i) => { const a = (i / beads) * Math.PI * 2 - Math.PI / 2, now = i + 1 === shown; return html`<circle key=${i} cx=${45 + 38 * Math.cos(a)} cy=${45 + 38 * Math.sin(a)} r=${now ? 4.6 : 2.6} fill=${now ? 'var(--accent)' : i < shown ? 'var(--accent-2)' : 'var(--ink-3)'} opacity=${i < shown ? 1 : 0.45} />`; }) : html`<circle cx="45" cy="45" r="38" fill="none" stroke="var(--ink-3)" stroke-opacity=".5" stroke-width="3" stroke-dasharray="1 9" stroke-linecap="round" />`}
      <text x="45" y=${n && !old ? 53 : 51} text-anchor="middle" class="day">${n && !old ? n : '–'}</text></svg>
      <div class="col" style="gap:3px"><b>${!last ? 'Nothing logged yet' : old ? 'It’s been a while' : `Day ${n}`}</b><span class="small soft">${!last ? 'Log a flow below on the first day of your period.' : guess && !old ? (guess.date >= date ? `Next might be around ${fmt(guess.date)}, give or take ${guess.give} days` : `Estimated around ${fmt(guess.date)}. Cycles vary.`) : `Last started ${fmt(last)}`}</span></div></div>
    <div class="flows" role="group" aria-label="Flow">${FLOWS.map((f, i) => html`<button type="button" key=${f.id} aria-pressed=${cycle.flow === f.id} aria-label=${f.long ?? f.name} title=${f.long ?? f.name} onClick=${() => set({ flow: cycle.flow === f.id ? undefined : f.id })}><${Icon} name="droplet" size=${12 + i * 3} /><span>${f.name}</span></button>`)}</div>
    <div class="feels" role="group" aria-label="How you feel">${FEELS.map((f) => html`<button type="button" class=${`chip ${cycle.symptoms?.includes(f) ? 'on' : ''}`} key=${f} aria-pressed=${!!cycle.symptoms?.includes(f)} onClick=${() => feel(f)}>${f}</button>`)}</div>
    <p class="small muted">${guess ? 'Estimates are an average of what you logged, not medical advice.' : last ? 'After two full cycles you’ll see a rough estimate.' : 'Saved only on this computer.'}</p></div><//>`;
}
export default { id: 'cycle', name: 'Cycle', about: 'A private period and symptom log.', icon: 'flower-2', group: 'Body', sizes: ['tall'], View: Cycle };
