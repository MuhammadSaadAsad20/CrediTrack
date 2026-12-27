import { addDays, daysBetween, Day } from './dates';

/** What the server sends (server/src/borrower.rs). The server decides everything; the app only shows it. */
export type Repayment = { id: number; due: Day; amount: number; paidOn: Day | null };
export type Loan = { id: number; lender: string; source: 'report' | 'self'; kind: 'app' | 'bnpl'; borrowed: number; taken: Day; licensed: boolean; repayments: Repayment[] };
export type Band = 'Weak' | 'Fair' | 'Good' | 'Strong';
export type Level = 'Low' | 'Moderate' | 'High';
/** `key` picks the sentence in i18n, `with` fills its blanks. */
export type Reason = { key: string; points: number; with: Record<string, string | number> };
export type Score = { day: Day; bureau: string; score: number; max: number; fromReport: boolean };
export type Event = { day: Day; kind: 'taken' | 'paid' | 'paid_late' | 'missed'; lender: string; amount: number; days: number };
export type Overview = {
  today: Day; demo: boolean;
  borrower: { phone: string; name: string | null; lang: 'en' | 'ur'; push: boolean };
  loans: Loan[]; scores: Score[];
  health: { score: number; band: Band; factors: Reason[] } | null;
  nextStep: { loanId: number; lender: string; amount: number; score: number; band: Band } | null;
  history: { day: Day; score: number | null }[]; timeline: Event[];
  risk: { percent: number; level: Level; reasons: Reason[]; typical: number } | null;
  cycle: { newer: string; older: string; taken: Day; due: Day } | null;
  reminders: { lender: string; due: Day; day: Day; status: string }[];
  list: { updated: Day; source: string; count: number };
};
export type Report = { date: Day; name: string; bureau: string; score: number; scoreMax: number; loans: Loan[] };
export type Verdict = { licensed: boolean; known: { app: string; company: string; category: string; status: string; permissions: ('contacts' | 'photos' | 'sms')[]; demo: boolean } | null; similar: string | null; suggestions: string[] };
type Limit = { after: number; max: number; ok: boolean };
export type Check = { total: number; rate: number; nano: boolean; perApp: Limit; allApps: Limit; fees: Limit; rateCap: number; safeAmount: number; level: Level; reasons: Reason[]; payFirst: string | null };
export type Due = { loan: Loan; repayment: Repayment; days: number };

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const rs = (n: number) => `Rs\u00a0${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;
export const left = (l: Pick<Loan, 'repayments'>) => sum(l.repayments.filter((r) => !r.paidOn).map((r) => r.amount));

/** Every unpaid Repayment, most urgent first. `days` is negative when overdue. */
export const dues = (ls: Loan[], today: Day): Due[] =>
  ls.flatMap((loan) => loan.repayments.filter((r) => !r.paidOn).map((repayment) => ({ loan, repayment, days: daysBetween(today, repayment.due) }))).sort((a, b) => a.days - b.days);

/** The days a Due Reminder is planned for. Late Repayments get one every day until paid. */
export const reminderDays = (due: Day): { on: Day; before: number }[] => [3, 2, 1, 0].map((n) => ({ on: addDays(due, -n), before: n }));
