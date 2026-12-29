import { html, render, useState, useEffect, useRef, useLayoutEffect, useErrorBoundary, Icon, CatFace, CatSleep, Toasts, Btn, Empty } from './lib/ui.js';
import { loadAll, useObject, useStatus } from './lib/store.js';
import { Dashboard } from './pages/today.js';
import { WeekPage } from './pages/week.js';
import { NotesPage } from './pages/notes.js';
import { HabitsPage } from './pages/habits.js';
import { GoalsPage } from './pages/goals.js';
import { SettingsPage, Welcome } from './pages/settings.js';
import { MedalWatcher } from './lib/medals.js';
import { startBounce, motionFor, onMacMotion } from './lib/bounce.js';
import { UpdateButton, InstallerCleanup, startDesktop, matchWindow } from './lib/desktop.js';

const PAGES = [
  { id: 'today', name: 'Today', icon: 'sun', view: Dashboard },
  { id: 'week', name: 'Calendar', icon: 'calendar-days', view: WeekPage },
  { id: 'habits', name: 'Habits', icon: 'sprout', view: HabitsPage },
  { id: 'goals', name: 'Goals', icon: 'target', view: GoalsPage },
  { id: 'notes', name: 'Notes', icon: 'notebook-pen', view: NotesPage },
  { id: 'settings', name: 'Settings', icon: 'settings-2', view: SettingsPage },
];
const route = () => location.hash.slice(2).split('/')[0] || 'today';

/** The highlight in the sidebar slides to whichever page is open. */
function NavPill({ page }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const pill = ref.current, nav = pill.parentNode;
    const place = () => { const a = nav.querySelector('.nav[aria-current]'); if (a) Object.assign(pill.style, { transform: `translate(${a.offsetLeft}px,${a.offsetTop}px)`, width: `${a.offsetWidth}px`, height: `${a.offsetHeight}px` }); };
    place(); const o = new ResizeObserver(place); o.observe(nav); nav.querySelectorAll('.nav').forEach((a) => o.observe(a)); return () => o.disconnect();
  }, [page]);
  return html`<i ref=${ref} class="nav-pill" aria-hidden="true" />`;
}
function Guard({ children }) {
  const [error, reset] = useErrorBoundary((e) => console.error(e));
  return error ? html`<div class="card"><${Empty} action=${html`<${Btn} onClick=${reset}>Try again<//>`}>This page ran into a problem. Your data is safe.<//></div>` : children;
}
function App() {
  const [settings] = useObject('settings'), status = useStatus(), [page, setPage] = useState(route);
  useEffect(() => { const f = () => { setPage(route()); scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  useEffect(() => {
    const d = document.documentElement.dataset;
    d.theme = settings.theme ?? 'dusk'; d.cards = settings.cards ?? 'glass'; d.corners = settings.corners ?? 'round'; d.text = settings.text ?? 'normal'; d.motion = motionFor(settings.motion);
    matchWindow();
    return onMacMotion(() => { d.motion = motionFor(settings.motion); });
  }, [settings]);
  const cur = PAGES.find((p) => p.id === page) ?? PAGES[0];
  useEffect(() => { document.title = cur.id === 'today' ? 'Shemai' : `${cur.name} · Shemai`; }, [cur]);
  if (!settings.onboarded) return html`<${Welcome} /><${Toasts} />`;
  return html`<div class="app">
    <aside class="side"><nav class="side-in" aria-label="Main"><div class="brand"><${CatFace} size=${40} collar=${settings.collar} />Shemai</div><${NavPill} page=${cur.id} />
      ${PAGES.map((p) => html`<a key=${p.id} class="nav" href=${`#/${p.id}`} aria-current=${p === cur ? 'page' : undefined}><${Icon} name=${p.icon} />${p.name}</a>`)}
      <div class="side-foot"><${UpdateButton} /><${CatSleep} size=${104} /><span aria-live="polite">${status.error ? 'Not saved yet' : status.saving ? 'Saving…' : 'Saved on this computer'}</span></div></nav></aside>
    <main class="main">
      ${status.error && html`<div class="banner" role="alert"><${Icon} name="triangle-alert" /><span>${status.online ? `${status.error} Your changes are still here and Shemai will keep trying.` : 'Shemai’s helper has stopped, so changes aren’t being saved. Double-click “Start Shemai” again and keep this tab open.'}</span></div>`}
      ${status.problems.map((p) => html`<div class="banner" role="alert"><${Icon} name="info" /><span>${p}</span></div>`)}
      <${InstallerCleanup} />
      <${Guard} key=${cur.id}><${cur.view} /><//>
    </main><${Toasts} /><${MedalWatcher} /></div>`;
}
const root = document.getElementById('app');
loadAll().then(() => { render(html`<${App} />`, root); startDesktop(); startBounce(); }).catch((e) => { console.error(e); render(html`<div style="height:100vh"><${Empty} cat="sleep" size=${90} action=${html`<${Btn} kind="primary" onClick=${() => location.reload()}>Try again<//>`}><h2>Shemai is asleep</h2><p>Double-click “Start Shemai” to wake her, then try again.</p><//></div>`, root); });
