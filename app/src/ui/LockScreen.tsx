import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { errorText, t } from '../i18n';
import { askFinger, canUseFinger } from '../platform/finger';
import { MAX_PIN_TRIES } from '../state/session';
import { useStore } from '../state/store';
import { Btn, Chip, Logo, T } from './kit';
import { PinPad } from './PinPad';
import { C } from './theme';

export function LockScreen() {
  const { unlock, unlockByFinger, forgotPin, pinTriesLeft, secondsToExpiry } = useStore();
  const [finger, setFinger] = useState(false);
  useEffect(() => { canUseFinger().then(setFinger); }, []);
  const left = `${Math.floor(secondsToExpiry / 60)}:${String(secondsToExpiry % 60).padStart(2, '0')}`;
  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ flexGrow: 1, padding: 24, justifyContent: 'center', gap: 22 }}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Logo size={60} />
        <T s={26} w={800} role="heading">{t('Enter your PIN')}</T>
        <T c={C.ink2} style={{ textAlign: 'center' }}>{t('CrediTrack locks after 2 minutes, or when you leave the app.')}</T>
        <Chip tone="warn" icon="clock">{t('Session ends in {time}', { time: left })}</Chip>
        {pinTriesLeft < MAX_PIN_TRIES && <T w={600} c={C.coralInk} role="alert">{errorText('pin_wrong', { left: pinTriesLeft })}</T>}
      </View>
      <PinPad onDone={unlock} />
      {finger && <Btn kind="secondary" icon="lock" onPress={async () => { if (await askFinger(t('Unlock CrediTrack'))) unlockByFinger(); }}>{t('Use fingerprint or face')}</Btn>}
      <Btn kind="ghost" onPress={forgotPin}>{t('Forgot PIN? Sign in with a code')}</Btn>
    </ScrollView>
  );
}
