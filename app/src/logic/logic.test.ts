import { describe, expect, it } from 'vitest';
import { checkNewLoan, yearlyRate } from './calculator';
import { addDays, addMonths, daysBetween, parseDay } from './dates';
import { creditHealth, nextStep } from './health';
import { checkLender, SECP_LENDERS, DEMO_LICENSED, DEMO_UNLICENSED } from './lenders';
import { dues, findDebtCycle, left, Loan, markPaid, reminders } from './loans';
import { parseReport, ReportError, sampleReportText } from './report';
import { missedPaymentRisk } from './risk';
import { sessionPhase } from './session';

const T = '2026-12-14';
const qarzilla = (t: string): Loan => ({ id: 'q', lender: 'Qarzilla', source: 'self', kind: 'app', borrowed: 12000, taken: addDays(t, -30), repayments: [{ due: addDays(t, -2), amount: 14400 }] });
const ali = (t = T) => parseReport(sampleReportText(t)).loans;
const aliAll = (t = T) => [...ali(t), qarzilla(t)];

describe('dates', () => {
  it('clamps months and rejects impossible dates', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2026-12-16', 2)).toBe('2027-02-16');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(parseDay('31 Feb 2026')).toBeNull();
    expect(parseDay('4 Dec 2026')).toBe('2026-12-04');
  });
});

describe('credit report', () => {
  it('reads the sample report', () => {
    const r = parseReport(sampleReportText(T));
    expect(r).toMatchObject({ name: 'Ali Raza', score: 412, scoreMax: 600, date: '2026-12-10' });
    expect(r.loans.map(left)).toEqual([13500, 26000]);
    expect(r.loans.map((l) => l.kind)).toEqual(['app', 'bnpl']);
  });
  it('explains what is wrong instead of guessing', () => {
    expect(() => parseReport('')).toThrow(/no readable text/);
    expect(() => parseReport('Some other bureau report')).toThrow(/cannot read this report layout/);
    expect(() => parseReport(sampleReportText(T).replace(/^Taken on.*$/m, ''))).toThrow(ReportError);
    expect(() => parseReport(sampleReportText(T).replace('412 out of 600', 'n/a'))).toThrow(ReportError);
  });
});

describe('loans', () => {
  it('sorts dues with the late one first', () => {
    expect(dues(aliAll(), T).slice(0, 3).map((d) => [d.loan.lender, d.days])).toEqual([['Qarzilla', -2], ['Rozi Credit', 2], ['Qistly', 5]]);
  });
  it('finds the debt cycle only once the new loan exists', () => {
    expect(findDebtCycle(ali())).toBeNull();
    expect(findDebtCycle(aliAll())).toMatchObject({ newer: { lender: 'Qarzilla' }, older: { lender: 'Rozi Credit' } });
  });
  it('stops reminders once paid', () => {
    const r = { due: addDays(T, 2), amount: 1 };
    expect(reminders(r, T).map((x) => x.sent)).toEqual([true, true, false, false]);
    expect(reminders({ ...r, paidOn: T }, T)).toEqual([]);
    expect(reminders({ due: addDays(T, -2), amount: 1 }, T)).toHaveLength(5);
  });
});

describe('health and risk', () => {
  it('drops when the late unlicensed loan is added, and recovers when it is paid', () => {
    const before = creditHealth(ali(), T)!, after = creditHealth(aliAll(), T)!, step = nextStep(aliAll(), T)!;
    expect([before.score, before.band]).toEqual([86, 'Strong']);
    expect([after.score, after.band]).toEqual([58, 'Fair']);
    expect(step.due.loan.lender).toBe('Qarzilla');
    expect(step.after.score).toBeGreaterThan(after.score);
    expect(step.after.score).toBeLessThan(before.score);
  });
  it('does not judge someone with no loans', () => {
    expect(creditHealth([], T)).toBeNull();
    expect(missedPaymentRisk([], T)).toBeNull();
  });
  it('rates the risk with reasons that add up', () => {
    expect(missedPaymentRisk(ali(), T)).toMatchObject({ percent: 25, level: 'Low' });
    const r = missedPaymentRisk(aliAll(), T)!;
    expect([r.percent, r.level]).toEqual([68, 'High']);
    expect(r.reasons.map((x) => x.points)).toEqual([22, 15, 12, -9]);
  });
  it('tells the same story on every day of the year', () => {
    for (let i = 0; i < 366; i++) {
      const t = addDays('2027-01-01', i), all = aliAll(t);
      expect([t, creditHealth(all, t)!.score, missedPaymentRisk(all, t)!.percent]).toEqual([t, 58, 68]);
    }
  });
});

describe('calculator', () => {
  it('works out the yearly rate and the SECP limits', () => {
    expect(Math.round(yearlyRate(20000, 3600, 30))).toBe(219);
    expect(yearlyRate(0, 100, 30)).toBe(0);
    const c = checkNewLoan({ lender: 'rozi credit', amount: 20000, days: 30, fees: 3600 }, aliAll(), T);
    expect(c).toMatchObject({ total: 23600, level: 'High', safeAmount: 11500, perApp: { after: 33500, ok: false }, allApps: { after: 47900, ok: true } });
  });
  it('allows exactly the limit and is Low with no loans', () => {
    expect(checkNewLoan({ lender: 'Rozi Credit', amount: 25000, days: 30, fees: 0 }, [], T)).toMatchObject({ level: 'Low', perApp: { ok: true } });
    expect(checkNewLoan({ lender: 'Rozi Credit', amount: 25001, days: 30, fees: 0 }, [], T).level).toBe('High');
    expect(checkNewLoan({ lender: 'Unknown App', amount: 1000, days: 30, fees: 0 }, [], T).level).toBe('High');
  });
});

describe('lender check', () => {
  it('holds all 30 lenders and never mistakes a listed one', () => {
    expect(SECP_LENDERS).toHaveLength(30);
    for (const l of SECP_LENDERS) for (const n of [l.app, l.app.replace(/ /g, ''), l.app.toUpperCase(), l.company])
      expect(checkLender(n)).toMatchObject({ status: 'licensed', demo: false });
  });
  it('keeps invented lenders apart from real ones', () => {
    for (const n of [...DEMO_LICENSED.map((l) => l.app), DEMO_UNLICENSED.app])
      expect(checkLender(n)).toMatchObject({ demo: true });
    expect(checkLender('Qarzilla').status).toBe('not-listed');
  });
  it('warns about a name that copies a listed app', () => {
    expect(checkLender('Paisa Yar')).toMatchObject({ status: 'not-listed', similar: { app: 'Paisayaar' } });
    expect(checkLender('Something Else')).toMatchObject({ status: 'not-listed', similar: null });
  });
});

it('locks at 2 minutes and expires at 5', () => {
  expect([119_999, 120_000, 299_999, 300_000].map((ms) => sessionPhase(ms, false))).toEqual(['open', 'locked', 'locked', 'expired']);
  expect(sessionPhase(0, true)).toBe('locked');
});

it('marks one repayment paid without touching the rest', () => {
  const before = ali(), after = markPaid(before, 'report-1', 1, T);
  expect(left(after[0])).toBe(9000);
  expect(left(before[0])).toBe(13500);
});
