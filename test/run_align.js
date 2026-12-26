// Takte am Original: Abgleich und Anpassung der Taktlängen, ohne Audio.   node test/run_align.js
const D = require('../src/dsp.js'), T = require('../src/theory.js'), DATA = require('../src/data.js'), AR = require('../src/arrange.js'), AL = require('../src/align.js');
let a = 7, bad = 0;
const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const fail = m => { bad++; if (bad < 12) console.log(' FAIL', m); };
// Akkorde wie in der Zeitleiste der App
function chart(s, sections = s.sections) {
  const beats = s.beats || 4, form = s.form || sections.map((_, i) => i), ev = [], secs = [];
  form.forEach((si, fi) => {
    const sec = sections[si]; if (!sec) return;
    let first = true; secs.push(ev.length);
    for (const ln of AR.secLines(sec, beats)) for (let r = 0; r < ln.rep; r++) for (const t of ln.toks) {
      const l = ev[ev.length - 1];
      if (l && l.c === t.c && !first) l.b += t.b; else { const p = t.c === 'N.C.' ? null : T.parseChord(t.c); ev.push(p ? { c: t.c, b: t.b, root: p.root, bass: p.bass, iv: p.iv, fi } : { c: t.c, b: t.b, nc: true, fi }); }
      first = false;
    }
  });
  return { bpm: s.bpm, beats, ev, secs };
}
const songs = DATA.SONGS;
// 1) Taktlängen ändern: Akkordfolge bleibt, Dauern wie gewünscht, ohne Änderung alles gleich
for (const s of songs) {
  const c0 = chart(s), half = c0.beats === 3 ? 3 : 2, same = chart(s, AR.fixSections(s, s.sections, {}, half));
  if (JSON.stringify(same.ev) !== JSON.stringify(c0.ev)) fail(`${s.id}: ohne Änderung nicht gleich`);
  const form = s.form || s.sections.map((_, i) => i), k = {}, per = {};
  c0.ev.forEach((e, i) => { const j = c0.secs.filter(x => x <= i).length - 1, key = form[j] + '#' + (i - c0.secs[j]); if (!(key in per)) per[key] = rnd() < 0.3 ? [-1, 1, 2][Math.floor(rnd() * 3)] : 0; if (per[key] && e.b + per[key] * half >= half) k[i] = per[key]; });
  const c1 = chart(s, AR.fixSections(s, s.sections, k, half));
  if (c1.ev.map(e => e.c).join() !== c0.ev.map(e => e.c).join()) fail(`${s.id}: Akkordfolge verändert`);
  c0.ev.forEach((e, i) => { if (Math.abs(c1.ev[i].b - (e.b + (k[i] || 0) * half)) > 0.01) fail(`${s.id} Akkord ${i} ${e.c}: ${c1.ev[i].b} statt ${e.b + (k[i] || 0) * half}`); });
}
console.log(`Taktlängen anpassen: ${songs.length} Songs geprüft${bad ? '' : ', alles gleich bzw. wie gewünscht'}`);
// 2) Abgleich mit erzeugten Chroma-Bildern: andere Tonart, Tempo, Dauern, zwei Sekunden Stille davor
let n = 0, ok = 0, was = 0, acc = 0, wrong = 0, tests = 0;
const pool = songs.filter(s => s.group !== 'Übungen').filter((_, i) => i % 6 === 0);
const noise = (v, q) => D.normalize(Float64Array.from(v, x => Math.max(0, x + (rnd() - 0.5) * q)));
for (const s of pool) {
  const c = chart(s), half = c.beats === 3 ? 3 : 2, shift = Math.floor(rnd() * 4), T1 = 60 / s.bpm * (0.96 + 0.08 * rnd()), per = {}, F = [], db = [];
  for (let i = 0; i < 20; i++) { F.push(noise(new Float64Array(12), 1)); db.push(-80); }
  let t = 2;
  const want = c.ev.map((e, i) => { const j = c.secs.filter(x => x <= i).length - 1, sg = c.ev.slice(c.secs[j], c.secs[j + 1] || c.ev.length).map(x => x.c + x.b).join(), key = sg + (i - c.secs[j]); if (!(key in per)) per[key] = rnd() < 0.25 ? [-1, 1, 2][Math.floor(rnd() * 3)] : 0; return Math.max(half, e.b + per[key] * half); });
  c.ev.forEach((e, i) => { const m = e.nc ? null : T.chordMidi(e.c, shift), tm = m ? D.template(m) : new Float64Array(12); t += want[i] * T1; while (F.length < t * AL.FPS) { F.push(noise(tm, 0.45)); db.push(-20); } });
  const r = AL.run(F, c, { db });
  tests++; if (AL.trust(r)) acc++;
  c.ev.forEach((e, i) => { n++; if (Math.abs(e.b + r.k[i] * half - want[i]) < 0.01) ok++; if (e.b === want[i]) was++; });
  const o = pool[(pool.indexOf(s) + 3) % pool.length];
  if ((o.beats || 4) === (s.beats || 4) && AL.trust(AL.run(F, chart(o), { db }))) wrong++;
}
console.log(`Abgleich: ${(100 * was / n).toFixed(0)} % → ${(100 * ok / n).toFixed(1)} % der Dauern richtig, angenommen ${acc}/${tests}, falscher Song angenommen ${wrong}`);
if (ok / n < 0.93 || acc < tests - 2 || wrong) bad++;
// 3) Live-Abgleich: Wie schnell findet er die Stelle, und stimmt der angezeigte Akkord danach? Auch nach einem Sprung im Video
{
  let lock = 0, m = 0, sumT = 0, right = 0, seen = 0, again = 0;
  for (const s of pool) {
    const c = chart(s), T1 = 60 / s.bpm * (0.97 + 0.06 * rnd()), F = [], db = [], who = [], shift = rnd() < 0.5 ? 0 : 2; let t = 1.5;
    for (let i = 0; i < 15; i++) { F.push(noise(new Float64Array(12), 1)); db.push(-80); who.push(-1); }
    c.ev.forEach((e, i) => { const x = e.nc ? null : T.chordMidi(e.c, shift), tm = x ? D.template(x) : new Float64Array(12), long = rnd() < 0.15 ? e.b : 0; t += (e.b + long) * T1; while (F.length < t * AL.FPS) { F.push(noise(tm, 0.45)); db.push(-20 - 6 * rnd()); who.push(i); } });
    const L = new AL.Live(c, { prior: [shift] }), show = k => { const q = L.cur; let i = q.i; if (k + 1 > q.end && i + 1 < c.ev.length) i++; return c.ev[i].c; }; let at = -1;
    for (let k = 0; k < F.length; k++) { L.push(F[k], db[k]); if (L.locked && at < 0) at = k / 10; if (L.locked && who[k] >= 0 && who[k - 3] === who[k] && who[k + 3] === who[k]) { seen++; if (show(k) === c.ev[who[k]].c) right++; } }
    m++; if (at >= 0) { lock++; sumT += at - 1.5; }
    // Sprung in die Mitte: neu ansetzen und wieder einrasten
    const mid = F.length >> 1; L.start(); let ok2 = false; for (let k = mid; k < F.length && !ok2; k++) { L.push(F[k], db[k]); ok2 = L.locked; } if (ok2) again++;
  }
  console.log(`Live: ${lock}/${m} eingerastet, im Mittel nach ${(sumT / Math.max(1, lock)).toFixed(0)} s, danach ${(100 * right / Math.max(1, seen)).toFixed(0)} % richtig · nach Sprung ${again}/${m}`);
  if (lock < m - 1 || right / seen < 0.85 || again < m - 2) bad++;
}
console.log(bad ? `${bad} Fehler` : 'ok'); process.exitCode = bad ? 1 : 0;
