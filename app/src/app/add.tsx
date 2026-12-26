import { router } from 'expo-router';
import { useState } from 'react';
import { addMonths, Day, daysBetween } from '../logic/dates';
import { yearlyRate } from '../logic/calculator';
import { left, makeSchedule, rs } from '../logic/loans';
import { useStore } from '../state/store';
import { Btn, Card, DateField, digits, Field, Icon, Row, Screen, Segmented, T, withCommas } from '../ui/kit';
import { LenderField } from '../ui/LenderField';
import { C } from '../ui/theme';

export default function AddLoan() {
  const { today, addLoan } = useStore();
  const [lender, setLender] = useState(''), [got, setGot] = useState(''), [taken, setTaken] = useState<Day | null>(today);
  const [plan, setPlan] = useState<'once' | 'monthly'>('once');
  const [repay, setRepay] = useState(''), [due, setDue] = useState<Day | null>(null), [months, setMonths] = useState('3');
  const [tried, setTried] = useState(false);

  const n = plan === 'once' ? 1 : +months, each = +digits(repay), borrowed = +digits(got), total = each * n;
  const errors = {
    lender: !lender.trim() ? "Enter the lender's name." : null,
    got: !borrowed ? 'Enter the amount you received.' : null,
    taken: !taken ? 'Choose a date.' : taken > today ? 'This date is in the future.' : null,
    months: plan === 'monthly' && !(n >= 2 && n <= 60) ? 'Enter 2 to 60 months.' : null,
    repay: !each ? 'Enter the amount to pay back.' : !(plan === 'monthly' && !(n >= 2)) && total < borrowed ? `This is less than the ${rs(borrowed)} you received.` : null,
    due: !due ? 'Choose a date.' : taken && due <= taken ? 'This must be after the day you took the loan.' : null,
  };
  const ok = Object.values(errors).every((e) => !e);
  const show = (k: keyof typeof errors) => (tried ? errors[k] : null);
  const last = due && plan === 'monthly' ? addMonths(due, n - 1) : due;
  const rate = ok ? yearlyRate(borrowed, total - borrowed, daysBetween(taken!, last!)) : 0;

  const save = () => {
    setTried(true);
    if (!ok) return;
    const loan = { id: `self-${Date.now()}`, lender: lender.trim(), source: 'self' as const, kind: 'app' as const, borrowed, taken: taken!, repayments: makeSchedule(due!, n, each) };
    if (left(loan)) addLoan(loan);
    router.dismissAll?.();
    router.replace('/home');
  };
  return (
    <Screen title="Add a loan">
      <LenderField value={lender} onChange={setLender} error={show('lender')} />
      <Field label="Amount you received" prefix="Rs" placeholder="12,000" keyboardType="number-pad" value={got} onChangeText={(t) => setGot(withCommas(t))} maxLength={11} error={show('got')} />
      <DateField label="Day you took it" value={taken} onChange={(d) => { setTaken(d); }} error={show('taken')} />
      <Segmented value={plan} onChange={setPlan} options={[{ v: 'once', label: 'Pay all at once' }, { v: 'monthly', label: 'Pay monthly' }]} />
      <Field label={plan === 'once' ? 'Amount to pay back' : 'Amount each month'} prefix="Rs" placeholder={plan === 'once' ? '14,400' : '4,500'} keyboardType="number-pad" value={repay} onChangeText={(t) => setRepay(withCommas(t))} maxLength={11} error={show('repay')} />
      {plan === 'monthly' && <Field label="Number of months" keyboardType="number-pad" value={months} onChangeText={(t) => setMonths(digits(t).slice(0, 2))} error={show('months')} />}
      <DateField label={plan === 'once' ? 'Due date' : 'First due date'} value={due ?? null} onChange={setDue} error={show('due')} />
      {ok && total > borrowed && plan === 'once' && <Card tone="warn"><T w={600} c={C.amberInk}>{`You pay ${rs(total - borrowed)} extra. That is about ${Math.round(rate)}% a year.`}</T></Card>}
      {ok && total > borrowed && plan === 'monthly' && <Card tone="warn"><T w={600} c={C.amberInk}>{`You pay ${rs(total - borrowed)} extra in total.`}</T></Card>}
      <Row style={{ alignItems: 'flex-start' }}><Icon n="bell" c={C.ink2} /><T s={15} c={C.ink2} style={{ flex: 1 }}>We plan reminders 3, 2 and 1 days before, on the day, and if it is late.</T></Row>
      <Btn onPress={save}>Save loan</Btn>
    </Screen>
  );
}
