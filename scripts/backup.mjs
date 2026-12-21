// The free plan has no automatic backups. This saves every table and file list to backups/.
import { mkdirSync, writeFileSync } from 'node:fs';
import { admin, check } from './env.mjs';

const dir = `backups/${new Date().toISOString().slice(0, 10)}`;
mkdirSync(`${dir}/media`, { recursive: true });

async function all(table) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const page = check(await admin.from(table).select('*').order('created_at').range(from, from + 999));
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

const events = await all('events');
const posts = await all('posts');
writeFileSync(`${dir}/events.json`, JSON.stringify(events, null, 2));
writeFileSync(`${dir}/posts.json`, JSON.stringify(posts, null, 2));

const media = [...events.map((e) => e.cover), ...posts.flatMap((p) => p.media)].filter(Boolean);
// Each picture is stored in up to three sizes; keep them all so a restore is complete.
const paths = [...new Set(media.flatMap((m) => [m.path, m.thumb, m.og]).filter(Boolean))];
for (const path of paths) {
  const blob = check(await admin.storage.from('media').download(path));
  const file = `${dir}/media/${path.replaceAll('/', '_')}`;
  writeFileSync(file, Buffer.from(await blob.arrayBuffer()));
}
console.log(`Saved ${events.length} events, ${posts.length} posts, ${paths.length} files to ${dir}`);
