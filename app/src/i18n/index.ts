import { UR } from './ur';

export type Lang = 'en' | 'ur';
/** Every English sentence in the app. TypeScript refuses one that has no Urdu. */
export type Key = keyof typeof UR;
export type With = Record<string, string | number>;

let lang: Lang = 'en';
export const language = () => lang;
export const setLanguage = (l: Lang) => { lang = l; };

/** Keeps numbers, amounts and English names in their own order inside a right-to-left sentence. */
export const ltr = (s: string | number) => (lang === 'ur' ? `\u2066${s}\u2069` : String(s));

export function t(key: Key, with_: With = {}): string {
  // The mark keeps a sentence right-to-left even when it starts with an English name.
  const text = lang === 'ur' ? `\u200f${UR[key]}` : key.replace(/\{(\w+)\} (day|loan|lender|payment)s\b/g, (all, k, word) => (+with_[k] === 1 ? `1 ${word}` : all));
  return text.replace(/\{(\w+)\}/g, (_, k) => { const v = String(with_[k] ?? ''); return /[\u0600-\u06ff]/.test(v) ? v : ltr(v); });
}

const ERRORS: Record<string, Key> = {
  offline: 'We could not reach CrediTrack. Check your internet and try again.',
  phone: 'Enter a mobile number like 300 1234567.',
  cnic: 'A CNIC has 13 digits.',
  consent: 'Tick this box to continue.',
  too_many: 'Too many tries. Wait a minute, then try again.',
  sms_failed: 'We could not send the SMS. Try again in a moment.',
  code_wrong: 'That code is not right. Tries left: {left}.',
  code_expired: 'That code no longer works. Ask for a new one.',
  cnic_mismatch: 'This number is registered with a different CNIC.',
  blocked: 'This account is blocked. Contact CrediTrack support.',
  pin: 'A PIN has 4 digits.',
  pin_wrong: 'Wrong PIN. Tries left: {left}.',
  pin_ended: 'Three wrong PINs. Sign in with a new code, then choose a new PIN.',
  session_ended: 'Your session ended. Sign in with a new code.',
  bad_input: 'Something in the form is not right. Check it and try again.',
  too_many_loans: 'You have reached 200 loans, the most we can keep.',
  not_found: 'We could not find that. It may already be gone.',
  too_big: 'This file is too large. The limit is 5 MB and 40 pages.',
  not_pdf: 'We could not read this file. Choose a PDF.',
  locked_pdf: 'This PDF has a password. Remove the password and try again.',
  no_text: 'This PDF has no readable text. It may be a scan or a photo.',
  unknown_layout: 'We cannot read this report layout yet. You can add your loans yourself.',
  no_loans: 'The report has no loans in it.',
  bad_report: 'Some details in this report could not be read. You can add your loans yourself.',
};
export const errorKey = (key: string): Key => ERRORS[key] ?? 'Something went wrong on our side. Please try again.';
export const errorText = (key: string, with_: With = {}) => t(errorKey(key), with_);

const HEALTH: Record<string, [Key, Key]> = {
  late: ['Late right now', '{lender} · {days} days late'],
  cycle: ['Borrowing to repay', '{newer}, just before {older} was due'],
  lenders: ['Lenders at once', '{n} lenders'],
  owed: ['App loans owed', '{owed} of the {limit} limit'],
  short: ['Short credit history', 'Less than a year'],
  record: ['Payments on time', '{n} of {of} paid on time'],
};
export const healthText = (key: string, with_: With): [string, string] => (HEALTH[key] ? [t(HEALTH[key][0]), t(HEALTH[key][1], with_)] : [key, '']);

const RISK: Record<string, Key> = {
  late_days: '{lender} payment is {days} days late',
  not_late: 'Nothing is late right now',
  lenders_open: 'You owe {n} lenders',
  app_owed: 'You owe loan apps {amount}',
  due_soon: '{amount} is due in the next 30 days',
  no_record: 'No finished payments to judge from yet',
  thin_record: '{n} payments on record, too few to judge',
  on_time: '{n} of {of} payments made on time',
  payments_made: '{n} payments made so far',
  cycle: 'Took a loan to repay a loan',
  no_cycle: 'No borrowing to repay another loan',
  new_loans: 'New loans in the last 60 days: {n}',
  history: 'Months of credit history: {n}',
  have_late: 'You already have a late payment ({lender})',
  over_one: "It goes over SECP's {limit} limit for one app",
  over_all: "It goes over SECP's {limit} limit for all apps",
  over_rate: "It costs more than SECP's {cap} a year. The most it can charge here is {fees}",
  too_long: 'SECP lets small app loans run for {days} days at most',
  same_lender: 'You still owe {lender}. Finish that loan first',
  not_listed: "{lender} is not on SECP's list",
  risk_raised: 'Your missed-payment risk is already raised',
  many_lenders: 'You already owe two or more lenders',
};
export const reasonText = (key: string, with_: With) => (RISK[key] ? t(RISK[key], with_) : key);

export const BAND: Record<string, Key> = { Weak: 'Weak', Fair: 'Fair', Good: 'Good', Strong: 'Strong' };
export const LEVEL: Record<string, Key> = { Low: 'Low', Moderate: 'Moderate', High: 'High' };
export const LEVEL_RISK: Record<string, Key> = { Low: 'Low risk', Moderate: 'Moderate risk', High: 'High risk' };
