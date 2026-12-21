import { ArrowUpRight, CalendarDays, FileStack, HardDrive, Heart, MapPin, Plus } from 'lucide-react';
import ReactionIcon from '../components/ReactionIcon';
import { formatDate } from '../lib/format';
import { mediaUrl } from '../lib/storage';
import { LIMITS, size, type Usage } from '../lib/usage';
import { REACTIONS, type EventRow, type Post, type ReactionKind } from '../lib/types';
import { go } from './App';
import { BackupCard, UsageCard } from './FreePlan';
import { TYPE_NAMES, postLabel } from './PostForm';

export interface Stats {
  storage_bytes: number;
  by_kind: Partial<Record<ReactionKind, number>>;
  by_post: Record<string, number>;
  daily: { day: string; total: number }[];
}

interface Props { events: EventRow[]; posts: Post[]; stats: Stats | null; usage: Usage | null; onNew: () => void }

export default function Dashboard({ events, posts, stats, usage, onNew }: Props) {
  const reactions = Object.values(stats?.by_kind ?? {}).reduce((a, b) => a + b, 0);
  const drafts = posts.filter((p) => !p.published).length;
  const used = stats?.storage_bytes ?? 0;
  const percent = Math.min(100, (used / LIMITS.storage) * 100);
  const daily = stats?.daily ?? [];
  const max = Math.max(1, ...daily.map((d) => d.total));
  const latest = events[0];
  const top = [...posts].sort((a, b) => (stats?.by_post[b.id] ?? 0) - (stats?.by_post[a.id] ?? 0)).slice(0, 5);
  const types = Object.entries(TYPE_NAMES)
    .map(([type, name]) => ({ name, total: posts.filter((p) => p.type === type).length }))
    .filter((t) => t.total);

  return (
    <>
      <div className="page-head">
        <div><h1>Welcome, <em>Admin</em></h1><p>Here is what is happening across your events.</p></div>
        <button type="button" className="primary desktop-only" onClick={onNew}><Plus size={18} /> New event</button>
      </div>

      <section className="stats" aria-label="Totals">
        <div className="card stat"><span className="icon violet"><CalendarDays size={20} /></span><b>{events.length}</b><span>Events</span><small>{events.filter((e) => e.published).length} published</small></div>
        <div className="card stat"><span className="icon orange"><FileStack size={20} /></span><b>{posts.length}</b><span>Posts</span><small>{drafts} draft{drafts === 1 ? '' : 's'}</small></div>
        <div className="card stat"><span className="icon pink"><Heart size={20} /></span><b>{reactions}</b><span>Reactions</span>
          <small className="kinds">{REACTIONS.map((r) => <span key={r.kind} title={r.label}><ReactionIcon kind={r.kind} size={16} /> {stats?.by_kind[r.kind] ?? 0}</span>)}</small></div>
        <div className="card stat"><span className="icon green"><HardDrive size={20} /></span><b>{size(used)}</b><span>of 1 GB storage</span>
          <div className="meter" role="meter" aria-label="Storage used" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(percent, used ? 2 : 0)}%` }} /></div></div>
      </section>

      <div className="grid">
        <section className="card span-2">
          <div className="card-head"><h2>Reactions</h2><span className="chip">Last 14 days</span></div>
          {!reactions && <p>No reactions yet. Share your event link to get started.</p>}
          <div className="bars" hidden={!reactions}>
            {daily.map((d) => {
              const date = new Date(`${d.day}T00:00:00`);
              return (
                <div key={d.day} title={`${d.total} on ${date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`}>
                  <span>{d.total || ''}</span>
                  <i style={{ height: `${(d.total / max) * 100}%` }} />
                  <small>{date.getDate()}</small>
                </div>
              );
            })}
          </div>
        </section>

        {latest ? (
          <button type="button" className="spotlight" onClick={() => go(`event/${latest.id}`)}>
            {latest.cover && <img src={mediaUrl(latest.cover.thumb ?? latest.cover.path)} alt="" />}
            <div>
              <span className={`chip ${latest.is_live ? 'live' : ''}`}>{latest.is_live ? '● LIVE' : 'Latest event'}</span>
              <h3>{latest.title}</h3>
              <p><CalendarDays size={14} /> {formatDate(latest.starts_at)}</p>
              {latest.venue && <p><MapPin size={14} /> {latest.venue}</p>}
            </div>
            <span className="round"><ArrowUpRight size={20} /></span>
          </button>
        ) : (
          <div className="card"><h2>No events yet</h2><p>Create your first event to start adding posts.</p><button type="button" className="primary" onClick={onNew}>New event</button></div>
        )}

        <section className="card dark span-2">
          <div className="card-head"><h2>Top posts</h2><span className="chip">By reactions</span></div>
          <ul className="rank">
            {top.map((p, i) => (
              <li key={p.id}>
                <button type="button" onClick={() => go(`event/${p.event_id}`)}>
                  <b>{i + 1}</b><span>{postLabel(p)}<small>{TYPE_NAMES[p.type]}</small></span><em>{stats?.by_post[p.id] ?? 0} ♥</em>
                </button>
              </li>
            ))}
          </ul>
          {!top.length && <p>No posts yet.</p>}
        </section>

        <section className="card">
          <h2>Content mix</h2>
          {types.map((t) => (
            <div className="mix" key={t.name}>
              <span>{t.name}</span><b>{t.total}</b>
              <div className="meter"><i style={{ width: `${(t.total / posts.length) * 100}%` }} /></div>
            </div>
          ))}
          {!types.length && <p>Nothing added yet.</p>}
        </section>

        <UsageCard usage={usage} />
        <BackupCard />
      </div>
    </>
  );
}
