import { useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import { size, usageRows, type Usage } from '../lib/usage';
import { downloadBackup } from './backup';

const LEVELS = { ok: ['good', 'Fine'], warn: ['warn', 'Filling up'], full: ['full', 'Almost full'] } as const;

export function UsageCard({ usage }: { usage: Usage | null }) {
  return (
    <section className="card span-2">
      <div className="card-head"><h2>Free plan usage</h2><span className="chip">Supabase</span></div>
      {usage ? usageRows(usage).map((r) => (
        <div className="mix" key={r.name}>
          <span>{r.name} <span className={`chip ${LEVELS[r.level][0]}`}>{LEVELS[r.level][1]}</span></span>
          <b>{size(r.used)} of {size(r.limit)}</b>
          <div className="meter" role="meter" aria-label={r.name} aria-valuenow={Math.round(r.percent)} aria-valuemin={0} aria-valuemax={100}>
            <i className={r.level} style={{ width: `${Math.min(100, Math.max(r.percent, 1))}%` }} />
          </div>
        </div>
      )) : <p>Usage could not be read.</p>}
      <p>Monthly bandwidth is not shown here. See it on the provider's own page:</p>
      <div className="row">
        <a className="button" href="https://supabase.com/dashboard/org/_/usage" target="_blank" rel="noreferrer"><ExternalLink size={16} /> Supabase</a>
        <a className="button" href="https://vercel.com/dashboard/usage" target="_blank" rel="noreferrer"><ExternalLink size={16} /> Vercel</a>
      </div>
    </section>
  );
}

export function BackupCard() {
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function run() {
    setBusy(true);
    setFailed(false);
    setStatus('Starting…');
    try {
      const missing = await downloadBackup((done, total) => setStatus(`File ${done + 1} of ${total}…`));
      setFailed(missing.length > 0);
      setStatus(missing.length ? `Saved, but ${missing.length} files could not be downloaded. Try again.` : 'Backup saved to your downloads.');
    } catch (err) {
      setFailed(true);
      setStatus((err as Error).message);
    }
    setBusy(false);
  }

  return (
    <section className="card">
      <h2>Backup</h2>
      <p>Saves every event, post, reaction and file as one zip. Do this after each event. Every full backup uses some of the monthly bandwidth.</p>
      <button type="button" className="primary" disabled={busy} onClick={run}><Download size={18} /> {busy ? 'Saving…' : 'Download backup'}</button>
      {status && <p className={failed ? 'error' : undefined} role="status">{status}</p>}
    </section>
  );
}
