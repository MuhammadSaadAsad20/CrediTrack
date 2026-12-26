import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator } from 'react-native';
import { t } from '../i18n';
import { Day, daysBetween } from '../logic/dates';
import { rs } from '../logic/loans';
import { useData, useStore } from '../state/store';
import { Btn, Card, DateField, digits, Field, Icon, Row, Screen, Segmented, T, withCommas } from '../ui/kit';
import { LenderField } from '../ui/LenderField';
import { C } from '../ui/theme';

export default function AddLoan() {
  const { act } = useStore(), { today } = useData();
  const [lender, setLender] = useState(''), [got, setGot] = useState(''), [taken, setTaken] = useState<Day | null>(today);
  const [plan, setPlan] = useState<'once' | 'monthly'>('once');
  const [repay, setRepay] = useState(''), [due, setDue] = useState<Day | null>(null), [months, setMonths] = useState('3');
  const [tried, setTried] = useState(false), [busy, setBusy] = useState(false);

  const once = plan === 'once', n = once ? 1 : +months, each = +digits(repay), borrowed = +digits(got), extra = each * n - borrowed;
  const monthsOk = once || (n >= 2 && n <= 60);
  const errors = {
    lender: !lender.trim() ? t("Enter the lender's name.") : null,
    got: !borrowed ? t('Enter the amount you received.') : null,
    taken: !taken ? t('Choose a date.') : taken > today ? t('This date is in the future.') : null,
    months: !monthsOk ? t('Enter 2 to 60 months.') : null,
    repay: !each ? t('Enter the amount to pay back.') : monthsOk && extra < 0 ? t('This is less than the {amount} you received.', { amount: rs(borrowed) }) : null,
    due: !due ? t('Choose a date.') : taken && due <= taken ? t('This must be after the day you took the loan.') : null,
  };
  const ok = Object.values(errors).every((e) => !e);
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null);

  const save = async () => {
    setTried(true);
    if (!ok || busy) return;
    setBusy(true);
    const saved = await act('POST', '/loans', { lender: lender.trim(), borrowed, taken, firstDue: due, months: n, each });
    setBusy(false);
    if (!saved) return;
    if (router.canDismiss()) router.dismissAll();
    router.replace('/home');
  };
  return (
    <Screen title={t('Add a loan')}>
      <LenderField value={lender} onChange={setLender} error={show('lender')} />
      <Field label={t('Amount you received')} prefix="Rs" placeholder="12,000" keyboardType="number-pad" value={got} onChangeText={(v) => setGot(withCommas(v))} maxLength={10} error={show('got')} />
      <DateField label={t('Day you took it')} value={taken} onChange={setTaken} error={show('taken')} />
      <Segmented value={plan} onChange={setPlan} options={[{ v: 'once', label: t('Pay all at once') }, { v: 'monthly', label: t('Pay monthly') }]} />
      <Field label={once ? t('Amount to pay back') : t('Amount each month')} prefix="Rs" placeholder={once ? '14,400' : '4,500'} keyboardType="number-pad" value={repay} onChangeText={(v) => setRepay(withCommas(v))} maxLength={10} error={show('repay')} />
      {!once && <Field label={t('Number of months')} keyboardType="number-pad" value={months} onChangeText={(v) => setMonths(digits(v).slice(0, 2))} error={show('months')} />}
      <DateField label={once ? t('Due date') : t('First due date')} value={due} onChange={setDue} error={show('due')} />
      {ok && extra > 0 && <Card tone="warn"><T w={600} c={C.amberInk}>{once ? t('You pay {amount} extra. That is about {rate} a year.', { amount: rs(extra), rate: `${Math.round((extra / borrowed) * (365 / daysBetween(taken!, due!)) * 100)}%` }) : t('You pay {amount} extra in total.', { amount: rs(extra) })}</T></Card>}
      <Row style={{ alignItems: 'flex-start' }}><Icon n="bell" c={C.ink2} /><T s={15} c={C.ink2} style={{ flex: 1 }}>{t('We remind you 3, 2 and 1 days before, on the day, and if it is late.')}</T></Row>
      {busy ? <ActivityIndicator color={C.emBtn} style={{ height: 58 }} /> : <Btn onPress={save}>{t('Save loan')}</Btn>}
    </Screen>
  );
}
