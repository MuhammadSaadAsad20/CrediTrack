import { useLocalSearchParams } from 'expo-router';
import { formatDay } from '../../logic/dates';
import { dues, left, reminders, rs } from '../../logic/loans';
import { checkLender } from '../../logic/lenders';
import { useStore } from '../../state/store';
import { Bar, Btn, Card, Chip, dueTone, Grow, Icon, Row, Screen, T, whenDue } from '../../ui/kit';
import { C } from '../../ui/theme';

export default function LoanDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { loans, today, pay } = useStore();
  const loan = loans.find((l) => l.id === id);
  if (!loan) return <Screen title="Loan"><T>We could not find this loan.</T></Screen>;
  const total = loan.repayments.reduce((a, r) => a + r.amount, 0), owed = left(loan);
  const next = dues([loan], today)[0], licensed = checkLender(loan.lender).status === 'licensed';
  return (
    <Screen title={loan.lender}>
      <Card>
        <T s={15} c={C.ink2}>Left to pay</T>
        <T s={36} w={800}>{rs(owed)}<T s={17} c={C.ink2}>{` of ${rs(total)}`}</T></T>
        <Bar part={1 - owed / total} tone="ok" />
        <Row gap={8} style={{ flexWrap: 'wrap' }}><Chip tone={licensed ? 'ok' : 'bad'} icon={licensed ? 'shield' : 'shieldx'}>{licensed ? 'Licensed lender' : "Not on SECP's list"}</Chip><Chip tone="mute">{loan.source === 'report' ? 'From your report' : 'Added by you'}</Chip></Row>
      </Card>
      {next ? (
        <Card style={{ borderWidth: 2, borderColor: next.days < 0 ? '#FBC6C6' : '#FFD98A' }}>
          <Row style={{ justifyContent: 'space-between' }}><T s={15} c={C.ink2}>Next payment</T><Chip tone={dueTone(next)} icon="clock">{whenDue(next.days)}</Chip></Row>
          <T s={26} w={800}>{rs(next.repayment.amount)}</T><T c={C.ink2}>{`Due ${formatDay(next.repayment.due)}`}</T>
          <Btn icon="tick" onPress={() => pay(loan.id, next.index)}>Mark as paid</Btn>
          <T s={14} c={C.ink2}>This only updates CrediTrack. It does not send money.</T>
        </Card>
      ) : <Card tone="ok"><Row><Icon n="check" c={C.emInk} /><T s={18} w={700} c={C.emInk}>All paid. Well done.</T></Row></Card>}
      {next && (
        <Card>
          <Row><Icon n="bell" c={C.ink2} /><T s={18} w={700}>{`Reminders for ${formatDay(next.repayment.due, false)}`}</T></Row>
          {reminders(next.repayment, today).map((r) => <Row key={r.label}><Icon n={r.sent ? 'check' : 'clock'} size={20} c={r.sent ? C.emInk : C.ink3} /><Grow><T>{r.label}</T></Grow><T s={14} c={C.ink2}>{formatDay(r.on, false)}</T></Row>)}
          <T s={14} c={C.ink2}>This is the plan. The prototype does not send notifications yet.</T>
        </Card>
      )}
      <Card>
        <T s={18} w={700}>All payments</T>
        {loan.repayments.map((r, i) => <Row key={i} style={{ paddingVertical: 4 }}><Icon n={r.paidOn ? 'check' : r.due < today ? 'alert' : 'cal'} c={r.paidOn ? C.emInk : r.due < today ? C.coralInk : C.ink3} /><Grow><T w={600}>{formatDay(r.due)}</T><T s={14} c={C.ink2}>{r.paidOn ? `Paid ${formatDay(r.paidOn, false)}` : r.due < today ? 'Late' : 'Not paid yet'}</T></Grow><T w={600}>{rs(r.amount)}</T></Row>)}
      </Card>
    </Screen>
  );
}
