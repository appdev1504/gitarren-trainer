/* GuitarPal · Country-Anschlag (Boom-Chick): der Weg in kleinen Schritten, Muster, Tempo-Leiter, Auswertung.
   Nur Logik, keine Oberfläche, damit sie sich ohne Browser testen lässt.
   Aufbau wie bei Gitarrenlehrern üblich: erst jede Hand-Bewegung einzeln, dann beide ohne Takt, dann in Zeitlupe, dann im
   Takt auf einem Griff, erst danach andere Saiten, Griffwechsel und zuletzt der Wechselbass.
   Muster: ein Zeichen pro Zählzeit. b = Boom (Daumen, Basssaite), a = Boom auf der zweiten Basssaite, s = Chick (Finger,
   dünne Saiten), . = Pause. Großbuchstaben spielt die App. Die Zahl vor dem Doppelpunkt ist die Nummer des Griffs.
   free: Die Greifhand macht Pause, also keinen Griff anzeigen. */
(function (root) {
  'use strict';
  const G = {};

  // set: welche Griffe der Schritt braucht. open = ohne Griff, em = Em, str = Griffe mit verschiedenen Basssaiten,
  // chg = zwei Griffe, deren Wechsel am leichtesten fällt
  G.STEPS = [
    {
      id: 'daumen', title: 'Boom: nur der Daumen', sub: 'Eine dicke Saite, ohne Griff', min: 2, set: 'open',
      ex: [
        { t: 'info', vis: 'boom', title: 'Der Daumen macht den Bass', text: 'Die linke Hand macht Pause. Leg den **Daumen** auf die dickste Saite und drück ihn nach unten durch, bis er auf der nächsten Saite **liegen bleibt**. So triffst du immer nur eine. Die anderen Finger warten locker über den dünnen Saiten.' },
        { t: 'groove', mode: 'wait', bars: '0:bbbb 0:bbbb', title: 'Achtmal Boom, ohne Takt', text: 'Nach jedem Boom bleibt der Daumen kurz auf der A-Saite liegen.' },
        { t: 'groove', mode: 'flow', key: 'daumen', free: true, bars: '1:bSbS 1:bSbS 1:bSbS 1:bSbS', from: 50, to: 58, rounds: 4, title: 'Boom im Takt', text: 'Du zupfst auf **1** und **3**. Den Chick dazwischen spielt die App.' }
      ]
    },
    {
      id: 'finger', title: 'Chick: nur die Finger', sub: 'Em und die dünnen Saiten', min: 2, set: 'em',
      ex: [
        { t: 'info', vis: 'chick', chord: '0', title: 'Die Finger machen den Schlag', text: 'Greif **Em**. Streich mit den **Nägeln** von Zeige- und Mittelfinger nach unten über die drei, vier dünnen Saiten. Klein und locker aus dem Handgelenk. Der Daumen wartet über der dicken Saite.' },
        { t: 'groove', mode: 'wait', bars: '0:ssss 0:ssss', title: 'Achtmal Chick, ohne Takt', text: 'Nur die dünnen Saiten. Die dicken dürfen stumm bleiben.' },
        { t: 'groove', mode: 'flow', key: 'finger', bars: '0:BsBs 0:BsBs 0:BsBs 0:BsBs', from: 50, to: 58, rounds: 4, title: 'Chick im Takt', text: 'Jetzt spielt die App den Boom. Du schlägst auf **2** und **4**.' }
      ]
    },
    {
      id: 'ruhig', title: 'Beides, ohne Takt', sub: 'Die App wartet auf dich', min: 2, set: 'em',
      ex: [
        { t: 'info', vis: 'both', title: 'Die Hand bleibt, wo sie ist', text: 'Greif wieder **Em**. Dann Daumen, Finger, Daumen, Finger. Der Arm wandert nicht mit, nur Daumen und Finger bewegen sich. Nimm dir Zeit: Die App wartet nach jedem Schlag.' },
        { t: 'groove', mode: 'wait', bars: '0:bsbs 0:bsbs 0:bsbs 0:bsbs', title: 'Boom, Chick, ohne Takt', text: 'Erst der Daumen, dann die Finger. Es gibt kein Tempo.' },
        { t: 'groove', mode: 'wait', bars: '0:bsbs 0:bsbs 0:bsbs 0:bsbs', title: 'Nochmal, ohne hinzuschauen', text: 'Schau nicht auf die Saiten. So lernt die Hand den Weg.' }
      ]
    },
    {
      id: 'zeitlupe', title: 'In Zeitlupe', sub: 'Ein Schlag alle zwei Zählzeiten', min: 3, set: 'em',
      ex: [
        { t: 'groove', mode: 'flow', key: 'zeitlupe', bars: '0:b.s. 0:b.s. 0:b.s. 0:b.s.', from: 56, to: 76, step: 5, title: 'Boom auf 1, Chick auf 3', text: 'Auf **2** und **4** ist Pause. Klappt eine Runde, wird es etwas schneller. Klappt sie nicht, wird es langsamer.' }
      ]
    },
    {
      id: 'takt', title: 'Boom-Chick im Takt', sub: 'Vier Schläge pro Takt, nur Em', min: 3, set: 'em',
      ex: [
        { t: 'groove', mode: 'flow', key: 'takt', bars: '0:bsbs 0:bsbs 0:bsbs 0:bsbs', from: 42, to: 56, title: 'Boom, Chick, Boom, Chick', text: 'Auf jede Zahl ein Schlag, ganz langsam. Das ist der komplette Country-Anschlag.' }
      ]
    },
    {
      id: 'saiten', title: 'Andere Griffe, andere Basssaite', sub: 'Welche Saite gehört zu welchem Griff?', min: 3, set: 'str',
      ex: [
        { t: 'info', vis: 'strings', title: 'Boom ist die tiefste Saite des Griffs', text: 'Bei jedem Griff zupft der Daumen eine andere Saite. Die Finger machen immer dasselbe.' },
        { t: 'groove', mode: 'wait', bars: '0:bsbs 1:bsbs 2:bsbs 0:bsbs', title: 'Griffe wechseln, ohne Takt', text: 'Vor jedem Griff steht, welche Saite dran ist.' },
        { t: 'groove', mode: 'flow', key: 'saiten', bars: '0:bsbs 0:bsbs 0:bsbs 0:bsbs', rotate: true, from: 44, to: 56, title: 'Jede Runde ein anderer Griff', text: 'Zum Umgreifen hast du immer den Takt zum Einzählen.' }
      ]
    },
    {
      id: 'wechsel', title: 'Mit Griffwechsel', sub: 'Die 4 ist frei zum Umgreifen', min: 4, set: 'chg',
      ex: [
        { t: 'info', vis: 'luft', title: 'Luft vor dem Wechsel', text: 'Vor jedem neuen Griff lässt du den letzten Chick weg: **Boom, Chick, Boom, Luft**. In der Luft greifst du um. So kommt der nächste Boom pünktlich.' },
        { t: 'groove', mode: 'flow', key: 'wechsel', bars: '0:bsbs 0:bsb. 1:bsbs 1:bsb.', from: 42, to: 54, rounds: 5, title: 'Wechsel nach zwei Takten', text: 'Auf der **4** vor dem Wechsel ist Luft.' },
        { t: 'groove', mode: 'flow', key: 'wechsel2', bars: '0:bsb. 1:bsb. 0:bsb. 1:bsb.', from: 42, to: 52, rounds: 5, title: 'Wechsel in jedem Takt', text: 'Jetzt ist jede **4** frei zum Umgreifen.' }
      ]
    },
    {
      id: 'song', title: 'Dein erster Song mit Boom-Chick', sub: 'Mit Band, in deinem Tempo', min: 4, set: 'chg',
      ex: [{ t: 'csong', pattern: 'bc2', title: 'Erst in Zeitlupe' }, { t: 'csong', pattern: 'bcl', title: 'Dann mit Luft auf der 4' }]
    },
    {
      id: 'wechselbass', title: 'Der Wechselbass', sub: 'Zwei Basssaiten im Wechsel', min: 3, set: 'str',
      ex: [
        { t: 'info', vis: 'strings2', title: 'Auf 3 eine andere Basssaite', text: 'Auf **1** kommt der Boom wie bisher. Auf **3** zupft der Daumen eine zweite Saite desselben Griffs. So klingt es nach Johnny Cash.' },
        { t: 'groove', mode: 'wait', bars: '0:bsas 0:bsas 1:bsas 1:bsas', title: 'Wechselbass ohne Takt', text: 'Achte auf den Buchstaben im Punkt.' },
        { t: 'groove', mode: 'flow', key: 'wechselbass', bars: '0:bsas 0:bsas 0:bsas 0:bsas', rotate: true, from: 44, to: 56, title: 'Wechselbass im Takt', text: 'Jede Runde ein anderer Griff.' }
      ]
    }
  ];
  // Danach jeden Tag eine Runde: dieselbe Übung mit Griffwechsel, bis das Tempo für echte Songs reicht
  G.LEITER = { t: 'groove', mode: 'flow', key: 'leiter', bars: '0:bsbs 0:bsb. 1:bsbs 1:bsb.', from: 50, to: 96, rounds: 6, title: 'Boom-Chick auf Tempo', text: 'Jede gute Runde wird etwas schneller. Vor dem Wechsel ist die **4** frei.' };

  G.step = id => G.STEPS.find(s => s.id === id) || null;
  G.flows = s => s.ex.filter(x => x.mode === 'flow');

  // '0:bsbs 1:bsb.' + Griffe → [{ c, p }]
  G.bars = (txt, chords) => txt.split(' ').map(x => { const [k, p] = x.split(':'); return { c: chords[Math.min(+k, chords.length - 1)], p }; });

  // Alle Schläge einer Runde. strings(c) → [Basssaite, zweite Basssaite] (0 = tiefe E)
  G.hits = function (bars, strings) {
    const out = [];
    bars.forEach((b, i) => [...b.p].forEach((ch, k) => {
      if (ch === '.') return;
      const l = ch.toLowerCase(), S = strings(b.c), first = k === 0 && i > 0 && bars[i - 1].c !== b.c;
      out.push({ at: i * b.p.length + k, bar: i, pos: k, k: l === 's' ? 's' : 'b', str: l === 's' ? -1 : S[l === 'a' ? 1 : 0], c: b.c, app: ch !== l, first, res: null, dt: null, z: null });
    }));
    return out;
  };
  // Kürzester Abstand zwischen zwei eigenen Schlägen (in Zählzeiten), für die Toleranz
  G.gap = hits => { const u = hits.filter(h => !h.app); let g = 4; for (let i = 1; i < u.length; i++) g = Math.min(g, u[i].at - u[i - 1].at); return g; };
  // Toleranz in Sekunden: bei langsamem Tempo großzügiger, nie so weit, dass sie den Nachbarschlag erreicht
  G.tol = (gap, bpm) => Math.max(0.15, Math.min(0.26, 0.3 * gap * 60 / bpm));
  G.PERFECT = 0.09;

  /* ---------- Auswertung einer Runde ---------- */
  G.grade = function (hits, extra = 0) {
    const u = hits.filter(h => !h.app), got = u.filter(h => h.res && h.res !== 'miss');
    const typed = k => u.filter(h => h.k === k && h.z && !h.z.silent && !h.z.lost);
    const B = typed('b'), C = typed('s'), mean = l => (l.length ? l.reduce((a, x) => a + x, 0) / l.length : 0);
    const first = u.filter(h => h.first), other = {};
    for (const h of B) if (!h.z.boom && h.z.other >= 0) other[h.z.other] = (other[h.z.other] || 0) + 1;
    return {
      n: u.length, got: got.length, perfect: u.filter(h => h.res === 'perfect').length, hit: u.length ? got.length / u.length : 0,
      boomN: B.length, boomOk: B.filter(h => h.z.boom).length, chickN: C.length, chickOk: C.filter(h => h.z.chick).length,
      firstN: first.length, firstMiss: first.filter(h => h.res === 'miss').length,
      dtB: mean(got.filter(h => h.k === 'b').map(h => h.dt)), dtS: mean(got.filter(h => h.k === 's').map(h => h.dt)),
      extra, other
    };
  };
  G.sum = list => list.reduce((a, g) => {
    const w = a.got + g.got || 1;
    const o = Object.assign({}, a.other);
    for (const k in g.other) o[k] = (o[k] || 0) + g.other[k];
    return {
      n: a.n + g.n, got: a.got + g.got, perfect: a.perfect + g.perfect, hit: (a.got + g.got) / Math.max(1, a.n + g.n),
      boomN: a.boomN + g.boomN, boomOk: a.boomOk + g.boomOk, chickN: a.chickN + g.chickN, chickOk: a.chickOk + g.chickOk,
      firstN: a.firstN + g.firstN, firstMiss: a.firstMiss + g.firstMiss,
      dtB: (a.dtB * a.got + g.dtB * g.got) / w, dtS: (a.dtS * a.got + g.dtS * g.got) / w, extra: a.extra + g.extra, other: o
    };
  }, { n: 0, got: 0, perfect: 0, hit: 0, boomN: 0, boomOk: 0, chickN: 0, chickOk: 0, firstN: 0, firstMiss: 0, dtB: 0, dtS: 0, extra: 0, other: {} });
  // Boom und Chick wirklich unterschieden? Die Erkennung winkt etwa jeden zwanzigsten Schlag als Boom durch und lehnt
  // echte Booms fast nie ab. Weniger als die Hälfte erkannt heißt also: Da klingt meist mehr als eine Saite.
  G.typeOk = g => (g.boomN < 3 || g.boomOk >= 0.5 * g.boomN) && (g.chickN < 3 || g.chickOk >= 0.5 * g.chickN);

  /* ---------- Tempo-Leiter ----------
     Gute Runde: etwas schneller. Schwache Runde: etwas langsamer. Zweimal mittelmäßig: auch etwas langsamer.
     Beim nächsten Mal geht es knapp unter dem letzten guten Tempo weiter, nicht wieder ganz unten. */
  G.Ladder = class {
    constructor(o) {
      this.from = o.from; this.to = o.to; this.step = o.step || 4; this.max = o.rounds || 6; this.min = Math.min(o.from, 40);
      this.old = o.best || 0; this.best = 0; this.n = 0; this.mid = 0; this.done = false; this.last = null;
      this.bpm = this.old ? Math.max(o.from, Math.min(this.old - this.step, 132)) : o.from;
      this.start = this.bpm;
      // Ziel schon erreicht? Dann ist das eigene Bestes plus ein Schritt das neue Ziel
      this.goal = this.old >= o.to ? this.old + this.step : o.to;
    }
    push(g) {
      const good = g.hit >= 0.8 && G.typeOk(g) && g.extra <= 0.4 * g.n, weak = g.hit < 0.5;
      this.n++;
      if (good) { this.best = Math.max(this.best, this.bpm); this.mid = 0; this.last = 'up'; }
      else if (weak) { this.mid = 0; this.last = 'down'; }
      else { this.mid++; this.last = this.mid >= 2 ? 'down' : 'same'; if (this.mid >= 2) this.mid = 0; }
      const at = this.bpm;
      if (this.last === 'up') this.bpm = Math.min(140, at + (g.hit >= 0.95 && g.perfect >= 0.6 * g.n ? this.step + 2 : this.step));
      if (this.last === 'down') this.bpm = Math.max(this.min, at - this.step);
      this.done = this.best >= this.goal || this.n >= this.max;
      return this.last;
    }
    get reached() { return Math.max(this.best, this.old) >= this.to; }
  };

  /* ---------- Ein Tipp aus den letzten Runden: das, was am meisten bremst ---------- */
  G.tip = function (g, names) {
    const top = Object.entries(g.other || {}).sort((a, b) => b[1] - a[1])[0];
    if (top && top[1] >= 3 && top[1] >= 0.3 * g.boomN) return `Der Daumen trifft oft die ${names[+top[0]]}. Leg ihn schon vor dem Boom auf die richtige Saite.`;
    if (g.boomN >= 4 && g.boomOk < 0.6 * g.boomN) return 'Beim Boom klingen oft mehrere Saiten mit. Lass den Daumen nach dem Zupfen auf der nächsten Saite liegen.';
    if (g.chickN >= 4 && g.chickOk < 0.6 * g.chickN) return 'Beim Chick klingt oft nur eine Saite. Streich locker über drei bis vier dünne Saiten.';
    if (g.extra > 0.3 * g.n) return 'Du schlägst öfter, als dran ist. In den Pausen bleibt die Hand ruhig.';
    if (g.firstN >= 2 && g.firstMiss >= 0.5 * g.firstN) return 'Nach dem Griffwechsel fehlt oft der erste Boom. Fang schon nach dem Boom auf 3 an umzugreifen.';
    if (g.got >= 6 && g.dtS - g.dtB > 0.07) return 'Der Chick kommt etwas spät. Mach die Bewegung kleiner und lass die Finger näher an den Saiten.';
    if (g.got >= 6 && g.dtB - g.dtS > 0.07) return 'Der Boom kommt etwas spät. Leg den Daumen schon vorher auf die Saite.';
    if (g.got >= 6 && (g.dtB + g.dtS) / 2 < -0.07) return 'Du bist meist etwas zu früh. Warte auf den Klick.';
    if (g.hit < 0.5) return 'Mach erst noch eine Runde ohne Takt. Die Bewegung muss sitzen, bevor das Tempo kommt.';
    return '';
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = G;
  else root.GTGroove = G;
})(typeof self !== 'undefined' ? self : this);
