import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { BAND, healthText, Key, ltr, t } from '../i18n';
import { Day, formatDay } from '../logic/dates';
import { rs } from '../logic/loans';
import { useData, useStore } from '../state/store';
import { Btn, Card, Chip, DateField, digits, Field, Grow, Icon, Row, Screen, Segmented, T } from '../ui/kit';
import { C, Tone } from '../ui/theme';

const effect = (p: number): [Tone, Key] => (p <= -10 ? ['bad', 'Hurting a lot'] : p < 0 ? ['warn', 'Hurting'] : ['ok', 'Helping']);

function ScoreForm({ done }: { done: () => void }) {
  const { act } = useStore(), { today } = useData();
  const [bureau, setBureau] = useState<'Tasdeeq' | 'DataCheck'>('Tasdeeq'), [day, setDay] = useState<Day | null>(today);
  const [score, setScore] = useState(''), [max, setMax] = useState(''), [tried, setTried] = useState(false);
  const bad = !score || !max || +max < 1 || +max > 1000 || +score > +max, badDay = !day || day > today;
  const save = async () => { setTried(true); if (!bad && !badDay && (await act('POST', '/scores', { bureau, day, score: +score, max: +max }))) done(); };
  return (
    <View style={{ gap: 14 }}>
      <Segmented value={bureau} onChange={setBureau} options={[{ v: 'Tasdeeq', label: 'Tasdeeq' }, { v: 'DataCheck', label: 'DataCheck' }]} />
      <Row style={{ alignItems: 'flex-start' }}>
        <Grow><Field label={t('Score')} keyboardType="number-pad" value={score} onChangeText={(v) => setScore(digits(v).slice(0, 4))} /></Grow>
        <Grow><Field label={t('Out of')} keyboardType="number-pad" value={max} onChangeText={(v) => setMax(digits(v).slice(0, 4))} /></Grow>
      </Row>
      {tried && bad && <T s={14} w={600} c={C.coralInk} role="alert">{t('Copy both numbers from your report. The score cannot be above the highest.')}</T>}
      <DateField label={t('Date on the report')} value={day} onChange={setDay} error={tried && badDay ? t('This date is in the future.') : null} />
      <Btn onPress={save}>{t('Save score')}</Btn>
    </View>
  );
}

export default function Health() {
  const { health: h, nextStep: step, scores } = useData();
  const [adding, setAdding] = useState(false);
  return (
    <Screen title={t('Credit Health')}>
      {h ? (
        <>
          <Card style={{ backgroundColor: C.emInk }}><Row style={{ justifyContent: 'space-between' }}><T s={52} w={800} c="#fff">{h.score}<T s={20} c="#D5F5E8">{' / 100'}</T></T><Chip tone="ok">{t(BAND[h.band])}</Chip></Row></Card>
          <Card style={{ gap: 16 }}>
            <T s={18} w={700}>{t('What is shaping it')}</T>
            {h.factors.some((f) => f.key === 'late') && <T s={14} c={C.ink2}>{t('It cannot go above Fair while a payment is late.')}</T>}
            {h.factors.map((f) => { const [tone, label] = effect(f.points), [title, detail] = healthText(f.key, f.with); return <Row key={f.key}><Grow><T w={600}>{title}</T><T s={14} c={C.ink2}>{detail}</T></Grow><Chip tone={tone}>{t(label)}</Chip></Row>; })}
          </Card>
          {step && (
            <Card tone="ok" onPress={() => router.push(`/loan/${step.loanId}`)} label={t('Open the best next step')}>
              <Row style={{ alignItems: 'flex-start' }}><Icon n="bulb" c={C.emInk} /><Grow><T s={18} w={700} c={C.emInk}>{t('Best next step')}</T><T c={C.emInk}>{t(step.score > h.score ? 'Pay {lender} {amount}. Your Credit Health would go from {from} to {to} ({band}).' : 'Pay {lender} {amount}. Your Credit Health can rise once nothing is late.', { lender: step.lender, amount: rs(step.amount), from: h.score, to: step.score, band: t(BAND[step.band]) })}</T></Grow></Row>
            </Card>
          )}
        </>
      ) : <T>{t('Add a loan to see your Credit Health.')}</T>}
      <Card style={{ gap: 14 }}>
        <Row style={{ alignItems: 'flex-start' }}><Icon n="bank" c={C.ink2} /><Grow><T s={18} w={700}>{t('Official score')}</T><T s={14} c={C.ink2}>{t('Credit Health is our own guide. Banks use the official score.')}</T></Grow></Row>
        {!scores.length && <T c={C.ink2}>{t('No official score yet. Upload your report, or add the score yourself.')}</T>}
        {scores.map((s) => {
          // The last score from the same bureau on the same scale; others cannot be compared.
          const before = scores.find((o) => o.bureau === s.bureau && o.max === s.max && o.day < s.day), change = before ? s.score - before.score : 0;
          return (
            <Row key={`${s.bureau}${s.day}`}>
              <Grow><T w={700}>{ltr(`${s.score} / ${s.max}`)}</T><T s={14} c={C.ink2}>{`${s.bureau} · ${formatDay(s.day)}`}</T></Grow>
              {before && <Chip tone={change > 0 ? 'ok' : change < 0 ? 'bad' : 'mute'}>{change ? (change > 0 ? t('Up {n}', { n: change }) : t('Down {n}', { n: -change })) : t('No change')}</Chip>}
            </Row>
          );
        })}
        {adding ? <ScoreForm done={() => setAdding(false)} /> : <Btn kind="ghost" icon="plus" onPress={() => setAdding(true)}>{t('Add a score myself')}</Btn>}
      </Card>
    </Screen>
  );
}
