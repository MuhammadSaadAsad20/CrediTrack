import { Day } from './dates';
import { findDebtCycle, Loan, openLoans, overdue } from './loans';

export type Level = 'Low' | 'Moderate' | 'High';
export type Reason = { text: string; points: number };
export type Risk = { percent: number; level: Level; reasons: Reason[] };

const BASE = 28;

/**
 * Missed-payment Risk. RULE-BASED STAND-IN: hand-set points, not a trained model and not a
 * measured probability. The ONNX model replaces this function; every screen that shows the
 * result must say so until then.
 */
export function missedPaymentRisk(loans: Loan[], today: Day): Risk | null {
  if (!openLoans(loans).length) return null;
  const reasons: Reason[] = [];
  const late = overdue(loans, today);
  if (late.length) reasons.push({ text: `${late[0].loan.lender} payment is ${-late[0].days} day${late[0].days < -1 ? 's' : ''} late`, points: 22 });
  if (findDebtCycle(loans)) reasons.push({ text: 'Took a loan to repay a loan', points: 15 });
  const lenders = new Set(openLoans(loans).map((l) => l.lender.toLowerCase())).size;
  if (lenders > 1) reasons.push({ text: `Borrowing from ${lenders} lenders`, points: Math.min(18, 6 * (lenders - 1)) });
  const onTime = loans.flatMap((l) => l.repayments).filter((r) => r.paidOn && r.paidOn <= r.due).length;
  if (onTime) reasons.push({ text: `${onTime} payment${onTime > 1 ? 's' : ''} made on time`, points: -Math.min(9, 3 * onTime) });
  const percent = Math.max(2, Math.min(97, BASE + reasons.reduce((a, r) => a + r.points, 0)));
  return { percent, level: percent < 35 ? 'Low' : percent < 60 ? 'Moderate' : 'High', reasons };
}
