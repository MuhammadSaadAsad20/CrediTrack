import { addDays, addMonths, Day, formatDay, parseDay } from './dates';
import { Loan, rs } from './loans';

export type CreditReport = { date: Day; name: string; bureau: string; score: number; scoreMax: number; loans: Loan[] };
/** A problem the Borrower can act on; the message is shown to them as is. */
export class ReportError extends Error {}

export const SAMPLE_TITLE = 'CrediTrack sample credit report';

/** Ali Raza's fictional report, dated around `today` so the demo never goes stale. */
export function sampleReportText(today: Day): string {
  const rozi = addDays(today, 2), qist = addDays(today, 5);
  const line = (due: Day, amount: number, n: number, paid: boolean) =>
    `Repayment ${n}: ${formatDay(due)} | ${rs(amount)} | ${paid ? `Paid ${formatDay(due)}` : 'Not paid'}`;
  return [
    SAMPLE_TITLE,
    'Fictional person, lenders and amounts, for demonstration only',
    `Report date: ${formatDay(addDays(today, -4))}`,
    'Name: Ali Raza',
    'Issued by: Sample bureau (fictional)',
    'Official score: 412 out of 600',
    'Loan 1',
    'Lender: Rozi Credit',
    'Type: App loan',
    `Amount borrowed: ${rs(16500)}`,
    `Taken on: ${formatDay(addDays(addMonths(rozi, -2), 9))}`,
    ...[-1, 0, 1, 2].map((m, i) => line(addMonths(rozi, m), 4500, i + 1, m < 0)),
    'Loan 2',
    'Lender: Qistly',
    'Type: Buy now, pay later',
    `Amount borrowed: ${rs(36400)}`,
    `Taken on: ${formatDay(addMonths(qist, -3))}`,
    ...[-2, -1, 0, 1, 2, 3, 4].map((m, i) => line(addMonths(qist, m), 5200, i + 1, m < 0)),
    'End of report',
  ].join('\n');
}

const money = (s: string) => +s.replace(/[^\d]/g, '');

/** Reads the text of a CrediTrack-format Credit Report. Throws ReportError if anything is missing. */
export function parseReport(text: string): CreditReport {
  const clean = text.replace(/[ \t\u00a0]+/g, ' ').trim();
  if (!clean) throw new ReportError('This PDF has no readable text. It may be a scan or a photo.');
  if (!clean.toLowerCase().includes(SAMPLE_TITLE.toLowerCase()))
    throw new ReportError('CrediTrack cannot read this report layout yet. You can add your loans yourself.');

  const field = (src: string, label: string): string => {
    const m = new RegExp(`^ ?${label}: ?(.+?) ?$`, 'mi').exec(src);
    if (!m) throw new ReportError(`The report is missing "${label}".`);
    return m[1];
  };
  const day = (s: string): Day => {
    const d = parseDay(s);
    if (!d) throw new ReportError(`The report has a date we cannot read: "${s}".`);
    return d;
  };
  const [head, ...blocks] = clean.split(/^ ?Loan \d+ ?$/m);
  const score = /^(\d+) out of (\d+)$/.exec(field(head, 'Official score'));
  if (!score) throw new ReportError('We could not read the official score.');
  if (!blocks.length) throw new ReportError('The report has no loans in it.');

  return {
    date: day(field(head, 'Report date')),
    name: field(head, 'Name'),
    bureau: field(head, 'Issued by'),
    score: +score[1],
    scoreMax: +score[2],
    loans: blocks.map((b, i) => {
      const repayments = [...b.matchAll(/^ ?Repayment \d+: ?(.+?) ?\| ?(Rs [\d,]+) ?\| ?(?:Paid (.+?)|Not paid) ?$/gm)].map((m) => ({
        due: day(m[1]), amount: money(m[2]), ...(m[3] ? { paidOn: day(m[3]) } : {}),
      }));
      if (!repayments.length) throw new ReportError(`Loan ${i + 1} has no repayments we can read.`);
      return {
        id: `report-${i + 1}`, source: 'report' as const, lender: field(b, 'Lender'),
        kind: /buy now/i.test(field(b, 'Type')) ? ('bnpl' as const) : ('app' as const),
        borrowed: money(field(b, 'Amount borrowed')), taken: day(field(b, 'Taken on')), repayments,
      };
    }),
  };
}
