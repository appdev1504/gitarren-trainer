/* GuitarPal · Country-Anschlag (Boom-Chick): fünf Stufen, Ablauf einer Runde, Auswertung, Empfehlung danach.
   Nur Logik, keine Oberfläche, damit sie sich ohne Browser testen lässt.
   Der Weg: eine einzige Bewegung. Der Daumen (oder das Plektrum) geht immer nach unten, erst über die dicken Saiten (Boom),
   dann über die dünnen (Chick). Das klingt schon nach Country, ohne dass eine einzelne Saite getroffen werden muss. Erst danach
   kommen Griffwechsel, die einzelne Basssaite, der Rückschlag und der Wechselbass.
   Jede Runde ist ein Stück mit Band: GuitarPal spielt vor, dann bist du dran. */
(function (root) {
  'use strict';
  const G = {};

  const B = at => ({ at, k: 'b' }), S = at => ({ at, k: 's' }), U = at => ({ at, k: 's', dir: 'up' });
  const BAR = [B(0), S(1), B(2), S(3)];
  /* fat: Boom über alle dicken Saiten statt über eine. alt: auf der 3 die zweite Basssaite. air: vor einem Griffwechsel
     bleibt die 4 frei. chords: 1 oder 2 Griffe. full: Ablauf beim ersten Mal, short: danach.
     Teile: app = GuitarPal spielt vor, b = du nur den Boom, s = du nur den Chick (den Rest spielt GuitarPal), du = alles */
  G.LEVELS = [
    {
      id: 'dd', title: 'Dick und dünn', sub: 'Eine Bewegung, ein Griff', from: 60, goal: 84, chords: 1, fat: true, bar: BAR,
      how: 'Schlag mit dem **Daumen** locker nach unten. Boom über die **dicken** Saiten, Chick über die **dünnen**.',
      full: [['app', 2], ['b', 4], ['s', 4], ['app', 2], ['du', 4], ['app', 2], ['du', 8]], short: [['app', 2], ['du', 6], ['app', 2], ['du', 8]]
    },
    {
      id: 'dw', title: 'Mit Griffwechsel', sub: 'Dasselbe mit zwei Griffen', from: 56, goal: 80, chords: 2, fat: true, air: true, bar: BAR,
      how: 'Alle zwei Takte kommt der andere Griff. Die **4** davor bleibt frei, da greifst du um.',
      full: [['app', 4], ['du', 4], ['app', 4], ['du', 12]], short: [['app', 4], ['du', 16]]
    },
    {
      id: 'es', title: 'Eine Basssaite', sub: 'Der Boom trifft nur noch eine', from: 56, goal: 80, chords: 2, air: true, bar: BAR,
      how: 'Beim Boom trifft der Daumen jetzt nur **eine** Saite und bleibt auf der nächsten liegen. Welche, zeigt der Punkt.',
      full: [['app', 4], ['b', 4], ['du', 4], ['app', 4], ['du', 8]], short: [['app', 4], ['du', 16]]
    },
    {
      id: 'ra', title: 'Mit Rückschlag', sub: 'Boom, Chick-a', from: 50, goal: 72, chords: 1, fat: true, bar: [B(0), S(1), U(1.5), B(2), S(3), U(3.5)],
      how: 'Nach dem Chick schwingt die Hand locker **zurück** und streift dabei die dünnen Saiten.',
      full: [['app', 2], ['s', 4], ['du', 4], ['app', 2], ['du', 8]], short: [['app', 2], ['du', 6], ['app', 2], ['du', 8]]
    },
    {
      id: 'wb', title: 'Wechselbass', sub: 'Zwei Basssaiten im Wechsel', from: 56, goal: 84, chords: 2, alt: true, air: true, bar: BAR,
      how: 'Auf der **1** die eine Basssaite, auf der **3** die andere. Der Chick bleibt, wie er ist.',
      full: [['app', 4], ['b', 4], ['du', 4], ['app', 4], ['du', 8]], short: [['app', 4], ['du', 16]]
    }
  ];
  G.level = id => G.LEVELS.find(l => l.id === id) || G.LEVELS[0];
  G.MIN = 40; G.MAX = 132;

  /* Ablauf einer Runde: Teile mit Beginn und Länge in Zählzeiten. Mit zwei Griffen wechselt der Griff alle zwei Takte. */
  G.plan = function (lv, first) {
    let at = 0;
    return (first ? lv.full : lv.short).map(([who, bars]) => { const p = { who, at, bars, beats: bars * 4 }; at += p.beats; return p; });
  };
  G.chordAt = (lv, bar) => lv.chords < 2 ? 0 : Math.floor(bar / 2) % 2;

  /* Alle Schläge der Runde. chords = Griffe, bass(c) = Basssaiten [Grundton, zweite]. app: spielt GuitarPal */
  G.strokes = function (lv, plan, chords, bass) {
    const out = [];
    for (const p of plan) for (let b = 0; b < p.bars; b++) {
      const bar = p.at / 4 + b, ci = Math.min(G.chordAt(lv, bar), chords.length - 1), c = chords[ci];
      const change = lv.air && chords[Math.min(G.chordAt(lv, bar + 1), chords.length - 1)] !== c;
      for (const x of lv.bar) {
        if (change && x.at >= 3) continue;
        const [r, a] = bass(c), app = p.who === 'app' || (p.who === 'b' && x.k !== 'b') || (p.who === 's' && x.k !== 's');
        out.push({ at: bar * 4 + x.at, k: x.k, dir: x.dir, fat: !!lv.fat && x.k === 'b', str: x.k === 'b' ? (lv.alt && x.at >= 2 ? a : r) : -1, low: r, c, bar, who: p.who, app });
      }
    }
    return out;
  };

  /* Zeitfenster in s: Bis PERFECT gilt ein Schlag als genau, bis tol als getroffen. Langsame Schläge dürfen etwas mehr streuen. */
  G.PERFECT = 0.085;
  G.tol = bpm => Math.max(0.16, Math.min(0.24, 60 / bpm * 0.3));

  /* Auswertung: h.res = 'perfect' | 'good' | 'miss' | 'quiet' (überhörter Rückschlag, zählt nicht), h.dt = Abweichung in s,
     h.one = beim einzelnen Boom klang nur eine Saite */
  G.grade = function (hits) {
    const own = hits.filter(h => !h.app && h.res && h.res !== 'quiet'), got = own.filter(h => h.res !== 'miss');
    const part = k => { const l = own.filter(h => h.k === k && h.dir !== 'up'); return l.length ? l.filter(h => h.res !== 'miss').length / l.length : null; };
    const dt = got.filter(h => h.dir !== 'up').map(h => h.dt).sort((a, b) => a - b), med = dt.length ? dt[dt.length >> 1] : 0;
    let run = 0, best = 0;
    for (const h of own) { run = h.res === 'miss' ? 0 : run + 1; best = Math.max(best, run); }
    const single = got.filter(h => h.one !== undefined);
    return { n: own.length, got: got.length, one: single.length >= 6 ? single.filter(h => h.one).length / single.length : null, hit: own.length ? got.length / own.length : 0, tight: got.length ? got.filter(h => h.res === 'perfect').length / got.length : 0, boom: part('b'), chick: part('s'), med, best };
  };

  /* Was als Nächstes? Es gibt kein „nicht bestanden“: höchstens einen Vorschlag.
     g = Auswertung, bpm = Tempo der Runde, n = wievielte ganze Runde auf dieser Stufe */
  G.advice = function (lv, g, bpm, n) {
    const i = G.LEVELS.indexOf(lv), next = G.LEVELS[i + 1] || null;
    if (!g.got) return { do: 'silent', bpm, ok: n >= 3 };
    const good = g.hit >= 0.72, ok = g.hit >= 0.6 || n >= 3;
    if (good && next && (bpm >= lv.goal || n >= 3)) return { do: 'next', id: next.id, bpm: Math.min(G.MAX, bpm + 4), ok };
    if (good) return { do: 'faster', bpm: Math.min(G.MAX, bpm + 4), ok };
    if (g.hit < 0.4) return { do: 'slower', bpm: Math.max(G.MIN, bpm - 6), ok };
    return { do: 'again', bpm, ok };
  };
  // Ein Satz dazu, was am meisten hilft
  G.tip = function (g) {
    if (!g.got) return 'Rück näher ans Gerät oder schlag etwas kräftiger. Geübt ist trotzdem geübt.';
    if (g.boom !== null && g.chick !== null && Math.abs(g.boom - g.chick) > 0.25) return g.boom < g.chick ? 'Der Boom fehlt oft. Gib den dicken Saiten etwas mehr Gewicht.' : 'Der Chick fehlt oft. Zieh den Daumen ganz durch bis zur dünnsten Saite.';
    if (g.one !== null && g.one !== undefined && g.one < 0.6) return 'Beim Boom klingen oft mehrere Saiten. Drück den Daumen durch die eine Saite und lass ihn auf der nächsten liegen.';
    if (g.hit < 0.6) return 'Weniger ist hier mehr: Lass lieber einen Schlag aus, aber bleib im Takt.';
    if (Math.abs(g.med) > 0.055) return g.med > 0 ? 'Du bist im Schnitt etwas spät. Lass die Hand durchpendeln, dann kommt sie von selbst rechtzeitig.' : 'Du bist im Schnitt etwas früh. Warte auf das Schlagzeug, es zieht dich mit.';
    return '';
  };

  /* Stand: cs.j = { at: Stufe, lv: { id: { n, ok, bpm, best } } }. Aus v0.18 (cs.s = Schritte, cs.b = Tempo) wird übernommen,
     was dort schon saß. Die alten Einträge bleiben liegen. */
  G.state = function (cs) {
    if (!cs.j || typeof cs.j !== 'object') cs.j = {};
    const j = cs.j;
    if (!j.lv || typeof j.lv !== 'object') j.lv = {};
    if (!j.v) {
      const s = cs.s || {}, b = cs.b || {}, ok = k => !!(s[k] && s[k].ok), t = Math.max(+b.leiter || 0, +b.wechsel || 0, +b.takt || 0);
      const put = (id, best) => { const l = G.level(id); if (!j.lv[id]) j.lv[id] = { n: 1, ok: 1, bpm: Math.max(G.MIN, Math.min(G.MAX, best ? best + 4 : l.from)), best: best || 0 }; };
      if (ok('zeitlupe') || ok('takt')) put('dd', Math.max(t, 0));
      if (ok('wechsel')) { put('dw', t); put('es', t); }
      if (ok('wechselbass')) put('wb', +b.wechselbass || t);
      j.v = 1;
    }
    for (const id of Object.keys(j.lv)) if (!j.lv[id] || typeof j.lv[id] !== 'object') delete j.lv[id];
    if (!G.LEVELS.some(l => l.id === j.at)) j.at = (G.LEVELS.find(l => !(j.lv[l.id] && j.lv[l.id].ok)) || G.LEVELS[G.LEVELS.length - 1]).id;
    return j;
  };
  G.rec = (cs, id) => G.state(cs).lv[id] || { n: 0, ok: 0, bpm: G.level(id).from, best: 0 };

  if (typeof module !== 'undefined' && module.exports) module.exports = G;
  else root.GTGroove = G;
})(typeof self !== 'undefined' ? self : this);
