/* GuitarPal · Akkorde aus einer Aufnahme heraushören: Klang (22 050 Hz) → 144 Tonhöhen-Bänder → Akkord-Netz → Akkorde.
   Das Netz ist BTC, "A Bi-Directional Transformer for Musical Chord Recognition" (Park, Choi, Jeon, Kim, Park; ISMIR 2019,
   github.com/jayg996/BTC-ISMIR19), Copyright (c) 2019 Jonggwon Park, MIT-Lizenz. Gewichte auf 8 Bit gerundet: model/btc.bin.
   Läuft im Hintergrund-Prozess (Worker) und ohne Netzverbindung. Es gibt keinen Zugriff auf Seite oder Mikrofon. */
(function (root) {
  'use strict';
  const H = {};
  const SR = H.SR = 22050, HOP = H.HOP = 2048, BINS = H.BINS = 144, LEN = H.LEN = 108;
  H.FPS = SR / HOP;                                    // 10,77 Bilder pro Sekunde
  const NF = 32768;                                    // längster Filter: gut 1 s

  /* ---------- Abtastrate umrechnen, stückweise (gefenstertes sinc) ---------- */
  H.Resampler = class {
    constructor(from) {
      this.step = from / SR; this.pos = 0; this.buf = new Float32Array(0); this.at = 0;
      const cut = Math.min(1, SR / from) * 0.94, W = this.W = Math.ceil(16 / cut), P = this.P = 64;
      this.tab = new Float32Array((P + 1) * 2 * W);
      for (let p = 0; p <= P; p++) for (let i = 0; i < 2 * W; i++) {
        const d = i - W + 1 - p / P, x = Math.PI * d * cut, w = Math.abs(d) < W ? 0.5 + 0.5 * Math.cos(Math.PI * d / W) : 0;
        this.tab[p * 2 * W + i] = cut * (Math.abs(x) < 1e-9 ? 1 : Math.sin(x) / x) * w;
      }
    }
    push(x) {
      const b = new Float32Array(this.buf.length + x.length); b.set(this.buf); b.set(x, this.buf.length);
      const { W, P, tab, step } = this, out = [];
      let p = this.pos;
      while (Math.floor(p) + W < b.length) {
        const i0 = Math.floor(p), q = Math.round((p - i0) * P) * 2 * W;
        let s = 0;
        for (let i = 0; i < 2 * W; i++) { const j = i0 - W + 1 + i; if (j >= 0) s += b[j] * tab[q + i]; }
        out.push(s); p += step;
      }
      const cut = Math.max(0, Math.floor(p) - W);
      this.buf = b.slice(cut); this.pos = p - cut;
      return Float32Array.from(out);
    }
  };

  /* ---------- Fourier-Transformation (komplex, Radix 2, Tabellen) ---------- */
  function Fft(n) {
    const cos = new Float32Array(n / 2), sin = new Float32Array(n / 2), rev = new Uint32Array(n);
    for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / n); sin[i] = -Math.sin(2 * Math.PI * i / n); }
    const lg = Math.log2(n);
    for (let i = 0; i < n; i++) { let r = 0; for (let b = 0; b < lg; b++) if (i & (1 << b)) r |= 1 << (lg - 1 - b); rev[i] = r; }
    return (re, im) => {
      for (let i = 0; i < n; i++) { const j = rev[i]; if (j > i) { const a = re[i], b = im[i]; re[i] = re[j]; im[i] = im[j]; re[j] = a; im[j] = b; } }
      for (let len = 2; len <= n; len <<= 1) {
        const h = len >> 1, st = n / len;
        for (let i = 0; i < n; i += len) for (let j = 0, k = 0; j < h; j++, k += st) {
          const a = i + j, b = a + h, wr = cos[k], wi = sin[k], xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        }
      }
    };
  }

  /* ---------- Konstante-Q-Analyse wie librosa.cqt: 24 Bänder je Oktave ab C1. tune: Stimmung in Halbtönen ---------- */
  H.Cqt = class {
    constructor(tune = 0) {
      const bpo = 24, r2 = Math.pow(2, 2 / bpo), Q = (r2 + 1) / (r2 - 1), fmin = 32.70319566257483 * Math.pow(2, tune / 12), full = Fft(NF);
      this.half = Fft(NF / 2); this.K = [];
      const re = new Float32Array(NF), im = new Float32Array(NF);
      for (let k = 0; k < BINS; k++) {
        const f = fmin * Math.pow(2, k / bpo), len = Q * SR / f, n0 = Math.floor(-len / 2), n = Math.floor(len / 2) - n0;
        re.fill(0); im.fill(0);
        for (let i = 0; i < n; i++) { const w = (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)) * 2 / n, p = 2 * Math.PI * f * (n0 + i) / SR; re[NF / 2 + n0 + i] = w * Math.cos(p); im[NF / 2 + n0 + i] = w * Math.sin(p); }
        full(re, im);
        let mx = 0, a = -1, b = -1;
        for (let i = 1; i < NF / 2; i++) mx = Math.max(mx, Math.hypot(re[i], im[i]));
        for (let i = 1; i < NF / 2; i++) if (Math.hypot(re[i], im[i]) > 0.004 * mx) { if (a < 0) a = i; b = i; }
        const g = Math.sqrt(len) / NF;
        this.K.push({ a, re: re.slice(a, b + 1).map(x => x * g), im: im.slice(a, b + 1).map(x => x * g) });
      }
      this.re = new Float32Array(NF / 2); this.im = new Float32Array(NF / 2); this.Xr = new Float32Array(NF / 2); this.Xi = new Float32Array(NF / 2);
      this.wc = new Float32Array(NF / 2); this.ws = new Float32Array(NF / 2);
      for (let i = 0; i < NF / 2; i++) { this.wc[i] = Math.cos(2 * Math.PI * i / NF); this.ws[i] = -Math.sin(2 * Math.PI * i / NF); }
    }
    // Ein Bild um die Stelle mid in y (außerhalb: Stille). Ergebnis: log-Beträge in out[o…]
    frame(y, mid, out, o) {
      const { re, im, Xr, Xi, wc, ws, K } = this, M = NF / 2, s = mid - NF / 2;
      for (let i = 0; i < M; i++) { const j = s + 2 * i; re[i] = j >= 0 && j < y.length ? y[j] : 0; im[i] = j + 1 >= 0 && j + 1 < y.length ? y[j + 1] : 0; }
      this.half(re, im);
      for (let i = 1; i < M; i++) {
        const j = M - i, er = 0.5 * (re[i] + re[j]), ei = 0.5 * (im[i] - im[j]), or = 0.5 * (im[i] + im[j]), oi = -0.5 * (re[i] - re[j]);
        Xr[i] = er + or * wc[i] - oi * ws[i]; Xi[i] = ei + or * ws[i] + oi * wc[i];
      }
      for (let k = 0; k < BINS; k++) {
        const { a, re: kr, im: ki } = K[k];
        let r = 0, q = 0;
        for (let i = 0; i < kr.length; i++) { const x = Xr[a + i], z = Xi[a + i]; r += x * kr[i] + z * ki[i]; q += z * kr[i] - x * ki[i]; }
        out[o + k] = Math.log(Math.sqrt(r * r + q * q) + 1e-6);
      }
    }
  };

  /* ---------- Netz: acht Schichten, je ein Blick nach vorn und einer zurück ---------- */
  H.Net = class {
    constructor(buf) {
      const u = new Uint8Array(buf);
      if (String.fromCharCode(...u.slice(0, 4)) !== 'GPN1') throw new Error('Akkord-Netz beschädigt');
      const n = new DataView(buf).getUint32(4, true), head = JSON.parse(new TextDecoder().decode(u.slice(8, 8 + n))), base = 8 + n, w = this.w = {};
      this.mean = head.mean; this.std = head.std;
      for (const t of head.t) {
        const size = t.s.reduce((a, b) => a * b, 1), out = new Float32Array(size);
        if (t.k === 'f') out.set(new Float32Array(buf.slice(base + t.o, base + t.o + 4 * size)));
        else { const R = t.s[0], C = size / R, sc = new Float32Array(buf.slice(base + t.o, base + t.o + 4 * R)), q = new Int8Array(buf, base + t.o + 4 * R, size); for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) out[r * C + c] = q[r * C + c] * sc[r]; }
        // Faltungen kommen als [aus, ein, 3]: umsortieren, damit drei Nachbarbilder hintereinander liegen
        if (t.s.length === 3) { const [R, C, Z] = t.s, y = new Float32Array(size); for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (let z = 0; z < Z; z++) y[r * C * Z + z * C + c] = out[(r * C + c) * Z + z]; w[t.n] = y; } else w[t.n] = out;
      }
      const inv = Math.log(1e4) / 63; this.pos = new Float32Array(LEN * 128);
      for (let t = 0; t < LEN; t++) for (let i = 0; i < 64; i++) { this.pos[t * 128 + i] = Math.sin(t * Math.exp(-i * inv)); this.pos[t * 128 + 64 + i] = Math.cos(t * Math.exp(-i * inv)); }
    }
    // F: LEN × 144 log-Beträge. Ergebnis: LEN × 170 Wahrscheinlichkeiten
    run(F) {
      const w = this.w, x0 = new Float32Array(LEN * BINS);
      for (let i = 0; i < x0.length; i++) x0[i] = (F[i] - this.mean) / this.std;
      let x = lin(x0, w['embedding_proj.weight'], null, BINS, 128);
      for (let i = 0; i < x.length; i++) x[i] += this.pos[i];
      for (let l = 0; l < 8; l++) {
        const a = block(x, w, `L${l}.f.`, 1), b = block(x, w, `L${l}.b.`, -1), c = new Float32Array(LEN * 256);
        for (let t = 0; t < LEN; t++) { c.set(a.subarray(t * 128, t * 128 + 128), t * 256); c.set(b.subarray(t * 128, t * 128 + 128), t * 256 + 128); }
        x = lin(c, w[`L${l}.linear.weight`], w[`L${l}.linear.bias`], 256, 128);
      }
      const y = lin(norm(x, w['layer_norm.gamma'], w['layer_norm.beta']), w['output_layer.output_projection.weight'], w['output_layer.output_projection.bias'], 128, 170);
      for (let t = 0; t < LEN; t++) { let m = -1e9, s = 0; for (let i = 0; i < 170; i++) m = Math.max(m, y[t * 170 + i]); for (let i = 0; i < 170; i++) s += y[t * 170 + i] = Math.exp(y[t * 170 + i] - m); for (let i = 0; i < 170; i++) y[t * 170 + i] /= s; }
      return y;
    }
  };
  function lin(x, W, b, I, O) {
    const T = x.length / I, y = new Float32Array(T * O), O4 = O & ~3;
    for (let t = 0; t < T; t++) {
      const p = t * I;
      let o = 0;
      for (; o < O4; o += 4) {
        const a = o * I, c = a + I, d = c + I, e = d + I;
        let s0 = 0, s1 = 0, s2 = 0, s3 = 0;
        for (let i = 0; i < I; i++) { const v = x[p + i]; s0 += v * W[a + i]; s1 += v * W[c + i]; s2 += v * W[d + i]; s3 += v * W[e + i]; }
        const q = t * O + o; y[q] = s0; y[q + 1] = s1; y[q + 2] = s2; y[q + 3] = s3;
      }
      for (; o < O; o++) { let s = 0; const a = o * I; for (let i = 0; i < I; i++) s += x[p + i] * W[a + i]; y[t * O + o] = s; }
      if (b) for (let i = 0; i < O; i++) y[t * O + i] += b[i];
    }
    return y;
  }
  function norm(x, g, b) {
    const y = new Float32Array(x.length);
    for (let t = 0; t < x.length; t += 128) {
      let m = 0, s = 0;
      for (let i = 0; i < 128; i++) m += x[t + i];
      m /= 128;
      for (let i = 0; i < 128; i++) { const d = x[t + i] - m; s += d * d; }
      s = Math.sqrt(s / 127) + 1e-6;
      for (let i = 0; i < 128; i++) y[t + i] = g[i] * (x[t + i] - m) / s + b[i];
    }
    return y;
  }
  // Faltung über drei Bilder, danach nur Positives
  function conv(x, W, b) {
    const z = new Float32Array(LEN * 384);
    for (let t = 0; t < LEN; t++) for (let d = -1; d <= 1; d++) if (t + d >= 0 && t + d < LEN) z.set(x.subarray((t + d) * 128, (t + d) * 128 + 128), t * 384 + (d + 1) * 128);
    const y = lin(z, W, b, 384, 128);
    for (let i = 0; i < y.length; i++) if (y[i] < 0) y[i] = 0;
    return y;
  }
  // dir 1: jedes Bild sieht nur Früheres, -1: nur Späteres
  function block(x, w, p, dir) {
    const z = norm(x, w[p + 'layer_norm_mha.gamma'], w[p + 'layer_norm_mha.beta']), q = lin(z, w[p + 'query'], null, 128, 128), k = lin(z, w[p + 'key'], null, 128, 128), v = lin(z, w[p + 'value'], null, 128, 128), c = new Float32Array(LEN * 128), e = new Float32Array(LEN), g = 1 / Math.sqrt(32);
    for (let h = 0; h < 128; h += 32) for (let t = 0; t < LEN; t++) {
      const a = dir > 0 ? 0 : t, b = dir > 0 ? t : LEN - 1;
      let m = -1e9, s = 0;
      for (let u = a; u <= b; u++) { let d = 0; for (let i = 0; i < 32; i++) d += q[t * 128 + h + i] * k[u * 128 + h + i]; e[u] = d * g; if (e[u] > m) m = e[u]; }
      for (let u = a; u <= b; u++) s += e[u] = Math.exp(e[u] - m);
      for (let u = a; u <= b; u++) { const f = e[u] / s; if (f < 1e-7) continue; for (let i = 0; i < 32; i++) c[t * 128 + h + i] += f * v[u * 128 + h + i]; }
    }
    const o = lin(c, w[p + 'output'], null, 128, 128), y = new Float32Array(x.length);
    for (let i = 0; i < y.length; i++) y[i] = x[i] + o[i];
    let f = norm(y, w[p + 'layer_norm_ffn.gamma'], w[p + 'layer_norm_ffn.beta']);
    f = conv(conv(f, w[p + 'c0.weight'], w[p + 'c0.bias']), w[p + 'c1.weight'], w[p + 'c1.bias']);
    for (let i = 0; i < y.length; i++) y[i] += f[i];
    return y;
  }

  /* ---------- Von 170 Akkorden auf 24 Dreiklänge, „kein Akkord“ und den Anteil Septakkord ---------- */
  const QUAL = ['min', 'maj', 'dim', 'aug', 'min6', 'maj6', 'min7', 'minmaj7', 'maj7', '7', 'dim7', 'hdim7', 'sus2', 'sus4'], RED = [];
  for (let i = 0; i < 170; i++) RED.push(i >= 168 ? 24 : Math.floor(i / 14) * 2 + (/min|dim/.test(QUAL[i % 14]) ? 1 : 0));
  const W = H.W = 26, NONE = 24;                       // Spalten: Grundton * 2 + (Moll ? 1 : 0), 24 = keiner, 25 = Septakkord
  function reduce(y, w, P, S, at, n) {
    for (let k = 0; k < LEN && at + k < n; k++) {
      const g = w ? w[k] : 1, o = (at + k) * W; S[at + k] += g;
      for (let c = 0; c < 170; c++) { const v = y[k * 170 + c] * g; P[o + RED[c]] += v; if (c < 168 && c % 14 === 9) P[o + 25] += v; }
    }
  }
  const HANN = Float32Array.from({ length: LEN }, (_, k) => 0.15 + Math.sin(Math.PI * (k + 0.5) / LEN));
  // F: n × 144 log-Beträge → n × 26 Wahrscheinlichkeiten. Fenster überlappen zur Hälfte, die Mitte zählt am meisten
  H.probs = function (net, F, n) {
    const P = new Float32Array(n * W), S = new Float32Array(n), buf = new Float32Array(LEN * BINS);
    for (let a = 0; a < n; a += LEN / 2) {
      buf.fill(Math.log(1e-6)); buf.set(F.subarray(a * BINS, Math.min(n, a + LEN) * BINS));
      reduce(net.run(buf), HANN, P, S, a, n);
      if (a + LEN >= n) break;
    }
    for (let t = 0; t < n; t++) for (let c = 0; c < W; c++) P[t * W + c] /= S[t] || 1;
    return P;
  };

  /* ---------- Anschlagskurve: neue Energie in 26 Bändern, 86 Werte pro Sekunde ---------- */
  const ON = H.ON = 256, OF = H.OF = SR / ON, OW = 1024;
  H.Onset = class {
    constructor() {
      this.f = Fft(OW); this.re = new Float32Array(OW); this.im = new Float32Array(OW); this.win = Float32Array.from({ length: OW }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / OW));
      const mel = x => 2595 * Math.log10(1 + x / 700), inv = m => 700 * (Math.pow(10, m / 2595) - 1), B = 26, a = mel(120), b = mel(7500); this.b = [];
      for (let i = 0; i <= B; i++) this.b.push(Math.max(1, Math.round(inv(a + (b - a) * i / B) / SR * OW)));
      this.prev = null;
    }
    // Wert für das Fenster mit Mitte mid
    at(y, mid) {
      const { re, im, win, b } = this, s = mid - OW / 2;
      for (let i = 0; i < OW; i++) { const j = s + i; re[i] = j >= 0 && j < y.length ? y[j] * win[i] : 0; im[i] = 0; }
      this.f(re, im);
      const e = new Float32Array(b.length - 1), z = this.z = [0, 0, 0]; let d = 0;
      for (let k = 0; k < e.length; k++) { let q = 0; for (let i = b[k]; i < Math.max(b[k] + 1, b[k + 1]); i++) q += re[i] * re[i] + im[i] * im[i]; e[k] = Math.log(1 + 3e3 * q); if (this.prev) { const u = Math.max(0, e[k] - this.prev[k]); d += u; z[k < 6 ? 0 : k < 16 ? 1 : 2] += u; } }
      this.prev = e;                                   // z: dasselbe getrennt nach tief, mittel, hoch, für die Betonungen im Takt
      return d / e.length;
    }
  };

  /* ---------- Tempo und Zählzeiten (nach Ellis 2007): E = Anschlagskurve, opt.bpm = Tempo laut Song-Blatt ---------- */
  const HINT = 0.8;
  H.beats = function (E, opt = {}) {
    const n = E.length, x = new Float32Array(n), w = Math.round(OF * 1.5);
    if (n < OF * 5) return null;
    // Örtlichen Mittelwert abziehen, damit laute Stellen nicht alles bestimmen
    let s = 0, q = 0; const cs = new Float64Array(n + 1); for (let i = 0; i < n; i++) cs[i + 1] = cs[i] + E[i];
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - w), b = Math.min(n, i + w); x[i] = Math.max(0, E[i] - (cs[b] - cs[a]) / (b - a)); s += x[i]; q += x[i] * x[i]; }
    const sd = Math.sqrt(q / n) || 1; for (let i = 0; i < n; i++) x[i] /= sd;
    const lo = Math.floor(OF * 60 / 210), hi = Math.ceil(OF * 60 / 45), ac = new Float64Array(hi * 4 + 2);
    for (let l = lo; l < ac.length; l++) { let v = 0; for (let i = l; i < n; i++) v += x[i] * x[i - l]; ac[l] = v / (n - l); }
    const at = l => { const i = Math.floor(l), f = l - i; return ac[i] * (1 - f) + (ac[i + 1] || 0) * f; };
    // Güte eines Tempos: Echo nach einem, zwei und vier Schlägen, dazu wie gut es zum erwarteten Tempo passt
    // Das Song-Blatt kann beim Tempo danebenliegen: Ist ein anderes Tempo deutlich klarer zu hören, gilt das Gehörte
    const near = (bpm, mid, wid) => Math.exp(-0.5 * Math.pow(Math.log2(bpm / mid) / wid, 2)); let best = null;
    for (let bpm = 45; bpm <= 210; bpm += 0.25) {
      const l = OF * 60 / bpm, v = (at(l) + 0.8 * at(2 * l) + 0.5 * at(4 * l) + 0.3 * at(3 * l)) * (opt.bpm ? Math.max(near(bpm, opt.bpm, 0.045), HINT * near(bpm, opt.bpm, 0.4)) : near(bpm, 104, 0.55));
      if (!best || v > best.v) best = { v, bpm, l };
    }
    // Schläge legen: jeder möglichst auf einem Anschlag, Abstände möglichst gleich
    const T = best.l, C = new Float64Array(n), B = new Int32Array(n).fill(-1), tight = 90, a0 = Math.round(T * 0.6), a1 = Math.round(T * 1.6), pen = [];
    for (let d = a0; d <= a1; d++) pen[d] = tight * Math.pow(Math.log(d / T), 2);
    for (let i = 0; i < n; i++) { let b = 0, k = -1; for (let d = a0; d <= a1 && d <= i; d++) { const v = C[i - d] - pen[d]; if (v > b) { b = v; k = i - d; } } C[i] = x[i] + b; B[i] = k; }
    let e = n - 1; for (let i = n - 1; i >= Math.max(0, n - a1); i--) if (C[i] > C[e]) e = i;
    const out = []; for (let i = e; i >= 0; i = B[i]) out.push(i / OF); out.reverse();
    // Vorn und hinten gleichmäßig ergänzen
    const st = T / OF; while (out.length && out[0] - st > -0.2) out.unshift(out[0] - st); while (out.length && out[out.length - 1] + st < n / OF) out.push(out[out.length - 1] + st);
    return { bpm: best.bpm, t: out };
  };

  /* ---------- Betonungen: Klingen die Schläge im Abstand von drei oder von vier ähnlicher? Z = drei Anschlagskurven (tief, mittel, hoch)
     Größer null: Dreivierteltakt. Hilft, wenn die Akkorde so lange liegen, dass beide Takte passen würden (12 Schläge) ---------- */
  H.accent = function (Z, t) {
    const F = [], w = Math.round(0.05 * OF), n = t.length - 1, D = 6;
    if (n < 24) return 0;
    for (let k = 0; k < n; k++) { const f = []; for (const z of Z) for (const h of [0, 0.5]) { const c = Math.round((t[k] + h * (t[k + 1] - t[k])) * OF); let m = 0; for (let i = Math.max(0, c - w); i <= Math.min(z.length - 1, c + w); i++) m = Math.max(m, z[i]); f.push(m); } F.push(f); }
    // Örtlich normieren (32 Schläge), damit leise und laute Teile gleich zählen
    for (let d = 0; d < D; d++) { const x = F.map(f => f[d]); for (let k = 0; k < n; k++) { const a = Math.max(0, k - 16), b = Math.min(n, k + 16); let s = 0, q = 0; for (let i = a; i < b; i++) { s += x[i]; q += x[i] * x[i]; } s /= b - a; F[k][d] = Math.max(-2.5, Math.min(2.5, (x[k] - s) / Math.sqrt(Math.max(1e-6, q / (b - a) - s * s)))); } }
    const R = l => { let s = 0; for (let k = 0; k + l < n; k++) for (let d = 0; d < D; d++) s += F[k][d] * F[k + l][d]; return s / (n - l) / D; };
    return (R(3) + R(6) + R(9) - R(4) - R(8) - R(12)) / 3;
  };

  /* ---------- Akkorde auf Zählzeiten: gemeinsam Akkord und Stelle im Takt suchen ----------
     P = Wahrscheinlichkeiten je Bild, t = Zählzeiten in s. opt.prior = erlaubte Akkorde (Set) mit Vorsprung, opt.meters = [4, 3], opt.accent = Betonungen (H.accent)
     Akkorde wechseln meist auf der 1, seltener auf der 3 (im Viervierteltakt), sonst kaum. Ein Takt darf auch einmal zu kurz sein. */
  H.grid = function (P, t, opt = {}) {
    const n = P.length / W, K = t.length - 1, C = 25, LP = new Float32Array(K * C), pen = opt.pen === undefined ? 1.2 : opt.pen;
    for (let k = 0; k < K; k++) {
      const a = Math.max(0, Math.min(n - 1, Math.round(t[k] * H.FPS))), b = Math.max(a + 1, Math.min(n, Math.round(t[k + 1] * H.FPS)));
      for (let c = 0; c < C; c++) { let s = 0; for (let i = a; i < b; i++) s += Math.log(P[i * W + c] + 0.004); LP[k * C + c] = s / (b - a) * 1.6 - (opt.prior && c !== NONE && !opt.prior.has(c) ? pen : 0); }
    }
    let best = null;
    for (const m of opt.meters || [4, 3]) {
      // Kosten eines Wechsels je Stelle im Takt; Kosten für einen abgebrochenen Takt
      const ch = m === 4 ? [2.4, 7.5, 4.4, 7.5] : m === 3 ? [2.4, 7.5, 7.5] : [2.4, 6], CUT = 9, S = C * m;
      let V = new Float64Array(S); const BC = new Uint8Array(K * S), BP = new Int8Array(K * S);
      for (let k = 0; k < K; k++) {
        const V2 = new Float64Array(S).fill(-1e15);
        // Bester Vorgänger je Stelle im Takt
        const top = []; for (let p = 0; p < m; p++) { let b = 0; for (let c = 1; c < C; c++) if (V[p * C + c] > V[p * C + b]) b = c; top.push(b); }
        for (let p = 0; p < m; p++) {
          const from = [[(p + m - 1) % m, 0]]; if (p === 0) for (let q = 0; q < m - 1; q++) from.push([q, CUT]);
          for (let c = 0; c < C; c++) {
            let bv = -1e15, bc = 0, bp = 0;
            if (k === 0) { bv = p === 0 ? 0 : -1; bc = c; bp = -1; }
            else for (const [q, z] of from) {
              const a = V[q * C + c] - z, b = V[q * C + top[q]] - z - ch[p];
              if (a > bv) { bv = a; bc = c; bp = q; }
              if (b > bv) { bv = b; bc = top[q]; bp = q; }
            }
            V2[p * C + c] = bv + LP[k * C + c]; BC[k * S + p * C + c] = bc; BP[k * S + p * C + c] = bp;
          }
        }
        V = V2;
      }
      let e = 0; for (let i = 1; i < S; i++) if (V[i] > V[e]) e = i;
      const v = V[e] / K + (opt.beats === m ? 0.04 : 0) + (m === 3 ? opt.accent || 0 : 0);
      if (best && v <= best.v) continue;
      const seq = new Array(K); let s = e; for (let k = K - 1; k >= 0; k--) { seq[k] = { c: s % C, p: Math.floor(s / C) }; s = BP[k * S + s] * C + BC[k * S + s]; }
      best = { v, m, seq };
    }
    return best;
  };

  /* ---------- Akkordnamen: Das Netz hört Töne, gezeigt werden Griffe ----------
     song = { capo, chords: [{ c: Name, r: Grundton des Griffs, m: Moll?, sev: Septakkord?, n: Häufigkeit }] } oder null */
  const MAJ = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], MIN = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm'];
  H.namer = function (song, capo) {
    const memo = new Map();
    return (c, sev) => {
      if (c === NONE) return 'N.C.';
      const k = c * 2 + (sev ? 1 : 0);
      if (!memo.has(k)) {
        const r = ((c >> 1) - capo + 24) % 12, m = c & 1, L = song ? song.chords.filter(x => x.r === r && !!x.m === !!m).sort((a, b) => (b.sev === !!sev) - (a.sev === !!sev) || b.n - a.n) : [];
        memo.set(k, L.length ? L[0].c : (m ? MIN[r] : MAJ[r]) + (sev && !m ? '7' : ''));
      }
      return memo.get(k);
    };
  };
  // Welche Akkorde gehören zum Song, und um wie viele Halbtöne ist die Aufnahme versetzt? cover = Anteil der Zeit mit diesen Akkorden
  H.fit = function (P, song) {
    if (!song || !song.chords.length) return null;
    const n = P.length / W, sum = new Float64Array(24); let tot = 0, best = null;
    for (let t = 0; t < n; t++) for (let c = 0; c < 24; c++) { sum[c] += P[t * W + c]; tot += P[t * W + c]; }
    for (let s = 0; s < 12; s++) {
      const set = new Set(song.chords.map(x => ((x.r + song.capo + s) % 12) * 2 + (x.m ? 1 : 0))); let v = 0; for (const c of set) v += sum[c];
      const cover = v / (tot || 1), q = cover + (s === 0 ? 0.08 : 0);
      if (!best || q > best.q) best = { q, s, cover, set };
    }
    return best;
  };

  /* ---------- Aus Zählzeiten und Akkorden werden Takte: Beginn in Videozeit und Akkorde mit Zählzeiten ---------- */
  H.compile = function (P, G, t, name, both) {
    const m = G.m, S = G.seq, bars = [];
    for (let k = 0; k < S.length;) {
      let e = k + 1; while (e < S.length && S[e].p !== 0) e++;
      // Ein abgebrochener Takt wird auf volle Länge gezogen; die Videozeit sorgt dafür, dass es trotzdem passt
      const n = e - k, pre = k === 0 ? S[0].p : 0, L = n + pre, st = (t[k + 1] - t[k]) || 0.5, row = [];
      for (let i = k; i < e; i++) {
        const a = Math.round((pre + i - k) * m / L), last = row[row.length - 1];
        if (!last || last.k !== S[i].c) row.push({ k: S[i].c, a: row.length ? a : 0, i });
      }
      bars.push({ t: t[k] - pre * st, row: row.filter((x, j) => j + 1 === row.length ? x.a < m : row[j + 1].a > x.a), e: t[e] });
      k = e;
    }
    const none = b => b.row.every(x => x.k === NONE);
    while (bars.length && none(bars[0])) bars.shift();
    while (bars.length && none(bars[bars.length - 1])) bars.pop();
    if (!bars.length) return null;
    const F = H.FPS, n = P.length / W, sev = (c, a, b) => { let s = 0, q = 0; for (let i = Math.max(0, Math.round(a * F)); i < Math.min(n, Math.round(b * F)); i++) { s += P[i * W + 25]; q++; } return q ? s / q : 0; };
    const out = { m, t: [], b: [], end: Math.round(bars[bars.length - 1].e * 100) / 100 };
    for (const b of bars) {
      const T = (b.e - b.t) / m, row = b.row.map((x, j) => { const z = j + 1 < b.row.length ? b.row[j + 1].a : m; return { c: name(x.k, x.k !== NONE && sev(x.k, b.t + x.a * T, b.t + z * T) > 0.5), b: z - x.a }; });
      const jo = []; for (const x of row) { const l = jo[jo.length - 1]; if (l && l.c === x.c) l.b += x.b; else jo.push(x); }
      out.t.push(Math.round(b.t * 100) / 100); out.b.push(jo.length === 1 ? jo[0].c : jo.map(x => x.c + ':' + x.b).join(' '));
    }
    // Tempo aus der mittleren Taktlänge
    const d = bars.map(b => b.e - b.t).sort((x, y) => x - y); out.bpm = Math.round(60 * m / d[d.length >> 1]);
    return out;
  };

  /* ---------- Mithören: nimmt Klang in Stücken mit ihrer Videozeit und rechnet laufend ---------- */
  const median = L => { const a = L.slice().sort((x, y) => x - y); return a[a.length >> 1]; }, STEP = 21, MAXF = 13000;
  H.Listener = class {
    constructor(net, sr, tune) { this.net = net; this.sr = sr; this.cqt = new H.Cqt(tune || 0); this.runs = []; this.r = null; this.win = new Float32Array(LEN * BINS); }
    open() { return { rs: new H.Resampler(this.sr), on: new H.Onset(), off: [], clock: 0, y: new Float32Array(1 << 17), y0: 0, len: 0, F: new Float32Array(600 * BINS), k: 0, E: [], Z: [[], [], []], j: 0, ran: 0, P: new Float32Array(600 * W), S: new Float32Array(600) }; }
    // x: Klang mit sr, vt: Videozeit des ersten Werts. Rückgabe: neu Gehörtes [{ t, c }] oder null
    push(x, vt) {
      let r = this.r;
      // Sprung im Video oder Pause: neues Stück anfangen
      if (r && Math.abs(vt - r.clock - median(r.off.slice(-41))) > 0.35) { this.stop(); r = null; }
      if (!r) r = this.r = this.open();
      r.off.push(vt - r.clock); r.clock += x.length / this.sr;
      this.add(r, r.rs.push(x));
      return this.work(r, false);
    }
    add(r, y) {
      if (r.len - r.y0 + y.length > r.y.length) { const keep = 40000, d = r.len - r.y0 - keep; r.y.copyWithin(0, d, r.len - r.y0); r.y.fill(0, keep); r.y0 += d; }
      r.y.set(y, r.len - r.y0); r.len += y.length;
    }
    work(r, end) {
      while (r.j * ON + OW / 2 <= r.len || (end && r.j * ON < r.len)) { r.E.push(r.on.at(r.y.subarray(0, r.len - r.y0), r.j * ON - r.y0)); for (let i = 0; i < 3; i++) r.Z[i].push(r.on.z[i]); r.j++; }
      while (r.k < MAXF && (r.k * HOP + NF / 2 <= r.len || (end && r.k * HOP < r.len))) {
        if ((r.k + 1) * BINS > r.F.length) { const g = (a, w) => { const b = new Float32Array(a.length * 2); b.set(a); return b; }; r.F = g(r.F); r.P = g(r.P); r.S = g(r.S); }
        this.cqt.frame(r.y.subarray(0, r.len - r.y0), r.k * HOP - r.y0, r.F, r.k * BINS); r.k++;
      }
      let out = null;
      while (r.k - r.ran >= STEP || (end && r.k > r.ran)) {
        const to = Math.min(r.k, r.ran + STEP), a = Math.max(0, to - LEN); this.win.fill(Math.log(1e-6)); this.win.set(r.F.subarray(a * BINS, to * BINS));
        reduce(this.net.run(this.win), HANN, r.P, r.S, a, to);
        const off = median(r.off), L = []; for (let i = r.ran; i < to; i++) { let c = 0; for (let q = 1; q < 25; q++) if (r.P[i * W + q] > r.P[i * W + c]) c = q; L.push({ t: i / H.FPS + off, c, q: r.P[i * W + c] / r.S[i] }); }
        out = (out || []).concat(L); r.ran = to;
      }
      return out;
    }
    stop() { const r = this.r; this.r = null; if (!r) return; this.work(r, true); if (r.k > 5) { r.v = median(r.off); this.runs.push(r); } r.y = null; }
    get heard() { return this.runs.concat(this.r ? [this.r] : []).reduce((a, r) => a + r.clock, 0); }
    // Messwerte für einen Fehlerbericht: Bänder und Anschlagskurve auf 8 Bit gerundet. Daraus lässt sich kein Ton zurückrechnen
    raw() {
      const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
      return this.runs.map(r => ({ v: r.v, n: r.k, f: b64(Uint8Array.from(r.F.subarray(0, r.k * BINS), x => Math.max(0, Math.min(255, Math.round((x + 14) / 18 * 255))))), e: b64(Uint8Array.from(r.E, x => Math.max(0, Math.min(255, Math.round(x * 80))))) }));
    }
    // Alles Gehörte auf die Videozeit legen: Wahrscheinlichkeiten und Anschlagskurve
    whole() {
      this.stop();
      const T = Math.max(0, ...this.runs.map(r => r.v + r.clock)), n = Math.ceil(T * H.FPS) + 1, P = new Float32Array(n * W), Q = new Float32Array(n), E = new Float32Array(Math.ceil(T * OF) + 1), Z = [0, 1, 2].map(() => new Float32Array(E.length)), seen = new Uint8Array(E.length);
      for (const r of this.runs) {
        for (let i = 0; i < r.k; i++) { const k = Math.round(i + r.v * H.FPS); if (k < 0 || k >= n || !r.S[i]) continue; for (let c = 0; c < W; c++) P[k * W + c] += r.P[i * W + c]; Q[k] += r.S[i]; }
        for (let j = 0; j < r.E.length; j++) { const k = Math.round(j + r.v * OF); if (k >= 0 && k < E.length && !seen[k]) { E[k] = r.E[j]; for (let i = 0; i < 3; i++) Z[i][k] = r.Z[i][j]; seen[k] = 1; } }
      }
      let got = 0;
      for (let k = 0; k < n; k++) { if (Q[k]) { got++; for (let c = 0; c < W; c++) P[k * W + c] /= Q[k]; } else { // einzelne Rundungslücken aus dem Nachbarbild füllen
        if (k && Q[k - 1] && k + 1 < n && Q[k + 1]) P.copyWithin(k * W, (k - 1) * W, k * W); else P[k * W + NONE] = 1; } }
      return { P, E, Z, n, T, got: got / H.FPS };
    }
    /* Ergebnis. song: siehe namer, dazu bpm und beats laut Song-Blatt. pick(liste) wählt den Kapo, wenn die Griffe des Songs nicht passen */
    result(song, pick) {
      const { P, E, Z, n, T, got } = this.whole(), sure = [];
      for (let t = 0; t < n; t++) { let c = 0; for (let q = 1; q < 24; q++) if (P[t * W + q] > P[t * W + c]) c = q; if (P[t * W + c] > 0.4) sure.push(t); }
      const info = { got, dur: T, clear: sure.length / Math.max(1, got * H.FPS) };
      const B = H.beats(E, { bpm: song && song.bpm });
      if (!B || sure.length < 60) return Object.assign(info, { ok: false });
      const fit = H.fit(P, song), use = !!fit && fit.cover >= 0.6, G = H.grid(P, B.t, { prior: use ? fit.set : null, beats: song && song.beats, accent: H.accent(Z, B.t) });
      let capo = use ? (song.capo + fit.s) % 12 : 99;
      const own = use && capo <= 7;
      if (!own) { const cnt = new Map(); for (const x of G.seq) if (x.c !== NONE) cnt.set(x.c, (cnt.get(x.c) || 0) + 1); capo = pick ? pick([...cnt].sort((a, b) => b[1] - a[1])) : 0; }
      const r = H.compile(P, G, B.t, H.namer(own ? song : null, capo));
      return r ? Object.assign(info, r, { ok: true, capo, fit: use, shift: fit ? fit.s : 0, cover: fit ? Math.round(fit.cover * 100) / 100 : null }) : Object.assign(info, { ok: false });
    }
  };

  /* ---------- Hintergrund-Prozess ---------- */
  H.worker = function (me) {
    let L = null, early = [];
    const take = d => { const now = L.push(d.x, d.vt); if (now) me.postMessage({ k: 'now', now }); };
    me.onmessage = e => {
      const d = e.data;
      if (d.k === 'net') { try { L = new H.Listener(new H.Net(d.buf), d.sr); } catch (x) { me.postMessage({ k: 'error', m: String(x) }); return; } me.postMessage({ k: 'ready' }); early.forEach(take); early = []; }
      else if (!L) { if (d.k === 'pcm') early.push(d); else me.postMessage({ k: 'error', m: 'Netz fehlt' }); }
      else if (d.k === 'pcm') take(d);
      else if (d.k === 'end') {
        // Kapo für Songs, deren Griffe nicht zur Aufnahme passen: so, dass die Griffe zusammen am leichtesten sind
        const pick = d.costs ? L2 => { let b = null; for (let k = 0; k <= 7; k++) { let v = k * 0.02; for (const [c, w] of L2) v += w * d.costs[(((c >> 1) - k + 12) % 12) * 2 + (c & 1)]; if (!b || v < b.v) b = { v, k }; } return b.k; } : null;
        const res = L.result(d.song, pick); me.postMessage({ k: 'done', res, raw: d.raw ? L.raw() : null });
      }
    };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = H;
  else root.GTListen = H;
})(typeof self !== 'undefined' ? self : this);
