import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Session } from '@supabase/supabase-js';
import { CalendarDays, ExternalLink, LayoutDashboard, LogOut, Plus } from 'lucide-react';
import ThemeToggle from '../components/ThemeToggle';
import { captchaToken } from '../lib/captcha';
import type { EventRow, Post } from '../lib/types';
import type { Usage } from '../lib/usage';
import { check, db } from './api';
import Dashboard, { type Stats } from './Dashboard';
import Events from './Events';
import EventForm from './EventForm';
import EventView from './EventView';
import { Sheet } from './ui';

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
      if (error) setError('Wrong email or password.');
    } catch (err) {
      setError((err as Error).message);
    }
    setBusy(false);
  }
  return (
    <div className="login">
      <ThemeToggle />
      <div className="login-art">
        <img src="/icon.svg" alt="" width="56" height="56" />
        <h1>Manage every event<br />from one place.</h1>
        <p>Posters, photos, videos and speeches for SKSSF events.</p>
      </div>
      <form className="form" onSubmit={submit}>
        <h2>Welcome back</h2>
        <label>Email<input name="email" type="email" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}

const readRoute = () => location.hash.slice(1);
export const go = (route: string) => { location.hash = route; };

function Panel() {
  const [route, setRoute] = useState(readRoute);
  const [events, setEvents] = useState<EventRow[] | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [creating, setCreating] = useState(false);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      const [e, p, s, u] = await Promise.all([
        db.from('events').select('*').order('starts_at', { ascending: false }),
        db.from('posts').select('*').order('pinned', { ascending: false }).order('position').order('created_at'),
        db.rpc('admin_stats'),
        db.rpc('usage'),
      ]);
      setEvents(check(e) as EventRow[]);
      setPosts(check(p) as Post[]);
      setStats(check(s) as Stats);
      setUsage(u.data as Usage | null); // the card says so if this failed; the rest still works
      setError('');
    } catch (err) {
      setError((err as Error).message);
      setEvents((current) => current ?? []);
    }
  }, []);

  useEffect(() => {
    const changed = () => { setRoute(readRoute()); setAdding(false); window.scrollTo(0, 0); };
    addEventListener('hashchange', changed);
    reload();
    return () => removeEventListener('hashchange', changed);
  }, [reload]);

  const event = route.startsWith('event/') ? events?.find((e) => e.id === route.slice(6)) : undefined;
  const page = route === 'events' || route.startsWith('event/') ? 'events' : 'home';
  const nav = [
    { id: 'home', hash: '', label: 'Dashboard', Icon: LayoutDashboard },
    { id: 'events', hash: 'events', label: 'Events', Icon: CalendarDays },
  ];
  const links = nav.map(({ id, hash, label, Icon }) => (
    <button type="button" key={id} aria-current={page === id ? 'page' : undefined} onClick={() => go(hash)}>
      <Icon size={19} /><span>{label}</span>
    </button>
  ));

  return (
    <div className="panel">
      <header className="topbar">
        <div className="brand">
          <img src="/icon.svg" alt="" width="44" height="44" />
          <div><strong>Event Hub</strong><span>SKSSF Admin</span></div>
        </div>
        <nav className="pills" aria-label="Main">{links}</nav>
        <div className="tools">
          <ThemeToggle />
          <a className="round" href="/" target="_blank" rel="noreferrer" aria-label="Open the public site"><ExternalLink size={18} /></a>
          <button type="button" className="round" aria-label="Sign out" onClick={() => db.auth.signOut()}><LogOut size={18} /></button>
        </div>
      </header>

      <main>
        {error && <p className="error" role="alert">{error}</p>}
        {!events ? <p className="empty">Loading…</p>
          : event ? <EventView key={event.id} event={event} posts={posts.filter((p) => p.event_id === event.id)} stats={stats} reload={reload} adding={adding} setAdding={setAdding} />
          : page === 'events' ? <Events events={events} posts={posts} onNew={() => setCreating(true)} />
          : <Dashboard events={events} posts={posts} stats={stats} usage={usage} onNew={() => setCreating(true)} />}
      </main>

      <nav className="dock" aria-label="Main">
        {links}
        <button type="button" className="fab" aria-label={event ? 'Add post' : 'New event'} onClick={() => (event ? setAdding(true) : setCreating(true))}><Plus size={22} /></button>
      </nav>

      {creating && (
        <Sheet title="New event" onClose={() => setCreating(false)}>
          <EventForm event={null} onSaved={async (id) => { await reload(); setCreating(false); go(`event/${id}`); }} />
        </Sheet>
      )}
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

  if (session === undefined) return <p className="empty">Loading…</p>;
  if (!session) return <Login />;
  if (isAdmin === null) return <p className="empty">Loading…</p>;
  if (!isAdmin) {
    return (
      <div className="empty">
        <p className="error">This account does not have admin access.</p>
        <button type="button" onClick={() => db.auth.signOut()}>Sign out</button>
      </div>
    );
  }
  return <Panel />;
}
