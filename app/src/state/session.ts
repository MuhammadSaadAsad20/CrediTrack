export const LOCK_AFTER_MS = 2 * 60_000;
export const EXPIRE_AFTER_MS = 5 * 60_000;
export const MAX_PIN_TRIES = 3;

/** What the app should do after this much inactivity, or after the Borrower left it. */
export const sessionPhase = (idleMs: number, locked: boolean): 'open' | 'locked' | 'expired' =>
  idleMs >= EXPIRE_AFTER_MS ? 'expired' : locked || idleMs >= LOCK_AFTER_MS ? 'locked' : 'open';
