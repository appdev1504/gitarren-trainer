// Prüft das Sichern und Zusammenführen: nichts geht verloren, nichts zählt doppelt.   node test/run_backup.js
const B = require('../src/backup.js');
const assert = require('assert');
let n = 0;
const t = (name, fn) => { try { fn(); n++; } catch (e) { console.log(` FAIL ${name}: ${e.message}`); process.exitCode = 1; } };
const base = () => ({ settings: { sens: 1, latency: 0.06 }, lessons: {}, songStats: {}, changes: {}, xp: 0, days: {}, songs: [], tempo: {}, stages: {}, paths: {}, goal: null, known: {}, chg: {}, rhythm: null, bestCombo: 0, badges: {}, yt: {}, workout: null, rev: {}, news: null });
const day = (s, k, sec) => { s.days[k] = (s.days[k] || 0) + sec; };

// Alter Stand vom iPhone (v0.16), ohne Zählwerk
const old = Object.assign(base(), { xp: 340, days: { '2026-12-18': 640, '2026-12-19': 300 }, lessons: { 'l0-em': { stars: 3, plays: 2, last: 5 }, 'l0-g': { stars: 1, plays: 1, last: 6 } }, stages: { 'lady-may~einstieg:auftritt': { stars: 2, plays: 1, last: 9 } }, known: { Em: 100, 'G*': 120 }, chg: { 'D*|G*': { n: 12, avg: 2.2, best: 1.4 } }, rev: { 'c:Em': { box: 3, due: 20, last: 16, n: 4 } }, songs: [{ id: 'imp-1', title: 'Eigener' }], settings: { sens: 1.2, latency: 0.11 }, calib: { tune: 0.1 } });
const phone = B.initLed(JSON.parse(JSON.stringify(old)));
const pad = B.initLed(Object.assign(base(), { xp: 50, days: { '2026-12-19': 200 }, lessons: { 'l0-em': { stars: 2, plays: 5, last: 8 }, 'l0-halten': { stars: 3, plays: 1, last: 2 } }, known: { Em: 90 }, chg: { 'D*|G*': { n: 3, avg: 3, best: 1.1 } }, rev: { 'c:Em': { box: 2, due: 18, last: 17, n: 5 } }, settings: { sens: 0.8, latency: 0.2 } }));
// Danach auf beiden Geräten weiter geübt, am selben Tag
phone.xp += 60; day(phone, '2026-12-22', 300);
pad.xp += 25; day(pad, '2026-12-22', 420);

t('Umstieg ändert nichts', () => { const p = B.initLed(JSON.parse(JSON.stringify(old))); assert.strictEqual(p.xp, 340); assert.deepStrictEqual(p.days, old.days); assert.deepStrictEqual(p.lessons, old.lessons); });
t('Zuwachs je Gerät', () => { const f = B.full(phone); assert.strictEqual(f.by[phone.dev].xp, 60); assert.deepStrictEqual(f.by[phone.dev].days, { '2026-12-22': 300 }); });
const m = B.merge(phone, pad);
t('XP: Grundlage einmal, Zuwachs beider Geräte', () => assert.strictEqual(m.xp, 340 + 60 + 25));
t('Übungszeit am selben Tag wird addiert', () => assert.strictEqual(m.days['2026-12-22'], 720));
t('Alte Tage: der größere Wert', () => assert.strictEqual(m.days['2026-12-19'], 300));
t('Beste Sterne', () => { assert.strictEqual(m.lessons['l0-em'].stars, 3); assert.strictEqual(m.lessons['l0-em'].plays, 5); assert.strictEqual(m.lessons['l0-halten'].stars, 3); assert.strictEqual(m.lessons['l0-g'].stars, 1); });
t('Gemeisterter Song bleibt', () => assert.strictEqual(m.stages['lady-may~einstieg:auftritt'].stars, 2));
t('Wechselzeit mit mehr Versuchen, Bestzeit das Minimum', () => { assert.strictEqual(m.chg['D*|G*'].n, 12); assert.strictEqual(m.chg['D*|G*'].best, 1.1); });
t('Wiederholung: zuletzt geübter Stand', () => assert.strictEqual(m.rev['c:Em'].box, 2));
t('Country-Anschlag: Schritte beider Geräte, bestes Tempo', () => {
  const a = B.initLed(Object.assign(base(), { cs: { s: { daumen: { n: 3, ok: 1, stars: 2, last: 5 }, takt: { n: 2, ok: 0, stars: 1, last: 9 } }, b: { daumen: 58, takt: 46 }, n: 300 } })), b = B.initLed(Object.assign(base(), { cs: { s: { daumen: { n: 1, ok: 0, stars: 1, last: 7 }, finger: { n: 1, ok: 1, stars: 3, last: 8 } }, b: { daumen: 54, finger: 62 }, n: 120 } }));
  for (const c of [B.merge(a, b), B.merge(b, a)]) { assert.strictEqual(c.cs.s.daumen.ok, 1); assert.strictEqual(c.cs.s.daumen.stars, 2); assert.strictEqual(c.cs.s.finger.ok, 1); assert.strictEqual(c.cs.s.takt.ok, 0); assert.deepStrictEqual(c.cs.b, { daumen: 58, takt: 46, finger: 62 }); assert.strictEqual(c.cs.n, 300); }
  const d = B.merge(a, B.initLed(base())); assert.strictEqual(d.cs.s.daumen.ok, 1); assert.strictEqual(d.cs.b.daumen, 58);       // Stand ohne Country-Anschlag (vor v0.18)
});
t('Eigene Songs, Einstellungen, Einmessen bleiben', () => { assert.strictEqual(m.songs.length, 1); assert.strictEqual(m.settings.sens, 1.2); assert.deepStrictEqual(m.calib, { tune: 0.1 }); });
t('Nochmal laden zählt nicht doppelt', () => { const m2 = B.merge(m, pad); assert.strictEqual(m2.xp, m.xp); assert.deepStrictEqual(m2.days, m.days); });
t('Hin und zurück: beide Geräte gleich', () => { const p2 = B.merge(pad, m), m3 = B.merge(m, p2); assert.strictEqual(p2.xp, m.xp); assert.deepStrictEqual(p2.days, m.days); assert.strictEqual(m3.xp, m.xp); assert.deepStrictEqual(p2.lessons, m.lessons); });
t('Weiter üben nach dem Zusammenführen', () => { const a = JSON.parse(JSON.stringify(m)), b = B.merge(pad, m); a.xp += 10; b.xp += 7; day(a, '2026-12-23', 60); day(b, '2026-12-23', 90); const c = B.merge(a, b), d = B.merge(b, a); assert.strictEqual(c.xp, m.xp + 17); assert.strictEqual(d.xp, c.xp); assert.strictEqual(c.days['2026-12-23'], 150); });
t('Alte Sicherung ohne Zählwerk laden', () => { const c = B.merge(phone, old); assert.strictEqual(c.xp, phone.xp); assert.deepStrictEqual(c.days, phone.days); });
t('Nie weniger als vorher', () => { for (const [a, b] of [[phone, pad], [pad, phone], [phone, base()], [m, old]]) { const c = B.merge(a, b); assert.ok(c.xp >= a.xp); for (const k in a.days) assert.ok(c.days[k] >= a.days[k]); for (const k in a.lessons) assert.ok(c.lessons[k].stars >= a.lessons[k].stars); for (const k in a.stages) assert.ok(c.stages[k].stars >= a.stages[k].stars); for (const k in a.known) assert.ok(c.known[k]); } });
t('Ersetzen: Summen der Sicherung, Mikrofon-Werte von hier', () => { const r = B.replace(pad, phone); assert.strictEqual(r.xp, phone.xp); assert.strictEqual(r.settings.sens, 0.8); assert.strictEqual(r.calib, undefined); assert.strictEqual(r.dev, pad.dev); assert.strictEqual(B.merge(r, phone).xp, phone.xp); });
t('Umzug auf dem gleichen Gerät nimmt Latenz und Einmessen mit', () => { const r = B.replace(B.initLed(base()), phone, true); assert.strictEqual(r.settings.latency, 0.11); assert.deepStrictEqual(r.calib, { tune: 0.1 }); assert.strictEqual(r.xp, phone.xp); });
t('Zurück zu einer Kopie: Summen exakt, danach neues Zählwerk', () => { const r = B.restore(phone); assert.strictEqual(r.xp, phone.xp); assert.deepStrictEqual(r.days, phone.days); assert.notStrictEqual(r.dev, phone.dev); r.xp += 5; assert.strictEqual(B.merge(r, phone).xp, phone.xp + 5); const q = B.restore(old); assert.strictEqual(q.xp, 340); });
t('Datei: packen und lesen, auch alter Text', () => { const u = B.unpack(B.pack(phone, '0.17.0', 'iPhone')); assert.strictEqual(u.info.device, 'iPhone'); assert.strictEqual(u.state.xp, phone.xp); assert.strictEqual(B.unpack(JSON.stringify(old)).state.xp, 340); assert.throws(() => B.unpack('{"a":1}')); assert.throws(() => B.unpack('kein json')); });
t('Kopien: höchstens zwei je Anlass, exakt', () => {
  const m0 = new Map(), ls = { get length() { return m0.size; }, key: i => [...m0.keys()][i], getItem: k => (m0.has(k) ? m0.get(k) : null), setItem: (k, v) => m0.set(k, String(v)), removeItem: k => m0.delete(k) };
  ls.setItem('guitarpal.v1', 'X'); for (let i = 1; i <= 4; i++) B.snap(ls, 'stand' + i, 'update', '0.1' + i, 1000 + i);
  B.snap(ls, 'imp', 'import', '0.17.0', 2000);
  const s = B.snaps(ls); assert.strictEqual(s.length, 3); assert.strictEqual(s[0].why, 'import'); assert.strictEqual(ls.getItem(s[1].key), 'stand4'); assert.strictEqual(s[1].ver, '0.14'); assert.strictEqual(ls.getItem('guitarpal.v1'), 'X');
});
t('Kopie bei vollem Speicher: älteste weicht', () => {
  const m0 = new Map(), ls = { get length() { return m0.size; }, key: i => [...m0.keys()][i], getItem: k => m0.get(k) || null, setItem: (k, v) => { let sz = 0; for (const [a, b] of m0) if (a !== k) sz += b.length; if (sz + v.length > 25) throw new Error('quota'); m0.set(k, v); }, removeItem: k => m0.delete(k) };
  B.snap(ls, '1234567890', 'update', '1', 1); B.snap(ls, 'abcdefghij', 'import', '1', 2); assert.ok(B.snap(ls, 'ABCDEFGHIJ', 'restart', '1', 3)); assert.deepStrictEqual(B.snaps(ls).map(x => x.why), ['restart', 'import']);
});
t('ZIP mit WAV ist lesbar', () => {
  const pcm = Int16Array.from({ length: 480 }, (_, i) => Math.round(9000 * Math.sin(i / 5)));
  const z = B.zip([{ name: 'daten.json', data: '{"a":"ä"}' }, { name: 'klang/D 1.wav', data: B.wav(pcm, 48000) }]);
  const f = require('path').join(require('os').tmpdir(), 'gp_test.zip'); require('fs').writeFileSync(f, z);
  const out = require('child_process').execFileSync('python3', ['-I', '-c', 'import zipfile,sys,wave,io\nz=zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None\nw=wave.open(io.BytesIO(z.read("klang/D 1.wav")))\nprint(z.read("daten.json").decode(), w.getframerate(), w.getnframes())', f], { encoding: 'utf8' }).trim();
  assert.strictEqual(out, '{"a":"ä"} 48000 480');
});
t('Video: gehörte Akkorde schlagen ältere Abgleiche, ganz gehört schlägt halb gehört', () => {
  const w = (n, part) => ({ v: 'x', own: { b: Array(n).fill('G'), t: Array(n).fill(0), part } }), X = { yt: { s: { v: 'x', map: Array(40).fill([0, 0]) }, t: w(20, 60), u: w(70) } }, Z = { yt: { s: w(30), t: w(90), u: { v: 'x' } } };
  for (const m of [B.merge(X, Z), B.merge(Z, X)]) { assert.strictEqual(m.yt.s.own.b.length, 30); assert.strictEqual(m.yt.t.own.b.length, 90); assert.strictEqual(m.yt.u.own.b.length, 70); }
});
t('Country-Anschlag: Stufen beider Geräte, alte Schritte werden beim Öffnen ergänzt', () => {
  const G = require('../src/groove.js'), X = { cs: { s: {}, b: {}, n: 5, j: { v: 1, at: 'dw', lv: { dd: { n: 3, ok: 1, best: 72, bpm: 76, last: 5 }, dw: { n: 1, ok: 0, best: 0, bpm: 60, last: 9 } } } } }, Z = { cs: { s: { wechsel: { n: 1, ok: 1, stars: 2 } }, b: { leiter: 80 }, n: 9 } };
  for (const m of [B.merge(X, Z), B.merge(Z, X)]) { assert.strictEqual(m.cs.j.lv.dd.best, 72); const j = G.state(m.cs); assert.strictEqual(j.lv.es.best, 80); assert.strictEqual(j.lv.dd.n, 3); assert.strictEqual(m.cs.n, 9); }
  const m = B.merge(X, { cs: { s: {}, b: {}, n: 1, j: { v: 1, at: 'es', lv: { dw: { n: 2, ok: 1, best: 64, bpm: 68, last: 20 }, es: { n: 1, ok: 0, best: 0, bpm: 56, last: 30 } } } } });
  assert.deepStrictEqual([m.cs.j.at, m.cs.j.lv.dw.ok, m.cs.j.lv.dw.bpm, m.cs.j.lv.dw.best], ['es', 1, 68, 64]);
});
console.log(`Sicherung: ${n} Prüfungen ok${process.exitCode ? ', mit Fehlern' : ''}`);
