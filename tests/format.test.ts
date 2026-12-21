import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clock } from '../src/lib/format.ts';

test('video times read like a normal player', () => {
  assert.deepEqual([0, 9.9, 75, 156.6, 3725].map(clock), ['0:00', '0:09', '1:15', '2:36', '1:02:05']);
});
