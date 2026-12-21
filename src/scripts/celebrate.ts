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
    like: [{ rotate: '0deg', scale: '1' }, { rotate: '200deg', scale: '1.7' }, { rotate: '360deg', scale: '1' }], // spin
    dua: [{ rotate: '0deg' }, { rotate: '-35deg', scale: '1.5' }, { rotate: '20deg', scale: '1.4' }, { rotate: '0deg', scale: '1' }], // sway
  };
  icon.animate(pop[kind], { duration: 650, easing: 'ease-out' });

  const count = kind === 'like' ? 10 : 9;
  for (let i = 0; i < count; i++) {
    const piece = icon.cloneNode(true) as SVGElement;
    piece.classList.add('burst', 'filled');
    const size = random(10, 24);
    piece.setAttribute('width', String(size));
    piece.setAttribute('height', String(size));
    piece.style.cssText = `left:${x - size / 2}px;top:${y - size / 2}px`;

    let frames: Keyframe[];
    if (kind === 'like') {
      // stars fly out in a circle
      const angle = (i / count) * Math.PI * 2;
      const reach = random(45, 80);
      frames = [
        { transform: 'translate(0,0) rotate(0) scale(.3)', opacity: 1 },
        { transform: `translate(${Math.cos(angle) * reach}px,${Math.sin(angle) * reach}px) rotate(220deg) scale(1)`, opacity: 1, offset: 0.65 },
        { transform: `translate(${Math.cos(angle) * reach * 1.2}px,${Math.sin(angle) * reach * 1.2 + 18}px) rotate(300deg) scale(.2)`, opacity: 0 },
      ];
    } else {
      // hearts and crescents float upwards, swaying
      const drift = random(-55, 55);
      const rise = random(90, kind === 'dua' ? 200 : 160);
      frames = [
        { transform: 'translate(0,0) scale(.3)', opacity: 0 },
        { transform: `translate(${drift * 0.7}px,${-rise * 0.4}px) scale(1.1) rotate(${random(-25, 25)}deg)`, opacity: 1, offset: 0.3 },
        { transform: `translate(${kind === 'dua' ? drift * 0.2 : drift}px,${-rise}px) scale(.8)`, opacity: 0 },
      ];
    }
    spawn(piece, frames, { duration: random(700, kind === 'dua' ? 1400 : 1100), delay: kind === 'dua' ? i * 45 : random(0, 90), easing: 'cubic-bezier(.2,.7,.4,1)' });
  }
}
