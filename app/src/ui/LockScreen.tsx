import { View } from 'react-native';
import { MAX_PIN_TRIES } from '../logic/session';
import { useStore } from '../state/store';
import { Btn, Chip, Logo, T } from './kit';
import { PinPad } from './PinPad';
import { C } from './theme';

export function LockScreen() {
  const { unlock, signOut, pinTriesLeft, secondsToExpiry } = useStore();
  const left = `${Math.floor(secondsToExpiry / 60)}:${String(secondsToExpiry % 60).padStart(2, '0')}`;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, padding: 24, justifyContent: 'center', gap: 22 }}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <Logo size={60} />
        <T s={26} w={800} role="heading">Enter your PIN</T>
        <T c={C.ink2} style={{ textAlign: 'center' }}>CrediTrack locks after 2 minutes, or when you leave the app.</T>
        <Chip tone="warn" icon="clock">{`Session ends in ${left}`}</Chip>
        {pinTriesLeft < MAX_PIN_TRIES && <T w={600} c={C.coralInk} role="alert">{`Wrong PIN. ${pinTriesLeft} ${pinTriesLeft === 1 ? 'try' : 'tries'} left.`}</T>}
      </View>
      <PinPad onDone={unlock} />
      <Btn kind="ghost" onPress={() => signOut()}>Forgot PIN? Sign in with a code</Btn>
    </View>
  );
}
