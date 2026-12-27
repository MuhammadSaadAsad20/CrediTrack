import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { errorText, LEVEL_RISK, reasonText, t } from '../i18n';
import { Check, rs } from '../logic/loans';
import { api, ApiError } from '../state/api';
import { useData } from '../state/store';
import { Bar, Card, Mark, digits, Entry, Field, Grow, Icon, LEVEL_TONE, Row, Screen, T, withCommas } from '../ui/kit';
import { LenderField } from '../ui/LenderField';
import { C } from '../ui/theme';

export default function Calculator() {
  const data = useData();
  const [lender, setLender] = useState(''), [amount, setAmount] = useState(''), [days, setDays] = useState('30'), [fees, setFees] = useState('');
  const offer = { lender: lender.trim(), amount: +digits(amount), days: +digits(days), fees: +digits(fees) };
  const ready = offer.amount > 0 && offer.days > 0 && fees !== '';
  const key = ready ? JSON.stringify(offer) : null;
  const [answer, setAnswer] = useState<{ key: string; r?: Check; error?: string } | null>(null);
  // Asks again when the loans change too, because the limits depend on them.
  useEffect(() => {
    if (!key) return;
    let live = true;
    const timer = setTimeout(() => {
      api<Check>('POST', '/calculator', JSON.parse(key)).then((r) => ({ key, r }), (e) => ({ key, error: errorText(e instanceof ApiError ? e.key : 'server') })).then((a) => { if (live) setAnswer(a); });
    }, 400);
    return () => { live = false; clearTimeout(timer); };
  }, [key, data]);
  const fresh = answer && answer.key === key ? answer : null, r = fresh?.r;

  const limit = (title: string, x: Check['perApp']) => (
    <View style={{ gap: 8 }}><Row style={{ alignItems: 'flex-end' }}><Grow><T s={17} w={600}>{title}</T><T s={15} c={C.ink2}>{t('{a} of {b}', { a: rs(x.after), b: rs(x.max) })}</T></Grow><Mark tone={x.ok ? 'ok' : 'bad'} icon={x.ok ? 'check' : 'alert'}>{x.ok ? t('OK') : t('Over')}</Mark></Row><Bar part={x.after / (x.max || 1)} tone={x.ok ? 'ok' : 'bad'} /></View>
  );
  const over = r && (!r.perApp.ok || !r.allApps.ok);
  return (
    <Screen title={t('Loan Calculator')}>
      <LenderField value={lender} onChange={setLender} />
      <Field label={t('Amount offered')} prefix="Rs" placeholder="20,000" keyboardType="number-pad" value={amount} onChangeText={(v) => setAmount(withCommas(v))} maxLength={9} />
      <Row style={{ alignItems: 'flex-start' }}>
        <Grow><Field label={t('Days to repay')} keyboardType="number-pad" value={days} onChangeText={(v) => setDays(digits(v).slice(0, 3))} /></Grow>
        <Grow><Field label={t('Interest and fees')} prefix="Rs" placeholder="3,600" keyboardType="number-pad" value={fees} onChangeText={(v) => setFees(withCommas(v))} maxLength={9} /></Grow>
      </Row>
      {!ready ? <T c={C.ink2}>{t('Fill in the offer to see its true cost.')}</T> : !fresh ? <ActivityIndicator color={C.emBtn} style={{ height: 80 }} /> : !r ? <T w={600} c={C.coralInk} role="alert">{fresh.error}</T> : (
        <>
          <View>
            <Entry title={t('Amount offered')} amount={rs(offer.amount)} />
            <Entry title={t('Interest and fees')} amount={`+ ${rs(offer.fees)}`} />
            <Entry sum title={t('You will pay back')} amount={rs(r.total)} />
            <Entry title={t('Yearly rate')} amount={t('about {rate}', { rate: `${Math.round(r.rate)}%` })} tone={r.nano && !r.fees.ok ? 'bad' : undefined} />
          </View>
          {r.nano ? (
            <Card style={{ gap: 16 }}>
              <T s={20} w={700}>{t('SECP limits')}</T>
              {limit(offer.lender ? t('With {lender}', { lender: offer.lender }) : t('With this app'), r.perApp)}{limit(t('All loan apps together'), r.allApps)}{limit(t('Interest and fees'), r.fees)}
              <T s={15} c={C.ink2}>{t('Highest yearly rate for you: {cap}. Rules as reported in November 2026.', { cap: `${r.rateCap}%` })}</T>
            </Card>
          ) : <Card><T s={20} w={700}>{t('SECP limits')}</T><T c={C.ink2}>{t('SECP has small-loan limits, but this lender offers another kind of loan. Compare the yearly rate yourself.')}</T></Card>}
          <Card>
            <Row style={{ justifyContent: 'space-between' }}><T s={20} w={700}>{t('New-loan Check')}</T><Mark tone={LEVEL_TONE[r.level]}>{t(LEVEL_RISK[r.level])}</Mark></Row>
            {r.reasons.length ? r.reasons.map((x) => <Row key={x.key} style={{ alignItems: 'flex-start' }}><Icon n="alert" size={20} c={r.level === 'High' ? C.coralInk : C.amberInk} /><T style={{ flex: 1 }}>{reasonText(x.key, x.with)}</T></Row>) : <T c={C.ink2}>{t('We found no warning signs in the loans you have added.')}</T>}
            {(r.payFirst || over) && (
              <Row style={{ alignItems: 'flex-start', backgroundColor: C.emSoft, borderRadius: 14, padding: 16 }}><T s={17} w={600} c={C.emInk} style={{ flex: 1 }}>
                {[r.payFirst && t('Pay {lender} first.', { lender: r.payFirst }), over && (r.safeAmount ? t('The limits leave you {amount} at most here.', { amount: rs(r.safeAmount) }) : t('You are already at the limit here.'))].filter(Boolean).join(' ')}
              </T></Row>
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}
