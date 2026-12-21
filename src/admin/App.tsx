import { useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { captchaToken } from '../lib/captcha';
import type { EventRow } from '../lib/types';
import { check, db } from './api';
import EventForm from './EventForm';
import Posts from './Posts';

function Login() {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setBusy(true);
    setError('');
    try {
      const { error } = await db.auth.signInWithPassword({
        email: String(form.get('email')),
        password: String(form.get('password')),
        options: { captchaToken: await captchaToken() },
      });
      if (error) setError('ഇമെയിൽ അല്ലെങ്കിൽ പാസ്‌വേഡ് തെറ്റാണ്');
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }
  return (
    <form className="admin" onSubmit={submit}>
      <h1>Admin ലോഗിൻ</h1>
      <label>ഇമെയിൽ<input name="email" type="email" autoComplete="username" required /></label>
      <label>പാസ്‌വേഡ്<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>ലോഗിൻ</button>
    </form>
  );
}

function Dashboard() {
  const [events, setEvents] = useState<EventRow[]>([]);
  const [open, setOpen] = useState<EventRow | 'new' | null>(null);
  const [error, setError] = useState('');

  async function load(selectId?: string) {
    try {
      const rows = check(await db.from('events').select('*').order('starts_at', { ascending: false })) as EventRow[];
      setEvents(rows);
      if (selectId) setOpen(rows.find((r) => r.id === selectId) ?? null);
    } catch (err) {
      setError((err as Error).message);
    }
  }
  useEffect(() => { load(); }, []);

  if (open) {
    const event = open === 'new' ? null : open;
    return (
      <div className="admin">
        <button type="button" onClick={() => { setOpen(null); load(); }}>‹ എല്ലാ പരിപാടികളും</button>
        <EventForm key={event?.id ?? 'new'} event={event} onSaved={(id) => load(id)} onDeleted={() => { setOpen(null); load(); }} />
        {event && <Posts event={event} />}
      </div>
    );
  }
  return (
    <div className="admin">
      <h1>പരിപാടികൾ</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <button type="button" className="primary" onClick={() => setOpen('new')}>+ പുതിയ പരിപാടി</button>
      {events.map((e) => (
        <button type="button" key={e.id} onClick={() => setOpen(e)}>
          {e.title} {!e.published && <span className="badge">draft</span>}
        </button>
      ))}
      <button type="button" onClick={() => db.auth.signOut()}>ലോഗ് ഔട്ട്</button>
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    const { data } = db.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, []);

  const userId = session?.user.id;
  useEffect(() => {
    setIsAdmin(null);
    if (userId) db.rpc('is_admin').then(({ data }) => setIsAdmin(data === true));
  }, [userId]);

  if (session === undefined) return <p className="empty">…</p>;
  if (!session) return <Login />;
  if (isAdmin === null) return <p className="empty">…</p>;
  if (!isAdmin) {
    return (
      <div className="admin">
        <p className="error">ഈ അക്കൗണ്ടിന് admin അനുമതി ഇല്ല.</p>
        <button type="button" onClick={() => db.auth.signOut()}>ലോഗ് ഔട്ട്</button>
      </div>
    );
  }
  return <Dashboard />;
}
