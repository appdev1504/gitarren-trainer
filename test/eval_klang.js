// Klang-Check messen: Erkennt GuitarPal, welche Saite eines Griffs nicht klingt?
//   node test/eval_klang.js --syn <Ordner von test/gen_klang.py>      erzeugte Griffe mit je einer stummen Saite
//   node test/eval_klang.js --real <Guitar_Only-Ordner> [--n 40]      echte, saubere Griffe: Fehlalarme zählen
//   --mix <wav> [--mixdb -6]   Schlagzeug aus dem Lautsprecher beimischen (Pegel relativ zum Anschlag), wie beim Spielen mit Band
// Ausgabe: erkannte stumme Saiten, falsche Meldungen, je Griff.
'use strict';
const fs = require('fs'), path = require('path');
const D = require('../src/dsp.js'), R = require('../src/recog.js');

const args = process.argv.slice(2), opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const NAMES = ['tiefe E', 'A', 'D', 'G', 'B', 'hohe e'];
const KOPT = { thr: +(opt('--thr') || 0.1), lowM: +(opt('--lowm') || 50) };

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
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let c = 0; c < ch; c++) {
      const o = (i * ch + c) * bps;
      s += bits === 16 ? data.readInt16LE(o) / 32768 : bits === 24 ? (data.readIntLE(o, 3) / 8388608) : data.readFloatLE(o);
    }
    x[i] = s / ch;
  }
  return { sr, x };
}

const MIX = opt('--mix') ? readWav(opt('--mix')) : null, MIXDB = +(opt('--mixdb') || -6);
let mixPos = 0;
function mixIn(sig, sr, x) {
  let e = 0, m = 0;
  const n = Math.min(x.length, Math.round(0.5 * sr));
  for (let i = 0; i < n; i++) e += x[i] * x[i];
  for (const v of MIX.x) m += v * v;
  const g = Math.sqrt(e / n) / Math.sqrt(m / MIX.x.length) * Math.pow(10, MIXDB / 20), step = MIX.sr / sr;
  mixPos = (mixPos + 7919 * 13) % MIX.x.length;
  for (let i = 0; i < sig.length; i++) sig[i] += g * MIX.x[Math.floor(mixPos + i * step) % MIX.x.length];
}

// Spielt die Datei durch den Detektor und prüft den ersten echten Anschlag
function check(file, sym, capo = 0) {
  const { sr, x } = readWav(file);
  const det = new D.Detector(sr);
  const pre = new Float32Array(Math.round(0.4 * sr));
  for (let i = 0; i < pre.length; i++) pre[i] = (Math.random() - 0.5) * 1e-3;
  const sig = new Float32Array(pre.length + x.length); sig.set(pre); sig.set(x, pre.length);
  if (MIX) mixIn(sig, sr, x);
  // Der lauteste echte Anschlag in den ersten 2 s (davor kann Rauschen einen Schein-Anschlag auslösen)
  const lim = Math.min(sig.length, pre.length + Math.round(2.2 * sr));
  for (let i = 0; i + 1024 <= lim; i += 1024) det.push(sig.subarray(i, i + 1024));
  let on = null;
  for (const o of det.onsets) { const r = R.strumIsReal(det, o, 8, true); if (r && (!on || o.level > on.level + 3)) on = o; }
  if (!on) return null;
  const det2 = new D.Detector(sr);
  for (let i = 0; i + 1024 <= sig.length; i += 1024) {
    det2.push(sig.subarray(i, i + 1024));
    const r = R.klang(det2, on.frame, sym, capo, KOPT);
    if (r) return r;
  }
  return null;
}

if (args.includes('--syn')) {
  const dir = opt('--syn'), files = fs.readdirSync(dir).filter(f => f.endsWith('.wav')).sort();
  let clean = 0, cleanFA = 0, muted = 0, hit = 0, wrongStr = 0, none = 0, uniq = 0, uhit = 0;
  const per = {};
  for (const f of files) {
    const [c0, dead] = f.split('__'), sym = c0.replace('_', '/');
    const r = check(path.join(dir, f), sym);
    if (!r) { none++; continue; }
    const p = per[sym] = per[sym] || { clean: 0, fa: 0, muted: 0, hit: 0 };
    if (dead === '-') { clean++; p.clean++; if (r.dead.length) { cleanFA++; p.fa++; } }
    else {
      muted++; p.muted++;
      const s = +dead;
      const isU = !(r.unsure || []).includes(s);
      if (isU) { uniq++; if (r.dead.includes(s)) uhit++; }
      if (r.dead.includes(s)) { hit++; p.hit++; } else if (args.includes('--v') && isU) console.log('verpasst', f, JSON.stringify(r.rel));
      if (r.dead.some(x => x !== s)) wrongStr++;
    }
  }
  console.log(`Erzeugt: ${muted} Griffe mit stummer Saite, erkannt ${hit} (${(100 * hit / muted).toFixed(1)} %), dabei zusätzlich falsche Saite genannt: ${wrongStr}`);
  console.log(`  davon trennbare Saiten (Ton nicht auf Oberton einer tieferen): ${uhit}/${uniq} erkannt (${(100 * uhit / Math.max(1, uniq)).toFixed(1)} %)`);
  console.log(`Saubere Griffe: ${clean}, fälschlich „stumpf“: ${cleanFA} (${(100 * cleanFA / Math.max(1, clean)).toFixed(1)} %), ohne Ergebnis: ${none}`);
  for (const [k, v] of Object.entries(per)) console.log(`  ${k.padEnd(6)} erkannt ${v.hit}/${v.muted}, Fehlalarm ${v.fa}/${v.clean}`);
}

if (args.includes('--real')) {
  const dir = opt('--real'), N = +(opt('--n') || 40);
  const MAP = { a: 'A', am: 'Am', bm: 'Bm', c: 'C', d: 'D', dm: 'Dm', e: 'E', em: 'Em', f: 'F', g: 'G' };
  let tot = 0, fa = 0, none = 0, twoR = 0;
  const per = {};
  for (const [k, sym] of Object.entries(MAP)) {
    const files = fs.readdirSync(path.join(dir, k)).filter(f => f.endsWith('.wav')).sort();
    const pick = files.filter((_, i) => i % Math.max(1, Math.floor(files.length / N)) === 0).slice(0, N);
    const p = per[sym] = { n: 0, fa: 0, str: {} };
    let prev = [];
    for (const f of pick) {
      const r = check(path.join(dir, k, f), sym);
      if (!r) { none++; continue; }
      tot++; p.n++;
      if (r.dead.some(s => prev.includes(s))) twoR++;
      prev = r.dead;
      if (r.dead.length) { fa++; p.fa++; for (const s of r.dead) p.str[NAMES[s]] = (p.str[NAMES[s]] || 0) + 1; if (args.includes('--v')) console.log('FA', k, f, 'peak', r.peak && r.peak.toFixed(1), 'dead', r.dead.map(s => NAMES[s]).join(','), JSON.stringify(Object.fromEntries(Object.entries(r.rel).map(([a, b]) => [a, +b.toFixed(3)])))); }
    }
  }
  console.log(`Echte saubere Griffe: ${tot}, als stumpf gemeldet: ${fa} (${(100 * fa / Math.max(1, tot)).toFixed(1)} %), zweimal hintereinander dieselbe Saite: ${twoR} (${(100 * twoR / Math.max(1, tot)).toFixed(1)} %), ohne Ergebnis: ${none}`);
  for (const [k, v] of Object.entries(per)) console.log(`  ${k.padEnd(4)} ${v.fa}/${v.n}  ${JSON.stringify(v.str)}`);
}
