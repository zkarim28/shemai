import { html, useState, useEffect, Frame, Btn, Seg, CatSleep, toast } from '../lib/ui.js';
import { useDay, store } from '../lib/store.js';
import { todayKey } from '../lib/dates.js';
import { useStopwatch, plural } from './body-shared.js';

const IN = 'Breathe in', HOLD = 'Hold', OUT = 'Breathe out';
const PATTERNS = [
  { id: 'slow', name: 'Slow', about: 'Even breaths, five seconds each way', parts: [[IN, 5], [OUT, 5]] },
  { id: 'box', name: 'Box', about: 'In, hold, out, hold, four seconds each', parts: [[IN, 4], [HOLD, 4], [OUT, 4], [HOLD, 4]] },
  { id: '478', name: '4-7-8', about: 'In for 4, hold for 7, out for 8', parts: [[IN, 4], [HOLD, 7], [OUT, 8]] },
];
const MINUTES = [1, 2, 3, 5].map((id) => ({ id, name: `${id} min` }));
const ease = (t) => (1 - Math.cos(Math.PI * t)) / 2;
const pick = (config) => ({ pattern: PATTERNS.find((p) => p.id === config.pattern) ?? PATTERNS[0], minutes: config.minutes ?? 1 });

function moment(parts, secs) {
  const cycle = parts.reduce((a, p) => a + p[1], 0); let t = secs % cycle, i = 0;
  while (t >= parts[i][1]) t -= parts[i++][1];
  const [word, len] = parts[i], full = parts[i][0] === IN ? ease(t / len) : word === OUT ? 1 - ease(t / len) : parts[i - 1][0] === IN ? 1 : 0;
  return { word, count: Math.ceil(len - t), full };
}
function Breathe({ date, size, config, setConfig }) {
  const { pattern, minutes } = pick(config), [day] = useDay(date), [live, setLive] = useState(false), had = day.breaths ?? 0;
  const cycle = pattern.parts.reduce((a, p) => a + p[1], 0), total = Math.max(1, Math.round((minutes * 60) / cycle)) * cycle;
  const log = (n) => { const d = todayKey(); store.patchDay(d, (x) => ({ breaths: (x.breaths ?? 0) + n })); toast(`${plural(n, 'calm minute')} added to today`); };
  const clock = useStopwatch(total * 1000, () => { setLive(false); log(minutes); });
  const start = () => { clock.seek(0); clock.start(); setLive(true); };
  // Whole minutes still count when someone stops early.
  const stop = () => { clock.pause(); setLive(false); const n = Math.min(minutes, Math.floor(clock.ms / 60000)); if (n) log(n); };
  useEffect(() => { if (live && !clock.running) { clock.pause(); setLive(false); } }, [clock.running]);
  const now = live ? moment(pattern.parts, clock.ms / 1000) : { full: 0 }, left = Math.ceil(total - clock.ms / 1000);
  const small = size === 'small', cat = small ? 88 : size === 'wide' ? 128 : 150;
  const scene = html`<div class="bd-breath" style=${`--full:${now.full}`}><i /><i /><${CatSleep} size=${cat} breath=${live ? now.full : undefined} /></div>`;
  const word = html`<div class="bd-word"><div class="sr" aria-live="polite">${live ? now.word : ''}</div><b aria-hidden="true">${now.word}</b><span class="big" aria-hidden="true">${now.count}</span></div>`;
  const timeLeft = html`<span class="small muted num">${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left</span>`;
  const today = had ? `${plural(had, 'minute')} logged` : 'Breathe along with Shemai';
  const options = html`<${Seg} label="Breathing pattern" value=${pattern.id} onChange=${(id) => setConfig({ pattern: id })} options=${PATTERNS} /><${Seg} label="How long" value=${minutes} onChange=${(m) => setConfig({ minutes: m })} options=${MINUTES.map((m) => (size === 'tall' ? { ...m, name: `${m.id}m` } : m))} />`;
  const go = live ? html`<${Btn} small icon="square" onClick=${stop}>Stop<//>` : html`<${Btn} small kind="primary" icon="play" onClick=${start}>Start<//>`;
  if (small) return html`<${Frame} icon="wind" title="Breathe"><div class="bd-split bd-breathe small"><div class="bd-side">${live ? word : html`<span class="soft small">${pattern.name}, ${minutes} min</span><span class="small muted">${had ? `${had} min logged` : 'A slow moment'}</span>`}<div>${go}</div></div>${scene}</div><//>`;
  if (size === 'wide') return html`<${Frame} icon="wind" title="Breathe" actions=${live ? timeLeft : html`<span class="small muted">${today}</span>`}><div class="bd-split bd-breathe wide">${scene}<div class="bd-side">${live ? html`${word}<div>${go}</div>` : html`${options}<div class="row">${go}<span class="small soft">${pattern.about}</span></div>`}</div></div><//>`;
  return html`<${Frame} icon="wind" title="Breathe" actions=${live && timeLeft}><div class="bd-breathe tall">${scene}${live ? word : html`<p class="small soft">${pattern.about}</p>${options}`}${go}${!live && html`<span class="small muted">${today}</span>`}</div><//>`;
}
function Setup({ config, setConfig }) {
  const { pattern, minutes } = pick(config);
  return html`<div class="field"><span>Pattern</span><${Seg} label="Pattern" value=${pattern.id} onChange=${(id) => setConfig({ pattern: id })} options=${PATTERNS} /></div><p class="small soft">${pattern.about}</p><div class="field"><span>How long</span><${Seg} label="How long" value=${minutes} onChange=${(m) => setConfig({ minutes: m })} options=${MINUTES} /></div><p class="small muted">If you feel light-headed, stop and breathe normally.</p>`;
}
export default { id: 'breathe', name: 'Breathe', about: 'Match your breath to a sleeping cat.', icon: 'wind', group: 'Body', sizes: ['wide', 'tall', 'small'], View: Breathe, Setup };
