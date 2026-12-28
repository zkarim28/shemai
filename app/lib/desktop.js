// Extras that exist only in the Mac app: updates, and saving before it closes.
// In a normal browser `isApp` is false and none of this shows.
import { html, useState, useEffect, Btn, Bar, Icon, Switch, toast } from './ui.js';
import { flushAll, store, useObject, useStatus } from './store.js';

export const isApp = location.protocol === 'shemai:';
const SIX_HOURS = 6 * 3600e3;

async function ask(path, body) {
  const res = await fetch(`/api/${path}`, body === undefined ? {} : { method: 'POST', headers: { 'content-type': 'application/json', 'x-shemai': '1' }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'Something went wrong.');
  return json;
}

let update = { phase: 'idle' }, timer;
const watchers = new Set();
const busy = () => ['checking', 'downloading', 'ready'].includes(update.phase);
async function look() {
  clearTimeout(timer);
  try { const next = await ask('update'), arrived = next.phase === 'ready' && update.phase !== 'ready'; update = next; watchers.forEach((f) => f()); if (arrived) await ask('restart', {}); } catch (e) { console.error(e); }
  if (busy()) timer = setTimeout(look, 300);
}
export const checkForUpdate = async () => { await ask('update/check', {}); await look(); };
export const installUpdate = async () => { await ask('update/install', {}); await look(); };
export function useUpdate() { const [, tick] = useState(0); useEffect(() => { const f = () => tick((n) => n + 1); watchers.add(f); return () => watchers.delete(f); }, []); return update; }

/** Call once at start. */
export function startDesktop() {
  if (!isApp) return;
  window.shemaiLeave = async () => { let saved = false; try { saved = await flushAll(); } finally { ask('leave', { saved }); } };
  window.shemaiCheck = () => { location.hash = '#/settings/updates'; checkForUpdate(); };
  const auto = () => { if (store.get('settings').autoUpdate !== false && !busy()) checkForUpdate(); };
  setTimeout(auto, 2500); setInterval(auto, SIX_HOURS);
}
/** Keeps the Mac title bar the same colour as the theme. */
export function matchWindow() {
  if (!isApp) return;
  const css = getComputedStyle(document.documentElement);
  ask('window', { color: css.getPropertyValue('--solid').trim(), dark: css.colorScheme === 'dark' }).catch(() => {});
}
export const exportFile = async () => { const r = await ask('export-file', {}); if (r.saved) toast('Export saved'); };
export const requestChange = () => (isApp ? ask('request-change', {}) : window.open('https://github.com/zkarim28/shemai/issues/new/choose', '_blank', 'noopener'));

/** The button in the sidebar. Only there when there is something to install. */
export function UpdateButton() {
  const u = useUpdate();
  if (u.phase === 'available') return html`<${Btn} kind="primary" icon="download" onClick=${installUpdate}>Update<//><span>Version ${u.version} is ready</span>`;
  if (u.phase === 'downloading' || u.phase === 'ready') return html`<div style="width:100%"><${Bar} value=${u.phase === 'ready' ? 1 : u.progress} /></div><span role="status">${u.phase === 'ready' ? 'Restarting…' : 'Updating…'}</span>`;
  // Only an update someone asked for. Being offline during a quiet check isn't worth mentioning here.
  if (u.phase === 'failed' && u.version) return html`<span role="alert">${u.error}</span><${Btn} small icon="rotate-cw" onClick=${installUpdate}>Try again<//>`;
  return null;
}
/** While the disk Shemai was installed from is still open: eject it and put its file in the Trash. */
export function InstallerCleanup() {
  const [phase, setPhase] = useState('');
  useEffect(() => { if (isApp) ask('installer').then((r) => r.found && setPhase('ask')).catch(console.error); }, []);
  const clean = async () => {
    setPhase('busy');
    try { await ask('installer/clean-up', {}); toast('Installer cleaned up'); } catch (e) { toast(e.message, { ms: 9000 }); }
    setPhase((await ask('installer').catch(() => ({}))).found ? 'ask' : '');
  };
  return phase && html`<section class="tidy" aria-label="Clean up the installer"><${Icon} name="hard-drive" /><span class="grow"><b>You don’t need the installer anymore.</b> Updates arrive right here.</span>
    <div class="row"><${Btn} kind="primary" small disabled=${phase === 'busy'} onClick=${clean}>${phase === 'busy' ? 'Cleaning up…' : 'Clean up installer'}<//><${Btn} small disabled=${phase === 'busy'} onClick=${() => setPhase('')}>Not now<//></div></section>`;
}
export function UpdateSettings() {
  const u = useUpdate(), { version } = useStatus(), [s, patch] = useObject('settings');
  useEffect(() => { const show = () => location.hash.endsWith('/updates') && setTimeout(() => document.getElementById('updates')?.scrollIntoView({ block: 'center' }), 30); show(); addEventListener('hashchange', show); return () => removeEventListener('hashchange', show); }, []);
  const text = { idle: `You have version ${version}.`, checking: 'Checking…', current: `You have the newest version, ${version}.`, available: `Version ${u.version} is ready. You have ${version}.`, downloading: 'Updating… Shemai will restart by herself.', ready: 'Restarting…', failed: u.error }[u.phase];
  return html`<section class="card col" id="updates"><h2>Updates</h2><p class="soft" role="status">${text}</p>
    ${u.phase === 'available' && u.notes && html`<p style="white-space:pre-wrap">${u.notes}</p>`}
    ${u.phase === 'downloading' && html`<${Bar} value=${u.progress} />`}
    <div class="row wrap">${u.version && !busy() ? html`<${Btn} kind="primary" icon="download" onClick=${installUpdate}>Update to ${u.version}<//>` : html`<${Btn} icon="refresh-cw" disabled=${busy()} onClick=${checkForUpdate}>Check for updates<//>`}</div>
    <div class="item" style="min-height:54px"><div class="grow"><b>Look for updates by herself</b><div class="small muted">Shemai asks GitHub if there’s a newer version. Nothing about you is sent, and nothing installs until you click Update.</div></div><${Switch} label="Look for updates automatically" on=${s.autoUpdate !== false} onChange=${(autoUpdate) => patch({ autoUpdate })} /></div></section>`;
}
