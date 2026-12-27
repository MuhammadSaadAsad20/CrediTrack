import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, useFonts } from '@expo-google-fonts/inter';
import { NotoNastaliqUrdu_400Regular, NotoNastaliqUrdu_700Bold } from '@expo-google-fonts/noto-nastaliq-urdu';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ReactNode } from 'react';
import { Platform, Pressable, useWindowDimensions, View, ViewProps } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { t } from '../i18n';
import { StoreProvider, useStore } from '../state/store';
import { Icon, Row, T } from '../ui/kit';
import { LockScreen } from '../ui/LockScreen';
import { ReminderBanner } from '../ui/ReminderBanner';
import { C } from '../ui/theme';

/** On a laptop or projector, show the app at phone size instead of stretching it. */
function PhoneFrame({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  if (Platform.OS !== 'web' || width < 600) return <View style={{ flex: 1 }}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: '#DDE3EA', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 410, height: Math.min(height - 24, 870), borderRadius: 44, borderWidth: 10, borderColor: C.ink, overflow: 'hidden', backgroundColor: C.bg }}>{children}</View>
    </View>
  );
}

function Pages() {
  const { data, locked, lang, problem, dismiss } = useStore();
  const dir = lang === 'ur' ? 'rtl' : 'ltr';
  // `dir` is for browsers, `direction` for phones.
  return (
    <View {...({ dir, lang } as ViewProps)} style={{ flex: 1, ...(Platform.OS === 'web' ? {} : { direction: dir }) }}>
      {/* Hidden, not unmounted, so a half-filled form survives the PIN Lock. */}
      <View style={{ flex: 1, display: locked ? 'none' : 'flex' }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
          <Stack.Screen name="index" />
          <Stack.Protected guard={data !== null}>
            {['start', 'home', 'add', 'lender', 'calc', 'analyse', 'health', 'loan/[id]', 'profile'].map((n) => <Stack.Screen key={n} name={n} />)}
          </Stack.Protected>
        </Stack>
      </View>
      {locked && <LockScreen />}
      {Platform.OS === 'web' && data && <ReminderBanner data={data} locked={locked} />}
      {problem && (
        <View style={{ position: 'absolute', left: 16, right: 16, bottom: 24 }}>
          <Pressable role="button" aria-label={t('Close')} onPress={dismiss}>
            <Row style={{ backgroundColor: C.ink, borderRadius: 12, padding: 16 }}><Icon n="alert" c="#FFC94D" /><T w={600} c="#fff" role="alert" style={{ flex: 1 }}>{problem}</T><Icon n="x" c="#C4CEDC" /></Row>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export default function Layout() {
  const [loaded] = useFonts({ Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, NotoNastaliqUrdu_400Regular, NotoNastaliqUrdu_700Bold });
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <PhoneFrame><StoreProvider><Pages /></StoreProvider></PhoneFrame>
    </SafeAreaProvider>
  );
}
