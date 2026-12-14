"""Test-Audio für Mini-Griffe und den Griff-Check: python3 test/gen_mini.py test/audio
Mini-Griffe und volle Griffe abwechselnd, dazu Einzeltöne Saite für Saite (sauber, leer statt gegriffen, gedämpft)."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from gen_audio import strum, pluck, seq, write, SHAPES, STRINGS, SR, rng

MINI = {
    'G*': [-1, -1, 0, 0, 0, 3], 'C*': [-1, -1, 0, 0, 1, 0], 'D*': [-1, -1, 0, 2, 3, 0], 'Am*': [-1, 0, 2, 0, 1, 0],
    'E*': [-1, -1, 2, 1, 0, 0], 'A*': [-1, 0, 2, 2, 0, 0], 'G7*': [-1, -1, 0, 0, 0, 1],
}

if __name__ == '__main__':
    out = sys.argv[1] if len(sys.argv) > 1 else '.'
    truth = {}
    ev, lab, t = [], [], 0.5
    plays = [(k, MINI[k]) for k in MINI] + [(k, SHAPES[k]) for k in ['G', 'C', 'D', 'Am', 'E', 'A', 'G7', 'Em', 'OPEN']]
    for name, fr in plays:
        for d in ('down', 'up'):
            ev.append((t, strum(fr, 2.0, d, amp=rng.uniform(0.35, 0.6))))
            lab.append([round(t, 3), name, d])
            t += 2.1
    write(f'{out}/minis.wav', seq(ev, t + 1))
    truth['minis'] = lab

    # Griff-Check: G-Dur Saite für Saite. Fälle: sauber, A-Saite klingt leer (Finger drückt nicht),
    # hohe e-Saite gedämpft (nur ein kurzer Klopfer), A-Saite im falschen Bund, leere B-Saite von einem Finger gedrückt
    ev, lab, t = [], [], 0.5
    g = SHAPES['G']
    cases = [('clean', None), ('open5', 1), ('dead1', 5), ('wrongfret', 1), ('pressed', 4)]
    for case, bad in cases:
        for s in range(6):
            if g[s] < 0:
                continue
            m = STRINGS[s] + g[s]
            if bad == s and case == 'open5':
                m = STRINGS[s]
            if bad == s and case == 'wrongfret':
                m = STRINGS[s] + g[s] + 1
            if bad == s and case == 'pressed':
                m = STRINGS[s] + 1
            if bad == s and case == 'dead1':
                k = int(0.05 * SR)
                sig = rng.normal(0, 0.25, k) * np.exp(-np.arange(k) / (0.006 * SR))
            else:
                sig = pluck(m, 1.6, 0.5)
            ev.append((t, sig))
            lab.append([round(t, 3), case, s, m])
            t += 1.8
        t += 0.6
    write(f'{out}/strings.wav', seq(ev, t + 1))
    truth['strings'] = lab
    p = f'{out}/truth_mini.json'
    with open(p, 'w') as f:
        json.dump(truth, f, indent=1)
    print('ok', p)
