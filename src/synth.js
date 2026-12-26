/* GuitarPal · Klangerzeugung: Nylon-Gitarre, Drums, Bass, Klick, Transport */
(function (root) {
  'use strict';
  const S = {};
  let ctx = null, master = null, comp = null;
  const bus = {};
  const B = {};
  const gtrCache = new Map();

  S.init = function (c) {
    if (ctx === c) return;
    ctx = c;
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
    master = ctx.createGain(); master.gain.value = 0.95;
    master.connect(comp); comp.connect(ctx.destination);
    for (const k of ['drums', 'bass', 'click', 'guitar']) { bus[k] = ctx.createGain(); bus[k].connect(master); }
    S.setLevels({ drums: 0.7, bass: 0.55, click: 0.7, guitar: 0.8 });
    makeBuffers();
  };
  S.ctx = () => ctx;
  S.setLevels = function (lv) { for (const k in lv) if (bus[k]) bus[k].gain.value = lv[k]; };

  function mk(dur, fn) {
    const sr = ctx.sampleRate, n = Math.floor(dur * sr), b = ctx.createBuffer(1, n, sr);
    fn(b.getChannelData(0), sr);
    return b;
  }
  function makeBuffers() {
    // Kick: kurz, Grundton unter 110 Hz (stört die Gitarrenerkennung kaum)
    B.kick = mk(0.32, (d, sr) => {
      let ph = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr, f = 46 + 60 * Math.exp(-t / 0.03);
        ph += 2 * Math.PI * f / sr;
        d[i] = Math.sin(ph) * Math.exp(-t / 0.14) * Math.min(1, t / 0.002);
      }
    });
    // Besen/Snare: gefiltertes Rauschen, nicht tonal
    B.brush = mk(0.25, (d, sr) => {
      let x1 = 0, y1 = 0, l = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr, x = Math.random() * 2 - 1;
        const hp = 0.94 * (y1 + x - x1); x1 = x; y1 = hp;
        l += 0.35 * (hp - l);
        d[i] = l * Math.min(1, t / 0.012) * Math.exp(-t / 0.075) * 0.9;
      }
    });
    B.snare = mk(0.2, (d, sr) => {
      let x1 = 0, y1 = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr, x = Math.random() * 2 - 1;
        const hp = 0.9 * (y1 + x - x1); x1 = x; y1 = hp;
        d[i] = hp * Math.exp(-t / 0.06) * 0.8;
      }
    });
    B.hat = mk(0.05, (d, sr) => {
      let x1 = 0, y1 = 0;
      for (let i = 0; i < d.length; i++) {
        const t = i / sr, x = Math.random() * 2 - 1;
        const hp = 0.6 * (y1 + x - x1); x1 = x; y1 = hp;
        d[i] = hp * Math.exp(-t / 0.012) * 0.5;
      }
    });
    const blip = (f, a) => mk(0.035, (d, sr) => {
      for (let i = 0; i < d.length; i++) { const t = i / sr; d[i] = Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.007) * a; }
    });
    B.click = blip(2000, 0.75);
    B.clickHi = blip(2900, 0.95);
  }

  function play(buf, t, gain, dest, rate) {
    const s = ctx.createBufferSource();
    s.buffer = buf;
    if (rate) s.playbackRate.value = rate;
    const g = ctx.createGain();
    g.gain.value = gain;
    s.connect(g); g.connect(dest);
    s.start(Math.max(t, ctx.currentTime));
    return s;
  }

  /* ---------- Nylon-Gitarre (additiv, exakt gestimmt) ---------- */
  function guitarNote(midi) {
    if (gtrCache.has(midi)) return gtrCache.get(midi);
    const f0 = 440 * Math.pow(2, (midi - 69) / 12);
    const dur = midi < 52 ? 2.6 : 2.0;
    const b = mk(dur, (d, sr) => {
      // Gedämpfte Sinus-Teiltöne per Rekursion: x[n+1] = 2r·cos(w)·x[n] − r²·x[n−1]
      const H = Math.min(16, Math.floor(6000 / f0));
      const tau1 = 2.4 * Math.pow(110 / f0, 0.35), pos = 0.14;
      for (let h = 1; h <= H; h++) {
        const a = Math.abs(Math.sin(Math.PI * h * pos)) / Math.pow(h, 1.6);
        const w = 2 * Math.PI * h * f0 * Math.sqrt(1 + 1.2e-5 * h * h) / sr;
        if (w >= Math.PI) break;
        const r = Math.exp(-1 / ((tau1 / (1 + 0.25 * (h - 1))) * sr));
        const c1 = 2 * r * Math.cos(w), c2 = r * r, ph = h * 1.3;
        let x0 = a * Math.sin(ph), x1 = a * r * Math.sin(w + ph);
        d[0] += x0; d[1] += x1;
        for (let i = 2; i < d.length; i++) { const x2 = c1 * x1 - c2 * x0; d[i] += x2; x0 = x1; x1 = x2; }
      }
      const att = Math.floor(0.002 * sr);
      for (let i = 0; i < att; i++) d[i] *= i / att;
      let mx = 0;
      for (let i = 0; i < d.length; i++) mx = Math.max(mx, Math.abs(d[i]));
      const k = 0.5 / (mx || 1);
      for (let i = 0; i < d.length; i++) d[i] *= k;
    });
    gtrCache.set(midi, b);
    return b;
  }
  S.warmGuitar = function (notes) { for (const m of notes) guitarNote(m); };

  // Ein Ton (z. B. Referenzton fürs Stimmen)
  S.note = function (midi, t = 0, gain = 0.9, dest) {
    return play(guitarNote(midi), t || ctx.currentTime + 0.02, gain, dest || bus.guitar);
  };
  // Akkord anschlagen: notes tief → hoch, dir 'down' | 'up'
  S.strum = function (notes, t = 0, dir = 'down', gain = 0.6, spread = 0.018, dest) {
    t = t || ctx.currentTime + 0.03;
    const ns = dir === 'up' ? notes.slice().reverse() : notes;
    ns.forEach((m, i) => play(guitarNote(m), t + i * spread, gain * (i === 0 && dir === 'down' ? 1.1 : 0.9), dest || bus.guitar));
  };

  /* ---------- Bass ---------- */
  function bassNote(midi, t, dur, dest) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    f.type = 'lowpass'; f.frequency.value = 900;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.55, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0008, t + Math.max(0.3, dur));
    o.connect(f); f.connect(g); g.connect(dest);
    o.start(t); o.stop(t + Math.max(0.3, dur) + 0.05);
  }

  /* ---------- Transport: Band, Klick, Gitarre nach Zeitleiste ---------- */
  // tl: { events:[{c,start,dur,midi,root}], total, beats }, opts: { bpm, groove, countIn, click, bass, drums, guide, pattern, patHits }
  class Transport {
    constructor(tl, opts) {
      this.tl = tl;
      this.o = Object.assign({ bpm: 90, groove: 'two', countIn: 1, click: false, bass: true, drums: true, guide: false }, opts);
      this.spb = 60 / this.o.bpm;
      this.out = ctx.createGain();
      this.out.connect(master);
      this.timer = null;
      this.running = false;
    }
    get countBeats() { return this.o.countIn * this.tl.beats; }
    timeOf(beat) { return this.t0 + (beat + this.countBeats) * this.spb; }
    beatAt(t) { return (t - this.t0) / this.spb - this.countBeats; }
    start(fromBeat = 0) {
      const now = ctx.currentTime + 0.12;
      this.t0 = now - (fromBeat) * this.spb;
      this.from = fromBeat;
      this.next = fromBeat - this.countBeats;
      this.running = true;
      this.pump();
      this.timer = setInterval(() => this.pump(), 25);
    }
    stop() {
      this.running = false;
      clearInterval(this.timer);
      const g = this.out;
      try { g.gain.setTargetAtTime(0, ctx.currentTime, 0.02); } catch (e) { /* */ }
      setTimeout(() => { try { g.disconnect(); } catch (e) { /* */ } }, 300);
    }
    pump() {
      if (!this.running) return;
      const ahead = ctx.currentTime + 0.15;
      while (this.next < this.tl.total && this.timeOf(this.next) < ahead) {
        this.beat(this.next, this.timeOf(this.next));
        this.next += 1;
      }
      if (this.next >= this.tl.total && this.o.onEnd && ctx.currentTime >= this.timeOf(this.tl.total) + 0.3) {
        const cb = this.o.onEnd;
        this.o.onEnd = null;
        cb();
      }
    }
    eventAt(beat) {
      const ev = this.tl.events;
      for (let i = 0; i < ev.length; i++) if (beat >= ev[i].start && beat < ev[i].start + ev[i].dur) return ev[i];
      return null;
    }
    beat(b, t) {
      const o = this.o, beats = this.tl.beats, inBar = ((b % beats) + beats) % beats, spb = this.spb;
      const dB = bus.drums;
      if (b < 0) { // Einzählen
        play(inBar === 0 ? B.clickHi : B.click, t, 1, bus.click);
        return;
      }
      if (o.click || (o.tick && o.tick(b))) play(inBar === 0 ? B.clickHi : B.click, t, 0.8, bus.click);
      const ev = this.eventAt(b);
      // Country-Anschlag: einzelne Schläge der App. off = nach so vielen Zählzeiten abdämpfen, damit das Mikrofon beim
      // nächsten eigenen Schlag nur die eigene Gitarre hört
      if (o.part) for (const h of o.part(b) || []) {
        const g = ctx.createGain(), th = t + (h.dt || 0) * spb;
        g.connect(this.out);
        if (h.off) { g.gain.setValueAtTime(1, th); g.gain.setTargetAtTime(0, Math.max(th + 0.09, th + h.off * spb - 0.09), 0.025); }
        if (h.k === 'b' && !h.fat) S.note(h.midi[0], th, 0.75, g);
        else S.strum(h.midi, th, h.dir || 'down', h.k === 'b' ? 0.56 : h.dir === 'up' ? 0.32 : 0.46, h.k === 'b' ? 0.014 : 0.01, g);
      }
      if (o.drums && o.groove !== 'click') {
        const g = o.groove;
        const P = (buf, dt, v) => play(buf, t + dt * spb, v, dB);
        if (g === 'waltz') {
          if (inBar === 0) P(B.kick, 0, 0.9); else P(B.brush, 0, 0.55);
          P(B.hat, 0.5, 0.15);
        } else if (g === 'train') {
          if (inBar % 2 === 0) P(B.kick, 0, 0.85);
          for (let k = 0; k < 4; k++) P(B.brush, k / 4, (inBar % 2 === 1 && k === 0) ? 0.75 : 0.22);
        } else if (g === 'ballad') {
          if (inBar === 0) P(B.kick, 0, 0.8);
          if (inBar === 2) P(B.kick, 0, 0.5);
          if (inBar % 2 === 1) P(B.snare, 0, 0.35);
          P(B.hat, 0, 0.2); P(B.hat, 0.5, 0.12);
        } else { // two-beat
          if (inBar % 2 === 0) P(B.kick, 0, 0.9); else P(B.brush, 0, 0.7);
          P(B.hat, 0.5, 0.18);
        }
      }
      if (ev && ev.midi && ev.midi.length) {
        if (o.bass && o.groove !== 'click') {
          const root = ev.root, fifth = root + 7 > 57 ? root - 5 : root + 7;
          const isBar = inBar === 0, mid = beats === 4 && inBar === 2;
          const changed = ev.start === b && !isBar && !mid;
          if (isBar || mid || changed) {
            const alt = beats === 3 ? (Math.floor(b / beats) % 2 === 1) : mid;
            bassNote(alt ? fifth : root, t, spb * (beats === 3 ? 2.5 : 1.8), bus.bass);
          }
        }
        // Gitarre spielt vor, oder sie übernimmt nur einzelne Griffe (ev.auto, „Nur deine Griffe“). Übernommene Griffe
        // werden kurz vor deinem Einsatz abgedämpft, damit das Mikrofon nur noch dich hört.
        let out = this.out;
        if (ev.auto && !o.guide) {
          if (!ev._g || ev._g.context !== ctx || ev._gt !== this) {
            ev._gt = this; ev._g = ctx.createGain(); ev._g.connect(this.out);
            const tE = this.timeOf(ev.start + ev.dur);
            ev._g.gain.setValueAtTime(1, Math.max(ctx.currentTime, t)); ev._g.gain.setTargetAtTime(0, Math.max(t + 0.1, tE - 0.09), 0.025);
          }
          out = ev._g;
        }
        if ((o.guide || ev.auto) && o.patHits) {
          for (const h of o.patHits) {
            if (Math.floor(h.at) !== inBar) continue;
            const dt = (h.at - inBar) * spb;
            const nLow = Math.max(1, ev.midi.length - 3);
            if (h.k === 'b' && h.fat) S.strum(ev.midi.slice(0, nLow), t + dt, 'down', 0.5, 0.014, out);
            else if (h.k === 'b') S.note(ev.midi[0], t + dt, 0.55, out);
            // Aufschlag: nur die dünnen Saiten und etwas leiser, wie bei echten Spielern
            else S.strum(h.k === 'b' ? ev.midi.slice(0, 1) : (/^dd/.test(o.pattern) ? ev.midi.slice(-3) : /^bc/.test(o.pattern) || h.dir === 'up' ? ev.midi.slice(-4) : ev.midi), t + dt, h.dir || 'down', h.dir === 'up' ? 0.32 : 0.42, 0.016, out);
          }
        }
      }
    }
  }
  S.Transport = Transport;

  // Metronom
  S.metronome = function (bpm, beats, onBeat) {
    let next = ctx.currentTime + 0.1, n = 0, on = true;
    const spb = 60 / bpm;
    const id = setInterval(() => {
      while (on && next < ctx.currentTime + 0.15) {
        play(n % beats === 0 ? B.clickHi : B.click, next, 1, bus.click);
        const nn = n, tt = next;
        setTimeout(() => on && onBeat && onBeat(nn % beats), Math.max(0, (tt - ctx.currentTime) * 1000));
        next += spb; n++;
      }
    }, 25);
    return { stop() { on = false; clearInterval(id); } };
  };
  S.click = (t, hi) => play(hi ? B.clickHi : B.click, t, 1, bus.click);

  if (typeof module !== 'undefined' && module.exports) module.exports = S;
  else root.GTSynth = S;
})(typeof self !== 'undefined' ? self : this);
