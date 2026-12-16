/* Akkorderkennung an echten Aufnahmen messen.
   Datensatz „Guitar Only“ (Osmalskyj u. a. 2012): 10 Akkorde × 200 Aufnahmen, vier Gitarren, halb schalltoter Raum,
   halb lauter Raum. Liegt z. B. in github.com/maoz-grossman/Chord-recognition unter jim2012Chords/Guitar_Only.
   Aufruf: node test/eval_real.js <Guitar_Only-Ordner> [--noise -55] [--detune 25] [--gain -18] [--clicks] [--v]
   Misst wie die App: ChordCheck (Warte-Modus) mit dem richtigen Akkord und mit allen anderen (Fehlalarme),
   dazu den Anteil richtig erkannter Analysefenster wie im Spiel-Modus. */
'use strict';
const fs = require('fs'), path = require('path');
const D = require('../src/dsp.js'), R = require('../src/recog.js');

const args = process.argv.slice(2), dir = args[0];
const opt = k => { const i = args.indexOf('--' + k); return i < 0 ? null : (args[i + 1] && !args[i + 1].startsWith('--') ? +args[i + 1] : true); };
const NOISE = opt('noise') ?? -65, DETUNE = opt('detune') ?? 0, GAIN = opt('gain') ?? 0, CLICKS = !!opt('clicks'), VERB = !!opt('v');
const ONLY = (opt('only') && args[args.indexOf('--only') + 1]) || null, GUITARS = (opt('guitars') && String(args[args.indexOf('--guitars') + 1])) || '1234';
const ROOMS = (opt('rooms') && String(args[args.indexOf('--rooms') + 1])) || 'al'; // a = schalltot, l = laut
if (!dir) { console.log('Aufruf: node test/eval_real.js <dataset-ordner> [--noise dB] [--detune cent] [--gain dB] [--clicks]'); process.exit(1); }

const MAP = { a: 'A', am: 'Am', bm: 'Bm', c: 'C', d: 'D', dm: 'Dm', e: 'E', em: 'Em', f: 'F', g: 'G' };
const SYMS = Object.values(MAP);
// Nah verwandte Paare (ein oder zwei gemeinsame Töne): hier passieren Verwechslungen am ehesten
const CLOSE = new Set(['E|Em', 'A|Am', 'D|Dm', 'B|Bm', 'Am|C', 'Em|G', 'Dm|F', 'Bm|D', 'A|D', 'D|G', 'C|G', 'Am|F', 'E|A']);
const pairKey = (a, b) => [a, b].sort().join('|');

function readWav(file) {
  const b = fs.readFileSync(file); let p = 12, sr = 44100, ch = 1, bits = 16, data = null;
  while (p + 8 <= b.length) {
    const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4);
    if (id === 'fmt ') { ch = b.readUInt16LE(p + 10); sr = b.readUInt32LE(p + 12); bits = b.readUInt16LE(p + 22); }
    if (id === 'data') { data = b.subarray(p + 8, p + 8 + sz); break; }
    p += 8 + sz + (sz & 1);
  }
  const bps = bits / 8, n = Math.floor(data.length / bps / ch), x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = bits === 16 ? data.readInt16LE(i * ch * 2) / 32768 : data.readInt32LE(i * ch * 4) / 2147483648;
  return { sr, x };
}

// deterministisches Rauschen
let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
function gauss() { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / Math.SQRT2; }

function build(clip, sr) {
  // Verstimmung: ganze Aufnahme per Interpolation um DETUNE Cent verschieben
  let x = clip;
  if (DETUNE) {
    const r = Math.pow(2, DETUNE / 1200), n = Math.floor(clip.length / r);
    x = new Float32Array(n);
    for (let i = 0; i < n; i++) { const t = i * r, k = Math.floor(t), f = t - k; x[i] = (clip[k] || 0) * (1 - f) + (clip[k + 1] || 0) * f; }
  }
  const g = Math.pow(10, GAIN / 20), pre = Math.round(0.5 * sr), post = Math.round(0.9 * sr);
  const out = new Float32Array(pre + x.length + post), na = Math.pow(10, NOISE / 20);
  let b0 = 0, b1 = 0, b2 = 0; // rosa-ähnliches Rauschen (Raum)
  for (let i = 0; i < out.length; i++) {
    const w = gauss(); b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527;
    out[i] = na * 0.35 * (b0 + b1 + b2 + w * 0.1848);
  }
  for (let i = 0; i < x.length; i++) out[pre + i] += g * x[i];
  if (CLICKS) { // Metronom aus dem Lautsprecher (2 kHz, alle 0,5 s)
    for (let t = 0.2; t < out.length / sr; t += 0.5) { const s = Math.round(t * sr); for (let i = 0; i < 0.03 * sr && s + i < out.length; i++) out[s + i] += 0.08 * g * Math.sin(2 * Math.PI * 2000 * i / sr) * Math.exp(-i / (0.006 * sr)); }
  }
  return { sig: out, onset: pre };
}

function evalClip(file, truth) {
  const { sr, x } = readWav(file);
  const { sig, onset } = build(x, sr);
  const det = new D.Detector(sr);
  const checks = SYMS.map(s => ({ sym: s, chk: new R.ChordCheck(det, s, 0, 1), okAt: null, wrong: null, hint: null, fr: 0, frOk: 0 }));
  const blk = 2048;
  for (let i = 0; i + blk <= sig.length; i += blk) {
    det.push(sig.subarray(i, i + blk));
    const a = det.analyze();
    const age = (det.total - onset) / sr;
    for (const c of checks) {
      const r = c.chk.update(a);
      if (r === 'ok' && c.okAt === null) c.okAt = age;
      if (r === 'wrong' && !c.wrong) { c.wrong = age; c.hint = c.chk.hint ? c.chk.hint.name : null; }
      // Spiel-Modus: Fenster ab 0,16 s nach dem Anschlag, solange es klingt
      const t0 = process.env.GP_WAIT ? det.chromaN / sr + 0.03 : 0.16;
      if (age > t0 && age < 0.16 + x.length / sr && a.db > -60) { c.fr++; if (R.judge(a.chroma, c.chk.tgt, 1).ok) c.frOk++; }
    }
  }
  return checks;
}

// --calib: wie „Gitarre einmessen“ in der App. Je Gitarre und Raum die ersten CALN Aufnahmen jedes Griffs als
// eingemessenen Klang nehmen und nur die übrigen auswerten.
const CALIB = !!opt('calib'), CALN = 3;
function calibClip(file) {
  const { sr, x } = readWav(file);
  const { sig, onset } = build(x, sr);
  const det = new D.Detector(sr), col = new R.Collect(det);
  for (let i = 0; i + 2048 <= sig.length; i += 2048) { det.push(sig.subarray(i, i + 2048)); col.add(det.analyze(), onset); }
  return col;
}
const files = [];
for (const [k, sym] of Object.entries(MAP)) {
  const d = path.join(dir, k);
  if (!fs.existsSync(d) || (ONLY && sym !== ONLY)) continue;
  for (const f of fs.readdirSync(d)) {
    const m = f.match(/^[a-z]+?(\d+)\.wav$/); if (!m) continue;
    const i = +m[1], room = i <= 100 ? 'a' : 'l', guitar = 1 + Math.floor(((i - 1) % 100) / 25);
    if (!ROOMS.includes(room) || !GUITARS.includes(String(guitar))) continue;
    files.push({ file: path.join(d, f), truth: sym, player: guitar + room });
  }
}
files.sort((a, b) => a.file.localeCompare(b.file));
const PERS = {};
if (CALIB) {
  const num = f => +path.basename(f.file).match(/(\d+)\.wav$/)[1];
  const groups = {};
  for (const f of files) (groups[f.player + '|' + f.truth] = groups[f.player + '|' + f.truth] || []).push(f);
  for (const [k, g] of Object.entries(groups)) {
    g.sort((a, b) => num(a) - num(b));
    const [player, sym] = k.split('|'), sum = new Float64Array(12);
    for (const f of g.slice(0, CALN)) { const c = calibClip(f.file).result(); if (c) for (let i = 0; i < 12; i++) sum[i] += c[i]; f.calib = true; }
    (PERS[player] = PERS[player] || {})[sym] = { key: R.target(sym, 0).key, c: D.normalize(sum) };
  }
}

const per = {}, pairFA = {}, lat = [], byG = {};
let n = 0, hit = 0, faAll = 0, faN = 0, faClose = 0, faCloseN = 0, frT = 0, frTOk = 0, frW = 0, frWOk = 0;
for (const f of files) {
  if (f.calib) continue;
  if (CALIB && !opt('nopers')) R.setPersonal(PERS[f.player]);
  const res = evalClip(f.file, f.truth);
  n++;
  const P = per[f.truth] = per[f.truth] || { n: 0, ok: 0, lat: [], fa: 0, faN: 0, frOk: 0, fr: 0, hints: {} };
  P.n++;
  for (const c of res) {
    if (c.sym === f.truth) {
      const G = byG[f.player] = byG[f.player] || { n: 0, ok: 0 }; G.n++;
      if (c.okAt !== null) { hit++; P.ok++; P.lat.push(c.okAt); lat.push(c.okAt); G.ok++; }
      else if (c.hint) P.hints[c.hint] = (P.hints[c.hint] || 0) + 1;
      P.fr += c.fr; P.frOk += c.frOk; frT += c.fr; frTOk += c.frOk;
      if (VERB && c.okAt === null) console.log('  verpasst', path.basename(f.file), 'Gitarre ' + f.player, c.hint ? '→ klingt nach ' + c.hint : '');
    } else {
      faN++; P.faN++;
      const k = pairKey(c.sym, f.truth), close = CLOSE.has(k);
      if (close) faCloseN++;
      frW += c.fr; frWOk += c.frOk;
      if (c.okAt !== null) {
        faAll++; P.fa++; if (close) faClose++;
        pairFA[`${f.truth}→${c.sym}`] = (pairFA[`${f.truth}→${c.sym}`] || 0) + 1;
      }
    }
  }
}
const pct = (a, b) => b ? (100 * a / b).toFixed(1) + ' %' : '–';
const med = a => { if (!a.length) return NaN; const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
console.log(`Bedingungen: Rauschen ${NOISE} dB, Verstimmung ${DETUNE} Cent, Pegel ${GAIN} dB${CLICKS ? ', Metronom-Klicks' : ''}, Gitarren ${GUITARS}, Räume ${ROOMS}`);
console.log('Akkord   Aufnahmen  erkannt   Ø-Zeit   Fenster ok   Fehlalarme   häufigste Verwechslung');
for (const s of SYMS) {
  const P = per[s]; if (!P) continue;
  const h = Object.entries(P.hints).sort((a, b) => b[1] - a[1])[0];
  console.log(`${s.padEnd(8)} ${String(P.n).padStart(6)}   ${pct(P.ok, P.n).padStart(8)}  ${(Math.round(med(P.lat) * 1000) + ' ms').padStart(7)}  ${pct(P.frOk, P.fr).padStart(10)}  ${pct(P.fa, P.faN).padStart(10)}   ${h ? h[0] + ' (' + h[1] + ')' : ''}`);
}
console.log(`GESAMT  ${String(n).padStart(7)}   ${pct(hit, n).padStart(8)}  ${(Math.round(med(lat) * 1000) + ' ms').padStart(7)}  ${pct(frTOk, frT).padStart(10)}  ${pct(faAll, faN).padStart(10)}`);
const late = lat.filter(v => v > 0.8).length;
console.log(`Erkannt nach mehr als 0,8 s: ${late} von ${lat.length} (Spät erkannt)`);
console.log(`Fehlalarme bei nah verwandten Akkorden: ${pct(faClose, faCloseN)} · Spiel-Modus, falscher Akkord als richtig gezählt: ${pct(frWOk, frW)}`);
console.log('Nach Gitarre/Raum (a = schalltot, l = laut):', Object.keys(byG).sort().map(k => `${k} ${pct(byG[k].ok, byG[k].n)}`).join(' · '));
const topFA = Object.entries(pairFA).sort((a, b) => b[1] - a[1]).slice(0, 8);
if (topFA.length) console.log('Häufigste Fehlalarme (gespielt → erwartet):', topFA.map(([k, v]) => `${k} ${v}`).join(', '));
