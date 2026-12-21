import { useEffect, useState } from 'react';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import QRCode from 'qrcode';
import { ArrowLeft, Download, Eye, EyeOff, FileText, GripVertical, Pencil, Pin, PinOff, Plus, Settings, Trash2 } from 'lucide-react';
import { formatDate, formatTime } from '../lib/format';
import { mediaUrl } from '../lib/storage';
import type { EventRow, Post } from '../lib/types';
import { go } from './App';
import { check, db, removeMedia } from './api';
import type { Stats } from './Dashboard';
import EventForm from './EventForm';
import PostForm, { TYPE_NAMES, postLabel } from './PostForm';
import { Sheet } from './ui';
import WhatsAppImport from './WhatsAppImport';

interface RowProps {
  post: Post; reactions: number; canDrag: boolean;
  onEdit: () => void; onChange: (values: Partial<Post>) => void; onDelete: () => void;
}

function Row({ post, reactions, canDrag, onEdit, onChange, onDelete }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: post.id, disabled: !canDrag });
  const [confirming, setConfirming] = useState(false);
  const picture = post.media[0]?.thumb;
  return (
    <div ref={setNodeRef} className={`post-row ${isDragging ? 'dragging' : ''}`} style={{ transform: CSS.Translate.toString(transform), transition }}>
      <button type="button" className="handle" ref={setActivatorNodeRef} {...attributes} {...listeners} disabled={!canDrag} aria-label="Drag to reorder"><GripVertical size={18} /></button>
      {picture ? <img src={mediaUrl(picture)} alt="" /> : <span className="noimg"><FileText size={20} /></span>}
      <div className="post-info">
        <strong>{postLabel(post)}</strong>
        <span>
          <span className="chip">{TYPE_NAMES[post.type]}</span>
          {!post.published && <span className="chip warn">Draft</span>}
          {post.pinned && <span className="chip">Pinned</span>}
          <small>{reactions} reaction{reactions === 1 ? '' : 's'}</small>
        </span>
      </div>
      <div className="post-actions">
        {confirming ? (
          <>
            <button type="button" className="danger" onClick={onDelete}>Delete</button>
            <button type="button" onClick={() => setConfirming(false)}>Keep</button>
          </>
        ) : (
          <>
            <button type="button" className="round" aria-label="Edit" title="Edit" onClick={onEdit}><Pencil size={17} /></button>
            <button type="button" className="round" aria-label={post.published ? 'Hide' : 'Publish'} title={post.published ? 'Hide' : 'Publish'} onClick={() => onChange({ published: !post.published })}>{post.published ? <Eye size={17} /> : <EyeOff size={17} />}</button>
            <button type="button" className="round" aria-label={post.pinned ? 'Unpin' : 'Pin'} title={post.pinned ? 'Unpin' : 'Pin'} onClick={() => onChange({ pinned: !post.pinned })}>{post.pinned ? <PinOff size={17} /> : <Pin size={17} />}</button>
            <button type="button" className="round danger" aria-label="Delete" title="Delete" onClick={() => setConfirming(true)}><Trash2 size={17} /></button>
          </>
        )}
      </div>
    </div>
  );
}

interface Props { event: EventRow; posts: Post[]; stats: Stats | null; reload: () => Promise<void>; adding: boolean; setAdding: (value: boolean) => void }

export default function EventView({ event, posts, stats, reload, adding, setAdding }: Props) {
  const [order, setOrder] = useState(posts);
  const [filter, setFilter] = useState<'all' | 'draft' | Post['type']>('all');
  const [editing, setEditing] = useState<Post | null>(null);
  const [settings, setSettings] = useState(false);
  const [error, setError] = useState('');
  const [qr, setQr] = useState('');
  const link = `${location.origin}/e/${event.slug}`;
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  useEffect(() => setOrder(posts), [posts]);
  useEffect(() => { QRCode.toDataURL(link, { width: 900, margin: 2 }).then(setQr); }, [link]);

  async function run(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
    } catch (err) {
      setError((err as Error).message);
    }
    await reload();
  }

  function dragged({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const next = arrayMove(order, order.findIndex((p) => p.id === active.id), order.findIndex((p) => p.id === over.id));
    setOrder(next);
    run(async () => check(await db.rpc('reorder_posts', { ids: next.map((p) => p.id) })));
  }

  // New posts go to the top of the unpinned list.
  const topPosition = Math.min(0, ...posts.map((p) => p.position)) - 1;
  const shown = order.filter((p) => filter === 'all' || (filter === 'draft' ? !p.published : p.type === filter));
  const filters = [
    { id: 'all' as const, label: 'All', total: order.length },
    { id: 'draft' as const, label: 'Drafts', total: order.filter((p) => !p.published).length },
    ...Object.entries(TYPE_NAMES).map(([id, label]) => ({ id: id as Post['type'], label, total: order.filter((p) => p.type === id).length })),
  ].filter((f) => f.id === 'all' || f.total);

  return (
    <>
      <div className="page-head">
        <button type="button" className="round" aria-label="Back to events" onClick={() => go('events')}><ArrowLeft size={20} /></button>
        <div>
          <h1>{event.title}</h1>
          <p>{formatDate(event.starts_at)} · {formatTime(event.starts_at)}</p>
        </div>
        <button type="button" className="round" aria-label="Event settings" title="Event settings" onClick={() => setSettings(true)}><Settings size={19} /></button>
        <button type="button" className="primary desktop-only" onClick={() => setAdding(true)}><Plus size={18} /> Add post</button>
      </div>
      {error && <p className="error" role="alert">{error}</p>}

      <div className="workspace">
        <section>
          <div className="chips">
            {filters.map((f) => (
              <button type="button" key={f.id} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label} <small>{f.total}</small></button>
            ))}
          </div>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={dragged}>
            <SortableContext items={shown.map((p) => p.id)} strategy={verticalListSortingStrategy}>
              {shown.map((post) => (
                <Row key={post.id} post={post} canDrag={filter === 'all'} reactions={stats?.by_post[post.id] ?? 0}
                  onEdit={() => setEditing(post)}
                  onChange={(values) => run(async () => check(await db.from('posts').update(values).eq('id', post.id)))}
                  onDelete={() => run(async () => {
                    check(await db.from('posts').delete().eq('id', post.id));
                    await removeMedia(post.media);
                  })} />
              ))}
            </SortableContext>
          </DndContext>
          {!order.length && <p className="empty">No posts yet. Add the first one.</p>}
        </section>

        <aside>
          <div className="card share-card">
            <div className="card-head">
              <h2>Share</h2>
              <span className={`chip ${event.published ? 'good' : 'warn'}`}>{event.published ? 'Published' : 'Draft'}</span>
            </div>
            {qr && <img src={qr} alt="QR code for this event" />}
            <a href={link} target="_blank" rel="noreferrer">{link}</a>
            {qr && <a className="button" href={qr} download={`${event.slug}-qr.png`}><Download size={17} /> Download QR</a>}
          </div>
          <WhatsAppImport event={event} position={topPosition} onDone={reload} />
        </aside>
      </div>

      {(editing || adding) && (
        <Sheet title={editing ? 'Edit post' : 'New post'} onClose={() => { setEditing(null); setAdding(false); }}>
          <PostForm event={event} post={editing} position={topPosition}
            onDone={async () => { await reload(); setEditing(null); setAdding(false); }} />
        </Sheet>
      )}
      {settings && (
        <Sheet title="Event settings" onClose={() => setSettings(false)}>
          <EventForm event={event}
            onSaved={async () => { await reload(); setSettings(false); }}
            onDeleted={async () => { go('events'); await reload(); }} />
        </Sheet>
      )}
    </>
  );
}
