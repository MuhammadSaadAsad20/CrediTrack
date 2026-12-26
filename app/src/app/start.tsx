import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { formatDay } from '../logic/dates';
import { left, rs } from '../logic/loans';
import { CreditReport, parseReport, ReportError, sampleReportText } from '../logic/report';
import { readPdfText } from '../platform/pdf';
import { useStore } from '../state/store';
import { Btn, Card, Chip, Grow, Icon, IconBox, Row, Screen, T } from '../ui/kit';
import { C } from '../ui/theme';

export default function Start() {
  const { today, loans, useReport: saveReport, whilePicking } = useStore();
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<CreditReport | null>(null);

  const read = async (getText: () => Promise<string | null>) => {
    setError(null); setBusy(true);
    try {
      const text = await getText();
      if (text !== null) setFound(parseReport(text));
    } catch (e) {
      setError(e instanceof ReportError ? e.message : 'Something went wrong while reading the file. Please try again.');
    } finally { setBusy(false); }
  };
  const pick = () => read(async () => {
    const r = await whilePicking(() => DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true }));
    return r.canceled ? null : readPdfText(r.assets[0].uri);
  });

  if (found) return (
    <Screen title="Check your report" back={false}>
      <Card tone="ok"><Row><Icon n="check" c={C.emInk} /><Grow><T w={700} c={C.emInk}>{`We found ${found.loans.length} loans`}</T><T s={14} c={C.emInk}>{`${found.name} · report of ${formatDay(found.date)}`}</T></Grow></Row></Card>
      <Card><T s={14} c={C.ink2}>Official score</T><T s={30} w={800}>{found.score}<T s={17} c={C.ink2}>{` of ${found.scoreMax}`}</T></T><T s={14} c={C.ink2}>{found.bureau}</T></Card>
      {found.loans.map((l) => <Card key={l.id}><Row><IconBox n="bank" tone="mute" /><Grow><T w={700}>{l.lender}</T><T s={14} c={C.ink2}>{`Taken ${formatDay(l.taken)}`}</T></Grow><View style={{ alignItems: 'flex-end' }}><T w={700}>{rs(left(l))}</T><T s={14} c={C.ink2}>left to pay</T></View></Row></Card>)}
      <Btn onPress={() => { saveReport(found); router.replace('/home'); }}>Looks right, continue</Btn>
      <Btn kind="ghost" onPress={() => setFound(null)}>Use a different report</Btn>
    </Screen>
  );

  return (
    <Screen title={loans.length ? 'Update your report' : 'Add your credit'} back={loans.length > 0}>
      <T s={17} c={C.ink2}>Your credit report belongs to you. Get it from the bureau, then add it here.</T>
      <Card>
        <Row><IconBox n="upload" tone="ok" /><Grow><T s={18} w={700}>Upload my credit report</T><Chip tone="ok">Recommended</Chip></Grow></Row>
        <T s={15} c={C.ink2}>We read your loans and official score from the PDF. The file stays on this device.</T>
        {error && <T w={600} c={C.coralInk} role="alert">{error}</T>}
        {busy ? <ActivityIndicator color={C.emBtn} style={{ height: 58 }} /> : <Btn icon="file" onPress={pick}>Choose PDF</Btn>}
        <Btn kind="ghost" disabled={busy} onPress={() => read(async () => sampleReportText(today))}>{"Try Ali's sample report"}</Btn>
      </Card>
      <Card onPress={() => router.push('/add')} label="Enter my loans myself">
        <Row><IconBox n="plus" tone="info" /><Grow><T s={18} w={700}>Enter my loans myself</T><T s={15} c={C.ink2}>If you do not have your report yet.</T></Grow><Icon n="chevR" c={C.ink3} /></Row>
      </Card>
    </Screen>
  );
}
