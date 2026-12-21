// Loads the 20 Dec 2026 sample event. Run once: npm run seed
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { admin, check } from './env.mjs';
import { parseWhatsApp } from '../src/lib/whatsapp.ts';

const slug = 'samastha-adarsha-sammelanam-2026';
if (check(await admin.from('events').select('id').eq('slug', slug)).length) {
  console.log('Sample event already exists.');
  process.exit(0);
}
const id = crypto.randomUUID();

async function put(name, bytes, contentType) {
  const path = `events/${id}/${name}`;
  check(await admin.storage.from('media').upload(path, bytes, { contentType, cacheControl: '31536000' }));
  return path;
}
async function image(file, name) {
  const make = (max, format) => sharp(file).resize(max, max, { fit: 'inside', withoutEnlargement: true })[format]({ quality: 80 }).toBuffer({ resolveWithObject: true });
  const [full, thumb, og] = await Promise.all([make(1800, 'webp'), make(600, 'webp'), make(1200, 'jpeg')]);
  return {
    kind: 'image', w: full.info.width, h: full.info.height,
    path: await put(`${name}.webp`, full.data, 'image/webp'),
    thumb: await put(`${name}-thumb.webp`, thumb.data, 'image/webp'),
    og: await put(`${name}-og.jpg`, og.data, 'image/jpeg'),
  };
}

// The WhatsApp video is 8 MB. Shrink it (needs ffmpeg) to save free-plan bandwidth.
const work = mkdtempSync(join(tmpdir(), 'seed-'));
const small = join(work, 'quote.mp4');
const frame = join(work, 'frame.jpg');
execFileSync('ffmpeg', ['-v', 'error', '-i', 'seed-assets/quote.mp4', '-vf', 'scale=480:-2', '-c:v', 'libx264', '-crf', '28', '-preset', 'slow', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart', small]);
execFileSync('ffmpeg', ['-v', 'error', '-ss', '1', '-i', small, '-frames:v', '1', frame]);

const cover = await image('seed-assets/poster.png', 'cover');
check(await admin.from('events').insert({
  id, slug, cover, published: true,
  title: 'സമസ്ത ആദർശ സമ്മേളനം',
  subtitle: 'ശംസുൽ ഉലമ നഗർ',
  starts_at: '2026-12-20T16:30:00+05:30',
  venue: 'മുതലക്കുളം മൈതാനം, കോഴിക്കോട്',
  full_video_url: 'https://youtu.be/Wpn5Cv4K4E0',
}));

const framePath = await put('quote-frame.jpg', readFileSync(frame), 'image/jpeg');
const video = { kind: 'video', path: await put('quote.mp4', readFileSync(small), 'video/mp4'), thumb: framePath, og: framePath };
const { speeches } = parseWhatsApp(readFileSync('seed-assets/speeches.txt', 'utf8'));
const posts = [
  { type: 'quote', speaker: 'ശൈഖുനാ ഉമർ ഫൈസി മുക്കം', body: 'ഇസ്‌ലാമിൻ്റെ ആദർശ യാത്രയുടെ കേരളീയ നൗകയാണ് സമസ്ത. ആദർശ പ്രചരണം പണ്ഡിത ധർമമായി സമസ്ത ഏറ്റെടുത്തു.\nവിശ്വാസ സംരക്ഷണത്തെയും ചൂഷണമുക്ത സമൂഹത്തെയും സമസ്ത എല്ലാ കാലത്തും വിഭാവനം ചെയ്യുന്നു.', media: [video] },
  { type: 'speeches', title: 'പ്രഭാഷണങ്ങൾ', items: speeches },
  { type: 'album', title: 'സമ്മേളന ദൃശ്യങ്ങൾ', media: [await image('seed-assets/framed.png', 'framed')] },
  { type: 'poster', title: 'ഇന്ന് വൈകീട്ട് 4:30ന്', media: [await image('seed-assets/poster.png', 'poster')] },
];
check(await admin.from('posts').insert(posts.map((p, i) => ({ items: [], media: [], ...p, event_id: id, position: i, published: true }))));
console.log(`Sample event ready: /e/${slug}`);
