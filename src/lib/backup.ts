import type { EventRow, Media, Post } from './types.ts';

// The layout of a backup, shared by the admin panel, scripts/backup.mjs and scripts/restore.mjs:
// one JSON file per table, and a media folder.
export const TABLES = ['events', 'posts', 'reactions', 'admins'] as const;
export interface BackupData { events: EventRow[]; posts: Post[]; reactions: unknown[]; admins: string[] }

/** Each picture is stored in up to three sizes; all of them are needed for a complete restore. */
export function mediaPaths({ events, posts }: Pick<BackupData, 'events' | 'posts'>) {
  const media = [...events.map((e) => e.cover), ...posts.flatMap((p) => p.media)].filter((m): m is Media => !!m);
  return [...new Set(media.flatMap((m) => [m.path, m.thumb, m.og]).filter((p): p is string => !!p))];
}

export const fileName = (path: string) => path.replaceAll('/', '_');

const TYPES: Record<string, string> = { webp: 'image/webp', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', mp4: 'video/mp4', webm: 'video/webm' };
export const contentType = (path: string) => TYPES[path.split('.').pop()!.toLowerCase()];
