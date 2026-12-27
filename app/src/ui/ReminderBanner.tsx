import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { t } from '../i18n';
import { dues, Overview } from '../logic/loans';
import { reminderNote } from '../logic/reminders';
import { useStore } from '../state/store';
import { Grow, Icon, Logo, T } from './kit';
import { C } from './theme';

const SHOW_MS = 9000;
/** Browsers get no push, so today's most urgent Due Reminder drops in here, once for each Repayment. */
export function ReminderBanner({ data, locked }: { data: Overview; locked: boolean }) {
  const { act } = useStore();
  const [seen, setSeen] = useState<number[]>([]);
  const due = dues(data.loans, data.today).filter((d) => d.days <= 3 && !seen.includes(d.repayment.id)), first = due[0];
  const id = first?.repayment.id;
  const hide = () => setSeen([...seen, ...due.map((d) => d.repayment.id)]);
  useEffect(() => {
    if (id === undefined || locked) return;
    act('POST', `/repayments/${id}/reminded`);
    const timer = setTimeout(hide, SHOW_MS);
    return () => clearTimeout(timer);
    // Only a new Repayment restarts the clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, locked]);
  if (!first || locked) return null;
  const note = reminderNote(first.loan.lender, first.repayment.amount, first.days);
  return (
    <View role="status" style={{ position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.bg, borderRadius: 14, paddingStart: 14, boxShadow: '0 8px 28px rgba(11,27,51,0.28)' }}>
      <Logo size={36} />
      <Grow><Pressable role="button" onPress={() => { hide(); router.push(`/loan/${first.loan.id}`); }} style={{ paddingVertical: 13 }}><T w={700}>{note.title}</T><T s={15} c={C.ink2}>{note.body}</T></Pressable></Grow>
      <Pressable role="button" aria-label={t('Close')} onPress={hide} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}><Icon n="x" size={20} c={C.ink3} /></Pressable>
    </View>
  );
}
