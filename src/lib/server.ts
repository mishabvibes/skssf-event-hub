import { createClient } from '@supabase/supabase-js';
import type { EventRow, Post, ReactionKind } from './types.ts';

// Uses the public key with no session, so row level security hides drafts.
const db = () =>
  createClient(import.meta.env.PUBLIC_SUPABASE_URL, import.meta.env.PUBLIC_SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

// Public pages are the same for every visitor, so Vercel keeps a copy: fresh for 10 seconds, then up
// to 20 more while it fetches a new one. Set it only after the data has loaded, so errors are not kept.
export const PAGE_CACHE = { maxAge: 10, swr: 20 };

export async function listEvents(): Promise<EventRow[]> {
  const { data, error } = await db().from('events').select('*').order('starts_at', { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

export type Counts = Record<string, Partial<Record<ReactionKind, number>>>;

export async function loadEvent(slug: string) {
  const client = db();
  const { data: event, error } = await client.from('events').select('*').eq('slug', slug).maybeSingle<EventRow>();
  if (error) throw new Error(error.message);
  if (!event) return null;
  const [posts, totals] = await Promise.all([
    client.from('posts').select('*').eq('event_id', event.id)
      .order('pinned', { ascending: false }).order('position').order('created_at'),
    client.rpc('reaction_counts', { p_event: event.id }),
  ]);
  if (posts.error) throw new Error(posts.error.message);
  const counts: Counts = {};
  for (const row of (totals.data ?? []) as { post_id: string; kind: ReactionKind; total: number }[]) {
    (counts[row.post_id] ??= {})[row.kind] = row.total;
  }
  return { event, posts: posts.data as Post[], counts };
}
