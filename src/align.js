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
  // Verlässlich? Ein falscher Song passt zwar irgendwie, braucht dafür aber viele Änderungen, lässt Teile aus, und gleiche
  // Teile widersprechen sich. Schwellen an erzeugten Aufnahmen bestimmt (Lautsprecher, Hall, lauter Gesang).
  A.trust = r => !!r && r.q >= 1.1 && r.cover >= 0.7 && r.changed <= 0.45 && (r.agree === null || r.agree >= 0.75);

  if (typeof module !== 'undefined' && module.exports) module.exports = A;
  else root.GTAlign = A;
})(typeof self !== 'undefined' ? self : this);
