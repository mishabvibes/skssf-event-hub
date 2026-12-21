import type { ReactionKind } from '../lib/types';

// Eight-pointed star: two squares overlaid, a familiar motif in Islamic art.
const STAR = Array.from({ length: 16 }, (_, i) => {
  const radius = i % 2 ? 8.1 : 10.8;
  const angle = (i * Math.PI) / 8;
  return `${(12 + radius * Math.sin(angle)).toFixed(2)},${(12 - radius * Math.cos(angle)).toFixed(2)}`;
}).join(' ');

/** Outline until chosen, then filled (styled by .ri rules in global.css). */
export default function ReactionIcon({ kind, size = 24 }: { kind: ReactionKind; size?: number }) {
  return (
    <svg className={`ri ri-${kind}`} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      {kind === 'heart' && (
        <>
          <path className="shape" d="M12 20.5S3 15.2 3 8.8A4.9 4.9 0 0 1 12 6a4.9 4.9 0 0 1 9 2.8c0 6.4-9 11.7-9 11.7z" />
          <path className="shine" d="M6.3 9.2a2.6 2.6 0 0 1 2.4-2.6" />
        </>
      )}
      {kind === 'like' && (
        <>
          <polygon className="shape" points={STAR} />
          <circle className="shine" cx="12" cy="12" r="3.2" />
        </>
      )}
      {kind === 'dua' && (
        <>
          <path className="shape" d="M11.5 3.2a9 9 0 1 0 9.3 12.6A7.4 7.4 0 0 1 11.5 3.2z" />
          <path className="shape spark" d="m17.5 3.5 1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1z" />
        </>
      )}
    </svg>
  );
}
