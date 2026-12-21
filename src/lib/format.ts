const IST = 'Asia/Kolkata';

export const formatDate = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: IST, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));

export const formatTime = (iso: string) =>
  new Intl.DateTimeFormat('en-IN', { timeZone: IST, hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(iso)).toUpperCase();

/** ISO time -> value for <input type="datetime-local">, always shown in India time. */
export const toIstInput = (iso: string) => new Date(new Date(iso).getTime() + 5.5 * 3600_000).toISOString().slice(0, 16);
export const fromIstInput = (value: string) => new Date(`${value}:00+05:30`).toISOString();

/** 75 seconds becomes 1:15, and long videos become 1:02:05. */
export function clock(seconds: number) {
  const s = Math.floor(seconds), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return `${h ? `${h}:${String(m).padStart(2, '0')}` : m}:${String(s % 60).padStart(2, '0')}`;
}
