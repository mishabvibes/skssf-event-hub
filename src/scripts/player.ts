// The video controls, and the rule that only one video plays at a time and only while it is on screen.
import { clock } from '../lib/format';

const FRAMES = 'lite-youtube, iframe.frame';
const touch = matchMedia('(hover: none)');
let usedFrame: HTMLIFrameElement | null = null;

const isYouTube = (frame: HTMLIFrameElement) => /^https:\/\/www\.youtube(-nocookie)?\.com\//.test(frame.src);

function pauseFrame(el: Element) {
  const frame = el instanceof HTMLIFrameElement ? el : el.querySelector('iframe');
  if (!frame) return;
  if (isYouTube(frame)) {
    frame.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: 'pauseVideo', args: [] }), '*');
  } else if (frame === usedFrame) {
    // Facebook and Instagram cannot be paused from here, so reload the one the visitor touched.
    usedFrame = null;
    frame.src = frame.src;
  }
}

function pauseOthers(keep: Element) {
  document.querySelectorAll('video').forEach((v) => v !== keep && v.pause());
  document.querySelectorAll(FRAMES).forEach((f) => f !== keep && !f.contains(keep) && pauseFrame(f));
}

const onScreen = new IntersectionObserver((entries) => {
  for (const { target, intersectionRatio } of entries) {
    if (intersectionRatio >= 0.25) continue;
    if (!(target instanceof HTMLVideoElement)) pauseFrame(target);
    else if (document.pictureInPictureElement !== target) target.pause();
  }
}, { threshold: [0, 0.25] });

/** Stops this player when it is scrolled away or its tab is hidden. */
export const watch = (el: Element) => onScreen.observe(el);

// A tap inside another site's player is not visible to this page, but the focus moving into it is.
addEventListener('blur', () => setTimeout(() => {
  const frame = document.activeElement;
  if (!(frame instanceof HTMLIFrameElement)) return;
  usedFrame = frame;
  pauseOthers(frame);
}));
document.querySelectorAll('lite-youtube').forEach((el) => el.addEventListener('click', () => pauseOthers(el)));

function setup(player: HTMLElement) {
  const video = player.querySelector('video')!;
  const ui = player.querySelector<HTMLElement>('.player-ui')!;
  const seek = player.querySelector<HTMLInputElement>('input')!;
  const time = player.querySelector('.player-time')!;
  const error = player.querySelector('.player-error')!;
  const buttons = (act: string) => player.querySelectorAll<HTMLButtonElement>(`[data-act="${act}"]`);
  const label = (act: string, text: string) => buttons(act).forEach((b) => b.setAttribute('aria-label', text));
  let hideTimer = 0;

  // Show the controls, then fade them out while the video is playing.
  const wake = () => {
    player.classList.remove('idle');
    clearTimeout(hideTimer);
    hideTimer = window.setTimeout(() => {
      if (!video.paused && !ui.querySelector(':focus-visible')) player.classList.add('idle');
    }, 2500);
  };
  const toggle = () => {
    if (!video.paused) return video.pause();
    if (video.error) video.load();
    error.textContent = '';
    player.classList.remove('failed');
    video.play().catch(() => {}); // a real failure arrives as an error event
  };
  const showTime = () => {
    const { currentTime, duration } = video;
    if (!Number.isFinite(duration)) return;
    seek.value = String(currentTime);
    seek.style.setProperty('--done', `${(currentTime / duration) * 100}%`);
    seek.setAttribute('aria-valuetext', `${clock(currentTime)} of ${clock(duration)}`);
    time.textContent = `${clock(currentTime)} / ${clock(duration)}`;
  };
  const fullScreen = () => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (player.requestFullscreen) return void player.requestFullscreen().catch(() => {});
    // iPhones only allow their own player to fill the screen.
    (video as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
  };

  video.controls = false;
  ui.hidden = false;
  buttons('play').forEach((b) => b.addEventListener('click', toggle));
  buttons('mute').forEach((b) => b.addEventListener('click', () => { video.muted = !video.muted; }));
  buttons('full').forEach((b) => b.addEventListener('click', fullScreen));
  video.addEventListener('click', () => {
    if (!touch.matches || video.paused) toggle();
    else if (player.classList.contains('idle')) wake();
    else player.classList.add('idle');
  });
  player.addEventListener('pointermove', (e) => e.pointerType === 'mouse' && wake());
  ui.addEventListener('click', wake);
  ui.addEventListener('focusin', wake);

  seek.addEventListener('input', () => { video.currentTime = Number(seek.value); showTime(); wake(); });
  seek.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -5, ArrowRight: 5 }[e.key];
    if (!step) return;
    e.preventDefault();
    video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + step));
  });

  video.addEventListener('loadedmetadata', () => { seek.max = String(video.duration); seek.disabled = false; showTime(); });
  video.addEventListener('timeupdate', showTime);
  video.addEventListener('play', () => { player.classList.add('playing'); label('play', 'Pause'); pauseOthers(video); wake(); });
  video.addEventListener('pause', () => { player.classList.remove('playing', 'waiting'); label('play', 'Play'); wake(); });
  video.addEventListener('waiting', () => player.classList.add('waiting'));
  for (const type of ['playing', 'canplay']) video.addEventListener(type, () => player.classList.remove('waiting'));
  video.addEventListener('volumechange', () => { player.classList.toggle('muted', video.muted); label('mute', video.muted ? 'Unmute' : 'Mute'); });
  video.addEventListener('error', () => {
    player.classList.remove('playing', 'waiting');
    player.classList.add('failed');
    label('play', 'Play');
    error.textContent = 'This video could not be played. Check your connection and try again.';
  });
  player.addEventListener('fullscreenchange', () => {
    const on = document.fullscreenElement === player;
    player.classList.toggle('full', on);
    label('full', on ? 'Exit full screen' : 'Full screen');
  });
  watch(video);
}

document.querySelectorAll<HTMLElement>('.player').forEach(setup);
document.querySelectorAll(FRAMES).forEach(watch);
