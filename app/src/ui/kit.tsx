import { router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { isValidElement, ReactNode, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleProp, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, SvgXml, Text as SvgText } from 'react-native-svg';
import { BAND, Key, language, t } from '../i18n';
import { addDays, addMonths, Day, formatDay, monthName } from '../logic/dates';
import type { Due } from '../logic/loans';
import { IconName, ICONS } from './icons';
import { C, Tone, TONE } from './theme';

const FONT = { 400: 'Inter_400Regular', 600: 'Inter_600SemiBold', 700: 'Inter_700Bold', 800: 'Inter_800ExtraBold' } as const;
const URDU = { 400: 'NotoNastaliqUrdu_400Regular', 600: 'NotoNastaliqUrdu_700Bold', 700: 'NotoNastaliqUrdu_700Bold', 800: 'NotoNastaliqUrdu_700Bold' } as const;

const hasUrdu = (n: ReactNode): boolean => (typeof n === 'string' ? /[\u0600-\u06ff]/.test(n) : Array.isArray(n) ? n.some(hasUrdu) : isValidElement<{ children?: ReactNode }>(n) ? hasUrdu(n.props.children) : false);
/** Nastaliq sits on a steep slope, so it needs far taller lines than Inter. In a browser, English letters still come from Inter. */
const type = (s: number, w: keyof typeof FONT, urdu: boolean): TextStyle => (urdu
  ? { fontFamily: Platform.OS === 'web' ? `${FONT[w]}, ${URDU[w]}` : URDU[w], fontSize: Math.round(s * 0.92), lineHeight: Math.round(s * 2.05) }
  : { fontFamily: FONT[w], fontSize: s, lineHeight: Math.round(s * 1.35), letterSpacing: s >= 22 ? -0.5 : 0 });

/** Ties the last short word to the one before it, so it is never left alone on a line. */
const tidy = (n: ReactNode) => (typeof n === 'string' && n.length > 30 ? n.replace(/ (\S{1,7})$/, '\u00a0$1') : n);

/** `num` lines figures up in columns. */
export function T({ s = 16, w = 400, c = C.ink, num, style, children, ...rest }: { s?: number; w?: keyof typeof FONT; c?: string; num?: boolean; style?: StyleProp<TextStyle>; children: ReactNode; numberOfLines?: number; role?: 'heading' | 'alert' }) {
  return <Text {...rest} style={[type(s, w, hasUrdu(children)), { color: c }, num && { fontVariant: ['tabular-nums'] }, language() === 'ur' && { textAlign: 'right' }, style]}>{tidy(children)}</Text>;
}

const MIRROR: Partial<Record<IconName, IconName>> = { chevL: 'chevR', chevR: 'chevL' };
export function Icon({ n, size = 22, c = C.ink }: { n: IconName; size?: number; c?: string }) {
  const name = (language() === 'ur' && MIRROR[n]) || n;
  return <SvgXml width={size} height={size} xml={`<svg viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`} />;
}

export const Row = ({ children, style, gap = 12 }: { children: ReactNode; style?: StyleProp<ViewStyle>; gap?: number }) => <View style={[{ flexDirection: 'row', alignItems: 'center', gap }, style]}>{children}</View>;
export const Grow = ({ children }: { children: ReactNode }) => <View style={{ flex: 1, minWidth: 0 }}>{children}</View>;

/** A part of a page. Plain parts are separated by a rule, like entries in a ledger; only a `tone` or `fill` makes a block. */
export function Card({ children, onPress, tone, fill, style, label }: { children: ReactNode; onPress?: () => void; tone?: Tone; fill?: string; style?: StyleProp<ViewStyle>; label?: string }) {
  const st: StyleProp<ViewStyle> = [{ gap: 10 }, tone || fill ? { backgroundColor: fill ?? TONE[tone!].bg, borderRadius: 14, padding: 18 } : { borderTopWidth: 1, borderColor: C.line, paddingTop: 20 }, style];
  return onPress ? <Pressable role="button" aria-label={label} onPress={onPress} style={({ pressed }) => [st, pressed && { opacity: 0.8 }]}>{children}</Pressable> : <View style={st}>{children}</View>;
}

/** A short verdict in its colour. */
export function Mark({ tone, icon, children }: { tone: Tone; icon?: IconName; children: ReactNode }) {
  return <Row gap={6}>{icon && <Icon n={icon} size={17} c={TONE[tone].fg} />}<T s={15} w={600} c={TONE[tone].fg}>{children}</T></Row>;
}

/** One entry of an account: what it is on one side, the figure on the other. `sum` is the line you total under. */
export function Entry({ title, note, amount, tone, sum }: { title: string; note?: string; amount: string; tone?: Tone; sum?: boolean }) {
  const c = tone ? TONE[tone].fg : C.ink;
  return (
    <Row style={[{ alignItems: 'baseline', paddingVertical: 10 }, sum && { borderTopWidth: 2, borderColor: C.ink, marginTop: 4, paddingTop: 12 }]}>
      <Grow><T s={sum ? 18 : 17} w={sum ? 700 : 400}>{title}</T>{note && <T s={15} c={C.ink2}>{note}</T>}</Grow>
      <T s={sum ? 26 : 18} w={sum ? 800 : 600} num c={c}>{amount}</T>
    </Row>
  );
}

/** One line of a list that opens something. */
export function Line({ icon, title, note, end, onPress, label, first, tone }: { icon?: IconName; title: string; note?: ReactNode; end?: ReactNode; onPress: () => void; label?: string; first?: boolean; tone?: Tone }) {
  return (
    <Pressable role="button" aria-label={label ?? title} onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 68, paddingVertical: 12, borderTopWidth: first ? 0 : 1, borderColor: C.line, opacity: pressed ? 0.6 : 1 }]}>
      {icon && <Icon n={icon} size={24} c={tone ? TONE[tone].fg : C.ink2} />}
      <Grow><T s={17} w={600} c={tone ? TONE[tone].fg : C.ink}>{title}</T>{typeof note === 'string' ? <T s={15} c={C.ink2}>{note}</T> : note}</Grow>
      {end}<Icon n="chevR" size={18} c={C.ink3} />
    </Pressable>
  );
}

export function Btn({ children, onPress, kind = 'primary', icon, disabled }: { children: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'ghost' | 'danger'; icon?: IconName; disabled?: boolean }) {
  const bg = { primary: C.emBtn, secondary: C.bg, ghost: 'transparent', danger: C.coralInk }[kind];
  const fg = { primary: '#fff', secondary: C.ink, ghost: C.emInk, danger: '#fff' }[kind];
  return (
    <Pressable role="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [{ minHeight: kind === 'ghost' ? 46 : 58, borderRadius: 12, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 16, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }, kind === 'secondary' && { borderWidth: 1.5, borderColor: C.line }]}>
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
      <View {...(fromLeft ? { dir: 'ltr' } : {})} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, ...(fromLeft && Platform.OS !== 'web' ? { direction: 'ltr' as const } : {}), minHeight: 56, backgroundColor: C.bg, borderRadius: 10, borderWidth: 1.5, borderColor: error ? C.coral : focus ? C.emBtn : '#B9C4D2', paddingHorizontal: 14 }}>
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
    <Row gap={3} style={{ backgroundColor: C.mute, borderRadius: 10, padding: 3 }}>
      {options.map((o) => (
        <Pressable key={o.v} role="radio" aria-checked={o.v === value} onPress={() => onChange(o.v)} style={[{ flex: 1, minHeight: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }, o.v === value && { backgroundColor: C.bg }]}>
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
        style={{ minHeight: 56, backgroundColor: C.bg, borderRadius: 10, borderWidth: 1.5, borderColor: error ? C.coral : month ? C.emBtn : '#B9C4D2', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon n="cal" c={C.ink3} />
        <T s={18} w={600} c={value ? C.ink : C.ink3}>{value ? formatDay(value) : t('Choose a date')}</T>
      </Pressable>
      {month && (
        <Card fill={C.sunk} style={{ padding: 10, gap: 4 }}>
          <Row style={{ justifyContent: 'space-between' }}>{arrow('chevL', -1, t('Previous month'))}<T w={700}>{`${monthName(month)} ${month.slice(0, 4)}`}</T>{arrow('chevR', 1, t('Next month'))}</Row>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {WEEK.map((w) => <View key={w} style={{ width: '14.28%', alignItems: 'center' }}><T s={language() === 'ur' ? 10 : 13} c={C.ink3}>{t(w)}</T></View>)}
            {Array.from({ length: blanks }, (_, i) => <View key={i} style={{ width: '14.28%' }} />)}
            {days.map((d) => (
              <Pressable key={d} role="button" aria-label={formatDay(d)} onPress={() => { onChange(d); setMonth(null); }} style={{ width: '14.28%', height: 44, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: d === value ? C.emBtn : 'transparent' }}>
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

const BANDS = [{ band: 'Weak', from: 0, to: 40, c: C.coral }, { band: 'Fair', from: 40, to: 60, c: C.amber }, { band: 'Good', from: 60, to: 80, c: '#2DBE8B' }, { band: 'Strong', from: 80, to: 100, c: C.emBtn }] as const;
const inBand = (value: number, b: (typeof BANDS)[number]) => value >= b.from && (value < b.to || b.to === 100);

/** Credit Health as a dial. Only the band you are in is coloured, so the colour says one thing. */
export function Gauge({ value, size = 280 }: { value: number; size?: number }) {
  const cx = size / 2, cy = size * 0.5, r = size * 0.39, sw = size * 0.06;
  const pt = (v: number, rr = r) => [cx + rr * Math.cos(Math.PI * (1 - v / 100)), cy - rr * Math.sin(Math.PI * (1 - v / 100))];
  const arc = (a: number, b: number) => `M${pt(a).join(' ')} A${r} ${r} 0 0 1 ${pt(b).join(' ')}`;
  const [x, y] = pt(value);
  return (
    <Svg width={size} height={size * 0.56}>
      {BANDS.map((b) => <Path key={b.band} d={arc(b.from + (b.from ? 0.7 : 0), b.to - (b.to < 100 ? 0.7 : 0))} stroke={inBand(value, b) ? b.c : C.mute} strokeWidth={sw} fill="none" />)}
      {[40, 60, 80].map((v) => { const [tx, ty] = pt(v, r + sw * 1.35); return <SvgText key={v} x={tx} y={ty + 4} fontSize={12} fontFamily={FONT[600]} fill={C.ink3} textAnchor="middle">{v}</SvgText>; })}
      <Circle cx={x} cy={y} r={sw * 0.8} fill="#fff" stroke={C.ink} strokeWidth={sw * 0.36} />
    </Svg>
  );
}

/** The same four bands laid flat, with their names. */
export function Ruler({ value }: { value: number }) {
  return (
    <View {...({ dir: 'ltr' } as object)} style={{ gap: 6, direction: 'ltr' } as object}>
      <View style={{ height: 26, justifyContent: 'flex-end' }}>
        <Row gap={3}>{BANDS.map((b) => <View key={b.band} style={{ flex: b.to - b.from, height: 10, backgroundColor: inBand(value, b) ? b.c : C.mute }} />)}</Row>
        <View style={{ position: 'absolute', bottom: -4, left: `${value}%`, marginLeft: -2, width: 4, height: 24, borderRadius: 2, backgroundColor: C.ink }} />
      </View>
      <Row gap={3}>{BANDS.map((b) => { const on = inBand(value, b); return <View key={b.band} style={{ flex: b.to - b.from }}><T s={13} w={on ? 700 : 400} c={on ? C.ink : C.ink3} style={{ textAlign: 'left' }}>{t(BAND[b.band])}</T><T s={12} c={C.ink3} style={{ textAlign: 'left' }}>{`${b.from}–${b.to === 100 ? 100 : b.to - 1}`}</T></View>; })}</Row>
    </View>
  );
}

export const Bar = ({ part, tone }: { part: number; tone: Tone }) => (
  <View style={{ height: 8, backgroundColor: C.mute }}><View style={{ height: 8, width: `${part > 0 ? Math.max(2, Math.min(100, part * 100)) : 0}%`, backgroundColor: TONE[tone].solid }} /></View>
);

export const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));

const TABS: { to: '/home' | '/lender' | '/profile'; icon: IconName; label: Key }[] = [{ to: '/home', icon: 'home', label: 'Home' }, { to: '/lender', icon: 'shield', label: 'Lender Check' }, { to: '/profile', icon: 'user', label: 'Profile' }];

/** `cover` is a coloured top that runs to the edges, under the phone's status bar. */
export function Screen({ title, children, tabs, back = !tabs, cover }: { title?: string; children: ReactNode; tabs?: boolean; back?: boolean; cover?: ReactNode }) {
  const inset = useSafeAreaInsets();
  const path = usePathname();
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: cover ? 0 : inset.top }}>
      {path === '/home' && <StatusBar style={cover ? 'light' : 'dark'} />}
      {title && (
        <Row gap={6} style={{ paddingHorizontal: 20, paddingVertical: 10, minHeight: 64 }}>
          {back && <Pressable role="button" aria-label={t('Back')} onPress={goBack} style={{ width: 44, height: 44, marginStart: -14, alignItems: 'center', justifyContent: 'center' }}><Icon n="chevL" size={26} /></Pressable>}
          <T s={26} w={800} role="heading">{title}</T>
        </Row>
      )}
      <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
        {cover && <View style={{ backgroundColor: C.cover, paddingTop: inset.top + 22, paddingHorizontal: 20, paddingBottom: 24 }}>{cover}</View>}
        <View style={{ padding: 20, paddingTop: title ? 6 : cover ? 8 : 24, gap: 20, paddingBottom: 32 + (tabs ? 0 : inset.bottom) }}>{children}</View>
      </ScrollView>
      {tabs && (
        <Row gap={0} style={{ backgroundColor: C.bg, borderTopWidth: 1, borderColor: C.line, paddingTop: 10, paddingBottom: 8 + inset.bottom }}>
          {TABS.map((tab) => {
            const on = path === tab.to;
            return (
              <Pressable key={tab.to} role="link" aria-current={on ? 'page' : undefined} aria-label={t(tab.label)} onPress={() => router.navigate(tab.to)} style={{ flex: 1, alignItems: 'center', gap: 3, minHeight: 50 }}>
                <Icon n={tab.icon} size={24} c={on ? C.emInk : C.ink3} />
                <T s={13} w={on ? 700 : 600} c={on ? C.emInk : C.ink3}>{t(tab.label)}</T>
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
  <View style={{ width: size, height: size, borderRadius: size * 0.24, backgroundColor: C.emBtn, alignItems: 'center', justifyContent: 'center' }}>
    <SvgXml width={size * 0.64} height={size * 0.64} xml={'<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6.5A8 8 0 1 0 18 17.5"/><path d="m9 12 2.5 2.5L16 10"/></svg>'} />
  </View>
);
