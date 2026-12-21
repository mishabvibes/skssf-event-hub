import { useEffect, useState, type FormEvent } from 'react';
import { safeUrl, youtubeId, youtubeThumb } from '../lib/links';
import { mediaUrl } from '../lib/storage';
import type { EventRow, Media, Post, PostType, Speech } from '../lib/types';
import { check, db, removeMedia, uploadMedia } from './api';

export const TYPE_NAMES: Record<PostType, string> = {
  poster: 'പോസ്റ്റർ', album: 'ഫോട്ടോസ്', quote: 'ഉദ്ധരണി (quote)', youtube: 'YouTube വീഡിയോ',
  video: 'മറ്റ് വീഡിയോ', speeches: 'പ്രഭാഷണ ലിസ്റ്റ്', link: 'ലിങ്ക്', text: 'അറിയിപ്പ്',
};

const FILES: Partial<Record<PostType, string>> = {
  poster: 'image/*', album: 'image/*', quote: 'image/*,video/mp4,video/webm', video: 'video/mp4,video/webm',
};

interface Props { event: EventRow; post: Post | null; position: number; onDone: () => void }

export default function PostForm({ event, post, position, onDone }: Props) {
  const [type, setType] = useState<PostType>(post?.type ?? 'poster');
  const [title, setTitle] = useState(post?.title ?? '');
  const [body, setBody] = useState(post?.body ?? '');
  const [speaker, setSpeaker] = useState(post?.speaker ?? '');
  const [url, setUrl] = useState(post?.url ?? '');
  const [items, setItems] = useState<Speech[]>(post?.items.length ? post.items : [{ name: '', url: '' }]);
  const [kept, setKept] = useState<Media[]>(post?.media ?? []);
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<{ src: string; video: boolean }[]>([]);
  const [published, setPublished] = useState(post?.published ?? true);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const next = files.map((f) => ({ src: URL.createObjectURL(f), video: f.type.startsWith('video/') }));
    setPreviews(next);
    return () => next.forEach((p) => URL.revokeObjectURL(p.src));
  }, [files]);

  const setItem = (i: number, values: Partial<Speech>) => setItems(items.map((s, j) => (j === i ? { ...s, ...values } : s)));

  async function save(e: FormEvent) {
    e.preventDefault();
    setError('');
    const uploaded: Media[] = [];
    try {
      const link = url.trim();
      if (link && !safeUrl(link)) throw new Error('ലിങ്ക് ശരിയല്ല (https:// വേണം)');
      if (type === 'youtube' && !youtubeId(link)) throw new Error('ശരിയായ YouTube ലിങ്ക് ചേർക്കുക');
      if (type === 'link' && !link) throw new Error('ലിങ്ക് ചേർക്കുക');
      const speeches = items.map((s) => ({ name: s.name.trim(), url: s.url.trim() })).filter((s) => s.url);
      if (type === 'speeches' && (!speeches.length || speeches.some((s) => !safeUrl(s.url)))) {
        throw new Error('എല്ലാ പ്രഭാഷണത്തിനും ശരിയായ ലിങ്ക് വേണം');
      }
      const media = FILES[type] ? kept : [];
      const selected = FILES[type] ? files : [];
      if ((type === 'poster' || type === 'album') && !media.length && !selected.length) throw new Error('ചിത്രം തിരഞ്ഞെടുക്കുക');
      if (type === 'video' && !media.length && !selected.length && !link) throw new Error('വീഡിയോ ഫയൽ അല്ലെങ്കിൽ ലിങ്ക് വേണം');

      // One at a time, so a phone does not run out of memory with many photos.
      for (const [i, file] of selected.entries()) {
        setStatus(`അപ്‌ലോഡ് ${i + 1}/${selected.length}…`);
        uploaded.push(await uploadMedia(event.id, file));
      }
      setStatus('സേവ് ചെയ്യുന്നു…');
      const row = {
        event_id: event.id,
        type,
        title: title.trim() || null,
        body: body.trim() || null,
        speaker: type === 'quote' ? speaker.trim() || null : null,
        url: ['youtube', 'video', 'quote', 'link'].includes(type) && link ? safeUrl(link) : null,
        items: type === 'speeches' ? speeches : [],
        media: [...media, ...uploaded],
        published,
      };
      check(post ? await db.from('posts').update(row).eq('id', post.id) : await db.from('posts').insert({ ...row, position }));
      const still = new Set(row.media.map((m) => m.path));
      await removeMedia((post?.media ?? []).filter((m) => !still.has(m.path)));
      onDone();
    } catch (err) {
      await removeMedia(uploaded).catch(() => {});
      setError((err as Error).message);
      setStatus('');
    }
  }

  const thumb = youtubeId(url);
  return (
    <form className="card admin" onSubmit={save}>
      <label>തരം
        <select value={type} onChange={(e) => { setType(e.target.value as PostType); setFiles([]); }}>
          {Object.entries(TYPE_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label>തലക്കെട്ട് (ഇല്ലെങ്കിലും കുഴപ്പമില്ല)<input value={title} onChange={(e) => setTitle(e.target.value)} /></label>
      {type === 'quote' && <label>പ്രഭാഷകൻ<input value={speaker} onChange={(e) => setSpeaker(e.target.value)} /></label>}
      {type !== 'speeches' && (
        <label>{type === 'quote' ? 'ഉദ്ധരണി' : 'വിവരണം'}
          <textarea rows={4} value={body} onChange={(e) => setBody(e.target.value)} required={type === 'quote' || type === 'text'} />
        </label>
      )}
      {['youtube', 'video', 'quote', 'link'].includes(type) && (
        <label>{type === 'youtube' ? 'YouTube ലിങ്ക്' : 'ലിങ്ക്'}<input type="url" value={url} onChange={(e) => setUrl(e.target.value)} /></label>
      )}
      {FILES[type] && (
        <label>ഫയൽ
          <input key={type} type="file" accept={FILES[type]} multiple={type === 'album'}
            onChange={(e) => setFiles([...(e.target.files ?? [])])} />
        </label>
      )}
      {type === 'speeches' && (
        <>
          {items.map((s, i) => (
            <div className="row" key={i}>
              <label>പ്രഭാഷകൻ<input value={s.name} onChange={(e) => setItem(i, { name: e.target.value })} /></label>
              <label>ലിങ്ക്<input type="url" value={s.url} onChange={(e) => setItem(i, { url: e.target.value })} /></label>
              <button type="button" className="danger" aria-label="ഒഴിവാക്കുക" onClick={() => setItems(items.filter((_, j) => j !== i))}>✕</button>
            </div>
          ))}
          <button type="button" onClick={() => setItems([...items, { name: '', url: '' }])}>+ ഒരാൾ കൂടി</button>
        </>
      )}

      <strong>Preview</strong>
      <div className="card">
        {title && <h2>{title}</h2>}
        {type === 'quote' && body && <blockquote><p>{body}</p>{speaker && <footer>— {speaker}</footer>}</blockquote>}
        <div className="thumbs">
          {FILES[type] && kept.map((m) => (
            <figure key={m.path}>
              {m.thumb ? <img src={mediaUrl(m.thumb)} alt="" /> : <span>🎬</span>}
              <button type="button" className="danger" onClick={() => setKept(kept.filter((k) => k !== m))}>ഒഴിവാക്കുക</button>
            </figure>
          ))}
          {previews.map((p) => (
            <figure key={p.src}>{p.video ? <video className="video" src={p.src} controls /> : <img src={p.src} alt="" />}</figure>
          ))}
        </div>
        {thumb && type !== 'speeches' && <img src={youtubeThumb(thumb)} alt="YouTube thumbnail" />}
        {type === 'speeches' && <ul>{items.filter((s) => s.url).map((s, i) => <li key={i}>{s.name}</li>)}</ul>}
        {type !== 'quote' && body && <p className="body">{body}</p>}
      </div>

      <label className="check"><input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} /> Publish</label>
      {error && <p className="error" role="alert">{error}</p>}
      {status && <p role="status">{status}</p>}
      <div className="row">
        <button className="primary" disabled={!!status}>സേവ്</button>
        <button type="button" disabled={!!status} onClick={onDone}>ക്യാൻസൽ</button>
      </div>
    </form>
  );
}
