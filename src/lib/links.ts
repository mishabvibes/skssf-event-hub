/** Returns the URL only if it is plain http(s), so stored text can never become a javascript: link. */
export function safeUrl(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    const u = new URL(value.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
  } catch {
    return null;
  }
}

export function youtubeId(value: string | null | undefined): string | null {
  const href = safeUrl(value);
  if (!href) return null;
  const u = new URL(href);
  const host = u.hostname.replace(/^(www\.|m\.)/, '');
  let id: string | null | undefined;
  if (host === 'youtu.be') id = u.pathname.split('/')[1];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = u.pathname === '/watch' ? u.searchParams.get('v') : u.pathname.match(/^\/(?:live|shorts|embed)\/([^/]+)/)?.[1];
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

export const youtubeThumb = (id: string) => `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;

export type Embed =
  | { kind: 'youtube'; id: string }
  | { kind: 'iframe'; src: string; portrait: boolean }
  | { kind: 'file'; src: string }
  | { kind: 'link'; href: string; host: string };

export function embedFor(value: string | null | undefined): Embed | null {
  const href = safeUrl(value);
  if (!href) return null;
  const id = youtubeId(href);
  if (id) return { kind: 'youtube', id };
  const u = new URL(href);
  const host = u.hostname.replace(/^(www\.|m\.)/, '');
  if (/\.(mp4|webm)$/i.test(u.pathname)) return { kind: 'file', src: href };
  const insta = host === 'instagram.com' && u.pathname.match(/^\/(p|reel|tv)\/([\w-]+)/);
  if (insta) return { kind: 'iframe', src: `https://www.instagram.com/${insta[1]}/${insta[2]}/embed`, portrait: true };
  const fbVideo = host === 'fb.watch' || (host === 'facebook.com' && /\/(videos|reel|watch|share\/[vr])/.test(u.pathname));
  if (fbVideo) {
    return { kind: 'iframe', src: `https://www.facebook.com/plugins/video.php?show_text=false&href=${encodeURIComponent(href)}`, portrait: u.pathname.includes('reel') };
  }
  return { kind: 'link', href, host };
}
