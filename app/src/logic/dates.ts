/** Calendar days as 'YYYY-MM-DD' strings, so time zones never shift a due date. */
export type Day = string;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n: number) => String(n).padStart(2, '0');
const utc = (d: Day) => Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10));
const fromUtc = (ms: number): Day => new Date(ms).toISOString().slice(0, 10);

export const dayOf = (d: Date): Day => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const addDays = (d: Day, n: number): Day => fromUtc(utc(d) + n * 86_400_000);
/** Days from a to b; negative when b is earlier. */
export const daysBetween = (a: Day, b: Day): number => Math.round((utc(b) - utc(a)) / 86_400_000);

/** Same day n months later, clamped to the end of a shorter month. */
export function addMonths(d: Day, n: number): Day {
  const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1 + n;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return fromUtc(Date.UTC(y, m, Math.min(+d.slice(8, 10), last)));
}

export const formatDay = (d: Day, withYear = true): string =>
  `${+d.slice(8, 10)} ${MONTHS[+d.slice(5, 7) - 1]}${withYear ? ` ${d.slice(0, 4)}` : ''}`;

/** Reads '14 Nov 2026'. Returns null for anything that is not a real date. */
export function parseDay(text: string): Day | null {
  const m = /^(\d{1,2}) ([A-Za-z]{3})[a-z]* (\d{4})$/.exec(text.trim());
  if (!m) return null;
  const month = MONTHS.findIndex((x) => x.toLowerCase() === m[2].toLowerCase());
  if (month < 0) return null;
  const day = `${m[3]}-${pad(month + 1)}-${pad(+m[1])}`;
  return fromUtc(utc(day)) === day ? day : null;
}
