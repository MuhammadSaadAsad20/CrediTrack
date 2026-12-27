import { router } from 'expo-router';
import { View } from 'react-native';
import { BAND, t } from '../i18n';
import { daysBetween, formatDay } from '../logic/dates';
import { dues, rs } from '../logic/loans';
import { useData } from '../state/store';
import { BAND_TONE, Btn, Card, dueTone, Gauge, Grow, Icon, Line, Row, Screen, T, whenDue } from '../ui/kit';
import { C, TONE } from '../ui/theme';

export default function Home() {
  const { loans, scores, health, borrower, today } = useData();
  const all = dues(loans, today), week = all.filter((d) => d.days <= 7);
  const sum = (ds: typeof all) => ds.reduce((a, d) => a + d.repayment.amount, 0), late = sum(all.filter((d) => d.days < 0));
  const score = scores[0], report = scores.find((s) => s.fromReport);
  const old = report && daysBetween(report.day, today) > 30;
  const rows = loans.map((loan) => ({ loan, next: all.find((d) => d.loan.id === loan.id), soon: sum(week.filter((d) => d.loan.id === loan.id)) }))
    .sort((a, b) => (a.next?.days ?? Infinity) - (b.next?.days ?? Infinity) || a.loan.id - b.loan.id);
  return (
    <Screen tabs cover={(
      <View style={{ gap: 18 }}>
        <View><T s={15} c={C.coverInk}>{t('Assalam-o-Alaikum')}</T><T s={20} w={700} c="#fff" role="heading">{borrower.name ?? t('Welcome')}</T></View>
        {loans.length > 0 && (
          <View>
            <T s={15} c={C.coverInk}>{t(week.length ? 'To pay this week' : 'Nothing to pay this week')}</T>
            {week.length > 0 && <T s={46} w={800} c="#fff">{rs(sum(week))}</T>}
            {late > 0 && <T w={600} c="#FFC2B8">{t('{amount} of this is late', { amount: rs(late) })}</T>}
          </View>
        )}
      </View>
    )}>
      {rows.length > 0 && (
        <View>
          {rows.map(({ loan, next, soon }, i) => (
            <Line key={loan.id} first={!i} label={t('Open {lender}', { lender: loan.lender })} title={loan.lender} onPress={() => router.push(`/loan/${loan.id}`)}
              note={<T s={15} w={next && next.days <= 3 ? 600 : 400} c={next ? (next.days <= 3 ? TONE[dueTone(next)].fg : C.ink2) : C.emInk}>{next ? whenDue(next.days) : t('Paid off')}</T>}
              end={next && <T s={18} w={700} num c={next.days < 0 ? C.coralInk : C.ink}>{rs(soon || next.repayment.amount)}</T>} />
          ))}
        </View>
      )}
      {health ? (
        <Card onPress={() => router.push('/health')} label={t('Credit Health {score} out of 100, {band}. See why.', { score: health.score, band: t(BAND[health.band]) })}>
          <Row style={{ justifyContent: 'space-between' }}><T s={20} w={700}>{t('Credit Health')}</T><Row gap={4}><T w={600} c={C.emInk}>{t('See why')}</T><Icon n="chevR" size={18} c={C.emInk} /></Row></Row>
          <View style={{ alignItems: 'center' }}>
            <Gauge value={health.score} />
            <View style={{ marginTop: -76, alignItems: 'center' }}><T s={56} w={800}>{health.score}</T><T s={17} w={700} c={TONE[BAND_TONE[health.band]].fg}>{t(BAND[health.band])}</T></View>
          </View>
          {score && <T s={15} c={C.ink2} style={{ textAlign: 'center' }}>{`${t('Official score {score} of {max}', { score: score.score, max: score.max })}\n${score.fromReport ? t('From your report, {date}', { date: formatDay(score.day) }) : t('Added by you, {date}', { date: formatDay(score.day) })}`}</T>}
        </Card>
      ) : (
        <View style={{ gap: 14, paddingTop: 12 }}><T s={22} w={700}>{t('Nothing to show yet')}</T><T c={C.ink2}>{t('Add your credit report or a loan to see your Credit Health.')}</T><Btn onPress={() => router.push('/start')}>{t('Add my credit')}</Btn></View>
      )}
      {old && <Card tone="warn" onPress={() => router.push('/start')} label={t('Upload a new report')}><Row><Grow><T w={600} c={C.amberInk}>{t('Your report is over a month old. Add a new one.')}</T></Grow><Icon n="chevR" size={18} c={C.amberInk} /></Row></Card>}
      <View>
        <Line icon="plus" title={t('Add Loan')} onPress={() => router.push('/add')} />
        <Line icon="calc" title={t('Loan Calculator')} note={t('What a new loan would really cost')} onPress={() => router.push('/calc')} />
        <Line icon="trend" title={t('Analyse')} note={t('Your risk of missing a payment, and why')} onPress={() => router.push('/analyse')} />
      </View>
    </Screen>
  );
}
