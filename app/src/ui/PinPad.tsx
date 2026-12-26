import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { Icon, Row, T } from './kit';
import { C, SHADOW } from './theme';

/** Four-digit keypad. Clears itself and calls `onDone` after the fourth digit. */
export function PinPad({ onDone }: { onDone: (pin: string) => void }) {
  const [count, setCount] = useState(0);
  // A ref, so two quick taps before a redraw both count.
  const typed = useRef('');
  const press = (k: string) => {
    const next = k === 'back' ? typed.current.slice(0, -1) : typed.current + k;
    typed.current = next.length === 4 ? '' : next;
    setCount(typed.current.length);
    if (next.length === 4) onDone(next);
  };
  // No dependency list: the listener must always call the newest onDone.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const key = (e: KeyboardEvent) => { if (/^\d$/.test(e.key)) press(e.key); else if (e.key === 'Backspace') press('back'); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  });
  return (
    <View style={{ gap: 28 }}>
      <View aria-label={`${count} of 4 digits entered`} style={{ flexDirection: 'row', gap: 18, justifyContent: 'center' }}>
        {[0, 1, 2, 3].map((i) => <View key={i} style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: C.em, backgroundColor: i < count ? C.em : 'transparent' }} />)}
      </View>
      <View style={{ gap: 12 }}>
        {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['', '0', 'back']].map((r, i) => (
          <Row key={i}>
            {r.map((k, j) => k === '' ? <View key={j} style={{ flex: 1 }} /> : (
              <Pressable key={j} role="button" aria-label={k === 'back' ? 'Delete' : k} onPress={() => press(k)} style={({ pressed }) => [{ flex: 1, height: 64, borderRadius: 18, backgroundColor: pressed ? C.emSoft : C.card, alignItems: 'center', justifyContent: 'center' }, SHADOW]}>
                {k === 'back' ? <Icon n="back" size={26} /> : <T s={26} w={600}>{k}</T>}
              </Pressable>
            ))}
          </Row>
        ))}
      </View>
    </View>
  );
}
