import { t } from '../i18n';
import { rs } from './loans';

/** The words of a Due Reminder. `days` is negative when the Repayment is late. */
export const reminderNote = (lender: string, amount: number, days: number) => ({
  title: days < 0 ? t('{lender} is {n} days late', { lender, n: -days }) : days ? t('{lender} is due in {n} days', { lender, n: days }) : t('{lender} is due today', { lender }),
  body: t('Pay {amount}, then mark it as paid.', { amount: rs(amount) }),
});
