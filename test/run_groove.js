// Country-Anschlag: Schritte, Tempo-Leiter, Auswertung, Tipps und die Erkennung Bass oder Schlag.   node test/run_groove.js
const D = require('../src/dsp.js'), T = require('../src/theory.js'), R = require('../src/recog.js'), G = require('../src/groove.js');
let n = 0, bad = 0;
const ok = (c, m) => { n++; if (!c) { bad++; console.log(' FAIL', m); } };
let a = 11;
const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += rnd(); return (s - 3) / Math.SQRT2; };
const BASS = { G: [0, 2], C: [1, 2], D: [2, 1], Em: [0, 1], Am: [1, 2], A: [1, 2], E: [0, 1], Leersaiten: [0, 1], 'G*': [2, 2], 'D*': [2, 3] }, strings = c => BASS[c] || [0, 1];

/* ---------- 1) Schritte: Muster lesbar, Ziele erreichbar, Toleranz reicht nie bis zum Nachbarschlag ---------- */
const SETS = { open: ['Leersaiten', 'Em'], em: ['Em'], str: ['G', 'C', 'D'], chg: ['G', 'C'] };
const flows = [...G.STEPS.flatMap(s => G.flows(s).map(f => ({ s, f }))), { s: { id: 'leiter', set: 'chg' }, f: G.LEITER }];
ok(new Set(flows.map(x => x.f.key)).size === flows.length, 'Jede Übung im Takt hat ihren eigenen Schlüssel');
for (const s of G.STEPS) for (const x of s.ex) {
  if (x.t !== 'groove') continue;
  const hits = G.hits(G.bars(x.bars, SETS[s.set]), strings), own = hits.filter(h => !h.app);
  ok(own.length >= 4, `${s.id}: mindestens vier eigene Schläge`);
  ok(hits.every(h => (h.k === 'b' ? h.str >= 0 && h.str <= 3 : h.str === -1)), `${s.id}: Basssaite bekannt`);
  ok(x.mode !== 'wait' || own.length === hits.length, `${s.id}: ohne Takt spielt die App nicht mit`);
}
for (const { s, f } of flows) {
  const gap = G.gap(G.hits(G.bars(f.bars, SETS[s.set]), strings));
  for (const bpm of [40, f.from, f.to, 96, 140]) ok(G.tol(gap, bpm) < 0.5 * gap * 60 / bpm, `${f.key} bei ${bpm}: Toleranz ${G.tol(gap, bpm).toFixed(2)} s zu groß`);
  ok(f.from < f.to, `${f.key}: Ziel über dem Start`);
}

/* ---------- 2) Tempo-Leiter mit erdachten Spielern ---------- */
// skill = Tempo, das sicher klappt, Streuung in s
function play(f, set, skill, spread, bpm) {
  const hits = G.hits(G.bars(f.bars, set), strings), over = Math.max(0, bpm - skill) / skill;
  for (const h of hits) {
    if (h.app) continue;
    const dt = gauss() * spread * (1 + 6 * over), tol = G.tol(G.gap(hits), bpm);
    if (rnd() < 0.04 + 1.5 * over || Math.abs(dt) > tol) h.res = 'miss';
    else { h.res = Math.abs(dt) <= G.PERFECT ? 'perfect' : 'good'; h.dt = dt; h.z = h.k === 'b' ? { boom: rnd() < 0.92, chick: false, other: -1 } : { boom: false, chick: rnd() < 0.95, other: -1 }; }
  }
  return G.grade(hits, 0);
}
function session(f, set, skill, spread, best) { const L = new G.Ladder({ from: f.from, to: f.to, step: f.step, rounds: f.rounds, best }), w = []; while (!L.done) { w.push(L.bpm); L.push(play(f, set, skill, spread, L.bpm)); } return { L, w }; }
{
  let steps = 0, days = 0, low = 999, over = 0;
  for (const { s, f } of flows) {
    if (s.id === 'leiter') continue;
    const x = session(f, SETS[s.set], 90, 0.03, 0);
    ok(x.L.reached, `${f.key}: sicherer Spieler erreicht das Ziel gleich (${x.w.join(' ')})`);
    // Wer nur 50 BPM kann, kommt an die eigene Grenze, wird aber nie weit darüber oder darunter gequält
    let best = 0;
    for (let k = 0; k < 4; k++) { const y = session(f, SETS[s.set], 50, 0.05, best); best = Math.max(best, y.L.best); low = Math.min(low, ...y.w); over = Math.max(over, ...y.w); }
    steps++; if (best) days++;
  }
  ok(low >= 40, `nie langsamer als 40 BPM, war ${low}`);
  ok(over <= 84, `Tempo läuft nicht davon, war ${over}`);
  ok(days === steps, `auch ein langsamer Spieler hat überall ein sauberes Tempo (${days}/${steps})`);
  // Über Wochen: Das Können wächst jeden Tag um 1,5 BPM, die Leiter wächst mit
  let best = 0, skill = 52, log = [];
  for (let d = 0; d < 30; d++) { const y = session(G.LEITER, SETS.chg, skill, 0.035, best); best = Math.max(best, y.L.best); log.push(best); skill += 1.5; }
  ok(best >= 84 && best <= 116, `nach 30 Tagen bei ${best} BPM`);
  ok(log.every((x, i) => !i || x >= log[i - 1]), 'Bestes Tempo sinkt nie');
  console.log(`Leiter: langsamer Spieler zwischen ${low} und ${over} BPM · 30 Tage: ${log.filter((_, i) => i % 6 === 0).join(' → ')} → ${best} BPM`);
}
{
  const g = (hit, more = {}) => Object.assign({ n: 16, got: Math.round(16 * hit), hit, perfect: Math.round(8 * hit), boomN: 8, boomOk: 8, chickN: 8, chickOk: 8, extra: 0 }, more);
  let L = new G.Ladder({ from: 50, to: 60, step: 4, rounds: 6, best: 0 });
  ok(L.push(g(0.9)) === 'up' && L.bpm === 54, 'gute Runde: schneller'); ok(L.push(g(0.6)) === 'same' && L.bpm === 54, 'mittel: nochmal'); ok(L.push(g(0.6)) === 'down' && L.bpm === 50, 'zweimal mittel: ruhiger'); ok(L.push(g(0.2)) === 'down' && L.bpm === 46, 'schwach: ruhiger');
  ok(L.push(g(0.95, { boomOk: 1 })) !== 'up', 'alles getroffen, aber kein sauberer Boom: nicht schneller');
  ok(new G.Ladder({ from: 50, to: 60, best: 60 }).goal === 64 && new G.Ladder({ from: 50, to: 60, best: 60 }).bpm === 56, 'Ziel erreicht: neues Ziel, Start knapp darunter');
}

/* ---------- 3) Tipps: der richtige zu jedem Fehler, keiner bei gutem Spiel ---------- */
{
  const N = ['tiefe E-Saite', 'A-Saite', 'D-Saite', 'G-Saite', 'B-Saite', 'hohe e-Saite'], g = o => Object.assign({ n: 48, got: 44, hit: 0.92, perfect: 30, boomN: 24, boomOk: 23, chickN: 20, chickOk: 19, firstN: 6, firstMiss: 0, dtB: 0.01, dtS: 0.02, extra: 0, other: {} }, o);
  ok(G.tip(g({}), N) === '', 'gutes Spiel: kein Tipp');
  for (const [o, want] of [[{ other: { 1: 12 }, boomOk: 10 }, 'A-Saite'], [{ boomOk: 8 }, 'mehrere Saiten'], [{ chickOk: 6 }, 'nur eine Saite'], [{ extra: 20 }, 'öfter, als dran ist'], [{ firstMiss: 4 }, 'erste Boom'], [{ dtS: 0.11 }, 'Chick kommt etwas spät'], [{ dtB: 0.11 }, 'Boom kommt etwas spät'], [{ dtB: -0.1, dtS: -0.1 }, 'zu früh'], [{ hit: 0.3, got: 5 }, 'ohne Takt']]) ok(G.tip(g(o), N).includes(want), `Tipp „${want}“, war: ${G.tip(g(o), N)}`);
}

/* ---------- 4) Bass oder Schlag: nachgebaute Nylonsaiten durch den echten Detektor ---------- */
{
  const SR = 48000, S = T.STRING_MIDI, st = { boom: [0, 0], chick: [0, 0], falsch: [0, 0], voll: [0, 0] };
  const pluck = (out, m, t, amp) => {
    const f = 440 * Math.pow(2, (m - 69) / 12), i0 = Math.round(t * SR);
    for (let h = 1; h <= 16 && f * h < 6500; h++) {
      const A = amp / Math.pow(h, 1.4) * (0.6 + 0.8 * rnd()), d = 1.2 + 0.45 * h, w = 2 * Math.PI * f * h * Math.sqrt(1 + 7e-5 * h * h) / SR, p = 6.28 * rnd();
      for (let i = 0; i < SR * 0.95 && i0 + i < out.length; i++) out[i0 + i] += A * Math.sin(w * i + p) * Math.exp(-d * i / SR) * Math.min(1, i / 140);
    }
  };
  for (const c of ['G', 'C', 'D', 'Em', 'Am', 'A', 'E']) for (let q = 0; q < 3; q++) {
    const f = T.shapeFor(c).f, v = f.map((x, i) => S[i] + Math.max(0, x)), own = f.map((x, i) => (x >= 0 ? i : -1)).filter(i => i >= 0), r = own[0], y = new Float32Array(SR * 9), ev = [];
    const at = (k, t, set, amp) => { set.forEach((i, j) => pluck(y, v[i], t + j * 0.009, amp * (0.8 + 0.4 * rnd()))); ev.push([k, t]); };
    at('boom', 0.6, [r], 0.16); at('chick', 1.6, own.slice(-3), 0.07); at('falsch', 2.6, [r + 1], 0.16); at('voll', 3.6, own, 0.06); at('boom', 4.6, [r], 0.16); at('chick', 5.6, own.slice(-4), 0.06); at('voll', 6.6, own, 0.06);
    for (let i = 0; i < y.length; i++) y[i] += (rnd() - 0.5) * 0.002;
    const det = new D.Detector(SR), todo = ev.slice();
    for (let i = 0; i + 1024 <= y.length; i += 1024) {
      det.push(y.subarray(i, i + 1024));
      while (todo.length && det.total / SR > todo[0][1] + 0.45) {
        const [k, t] = todo.shift(), on = det.onsets.find(o => Math.abs(o.frame / SR - t) < 0.09); st[k][1]++;
        if (!on) continue;
        const z = R.stroke(det, on, v, own, r);
        if (k === 'boom' ? z.boom : k === 'chick' ? z.chick : k === 'falsch' ? z.other === r + 1 : !z.boom) st[k][0]++;
      }
    }
  }
  const p = k => st[k][0] / st[k][1];
  console.log(`Erkennung (nachgebaut): Boom ${st.boom.join('/')} · Chick ${st.chick.join('/')} · falsche Saite benannt ${st.falsch.join('/')} · voller Schlag nicht als Boom ${st.voll.join('/')}`);
  ok(p('boom') >= 0.95, 'Boom erkannt'); ok(p('chick') >= 0.95, 'Chick erkannt'); ok(p('falsch') >= 0.9, 'falsche Saite benannt'); ok(p('voll') >= 0.8, 'voller Schlag ist kein Boom');
}
console.log(bad ? `${bad} von ${n} fehlgeschlagen` : `Country-Anschlag: ${n} Prüfungen ok`); process.exitCode = bad ? 1 : 0;
