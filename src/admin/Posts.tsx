import { useEffect, useState } from 'react';
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { EventRow, Post } from '../lib/types';
import { check, db, removeMedia } from './api';
import PostForm, { TYPE_NAMES } from './PostForm';
import WhatsAppImport from './WhatsAppImport';

interface RowProps { post: Post; onEdit: () => void; onChange: (values: Partial<Post>) => void; onDelete: () => void }

function Row({ post, onEdit, onChange, onDelete }: RowProps) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition } = useSortable({ id: post.id });
  const [confirming, setConfirming] = useState(false);
  return (
    <div ref={setNodeRef} className="card sortable" style={{ transform: CSS.Translate.toString(transform), transition }}>
      <button type="button" className="handle" ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label="ക്രമം മാറ്റാൻ വലിക്കുക">☰</button>
      <div>
        <strong>{post.title || post.speaker || post.body?.slice(0, 40) || TYPE_NAMES[post.type]}</strong>
        <div className="row">
          <span>{TYPE_NAMES[post.type]}</span>
          {post.pinned && <span>📌</span>}
          {!post.published && <span className="badge">draft</span>}
        </div>
      </div>
      <div className="row" style={{ gridColumn: '1 / -1' }}>
        <button type="button" onClick={onEdit}>എഡിറ്റ്</button>
        <button type="button" onClick={() => onChange({ published: !post.published })}>{post.published ? 'മറയ്ക്കുക' : 'Publish'}</button>
        <button type="button" onClick={() => onChange({ pinned: !post.pinned })}>{post.pinned ? 'Unpin' : '📌 Pin'}</button>
        {confirming ? (
          <>
            <button type="button" className="danger" onClick={onDelete}>ഉറപ്പാണ്, ഡിലീറ്റ്</button>
            <button type="button" onClick={() => setConfirming(false)}>വേണ്ട</button>
          </>
        ) : (
          <button type="button" className="danger" onClick={() => setConfirming(true)}>ഡിലീറ്റ്</button>
        )}
      </div>
    </div>
  );
}

export default function Posts({ event }: { event: EventRow }) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [editing, setEditing] = useState<Post | 'new' | null>(null);
  const [error, setError] = useState('');
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));

  async function load() {
    try {
      setPosts(check(await db.from('posts').select('*').eq('event_id', event.id)
        .order('pinned', { ascending: false }).order('position').order('created_at')) as Post[]);
    } catch (err) {
      setError((err as Error).message);
    }
  }
  useEffect(() => { load(); }, [event.id]);

  async function run(action: () => Promise<unknown>) {
    setError('');
    try {
      await action();
    } catch (err) {
      setError((err as Error).message);
    }
    await load();
  }

  function dragged({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const next = arrayMove(posts, posts.findIndex((p) => p.id === active.id), posts.findIndex((p) => p.id === over.id));
    setPosts(next);
    run(async () => check(await db.rpc('reorder_posts', { ids: next.map((p) => p.id) })));
  }

  // New posts go to the top of the unpinned list.
  const topPosition = Math.min(0, ...posts.map((p) => p.position)) - 1;

  if (editing) {
    return (
      <PostForm event={event} post={editing === 'new' ? null : editing} position={topPosition}
        onDone={() => { setEditing(null); load(); }} />
    );
  }
  return (
    <>
      <button type="button" className="primary" onClick={() => setEditing('new')}>+ പുതിയ പോസ്റ്റ്</button>
      <WhatsAppImport event={event} position={topPosition} onDone={load} />
      {error && <p className="error" role="alert">{error}</p>}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={dragged}>
        <SortableContext items={posts.map((p) => p.id)} strategy={verticalListSortingStrategy}>
          {posts.map((post) => (
            <Row key={post.id} post={post}
              onEdit={() => setEditing(post)}
              onChange={(values) => run(async () => check(await db.from('posts').update(values).eq('id', post.id)))}
              onDelete={() => run(async () => {
                check(await db.from('posts').delete().eq('id', post.id));
                await removeMedia(post.media);
              })} />
          ))}
        </SortableContext>
      </DndContext>
      {posts.length === 0 && <p className="empty">പോസ്റ്റുകൾ ഒന്നും ഇല്ല.</p>}
    </>
  );
}
