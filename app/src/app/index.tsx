import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { errorText, ltr, t } from '../i18n';
import { ApiError } from '../state/api';
import { useStore } from '../state/store';
import { Btn, Card, digits, Field, Icon, Logo, Row, Screen, Segmented, T } from '../ui/kit';
import { PinPad } from '../ui/PinPad';
import { C } from '../ui/theme';

const cnicFormat = (s: string) => { const d = digits(s).slice(0, 13); return [d.slice(0, 5), d.slice(5, 12), d.slice(12)].filter(Boolean).join('-'); };

export default function SignIn() {
  const { data, lang, setLang, notice, sendCode, verify, setPin, enter } = useStore();
  const [step, setStep] = useState<'details' | 'code' | 'pin' | 'pin2'>('details');
  const [phone, setPhone] = useState(''), [cnic, setCnic] = useState(''), [agree, setAgree] = useState(false);
  const [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const [code, setCode] = useState(''), [demoCode, setDemoCode] = useState<string | null>(null);
  const [first, setFirst] = useState(''), [mismatch, setMismatch] = useState(false);

  if (data) return <Redirect href={data.loans.length ? '/home' : '/start'} />;

  const national = digits(phone).replace(/^(0092|92|0)/, '');
  const phoneOk = /^3\d{9}$/.test(national), cnicOk = digits(cnic).length === 13;
  const run = async (f: () => Promise<void>) => {
    if (busy) return;
    setBusy(true); setError(null);
    try { await f(); } catch (e) { setError(e instanceof ApiError ? errorText(e.key, e.with_) : errorText('server')); } finally { setBusy(false); }
  };
  const send = () => { setTried(true); if (phoneOk && cnicOk && agree) run(async () => { setDemoCode((await sendCode(national, digits(cnic))).demoCode ?? null); setCode(''); setStep('code'); }); };
  const check = (value: string) => run(async () => {
    try { if (await verify(national, value)) setStep('pin'); else await enter(); } catch (e) { setCode(''); throw e; }
  });
  const pin = (p: string) => {
    if (step === 'pin') { setFirst(p); setMismatch(false); setStep('pin2'); return; }
    if (p !== first) { setMismatch(true); setStep('pin'); return; }
    run(async () => { if (await setPin(p)) await enter(); else setStep('pin'); });
  };
  const alert = error && <Card tone="bad"><T w={600} c={C.coralInk} role="alert">{error}</T></Card>;
  const waiting = <ActivityIndicator color={C.emBtn} style={{ height: 58 }} />;

  // Keys stop React reusing one step's text box for the next, which would lose autofocus.
  if (step === 'code') return (
    <Screen key="code">
      <Logo size={52} />
      <T s={30} w={800} role="heading">{t('Enter the 6-digit code')}</T>
      <T s={17} c={C.ink2}>{t('Sent to {phone}', { phone: `+92 ${national.slice(0, 3)} ${national.slice(3)}` })}</T>
      {demoCode && <Card tone="info"><Row style={{ alignItems: 'flex-start' }}><Icon n="sms" c={C.blueInk} /><View style={{ flex: 1 }}><T w={700} c={C.blueInk}>{t('Demo code: {code}', { code: demoCode })}</T><T s={14} c={C.blueInk}>{t('Demo mode shows the code here instead of sending an SMS.')}</T></View></Row></Card>}
      {alert}
      <Field label={t('Code')} value={code} autoFocus keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} placeholder={t('6 digits')}
        onChangeText={(v) => { const d = digits(v); setCode(d); if (d.length === 6) check(d); }} />
      {busy ? waiting : <Btn kind="ghost" onPress={send}>{t('Send a new code')}</Btn>}
      <Btn kind="ghost" onPress={() => { setError(null); setStep('details'); }}>{t('Change number')}</Btn>
    </Screen>
  );

  if (step === 'pin' || step === 'pin2') return (
    <Screen key="pin">
      <View style={{ alignItems: 'center', gap: 10, paddingTop: 20, paddingBottom: 10 }}>
        <Logo size={60} />
        <T s={26} w={800} role="heading">{step === 'pin' ? t('Create a 4-digit PIN') : t('Enter it once more')}</T>
        <T c={C.ink2} style={{ textAlign: 'center' }}>{t('You will use it when the app locks.')}</T>
        {mismatch && step === 'pin' && <T w={600} c={C.coralInk} role="alert">{t('The two PINs were different. Try again.')}</T>}
      </View>
      {busy ? waiting : <PinPad key={step} onDone={pin} />}
    </Screen>
  );

  return (
    <Screen key="details">
      <Row style={{ justifyContent: 'space-between' }}><Row><Logo /><T s={22} w={800}>CrediTrack</T></Row><View style={{ width: 164 }}><Segmented value={lang} onChange={setLang} options={[{ v: 'en', label: 'English' }, { v: 'ur', label: 'اردو' }]} /></View></Row>
      <View style={{ gap: 6 }}>
        <T s={32} w={800} role="heading">{t('Know your credit.')}{'\n'}{t('Borrow safely.')}</T>
        <T s={17} c={C.ink2}>{t('We send a new code every time you sign in.')}</T>
      </View>
      {notice && <Card tone="warn"><T w={600} c={C.amberInk} role="alert">{t(notice)}</T></Card>}
      <Field label={t('Mobile number')} prefix={ltr('+92')} placeholder="300 1234567" keyboardType="phone-pad" value={phone} onChangeText={setPhone} maxLength={16} error={tried && !phoneOk ? errorText('phone') : null} />
      <Field label={t('CNIC number')} placeholder="35202-1234567-1" keyboardType="number-pad" value={cnic} onChangeText={(v) => setCnic(cnicFormat(v))} hint={t('We keep only a scrambled copy that cannot be read back.')} error={tried && !cnicOk ? errorText('cnic') : null} />
      <Pressable role="checkbox" aria-checked={agree} onPress={() => setAgree(!agree)} style={{ flexDirection: 'row', gap: 12, paddingVertical: 6 }}>
        <View style={{ width: 28, height: 28, borderRadius: 9, borderWidth: 2, borderColor: agree ? C.emBtn : tried ? C.coral : C.ink3, backgroundColor: agree ? C.emBtn : C.card, alignItems: 'center', justifyContent: 'center' }}>{agree && <Icon n="tick" size={18} c="#fff" />}</View>
        <View style={{ flex: 1 }}><T s={15} c={C.ink2}>{t('I allow CrediTrack to read the credit report and loans I add, to show me my credit health.')}</T>{tried && !agree && <T s={14} w={600} c={C.coralInk} role="alert">{errorText('consent')}</T>}</View>
      </Pressable>
      {alert}
      {busy ? waiting : <Btn onPress={send}>{t('Send code')}</Btn>}
    </Screen>
  );
}
