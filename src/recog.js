/* GuitarPal · Erkennungslogik (Akkord, Ton, Anschlag) auf Basis von GTDSP + GTTheory */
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
    // Mini-Griffe und Leersaiten sind nur Lagen bekannter Akkorde (Hinweise sollen echte Namen tragen)
    for (const [n, sh] of Object.entries(T.SHAPES)) if (!T.isMini(n) && n !== 'Leersaiten') add(n, 'chord', T.shapeMidi(sh));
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
    // Mini-Griff: der volle Griff zählt auch. Akkorde mit denselben Tönen wie der Mini-Griff
    // (z. B. Dsus2 beim Mini-D) sind keine Konkurrenz.
    if (T.isMini(sym)) {
      const fm = T.chordMidi(T.fullOf(sym), capo);
      if (fm) t.c2 = D.template(fm);
      t.skip = new Set([t.key, T.chordKey(midi.map(m => ((m % 12) + 12) % 12))]);
    }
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

  /* Griff-Check: eine Saite des Griffs einzeln zupfen. update() → 'idle' | 'listen' | 'ok' | 'bad'.
     Bei 'bad' sagt why, was los ist: 'open' klingt leer (Finger drückt nicht), 'fret' falscher Bund,
     'pressed' leere Saite wird von einem Finger gedrückt, 'string' andere Saite gezupft,
     'dead' kein klarer Ton (gedämpft oder schnarrt), 'other' sonst etwas (verstimmt?).
     others: klingende Töne der übrigen Saiten (MIDI), um „andere Saite“ zu erkennen. */
  class StringCheck {
    constructor(det, string, fret, capo = 0, others = [], grace = 0) {
      this.det = det;
      this.s = string; this.f = fret; this.capo = capo;
      this.open = T.STRING_MIDI[string] + capo;
      this.midi = this.open + fret;
      this.others = others;
      this.armed = det.total + Math.round(grace * det.sr);
      this.onset = null; this.okRun = 0; this.badRun = 0; this.heard = null; this.why = null; this.done = false; this.told = false; this.pre = null;
    }
    rearm(grace = 0.15) { this.armed = this.det.total + Math.round(grace * this.det.sr); this.onset = null; this.okRun = 0; this.badRun = 0; this.why = null; this.told = false; this.done = false; this.heard = null; }
    verdict(mm) {
      const d = mm - this.midi;
      if (this.f > 0 && Math.abs(mm - this.open) < 0.6) return 'open';
      if (this.f === 0 && d > 0.4 && d < 5.6) return 'pressed';
      if (Math.abs(d) < 2.6) return 'fret';
      if (this.others.some(o => Math.abs(o - mm) < 0.6)) return 'string';
      return 'other';
    }
    update() {
      const det = this.det, sr = det.sr;
      if (this.done) return 'ok';
      let on = null;
      for (const o of det.onsets) if (o.frame > this.armed) on = o;
      if (on && (!this.onset || on.frame !== this.onset.frame)) {
        this.onset = on; this.okRun = 0; this.badRun = 0; this.why = null; this.told = false; this.heard = null;
        // Was klang schon vor dem Zupfen? (Eine gedämpfte Saite bringt keinen neuen Ton, die vorige klingt weiter.)
        const p0 = det.detectPitch(on.frame, 60, 1200);
        this.pre = p0 && p0.clarity >= 0.8 ? D.freqToMidi(p0.freq) : null;
      }
      if (!this.onset) return 'idle';
      if (this.told) return 'listen';
      const age = (det.total - this.onset.frame) / sr;
      if (age < det.pitchN / sr + 0.05) return 'listen';
      const p = det.detectPitch(undefined, 60, 1200);
      const clear = p && p.clarity >= 0.8 && 20 * Math.log10(p.rms + 1e-9) > -60;
      if (clear) {
        const mm = D.freqToMidi(p.freq);
        if (Math.abs(mm - this.midi) < 0.6) {
          this.heard = mm;
          if (++this.okRun >= 2) { this.done = true; return 'ok'; }
          return 'listen';
        }
        this.okRun = 0;
        // derselbe Ton wie vor dem Zupfen: das ist die vorige Saite, die nachklingt
        if (this.pre !== null && Math.abs(mm - this.pre) < 0.6) {
          if (age > 0.75) { this.why = 'dead'; this.told = true; return 'bad'; }
          return 'listen';
        }
        this.heard = mm;
        if (++this.badRun >= 3) { this.why = this.verdict(mm); this.told = true; return 'bad'; }
        return 'listen';
      }
      if (age > 0.75) { this.why = 'dead'; this.told = true; return 'bad'; }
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

  // Aufschlag an der erwarteten Stelle (Mikro-Sample `frame`) gehört? Aufschläge treffen nur die dünnen Saiten,
  // während der Akkord noch klingt; der Onset-Detektor überhört sie oft. null = noch nicht genug Audio,
  // sonst { frame, ratio } oder false. before/after: Suchfenster in Sekunden um die erwartete Stelle.
  function upHeard(det, frame, before = 0.08, after = 0.1) {
    const sr = det.sr, from = Math.round(frame - before * sr), to = Math.round(frame + after * sr);
    if (!det.strumReady(to)) return null;
    if (det.total - from > det.size - 8192) return false; // schon aus dem Ringpuffer gefallen
    const b = det.upScan(from, to);
    return b && b.ratioLo >= 1.3 && b.db > Math.max(-60, det.floor + 12) ? { frame: b.frame, ratio: b.ratioLo } : false;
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

  const api = { candidates, target, thresholds, judge, ChordCheck, NoteCheck, StringCheck, strumIsReal, upHeard, latestReal };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GTRecog = api;
})(typeof self !== 'undefined' ? self : this);
