import { useEffect, useState, type FormEvent } from 'react';
import QRCode from 'qrcode';
import { fromIstInput, toIstInput } from '../lib/format';
import { safeUrl } from '../lib/links';
import { mediaUrl } from '../lib/storage';
import type { EventRow, Media } from '../lib/types';
import { check, db, removeMedia, uploadMedia } from './api';

interface Props { event: EventRow | null; onSaved: (id: string) => void; onDeleted: () => void }

export default function EventForm({ event, onSaved, onDeleted }: Props) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [qr, setQr] = useState('');
  const link = event ? `${location.origin}/e/${event.slug}` : '';

  useEffect(() => {
    if (link) QRCode.toDataURL(link, { width: 900, margin: 2 }).then(setQr);
  }, [link]);

  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const text = (name: string) => String(form.get(name) ?? '').trim() || null;
    const url = (name: string) => {
      const value = text(name);
      if (value && !safeUrl(value)) throw new Error(`ലിങ്ക് ശരിയല്ല: ${value}`);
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
      setMessage({ ok: true, text: 'സേവ് ആയി ✓' });
      onSaved(id);
    } catch (err) {
      await removeMedia([uploaded]).catch(() => {});
      const raw = (err as Error).message;
      setMessage({ ok: false, text: raw.includes('events_slug_key') ? 'ഈ link name വേറെ പരിപാടിക്കുണ്ട്' : raw });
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
      onDeleted();
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
      setBusy(false);
    }
  }

  return (
    <details className="card" open={!event}>
      <summary><strong>{event ? `⚙️ ${event.title}` : 'പുതിയ പരിപാടി'}</strong></summary>
      <form className="admin" onSubmit={save}>
        <label>പേര്<input name="title" required maxLength={200} defaultValue={event?.title} /></label>
        <label>Link name (English, ഉദാ: adarsha-sammelanam-2026)
          <input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" autoCapitalize="none" defaultValue={event?.slug} />
        </label>
        <label>ഉപശീർഷകം<input name="subtitle" defaultValue={event?.subtitle ?? ''} /></label>
        <label>തീയതിയും സമയവും (India time)
          <input name="starts_at" type="datetime-local" required defaultValue={event ? toIstInput(event.starts_at) : ''} />
        </label>
        <label>സ്ഥലം<input name="venue" defaultValue={event?.venue ?? ''} /></label>
        <label>Google Maps ലിങ്ക്<input name="map_url" type="url" defaultValue={event?.map_url ?? ''} /></label>
        <label>Main poster<input name="cover" type="file" accept="image/*" /></label>
        {event?.cover && <img className="qr" src={mediaUrl(event.cover.thumb ?? event.cover.path)} alt="ഇപ്പോഴത്തെ poster" />}
        <div className="row">
          <label>Theme നിറം<input name="theme_color" type="color" defaultValue={event?.theme_color ?? '#0a4c9d'} /></label>
          <label>Title നിറം<input name="accent_color" type="color" defaultValue={event?.accent_color ?? '#ffe600'} /></label>
        </div>
        <label>Live ലിങ്ക്<input name="live_url" type="url" defaultValue={event?.live_url ?? ''} /></label>
        <label className="check"><input name="is_live" type="checkbox" defaultChecked={event?.is_live} /> 🔴 ഇപ്പോൾ LIVE ആണ്</label>
        <label>Full video ലിങ്ക്<input name="full_video_url" type="url" defaultValue={event?.full_video_url ?? ''} /></label>
        <label className="check"><input name="published" type="checkbox" defaultChecked={event?.published} /> Publish (എല്ലാവർക്കും കാണാം)</label>
        {message && <p className={message.ok ? 'ok' : 'error'} role="status">{message.text}</p>}
        <button className="primary" disabled={busy}>{busy ? 'സേവ് ചെയ്യുന്നു…' : 'സേവ്'}</button>
        {event && (confirmDelete ? (
          <div className="row">
            <span className="error">എല്ലാ പോസ്റ്റുകളും ഫയലുകളും പോകും. തിരിച്ചെടുക്കാൻ കഴിയില്ല.</span>
            <button type="button" className="danger" disabled={busy} onClick={destroy}>അതെ, ഡിലീറ്റ്</button>
            <button type="button" onClick={() => setConfirmDelete(false)}>വേണ്ട</button>
          </div>
        ) : (
          <button type="button" className="danger" onClick={() => setConfirmDelete(true)}>പരിപാടി ഡിലീറ്റ്</button>
        ))}
      </form>
      {event && (
        <div className="admin">
          <a href={link} target="_blank" rel="noreferrer">{link}</a>
          {qr && <img className="qr" src={qr} alt="പരിപാടിയുടെ QR code" />}
          {qr && <a className="button" href={qr} download={`${event.slug}-qr.png`}>QR ഡൗൺലോഡ്</a>}
        </div>
      )}
    </details>
  );
}
