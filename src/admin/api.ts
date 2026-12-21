import { createClient } from '@supabase/supabase-js';
import { BUCKET } from '../lib/storage';
import type { Media } from '../lib/types';

export const db = createClient(import.meta.env.PUBLIC_SUPABASE_URL, import.meta.env.PUBLIC_SUPABASE_KEY, {
  auth: { storageKey: 'hub-admin' },
});

export function check<T>({ data, error }: { data: T; error: { message: string } | null }): T {
  if (error) throw new Error(error.message);
  return data;
}

async function put(folder: string, blob: Blob, ext: string) {
  const path = `${folder}/${crypto.randomUUID()}.${ext}`;
  // File names are unique, so browsers and the CDN may keep them for a year.
  check(await db.storage.from(BUCKET).upload(path, blob, { cacheControl: '31536000', contentType: blob.type }));
  return path;
}

async function draw(source: CanvasImageSource, width: number, height: number, max: number, type: string, quality: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
  if (!blob) throw new Error('ചിത്രം തയ്യാറാക്കാൻ കഴിഞ്ഞില്ല');
  return { blob, w: canvas.width, h: canvas.height, ext: blob.type.split('/')[1].replace('jpeg', 'jpg') };
}

async function uploadImage(folder: string, file: File): Promise<Media> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error(`${file.name}: ഈ ചിത്രം തുറക്കാൻ കഴിഞ്ഞില്ല (JPG അല്ലെങ്കിൽ PNG ഉപയോഗിക്കുക)`);
  });
  const make = (max: number, type: string, q: number) => draw(bitmap, bitmap.width, bitmap.height, max, type, q);
  const full = await make(1800, 'image/webp', 0.82);
  const thumb = await make(600, 'image/webp', 0.75);
  const og = await make(1200, 'image/jpeg', 0.78); // WhatsApp link preview
  bitmap.close();
  return {
    kind: 'image', w: full.w, h: full.h,
    path: await put(folder, full.blob, full.ext),
    thumb: await put(folder, thumb.blob, thumb.ext),
    og: await put(folder, og.blob, og.ext),
  };
}

/** Grabs a frame to show before the video plays. Returns null if the browser cannot decode it. */
function videoFrame(file: File) {
  return new Promise<Awaited<ReturnType<typeof draw>> | null>((resolve) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    const done = (value: Awaited<ReturnType<typeof draw>> | null) => {
      URL.revokeObjectURL(url);
      resolve(value);
    };
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.onloadeddata = () => (video.currentTime = Math.min(1, video.duration / 2));
    video.onseeked = () => draw(video, video.videoWidth, video.videoHeight, 1200, 'image/jpeg', 0.78).then(done, () => done(null));
    video.onerror = () => done(null);
    setTimeout(() => done(null), 8000);
    video.src = url;
  });
}

async function uploadVideo(folder: string, file: File): Promise<Media> {
  const mb = file.size / 1024 / 1024;
  if (mb > 50) throw new Error(`${file.name}: ${mb.toFixed(0)} MB. പരമാവധി 50 MB. YouTube-ൽ ഇട്ട് ലിങ്ക് ചേർക്കുക.`);
  if (!['video/mp4', 'video/webm'].includes(file.type)) throw new Error('MP4 അല്ലെങ്കിൽ WebM വീഡിയോ മാത്രം');
  const frame = await videoFrame(file);
  const poster = frame ? await put(folder, frame.blob, frame.ext) : undefined;
  return { kind: 'video', path: await put(folder, file, file.type === 'video/webm' ? 'webm' : 'mp4'), thumb: poster, og: poster };
}

export const uploadMedia = (eventId: string, file: File) =>
  (file.type.startsWith('video/') ? uploadVideo : uploadImage)(`events/${eventId}`, file);

export async function removeMedia(media: (Media | null | undefined)[]) {
  const paths = [...new Set(media.flatMap((m) => (m ? [m.path, m.thumb, m.og] : [])).filter((p): p is string => !!p))];
  if (paths.length) check(await db.storage.from(BUCKET).remove(paths));
}
