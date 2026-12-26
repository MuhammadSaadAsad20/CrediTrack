import { router, usePathname } from 'expo-router';
import { isValidElement, ReactNode, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleProp, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, SvgXml } from 'react-native-svg';
import { Key, language, t } from '../i18n';
import { addDays, addMonths, Day, formatDay, monthName } from '../logic/dates';
import type { Due } from '../logic/loans';
import { IconName, ICONS } from './icons';
import { C, SHADOW, Tone, TONE } from './theme';

const FONT = { 400: 'Inter_400Regular', 600: 'Inter_600SemiBold', 700: 'Inter_700Bold', 800: 'Inter_800ExtraBold' } as const;

const URDU = { 400: 'NotoNastaliqUrdu_400Regular', 600: 'NotoNastaliqUrdu_700Bold', 700: 'NotoNastaliqUrdu_700Bold', 800: 'NotoNastaliqUrdu_700Bold' } as const;

const hasUrdu = (n: ReactNode): boolean => (typeof n === 'string' ? /[\u0600-\u06ff]/.test(n) : Array.isArray(n) ? n.some(hasUrdu) : isValidElement<{ children?: ReactNode }>(n) ? hasUrdu(n.props.children) : false);
/** Nastaliq sits on a steep slope, so it needs far taller lines than Inter. In a browser, English letters still come from Inter. */
const type = (s: number, w: keyof typeof FONT, urdu: boolean): TextStyle => (urdu
  ? { fontFamily: Platform.OS === 'web' ? `${FONT[w]}, ${URDU[w]}` : URDU[w], fontSize: Math.round(s * 0.92), lineHeight: Math.round(s * 2.05) }
  : { fontFamily: FONT[w], fontSize: s, lineHeight: Math.round(s * 1.35), letterSpacing: s >= 22 ? -0.5 : 0 });

export function T({ s = 16, w = 400, c = C.ink, style, children, ...rest }: { s?: number; w?: keyof typeof FONT; c?: string; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number; role?: 'heading' | 'alert' }) {
  return <Text {...rest} style={[type(s, w, hasUrdu(children)), { color: c }, language() === 'ur' && { textAlign: 'right' }, style]}>{children}</Text>;
}

const MIRROR: Partial<Record<IconName, IconName>> = { chevL: 'chevR', chevR: 'chevL' };
export function Icon({ n, size = 22, c = C.ink }: { n: IconName; size?: number; c?: string }) {
  const name = (language() === 'ur' && MIRROR[n]) || n;
  return <SvgXml width={size} height={size} xml={`<svg viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`} />;
}

export const Row = ({ children, style, gap = 12 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
export const Grow = ({ children }: { children: ReactNode }) => <View style={{ flex: 1, minWidth: 0 }}>{children}</View>;

export function Card({ children, onPress, tone, style, label }: { children: ReactNode; onPress?: () => void; tone?: Tone; style?: StyleProp<ViewStyle>; label?: string }) {
  const st: StyleProp<ViewStyle> = [{ backgroundColor: tone ? TONE[tone].bg : C.card, borderRadius: 22, padding: 18, gap: 10 }, !tone && SHADOW, style];
  return onPress ? <Pressable role="button" aria-label={label} onPress={onPress} style={({ pressed }) => [st, pressed && { opacity: 0.8 }]}>{children}</Pressable> : <View style={st}>{children}</View>;
}

export function Chip({ tone, icon, children }: { tone: Tone; icon?: IconName; children: ReactNode }) {
  // The outer row lets the pill hug its text in a column and still centre inside a Row.
  return (
    <View style={{ flexDirection: 'row' }}>
      <Row gap={6} style={{ backgroundColor: TONE[tone].bg, borderRadius: 99, paddingHorizontal: 11, paddingVertical: 5 }}>
        {icon && <Icon n={icon} size={15} c={TONE[tone].fg} />}
        <T s={13} w={600} c={TONE[tone].fg}>{children}</T>
      </Row>
    </View>
  );
}

export function IconBox({ n, tone }: { n: IconName; tone: Tone }) {
  return <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: TONE[tone].bg, alignItems: 'center', justifyContent: 'center' }}><Icon n={n} c={TONE[tone].fg} /></View>;
}

export function Btn({ children, onPress, kind = 'primary', icon, disabled }: { children: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'ghost' | 'danger'; icon?: IconName; disabled?: boolean }) {
  const bg = { primary: C.emBtn, secondary: C.card, ghost: 'transparent', danger: C.coralSoft }[kind];
  const fg = { primary: '#fff', secondary: C.ink, ghost: C.emInk, danger: C.coralInk }[kind];
  return (
    <Pressable role="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ minHeight: kind === 'ghost' ? 46 : 58, borderRadius: 18, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 16, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }, kind === 'secondary' && SHADOW]}>
      {icon && <Icon n={icon} c={fg} />}
      <T s={17} w={700} c={fg} style={{ textAlign: 'center' }}>{children}</T>
    </Pressable>
  );
}

export function Field({ label, prefix, suffix, error, hint, ...input }: { label: string; prefix?: string; suffix?: ReactNode; error?: string | null; hint?: string } & TextInputProps) {
  const [focus, setFocus] = useState(false);
  // A phone number or amount reads from the left in Urdu too: '+92 300 1234567', 'Rs 14,400'.
  const fromLeft = prefix || language() === 'en';
  return (
    <View style={{ gap: 8 }}>
      <T s={15} w={600} c={C.ink2}>{label}</T>
      <View {...(fromLeft ? { dir: 'ltr' } : {})} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, ...(fromLeft && Platform.OS !== 'web' ? { direction: 'ltr' as const } : {}), minHeight: 58, backgroundColor: C.card, borderRadius: 16, borderWidth: 2, borderColor: error ? C.coral : focus ? C.em : C.line, paddingHorizontal: 16 }}>
        {prefix && <T s={18} w={600} c={C.ink3}>{prefix}</T>}
        <TextInput aria-label={label} placeholderTextColor={C.ink3} {...input} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}
          style={{ flex: 1, minWidth: 0, height: 54, fontFamily: FONT[600], fontSize: 18, color: C.ink, outlineStyle: 'none', textAlign: fromLeft ? 'left' : 'right' } as object} />
        {suffix}
      </View>
      {error ? <T s={14} w={600} c={C.coralInk} role="alert">{error}</T> : hint ? <T s={14} c={C.ink2}>{hint}</T> : null}
    </View>
  );
}
/** Digits only, so '12,000' and '12000' are the same amount. */
export const digits = (s: string) => s.replace(/\D/g, '');
export const withCommas = (s: string) => digits(s).replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export function Segmented<V extends string>({ options, value, onChange }: { options: { v: V; label: string }[]; value: V; onChange: (v: V) => void }) {
  return (
    <Row gap={4} style={{ backgroundColor: C.mute, borderRadius: 16, padding: 4 }}>
      {options.map((o) => (
        <Pressable key={o.v} role="radio" aria-checked={o.v === value} onPress={() => onChange(o.v)} style={[{ flex: 1, minHeight: 46, borderRadius: 13, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }, o.v === value && [{ backgroundColor: C.card }, SHADOW]]}>
          <T s={15} w={600} c={o.v === value ? C.ink : C.ink2} style={{ textAlign: 'center' }}>{o.label}</T>
        </Pressable>
      ))}
    </Row>
  );
}

const WEEK: Key[] = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];
export function DateField({ label, value, onChange, error }: { label: string; value: Day | null; onChange: (d: Day) => void; error?: string | null }) {
  const [month, setMonth] = useState<Day | null>(null);
  const start = `${(value ?? new Date().toISOString()).slice(0, 7)}-01`;
  const blanks = month ? (new Date(`${month}T00:00:00Z`).getUTCDay() + 6) % 7 : 0;
  const days: Day[] = [];
  if (month) for (let d = month; d.slice(0, 7) === month.slice(0, 7); d = addDays(d, 1)) days.push(d);
  const arrow = (n: IconName, by: number, name: string) => <Pressable role="button" aria-label={name} onPress={() => setMonth(addMonths(month!, by))} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}><Icon n={n} /></Pressable>;
  return (
    <View style={{ gap: 8 }}>
      <T s={15} w={600} c={C.ink2}>{label}</T>
      <Pressable role="button" aria-label={`${label}: ${value ? formatDay(value) : t('Choose a date')}`} onPress={() => setMonth(month ? null : start)}
        style={{ minHeight: 58, backgroundColor: C.card, borderRadius: 16, borderWidth: 2, borderColor: error ? C.coral : month ? C.em : C.line, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon n="cal" c={C.ink3} />
        <T s={18} w={600} c={value ? C.ink : C.ink3}>{value ? formatDay(value) : t('Choose a date')}</T>
      </Pressable>
      {month && (
        <Card style={{ padding: 10, gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>{arrow('chevL', -1, t('Previous month'))}<T w={700}>{`${monthName(month)} ${month.slice(0, 4)}`}</T>{arrow('chevR', 1, t('Next month'))}</Row>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {WEEK.map((w) => <View key={w} style={{ width: '14.28%', alignItems: 'center' }}><T s={language() === 'ur' ? 10 : 13} c={C.ink3}>{t(w)}</T></View>)}
            {Array.from({ length: blanks }, (_, i) => <View key={i} style={{ width: '14.28%' }} />)}
            {days.map((d) => (
              <Pressable key={d} role="button" aria-label={formatDay(d)} onPress={() => { onChange(d); setMonth(null); }} style={{ width: '14.28%', height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: d === value ? C.emBtn : 'transparent' }}>
                <T w={600} c={d === value ? '#fff' : C.ink}>{+d.slice(8)}</T>
              </Pressable>
            ))}
          </View>
        </Card>
      )}
      {error && <T s={14} w={600} c={C.coralInk} role="alert">{error}</T>}
    </View>
  );
}

/** Credit Health semicircle: four bands and a marker. */
export function Gauge({ value, size = 260 }: { value: number; size?: number }) {
  const cx = size / 2, cy = size * 0.52, r = size * 0.42, sw = size * 0.075;
  const pt = (v: number) => [cx + r * Math.cos(Math.PI * (1 - v / 100)), cy - r * Math.sin(Math.PI * (1 - v / 100))];
  const arc = (a: number, b: number) => `M${pt(a).join(' ')} A${r} ${r} 0 0 1 ${pt(b).join(' ')}`;
  const [x, y] = pt(value);
  return (
    <Svg width={size} height={size * 0.6}>
      <Path d={arc(1, 39)} stroke="#F87171" strokeWidth={sw} fill="none" />
      <Path d={arc(41, 59)} stroke="#FBBF24" strokeWidth={sw} fill="none" />
      <Path d={arc(61, 79)} stroke="#34D399" strokeWidth={sw} fill="none" />
      <Path d={arc(81, 99)} stroke="#00975F" strokeWidth={sw} fill="none" />
      <Circle cx={x} cy={y} r={sw * 0.78} fill="#fff" stroke={C.ink} strokeWidth={sw * 0.32} />
    </Svg>
  );
}

export const Bar = ({ part, tone }: { part: number; tone: Tone }) => (
  <View style={{ height: 10, borderRadius: 5, backgroundColor: C.mute, overflow: 'hidden' }}><View style={{ height: 10, width: `${part > 0 ? Math.max(2, Math.min(100, part * 100)) : 0}%`, backgroundColor: TONE[tone].solid, borderRadius: 5 }} /></View>
);

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));

const TABS: { to: '/home' | '/lender' | '/profile'; icon: IconName; label: Key }[] = [{ to: '/home', icon: 'home', label: 'Home' }, { to: '/lender', icon: 'shield', label: 'Lender Check' }, { to: '/profile', icon: 'user', label: 'Profile' }];

export function Screen({ title, children, tabs, back = !tabs }: { title?: string; children: ReactNode; tabs?: boolean; back?: boolean }) {
  const inset = useSafeAreaInsets();
  const path = usePathname();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: inset.top }}>
      {title && (
        <Row style={{ paddingHorizontal: 20, paddingVertical: 12 }}>
          {back && <Pressable role="button" aria-label={t('Back')} onPress={goBack} style={[{ width: 44, height: 44, borderRadius: 14, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' }, SHADOW]}><Icon n="chevL" /></Pressable>}
          <T s={22} w={700} role="heading">{title}</T>
        </Row>
      )}
      <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} contentContainerStyle={{ padding: 20, paddingTop: title ? 6 : 20, gap: 16, paddingBottom: 28 + (tabs ? 0 : inset.bottom) }} keyboardShouldPersistTaps="handled">{children}</ScrollView>
      {tabs && (
        <Row gap={0} style={{ backgroundColor: C.card, borderTopWidth: 1, borderColor: C.line, paddingTop: 8, paddingBottom: 8 + inset.bottom }}>
          {TABS.map((tab) => {
            const on = path === tab.to;
            return (
              <Pressable key={tab.to} role="link" aria-current={on ? 'page' : undefined} aria-label={t(tab.label)} onPress={() => router.navigate(tab.to)} style={{ flex: 1, alignItems: 'center', gap: 3, minHeight: 50 }}>
                <View style={{ backgroundColor: on ? C.emSoft : 'transparent', borderRadius: 16, paddingHorizontal: 18, paddingVertical: 4 }}><Icon n={tab.icon} c={on ? C.emInk : C.ink3} /></View>
                <T s={13} w={600} c={on ? C.emInk : C.ink3}>{t(tab.label)}</T>
              </Pressable>
            );
          })}
        </Row>
      )}
    </View>
  );
}

export const whenDue = (days: number) => (days < 0 ? t('{n} days late', { n: -days }) : days === 0 ? t('Today') : days === 1 ? t('Tomorrow') : t('In {n} days', { n: days }));
export const LEVEL_TONE: Record<string, Tone> = { Low: 'ok', Moderate: 'warn', High: 'bad' };
export const BAND_TONE: Record<string, Tone> = { Weak: 'bad', Fair: 'warn', Good: 'ok', Strong: 'ok' };
export const dueTone = (d: Pick<Due, 'days'>): Tone => (d.days < 0 ? 'bad' : d.days <= 3 ? 'warn' : 'mute');
export const Logo = ({ size = 44 }: { size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size * 0.3, backgroundColor: C.emBtn, alignItems: 'center', justifyContent: 'center' }}>
    <SvgXml width={size * 0.64} height={size * 0.64} xml={'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6.5A8 8 0 1 0 18 17.5"/><path d="m9 12 2.5 2.5L16 10"/></svg>'} />
  </View>
);
