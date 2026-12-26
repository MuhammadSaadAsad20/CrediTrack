import { Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold, useFonts } from '@expo-google-fonts/inter';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ReactNode } from 'react';
import { Platform, useWindowDimensions, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from '../state/store';
import { LockScreen } from '../ui/LockScreen';
import { C } from '../ui/theme';

/** On a laptop or projector, show the app at phone size instead of stretching it. */
function PhoneFrame({ children }: { children: ReactNode }) {
  const { width, height } = useWindowDimensions();
  if (Platform.OS !== 'web' || width < 600) return <View style={{ flex: 1 }}>{children}</View>;
  return (
    <View style={{ flex: 1, backgroundColor: '#D9F3E7', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 416, height: Math.min(height - 24, 870), borderRadius: 48, borderWidth: 13, borderColor: C.ink, overflow: 'hidden', backgroundColor: C.bg }}>{children}</View>
    </View>
  );
}

function Pages() {
  const { signedIn, locked } = useStore();
  return (
    <View style={{ flex: 1 }}>
      {/* Hidden, not unmounted, so a half-filled form survives the PIN Lock. */}
      <View style={{ flex: 1, display: locked ? 'none' : 'flex' }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.bg } }}>
          <Stack.Screen name="index" />
          <Stack.Protected guard={signedIn}>
            {['start', 'home', 'add', 'lender', 'calc', 'analyse', 'health', 'loan/[id]', 'profile'].map((n) => <Stack.Screen key={n} name={n} />)}
          </Stack.Protected>
        </Stack>
      </View>
      {locked && <LockScreen />}
    </View>
  );
}

export default function Layout() {
  const [loaded] = useFonts({ Inter_400Regular, Inter_600SemiBold, Inter_700Bold, Inter_800ExtraBold });
  if (!loaded) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <PhoneFrame><StoreProvider><Pages /></StoreProvider></PhoneFrame>
    </SafeAreaProvider>
  );
}
