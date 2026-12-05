#!/usr/bin/env node
/**
 * Freeze the local snapshot cache into the repo.
 *
 * Copies every `.snapshot-cache/<key>.json` (raw, pre-enrichment snapshots the
 * live loader wrote) to `src/data/frozen/<key>.json.gz`. The server loads these
 * when the live feed is off or failing, so the site keeps the current season up
 * to the freeze date instead of falling back to 2015/16.
 *
 * Usage: node scripts/freeze-snapshots.mjs
 */
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const root = process.cwd();
const from = path.join(root, '.snapshot-cache');
const to = path.join(root, 'src', 'data', 'frozen');
await mkdir(to, { recursive: true });

let total = 0;
for (const name of (await readdir(from)).filter((f) => f.endsWith('.json')).sort()) {
  const raw = await readFile(path.join(from, name), 'utf8');
  const snap = JSON.parse(raw);
  const gz = gzipSync(raw, { level: 9 });
  await writeFile(path.join(to, `${name}.gz`), gz);
  total += gz.length;
  console.log(`${name.padEnd(22)} fetched ${snap.meta?.fetchedAt}  ${(gz.length / 1024).toFixed(0)} KB`);
}
console.log(`total ${(total / 1024 / 1024).toFixed(1)} MB`);
