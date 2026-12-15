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

  // Schwellwerte, abhängig von der Empfindlichkeit (0.5 streng … 1.5 locker).
  // abs: Mindest-Ähnlichkeit mit dem Griffbild, margin: wie viel besser ein widersprechender Akkord passen darf,
  // ct: wie laut ein Farbton (Terz, Septime, sus-Ton) mindestens sein muss, relativ zum lautesten Akkordton.
  function thresholds(sens = 1) {
    return { abs: 0.84 - 0.08 * (sens - 1), margin: 0.015 + 0.02 * (sens - 1), ct: 0.10 - 0.04 * (sens - 1) };
  }

  const pcsOf = midi => new Set(midi.map(m => ((m % 12) + 12) % 12));
  // Was gehört zum Zielakkord, was widerspricht ihm? (einmal pro Ziel berechnet)
  function info(tgt) {
    if (tgt.info) return tgt.info;
    const pc = T.parseChord(T.isMini(tgt.sym) ? T.fullOf(tgt.sym) : tgt.sym);
    const P = pcsOf(tgt.midi);
    if (tgt.c2) { const fm = T.chordMidi(T.fullOf(tgt.sym), tgt.capo); if (fm) for (const p of pcsOf(fm)) P.add(p); }
    const root = pc ? (pc.root + tgt.capo) % 12 : null, fifth = root === null ? null : (root + 7) % 12;
    // Farbtöne: alles außer Grundton und Quinte. Sie machen den Unterschied zwischen Dur, Moll, sus und Septakkord.
    const color = pc ? pc.iv.filter(i => i !== 0 && i !== 7).map(i => (root + i) % 12).filter(p => P.has(p)) : [];
    // Typische Verwechslungen: große ↔ kleine Terz, kleine ↔ große Septime, sus-Ton ↔ Terz
    const PART = { 3: [4], 4: [3], 10: [11], 11: [10], 2: [3, 4], 5: [3, 4] };
    const pairs = [];
    if (pc) for (const i of pc.iv) for (const j of (PART[i] || [])) { const a = (root + i) % 12, b = (root + j) % 12; if (P.has(a) && !P.has(b)) pairs.push([a, b]); }
    // Konkurrenten und wie viel besser sie passen dürfen, bevor der Griff als falsch gilt (Zuschlag zum Abstand).
    // Gemessen an 2000 echten Aufnahmen und an erzeugten Fehlgriffen (Einzelton statt Akkord, C statt Cadd9 …):
    //  · Akkord mit einem fremden Ton: kein Zuschlag
    //  · gleicher Grundton und Quinte, nur ein Farbton anders (sus2, sus4, 6, 7, maj7, add9): +0,02. Echte Akkorde
    //    klingen durch ihre Obertöne nach solchen Tönen (die Quinte bringt z. B. die None mit).
    //  · Teilmenge des Ziels (Powerchord, Grundton allein, Akkord ohne Septime): +0,045. Das ist ein unvollständiger
    //    Griff, kein falscher; erst wenn er klar besser passt (z. B. nur eine Saite klingt), zählt er nicht.
    //  · sonstiges mit fremdem Ton (Einzelton, Leersaiten, Geräusch): darf nicht einmal gleichziehen.
    const comps = [];
    for (const c of candidates()) {
      const cp = pcsOf(c.midi), extra = [...cp].filter(p => !P.has(p));
      let add;
      if (c.kind !== 'noise' && !extra.length) add = 0.045;
      else if (c.kind !== 'chord') add = -0.02;
      else {
        // Nicht dazu gehört die andere Terz: Dur statt Moll (und umgekehrt) ist ein echter Fehlgriff.
        const xi = extra.length === 1 && root !== null ? (extra[0] - root + 12) % 12 : -1;
        add = cp.has(root) && cp.has(fifth) && [2, 5, 9, 10, 11].includes(xi) &&
          [...P].every(p => p === root || p === fifth || cp.has(p) || color.includes(p)) ? 0.02 : 0;
      }
      comps.push({ c, add });
    }
    return (tgt.info = { P, color, pairs, comps });
  }

  // Passt die Chroma zum Zielakkord? Gemessen an 2000 echten Aufnahmen (vier Gitarren, zwei Räume).
  function judge(chroma, tgt, sens) {
    const th = thresholds(sens), I = info(tgt);
    const sT = tgt.c2 ? Math.max(D.dot(chroma, tgt.c), D.dot(chroma, tgt.c2)) : D.dot(chroma, tgt.c);
    let eff = -9, sC = -1, best = null, sO = -1, bestO = null;
    for (const { c, add } of I.comps) {
      if (c.key === tgt.key || (tgt.skip && tgt.skip.has(c.key))) continue;
      const s = D.dot(chroma, c.c), e = s - add;
      if (e > eff) eff = e;
      // für Hinweise: bester echter Gegenkandidat (Akkord bzw. sonstiges), Teilmengen sind kein „klingt nach“
      if (add === 0.045) continue;
      if (c.kind === 'chord') { if (s > sC) { sC = s; best = c; } } else if (s > sO) { sO = s; bestO = c; }
    }
    let mx = 0;
    for (const p of I.P) if (chroma[p] > mx) mx = chroma[p];
    const missing = I.color.find(p => chroma[p] < th.ct * mx);
    // Terz vertauscht nur, wenn die andere Terz wirklich hörbar ist (sonst ist es einfach „fehlt“)
    const swapped = I.pairs.find(([a, b]) => chroma[a] < chroma[b] && chroma[b] >= th.ct * mx);
    const top = sO > sC ? bestO : best;
    const m = { sT, sC, best, sO, bestO, top, sTop: Math.max(sC, sO), missing: missing === undefined ? null : missing, swapped: swapped || null };
    m.colorOk = m.missing === null && !swapped;
    m.ok = sT >= th.abs && m.colorOk && sT >= eff - th.margin;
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
    rearm(grace = 0.25) { this.armed = this.det.total + Math.round(grace * this.det.sr); this.onset = null; this.okRun = 0; this.badRun = 0; this.hint = null; this.missing = null; this.swapped = null; this.done = false; }
    update(a) {
      const det = this.det, sr = det.sr;
      if (this.done) return 'ok';
      const lr = latestReal(det, this.armed, 8, true);
      if (lr.onset && (!this.onset || lr.onset.frame !== this.onset.frame)) { this.onset = lr.onset; this.okRun = 0; this.badRun = 0; }
      a = a || det.analyze();
      if (a.db < -62) { this.live *= 0.8; return this.onset ? 'listen' : 'idle'; }
      const m = judge(a.chroma, this.tgt, this.sens);
      this.live = this.live * 0.5 + 0.5 * Math.max(0, m.sT);
      if (!this.onset) return 'idle';
      const age = (det.total - this.onset.frame) / sr;
      // Erst urteilen, wenn das Analysefenster ganz hinter dem Anschlag liegt: Im Anschlag selbst klingen hohe Obertöne
      // (z. B. die große Terz als 5. Oberton des Grundtons) stärker als die gegriffenen Töne, und vorher klingt der alte Akkord.
      if (age < det.chromaN / sr + 0.03) return 'listen';
      if (age > 2.5) return 'listen';
      if (m.ok) {
        this.okRun++;
        this.badRun = 0;
        // Spät im Ausklang sind die hohen Saiten schon leise, dann klingt z. B. G7 wie G: dort mehr Bestätigung
        // verlangen und nach einer Sekunde nichts mehr annehmen (bei echten Akkorden kommt 99 % der Treffer vorher).
        if (age <= 1 && (age > 0.8 ? this.okRun >= 3 : (this.okRun >= 2 || (m.sT > 0.93 && m.sT > m.sTop + 0.03)))) { this.done = true; return 'ok'; }
      } else {
        this.okRun = 0;
        this.badRun++;
        // Hinweis erst, wenn der Anschlag eine Weile klingt (sonst blitzt er beim Umgreifen kurz auf)
        if (this.badRun >= 6 && age > 0.6) {
          if (m.top && m.sTop > m.sT + 0.02) this.hint = m.top;
          // Griff stimmt fast, nur ein Farbton fehlt (Finger drückt nicht) oder klingt verkehrt (Moll statt Dur …)
          // Ton-Hinweis nur, wenn der Griff fast passt und nicht klar ein anderer Akkord klingt (dann sagt der Hinweis, welcher)
          const near = m.sT >= thresholds(this.sens).abs - 0.04 && !(m.best && m.sC > m.sT + 0.06);
          this.missing = near ? (m.swapped ? m.swapped[0] : m.missing) : null;
          this.swapped = m.swapped;
          return 'wrong';
        }
      }
      return 'listen';
    }
  }

  // Die Tonhöhenerkennung greift bei hohen Nylon-Tönen manchmal die Oktave (der 2. Teilton ist dort lauter als der
  // Grundton). Ist der erwartete Ton eine Oktave darunter wirklich da (ungerade Teiltöne), zählt er als erwarteter Ton.
  function octaveFix(det, mm, expect, end) {
    const d = mm - expect;
    // Schwellen aus echten Nylon-Aufnahmen: Fehlt der Grundton, liegt der Wert zu 99 % unter 0,2, ist er da, zu 95 %
    // über 0,6. Manche hohen Töne (2. Teilton sehr laut) liegen dazwischen.
    if (Math.abs(d - 12) < 0.6) {
      const f = D.midiToFreq(expect), odd = det.oddEvidence(f, end);
      if (odd >= 0.35) return mm - 12;
      // knapper Fall: zusätzlich muss das Signal mit der Periode des erwarteten Tons klarer periodisch sein
      // (ein echter Ton eine Oktave höher ist bei beiden Perioden gleich periodisch)
      if (odd >= 0.15 && det.nsdfAt(f) > det.nsdfAt(D.midiToFreq(mm)) + 0.1) return mm - 12;
    }
    if (Math.abs(d + 12) < 0.6 && det.oddEvidence(D.midiToFreq(expect - 12), end) < 0.1) return mm + 12;
    return mm;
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
      const mm = octaveFix(det, D.freqToMidi(p.freq), this.midi);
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
        const mm = octaveFix(det, D.freqToMidi(p.freq), this.midi);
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
  // tonalOk: Anschläge mit nur 6 bis minPeaks−1 Saiten-Teiltönen zählen auch, wenn fast alle neue Energie tonal ist.
  // An echten Aufnahmen hat jeder siebte Anschlag so wenige Teiltöne (Hälfte tonal ≥ 0,85); Klicks und Schlagzeug
  // mit so vielen Spitzen liegen höchstens bei 0,41.
  function strumIsReal(det, onset, minPeaks = 8, tonalOk = false) {
    if (!onset.info) {
      if (!det.strumReady(onset.frame)) return null;
      onset.info = det.strumInfo(onset.frame);
      onset.tonal = onset.info.tonal; onset.ratio = onset.info.ratio; onset.peaks = onset.info.peaks;
    }
    const i = onset.info;
    if (i.ratio <= 1.4) return false;
    return i.peaks >= minPeaks || (tonalOk && i.peaks >= 6 && i.tonal >= 0.5);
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
  function latestReal(det, armed, minPeaks, tonalOk = false) {
    let best = null, pending = false;
    for (const o of det.onsets) {
      if (o.frame <= armed) continue;
      const r = strumIsReal(det, o, minPeaks, tonalOk);
      if (r === null) pending = true;
      else if (r) best = o;
    }
    return { onset: best, pending };
  }

  const api = { candidates, target, thresholds, judge, ChordCheck, NoteCheck, StringCheck, strumIsReal, upHeard, latestReal, octaveFix };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GTRecog = api;
})(typeof self !== 'undefined' ? self : this);
