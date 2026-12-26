/* GuitarPal · Takte am Original: Das Original läuft einmal, GuitarPal hört zu und legt die bekannte Akkordfolge darüber.
   Gesucht wird nur, WANN welcher Akkord beginnt und wie viele halbe Takte er dauert, nicht welcher es ist. Das macht die
   Suche robust gegen Gesang, Schlagzeug und Raumhall.
   Verfahren: Chroma alle 0,1 s, halbmarkowsche Viterbi-Suche mit Dauern in halben Takten. Der Aufbau darf abweichen:
   Teile dürfen fehlen, sich wiederholen, oder etwas Fremdes (Solo) kommt dazwischen. Gleiche Teile stimmen gemeinsam ab. */
(function (root) {
  'use strict';
  const D = root.GTDSP || require('./dsp.js');
  const A = { FPS: 10 };
  const FPS = A.FPS;

  const tcache = new Map();
  // Klang eines Akkords in einer Band: Bass plus Dreiklang in zwei Lagen
  function tmpl(r, iv, bass) {
    const k = r + '|' + iv.join(',') + '|' + bass;
    if (!tcache.has(k)) {
      const notes = [{ m: 36 + bass, a: 0.8 }];
      for (const i of iv) for (const o of [48, 60]) notes.push({ m: o + ((r + i) % 12), a: i === 0 ? 1 : 0.9 });
      tcache.set(k, D.template(notes));
    }
    return tcache.get(k);
  }
  const TRI = [];
  for (let r = 0; r < 12; r++) for (const iv of [[0, 4, 7], [0, 3, 7]]) TRI.push([r, iv]);

  // Wie gut passt jeder Akkord zu jedem Bild, normiert gegen alle Dur- und Molldreiklänge. Als Summen von vorn (cum[t]).
  // Stille Bilder (st[i] = null): Da spielt kein Akkord, also lieber noch nicht anfangen
  function emission(F, st, ev, shift) {
    const cum = new Map(), key = e => (e.nc ? 'N' : ((e.root + shift) % 12) + '|' + e.iv.join(',') + '|' + ((e.bass + shift) % 12));
    for (const e of ev) {
      const k = key(e);
      if (cum.has(k)) continue;
      const c = new Float64Array(F.length + 1), t = e.nc ? null : tmpl((e.root + shift) % 12, e.iv, (e.bass + shift) % 12);
      for (let i = 0; i < F.length; i++) { const z = !st[i] ? (t ? -0.8 : 0.3) : t ? (D.dot(F[i], t) - st[i][0]) / st[i][1] : 0.3; c[i + 1] = c[i] + Math.max(-1.5, Math.min(2.4, z)); }
      cum.set(k, c);
    }
    return ev.map(e => cum.get(key(e)));
  }
  function stats(F, db) {
    const bg = TRI.map(([r, iv]) => tmpl(r, iv, r)), L = db ? db.slice().sort((a, b) => a - b) : null, low = L ? Math.max(-70, L[L.length >> 1] - 28) : 0;
    return F.map((c, i) => {
      if (db && db[i] < low) return null; let m = 0, q = 0; for (const t of bg) { const s = D.dot(c, t); m += s; q += s * s; } m /= bg.length; return [m, Math.sqrt(Math.max(1e-4, q / bg.length - m * m))];
    });
  }

  // Abweichung von der angenommenen Dauer in halben Takten und ihr Preis
  const KL = [[0, 0], [1, 3.2], [-1, 3.2], [2, 3.6], [-2, 3.6], [3, 6], [-3, 6], [4, 5.5], [-4, 6.5], [6, 8], [8, 8]];
  const SIG = 0.16 * FPS, LEAD = 0.1, JUMP = 14, GAP_IN = 10, GAP = 0.35;
  function candidates(ev, T, half, w) {
    return ev.map(e => {
      const m = new Map();
      for (const [k, kc] of KL) {
        const b = e.b + k * half;
        if (b < half - 1e-6) continue;
        const mid = b * T * FPS;
        for (let d = Math.max(1, Math.floor(mid - w)); d <= Math.ceil(mid + w); d++) { const z = (d - mid) / SIG, c = kc + 0.5 * z * z, q = m.get(d); if (!q || c < q[0]) m.set(d, [c, k]); }
      }
      const L = [...m.entries()];
      return { d: Int32Array.from(L.map(x => x[0])), c: Float64Array.from(L.map(x => x[1][0])), k: Int8Array.from(L.map(x => x[1][1])) };
    });
  }

  // Schnelle Suche ohne Sprünge: nur, um die Tonart zu finden
  function coarse(C, ev, n, T, half) {
    const cand = candidates(ev, T, half, 3);
    let prev = new Float64Array(n + 1);
    for (let t = 0; t <= n; t++) prev[t] = -LEAD * t;
    for (let i = 0; i < ev.length; i++) {
      const c = C[i], cur = new Float64Array(n + 1).fill(-1e15), q = cand[i];
      for (let x = 0; x < q.d.length; x++) { const d = q.d[x], cost = q.c[x]; for (let t = d; t <= n; t++) { const v = prev[t - d] + c[t] - c[t - d] - cost; if (v > cur[t]) cur[t] = v; } }
      prev = cur;
    }
    let b = -1e18;
    for (let t = 0; t <= n; t++) b = Math.max(b, prev[t] - LEAD * (n - t));
    return b / n;
  }

  // Genaue Suche. Ergebnis: Weg = [{ i: Akkord, s: Beginn, e: Ende (Bilder), k: Abweichung in halben Takten }]
  function search(C, ev, secs, n, T, half) {
    const N = ev.length, S0 = secs.filter((x, j, a) => x < N && (j === 0 || x !== a[j - 1])), J = S0.length, S1 = S0.map((x, j) => (j + 1 < J ? S0[j + 1] : N) - 1);
    const secOf = new Int32Array(N), cand = candidates(ev, T, half, 4), W = n + 1;
    S0.forEach((x, j) => { for (let i = x; i <= S1[j]; i++) secOf[i] = j; });
    const V = new Float64Array(N * W).fill(-1e15), BT = new Int32Array(N * W).fill(-1), BK = new Int8Array(N * W);    // Akkord i endet bei t
    const B = new Float64Array(N * W).fill(-1e15), BP = new Int32Array(N * W).fill(-1), BG = new Int32Array(N * W).fill(-1);   // Akkord i beginnt bei t, Vorgänger, Beginn einer Lücke
    const gap = new Float64Array(J).fill(-1e15), gapT = new Int32Array(J).fill(-1);
    for (let t = 0; t <= n; t++) {
      for (let i = 0; i < N; i++) {
        const c = C[i], q = cand[i], o = i * W;
        let b = -1e15, bt = -1, bk = 0;
        for (let x = 0; x < q.d.length; x++) { const s = t - q.d[x]; if (s < 0) continue; const v = B[o + s] + c[t] - c[s] - q.c[x]; if (v > b) { b = v; bt = s; bk = q.k[x]; } }
        V[o + t] = b; BT[o + t] = bt; BK[o + t] = bk;
      }
      let top = -1e15, tj = -1;
      for (let j = 0; j < J; j++) { const v = V[S1[j] * W + t]; if (v > top) { top = v; tj = j; } if (v - GAP_IN > gap[j] + GAP) { gap[j] = v - GAP_IN; gapT[j] = t; } else gap[j] += GAP; }
      for (let i = 0; i < N; i++) {
        const o = i * W + t, j = secOf[i];
        if (i !== S0[j]) { B[o] = V[(i - 1) * W + t]; BP[o] = i - 1; continue; }
        let b = -LEAD * t - (j ? JUMP + 4 * j : 0), p = -1, g = -1;
        if (j) { const v = V[(i - 1) * W + t]; if (v > b) { b = v; p = i - 1; } if (gap[j - 1] > b) { b = gap[j - 1]; p = i - 1; g = gapT[j - 1]; } }
        if (tj >= 0 && top - JUMP > b) { b = top - JUMP; p = S1[tj]; g = -1; }
        B[o] = b; BP[o] = p; BG[o] = g;
      }
    }
    let te = 0, ie = N - 1, b = -1e18;
    for (let j = 0; j < J; j++) for (let t = 0; t <= n; t++) { const v = V[S1[j] * W + t] - LEAD * (n - t) - (j < J - 1 ? JUMP + 4 * (J - 1 - j) : 0); if (v > b) { b = v; te = t; ie = S1[j]; } }
    const path = [];
    for (let i = ie, t = te; i >= 0 && t >= 0;) {
      const s = BT[i * W + t];
      if (s < 0) break;
      path.push({ i, s, e: t, k: BK[i * W + t] });
      const p = BP[i * W + s], g = BG[i * W + s];
      if (p < 0) break;
      t = g >= 0 ? g : s; i = p;
    }
    return { score: b / n, path: path.reverse() };
  }

  /* chart = { bpm, beats, ev: [{ c, b: Zählzeiten, nc, root, bass, iv }], secs: [Index des ersten Akkords je Teil] }
     F = Chroma-Bilder (12 Werte, normiert), opt.db = Pegel je Bild (für Stille am Anfang und Ende). Rückgabe: Weg, Tempo, Tonart-Verschiebung, Änderungen je Akkord und Gütewerte. */
  A.run = function (F, chart, opt = {}) {
    const ev = chart.ev, n = F.length, half = chart.beats === 3 ? 3 : 2, T0 = 60 / chart.bpm;
    if (!ev.length || n < 100) return null;
    const S = stats(F, opt.db), tone = [];
    let best = null;
    for (let s = 0; s < 12; s++) { const C = emission(F, S, ev, s); tone.push([Math.max(...(opt.tempi || [1]).map(q => coarse(C, ev, n, T0 * q, half))), s, C]); }
    tone.sort((a, b) => b[0] - a[0]);
    for (const [, s, C] of tone.slice(0, 2)) for (const q of opt.tempi || [1]) { const r = search(C, ev, chart.secs, n, T0 * q, half); r.shift = s; r.C = C; r.T = T0 * q; if (!best || r.score > best.score) best = r; }
    // Tempo aus dem Ergebnis nachschätzen und noch zweimal suchen
    for (let q = 0; q < 2 && best.path.length; q++) {
      const rs = best.path.map(x => (x.e - x.s) / FPS / (ev[x.i].b + x.k * half)).sort((a, b) => a - b), T1 = best.T;
      const T = Math.max(T1 * 0.9, Math.min(T1 * 1.1, rs[rs.length >> 1] || T1)), r = search(best.C, ev, chart.secs, n, T, half);
      r.shift = best.shift; r.C = best.C; r.T = T; best = r;
    }
    const path = best.path;
    let len = 0, sum = 0;
    for (const x of path) { x.q = (best.C[x.i][x.e] - best.C[x.i][x.s]) / Math.max(1, x.e - x.s); len += x.e - x.s; sum += x.q * (x.e - x.s); }
    // Gleiche Teile (Strophe 1, 2, 3) stimmen gemeinsam ab. Geändert wird nur bei klarer Mehrheit, bei einer einzelnen
    // Messung nur, wenn der Akkord dort gut passt.
    const N = ev.length, J = chart.secs.length, sec = i => { let j = 0; while (j + 1 < J && chart.secs[j + 1] <= i) j++; return j; };
    const sig = chart.secs.map((x, j) => ev.slice(x, j + 1 < J ? chart.secs[j + 1] : N).map(e => e.c + e.b).join(' ')), votes = new Map(), k = new Array(N).fill(0);
    const vk = i => { const j = sec(i); return sig[j] + '#' + (i - chart.secs[j]); };
    for (const p of path) { const y = vk(p.i); if (!votes.has(y)) votes.set(y, []); votes.get(y).push(p); }
    let agree = 0, multi = 0;
    for (let i = 0; i < N; i++) {
      const v = votes.get(vk(i)) || [], w = {};
      let tot = 0, top = 0, bw = 0;
      for (const p of v) { const q = Math.max(0.05, p.q); w[p.k] = (w[p.k] || 0) + q; tot += q; }
      for (const y in w) if (w[y] > bw) { bw = w[y]; top = +y; }
      if (v.length >= 2) { multi++; agree += bw / tot; }
      if (top && (v.length >= 2 ? bw >= 0.6 * tot : v.length === 1 && v[0].q >= 1.2)) k[i] = top;
    }
    return { path, T: best.T, bpm: 60 / best.T, shift: best.shift, k, half,
      q: len ? sum / len : 0, cover: new Set(path.map(p => p.i)).size / N, changed: path.length ? path.filter(p => p.k).length / path.length : 1, agree: multi ? agree / multi : null };
  };
  /* ---------- Live: Akkorde finden, während das Video läuft ----------
     Dieselbe Suche, aber Bild für Bild nur vorwärts: Nach jedem Bild (0,1 s) steht fest, welcher Akkord des Song-Blatts
     gerade am wahrscheinlichsten klingt und wann er begonnen hat. Tonart und Tempo laufen als Annahmen mit, die schwachen
     fallen nach und nach weg. Den genauen Abgleich macht am Ende A.run über die ganze Aufnahme. */
  const LR = 1024;
  A.Live = class {
    constructor(chart, opt = {}) {
      const ev = this.ev = chart.ev, N = this.N = ev.length;
      this.half = chart.beats === 3 ? 3 : 2; this.n = 0; this.on = 0;
      this.secs = chart.secs.filter((x, j, a) => x < N && (j === 0 || x !== a[j - 1]));
      this.secEnd = this.secs.map((x, j) => (j + 1 < this.secs.length ? this.secs[j + 1] : N) - 1);
      this.secOf = new Int32Array(N);
      this.secs.forEach((x, j) => { for (let i = x; i <= this.secEnd[j]; i++) this.secOf[i] = j; });
      this.key = ev.map(e => (e.nc ? 'N' : e.root + '|' + e.iv.join(',') + '|' + e.bass));
      this.uniq = [...new Set(this.key)]; this.ki = this.key.map(k => this.uniq.indexOf(k));
      this.bg = TRI.map(([r, iv]) => tmpl(r, iv, r));
      // Tonart, in der die Aufnahme wahrscheinlich steht (Griffe plus Kapo), bekommt einen Vorsprung, Nachbarn einen kleinen
      const pr = [...new Set((opt.prior || []).map(x => ((x % 12) + 12) % 12))];
      this.bonus = sh => (pr.includes(sh) ? 9 : pr.some(x => { const d = Math.abs(x - sh); return d === 1 || d === 11; }) ? 4 : 0);
      const T0 = 60 / chart.bpm, shifts = opt.shifts || [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
      // Summen der Bewertung je Tonart und Akkord (Ringspeicher)
      this.cum = {};
      for (const sh of shifts) this.cum[sh] = this.uniq.map(() => new Float64Array(LR));
      this.hy = [];
      for (const q of opt.tempi || [0.955, 1, 1.045]) {
        const T = T0 * q, cand = candidates(ev, T, this.half, 4);
        // Kosten, wenn ein Akkord schon d Bilder klingt: der günstigste Abschluss, der noch möglich ist
        const hold = cand.map(c => { const m = Math.min(LR - 2, Math.max(...c.d)), h = new Float64Array(m + 2).fill(1e9); for (let x = 0; x < c.d.length; x++) if (c.d[x] <= m) h[c.d[x]] = Math.min(h[c.d[x]], c.c[x]); for (let d = m; d > 0; d--) h[d] = Math.min(h[d], h[d + 1]); h[0] = h[1]; return h; });
        for (const sh of shifts) this.hy.push({ sh, T, cand, hold, V: new Float64Array(N * LR).fill(-1e15), B: new Float64Array(N * LR).fill(-1e15), gap: new Float64Array(this.secs.length).fill(-1e15) });
      }
      this.lv = []; this.cur = null; this.ema = 0; this.hist = []; this.locked = false; this.keep = 0;
      this.start(null);
    }
    // Neu ansetzen, z. B. nach einem Sprung im Video. at = { i } : ungefähre Stelle, sonst offen
    start() {
      for (const h of this.hy) { h.V.fill(-1e15); h.B.fill(-1e15); h.gap.fill(-1e15); }
      for (const sh in this.cum) for (const c of this.cum[sh]) c.fill(0);
      this.n = 0; this.on = 0; this.cur = null; this.hist = []; this.ema = 0; this.locked = false; this.keep = 0;
      for (const h of this.hy) for (let i = 0; i < this.N; i++) if (this.secs.includes(i)) h.B[i * LR] = this.secOf[i] ? -(JUMP * 0.4) : 0;
    }
    push(F, db) {
      const N = this.N, n = ++this.n, at = n % LR, pr = (n - 1) % LR;
      // Stille erkennen: gegen den lautesten Pegel der letzten Zeit
      this.lv.push(db); if (this.lv.length > 300) this.lv.shift();
      const quiet = db !== undefined && db < Math.max(-68, Math.max(...this.lv) - 34);
      let m = 0, q = 0;
      if (!quiet) { for (const t of this.bg) { const s = D.dot(F, t); m += s; q += s * s; } m /= this.bg.length; q = Math.sqrt(Math.max(1e-4, q / this.bg.length - m * m)); this.on++; }
      for (const sh in this.cum) {
        const C = this.cum[sh];
        for (let u = 0; u < C.length; u++) {
          const k = this.uniq[u];
          let z;
          if (k === 'N') z = 0.3; else if (quiet) z = -0.8; else { const [r, iv, b] = k.split('|'), t = tmpl((+r + +sh) % 12, iv.split(',').map(Number), (+b + +sh) % 12); z = (D.dot(F, t) - m) / q; }
          C[u][at] = C[u][pr] + Math.max(-1.5, Math.min(2.4, z));
        }
      }
      for (const h of this.hy) {
        const C = this.cum[h.sh], V = h.V, B = h.B;
        for (let i = 0; i < N; i++) {
          const c = C[this.ki[i]], cd = h.cand[i], o = i * LR, ct = c[at];
          let b = -1e15;
          for (let x = 0; x < cd.d.length; x++) { const d = cd.d[x]; if (d > n || d >= LR - 1) continue; const s = (n - d) % LR, v = B[o + s] + ct - c[s] - cd.c[x]; if (v > b) b = v; }
          V[o + at] = b;
        }
        let top = -1e15;
        for (let j = 0; j < this.secs.length; j++) { const v = V[this.secEnd[j] * LR + at]; if (v > top) top = v; h.gap[j] = v - GAP_IN > h.gap[j] + GAP ? v - GAP_IN : h.gap[j] + GAP; }
        for (let i = 0; i < N; i++) {
          const o = i * LR + at, j = this.secOf[i];
          if (i !== this.secs[j]) { B[o] = V[(i - 1) * LR + at]; continue; }
          let b = -LEAD * n - (j ? JUMP + 4 * j : 0);
          if (j) b = Math.max(b, V[(i - 1) * LR + at], h.gap[j - 1]);
          B[o] = Math.max(b, top - JUMP);
        }
      }
      if (n % 2 === 0) this.pick();
      return this.cur;
    }
    // Beste laufende Stelle: Akkord i, begonnen vor d Bildern
    best(h) {
      const N = this.N, n = this.n, at = n % LR, C = this.cum[h.sh];
      let v = -1e15, bi = -1, bd = 0;
      for (let i = 0; i < N; i++) {
        const c = C[this.ki[i]], o = i * LR, ho = h.hold[i], m = Math.min(ho.length - 2, n, LR - 2), ct = c[at];
        for (let d = 1; d <= m; d++) { const s = (n - d) % LR, x = h.B[o + s] + ct - c[s] - ho[d]; if (x > v) { v = x; bi = i; bd = d; } }
      }
      return { i: bi, s: n - bd, v: v + this.bonus(h.sh) };
    }
    pick() {
      const L = this.hy.map(h => Object.assign({ h }, this.best(h))).sort((a, b) => b.v - a.v);
      // Schwache Annahmen nach und nach fallen lassen
      const want = this.on > 260 ? 2 : this.on > 160 ? 6 : this.on > 90 ? 14 : 99;
      if (this.hy.length > want) { this.hy = L.slice(0, want).map(x => x.h); const use = new Set(this.hy.map(h => String(h.sh))); for (const sh in this.cum) if (!use.has(sh)) delete this.cum[sh]; }
      const b = L[0], p = this.cur;
      if (!b || b.i < 0) return;
      const C = this.cum[b.h.sh], c = C && C[this.ki[b.i]], back = Math.min(2, this.n), z = c ? (c[this.n % LR] - c[(this.n - back) % LR]) / back : 0;
      this.ema += (z - this.ema) * 0.045;
      if (!p || p.i !== b.i || Math.abs(p.s - b.s) > 6) { this.hist.push({ i: b.i, s: b.s, at: this.n }); if (this.hist.length > 40) this.hist.shift(); }
      this.keep = p && p.sh === b.h.sh ? this.keep + 2 : 0;
      const nb = this.ev[b.i].b, alt = L.find(x => x.h.sh !== b.h.sh);
      this.cur = { i: b.i, s: b.s, T: b.h.T, sh: b.h.sh, end: b.s + nb * b.h.T * FPS, margin: alt ? b.v - alt.v : 99, q: this.ema };
      // Eingerastet: Tonart steht seit fünf Sekunden klar fest, die Akkorde passen, und mindestens zwei Wechsel kamen wie erwartet
      const good = this.keep >= 50 && this.cur.margin > 6 && this.ema > 0.75 && this.changes() >= 2;
      if (good) this.locked = true; else if (this.locked && this.ema < 0.15) this.locked = false;
    }
    // Wie viele der letzten Wechsel gingen im Song-Blatt genau einen Akkord weiter?
    changes() { let k = 0; for (let x = this.hist.length - 1; x > 0; x--) { const a = this.hist[x - 1].i, b = this.hist[x].i; if (b === a) continue; if (b === a + 1) k++; else break; } return k; }
  };

  // Verlässlich? Ein falscher Song passt zwar irgendwie, braucht dafür aber viele Änderungen, lässt Teile aus, und gleiche
  // Teile widersprechen sich. Schwellen an erzeugten Aufnahmen bestimmt (Lautsprecher, Hall, lauter Gesang).
  A.trust = r => !!r && r.q >= 1.1 && r.cover >= 0.7 && r.changed <= 0.45 && (r.agree === null || r.agree >= 0.75);
  // Nicht sicher, aber brauchbar: reicht, um die Akkorde über ein Video zu legen, nicht um das Song-Blatt zu ändern.
  // In erzeugten Aufnahmen lagen hier alle abgelehnten richtigen Songs (4 von 44, im Schnitt 82 % der Längen richtig)
  // und 6 % der falschen Songs.
  A.maybe = r => !!r && r.q >= 1.3 && r.cover >= 0.7 && r.changed <= 0.5 && (r.agree === null || r.agree >= 0.65);

  if (typeof module !== 'undefined' && module.exports) module.exports = A;
  else root.GTAlign = A;
})(typeof self !== 'undefined' ? self : this);
