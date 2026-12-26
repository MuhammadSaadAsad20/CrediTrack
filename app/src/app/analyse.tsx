import { router } from 'expo-router';
import { useState } from 'react';
import { Key, LEVEL, ltr, reasonText, t } from '../i18n';
import { formatDay } from '../logic/dates';
import { Event, rs } from '../logic/loans';
import { useData } from '../state/store';
import { HealthChart } from '../ui/HealthChart';
import type { IconName } from '../ui/icons';
import { Bar, Btn, Card, Chip, Grow, Icon, LEVEL_TONE, Row, Screen, T } from '../ui/kit';
import { C, TONE, Tone } from '../ui/theme';

const EVENT: Record<Event['kind'], [IconName, Tone, Key]> = {
  taken: ['bank', 'info', 'Took {amount} from {lender}'],
  paid: ['check', 'ok', 'Paid {lender} {amount} on time'],
  paid_late: ['clock', 'warn', 'Paid {lender} {amount}, {days} days late'],
  missed: ['alert', 'bad', 'Missed {lender} {amount}'],
};
const SHORT = 5;

export default function Analyse() {
  const { risk, cycle, history, timeline, loans } = useData();
  const [all, setAll] = useState(false);
  if (!loans.length) return <Screen title={t('Analyse')}><Card><T s={20} w={700}>{t('No loans to analyse')}</T><T c={C.ink2}>{t('Add a report or a loan first.')}</T><Btn onPress={() => router.push('/start')}>{t('Add my credit')}</Btn></Card></Screen>;
  return (
    <Screen title={t('Analyse')}>
      {risk ? (
        <>
          <Card>
            <T s={16} w={600} c={C.ink2}>{t('Missed-payment risk, next 30 days')}</T>
            <Row><T s={46} w={800} c={TONE[LEVEL_TONE[risk.level]].fg}>{ltr(`${risk.percent}%`)}</T><Chip tone={LEVEL_TONE[risk.level]}>{t(LEVEL[risk.level])}</Chip></Row>
            <Bar part={risk.percent / 100} tone={LEVEL_TONE[risk.level]} />
            <Row style={{ alignItems: 'flex-start' }}><Icon n="info" size={18} c={C.ink3} /><T s={14} c={C.ink2} style={{ flex: 1 }}>{t('An AI estimate, trained on simulated borrowers. A guide, not a promise.')}</T></Row>
          </Card>
          <Card style={{ gap: 14 }}>
            <T s={18} w={700}>{t('Why')}</T>
            <T s={14} c={C.ink2}>{t('A typical borrower starts at {typical}. Your loans move it:', { typical: `${risk.typical}%` })}</T>
            {risk.reasons.map((r) => (
              <Row key={r.key}><Icon n={r.points > 0 ? 'trend' : 'check'} c={r.points > 0 ? C.coralInk : C.emInk} /><Grow><T>{reasonText(r.key, r.with)}</T></Grow><T w={700} c={r.points > 0 ? C.coralInk : C.emInk}>{ltr(r.points > 0 ? `+${r.points}` : `−${-r.points}`)}</T></Row>
            ))}
            {!risk.reasons.length && <T c={C.ink2}>{t('Nothing stands out in your loans.')}</T>}
          </Card>
        </>
      ) : <Card tone="ok"><Row><Icon n="check" c={C.emInk} /><T s={18} w={700} c={C.emInk} style={{ flex: 1 }}>{t('Every loan is paid, so there is nothing to miss.')}</T></Row></Card>}
      {cycle && (
        <Card tone="warn">
          <Row><Icon n="cycle" c={C.amberInk} /><T s={18} w={700} c={C.amberInk} style={{ flex: 1 }}>{t('This looks like a debt cycle')}</T></Row>
          <T c={C.amberInk}>{t('You borrowed from {newer} on {taken}. Your {older} payment was due on {due}.', { newer: cycle.newer, taken: formatDay(cycle.taken, false), older: cycle.older, due: formatDay(cycle.due, false) })}</T>
          <T w={600} c={C.amberInk}>{t('Pay off {lender} before you take any new loan.', { lender: cycle.newer })}</T>
        </Card>
      )}
      <Card><T s={18} w={700}>{t('Credit Health over 6 months')}</T><HealthChart history={history} /></Card>
      <Card style={{ gap: 14 }}>
        <T s={18} w={700}>{t('Your credit history')}</T>
        {(all ? timeline : timeline.slice(0, SHORT)).map((e, i) => {
          const [icon, tone, text] = EVENT[e.kind];
          return <Row key={i} style={{ alignItems: 'flex-start' }}><Icon n={icon} c={TONE[tone].fg} /><Grow><T w={600}>{t(text, { lender: e.lender, amount: rs(e.amount), days: e.days })}</T><T s={14} c={C.ink2}>{formatDay(e.day)}</T></Grow></Row>;
        })}
        {timeline.length > SHORT && <Btn kind="ghost" onPress={() => setAll(!all)}>{all ? t('Show less') : t('Show all {n}', { n: timeline.length })}</Btn>}
      </Card>
    </Screen>
  );
}
