/* GuitarPal · Stufen pro Song: Einstieg, Leicht, Mittel, Original (wie die vereinfachten Fassungen bei Yousician)
   Einstieg: wie Leicht, aber mit Mini-Griffen (ein oder zwei Finger, z. B. G nur mit dem Ringfinger) und 85 % Tempo.
   Leicht:  nur Grundgriffe (Dur, Moll, F → Fmaj7, Bm → Bm7, B → B7), höchstens ein Akkord pro Takt, ein Schlag pro Takt.
            Der Kapo wird so gesetzt, dass die Griffe möglichst leicht sind und der Song trotzdem in der Originaltonart klingt.
   Mittel:  Griffe ohne Barré (Cadd9, Am7, Dsus4, G/B … bleiben), höchstens zwei Akkorde pro Takt, Schläge auf 1 und 3.
   Original: unverändert. */
(function (root) {
  'use strict';
  const T = root.GTTheory || require('./theory.js');

  /* ---------- Zeilen-Syntax: "G C:h D:2 x2" ---------- */
  const DUR = { h: 0.5, q: 0.25 };
  function parseLine(str, beats) {
    let s = String(str).trim(), rep = 1;
    const m = /\s+x(\d+)\s*$/i.exec(s);
    if (m) { rep = +m[1]; s = s.slice(0, m.index); }
    const toks = s.split(/\s+/).filter(t => t && t !== '|').map(t => {
      const i = t.lastIndexOf(':');
      const c = i > 0 ? t.slice(0, i) : t, d = i > 0 ? t.slice(i + 1) : undefined;
      return { c, bars: d === undefined ? null : (DUR[d] !== undefined ? DUR[d] : +d) };
    });
    if (toks.length === 1 && toks[0].bars === null) toks[0].bars = 2;
    toks.forEach(t => { if (!(t.bars > 0)) t.bars = 1; t.b = t.bars * beats; });
    return { toks, rep };
  }
  // Ein Teil (lines | bars | seq) → Zeilen mit Akkorden und Dauer in Zählzeiten
  function secLines(sec, beats) {
    const lines = [];
    if (sec.lines) return sec.lines.map(l => parseLine(l, beats));
    if (sec.bars) {
      for (let i = 0; i < sec.bars.length; i += 4) {
        lines.push({ rep: 1, toks: sec.bars.slice(i, i + 4).flatMap(b => { const cs = String(b).trim().split(/\s+/); return cs.map(c => ({ c, bars: 1 / cs.length, b: beats / cs.length })); }) });
      }
    } else if (sec.seq) {
      let cur = [], acc = 0;
      for (const e of sec.seq) {
        cur.push({ c: e.c, b: e.b, bars: e.b / beats, ref: e.ref });
        acc += e.b;
        if (acc >= beats * 4) { lines.push({ toks: cur, rep: 1 }); cur = []; acc = 0; }
      }
      if (cur.length) lines.push({ toks: cur, rep: 1 });
    }
    return lines;
  }

  /* ---------- Griffe bewerten ---------- */
  // 1 = Grundgriff, 1,5 = offen, aber mit mehr Fingern oder Daumen, 3,5 = kleiner Barré, 6 = großer Barré oder Unbekanntes
  const T1 = new Set(['E', 'Em', 'A', 'Am', 'D', 'Dm', 'G', 'C', 'E7', 'A7', 'D7', 'G7', 'Em7', 'Am7', 'Asus2', 'Dsus2']);
  const T2 = new Set(['B7', 'C7', 'Fmaj7', 'Bm7', 'Cadd9', 'Cmaj7', 'Dmaj7', 'Gmaj7', 'G6', 'D6', 'Asus4', 'Dsus4', 'Esus4', 'Gsus2', 'Gsus4', 'Csus2', 'A7sus4',
    'G/B', 'D/F#', 'C/G', 'C/B', 'C/E', 'C/D', 'Am/G', 'G/D', 'D/A', 'A/E', 'Em/D']);
  function gripCost(sym) {
    if (!sym || sym === 'N.C.') return 0;
    if (T.isMini(sym)) return 0.5;
    if (T1.has(sym)) return 1;
    if (T2.has(sym)) return 1.5;
    if (sym === 'F' || sym === 'Dm7' || sym === 'G/F#' || sym === 'A/C#' || sym === 'E7/G#') return sym === 'F' || sym === 'Dm7' ? 3.5 : 2;
    return 6;
  }
  // Für den Einstieg: Mini-Griffe und Griffe mit höchstens zwei Fingern sind billig, alles andere teurer als in Leicht
  const TWO = new Set(['Em', 'E7', 'A7', 'Am7']);
  const miniCost = sym => (!sym || sym === 'N.C.') ? 0 : (T.isMini(sym) || TWO.has(sym)) ? 0.5 : gripCost(sym) + 1;
  const EASY_TEMPO = 0.85;

  /* ---------- Akkorde umbenennen ---------- */
  const MAJ = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const MIN = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];
  const QK = {
    '0,4,7': '', '0,3,7': 'm', '0,4,7,10': '7', '0,3,7,10': 'm7', '0,4,7,11': 'maj7', '0,2,7': 'sus2', '0,5,7': 'sus4',
    '0,2,4,7': 'add9', '0,4,7,9': '6', '0,3,7,9': 'm6', '0,5,7,10': '7sus4', '0,2,7,10': '7sus2', '0,7': '5', '0,3,6': 'dim', '0,3,6,9': 'dim7',
    '0,4,8': 'aug', '0,3,6,10': 'm7b5', '0,2,4,7,10': '9', '0,4,5,7,10': '11', '0,4,7,9,10': '13', '0,2,3,7': 'madd9', '0,2,3,7,10': 'm9',
    '0,3,5,7,10': 'm11', '0,2,4,7,11': 'maj9', '0,2,4,7,9': '69', '0,4,5,7': 'add4', '0,3,7,11': 'mMaj7'
  };
  const minorish = q => !!q && (q === 'dim' || q === 'dim7' || (q[0] === 'm' && !q.startsWith('maj')));
  const nameOf = (r, q, b) => (minorish(q) ? MIN : MAJ)[r] + q + (b !== r ? '/' + MIN[b] : '');
  function canon(sym) {
    const ch = T.parseChord(sym);
    if (!ch) return null;
    const q = QK[T.chordKey(ch.iv.map(i => i % 12))];
    return { root: ch.root, bass: ch.bass, q: q === undefined ? null : q, minor: ch.minor };
  }
  const SUB = { F: 'Fmaj7', Bm: 'Bm7', B: 'B7' };
  // Nur in Leicht: Moll-Barrés durch den Durakkord eine große Terz tiefer ersetzen (zwei gemeinsame Töne, z. B. F#m → D)
  const REL = { 'F#m': 'D', 'C#m': 'A', 'G#m': 'E' };
  const SEVENS = new Set(['7', '9', '11', '13', '7sus4', '7sus2']);
  const OPEN7 = new Set([9, 11, 0, 2, 4, 7]); // A, B, C, D, E, G haben offene Septakkorde
  // Tonart (klingend): Grundton und die leitereigenen Durakkorde (I, IV, V bzw. III, VI, VII in Moll)
  // dazu alle Durakkorde, die im Song ohnehin vorkommen (Songs mit Tonartwechsel)
  function keyInfo(song) {
    const m = /^([A-G])(#|b)?(m?)/.exec(String(song.key || ''));
    if (!m) return null;
    const k = T.noteIndex(m[1], m[2]), minor = !!m[3];
    const majors = new Set((minor ? [3, 8, 10] : [0, 5, 7]).map(x => (k + x) % 12));
    for (const c of chordList(song)) { const x = canon(c); if (x && !minorish(x.q === null ? (x.minor ? 'm' : '') : x.q)) majors.add((x.root + (song.capo || 0)) % 12); }
    return { tonic: minor ? -1 : k, mtonic: minor ? k : -1, majors };
  }
  function simplify(r, q, b, minor, lv, ctx) {
    // Einstieg: erst wie Leicht vereinfachen, dann den Mini-Griff nehmen, falls es einen gibt
    if (lv === 'einstieg') { const s = simplify(r, q, b, minor, 'leicht', ctx); return T.MINI[s] || s; }
    if (lv === 'mittel' && q !== null) {
      const exact = nameOf(r, q, b);
      if (gripCost(exact) <= 1.5) return exact;
      if (b !== r && gripCost(nameOf(r, q, r)) <= 1.5) return nameOf(r, q, r);
    }
    const isMin = q === null ? minor : minorish(q);
    let t = isMin ? 'm' : '';
    if (lv === 'mittel' && !isMin && SEVENS.has(q) && OPEN7.has(r)) t = '7';
    const s = nameOf(r, t, r);
    const sounding = x => (x + ctx.capo) % 12;
    // B7 statt B nur, wenn B nicht der Grundakkord ist (als Tonika klingt B7 schief)
    if (SUB[s] && !(s === 'B' && ctx.key && ctx.key.tonic === sounding(11))) return SUB[s];
    // Ersatz durch den Durakkord: nie für den Grundakkord eines Moll-Songs, und er kostet extra (siehe build)
    if (lv === 'leicht' && REL[s] && ctx.key && sounding(r) !== ctx.key.mtonic && ctx.key.majors.has(sounding(T.noteIndex(REL[s][0])))) { ctx.rel = true; return REL[s]; }
    return s;
  }
  function mapper(song, lv, capo) {
    const d = (song.capo || 0) - capo, memo = new Map(), ctx = { capo, key: keyInfo(song), rel: false };
    const f = sym => {
      if (memo.has(sym)) return memo.get(sym);
      let out = sym;
      if (/^N\.?C\.?$/i.test(sym)) out = 'N.C.';
      else {
        const c = canon(sym);
        ctx.rel = false;
        if (c) out = simplify((c.root + d + 120) % 12, c.q, (c.bass + d + 120) % 12, c.minor, lv, ctx);
        if (ctx.rel) f.rel.add(sym);
      }
      memo.set(sym, out);
      return out;
    };
    f.rel = new Set();
    return f;
  }

  /* ---------- Neu setzen ---------- */
  const fmtBars = x => Math.abs(x - 0.5) < 1e-6 ? 'h' : Math.abs(x - 0.25) < 1e-6 ? 'q' : String(+x.toFixed(4));
  // Akkorde nach Stufe ersetzen, dann pro Fenster (Takt oder halber Takt) nur den längsten Akkord behalten
  function arrange(song, lv, capo) {
    const beats = song.beats || 4, win = lv !== 'mittel' || beats % 2 ? beats : beats / 2;
    const f = mapper(song, lv, capo);
    let merged = false;
    const used = new Set();
    const sections = song.sections.map(sec => {
      const lines = secLines(sec, beats), ev = [], spans = [];
      let t = 0;
      for (const ln of lines) {
        const len = ln.toks.reduce((a, x) => a + x.b, 0);
        if (!(len > 0)) continue;
        spans.push({ len, rep: ln.rep });
        for (let r = 0; r < ln.rep; r++) for (const tk of ln.toks) {
          let c = f(tk.c);
          if (gripCost(c) > 3 && tk.b < beats) c = null; // kurzer schwerer Durchgangsakkord: vorigen Akkord liegen lassen
          ev.push({ c, start: t, dur: tk.b });
          t += tk.b;
        }
      }
      const firstC = (ev.find(e => e.c !== null) || { c: 'N.C.' }).c;
      ev.forEach((e, i) => { if (e.c === null) { e.c = i ? ev[i - 1].c : firstC; merged = true; } });
      const W = [];
      for (let a = 0; a < t - 1e-9; a += win) {
        const b = Math.min(t, a + win), score = new Map();
        for (const e of ev) {
          const o = Math.min(b, e.start + e.dur) - Math.max(a, e.start);
          if (o > 1e-9) score.set(e.c, (score.get(e.c) || 0) + o);
        }
        if (score.size > 1) merged = true;
        // Gleichstand (z. B. zwei halbe Takte): lieber den Akkord, der den Wechsel bringt, damit er nicht ganz verschwindet
        const prev = W.length ? W[W.length - 1].c : null;
        let bc = firstC, bs = -1;
        for (const [c, s] of score) if (s > bs + 1e-9 || (Math.abs(s - bs) <= 1e-9 && bc === prev && c !== prev)) { bc = c; bs = Math.max(bs, s); }
        W.push({ c: bc, start: a, dur: b - a });
        if (bc !== 'N.C.') used.add(bc);
      }
      const out = [];
      let pos = 0;
      for (const sp of spans) {
        const strs = [];
        for (let r = 0; r < sp.rep; r++) {
          const a = pos, b = pos + sp.len, toks = [];
          for (const w of W) {
            const o = Math.min(b, w.start + w.dur) - Math.max(a, w.start);
            if (o <= 1e-9) continue;
            const last = toks[toks.length - 1];
            if (last && last.c === w.c) last.d += o; else toks.push({ c: w.c, d: o });
          }
          strs.push(toks.map(x => x.c + ':' + fmtBars(x.d / beats)).join(' '));
          pos = b;
        }
        for (let i = 0; i < strs.length;) {
          let j = i;
          while (j + 1 < strs.length && strs[j + 1] === strs[i]) j++;
          out.push(strs[i] + (j > i ? ` x${j - i + 1}` : ''));
          i = j + 1;
        }
      }
      return { name: sec.name, lines: out };
    });
    // Ersetzte Moll-Griffe, die im Ergebnis hörbar sind
    const rel = [...f.rel].filter(x => used.has(f(x))).length;
    return { sections, chords: [...used], merged, f, rel };
  }

  const capoPen = c => c === 0 ? 0 : 0.5 + 0.12 * c + (c > 5 ? 1.5 : 0);
  const LABEL = { einstieg: 'Einstieg', leicht: 'Leicht', mittel: 'Mittel', orig: 'Original' };
  const PAT_RANK = { w: 0, h: 1, q: 2, bc: 2 };
  function build(song, lv) {
    let best = null;
    const cost0 = lv === 'einstieg' ? miniCost : gripCost;
    for (let c = 0; c <= (song.bare ? 0 : 7); c++) {              // bare: ausdrücklich ohne Kapo
      const r = arrange(song, lv, c);
      let cost = r.chords.reduce((a, s) => a + cost0(s), 0) + capoPen(c) + 3 * r.rel;
      if (c === (song.capo || 0)) cost -= lv === 'mittel' ? 1.2 : 0.4;
      if (!best || cost < best.cost - 1e-9) best = Object.assign(r, { capo: c, cost });
    }
    const p = song.pattern || 'q';
    const pattern = lv === 'leicht' || lv === 'einstieg' ? 'w' : (PAT_RANK[p] === undefined ? 2 : PAT_RANK[p]) > 1 ? 'h' : p;
    // Was wurde vereinfacht? Originalgriff → neuer Griff (nur Griffe, die im Ergebnis vorkommen)
    const pairs = [];
    for (const c of chordList(song)) {
      const m = best.f(c);
      if (m !== c && best.chords.includes(m) && !pairs.some(x => x[0] === c)) pairs.push([c, m]);
    }
    const slow = lv === 'einstieg';
    const out = Object.assign({}, song, {
      id: song.id + '~' + lv, baseId: song.id, lv, lvLabel: LABEL[lv], capo: best.capo, pattern, sections: best.sections,
      bpm: slow ? Math.round(song.bpm * EASY_TEMPO) : song.bpm,
      simpl: { capoFrom: song.capo || 0, capoTo: best.capo, pairs, merged: best.merged, pattern, patternFrom: p, tempo: slow ? EASY_TEMPO : 1 }
    });
    delete out.sheet;
    delete out.tip;
    return out;
  }
  function chordList(song) {
    const beats = song.beats || 4, out = [];
    for (const sec of song.sections) for (const ln of secLines(sec, beats)) for (const t of ln.toks) if (!out.includes(t.c) && T.parseChord(t.c)) out.push(t.c);
    return out;
  }
  // Fingerabdruck einer Fassung: Kapo, Anschlag und die Akkordfolge mit Dauern in Form-Reihenfolge
  function sig(song) {
    const beats = song.beats || 4, form = song.form || song.sections.map((_, i) => i), seq = [];
    for (const si of form) {
      const sec = song.sections[si];
      if (!sec) continue;
      for (const ln of secLines(sec, beats)) for (let r = 0; r < ln.rep; r++) for (const t of ln.toks) {
        const last = seq[seq.length - 1];
        if (last && last[0] === t.c) last[1] += t.b; else seq.push([t.c, t.b]);
      }
    }
    return `${song.capo || 0}|${song.pattern || 'q'}|${seq.map(x => x[0] + ':' + x[1]).join(' ')}`;
  }

  const songHasMini = s => chordList(s).some(T.isMini);
  const cache = new WeakMap();
  // Verfügbare Stufen eines Songs, von leicht nach schwer. Gleiche Fassungen werden zusammengelegt.
  function levels(song) {
    if (!song || !song.sections) return [];
    if (song.lv) return [{ lv: song.lv, song }];
    let L = cache.get(song);
    if (L) return L;
    let ei = { lv: 'einstieg', song: build(song, 'einstieg') }, le = { lv: 'leicht', song: build(song, 'leicht') }, mi = { lv: 'mittel', song: build(song, 'mittel') };
    const or = { lv: 'orig', song }, so = sig(song);
    if (sig(mi.song) === so) mi = null;
    if (mi && sig(le.song) === sig(mi.song)) mi = null;
    // Einstieg nur, wenn er wirklich Mini-Griffe bringt (sonst wäre er Leicht in langsam)
    if (!songHasMini(ei.song)) ei = null;
    if (sig(le.song) === so) le = null;
    L = [ei, le, mi, or].filter(Boolean);
    cache.set(song, L);
    return L;
  }
  function levelSong(song, lv) {
    const x = levels(song).find(e => e.lv === lv);
    return x ? x.song : null;
  }

  /* ---------- Taktlängen anpassen (Takte am Original) ----------
     k = Abweichung je Akkord der Zeitleiste in halben Takten (half Zählzeiten). Liefert neue Teile mit derselben
     Akkordfolge; Wiederholungen (x2) werden ausgeschrieben. Gleiche aufeinanderfolgende Akkorde zählen als einer. */
  function fixSections(song, sections, k, half) {
    const beats = song.beats || 4, form = song.form || sections.map((_, i) => i), out = sections.slice(), seen = new Set();
    let ei = -1, last = null;
    const close = () => {
      if (!last) return;
      let d = (k[last.e] || 0) * half;
      const T0 = last.toks;
      if (d > 0) T0[T0.length - 1].b += d;
      // kürzer: von hinten wegnehmen, ein halber Takt bleibt immer
      for (let j = T0.length - 1; d < 0 && j >= 0; j--) { const keep = j ? 0 : Math.min(half, T0[0].b), cut = Math.min(-d, T0[j].b - keep); T0[j].b -= cut; d += cut; }
      last = null;
    };
    for (const si of form) {
      const sec = sections[si];
      if (!sec) continue;
      const rows = [];
      for (const ln of secLines(sec, beats)) for (let r = 0; r < ln.rep; r++) {
        const row = [];
        for (const t of ln.toks) {
          if (!last || last.c !== t.c) { close(); ei++; last = { c: t.c, e: ei, toks: [] }; }
          const q = { c: t.c, b: t.b, ref: t.ref };
          last.toks.push(q); row.push(q);
        }
        rows.push(row);
      }
      close();
      if (seen.has(si)) continue;
      seen.add(si);
      const L = rows.map(r => r.filter(q => q.b > 1e-6)).filter(r => r.length);
      out[si] = sec.seq ? { name: sec.name, seq: L.flat().map(q => (q.ref ? { c: q.c, b: q.b, ref: q.ref } : { c: q.c, b: q.b })) }
        : { name: sec.name, lines: L.map(r => r.map(q => `${q.c}:${Math.round(q.b / beats * 1e4) / 1e4}`).join(' ')) };
    }
    return out;
  }
  // Song geändert: Stufen neu ableiten
  const forget = song => { cache.delete(song); };

  const api = { parseLine, secLines, fixSections, forget, levels, levelSong, gripCost, miniCost, LABEL, sig, chordList, EASY_TEMPO };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GTArrange = api;
})(typeof self !== 'undefined' ? self : this);
