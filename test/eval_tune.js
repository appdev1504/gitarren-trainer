// Verstimmte Saiten aus dem Griff: Wie genau ist die Schätzung, wie oft warnt sie bei gestimmten Gitarren?
//   node test/eval_tune.js --syn <Ordner>   Dateien GRIFF__SAITE__CENT__k.wav (eine Saite verstimmt)
//   node test/eval_tune.js --real <Guitar_Only-Ordner> [--n 60]
'use strict';
const fs = require('fs'), path = require('path');
const D = require('../src/dsp.js'), R = require('../src/recog.js'), T = require('../src/theory.js');
const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const LIM = +(opt('--lim') || 25);

function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12, sr = 44100, ch = 1, bits = 16, data = null;
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4);
    if (id === 'fmt ') { ch = b.readUInt16LE(p + 10); sr = b.readUInt32LE(p + 12); bits = b.readUInt16LE(p + 22); }
    if (id === 'data') { data = b.subarray(p + 8, p + 8 + sz); break; }
    p += 8 + sz + (sz & 1);
  }
  const bps = bits / 8, n = Math.floor(data.length / bps / ch), x = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < ch; c++) { const o = (i * ch + c) * bps; s += bits === 16 ? data.readInt16LE(o) / 32768 : bits === 24 ? data.readIntLE(o, 3) / 8388608 : data.readFloatLE(o); } x[i] = s / ch; }
  return { sr, x };
}
function run(file, sym) {
  const { sr, x } = readWav(file), pre = Math.round(0.4 * sr), sig = new Float32Array(pre + x.length);
  for (let i = 0; i < pre; i++) sig[i] = (Math.random() - 0.5) * 1e-3;
  sig.set(x, pre);
  const det = new D.Detector(sr);
  for (let i = 0; i + 1024 <= Math.min(sig.length, pre + 2.2 * sr); i += 1024) det.push(sig.subarray(i, i + 1024));
  let on = null;
  for (const o of det.onsets) { const r = R.strumIsReal(det, o, 8, true); if (r && (!on || o.level > on.level + 3)) on = o; }
  return on ? R.stringTune(det, on.frame, sym) : null;
}
const q = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.round(p * (s.length - 1)))] : NaN; };
if (args.includes('--syn')) {
  const dir = opt('--syn'), err = [], by = {}; let open = 0, est = 0, hit = {}, tot = {}, fa = 0, faN = 0;
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.wav') && x.split('__').length === 4)) {
    const [c, s, ce] = f.split('__'), S = +s, C = +ce, r = run(path.join(dir, f), c), sh = T.shapeFor(c);
    if (!r) continue;
    for (const k in r.cents) { const truth = +k === S ? C : 0; if (+k !== S || !C) { faN++; if (Math.abs(r.cents[k]) > LIM) fa++; } err.push(r.cents[k] - truth); }
    if (sh.f[S] === 0) { open++; if (S in r.cents) est++; tot[C] = (tot[C] || 0) + 1; if (Math.abs(r.cents[S] || 0) > LIM && Math.sign(r.cents[S]) === Math.sign(C)) hit[C] = (hit[C] || 0) + 1; }
  }
  console.log(`leere Saiten geschätzt: ${est}/${open}; Fehler der Schätzung Median ${q(err.map(Math.abs), 0.5).toFixed(1)}, 90 % ${q(err.map(Math.abs), 0.9).toFixed(1)} Cent`);
  console.log(`gemeldet (> ${LIM} Cent):`, Object.keys(tot).sort((a, b) => a - b).map(k => `${k}: ${hit[k] || 0}/${tot[k]}`).join('  '), `| falsch gemeldet ${fa}/${faN}`);
}
if (args.includes('--real')) {
  const dir = opt('--real'), N = +(opt('--n') || 60), all = {}; let warn = 0, n = 0, rep = 0;
  const NM = { a: 'A', am: 'Am', bm: 'Bm', c: 'C', d: 'D', dm: 'Dm', e: 'E', em: 'Em', f: 'F', g: 'G' };
  for (const k in NM) {
    const d = path.join(dir, k); if (!fs.existsSync(d)) continue;
    let prev = {};
    for (const f of fs.readdirSync(d).filter(x => x.endsWith('.wav')).slice(0, N)) {
      let r; try { r = run(path.join(d, f), NM[k]); } catch (e) { continue; }
      if (!r) continue;
      n++; let w = 0;
      for (const s in r.cents) { (all[NM[k] + ' ' + 'EADGBe'[s]] = all[NM[k] + ' ' + 'EADGBe'[s]] || []).push(r.cents[s]); if (Math.abs(r.cents[s]) > LIM) w = 1; }
      warn += w;
      // Meldung in der App: dieselbe Saite zweimal hintereinander ähnlich weit daneben
      if (Object.keys(r.cents).some(s => Math.abs(r.cents[s]) > LIM && s in prev && Math.abs(prev[s]) > LIM && Math.abs(prev[s] - r.cents[s]) < 12)) rep++;
      prev = r.cents;
    }
  }
  console.log(`echte Anschläge ${n}, mit Warnung (> ${LIM}) ${warn} (${(100 * warn / n).toFixed(1)} %), zweimal hintereinander ${rep} (${(100 * rep / n).toFixed(1)} %)`);
  for (const [k, v] of Object.entries(all)) console.log(' ', k.padEnd(6), String(v.length).padStart(3), 'Median', q(v, 0.5).toFixed(0).padStart(4), ' 5–95 %', q(v, 0.05).toFixed(0), '…', q(v, 0.95).toFixed(0), ' über Grenze', v.filter(x => Math.abs(x) > LIM).length);
}
