// Puts a backup into the Supabase project named in .env. Works on the same project or a new one.
// npm run restore -- backups/<folder>         shows what would happen
// npm run restore -- backups/<folder> --yes   does it
// Events and posts in the backup overwrite the current ones. Anything newer than the backup is kept.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TABLES, contentType, fileName, mediaPaths } from '../src/lib/backup.ts';
import { admin, check } from './env.mjs';

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--'));
if (!dir || !existsSync(join(dir, 'events.json'))) {
  console.error('Usage: npm run restore -- backups/<folder> [--yes]   (unzip a downloaded backup first)');
  process.exit(1);
}
const read = (table) => (existsSync(join(dir, `${table}.json`)) ? JSON.parse(readFileSync(join(dir, `${table}.json`), 'utf8')) : []);
const data = Object.fromEntries(TABLES.map((t) => [t, read(t)]));

// A downloaded zip has its own media folder; scripts/backup.mjs shares one between backups.
const find = (path) => [join(dir, 'media', fileName(path)), join(dir, '..', 'media', fileName(path))].find(existsSync);
const paths = mediaPaths(data);
const missing = paths.filter((p) => !find(p));

const now = check(await admin.rpc('backup_data'));
console.log(`Backup:  ${data.events.length} events, ${data.posts.length} posts, ${data.reactions.length} reactions, ${paths.length} files`);
console.log(`Project: ${process.env.PUBLIC_SUPABASE_URL} has ${now.events.length} events, ${now.posts.length} posts, ${now.reactions.length} reactions`);
if (missing.length) console.warn(`Not in the backup, will be skipped (${missing.length} files):\n${missing.join('\n')}`);

if (!args.includes('--yes')) {
  console.log('Nothing changed. Add --yes to restore.');
  process.exit();
}

for (const path of paths) {
  const file = find(path);
  if (!file) continue;
  check(await admin.storage.from('media').upload(path, readFileSync(file), {
    contentType: contentType(path), cacheControl: '31536000', upsert: true,
  }));
}
for (const table of ['events', 'posts']) {
  for (let i = 0; i < data[table].length; i += 500) check(await admin.from(table).upsert(data[table].slice(i, i + 500)));
}
let reactions = 0;
for (let i = 0; i < data.reactions.length; i += 5000) {
  reactions += check(await admin.rpc('restore_reactions', { rows: data.reactions.slice(i, i + 5000) }));
}
console.log(`Restored ${data.events.length} events, ${data.posts.length} posts, ${paths.length - missing.length} files, ${reactions} reactions`);

const admins = data.admins.filter((email) => !now.admins.includes(email));
if (admins.length) console.log(`Passwords are not in backups. Add these admins with "npm run add-admin":\n${admins.join('\n')}`);
