import { ReactNode, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { t } from '../i18n';
import { formatDay } from '../logic/dates';
import type { Verdict } from '../logic/loans';
import { api } from '../state/api';
import { useData } from '../state/store';
import { Card, Chip, Field, Icon, Row, T } from './kit';
import { C, SHADOW } from './theme';

/** Asks the server once typing pauses. 'failed' must never look like a clean result. */
function useLenderCheck(name: string): { q: string; v: Verdict | 'failed' } | null {
  const [res, setRes] = useState<{ q: string; v: Verdict | 'failed' } | null>(null);
  useEffect(() => {
    if (name.length < 3) return;
    let live = true;
    const timer = setTimeout(() => { api<Verdict>('GET', `/lenders/check?name=${encodeURIComponent(name)}`).catch(() => 'failed' as const).then((v) => { if (live) setRes({ q: name, v }); }); }, 600);
    return () => { live = false; clearTimeout(timer); };
  }, [name]);
  return res?.q === name ? res : null;
}

/** Lender name box with suggestions and a live Lender Check. `children` replaces the short warning with a full result. */
export function LenderField({ value, onChange, label = t('Lender (app or company)'), error, children }: { value: string; onChange: (s: string) => void; label?: string; error?: string | null; children?: (v: Verdict, name: string) => ReactNode }) {
  const { list } = useData();
  const name = value.trim(), res = useLenderCheck(name);
  const v = res && res.v !== 'failed' ? res.v : null, settled = v && !v.suggestions.length ? v : null;
  return (
    <View style={{ gap: 10 }}>
      <Field label={label} value={value} onChangeText={onChange} placeholder={t("Type the app's name")} autoCorrect={false} error={error} maxLength={60}
        suffix={settled ? <Chip tone={settled.licensed ? 'ok' : 'bad'} icon={settled.licensed ? 'check' : 'x'}>{settled.licensed ? t('Licensed') : t('Not on list')}</Chip> : name.length >= 3 && !res ? <ActivityIndicator color={C.emBtn} /> : undefined} />
      {res?.v === 'failed' && <T s={14} w={600} c={C.coralInk} role="alert">{t('We could not check this lender. Check your internet.')}</T>}
      {v && v.suggestions.length > 0 && (
        <View style={[{ backgroundColor: C.card, borderRadius: 16 }, SHADOW]}>
          {v.suggestions.map((o) => <Pressable key={o} role="button" onPress={() => onChange(o)} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 }}><T w={600}>{o}</T></Pressable>)}
        </View>
      )}
      {settled && children?.(settled, name)}
      {settled && !children && !settled.licensed && (
        <Card tone="bad" style={{ padding: 14 }}>
          <Row style={{ alignItems: 'flex-start' }}><Icon n="alert" c={C.coralInk} /><T s={15} c={C.coralInk} style={{ flex: 1 }}>
            {`${t("Not on SECP's list of {date}.", { date: formatDay(list.updated) })} ${settled.similar ? t('Did you mean {app}? Fake apps copy real names.', { app: settled.similar }) : t('You can still track this loan, but avoid borrowing from it again.')}`}
          </T></Row>
        </Card>
      )}
    </View>
  );
}
