import '@fontsource-variable/inter';
import { FormEvent, StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { api, token } from './api';
import { BorrowersPage, LendersPage, ModelPage, OverviewPage, RemindersPage, SettingsPage } from './pages';
import './style.css';
import { Icon, IconName, Logo, useChange } from './ui';

const PAGES: { id: string; label: string; icon: IconName; page: () => React.JSX.Element }[] = [
  { id: 'overview', label: 'Overview', icon: 'grid', page: OverviewPage }, { id: 'lenders', label: 'SECP lender list', icon: 'shield', page: LendersPage }, { id: 'borrowers', label: 'Borrowers', icon: 'users', page: BorrowersPage },
  { id: 'reminders', label: 'Reminders', icon: 'bell', page: RemindersPage }, { id: 'model', label: 'AI model', icon: 'sparkle', page: ModelPage }, { id: 'settings', label: 'Settings', icon: 'gear', page: SettingsPage },
];

function SignIn({ notice, onDone }: { notice: string | null; onDone: () => void }) {
  const [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const { busy, error, run } = useChange();
  const send = async (e: FormEvent) => { e.preventDefault(); if (await run(async () => token.set((await api<{ token: string }>('POST', '/login', { email, password })).token))) onDone(); };
  return (
    <main className="signin"><form className="card" onSubmit={send}>
      <div className="brand dark"><Logo />CrediTrack <small>ADMIN</small></div>
      {notice && <p className="notice">{notice}</p>}
      <label>Email<input type="email" required autoFocus autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label>Password<input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={busy}>Sign in</button>
    </form></main>
  );
}

function App() {
  const [on, setOn] = useState(token.get() !== null), [notice, setNotice] = useState<string | null>(null);
  const [id, setId] = useState(location.hash.slice(1));
  const leave = (why: string | null) => { token.set(null); setNotice(why); setOn(false); };
  useEffect(() => {
    const hash = () => setId(location.hash.slice(1)), out = () => leave('You were signed out. Sign in again.');
    window.addEventListener('hashchange', hash); window.addEventListener('signed-out', out);
    return () => { window.removeEventListener('hashchange', hash); window.removeEventListener('signed-out', out); };
  }, []);
  if (!on) return <SignIn notice={notice} onDone={() => setOn(true)} />;
  const now = PAGES.find((p) => p.id === id) ?? PAGES[0];
  return (
    <div className="shell">
      <nav><div className="brand"><Logo />CrediTrack <small>ADMIN</small></div>
        {PAGES.map((p) => <a key={p.id} href={`#${p.id}`} aria-current={p === now ? 'page' : undefined}><Icon n={p.icon} size={20} />{p.label}</a>)}
        <button onClick={() => leave(null)}><Icon n="out" size={20} />Sign out</button></nav>
      <main><now.page key={now.id} /></main>
    </div>
  );
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
