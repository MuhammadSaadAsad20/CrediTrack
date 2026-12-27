import { DependencyList, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { api, Problem } from './api';

const ICONS = {
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z', shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM9 12l2 2 4-4', users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10 21a2 2 0 0 0 4 0', chart: 'M4 20V10M10 20V4M16 20v-7M22 20H2', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5', plus: 'M12 5v14M5 12h14', upload: 'M12 21V9M7 14l5-5 5 5M5 3h14', check: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8 12l3 3 5-6', x: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15 9l-6 6M9 9l6 6', alert: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.900a2 2 0 0 0-3.4 0zM12 9v4M12 17h.01', clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2', out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9',
};
export type IconName = keyof typeof ICONS;
export const Icon = ({ n, size = 18 }: { n: IconName; size?: number }) => <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[n]} /></svg>;
export const Logo = () => <span className="logo"><svg aria-hidden viewBox="0 0 24 24" width="24" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6.500A8 8 0 1 0 18 17.5" /><path d="m9 12 2.5 2.500L16 10" /></svg></span>;

export type Tone = 'ok' | 'warn' | 'bad' | 'mute' | 'info';
/** A short verdict in its colour. */
export const Mark = ({ tone, icon, children }: { tone: Tone; icon?: IconName; children: ReactNode }) => <span className={`mark ${tone}`}>{icon && <Icon n={icon} size={16} />}{children}</span>;
/** The page's main numbers in one line, each read as a phrase: the figure, then what it counts. */
export const Figures = ({ rows }: { rows: { value: ReactNode; label: string; note?: ReactNode }[] }) => <dl className="figures">{rows.map((r) => <div key={r.label}><dt>{r.label}</dt><dd>{r.value}</dd>{r.note && <dd className="note">{r.note}</dd>}</div>)}</dl>;

export const num = (n: number) => n.toLocaleString('en');
export const pct = (n: number, digits = 0) => `${(n * 100).toFixed(digits)}%`;
export const rs = (n: number) => `Rs ${num(n)}`;
export const day = (s: string) => new Date(s.length === 10 ? `${s}T00:00:00` : s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }).replace('Sept', 'Sep');
/** Today in Pakistan, whatever this computer's time zone is. */
export const today = () => new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10);

/** Loads a page's data, and again on `reload`. */
export function useLoad<R>(path: string, deps: DependencyList = []): { data: R | null; error: string | null; reload: () => Promise<void> } {
  const [data, setData] = useState<R | null>(null), [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => { try { setData(await api<R>('GET', path)); setError(null); } catch (e) { gone(e); setError((e as Error).message); } }, [path]);
  useEffect(() => { reload(); }, [reload, ...deps]);
  return { data, error, reload };
}
/** Tells the app to show the sign-in page when the server ended the session. */
export const gone = (e: unknown) => { if (e instanceof Problem && e.key === 'session_ended') window.dispatchEvent(new Event('signed-out')); };

export function Page<R>({ title, note, actions, load, children }: { title: string; note: ReactNode; actions?: ReactNode; load: { data: R | null; error: string | null }; children: (d: R) => ReactNode }) {
  return (
    <>
      <header className="head"><div><h1>{title}</h1><p>{note}</p></div><div className="actions">{actions}</div></header>
      {load.error && <p className="error" role="alert">{load.error}</p>}
      {load.data ? children(load.data) : !load.error && <p className="muted">Loading…</p>}
    </>
  );
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} onClose={onClose} aria-label={title}><h2>{title}</h2>{children}</dialog>;
}

/** Runs one change at a time and keeps what went wrong. */
export function useChange() {
  const [busy, setBusy] = useState(false), [error, setError] = useState<string | null>(null);
  const run = async (f: () => Promise<unknown>) => { setBusy(true); setError(null); try { await f(); return true; } catch (e) { gone(e); setError((e as Error).message); return false; } finally { setBusy(false); } };
  return { busy, error, run, setError };
}

/** Share of repayments paid by their due date, month by month, on a fixed 0 to 100% scale. */
export function OnTimeChart({ months }: { months: { month: string; due: number; onTime: number }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const W = 620, H = 220, L = 44, B = 28, T = 24;
  const x = (i: number) => L + ((W - L) / months.length) * (i + 0.5), y = (v: number) => T + (H - T - B) * (1 - v), v = (i: number) => months[i].onTime / months[i].due;
  const name = (m: string) => new Date(`${m}-01T00:00:00`).toLocaleDateString('en', { month: 'short' });
  if (!months.length) return <p className="muted">No repayments have fallen due yet.</p>;
  const last = months.length - 1;
  return (
    <div className="chart" onMouseLeave={() => setAt(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={months.map((m, i) => `${name(m.month)} ${pct(v(i))}`).join(', ')}>
        {[0, 0.25, 0.5, 0.75, 1].map((g) => <g key={g}><line x1={L} x2={W} y1={y(g)} y2={y(g)} className="grid" /><text x={L - 8} y={y(g) + 4} textAnchor="end">{pct(g)}</text></g>)}
        {at !== null && <line x1={x(at)} x2={x(at)} y1={T} y2={H - B} className="cross" />}
        <path d={months.map((_, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v(i))}`).join('')} className="line" />
        {months.map((m, i) => <g key={m.month}><circle cx={x(i)} cy={y(v(i))} r={i === at ? 6 : 4.5} className="dot" /><text x={x(i)} y={H - 8} textAnchor="middle">{name(m.month)}</text>{(i === 0 || i === last) && at === null && <text x={x(i)} y={y(v(i)) - 12} textAnchor="middle" className="label">{pct(v(i))}</text>}<rect x={x(i) - (W - L) / months.length / 2} y={0} width={(W - L) / months.length} height={H} fill="transparent" tabIndex={0} onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)} /></g>)}
      </svg>
      {at !== null && <div className="tip" style={{ left: `${(x(at) / W) * 100}%`, top: `${(y(v(at)) / H) * 100}%` }}><strong>{pct(v(at))}</strong> on time<br />{months[at].onTime} of {months[at].due} due in {name(months[at].month)}</div>}
    </div>
  );
}

/** One-colour bars with the value written beside each, longest scale = `max`. */
export const Bars = ({ rows, max }: { rows: { label: ReactNode; value: number; text: string }[]; max: number }) => (
  <div className="bars">{rows.map((r, i) => <div key={i} title={r.text}><span>{r.label}</span><i><b style={{ width: `${max ? (r.value / max) * 100 : 0}%` }} /></i><em>{r.text}</em></div>)}</div>
);
