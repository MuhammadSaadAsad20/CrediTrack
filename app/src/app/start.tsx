import * as DocumentPicker from 'expo-document-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { errorText, t } from '../i18n';
import { formatDay } from '../logic/dates';
import { left, Report, rs } from '../logic/loans';
import { api, ApiError } from '../state/api';
import { useData, useStore } from '../state/store';
import { Btn, Card, Chip, Grow, Icon, IconBox, Row, Screen, T } from '../ui/kit';
import { C } from '../ui/theme';

export default function Start() {
  const { act, whilePicking } = useStore(), { loans, demo } = useData();
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  /** What was read, and the file, which is sent again to save it. No file means Ali's sample. */
  const [found, setFound] = useState<{ report: Report; file?: Blob } | null>(null);

  const read = async (file?: Blob) => {
    setError(null); setBusy(true);
    try { setFound({ report: await api<Report>('POST', file ? '/reports' : '/reports?sample=true', file), file }); } catch (e) { setError(errorText(e instanceof ApiError ? e.key : 'server')); } finally { setBusy(false); }
  };
  const pick = async () => {
    try {
      const r = await whilePicking(() => DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true }));
      if (!r.canceled) await read(await (await fetch(r.assets[0].uri)).blob());
    } catch { setError(errorText('not_pdf')); }
  };
  const save = async () => {
    setBusy(true);
    const ok = await act('POST', `/reports?save=true${found!.file ? '' : '&sample=true'}`, found!.file);
    setBusy(false);
    if (ok) router.replace('/home');
  };
  const waiting = <ActivityIndicator color={C.emBtn} style={{ height: 58 }} />;

  if (found) {
    const r = found.report;
    return (
      <Screen title={t('Check your report')} back={false}>
        <Card tone="ok"><Row><Icon n="check" c={C.emInk} /><Grow><T w={700} c={C.emInk}>{t('We found {n} loans', { n: r.loans.length })}</T><T s={14} c={C.emInk}>{t('{name} · report of {date}', { name: r.name, date: formatDay(r.date) })}</T></Grow></Row></Card>
        <Card><T s={14} c={C.ink2}>{t('Official score')}</T><T s={30} w={800}>{r.score}<T s={17} c={C.ink2}>{` / ${r.scoreMax}`}</T></T><T s={14} c={C.ink2}>{r.bureau}</T></Card>
        {r.loans.map((l, i) => <Card key={i}><Row><IconBox n="bank" tone="mute" /><Grow><T w={700}>{l.lender}</T><T s={14} c={C.ink2}>{t('Taken {date}', { date: formatDay(l.taken) })}</T></Grow><View style={{ alignItems: 'flex-end' }}><T w={700}>{rs(left(l))}</T><T s={14} c={C.ink2}>{t('left to pay')}</T></View></Row></Card>)}
        {busy ? waiting : <Btn onPress={save}>{t('Looks right, continue')}</Btn>}
        <Btn kind="ghost" disabled={busy} onPress={() => setFound(null)}>{t('Use a different report')}</Btn>
      </Screen>
    );
  }

  return (
    <Screen title={loans.length ? t('Update your report') : t('Add your credit')} back={loans.length > 0}>
      <T s={17} c={C.ink2}>{t('Your credit report belongs to you. Get it from the bureau, then add it here.')}</T>
      <Card>
        <Row><IconBox n="upload" tone="ok" /><Grow><T s={18} w={700}>{t('Upload my credit report')}</T><Chip tone="ok">{t('Recommended')}</Chip></Grow></Row>
        <T s={15} c={C.ink2}>{t('We read your loans and official score from the PDF. We do not keep the file.')}</T>
        {error && <T w={600} c={C.coralInk} role="alert">{error}</T>}
        {busy ? waiting : <Btn icon="file" onPress={pick}>{t('Choose PDF')}</Btn>}
        {demo && <Btn kind="ghost" disabled={busy} onPress={() => read()}>{t("Try Ali's sample report")}</Btn>}
      </Card>
      <Card onPress={() => router.push('/add')} label={t('Enter my loans myself')}>
        <Row><IconBox n="plus" tone="info" /><Grow><T s={18} w={700}>{t('Enter my loans myself')}</T><T s={15} c={C.ink2}>{t('If you do not have your report yet.')}</T></Grow><Icon n="chevR" c={C.ink3} /></Row>
      </Card>
    </Screen>
  );
}
