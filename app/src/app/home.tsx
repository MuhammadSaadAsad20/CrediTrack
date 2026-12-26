import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { daysBetween, formatDay } from '../logic/dates';
import { creditHealth } from '../logic/health';
import { dues, rs } from '../logic/loans';
import { useStore } from '../state/store';
import { Btn, Card, Chip, dueTone, Gauge, Grow, Icon, IconBox, Row, Screen, T, whenDue } from '../ui/kit';
import { C, SHADOW, Tone, TONE } from '../ui/theme';

export const BAND_TONE: Record<string, Tone> = { Weak: 'bad', Fair: 'warn', Good: 'ok', Strong: 'ok' };

export default function Home() {
  const { loans, report, today } = useStore();
  const all = dues(loans, today), week = all.filter((d) => d.days <= 7);
  const health = creditHealth(loans, today);
  const old = report && daysBetween(report.date, today) > 30;
  return (
    <Screen tabs>
      <Row><Grow><T s={15} c={C.ink2}>Assalam-o-Alaikum</T><T s={24} w={800} role="heading">{report?.name ?? 'Welcome'}</T></Grow></Row>
      {week.length > 0 && (
        <View style={{ gap: 10 }}>
          <Row style={{ justifyContent: 'space-between' }}><T s={18} w={700}>Upcoming dues</T><T s={15} c={C.ink2}><T s={15} w={700}>{rs(week.reduce((a, d) => a + d.repayment.amount, 0))}</T> this week</T></Row>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingBottom: 6 }}>
            {week.map((d) => (
              <Card key={d.loan.id + d.index} label={`${d.loan.lender}, ${rs(d.repayment.amount)}, ${whenDue(d.days)}`} onPress={() => router.push(`/loan/${d.loan.id}`)} style={[{ width: 164, padding: 14 }, d.days < 0 && { borderWidth: 2, borderColor: '#FBC6C6' }]}>
                <Chip tone={dueTone(d)} icon={d.days < 0 ? 'alert' : 'clock'}>{whenDue(d.days)}</Chip>
                <View><T s={15} w={600}>{d.loan.lender}</T><T s={21} w={800} c={d.days < 0 ? C.coralInk : C.ink}>{rs(d.repayment.amount)}</T></View>
              </Card>
            ))}
          </ScrollView>
        </View>
      )}
      {health ? (
        <Card onPress={() => router.push('/health')} label={`Credit Health ${health.score} out of 100, ${health.band}. See why.`}>
          <Row style={{ justifyContent: 'space-between' }}><T s={18} w={700}>Credit Health</T><Row gap={4}><T s={15} w={600} c={C.emInk}>See why</T><Icon n="chevR" size={18} c={C.emInk} /></Row></Row>
          <View style={{ alignItems: 'center' }}>
            <Gauge value={health.score} />
            <View style={{ marginTop: -66, alignItems: 'center', gap: 4 }}><T s={50} w={800}>{health.score}</T><Chip tone={BAND_TONE[health.band]}>{`${health.band} · out of 100`}</Chip></View>
          </View>
          {report && <Row style={{ borderTopWidth: 1, borderColor: C.line, paddingTop: 12 }}><Icon n="bank" c={C.ink2} /><Grow><T s={15} c={C.ink2}><T s={15} w={700}>{`Official score ${report.score}`}</T>{` of ${report.scoreMax}`}</T><T s={14} c={C.ink2}>{`From your report, ${formatDay(report.date)}`}</T></Grow></Row>}
        </Card>
      ) : (
        <Card><T s={20} w={700}>Nothing to show yet</T><T c={C.ink2}>Add your credit report or a loan to see your Credit Health.</T><Btn onPress={() => router.push('/start')}>Add my credit</Btn></Card>
      )}
      {old && <Card tone="warn" onPress={() => router.push('/start')} label="Upload a new report"><Row><Icon n="upload" c={C.amberInk} /><Grow><T w={600} c={C.amberInk}>Your report is over a month old. Add a new one.</T></Grow></Row></Card>}
      <Row style={{ alignItems: 'stretch' }}>
        {([['Add Loan', 'plus', 'ok', '/add'], ['Loan Calculator', 'calc', 'info', '/calc'], ['Analyse', 'sparkle', 'warn', '/analyse']] as const).map(([label, icon, tone, to]) => (
          <Pressable key={to} role="button" aria-label={label} onPress={() => router.push(to)} style={({ pressed }) => [{ flex: 1, backgroundColor: C.card, borderRadius: 22, paddingVertical: 16, paddingHorizontal: 6, alignItems: 'center', gap: 10, opacity: pressed ? 0.8 : 1 }, SHADOW]}>
            <IconBox n={icon} tone={tone} /><T s={15} w={600} style={{ textAlign: 'center' }}>{label}</T>
          </Pressable>
        ))}
      </Row>
      {loans.length > 0 && (
        <View style={{ gap: 10 }}>
          <T s={18} w={700}>All loans</T>
          {loans.map((l) => {
            const next = all.find((d) => d.loan.id === l.id);
            return (
              <Card key={l.id} onPress={() => router.push(`/loan/${l.id}`)} label={`Open ${l.lender}`} style={{ padding: 14 }}>
                <Row><IconBox n={next && next.days < 0 ? 'alert' : 'bank'} tone={next ? (next.days < 0 ? 'bad' : 'mute') : 'ok'} /><Grow><T w={700}>{l.lender}</T><T s={14} c={TONE.mute.fg}>{l.source === 'report' ? 'From your report' : 'Added by you'}</T></Grow><T s={14} w={600} c={next && next.days < 0 ? C.coralInk : C.ink2}>{next ? whenDue(next.days) : 'Paid off'}</T><Icon n="chevR" size={18} c={C.ink3} /></Row>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
