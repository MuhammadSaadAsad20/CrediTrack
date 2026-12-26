import { Pressable, View } from 'react-native';
import { formatDay } from '../logic/dates';
import { checkLender, LIST_DATE, suggestLenders } from '../logic/lenders';
import { Card, Chip, Field, Icon, Row, T } from './kit';
import { C, SHADOW } from './theme';

/** Lender name box with suggestions and a live Lender Check. */
export function LenderField({ value, onChange, label = 'Lender (app or company)', error, verdict = true }: { value: string; onChange: (s: string) => void; label?: string; error?: string | null; verdict?: boolean }) {
  const name = value.trim(), res = name.length >= 3 ? checkLender(name) : null;
  const options = res?.status === 'licensed' ? [] : suggestLenders(name);
  const settled = res && (res.status === 'licensed' || !options.length);
  return (
    <View style={{ gap: 10 }}>
      <Field label={label} value={value} onChangeText={onChange} placeholder="Type the app's name" autoCorrect={false} error={error} maxLength={60}
        suffix={settled ? <Chip tone={res.status === 'licensed' ? 'ok' : 'bad'} icon={res.status === 'licensed' ? 'check' : 'x'}>{res.status === 'licensed' ? 'Licensed' : 'Not on list'}</Chip> : undefined} />
      {options.length > 0 && (
        <View style={[{ backgroundColor: C.card, borderRadius: 16 }, SHADOW]}>
          {options.map((o) => <Pressable key={o.app} role="button" onPress={() => onChange(o.app)} style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 16 }}><T w={600}>{o.app}</T></Pressable>)}
        </View>
      )}
      {verdict && settled && res.status === 'not-listed' && (
        <Card tone="bad" style={{ padding: 14 }}>
          <Row style={{ alignItems: 'flex-start' }}><Icon n="alert" c={C.coralInk} /><T s={15} c={C.coralInk} style={{ flex: 1 }}>
            {`Not on SECP's list of ${formatDay(LIST_DATE)}. `}{res.similar ? `Did you mean ${res.similar.app}? Fake apps copy real names.` : 'You can still track this loan, but avoid borrowing from it again.'}
          </T></Row>
        </Card>
      )}
    </View>
  );
}
