import type { ReactionKind } from '../lib/types';

const random = (min: number, max: number) => min + Math.random() * (max - min);

/** A short animation from the tapped button. Each reaction moves in its own way. */
export function celebrate(button: HTMLElement) {
  navigator.vibrate?.(15);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const kind = button.dataset.kind as ReactionKind;
  const icon = button.querySelector('svg')!;
  const box = icon.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;

  const spawn = (node: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => {
    node.setAttribute('aria-hidden', 'true');
    document.body.append(node);
    node.animate(frames, { fill: 'both', ...options }).finished.finally(() => node.remove());
  };

  const ring = document.createElement('i');
  ring.className = `burst-ring ri-${kind}`;
  ring.style.cssText = `left:${x}px;top:${y}px`;
  spawn(ring, [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 0.9 }, { transform: 'translate(-50%,-50%) scale(2.6)', opacity: 0 }], { duration: 550, easing: 'ease-out' });

  const pop: Record<ReactionKind, Keyframe[]> = {
    heart: [{ scale: '1' }, { scale: '1.6' }, { scale: '.85' }, { scale: '1.3' }, { scale: '1' }], // heartbeat
    like: [{ rotate: '0deg', scale: '1', translate: '0 0' }, { rotate: '18deg', scale: '.85', translate: '0 3px' }, { rotate: '-28deg', scale: '1.6', translate: '0 -10px' }, { rotate: '0deg', scale: '1', translate: '0 0' }], // thumbs up!
    dua: [{ scale: '1 1' }, { scale: '1.25 1.7' }, { scale: '1.55 1.25' }, { scale: '1.2 1.6' }, { scale: '1 1' }], // flare
  };
  icon.animate(pop[kind], { duration: 650, easing: 'ease-out' });

  const count = kind === 'dua' ? 12 : 9;
  for (let i = 0; i < count; i++) {
    const piece = icon.cloneNode(true) as SVGElement;
    piece.classList.add('burst', 'filled');
    const size = random(10, 24);
    piece.setAttribute('width', String(size));
    piece.setAttribute('height', String(size));
    piece.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px`;

    let frames: Keyframe[];
    if (kind === 'like') {
      // thumbs pop up like a fountain, then drop
      const drift = random(-85, 85);
      const rise = random(70, 130);
      frames = [
        { transform: 'translate(0,0) scale(.3)', opacity: 1 },
        { transform: `translate(${drift * 0.6}px,${-rise}px) rotate(${drift / 3}deg) scale(1.1)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${drift}px,${-rise * 0.35}px) rotate(${drift}deg) scale(.6)`, opacity: 0 },
      ];
    } else if (kind === 'dua') {
      // small flames lick upwards and burn out
      const drift = random(-28, 28);
      const rise = random(60, 150);
      frames = [
        { transform: 'translate(0,0) scale(.9)', opacity: 1 },
        { transform: `translate(${drift}px,${-rise * 0.45}px) scale(1.15,1.35) rotate(${random(-14, 14)}deg)`, opacity: 0.95, offset: 0.4 },
        { transform: `translate(${-drift * 0.4}px,${-rise}px) scale(.15)`, opacity: 0 },
      ];
    } else {
      // hearts float upwards, swaying
      const drift = random(-55, 55);
      const rise = random(90, 160);
      frames = [
        { transform: 'translate(0,0) scale(.3)', opacity: 0 },
        { transform: `translate(${drift * 0.7}px,${-rise * 0.4}px) scale(1.1) rotate(${random(-25, 25)}deg)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${drift}px,${-rise}px) scale(.8)`, opacity: 0 },
      ];
    }
    spawn(piece, frames, { duration: random(700, 1100), delay: kind === 'dua' ? i * 35 : random(0, 90), easing: 'cubic-bezier(.2,.7,.4,1)' });
  }
}
