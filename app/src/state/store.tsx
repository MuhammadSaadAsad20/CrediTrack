import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { Day, dayOf } from '../logic/dates';
import { Loan, markPaid } from '../logic/loans';
import type { CreditReport } from '../logic/report';
import { EXPIRE_AFTER_MS, MAX_PIN_TRIES, sessionPhase } from '../logic/session';

type ReportInfo = Omit<CreditReport, 'loans'>;
/** What is kept on the device for one phone number. The CNIC is never stored. */
type Saved = { pin: string | null; loans: Loan[]; report: ReportInfo | null };
const EMPTY: Saved = { pin: null, loans: [], report: null };

type Store = Saved & {
  signedIn: boolean; locked: boolean; phone: string; today: Day;
  /** Shown on the sign-in screen after the session ended by itself. */
  notice: string | null; pinTriesLeft: number; secondsToExpiry: number;
  /** After a correct code. True when this number already has a PIN and is now signed in. */
  openAccount(phone: string): Promise<boolean>;
  signIn(pin: string): void; signOut(notice?: string): void; unlock(pin: string): void;
  addLoan(l: Loan): void; useReport(r: CreditReport): void; pay(loanId: string, index: number): void; clearData(): void;
  /** Opening the system file picker sends a phone app to the background; that must not lock it. */
  whilePicking<R>(f: () => Promise<R>): Promise<R>;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

export function StoreProvider({ children }: { children: ReactNode }) {
  const [saved, setSaved] = useState<Saved>(EMPTY);
  const [phone, setPhone] = useState('');
  const [signedIn, setSignedIn] = useState(false);
  const [locked, setLocked] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [tries, setTries] = useState(MAX_PIN_TRIES);
  const [now, setNow] = useState(() => Date.now());
  const [secondsToExpiry, setSecondsToExpiry] = useState(EXPIRE_AFTER_MS / 1000);
  const lastUsed = useRef(0);
  const picking = useRef(false);

  const save = (next: Saved) => { setSaved(next); if (phone) AsyncStorage.setItem(`creditrack:${phone}`, JSON.stringify(next)); };

  const begin = () => { lastUsed.current = Date.now(); setNow(Date.now()); setLocked(false); setNotice(null); setTries(MAX_PIN_TRIES); setSignedIn(true); };
  const signOut = (why?: string) => { setSignedIn(false); setLocked(false); setTries(MAX_PIN_TRIES); setSaved(EMPTY); setPhone(''); setNotice(why ?? null); };

  useEffect(() => {
    if (!signedIn) return;
    const check = () => {
      const idle = Date.now() - lastUsed.current;
      setNow(Date.now());
      setSecondsToExpiry(Math.max(0, Math.ceil((EXPIRE_AFTER_MS - idle) / 1000)));
      const phase = sessionPhase(idle, locked);
      if (phase === 'expired') signOut('You were away for 5 minutes, so we signed you out. Sign in with a new code.');
      else if (phase === 'locked') setLocked(true);
    };
    const timer = setInterval(check, 1000);
    const leave = () => { if (!picking.current) setLocked(true); };
    const app = AppState.addEventListener('change', (s) => { if (s === 'background') leave(); else if (s === 'active') check(); });
    // Typing the PIN is not "using the app", so a locked session still expires on time.
    const used = () => { if (!locked && Date.now() - lastUsed.current < EXPIRE_AFTER_MS) lastUsed.current = Date.now(); };
    const events = ['pointerdown', 'keydown', 'wheel'] as const;
    if (Platform.OS === 'web') events.forEach((e) => document.addEventListener(e, used, { passive: true }));
    return () => { clearInterval(timer); app.remove(); if (Platform.OS === 'web') events.forEach((e) => document.removeEventListener(e, used)); };
  }, [signedIn, locked]);

  const store: Store = {
    ...saved, signedIn, locked, phone, notice, pinTriesLeft: tries, today: dayOf(new Date(now)),
    secondsToExpiry,
    async openAccount(p) {
      const raw = await AsyncStorage.getItem(`creditrack:${p}`);
      let account = EMPTY;
      try { if (raw) account = { ...EMPTY, ...JSON.parse(raw) }; } catch { /* unreadable data: start fresh */ }
      setPhone(p); setSaved(account);
      if (account.pin) begin();
      return !!account.pin;
    },
    signIn(pin) { save({ ...saved, pin }); begin(); },
    signOut,
    unlock(pin) {
      if (pin === saved.pin) { lastUsed.current = Date.now(); setNow(Date.now()); setLocked(false); setTries(MAX_PIN_TRIES); }
      else if (tries <= 1) signOut('Three wrong PINs. Sign in with a new code.');
      else setTries(tries - 1);
    },
    addLoan: (l) => save({ ...saved, loans: [...saved.loans, l] }),
    useReport: ({ loans, ...report }) => save({ ...saved, report, loans: [...loans, ...saved.loans.filter((l) => l.source === 'self')] }),
    pay: (id, i) => save({ ...saved, loans: markPaid(saved.loans, id, i, dayOf(new Date())) }),
    clearData: () => save({ ...EMPTY, pin: saved.pin }),
    async whilePicking(f) { picking.current = true; try { return await f(); } finally { picking.current = false; lastUsed.current = Date.now(); } },
  };

  return (
    <Ctx.Provider value={store}>
      <View style={{ flex: 1 }} onTouchStart={() => { if (!locked) lastUsed.current = Date.now(); }}>{children}</View>
    </Ctx.Provider>
  );
}
