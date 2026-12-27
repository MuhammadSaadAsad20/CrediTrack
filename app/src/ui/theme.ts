export const C = {
  em: '#00B67A', emBtn: '#008755', emInk: '#007A4D', emSoft: '#E3F8EF',
  ink: '#0B1B33', ink2: '#47566E', ink3: '#5C6B82', line: '#DCE2EA', bg: '#FFFFFF', sunk: '#F2F5F8',
  /** The cover of the khata: Home only. */
  cover: '#00492F', coverInk: '#B9DCCB',
  amber: '#F5A000', amberInk: '#8A5200', amberSoft: '#FFF3D6',
  coral: '#EF4444', coralInk: '#B42318', coralSoft: '#FDECEC',
  blueInk: '#1D4ED8', blueSoft: '#E8EFFF', mute: '#E6EBF1',
};
export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'mute';
export const TONE: Record<Tone, { bg: string; fg: string; solid: string }> = {
  ok: { bg: C.emSoft, fg: C.emInk, solid: C.em },
  warn: { bg: C.amberSoft, fg: C.amberInk, solid: C.amber },
  bad: { bg: C.coralSoft, fg: C.coralInk, solid: C.coral },
  info: { bg: C.blueSoft, fg: C.blueInk, solid: C.blueInk },
  mute: { bg: C.mute, fg: C.ink2, solid: C.ink3 },
};
