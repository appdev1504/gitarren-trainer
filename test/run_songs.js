// Prüft alle Songs und ihre Stufen (Leicht, Mittel, Original): node test/run_songs.js [-v]
const T = require('../src/theory.js');
const D = require('../src/data.js');
const AR = require('../src/arrange.js');

const verbose = process.argv.includes('-v');
const GROOVES = new Set(['two', 'ballad', 'train', 'waltz', 'click']);
let fails = 0, warns = 0;
const fail = (id, msg) => { fails++; console.log(`FEHLER  ${id}: ${msg}`); };
const warn = (id, msg) => { warns++; if (verbose) console.log(`Hinweis ${id}: ${msg}`); };

// Gesamtlänge in Zählzeiten (in Form-Reihenfolge)
function totalBeats(song) {
  const beats = song.beats || 4, form = song.form || song.sections.map((_, i) => i);
  let t = 0;
  for (const si of form) for (const ln of AR.secLines(song.sections[si], beats)) t += ln.rep * ln.toks.reduce((a, x) => a + x.b, 0);
  return t;
}
const cost = song => AR.chordList(song).reduce((a, c) => a + AR.gripCost(c), 0);

const ids = new Set();
const table = [];
for (const s of D.SONGS) {
  if (ids.has(s.id)) fail(s.id, 'doppelte ID');
  ids.add(s.id);
  if (s.id.includes('~') || s.id.includes(':')) fail(s.id, 'ID darf weder ~ noch : enthalten');
  for (const k of ['title', 'group', 'bpm', 'beats', 'groove', 'pattern']) if (s[k] === undefined || s[k] === '') fail(s.id, `Feld ${k} fehlt`);
  if (!D.GROUPS.includes(s.group)) fail(s.id, `unbekannte Gruppe ${s.group}`);
  if (!GROOVES.has(s.groove)) fail(s.id, `unbekannter Groove ${s.groove}`);
  if (!D.PATTERNS[s.pattern]) fail(s.id, `unbekannter Anschlag ${s.pattern}`);
  if (s.key && !/^[A-G](#|b)?m?( → [A-G](#|b)?m?)?$/.test(s.key)) fail(s.id, `Tonart ${s.key} nicht lesbar`);
  const beats = s.beats || 4;
  s.sections.forEach((sec, i) => {
    const lines = AR.secLines(sec, beats);
    if (!lines.length) fail(s.id, `Teil ${i + 1} (${sec.name}) ist leer`);
    for (const ln of lines) {
      const len = ln.toks.reduce((a, x) => a + x.b, 0);
      if (!(len > 0)) fail(s.id, `leere Zeile in ${sec.name}`);
      if (Math.abs(len / beats - Math.round(len / beats)) > 1e-6) warn(s.id, `${sec.name}: Zeile mit ${len / beats} Takten`);
    }
  });
  const L = AR.levels(s);
  if (L[L.length - 1].lv !== 'orig' || L[L.length - 1].song !== s) fail(s.id, 'Original fehlt als letzte Stufe');
  if (s.group !== 'Übungen' && L.length < 2) warn(s.id, 'nur eine Stufe');
  const tot = totalBeats(s), oc = cost(s);
  const row = [s.id];
  for (const x of L) {
    const a = x.song, ch = AR.chordList(a);
    for (const c of ch) if (!T.shapeFor(c)) fail(a.id || s.id, `kein Griffbild für ${c}`);
    if (Math.abs(totalBeats(a) - tot) > 1e-6) fail(a.id, `Länge ${totalBeats(a)} statt ${tot} Zählzeiten`);
    if (x.lv !== 'orig') {
      if (a.id !== s.id + '~' + x.lv || a.baseId !== s.id) fail(a.id, 'ID der Stufe falsch');
      if (!(a.capo >= 0 && a.capo <= 7)) fail(a.id, `Kapo ${a.capo}`);
      if (cost(a) > oc + 1e-6) fail(a.id, `schwerer als das Original (${cost(a)} > ${oc})`);
      const hard = ch.filter(c => AR.gripCost(c) > 1.5);
      if (x.lv === 'leicht' && hard.length) warn(a.id, `Leicht mit schweren Griffen: ${hard.join(' ')}`);
      // Stufe muss sich wieder einlesen lassen (gleiche Zeilen-Syntax wie data.js)
      a.sections.forEach(sec => sec.lines.forEach(l => { const p = AR.parseLine(l, beats); if (p.toks.some(t => !(t.b > 0))) fail(a.id, `Zeile „${l}“ kaputt`); }));
      if (x.lv === 'einstieg') {
        if (!ch.some(T.isMini)) fail(a.id, 'Einstieg ohne Mini-Griff');
        if (a.pattern !== 'w') fail(a.id, `Einstieg mit Anschlag ${a.pattern}`);
        if (a.bpm !== Math.round(s.bpm * AR.EASY_TEMPO)) fail(a.id, `Einstieg-Tempo ${a.bpm}`);
        const le = L.find(y => y.lv === 'leicht');
        if (le && ch.reduce((q, c) => q + AR.miniCost(c), 0) > AR.chordList(le.song).reduce((q, c) => q + AR.miniCost(c), 0) + 1e-6) fail(a.id, 'Einstieg schwerer als Leicht');
      }
      if (x.lv === 'leicht' || x.lv === 'einstieg') {
        // höchstens ein Akkord pro Takt
        for (const sec of a.sections) for (const l of sec.lines) {
          const p = AR.parseLine(l, beats);
          let pos = 0, lastBar = -1, lastC = null;
          for (const t of p.toks) {
            const bar = Math.floor(pos / beats + 1e-9);
            if (bar === lastBar && t.c !== lastC) fail(a.id, `zwei Akkorde in einem Takt: ${l}`);
            lastBar = Math.floor((pos + t.b) / beats - 1e-9); lastC = t.c; pos += t.b;
          }
        }
      }
    }
    row.push(`${x.lv}: ${a.capo ? 'K' + a.capo + ' ' : ''}${ch.join(' ')}`);
  }
  table.push(row);
}
if (verbose) for (const r of table) console.log(r.join('  |  '));
const mix = D.SONGS.filter(s => s.group === 'Country Mix' || s.mix).length;
console.log(`${D.SONGS.length} Songs (${mix} im Country Mix), ${D.SONGS.reduce((a, s) => a + AR.levels(s).length, 0)} Fassungen · ${fails} Fehler · ${warns} Hinweise`);
process.exit(fails ? 1 : 0);
