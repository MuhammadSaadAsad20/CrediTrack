import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { t } from '../../i18n';
import { formatDay } from '../../logic/dates';
import { dues, left, reminderDays, rs } from '../../logic/loans';
import { useData, useStore } from '../../state/store';
import { Bar, Btn, Card, dueTone, goBack, Grow, Icon, Line, Mark, Row, Screen, T, whenDue } from '../../ui/kit';
import { C } from '../../ui/theme';

const reached = (status: string) => status === 'sent' || status === 'shown';

export default function LoanDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { act } = useStore(), { loans, today, reminders, borrower } = useData();
  const [busy, setBusy] = useState(false), [asking, setAsking] = useState(false);
  const loan = loans.find((l) => l.id === +id);
  if (!loan) return <Screen title={t('Loan')}><T>{t('We could not find this loan.')}</T></Screen>;
  const total = loan.repayments.reduce((a, r) => a + r.amount, 0), owed = left(loan), next = dues([loan], today)[0];
  const change = async (method: string, path: string) => { setBusy(true); const ok = await act(method, path); setBusy(false); return ok; };
  const sentOn = (day: string) => reminders.some((r) => r.lender === loan.lender && r.due === next.repayment.due && r.day === day && reached(r.status));
  const late = next ? reminders.filter((r) => r.lender === loan.lender && r.due === next.repayment.due && r.day > r.due && reached(r.status)).length : 0;
  return (
    <Screen title={loan.lender}>
      <View style={{ gap: 10 }}>
        <Row style={{ justifyContent: 'space-between' }}><Mark tone={loan.licensed ? 'ok' : 'bad'} icon={loan.licensed ? 'shield' : 'shieldx'}>{loan.licensed ? t('Licensed lender') : t('Not on SECP’s list')}</Mark><T s={15} c={C.ink2}>{loan.source === 'report' ? t('From your report') : t('Added by you')}</T></Row>
        <View><T s={15} c={C.ink2}>{t('Left to pay')}</T><T s={46} w={800}>{rs(owed)}</T></View>
        <Bar part={1 - owed / total} tone="ok" />
        <T s={15} c={C.ink2}>{t('of {total} in total', { total: rs(total) })}</T>
      </View>
      {next ? (
        <Card tone={next.days < 0 ? 'bad' : undefined} fill={C.sunk}>
          <Row style={{ justifyContent: 'space-between' }}><T s={18} w={700}>{t('Next payment')}</T><Mark tone={dueTone(next)}>{whenDue(next.days)}</Mark></Row>
          <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}><T s={26} w={800}>{rs(next.repayment.amount)}</T><T c={C.ink2}>{t('Due {date}', { date: formatDay(next.repayment.due) })}</T></Row>
          {busy ? <ActivityIndicator color={C.emBtn} style={{ height: 58 }} /> : <Btn icon="tick" onPress={() => change('POST', `/repayments/${next.repayment.id}/pay`)}>{t('Mark as paid')}</Btn>}
          <T s={15} c={C.ink2}>{t('This only updates CrediTrack. It does not send money.')}</T>
        </Card>
      ) : <Card tone="ok"><Row><Icon n="check" c={C.emInk} /><T s={18} w={700} c={C.emInk}>{t('All paid. Well done.')}</T></Row></Card>}
      {next && (
        <Card>
          <T s={20} w={700}>{t('Reminders for {date}', { date: formatDay(next.repayment.due, false) })}</T>
          {/* A loan added late has past days nobody could be reminded on. */}
          {reminderDays(next.repayment.due).filter(({ on }) => on >= today || sentOn(on)).map(({ on, before }) => { const sent = sentOn(on); return <Row key={before}><Icon n={sent ? 'check' : 'clock'} size={20} c={sent ? C.emInk : C.ink3} /><Grow><T>{before ? t('{n} days before', { n: before }) : t('On the day')}</T></Grow><T s={15} c={C.ink2}>{sent ? t('Sent {date}', { date: formatDay(on, false) }) : formatDay(on, false)}</T></Row>; })}
          <Row><Icon n={late ? 'check' : 'clock'} size={20} c={late ? C.emInk : C.ink3} /><Grow><T>{t('Every day while it is late')}</T></Grow>{late > 0 && <T s={15} c={C.ink2}>{t('{n} sent', { n: late })}</T>}</Row>
          <T s={15} c={C.ink2}>{borrower.push ? t('We send these to your phone until you mark it as paid.') : Platform.OS === 'web' ? t('In a browser, reminders drop in at the top of the app while it is open. The phone app sends notifications.') : t('Your phone reminds you at 9 am until you mark it as paid.')}</T>
        </Card>
      )}
      <Card>
        <T s={20} w={700}>{t('All payments')}</T>
        {loan.repayments.map((r) => <Row key={r.id} style={{ paddingVertical: 4 }}><Icon n={r.paidOn ? 'check' : r.due < today ? 'alert' : 'cal'} c={r.paidOn ? C.emInk : r.due < today ? C.coralInk : C.ink3} /><Grow><T w={600}>{formatDay(r.due)}</T><T s={15} c={C.ink2}>{r.paidOn ? t('Paid {date}', { date: formatDay(r.paidOn, false) }) : r.due < today ? t('Late') : t('Not paid yet')}</T></Grow><T s={18} w={600} num>{rs(r.amount)}</T></Row>)}
      </Card>
      {loan.source === 'self' && (asking ? (
        <Card tone="bad"><T w={700} c={C.coralInk}>{t('Delete this loan and its payments?')}</T><Btn kind="danger" disabled={busy} onPress={async () => { if (await change('DELETE', `/loans/${loan.id}`)) goBack(); }}>{t('Yes, delete')}</Btn><Btn kind="ghost" onPress={() => setAsking(false)}>{t('Keep it')}</Btn></Card>
      ) : <Line tone="bad" title={t('Delete this loan')} onPress={() => setAsking(true)} />)}
    </Screen>
  );
}
