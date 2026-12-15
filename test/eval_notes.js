/* Einzeltöne an echten Aufnahmen einer Konzertgitarre messen (wie NoteCheck in den Lektionen).
   Datensatz: github.com/dkentaogawa/poor-tone-detector-for-classical-guitar (WASPAA 2023), Ordner dataset/:
   Tonleitern über zwei oder drei Oktaven, jeder Ton eine Datei (z. B. E-Ma_07.wav = 8. Ton der E-Dur-Tonleiter),
   sortiert nach gutem und schlechtem Ton (schnarrt, gedämpft, abgewürgt …).
   Aufruf: node test/eval_notes.js <dataset-ordner> [--noise -55] [--detune 25] [--gain -18] [--v]
   Die richtige Tonhöhe ergibt sich aus Tonleiter und Nummer; welche Form (2 oder 3 Oktaven) gespielt wurde,
   wird pro Spieler und Tonleiter aus den Aufnahmen bestimmt. */
'use strict';
const fs = require('fs'), path = require('path');
const D = require('../src/dsp.js'), R = require('../src/recog.js');

const args = process.argv.slice(2), dir = args[0];
const opt = k => { const i = args.indexOf('--' + k); return i < 0 ? null : (args[i + 1] && !args[i + 1].startsWith('--') ? +args[i + 1] : true); };
const NOISE = opt('noise') ?? -65, DETUNE = opt('detune') ?? 0, GAIN = opt('gain') ?? 0, VERB = !!opt('v');
if (!dir) { console.log('Aufruf: node test/eval_notes.js <dataset-ordner> [--noise dB] [--detune cent] [--gain dB]'); process.exit(1); }

const PC = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nm = m => NAMES[((Math.round(m) % 12) + 12) % 12] + (Math.floor(Math.round(m) / 12) - 1);
const UP = { Ma: [0, 2, 4, 5, 7, 9, 11], mi: [0, 2, 3, 5, 7, 9, 11] }, DOWN = { Ma: [0, 2, 4, 5, 7, 9, 11], mi: [0, 2, 3, 5, 7, 8, 10] };
function scaleSeq(root, q, oct) {
  const start = 40 + ((root - 4 + 12) % 12), top = start + 12 * oct, up = [], down = [];
  for (let m = start; m <= top; m++) if (UP[q].includes(((m - root) % 12 + 12) % 12)) up.push(m);
  for (let m = top - 1; m >= start; m--) if (DOWN[q].includes(((m - root) % 12 + 12) % 12)) down.push(m);
  return up.concat(down);
}

function readWav(file) {
  const b = fs.readFileSync(file); let p = 12, sr = 44100, data = null;
  while (p + 8 <= b.length) { const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4); if (id === 'fmt ') sr = b.readUInt32LE(p + 12); if (id === 'data') { data = b.subarray(p + 8, p + 8 + sz); break; } p += 8 + sz + (sz & 1); }
  const n = Math.floor(data.length / 2), x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = data.readInt16LE(i * 2) / 32768;
  return { sr, x };
}
let seed = 777; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
const gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / Math.SQRT2; };

// 1) Dateien einsammeln, grobe Tonhöhe je Datei (nur um die gespielte Form der Tonleiter zu bestimmen)
const files = [];
for (const pl of fs.readdirSync(dir).filter(d => /^player_\d$/.test(d))) {
  const base = path.join(dir, pl, 'labeled');
  if (!fs.existsSync(base)) continue;
  const walk = (d, cls) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p, cls || f); else { const m = f.match(/^([A-G][#b]?)-(Ma|mi)_(\d+)(?:-\d+)?\.wav$/); if (m) files.push({ file: p, player: pl, root: PC[m[1]], q: m[2], scale: m[1] + '-' + m[2], idx: +m[3], cls: cls === 'good' ? 'good' : cls }); } } };
  walk(base, null);
}
const pitch = new D.Pitch(4096);
for (const f of files) {
  const { sr, x } = readWav(f.file);
  const s = Math.round(0.06 * sr), p = x.length >= s + 4096 ? pitch.detect(x.subarray(s, s + 4096), sr, 60, 1200) : null;
  f.rough = p && p.clarity > 0.8 ? D.freqToMidi(p.freq) : null;
}
const groups = {};
for (const f of files) (groups[f.player + '/' + f.scale] = groups[f.player + '/' + f.scale] || []).push(f);
let labeled = 0;
for (const [k, g] of Object.entries(groups)) {
  let best = null;
  for (const oct of [2, 3]) {
    const seq = scaleSeq(g[0].root, g[0].q, oct);
    if (seq[seq.length - 1] > 83 + 12) continue;
    let hit = 0; for (const f of g) if (f.rough !== null && seq[f.idx] !== undefined && Math.abs(f.rough - seq[f.idx]) < 0.5) hit++;
    if (!best || hit > best.hit) best = { oct, seq, hit };
  }
  const withPitch = g.filter(f => f.rough !== null).length;
  // Nur Gruppen verwenden, deren Form eindeutig zu den Aufnahmen passt
  if (best && best.hit >= 0.75 * withPitch) for (const f of g) if (best.seq[f.idx] !== undefined) { f.midi = best.seq[f.idx]; labeled++; }
}

// 2) Wie die App: Rauschen, dann der Ton, dann Ausklang; NoteCheck mit dem richtigen und mit falschen Tönen
function build(clip, sr) {
  let x = clip;
  if (DETUNE) { const r = Math.pow(2, DETUNE / 1200), n = Math.floor(clip.length / r); x = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i * r, k = Math.floor(t), fr = t - k; x[i] = (clip[k] || 0) * (1 - fr) + (clip[k + 1] || 0) * fr; } }
  const g = Math.pow(10, GAIN / 20), pre = Math.round(0.5 * sr), post = Math.round(0.6 * sr), out = new Float32Array(pre + x.length + post), na = Math.pow(10, NOISE / 20);
  let b0 = 0, b1 = 0, b2 = 0;
  for (let i = 0; i < out.length; i++) { const w = gauss(); b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527; out[i] = na * 0.35 * (b0 + b1 + b2 + w * 0.1848); }
  // Die Ausschnitte enden hart (teils schon mit dem nächsten Ton der Tonleiter): sanft ausblenden
  const fade = Math.round(0.04 * sr);
  for (let i = 0; i < x.length; i++) out[pre + i] += g * x[i] * Math.min(1, (x.length - i) / fade);
  return { sig: out, onset: pre, end: x.length / sr - 0.05 };
}
const WRONG = [-12, -2, -1, 1, 2, 7, 12];
const stat = {};
for (const f of files) {
  if (f.midi === undefined) continue;
  const { sr, x } = readWav(f.file), { sig, onset, end } = build(x, sr);
  const det = new D.Detector(sr);
  // nur Töne, die es auf der Gitarre gibt (E2 bis B5)
  const checks = [0, ...WRONG].filter(d => f.midi + d >= 40 && f.midi + d <= 83).map(d => ({ d, chk: new R.NoteCheck(det, f.midi + d), okAt: null, heard: null }));
  for (let i = 0; i + 1024 <= sig.length; i += 1024) {
    det.push(sig.subarray(i, i + 1024));
    const age = (det.total - onset) / sr;
    if (age > end) break; // nur werten, solange der Ton selbst klingt
    for (const c of checks) { const r = c.chk.update(); if (r === 'ok' && c.okAt === null) c.okAt = age; }
  }
  const S = stat[f.cls] = stat[f.cls] || { n: 0, ok: 0, lat: [], fa: 0, faN: 0, byD: {}, miss: [] };
  S.n++;
  const right = checks[0];
  if (right.okAt !== null) { S.ok++; S.lat.push(right.okAt); } else S.miss.push(`${path.basename(f.file)} ${nm(f.midi)} gehört ${right.chk.heard != null ? nm(right.chk.heard) : '–'}`);
  for (const c of checks.slice(1)) { S.faN++; if (c.okAt !== null) { S.fa++; S.byD[c.d] = (S.byD[c.d] || 0) + 1; if (VERB && (S.fa <= 12 || (c.d === -12 && S.byD[c.d] <= 6))) console.log(`   Fehlalarm ${path.basename(f.file)} (${f.player}) ist ${nm(f.midi)}, akzeptiert als ${nm(f.midi + c.d)} nach ${Math.round(c.okAt * 1000)} ms, gehört ${c.chk.heard != null ? c.chk.heard.toFixed(2) : '–'}`); } }
}
const pct = (a, b) => b ? (100 * a / b).toFixed(1) + ' %' : '–';
const med = a => { if (!a.length) return NaN; const s = a.slice().sort((p, q) => p - q); return s[s.length >> 1]; };
console.log(`Bedingungen: Rauschen ${NOISE} dB, Verstimmung ${DETUNE} Cent, Pegel ${GAIN} dB · ${labeled} von ${files.length} Dateien mit sicherer Tonhöhe`);
console.log('Klang                         Töne   erkannt    Ø-Zeit   Fehlalarme (falscher Ton als richtig)');
for (const [k, S] of Object.entries(stat).sort((a, b) => b[1].n - a[1].n)) {
  console.log(`${k.padEnd(28)} ${String(S.n).padStart(5)}  ${pct(S.ok, S.n).padStart(8)}  ${(Math.round(med(S.lat) * 1000) + ' ms').padStart(8)}   ${pct(S.fa, S.faN)}${Object.keys(S.byD).length ? ' (' + Object.entries(S.byD).map(([d, v]) => `${d > 0 ? '+' : ''}${d}: ${v}`).join(', ') + ')' : ''}`);
  if (VERB) for (const m of S.miss.slice(0, 15)) console.log('   verpasst', m);
}
