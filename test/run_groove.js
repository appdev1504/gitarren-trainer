// Country-Anschlag: Stufen, Ablauf einer Runde, Auswertung, Empfehlung, Übernahme alter Stände, Bass oder Schlag. node test/run_groove.js
const G = require('../src/groove.js'), T = require('../src/theory.js');
let n = 0, bad = 0;
const ok = (name, c, x) => { n++; if (!c) { bad++; console.log('FEHLER', name, x === undefined ? '' : JSON.stringify(x)); } };
const BASS = { Em: [0, 1], G: [0, 2], C: [1, 0], D: [2, 1], A: [1, 0], Am: [1, 0], E: [0, 1] }, bass = c => BASS[c];

/* ---------- Stufen und Ablauf ---------- */
ok('fünf Stufen', G.LEVELS.map(l => l.id).join() === 'dd,dw,es,ra,wb');
for (const lv of G.LEVELS) for (const first of [true, false]) {
  const plan = G.plan(lv, first), ch = lv.chords > 1 ? ['G', 'C'] : ['Em'], H = G.strokes(lv, plan, ch, bass), tot = plan[plan.length - 1].at + plan[plan.length - 1].beats, tag = `${lv.id} ${first ? 'erste Runde' : 'kurz'}`, min = tot / lv.from;
  ok(`${tag}: beginnt mit Vormachen und endet mit dir`, plan[0].who === 'app' && plan[plan.length - 1].who === 'du');
  ok(`${tag}: ein bis zwei Minuten`, min > 0.9 && min < 2.2, min);
  ok(`${tag}: Teile schließen an`, plan.every((p, i) => !i || p.at === plan[i - 1].at + plan[i - 1].beats));
  ok(`${tag}: im Teil „Hör zu“ spielt nur die App`, H.filter(h => h.who === 'app').every(h => h.app));
  ok(`${tag}: „nur Boom“ und „nur Chick“ teilen sich die Schläge`, H.filter(h => h.who === 'b').every(h => h.app === (h.k !== 'b')) && H.filter(h => h.who === 's').every(h => h.app === (h.k !== 's')));
  ok(`${tag}: der Rest gehört dir`, H.filter(h => h.who === 'du').every(h => !h.app));
  if (lv.chords > 1) {
    const chg = []; for (let b = 1; b < tot / 4; b++) if (H.find(h => h.bar === b).c !== H.find(h => h.bar === b - 1).c) chg.push(b);
    ok(`${tag}: Wechsel alle zwei Takte`, chg.length > 3 && chg.every((b, i) => b === 2 + 2 * i), chg);
    ok(`${tag}: Luft vor jedem Wechsel`, chg.every(b => !H.some(h => h.bar === b - 1 && h.at % 4 >= 3)));
    ok(`${tag}: Teile beginnen auf dem ersten Griff`, plan.every(p => (p.at / 4) % 4 === 0));
  } else ok(`${tag}: ein Griff`, new Set(H.map(h => h.c)).size === 1);
}
{ const S = (id, c) => G.strokes(G.level(id), [{ who: 'du', at: 0, bars: 1, beats: 4 }], c, bass);
  ok('Boom dick', S('dd', ['Em']).filter(h => h.k === 'b').every(h => h.fat));
  ok('Boom einzeln: G auf E, C auf A', S('es', ['C', 'C']).filter(h => h.k === 'b').every(h => !h.fat && h.str === 1));
  ok('Wechselbass', S('wb', ['G', 'G']).filter(h => h.k === 'b').map(h => h.str).join() === '0,2');
  ok('Rückschlag nach dem Chick', S('ra', ['Em']).filter(h => h.dir === 'up').map(h => h.at).join() === '1.5,3.5'); }

/* ---------- Auswertung ---------- */
const play = (lv, first, p) => { let s = p.seed || 1; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, g = () => { let u = 0; for (let i = 0; i < 6; i++) u += r(); return (u - 3) / Math.SQRT2; };
  const H = G.strokes(lv, G.plan(lv, first), lv.chords > 1 ? ['G', 'C'] : ['Em'], bass), tol = G.tol(p.bpm || lv.from);
  for (const h of H) { if (h.app) continue; const d = (p.late || 0) + (p.jit || 0.02) * g(), m = r() < (h.k === 'b' ? p.missB || p.miss || 0 : p.missS || p.miss || 0); if (h.dir === 'up') { h.res = m ? 'quiet' : 'good'; h.dt = d; continue; } h.res = m || Math.abs(d) > tol ? 'miss' : Math.abs(d) <= G.PERFECT ? 'perfect' : 'good'; h.dt = d; } return G.grade(H); };
{ const dd = G.level('dd'), good = play(dd, true, {}), weak = play(dd, true, { miss: 0.45, jit: 0.09 }), late = play(dd, true, { late: 0.1 }), nob = play(dd, true, { missB: 0.7 }), none = play(dd, true, { miss: 1 });
  ok('guter Spieler', good.hit > 0.97 && good.tight > 0.95 && !G.tip(good), good);
  ok('schwacher Spieler', weak.hit > 0.3 && weak.hit < 0.75 && G.tip(weak).length > 10, weak);
  ok('Tipp: spät', /spät/.test(G.tip(late)), G.tip(late)); ok('Tipp: Boom fehlt', /Boom fehlt/.test(G.tip(nob)), G.tip(nob)); ok('Tipp: nichts gehört', /näher/.test(G.tip(none)));
  ok('überhörter Rückschlag ist kein Fehler', play(G.level('ra'), false, { missS: 0 }).hit > 0.95);
  // Vorschläge: nie „nicht bestanden“, immer ein klarer nächster Schritt
  ok('gut: schneller', G.advice(dd, good, 60, 1).do === 'faster' && G.advice(dd, good, 60, 1).bpm === 64);
  ok('gut im Zieltempo: nächste Stufe', G.advice(dd, good, 84, 1).id === 'dw'); ok('gut beim dritten Mal: nächste Stufe', G.advice(dd, good, 68, 3).id === 'dw');
  ok('schwach: ruhiger, nicht unter 40', G.advice(dd, { got: 5, hit: 0.2 }, 42, 1).bpm === G.MIN); ok('nichts gehört: Tempo bleibt', G.advice(dd, none, 60, 1).do === 'silent' && G.advice(dd, none, 60, 1).bpm === 60);
  ok('spätestens beim dritten Mal geschafft', !G.advice(dd, weak, 60, 1).ok || weak.hit >= 0.6); ok('… auch schwach', G.advice(dd, { got: 9, hit: 0.3 }, 54, 3).ok);
  ok('letzte Stufe hat keine nächste', G.advice(G.level('wb'), good, 120, 9).do === 'faster');
  for (const f of [0.6, 0.72, 0.9]) ok('Zeitfenster', G.tol(60) >= 0.16 && G.tol(40) <= 0.24 && G.tol(130) === 0.16, f); }

/* ---------- Stände aus v0.18 ---------- */
{ const st = k => ({ n: 1, ok: 1, stars: 2 }), S = L => Object.fromEntries(L.map(k => [k, st(k)]));
  const a = { s: {}, b: {}, n: 0 }; ok('neu: Stufe 1', G.state(a).at === 'dd' && G.rec(a, 'dd').bpm === 60);
  const b = { s: S(['daumen', 'finger', 'ruhig']), b: { daumen: 58 }, n: 90 }; ok('nur erste Schritte: Stufe 1', G.state(b).at === 'dd' && b.n === 90 && b.s.daumen.ok === 1);
  const c = { s: S(['daumen', 'finger', 'ruhig', 'zeitlupe', 'takt']), b: { takt: 56 }, n: 300 }; ok('im Takt geschafft: Stufe 2', G.state(c).at === 'dw' && G.rec(c, 'dd').ok === 1 && G.rec(c, 'dd').best === 56, c.j);
  const d = { s: S(['zeitlupe', 'takt', 'saiten', 'wechsel']), b: { takt: 60, wechsel: 54, leiter: 78 }, n: 900 }; ok('mit Griffwechsel geschafft: Stufe 4', G.state(d).at === 'ra' && G.rec(d, 'es').best === 78, d.j);
  G.state(d).lv.dd.n = 7; ok('nur einmal übernehmen', G.state(d).lv.dd.n === 7);
  for (const x of [{ j: 5 }, { j: { lv: 'x', at: 'gibtsnicht' } }, { j: { lv: { dd: null, dw: 3 } } }, { s: null, b: null, j: null }]) { let e = 0; try { ok('beschädigter Stand', G.LEVELS.some(l => l.id === G.state(x).at) && G.rec(x, 'dd').bpm >= 40); } catch (q) { e = q; } ok('… ohne Absturz', !e, String(e)); } }

/* ---------- Bass oder Schlag: nachgebaute Nylonsaiten durch den echten Detektor ---------- */
{
  const D = require('../src/dsp.js'), R = require('../src/recog.js'); let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const SR = 48000, S = T.STRING_MIDI, st = { dick: [0, 0], boom: [0, 0], chick: [0, 0], falsch: [0, 0], voll: [0, 0] };
  const pluck = (out, m, t, amp) => {
    const f = 440 * Math.pow(2, (m - 69) / 12), i0 = Math.round(t * SR);
    for (let h = 1; h <= 16 && f * h < 6500; h++) {
      const A = amp / Math.pow(h, 1.4) * (0.6 + 0.8 * rnd()), d = 1.2 + 0.45 * h, w = 2 * Math.PI * f * h * Math.sqrt(1 + 7e-5 * h * h) / SR, p = 6.28 * rnd();
      for (let i = 0; i < SR * 0.95 && i0 + i < out.length; i++) out[i0 + i] += A * Math.sin(w * i + p) * Math.exp(-d * i / SR) * Math.min(1, i / 140);
    }
  };
  for (const c of ['G', 'C', 'D', 'Em', 'Am', 'A', 'E']) for (let q = 0; q < 3; q++) {
    const f = T.shapeFor(c).f, v = f.map((x, i) => S[i] + Math.max(0, x)), own = f.map((x, i) => (x >= 0 ? i : -1)).filter(i => i >= 0), r = own[0], y = new Float32Array(SR * 11), ev = [], low = own.filter(i => i <= 2).length > 1 ? own.filter(i => i <= 2) : [1, 2];
    const at = (k, t, set, amp) => { set.forEach((i, j) => pluck(y, v[i], t + j * 0.009, amp * (0.8 + 0.4 * rnd()))); ev.push([k, t]); };
    at('boom', 0.6, [r], 0.16); at('chick', 1.6, own.slice(-3), 0.07); at('falsch', 2.6, [r + 1], 0.16); at('voll', 3.6, own, 0.06); at('boom', 4.6, [r], 0.16); at('chick', 5.6, own.slice(-4), 0.06); at('voll', 6.6, own, 0.06); at('dick', 7.6, low, 0.1); at('chick', 8.6, own.slice(-3), 0.07); at('dick', 9.6, low, 0.1);
    for (let i = 0; i < y.length; i++) y[i] += (rnd() - 0.5) * 0.002;
    const det = new D.Detector(SR), todo = ev.slice();
    for (let i = 0; i + 1024 <= y.length; i += 1024) {
      det.push(y.subarray(i, i + 1024));
      while (todo.length && det.total / SR > todo[0][1] + 0.45) {
        const [k, t] = todo.shift(), on = det.onsets.find(o => Math.abs(o.frame / SR - t) < 0.09); st[k][1]++;
        if (!on) continue;
        // Dicke Saiten: zählt, sobald ein echter Anschlag da ist, so wie in der Runde mit Band
        if (k === 'dick') { if (R.strumIsReal(det, on, 9, true) || R.bassReal(det, on, low.map(i => v[i]))) st[k][0]++; continue; }
        const z = R.stroke(det, on, v, own, r);
        if (k === 'boom' ? z.boom : k === 'chick' ? z.chick : k === 'falsch' ? z.other === r + 1 : !z.boom) st[k][0]++;
      }
    }
  }
  const p = k => st[k][0] / st[k][1];
  console.log(`Erkennung (nachgebaut): dick ${st.dick.join('/')} · einzelner Boom ${st.boom.join('/')} · Chick ${st.chick.join('/')} · falsche Saite ${st.falsch.join('/')} · voller Schlag nicht als einzelner Boom ${st.voll.join('/')}`);
  ok('dicke Saiten erkannt', p('dick') >= 0.95, st); ok('Boom erkannt', p('boom') >= 0.95, st); ok('Chick erkannt', p('chick') >= 0.95, st); ok('falsche Saite benannt', p('falsch') >= 0.9, st); ok('voller Schlag ist kein einzelner Boom', p('voll') >= 0.8, st);
}
console.log(bad ? `Country-Anschlag: ${bad} von ${n} Prüfungen fehlgeschlagen` : `Country-Anschlag: ${n} Prüfungen ok`);
process.exit(bad ? 1 : 0);
