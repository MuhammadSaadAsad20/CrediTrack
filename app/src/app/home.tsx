import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { BAND, Key, t } from '../i18n';
import { daysBetween, formatDay } from '../logic/dates';
import { dues, rs } from '../logic/loans';
import { useData } from '../state/store';
import { BAND_TONE, Btn, Card, Chip, dueTone, Gauge, Grow, Icon, IconBox, Row, Screen, T, whenDue } from '../ui/kit';
import type { IconName } from '../ui/icons';
import { C, SHADOW, Tone, TONE } from '../ui/theme';

const ACTIONS: [Key, IconName, Tone, '/add' | '/calc' | '/analyse'][] = [['Add Loan', 'plus', 'ok', '/add'], ['Loan Calculator', 'calc', 'info', '/calc'], ['Analyse', 'sparkle', 'warn', '/analyse']];

export default function Home() {
  const { loans, scores, health, borrower, today } = useData();
  const all = dues(loans, today), week = all.filter((d) => d.days <= 7);
  const score = scores[0], report = scores.find((s) => s.fromReport);
  const old = report && daysBetween(report.day, today) > 30;
  return (
    <Screen tabs>
      <Row><Grow><T s={15} c={C.ink2}>{t('Assalam-o-Alaikum')}</T><T s={24} w={800} role="heading">{borrower.name ?? t('Welcome')}</T></Grow></Row>
      {week.length > 0 && (
        <View style={{ gap: 10 }}>
          <Row style={{ justifyContent: 'space-between' }}><T s={18} w={700}>{t('Upcoming dues')}</T><T s={15} c={C.ink2}>{t('{amount} this week', { amount: rs(week.reduce((a, d) => a + d.repayment.amount, 0)) })}</T></Row>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 20, paddingBottom: 6 }}>
            {week.map((d) => (
              <Card key={d.repayment.id} label={`${d.loan.lender}, ${rs(d.repayment.amount)}, ${whenDue(d.days)}`} onPress={() => router.push(`/loan/${d.loan.id}`)} style={[{ width: 164, padding: 14 }, d.days < 0 && { borderWidth: 2, borderColor: '#FBC6C6' }]}>
                <Chip tone={dueTone(d)} icon={d.days < 0 ? 'alert' : 'clock'}>{whenDue(d.days)}</Chip>
                <View><T s={15} w={600}>{d.loan.lender}</T><T s={21} w={800} c={d.days < 0 ? C.coralInk : C.ink}>{rs(d.repayment.amount)}</T></View>
              </Card>
            ))}
          </ScrollView>
        </View>
      )}
      {health ? (
        <Card onPress={() => router.push('/health')} label={t('Credit Health {score} out of 100, {band}. See why.', { score: health.score, band: t(BAND[health.band]) })}>
          <Row style={{ justifyContent: 'space-between' }}><T s={18} w={700}>{t('Credit Health')}</T><Row gap={4}><T s={15} w={600} c={C.emInk}>{t('See why')}</T><Icon n="chevR" size={18} c={C.emInk} /></Row></Row>
          <View style={{ alignItems: 'center' }}>
            <Gauge value={health.score} />
            <View style={{ marginTop: -66, alignItems: 'center', gap: 4 }}><T s={50} w={800}>{health.score}</T><Chip tone={BAND_TONE[health.band]}>{t('{band} · out of 100', { band: t(BAND[health.band]) })}</Chip></View>
          </View>
          {score && <Row style={{ borderTopWidth: 1, borderColor: C.line, paddingTop: 12 }}><Icon n="bank" c={C.ink2} /><Grow><T s={15} w={700} c={C.ink2}>{t('Official score {score} of {max}', { score: score.score, max: score.max })}</T><T s={14} c={C.ink2}>{score.fromReport ? t('From your report, {date}', { date: formatDay(score.day) }) : t('Added by you, {date}', { date: formatDay(score.day) })}</T></Grow></Row>}
        </Card>
      ) : (
        <Card><T s={20} w={700}>{t('Nothing to show yet')}</T><T c={C.ink2}>{t('Add your credit report or a loan to see your Credit Health.')}</T><Btn onPress={() => router.push('/start')}>{t('Add my credit')}</Btn></Card>
      )}
      {old && <Card tone="warn" onPress={() => router.push('/start')} label={t('Upload a new report')}><Row><Icon n="upload" c={C.amberInk} /><Grow><T w={600} c={C.amberInk}>{t('Your report is over a month old. Add a new one.')}</T></Grow></Row></Card>}
      <Row style={{ alignItems: 'stretch' }}>
        {ACTIONS.map(([label, icon, tone, to]) => (
          <Pressable key={to} role="button" aria-label={t(label)} onPress={() => router.push(to)} style={({ pressed }) => [{ flex: 1, backgroundColor: C.card, borderRadius: 22, paddingVertical: 16, paddingHorizontal: 6, alignItems: 'center', gap: 10, opacity: pressed ? 0.8 : 1 }, SHADOW]}>
            <IconBox n={icon} tone={tone} /><T s={15} w={600} style={{ textAlign: 'center' }}>{t(label)}</T>
          </Pressable>
        ))}
      </Row>
      {loans.length > 0 && (
        <View style={{ gap: 10 }}>
          <T s={18} w={700}>{t('All loans')}</T>
          {loans.map((l) => {
            const next = all.find((d) => d.loan.id === l.id);
            return (
              <Card key={l.id} onPress={() => router.push(`/loan/${l.id}`)} label={t('Open {lender}', { lender: l.lender })} style={{ padding: 14 }}>
                <Row><IconBox n={next && next.days < 0 ? 'alert' : 'bank'} tone={next ? (next.days < 0 ? 'bad' : 'mute') : 'ok'} /><Grow><T w={700}>{l.lender}</T><T s={14} c={TONE.mute.fg}>{l.source === 'report' ? t('From your report') : t('Added by you')}</T></Grow><T s={14} w={600} c={next && next.days < 0 ? C.coralInk : C.ink2}>{next ? whenDue(next.days) : t('Paid off')}</T><Icon n="chevR" size={18} c={C.ink3} /></Row>
              </Card>
            );
          })}
        </View>
      )}
    </Screen>
  );
}
