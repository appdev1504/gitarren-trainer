"""Mikro-Ersatz für die Ende-zu-Ende-Tests von Level 0 und v0.10: python3 test/gen_e2e_mini.py
g_mini.wav: Mini-G angeschlagen · em_strings.wav: Em Saite für Saite · open_w60.wav: Leersaiten alle 2 s
c_am.wav: C und Am im Wechsel · open_du60.wav: Leersaiten ab und auf in Achteln (60 BPM)
open_d60.wav: nur Abschläge · clicks60.wav: nur Metronom-Klicks (einer pro Schlag)
open_d60_off.wav: Abschläge bewusst zu früh und zu spät (Timing-Anzeige)
c_am_long.wav: C und Am im Wechsel, lang genug für drei Runden Griffwechsel
d_klang.wav: D dreimal sauber, dann viermal mit gedämpfter hoher e-Saite (Klang-Check)
calib.wav: Einmessen: 3 s Ruhe, jede leere Saite zweimal, dann C und Am je viermal"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_audio import strum, pluck, seq, write, SHAPES, STRINGS, SR
import numpy as np


def click(f):
    # Metronom-Klick wie in der App (kurzer Sinus-Piepser), z. B. aus dem Lautsprecher ins Mikro
    n = int(0.03 * SR)
    return 0.35 * np.sin(2 * np.pi * f * np.arange(n) / SR) * np.exp(-np.arange(n) / (0.006 * SR))

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'e2e')
G_MINI = [-1, -1, 0, 0, 0, 3]

if __name__ == '__main__':
    ev, t = [], 0.4
    for k in range(8):
        ev.append((t, strum(G_MINI, 1.6, 'down' if k % 2 == 0 else 'up', amp=0.5)))
        t += 1.5
    write(f'{OUT}/g_mini.wav', seq(ev, t + 0.6))

    ev, t = [], 0.4
    em = SHAPES['Em']
    for rnd in range(3):
        for s in range(6):
            ev.append((t, pluck(STRINGS[s] + em[s], 1.5, 0.5)))
            t += 1.3
        t += 0.8
    write(f'{OUT}/em_strings.wav', seq(ev, t + 0.5))

    ev, t = [], 0.4
    for k in range(10):
        ev.append((t, strum(SHAPES['OPEN'], 2.0, 'down', amp=0.5)))
        t += 2.0
    write(f'{OUT}/open_w60.wav', seq(ev, t + 0.5))

    ev, t = [], 0.4
    for k in range(10):
        ev.append((t, strum(SHAPES['C'] if k % 2 == 0 else SHAPES['Am'], 1.4, 'down', amp=0.5)))
        t += 1.5
    write(f'{OUT}/c_am.wav', seq(ev, t + 0.5))

    ev = []
    for i in range(6):
        for k in range(2):
            ev.append((3.0 + 2.0 * i + 0.9 * k, pluck(STRINGS[i], 1.4, 0.5)))
    for k in range(4):
        ev.append((15.5 + 1.7 * k, strum(SHAPES['C'], 1.5, 'down', amp=0.5)))
    for k in range(4):
        ev.append((22.5 + 1.7 * k, strum(SHAPES['Am'], 1.5, 'down', amp=0.5)))
    write(f'{OUT}/calib.wav', seq(ev, 31.0))

    ev, t = [], 0.4
    rng = np.random.default_rng(5)
    for k in range(7):
        dead = 5 if k >= 3 else None
        body = strum(SHAPES['D'], 1.8, 'down', amp=0.5, mute=[dead] if dead is not None else None)
        if dead is not None:
            # Finger berührt die Saite: kurzer Klopfer statt Ton
            n = int(0.05 * SR)
            th = rng.normal(0, 1, n) * np.exp(-np.arange(n) / (0.006 * SR))
            pos = int((dead - 2) * 0.016 * SR)
            body = body.copy(); body[pos:pos + n] += 0.25 * th / (np.max(np.abs(th)) + 1e-9)
        ev.append((t, body))
        t += 2.3
    write(f'{OUT}/d_klang.wav', seq(ev, t + 0.5))

    ev, t = [], 0.4
    for k in range(48):
        ev.append((t, strum(SHAPES['C'] if k % 2 == 0 else SHAPES['Am'], 1.3, 'down', amp=0.5)))
        t += 1.4
    write(f'{OUT}/c_am_long.wav', seq(ev, t + 0.5))

    ev, t = [], 0.4
    for k in range(40):
        up = k % 2 == 1
        ev.append((t, strum([-1, -1, 0, 0, 0, 0] if up else SHAPES['OPEN'], 0.9, 'up' if up else 'down', amp=0.28 if up else 0.5)))
        t += 0.5
    write(f'{OUT}/open_du60.wav', seq(ev, t + 0.5))

    # Nur Abschläge (die Aufschläge ausgelassen) und nur Metronom-Klicks, beide im Achtelraster bei 60 BPM
    ev, t = [], 0.4
    for k in range(20):
        ev.append((t, strum(SHAPES['OPEN'], 0.9, 'down', amp=0.5)))
        t += 1.0
    write(f'{OUT}/open_d60.wav', seq(ev, t + 0.5))
    # Metronom aus dem Lautsprecher, wie die App es spielt: ein Klick pro Schlag (60 BPM), der erste im Takt höher
    ev, t = [], 0.4
    for k in range(20):
        ev.append((t, click(2900 if k % 4 == 0 else 2000)))
        t += 1.0
    write(f'{OUT}/clicks60.wav', seq(ev, t + 0.5))

    # Timing-Anzeige: 16 Abschläge auf den Schlägen (60 BPM), bewusst früh oder spät (Millisekunden)
    OFF = [0, 30, -40, 90, -110, 150, 10, -20, 60, -80, 120, -60, 0, 40, -30, 220]
    ev = [(0.4 + k * 1.0 + OFF[k] / 1000, strum(SHAPES['OPEN'], 0.9, 'down', amp=0.5)) for k in range(16)]
    write(f'{OUT}/open_d60_off.wav', seq(ev, 0.4 + 16 + 0.5))
    print('ok')
