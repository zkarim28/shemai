// Everything Shemai knows lives in one ordinary folder of readable files.
import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

export const FORMAT = 1;

// Each document name maps to one file. Anything not listed here is refused.
export const DOCS = {
  settings: 'Settings/settings.json',
  layout: 'Settings/dashboard.json',
  tasks: 'Planner/tasks.json',
  events: 'Planner/events.json',
  habits: 'Habits/habits.json',
  challenges: 'Habits/challenges.json',
  counters: 'Habits/days-without.json',
  medals: 'Habits/medals.json',
  goals: 'Goals/goals.json',
  balance: 'Goals/life-balance.json',
  checkins: 'Goals/weekly-check-ins.json',
  people: 'Life/people.json',
  books: 'Life/books.json',
  money: 'Life/money.json',
  lists: 'Life/lists.json',
  countdowns: 'Life/countdowns.json',
};
// These hold one object; every other document holds a list of records.
export const OBJECT_DOCS = new Set(['settings', 'layout']);

const DATE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const ID = /^[A-Za-z0-9-]{8,64}$/;
const KEEP_BACKUPS = 14;

const ABOUT = `This folder is your Shemai organizer.

  Settings   your name, theme and dashboard
  Planner    tasks and calendar
  Habits     habits, challenges and medals
  Goals      goals, life balance and weekly check-ins
  Life       people, books, money, lists and countdowns
  Journal    one file per day: water, sleep, mood and so on
  Notes      your notes, as ordinary Markdown files
  Backups    an automatic copy for each day you use Shemai (last ${KEEP_BACKUPS})
  Trash      notes you deleted

It is all plain text and it never leaves this computer.
To move to another Mac, quit Shemai and copy this whole folder.
`;

export class BadRequest extends Error {}
export class Conflict extends Error {
  constructor(current) { super('conflict'); this.current = current; }
}

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const pad = (n) => String(n).padStart(2, '0');
export const localDate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const stamp = () => { const d = new Date(); return `${localDate(d)} ${pad(d.getHours())}.${pad(d.getMinutes())}.${pad(d.getSeconds())}`; };

export class Storage {
  constructor(root) {
    this.root = root;
    this.queue = Promise.resolve();
    this.problems = [];
    this.backedUp = null;
  }

  // All writes run one after another so files can never interleave.
  #serial(fn) {
    const run = this.queue.then(fn);
    this.queue = run.catch(() => {});
    return run;
  }

  async init() {
    await fs.mkdir(this.root, { recursive: true });
    await fs.writeFile(path.join(this.root, 'About this folder.txt'), ABOUT);
    await this.backup();
  }

  dayFile(date) {
    if (!DATE.test(date)) throw new BadRequest('That is not a valid date.');
    return path.join(this.root, 'Journal', date.slice(0, 4), date.slice(0, 7), `${date}.json`);
  }
  docFile(name) {
    if (!Object.hasOwn(DOCS, name)) throw new BadRequest('Unknown document.');
    return path.join(this.root, DOCS[name]);
  }

  async #write(file, text) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${randomUUID().slice(0, 8)}.tmp`;
    const handle = await fs.open(tmp, 'w');
    try { await handle.writeFile(text); await handle.sync(); } finally { await handle.close(); }
    await fs.rename(tmp, file);
  }

  // Returns null when missing. A damaged file is set aside, never overwritten.
  async #readJson(file) {
    let text;
    try { text = await fs.readFile(file, 'utf8'); }
    catch (e) { if (e.code === 'ENOENT') return null; throw e; }
    try {
      const v = JSON.parse(text);
      if (!isObject(v) || !('data' in v)) throw new Error('unexpected shape');
      return v;
    } catch {
      const aside = file.replace(/\.json$/, ` (damaged ${stamp()}).json`);
      await fs.rename(file, aside);
      this.problems.push(`${path.basename(file)} could not be read, so it was set aside as “${path.basename(aside)}”. A recent copy is in Backups.`);
      return null;
    }
  }

  async #save(file, baseRev, data, extra = {}) {
    await this.#dailyBackup();
    const current = await this.#readJson(file);
    const rev = current?.rev ?? 0;
    if (baseRev !== rev) throw new Conflict({ rev, data: current?.data ?? null });
    const next = { format: FORMAT, rev: rev + 1, updatedAt: new Date().toISOString(), ...extra, data };
    await this.#write(file, JSON.stringify(next, null, 2) + '\n');
    return { rev: next.rev };
  }

  saveDoc(name, baseRev, data) {
    const file = this.docFile(name);
    if (OBJECT_DOCS.has(name) ? !isObject(data) : !Array.isArray(data)) throw new BadRequest('Wrong kind of data.');
    return this.#serial(() => this.#save(file, baseRev, data));
  }
  saveDay(date, baseRev, data) {
    const file = this.dayFile(date);
    if (!isObject(data)) throw new BadRequest('Wrong kind of data.');
    return this.#serial(() => this.#save(file, baseRev, data, { date }));
  }

  async #list(dir) {
    try { return await fs.readdir(dir, { withFileTypes: true }); }
    catch (e) { if (e.code === 'ENOENT') return []; throw e; }
  }

  load() {
    return this.#serial(async () => {
      const docs = {}, days = {};
      for (const name of Object.keys(DOCS)) {
        const v = await this.#readJson(this.docFile(name));
        if (v) docs[name] = { rev: v.rev ?? 0, data: v.data };
      }
      const journal = path.join(this.root, 'Journal');
      for (const y of await this.#list(journal)) if (y.isDirectory())
        for (const m of await this.#list(path.join(journal, y.name))) if (m.isDirectory())
          for (const f of await this.#list(path.join(journal, y.name, m.name))) {
            const date = f.name.replace(/\.json$/, '');
            if (!f.isFile() || !DATE.test(date)) continue;
            const v = await this.#readJson(path.join(journal, y.name, m.name, f.name));
            if (v) days[date] = { rev: v.rev ?? 0, data: v.data };
          }
      const notes = (await this.#notes()).map(({ file, ...n }) => n);
      return { docs, days, notes, problems: this.problems.splice(0) };
    });
  }

  // ---- notes: Markdown with a small header -------------------------------
  async #notes() {
    const dir = path.join(this.root, 'Notes');
    const out = [];
    for (const f of await this.#list(dir)) {
      if (!f.isFile() || !f.name.endsWith('.md')) continue;
      const file = path.join(dir, f.name);
      const [text, stat] = await Promise.all([fs.readFile(file, 'utf8'), fs.stat(file)]);
      out.push({ ...parseNote(text, f.name, stat), file });
    }
    return out;
  }

  saveNote(id, note) {
    if (!ID.test(id)) throw new BadRequest('Bad note id.');
    if (!isObject(note) || typeof note.body !== 'string' || typeof (note.title ?? '') !== 'string') throw new BadRequest('Bad note.');
    return this.#serial(async () => {
      await this.#dailyBackup();
      const old = (await this.#notes()).find((n) => n.id === id);
      const clean = { ...note, id, title: (note.title ?? '').slice(0, 300) };
      const file = path.join(this.root, 'Notes', noteFileName(clean));
      await this.#write(file, formatNote(clean));
      if (old && old.file !== file) await fs.rm(old.file, { force: true });
      return { ok: true };
    });
  }
  trashNote(id) {
    if (!ID.test(id)) throw new BadRequest('Bad note id.');
    return this.#serial(async () => {
      const old = (await this.#notes()).find((n) => n.id === id);
      if (!old) return { ok: true };
      const dir = path.join(this.root, 'Trash');
      await fs.mkdir(dir, { recursive: true });
      await fs.rename(old.file, path.join(dir, `${stamp()} ${path.basename(old.file)}`));
      return { ok: true };
    });
  }

  // ---- backups -----------------------------------------------------------
  async #dailyBackup() { if (this.backedUp !== localDate()) await this.backup(); }

  async backup(label = localDate()) {
    const dest = path.join(this.root, 'Backups', label);
    this.backedUp = localDate();
    const have = (await this.#list(this.root)).filter((e) => e.isDirectory() && !['Backups', 'Trash'].includes(e.name));
    if (!have.length) return null;
    try { await fs.access(dest); return dest; } catch { /* not made yet */ }
    const tmp = `${dest}.partial`;
    await fs.rm(tmp, { recursive: true, force: true });
    for (const e of have) await fs.cp(path.join(this.root, e.name), path.join(tmp, e.name), { recursive: true });
    await fs.rename(tmp, dest);
    const daily = (await this.#list(path.join(this.root, 'Backups'))).filter((e) => e.isDirectory() && DATE.test(e.name)).map((e) => e.name).sort();
    for (const old of daily.slice(0, -KEEP_BACKUPS)) await fs.rm(path.join(this.root, 'Backups', old), { recursive: true, force: true });
    return dest;
  }

  async exportAll() {
    const { docs, days, notes } = await this.load();
    const strip = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.data]));
    return { app: 'shemai', format: FORMAT, exportedAt: new Date().toISOString(), docs: strip(docs), days: strip(days), notes };
  }

  // Replaces what is here with an export, after keeping a full copy.
  importAll(bundle) {
    if (!isObject(bundle) || bundle.app !== 'shemai' || !isObject(bundle.docs) || !isObject(bundle.days) || !Array.isArray(bundle.notes))
      throw new BadRequest('That file is not a Shemai export.');
    if (bundle.format > FORMAT) throw new BadRequest('That export came from a newer Shemai. Update first, then import it.');
    for (const [name, data] of Object.entries(bundle.docs)) {
      this.docFile(name);
      if (OBJECT_DOCS.has(name) ? !isObject(data) : !Array.isArray(data)) throw new BadRequest(`The ${name} part of that export is damaged.`);
    }
    for (const [date, data] of Object.entries(bundle.days)) { this.dayFile(date); if (!isObject(data)) throw new BadRequest(`The entry for ${date} is damaged.`); }
    for (const n of bundle.notes) if (!isObject(n) || !ID.test(n.id ?? '') || typeof n.body !== 'string') throw new BadRequest('A note in that export is damaged.');
    return this.#serial(async () => {
      await this.backup(`Before import ${stamp()}`);
      for (const d of ['Settings', 'Planner', 'Habits', 'Goals', 'Life', 'Journal', 'Notes']) await fs.rm(path.join(this.root, d), { recursive: true, force: true });
      const now = new Date().toISOString();
      const wrap = (data, extra) => JSON.stringify({ format: FORMAT, rev: 1, updatedAt: now, ...extra, data }, null, 2) + '\n';
      for (const [name, data] of Object.entries(bundle.docs)) await this.#write(this.docFile(name), wrap(data));
      for (const [date, data] of Object.entries(bundle.days)) await this.#write(this.dayFile(date), wrap(data, { date }));
      for (const n of bundle.notes) await this.#write(path.join(this.root, 'Notes', noteFileName(n)), formatNote(n));
      return { ok: true };
    });
  }
}

const noteFileName = (n) => {
  const title = String(n.title || 'Untitled').normalize('NFC').replace(/[\/\\:*?"<>|\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+/, '').trim().slice(0, 60) || 'Untitled';
  return `${title} (${n.id.slice(0, 8)}).md`;
};
const formatNote = ({ body, file, ...meta }) =>
  `---\n${Object.entries(meta).filter(([k, v]) => v !== undefined && /^[A-Za-z]+$/.test(k)).map(([k, v]) => `${k}: ${JSON.stringify(v)}`).join('\n')}\n---\n\n${body}`;

export function parseNote(text, fileName, stat) {
  const m = /^---\n([\s\S]*?)\n---\n\n?/.exec(text);
  const meta = {};
  if (m) for (const line of m[1].split('\n')) {
    const i = line.indexOf(': ');
    if (i < 1) continue;
    try { meta[line.slice(0, i)] = JSON.parse(line.slice(i + 2)); } catch { meta[line.slice(0, i)] = line.slice(i + 2); }
  }
  // A Markdown file dropped in by hand has no header; give it a stable id from its name.
  const id = ID.test(meta.id ?? '') ? meta.id : `file-${Buffer.from(fileName).toString('hex').slice(0, 48)}`;
  return {
    createdAt: stat?.birthtime?.toISOString?.(), updatedAt: stat?.mtime?.toISOString?.(),
    ...meta, id, title: String(meta.title ?? fileName.replace(/\.md$/, '')), body: m ? text.slice(m[0].length) : text,
  };
}
