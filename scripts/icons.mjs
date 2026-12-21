// Makes every app icon and iPhone start screen from the logo in src/assets/brand. Run: npm run icons
import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { SCREENS, splashFile } from '../src/lib/splash.ts';

const symbol = readFileSync('src/assets/brand/symbol.svg', 'utf8');
const logo = 'src/assets/brand/logo.svg';
mkdirSync('public/splash', { recursive: true });

// White background, because home screens and start screens cannot show transparent images well.
async function make(file, width, height, art, artWidth, artHeight) {
  const input = await sharp(art, { density: 400 }).resize({ width: artWidth, height: artHeight, fit: 'inside' }).toBuffer();
  await sharp({ create: { width, height, channels: 3, background: '#fff' } })
    .composite([{ input }]).png({ palette: true, colours: 128, effort: 10, compressionLevel: 9 }).toFile(`public${file}`);
  console.log(file, `${(statSync(`public${file}`).size / 1024).toFixed(1)} KB`);
}

// Browser tab and page header: a square, transparent version of the symbol.
writeFileSync('public/icon.svg', symbol.replace(/viewBox='[^']+'/, "viewBox='39.5 60 1175 1175'").replaceAll('\n', ''));

const art = Buffer.from(symbol);
const icon = (file, size, share) => make(file, size, size, art, size, Math.round(size * share));
await icon('/icon-192.png', 192, 0.8);
await icon('/icon-512.png', 512, 0.8);
await icon('/apple-touch-icon.png', 180, 0.8);
// Android cuts this one into a circle or other shape, so the symbol stays inside the safe middle.
await icon('/icon-maskable.png', 512, 0.72);
for (const [w, h, ratio] of SCREENS) {
  const width = w * ratio;
  await make(splashFile(w, h, ratio), width, h * ratio, logo, Math.round(width * 0.66), h * ratio);
}
