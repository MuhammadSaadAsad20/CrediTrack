import { useState } from 'react';
import { Linking, View } from 'react-native';
import { formatDay } from '../logic/dates';
import { checkLender, LIST_DATE, LIST_SOURCE, SECP_LENDERS, suggestLenders } from '../logic/lenders';
import { Btn, Card, Chip, Grow, Icon, IconBox, Row, Screen, T } from '../ui/kit';
import { LenderField } from '../ui/LenderField';
import { C } from '../ui/theme';

const PERMISSION_ICON = { 'Your contacts': 'contacts', 'Your photos': 'image', 'Your SMS': 'sms' } as const;

export default function LenderCheck() {
  const [name, setName] = useState('');
  const q = name.trim(), res = q.length >= 3 ? checkLender(q) : null;
  const show = res && (res.status === 'licensed' || !suggestLenders(q).length);
  return (
    <Screen title="Lender Check" tabs>
      <T s={17} c={C.ink2}>Check a loan app before you borrow.</T>
      <LenderField label="App or company name" value={name} onChange={setName} verdict={false} />
      {show && res.status === 'licensed' && (
        <Card tone="ok">
          <Row><Icon n="shield" size={34} c={C.emInk} /><Grow><T s={20} w={800} c={C.emInk}>{res.lender.app}</T><T w={600} c={C.emInk}>{res.demo ? 'Licensed (demo lender)' : "On SECP's approved list"}</T></Grow></Row>
          <T s={15} c={C.emInk}>{`${res.lender.company} · ${res.lender.category}`}</T>
          <T s={15} c={C.emInk}>Licensed does not mean cheap. Check the true cost in the Loan Calculator.</T>
        </Card>
      )}
      {show && res.status === 'not-listed' && (
        <Card tone="bad">
          <Row><Icon n="shieldx" size={34} c={C.coralInk} /><Grow><T s={20} w={800} c={C.coralInk}>{q}</T><T w={600} c={C.coralInk}>{`Not on SECP's approved list${res.demo ? ' (demo lender)' : ''}`}</T></Grow></Row>
          {res.similar && <T s={15} w={600} c={C.coralInk}>{`Did you mean ${res.similar.app}? Fake apps copy real names.`}</T>}
          {res.permissions ? (
            <View style={{ gap: 10 }}><T s={15} w={600} c={C.coralInk}>This app asks for</T>{res.permissions.map((p) => <Row key={p}><Icon n={PERMISSION_ICON[p as keyof typeof PERMISSION_ICON]} c={C.coralInk} /><Grow><T w={600}>{p}</T></Grow><Chip tone="bad">Risky</Chip></Row>)}</View>
          ) : <T s={15} c={C.coralInk}>Check the spelling. If it asks for your contacts, photos or SMS, do not install it.</T>}
        </Card>
      )}
      <Card>
        <Row><IconBox n="bank" tone="mute" /><Grow><T w={700}>{`${SECP_LENDERS.length} lending apps on the list`}</T><T s={14} c={C.ink2}>{`SECP, updated ${formatDay(LIST_DATE)}`}</T></Grow></Row>
        <Btn kind="ghost" onPress={() => Linking.openURL(LIST_SOURCE)}>{"See SECP's list"}</Btn>
      </Card>
    </Screen>
  );
}
