"""Mikro-Ersatz für die Ende-zu-Ende-Tests von Level 0: python3 test/gen_e2e_mini.py
g_mini.wav: Mini-G angeschlagen · em_strings.wav: Em Saite für Saite · open_w60.wav: Leersaiten alle 2 s"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gen_audio import strum, pluck, seq, write, SHAPES, STRINGS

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
    print('ok')
