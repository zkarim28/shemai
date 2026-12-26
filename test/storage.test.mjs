import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { Storage, Conflict, BadRequest, localDate } from '../server/storage.mjs';
import { createServer } from '../server/server.mjs';

const fresh = async () => { const s = new Storage(await fs.mkdtemp(path.join(os.tmpdir(), 'shemai-test-'))); await s.init(); return s; };

test('documents and days round-trip through readable files', async () => {
  const s = await fresh();
  await s.saveDoc('tasks', 0, [{ id: 'a', title: 'Feed Shemai' }]);
  await s.saveDay('2026-12-26', 0, { water: 3 });
  const all = await s.load();
  assert.equal(all.docs.tasks.data[0].title, 'Feed Shemai');
  assert.equal(all.days['2026-12-26'].data.water, 3);
  await fs.access(path.join(s.root, 'Journal/2026/2026-12/2026-12-26.json'));
});
test('a stale save is refused instead of overwriting', async () => {
  const s = await fresh();
  await s.saveDoc('tasks', 0, []);
  await assert.rejects(s.saveDoc('tasks', 0, [{ id: 'x' }]), Conflict);
});
test('names and dates cannot escape the folder', async () => {
  const s = await fresh();
  assert.throws(() => s.saveDoc('../../evil', 0, []), BadRequest);
  assert.throws(() => s.saveDoc('__proto__', 0, []), BadRequest);
  assert.throws(() => s.saveDay('../../2026-01-01', 0, {}), BadRequest);
  assert.throws(() => s.saveNote('../../../evil', { title: '', body: '' }), BadRequest);
  await s.saveNote('aaaaaaaa-1', { title: '../../up', body: 'x' });
  assert.equal((await fs.readdir(path.join(s.root, 'Notes'))).length, 1);
});
test('a damaged file is set aside, not lost', async () => {
  const s = await fresh();
  await s.saveDoc('habits', 0, [{ id: 'h' }]);
  await fs.writeFile(path.join(s.root, 'Habits/habits.json'), '{ broken');
  const all = await s.load();
  assert.equal(all.docs.habits, undefined);
  assert.equal(all.problems.length, 1);
  assert.ok((await fs.readdir(path.join(s.root, 'Habits'))).some((f) => f.includes('damaged')));
});
test('notes keep their text, rename with their title, and go to Trash', async () => {
  const s = await fresh(), id = 'note-0001';
  await s.saveNote(id, { title: 'One', body: '---\nnot: header\n---\nhi', pinned: true });
  await s.saveNote(id, { title: 'Two', body: '---\nnot: header\n---\nhi', pinned: true });
  const [n, ...rest] = (await s.load()).notes;
  assert.equal(rest.length, 0); assert.equal(n.title, 'Two'); assert.equal(n.pinned, true); assert.equal(n.body, '---\nnot: header\n---\nhi');
  await s.trashNote(id);
  assert.equal((await s.load()).notes.length, 0);
  assert.equal((await fs.readdir(path.join(s.root, 'Trash'))).length, 1);
});
test('changing only the capitals or accents in a title never loses the note', async () => {
  const s = await fresh(), id = 'note-0003';
  for (const title of ['Recipe', 'recipe', 'RECIPE', 'Cafe\u0301', 'Caf\u00e9', 'caf\u00e9']) { await s.saveNote(id, { title, body: 'keep me' }); const { notes } = await s.load(); assert.equal(notes.length, 1, title); assert.equal(notes[0].title, title); assert.equal(notes[0].body, 'keep me'); }
});
test('export then import restores everything and keeps a copy first', async () => {
  const a = await fresh(), b = await fresh();
  await a.saveDoc('goals', 0, [{ id: 'g' }]); await a.saveDay('2026-01-02', 0, { mood: 4 }); await a.saveNote('note-0002', { title: 'N', body: 'b' });
  await b.saveDoc('goals', 0, [{ id: 'old' }]);
  await b.importAll(JSON.parse(JSON.stringify(await a.exportAll())));
  const all = await b.load();
  assert.equal(all.docs.goals.data[0].id, 'g'); assert.equal(all.days['2026-01-02'].data.mood, 4); assert.equal(all.notes[0].title, 'N');
  assert.ok((await fs.readdir(path.join(b.root, 'Backups'))).some((d) => d.startsWith('Before import')));
  await assert.rejects(async () => b.importAll({ app: 'other' }), BadRequest);
});
test('a backup is made for the day', async () => {
  const s = await fresh(); await s.saveDoc('tasks', 0, []);
  const again = new Storage(s.root); await again.init();
  await fs.access(path.join(s.root, 'Backups', localDate(), 'Planner/tasks.json'));
});
test('other websites cannot read or change the planner', async () => {
  const server = createServer(await fresh());
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const ask = (method, p, headers = {}) => new Promise((ok, no) => { const q = http.request({ host: '127.0.0.1', port, method, path: p, headers }, (r) => { r.resume(); ok(r.statusCode); }); q.on('error', no); q.end(method === 'GET' ? undefined : '{"baseRev":0,"data":[]}'); });
  assert.equal(await ask('GET', '/api/state', { host: `evil.example:${port}` }), 403);
  assert.equal(await ask('PUT', '/api/doc/tasks'), 403);
  assert.equal(await ask('PUT', '/api/doc/tasks', { 'x-shemai': '1', origin: 'https://evil.example' }), 403);
  assert.equal(await ask('PUT', '/api/doc/tasks', { 'x-shemai': '1' }), 200);
  assert.equal(await ask('GET', '/..%2fpackage.json'), 404);
  server.close();
});
