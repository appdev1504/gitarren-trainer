/* Gitarren-Trainer · Erkennungslogik (Akkord, Ton, Anschlag) auf Basis von GTDSP + GTTheory */
(function (root) {
  'use strict';
  const D = root.GTDSP || require('./dsp.js');
  const T = root.GTTheory || require('./theory.js');

  let CANDS = null;
  function candidates() {
    if (CANDS) return CANDS;
    const list = [];
    const add = (name, kind, midi, key) => list.push({
      name, kind, midi, key: key || T.chordKey(midi.map(m => ((m % 12) + 12) % 12)), c: D.template(midi)
    });
    for (const [n, sh] of Object.entries(T.SHAPES)) add(n, 'chord', T.shapeMidi(sh));
    for (let r = 0; r < 12; r++) {
      for (const q of ['', 'm', '7', 'm7', 'sus4', 'sus2', 'maj7', 'dim']) {
        const sym = T.SHARPS[r] + q;
        add(sym, 'chord', T.genericVoicing(T.parseChord(sym)));
      }
    }
    for (let m = 40; m < 66; m++) add('Einzelton ' + T.SHARPS[m % 12], 'note', [m]);
    for (let r = 0; r < 12; r++) { const b = 40 + ((r - 4 + 12) % 12); add(T.SHARPS[r] + '5', 'power', [b, b + 7, b + 12]); }
    add('Leersaiten', 'open', [40, 45, 50, 55, 59, 64]);
    // Diffuses Spektrum (Rauschen, Drums, Stimmen): gleichverteilte Chroma
    list.push({ name: 'Geräusch', kind: 'noise', midi: [], key: 'noise', c: D.normalize(new Float64Array(12).fill(1)) });
    CANDS = list;
    return list;
  }

  const tplCache = new Map();
  function target(sym, capo = 0) {
    const k = sym + '@' + capo;
    if (tplCache.has(k)) return tplCache.get(k);
    const midi = T.chordMidi(sym, capo);
    if (!midi) return null;
    const t = { sym, capo, midi, key: T.chordPcsKey(sym, capo), c: D.template(midi), partials: D.partialFreqs(midi) };
    tplCache.set(k, t);
    return t;
  }

  // Schwellwerte, abhängig von der Empfindlichkeit (0.5 streng … 1.5 locker)
  function thresholds(sens = 1) {
    return { abs: 0.84 - 0.08 * (sens - 1), margin: 0.015 + 0.02 * (sens - 1) };
  }

  function judge(chroma, tgt, sens) {
    const th = thresholds(sens);
    const m = D.match(chroma, tgt, candidates());
    m.ok = m.sT >= th.abs && m.sT >= m.sC - th.margin && m.sT >= m.sO + 0.005;
    return m;
  }

  /* Wartet auf einen bestimmten Akkord. update() regelmäßig aufrufen (alle ~40–60 ms). */
  class ChordCheck {
    constructor(det, sym, capo = 0, sens = 1, grace = 0) {
      this.det = det;
      this.tgt = target(sym, capo);
      this.sens = sens;
      this.armed = det.total + Math.round(grace * det.sr); // Nachklingen des vorigen Anschlags ignorieren
      this.onset = null;
      this.okRun = 0;
      this.badRun = 0;
      this.live = 0;
      this.hint = null;
      this.done = false;
    }
    rearm(grace = 0.25) { this.armed = this.det.total + Math.round(grace * this.det.sr); this.onset = null; this.okRun = 0; this.badRun = 0; this.hint = null; this.done = false; }
    update(a) {
      const det = this.det, sr = det.sr;
      if (this.done) return 'ok';
      const lr = latestReal(det, this.armed, 8);
      if (lr.onset && (!this.onset || lr.onset.frame !== this.onset.frame)) { this.onset = lr.onset; this.okRun = 0; this.badRun = 0; }
      a = a || det.analyze();
      if (a.db < -62) { this.live *= 0.8; return this.onset ? 'listen' : 'idle'; }
      const m = judge(a.chroma, this.tgt, this.sens);
      this.live = this.live * 0.5 + 0.5 * Math.max(0, m.sT);
      if (!this.onset) return 'idle';
      const age = (det.total - this.onset.frame) / sr;
      if (age < 0.12) return 'listen';
      if (age > 2.5) return 'listen';
      if (m.ok) {
        this.okRun++;
        this.badRun = 0;
        if (this.okRun >= 2 || (m.sT > 0.93 && m.sT > m.sTop + 0.03)) { this.done = true; return 'ok'; }
      } else {
        this.okRun = 0;
        this.badRun++;
        // Hinweis erst, wenn der Anschlag eine Weile klingt (sonst blitzt er beim Umgreifen kurz auf)
        if (this.badRun >= 6 && age > 0.6 && m.top && m.sTop > m.sT + 0.02) this.hint = m.top;
        if (this.badRun >= 6 && age > 0.6) return 'wrong';
      }
      return 'listen';
    }
  }

  /* Wartet auf einen Einzelton (MIDI-Nummer, klingend) */
  class NoteCheck {
    constructor(det, midi, grace = 0) {
      this.det = det;
      this.midi = midi;
      this.armed = det.total + Math.round(grace * det.sr);
      this.onset = null;
      this.okRun = 0;
      this.heard = null;
      this.done = false;
      this.badRun = 0;
    }
    update() {
      const det = this.det, sr = det.sr;
      if (this.done) return 'ok';
      const lr = latestReal(det, this.armed, 3);
      if (lr.onset && (!this.onset || lr.onset.frame !== this.onset.frame)) { this.onset = lr.onset; this.okRun = 0; this.badRun = 0; }
      if (!this.onset) return lr.pending ? 'listen' : 'idle';
      const age = (det.total - this.onset.frame) / sr;
      const need = (det.pitchN / sr) + 0.05;
      if (age < need) return 'listen';
      if (age > 2.5) return 'listen';
      const p = det.detectPitch(undefined, 60, 1200);
      if (!p || p.clarity < 0.8 || 20 * Math.log10(p.rms + 1e-9) < -60) return 'listen';
      const mm = D.freqToMidi(p.freq);
      this.heard = mm;
      const diff = mm - this.midi;
      if (Math.abs(diff) < 0.6) {
        this.okRun++;
        if (this.okRun >= 2) { this.done = true; return 'ok'; }
      } else {
        this.okRun = 0;
        this.badRun++;
        if (this.badRun >= 3) return 'wrong';
      }
      return 'listen';
    }
  }

  // Prüft, ob ein Anschlag wirklich Saiten zum Klingen brachte (gegen Drums/Klicks aus dem Lautsprecher).
  // null = noch zu früh, sonst true/false. minPeaks: 8 für Akkorde, 3 für Einzeltöne.
  function strumIsReal(det, onset, minPeaks = 8) {
    if (!onset.info) {
      if (!det.strumReady(onset.frame)) return null;
      onset.info = det.strumInfo(onset.frame);
      onset.tonal = onset.info.tonal; onset.ratio = onset.info.ratio; onset.peaks = onset.info.peaks;
    }
    return onset.info.peaks >= minPeaks && onset.info.ratio > 1.4;
  }

  // Neuester gültiger Anschlag nach `armed` (oder null). pending = es gibt einen noch ungeprüften.
  function latestReal(det, armed, minPeaks) {
    let best = null, pending = false;
    for (const o of det.onsets) {
      if (o.frame <= armed) continue;
      const r = strumIsReal(det, o, minPeaks);
      if (r === null) pending = true;
      else if (r) best = o;
    }
    return { onset: best, pending };
  }

  const api = { candidates, target, thresholds, judge, ChordCheck, NoteCheck, strumIsReal, latestReal };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GTRecog = api;
})(typeof self !== 'undefined' ? self : this);
