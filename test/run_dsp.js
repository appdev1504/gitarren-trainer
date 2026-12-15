// Testet Erkennung offline mit den synthetischen Aufnahmen: node test/run_dsp.js [sens]
const fs = require('fs');
const path = require('path');
const D = require('../src/dsp.js');
const T = require('../src/theory.js');
const R = require('../src/recog.js');

const dir = path.join(__dirname, process.env.AUDIO_DIR || 'audio');
const truth = JSON.parse(fs.readFileSync(path.join(dir, 'truth.json'), 'utf8'));
const SENS = +(process.argv[2] || 1);

function readWav(file) {
  const b = fs.readFileSync(file);
  let p = 12, sr = 48000, data = null, bits = 16;
  while (p < b.length) {
    const id = b.toString('ascii', p, p + 4), sz = b.readUInt32LE(p + 4);
    if (id === 'fmt ') { sr = b.readUInt32LE(p + 12); bits = b.readUInt16LE(p + 22); }
    if (id === 'data') { data = b.subarray(p + 8, p + 8 + sz); break; }
    p += 8 + sz;
  }
  const n = data.length / 2, x = new Float32Array(n);
  for (let i = 0; i < n; i++) x[i] = data.readInt16LE(i * 2) / 32768;
  return { sr, x };
}

// Streamt Audio in Blöcken; cb(det, tSeconds) nach jedem Block
function stream(x, sr, cb, block = 1024) {
  const det = new D.Detector(sr);
  for (let i = 0; i + block <= x.length; i += block) {
    det.push(x.subarray(i, i + block));
    cb(det, (i + block) / sr);
  }
  return det;
}

const COMMON = ['G', 'C', 'D', 'Em', 'Am', 'A', 'E', 'D7', 'A7', 'E7', 'B7', 'G7', 'C7', 'Dm', 'F', 'Bm', 'Cadd9', 'Dsus4', 'Asus2', 'Em7', 'G/B'];

// Simuliert ChordCheck für viele Ziele parallel, je Anschlag
function evalChordFile(name, expectFor) {
  const { sr, x } = readWav(path.join(dir, name + '.wav'));
  const events = truth[name];
  let res = [];
  let idx = 0, checks = null, startT = 0, lastUpd = 0;
  stream(x, sr, (det, t) => {
    if (idx < events.length && t >= events[idx][0] - 0.25 && !checks) {
      checks = COMMON.map(sym => ({ sym, c: new R.ChordCheck(det, sym, 0, SENS), okAt: null, hint: null }));
      startT = events[idx][0];
    }
    if (checks && t - lastUpd >= 0.045) {
      lastUpd = t;
      const a = det.analyze();
      for (const k of checks) {
        if (k.okAt !== null) continue;
        const st = k.c.update(a);
        if (st === 'ok') k.okAt = t - startT;
        if (k.c.hint) k.hint = k.c.hint.name;
      }
      if (t > startT + 1.6) {
        const ev = events[idx];
        const onsetsNear = det.onsets.filter(o => Math.abs(o.frame / sr - ev[0]) < 0.08);
        res.push({ t: ev[0], label: ev[1], dir: ev[2], onset: onsetsNear.length ? +((onsetsNear[0].frame / sr - ev[0]) * 1000).toFixed(0) : null, accepted: checks.filter(k => k.okAt !== null).map(k => `${k.sym}@${(k.okAt * 1000).toFixed(0)}`) });
        checks = null; idx++;
      }
    }
  });
  let bad = 0;
  for (const r of res) {
    const exp = expectFor(r.label);
    const acc = r.accepted.map(s => s.split('@')[0]);
    const miss = exp.must.filter(s => !acc.includes(s));
    const fa = acc.filter(s => !exp.allow.includes(s) && !exp.must.includes(s));
    const okay = !miss.length && !fa.length;
    if (!okay) bad++;
    console.log(`${okay ? '  ok ' : ' FAIL'} ${r.label.padEnd(11)} ${String(r.dir).padEnd(4)} onset ${r.onset === null ? '—' : r.onset + 'ms'}  akzeptiert: ${r.accepted.join(' ')}${miss.length ? '  FEHLT: ' + miss.join(',') : ''}${fa.length ? '  FALSCH: ' + fa.join(',') : ''}`);
  }
  console.log(`${name}: ${res.length - bad}/${res.length} korrekt\n`);
  return bad;
}

// Welche Ziele dürfen/müssen akzeptiert werden?
// Em und Em7 unterscheiden sich nur im D, das die Obertöne des Em-Akkords ohnehin mitbringen: Wer Em7 üben soll und
// Em greift, bekommt das durchgehen (Einsteiger-freundlich). Umgekehrt (Em7 gespielt, Em gefragt) zählt es nicht.
const SAME = { 'G/B': ['G'], 'G': ['G/B'], 'Em': ['Em7'], 'Em7': ['G'], 'Cadd9': ['C'], 'Asus2': [], 'Dsus4': [] };
function expectClean(label) {
  return { must: [label], allow: SAME[label] || [] };
}
function expectHard(label) {
  const map = {
    OPEN: { must: [], allow: [] },
    NOTE_G2: { must: [], allow: [] },
    NOTE_C3: { must: [], allow: [] },
    NOTE_D3: { must: [], allow: [] },
    G_treble: { must: ['G'], allow: ['G/B'] },
    C_treble: { must: ['C'], allow: [] },
    D_treble: { must: ['D'], allow: [] },
    G_muted5: { must: ['G'], allow: ['G/B'] },
    C_mutedB: { must: ['C'], allow: [] },
    Em_detuned: { must: ['Em'], allow: ['Em7'] },
    G_detuned: { must: ['G'], allow: ['G/B'] },
    D_detuned: { must: ['D'], allow: [] },
    Am_detuned: { must: ['Am'], allow: [] },
    E_bass3: { must: [], allow: ['E', 'Em'] }
  };
  return map[label];
}

function evalNotes() {
  const { sr, x } = readWav(path.join(dir, 'notes.wav'));
  const ev = truth.notes;
  let idx = 0, chk = null, st0 = 0, lastUpd = 0, res = [], errs = [];
  stream(x, sr, (det, t) => {
    if (idx < ev.length && !chk && t >= ev[idx][0] - 0.2) { chk = new R.NoteCheck(det, ev[idx][1]); st0 = ev[idx][0]; chk.okAt = null; }
    if (chk && t - lastUpd >= 0.04) {
      lastUpd = t;
      if (chk.okAt === null && chk.update() === 'ok') chk.okAt = t - st0;
      if (t > st0 + 0.45 && t < st0 + 0.5) {
        const p = det.detectPitch(undefined, 60, 1200);
        if (p) {
          const exp = ev[idx][1] + (ev[idx][2] || 0) / 100;
          errs.push({ m: ev[idx][1], cents: ((D.freqToMidi(p.freq) - exp) * 100).toFixed(1), clar: p.clarity.toFixed(2) });
        }
      }
      if (t > st0 + 1.3) {
        res.push({ m: ev[idx][1], det: ev[idx][2] || 0, okAt: chk.okAt, heard: chk.heard });
        chk = null; idx++;
      }
    }
  });
  let bad = 0;
  for (const r of res) {
    const shouldOk = Math.abs(r.det) <= 50;
    const ok = (r.okAt !== null) === shouldOk;
    if (!ok) bad++;
    console.log(`${ok ? '  ok ' : ' FAIL'} Ton ${r.m} (${r.det} ct) → ${r.okAt === null ? 'nicht erkannt' : 'erkannt nach ' + (r.okAt * 1000).toFixed(0) + ' ms'} gehört ${r.heard ? r.heard.toFixed(2) : '—'}`);
  }
  console.log('Stimmgerät-Abweichung (ct):', errs.map(e => `${e.m}:${e.cents}`).join('  '));
  console.log(`notes: ${res.length - bad}/${res.length} korrekt\n`);
  return bad;
}

function evalRhythm(file = 'rhythm_drums') {
  const { sr, x } = readWav(path.join(dir, file + '.wav'));
  const info = truth.rhythm_drums;
  const strums = info.strums.map(s => s[0]);
  const rows = [];
  let realHits = 0, fakeReal = 0;
  const seen = new Set();
  const det = stream(x, sr, (d) => {
    for (const o of d.onsets) {
      if (seen.has(o.frame)) continue;
      const real = R.strumIsReal(d, o, 9);
      if (real === null) continue;
      seen.add(o.frame);
      const t = o.frame / sr;
      const near = strums.find(s => Math.abs(s - t) < 0.06);
      rows.push(`${t.toFixed(3)}s ${near !== undefined ? 'GITARRE' : 'drums  '} real=${real} tonal=${o.tonal.toFixed(2)} ratio=${o.ratio.toFixed(2)} peaks=${o.peaks}`);
      if (near !== undefined && real) realHits++;
      if (near === undefined && real) fakeReal++;
    }
  });
  let missed = 0;
  for (const s of strums) if (!det.onsets.some(o => Math.abs(o.frame / sr - s) < 0.06)) missed++;
  console.log(rows.join('\n'));
  console.log(`rhythm: ${realHits}/${strums.length} Anschläge erkannt, ${missed} verpasst, ${fakeReal} Drum-Schläge fälschlich als Anschlag\n`);
  return (strums.length - realHits) + fakeReal;
}

function evalDrumsOnly() {
  const { sr, x } = readWav(path.join(dir, 'only_drums.wav'));
  let checks = null, lastUpd = 0, acc = new Set();
  stream(x, sr, (det, t) => {
    if (!checks) checks = COMMON.map(sym => new R.ChordCheck(det, sym, 0, SENS));
    if (t - lastUpd > 0.045) {
      lastUpd = t;
      const a = det.analyze();
      checks.forEach((c, i) => { if (c.update(a) === 'ok') { acc.add(COMMON[i]); c.rearm(); } });
    }
  });
  console.log(`only_drums: Fehlalarme: ${acc.size ? [...acc].join(',') : 'keine'}\n`);
  return acc.size;
}

let fails = 0;
console.log(`Empfindlichkeit ${SENS}\n`);
fails += evalChordFile('chords_clean', expectClean);
fails += evalChordFile('chords_hard', expectHard);
fails += evalNotes();
fails += evalRhythm();
fails += evalDrumsOnly();
console.log(fails ? `${fails} Probleme` : 'Alles grün');

// Chrome-Mitschnitt: G alle 1,6 s (Phase unbekannt) → Anschläge zählen
{
  const f = path.join(__dirname, 'audio', 'captured_g.wav');
  if (fs.existsSync(f)) {
    const { sr, x } = readWav(f);
    const det = stream(x, sr, () => {});
    const ts = det.onsets.map(o => (o.frame / sr).toFixed(2));
    const real = det.onsets.filter(o => R.strumIsReal(det, o, 8)).length;
    console.log(`captured_g: ${det.onsets.length} Onsets (${real} gültig), erwartet ~${Math.round(x.length / sr / 1.6)}: ${ts.join(' ')}`);
  }
}
