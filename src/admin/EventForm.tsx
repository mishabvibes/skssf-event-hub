import { useState, type FormEvent } from 'react';
import { fromIstInput, toIstInput } from '../lib/format';
import { safeUrl } from '../lib/links';
import { mediaUrl } from '../lib/storage';
import type { EventRow, Media } from '../lib/types';
import { check, db, removeMedia, uploadMedia } from './api';

interface Props { event: EventRow | null; onSaved: (id: string) => unknown; onDeleted?: () => unknown }

export default function EventForm({ event, onSaved, onDeleted }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim() || null;
    const url = (name: string) => {
      const value = text(name);
      if (value && !safeUrl(value)) throw new Error(`That link is not valid: ${value}`);
      return value && safeUrl(value);
    };
    setBusy(true);
    setMessage(null);
    let uploaded: Media | undefined;
    try {
      const id = event?.id ?? crypto.randomUUID();
      const row = {
        id,
        slug: text('slug'),
        title: text('title'),
        subtitle: text('subtitle'),
        starts_at: fromIstInput(String(form.get('starts_at'))),
        venue: text('venue'),
        map_url: url('map_url'),
        theme_color: text('theme_color'),
        accent_color: text('accent_color'),
        live_url: url('live_url'),
        full_video_url: url('full_video_url'),
        is_live: form.get('is_live') === 'on',
        published: form.get('published') === 'on',
      };
      const file = form.get('cover') as File;
      if (file.size) uploaded = await uploadMedia(id, file);
      const values = uploaded ? { ...row, cover: uploaded } : row;
      check(event ? await db.from('events').update(values).eq('id', id) : await db.from('events').insert(values));
      if (uploaded) await removeMedia([event?.cover]);
      await onSaved(id);
    } catch (err) {
      await removeMedia([uploaded]).catch(() => {});
      const raw = (err as Error).message;
      setMessage({ ok: false, text: raw.includes('events_slug_key') ? 'Another event already uses this link name' : raw });
    }
    setBusy(false);
  }

  async function destroy() {
    if (!event) return;
    setBusy(true);
    try {
      const posts = check(await db.from('posts').select('media').eq('event_id', event.id)) as { media: Media[] }[];
      check(await db.from('events').delete().eq('id', event.id));
      await removeMedia([event.cover, ...posts.flatMap((p) => p.media)]);
      await onDeleted?.();
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
      setBusy(false);
    }
  }

  return (
    <form className="form" onSubmit={save}>
      <label>Event name<input name="title" required maxLength={200} defaultValue={event?.title} /></label>
      <label>Link name (e.g. adarsha-sammelanam-2026)
        <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" autoCapitalize="none" defaultValue={event?.slug} />
      </label>
      <label>Subtitle<input name="subtitle" defaultValue={event?.subtitle ?? ''} /></label>
      <label>Date and time (India)
        <input name="starts_at" type="datetime-local" required defaultValue={event ? toIstInput(event.starts_at) : ''} />
      </label>
      <label>Venue<input name="venue" defaultValue={event?.venue ?? ''} /></label>
      <label>Google Maps link<input name="map_url" type="url" defaultValue={event?.map_url ?? ''} /></label>
      <label>Main poster<input name="cover" type="file" accept="image/*" /></label>
      {event?.cover && <img className="current-cover" src={mediaUrl(event.cover.thumb ?? event.cover.path)} alt="Current poster" />}
      <div className="row">
        <label>Theme colour<input name="theme_color" type="color" defaultValue={event?.theme_color ?? '#0a4c9d'} /></label>
        <label>Title colour<input name="accent_color" type="color" defaultValue={event?.accent_color ?? '#ffe600'} /></label>
      </div>
      <label>Live link<input name="live_url" type="url" defaultValue={event?.live_url ?? ''} /></label>
      <label className="check"><input name="is_live" type="checkbox" defaultChecked={event?.is_live} /> Event is live now</label>
      <label>Full video link<input name="full_video_url" type="url" defaultValue={event?.full_video_url ?? ''} /></label>
      <label className="check"><input name="published" type="checkbox" defaultChecked={event?.published} /> Published (visible to everyone)</label>
      {message && <p className="error" role="alert">{message.text}</p>}
      <button className="primary" disabled={busy}>{busy ? 'Saving…' : 'Save event'}</button>
      {event && (confirmDelete ? (
        <div className="row">
          <span className="error">All posts and files will be permanently deleted.</span>
          <button type="button" className="danger" disabled={busy} onClick={destroy}>Yes, delete</button>
          <button type="button" onClick={() => setConfirmDelete(false)}>Keep</button>
        </div>
      ) : (
        <button type="button" className="danger" onClick={() => setConfirmDelete(true)}>Delete event</button>
      ))}
    </form>
  );
}
