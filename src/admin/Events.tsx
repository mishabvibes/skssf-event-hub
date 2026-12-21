import { useState } from 'react';
import { CalendarDays, Plus, Search } from 'lucide-react';
import { formatDate } from '../lib/format';
import { mediaUrl } from '../lib/storage';
import type { EventRow, Post } from '../lib/types';
import { go } from './App';

export default function Events({ events, posts, onNew }: { events: EventRow[]; posts: Post[]; onNew: () => void }) {
  const [filter, setFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [query, setQuery] = useState('');
  const shown = events.filter((e) =>
    (filter === 'all' || e.published === (filter === 'published')) &&
    `${e.title} ${e.venue ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <>
      <div className="page-head">
        <div><h1>Events</h1><p>Create and manage your events.</p></div>
        <button type="button" className="primary desktop-only" onClick={onNew}><Plus size={18} /> New event</button>
      </div>
      <div className="toolbar">
        <div className="chips">
          {(['all', 'published', 'draft'] as const).map((f) => (
            <button type="button" key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>{f[0].toUpperCase() + f.slice(1)}</button>
          ))}
        </div>
        <label className="search"><Search size={18} /><input type="search" placeholder="Search events" aria-label="Search events" value={query} onChange={(e) => setQuery(e.target.value)} /></label>
      </div>
      <div className="event-cards">
        {shown.map((e) => (
          <button type="button" key={e.id} className="event-card" onClick={() => go(`event/${e.id}`)}>
            {e.cover ? <img src={mediaUrl(e.cover.thumb ?? e.cover.path)} alt="" /> : <span className="noimg"><CalendarDays /></span>}
            <span>
              <span className={`chip ${e.is_live ? 'live' : e.published ? 'good' : 'warn'}`}>{e.is_live ? '● LIVE' : e.published ? 'Published' : 'Draft'}</span>
              <strong>{e.title}</strong>
              <small>{formatDate(e.starts_at)}</small>
              <small>{posts.filter((p) => p.event_id === e.id).length} posts</small>
            </span>
          </button>
        ))}
      </div>
      {!shown.length && <p className="empty">No events found.</p>}
    </>
  );
}
