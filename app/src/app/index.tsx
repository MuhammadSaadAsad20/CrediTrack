import { Redirect } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useStore } from '../state/store';
import { Btn, Card, digits, Field, Icon, Logo, Row, Screen, T } from '../ui/kit';
import { PinPad } from '../ui/PinPad';
import { C } from '../ui/theme';

const newCode = () => String(Math.floor(100000 + Math.random() * 900000));
const cnicFormat = (s: string) => { const d = digits(s).slice(0, 13); return [d.slice(0, 5), d.slice(5, 12), d.slice(12)].filter(Boolean).join('-'); };

export default function SignIn() {
  const { signedIn, loans, notice, openAccount, signIn } = useStore();
  const [step, setStep] = useState<'details' | 'code' | 'pin' | 'pin2'>('details');
  const [phone, setPhone] = useState(''), [cnic, setCnic] = useState(''), [agree, setAgree] = useState(false);
  const [tried, setTried] = useState(false);
  const [code, setCode] = useState(''), [sent, setSent] = useState(''), [wrong, setWrong] = useState(0);
  const [first, setFirst] = useState(''), [mismatch, setMismatch] = useState(false);

  if (signedIn) return <Redirect href={loans.length ? '/home' : '/start'} />;

  const national = digits(phone).replace(/^(0092|92|0)/, '');
  const phoneOk = /^3\d{9}$/.test(national), cnicOk = digits(cnic).length === 13;
  const send = () => { setTried(true); if (phoneOk && cnicOk && agree) { setSent(newCode()); setCode(''); setWrong(0); setStep('code'); } };
  const verify = async (value: string) => {
    if (value !== sent) {
      setCode('');
      if (wrong >= 2) { setSent(newCode()); setWrong(0); } else setWrong(wrong + 1);
      return;
    }
    if (!(await openAccount(national))) setStep('pin');
  };

  // Keys stop React reusing one step's text box for the next, which would lose autofocus.
  if (step === 'code') return (
    <Screen key="code">
      <Logo size={52} />
      <T s={30} w={800} role="heading">Enter the 6-digit code</T>
      <T s={17} c={C.ink2}>{`Sent to +92 ${national.slice(0, 3)} ${national.slice(3)}`}</T>
      <Card tone="info"><Row style={{ alignItems: 'flex-start' }}><Icon n="sms" c={C.blueInk} /><View style={{ flex: 1 }}><T w={700} c={C.blueInk}>{`Demo code: ${sent}`}</T><T s={14} c={C.blueInk}>This prototype does not send real SMS yet.</T></View></Row></Card>
      <Field label="Code" value={code} autoFocus keyboardType="number-pad" autoComplete="one-time-code" maxLength={6} placeholder="6 digits"
        error={wrong ? 'That code is not right. Check it and try again.' : null}
        onChangeText={(t) => { const d = digits(t); setCode(d); if (d.length === 6) verify(d); }} />
      <Btn kind="ghost" onPress={() => { setSent(newCode()); setCode(''); setWrong(0); }}>Send a new code</Btn>
      <Btn kind="ghost" onPress={() => setStep('details')}>Change number</Btn>
    </Screen>
  );

  if (step === 'pin' || step === 'pin2') return (
    <Screen key="pin">
      <View style={{ alignItems: 'center', gap: 10, paddingTop: 20, paddingBottom: 10 }}>
        <Logo size={60} />
        <T s={26} w={800} role="heading">{step === 'pin' ? 'Create a 4-digit PIN' : 'Enter it once more'}</T>
        <T c={C.ink2} style={{ textAlign: 'center' }}>You will use it when the app locks.</T>
        {mismatch && step === 'pin' && <T w={600} c={C.coralInk} role="alert">The two PINs were different. Try again.</T>}
      </View>
      <PinPad key={step} onDone={(p) => { if (step === 'pin') { setFirst(p); setMismatch(false); setStep('pin2'); } else if (p === first) signIn(p); else { setMismatch(true); setStep('pin'); } }} />
    </Screen>
  );

  return (
    <Screen key="details">
      <Row><Logo /><T s={22} w={800}>CrediTrack</T></Row>
      <View style={{ gap: 6 }}>
        <T s={32} w={800} role="heading">Know your credit.{'\n'}Borrow safely.</T>
        <T s={17} c={C.ink2}>We send a new code every time you sign in.</T>
      </View>
      {notice && <Card tone="warn"><T w={600} c={C.amberInk} role="alert">{notice}</T></Card>}
      <Field label="Mobile number" prefix="+92" placeholder="300 1234567" keyboardType="phone-pad" value={phone} onChangeText={setPhone} maxLength={16} error={tried && !phoneOk ? 'Enter a mobile number like 300 1234567.' : null} />
      <Field label="CNIC number" placeholder="35202-1234567-1" keyboardType="number-pad" value={cnic} onChangeText={(t) => setCnic(cnicFormat(t))} hint="Demo: use a made-up number. It is not saved." error={tried && !cnicOk ? 'A CNIC has 13 digits.' : null} />
      <Pressable role="checkbox" aria-checked={agree} onPress={() => setAgree(!agree)} style={{ flexDirection: 'row', gap: 12, paddingVertical: 6 }}>
        <View style={{ width: 28, height: 28, borderRadius: 9, borderWidth: 2, borderColor: agree ? C.emBtn : tried ? C.coral : C.ink3, backgroundColor: agree ? C.emBtn : C.card, alignItems: 'center', justifyContent: 'center' }}>{agree && <Icon n="tick" size={18} c="#fff" />}</View>
        <View style={{ flex: 1 }}><T s={15} c={C.ink2}>I allow CrediTrack to read the credit report and loans I add, to show me my credit health.</T>{tried && !agree && <T s={14} w={600} c={C.coralInk} role="alert">Tick this box to continue.</T>}</View>
      </Pressable>
      <Btn onPress={send}>Send code</Btn>
    </Screen>
  );
}
