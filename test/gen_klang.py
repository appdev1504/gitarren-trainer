"""Test-Audio für den Klang-Check: python3 test/gen_klang.py ZIELORDNER
Jeder Griff einmal sauber und je einmal mit einer stummen Saite (Finger berührt sie: kurzer Klopfer statt Ton).
Dateiname: <Griff>__<stumme Saite oder ->__<Variante>.wav"""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_audio import strum, write, SHAPES, SR

rng = np.random.default_rng(11)


def thud(dur=0.05, amp=0.25):
    # gedämpfte Saite: kurzes, breitbandiges Klopfen ohne stehenden Ton
    n = int(dur * SR)
    x = rng.normal(0, 1, n) * np.exp(-np.arange(n) / (0.006 * SR))
    return amp * x / (np.max(np.abs(x)) + 1e-9)


def case(frets, dead, k):
    sig = np.zeros(int(2.0 * SR))
    body = strum(frets, 1.2, 'down' if k % 2 == 0 else 'up', amp=0.5, mute=[dead] if dead is not None else None, detune=rng.uniform(-8, 8))
    at = int(0.45 * SR)
    sig[at:at + len(body)] += body
    if dead is not None:
        pos = at + int((dead * 0.016) * SR)
        t = thud()
        sig[pos:pos + len(t)] += t
    sig += rng.normal(0, 0.0015, len(sig))  # Raumrauschen
    return sig


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    chords = ['A', 'Am', 'C', 'D', 'Dm', 'E', 'Em', 'G', 'A7', 'D7', 'E7', 'B7', 'F', 'Cadd9', 'G/B']
    n = 0
    for c in chords:
        frets = SHAPES[c]
        for k in range(3):
            write(f'{out}/{c.replace("/", "_")}__-__{k}.wav', case(frets, None, k)); n += 1
        for s, f in enumerate(frets):
            if f < 0: continue
            for k in range(2):
                write(f'{out}/{c.replace("/", "_")}__{s}__{k}.wav', case(frets, s, k)); n += 1
    print(n, 'Dateien')
