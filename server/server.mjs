#!/usr/bin/env node
// Shemai's helper. It serves the page and saves files, to this computer only.
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Storage, BadRequest, Conflict } from './storage.mjs';

const APP = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'app');
const { version } = JSON.parse(await fs.readFile(new URL('../package.json', import.meta.url), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const MAX_BODY = 100 * 1024 * 1024;

export function createServer(storage) {
  const send = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  const readBody = async (req) => {
    const chunks = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > MAX_BODY) throw new BadRequest('That is too large.'); chunks.push(c); }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); } catch { throw new BadRequest('Invalid JSON.'); }
  };

  async function api(req, res, parts) {
    const [kind, key] = parts, m = req.method;
    if (m === 'GET' && kind === 'ping') return send(res, 200, { app: 'shemai', version });
    if (m === 'GET' && kind === 'state') return send(res, 200, { ...(await storage.load()), version, folder: storage.root });
    if (m === 'GET' && kind === 'export') return send(res, 200, await storage.exportAll());
    if (m === 'PUT' && kind === 'doc') { const b = await readBody(req); return send(res, 200, await storage.saveDoc(key, b.baseRev, b.data)); }
    if (m === 'PUT' && kind === 'day') { const b = await readBody(req); return send(res, 200, await storage.saveDay(key, b.baseRev, b.data)); }
    if (m === 'PUT' && kind === 'note') return send(res, 200, await storage.saveNote(key, await readBody(req)));
    if (m === 'DELETE' && kind === 'note') return send(res, 200, await storage.trashNote(key));
    if (m === 'POST' && kind === 'import') return send(res, 200, await storage.importAll(await readBody(req)));
    if (m === 'POST' && kind === 'reveal') { if (process.platform === 'darwin') spawn('open', [storage.root], { stdio: 'ignore' }); return send(res, 200, { ok: true }); }
    send(res, 404, { error: 'Not found' });
  }

  async function file(req, res, pathname) {
    const target = path.normalize(path.join(APP, pathname === '/' ? 'index.html' : pathname));
    if (!target.startsWith(APP + path.sep)) return send(res, 404, { error: 'Not found' });
    try {
      const body = await fs.readFile(target);
      res.writeHead(200, {
        'content-type': TYPES[path.extname(target)] ?? 'application/octet-stream', 'cache-control': 'no-cache',
        'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer',
        'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
      });
      res.end(body);
    } catch { send(res, 404, { error: 'Not found' }); }
  }

  const server = http.createServer(async (req, res) => {
    try {
      // Other websites must not be able to read or change the planner.
      const { port } = server.address();
      if (![`localhost:${port}`, `127.0.0.1:${port}`].includes(req.headers.host)) return send(res, 403, { error: 'Forbidden' });
      const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      if (pathname.startsWith('/api/')) {
        const origin = req.headers.origin;
        if (origin && origin !== `http://${req.headers.host}`) return send(res, 403, { error: 'Forbidden' });
        if (req.method !== 'GET' && req.headers['x-shemai'] !== '1') return send(res, 403, { error: 'Forbidden' });
        return await api(req, res, pathname.slice(5).split('/'));
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'Not allowed' });
      await file(req, res, pathname);
    } catch (e) {
      if (e instanceof Conflict) return send(res, 409, { current: e.current });
      if (e instanceof BadRequest || e instanceof URIError) return send(res, 400, { error: e.message });
      console.error(e);
      send(res, 500, { error: e.code === 'ENOSPC' ? 'Your disk is full.' : e.code === 'EACCES' || e.code === 'EPERM' ? 'Shemai is not allowed to write to its folder.' : 'Something went wrong while saving.' });
    }
  });
  return server;
}

const listen = (server, port) => new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', () => { server.off('error', no); ok(server.address().port); }); });
const openBrowser = (url) => { if (process.platform === 'darwin') spawn('open', [url], { stdio: 'ignore' }); };

async function main() {
  const wantOpen = process.argv.includes('--open');
  const first = Number(process.env.SHEMAI_PORT) || 4747;
  const root = process.env.SHEMAI_DIR ? path.resolve(process.env.SHEMAI_DIR) : path.join(os.homedir(), 'Shemai');
  const storage = new Storage(root);
  const server = createServer(storage);
  for (let port = first; port < first + 10; port++) {
    try {
      await listen(server, port);
      await storage.init();
      const url = `http://localhost:${port}`;
      console.log(`\n  Shemai is awake at ${url}\n  Your files are in ${root}\n\n  Keep this window open while you use it. Press Control-C to stop.\n`);
      if (wantOpen) openBrowser(url);
      return;
    } catch (e) {
      if (e.code !== 'EADDRINUSE') throw e;
      // Already running? Just show that one, so two copies never share a folder.
      const running = await fetch(`http://127.0.0.1:${port}/api/ping`, { signal: AbortSignal.timeout(1000) }).then((r) => r.json()).catch(() => null);
      if (running?.app === 'shemai' && !process.env.SHEMAI_PORT) { console.log(`Shemai is already open at http://localhost:${port}`); if (wantOpen) openBrowser(`http://localhost:${port}`); return; }
      if (process.env.SHEMAI_PORT) throw e;
    }
  }
  throw new Error('Could not find a free port.');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(`Shemai could not start: ${e.message}`); process.exit(1); });
