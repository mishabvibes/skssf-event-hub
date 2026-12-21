import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseWhatsApp } from '../src/lib/whatsapp.ts';
import { embedFor, safeUrl, youtubeId } from '../src/lib/links.ts';
import { fromIstInput, toIstInput } from '../src/lib/format.ts';

test('reads all eight speakers and their links', () => {
  const { speeches } = parseWhatsApp(readFileSync('seed-assets/speeches.txt', 'utf8'));
  assert.equal(speeches.length, 8);
  assert.deepEqual(speeches[0], { name: 'സയ്യിദ് മുഹമ്മദ് ജിഫ്രി മുത്തുക്കോയ തങ്ങൾ', url: 'https://youtu.be/neES5gGNJlY' });
  // The zero-width joiner inside Malayalam words must survive.
  assert.equal(speeches[1].name, 'ഉസ്താദ് കൊയ്യോട് ഉമർ മുസ്‌ലിയാർ');
});

test('separates the full video and live links from speeches', () => {
  const full = parseWhatsApp('*സമ്മേളനം*\n🔗 *Watch Full Video YouTube:*\nhttps://youtu.be/Wpn5Cv4K4E0\n\n🎤 A\nhttps://youtu.be/neES5gGNJlY');
  assert.equal(full.fullVideo, 'https://youtu.be/Wpn5Cv4K4E0');
  assert.deepEqual(full.speeches.map((s) => s.name), ['A']);
  const live = parseWhatsApp('🔴 *SKICR LIVE BROADCAST*\n🔗 *Watch Live on YouTube:*\nhttps://youtu.be/Wpn5Cv4K4E0\n\nSamastha online \nhttps://www.youtube.com/live/WjHw63SdUB8?si=x');
  assert.equal(live.live, 'https://youtu.be/Wpn5Cv4K4E0');
  assert.equal(live.speeches.length, 1);
});

test('recognises video links and rejects unsafe ones', () => {
  assert.equal(youtubeId('https://www.youtube.com/live/WjHw63SdUB8?si=U0'), 'WjHw63SdUB8');
  assert.equal(youtubeId('https://youtube.com.evil.example/watch?v=WjHw63SdUB8'), null);
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(embedFor('https://www.instagram.com/reel/abc_123/')?.kind, 'iframe');
  assert.equal(embedFor('https://example.com/a.mp4')?.kind, 'file');
  assert.equal(embedFor('https://example.com/news')?.kind, 'link');
});

test('admin times are India time on any device', () => {
  assert.equal(fromIstInput('2026-12-20T16:30'), '2026-12-20T11:00:00.000Z');
  assert.equal(toIstInput('2026-12-20T11:00:00Z'), '2026-12-20T16:30');
});
