import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { errorText, healthText, reasonText, setLanguage, t } from '../src/i18n';
import { UR } from '../src/i18n/ur';
import { addMonths, daysBetween, formatDay } from '../src/logic/dates';
import { dues, left, Loan, reminderDays, rs } from '../src/logic/loans';
import { api, ApiError, setToken } from '../src/state/api';
import { sessionPhase } from '../src/state/session';

vi.mock('expo-constants', () => ({ default: { expoConfig: null } }));
vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));
afterEach(() => { setLanguage('en'); vi.unstubAllGlobals(); });

const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(p) && !/ur\.ts$|\.test\.ts$/.test(p) ? [p] : []; });

describe('languages', () => {
  it('keeps the same blanks in Urdu', () => {
    const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const [en, ur] of Object.entries(UR)) { expect(blanks(ur), en).toEqual(blanks(en)); expect(ur, en).toMatch(/[\u0600-\u06ff]/); }
  });
  it('has no Urdu nobody uses', () => {
    const code = files('src').map((f) => readFileSync(f, 'utf8')).join('\n');
    expect(Object.keys(UR).filter((k) => !code.includes(`'${k}'`) && !code.includes(`"${k}"`) && !new RegExp(`\\b${k}: \\[?'`).test(code))).toEqual([]);
  });
  it('explains every message the server can send', () => {
    const rust = ['logic', 'risk', 'auth', 'borrower', 'report', 'lib'].map((f) => readFileSync(`../server/src/${f}.rs`, 'utf8'));
    const keys = (re: RegExp, src: string) => [...src.matchAll(re)].map((m) => m[1]);
    for (const k of keys(/key: "(\w+)"/g, rust[0])) expect(healthText(k, {})[1], k).not.toBe('');
    for (const k of [...keys(/why\("(\w+)"/g, rust[0]), ...keys(/=> \("(\w+)", json/g, rust[1])]) expect(reasonText(k, {}), k).not.toBe(k);
    const other = errorText('?');
    const errors = rust.slice(2).flatMap((s) => [...keys(/bad\("(\w+)"\)/g, s), ...keys(/StatusCode::\w+, "(\w+)"/g, s), ...keys(/Err\("(\w+)"\)/g, s)]).filter((k) => k !== 'server');
    expect(errors.length).toBeGreaterThan(20);
    for (const k of errors) expect(errorText(k), k).not.toBe(other);
  });
  it('fills blanks, fixes "1 days" and protects numbers in Urdu', () => {
    expect(t('{n} days late', { n: 1 })).toBe('1 day late');
    expect(t('{n} days late', { n: 21 })).toBe('21 days late');
    expect(t('We remind you 3, 2 and 1 days before, on the day, and if it is late.')).toContain('1 days before');
    setLanguage('ur');
    expect(t('{n} days late', { n: 2 })).toBe('\u200f\u20662\u2069 دن لیٹ');
    expect(formatDay('2026-12-04')).toBe('4 دسمبر 2026');
  });
});

describe('days and dues', () => {
  it('counts calendar days', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(reminderDays('2027-01-01').map((r) => r.on)).toEqual(['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01']);
  });
  it('puts the most urgent payment first', () => {
    const loan = (id: number, due: string, paidOn: string | null = null): Loan => ({ id, lender: 'x', source: 'self', kind: 'app', borrowed: 1, taken: '2026-01-01', licensed: true, repayments: [{ id, due, amount: 14400, paidOn }] });
    const all = [loan(1, '2026-12-20'), loan(2, '2026-12-12'), loan(3, '2026-12-01', '2026-12-01')];
    expect(dues(all, '2026-12-14').map((d) => [d.loan.id, d.days])).toEqual([[2, -2], [1, 6]]);
    expect([left(all[0]), left(all[2]), rs(1234567)]).toEqual([14400, 0, 'Rs\u00a01,234,567']);
  });
});

describe('session and server', () => {
  it('locks at 2 minutes and expires at 5, locked or not', () => {
    expect([sessionPhase(119_000, false), sessionPhase(120_000, false), sessionPhase(0, true), sessionPhase(300_000, true)]).toEqual(['open', 'locked', 'locked', 'expired']);
  });
  it('sends the token and turns failures into error keys', async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ error: 'pin_wrong', with: { left: 2 } }), { status: 403 }));
    vi.stubGlobal('fetch', fetch); setToken('abc');
    await expect(api('POST', '/me/unlock', { pin: '1' })).rejects.toMatchObject({ key: 'pin_wrong', with_: { left: 2 } });
    expect((fetch.mock.calls[0] as unknown as [string, RequestInit])[1].headers).toMatchObject({ Authorization: 'Bearer abc' });
    vi.stubGlobal('fetch', async () => { throw new TypeError('no network'); });
    await expect(api('GET', '/me')).rejects.toEqual(new ApiError('offline'));
  });
});
