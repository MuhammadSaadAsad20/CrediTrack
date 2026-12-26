import { daysBetween, Day } from './dates';
import { dues, findDebtCycle, left, LIMIT_ALL_APPS, Loan, markPaid, openLoans, overdue, rs } from './loans';

export type Band = 'Weak' | 'Fair' | 'Good' | 'Strong';
export type Factor = { key: string; title: string; detail: string; points: number };
export type Health = { score: number; band: Band; factors: Factor[] };

export const bandOf = (score: number): Band => (score < 40 ? 'Weak' : score < 60 ? 'Fair' : score < 80 ? 'Good' : 'Strong');

/**
 * Credit Health, CrediTrack's own 0-100 measure. Starts at 100 and takes off points for each
 * thing that is hurting the Borrower. The weights are our own judgement for the prototype,
 * not fitted to repayment data. Returns null when there are no Loans to judge.
 */
export function creditHealth(loans: Loan[], today: Day): Health | null {
  if (!loans.length) return null;
  const open = openLoans(loans);
  const factors: Factor[] = [];

  const late = overdue(loans, today);
  if (late.length) {
    const worst = -late[0].days;
    factors.push({ key: 'overdue', title: 'Late right now', detail: `${late[0].loan.lender} · ${worst} day${worst > 1 ? 's' : ''} late`, points: -(10 + Math.min(10, 0.3 * worst)) });
  }
  const cycle = findDebtCycle(loans);
  if (cycle) factors.push({ key: 'cycle', title: 'Borrowing to repay', detail: `${cycle.newer.lender}, just before ${cycle.older.lender} was due`, points: -12 });

  const lenders = new Set(open.map((l) => l.lender.toLowerCase())).size;
  if (lenders > 1) factors.push({ key: 'lenders', title: 'Lenders at once', detail: `${lenders} lenders`, points: -Math.min(16, 4 * (lenders - 1)) });

  const owed = open.filter((l) => l.kind === 'app').reduce((a, l) => a + left(l), 0);
  if (owed) factors.push({ key: 'owed', title: 'App loans owed', detail: `${rs(owed)} of the ${rs(LIMIT_ALL_APPS)} limit`, points: -10 * Math.min(1, owed / LIMIT_ALL_APPS) });

  const first = loans.reduce((a, l) => (l.taken < a ? l.taken : a), loans[0].taken);
  if (daysBetween(first, today) < 365) factors.push({ key: 'history', title: 'Short credit history', detail: 'Less than a year', points: -8 });

  const paid = loans.flatMap((l) => l.repayments).filter((r) => r.paidOn);
  if (paid.length) {
    const onTime = paid.filter((r) => r.paidOn! <= r.due).length;
    factors.push({ key: 'record', title: 'Payments on time', detail: `${onTime} of ${paid.length} paid on time`, points: onTime === paid.length ? 0 : -20 * (1 - onTime / paid.length) });
  }
  const score = Math.max(0, Math.round(100 + factors.reduce((a, f) => a + f.points, 0)));
  return { score, band: bandOf(score), factors: factors.sort((a, b) => a.points - b.points) };
}

/** The most urgent Repayment, and what Credit Health becomes if it is paid today. */
export function nextStep(loans: Loan[], today: Day) {
  const due = dues(loans, today)[0];
  if (!due) return null;
  return { due, after: creditHealth(markPaid(loans, due.loan.id, due.index, today), today)! };
}
