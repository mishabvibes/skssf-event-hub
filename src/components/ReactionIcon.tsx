import type { ReactionKind } from '../lib/types';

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
          <rect className="shape" x="2.5" y="10.5" width="4" height="11" rx="1.4" />
          <path className="shape" d="M9.5 10.8 12.6 3c1.7 0 3 1.5 2.6 3.3L14.4 10h5a2 2 0 0 1 1.95 2.5l-1.9 7.5a2 2 0 0 1-1.95 1.5h-8z" />
        </>
      )}
      {kind === 'dua' && (
        <>
          <path className="shape" d="M12.5 2.5c.6 3.6 6.5 6.4 6.5 12.3a7 7 0 0 1-14 0c0-2.6 1.2-4.4 2.6-5.700.1 1.6.8 2.7 2 3.2-.4-3.8 1-7.4 2.9-9.8z" />
          <path className="shine" d="M12 19.3a2.7 2.7 0 0 1-2.7-2.7c0-1.7 1.7-2.6 2.7-4 1 1.4 2.7 2.3 2.7 4a2.7 2.7 0 0 1-2.7 2.7z" />
        </>
      )}
    </svg>
  );
}
