const base = import.meta.env.VITE_API_URL ?? 'http://localhost:8080';
const KEY = 'creditrack-admin';

const ERRORS: Record<string, string> = {
  login: 'That email or password is not right.', session_ended: 'You were signed out. Sign in again.', too_many: 'Too many tries. Wait a minute, then try again.',
  short_password: 'Use a password of at least 12 characters.', lender_exists: 'This lender is already on the list.', bad_list: 'This list has a missing or repeated app name, or a wrong date. Nothing was changed.',
  bad_input: 'Something in the form is not right. Check it and try again.', not_found: 'It is no longer there. Reload the page.', offline: 'Could not reach the server. Is it running?',
};
export class Problem extends Error { constructor(public key: string) { super(ERRORS[key] ?? 'Something went wrong on the server. Try again.'); } }

/** Kept for this browser tab only. */
export const token = { get: () => sessionStorage.getItem(KEY), set: (t: string | null) => (t ? sessionStorage.setItem(KEY, t) : sessionStorage.removeItem(KEY)) };

export async function api<R = null>(method: string, path: string, body?: object): Promise<R> {
  let res: Response;
  try {
    res = await fetch(`${base}/admin${path}`, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token.get() ?? ''}` }, body: body && JSON.stringify(body) });
  } catch { throw new Problem('offline'); }
  const data = res.status === 204 || res.status === 201 ? null : await res.json().catch(() => null);
  if (!res.ok) throw new Problem(data?.error ?? 'server');
  return data as R;
}

export type Lender = { id: number; app: string; company: string; category: string; status: Status; permissions: Permission[]; demo: boolean; updated: string; checks: number };
export type Status = 'approved' | 'not_approved' | 'removed' | 'under_review';
export type Permission = 'contacts' | 'photos' | 'sms';
export type Lenders = { lenders: Lender[]; unknown: { name: string; checks: number }[]; checksWeek: number; updated: string };
export type Overview = { borrowers: number; new: number; demo: number; rated: number; highRisk: number; remindersToday: { sent: number; shown: number; noDevice: number; failed: number }; onTime: { month: string; due: number; onTime: number }[]; bands: Record<'Strong' | 'Good' | 'Fair' | 'Weak', number> };
export type Level = 'Low' | 'Moderate' | 'High';
export type Borrower = { id: number; phone: string; name: string; blocked: boolean; demo: boolean; lastSeen: string; loans: number; health: number | null; band: string | null; risk: number | null; level: Level | null; overdue: number | null; cycle: boolean | null };
export type Reminders = { days: { day: string; sent: number; shown: number; noDevice: number; failed: number }[]; last: { id: number; borrower: number; kind: 'due' | 'report' | 'health'; lender: string; due: string; day: string; status: string }[] };
export type Metrics = { auc: number; recall: number; precision: number; accuracy: number };
export type Model = { name: string; trained_on: string; train_rows: number; test_rows: number; miss_rate: number; metrics: Metrics; comparison: Record<string, Metrics>; calibration: { level: Level; borrowers: number; predicted: number; missed: number }[]; importance: Record<string, number> };
