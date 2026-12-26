import { router } from 'expo-router';
import { useState } from 'react';
import { formatDay } from '../logic/dates';
import { useStore } from '../state/store';
import { Btn, Card, Grow, Icon, IconBox, Row, Screen, T } from '../ui/kit';
import { C } from '../ui/theme';

export default function Profile() {
  const { phone, report, signOut, clearData } = useStore();
  const [asking, setAsking] = useState(false);
  return (
    <Screen title="Profile" tabs>
      <Card><Row><IconBox n="user" tone="mute" /><Grow><T s={18} w={700}>{report?.name ?? 'Your account'}</T><T c={C.ink2}>{`+92 ${phone.slice(0, 3)} ${phone.slice(3)}`}</T></Grow></Row></Card>
      <Card onPress={() => router.push('/start')} label="Upload a new credit report"><Row><IconBox n="upload" tone="ok" /><Grow><T w={700}>{report ? 'Upload a new report' : 'Upload my credit report'}</T><T s={14} c={C.ink2}>{report ? `Last one: ${formatDay(report.date)}` : 'None added yet'}</T></Grow><Icon n="chevR" c={C.ink3} /></Row></Card>
      <Card><Row style={{ alignItems: 'flex-start' }}><IconBox n="lock" tone="info" /><Grow><T w={700}>How we protect you</T><T s={15} c={C.ink2}>PIN after 2 minutes or when you leave. A new code after 5 minutes. Your data stays on this device.</T></Grow></Row></Card>
      {asking ? (
        <Card tone="bad"><T w={700} c={C.coralInk}>Delete all loans and the report from this device?</T><Btn kind="danger" onPress={() => { clearData(); router.replace('/start'); }}>Yes, delete</Btn><Btn kind="ghost" onPress={() => setAsking(false)}>Keep them</Btn></Card>
      ) : <Btn kind="secondary" onPress={() => setAsking(true)}>Delete my data</Btn>}
      <Btn kind="secondary" icon="logout" onPress={() => signOut()}>Sign out</Btn>
    </Screen>
  );
}
