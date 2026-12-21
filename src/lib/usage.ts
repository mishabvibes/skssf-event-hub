// Free plan limits, shared by the admin dashboard and the daily Telegram check.
export interface Usage { db_bytes: number; storage_bytes: number }
export type Level = 'ok' | 'warn' | 'full';

const MB = 1024 ** 2;
export const LIMITS = { storage: 1024 * MB, database: 500 * MB };
export const WARN_AT = 70;
export const FULL_AT = 90;

export const size = (bytes: number) =>
  bytes >= 1024 * MB ? `${+(bytes / 1024 / MB).toFixed(2)} GB` : `${(bytes / MB).toFixed(bytes >= 100 * MB ? 0 : 1)} MB`;

const row = (name: string, used: number, limit: number) => {
  const percent = (used / limit) * 100;
  const level: Level = percent >= FULL_AT ? 'full' : percent >= WARN_AT ? 'warn' : 'ok';
  return { name, used, limit, percent, level };
};

export const usageRows = (u: Usage) => [
  row('Photos and videos', u.storage_bytes, LIMITS.storage),
  row('Database', u.db_bytes, LIMITS.database),
];

export function usageMessage(u: Usage) {
  const icon = { ok: '🟢', warn: '🟡', full: '🔴' };
  const rows = usageRows(u);
  const alert = rows.some((r) => r.level !== 'ok');
  const lines = rows.map((r) => `${icon[r.level]} ${r.name}: ${Math.round(r.percent)}% (${size(r.used)} of ${size(r.limit)})`);
  return { alert, text: [alert ? '⚠️ Event Hub: free plan is filling up' : 'Event Hub: free plan usage', '', ...lines].join('\n') };
}
