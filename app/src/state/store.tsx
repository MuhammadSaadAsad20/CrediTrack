import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { errorKey, errorText, Key, Lang, setLanguage } from '../i18n';
import type { Overview } from '../logic/loans';
import { cancelReminders, pushToken, scheduleReminders } from '../platform/notify';
import { api, ApiError, hasToken, setToken, sinceHeard } from './api';
import { EXPIRE_AFTER_MS, MAX_PIN_TRIES, sessionPhase } from './session';

type Store = {
  lang: Lang; setLang(l: Lang): void;
  /** Everything about the signed-in Borrower, as the server last sent it. */
  data: Overview | null; locked: boolean;
  /** Shown on the sign-in screen after the session ended by itself. */
  notice: Key | null;
  /** The last thing that went wrong, shown at the bottom of the screen until dismissed. */
  problem: string | null; dismiss(): void;
  pinTriesLeft: number; secondsToExpiry: number;
  sendCode(phone: string, cnic: string): Promise<{ demoCode?: string }>;
  /** True when a PIN still has to be chosen, because there is none or it was forgotten. */
  verify(phone: string, code: string): Promise<boolean>;
  setPin(pin: string): Promise<boolean>;
  /** Loads the Borrower's data and opens the app. */
  enter(): Promise<void>;
  /** Removes the account from the server. */
  deleteAccount(): Promise<void>;
  unlock(pin: string): Promise<void>; unlockByFinger(): void; forgotPin(): void;
  signOut(): Promise<void>;
  /** Changes something on the server. True when it worked; otherwise `problem` says why. */
  act(method: string, path: string, body?: object | Blob): Promise<boolean>;
  /** Opening the system file picker sends a phone app to the background; that must not lock it. */
  whilePicking<R>(f: () => Promise<R>): Promise<R>;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;
/** For screens that only exist while signed in. */
export function useData(): Overview {
  const { data } = useStore();
  // Signing out empties the store a moment before the screens close, so they keep showing the last data.
  const [kept, keep] = useState(data);
  if (data && data !== kept) keep(data);
  return (data ?? kept)!;
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');
  const [data, setData] = useState<Overview | null>(null);
  const [locked, setLocked] = useState(false);
  const [notice, setNotice] = useState<Key | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [tries, setTries] = useState(MAX_PIN_TRIES);
  const [secondsToExpiry, setSecondsToExpiry] = useState(EXPIRE_AFTER_MS / 1000);
  const lastUsed = useRef(0), picking = useRef(false), forgot = useRef(false);
  const signedIn = data !== null;

  const applyLang = (l: Lang) => { setLanguage(l); setLangState(l); AsyncStorage.setItem('creditrack:lang', l); };
  useEffect(() => { AsyncStorage.getItem('creditrack:lang').then((l) => { if (l === 'ur') { setLanguage('ur'); setLangState('ur'); } }); }, []);

  /** Ends the session on this phone. The server ends its side by itself, and reminders keep coming. */
  const leave = (why: Key | null = null) => { setToken(null); setData(null); setLocked(false); setTries(MAX_PIN_TRIES); setProblem(null); setNotice(why); };
  const unlocked = () => { lastUsed.current = Date.now(); setLocked(false); setTries(MAX_PIN_TRIES); };
  const failed = (e: unknown) => {
    const key = e instanceof ApiError ? e.key : 'server';
    if (key === 'pin_ended') forgot.current = true;
    if (key === 'session_ended' || key === 'pin_ended') leave(errorKey(key)); else setProblem(errorText(key, e instanceof ApiError ? e.with_ : {}));
  };
  const show = (d: Overview) => { setData(d); if (!d.borrower.push) scheduleReminders(d); };

  useEffect(() => {
    if (!signedIn) return;
    const check = () => {
      const idle = Date.now() - lastUsed.current;
      setSecondsToExpiry(Math.max(0, Math.ceil((EXPIRE_AFTER_MS - idle) / 1000)));
      const phase = sessionPhase(idle, locked);
      if (phase === 'expired') return leave('You were away for 5 minutes, so we signed you out. Sign in with a new code.');
      if (phase === 'locked') setLocked(true);
      // Tell the server the app is in use even when nothing needs loading.
      else if (sinceHeard() > 60_000 && idle < 60_000 && hasToken()) api('POST', '/me/seen').catch((e) => { if (e.key === 'session_ended') failed(e); });
    };
    const timer = setInterval(check, 1000);
    const app = AppState.addEventListener('change', (s) => { if (s === 'background' && !picking.current) setLocked(true); else if (s === 'active') check(); });
    // Typing the PIN is not "using the app", so a locked session still expires on time.
    const used = () => { if (!locked && Date.now() - lastUsed.current < EXPIRE_AFTER_MS) lastUsed.current = Date.now(); };
    const events = ['pointerdown', 'keydown', 'wheel'] as const;
    if (Platform.OS === 'web') events.forEach((e) => document.addEventListener(e, used, { passive: true }));
    return () => { clearInterval(timer); app.remove(); if (Platform.OS === 'web') events.forEach((e) => document.removeEventListener(e, used)); };
    // `failed` only calls setters, so the first one stays right.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, locked]);

  const act: Store['act'] = async (method, path, body) => {
    setProblem(null);
    try {
      const d = await api<Overview | null>(method, path, body);
      if (d?.loans && d.borrower) show(d);
      return true;
    } catch (e) { failed(e); return false; }
  };

  const store: Store = {
    lang, data, locked, notice, problem, pinTriesLeft: tries, secondsToExpiry, act,
    dismiss: () => setProblem(null),
    setLang(l) { applyLang(l); if (signedIn) act('PATCH', '/me', { lang: l }); },
    sendCode: (phone, cnic) => api('POST', '/auth/code', { phone, cnic, consent: true }),
    async verify(phone, code) {
      const r = await api<{ token: string; hasPin: boolean }>('POST', '/auth/verify', { phone, code });
      setToken(r.token);
      return !r.hasPin || forgot.current;
    },
    setPin: async (pin) => { const ok = await act('POST', '/me/pin', { pin }); if (ok) forgot.current = false; return ok; },
    async enter() {
      try {
        const d = await api<Overview>('GET', '/me');
        if (d.borrower.lang !== lang) await api('PATCH', '/me', { lang });
        unlocked(); setNotice(null); setProblem(null); setSecondsToExpiry(EXPIRE_AFTER_MS / 1000); show(d);
        const push = await pushToken();
        if (push) { await api('PUT', '/me/push-token', { token: push }); await cancelReminders(); }
      } catch (e) { failed(e); }
    },
    async unlock(pin) {
      try { await api('POST', '/me/unlock', { pin }); unlocked(); } catch (e) {
        if (e instanceof ApiError && e.key === 'pin_wrong') setTries(+e.with_.left); else failed(e);
      }
    },
    unlockByFinger: unlocked,
    forgotPin() { forgot.current = true; leave(); },
    async deleteAccount() { if (await act('DELETE', '/me')) { await cancelReminders(); leave('Your account and all its data were deleted.'); } },
    async signOut() { await api('POST', '/me/signout').catch(() => {}); await cancelReminders(); leave(); },
    async whilePicking(f) { picking.current = true; try { return await f(); } finally { picking.current = false; lastUsed.current = Date.now(); } },
  };

  return (
    <Ctx.Provider value={store}>
      <View style={{ flex: 1 }} onTouchStart={() => { if (!locked) lastUsed.current = Date.now(); }}>{children}</View>
    </Ctx.Provider>
  );
}
