// The browser version (Node) and the Mac app (Rust) share one folder format.
// This sends the same requests to both and compares every answer and every file.
// Build the app's side first: cargo build --example contract --manifest-path src-tauri/Cargo.toml
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Storage, localDate } from '../server/storage.mjs';
import { createServer } from '../server/server.mjs';

const bin = new URL('../src-tauri/target/debug/examples/contract', import.meta.url).pathname;
const read = (f) => JSON.parse(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'shemai-contract-'));
const tidy = (t) => t.replace(/\d{4}-\d\d-\d\dT[\d:.]+Z/g, '<time>').replace(/\d{4}-\d\d-\d\d \d\d\.\d\d\.\d\d/g, '<stamp>');
const tree = (dir, base = dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => { const p = path.join(dir, e.name); return e.isDirectory() ? tree(p, base) : [[tidy(path.relative(base, p)).normalize('NFC'), tidy(fs.readFileSync(p, 'utf8'))]]; }).sort((a, b) => (a[0] < b[0] ? -1 : 1));

const running = [];
after(() => running.forEach((r) => r.stop()));
const start = async (make, root) => { const r = await make(root); running.push(r); return r; };
async function node(root) {
  const s = new Storage(root); await s.init();
  const server = createServer(s); await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return { ask: async (q) => { const r = await fetch(`http://127.0.0.1:${server.address().port}/api/${q.path}`, { method: q.method, headers: { 'x-shemai': '1' }, body: q.body === undefined ? undefined : JSON.stringify(q.body) }); return { status: r.status, body: await r.json() }; }, stop: () => { server.close(); server.closeAllConnections(); } };
}
async function rust(root) {
  const p = spawn(bin, [root], { stdio: ['pipe', 'pipe', 'inherit'] }), lines = createInterface({ input: p.stdout })[Symbol.asyncIterator]();
  return { ask: async (q) => { p.stdin.write(JSON.stringify(q) + '\n'); return JSON.parse((await lines.next()).value); }, stop: () => p.kill() };
}
const id = (n) => `note-000${n}`, put = (p, body) => ({ method: 'PUT', path: p, body }), get = (p) => ({ method: 'GET', path: p });
const steps = [
  get('state'),
  put('doc/tasks', { baseRev: 0, data: [{ id: 'a', title: 'Feed “Shemai” 🐟 é', n: 1.5, big: 12, none: null, list: [], obj: {} }] }),
  put('doc/tasks', { baseRev: 0, data: [] }), put('doc/tasks', { baseRev: 1, data: {} }), put('doc/tasks', { data: [] }), put('doc/tasks', { baseRev: 1, data: [] }),
  put('doc/settings', { baseRev: 0, data: { name: 'Zoë', theme: 'dusk' } }), put('doc/settings', { baseRev: 1, data: [] }), put('doc/nope', { baseRev: 0, data: [] }), put('doc/__proto__', { baseRev: 0, data: [] }),
  put('day/2026-12-26', { baseRev: 0, data: { water: 3, sleep: { bed: '23:15' } } }), put('day/2026-13-01', { baseRev: 0, data: {} }), put('day/2026-12-32', { baseRev: 0, data: {} }), put('day/2026-12-1', { baseRev: 0, data: {} }),
  put(`note/${id(1)}`, { title: 'One: a/b\\c? *', body: '---\nnot: header\n---\nhi\n', pinned: true, color: 'fun', createdAt: '2026-01-01T00:00:00.000Z' }),
  put(`note/${id(1)}`, { title: 'Two', body: 'x', pinned: false }), put(`note/${id(2)}`, { title: '../../up', body: '' }), put(`note/${id(3)}`, { title: '', body: 'no title' }), put(`note/${id(4)}`, { title: '🐈'.repeat(70), body: 'long' }), put(`note/${id(5)}`, { title: 'Cafe\u0301', body: 'nfc' }), put(`note/${id(5)}`, { title: 'café', body: 'case only' }),
  put('note/bad', { title: 'x', body: 'x' }), put(`note/${id(6)}`, { title: 'x' }), put(`note/${id(6)}`, { title: 4, body: 'x' }), { method: 'DELETE', path: `note/${id(2)}` }, { method: 'DELETE', path: `note/${id(9)}` },
  get('state'), get('export'), { method: 'POST', path: 'import', body: { app: 'other' } }, { method: 'POST', path: 'import', body: { app: 'shemai', format: 99, docs: {}, days: {}, notes: [] } }, { method: 'POST', path: 'import', body: { app: 'shemai', format: 1, docs: { tasks: {} }, days: {}, notes: [] } },
  { method: 'POST', path: 'import', body: { app: 'shemai', format: 1, docs: { goals: [{ id: 'g' }] }, days: { '2026-01-02': { mood: 4 } }, notes: [{ id: id(7), title: 'N', body: 'b' }] } }, get('state'),
];
const same = (a, b, root) => { const clean = (r) => { const j = JSON.parse(tidy(JSON.stringify(r)).replaceAll(root.a, '').replaceAll(root.b, '')); delete j.body?.version; j.body?.notes?.sort((x, y) => (x.id < y.id ? -1 : 1)); return j; }; assert.deepEqual(clean(b), clean(a)); };

test('the app and package versions match', () => {
  const cargo = /^version = "(.+)"/m.exec(fs.readFileSync(new URL('../src-tauri/Cargo.toml', import.meta.url), 'utf8'))[1];
  assert.equal(cargo, read('../package.json').version);
});
test('the Mac app and the browser version read and write identical folders', { timeout: 20000, skip: !fs.existsSync(bin) && 'the app side is not built' }, async () => {
  const root = { a: tmp(), b: tmp() };
  // A day of old files, one of them damaged, and a Markdown file someone dropped in by hand.
  for (const r of Object.values(root)) for (const [f, t] of [['Habits/habits.json', '{ broken'], ['Goals/goals.json', '[1]'], ['Notes/By hand é.md', 'Hello\nthere'], ['Notes/Odd.md', '---\nid: "short"\ntitle: 5\nfoo: bar baz\n---\nbody'], ['Journal/2026/2026-12/notes.txt', 'x']]) { fs.mkdirSync(path.dirname(path.join(r, f)), { recursive: true }); fs.writeFileSync(path.join(r, f), t); }
  const [a, b] = [await start(node, root.a), await start(rust, root.b)];
  for (const q of steps) { const [x, y] = [await a.ask(q), await b.ask(q)]; try { same(x, y, root); } catch (e) { e.message = `${q.method} ${q.path}\n${e.message}`; throw e; } }
  assert.deepEqual(tree(root.b), tree(root.a));
  assert.ok(fs.existsSync(path.join(root.b, 'Backups', localDate())));
  // Each can open what the other wrote.
  const [c, d] = [await start(node, root.b), await start(rust, root.a)]; same(await c.ask(get('state')), await d.ask(get('state')), root);
});
