"""Original 60 s music bed for the CrediTrack promo, synthesised from scratch (no samples).

120 BPM, 4/4, C major, I-V-vi-IV. Soft pad + plucked arpeggio + kick/clap/hat.
Bars 0-3 are sparse (the 'problem' half), the full beat drops at 16 s (logo reveal),
and the last bar rings out. Writes assets/music/bed.wav (44.1 kHz stereo).
"""
import numpy as np, wave, pathlib

SR = 44100
BPM = 120
BEAT = 60 / BPM
DUR = 60.0
N = int(SR * DUR)
t_all = np.arange(N) / SR
L = np.zeros(N); R = np.zeros(N)
rng = np.random.default_rng(7)  # seeded

def midi(m): return 440 * 2 ** ((m - 69) / 12)

def add(sig, start, pan=0.0, gain=1.0):
    i = int(start * SR)
    if i >= N: return
    sig = sig[: N - i] * gain
    L[i:i + len(sig)] += sig * (1 - pan) ** 0.5
    R[i:i + len(sig)] += sig * (1 + pan) ** 0.5

def env(n, a, d, s, r, sus_len):
    a, d, r = int(a * SR), int(d * SR), int(r * SR)
    sl = max(0, n - a - d - r)
    e = np.concatenate([np.linspace(0, 1, a, False), np.linspace(1, s, d, False), np.full(sl, s), np.linspace(s, 0, r)])
    return e[:n] if len(e) >= n else np.pad(e, (0, n - len(e)))

def pad(freqs, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = sum(np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t + 0.3) + 0.12 * np.sin(2 * np.pi * 3 * f * t) for f in freqs)
    x += sum(0.5 * np.sin(2 * np.pi * f * 1.004 * t) for f in freqs)  # gentle chorus
    return x / len(freqs) * env(n, 0.4, 0.3, 0.8, 0.6, 0)

def pluck(f, dur=0.45):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.4 * np.sin(2 * np.pi * 2 * f * t) + 0.15 * np.sin(2 * np.pi * 4 * f * t)
    return x * np.exp(-t * 9)

def kick():
    n = int(0.35 * SR); t = np.arange(n) / SR
    f = 50 + 90 * np.exp(-t * 30)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)

def clap():
    n = int(0.22 * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n)
    x = np.convolve(x, np.ones(6) / 6, "same")
    return x * np.exp(-t * 22) * 0.6

def hat():
    n = int(0.06 * SR); t = np.arange(n) / SR
    x = np.diff(rng.standard_normal(n + 1))
    return x * np.exp(-t * 70) * 0.25

def bass(f, dur):
    n = int(dur * SR); t = np.arange(n) / SR
    x = np.sin(2 * np.pi * f * t) + 0.25 * np.sin(2 * np.pi * 2 * f * t)
    return x * env(n, 0.01, 0.1, 0.7, 0.08, 0)

# C, G, Am, F (pad voicings, root for bass, arpeggio notes)
CH = [([60, 64, 67, 72], 36, [72, 76, 79, 76]), ([59, 62, 67, 71], 43, [71, 74, 79, 74]),
      ([57, 60, 64, 69], 45, [69, 72, 76, 72]), ([57, 60, 65, 69], 41, [69, 72, 77, 72])]
BAR = 4 * BEAT
bars = int(DUR / BAR)
for b in range(bars):
    t0 = b * BAR
    notes, root, arp = CH[b % 4]
    full = 8 <= b < bars - 1          # beat drops at 16 s
    intro = b < 8
    add(pad([midi(m) for m in notes], BAR + 0.5), t0, gain=0.16 if intro else 0.13)
    # arpeggio: 8ths
    for k in range(8):
        if intro and b < 2 and k % 2: continue
        add(pluck(midi(arp[k % 4] + (12 if full and k in (3, 7) else 0))), t0 + k * BEAT / 2, pan=(-0.35 if k % 2 else 0.35), gain=0.10 if intro else 0.12)
    if b >= 2:
        for k in range(4):
            add(bass(midi(root), BEAT * 0.9), t0 + k * BEAT, gain=0.20 if full else 0.13)
    if b >= 4:
        for k in range(4):
            if full or k in (0, 2): add(kick(), t0 + k * BEAT, gain=0.55 if full else 0.35)
    if full:
        for k in (1, 3): add(clap(), t0 + k * BEAT, pan=0.1, gain=0.30)
        for k in range(8): add(hat(), t0 + k * BEAT / 2 + BEAT / 4, pan=0.4, gain=0.9)
# final ring-out chord
add(pad([midi(m) for m in [48, 60, 64, 67, 72]], 4.0), (bars - 1) * BAR, gain=0.20)
add(kick(), (bars - 1) * BAR, gain=0.55)

# rise into the drop (filtered noise swell, 14-16 s)
n = int(2 * SR); t = np.arange(n) / SR
sw = np.convolve(rng.standard_normal(n), np.ones(30) / 30, "same") * (t / 2) ** 2 * 0.25
add(sw, 14.0)

x = np.stack([L, R], 1)
fade = np.ones(N); fo = int(1.5 * SR); fade[-fo:] = np.linspace(1, 0, fo); fade[:int(0.02 * SR)] = np.linspace(0, 1, int(0.02 * SR))
x *= fade[:, None]
x = np.tanh(x * 1.2) / np.tanh(1.2)
x /= np.abs(x).max() / 0.89
out = pathlib.Path(__file__).resolve().parent.parent / "assets" / "music" / "bed.wav"
with wave.open(str(out), "wb") as w:
    w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((x * 32767).astype("<i2").tobytes())
print("wrote", out)
