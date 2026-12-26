// node scripts/version.mjs 1.2.0   Sets the version everywhere it is written.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const v = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(v ?? '')) { console.error('Give a version such as 1.2.0'); process.exit(1); }
const root = new URL('..', import.meta.url), edit = (f, from, to) => { const p = new URL(f, root), s = fs.readFileSync(p, 'utf8'); if (!from.test(s)) throw new Error(`No version found in ${f}`); fs.writeFileSync(p, s.replace(from, to)); };
edit('package.json', /"version": ".+?"/, `"version": "${v}"`);
edit('src-tauri/Cargo.toml', /^version = ".+?"/m, `version = "${v}"`);
execFileSync('npm', ['install', '--package-lock-only', '--no-audit', '--no-fund'], { cwd: root, stdio: 'ignore' });
execFileSync('cargo', ['update', '--offline', '-p', 'shemai', '--manifest-path', 'src-tauri/Cargo.toml'], { cwd: root, stdio: 'ignore' });
console.log(`Shemai is now ${v}. Commit, then: git tag v${v} && git push --follow-tags`);
