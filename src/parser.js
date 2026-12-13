/* Gitarren-Trainer · Akkord-Sheets einlesen (Ultimate-Guitar-Stil, ChordPro, "Intro: G C D") */
(function (root) {
  'use strict';
  const T = root.GTTheory || require('./theory.js');

  const SECTION_WORDS = /^(intro|verse|vers|strophe|chorus|refrain|pre-?chorus|bridge|solo|instrumental|interlude|outro|ending|tag|coda|hook|break|zwischenspiel)\b/i;
  const NOISE_TOKEN = /^(x\d+|\d+x|-+|\/+|\\+|%|\*+|\.+|:|\|+|\(|\)|N\.?C\.?|riff|tacet)$/i;
  const NUM_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7 };

  function cleanChordToken(t) {
    return t.replace(/^\(+|\)+$/g, '').replace(/\*+$/, '').replace(/[,;]+$/, '');
  }

  function isChordToken(t) {
    const c = cleanChordToken(t);
    if (!c) return false;
    return !!T.parseChord(c);
  }

  // Liefert Akkorde mit Spaltenposition, falls die Zeile nur aus Akkorden besteht
  function chordLine(line) {
    const stripped = line.replace(/\[\/?ch\]/g, '');
    const tokens = [];
    const re = /\S+/g;
    let m;
    while ((m = re.exec(stripped))) tokens.push({ t: m[0], col: m.index });
    if (!tokens.length) return null;
    let repeat = 1;
    const chords = [];
    for (const tk of tokens) {
      const rep = /^\(?x\s*(\d+)\)?$|^\(?(\d+)\s*x\)?$/i.exec(tk.t);
      if (rep) { repeat = +(rep[1] || rep[2]); continue; }
      const parts = tk.t.split('|').filter(Boolean);
      if (!parts.length) continue;
      for (const p of parts) {
        if (NOISE_TOKEN.test(p)) { if (/^N\.?C\.?$/i.test(p)) chords.push({ sym: 'N.C.', col: tk.col }); continue; }
        if (!isChordToken(p)) return null;
        chords.push({ sym: cleanChordToken(p), col: tk.col + tk.t.indexOf(p) });
      }
    }
    return chords.length ? { chords, repeat } : null;
  }

  function sectionHeader(line) {
    const s = line.trim();
    let m = /^\[([^\]]+)\]$/.exec(s);
    if (m && !T.parseChord(m[1])) return { name: m[1].trim(), rest: '' };
    m = /^([A-Za-zÄÖÜäöü][\w\s\-äöüÄÖÜ]{0,24}?)\s*(\d+)?\s*:\s*(.*)$/.exec(s);
    if (m && SECTION_WORDS.test(m[1].trim())) return { name: (m[1].trim() + (m[2] ? ' ' + m[2] : '')), rest: m[3] || '' };
    if (SECTION_WORDS.test(s) && s.split(/\s+/).length <= 3 && !chordLine(s)) return { name: s.replace(/[:\-]+$/, '').trim(), rest: '' };
    return null;
  }

  function parseCapo(line) {
    const m = /\b(capo|kapo|capodaster|kapodaster)\b[^\d\w]*(\d{1,2}|one|two|three|four|five|six|seven|first|second|third|fourth|fifth|sixth|seventh|no|none|kein)?/i.exec(line);
    if (!m) return null;
    let v = m[2] ? m[2].toLowerCase() : null;
    if (!v) { const d = /(\d{1,2})/.exec(line); v = d ? d[1] : null; }
    if (v === null) return null;
    if (/^(no|none|kein)$/.test(v)) return 0;
    return NUM_WORDS[v] !== undefined ? NUM_WORDS[v] : (+v || 0);
  }

  function inlineChords(line) {
    // ChordPro: "[G]Some [C]lyrics"
    const re = /\[([^\]]+)\]/g;
    let m, out = [], lyric = '', last = 0;
    while ((m = re.exec(line))) {
      if (!T.parseChord(m[1].trim()) && !/^N\.?C\.?$/i.test(m[1].trim())) return null;
      lyric += line.slice(last, m.index);
      out.push({ sym: m[1].trim(), col: lyric.length });
      last = m.index + m[0].length;
    }
    if (!out.length) return null;
    lyric += line.slice(last);
    return { chords: out, lyric: lyric.trim() ? lyric : '' };
  }

  function parseSheet(text) {
    const lines = text.replace(/\r/g, '').replace(/\t/g, '    ').split('\n');
    const res = { title: '', artist: '', capo: 0, key: '', sections: [], warnings: [] };
    let cur = null;
    const ensure = name => { if (!cur || name) { cur = { name: name || 'Teil', lines: [] }; res.sections.push(cur); } return cur; };
    for (let i = 0; i < lines.length; i++) {
      const raw = lines[i];
      const line = raw.replace(/\[\/?ch\]|\[\/?tab\]/g, '');
      const s = line.trim();
      if (!s) continue;
      if (!res.title) {
        const tm = /^(.+?)\s+(?:chords|tabs?|akkorde|ukulele chords)\s+(?:by|von)\s+(.+)$/i.exec(s);
        if (tm) { res.title = tm[1].trim(); res.artist = tm[2].trim(); continue; }
      }
      const capo = parseCapo(s);
      if (capo !== null && !chordLine(s)) { res.capo = capo; continue; }
      const km = /^(key|tonart)\s*:\s*(\S+)/i.exec(s);
      if (km) { res.key = km[2]; continue; }
      if (/^(tuning|stimmung|author|difficulty|strumming|bpm|tempo)\s*:/i.test(s)) continue;
      const hdr = sectionHeader(s);
      if (hdr) {
        ensure(hdr.name);
        if (hdr.rest) { const cl = chordLine(hdr.rest); if (cl) cur.lines.push({ chords: cl.chords, repeat: cl.repeat, lyric: '' }); }
        continue;
      }
      const cl = chordLine(line);
      if (cl) {
        ensure();
        // Folgezeile = Text, wenn sie kein Akkord/Teil ist
        let lyric = '';
        const nx = lines[i + 1] !== undefined ? lines[i + 1].replace(/\[\/?ch\]/g, '') : '';
        if (nx.trim() && !chordLine(nx) && !sectionHeader(nx.trim()) && !inlineChords(nx)) { lyric = nx; i++; }
        cur.lines.push({ chords: cl.chords, repeat: cl.repeat, lyric, width: line.replace(/\s+$/, '').length });
        continue;
      }
      const ic = inlineChords(line);
      if (ic) { ensure(); cur.lines.push({ chords: ic.chords, repeat: 1, lyric: ic.lyric, width: ic.lyric.length }); continue; }
      // reine Textzeile ohne Akkorde: hängt am vorherigen Akkord
      if (cur && cur.lines.length) cur.lines[cur.lines.length - 1].extra = (cur.lines[cur.lines.length - 1].extra || 0) + 1;
    }
    res.sections = res.sections.filter(sc => sc.lines.length);
    const used = new Set();
    res.sections.forEach(sc => sc.lines.forEach(l => l.chords.forEach(c => { if (c.sym !== 'N.C.') used.add(c.sym); })));
    res.chords = [...used];
    res.unknown = res.chords.filter(c => !T.shapeFor(c));
    if (!res.sections.length) res.warnings.push('Keine Akkorde gefunden.');
    return res;
  }

  // Wandelt das Sheet in eine Song-Zeitleiste um: pro Teil eine Folge {c, b} (b = Schläge)
  function toSong(parsed, o = {}) {
    const beats = o.beats || 4, barsPerLine = o.barsPerLine || 4, half = beats % 2 === 0 ? beats / 2 : beats;
    const sections = [];
    let carry = null;
    for (const sc of parsed.sections) {
      const seq = [];
      const push = (c, b) => {
        if (b <= 0) return;
        const last = seq[seq.length - 1];
        if (last && last.c === c) last.b += b; else seq.push({ c, b });
      };
      for (const ln of sc.lines) {
        for (let r = 0; r < (ln.repeat || 1); r++) {
          if (ln.lyric && ln.lyric.trim()) {
            const total = barsPerLine * beats * (1 + (ln.extra || 0));
            const width = Math.max(ln.lyric.replace(/\s+$/, '').length, ln.width || 0, 8);
            const pos = ln.chords.map(c => Math.round((c.col / width) * total / half) * half);
            // Anfang der Zeile vor dem ersten Akkord: vorherigen Akkord weiterspielen
            if (pos[0] > 0 && carry) push(carry, pos[0]);
            else if (pos[0] > 0) pos[0] = 0;
            for (let k = 0; k < ln.chords.length; k++) {
              const end = k + 1 < ln.chords.length ? Math.max(pos[k + 1], pos[k] + half) : total;
              if (k + 1 < ln.chords.length && pos[k + 1] < pos[k] + half) pos[k + 1] = pos[k] + half;
              push(ln.chords[k].sym, Math.max(half, end - pos[k]));
              carry = ln.chords[k].sym;
            }
          } else {
            for (const c of ln.chords) { push(c.sym, beats); carry = c.sym; }
          }
        }
      }
      // auf volle Takte auffüllen
      const tot = seq.reduce((a, e) => a + e.b, 0);
      if (tot % beats && seq.length) seq[seq.length - 1].b += beats - (tot % beats);
      if (seq.length) sections.push({ name: sc.name, seq });
    }
    return {
      id: 'imp-' + Date.now().toString(36),
      title: o.title || parsed.title || 'Mein Song',
      artist: o.artist || parsed.artist || '',
      bpm: o.bpm || 96, beats, capo: o.capo !== undefined ? o.capo : parsed.capo,
      groove: o.groove || (beats === 3 ? 'waltz' : 'two'), pattern: o.pattern || 'h',
      sections, form: sections.map((_, i) => i), source: 'import', barsPerLine
    };
  }

  const api = { parseSheet, toSong, chordLine, sectionHeader, parseCapo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GTParser = api;
})(typeof self !== 'undefined' ? self : this);
