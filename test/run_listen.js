// Akkorde aus einer Aufnahme heraushören: node test/run_listen.js
// Klang aus Obertönen (Bass, gezupfte Akkorde, Schlagzeug), Netz model/btc.bin, dazu Tempo, Takt, Kapo, Sprünge im Video.
const fs = require('fs'), path = require('path'), H = require('../src/listen.js'), T = require('../src/theory.js');
let bad = 0;
const ok = (n, c, x) => { if (!c) { bad++; console.log('FEHLER', n, x === undefined ? '' : JSON.stringify(x)); } else if (process.argv.includes('-v')) console.log('ok    ', n, x === undefined ? '' : JSON.stringify(x)); };
const near = (a, b, d) => Math.abs(a - b) <= d;

/* ---------- Bausteine ---------- */
{ // Abtastrate: Sinus bleibt Sinus, in Stücken wie am Stück
  const sr = 48000, x = Float32Array.from({ length: sr }, (_, i) => Math.sin(2 * Math.PI * 440 * i / sr)), a = new H.Resampler(sr).push(x), R = new H.Resampler(sr), b = [];
  for (let i = 0; i < x.length; i += 1000) b.push(...R.push(x.subarray(i, i + 1000)));
  let e = 0, d = 0; for (let i = 100; i < b.length; i++) { e = Math.max(e, Math.abs(a[i] - Math.sin(2 * Math.PI * 440 * i / H.SR))); d = Math.max(d, Math.abs(a[i] - b[i])); }
  ok('Abtastrate', e < 0.01 && d < 1e-6, [e, d]);
}
{ // Namen: Griffe des Songs gehen vor, Kapo zählt mit
  const song = { chords: [{ c: 'Cadd9', r: 0, m: false, sev: false, n: 9 }, { c: 'G', r: 7, m: false, sev: false, n: 9 }, { c: 'D7', r: 2, m: false, sev: true, n: 3 }, { c: 'D', r: 2, m: false, sev: false, n: 8 }] }, n0 = H.namer(song, 0), n2 = H.namer(song, 2), p = H.namer(null, 0);
  ok('Namen', [n0(0, false), n0(14, false), n0(4, false), n0(4, true), n0(9, false), n2(4, false), n2(18, false), p(18, true), p(9, false), p(24, false)].join() === 'Cadd9,G,D,D7,Em,Cadd9,G,A7,Em,N.C.', [n0(0), n0(14), n0(4), n0(4, true), n0(9), n2(4), n2(18), p(18, true), p(9)]);
}
{ // Tempo: Hinweis aus dem Song-Blatt hilft, darf aber falsch sein
  const mk = (bpm, sec) => { const E = new Float32Array(Math.round(sec * H.OF)).fill(0.1); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < E.length; i++) E[i] += 0.1 * r(); for (let b = 0; b * 60 / bpm < sec; b++) { const k = Math.round(b * 60 / bpm * H.OF); if (k < E.length) E[k] += b % 2 ? 0.7 : 1; const h = Math.round((b + 0.5) * 60 / bpm * H.OF); if (h < E.length) E[h] += 0.35; } return E; };
  for (const bpm of [74, 92, 106, 128, 150]) for (const hint of [0, bpm, bpm * 1.08, bpm * 0.9]) { const g = H.beats(mk(bpm, 60), { bpm: hint }).bpm; ok(`Tempo ${bpm} (Hinweis ${Math.round(hint)})`, near(g, bpm, 1.2) || (!hint && (near(g, bpm / 2, 1) || near(g, bpm * 2, 2))), g); }
}

/* ---------- Ganzer Weg mit dem Netz ---------- */
const file = path.join(__dirname, '../model/btc.bin'), raw = fs.readFileSync(file), net = new H.Net(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
const SR = 48000;
function band(seq, bpm, m, o = {}) {
  // seq: [[Akkord, Zählzeiten], …]. Bass auf der 1, Akkord auf den anderen Schlägen, Becken auf jedem Schlag
  const spb = 60 / bpm, tot = seq.reduce((a, x) => a + x[1], 0), pre = o.pre || 0, y = new Float32Array(Math.round((tot * spb + pre + 1.5) * SR)); let b = 0, s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647 - 0.5;
  const tone = (t, midi, amp, dec, n) => { const f = 440 * Math.pow(2, (midi - 69) / 12), i0 = Math.round((t + pre) * SR); for (let h = 1; h <= n; h++) { if (f * h > 9000) break; const w = 2 * Math.PI * f * h / SR, a = amp / Math.pow(h, 1.25), d = dec / Math.sqrt(h); for (let i = 0; i < SR * Math.min(2, d * 5) && i0 + i < y.length; i++) y[i0 + i] += a * Math.exp(-i / SR / d) * Math.sin(w * i + h) * Math.min(1, i / 96); } };
  for (const [c, d] of seq) {
    const p = T.parseChord(c), r = 40 + ((p.root - 4 + 12) % 12) + (o.up || 0);
    for (let q = 0; q < d; q++, b++) {
      const t = b * spb;
      if (b % m === 0) tone(t, r, 0.3, 0.9, 10); else for (const iv of p.iv) tone(t, r + 12 + iv, 0.1, 0.55, 8);
      const i0 = Math.round((t + pre) * SR); for (let i = 0; i < 1800 && i0 + i < y.length; i++) y[i0 + i] += rnd() * 0.12 * Math.exp(-i / 420);
    }
  }
  return y;
}
const feed = (L, y, a, e) => { for (let i = Math.round(a * SR); i + 4800 <= Math.min(y.length, Math.round(e * SR)); i += 4800) L.push(y.subarray(i, i + 4800), i / SR); };
const info = (seq, capo, bpm, beats) => { const n = new Map(); for (const [c, d] of seq) n.set(c, (n.get(c) || 0) + d); return { capo, bpm, beats, chords: [...n].map(([c, d]) => { const p = T.parseChord(c); return { c, n: d, r: p.root, m: p.minor, sev: p.iv.includes(10) && p.iv.includes(4) }; }) }; };
const flat = R => R.b.flatMap(b => { const L = b.split(' ').map(x => x.split(':')), q = []; for (const [c, z] of L) for (let i = 0; i < (z ? +z : R.m); i++) q.push(c); return q; });
// Anteil richtiger Schläge, best über kleine Verschiebungen (die ersten Takte dürfen fehlen)
const agree = (R, seq) => { const a = flat(R), w = seq.flatMap(([c, d]) => Array(d).fill(c)); let best = 0; for (let s = -4; s <= 8; s++) { let k = 0, n = 0; for (let i = 0; i < w.length; i++) { const x = a[i + s]; n++; if (x && T.parseChord(x) && T.parseChord(x).root === T.parseChord(w[i]).root) k++; } best = Math.max(best, k / n); } return best; };
const rep = (L, n) => Array.from({ length: n }, () => L).flat();

{ // „Old Habits“: Dreivierteltakt, obwohl das Song-Blatt Vierviertel behauptet
  const seq = rep([['D', 6], ['D7', 6], ['G', 12], ['A7', 12], ['D', 12]], 2), y = band(seq, 106, 3, { pre: 1.3 }), L = new H.Listener(net, SR); feed(L, y, 0, 1e4);
  const R = L.result(info(seq, 0, 100, 4), () => 0);
  ok('Dreivierteltakt trotz falschem Song-Blatt', R.ok && R.m === 3 && near(R.bpm, 106, 2) && R.capo === 0 && agree(R, seq) > 0.9, [R.m, R.bpm, R.capo, agree(R, seq), R.b.join('|').slice(0, 90)]);
}
{ // Aufnahme zwei Halbtöne höher, mit Sprung und Pause im Video
  const seq = rep([['G', 8], ['C', 8], ['G', 4], ['D', 4], ['G', 8]], 3), y = band(seq, 118, 4, { up: 2 }), L = new H.Listener(net, SR); feed(L, y, 0, 18); feed(L, y, 15, 31); feed(L, y, 31.4, 1e4);
  const R = L.result(info(seq, 0, 118, 4), () => 0);
  ok('Kapo aus der Aufnahme, Sprünge im Video', R.ok && R.m === 4 && R.capo === 2 && R.fit && agree(R, seq) > 0.88, [R.m, R.bpm, R.capo, R.fit, agree(R, seq)]);
}
{ // Unbekannter Song: Griffe nach Kosten, Ergebnis im Hintergrund-Prozess (gleiche Nachrichten wie in der App)
  const seq = rep([['F', 8], ['Bb', 8], ['C', 8], ['F', 8]], 2), y = band(seq, 96, 4), msgs = [], me = { postMessage: m => msgs.push(m) }; H.worker(me);
  me.onmessage({ data: { k: 'pcm', x: y.slice(0, 4800), vt: 0 } });                     // Klang kommt schon, bevor das Netz da ist
  me.onmessage({ data: { k: 'net', buf: raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length), sr: SR } });
  for (let i = 4800; i + 4800 <= y.length; i += 4800) me.onmessage({ data: { k: 'pcm', x: y.slice(i, i + 4800), vt: i / SR } });
  const costs = new Array(24).fill(2); for (const r of [0, 2, 4, 7, 9]) costs[r * 2] = 0.4;                // C, D, E, G, A leicht
  me.onmessage({ data: { k: 'end', song: null, costs, raw: true } });
  const d = msgs.find(m => m.k === 'done'), R = d && d.res;
  ok('Unbekannter Song bekommt leichte Griffe', R && R.ok && !R.fit && [1, 3].includes(R.capo) && new Set(flat(R)).size <= 4, R && [R.capo, [...new Set(flat(R))]]);
  ok('Laufende Anzeige und Messwerte', msgs[0].k === 'ready' && msgs.filter(m => m.k === 'now').length > 5 && d.raw[0].n > 200 && typeof d.raw[0].f === 'string', [msgs.length, d.raw[0].n]);
}
{ // Stille und Rauschen ergeben keinen Song
  let s = 5; const y = Float32Array.from({ length: SR * 30 }, () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 0.002), L = new H.Listener(net, SR); feed(L, y, 0, 1e4); const R = L.result(null, () => 0);
  ok('Rauschen ist kein Song', !R.ok || R.clear < 0.45, [R.ok, R.clear]);
}
console.log(bad ? `Heraushören: ${bad} Fehler` : 'Heraushören: alles in Ordnung');
process.exit(bad ? 1 : 0);
