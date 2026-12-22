/* GuitarPal · Akkordlehre und Griffbibliothek */
(function (root) {
  'use strict';

  const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11, H: 11 };
  const STRING_MIDI = [40, 45, 50, 55, 59, 64];
  const STRING_NAMES = ['E', 'A', 'D', 'G', 'B', 'e'];

  // Längste Schreibweise zuerst
  const QUAL = [
    ['maj9', [0, 4, 7, 11, 2]], ['maj7', [0, 4, 7, 11]], ['Maj7', [0, 4, 7, 11]], ['M7', [0, 4, 7, 11]], ['Δ7', [0, 4, 7, 11]],
    ['m7b5', [0, 3, 6, 10]], ['mMaj7', [0, 3, 7, 11]], ['madd9', [0, 3, 7, 2]], ['min7', [0, 3, 7, 10]], ['m11', [0, 3, 7, 10, 5]],
    ['m9', [0, 3, 7, 10, 2]], ['m7', [0, 3, 7, 10]], ['m6', [0, 3, 7, 9]], ['min', [0, 3, 7]], ['mi', [0, 3, 7]], ['m', [0, 3, 7]], ['-', [0, 3, 7]],
    ['7sus4', [0, 5, 7, 10]], ['7sus2', [0, 2, 7, 10]], ['7sus', [0, 5, 7, 10]], ['sus4', [0, 5, 7]], ['sus2', [0, 2, 7]], ['sus', [0, 5, 7]],
    ['add9', [0, 4, 7, 2]], ['add2', [0, 4, 7, 2]], ['add4', [0, 4, 5, 7]], ['dim7', [0, 3, 6, 9]], ['dim', [0, 3, 6]], ['°', [0, 3, 6]],
    ['aug', [0, 4, 8]], ['+', [0, 4, 8]], ['13', [0, 4, 7, 10, 9]], ['11', [0, 4, 7, 10, 5]], ['9', [0, 4, 7, 10, 2]], ['7', [0, 4, 7, 10]],
    ['69', [0, 4, 7, 9, 2]], ['6', [0, 4, 7, 9]], ['5', [0, 7]], ['maj', [0, 4, 7]], ['M', [0, 4, 7]], ['', [0, 4, 7]]
  ];
  const CHORD_RE = /^([A-H])(#|b|♯|♭)?([^/\s]*)(?:\/([A-H])(#|b|♯|♭)?)?$/;

  function noteIndex(letter, acc) {
    let n = NOTE[letter];
    if (acc === '#' || acc === '♯') n += 1;
    if (acc === 'b' || acc === '♭') n -= 1;
    return (n + 12) % 12;
  }

  // Mini-Griffe tragen ein * am Ende ("G*" = Mini-G). Klingen wie der Akkord ohne *.
  const isMini = sym => /\*$/.test(String(sym || ''));
  const fullOf = sym => String(sym || '').replace(/\*$/, '');
  // Übungs-Symbole ohne Akkordnamen: alle Saiten leer = E A D G B E (klingt als Em11)
  const ALIAS = { Leersaiten: 'Em11' };

  // "F#m7/C#" → {root, bass, intervals, pcs, name}
  // Dieselben Akkordnamen kommen tausendfach vor: einmal zerlegen, danach nur noch eine Kopie ausgeben
  const parsed = new Map();
  function parseChord(sym) {
    if (!parsed.has(sym)) parsed.set(sym, readChord(sym));
    const c = parsed.get(sym);
    return c && Object.assign({}, c, { iv: c.iv.slice(), pcs: c.pcs.slice() });
  }
  function readChord(sym) {
    if (!sym) return null;
    let s = String(sym).trim().replace(/[()]/g, '');
    if (ALIAS[s]) { const a = parseChord(ALIAS[s]); return a && Object.assign(a, { sym: s }); }
    const mini = isMini(s);
    if (mini) s = s.slice(0, -1);
    const m = CHORD_RE.exec(s);
    if (!m) return null;
    const root = noteIndex(m[1], m[2]);
    let q = m[3] || '';
    let iv = null, rest = q;
    for (const [k, v] of QUAL) {
      if (q.startsWith(k)) {
        rest = q.slice(k.length);
        if (rest === '' || /^(add\d+|\d+|b\d+|#\d+|sus\d?)*$/.test(rest)) { iv = v.slice(); break; }
      }
    }
    if (!iv) return null;
    // Zusätze wie "add9" hinter einer Qualität
    const adds = rest.match(/add(\d+)/g) || [];
    for (const a of adds) {
      const d = +a.slice(3), map = { 2: 2, 4: 5, 6: 9, 9: 2, 11: 5, 13: 9 };
      if (map[d] !== undefined && !iv.includes(map[d])) iv.push(map[d]);
    }
    const bass = m[4] ? noteIndex(m[4], m[5]) : root;
    const pcs = [...new Set(iv.map(i => (root + i) % 12))];
    if (!pcs.includes(bass)) pcs.push(bass);
    return { root, bass, iv, pcs, minor: iv.includes(3) && !iv.includes(4), sym: s, mini };
  }

  function chordKey(pcs) { return [...new Set(pcs)].sort((a, b) => a - b).join(','); }

  function transposeSym(sym, semis, preferFlat) {
    const p = /^([A-H])(#|b|♯|♭)?([^/\s]*)(?:\/([A-H])(#|b|♯|♭)?)?$/.exec(sym.trim());
    if (!p || !semis) return sym;
    const names = preferFlat ? FLATS : SHARPS;
    const r = names[(noteIndex(p[1], p[2]) + semis + 120) % 12];
    const b = p[4] ? '/' + names[(noteIndex(p[4], p[5]) + semis + 120) % 12] : '';
    return r + (p[3] || '') + b;
  }

  /* ---------- Griffbibliothek: Saiten tief E → hoch e, -1 = nicht spielen ---------- */
  // f = Bünde, g = Finger (0 leer, 1 Zeige, 2 Mittel, 3 Ring, 4 kleiner, 5 Daumen), b = Barré [Bund, von Saite, bis Saite]
  const SHAPES = {
    'C':     { f: [-1, 3, 2, 0, 1, 0], g: [0, 3, 2, 0, 1, 0] },
    'C7':    { f: [-1, 3, 2, 3, 1, 0], g: [0, 3, 2, 4, 1, 0] },
    'Cadd9': { f: [-1, 3, 2, 0, 3, 3], g: [0, 2, 1, 0, 3, 4] },
    'Cmaj7': { f: [-1, 3, 2, 0, 0, 0], g: [0, 3, 2, 0, 0, 0] },
    'D':     { f: [-1, -1, 0, 2, 3, 2], g: [0, 0, 0, 1, 3, 2] },
    'Dm':    { f: [-1, -1, 0, 2, 3, 1], g: [0, 0, 0, 2, 3, 1] },
    'D7':    { f: [-1, -1, 0, 2, 1, 2], g: [0, 0, 0, 2, 1, 3] },
    'Dsus4': { f: [-1, -1, 0, 2, 3, 3], g: [0, 0, 0, 1, 3, 4] },
    'Dsus2': { f: [-1, -1, 0, 2, 3, 0], g: [0, 0, 0, 1, 3, 0] },
    'D/F#':  { f: [2, -1, 0, 2, 3, 2], g: [5, 0, 0, 1, 3, 2] },
    'E':     { f: [0, 2, 2, 1, 0, 0], g: [0, 2, 3, 1, 0, 0] },
    'Em':    { f: [0, 2, 2, 0, 0, 0], g: [0, 2, 3, 0, 0, 0] },
    'E7':    { f: [0, 2, 0, 1, 0, 0], g: [0, 2, 0, 1, 0, 0] },
    'Em7':   { f: [0, 2, 2, 0, 3, 0], g: [0, 1, 2, 0, 3, 0] },
    'F':     { f: [-1, -1, 3, 2, 1, 1], g: [0, 0, 3, 2, 1, 1], b: [1, 4, 5] },
    'Fmaj7': { f: [-1, -1, 3, 2, 1, 0], g: [0, 0, 3, 2, 1, 0] },
    'G':     { f: [3, 2, 0, 0, 0, 3], g: [2, 1, 0, 0, 0, 3] },
    'G7':    { f: [3, 2, 0, 0, 0, 1], g: [3, 2, 0, 0, 0, 1] },
    'G/B':   { f: [-1, 2, 0, 0, 0, 3], g: [0, 1, 0, 0, 0, 3] },
    'A':     { f: [-1, 0, 2, 2, 2, 0], g: [0, 0, 1, 2, 3, 0] },
    'Am':    { f: [-1, 0, 2, 2, 1, 0], g: [0, 0, 2, 3, 1, 0] },
    'A7':    { f: [-1, 0, 2, 0, 2, 0], g: [0, 0, 2, 0, 3, 0] },
    'Am7':   { f: [-1, 0, 2, 0, 1, 0], g: [0, 0, 2, 0, 1, 0] },
    'Asus2': { f: [-1, 0, 2, 2, 0, 0], g: [0, 0, 1, 2, 0, 0] },
    'Asus4': { f: [-1, 0, 2, 2, 3, 0], g: [0, 0, 1, 2, 3, 0] },
    'B7':    { f: [-1, 2, 1, 2, 0, 2], g: [0, 2, 1, 3, 0, 4] },
    'Bm':    { f: [-1, 2, 4, 4, 3, 2], g: [0, 1, 3, 4, 2, 1], b: [2, 1, 5] },
    'F#m':   { f: [2, 4, 4, 2, 2, 2], g: [1, 3, 4, 1, 1, 1], b: [2, 0, 5] },
    'Bm7':   { f: [-1, 2, 0, 2, 0, 2], g: [0, 1, 0, 2, 0, 3] },
    'Dm7':   { f: [-1, -1, 0, 2, 1, 1], g: [0, 0, 0, 2, 1, 1], b: [1, 4, 5] },
    'Dmaj7': { f: [-1, -1, 0, 2, 2, 2], g: [0, 0, 0, 1, 2, 3] },
    'Gmaj7': { f: [3, 2, 0, 0, 0, 2], g: [3, 2, 0, 0, 0, 1] },
    'G6':    { f: [3, 2, 0, 0, 0, 0], g: [2, 1, 0, 0, 0, 0] },
    'D6':    { f: [-1, -1, 0, 2, 0, 2], g: [0, 0, 0, 1, 0, 2] },
    'Esus4': { f: [0, 2, 2, 2, 0, 0], g: [0, 2, 3, 4, 0, 0] },
    'A7sus4':{ f: [-1, 0, 2, 0, 3, 0], g: [0, 0, 2, 0, 3, 0] },
    'Gsus4': { f: [3, 3, 0, 0, 1, 3], g: [2, 3, 0, 0, 1, 4] },
    'Gsus2': { f: [3, 0, 0, 2, 3, 3], g: [2, 0, 0, 1, 3, 4] },
    'Csus2': { f: [-1, 3, 0, 0, 1, 3], g: [0, 3, 0, 0, 1, 4] },
    'F#7':   { f: [2, 4, 2, 3, 2, 2], g: [1, 3, 1, 2, 1, 1], b: [2, 0, 5] },
    'C#m':   { f: [-1, 4, 6, 6, 5, 4], g: [0, 1, 3, 4, 2, 1], b: [4, 1, 5] },
    'G#m':   { f: [4, 6, 6, 4, 4, 4], g: [1, 3, 4, 1, 1, 1], b: [4, 0, 5] },
    'B':     { f: [-1, 2, 4, 4, 4, 2], g: [0, 1, 2, 3, 4, 1], b: [2, 1, 5] },
    'Bb':    { f: [-1, 1, 3, 3, 3, 1], g: [0, 1, 2, 3, 4, 1], b: [1, 1, 5] },
    // Slash-Akkorde, wie man sie in Country-Songs greift
    'C/G':   { f: [3, 3, 2, 0, 1, 0], g: [3, 4, 2, 0, 1, 0] },
    'C/B':   { f: [-1, 2, 2, 0, 1, 0], g: [0, 2, 3, 0, 1, 0] },
    'C/D':   { f: [-1, -1, 0, 0, 1, 0], g: [0, 0, 0, 0, 1, 0] },
    'C/E':   { f: [0, 3, 2, 0, 1, 0], g: [0, 3, 2, 0, 1, 0] },
    'Am/G':  { f: [3, 0, 2, 2, 1, 0], g: [4, 0, 2, 3, 1, 0] },
    'G/F#':  { f: [2, -1, 0, 0, 3, 3], g: [1, 0, 0, 0, 3, 4] },
    'G/D':   { f: [-1, -1, 0, 0, 0, 3], g: [0, 0, 0, 0, 0, 3] },
    'E7/G#': { f: [4, -1, 0, 1, 0, 0], g: [4, 0, 0, 1, 0, 0] },
    'D/A':   { f: [-1, 0, 0, 2, 3, 2], g: [0, 0, 0, 1, 3, 2] },
    'F/C':   { f: [-1, 3, 3, 2, 1, 1], g: [0, 3, 4, 2, 1, 1], b: [1, 4, 5] },
    'A/C#':  { f: [-1, 4, 2, 2, 2, 0], g: [0, 4, 1, 2, 3, 0] },
    'A/E':   { f: [0, 0, 2, 2, 2, 0], g: [0, 0, 1, 2, 3, 0] },
    'Em/D':  { f: [-1, -1, 0, 0, 0, 0], g: [0, 0, 0, 0, 0, 0] },
    // Mini-Griffe für den Einstieg: ein oder zwei Finger, meist nur die vier dünnen Saiten.
    // Jeder ist ein Teil des vollen Griffs, die fehlenden Finger kommen später dazu.
    'G*':    { f: [-1, -1, 0, 0, 0, 3], g: [0, 0, 0, 0, 0, 3] },
    'C*':    { f: [-1, -1, 0, 0, 1, 0], g: [0, 0, 0, 0, 1, 0] },
    'D*':    { f: [-1, -1, 0, 2, 3, 0], g: [0, 0, 0, 1, 3, 0] },
    'Am*':   { f: [-1, 0, 2, 0, 1, 0], g: [0, 0, 2, 0, 1, 0] },
    'E*':    { f: [-1, -1, 2, 1, 0, 0], g: [0, 0, 3, 1, 0, 0] },
    'A*':    { f: [-1, 0, 2, 2, 0, 0], g: [0, 0, 1, 2, 0, 0] },
    'G7*':   { f: [-1, -1, 0, 0, 0, 1], g: [0, 0, 0, 0, 0, 1] },
    'Leersaiten': { f: [0, 0, 0, 0, 0, 0], g: [0, 0, 0, 0, 0, 0] }
  };
  // Voller Griff → Mini-Griff (Em hat ohnehin nur zwei Finger)
  const MINI = { G: 'G*', C: 'C*', D: 'D*', Am: 'Am*', E: 'E*', A: 'A*', G7: 'G7*' };

  // Barrégriffe für alles, was nicht in der Bibliothek steht (E- und A-Form)
  const E_FORMS = { maj: [0, 2, 2, 1, 0, 0], min: [0, 2, 2, 0, 0, 0], '7': [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0], sus4: [0, 2, 2, 2, 0, 0] };
  const A_FORMS = { maj: [null, 0, 2, 2, 2, 0], min: [null, 0, 2, 2, 1, 0], '7': [null, 0, 2, 0, 2, 0], m7: [null, 0, 2, 0, 1, 0], sus4: [null, 0, 2, 2, 3, 0], sus2: [null, 0, 2, 2, 0, 0], maj7: [null, 0, 2, 1, 2, 0] };
  const E_FING = { maj: [1, 3, 4, 2, 1, 1], min: [1, 3, 4, 1, 1, 1], '7': [1, 3, 1, 2, 1, 1], m7: [1, 3, 1, 1, 1, 1], sus4: [1, 3, 4, 4, 1, 1] };
  const A_FING = { maj: [0, 1, 3, 3, 3, 1], min: [0, 1, 3, 4, 2, 1], '7': [0, 1, 3, 1, 4, 1], m7: [0, 1, 3, 1, 2, 1], sus4: [0, 1, 2, 3, 4, 1], sus2: [0, 1, 3, 4, 1, 1], maj7: [0, 1, 3, 2, 4, 1] };

  function formOf(ch) {
    const k = chordKey(ch.iv.map(i => i % 12));
    const map = { '0,4,7': 'maj', '0,3,7': 'min', '0,4,7,10': '7', '0,3,7,10': 'm7', '0,5,7': 'sus4', '0,2,7': 'sus2', '0,4,7,11': 'maj7' };
    return map[k] || null; // unbekannte Form → Griff-Finder
  }

  function barreShape(ch) {
    if (!formOf(ch)) return null;
    const opts = [];
    const mk = (forms, fings, rootStr, low) => {
      const r = (ch.root - rootStr + 12) % 12; // Bund des Grundtons
      const form = forms[formOf(ch)];
      if (!form) return;
      const f = form.map(x => x === null ? -1 : x + r);
      let g = fings[formOf(ch)].slice(), b = [r, low, 5];
      if (r === 0) { g = g.map((x, i) => (form[i] === null || form[i] === 0) ? 0 : Math.max(1, x - 1)); b = null; }
      opts.push({ r, f, g, b });
    };
    mk(E_FORMS, E_FING, 4, 0);
    mk(A_FORMS, A_FING, 9, 1);
    if (!opts.length) return null;
    opts.sort((a, b) => a.r - b.r);
    const o = opts[0];
    return { f: o.f, g: o.g, b: o.b, barre: !!o.b };
  }

  /* Griff-Finder: sucht für jeden Akkord (auch Slash-Akkorde) einen spielbaren Griff.
     Regeln: tiefster Ton = Bass, alle wichtigen Akkordtöne drin (Quinte darf fehlen),
     max. 4 Bünde Spannweite, max. 4 Finger (oder Barré + 3), möglichst viele Saiten, tiefe Lage. */
  const pcOfNote = m => ((m % 12) + 12) % 12;
  function findShape(ch, prefer) {
    const need = new Set(ch.pcs), essential = new Set([ch.root, ch.bass]);
    for (const i of ch.iv) if (i % 12 !== 7) essential.add((ch.root + i) % 12);
    const minStrings = ch.pcs.length <= 2 ? 3 : 4;
    let best = null, bestScore = Infinity;
    const cur = new Array(6);
    const evaluate = () => {
      const fr = cur;
      let low = -1, high = -1, sounded = 0;
      for (let s = 0; s < 6; s++) if (fr[s] >= 0) { if (low < 0) low = s; high = s; sounded++; }
      if (sounded < minStrings) return;
      let interior = 0;
      for (let s = low; s <= high; s++) if (fr[s] < 0) interior++;
      if (interior > 1) return;
      const trailing = 5 - high;
      if (trailing > 1) return;
      const got = new Set();
      for (let s = 0; s < 6; s++) if (fr[s] >= 0) got.add(pcOfNote(STRING_MIDI[s] + fr[s]));
      for (const e of essential) if (!got.has(e)) return;
      let minF = 99, maxF = 0, fretted = 0;
      for (let s = 0; s < 6; s++) if (fr[s] > 0) { fretted++; minF = Math.min(minF, fr[s]); maxF = Math.max(maxF, fr[s]); }
      if (fretted && maxF - minF > 3) return;
      let barre = null, fingers = fretted;
      if (fretted > 4) {
        let bl = -1;
        for (let s = 0; s < 6; s++) if (fr[s] === minF) { bl = s; break; }
        for (let s = bl; s < 6; s++) if (fr[s] < minF) return; // leere/gedämpfte Saite unter dem Barré
        const rest = fr.filter((f, s) => s >= bl ? f > minF : f > 0).length;
        if (rest > 3) return;
        barre = [minF, bl, 5];
        fingers = rest + 1;
      }
      let score = (fretted ? minF : 0) * 1.3 + (6 - sounded) * 1.3 + interior * 3 + trailing * 2 + fingers * 0.6 + (barre ? 3 : 0) + (fretted ? (maxF - minF) * 0.7 : 0);
      let opens = 0;
      for (let s = 0; s < 6; s++) if (fr[s] === 0) opens++;
      if (opens && maxF >= 5) score += 3; // leere Saiten zu hoher Lage: unbequem
      if (!barre) { // gleicher Bund weit auseinander, ohne Barré möglich → Streckung
        for (let a = 0; a < 6; a++) for (let b = a + 2; b < 6; b++) if (fr[a] > 0 && fr[a] === fr[b]) { let open = false; for (let m = a + 1; m < b; m++) if (fr[m] <= 0) open = true; if (open) score += 1.5; }
      }
      if (!got.has((ch.root + 7) % 12) && need.has((ch.root + 7) % 12)) score += 1;
      if (low >= 2) score += 1.5;
      if (prefer) for (let s = 0; s < 6; s++) if (prefer[s] === fr[s] && fr[s] !== -1) score -= 0.9;
      if (score < bestScore) { bestScore = score; best = { f: fr.slice(), barre }; }
    };
    for (let base = 1; base <= 9; base++) {
      const opts = [];
      for (let s = 0; s < 6; s++) {
        const o = [-1];
        if (base <= 3 && need.has(pcOfNote(STRING_MIDI[s]))) o.push(0);
        for (let f = base; f <= base + 3; f++) if (need.has(pcOfNote(STRING_MIDI[s] + f))) o.push(f);
        opts.push(o);
      }
      const rec = (s, started) => {
        if (s === 6) { evaluate(); return; }
        for (const v of opts[s]) {
          if (!started && v >= 0 && pcOfNote(STRING_MIDI[s] + v) !== ch.bass) continue; // tiefster Ton muss der Bass sein
          if (!started && v < 0 && s >= 3) continue; // spätestens die G-Saite muss klingen
          cur[s] = v;
          rec(s + 1, started || v >= 0);
        }
      };
      rec(0, false);
    }
    if (!best) return null;
    // Finger verteilen
    const f = best.f, g = [0, 0, 0, 0, 0, 0];
    const order = [];
    for (let s = 0; s < 6; s++) if (f[s] > 0 && !(best.barre && f[s] === best.barre[0] && s >= best.barre[1])) order.push(s);
    order.sort((a, b) => f[a] - f[b] || a - b);
    let next = best.barre ? 2 : 1;
    if (best.barre) for (let s = best.barre[1]; s < 6; s++) if (f[s] === best.barre[0]) g[s] = 1;
    for (const s of order) g[s] = next++;
    return { f, g, b: best.barre, found: true, score: bestScore };
  }

  const shapeCache = new Map();
  // Griff für ein Akkordsymbol: Bibliothek → Barré-Form (bis 5. Bund) → Griff-Finder
  function shapeFor(sym) {
    const s = String(sym || '').trim();
    if (shapeCache.has(s)) return shapeCache.get(s);
    const r = shapeFor0(s);
    shapeCache.set(s, r);
    return r;
  }
  function shapeFor0(s) {
    if (SHAPES[s]) return { ...SHAPES[s], name: s };
    const ch = parseChord(s);
    if (!ch) return null;
    // Gleichklingender Name in der Bibliothek (z. B. "Gmaj" → "G", "Emin" → "Em")
    for (const [n, sh] of Object.entries(SHAPES)) {
      const c2 = parseChord(n);
      if (c2 && c2.root === ch.root && c2.bass === ch.bass && chordKey(c2.pcs) === chordKey(ch.pcs)) return { ...sh, name: n };
    }
    if (ch.bass !== ch.root) {
      const baseSym = s.split('/')[0], base = SHAPES[baseSym] || shapeFor(baseSym);
      const fs = findShape(ch, base && base.f);
      return fs ? { ...fs, name: s } : (base ? { ...base, name: s } : null);
    }
    const b = barreShape(ch);
    if (b && (!b.b || b.b[0] <= 5)) return { ...b, name: s };
    const fs = findShape(ch);
    if (fs) return { ...fs, name: s };
    return b ? { ...b, name: s } : null;
  }

  function shapeMidi(shape, capo = 0) {
    const out = [];
    shape.f.forEach((fr, i) => { if (fr >= 0) out.push(STRING_MIDI[i] + fr + capo); });
    return out;
  }

  // Allgemeine Lage für ein Symbol (wenn kein Griff gefunden)
  function genericVoicing(ch, capo = 0) {
    let bass = ch.bass;
    while (bass < 40) bass += 12;
    while (bass > 51) bass -= 12;
    const out = [bass];
    for (const pc of ch.pcs) {
      let m = 52;
      while (((m % 12) + 12) % 12 !== pc) m++;
      out.push(m);
    }
    let r = 60;
    while (r % 12 !== ch.root) r++;
    out.push(r);
    return out.map(x => x + capo);
  }

  // MIDI-Noten, die beim Akkord erklingen (klingend, inkl. Kapo)
  function chordMidi(sym, capo = 0) {
    const sh = shapeFor(sym);
    if (sh) return shapeMidi(sh, capo);
    const ch = parseChord(sym);
    return ch ? genericVoicing(ch, capo) : null;
  }

  function chordPcsKey(sym, capo = 0) {
    const ch = parseChord(sym);
    if (!ch) return sym;
    return chordKey(ch.pcs.map(p => (p + capo) % 12));
  }

  /* Was passiert beim Wechsel von Griff a zu Griff b? (nur Griffe ohne Barré, mit Fingersatz)
     keep: Finger bleibt liegen · slide: gleitet auf derselben Saite · hop: gleicher Bund, Nachbarsaite
     move: wandert woanders hin · add: kommt neu dazu · shift: ganze Form eine Saite weiter (+1 zu den dünnen Saiten) */
  function moveInfo(a, b) {
    const A = shapeFor(a), B = shapeFor(b);
    if (!A || !B || !A.g || !B.g || A.b || B.b || a === b) return null;
    const pos = sh => { const m = {}; sh.f.forEach((f, i) => { const g = sh.g[i]; if (f > 0 && g >= 1 && g <= 4 && !m[g]) m[g] = { s: i, f }; }); return m; };
    const pa = pos(A), pb = pos(B), out = { keep: [], slide: [], hop: [], move: [], add: [], shift: 0 };
    for (const g of [1, 2, 3, 4]) {
      const x = pa[g], y = pb[g];
      if (!y) continue;
      if (!x) out.add.push({ g, s: y.s, f: y.f });
      else if (x.s === y.s && x.f === y.f) out.keep.push({ g, s: y.s, f: y.f });
      else if (x.s === y.s) out.slide.push({ g, s: y.s, from: x.f, to: y.f });
      else if (x.f === y.f && Math.abs(x.s - y.s) === 1) out.hop.push({ g, from: x.s, to: y.s, f: y.f });
      else out.move.push({ g, s: y.s, f: y.f, fromS: x.s, fromF: x.f });
    }
    const ds = new Set(out.hop.map(h => h.to - h.from));
    if (out.hop.length >= 2 && ds.size === 1 && !out.keep.length && !out.slide.length && !out.move.length) out.shift = [...ds][0];
    return out;
  }

  const api = { SHARPS, FLATS, STRING_MIDI, STRING_NAMES, SHAPES, MINI, isMini, fullOf, moveInfo, parseChord, chordKey, transposeSym, shapeFor, findShape, shapeMidi, chordMidi, chordPcsKey, genericVoicing, noteIndex };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GTTheory = api;
})(typeof self !== 'undefined' ? self : this);
