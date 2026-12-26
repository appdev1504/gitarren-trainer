"""Umstieg: Fortschritt aus alten Versionen muss vollständig erhalten bleiben.
Öffnet die echte alte App (aus der Git-Geschichte), füllt sie mit einem reichen Stand, wechselt auf derselben Adresse zur
neuen Version und vergleicht Feld für Feld.   python3 test/umstieg.py [Versionen]"""
import json, os, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, 'test', 'shots')
VER = {'0.6': 'd50f888', '0.9': '7fcae0f', '0.10': 'dce66cb', '0.13': 'a794475', '0.14': 'cde16a9', '0.15': 'ed0c547', '0.16': 'f5cadb9', '0.17': '9d1d602', '0.18': 'b93d80a'}
PORT = 8767
tmp = tempfile.mkdtemp()

# Reicher Stand, wie ihn die alte Version selbst speichern würde: alle Lektionen bis zur Hälfte, Etappen, Zeiten, Wiederholungen
FILL = """(() => {
  const L = GTData.LEVELS.filter(l => !l.soon).flatMap(l => l.lessons.map(x => x.id)), now = Date.now(), D = 864e5;
  const key = d => { const x = new Date(now - d * D); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
  const st = GTApp.st();
  L.slice(0, Math.ceil(L.length / 2)).forEach((id, i) => { st.lessons[id] = { stars: 1 + i % 3, plays: 1 + i % 4, last: now - i * 1e7 }; });
  const S = GTData.SONGS.filter(s => s.group !== 'Übungen').slice(0, 6);
  S.forEach((s, i) => { for (const sg of ['griffe', 'wechsel', 'teile', 'langsam', 'schneller', 'auftritt'].slice(0, 2 + i)) for (const lv of (GTArrange && GTArrange.levels ? ['', '~leicht'] : [''])) st.stages[s.id + lv + ':' + sg] = { stars: 1 + (i + sg.length) % 3, plays: 2, last: now - 5e8 }; st.songStats[s.id] = { stars: 1 + i % 3, plays: 3, last: now }; });
  for (let d = 1; d < 30; d++) if (d % 6) st.days[key(d)] = 200 + 37 * d;
  st.days[key(0)] = 95;
  st.xp = 1234; st.bestCombo = 33; st.rhythm = 0.71; st.onboarded = true;
  Object.assign(st.known, { Em: now - 9e8, G: now - 8e8, C: now - 7e8, D: now - 6e8 });
  Object.assign(st.chg, { 'C|G': { n: 9, avg: 2.13, best: 1.2 }, 'D|G': { n: 4, avg: 2.9, best: 2.2 } });
  Object.assign(st.changes, { 'C-G': 22, last: ['G', 'C'] });
  st.songs.push({ id: 'imp-7', title: 'Eigener Song', artist: 'Ich', bpm: 90, beats: 4, capo: 0, sections: [{ name: 'Strophe', seq: [{ c: 'G', b: 4 }, { c: 'C', b: 4 }, { c: 'D', b: 4 }, { c: 'G', b: 4 }] }], form: [0] });
  st.tempo[S[0].id] = 0.8; st.goal = S[2].id; st.paths[S[1].id] = { capo: 0, lv: 'leicht' };
  st.settings.goal = 15; st.settings.latency = 0.123; st.settings.latencyMeasured = true; st.settings.sens = 1.2;
  if (st.yt) st.yt[S[0].id] = { v: 'abcdefghijk', map: [[0, 0], [2, 4]], off: 0.1 };
  if (st.rev) Object.assign(st.rev, { 'c:Em': { box: 4, due: 20900, last: 20890, n: 6 }, 'w:C|G': { box: 2, due: 20800, last: 20799, n: 3 } });
  if (st.badges) Object.assign(st.badges, { em: now - 1e9, tag: now - 2e8, gcd: now - 5e8 });
  if ('festigen' in st || GTApp.festigenSong) st.festigen = Object.assign({}, st.festigen, { 'l1-em7': { song: S[0].id, why: 'Test', done: true } });
  if (GTApp.workoutDone) st.workout = { day: key(0), done: ['warm', 'learn', 'song'], xp0: 1200, fin: true, snap: { chg: {}, rev: {}, known: [] } };
  // ab v0.17: Takte am Original, automatisch abgeglichenes Video, „Das war richtig“, geschaffte Trainings, eigene Bestwerte
  if (st.cs && st.cs.s) { st.cs.s.daumen = { n: 2, ok: 1, stars: 3, last: now - 3e8 }; st.cs.s.finger = { n: 1, ok: 1, stars: 2, last: now - 2e8 }; st.cs.b.daumen = 61; st.cs.b.finger = 57; st.cs.n = 412; }
  if (st.fix) { st.fix[S[4].id] = { at: now - 2e8, sig: 'x', k: { 1: 1 }, half: 2 }; st.right.G = 2; st.trained[key(3)] = 1; st.yt[S[3].id] = { v: 'zyxwvutsrqp', map: null, off: 0.05, rate: 0.75, auto: { p: [1.2, 4.4, 8.1], end: 12.5, form: [0], gap: {} } }; if (st.mine) st.mine[S[1].id] = { best: 3, plays: 2 }; }
  st.calib = { at: now - 1e8, tune: 0.07, floor: -70, strings: [0.1, 0, 0, 0, 0, 0], chords: { Em: { key: 'x', c: Array(12).fill(0.1) } } };
  localStorage.setItem('guitarpal.v1', JSON.stringify(st));
  return st;
})()"""

# Diese Felder dürfen sich nicht ändern (days und xp nur nach oben)
CHECK = """(old => { const n = GTApp.st(), bad = [], eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const moved = { 'l1-saiten': 'l0-halten', 'l1-em': 'l0-em', 'l1-bass': 'l2-bass' };
  for (const k of ['stages', 'songStats', 'changes', 'songs', 'tempo', 'paths', 'known', 'chg', 'yt', 'rev', 'festigen', 'calib', 'days', 'fix', 'right', 'trained', 'mine', 'tuned']) for (const i in old[k] || {}) if (!eq(old[k][i], (n[k] || {})[i])) bad.push(k + '.' + i);
  for (const i in old.lessons) { const t = n.lessons[i] || n.lessons[moved[i]]; if (!t || t.stars < old.lessons[i].stars) bad.push('lessons.' + i); }
  for (const i in old.badges || {}) if (!n.badges[i]) bad.push('badges.' + i);
  for (const i in old.settings) if (!eq(old.settings[i], n.settings[i]) && !['ui', 'view', 'diag'].includes(i)) bad.push('settings.' + i);
  for (const k of ['xp', 'bestCombo']) if (!(n[k] >= old[k])) bad.push(k);
  for (const k of ['goal', 'rhythm']) if (!eq(old[k], n[k])) bad.push(k);
  const snap = Object.keys(localStorage).filter(k => k.startsWith('guitarpal.snap.')), raw = snap.map(k => localStorage.getItem(k));
  return { verloren: bad, version: n.ver, kopien: snap.length, kopie_exakt: raw.includes(JSON.stringify(old)), lektionen: Object.keys(n.lessons).length, etappen: Object.keys(n.stages).length, xp: [old.xp, n.xp], training_zaehlt: !!n.trained && Object.keys(n.trained).length }; })"""

srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', ROOT], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
out = {}
try:
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=['--no-sandbox'])
        for v in ([] if sys.argv[1:] == ['fuzz'] else sys.argv[1:] or VER):
            old = os.path.join(tmp, v + '.html')
            with open(old, 'wb') as f:
                f.write(subprocess.check_output(['git', '-C', ROOT, 'show', VER[v] + ':index.html']))
            ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
            pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:200]))
            html = open(old, encoding='utf8').read()
            pg.route('**/index.html*', lambda r: r.fulfill(body=html, content_type='text/html; charset=utf-8'))
            url = f'http://localhost:{PORT}/index.html'
            pg.goto(url); pg.wait_for_timeout(500)
            pg.evaluate(FILL)
            pg.reload(); pg.wait_for_timeout(500)      # die alte App lädt und speichert ihren Stand selbst
            for t in ['kurs', 'songs', 'ich', 'heute']:
                try: pg.evaluate(f"GTApp.go && GTApp.go('{t}')")
                except Exception: pass
                pg.wait_for_timeout(120)
            pg.wait_for_timeout(500)
            before = pg.evaluate("JSON.parse(localStorage.getItem('guitarpal.v1'))")
            pg.unroute('**/index.html*')
            pg.goto(url); pg.wait_for_timeout(900)
            if not pg.evaluate("typeof GTApp !== 'undefined'"):      # Start gescheitert: Fehler zeigen, weiter mit der nächsten Version
                out['v' + v] = {'START_GESCHEITERT': errs[:3], 'speicher_unveraendert': pg.evaluate("localStorage.getItem('guitarpal.v1')") == json.dumps(before, separators=(',', ':'), ensure_ascii=False)}
                ctx.close(); continue
            r = pg.evaluate(CHECK + '(' + json.dumps(before) + ')')
            for t in ['kurs', 'songs', 'werkzeuge', 'ich', 'heute']:
                pg.evaluate(f"GTApp.go('{t}')"); pg.wait_for_timeout(150)
            pg.reload(); pg.wait_for_timeout(700)      # zweiter Start: keine weitere Kopie, nichts geändert
            r2 = pg.evaluate(CHECK + '(' + json.dumps(before) + ')')
            r['zweiter_start'] = {'verloren': r2['verloren'], 'kopien': r2['kopien']}
            r['fehler'] = errs[:4]
            if v == '0.17':
                os.makedirs(SHOTS, exist_ok=True)
                pg.screenshot(path=os.path.join(SHOTS, 'umstieg_heute.png'), full_page=True)
                pg.evaluate("GTApp.go('ich')"); pg.wait_for_timeout(300)
                pg.screenshot(path=os.path.join(SHOTS, 'umstieg_ich.png'), full_page=True)
            out['v' + v] = r
            ctx.close()
        # Zufällig beschädigte und lückenhafte Stände: Die App muss immer starten, alle Seiten zeigen und behalten, was da ist
        if not sys.argv[1:] or sys.argv[1:] == ['fuzz']:
            ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True); pg = ctx.new_page(); errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.on('console', lambda m: errs.append('konsole: ' + m.text[:200]) if m.type == 'error' and 'Failed to load' not in m.text else None)
            url = f'http://localhost:{PORT}/index.html'; pg.goto(url); pg.wait_for_timeout(500); pg.evaluate(FILL)
            base = pg.evaluate("JSON.parse(localStorage.getItem('guitarpal.v1'))"); bad = []; n = 0
            import random, copy; rnd = random.Random(5); today = time.strftime('%Y-%m-%d')
            def mutate(k):
                s = copy.deepcopy(base); note = []
                for q in ['ver', 'led', 'dev', 'trained', 'tuned', 'mine', 'fix', 'right', 'bak']: s.pop(q, None)
                for _ in range(rnd.randint(1, 5)):
                    w = rnd.choice(['weg', 'null', 'kindweg', 'fremd', 'training'])
                    key = rnd.choice([x for x in s if x not in ('onboarded',)])
                    if w == 'weg': s.pop(key); note.append('-' + key)
                    elif w == 'null': s[key] = None; note.append(key + '=null')
                    elif w == 'kindweg' and isinstance(s.get(key), dict) and s[key]: c = rnd.choice(list(s[key])); s[key].pop(c); note.append(f'-{key}.{c}')
                    elif w == 'fremd':
                        s.setdefault('stages', {}); s['goal'] = rnd.choice(['gibts-nicht', 'gibts-nicht~leicht', 'lady-may~einstieg', 'lady-may#0-1']); note.append('goal=' + s['goal'])
                        if isinstance(s['stages'], dict): s['stages']['gibts-nicht~leicht:auftritt'] = {'stars': 3, 'plays': 1}
                        if isinstance(s.get('rev'), dict): s['rev']['c:Xyz9'] = {'box': 2, 'due': 1, 'last': 1, 'n': 1}
                        if isinstance(s.get('festigen'), dict): s['festigen']['l0-c'] = {'song': 'gibts-nicht', 'why': 'x'}
                    elif w == 'training':
                        done = rnd.sample(['warm', 'learn', 'song'], rnd.randint(0, 3)); s['workout'] = {'day': rnd.choice([today, '2026-12-01']), 'done': done, 'xp0': 5, 'fin': rnd.random() < 0.5}; note.append('training=' + ','.join(done))
                return s, note
            for k in range(60):
                s, note = mutate(k); errs.clear()
                pg.goto('about:blank'); pg.goto(f'http://localhost:{PORT}/tools/build.mjs'); pg.evaluate("s => { localStorage.clear(); localStorage.setItem('guitarpal.v1', JSON.stringify(s)); }", s)
                pg.goto(url); pg.wait_for_timeout(180)
                res = pg.evaluate('''old => { if (typeof GTApp === 'undefined') return ['START']; const f = [], n = GTApp.st();
                  for (const t of ['kurs', 'songs', 'werkzeuge', 'ich', 'heute']) { GTApp.go(t); if (document.querySelector('.rescue')) f.push('Seite ' + t); }
                  try { GTApp.workoutPlan(); GTApp.nextSong(); GTApp.mineList(5); } catch (e) { f.push('Plan: ' + e.message); }
                  for (const k of ['lessons', 'stages', 'songStats', 'known', 'chg', 'songs', 'yt']) if (old[k]) for (const i in old[k]) if (!(n[k] || {})[i]) f.push('verloren ' + k + '.' + i);
                  if (old.xp > n.xp) f.push('xp'); for (const d in old.days || {}) if (old.days[d] && !(n.days[d] >= old.days[d])) f.push('days.' + d);
                  return f; }''', s)
                n += 1
                if res or errs: bad.append({'stand': note, 'fehler': res, 'konsole': list(errs)[:3]})
            out['zufall'] = {'geprueft': n, 'fehler': bad[:8], 'anzahl_fehler': len(bad)}
            ctx.close()
        b.close()
finally:
    srv.terminate()
print(json.dumps(out, indent=1, ensure_ascii=False))
