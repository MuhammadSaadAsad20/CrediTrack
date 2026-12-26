import { Day } from './dates';
import { left, LIMIT_ALL_APPS, LIMIT_PER_APP, Loan, openLoans, overdue, rs, sameLender } from './loans';
import { checkLender } from './lenders';
import { Level, missedPaymentRisk } from './risk';

/** Simple yearly rate in percent: what the fees would come to over a full year. */
export const yearlyRate = (borrowed: number, extra: number, days: number) =>
  borrowed > 0 && days > 0 ? (extra / borrowed) * (365 / days) * 100 : 0;

export type Offer = { lender: string; amount: number; days: number; fees: number };

/** New-loan Check: the true cost, the SECP limits, and how safe one more Loan is. */
export function checkNewLoan(offer: Offer, loans: Loan[], today: Day) {
  const appLoans = openLoans(loans).filter((l) => l.kind === 'app');
  const all = appLoans.reduce((a, l) => a + left(l), 0);
  const here = appLoans.filter((l) => sameLender(l.lender, offer.lender)).reduce((a, l) => a + left(l), 0);
  const perApp = { before: here, after: here + offer.amount, ok: here + offer.amount <= LIMIT_PER_APP };
  const allApps = { before: all, after: all + offer.amount, ok: all + offer.amount <= LIMIT_ALL_APPS };
  const safeAmount = Math.max(0, Math.min(LIMIT_PER_APP - here, LIMIT_ALL_APPS - all));

  const high: string[] = [], moderate: string[] = [];
  const late = overdue(loans, today)[0];
  if (late) high.push(`You already have a late payment (${late.loan.lender})`);
  if (!perApp.ok) high.push(`It goes over SECP's ${rs(LIMIT_PER_APP)} limit for one app`);
  if (!allApps.ok) high.push(`It goes over SECP's ${rs(LIMIT_ALL_APPS)} limit for all apps`);
  if (offer.lender.trim() && checkLender(offer.lender).status === 'not-listed') high.push(`${offer.lender.trim()} is not on SECP's list`);
  const risk = missedPaymentRisk(loans, today);
  if (risk && risk.level !== 'Low') moderate.push('Your missed-payment risk is already raised');
  if (new Set(openLoans(loans).map((l) => l.lender.toLowerCase())).size >= 2) moderate.push('You already owe two or more lenders');
  const level: Level = high.length ? 'High' : moderate.length ? 'Moderate' : 'Low';
  return { total: offer.amount + offer.fees, rate: yearlyRate(offer.amount, offer.fees, offer.days), perApp, allApps, safeAmount, level, reasons: [...high, ...moderate], late };
}
