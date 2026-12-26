import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Key, t } from '../i18n';
import { formatDay } from '../logic/dates';
import type { Verdict } from '../logic/loans';
import { useData } from '../state/store';
import { Btn, Card, Chip, Grow, Icon, IconBox, Row, Screen, T } from '../ui/kit';
import type { IconName } from '../ui/icons';
import { LenderField } from '../ui/LenderField';
import { C } from '../ui/theme';

const PERMISSION: Record<string, [IconName, Key]> = { contacts: ['contacts', 'Your contacts'], photos: ['image', 'Your photos'], sms: ['sms', 'Your SMS'] };
const CATEGORY: Record<string, Key> = { 'Nano loans': 'Nano loans', 'Buy now, pay later': 'Buy now, pay later' };

function Result({ v, name }: { v: Verdict; name: string }) {
  const k = v.known, demo = k?.demo ? ` ${t('(demo lender)')}` : '';
  const asks = !!k?.permissions.length && (
    <View style={{ gap: 10 }}><T s={15} w={600} c={C.coralInk}>{t('This app asks for')}</T>{k.permissions.map((p) => <Row key={p}><Icon n={PERMISSION[p][0]} c={C.coralInk} /><Grow><T w={600}>{t(PERMISSION[p][1])}</T></Grow><Chip tone="bad">{t('Risky')}</Chip></Row>)}</View>
  );
  if (v.licensed && k) return (
    <>
      <Card tone="ok">
        <Row><Icon n="shield" size={34} c={C.emInk} /><Grow><T s={20} w={800} c={C.emInk}>{k.app}</T><T w={600} c={C.emInk}>{t("On SECP's approved list") + demo}</T></Grow></Row>
        <T s={15} c={C.emInk}>{[k.company, CATEGORY[k.category] ? t(CATEGORY[k.category]) : k.category].filter(Boolean).join(' · ')}</T>
        <T s={15} c={C.emInk}>{t('Licensed does not mean cheap. Check the true cost in the Loan Calculator.')}</T>
      </Card>
      {asks && <Card tone="bad">{asks}</Card>}
    </>
  );
  return (
    <Card tone="bad">
      <Row><Icon n="shieldx" size={34} c={C.coralInk} /><Grow><T s={20} w={800} c={C.coralInk}>{k?.app ?? name}</T><T w={600} c={C.coralInk}>{(k?.status === 'removed' ? t("Removed from SECP's list") : t("Not on SECP's approved list")) + demo}</T></Grow></Row>
      {v.similar && <T s={15} w={600} c={C.coralInk}>{t('Did you mean {app}? Fake apps copy real names.', { app: v.similar })}</T>}
      {asks || <T s={15} c={C.coralInk}>{t('Check the spelling. If it asks for your contacts, photos or SMS, do not install it.')}</T>}
    </Card>
  );
}

export default function LenderCheck() {
  const { list } = useData();
  const [name, setName] = useState('');
  return (
    <Screen title={t('Lender Check')} tabs>
      <T s={17} c={C.ink2}>{t('Check a loan app before you borrow.')}</T>
      <LenderField label={t('App or company name')} value={name} onChange={setName}>{(v, q) => <Result v={v} name={q} />}</LenderField>
      <Card>
        <Row><IconBox n="bank" tone="mute" /><Grow><T w={700}>{t('{n} lending apps on the list', { n: list.count })}</T><T s={14} c={C.ink2}>{t('SECP, updated {date}', { date: formatDay(list.updated) })}</T></Grow></Row>
        <Btn kind="ghost" onPress={() => Linking.openURL(list.source)}>{t("See SECP's list")}</Btn>
      </Card>
    </Screen>
  );
}
