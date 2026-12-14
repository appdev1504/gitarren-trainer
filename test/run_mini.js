// Mini-Griffe und Griff-Check offline testen: node test/run_mini.js
// Audio vorher erzeugen: python3 test/gen_mini.py test/audio
const fs = require('fs');
const path = require('path');
const D = require('../src/dsp.js');
const T = require('../src/theory.js');
const R = require('../src/recog.js');

const dir = path.join(__dirname, 'audio');
const truth = JSON.parse(fs.readFileSync(path.join(dir, 'truth_mini.json'), 'utf8'));

function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12, sr = 48000, data = null;
  while (p < b.length) {
    const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4);
    if (id === 'fmt ') sr = b.readUInt32LE(p + 12);
    if (id === 'data') { data = b.subarray(p + 8, p + 8 + sz); break; }
    p += 8 + sz;
  }
  const n = data.length / 2, x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = data.readInt16LE(i * 2) / 32768;
  return { sr, x };
}
function stream(x, sr, cb, block = 1024) {
  const det = new D.Detector(sr);
  for (let i = 0; i + block <= x.length; i += block) { det.push(x.subarray(i, i + block)); cb(det, (i + block) / sr); }
  return det;
}

let fails = 0;
// ---------- 1) Mini-Griffe: Ziel erkennt Mini und vollen Griff, andere Minis lehnen ab ----------
{
  const TG = ['G*', 'C*', 'D*', 'Am*', 'E*', 'A*', 'G7*', 'G', 'C', 'D', 'Am', 'E', 'A', 'G7', 'Em', 'Leersaiten'];
  const MINIS = TG.filter(T.isMini);
  const { sr, x } = readWav(path.join(dir, 'minis.wav'));
  const evs = truth.minis;
  let idx = 0, checks = null, t0 = 0, last = 0;
  const out = [];
  stream(x, sr, (det, t) => {
    if (idx < evs.length && !checks && t >= evs[idx][0] - 0.25) { checks = TG.map(s => ({ s, c: new R.ChordCheck(det, s, 0, 1), ok: false })); t0 = evs[idx][0]; }
    if (checks && t - last >= 0.045) {
      last = t;
      const a = det.analyze();
      for (const k of checks) if (!k.ok && k.c.update(a) === 'ok') k.ok = true;
      if (t > t0 + 1.6) { out.push({ label: evs[idx][1], dir: evs[idx][2], acc: checks.filter(k => k.ok).map(k => k.s) }); checks = null; idx++; }
    }
  });
  for (const r of out) {
    const L = r.label === 'OPEN' ? 'Leersaiten' : r.label;
    const must = [L];
    if (T.MINI[L]) must.push(T.MINI[L]);               // voller Griff zählt auch beim Mini-Ziel
    const mine = T.isMini(L) ? L : T.MINI[L];
    const forbid = MINIS.filter(m => m !== mine);
    const miss = must.filter(m => !r.acc.includes(m)), fa = r.acc.filter(m => forbid.includes(m));
    const ok = !miss.length && !fa.length;
    if (!ok) fails++;
    console.log(`${ok ? '  ok ' : ' FAIL'} ${r.label.padEnd(10)} ${r.dir.padEnd(4)} akzeptiert: ${r.acc.join(' ')}${miss.length ? '  FEHLT: ' + miss.join(',') : ''}${fa.length ? '  FALSCH: ' + fa.join(',') : ''}`);
  }
  console.log(`Mini-Griffe: ${out.length - fails}/${out.length} korrekt\n`);
}

// ---------- 2) Griff-Check Saite für Saite ----------
if (R.StringCheck) {
  const { sr, x } = readWav(path.join(dir, 'strings.wav'));
  const evs = truth.strings;
  let idx = 0, chk = null, t0 = 0, last = 0, bad = 0;
  const res = [];
  stream(x, sr, (det, t) => {
    if (idx < evs.length && !chk && t >= evs[idx][0] - 0.3) {
      const s = evs[idx][2], sh = T.shapeFor('G');
      chk = new R.StringCheck(det, s, sh.f[s], 0, sh.f.map((f, i) => (f >= 0 && i !== s ? T.STRING_MIDI[i] + f : null)).filter(v => v !== null));
      t0 = evs[idx][0];
    }
    if (chk && t - last >= 0.045) {
      last = t;
      const st = chk.update();
      if (st !== 'listen' && st !== 'idle' || t > t0 + 1.5) {
        const [, kase, s, m] = evs[idx];
        res.push({ kase, s, st, why: chk.why || '', heard: chk.heard });
        chk = null; idx++;
      }
    }
  });
  for (const r of res) {
    const BAD = { open5: [1, 'open'], dead1: [5, 'dead'], wrongfret: [1, 'fret'], pressed: [4, 'pressed'] }, b = BAD[r.kase];
    const exp = b && b[0] === r.s ? b[1] : 'ok';
    const got = r.st === 'ok' ? 'ok' : r.why || r.st;
    const ok = got === exp;
    if (!ok) bad++;
    console.log(`${ok ? '  ok ' : ' FAIL'} ${r.kase.padEnd(11)} Saite ${'EADGBe'[r.s]}  erwartet ${exp.padEnd(5)} erkannt ${got}${r.heard ? ' (' + r.heard.toFixed(2) + ')' : ''}`);
  }
  console.log(`Griff-Check: ${res.length - bad}/${res.length} korrekt\n`);
  fails += bad;
}
process.exit(fails ? 1 : 0);
