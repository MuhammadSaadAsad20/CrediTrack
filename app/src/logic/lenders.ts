import list from '../data/secp-list.json';

export type Listed = { app: string; company: string; category: string };
export type LenderResult =
  | { status: 'licensed'; lender: Listed; demo: boolean }
  /** `similar` is a listed app with a near-identical name: fake apps copy real ones. */
  | { status: 'not-listed'; similar: Listed | null; permissions: string[] | null; demo: boolean };

export const LIST_DATE = list.updated;
export const LIST_SOURCE = list.source;
export const SECP_LENDERS: Listed[] = list.lenders;

/** Invented lenders for the demo story. Never add a real company here. */
export const DEMO_LICENSED: Listed[] = [
  { app: 'Rozi Credit', company: 'Fictional lender for the demo', category: 'Nano loans' },
  { app: 'Qistly', company: 'Fictional lender for the demo', category: 'Buy now, pay later' },
];
export const DEMO_UNLICENSED = { app: 'Qarzilla', permissions: ['Your contacts', 'Your photos', 'Your SMS'] };

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const same = (l: Listed, q: string) => norm(l.app) === q || norm(l.company) === q;

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** Lender Check against SECP's published list. */
export function checkLender(name: string): LenderResult {
  const q = norm(name);
  const real = SECP_LENDERS.find((l) => same(l, q));
  if (real) return { status: 'licensed', lender: real, demo: false };
  const demo = DEMO_LICENSED.find((l) => same(l, q));
  if (demo) return { status: 'licensed', lender: demo, demo: true };
  if (q === norm(DEMO_UNLICENSED.app)) return { status: 'not-listed', similar: null, permissions: DEMO_UNLICENSED.permissions, demo: true };
  const similar = q.length < 5 ? null : SECP_LENDERS.find((l) => distance(norm(l.app), q) <= 2) ?? null;
  return { status: 'not-listed', similar, permissions: null, demo: false };
}

/** Names to offer while typing. */
export function suggestLenders(text: string, max = 4): Listed[] {
  const q = norm(text);
  if (q.length < 2) return [];
  return [...DEMO_LICENSED, ...SECP_LENDERS].filter((l) => norm(l.app).includes(q) && norm(l.app) !== q).slice(0, max);
}
