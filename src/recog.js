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
    if (PERS && !tgt.capo) personal(chroma, tgt, m, th);
    return m;
  }

  /* ---------- Eingemessene Griffe ----------
     Beim Einmessen schlägt man jeden Griff auf der eigenen Gitarre an. Dieser Klang (Saiten, Raum, Mikro) zählt dann
     zusätzlich zum Lehrbuch-Klang: Liegt ein Anschlag nah am eigenen Griff und klar näher als an jedem anderen
     eingemessenen, gilt er auch dann, wenn er vom Lehrbuch-Klang abweicht. Liegt er klar näher an einem anderen
     eingemessenen Griff (C statt Am), gilt er nicht. PERS: { Griff: { key, c (Chroma, normiert) } }, nur ohne Kapo. */
  let PERS = null;
  // Gemessen an 1760 echten Aufnahmen (je Gitarre und Raum drei Anschläge pro Griff eingemessen): erkannt 94,4 → 95,5 %,
  // Analysefenster im Spiel-Modus 86,1 → 90,1 %, Fehlalarme unverändert 0,2 %
  const PERS_ABS = 0.9, PERS_MARGIN = 0.03, PERS_VETO = 0.04;
  function setPersonal(map) { PERS = map && Object.keys(map).length ? map : null; }
  function personal(chroma, tgt, m, th) {
    const own = PERS[tgt.sym] || (T.isMini(tgt.sym) ? PERS[T.fullOf(tgt.sym)] : null);
    if (!own) return;
    let sPo = -1;
    for (const k in PERS) {
      const e = PERS[k];
      if (e.key === tgt.key || (tgt.skip && tgt.skip.has(e.key))) continue;
      const v = D.dot(chroma, e.c);
      if (v > sPo) sPo = v;
    }
    const sP = D.dot(chroma, own.c);
    m.sP = sP; m.sPo = sPo;
    if (m.ok && sPo > sP + PERS_VETO) m.ok = false;
    else if (!m.ok && m.colorOk && sP >= PERS_ABS && sP >= sPo + PERS_MARGIN && m.sT >= th.abs - 0.12) m.ok = true;
  }
  // Chroma eines eingemessenen Anschlags: Mittel der Analysefenster 0,2 … 0,8 s nach dem Anschlag
  class Collect {
    constructor(det) { this.det = det; this.sum = new Float64Array(12); this.n = 0; }
    add(a, onsetFrame) {
      const age = (this.det.total - onsetFrame) / this.det.sr;
      if (age < this.det.chromaN / this.det.sr + 0.03 || age > 0.8 || a.db < -60) return false;
      for (let i = 0; i < 12; i++) this.sum[i] += a.chroma[i];
      this.n++;
      return true;
    }
    result() { return this.n ? D.normalize(Float64Array.from(this.sum)) : null; }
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

  // Einzelner Basston in einem noch klingenden Griff (Boom-Chick): Die Summe aller Saiten wird dabei kaum lauter,
  // deshalb nur die Teiltöne der erwarteten Basssaiten vergleichen (midis). Liegen die alle auf klingenden Saiten (tiefe
  // E bei E-Dur), bleibt der Grundton: Er wird erst 80 ms nach dem Anschlag gemessen, wenn die Bassdrum aus dem
  // Lautsprecher schon tiefer liegt. null = noch nicht genug Audio.
  function bassReal(det, onset, midis) {
    if (!det.strumReady(onset.frame)) return null;
    const n = 4096, sr = det.sr;
    const post = det.specS4.run(det.copy(det.bufS4, onset.frame + 960 + n)).slice(), pre = det.specS4.run(det.copy(det.bufS4, onset.frame - 64));
    const top = (a, k) => Math.max(a[k - 1], a[k], a[k + 1]), nb = [];
    for (const m of midis) {
      let ok = 0, up = 0, dn = 0;
      for (let h = 2; h <= 6; h++) {
        const k = Math.round(D.midiToFreq(m) * h * n / sr), a = top(post, k);
        nb.length = 0;
        for (let j = -12; j <= 12; j++) if (Math.abs(j) > 2 && k + j > 2) nb.push(post[k + j]);
        nb.sort((x, y) => x - y);
        if (a < 4 * nb[nb.length >> 1]) continue;   // kein klarer Ton: Rauschen vom Besen
        ok++; up += a * a; const b = top(pre, k); dn += b * b;
      }
      if (ok >= 3 && up > 2 * dn) return true;
    }
    const N = det.chromaN, late = onset.frame + Math.round(0.08 * sr) + N;
    if (det.total < late) return null;
    const po = det.spec.run(det.copy(det.bufC, late)).slice(), pr = det.spec.run(det.copy(det.bufC, onset.frame - 64));
    for (const m of midis) {
      const x = D.midiToFreq(m) * N / sr, k = Math.round(x), a = top(po, k), w = Math.max(4, Math.round(x * 0.2));
      // eigener Gipfel (deutlich über den Nachbarn eine kleine Terz tiefer und höher) und klar lauter als vor dem Anschlag
      if (a > 2.5 * Math.max(po[k - w], po[k + w]) && a > 2.2 * top(pr, k)) return true;
    }
    return false;
  }

  /* ---------- Bass oder Schlag? (Country-Anschlag) ----------
     Wo liegt die neue Energie nach dem Anschlag? Zupft der Daumen eine Basssaite, liegt sie fast ganz auf den Obertönen
     dieses einen Tons. Ein Schlag über die dünnen Saiten bringt Töne, die dort nicht liegen.
     v = klingende Töne der sechs Saiten (MIDI; Saiten außerhalb des Griffs leer), own = Saiten des Griffs, r = Basssaite.
     Gemessen an Griffen, zusammengesetzt aus 1629 echten Nylontönen dreier Spieler: einzelner Basston zu 99,8 % erkannt,
     Schlag 99,4 %, Schlag als Bass durchgewinkt 6 %, falsche Saite gemeldet 97 % und fast immer richtig benannt. Zwei dicke
     Saiten gelten als Bass (96 %). Fehlt dem Mikrofon der Tiefbass (Hochpass bei 150 Hz), bleibt es etwa dabei.
     Liefert null, solange nicht genug Klang da ist, sonst { boom, clean, chick, one, other, u }. */
  const STROKE_T = 0.24, THIRD = 0.03, FIRST = 0.07;
  function stroke(det, onset, v, own, r) {
    const sr = det.sr, n = det.chromaN, end = onset.frame + Math.round(STROKE_T * sr * (n > 8192 ? 1.4 : 1));
    if (det.total < end) return null;
    if (det.total - onset.frame > det.size - 2 * n) return { boom: false, chick: false, one: -1, other: -1, lost: true };
    const po = det.spec.run(det.copy(det.bufC, end)).slice(), pr = det.spec.run(det.copy(det.bufC, onset.frame - 64));
    const at = f => Math.round(f * n / sr), k0 = at(75), kb = at(125), k1 = at(1500), f = new Float64Array(k1 + 4);
    let mx = 0, all = 0, hi = 0;
    for (let k = k0; k <= k1; k++) if (po[k] > mx) mx = po[k];
    for (let k = k0; k <= k1; k++) {
      if (po[k] < 0.02 * mx) continue;
      const d = po[k] * po[k] - pr[k] * pr[k];
      if (d > 0) { f[k] = d; all += d; if (k >= kb) hi += d; }
    }
    if (!(hi > 0)) return { boom: false, chick: false, one: -1, other: -1, silent: true };
    const mask = new Uint8Array(k1 + 4), mark = (ms, H) => { mask.fill(0); for (const m of ms) for (let h = 1; h <= H; h++) { const c = D.midiToFreq(m) * h * n / sr, w = Math.max(2.2 * n / 8192 * 44100 / Math.max(44100, sr), c * 0.018); for (let k = Math.floor(c - w); k <= Math.ceil(c + w); k++) if (k >= 0 && k < mask.length) mask[k] = 1; } };
    // Anteil außerhalb der Obertonreihen (ab 125 Hz, darunter liegt die Bassdrum) und Anteil in den ersten zwei Teiltönen
    const out = ms => { mark(ms, 18); let o = 0; for (let k = kb; k <= k1; k++) if (!mask[k]) o += f[k]; return o / hi; };
    const low = (ms, H = 2) => { mark(ms, H); let o = 0; for (let k = k0; k <= k1; k++) if (mask[k]) o += f[k]; return o / all; };
    const u = out([v[r]]), pair = own.includes(r + 1) ? [v[r], v[r + 1]] : null, cand = [0, 1, 2, 3].filter(s => s !== r).map(s => [out([v[s]]), s]).sort((a, b) => a[0] - b[0]);
    // Die Obertöne von E2 enthalten auch alle von E3. Passen beide, entscheidet der tiefe Grundton: Klingt er mit, war es
    // die tiefe Saite, sonst die höhere
    const lim = cand[0][0] <= 0.07 ? 0.07 : cand[0][0] + 0.02, fit = cand.filter(x => x[0] <= lim).sort((a, b) => v[a[1]] - v[b[1]]);
    const single = fit.find(x => low([v[x[1]]], 1) >= 0.05) || fit[fit.length - 1];
    // Passt alles auf eine andere einzelne Saite, war es die. Zwei dicke Saiten zusammen gelten als Bass.
    // Zwei dicke Saiten: Ihre Grundtöne müssen da sein (bei G liegen auch die dünnen Saiten auf den Obertönen). Klingt der
    // Grundton einer dritten Saite mit, der in keiner der beiden Reihen liegt (bei G das D), war es ein Schlag
    const third = () => { mark(pair, 18); const more = own.filter(s => s > r + 1 && !mask[at(D.midiToFreq(v[s]))]); return more.some(s => low([v[s]], 1) > THIRD); };
    const clean = u <= 0.12, wrong = !clean && single[0] <= 0.07, boom = clean || (!wrong && !!pair && out(pair) <= 0.1 && low(pair) >= 0.5 && low(pair, 1) >= FIRST && !third());
    const one = u <= 0.05 ? r : own.map(s => [out([v[s]]), s]).filter(x => x[0] <= 0.05).map(x => x[1])[0];
    // Schlag: Töne außerhalb der Bassreihe, oder die tiefen Teiltöne der Basssaite fehlen (E-Dur: G♯ klingt oft leise)
    return { boom, clean, chick: (u > 0.06 && one === undefined) || low([v[r]]) < 0.1, one: one === undefined ? -1 : one, other: wrong || (!boom && single[0] <= 0.1) ? single[1] : -1, u };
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

  /* ---------- Klang-Check: Welche Saiten des Griffs klingen wirklich? ----------
     Aus dem Halbton-Profil kurz nach dem Anschlag wird für jede gegriffene Saite geschätzt, wie laut ihr Ton ist.
     Höhere Saiten liegen oft auf Obertönen tieferer Saiten (G3 ist der 2. Teilton von G2), deshalb ein gemeinsames
     Modell aller Saiten mit ihren Obertönen, gelöst mit nicht-negativen kleinsten Quadraten (NNLS).
     Teiltöne als Halbton-Abstand und Gewicht (Nylon, wie beim Chroma-Modell) */
  const HM = [0, 12, 19, 24, 28, 31, 34, 36], HW = [1, 0.55, 0.38, 0.26, 0.18, 0.12, 0.085, 0.06];
  // Klingende Töne eines Griffs pro Saite (null = Saite gehört nicht dazu)
  function voicing(sym, capo = 0) {
    const sh = T.shapeFor(sym);
    return sh ? sh.f.map((f, s) => (f < 0 ? null : T.STRING_MIDI[s] + capo + f)) : null;
  }
  // Lawson-Hanson für kleine Probleme: A als Spalten (Array von Float64Array), b Zielvektor. Liefert x ≥ 0.
  function nnls(cols, b) {
    const n = cols.length, m = b.length, x = new Float64Array(n), P = new Array(n).fill(false);
    const resid = () => { const r = Float64Array.from(b); for (let j = 0; j < n; j++) if (x[j]) for (let i = 0; i < m; i++) r[i] -= cols[j][i] * x[j]; return r; };
    const solve = act => {
      // Normalgleichungen auf den aktiven Spalten, Gauß mit Pivot
      const k = act.length, M = act.map(a => act.map(c => { let s = 0; for (let i = 0; i < m; i++) s += cols[a][i] * cols[c][i]; return s; })), v = act.map(a => { let s = 0; for (let i = 0; i < m; i++) s += cols[a][i] * b[i]; return s; });
      for (let i = 0; i < k; i++) M[i][i] += 1e-12;
      for (let c = 0; c < k; c++) {
        let p = c;
        for (let r = c + 1; r < k; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
        [M[c], M[p]] = [M[p], M[c]]; [v[c], v[p]] = [v[p], v[c]];
        for (let r = c + 1; r < k; r++) { const f = M[r][c] / M[c][c]; for (let q = c; q < k; q++) M[r][q] -= f * M[c][q]; v[r] -= f * v[c]; }
      }
      const z = new Array(k).fill(0);
      for (let r = k - 1; r >= 0; r--) { let s = v[r]; for (let q = r + 1; q < k; q++) s -= M[r][q] * z[q]; z[r] = s / M[r][r]; }
      return z;
    };
    for (let it = 0; it < 3 * n + 3; it++) {
      const r = resid();
      let t = -1, best = 1e-12;
      for (let j = 0; j < n; j++) if (!P[j]) { let w = 0; for (let i = 0; i < m; i++) w += cols[j][i] * r[i]; if (w > best) { best = w; t = j; } }
      if (t < 0) break;
      P[t] = true;
      for (let inner = 0; inner < 3 * n + 3; inner++) {
        const act = []; for (let j = 0; j < n; j++) if (P[j]) act.push(j);
        const z = solve(act);
        if (z.every(v => v > 0)) { x.fill(0); act.forEach((j, q) => { x[j] = z[q]; }); break; }
        let alpha = 1;
        act.forEach((j, q) => { if (z[q] <= 0) alpha = Math.min(alpha, x[j] / (x[j] - z[q] + 1e-18)); });
        act.forEach((j, q) => { x[j] += alpha * (z[q] - x[j]); if (x[j] <= 1e-12) { x[j] = 0; P[j] = false; } });
      }
    }
    return x;
  }
  // Lautstärke jeder gegriffenen Saite im Halbton-Profil S. model[s]: eingemessene Teiltongewichte der Saite s
  function stringFit(S, notes, model) {
    const cols = notes.map(nt => {
      const col = new Float64Array(S.length), w = (model && model[nt.s]) || HW;
      HM.forEach((d, h) => { const i = nt.m + d - D.SEMI_LO; if (i >= 0 && i < S.length) col[i] += w[h] || 0; });
      return col;
    });
    return nnls(cols, S);
  }
  // Ergebnis: dead = Saiten (0 = tiefe E … 5 = hohe e), die kaum klingen; a/rel = geschätzte Lautstärke je Saite;
  // unsure = Saiten, zu denen der Check nichts sagt. Eine Saite gilt als stumm, wenn sie unter 10 % des Mittels liegt.
  // Gemessen an echten sauberen Griffen (10 Akkorde, 590 Anschläge): einzeln 9,3 % Fehlalarm, dieselbe Saite zweimal
  // hintereinander 0,5 %. Deshalb meldet KlangWatch eine Saite erst beim zweiten Mal. Erzeugte Griffe mit stummer,
  // prüfbarer Saite: 95,6 % erkannt.
  const KLANG_T1 = 0.30;
  function klang(det, onsetFrame, sym, capo = 0, opt = {}) {
    const sr = det.sr, end = onsetFrame + Math.round(KLANG_T1 * sr);
    if (det.total < end || det.total - end > det.size - det.chromaN) return null;
    const v = voicing(sym, capo);
    if (!v) return null;
    const notes = v.map((m, s) => (m === null ? null : { s, m })).filter(Boolean);
    const S = det.semiProfile(end), a = stringFit(S, notes, opt.model);
    let sum = 0;
    for (const x of a) sum += x;
    let peak = 0;
    for (const x of S) if (x > peak) peak = x;
    const out = { dead: [], unsure: [], a: {}, rel: {}, notes, peak };
    if (sum <= 0) { out.silent = true; return out; }
    notes.forEach((nt, i) => { out.a[nt.s] = a[i]; out.rel[nt.s] = a[i] / sum; });
    const srt = [...a].sort((x, y) => x - y), med = srt[srt.length >> 1];
    notes.forEach((nt, i) => {
      // Liegt der Ton auf einem Oberton einer tieferen Saite (Oktave, Duodezime, Doppeloktave), lässt er sich nicht
      // sicher trennen. Tiefe Grundtöne (unter D3) strahlt eine Gitarre schwach ab, Handy-Mikros nehmen sie leise auf.
      // Zu beiden Saiten sagt der Check nichts.
      const dup = notes.some(o => o.m < nt.m && HM.slice(1, 4).includes(nt.m - o.m));
      if (dup || nt.m < (opt.lowM || 50)) { out.unsure.push(nt.s); return; }
      if (a[i] < (opt.thr || 0.1) * med) out.dead.push(nt.s);
    });
    return out;
  }
  // Folge von Anschlägen desselben Griffs: 'clean' (alle prüfbaren Saiten klingen), 'maybe' (eine Saite klang einmal
  // stumpf, noch kein Urteil), 'dead' (dieselbe Saite zweimal hintereinander stumpf), 'unknown' (nichts zu prüfen)
  class KlangWatch {
    constructor() { this.prev = []; }
    reset() { this.prev = []; }
    push(r) {
      if (!r || r.silent) return { state: 'unknown', strings: [] };
      const checked = r.notes.filter(n => !r.unsure.includes(n.s)).length;
      if (!r.dead.length) { this.prev = []; return { state: checked ? 'clean' : 'unknown', strings: [] }; }
      const rep = r.dead.filter(s => this.prev.includes(s));
      this.prev = r.dead.slice();
      return rep.length ? { state: 'dead', strings: rep } : { state: 'maybe', strings: r.dead.slice() };
    }
  }

  /* ---------- Verstimmte Saiten im Griff erkennen ----------
     Für jede leere Saite des Griffs: Teiltöne, die keine andere Saite hat, genau messen (Fenster 0,34 s) und mit der
     Lage der übrigen Saiten vergleichen. Gegriffene Saiten zählen nur als Vergleich, denn wer sie zur Seite zieht,
     macht den Ton höher. Liefert { cents: {Saite: Abweichung}, ref } oder null, solange nicht genug Klang da ist. */
  const TUNE_N = 16384;
  function stringTune(det, onsetFrame, sym, capo = 0) {
    const n = TUNE_N * (det.sr > 60000 ? 2 : 1), end = onsetFrame + Math.round(0.09 * det.sr) + n;
    if (det.total < end || det.total - end > det.size - n) return null;
    const v = voicing(sym, capo), sh = T.shapeFor(sym);
    if (!v || !sh) return null;
    if (!det.specT) { det.specT = new D.Spectrum(n); det.bufT = new Float32Array(n); }
    const pk = D.peaks(det.specT.run(det.copy(det.bufT, end)), n, det.sr, 70, 2600, 120);
    let mx = 0;
    for (const p of pk) if (p.a > mx) mx = p.a;
    if (!mx) return null;
    const notes = v.map((m, s) => (m === null ? null : { s, f: D.midiToFreq(m) })).filter(Boolean);
    const cent = (a, b) => 1200 * Math.log2(a / b), dev = {}, split = {}, hid = [];
    const KS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    for (const nt of notes) {
      const got = [];
      let alone = false;
      for (let h = 1; h <= 7; h++) {
        const f = nt.f * h;
        if (f > 2500) break;
        // Teilton nur nehmen, wenn keine andere Saite (auch leicht verstimmt) dort einen hat
        if (notes.some(o => o !== nt && KS.some(k => Math.abs(cent(o.f * k, f)) < 130))) continue;
        alone = true;
        let b = null;
        for (const p of pk) if (Math.abs(cent(p.f, f)) < 70 && (!b || p.a > b.a)) b = p;
        if (b && b.a > 0.015 * mx) got.push({ c: cent(b.f, f), w: b.a });
      }
      if (!alone) { hid.push(nt); continue; }
      if (!got.length) continue;
      const w = got.reduce((a, x) => a + x.w, 0), m = got.reduce((a, x) => a + x.w * x.c, 0) / w;
      const sd = Math.sqrt(got.reduce((a, x) => a + x.w * (x.c - m) ** 2, 0) / w);
      if (sd > 14) continue;       // Teiltöne widersprechen sich: Messung verwerfen
      dev[nt.s] = m;
    }
    // Saiten, deren Teiltöne alle auf Obertönen anderer Saiten liegen (Oktave, Duodezime): Stimmt die Saite, fallen die
    // Töne zusammen. Ist sie verstimmt, steht neben jedem Oberton ein zweiter Ton, immer gleich viele Cent daneben.
    // Erklärt eine andere Saite (mit ihrer gemessenen Lage) den Ton, zählt er nicht. Die Saite mit den meisten Belegen zuerst.
    const used = new Set(), at = o => o.f * Math.pow(2, (dev[o.s] || split[o.s] || 0) / 1200);
    for (let left = hid.slice(); left.length;) {
      let top = null;
      for (const nt of left) {
        const c2 = [];
        for (let h = 1; h <= 6; h++) {
          const f = nt.f * h;
          if (f > 2500) break;
          for (const p of pk) {
            const c = cent(p.f, f);
            if (used.has(p) || Math.abs(c) < 14 || Math.abs(c) > 62 || p.a < 0.02 * mx) continue;
            if (notes.some(o => o !== nt && KS.some(k => Math.abs(cent(at(o) * k, p.f)) < 13))) continue;
            c2.push({ h, c, p });
          }
        }
        for (const x of c2) {
          const g = c2.filter(y => Math.abs(y.c - x.c) <= 7), hs = new Set(g.map(y => y.h)).size, w = g.reduce((q, y) => q + y.p.a, 0);
          if (hs >= 2 && (!top || hs > top.hs || (hs === top.hs && w > top.w))) top = { nt, hs, w, g, c: g.reduce((q, y) => q + y.p.a * y.c, 0) / w };
        }
      }
      if (!top) break;
      split[top.nt.s] = top.c;
      top.g.forEach(y => used.add(y.p));
      left = left.filter(x => x !== top.nt);
    }
    const all = Object.values(dev).sort((a, b) => a - b);
    if (all.length < 2) return { cents: {}, ref: 0, n: all.length, dev };
    const ref = all.length % 2 ? all[all.length >> 1] : (all[all.length / 2 - 1] + all[all.length / 2]) / 2, cents = {};
    for (const s in dev) if (sh.f[s] === 0) cents[s] = dev[s] - ref;
    for (const s in split) if (sh.f[s] === 0) cents[s] = split[s] - ref;
    return { cents, ref, n: all.length, dev, split };
  }

  // Meldet eine leere Saite erst, wenn sie zweimal hintereinander ähnlich weit daneben lag. Gemessen an 1964 echten
  // Anschlägen gestimmter Gitarren: 0,2 % Fehlalarme (einzeln 3,4 %). Um 35 oder 50 Cent verstimmte Saiten in erzeugten
  // Griffen: alle gefunden, Fehler der Schätzung unter 1 Cent.
  class TuneWatch {
    constructor(lim = 28) { this.lim = lim; this.prev = {}; }
    reset() { this.prev = {}; }
    push(r) {
      if (!r) return null;
      let hit = null;
      for (const s in r.cents) {
        const c = r.cents[s], p = this.prev[s];
        if (Math.abs(c) > this.lim && p !== undefined && Math.abs(p) > this.lim && Math.abs(p - c) < 12 && (!hit || Math.abs(c) > Math.abs(hit.c))) hit = { s: +s, c };
        this.prev[s] = c;
      }
      return hit;
    }
  }

  const api = { candidates, target, thresholds, judge, ChordCheck, NoteCheck, StringCheck, strumIsReal, bassReal, stroke, upHeard, latestReal, octaveFix, voicing, nnls, stringFit, klang, KlangWatch, stringTune, TuneWatch, KLANG_T1, setPersonal, Collect };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GTRecog = api;
})(typeof self !== 'undefined' ? self : this);
