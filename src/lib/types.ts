export type PostType = 'poster' | 'album' | 'quote' | 'youtube' | 'video' | 'link' | 'text' | 'speeches';
export type ReactionKind = 'heart' | 'like' | 'dua';

export const REACTIONS: { kind: ReactionKind; emoji: string; label: string }[] = [
  { kind: 'heart', emoji: '❤️', label: 'ഇഷ്ടം' },
  { kind: 'like', emoji: '👍', label: 'ലൈക്ക്' },
  { kind: 'dua', emoji: '🤲', label: 'ദുആ' },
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
  { id: 'feed', label: 'എല്ലാം', types: null },
  { id: 'speeches', label: 'പ്രഭാഷണങ്ങൾ', types: ['speeches', 'quote'] },
  { id: 'photos', label: 'ഫോട്ടോസ്', types: ['album'] },
  { id: 'videos', label: 'വീഡിയോസ്', types: ['youtube', 'video', 'quote'] },
  { id: 'posters', label: 'പോസ്റ്ററുകൾ', types: ['poster'] },
];
