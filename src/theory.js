/* Gitarren-Trainer · Akkordlehre und Griffbibliothek */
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

  // "F#m7/C#" → {root, bass, intervals, pcs, name}
  function parseChord(sym) {
    if (!sym) return null;
    const s = sym.trim().replace(/[()]/g, '');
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
    return { root, bass, iv, pcs, minor: iv.includes(3) && !iv.includes(4), sym: s };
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
    'F#m':   { f: [2, 4, 4, 2, 2, 2], g: [1, 3, 4, 1, 1, 1], b: [2, 0, 5] }
  };

  // Barrégriffe für alles, was nicht in der Bibliothek steht (E- und A-Form)
  const E_FORMS = { maj: [0, 2, 2, 1, 0, 0], min: [0, 2, 2, 0, 0, 0], '7': [0, 2, 0, 1, 0, 0], m7: [0, 2, 0, 0, 0, 0], sus4: [0, 2, 2, 2, 0, 0] };
  const A_FORMS = { maj: [null, 0, 2, 2, 2, 0], min: [null, 0, 2, 2, 1, 0], '7': [null, 0, 2, 0, 2, 0], m7: [null, 0, 2, 0, 1, 0], sus4: [null, 0, 2, 2, 3, 0], sus2: [null, 0, 2, 2, 0, 0], maj7: [null, 0, 2, 1, 2, 0] };
  const E_FING = { maj: [1, 3, 4, 2, 1, 1], min: [1, 3, 4, 1, 1, 1], '7': [1, 3, 1, 2, 1, 1], m7: [1, 3, 1, 1, 1, 1], sus4: [1, 3, 4, 4, 1, 1] };
  const A_FING = { maj: [0, 1, 3, 3, 3, 1], min: [0, 1, 3, 4, 2, 1], '7': [0, 1, 3, 1, 4, 1], m7: [0, 1, 3, 1, 2, 1], sus4: [0, 1, 2, 3, 4, 1], sus2: [0, 1, 3, 4, 1, 1], maj7: [0, 1, 3, 2, 4, 1] };

  function formOf(ch) {
    const k = chordKey(ch.iv.map(i => i % 12));
    const map = { '0,4,7': 'maj', '0,3,7': 'min', '0,4,7,10': '7', '0,3,7,10': 'm7', '0,5,7': 'sus4', '0,2,7': 'sus2', '0,4,7,11': 'maj7' };
    return map[k] || (ch.minor ? 'min' : 'maj');
  }

  function barreShape(ch) {
    const form = formOf(ch);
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

  // Griff für ein Akkordsymbol: Bibliothek, sonst Barré, sonst null
  function shapeFor(sym) {
    const s = sym.trim();
    if (SHAPES[s]) return { ...SHAPES[s], name: s };
    const ch = parseChord(s);
    if (!ch) return null;
    // Gleichklingender Name in der Bibliothek (z. B. "Gmaj" → "G", "Emin" → "Em")
    for (const [n, sh] of Object.entries(SHAPES)) {
      const c2 = parseChord(n);
      if (c2 && c2.root === ch.root && c2.bass === ch.bass && chordKey(c2.pcs) === chordKey(ch.pcs)) return { ...sh, name: n };
    }
    if (ch.bass !== ch.root) {
      const base = shapeFor(s.split('/')[0]);
      return base ? { ...base, name: s, bassNote: ch.bass } : null;
    }
    const b = barreShape(ch);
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

  const api = { SHARPS, FLATS, STRING_MIDI, STRING_NAMES, SHAPES, parseChord, chordKey, transposeSym, shapeFor, shapeMidi, chordMidi, chordPcsKey, genericVoicing, noteIndex };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GTTheory = api;
})(typeof self !== 'undefined' ? self : this);
