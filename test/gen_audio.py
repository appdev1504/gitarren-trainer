"""Erzeugt Test-Audio: gezupfte Nylonsaiten (additiv), Akkord-Anschläge, Einzeltöne, Drums.
Unabhängig vom App-Synth, damit die Tests nicht die eigenen Annahmen bestätigen."""
import json, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter

SR = 48000
rng = np.random.default_rng(7)
STRINGS = [40, 45, 50, 55, 59, 64]

SHAPES = {
    'C': [-1, 3, 2, 0, 1, 0], 'C7': [-1, 3, 2, 3, 1, 0], 'Cadd9': [-1, 3, 2, 0, 3, 3],
    'D': [-1, -1, 0, 2, 3, 2], 'Dm': [-1, -1, 0, 2, 3, 1], 'D7': [-1, -1, 0, 2, 1, 2],
    'E': [0, 2, 2, 1, 0, 0], 'Em': [0, 2, 2, 0, 0, 0], 'E7': [0, 2, 0, 1, 0, 0],
    'F': [-1, -1, 3, 2, 1, 1], 'G': [3, 2, 0, 0, 0, 3], 'G7': [3, 2, 0, 0, 0, 1],
    'A': [-1, 0, 2, 2, 2, 0], 'Am': [-1, 0, 2, 2, 1, 0], 'A7': [-1, 0, 2, 0, 2, 0],
    'B7': [-1, 2, 1, 2, 0, 2], 'Bm': [-1, 2, 4, 4, 3, 2], 'Dsus4': [-1, -1, 0, 2, 3, 3],
    'Asus2': [-1, 0, 2, 2, 0, 0], 'Em7': [0, 2, 2, 0, 3, 0], 'G/B': [-1, 2, 0, 0, 0, 3],
    'OPEN': [0, 0, 0, 0, 0, 0],
}


def pluck(midi, dur, amp=1.0, detune=0.0, bright=1.0):
    f0 = 440 * 2 ** ((midi - 69) / 12) * 2 ** (detune / 1200)
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros(n)
    H = int(min(28, 7000 / f0))
    tau1 = 2.6 * (110 / f0) ** 0.35
    pos = 0.13 + rng.uniform(-0.02, 0.02)
    for h in range(1, H + 1):
        fh = h * f0 * np.sqrt(1 + 1.5e-5 * h * h)
        a = abs(np.sin(np.pi * h * pos)) / h ** (1.55 - 0.25 * (bright - 1))
        tau = tau1 / (1 + 0.22 * (h - 1))
        out += a * np.exp(-t / tau) * np.sin(2 * np.pi * fh * t + rng.uniform(0, 2 * np.pi))
    att = np.minimum(1, t / 0.0025)
    out *= att
    # Fingergeräusch
    k = int(0.006 * SR)
    nz = rng.normal(0, 1, k) * np.exp(-np.arange(k) / (0.0015 * SR))
    b, a_ = butter(2, [800 / (SR / 2), 4000 / (SR / 2)], 'band')
    out[:k] += lfilter(b, a_, nz) * 0.25
    out /= np.max(np.abs(out)) + 1e-9
    return out * amp


def strum(frets, dur=2.2, direction='down', spread=0.016, amp=0.5, detune=0.0, mute=None, only=None):
    n = int(dur * SR)
    out = np.zeros(n)
    idx = [i for i, f in enumerate(frets) if f >= 0]
    if only is not None:
        idx = [i for i in idx if i in only]
    if direction == 'up':
        idx = idx[::-1]
    for j, i in enumerate(idx):
        if mute is not None and i in mute:
            continue
        st = int((j * spread + rng.uniform(0, 0.004)) * SR)
        v = amp * rng.uniform(0.75, 1.15) * (1.1 if i < 3 else 0.9)
        s = pluck(STRINGS[i] + frets[i], dur - st / SR, v, detune)
        out[st:st + len(s)] += s[: n - st]
    return out


def drums(dur, bpm=100, level=0.25):
    n = int(dur * SR)
    out = np.zeros(n)
    beat = 60 / bpm
    t = 0.0
    k = 0
    while t < dur - 0.3:
        i = int(t * SR)
        m = int(0.25 * SR)
        tt = np.arange(m) / SR
        if k % 2 == 0:  # Kick
            f = 50 + 90 * np.exp(-tt / 0.03)
            s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt / 0.12)
        else:  # Snare/Besen
            s = rng.normal(0, 1, m) * np.exp(-tt / 0.08)
            b, a_ = butter(2, [300 / (SR / 2), 6000 / (SR / 2)], 'band')
            s = lfilter(b, a_, s) * 1.6 + 0.4 * np.sin(2 * np.pi * 190 * tt) * np.exp(-tt / 0.05)
        end = min(n, i + m)
        out[i:end] += s[: end - i] * level
        # Hi-Hat-Achtel
        for off in (0, beat / 2):
            j = int((t + off) * SR)
            h = int(0.05 * SR)
            hs = rng.normal(0, 1, h) * np.exp(-np.arange(h) / (0.012 * SR))
            b, a_ = butter(2, 6000 / (SR / 2), 'high')
            e2 = min(n, j + h)
            out[j:e2] += lfilter(b, a_, hs)[: e2 - j] * level * 0.35
        t += beat
        k += 1
    return out


def write(name, x, noise_db=-62):
    x = x + rng.normal(0, 10 ** (noise_db / 20), len(x))
    peak = np.max(np.abs(x))
    if peak > 0.95:
        x = x * 0.95 / peak
    wavfile.write(name, SR, (x * 32767).astype(np.int16))


def seq(events, total):
    out = np.zeros(int(total * SR))
    for t, sig in events:
        i = int(t * SR)
        e = min(len(out), i + len(sig))
        out[i:e] += sig[: e - i]
    return out


if __name__ == '__main__':
    outdir = sys.argv[1] if len(sys.argv) > 1 else '.'
    truth = {}

    # 1) Alle Griffe sauber angeschlagen, je 2x (ab/auf)
    names = [k for k in SHAPES if k != 'OPEN']
    ev, lab, t = [], [], 0.5
    for nme in names:
        for d in ('down', 'up'):
            ev.append((t, strum(SHAPES[nme], 2.0, d, amp=rng.uniform(0.35, 0.6))))
            lab.append([round(t, 3), nme, d])
            t += 2.1
    write(f'{outdir}/chords_clean.wav', seq(ev, t + 1))
    truth['chords_clean'] = lab

    # 2) Störfälle: Leersaiten, Einzelton, nur Bass-Saite, Teil-Anschlag (hohe Saiten), gedämpfte Saite, verstimmt
    ev, lab, t = [], [], 0.5
    cases = [
        ('OPEN', dict(), 'OPEN'),
        ('G', dict(only=[0]), 'NOTE_G2'),
        ('C', dict(only=[1]), 'NOTE_C3'),
        ('D', dict(only=[2]), 'NOTE_D3'),
        ('G', dict(only=[2, 3, 4, 5]), 'G_treble'),
        ('C', dict(only=[3, 4, 5]), 'C_treble'),
        ('D', dict(only=[3, 4, 5]), 'D_treble'),
        ('G', dict(mute=[1]), 'G_muted5'),
        ('C', dict(mute=[4]), 'C_mutedB'),
        ('Em', dict(detune=-25), 'Em_detuned'),
        ('G', dict(detune=-25), 'G_detuned'),
        ('D', dict(detune=20), 'D_detuned'),
        ('Am', dict(detune=-30), 'Am_detuned'),
        ('E', dict(only=[0, 1, 2]), 'E_bass3'),
    ]
    for shape, kw, label in cases:
        ev.append((t, strum(SHAPES[shape], 2.0, amp=0.5, **kw)))
        lab.append([round(t, 3), label, 'down'])
        t += 2.1
    write(f'{outdir}/chords_hard.wav', seq(ev, t + 1))
    truth['chords_hard'] = lab

    # 3) Rhythmus: G-Dur Viertel bei 90 bpm mit Drums aus dem Lautsprecher, dann 2 Takte nur Drums
    bpm = 90
    beat = 60 / bpm
    ev, lab = [], []
    t0 = 1.0
    for b in range(8):
        tt = t0 + b * beat
        ev.append((tt, strum(SHAPES['G'], 1.2, 'down' if b % 2 == 0 else 'up', amp=0.45)))
        lab.append([round(tt, 3), 'G', 'strum'])
    total = t0 + 12 * beat + 1
    g = seq(ev, total)
    d = drums(total, bpm, 0.18)
    dd = np.zeros_like(g)
    k = int((t0 - 0.0) * SR)
    dd[k:] = d[: len(dd) - k]
    write(f'{outdir}/rhythm_drums.wav', g + dd)
    truth['rhythm_drums'] = {'strums': lab, 'bpm': bpm, 't0': t0, 'beats': 12}

    # 4) Einzeltöne für Stimmgerät und Melodie (Leersaiten + gegriffene Töne)
    ev, lab, t = [], [], 0.5
    for m in [40, 45, 50, 55, 59, 64, 42, 47, 52, 57, 62, 67, 69, 72, 76, 43, 48]:
        ev.append((t, pluck(m, 1.4, 0.5)))
        lab.append([round(t, 3), m])
        t += 1.5
    for m, det in [(40, -18), (45, 12), (55, -40), (64, 30)]:
        ev.append((t, pluck(m, 1.4, 0.5, det)))
        lab.append([round(t, 3), m, det])
        t += 1.5
    write(f'{outdir}/notes.wav', seq(ev, t + 1))
    truth['notes'] = lab

    # 5) Stille + Raumgeräusch + Drums allein (darf nichts erkennen)
    total = 8
    x = drums(total, 100, 0.25) + rng.normal(0, 0.003, int(total * SR))
    write(f'{outdir}/only_drums.wav', x)
    truth['only_drums'] = []

    with open(f'{outdir}/truth.json', 'w') as f:
        json.dump(truth, f, indent=1)
    print('ok')
