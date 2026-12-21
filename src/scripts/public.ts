import 'lite-youtube-embed';
import 'lite-youtube-embed/src/lite-yt-embed.css';
import PhotoSwipeLightbox from 'photoswipe/lightbox';
import 'photoswipe/style.css';
import type { SupabaseClient } from '@supabase/supabase-js';
import { captchaToken } from '../lib/captcha';
import { celebrate } from './celebrate';
import { watch } from './player';

// Zoom and swipe for photos
const lightbox = new PhotoSwipeLightbox({ gallery: '.gallery', children: 'a', pswpModule: () => import('photoswipe') });
lightbox.init();

// Short message at the bottom of the screen
function toast(message: string) {
  const el = document.createElement('p');
  el.className = 'toast';
  el.setAttribute('role', 'status');
  el.textContent = message;
  document.body.append(el);
  setTimeout(() => el.remove(), 3000);
}

// Tabs
const tabButtons = document.querySelectorAll<HTMLButtonElement>('[data-tab]');
function showTab(id: string) {
  if (![...tabButtons].some((b) => b.dataset.tab === id)) id = 'feed';
  tabButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.tab === id)));
  document.querySelectorAll<HTMLElement>('[data-tabs]').forEach((card) => {
    card.hidden = !card.dataset.tabs!.split(' ').includes(id);
  });
}
tabButtons.forEach((b) =>
  b.addEventListener('click', () => {
    history.replaceState(null, '', `#${b.dataset.tab}`);
    showTab(b.dataset.tab!);
    // Bring the new section to the top, also from the event header on phones, where it is below the screen.
    // On wide screens the feed already sits at the top beside the header, so nothing moves.
    const feed = document.querySelector('.feed')!;
    const { top } = feed.getBoundingClientRect();
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (top < 0 || top > 100) feed.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
  }),
);
if (tabButtons.length) showTab(location.hash.slice(1));

// Speech list: play in place
document.querySelectorAll<HTMLAnchorElement>('a[data-video]').forEach((link) =>
  link.addEventListener('click', (event) => {
    event.preventDefault();
    const frame = document.createElement('iframe');
    frame.className = 'frame';
    frame.src = `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1&playsinline=1&enablejsapi=1`;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture';
    frame.allowFullscreen = true;
    frame.title = link.textContent?.trim() ?? 'video';
    link.closest('.speeches')!.querySelectorAll('iframe').forEach((f) => f.remove());
    link.after(frame);
    watch(frame);
  }),
);

// Share
document.querySelectorAll<HTMLButtonElement>('button.share').forEach((button) =>
  button.addEventListener('click', async () => {
    const url = new URL(button.dataset.url!, location.origin).href;
    const title = button.dataset.title || document.title;
    if (navigator.share) {
      await navigator.share({ title, url }).catch(() => {});
    } else {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${title}\n${url}`)}`, '_blank', 'noopener');
    }
  }),
);

// Countdown
const countdown = document.querySelector<HTMLElement>('.countdown');
if (countdown) {
  const start = new Date(countdown.dataset.start!).getTime();
  const tick = () => {
    const left = Math.max(0, Math.floor((start - Date.now()) / 1000));
    const d = Math.floor(left / 86400), h = Math.floor(left / 3600) % 24, m = Math.floor(left / 60) % 60, s = left % 60;
    countdown.textContent = left ? `Starts in ${d}d ${h}h ${m}m ${s}s` : 'The event has started';
  };
  tick();
  setInterval(tick, 1000);
}

// Reactions. Supabase is loaded only when needed, so the first view stays light.
let clientPromise: Promise<SupabaseClient> | undefined;
const client = () =>
  (clientPromise ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(import.meta.env.PUBLIC_SUPABASE_URL, import.meta.env.PUBLIC_SUPABASE_KEY, {
      auth: { storageKey: 'hub-visitor' },
    }),
  ));

const card = (postId: string) => document.querySelector(`article[data-post="${postId}"]`);
const press = (button: HTMLButtonElement, on: boolean) => {
  if ((button.getAttribute('aria-pressed') === 'true') === on) return;
  button.setAttribute('aria-pressed', String(on));
  const count = button.querySelector('b')!;
  count.textContent = String(Math.max(0, Number(count.textContent) + (on ? 1 : -1)) || '');
};
const mark = (button: HTMLButtonElement, on: boolean) => button.setAttribute('aria-pressed', String(on));

async function restore() {
  if (!localStorage.getItem('hub-visitor')) return;
  const ids = [...document.querySelectorAll<HTMLElement>('article[data-post]')].map((a) => a.dataset.post!);
  if (!ids.length) return;
  const { data } = await (await client()).from('reactions').select('post_id, kind').in('post_id', ids);
  // The server count includes these (a cached page can be up to 30 seconds behind), so only highlight them.
  for (const row of data ?? []) {
    const button = card(row.post_id)?.querySelector<HTMLButtonElement>(`[data-kind="${row.kind}"]`);
    if (!button) continue;
    mark(button, true);
    button.querySelector('b')!.textContent ||= '1';
  }
}
const restored = restore();

let signingIn: Promise<void> | undefined;
async function ensureVisitor(db: SupabaseClient) {
  if ((await db.auth.getSession()).data.session) return;
  signingIn ??= (async () => {
    const { error } = await db.auth.signInAnonymously({ options: { captchaToken: await captchaToken() } });
    if (error) throw error;
  })().finally(() => (signingIn = undefined));
  await signingIn;
}

document.querySelectorAll<HTMLButtonElement>('button.react').forEach((button) =>
  button.addEventListener('click', async () => {
    const article = button.closest<HTMLElement>('article')!;
    if (article.dataset.busy) return;
    article.dataset.busy = '1';
    const postId = article.dataset.post!;
    const all = [...article.querySelectorAll<HTMLButtonElement>('button.react')];
    let before = all.map((b) => [b.getAttribute('aria-pressed') === 'true', b.querySelector('b')!.textContent] as const);
    try {
      await restored;
      before = all.map((b) => [b.getAttribute('aria-pressed') === 'true', b.querySelector('b')!.textContent] as const);
      const removing = button.getAttribute('aria-pressed') === 'true';
      all.forEach((b) => press(b, b === button && !removing));
      if (!removing) celebrate(button);
      const db = await client();
      await ensureVisitor(db);
      const { error } = removing
        ? await db.from('reactions').delete().eq('post_id', postId)
        : await db.from('reactions').upsert({ post_id: postId, kind: button.dataset.kind }, { onConflict: 'post_id,user_id' });
      if (error) throw error;
    } catch {
      all.forEach((b, i) => {
        mark(b, before[i][0]);
        b.querySelector('b')!.textContent = before[i][1];
      });
      toast('Your reaction was not saved. Please try again in a moment.');
    } finally {
      delete article.dataset.busy;
    }
  }),
);
