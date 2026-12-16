/* GuitarPal · Audioanalyse
   FFT, Tonhöhe (McLeod), Chroma mit Obertonmodell, Anschlagserkennung.
   Läuft im Browser und in Node (für Tests). */
(function (root) {
  'use strict';

  const FMIN = 70, FMAX = 2200;
  const STRING_MIDI = [40, 45, 50, 55, 59, 64]; // E2 A2 D3 G3 B3 E4
  // Obertöne einer Nylonsaite (relativ), weich abfallend
  const HARM = [1, 0.55, 0.38, 0.26, 0.18, 0.12, 0.085, 0.06, 0.045, 0.035, 0.025, 0.02];

  const midiToFreq = m => 440 * Math.pow(2, (m - 69) / 12);
  const freqToMidi = f => 69 + 12 * Math.log2(f / 440);
  const pcOf = m => ((Math.round(m) % 12) + 12) % 12;

  /* ---------- FFT (radix 2, in place) ---------- */
  const fftCache = new Map();
  function fftTables(n) {
    let t = fftCache.get(n);
    if (t) return t;
    const bits = Math.round(Math.log2(n));
    const rev = new Uint32Array(n);
    for (let i = 0; i < n; i++) {
      let x = i, y = 0;
      for (let j = 0; j < bits; j++) { y = (y << 1) | (x & 1); x >>>= 1; }
      rev[i] = y;
    }
    const cos = new Float64Array(n >> 1), sin = new Float64Array(n >> 1);
    for (let i = 0; i < n >> 1; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = Math.sin(2 * Math.PI * i / n); }
    t = { rev, cos, sin };
    fftCache.set(n, t);
    return t;
  }
  function fft(re, im) {
    const n = re.length, { rev, cos, sin } = fftTables(n);
    for (let i = 0; i < n; i++) {
      const j = rev[i];
      if (j > i) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (let size = 2; size <= n; size <<= 1) {
      const half = size >> 1, step = n / size;
      for (let i = 0; i < n; i += size) {
        for (let j = i, k = 0; j < i + half; j++, k += step) {
          const l = j + half, c = cos[k], s = sin[k];
          const tr = re[l] * c + im[l] * s, ti = im[l] * c - re[l] * s;
          re[l] = re[j] - tr; im[l] = im[j] - ti;
          re[j] += tr; im[j] += ti;
        }
      }
    }
  }

  const hannCache = new Map();
  function hann(n) {
    let w = hannCache.get(n);
    if (!w) {
      w = new Float64Array(n);
      for (let i = 0; i < n; i++) w[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / (n - 1));
      hannCache.set(n, w);
    }
    return w;
  }

  /* ---------- Spektrum + Peaks ---------- */
  class Spectrum {
    constructor(n) {
      this.n = n;
      this.re = new Float64Array(n);
      this.im = new Float64Array(n);
      this.mag = new Float64Array(n >> 1);
    }
    run(frame) {
      const { n, re, im, mag } = this, w = hann(n);
      let mean = 0;
      for (let i = 0; i < n; i++) mean += frame[i];
      mean /= n;
      for (let i = 0; i < n; i++) { re[i] = (frame[i] - mean) * w[i]; im[i] = 0; }
      fft(re, im);
      for (let k = 0; k < n >> 1; k++) mag[k] = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
      return mag;
    }
  }

  function peaks(mag, n, sr, fmin = FMIN, fmax = FMAX, maxCount = 48) {
    const k0 = Math.max(3, Math.floor(fmin * n / sr));
    const k1 = Math.min(mag.length - 3, Math.ceil(fmax * n / sr));
    let mx = 0;
    for (let k = k0; k <= k1; k++) if (mag[k] > mx) mx = mag[k];
    const out = [];
    if (mx <= 0) return out;
    const thr = mx * 0.012; // ca. -38 dB unter dem stärksten Peak
    for (let k = k0; k <= k1; k++) {
      const m = mag[k];
      if (m > thr && m > mag[k - 1] && m >= mag[k + 1] && m > mag[k - 2] && m >= mag[k + 2]) {
        const a = Math.log(mag[k - 1] + 1e-12), b = Math.log(m + 1e-12), c = Math.log(mag[k + 1] + 1e-12);
        const d = a - 2 * b + c;
        const p = d < 0 ? Math.max(-0.5, Math.min(0.5, 0.5 * (a - c) / d)) : 0;
        out.push({ f: (k + p) * sr / n, a: Math.exp(b - 0.25 * (a - c) * p) });
      }
    }
    if (out.length > maxCount) { out.sort((x, y) => y.a - x.a); out.length = maxCount; }
    return out;
  }

  // Globale Verstimmung (Halbtöne, -0.5..0.5) aus den stärksten Peaks schätzen
  function tuningOffset(pk) {
    let sx = 0, sy = 0, sw = 0;
    for (const p of pk) {
      const m = freqToMidi(p.f), d = m - Math.round(m);
      const w = p.a * p.a;
      sx += w * Math.cos(2 * Math.PI * d); sy += w * Math.sin(2 * Math.PI * d); sw += w;
    }
    if (sw <= 0) return { off: 0, conf: 0 };
    return { off: Math.atan2(sy, sx) / (2 * Math.PI), conf: Math.hypot(sx, sy) / sw };
  }

  function normalize(v) {
    let s = 0;
    for (let i = 0; i < v.length; i++) s += v[i] * v[i];
    s = Math.sqrt(s);
    if (s > 0) for (let i = 0; i < v.length; i++) v[i] /= s;
    return v;
  }

  function chromaFromPeaks(pk, tune = 0, out = new Float64Array(12)) {
    out.fill(0);
    let mx = 0;
    for (const p of pk) if (p.a > mx) mx = p.a;
    if (mx <= 0) return out;
    for (const p of pk) {
      const m = freqToMidi(p.f) - tune, r = Math.round(m), d = m - r;
      const g = Math.exp(-(d * d) / 0.045);
      const fw = p.f <= 1000 ? 1 : Math.sqrt(1000 / p.f);
      out[((r % 12) + 12) % 12] += Math.log1p(40 * p.a / mx) * g * fw;
    }
    return normalize(out);
  }

  // Halbton-Profil: lautester Spektralpeak je Halbton (MIDI SEMI_LO..SEMI_HI), gegen die Stimmung korrigiert.
  // Anders als die Chroma bleiben die Oktaven getrennt: So lässt sich sehen, welche Saite eines Griffs klingt.
  const SEMI_LO = 36, SEMI_HI = 100;
  function semiFromPeaks(pk, tune = 0, out = new Float64Array(SEMI_HI - SEMI_LO + 1)) {
    out.fill(0);
    for (const p of pk) {
      const m = freqToMidi(p.f) - tune, r = Math.round(m);
      if (Math.abs(m - r) > 0.4 || r < SEMI_LO || r > SEMI_HI) continue;
      const i = r - SEMI_LO;
      if (p.a > out[i]) out[i] = p.a;
    }
    return out;
  }

  // Erwartete Chroma eines Griffs (Liste von MIDI-Noten, optional {m, a})
  function template(notes) {
    const pw = new Map();
    for (const n of notes) {
      const m = typeof n === 'number' ? n : n.m, A = typeof n === 'number' ? 1 : (n.a ?? 1);
      const f0 = midiToFreq(m);
      for (let h = 1; h <= HARM.length; h++) {
        const f = f0 * h;
        if (f > FMAX) break;
        if (f < FMIN) continue;
        const key = Math.round(f * 2), a = A * HARM[h - 1];
        pw.set(key, (pw.get(key) || 0) + a * a);
      }
    }
    const pk = [];
    for (const [key, p] of pw) pk.push({ f: key / 2, a: Math.sqrt(p) });
    return chromaFromPeaks(pk, 0);
  }

  const dot = (a, b) => { let s = 0; for (let i = 0; i < 12; i++) s += a[i] * b[i]; return s; };

  /* ---------- Tonhöhe: McLeod Pitch Method ---------- */
  class Pitch {
    constructor(n) {
      this.n = n;
      this.re = new Float64Array(2 * n);
      this.im = new Float64Array(2 * n);
      this.nsdf = new Float64Array(n);
      this.cs = new Float64Array(n + 1);
      this.x = new Float64Array(n);
    }
    detect(frame, sr, fmin = 60, fmax = 1100) {
      const { n, re, im, nsdf, cs, x } = this, m = 2 * n;
      let mean = 0;
      for (let i = 0; i < n; i++) mean += frame[i];
      mean /= n;
      let e = 0;
      cs[0] = 0;
      for (let i = 0; i < n; i++) { const v = frame[i] - mean; x[i] = v; re[i] = v; im[i] = 0; e += v * v; cs[i + 1] = e; }
      if (e / n < 1e-8) return null;
      for (let i = n; i < m; i++) { re[i] = 0; im[i] = 0; }
      fft(re, im);
      for (let k = 0; k < m; k++) { re[k] = re[k] * re[k] + im[k] * im[k]; im[k] = 0; }
      fft(re, im); // re[t]/m = Autokorrelation
      const tmin = Math.max(2, Math.floor(sr / fmax)), tmax = Math.min(n - 2, Math.ceil(sr / fmin));
      this.tmax = tmax;
      for (let t = 0; t <= tmax + 1; t++) {
        const mt = cs[n - t] + (cs[n] - cs[t]);
        nsdf[t] = mt > 0 ? 2 * (re[t] / m) / mt : 0;
      }
      let t = 1;
      while (t < tmax && nsdf[t] > 0) t++;
      const cands = [];
      let inPos = false, best = -1;
      for (; t <= tmax; t++) {
        const v = nsdf[t];
        if (v > 0) {
          if (!inPos) { inPos = true; best = t; } else if (v > nsdf[best]) best = t;
        } else if (inPos) { inPos = false; cands.push(best); }
      }
      if (inPos) cands.push(best);
      let gmax = 0;
      for (const c of cands) if (c >= tmin && nsdf[c] > gmax) gmax = nsdf[c];
      if (gmax <= 0) return null;
      for (const c of cands) {
        if (c < tmin || nsdf[c] < 0.88 * gmax) continue;
        const a = nsdf[c - 1], b = nsdf[c], d = nsdf[c + 1];
        const den = a - 2 * b + d;
        const sh = den !== 0 ? Math.max(-1, Math.min(1, (a - d) / (2 * den))) : 0;
        const tau = c + sh;
        return { freq: sr / tau, clarity: b - 0.25 * (a - d) * sh, rms: Math.sqrt(e / n) };
      }
      return null;
    }
    // Periodizität (NSDF) der letzten Analyse bei einer Periodendauer in Samples (größter Wert ±2 Samples)
    at(lag) {
      const c = Math.round(lag);
      if (!this.tmax || c < 2 || c > this.tmax) return 0;
      let m = -1;
      for (let t = Math.max(1, c - 2); t <= Math.min(this.tmax, c + 2); t++) if (this.nsdf[t] > m) m = this.nsdf[t];
      return m;
    }
  }

  /* ---------- Detector: Ringpuffer, Anschläge, Analysen ---------- */
  class Detector {
    constructor(sr) {
      this.sr = sr;
      this.size = 1 << 17;
      this.mask = this.size - 1;
      this.ring = new Float32Array(this.size);
      this.total = 0;
      this.hop = 256;
      this.nextHop = 0;
      this.hi = 0;
      this.fluxN = 1024;
      this.fluxSpec = new Spectrum(1024);
      this.fluxBuf = new Float32Array(1024);
      this.fk0 = Math.max(1, Math.floor(70 * 1024 / sr));
      this.fk1 = Math.min(511, Math.ceil(4000 * 1024 / sr));
      this.fluxL = new Float64Array(512);
      this.fluxPrev = new Float64Array(512);
      this.fh = new Float64Array(48);
      this.fsort = new Float64Array(40);
      this.lvlHist = new Float64Array(4).fill(-120);
      this.floor = -70;
      this.level = -100;
      this.peakLevel = -100;
      this.lastOnset = -1e12;
      this.onsets = [];
      this.sens = 1; // 0.5 (unempfindlich) .. 1.5 (empfindlich)
      this.chromaN = sr > 60000 ? 16384 : 8192;
      this.spec = new Spectrum(this.chromaN);
      this.specS4 = new Spectrum(4096);
      this.pitchN = sr > 50000 ? 4096 : 2048;
      this.pitch = new Pitch(this.pitchN);
      this.bufC = new Float32Array(this.chromaN);
      this.bufP = new Float32Array(this.pitchN);
      this.bufS4 = new Float32Array(4096);
      this.tune = 0;
      this.chroma = new Float64Array(12);
    }
    push(block) {
      const { ring, mask } = this;
      for (let i = 0; i < block.length; i++) ring[(this.total + i) & mask] = block[i];
      this.total += block.length;
      while (this.nextHop + this.hop <= this.total) { this._hop(this.nextHop); this.nextHop += this.hop; }
    }
    _hop(s) {
      const { ring, mask, hop } = this;
      let r = 0;
      for (let i = 0; i < hop; i++) { const x = ring[(s + i) & mask]; r += x * x; }
      const raw = 10 * Math.log10(r / hop + 1e-12);
      this.level = raw;
      this.peakLevel = Math.max(raw, this.peakLevel - 0.35);
      // Grundrauschen nachführen. Digitale Stille (Mikro startet, iOS stummgeschaltet) zählt nicht, sonst fiele die
      // Schwelle auf −120 dB und bräuchte über eine Minute, um wieder zum echten Raumrauschen zu steigen.
      if (raw > -100) { if (raw < this.floor) this.floor = raw; else this.floor += 0.004; }
      // Spektraler Fluss: neue Energie an neuen Frequenzen. Erkennt jeden frisch gezupften Ton,
      // auch wenn der vorige Akkord noch klingt (Lautstärke allein steigt bei langsamen Anschlägen zu sanft).
      const n = this.fluxN, mag = this.fluxSpec.run(this.copy(this.fluxBuf, s + hop));
      const L = this.fluxL, prev = this.fluxPrev;
      let mx = 0;
      for (let k = this.fk0; k <= this.fk1; k++) if (mag[k] > mx) mx = mag[k];
      const fl = mx * 0.006; // Bins nahe am Rauschen zählen nicht
      let f = 0;
      for (let k = this.fk0; k <= this.fk1; k++) {
        const v = Math.log1p(1000 * mag[k]);
        if (mag[k] > fl) { const d = v - Math.max(prev[k], L[k]); if (d > 0) f += d; }
        L[k] = prev[k]; prev[k] = v;
      }
      f /= (this.fk1 - this.fk0 + 1);
      const H = this.fh;
      H[this.hi % H.length] = f;
      this.hi++;
      // lokales Maximum (eine Hop Verzögerung) + adaptiver Schwellwert
      const cur = H[(this.hi - 2 + H.length) % H.length], nxt = f, pre = H[(this.hi - 3 + H.length) % H.length];
      let sorted = this.fsort;
      for (let j = 0; j < sorted.length; j++) sorted[j] = H[(this.hi - 1 - j + H.length * 4) % H.length];
      sorted.sort();
      const med = sorted[sorted.length >> 1];
      const thr = (0.09 - 0.035 * this.sens) + 1.6 * med;
      const at = s - hop; // Hop mit dem Maximum
      const lvl = this.lvlHist[(this.hi - 2 + 4) % 4];
      this.lvlHist[(this.hi - 1) % 4] = raw;
      if (this.hi > 8 && cur > thr && cur >= nxt && cur > pre && lvl > Math.max(-66, this.floor + 14 - 6 * this.sens)) {
        const last = this.onsets[this.onsets.length - 1];
        if (at - this.lastOnset > 0.12 * this.sr) {
          this.lastOnset = at;
          this.onsets.push({ frame: at, strength: cur / Math.max(1e-6, thr), level: lvl, flux: cur });
          if (this.onsets.length > 64) this.onsets.shift();
        } else if (last && !last.info && cur > 2.5 * (last.flux || 0)) {
          // schwacher Vorläufer: der echte Anschlag kommt kurz danach → neu einordnen
          last.frame = at; last.flux = cur; last.level = lvl; last.strength = cur / Math.max(1e-6, thr);
          this.lastOnset = at;
        }
      }
    }
    copy(out, end) {
      const n = out.length, { ring, mask } = this;
      if (end === undefined) end = this.total;
      for (let i = 0; i < n; i++) out[i] = ring[(end - n + i) & mask];
      return out;
    }
    rmsDb(n, end) {
      const { ring, mask } = this;
      if (end === undefined) end = this.total;
      let s = 0;
      for (let i = end - n; i < end; i++) { const x = ring[i & mask]; s += x * x; }
      return 10 * Math.log10(s / n + 1e-12);
    }
    // Chroma des Fensters, das bei `end` endet
    analyze(end) {
      if (end === undefined) end = this.total;
      const buf = this.copy(this.bufC, end);
      const mag = this.spec.run(buf);
      const pk = peaks(mag, this.chromaN, this.sr);
      const t = tuningOffset(pk);
      if (pk.length >= 3 && t.conf > 0.55) this.tune += 0.25 * (t.off - this.tune);
      const db = this.rmsDb(this.chromaN >> 1, end);
      return { chroma: chromaFromPeaks(pk, this.tune, this.chroma), db, peaks: pk.length, end };
    }
    // Halbton-Profil des Fensters, das bei `end` endet (Peaks bis 3 kHz, damit Obertöne der hohen Saiten mitzählen)
    semiProfile(end) {
      if (end === undefined) end = this.total;
      const mag = this.spec.run(this.copy(this.bufC, end));
      return semiFromPeaks(peaks(mag, this.chromaN, this.sr, 70, 3000, 80), this.tune);
    }
    detectPitch(end, fmin, fmax) {
      const buf = this.copy(this.bufP, end);
      return this.pitch.detect(buf, this.sr, fmin, fmax);
    }
    // Periodizität der letzten Tonhöhenanalyse bei der Frequenz f (nach detectPitch auf demselben Fenster)
    nsdfAt(f) { return this.pitch.at(this.sr / f); }
    // Ist der Grundton f0 wirklich da (oder nur seine Oktave)? Verhältnis der ungeraden Teiltöne (f0, 3f0, 5f0)
    // zu den geraden (2f0, 4f0, 6f0). Ein Ton eine Oktave höher hat an den ungeraden Stellen nichts.
    oddEvidence(f0, end) {
      const n = this.pitchN, sr = this.sr;
      if (!this.specP) this.specP = new Spectrum(n);
      const mag = this.specP.run(this.copy(this.bufP, end));
      const at = f => { const k = f * n / sr, w = Math.max(1, Math.round(k * 0.012)); let m = 0; for (let j = Math.floor(k) - w; j <= Math.ceil(k) + w; j++) if (j > 0 && j < mag.length && mag[j] > m) m = mag[j]; return m; };
      let odd = 0, even = 0;
      for (let h = 1; h <= 6; h++) { if (f0 * h > sr / 2 - 200) break; const v = at(f0 * h); if (h % 2) odd += v * v; else even += v * v; }
      return even > 0 ? Math.sqrt(odd / even) : (odd > 0 ? 9 : 0);
    }
    // Prüft nach einem Anschlag: Ist das Neue tonal (Saiten) und deutlich lauter als vorher an denselben Peaks?
    // Unabhängig vom Zielakkord, damit auch falsche Griffe als Anschlag zählen (Timing getrennt vom Griff).
    strumInfo(onsetFrame) {
      const n = 4096, sr = this.sr;
      const post = this.specS4.run(this.copy(this.bufS4, onsetFrame + 960 + n)).slice();
      const pre = this.specS4.run(this.copy(this.bufS4, onsetFrame - 64));
      const k0 = Math.floor(100 * n / sr), k1 = Math.ceil(2000 * n / sr);
      let tot = 0, mx = 0;
      for (let k = k0; k <= k1; k++) { tot += post[k] * post[k]; if (post[k] > mx) mx = post[k]; }
      // Tonale Peaks: deutlich über dem lokalen Median (Rauschen/Drums haben das kaum)
      const nb = new Float64Array(16);
      let pk = 0, ePost = 0, ePre = 0, strong = 0, loPost = 0, loPre = 0;
      const kLo = Math.ceil(1500 * n / sr);   // unter dem Metronom-Klick (2 und 2,9 kHz)
      for (let k = k0 + 1; k < k1; k++) {
        const v = post[k];
        if (!(v > post[k - 1] && v >= post[k + 1] && v > mx * 0.04)) continue;
        let c = 0;
        for (let j = 2; j <= 9; j++) { nb[c++] = post[Math.max(0, k - j)]; nb[c++] = post[Math.min(post.length - 1, k + j)]; }
        nb.sort();
        const med = (nb[7] + nb[8]) / 2;
        if (v < 2.5 * med) continue;
        const ep = post[k - 1] ** 2 + v * v + post[k + 1] ** 2, eq = pre[k - 1] ** 2 + pre[k] ** 2 + pre[k + 1] ** 2;
        pk += ep; ePost += ep;
        ePre += eq;
        if (k < kLo) { loPost += ep; loPre += eq; }
        strong++;
        k++;
      }
      // ratioLo: neue Energie in den Saiten-Teiltönen unter 1,5 kHz (Klicks und Becken bringen dort nichts)
      return { tonal: tot > 0 ? Math.min(1, pk / tot) : 0, ratio: (ePost + 1e-12) / (ePre + 1e-12), ratioLo: (loPost + 1e-12) / (loPre + 1e-12), peaks: strong };
    }
    strumReady(onsetFrame) { return this.total >= onsetFrame + 960 + 4096; }
    // Gezielt nachhören, ob zwischen `from` und `to` leise angeschlagen wurde (Aufschlag): die Stelle, an der die
    // Saiten-Teiltöne unter 1,5 kHz am stärksten neu angeregt wurden. Ein verklingender Akkord bringt dort nichts dazu,
    // Klicks, Hi-Hat und Becken liegen darüber. Viel empfindlicher als der Onset-Detektor, weil die Stelle bekannt ist.
    upScan(from, to, step = 480) {
      let best = null;
      for (let f = from; f <= to; f += step) {
        const i = this.strumInfo(f);
        if (i.peaks >= 8 && (!best || i.ratioLo > best.ratioLo)) { i.frame = f; best = i; }
      }
      if (best) best.db = this.rmsDb(4096, best.frame + 960 + 4096);
      return best;
    }
  }

  // Teiltöne (unter 1,6 kHz) für die Anschlagsprüfung
  function partialFreqs(notes) {
    const out = [];
    for (const m of notes) {
      const f0 = midiToFreq(m);
      for (let h = 1; h <= 4; h++) if (f0 * h < 1600) out.push(f0 * h);
    }
    return out;
  }

  /* ---------- Vergleich mit Kandidaten ---------- */
  function match(chroma, target, comps) {
    const sT = target.c2 ? Math.max(dot(chroma, target.c), dot(chroma, target.c2)) : dot(chroma, target.c);
    let sC = -1, best = null, sO = -1, bestO = null;
    for (const c of comps) {
      if (c.key === target.key || (target.skip && target.skip.has(c.key))) continue;
      const s = dot(chroma, c.c);
      if (c.kind === 'chord') { if (s > sC) { sC = s; best = c; } }
      else if (s > sO) { sO = s; bestO = c; }
    }
    const top = sO > sC ? bestO : best;
    return { sT, sC, best, sO, bestO, top, sTop: Math.max(sC, sO) };
  }

  function classify(chroma, comps) {
    let s = -1, best = null;
    for (const c of comps) { const v = dot(chroma, c.c); if (v > s) { s = v; best = c; } }
    return { best, s };
  }

  const api = {
    FMIN, FMAX, STRING_MIDI, HARM, midiToFreq, freqToMidi, pcOf, fft, hann, SEMI_LO, SEMI_HI, semiFromPeaks,
    Spectrum, peaks, tuningOffset, chromaFromPeaks, template, dot, Pitch, Detector,
    partialFreqs, match, classify, normalize
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GTDSP = api;
})(typeof self !== 'undefined' ? self : this);
