export const C = {
  em: '#00B67A', emBtn: '#008755', emInk: '#007A4D', emSoft: '#E3F8EF',
  ink: '#0B1B33', ink2: '#47566E', ink3: '#66758C', line: '#E0E6EE', bg: '#F3F6F9', card: '#FFFFFF',
  amber: '#F5A000', amberInk: '#8A5200', amberSoft: '#FFF3D6',
  coral: '#EF4444', coralInk: '#B42318', coralSoft: '#FDECEC',
  blueInk: '#1D4ED8', blueSoft: '#E8EFFF', mute: '#E9EDF3',
};
export type Tone = 'ok' | 'warn' | 'bad' | 'info' | 'mute';
export const TONE: Record<Tone, { bg: string; fg: string; solid: string }> = {
  ok: { bg: C.emSoft, fg: C.emInk, solid: C.em },
  warn: { bg: C.amberSoft, fg: C.amberInk, solid: C.amber },
  bad: { bg: C.coralSoft, fg: C.coralInk, solid: C.coral },
  info: { bg: C.blueSoft, fg: C.blueInk, solid: C.blueInk },
  mute: { bg: C.mute, fg: C.ink2, solid: C.ink3 },
};
export const SHADOW = { boxShadow: '0 4px 16px rgba(11,27,51,0.07)' };
