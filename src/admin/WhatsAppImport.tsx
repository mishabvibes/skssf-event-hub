import { useState } from 'react';
import type { EventRow, Speech } from '../lib/types';
import { parseWhatsApp } from '../lib/whatsapp';
import { check, db } from './api';

export default function WhatsAppImport({ event, position, onDone }: { event: EventRow; position: number; onDone: () => void }) {
  const [text, setText] = useState('');
  const [speeches, setSpeeches] = useState<Speech[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const parsed = parseWhatsApp(text);

  function read(value: string) {
    setText(value);
    setSpeeches(parseWhatsApp(value).speeches);
    setMessage('');
  }

  async function add() {
    setBusy(true);
    try {
      check(await db.from('posts').insert({
        event_id: event.id, type: 'speeches', title: 'Speeches', items: speeches, position, published: false,
      }));
      read('');
      setMessage('Added as a draft. Publish it from the list.');
      onDone();
    } catch (err) {
      setMessage((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <details className="card">
      <summary><strong>Import from WhatsApp</strong></summary>
      <div className="form">
        <p>Paste a forwarded message. Names and YouTube links are picked out for you.</p>
        <textarea rows={6} value={text} onChange={(e) => read(e.target.value)} aria-label="WhatsApp message" />
        {parsed.fullVideo && <p>Full video: {parsed.fullVideo}<br /><small>Add it under Event settings → Full video link.</small></p>}
        {parsed.live && <p>Live: {parsed.live}<br /><small>Add it under Event settings → Live link.</small></p>}
        {parsed.others.map((o) => <p key={o.url}>Other link: {o.name} — {o.url}</p>)}
        {speeches.map((s, i) => (
          <label key={i}>{s.url}
            <input value={s.name} onChange={(e) => setSpeeches(speeches.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} />
          </label>
        ))}
        {speeches.length > 0 && <button type="button" className="primary" disabled={busy} onClick={add}>Add {speeches.length} speeches</button>}
        {message && <p role="status">{message}</p>}
      </div>
    </details>
  );
}
