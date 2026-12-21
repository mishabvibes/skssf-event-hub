import { youtubeId } from './links.ts';
import type { Speech } from './types.ts';

export interface Parsed {
  speeches: Speech[];
  fullVideo: string | null;
  live: string | null;
  others: Speech[];
}

const clean = (line: string) =>
  line
    .replace(/[\p{Extended_Pictographic}\uFE0F*`_~©®]/gu, '')
    .replace(/^[\s\u200D:–-]+|[\s:–-]+$/g, '')
    .replace(/\s+/g, ' ');

const canonical = (url: string) => {
  const id = youtubeId(url);
  return id ? `https://youtu.be/${id}` : url;
};

/** Reads a forwarded WhatsApp message: each link takes the nearest line of text above it as its name. */
export function parseWhatsApp(text: string): Parsed {
  const links: { name: string; url: string; mic: boolean }[] = [];
  let label = '';
  for (const raw of text.split(/\r?\n/)) {
    const urls = raw.match(/https?:\/\/\S+/g) ?? [];
    const rest = raw.replace(/https?:\/\/\S+/g, '');
    if (clean(rest)) label = rest;
    for (const url of urls) {
      links.push({ name: clean(label), url: canonical(url), mic: /🎤|🎙/u.test(label) });
      label = '';
    }
  }

  const result: Parsed = { speeches: [], fullVideo: null, live: null, others: [] };
  const hasMic = links.some((l) => l.mic);
  for (const { name, url, mic } of links) {
    if (!mic && !result.fullVideo && /full video/i.test(name)) result.fullVideo = url;
    else if (!mic && !result.live && /\blive\b/i.test(name)) result.live = url;
    else if (mic || (!hasMic && youtubeId(url))) result.speeches.push({ name, url });
    else result.others.push({ name, url });
  }
  return result;
}
