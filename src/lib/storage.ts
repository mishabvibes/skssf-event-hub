import type { Media } from './types.ts';

// The only place that knows where files live. To move images to R2 later, change this file.
export const BUCKET = 'media';
export const mediaUrl = (path: string) =>
  `${import.meta.env.PUBLIC_SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path}`;

/** The picture WhatsApp and others show for a shared link, with its size so they can draw it large. */
export function preview(m: Media | null | undefined) {
  const path = m?.og ?? (m?.kind === 'image' ? m.path : m?.thumb);
  if (!path) return undefined;
  // Preview copies of images are at most 1200px on the long side.
  const scale = m?.w && m.h ? Math.min(1, 1200 / Math.max(m.w, m.h)) : undefined;
  return { url: mediaUrl(path), width: scale && Math.round(m!.w! * scale), height: scale && Math.round(m!.h! * scale) };
}
