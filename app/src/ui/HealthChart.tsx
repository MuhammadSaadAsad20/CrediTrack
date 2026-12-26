import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { t } from '../i18n';
import { formatDay, monthName } from '../logic/dates';
import type { Overview } from '../logic/loans';
import { Row, T } from './kit';
import { C } from './theme';

const W = 300, H = 120, PAD = 14;
/** Credit Health over six months: one line on a fixed 0 to 100 scale. Tap a month to read its value. */
export function HealthChart({ history }: { history: Overview['history'] }) {
  const [at, setAt] = useState(history.length - 1);
  const x = (i: number) => (W / history.length) * (i + 0.5), y = (v: number) => PAD + (H - 2 * PAD) * (1 - v / 100);
  const known = history.flatMap((p, i) => (p.score === null ? [] : [{ i, score: p.score }]));
  const picked = history[at];
  return (
    // Time runs left to right in both languages, like the numbers.
    <View {...({ dir: 'ltr' } as object)} style={{ gap: 6, direction: 'ltr' } as object}>
      <Row gap={8} style={{ alignItems: 'baseline' }}><T s={28} w={800}>{picked.score ?? '–'}</T><T s={14} c={C.ink2}>{picked.score === null ? `${formatDay(picked.day)} · ${t('no loans yet')}` : formatDay(picked.day)}</T></Row>
      <View style={{ aspectRatio: W / H }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
          {[0, 50, 100].map((v) => <Line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} stroke={C.line} strokeWidth={1} />)}
          <Line x1={x(at)} x2={x(at)} y1={PAD} y2={H - PAD} stroke={C.ink3} strokeWidth={1} strokeDasharray="3 3" />
          <Path d={known.map((p, n) => `${n ? 'L' : 'M'}${x(p.i)} ${y(p.score)}`).join('')} stroke={C.emBtn} strokeWidth={2} fill="none" strokeLinejoin="round" />
          {known.map((p) => <Circle key={p.i} cx={x(p.i)} cy={y(p.score)} r={p.i === at ? 6 : 4} fill={C.emBtn} stroke={C.card} strokeWidth={2} />)}
        </Svg>
        <View style={{ position: 'absolute', inset: 0, flexDirection: 'row' }}>
          {history.map((p, i) => <Pressable key={p.day} role="button" aria-label={`${formatDay(p.day)}: ${p.score ?? t('no loans yet')}`} onPress={() => setAt(i)} onHoverIn={() => setAt(i)} style={{ flex: 1 }} />)}
        </View>
      </View>
      <Row gap={0}>{history.map((p, i) => <View key={p.day} style={{ flex: 1, alignItems: 'center' }}><T s={13} w={i === at ? 600 : 400} c={i === at ? C.ink : C.ink3}>{monthName(p.day)}</T></View>)}</Row>
    </View>
  );
}
