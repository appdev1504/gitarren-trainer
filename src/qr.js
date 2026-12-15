/* GuitarPal · QR-Code als SVG, ohne fremde Bibliothek.
   Byte-Modus (UTF-8), Fehlerkorrektur M (15 % des Codes dürfen fehlen), Version 1–10 (bis 213 Bytes).
   Aufbau nach ISO/IEC 18004: Daten → Reed-Solomon-Blöcke → verschränkt → Zickzack ins Raster → beste Maske. */
(function (root) {
  'use strict';
  // Stufe M je Version: [Fehlerkorrektur-Codewörter pro Block, [Blöcke, Datencodewörter pro Block], …]
  const ECM = [null,
    [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]],
    [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]]];
  const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];
  const dataCw = v => ECM[v].slice(1).reduce((a, [nb, nd]) => a + nb * nd, 0);

  /* ---------- Reed-Solomon über GF(256), Polynom 0x11D ---------- */
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
  function rsGen(n) { // (x − α⁰)(x − α¹)…, höchster Koeffizient zuerst
    let g = [1];
    for (let i = 0; i < n; i++) {
      const ng = new Array(g.length + 1).fill(0);
      for (let j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]); }
      g = ng;
    }
    return g;
  }
  function rsRem(data, n) {
    const g = rsGen(n), r = data.concat(new Array(n).fill(0));
    for (let i = 0; i < data.length; i++) {
      const c = r[i];
      if (c) for (let j = 0; j < g.length; j++) r[i + j] ^= mul(g[j], c);
    }
    return r.slice(data.length);
  }

  /* ---------- Daten → Codewörter ---------- */
  function codewords(text) {
    const bytes = Array.from(new TextEncoder().encode(String(text)));
    let ver = 1;
    while (ver <= 10 && bytes.length * 8 > dataCw(ver) * 8 - 4 - (ver < 10 ? 8 : 16)) ver++;
    if (ver > 10) return null;
    const dc = dataCw(ver), bits = [];
    const put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
    put(4, 4); // Byte-Modus
    put(bytes.length, ver < 10 ? 8 : 16);
    for (const b of bytes) put(b, 8);
    put(0, Math.min(4, dc * 8 - bits.length)); // Abschluss
    while (bits.length % 8) bits.push(0);
    const cw = [];
    for (let i = 0; i < bits.length; i += 8) cw.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));
    for (let p = 0; cw.length < dc; p++) cw.push(p % 2 ? 0x11 : 0xec); // Füllbytes
    const [ec, ...groups] = ECM[ver], blocks = [];
    let k = 0;
    for (const [nb, nd] of groups) for (let b = 0; b < nb; b++) { const d = cw.slice(k, k + nd); k += nd; blocks.push({ d, e: rsRem(d, ec) }); }
    const out = [], maxD = Math.max(...blocks.map(b => b.d.length));
    for (let i = 0; i < maxD; i++) for (const b of blocks) if (i < b.d.length) out.push(b.d[i]);
    for (let i = 0; i < ec; i++) for (const b of blocks) out.push(b.e[i]);
    return { ver, cw: out };
  }

  /* ---------- Raster ---------- */
  const MASKS = [
    (r, c) => (r + c) % 2 === 0,
    r => r % 2 === 0,
    (r, c) => c % 3 === 0,
    (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0,
    (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
    (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0,
    (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0
  ];
  function base(ver, cw) {
    const n = ver * 4 + 17;
    const m = Array.from({ length: n }, () => new Array(n).fill(false));
    const fn = Array.from({ length: n }, () => new Array(n).fill(false));
    const set = (r, c, v) => { m[r][c] = v; fn[r][c] = true; };
    // Suchmuster mit hellem Rand
    for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]]) {
      for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
        const rr = r0 + r, cc = c0 + c;
        if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
        const ring = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6);
        set(rr, cc, ring || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
      }
    }
    // Taktlinien
    for (let i = 8; i < n - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
    // Ausrichtungsmuster (nicht an den drei Ecken mit Suchmuster)
    const al = ALIGN[ver], last = al.length - 1;
    al.forEach((r, i) => al.forEach((c, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
      for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
    }));
    // Formatbereiche reservieren (werden pro Maske beschrieben), dunkles Modul
    for (let i = 0; i < 9; i++) { if (!fn[8][i]) set(8, i, false); if (!fn[i][8]) set(i, 8, false); }
    for (let i = 0; i < 8; i++) { if (!fn[8][n - 1 - i]) set(8, n - 1 - i, false); if (!fn[n - 1 - i][8]) set(n - 1 - i, 8, false); }
    set(n - 8, 8, true);
    // Versionsinformation ab Version 7
    if (ver >= 7) {
      let rem = ver;
      for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
      const bits = (ver << 12) | rem;
      for (let i = 0; i < 18; i++) {
        const v = ((bits >>> i) & 1) === 1, a = n - 11 + (i % 3), b = Math.floor(i / 3);
        set(b, a, v); set(a, b, v);
      }
    }
    // Daten im Zickzack, von unten rechts nach oben, Spalte 6 auslassen
    let bit = 0;
    for (let right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < n; vert++) {
        for (let j = 0; j < 2; j++) {
          const c = right - j, r = ((right + 1) & 2) === 0 ? n - 1 - vert : vert;
          if (fn[r][c]) continue;
          m[r][c] = bit < cw.length * 8 && ((cw[bit >>> 3] >>> (7 - (bit & 7))) & 1) === 1;
          bit++;
        }
      }
    }
    return { n, m, fn };
  }
  function format(m, n, mask) {
    const data = mask; // Stufe M = 00
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const bits = ((data << 10) | rem) ^ 0x5412, g = i => ((bits >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) m[i][8] = g(i);
    m[7][8] = g(6); m[8][8] = g(7); m[8][7] = g(8);
    for (let i = 9; i < 15; i++) m[8][14 - i] = g(i);
    for (let i = 0; i < 8; i++) m[8][n - 1 - i] = g(i);
    for (let i = 8; i < 15; i++) m[n - 15 + i][8] = g(i);
    m[n - 8][8] = true;
  }
  // Strafpunkte nach Norm: lange Läufe, 2×2-Blöcke, suchmusterähnliche Folgen, Hell-Dunkel-Verhältnis
  function penalty(m, n) {
    let p = 0, dark = 0;
    const line = get => {
      let run = 1, s = 0;
      for (let i = 1; i < n; i++) {
        if (get(i) === get(i - 1)) { run++; if (run === 5) s += 3; else if (run > 5) s++; } else run = 1;
      }
      for (let i = 0; i + 11 <= n; i++) {
        const a = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0].every((v, k) => get(i + k) === !!v), b = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1].every((v, k) => get(i + k) === !!v);
        if (a || b) s += 40;
      }
      return s;
    };
    for (let r = 0; r < n; r++) { p += line(c => m[r][c]); p += line(rr => m[rr][r]); }
    for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) { const v = m[r][c]; if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) p += 3; }
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (m[r][c]) dark++;
    p += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
    return p;
  }
  function matrix(text) {
    const q = codewords(text);
    if (!q) return null;
    const { n, m, fn } = base(q.ver, q.cw);
    let best = null, bestP = Infinity;
    MASKS.forEach((f, k) => {
      const t = m.map((row, r) => row.map((v, c) => (fn[r][c] ? v : v !== f(r, c))));
      format(t, n, k);
      const p = penalty(t, n);
      if (p < bestP) { bestP = p; best = t; }
    });
    return best;
  }
  function svg(text, opt = {}) {
    const q = matrix(text);
    if (!q) return '';
    const n = q.length, b = opt.border === undefined ? 4 : opt.border, size = n + 2 * b;
    let d = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n;) {
        if (!q[r][c]) { c++; continue; }
        let w = 1;
        while (c + w < n && q[r][c + w]) w++;
        d += `M${c + b} ${r + b}h${w}v1h-${w}z`;
        c += w;
      }
    }
    const lab = String(opt.label || 'QR-Code').replace(/[<&"]/g, '');
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" class="qr" role="img" aria-label="${lab}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }

  const api = { matrix, svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GTQR = api;
})(typeof self !== 'undefined' ? self : this);
