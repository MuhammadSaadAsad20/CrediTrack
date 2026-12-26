import { useState } from 'react';
import { View } from 'react-native';
import { checkNewLoan } from '../logic/calculator';
import { LIMIT_ALL_APPS, LIMIT_PER_APP, rs } from '../logic/loans';
import { useStore } from '../state/store';
import { Bar, Card, Chip, digits, Field, Grow, Icon, Row, Screen, T, withCommas } from '../ui/kit';
import { LenderField } from '../ui/LenderField';
import { C, Tone } from '../ui/theme';

const LEVEL: Record<string, Tone> = { Low: 'ok', Moderate: 'warn', High: 'bad' };

export default function Calculator() {
  const { loans, today } = useStore();
  const [lender, setLender] = useState(''), [amount, setAmount] = useState(''), [days, setDays] = useState('30'), [fees, setFees] = useState('');
  const offer = { lender, amount: +digits(amount), days: +digits(days), fees: +digits(fees) };
  const ready = offer.amount > 0 && offer.days > 0 && fees !== '';
  const r = ready ? checkNewLoan(offer, loans, today) : null;
  const limit = (title: string, x: { after: number; ok: boolean }, max: number) => (
    <View style={{ gap: 8 }}><Row><Grow><T w={600}>{title}</T><T s={14} c={C.ink2}>{`${rs(x.after)} of ${rs(max)}`}</T></Grow><Chip tone={x.ok ? 'ok' : 'bad'} icon={x.ok ? 'check' : 'alert'}>{x.ok ? 'OK' : 'Over'}</Chip></Row><Bar part={x.after / max} tone={x.ok ? 'ok' : 'bad'} /></View>
  );
  return (
    <Screen title="Loan Calculator">
      <LenderField value={lender} onChange={setLender} />
      <Field label="Amount offered" prefix="Rs" placeholder="20,000" keyboardType="number-pad" value={amount} onChangeText={(t) => setAmount(withCommas(t))} maxLength={11} />
      <Row style={{ alignItems: 'flex-start' }}>
        <Grow><Field label="Days to repay" keyboardType="number-pad" value={days} onChangeText={(t) => setDays(digits(t).slice(0, 4))} /></Grow>
        <Grow><Field label="Interest and fees" prefix="Rs" placeholder="3,600" keyboardType="number-pad" value={fees} onChangeText={(t) => setFees(withCommas(t))} maxLength={11} /></Grow>
      </Row>
      {!r ? <T c={C.ink2}>Fill in the offer to see its true cost.</T> : (
        <>
          <Card style={{ backgroundColor: C.ink }}>
            <T s={15} c="#C4CEDC">You will pay back</T><T s={36} w={800} c="#fff">{rs(r.total)}</T>
            <Row><Grow><T s={14} c="#C4CEDC">Extra cost</T><T s={19} w={700} c="#fff">{rs(offer.fees)}</T></Grow><Grow><T s={14} c="#C4CEDC">Yearly rate</T><T s={19} w={700} c="#FFC94D">{`about ${Math.round(r.rate)}%`}</T></Grow></Row>
          </Card>
          <Card style={{ gap: 16 }}><T s={18} w={700}>SECP borrowing limits</T>{limit(lender.trim() ? `With ${lender.trim()}` : 'With this app', r.perApp, LIMIT_PER_APP)}{limit('All loan apps together', r.allApps, LIMIT_ALL_APPS)}</Card>
          <Card>
            <Row style={{ justifyContent: 'space-between' }}><T s={18} w={700}>New-loan Check</T><Chip tone={LEVEL[r.level]}>{`${r.level} risk`}</Chip></Row>
            {r.reasons.length ? r.reasons.map((x) => <Row key={x} style={{ alignItems: 'flex-start' }}><Icon n="alert" size={20} c={r.level === 'High' ? C.coralInk : C.amberInk} /><T style={{ flex: 1 }}>{x}</T></Row>) : <T c={C.ink2}>We found no warning signs in the loans you have added.</T>}
            {(r.late || !r.perApp.ok || !r.allApps.ok) && (
              <Row style={{ alignItems: 'flex-start', backgroundColor: C.emSoft, borderRadius: 14, padding: 12 }}><Icon n="bulb" c={C.emInk} /><T s={15} w={600} c={C.emInk} style={{ flex: 1 }}>
                {[r.late && `Pay ${r.late.loan.lender} first.`, (!r.perApp.ok || !r.allApps.ok) && (r.safeAmount ? `The limits leave you ${rs(r.safeAmount)} at most here.` : 'You are already at the limit here.')].filter(Boolean).join(' ')}
              </T></Row>
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}
