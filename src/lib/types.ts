export type PostType = 'poster' | 'album' | 'quote' | 'youtube' | 'video' | 'link' | 'text' | 'speeches';
export type ReactionKind = 'heart' | 'like' | 'dua';

export const REACTIONS: { kind: ReactionKind; emoji: string; label: string }[] = [
  { kind: 'heart', emoji: '❤️', label: 'Love' },
  { kind: 'like', emoji: '👍', label: 'Like' },
  { kind: 'dua', emoji: '🤲', label: 'Dua' },
];

export interface Media {
  path: string;
  thumb?: string;
  og?: string;
  w?: number;
  h?: number;
  kind: 'image' | 'video';
}

export interface Speech { name: string; url: string }

export interface EventRow {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  starts_at: string;
  venue: string | null;
  map_url: string | null;
  cover: Media | null;
  theme_color: string;
  accent_color: string;
  live_url: string | null;
  is_live: boolean;
  full_video_url: string | null;
  published: boolean;
}

export interface Post {
  id: string;
  event_id: string;
  type: PostType;
  title: string | null;
  body: string | null;
  speaker: string | null;
  url: string | null;
  media: Media[];
  items: Speech[];
  pinned: boolean;
  position: number;
  published: boolean;
}

export const TABS: { id: string; label: string; types: PostType[] | null }[] = [
  { id: 'feed', label: 'Feed', types: null },
  { id: 'speeches', label: 'Speeches', types: ['speeches', 'quote'] },
  { id: 'photos', label: 'Photos', types: ['album'] },
  { id: 'videos', label: 'Videos', types: ['youtube', 'video', 'quote'] },
  { id: 'posters', label: 'Posters', types: ['poster'] },
];
