import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { ltr, t } from '../i18n';
import { formatDay } from '../logic/dates';
import { useData, useStore } from '../state/store';
import { Btn, Card, Grow, Icon, IconBox, Row, Screen, Segmented, T } from '../ui/kit';
import { PinPad } from '../ui/PinPad';
import { C } from '../ui/theme';

function ChangePin({ done }: { done: (changed: boolean) => void }) {
  const { act } = useStore();
  const [step, setStep] = useState<'old' | 'new' | 'again'>('old'), [first, setFirst] = useState(''), [mismatch, setMismatch] = useState(false);
  const next = async (pin: string) => {
    if (step === 'old') { if (await act('POST', '/me/unlock', { pin })) setStep('new'); } else if (step === 'new') { setFirst(pin); setMismatch(false); setStep('again'); } else if (pin !== first) { setMismatch(true); setStep('new'); } else if (await act('POST', '/me/pin', { pin })) done(true);
  };
  return (
    <Card style={{ gap: 18 }}>
      <View style={{ alignItems: 'center' }}><T s={18} w={700}>{step === 'old' ? t('Enter your current PIN') : step === 'new' ? t('Choose a new PIN') : t('Enter it once more')}</T>{mismatch && step === 'new' && <T w={600} c={C.coralInk} role="alert">{t('The two PINs were different. Try again.')}</T>}</View>
      <PinPad key={step} onDone={next} />
      <Btn kind="ghost" onPress={() => done(false)}>{t('Cancel')}</Btn>
    </Card>
  );
}

export default function Profile() {
  const { lang, setLang, signOut, deleteAccount } = useStore(), { borrower, scores } = useData();
  const [open, setOpen] = useState<'pin' | 'delete' | null>(null), [busy, setBusy] = useState(false), [changed, setChanged] = useState(false);
  const report = scores.find((s) => s.fromReport);
  return (
    <Screen title={t('Profile')} tabs>
      <Card><Row><IconBox n="user" tone="mute" /><Grow><T s={18} w={700}>{borrower.name ?? t('Your account')}</T><T c={C.ink2}>{ltr(`+92 ${borrower.phone.slice(0, 3)} ${borrower.phone.slice(3)}`)}</T></Grow></Row></Card>
      <Card onPress={() => router.push('/start')} label={t('Upload a new report')}><Row><IconBox n="upload" tone="ok" /><Grow><T w={700}>{report ? t('Upload a new report') : t('Upload my credit report')}</T><T s={14} c={C.ink2}>{report ? t('Last one: {date}', { date: formatDay(report.day) }) : t('None added yet')}</T></Grow><Icon n="chevR" c={C.ink3} /></Row></Card>
      <Card><T w={700}>{t('Language')}</T><Segmented value={lang} onChange={setLang} options={[{ v: 'en', label: 'English' }, { v: 'ur', label: 'اردو' }]} /></Card>
      <Card><Row style={{ alignItems: 'flex-start' }}><IconBox n="lock" tone="info" /><Grow><T w={700}>{t('How we protect you')}</T><T s={15} c={C.ink2}>{t('The app locks after 2 minutes or when you leave, and signs out after 5. We keep your PIN and CNIC only in scrambled form.')}</T></Grow></Row>
        {changed && open !== 'pin' && <T w={600} c={C.emInk} role="alert">{t('Your PIN is changed.')}</T>}
      </Card>
      {open === 'pin' ? <ChangePin done={(ok) => { setChanged(ok); setOpen(null); }} /> : <Btn kind="secondary" icon="lock" onPress={() => { setChanged(false); setOpen('pin'); }}>{t('Change PIN')}</Btn>}
      <Btn kind="secondary" icon="logout" onPress={() => signOut()}>{t('Sign out')}</Btn>
      {open === 'delete' ? (
        <Card tone="bad"><T w={700} c={C.coralInk}>{t('Delete your account, loans, scores and history? This cannot be undone.')}</T>
          {busy ? <ActivityIndicator color={C.coralInk} style={{ height: 58 }} /> : <Btn kind="danger" onPress={async () => { setBusy(true); await deleteAccount(); setBusy(false); }}>{t('Yes, delete')}</Btn>}
          <Btn kind="ghost" onPress={() => setOpen(null)}>{t('Keep them')}</Btn></Card>
      ) : <Btn kind="ghost" onPress={() => setOpen('delete')}>{t('Delete my account')}</Btn>}
    </Screen>
  );
}
