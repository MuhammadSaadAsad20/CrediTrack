import { addDays, addMonths, daysBetween, Day } from './dates';

export type Repayment = { due: Day; amount: number; paidOn?: Day };
export type Loan = {
  id: string;
  lender: string;
  /** 'report' is a Bureau Loan read from the Credit Report; 'self' is a Self-added Loan. */
  source: 'report' | 'self';
  kind: 'app' | 'bnpl';
  borrowed: number;
  taken: Day;
  repayments: Repayment[];
};
export type Due = { loan: Loan; repayment: Repayment; index: number; days: number };

/** SECP limits on digital nano loans. */
export const LIMIT_PER_APP = 25_000;
export const LIMIT_ALL_APPS = 75_000;

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const rs = (n: number) => `Rs ${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

export const left = (l: Loan) => sum(l.repayments.filter((r) => !r.paidOn).map((r) => r.amount));
export const isOpen = (l: Loan) => l.repayments.some((r) => !r.paidOn);
export const openLoans = (ls: Loan[]) => ls.filter(isOpen);
export const sameLender = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Every unpaid Repayment, most urgent first. `days` is negative when overdue. */
export function dues(ls: Loan[], today: Day): Due[] {
  return ls
    .flatMap((loan) => loan.repayments.map((repayment, index) => ({ loan, repayment, index, days: daysBetween(today, repayment.due) })))
    .filter((d) => !d.repayment.paidOn)
    .sort((a, b) => a.days - b.days);
}
export const overdue = (ls: Loan[], today: Day) => dues(ls, today).filter((d) => d.days < 0);

export function markPaid(ls: Loan[], loanId: string, index: number, on: Day): Loan[] {
  return ls.map((l) => (l.id !== loanId ? l : { ...l, repayments: l.repayments.map((r, i) => (i === index ? { ...r, paidOn: on } : r)) }));
}

/** A new Loan taken up to this many days before another Loan's Repayment looks like borrowing to repay. */
const CYCLE_WINDOW = 5;
export type DebtCycle = { newer: Loan; older: Loan; repayment: Repayment; days: number };

/**
 * Debt Cycle: a still-open Loan, big enough to cover it, taken just before a Repayment on an
 * older Loan. This is a timing pattern, not proof, so the app words it as "looks like".
 */
export function findDebtCycle(ls: Loan[]): DebtCycle | null {
  for (const newer of openLoans(ls)) {
    for (const older of ls) {
      if (older.id === newer.id || older.taken >= newer.taken) continue;
      for (const repayment of older.repayments) {
        const days = daysBetween(newer.taken, repayment.due);
        if (days >= 0 && days <= CYCLE_WINDOW && newer.borrowed >= repayment.amount) return { newer, older, repayment, days };
      }
    }
  }
  return null;
}

export const makeSchedule = (firstDue: Day, count: number, each: number): Repayment[] =>
  Array.from({ length: count }, (_, i) => ({ due: addMonths(firstDue, i), amount: each }));

export type Reminder = { on: Day; label: string; sent: boolean };
/** Due Reminders for one unpaid Repayment: 3, 2 and 1 days before, on the day, then daily while late. */
export function reminders(r: Repayment, today: Day): Reminder[] {
  if (r.paidOn) return [];
  const list = [3, 2, 1, 0].map((n) => {
    const on = addDays(r.due, -n);
    return { on, label: n === 0 ? 'On the day' : `${n} day${n > 1 ? 's' : ''} before`, sent: on <= today };
  });
  if (r.due < today) list.push({ on: today, label: 'Late: every day until paid', sent: true });
  return list;
}
