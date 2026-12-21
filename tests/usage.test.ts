import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contentType, fileName, mediaPaths } from '../src/lib/backup.ts';
import { LIMITS, usageMessage, usageRows } from '../src/lib/usage.ts';

const at = (storage: number, database: number) => ({ storage_bytes: LIMITS.storage * storage, db_bytes: LIMITS.database * database });

test('warns from 70% and turns red from 90%', () => {
  assert.deepEqual(usageRows(at(0.69, 0.7)).map((r) => r.level), ['ok', 'warn']);
  assert.deepEqual(usageRows(at(0.9, 1.2)).map((r) => r.level), ['full', 'full']);
});

test('only sends an alert when something is filling up', () => {
  assert.equal(usageMessage(at(0.1, 0.1)).alert, false);
  const { alert, text } = usageMessage(at(0.1, 0.75));
  assert.equal(alert, true);
  assert.match(text, /🟡 Database: 75%/);
});

test('a backup lists every size of every file once', () => {
  const cover = { path: 'events/a/1.webp', thumb: 'events/a/2.webp', og: 'events/a/3.jpg', kind: 'image' };
  const paths = mediaPaths({ events: [{ cover }, { cover: null }], posts: [{ media: [cover, { path: 'events/a/4.mp4', kind: 'video' }] }] } as never);
  assert.deepEqual(paths, ['events/a/1.webp', 'events/a/2.webp', 'events/a/3.jpg', 'events/a/4.mp4']);
  assert.equal(fileName(paths[3]), 'events_a_4.mp4');
  assert.equal(contentType(paths[2]), 'image/jpeg');
});
