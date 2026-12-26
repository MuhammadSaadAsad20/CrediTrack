import Constants from 'expo-constants';
import { Platform } from 'react-native';

/** Set EXPO_PUBLIC_API_URL for a hosted server. In development the server runs on the same laptop as Expo. */
const base = process.env.EXPO_PUBLIC_API_URL
  ?? `http://${(Platform.OS === 'web' ? globalThis.location?.hostname : Constants.expoConfig?.hostUri?.split(':')[0]) ?? 'localhost'}:8080`;

/** `key` is one of the server's error keys, or 'offline'. */
export class ApiError extends Error {
  constructor(public key: string, public with_: Record<string, string | number> = {}) { super(key); }
}

let token: string | null = null;
/** When the server last heard from us, so an active Borrower's session is kept alive. */
let heard = 0;
/** Kept in memory only: closing the app ends the session on this phone. */
export const setToken = (t: string | null) => { token = t; };
export const hasToken = () => token !== null;
export const sinceHeard = () => Date.now() - heard;

export async function api<R = unknown>(method: string, path: string, body?: object | Blob): Promise<R> {
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 20_000);
  const file = typeof Blob !== 'undefined' && body instanceof Blob;
  let res: Response, data: any = null;
  try {
    res = await fetch(base + path, {
      method, signal: stop.signal, body: file ? (body as Blob) : body ? JSON.stringify(body) : undefined,
      headers: { ...(body ? { 'Content-Type': file ? 'application/pdf' : 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    if (res.status !== 204) data = await res.json().catch(() => null);
  } catch { throw new ApiError('offline'); } finally { clearTimeout(timer); }
  if (!res.ok) throw new ApiError(data?.error ?? (res.status === 413 ? 'too_big' : 'server'), data?.with);
  heard = Date.now();
  return data as R;
}
