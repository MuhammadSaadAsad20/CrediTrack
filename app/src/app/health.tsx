import { router } from 'expo-router';
import { formatDay } from '../logic/dates';
import { creditHealth, nextStep } from '../logic/health';
import { rs } from '../logic/loans';
import { useStore } from '../state/store';
import { Card, Chip, Grow, Icon, Row, Screen, T } from '../ui/kit';
import { C, Tone } from '../ui/theme';

const effect = (p: number): [Tone, string] => (p <= -10 ? ['bad', 'Hurting a lot'] : p < 0 ? ['warn', 'Hurting'] : ['ok', 'Helping']);

export default function Health() {
  const { loans, report, today } = useStore();
  const h = creditHealth(loans, today), step = nextStep(loans, today);
  if (!h) return <Screen title="Credit Health"><T>Add a loan to see your Credit Health.</T></Screen>;
  return (
    <Screen title="Credit Health">
      <Card style={{ backgroundColor: C.emInk }}><Row style={{ justifyContent: 'space-between' }}><T s={52} w={800} c="#fff">{h.score}<T s={20} c="#D5F5E8"> of 100</T></T><Chip tone="ok">{h.band}</Chip></Row></Card>
      <Card style={{ gap: 16 }}>
        <T s={18} w={700}>What is shaping it</T>
        {h.factors.map((f) => { const [tone, label] = effect(f.points); return <Row key={f.key}><Grow><T w={600}>{f.title}</T><T s={14} c={C.ink2}>{f.detail}</T></Grow><Chip tone={tone}>{label}</Chip></Row>; })}
      </Card>
      {step && step.after.score > h.score && (
        <Card tone="ok" onPress={() => router.push(`/loan/${step.due.loan.id}`)} label="Open the best next step">
          <Row style={{ alignItems: 'flex-start' }}><Icon n="bulb" c={C.emInk} /><Grow><T s={18} w={700} c={C.emInk}>Best next step</T><T c={C.emInk}>{`Pay ${step.due.loan.lender} ${rs(step.due.repayment.amount)}. Your Credit Health would go from ${h.score} to ${step.after.score} (${step.after.band}).`}</T></Grow></Row>
        </Card>
      )}
      <Card>
        <Row style={{ alignItems: 'flex-start' }}><Icon n="bank" c={C.ink2} /><Grow>{report ? <T w={600}>{`Official score: ${report.score} of ${report.scoreMax}`}</T> : <T w={600}>No official score yet</T>}
          <T s={14} c={C.ink2}>{report ? `${report.bureau}, ${formatDay(report.date)}` : 'Upload your credit report to see it.'}</T>
          <T s={14} c={C.ink2}>Credit Health is our own guide. Banks use the official score.</T></Grow></Row>
      </Card>
    </Screen>
  );
}
