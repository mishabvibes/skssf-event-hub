// The free plan has no automatic backups. This saves every table and file to backups/.
// File names never repeat, so files saved by an earlier run are not downloaded again.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { TABLES, fileName, mediaPaths } from '../src/lib/backup.ts';
import { admin, check } from './env.mjs';

const dir = `backups/${new Date().toISOString().slice(0, 16).replace(':', '')}`;
const files = 'backups/media';
mkdirSync(dir, { recursive: true });
mkdirSync(files, { recursive: true });

const data = check(await admin.rpc('backup_data'));
for (const table of TABLES) writeFileSync(`${dir}/${table}.json`, JSON.stringify(data[table], null, 2));

const paths = mediaPaths(data);
const missing = [];
let downloaded = 0;
for (const path of paths) {
  const file = `${files}/${fileName(path)}`;
  if (existsSync(file)) continue;
  const { data: blob, error } = await admin.storage.from('media').download(path);
  if (error) { missing.push(path); continue; }
  writeFileSync(file, Buffer.from(await blob.arrayBuffer()));
  downloaded++;
}
console.log(`Saved ${data.events.length} events, ${data.posts.length} posts, ${data.reactions.length} reactions to ${dir}`);
console.log(`${paths.length} files in ${files}, ${downloaded} of them new`);
if (missing.length) {
  console.error(`Could not download ${missing.length} files:\n${missing.join('\n')}`);
  process.exitCode = 1;
}
