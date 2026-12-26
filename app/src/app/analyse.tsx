import { router } from 'expo-router';
import { formatDay } from '../logic/dates';
import { findDebtCycle } from '../logic/loans';
import { missedPaymentRisk } from '../logic/risk';
import { useStore } from '../state/store';
import { Bar, Btn, Card, Chip, Grow, Icon, Row, Screen, T } from '../ui/kit';
import { C, Tone } from '../ui/theme';

const LEVEL: Record<string, Tone> = { Low: 'ok', Moderate: 'warn', High: 'bad' };

export default function Analyse() {
  const { loans, today } = useStore();
  const risk = missedPaymentRisk(loans, today), cycle = findDebtCycle(loans);
  if (!risk) return <Screen title="Analyse"><Card><T s={20} w={700}>No open loans to analyse</T><T c={C.ink2}>Add a report or a loan first.</T><Btn onPress={() => router.push('/start')}>Add my credit</Btn></Card></Screen>;
  return (
    <Screen title="Analyse">
      <Card>
        <T s={16} w={600} c={C.ink2}>Missed-payment risk</T>
        <Row><T s={46} w={800} c={{ Low: C.emInk, Moderate: C.amberInk, High: C.coralInk }[risk.level]}>{`${risk.percent}%`}</T><Chip tone={LEVEL[risk.level]}>{risk.level}</Chip></Row>
        <Bar part={risk.percent / 100} tone={LEVEL[risk.level]} />
        <Row style={{ alignItems: 'flex-start' }}><Icon n="info" size={18} c={C.ink3} /><T s={14} c={C.ink2} style={{ flex: 1 }}>Prototype estimate from fixed rules. The trained AI model will replace it.</T></Row>
      </Card>
      <Card style={{ gap: 14 }}>
        <T s={18} w={700}>Why</T>
        {risk.reasons.map((r) => (
          <Row key={r.text}><Icon n={r.points > 0 ? 'trend' : 'check'} c={r.points > 0 ? C.coralInk : C.emInk} /><Grow><T>{r.text}</T></Grow><T w={700} c={r.points > 0 ? C.coralInk : C.emInk}>{r.points > 0 ? `+${r.points}` : `−${-r.points}`}</T></Row>
        ))}
        {!risk.reasons.length && <T c={C.ink2}>Nothing stands out in your loans.</T>}
      </Card>
      {cycle && (
        <Card tone="warn">
          <Row><Icon n="cycle" c={C.amberInk} /><T s={18} w={700} c={C.amberInk}>This looks like a debt cycle</T></Row>
          <T c={C.amberInk}>{`You borrowed from ${cycle.newer.lender} on ${formatDay(cycle.newer.taken, false)}. Your ${cycle.older.lender} payment was due on ${formatDay(cycle.repayment.due, false)}.`}</T>
          <T w={600} c={C.amberInk}>{`Pay off ${cycle.newer.lender} before you take any new loan.`}</T>
        </Card>
      )}
    </Screen>
  );
}
