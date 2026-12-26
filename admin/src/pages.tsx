import { FormEvent, useState } from 'react';
import { api, Borrower, Lender, Lenders, Level, Model, Overview, Permission, Reminders, Status } from './api';
import { NewList, readList } from './list';
import { Bars, Chip, day, Dialog, Icon, IconName, Kpi, num, OnTimeChart, Page, pct, rs, today, Tone, useChange, useLoad } from './ui';

const LEVEL: Record<Level, Tone> = { Low: 'ok', Moderate: 'warn', High: 'bad' };
const STATUS: Record<Status, [string, Tone, IconName]> = { approved: ['Approved', 'ok', 'check'], not_approved: ['Not approved', 'bad', 'x'], removed: ['Removed by SECP', 'bad', 'x'], under_review: ['Under review', 'warn', 'clock'] };
const PERMISSION: Record<Permission, string> = { contacts: 'Contacts', photos: 'Photos', sms: 'SMS' };
const Demo = () => <Chip tone="mute">Demo</Chip>;

function BorrowerTable({ rows, onBlock, busy }: { rows: Borrower[]; onBlock?: (b: Borrower) => void; busy?: boolean }) {
  return (
    <div className="card table"><table>
      <thead><tr><th>Borrower</th><th>Loans</th><th>Credit Health</th><th>Missed-payment risk</th><th>Overdue</th><th>Debt cycle</th><th>Last active</th>{onBlock && <th />}</tr></thead>
      <tbody>{rows.map((b) => (
        <tr key={b.id}>
          <td><div className="name">BR-{String(b.id).padStart(5, '0')} {b.demo && <Demo />}{b.blocked && <Chip tone="bad">Blocked</Chip>}</div><small>{b.name} · {b.phone}</small></td>
          <td>{b.loans}</td><td>{b.health === null ? '–' : `${b.health} · ${b.band}`}</td>
          <td>{b.risk === null || !b.level ? '–' : <>{b.risk}% <Chip tone={LEVEL[b.level]}>{b.level}</Chip></>}</td>
          <td>{b.overdue ? rs(b.overdue) : 'None'}</td><td>{b.cycle ? <Chip tone="warn">Found</Chip> : 'None'}</td><td>{day(b.lastSeen)}</td>
          {onBlock && <td className="right"><button className={b.blocked ? 'link' : 'link danger'} disabled={busy} onClick={() => onBlock(b)}>{b.blocked ? 'Unblock' : 'Block'}</button></td>}
        </tr>
      ))}{!rows.length && <tr><td colSpan={8} className="muted">Nobody matches.</td></tr>}</tbody>
    </table></div>
  );
}

export function OverviewPage() {
  const load = useLoad<Overview>('/overview'), people = useLoad<Borrower[]>('/borrowers');
  return (
    <Page title="Overview" note="How borrowers are doing, and whether reminders are working." load={load}>{(o) => {
      const r = o.remindersToday, bands = (['Strong', 'Good', 'Fair', 'Weak'] as const), total = bands.reduce((a, b) => a + o.bands[b], 0);
      const range = { Strong: '80–100', Good: '60–79', Fair: '40–59', Weak: '0–39' };
      return (
        <>
          {o.demo > 0 && <p className="notice"><Icon n="alert" />{num(o.demo)} of these {num(o.borrowers)} borrowers are simulated for the demo. They are included in every figure on this page.</p>}
          <div className="kpis">
            <Kpi label="Borrowers" value={num(o.borrowers)} note={`${num(o.new)} joined in the last 30 days`} />
            <Kpi label="High missed-payment risk" value={o.rated ? pct(o.highRisk / o.rated) : '–'} note={`${num(o.highRisk)} of ${num(o.rated)} rated this week`} />
            <Kpi label="Reminders sent today" value={num(r.sent)} note={[r.noDevice && `${num(r.noDevice)} had no phone to send to`, r.failed && `${num(r.failed)} failed`].filter(Boolean).join(' · ') || 'None failed'} />
            <Kpi label="Simulated borrowers" value={num(o.demo)} note="Made for the demo" />
          </div>
          <div className="two">
            <section className="card"><h2>Repayments paid on time</h2><p className="muted">Share paid by the due date, by month due</p><OnTimeChart months={o.onTime} /></section>
            <section className="card"><h2>Credit Health</h2><p className="muted">Borrowers in each band this week</p><Bars max={total} rows={bands.map((b) => ({ label: <>{b} <small>{range[b]}</small></>, value: o.bands[b], text: total ? `${num(o.bands[b])} · ${pct(o.bands[b] / total)}` : '0' }))} /></section>
          </div>
          <h2>Highest risk</h2>
          {people.data && <BorrowerTable rows={people.data.slice(0, 6)} />}
        </>
      );
    }}</Page>
  );
}

const EMPTY = { app: '', company: '', category: 'Nano loans', status: 'not_approved' as Status, permissions: [] as Permission[] };
function LenderForm({ start, onDone, onClose }: { start: Lender | typeof EMPTY; onDone: () => void; onClose: () => void }) {
  const [f, setF] = useState({ app: start.app, company: start.company, category: start.category, status: start.status, permissions: start.permissions });
  const { busy, error, run } = useChange(), id = 'id' in start ? start.id : null;
  const save = async (e: FormEvent) => { e.preventDefault(); if (await run(() => (id ? api('PUT', `/lenders/${id}`, f) : api('POST', '/lenders', f)))) onDone(); };
  const [sure, setSure] = useState(false);
  return (
    <Dialog title={id ? `Edit ${start.app}` : 'Add a lender'} onClose={onClose}>
      <form onSubmit={save}>
        <label>App name<input required maxLength={80} autoFocus value={f.app} onChange={(e) => setF({ ...f, app: e.target.value })} /></label>
        <label>Company<input maxLength={160} value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></label>
        <label>Type<input list="types" maxLength={60} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /><datalist id="types"><option>Nano loans</option><option>Buy now, pay later</option></datalist></label>
        <label>SECP status<select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as Status })}>{Object.entries(STATUS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}</select></label>
        <fieldset><legend>Risky permissions it asks for</legend>{(Object.keys(PERMISSION) as Permission[]).map((p) => <label key={p} className="tick"><input type="checkbox" checked={f.permissions.includes(p)} onChange={(e) => setF({ ...f, permissions: e.target.checked ? [...f.permissions, p] : f.permissions.filter((x) => x !== p) })} />{PERMISSION[p]}</label>)}</fieldset>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="actions">
          {id && (sure ? <button type="button" className="danger solid" disabled={busy} onClick={async () => { if (await run(() => api('DELETE', `/lenders/${id}`))) onDone(); }}>Yes, delete</button> : <button type="button" className="link danger" onClick={() => setSure(true)}>Delete</button>)}
          <span className="grow" /><button type="button" className="secondary" onClick={onClose}>Cancel</button><button disabled={busy}>Save</button>
        </div>
      </form>
    </Dialog>
  );
}

function ImportForm({ now, onDone, onClose }: { now: Lender[]; onDone: (note: string) => void; onClose: () => void }) {
  const [date, setDate] = useState(today()), [list, setList] = useState<NewList | null>(null);
  const { busy, error, run, setError } = useChange();
  const pick = async (file?: File) => { setList(null); setError(null); if (!file) return; const l = readList(await file.text(), date); if (l) { setList(l); setDate(l.updated); } else setError('This file is not a list we can read. Use a CSV with the columns app, company, category.'); };
  const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
  const coming = new Set(list?.lenders.map((l) => key(l.app))), have = now.filter((l) => l.status === 'approved' && !l.demo);
  const dropped = list ? have.filter((l) => !coming.has(key(l.app))) : [], added = list ? list.lenders.filter((l) => !have.some((h) => key(h.app) === key(l.app))) : [];
  const save = () => run(async () => { const r = await api<{ added: number; removed: number; total: number }>('POST', '/lenders/import', { ...list, updated: date }); onDone(`Imported ${r.total} apps: ${r.added} new, ${r.removed} no longer on the list.`); });
  return (
    <Dialog title="Import a new SECP list" onClose={onClose}>
      <p>Choose a CSV file with the columns <code>app, company, category</code>. Apps missing from the new list are kept and shown as removed by SECP.</p>
      <label>File<input type="file" accept=".csv,.json,text/csv,application/json" onChange={(e) => pick(e.target.files?.[0])} /></label>
      <label>Date SECP published it<input type="date" required max={today()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      {list && <div className="card plain"><strong>{list.lenders.length} apps in the file</strong><p>New: {added.length ? added.map((l) => l.app).join(', ') : 'none'}</p><p className={dropped.length ? 'error' : ''}>No longer listed: {dropped.length ? dropped.map((l) => l.app).join(', ') : 'none'}</p></div>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="actions"><span className="grow" /><button className="secondary" onClick={onClose}>Cancel</button><button disabled={!list || !date || busy} onClick={save}>Import list</button></div>
    </Dialog>
  );
}

export function LendersPage() {
  const load = useLoad<Lenders>('/lenders');
  const [q, setQ] = useState(''), [open, setOpen] = useState<Lender | typeof EMPTY | 'import' | null>(null), [note, setNote] = useState<string | null>(null);
  const done = (n: string | null = null) => { setOpen(null); setNote(n); load.reload(); };
  return (
    <Page title="SECP lender list" load={load} note={<>The list every Lender Check is matched against.{load.data && <> SECP published it on <b>{day(load.data.updated)}</b>.</>}</>}
      actions={<><button className="secondary" onClick={() => setOpen(EMPTY)}><Icon n="plus" />Add lender</button><button onClick={() => setOpen('import')}><Icon n="upload" />Import new SECP list</button></>}>{(d) => {
        const shown = d.lenders.filter((l) => `${l.app} ${l.company}`.toLowerCase().includes(q.toLowerCase()));
        return (
          <>
            {note && <p className="notice ok" role="status"><Icon n="check" />{note}</p>}
            <div className="kpis">
              <Kpi label="Approved apps" value={d.lenders.filter((l) => l.status === 'approved' && !l.demo).length} note="From SECP's whitelist" />
              <Kpi label="Not approved" value={d.lenders.filter((l) => l.status !== 'approved').length} note="Known, and borrowers are warned" />
              <Kpi label="Checked but unknown" value={d.unknown.length} note="Names borrowers typed in the app" />
              <Kpi label="Lender Checks" value={num(d.checksWeek)} note="Last 7 days" />
            </div>
            <label className="search"><Icon n="search" /><input aria-label="Search lenders" placeholder="Search lenders" value={q} onChange={(e) => setQ(e.target.value)} /></label>
            <div className="card table"><table>
              <thead><tr><th>Lender</th><th>Type</th><th>SECP status</th><th>Risky permissions</th><th>Checks, 7 days</th><th>Updated</th><th /></tr></thead>
              <tbody>{shown.map((l) => { const [label, tone, icon] = STATUS[l.status]; return (
                <tr key={l.id}><td><div className="name">{l.app} {l.demo && <Demo />}</div><small>{l.company}</small></td><td>{l.category}</td><td><Chip tone={tone} icon={icon}>{label}</Chip></td><td>{l.permissions.length ? l.permissions.map((p) => PERMISSION[p]).join(', ') : 'None recorded'}</td><td>{num(l.checks)}</td><td>{day(l.updated)}</td><td className="right"><button className="link" aria-label={`Edit ${l.app}`} onClick={() => setOpen(l)}>Edit</button></td></tr>
              ); })}{!shown.length && <tr><td colSpan={7} className="muted">No lender matches.</td></tr>}</tbody>
            </table></div>
            {d.unknown.length > 0 && <><h2>Checked by borrowers, not on any list</h2><div className="card table"><table><thead><tr><th>Name typed</th><th>Checks</th><th /></tr></thead><tbody>{d.unknown.map((u) => <tr key={u.name}><td className="name">{u.name}</td><td>{num(u.checks)}</td><td className="right"><button className="link" onClick={() => setOpen({ ...EMPTY, app: u.name })}>Add to list</button></td></tr>)}</tbody></table></div></>}
            {open === 'import' ? <ImportForm now={d.lenders} onClose={() => setOpen(null)} onDone={done} /> : open && <LenderForm start={open} onClose={() => setOpen(null)} onDone={() => done('Saved. The app uses it from now on.')} />}
          </>
        );
      }}</Page>
  );
}

export function BorrowersPage() {
  const load = useLoad<Borrower[]>('/borrowers');
  const [q, setQ] = useState(''), [level, setLevel] = useState(''), [asking, setAsking] = useState<Borrower | null>(null);
  const { busy, error, run } = useChange();
  const block = async (b: Borrower) => { if (await run(() => api('POST', `/borrowers/${b.id}/block`, { blocked: !b.blocked }))) { setAsking(null); load.reload(); } };
  return (
    <Page title="Borrowers" note="Names and numbers are masked. Loan details stay private to each borrower." load={load}>{(d) => (
      <>
        <div className="filters"><label className="search"><Icon n="search" /><input aria-label="Search by ID or last digits" placeholder="Search by ID or last 3 digits" value={q} onChange={(e) => setQ(e.target.value)} /></label>
          <select aria-label="Risk level" value={level} onChange={(e) => setLevel(e.target.value)}><option value="">All risk levels</option><option>High</option><option>Moderate</option><option>Low</option></select></div>
        {error && !asking && <p className="error" role="alert">{error}</p>}
        <BorrowerTable busy={busy} onBlock={(b) => (b.blocked ? block(b) : setAsking(b))} rows={d.filter((b) => (!level || b.level === level) && `br-${String(b.id).padStart(5, '0')} ${b.phone.slice(-3)}`.includes(q.trim().toLowerCase()))} />
        {asking && <Dialog title={`Block BR-${String(asking.id).padStart(5, '0')}?`} onClose={() => setAsking(null)}><p>They are signed out at once and cannot sign in until you unblock them. Their data is kept.</p>{error && <p className="error" role="alert">{error}</p>}<div className="actions"><span className="grow" /><button className="secondary" onClick={() => setAsking(null)}>Cancel</button><button className="danger solid" disabled={busy} onClick={() => block(asking)}>Block</button></div></Dialog>}
      </>
    )}</Page>
  );
}

const SENT: Record<string, [string, Tone]> = { sent: ['Sent', 'ok'], no_device: ['No phone', 'mute'], failed: ['Failed', 'bad'], sending: ['Sending', 'info'] };
const KIND = { due: 'Repayment due', report: 'Report over a month old', health: 'Credit Health dropped' };
export function RemindersPage() {
  const load = useLoad<Reminders>('/reminders');
  return (
    <Page title="Reminders" note="Sent 3, 2 and 1 days before, on the day, and daily while late, until paid. They go out between 9 am and 9 pm." load={load}>{(d) => {
      const sum = (k: 'sent' | 'noDevice' | 'failed') => d.days.reduce((a, x) => a + x[k], 0);
      return (
        <>
          <div className="kpis three"><Kpi label="Sent" value={num(sum('sent'))} note="Accepted for delivery, last 14 days" /><Kpi label="No phone" value={num(sum('noDevice'))} note="The app is not set up for push there" /><Kpi label="Failed" value={num(sum('failed'))} note="Last 14 days" /></div>
          <div className="card table"><table><thead><tr><th>Day</th><th>Borrower</th><th>Reminder</th><th>Lender</th><th>Due</th><th>Result</th></tr></thead>
            <tbody>{d.last.map((r) => <tr key={r.id}><td>{day(r.day)}</td><td>BR-{String(r.borrower).padStart(5, '0')}</td><td>{KIND[r.kind]}</td><td>{r.lender || '–'}</td><td>{r.kind === 'due' ? day(r.due) : '–'}</td><td><Chip tone={SENT[r.status]?.[1] ?? 'mute'}>{SENT[r.status]?.[0] ?? r.status}</Chip></td></tr>)}{!d.last.length && <tr><td colSpan={6} className="muted">No reminders yet.</td></tr>}</tbody></table></div>
        </>
      );
    }}</Page>
  );
}

const FEATURE: Record<string, string> = { late_days: 'Days late right now', lenders_open: 'Lenders owed', app_owed_share: 'Owed to loan apps', due_30_share: 'Due in 30 days', on_time_share: 'Paid on time', payments_made: 'Payments made', debt_cycle: 'Debt cycle', new_loans_60: 'New loans, 60 days', history_months: 'Months of history' };
export function ModelPage() {
  const load = useLoad<Model>('/model');
  return (
    <Page title="AI model" note="How well the missed-payment model does on borrowers it never saw in training." load={load}>{(m) => {
      const imp = Object.entries(m.importance).sort((a, b) => b[1] - a[1]);
      return (
        <>
          {m.trained_on === 'simulated' && <p className="notice"><Icon n="alert" />Trained and tested on simulated borrowers only. These scores do not show how it would do on real people.</p>}
          <div className="kpis"><Kpi label="AUC" value={m.metrics.auc.toFixed(2)} note="0.5 is guessing, 1 is perfect" /><Kpi label="Recall" value={pct(m.metrics.recall)} note="Of missed payments, how many it caught" /><Kpi label="Precision" value={pct(m.metrics.precision)} note="Of its warnings, how many were right" /><Kpi label="Accuracy" value={pct(m.metrics.accuracy)} note={`${pct(1 - m.miss_rate)} comes from always saying "paid"`} /></div>
          <div className="two">
            <section className="card"><h2>What moves the answer</h2><p className="muted">Average push on the risk, in percentage points</p><Bars max={imp[0][1]} rows={imp.map(([k, v]) => ({ label: FEATURE[k] ?? k, value: v, text: (v * 100).toFixed(1) }))} /></section>
            <section className="card"><h2>Does the percentage mean what it says?</h2><p className="muted">Test borrowers grouped by the level the app shows</p><table><thead><tr><th>Level</th><th>Borrowers</th><th>Predicted</th><th>Really missed</th></tr></thead><tbody>{m.calibration.map((c) => <tr key={c.level}><td><Chip tone={LEVEL[c.level]}>{c.level}</Chip></td><td>{num(c.borrowers)}</td><td>{pct(c.predicted)}</td><td>{pct(c.missed)}</td></tr>)}</tbody></table></section>
          </div>
          <h2>Models compared</h2>
          <div className="card table"><table><thead><tr><th>Model</th><th>AUC</th><th>Recall</th><th>Precision</th><th>Accuracy</th></tr></thead><tbody>{Object.entries(m.comparison).map(([k, c]) => <tr key={k}><td><div className="name">{k} {m.name.startsWith(k) && <Chip tone="ok" icon="check">In use</Chip>}</div></td><td>{c.auc.toFixed(3)}</td><td>{pct(c.recall, 1)}</td><td>{pct(c.precision, 1)}</td><td>{pct(c.accuracy, 1)}</td></tr>)}</tbody></table></div>
          <p className="muted">{num(m.train_rows)} borrowers to train on, {num(m.test_rows)} to test on. The details are in ml/report.md.</p>
        </>
      );
    }}</Page>
  );
}

export function SettingsPage() {
  const [f, setF] = useState({ old: '', new: '', again: '' }), [done, setDone] = useState(false);
  const { busy, error, run, setError } = useChange();
  const save = async (e: FormEvent) => { e.preventDefault(); setDone(false); if (f.new !== f.again) return setError('The two new passwords are different.'); if (await run(() => api('POST', '/password', { old: f.old, new: f.new }).catch((e) => { throw e.key === 'login' ? new Error('Your current password is not right.') : e; }))) { setDone(true); setF({ old: '', new: '', again: '' }); } };
  const box = (k: keyof typeof f, label: string, auto: string) => <label>{label}<input type="password" required autoComplete={auto} minLength={k === 'old' ? undefined : 12} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>;
  return (
    <Page title="Settings" note="Your admin account." load={{ data: true, error: null }}>{() => (
      <form className="card narrow" onSubmit={save}><h2>Change password</h2>{box('old', 'Current password', 'current-password')}{box('new', 'New password, 12 characters or more', 'new-password')}{box('again', 'New password again', 'new-password')}
        {error && <p className="error" role="alert">{error}</p>}{done && <p className="notice ok" role="status"><Icon n="check" />Your password is changed.</p>}<button disabled={busy}>Change password</button></form>
    )}</Page>
  );
}
