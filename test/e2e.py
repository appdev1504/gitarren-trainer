"""Ende-zu-Ende: echte Seite in Chrome, Mikrofon = WAV-Datei. python3 test/e2e.py [szenario]"""
import os, json, re, sys, time, subprocess, traceback
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = ROOT
SHOTS = os.path.join(ROOT, 'test', 'shots')
os.makedirs(SHOTS, exist_ok=True)
PORT = 8765

srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', DIST], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
results = {}

# Mikro-Ersatz, der sich taktgenau starten lässt: Das App-Mikro hängt an einem Gain-Knoten, in den der Test eine WAV einspeist
MIC_PATCH = """(() => { const C = window.AudioContext || window.webkitAudioContext; C.prototype.createMediaStreamSource = function () { const g = this.createGain(); window.__micIn = g; return g; }; })()"""
FEED = """async ([sel, url, first]) => { const d = eval(sel), tr = d.tr(), ctx = GTAudio.ctx;
  const ab = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
  const s = ctx.createBufferSource(); s.buffer = ab; s.connect(window.__micIn);
  const when = tr.timeOf(0) + GTAudio.latency - first, now = ctx.currentTime;
  s.start(Math.max(now, when), Math.max(0, now - when));
  return { vorlauf_s: Math.round((when - now) * 100) / 100 }; }"""


def browser(p, wav):
    return p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True, args=[
        '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
        f'--use-file-for-fake-audio-capture={wav}', '--autoplay-policy=no-user-gesture-required', '--no-sandbox'])


def page_for(b, onboarded=True, dark=False):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, color_scheme='dark' if dark else 'light')
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    if onboarded:
        pg.add_init_script("localStorage.setItem('guitarpal.v1', JSON.stringify({onboarded:true}))")
    pg.goto(f'http://localhost:{PORT}/index.html')
    pg.wait_for_timeout(600)
    return pg, errs


def shot(pg, name):
    pg.screenshot(path=os.path.join(SHOTS, name + '.png'))


def start_mic(pg, tag=''):
    # Knopf im obersten offenen Fenster (darunter liegende Fenster haben eigene, verdeckte Knöpfe)
    ovs = pg.locator('.ov.in')
    btn = ovs.last.locator('[data-mic]').first if ovs.count() else pg.locator('[data-mic]').first
    if not btn.count():
        btn = pg.locator('[data-mic]').first
    if btn.count() and btn.is_visible():
        try:
            btn.click(timeout=10000)
        except Exception as e:
            print('start_mic', tag, 'Klick hing:', str(e).split('\n')[0][:120], file=sys.stderr)
            btn.dispatch_event('click')
        pg.wait_for_timeout(900)


def tour(p):
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    pg, errs = page_for(b, onboarded=False)
    shot(pg, '01_onboarding')
    start_mic(pg)
    pg.wait_for_timeout(1500)
    lvl = pg.evaluate("GTAudio.det ? [GTAudio.det.peakLevel, GTAudio.nodeType] : null")
    shot(pg, '02_onboarding_mic')
    pg.locator('.onb [data-close]').click()
    pg.wait_for_timeout(400)
    shot(pg, '03_heute')
    for t in ['kurs', 'songs', 'werkzeuge', 'ich']:
        pg.locator(f'#tabs [data-tab="{t}"]').click()
        pg.wait_for_timeout(300)
        shot(pg, f'04_{t}')
    pg.locator('#tabs [data-tab="werkzeuge"]').click()
    pg.locator('[data-tool="chords"]').click()
    pg.wait_for_timeout(400)
    shot(pg, '05_griffe')
    pg.locator('.libc[data-c="G"]').click()
    pg.wait_for_timeout(500)
    start_mic(pg)
    ok = False
    for _ in range(40):
        pg.wait_for_timeout(250)
        m = pg.locator('.test .msg').first
        if m.count() and 'Richtig' in m.inner_text():
            ok = True
            break
    shot(pg, '06_griff_test_G')
    results['tour'] = {'micLevel': lvl, 'chordTestG': ok, 'errors': errs[:10]}
    b.close()


def lesson_em(p):
    b = browser(p, os.path.join(ROOT, 'test/e2e/em.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openLesson('l0-em')")
    pg.wait_for_timeout(400)
    shot(pg, '10_lesson_info')
    pg.locator('[data-next]').click()
    pg.wait_for_timeout(400)
    start_mic(pg)
    log = []
    t0 = time.time()
    for _ in range(120):
        pg.wait_for_timeout(250)
        if pg.locator('.gcheck').count():
            log.append('check@%.1f' % (time.time() - t0))
            break
        if _ == 8:
            shot(pg, '11_lesson_chord')
    shot(pg, '11b_lesson_check')
    # Griff-Check mit angeschlagenen Akkorden statt einzelner Saiten: überspringen
    pg.locator('.lesson [data-skip]').click(); pg.wait_for_timeout(500)
    log.append(pg.locator('.lesson .step h2').first.inner_text())
    pg.locator('.lesson [data-skip]').click(); pg.wait_for_timeout(600)
    done = pg.locator('.step.done').count() > 0
    shot(pg, '12_lesson_done')
    st = pg.evaluate("GTApp.st().lessons")
    results['lesson_em'] = {'done': done, 'log': log, 'secs': round(time.time() - t0, 1), 'stored': st, 'known': pg.evaluate("Object.keys(GTApp.st().known)"), 'errors': errs[:10]}
    b.close()


def lesson_notes(p):
    b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openLesson('l0-halten')")
    pg.wait_for_timeout(300)
    pg.locator('[data-next]').click()
    pg.wait_for_timeout(300)
    pg.locator('[data-next]').click()
    pg.wait_for_timeout(300)
    start_mic(pg)
    pg.wait_for_timeout(2500)
    shot(pg, '20_tuner_step')
    pg.locator('.lesson [data-skip]').click()
    pg.wait_for_timeout(300)
    shot(pg, '20b_strings_info')
    pg.locator('[data-next]').click()
    pg.wait_for_timeout(400)
    dots = 0
    t0 = time.time()
    done = False
    for _ in range(80):
        pg.wait_for_timeout(250)
        if pg.locator('.step.done').count():
            done = True
            dots = 6
            break
        dots = pg.locator('.notes .ndots i.done').count()
        if _ == 6:
            shot(pg, '21_notes_step')
    results['lesson_notes'] = {'notesDone': dots, 'lessonDone': done, 'secs': round(time.time() - t0, 1), 'errors': errs[:10]}
    b.close()


def player_wait(p):
    b = browser(p, os.path.join(ROOT, 'test/e2e/valley.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openPlayer(GTApp.findSong('down-in-the-valley'), {mode:'wait'})")
    pg.wait_for_timeout(500)
    shot(pg, '30_player_wait_idle')
    pg.locator('[data-go]').click()
    pg.wait_for_timeout(400)
    start_mic(pg)
    done = False
    t0 = time.time()
    for k in range(160):
        pg.wait_for_timeout(250)
        if pg.locator('.psheet.result:not([hidden])').count():
            done = True
            break
        if k == 16:
            shot(pg, '31_player_wait_running')
    shot(pg, '32_player_wait_result')
    sc = pg.locator('.score').first.inner_text()
    results['player_wait'] = {'done': done, 'secs': round(time.time() - t0, 1), 'score': sc, 'errors': errs[:10]}
    b.close()


def player_play(p):
    b = browser(p, os.path.join(ROOT, 'test/e2e/valley.wav'))
    pg, errs = page_for(b, dark=True)
    pg.evaluate("GTApp.openPlayer(GTApp.findSong('clementine'), {mode:'play'})")
    pg.wait_for_timeout(400)
    pg.locator('[data-go]').click()
    pg.wait_for_timeout(300)
    start_mic(pg)
    pg.wait_for_timeout(5000)
    shot(pg, '40_player_play_dark')
    info = pg.evaluate("""(() => { const c = document.querySelector('.hw'); return { w: c.width, h: c.height, onsets: GTAudio.det ? GTAudio.det.onsets.length : -1, sr: GTAudio.ctx.sampleRate, state: GTAudio.ctx.state }; })()""")
    results['player_play'] = {'info': info, 'errors': errs[:10]}
    b.close()


def rhythm(p):
    # Audio taktgenau eingespeist (MIC_PATCH/FEED), damit das Timing-Ergebnis nicht von der zufälligen Phase der Mikro-Schleife abhängt
    b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    pg.add_init_script("localStorage.setItem('guitarpal.v1', JSON.stringify({onboarded:true}))")
    pg.add_init_script(MIC_PATCH)
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(600)
    pg.evaluate("GTApp.openLesson('l0-takt')")
    pg.wait_for_timeout(300)
    pg.locator('[data-next]').click()
    pg.wait_for_timeout(300)
    start_mic(pg)
    pg.locator('.ex [data-go]').click()
    pg.wait_for_timeout(150)
    pg.evaluate(FEED, ["document.querySelector('.ex .player').parentElement._dbg", '/test/e2e/open_w60.wav', 0.4])
    pg.wait_for_timeout(150)
    done = False
    t0 = time.time()
    for k in range(120):
        pg.wait_for_timeout(250)
        if pg.locator('.psheet.result:not([hidden])').count():
            done = True
            break
        if k == 20:
            shot(pg, '50_rhythm_running')
    shot(pg, '51_rhythm_result')
    txt = pg.locator('.psheet.result').inner_text() if done else ''
    dbg = pg.evaluate("(() => { const b = document.querySelector('.ex .player').parentElement; const d = b._dbg; return { hits: d.hits.map(h => [h.at, h.res, h.dt === undefined ? null : Math.round(h.dt*1000)]), evs: d.tl.events.map(e => [e.c, e.frames, e.ok]), lat: GTAudio.latency }; })()")
    results['rhythm_dbg'] = dbg
    results['rhythm'] = {'done': done, 'secs': round(time.time() - t0, 1), 'result': txt.replace('\n', ' | '), 'errors': errs[:10]}
    b.close()


def importer(p):
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    pg, errs = page_for(b)
    pg.locator('#tabs [data-tab="songs"]').click()
    pg.locator('[data-g="Meine Songs"]').click()
    pg.wait_for_timeout(200)
    pg.locator('[data-import]').click()
    pg.wait_for_timeout(300)
    pg.locator('textarea.sheet').fill(open(os.path.join(ROOT, 'test', 'sample_sheet.txt')).read())
    pg.locator('[data-parse]').click()
    pg.wait_for_timeout(400)
    shot(pg, '60_import_preview')
    pg.locator('[data-save]').click()
    pg.wait_for_timeout(900)
    shot(pg, '61_import_player')
    songs = pg.evaluate("GTApp.st().songs.map(s => ({t: s.title, a: s.artist, capo: s.capo, n: s.sections.length}))")
    results['import'] = {'songs': songs, 'errors': errs[:10]}
    b.close()


def sheet(p):
    b = browser(p, os.path.join(ROOT, 'test/e2e/gfc.wav'))
    pg, errs = page_for(b)
    pg.locator('#tabs [data-tab="songs"]').click()
    pg.wait_for_timeout(300)
    shot(pg, '70_songs_alle')
    pg.locator('[data-g="Tyler Childers"]').click()
    pg.wait_for_timeout(200)
    shot(pg, '71_songs_childers')
    pg.evaluate("GTApp.openPlayer(GTApp.findSong('whitehouse-road'), {mode:'wait'})")
    pg.wait_for_timeout(600)
    pg.locator('[data-view="blatt"]').click()
    pg.wait_for_timeout(300)
    shot(pg, '72_sheet_idle')
    pg.locator('[data-go]').click()
    pg.wait_for_timeout(300)
    start_mic(pg)
    progress = []
    for k in range(60):
        pg.wait_for_timeout(250)
        sc = pg.locator('.score').first.inner_text()
        if k % 8 == 0: progress.append(sc)
        if k == 40: shot(pg, '73_sheet_running')
    now = pg.evaluate("(() => { const n = document.querySelector('.shbody .ch.now'); const d = document.querySelectorAll('.shbody .ch.done').length; return { now: n && n.textContent, ref: n && n.dataset.ref, done: d }; })()")
    pg.locator('[data-view="band"]').click()
    pg.wait_for_timeout(500)
    shot(pg, '74_band_view')
    results['sheet'] = {'progress': progress, 'now': now, 'errors': errs[:10]}
    b.close()


def chair(p):
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openPlayer(GTApp.findSong('the-chair'), {mode:'wait'})")
    pg.wait_for_timeout(600)
    pg.locator('[data-view="blatt"]').click()
    pg.wait_for_timeout(300)
    shot(pg, '75_chair_sheet')
    pg.evaluate("document.querySelector('.strip').scrollLeft = 99999")
    pg.wait_for_timeout(200)
    pg.locator('.sc[data-chord="E7/G#"]').click()
    pg.wait_for_timeout(500)
    shot(pg, '76_chord_e7gsharp')
    results['chair'] = {'errors': errs[:10]}
    b.close()


def import_sheet(p):
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    pg, errs = page_for(b)
    pg.locator('#tabs [data-tab="songs"]').click()
    pg.locator('[data-g="Meine Songs"]').click()
    pg.wait_for_timeout(200)
    pg.locator('[data-import]').click()
    pg.wait_for_timeout(300)
    pg.locator('textarea.sheet').fill(open(os.path.join(ROOT, 'test', 'sample_sheet.txt')).read())
    pg.locator('[data-parse]').click()
    pg.wait_for_timeout(400)
    pg.locator('[data-save]').click()
    pg.wait_for_timeout(900)
    shot(pg, '77_import_sheet_text')
    pg.locator('[data-go]').click()
    pg.wait_for_timeout(300)
    start_mic(pg)
    pg.wait_for_timeout(4000)
    shot(pg, '78_import_sheet_running')
    now = pg.evaluate("(() => { const n = document.querySelector('.shbody .ch.now'); return n && [n.textContent, n.dataset.ref, document.querySelectorAll('.shbody .ch.done').length]; })()")
    results['import_sheet'] = {'now': now, 'errors': errs[:10]}
    b.close()


def yousician(p):
    b = browser(p, os.path.join(ROOT, 'test/e2e/gfc.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openPlayer(GTApp.findSong('feathered-indians'), {mode:'wait'})")
    pg.wait_for_timeout(700)
    shot(pg, '80_band_idle')
    pg.locator('[data-close]').first.click()
    pg.wait_for_timeout(300)
    pg.evaluate("GTApp.openPlayer(GTApp.findSong('whitehouse-road'), {mode:'wait'})")
    pg.wait_for_timeout(500)
    pg.locator('[data-go]').click()
    pg.wait_for_timeout(300)
    start_mic(pg)
    pg.wait_for_timeout(9000)
    shot(pg, '81_band_wait_running')
    sc = pg.locator('.score').first.inner_text()
    pg.locator('[data-close]').first.click()
    pg.wait_for_timeout(300)
    pg.evaluate("GTApp.openTool('chords')")
    pg.wait_for_timeout(500)
    shot(pg, '82_library_neck')
    pg.locator('.libc[data-c="F"]').click()
    pg.wait_for_timeout(500)
    shot(pg, '83_chordtest_F')
    results['yousician'] = {'waitScore': sc, 'errors': errs[:10]}
    b.close()
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    pg, errs = page_for(b, dark=True)
    pg.evaluate("GTApp.openPlayer(GTApp.findSong('wagon-wheel'), {mode:'play'})")
    pg.wait_for_timeout(400)
    pg.locator('[data-go]').click()
    pg.wait_for_timeout(300)
    start_mic(pg)
    pg.wait_for_timeout(6500)
    shot(pg, '84_band_play_dark')
    pg.locator('[data-close]').first.click()
    pg.wait_for_timeout(300)
    pg.evaluate("GTApp.openLesson('l1-g')")
    pg.wait_for_timeout(500)
    shot(pg, '85_lesson_info_dark')
    results['yousician_dark'] = {'errors': errs[:10]}
    b.close()
    # weitere Ansichten und Bildschirmgrößen
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openTool('change')")
    pg.wait_for_timeout(600)
    shot(pg, '86_change')
    pg.locator('[data-close]').first.click(); pg.wait_for_timeout(300)
    pg.evaluate("GTApp.openPlayer(GTApp.findSong('all-my-exs'), {mode:'wait'})")
    pg.wait_for_timeout(500)
    pg.locator('[data-view="blatt"]').click(); pg.wait_for_timeout(400)
    shot(pg, '87_blatt')
    pg.locator('[data-close]').first.click(); pg.wait_for_timeout(300)
    pg.locator('nav [data-tab="ich"]').click(); pg.wait_for_timeout(400)
    pg.locator('[data-dg="box"]').click(); pg.wait_for_timeout(300)
    pg.evaluate("GTApp.openTool('chords')"); pg.wait_for_timeout(400)
    shot(pg, '88_library_box')
    pg.locator('[data-close]').first.click(); pg.wait_for_timeout(300)
    pg.locator('[data-dg="neck"]').click(); pg.wait_for_timeout(300)
    results['views'] = {'errors': errs[:10], 'diag': pg.evaluate("GTApp.st().settings.diag")}
    for (w, h, tag) in [(375, 667, 'se'), (390, 664, 'safari'), (820, 1180, 'ipad'), (1180, 820, 'ipadq'), (844, 390, 'phoneq')]:
        pg.set_viewport_size({'width': w, 'height': h}); pg.wait_for_timeout(200)
        pg.evaluate("GTApp.openPlayer(GTApp.findSong('amarillo-by-morning'), {mode:'wait'})")
        pg.wait_for_timeout(500)
        res = {}
        for v in ('band', 'blatt'):
            pg.locator(f'[data-view="{v}"]').click(); pg.wait_for_timeout(400)
            shot(pg, f'89_{tag}_{v}')
            res[v] = pg.evaluate("""(() => { const q = s => document.querySelector(s); const seg = [...document.querySelectorAll('.player .seg')].pop(); return {segBottom: Math.round(seg.getBoundingClientRect().bottom), vh: innerHeight, hw: Math.round(q('.hw').getBoundingClientRect().height), neck: Math.round(q('.pneck').getBoundingClientRect().width), sheet: Math.round(q('.sheetv').getBoundingClientRect().height)}; })()""")
        results['size_' + tag] = res
        pg.locator('[data-close]').first.click(); pg.wait_for_timeout(300)
    b.close()


def lernpfad(p):
    # 1) frischer Nutzer: Heute, Lernpfad, Song-Seite
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    pg, errs = page_for(b)
    shot(pg, 'a0_heute_neu')
    pg.locator('#tabs [data-tab="kurs"]').click(); pg.wait_for_timeout(400)
    shot(pg, 'a1_pfad_neu')
    summary = pg.evaluate("""(() => ['down-in-the-valley','feathered-indians','wagon-wheel','amarillo-by-morning','the-chair','tennessee-whiskey'].map(id => {
        const p = GTApp.songPath(GTApp.findSong(id));
        return id + ': ' + p.stages.map(s => s.id + '[' + s.steps.length + ',' + s.min + 'm]' + (s.id === 'wechsel' || s.id.startsWith('griffe') ? '(' + s.sub + ')' : '')).join(' ') + ' capo=' + p.capo;
      }))()""")
    pg.evaluate("GTApp.openSongWeg('feathered-indians')"); pg.wait_for_timeout(500)
    shot(pg, 'a2_songweg_neu')
    pg.locator('[data-close]').first.click(); pg.wait_for_timeout(300)
    b.close()
    # 2) Fortschritt simulieren: Level 1 und 2 fertig, Song-Weg angefangen
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); errs2 = []
    pg.on('pageerror', lambda e: errs2.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs2.append(f'console.{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    pg.add_init_script("""(() => {
      const L = {}; ['l1-saiten','l1-bass','l1-em','l1-takt','l1-g','l1-d','l1-c','l1-gcd','l1-song1','l1-song2','l2-boom','l2-a','l2-e','l2-am','l2-sept','l2-b7','l2-songs'].forEach((id, i) => L[id] = { stars: 1 + (i % 3), plays: 1, last: 1 });
      const S = { 'wagon-wheel:griffe': { stars: 3, plays: 1 }, 'wagon-wheel:wechsel': { stars: 2, plays: 1 }, 'deeper-than-the-holler:griffe': {stars: 3, plays: 1}, 'deeper-than-the-holler:wechsel': {stars: 3, plays: 1}, 'deeper-than-the-holler:teile': {stars: 2, plays: 1}, 'deeper-than-the-holler:langsam': {stars: 2, plays: 1}, 'deeper-than-the-holler:schneller': {stars: 3, plays: 1}, 'deeper-than-the-holler:auftritt': {stars: 2, plays: 1} };
      localStorage.setItem('guitarpal.v1', JSON.stringify({ onboarded: true, lessons: L, stages: S, goal: 'wagon-wheel', xp: 640,
        chg: { 'C|G': { n: 5, avg: 1.4, best: 1 }, 'D|G': { n: 4, avg: 2.6, best: 1.8 }, 'C|D': { n: 3, avg: 1.9, best: 1.2 } }, rhythm: 0.71, songStats: { 'clementine': { stars: 2, plays: 3 } } }));
    })()""")
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(700)
    shot(pg, 'a3_heute_fortschritt')
    pg.locator('#tabs [data-tab="kurs"]').click(); pg.wait_for_timeout(400)
    shot(pg, 'a4_pfad_fortschritt')
    pg.evaluate("document.querySelector('.lvl:nth-of-type(2)').scrollIntoView()"); pg.wait_for_timeout(200)
    shot(pg, 'a5_pfad_level2')
    pg.evaluate("document.querySelector('.lvl:nth-of-type(3)').scrollIntoView()"); pg.wait_for_timeout(200)
    shot(pg, 'a6_pfad_level3')
    pg.locator('#tabs [data-tab="ich"]').click(); pg.wait_for_timeout(400)
    pg.evaluate("document.querySelector('.skills').scrollIntoView()"); pg.wait_for_timeout(200)
    shot(pg, 'a7_ich_faehigkeiten')
    pg.locator('#tabs [data-tab="songs"]').click(); pg.wait_for_timeout(400)
    shot(pg, 'a8_songs')
    info = pg.evaluate("(() => { const s = GTApp.st(); return { badges: Object.keys(s.badges), training: GTApp.workoutPlan().next.map(x => x.id), next: GTApp.nextSong().song.id }; })()")
    b.close()
    results['lernpfad'] = {'paths': summary, 'info': info, 'errors': (errs + errs2)[:12]}


def songweg_run(p):
    # Etappen wirklich durchspielen: Down in the Valley mit simuliertem Mikro
    b = browser(p, os.path.join(ROOT, 'test/e2e/valley.wav'))
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    pg.add_init_script("""localStorage.setItem('guitarpal.v1', JSON.stringify({ onboarded: true, lessons: { 'l1-em': {stars:3,plays:1}, 'l1-g': {stars:3,plays:1}, 'l1-d': {stars:2,plays:1} } }))""")
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(700)
    pg.evaluate("GTApp.openSongWeg('down-in-the-valley')"); pg.wait_for_timeout(500)
    shot(pg, 'b0_valley_songweg')
    log = []
    # Etappe 0 (seit v0.10): Anhören. Die Gitarre spielt vor, „Weiter“ schließt die Etappe ab
    log.append('erste: ' + pg.locator('.sw .stages .stg').first.inner_text().split('\n')[0])
    pg.locator('[data-stage="0"]').click(); pg.wait_for_timeout(900)
    start_mic(pg)
    log.append('modus: ' + str(pg.evaluate("document.querySelector('.lesson .exbox > div')._dbg.P.mode")))
    pg.evaluate("document.querySelector('.lesson .exbox > div')._dbg.listenDone()"); pg.wait_for_timeout(300)
    pg.locator('.lesson .psheet [data-next]').click(); pg.wait_for_timeout(700)
    log.append(pg.locator('.lesson .step.done h2').first.inner_text() if pg.locator('.lesson .step.done').count() else 'kein Abschluss 0')
    # Etappe 1: Griffe auffrischen (G, D)
    pg.locator('[data-nextstage]').click(); pg.wait_for_timeout(500)
    start_mic(pg)
    for k in range(80):
        pg.wait_for_timeout(250)
        if pg.locator('.lesson .step.done').count():
            break
        if k in (30, 55) and pg.locator('.lesson [data-skip]').count():
            pg.locator('.lesson [data-skip]').first.click(); log.append('skip@' + str(k))
    shot(pg, 'b1_etappe1_fertig')
    log.append(pg.locator('.lesson .step.done h2').first.inner_text() if pg.locator('.lesson .step.done').count() else 'kein Abschluss')
    # Weiter zu Etappe 2 (Wechsel) -> überspringen, dann Etappe 3 (Teile, Warte-Modus mit valley.wav)
    pg.locator('[data-nextstage]').click(); pg.wait_for_timeout(700)
    for k in range(60):
        pg.wait_for_timeout(250)
        if pg.locator('.lesson .step.done').count():
            break
        if k % 20 == 19 and pg.locator('.lesson [data-skip]').count():
            pg.locator('.lesson [data-skip]').first.click(); log.append('skip2@' + str(k))
    log.append(pg.locator('.lesson .step.done h2').first.inner_text() if pg.locator('.lesson .step.done').count() else 'kein Abschluss 2')
    pg.locator('[data-nextstage]').click(); pg.wait_for_timeout(700)
    shot(pg, 'b2_teile_start')
    log.append('autostart' if 'Start' not in pg.locator('.lesson [data-go]').inner_text() else 'kein autostart')
    if 'Start' in pg.locator('.lesson [data-go]').inner_text(): pg.locator('.lesson [data-go]').click()
    pg.wait_for_timeout(300)
    for k in range(200):
        pg.wait_for_timeout(250)
        if pg.locator('.lesson .psheet.result:not([hidden])').count():
            break
        if k == 20: shot(pg, 'b3_teile_laeuft')
    shot(pg, 'b4_teile_ergebnis')
    if pg.locator('.lesson .psheet.result [data-next]').count():
        pg.locator('.lesson .psheet.result [data-next]').click(); pg.wait_for_timeout(500)
    shot(pg, 'b5_teile_fertig')
    log.append(pg.locator('.lesson .step.done h2').first.inner_text() if pg.locator('.lesson .step.done').count() else 'kein Abschluss 3')
    # Etappe 4: langsam im Takt (valley.wav passt nicht zu 70 % → erwartet: nicht geschafft)
    pg.locator('[data-nextstage]').click(); pg.wait_for_timeout(700)
    pg.locator('.lesson [data-go]').click(); pg.wait_for_timeout(300)
    for k in range(240):
        pg.wait_for_timeout(250)
        if pg.locator('.lesson .psheet.result:not([hidden])').count():
            break
        if k == 24: shot(pg, 'b6_langsam_laeuft')
    shot(pg, 'b7_langsam_ergebnis')
    if pg.locator('.lesson .psheet.result [data-next]').count():
        pg.locator('.lesson .psheet.result [data-next]').click(); pg.wait_for_timeout(500)
    shot(pg, 'b8_langsam_fertig')
    log.append(pg.locator('.lesson .step.done h2').first.inner_text() if pg.locator('.lesson .step.done').count() else 'kein Abschluss 4')
    pg.locator('.lesson [data-close]').last.click(); pg.wait_for_timeout(500)
    shot(pg, 'b9_songweg_danach')
    stt = pg.evaluate("(() => { const s = GTApp.st(); return { stages: s.stages, chg: s.chg, known: Object.keys(s.known), xp: s.xp, goal: s.goal }; })()")
    results['songweg_run'] = {'log': log, 'state': stt, 'errors': errs[:12]}
    b.close()


# Geräte: iPhone/iPad hoch und quer, Safe Areas wie mit Notch simuliert
DEVICES = [
    ('se_q', 667, 375, '0px', '0px', '0px', '0px'),
    ('ip15_q', 844, 390, '47px', '47px', '0px', '21px'),
    ('max_q', 932, 430, '59px', '59px', '0px', '21px'),
    ('ip15_h', 390, 844, '0px', '0px', '59px', '34px'),
    ('ipad_q', 1180, 820, '0px', '0px', '24px', '20px'),
    ('ipadpro_h', 1024, 1366, '0px', '0px', '24px', '20px'),
    ('ipadmini_h', 744, 1133, '0px', '0px', '24px', '20px'),
]
PROGRESS = """(() => {
  const L = {}; ['l1-saiten','l1-bass','l1-em','l1-takt','l1-g','l1-d','l1-c','l1-gcd','l1-song1','l1-song2','l2-boom','l2-a','l2-e','l2-am'].forEach((id, i) => L[id] = { stars: 1 + (i % 3), plays: 1, last: 1 });
  localStorage.setItem('guitarpal.v1', JSON.stringify({ onboarded: true, lessons: L, xp: 520, goal: 'wagon-wheel', stages: { 'wagon-wheel:griffe': { stars: 3, plays: 1 } } }));
})()"""
METRICS = """(() => { const se = document.scrollingElement; const ov = [...document.querySelectorAll('.ov')].pop();
  const box = ov ? ov.querySelector('.ovb') || ov : null;
  const wide = [...document.querySelectorAll('body *')].filter(el => { const r = el.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 1 && getComputedStyle(el).position !== 'fixed' && !el.closest('.strip,.chiprow,.txt,.pline,svg,.hscroll'); }).slice(0, 3).map(el => el.className || el.tagName);
  const seg = [...document.querySelectorAll('.player .pctrl')].pop();
  return { vw: innerWidth, vh: innerHeight, docW: se.scrollWidth, wide, ctrlBottom: seg ? Math.round(seg.getBoundingClientRect().bottom) : null,
    hw: (() => { const c = [...document.querySelectorAll('.hw')].pop(); return c && !c.hidden ? Math.round(c.getBoundingClientRect().height) : null; })() }; })()"""

def geraete(p):
    b = browser(p, os.path.join(ROOT, 'test/e2e/valley.wav'))
    out = {}
    only = os.environ.get('DEV')
    for (tag, w, h, sl, sr, st_, sb) in DEVICES:
        if only and tag not in only.split(','):
            continue
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1')
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
        pg.add_init_script(PROGRESS)
        pg.add_init_script(f"document.addEventListener('DOMContentLoaded', () => {{ const s = document.createElement('style'); s.textContent = ':root{{--sl:{sl} !important;--sr:{sr} !important;--st:{st_} !important;--sb:{sb} !important}}'; document.head.appendChild(s); }})")
        pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(700)
        m = {}
        for t in ['heute', 'kurs', 'songs', 'ich']:
            pg.locator(f'#tabs [data-tab="{t}"]').click(); pg.wait_for_timeout(350)
            shot(pg, f'g_{tag}_{t}')
            m[t] = pg.evaluate(METRICS)
        pg.evaluate("GTApp.openSongWeg('wagon-wheel')"); pg.wait_for_timeout(450)
        shot(pg, f'g_{tag}_songweg'); m['songweg'] = pg.evaluate(METRICS)
        pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
        pg.evaluate("GTApp.openPlayer(GTApp.findSong('down-in-the-valley'), {mode:'wait'})"); pg.wait_for_timeout(450)
        pg.locator('[data-view="band"]').click(); pg.wait_for_timeout(200)
        pg.locator('.player [data-go]').click(); pg.wait_for_timeout(300)
        start_mic(pg); pg.wait_for_timeout(3500)
        shot(pg, f'g_{tag}_player'); m['player'] = pg.evaluate(METRICS)
        pg.locator('[data-view="blatt"]').click(); pg.wait_for_timeout(300)
        shot(pg, f'g_{tag}_blatt'); m['blatt'] = pg.evaluate(METRICS)
        pg.locator('[data-view="band"]').click()
        pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
        pg.evaluate("GTApp.openLesson('l2-e')"); pg.wait_for_timeout(450)
        shot(pg, f'g_{tag}_info'); m['info'] = pg.evaluate(METRICS)
        pg.locator('.lesson [data-next]').click(); pg.wait_for_timeout(500)
        shot(pg, f'g_{tag}_chord'); m['chord'] = pg.evaluate(METRICS)
        pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
        pg.evaluate("GTApp.openTool('tuner')"); pg.wait_for_timeout(500)
        shot(pg, f'g_{tag}_tuner'); m['tuner'] = pg.evaluate(METRICS)
        pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
        pg.evaluate("GTApp.openSongWeg('down-in-the-valley', GTApp.songPath(GTApp.findSong('down-in-the-valley')).stages.findIndex(s => s.id === 'langsam'))"); pg.wait_for_timeout(900)
        shot(pg, f'g_{tag}_etappe'); m['etappe'] = pg.evaluate(METRICS)
        pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
        pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
        # Level 0: Mini-Griff-Übung und Griff-Check
        pg.evaluate("GTApp.openLesson('l0-d')"); pg.wait_for_timeout(450)
        pg.locator('.lesson [data-next]').click(); pg.wait_for_timeout(500)
        start_mic(pg); pg.wait_for_timeout(400)
        shot(pg, f'g_{tag}_mini'); m['mini'] = pg.evaluate(METRICS)
        pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
        pg.evaluate("GTApp.openTool('chords')"); pg.wait_for_timeout(400)
        pg.locator('.libc[data-c="D*"]').click(); pg.wait_for_timeout(400)
        pg.locator('.ov.in [data-gc]').last.click(); pg.wait_for_timeout(500)
        start_mic(pg); pg.wait_for_timeout(400)
        shot(pg, f'g_{tag}_gcheck'); m['gcheck'] = pg.evaluate(METRICS)
        pg.evaluate("GTApp.openSongWeg('tom-dooley~einstieg')"); pg.wait_for_timeout(450)
        shot(pg, f'g_{tag}_einstieg'); m['einstieg'] = pg.evaluate(METRICS)
        out[tag] = {'m': m, 'errors': errs[:8]}
        ctx.close()
    b.close()
    results['geraete'] = out


def stufen(p):
    # Stufen Leicht / Mittel / Original und der Country Mix
    b = browser(p, os.path.join(ROOT, 'test/e2e/valley.wav'))
    out = {}
    for (tag, w, h) in [('ip15_h', 390, 844), ('ip15_q', 844, 390), ('ipad_q', 1180, 820)]:
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
        pg.add_init_script("localStorage.setItem('guitarpal.v1', JSON.stringify({ onboarded: true, lessons: { 'l1-em': {stars:3,plays:1}, 'l1-g': {stars:3,plays:1}, 'l1-d': {stars:2,plays:1}, 'l1-c': {stars:2,plays:1} } }))")
        pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(700)
        r = {}
        pg.locator('#tabs [data-tab="songs"]').click(); pg.wait_for_timeout(300)
        chip = pg.locator('[data-g="Country Mix"]')
        if chip.count():
            chip.first.click(); pg.wait_for_timeout(300)
        r['rows'] = pg.locator('.row[data-song]').count()
        r['lvt'] = pg.locator('.row .lvt').count()
        shot(pg, f's_{tag}_mix')
        pg.evaluate("GTApp.openSongWeg('white-horse')"); pg.wait_for_timeout(450)
        r['levels'] = pg.locator('.swlv button').all_inner_texts()
        r['on'] = pg.locator('.swlv button.on b').inner_text()
        r['note'] = pg.locator('.swnote').inner_text()
        r['strip'] = pg.evaluate("[...document.querySelectorAll('.sw [data-chord]')].map(e => e.dataset.chord).join(' ')")
        shot(pg, f's_{tag}_leicht')
        pg.locator('.swlv [data-lv="orig"]').click(); pg.wait_for_timeout(250)
        r['orig_note'] = pg.locator('.swnote').inner_text()
        r['orig_strip'] = pg.evaluate("[...document.querySelectorAll('.sw [data-chord]')].map(e => e.dataset.chord).join(' ')")
        r['saved_lv'] = pg.evaluate("GTApp.st().paths['white-horse'].lv")
        shot(pg, f's_{tag}_orig')
        pg.locator('.swlv [data-lv="leicht"]').click(); pg.wait_for_timeout(250)
        pg.locator('.sw [data-free]').click(); pg.wait_for_timeout(500)
        r['player_title'] = pg.locator('.ptitle b').first.inner_text()
        shot(pg, f's_{tag}_player')
        r['ctrl'] = pg.evaluate("(() => { const c = document.querySelector('.player .pctrl'); return c ? Math.round(c.getBoundingClientRect().bottom) : -1; })()")
        r['overflow'] = pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
        pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
        pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
        # Song aus der Playlist mit Kapo-Trick: Wondering Why klingt in E, Leicht mit Kapo 2
        r['ww'] = pg.evaluate("(() => { const s = GTApp.findSong('wondering-why~leicht'); return s.capo + ' ' + s.lvLabel + ' ' + GTApp.levels('wondering-why').map(x => x.lv).join('/'); })()")
        pg.locator('#tabs [data-tab="heute"]').click(); pg.wait_for_timeout(300)
        r['home_next'] = pg.locator('.card.swcard h2').first.inner_text() if pg.locator('.card.swcard h2').count() else ''
        shot(pg, f's_{tag}_heute')
        out[tag] = {'r': r, 'errors': errs[:8]}
        ctx.close()
    b.close()
    results['stufen'] = out


def schleife(p):
    # In Schleife üben: Teil wählen, Durchgänge, Tempo steigern, beenden
    b = browser(p, os.path.join(ROOT, 'test/e2e/valley.wav'))
    out = {}
    for (tag, w, h) in [('ip15_h', 390, 844), ('ip15_q', 844, 390), ('ipad_q', 1180, 820)]:
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
        pg.add_init_script("localStorage.setItem('guitarpal.v1', JSON.stringify({ onboarded: true, lessons: { 'l1-em': {stars:3,plays:1}, 'l1-g': {stars:3,plays:1}, 'l1-d': {stars:2,plays:1} } }))")
        pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(700)
        r = {}
        pg.evaluate("GTApp.openPlayer(GTApp.findSong('boot-scootin-boogie'), {mode:'listen'})"); pg.wait_for_timeout(500)
        pg.locator('.player [data-loop]').click(); pg.wait_for_timeout(300)
        r['secs'] = pg.locator('.lpick button').count()
        pg.locator('.lpick [data-fi="1"]').click(); pg.wait_for_timeout(100)
        pg.locator('.lpick [data-fi="2"]').click(); pg.wait_for_timeout(100)
        r['sum_range'] = pg.locator('.lsum').inner_text()
        r['ramp_default'] = pg.locator('[data-lk="ramp"]').is_checked()
        shot(pg, f'l_{tag}_sheet')
        pg.locator('.lpick [data-fi="0"]').click(); pg.wait_for_timeout(100)
        r['sum_one'] = pg.locator('.lsum').inner_text()
        r['sel_on'] = pg.locator('.lpick button.on').count()
        pg.locator('[data-lgo]').click(); pg.wait_for_timeout(600)
        r['meta1'] = pg.locator('.pmeta').inner_text()
        r['btn_on'] = pg.locator('.player [data-loop].on').count()
        # Intro (4 Takte) einmal anhören lassen, dann muss der 2. Durchgang laufen
        for k in range(40):
            pg.wait_for_timeout(500)
            if '2. Durchgang' in pg.locator('.pmeta').inner_text():
                break
        r['meta2'] = pg.locator('.pmeta').inner_text()
        r['msg2'] = pg.locator('.player .msg').inner_text()
        pg.wait_for_timeout(2200)
        r['running_again'] = pg.locator('[data-go]').inner_text()
        shot(pg, f'l_{tag}_running')
        # Tempo steigern: Starttempo 90 %, drei gute Durchgänge simulieren
        pg.locator('.player [data-loop]').click(); pg.wait_for_timeout(300)
        r['sheet_stop'] = pg.locator('[data-lstop]').count()
        pg.locator('[data-lk="ramp"]').check(); pg.wait_for_timeout(150)
        pg.locator('[data-lk="start"]').evaluate("e => { e.value = '0.9'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        pg.locator('[data-lgo]').click(); pg.wait_for_timeout(500)
        r['mode_after_ramp'] = pg.evaluate("[...document.querySelectorAll('.ov')].pop().querySelector('.pbox')._dbg.P.mode")
        r['meta_ramp'] = pg.locator('.pmeta').inner_text()
        dbg = "(r => { const b = [...document.querySelectorAll('.ov')].pop().querySelector('.pbox') || document.querySelector('.player').parentElement; return b._dbg.loopPass(r); })"
        pg.evaluate(dbg + "({mode:'play', stars:2, score:0.8})"); pg.wait_for_timeout(200)
        r['meta_95'] = pg.locator('.pmeta').inner_text()
        r['msg_95'] = pg.locator('.player .msg').inner_text()
        pg.evaluate(dbg + "({mode:'play', stars:1, score:0.5})"); pg.wait_for_timeout(200)
        r['meta_stay'] = pg.locator('.pmeta').inner_text()
        pg.evaluate(dbg + "({mode:'play', stars:3, score:0.9})"); pg.wait_for_timeout(200)
        pg.evaluate(dbg + "({mode:'play', stars:2, score:0.8})"); pg.wait_for_timeout(300)
        r['done'] = pg.locator('.psheet.result h3').inner_text() if pg.locator('.psheet.result:not([hidden]) h3').count() else ''
        shot(pg, f'l_{tag}_done')
        pg.locator('[data-lwhole]').click(); pg.wait_for_timeout(300)
        r['meta_end'] = pg.locator('.pmeta').inner_text()
        r['btn_off'] = pg.locator('.player [data-loop].on').count()
        pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
        # Song-Weg-Etappen haben keine Schleife
        pg.evaluate("GTApp.openSongWeg('down-in-the-valley', GTApp.songPath(GTApp.findSong('down-in-the-valley')).stages.findIndex(s => s.id === 'langsam'))"); pg.wait_for_timeout(900)
        r['stage_loopbtn'] = pg.locator('.lesson [data-loop]').count()
        out[tag] = {'r': r, 'errors': errs[:8]}
        ctx.close()
    b.close()
    results['schleife'] = out


YT_FAKE = """window.__ytFake = { Player: class {
  constructor(el, o) { this.o = o; this.t = 0; this.rate = 1; this.st = -1; this.at = performance.now();
    const f = document.createElement('div'); f.className = 'fakeyt'; f.textContent = 'Video ' + o.videoId;
    f.style.cssText = 'position:absolute;inset:0;background:#2a2a2a;color:#fff;display:grid;place-items:center;font:600 16px sans-serif';
    el.appendChild(f); window.__ytLast = this; window.__ytOpts = o;
    setTimeout(() => o.events.onReady && o.events.onReady({ target: this }), 60); }
  now() { return this.st === 1 ? this.t + (performance.now() - this.at) / 1000 * this.rate : this.t; }
  getCurrentTime() { return this.now(); }
  getDuration() { return window.__ytDur || 0; }
  getVideoData() { return { title: window.__ytTitle || "" }; }
  playVideo() { this.t = this.now(); this.at = performance.now(); this.st = 1; this.o.events.onStateChange({ data: 1 }); }
  pauseVideo() { this.t = this.now(); this.at = performance.now(); this.st = 2; this.o.events.onStateChange({ data: 2 }); }
  seekTo(x) { this.t = x; this.at = performance.now(); }
  setPlaybackRate(r) { this.t = this.now(); this.at = performance.now(); this.rate = r; }
  destroy() { this.st = -2; }
} };"""


def youtube(p):
    # Mit dem Original: Link einfügen (öffnet gleich das Video), dann von Hand mittippen, mitspielen, Schleife, Einstellungen (YouTube-API simuliert)
    b = browser(p, os.path.join(ROOT, 'test/e2e/valley.wav'))
    out = {}
    for (tag, w, h) in [('ip15_h', 390, 844), ('ip15_q', 844, 390), ('ipad_q', 1180, 820)]:
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' and 'Failed to load resource' not in m.text else None)
        pg.add_init_script(YT_FAKE)
        pg.add_init_script("localStorage.setItem('guitarpal.v1', JSON.stringify({ onboarded: true, lessons: { 'l1-em': {stars:3,plays:1}, 'l1-g': {stars:3,plays:1} } }))")
        pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(700)
        r = {}
        pg.evaluate("GTApp.openSongWeg('neon-moon')"); pg.wait_for_timeout(450)
        pg.locator('.ytlink input').fill('kein link'); pg.locator('[data-ytsave]').click(); pg.wait_for_timeout(200)
        r['bad_link_kept'] = pg.locator('.ytlink input').count()
        r['suche'] = pg.locator('.pad a[href*="youtube.com/results"], .swb a[href*="youtube.com/results"]').first.get_attribute('href')
        pg.locator('.ytlink input').fill('https://youtu.be/AbCdEfGhIjK?si=test'); pg.wait_for_timeout(900)
        r['oeffnet_gleich'] = [pg.locator('.hearv').count(), pg.locator('.hmsg').inner_text()]
        shot(pg, f'y_{tag}_erstes')
        pg.locator('.hearv [data-close]').first.click(); pg.wait_for_timeout(500)
        r['card'] = pg.locator('.ytcard b').inner_text()
        r['saved_id'] = pg.evaluate("GTApp.st().yt['neon-moon'].v")
        shot(pg, f'y_{tag}_song')
        # Von Hand mittippen, falls das Anhören nicht klappt
        pg.locator('[data-ytmore]').click(); pg.wait_for_timeout(350); r['aendern'] = pg.locator('.ov.in .hl b').all_inner_texts(); shot(pg, f'y_{tag}_aendern')
        pg.locator('[data-m="tipp"]').click(); pg.wait_for_timeout(700)
        r['host'] = pg.evaluate("window.__ytOpts.host")
        r['next0'] = pg.locator('.tapnext').inner_text().replace('\n', ' | ')
        pg.evaluate("window.__ytLast.playVideo()"); pg.wait_for_timeout(500)
        for k in range(3):
            pg.locator('[data-tap]').dispatch_event('pointerdown'); pg.wait_for_timeout(700)
        r['next3'] = pg.locator('.tapnext').inner_text().replace('\n', ' | ')
        pg.locator('[data-tback]').click(); pg.wait_for_timeout(100)
        r['after_back'] = pg.locator('.tapnext .kicker').inner_text()
        pg.locator('[data-tskip]').click(); pg.wait_for_timeout(100)
        r['after_skip'] = pg.locator('.tapnext .kicker').inner_text()
        pg.locator('[data-tap]').dispatch_event('pointerdown'); pg.wait_for_timeout(200)
        shot(pg, f'y_{tag}_tap')
        pg.locator('[data-tdone]').click(); pg.wait_for_timeout(500)
        r['map'] = pg.evaluate("GTApp.st().yt['neon-moon'].map")
        r['card2'] = pg.locator('.ytcard b').inner_text()
        # Mitspielen
        pg.locator('[data-ytplay]').click(); pg.wait_for_timeout(500)
        r['player_yt'] = pg.locator('.player.yt').count()
        r['meta'] = pg.locator('.pmeta').inner_text()
        r['msg'] = pg.locator('.player .msg').inner_text()
        r['box'] = pg.evaluate("(() => { const e = document.querySelector('.player.yt .ytbox').getBoundingClientRect(); return [Math.round(e.width), Math.round(e.height)]; })()")
        pg.locator('.player [data-go]').click(); pg.wait_for_timeout(1600)
        r['go'] = pg.locator('.player [data-go]').inner_text()
        r['now'] = pg.locator('.pnow .cname').inner_text()
        shot(pg, f'y_{tag}_player')
        r['ctrl'] = pg.evaluate("(() => { const c = document.querySelector('.player .pctrl').getBoundingClientRect(); return [Math.round(c.bottom), innerHeight]; })()")
        r['hw'] = pg.evaluate("Math.round(document.querySelector('.player .hw').getBoundingClientRect().height)")
        r['overflow'] = pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
        # Video springt weit nach vorn: Akkord muss folgen (Strophe 2 beginnt bei Zählzeit 48)
        pg.evaluate("(() => { const y = GTApp.st().yt['neon-moon']; const c = GTYT.clock(y, 102); window.__ytLast.seekTo(c.time(50)); })()"); pg.wait_for_timeout(400)
        r['now_jump'] = pg.locator('.pnow .cname').inner_text()
        pg.locator('.player [data-go]').click(); pg.wait_for_timeout(200)
        r['paused'] = pg.locator('.player [data-go]').inner_text()
        # Schleife über Strophe 1
        pg.locator('.player [data-loop]').click(); pg.wait_for_timeout(250)
        r['loop_ramp_hidden'] = pg.locator('[data-lk="ramp"]').count() == 0
        pg.locator('.lpick [data-fi="1"]').click(); pg.locator('[data-lgo]').click(); pg.wait_for_timeout(300)
        pg.locator('.player [data-go]').click(); pg.wait_for_timeout(300)
        pg.evaluate("(() => { const y = GTApp.st().yt['neon-moon']; const c = GTYT.clock(y, 102); window.__ytLast.seekTo(c.time(48) - 0.15); })()"); pg.wait_for_timeout(700)
        r['loop_meta'] = pg.locator('.pmeta').inner_text()
        r['loop_time_back'] = pg.evaluate("(() => { const y = GTApp.st().yt['neon-moon']; const c = GTYT.clock(y, 102); return window.__ytLast.getCurrentTime() < c.time(20); })()")
        pg.locator('.player [data-go]').click(); pg.wait_for_timeout(200)
        # Einstellungen: Tempo 75 %, Versatz
        pg.locator('.player [data-set]').click(); pg.wait_for_timeout(200)
        pg.locator('[data-rate="0.75"]').click(); pg.wait_for_timeout(100)
        pg.locator('[data-yoff]').evaluate("e => { e.value = '0.2'; e.dispatchEvent(new Event('input', {bubbles:true})); }")
        r['rate'] = pg.evaluate("window.__ytLast.rate")
        r['off_saved'] = pg.evaluate("GTApp.st().yt['neon-moon'].off")
        pg.locator('[data-shut]').click(); pg.wait_for_timeout(100)
        r['meta_rate'] = pg.locator('.pmeta').inner_text()
        pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
        r['destroyed'] = pg.evaluate("window.__ytLast.st") == -2
        out[tag] = {'r': r, 'errors': errs[:8]}
        ctx.close()
    b.close()
    results['youtube'] = out


def ux(p):
    # Tagestraining, Song-Bibliothek mit Covern, Suche, Feiern
    b = browser(p, os.path.join(ROOT, 'test/e2e/valley.wav'))
    out = {}
    for (tag, w, h) in [('ip15_h', 390, 844), ('ip15_q', 844, 390), ('ipad_q', 1180, 820)]:
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
        pg.add_init_script("localStorage.setItem('guitarpal.v1', JSON.stringify({ onboarded: true, lessons: { 'l1-tune': {stars:3,plays:1}, 'l1-em': {stars:3,plays:1}, 'l1-g': {stars:3,plays:1} } }))")
        pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(700)
        r = {}
        r['wk_items'] = pg.locator('.card.workout .wklist li').count()
        r['wk_btn'] = pg.locator('[data-workout]').inner_text()
        shot(pg, f'u_{tag}_home')
        close_ov = "(() => { const o = [...document.querySelectorAll('.ov')].pop(); o.querySelector('[data-close]').click(); })()"
        # Block 1: Aufwärmen öffnet sich, Fortschritt simulieren, schließen
        pg.locator('[data-workout]').click(); pg.wait_for_timeout(500)
        r['b1_title'] = pg.evaluate("[...document.querySelectorAll('.ov')].pop().className")
        pg.evaluate("GTApp.st().xp += 15"); pg.evaluate(close_ov); pg.wait_for_timeout(700)
        r['nach_block1'] = pg.locator('.card.workout .wklist li.done').count()
        # Block 2 abbrechen: ohne Fortschritt wird nichts abgehakt
        pg.locator('[data-workout]').click(); pg.wait_for_timeout(600)
        pg.evaluate(close_ov); pg.wait_for_timeout(700)
        r['after_abort_btn'] = pg.locator('[data-workout]').inner_text()
        r['after_abort_done'] = pg.locator('.card.workout .wklist li.done').count()
        # Restliche Blöcke mit simuliertem Fortschritt
        for _ in range(9):
            if pg.locator('.wkdone').count(): break
            pg.locator('[data-workout]').click(); pg.wait_for_timeout(500)
            pg.evaluate("GTApp.st().xp += 10"); pg.evaluate(close_ov); pg.wait_for_timeout(700)
        pg.wait_for_timeout(300)
        r['done_title'] = pg.locator('.wkdone h3').inner_text() if pg.locator('.wkdone').count() else ''
        r['done_text'] = pg.locator('.wkdone p').first.inner_text() if pg.locator('.wkdone').count() else ''
        r['confetti'] = pg.locator('canvas.confetti').count()
        shot(pg, f'u_{tag}_done')
        if pg.locator('.wkdone').count(): pg.evaluate(close_ov); pg.wait_for_timeout(500)
        r['card_fin'] = pg.locator('.card.workout.fin').count()
        # Songs: Cover, Für dich, Suche
        pg.locator('#tabs [data-tab="songs"]').click(); pg.wait_for_timeout(400)
        r['covers'] = pg.locator('.row .cover').count()
        r['foryou'] = pg.locator('.fy .scard').count()
        r['fy_head'] = pg.locator('.sbody h3.sec').first.inner_text()
        shot(pg, f'u_{tag}_songs')
        pg.locator('.ssearch input').fill('stapleton'); pg.wait_for_timeout(300)
        r['search_rows'] = pg.locator('.sbody .row').count()
        r['search_focus'] = pg.evaluate("document.activeElement && document.activeElement.matches('.ssearch input')")
        pg.locator('.ssearch input').fill(''); pg.wait_for_timeout(300)
        r['search_cleared'] = pg.locator('.fy .scard').count()
        r['overflow'] = pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
        # Ergebnis mit Bestwert und Konfetti
        pg.evaluate("GTApp.openPlayer(GTApp.findSong('wagon-wheel'), {mode:'wait'})"); pg.wait_for_timeout(500)
        pg.evaluate("[...document.querySelectorAll('.ov')].pop().querySelector('.pbox')._dbg.showResult({stars:3, avg:1.4, mode:'wait', score:1})"); pg.wait_for_timeout(400)
        r['newbest'] = pg.locator('.psheet .newbest').count()
        r['confetti2'] = pg.locator('canvas.confetti').count()
        shot(pg, f'u_{tag}_result')
        out[tag] = {'r': r, 'errors': errs[:8]}
        ctx.close()
    b.close()
    results['ux'] = out


def anfang(p):
    # Absoluter Anfänger: Onboarding → Level 0, Mini-Griffe, Hilfe, Griff-Check, Stufe Einstieg, Hilfen nach einer verpassten Etappe
    r, errs_all = {}, []
    top = "[...document.querySelectorAll('.ov')].pop()"
    # 1) Onboarding, Lernpfad, Heute
    b = browser(p, os.path.join(ROOT, 'test/e2e/g_mini.wav'))
    pg, errs = page_for(b, onboarded=False)
    r['onb_steps'] = pg.locator('.onb .steps li').all_inner_texts()
    start_mic(pg)
    r['onb_btn'] = pg.locator('[data-start]').inner_text()
    pg.locator('[data-start]').click(); pg.wait_for_timeout(700)
    r['first_lesson'] = pg.locator('.lesson .step h2').first.inner_text()
    shot(pg, 'n0_erste_lektion')
    pg.locator('.lesson [data-close]').first.click(); pg.wait_for_timeout(400)
    pg.locator('#tabs [data-tab="kurs"]').click(); pg.wait_for_timeout(400)
    r['levels'] = pg.locator('.lvl .lvh h2').all_inner_texts()[:3]
    r['l0_nodes'] = pg.locator('.lvl').first.locator('.pn').count()
    shot(pg, 'n1_kurs')
    pg.locator('#tabs [data-tab="heute"]').click(); pg.wait_for_timeout(300)
    r['wk'] = [x.replace('\n', ' | ') for x in pg.locator('.card.workout .wklist li').all_inner_texts()]
    shot(pg, 'n2_heute')
    # 2) Fingernummern, Mini-G (Mikro spielt Mini-G)
    pg.evaluate("GTApp.openLesson('l0-finger')"); pg.wait_for_timeout(400)
    r['fingers'] = pg.locator('.fingervis span').count()
    shot(pg, 'n3_finger')
    pg.locator('.lesson [data-close]').first.click(); pg.wait_for_timeout(300)
    pg.evaluate("GTApp.openLesson('l0-g')"); pg.wait_for_timeout(400)
    r['g_info_btn'] = pg.locator('.lesson [data-hear]').inner_text()
    shot(pg, 'n4_minig_info')
    pg.locator('.lesson [data-next]').click(); pg.wait_for_timeout(400)
    start_mic(pg)
    t0 = time.time(); ok = False
    for k in range(100):
        pg.wait_for_timeout(250)
        if 'Wechsel' in pg.locator('.lesson .step h2').first.inner_text():
            ok = True; break
        if k == 6: shot(pg, 'n5_minig_chord')
    r['minig_passed'] = ok; r['minig_secs'] = round(time.time() - t0, 1)
    r['known'] = pg.evaluate("Object.keys(GTApp.st().known)")
    r['change_html'] = pg.locator('.chg-now .cname').inner_html() if pg.locator('.chg-now').count() else ''
    r['step_title'] = pg.locator('.lesson .step h2').first.inner_text()
    shot(pg, 'n6_wechsel_em_minig')
    errs_all += errs
    b.close()
    # 3) Hilfe, wenn ein Griff nicht klappt: Mini-C verlangt, Mikro spielt Mini-G
    b = browser(p, os.path.join(ROOT, 'test/e2e/g_mini.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openLesson('l0-c')"); pg.wait_for_timeout(400)
    pg.locator('.lesson [data-next]').click(); pg.wait_for_timeout(300)
    start_mic(pg)
    for k in range(140):
        pg.wait_for_timeout(250)
        if pg.locator('.lesson .help:not([hidden])').count(): break
    r['help_shown'] = pg.locator('.lesson .help:not([hidden])').count()
    r['help_msg'] = pg.locator('.lesson .chordex .msg').inner_text()
    r['help_text'] = pg.locator('.lesson .help').inner_text().replace('\n', ' | ')
    shot(pg, 'n7_hilfe')
    if pg.locator('.lesson [data-hloose]').count():
        pg.locator('.lesson [data-hloose]').click(); pg.wait_for_timeout(200)
    r['sens'] = pg.evaluate("GTApp.st().settings.sens")
    pg.locator('.lesson [data-hlater]').click(); pg.wait_for_timeout(500)
    r['after_later'] = pg.locator('.lesson .step h2').first.inner_text()
    errs_all += errs
    b.close()
    # 4) Griff-Check Em Saite für Saite (Mikro zupft Em Saite für Saite)
    b = browser(p, os.path.join(ROOT, 'test/e2e/em_strings.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openTool('chords')"); pg.wait_for_timeout(400)
    r['lib_minis'] = pg.locator('.libc .mini').count()
    shot(pg, 'n8_bibliothek')
    pg.locator('.libc[data-c="Em"]').click(); pg.wait_for_timeout(400)
    pg.locator('[data-gc]').click(); pg.wait_for_timeout(400)
    start_mic(pg)
    t0 = time.time(); seen = []
    for k in range(200):
        pg.wait_for_timeout(250)
        if pg.locator('.gcheck.done').count(): break
        try: m = pg.locator('.gcheck .msg').first.inner_text(timeout=800) if pg.locator('.gcheck .msg').count() else ''
        except Exception: m = ''  # Meldung wird gerade neu gezeichnet
        if m and (not seen or seen[-1] != m): seen.append(m)
        if k == 14: shot(pg, 'n9_griffcheck_laeuft')
    r['gc_done'] = pg.locator('.gcheck.done h3').inner_text() if pg.locator('.gcheck.done').count() else 'nicht fertig'
    r['gc_msgs'] = seen[:10]
    r['gc_secs'] = round(time.time() - t0, 1)
    shot(pg, 'n10_griffcheck_fertig')
    errs_all += errs
    b.close()
    # 5) Stufe Einstieg im Song-Weg, Spieler mit Mini-Griffen
    b = browser(p, os.path.join(ROOT, 'test/e2e/valley.wav'))
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    pg.add_init_script("""localStorage.setItem('guitarpal.v1', JSON.stringify({ onboarded: true, lessons: { 'l0-halten': {stars:3,plays:1}, 'l0-takt': {stars:2,plays:1}, 'l0-finger': {stars:3,plays:1}, 'l0-em': {stars:3,plays:1}, 'l0-g': {stars:2,plays:1}, 'l0-d': {stars:2,plays:1}, 'l0-song1': {stars:2,plays:1} } }))""")
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(700)
    r['next_song'] = pg.evaluate("GTApp.nextSong().song.id")
    shot(pg, 'n11_heute_einstieg')
    pg.evaluate("GTApp.openSongWeg('tom-dooley')"); pg.wait_for_timeout(500)
    r['sw_levels'] = [x.replace('\n', ' ') for x in pg.locator('.swlv button').all_inner_texts()]
    r['sw_on'] = pg.locator('.swlv button.on b').inner_text()
    r['sw_note'] = pg.locator('.swnote').inner_text()
    r['sw_meta'] = pg.locator('.swmeta').inner_text()
    r['sw_stages'] = pg.locator('.stages .stg b').all_inner_texts()
    shot(pg, 'n12_songweg_einstieg')
    pg.locator('.sw [data-free]').click(); pg.wait_for_timeout(600)
    r['pl_now'] = pg.locator('.pnow .cname').inner_html()
    r['pl_meta'] = pg.locator('.pmeta').inner_text()
    pg.locator('.player [data-go]').click(); pg.wait_for_timeout(300)
    start_mic(pg); pg.wait_for_timeout(6000)
    r['pl_score'] = pg.locator('.player .score').inner_text()
    shot(pg, 'n13_player_einstieg')
    pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
    pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
    # 6) Verpasste Etappe: Hilfen. Leicht, zweiter Versuch → auch „Stufe Einstieg probieren“
    idx = pg.evaluate("GTApp.songPath(GTApp.findSong('wagon-wheel~leicht')).stages.findIndex(s => s.id === 'langsam')")
    pg.evaluate("(() => { const s = GTApp.st(); s.stages['wagon-wheel~leicht:langsam'] = { stars: 0, plays: 1 }; s.paths['wagon-wheel'] = { lv: 'leicht' }; })()")
    pg.evaluate(f"GTApp.openSongWeg('wagon-wheel~leicht', {idx})"); pg.wait_for_timeout(900)
    pg.locator('.lesson [data-skip]').click(); pg.wait_for_timeout(700)
    r['fail_head'] = pg.locator('.lesson .step.done h2').inner_text() if pg.locator('.lesson .step.done').count() else ''
    r['fail_help'] = [x.replace('\n', ' | ') for x in pg.locator('.lesson .helplist .hl').all_inner_texts()]
    shot(pg, 'n14_etappe_hilfe')
    if pg.locator('.lesson [data-hlv]').count():
        pg.locator('.lesson [data-hlv]').click(); pg.wait_for_timeout(600)
    r['after_lv'] = pg.locator('.swlv button.on b').inner_text() if pg.locator('.swlv').count() else ''
    r['after_lv_state'] = pg.evaluate("(() => { const s = GTApp.st(); return [s.paths['wagon-wheel'].lv, s.goal]; })()")
    shot(pg, 'n15_songweg_nach_hilfe')
    pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
    # Schleife mit Tempo-Leiter bis zum Etappen-Tempo
    idx2 = pg.evaluate("GTApp.songPath(GTApp.findSong('wagon-wheel~einstieg')).stages.findIndex(s => s.id === 'langsam')")
    pg.evaluate(f"GTApp.openSongWeg('wagon-wheel~einstieg', {idx2})"); pg.wait_for_timeout(900)
    pg.locator('.lesson [data-skip]').click(); pg.wait_for_timeout(700)
    r['fail2_help'] = [x.replace('\n', ' | ') for x in pg.locator('.lesson .helplist .hl').all_inner_texts()]
    pg.locator('.lesson [data-hloop]').click(); pg.wait_for_timeout(900)
    r['loop'] = pg.evaluate(top + ".querySelector('.pbox')._dbg.P.loop")
    r['loop_meta'] = pg.locator('.pmeta').last.inner_text()
    dbg = "(x => " + top + ".querySelector('.pbox')._dbg.loopPass(x))"
    for k in range(5):
        pg.evaluate(dbg + "({mode:'play', stars:2, score:0.8})"); pg.wait_for_timeout(150)
        if pg.locator('.psheet.result:not([hidden])').count(): break
    r['loop_done'] = pg.locator('.psheet.result p').first.inner_text() if pg.locator('.psheet.result:not([hidden])').count() else ''
    shot(pg, 'n16_schleife_ziel')
    pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(300)
    # 7) Lektion im Takt: nach einem schwachen Durchgang langsamer anbieten, Verbesserung zeigen
    pg.evaluate("GTApp.openLesson('l0-takt')"); pg.wait_for_timeout(400)
    pg.locator('.lesson [data-next]').click(); pg.wait_for_timeout(500)
    sr = "(x => document.querySelector('.lesson .exbox .player').parentElement._dbg.showResult(x))"
    pg.evaluate(sr + "({stars:1, score:0.5, chordAcc:0.6, timing:0.4, mode:'play', combo:0})"); pg.wait_for_timeout(300)
    r['ease_btn'] = pg.locator('.lesson [data-slower]').inner_text() if pg.locator('.lesson [data-slower]').count() else ''
    shot(pg, 'n17_langsamer')
    if pg.locator('.lesson [data-slower]').count():
        pg.locator('.lesson [data-slower]').click(); pg.wait_for_timeout(300)
    r['ease_tempo'] = pg.evaluate("document.querySelector('.lesson .exbox .player').parentElement._dbg.P.tempo")
    r['ease_meta'] = pg.locator('.lesson .pmeta').inner_text()
    pg.evaluate(sr + "({stars:2, score:0.72, chordAcc:0.8, timing:0.6, mode:'play', combo:5})"); pg.wait_for_timeout(300)
    r['better'] = pg.locator('.lesson .psheet .newbest').inner_text() if pg.locator('.lesson .psheet .newbest').count() else ''
    errs_all += errs
    ctx.close(); b.close()
    results['anfang'] = {'r': r, 'errors': errs_all[:12]}


V10_INIT = """(() => { const d = new Date(), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), t = Math.round(new Date(k + 'T12:00:00').getTime() / 864e5);
  if (localStorage.getItem('guitarpal.v1')) return;
  const L = {}; for (const id of ['l0-halten','l0-takt','l0-finger','l0-em','l0-g','l0-d','l0-song1','l0-c','l0-gcd','l1-g','l1-c','l1-d','l1-takt','l1-gcd']) L[id] = { stars: 2, plays: 1 };
  localStorage.setItem('guitarpal.v1', JSON.stringify({ onboarded: true, revInit: true, badgesInit: true, lessons: L, known: { Am: 1 },
    chg: { 'Am|C': { n: 4, avg: 3.2, best: 2.1 }, 'C|G': { n: 5, avg: 2.6, best: 1.9 } },
    rev: { 'w:C|G': { box: 1, due: t - 2, last: t - 3, n: 2 }, 'c:D': { box: 3, due: t, last: t - 4, n: 3 }, 'w:Am|C': { box: 2, due: t - 1, last: t - 3, n: 2 }, 'c:Em': { box: 4, due: t + 3, last: t - 4, n: 4 }, 'c:G': { box: 5, due: t + 12, last: t - 2, n: 6 } } }));
})()"""
LESSON_PB = "document.querySelector('.lesson .exbox > div')._dbg"



def v10(p):
    # v0.10: Wiederholung, Wechsel-Tipps, Ab und Auf, Anhören, Treffer pro Griff, Tagesbilanz
    r, errs_all = {}, []
    top = "[...document.querySelectorAll('.ov')].pop()"
    # 1) Wiederholung: Heute, Ich › Meine Griffe, fällige Wiederholung (Wechsel, Griff aus dem Kopf)
    b = browser(p, os.path.join(ROOT, 'test/e2e/c_am.wav'))
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
    pg.add_init_script(V10_INIT)
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(800)
    r['due'] = pg.evaluate("GTApp.revDue(5).map(d => d.key + ' Box ' + d.box)")
    r['heute'] = pg.locator('#view').inner_text().replace('\n', ' | ')[:400]
    shot(pg, 'v0_heute')
    pg.locator('[data-tab="ich"]').first.click(); pg.wait_for_timeout(500)
    r['ich_btn'] = pg.locator('[data-mychords]').inner_text().replace('\n', ' | ') if pg.locator('[data-mychords]').count() else 'fehlt'
    shot(pg, 'v0b_ich')
    pg.locator('[data-mychords]').click(); pg.wait_for_timeout(500)
    r['my_due'] = pg.locator('.revdue').inner_text().replace('\n', ' | ')
    r['my_chords'] = [x.replace('\n', ' | ') for x in pg.locator('.revc').all_inner_texts()]
    r['my_pairs'] = [x.replace('\n', ' | ') for x in pg.locator('.revw').all_inner_texts()]
    shot(pg, 'v1_meine_griffe')
    pg.locator('[data-revgo]').click(); pg.wait_for_timeout(700)
    start_mic(pg)
    r['rev_steps'] = []
    for k in range(3):
        h = pg.locator('.lesson .step h2').first.inner_text()
        rec = pg.locator('.lesson .chordex.recall').count()
        r['rev_steps'].append(h + (' [verdeckt]' if rec else ''))
        if rec:
            shot(pg, 'v2_aus_dem_kopf')
            pg.locator('.lesson [data-reveal]').click(); pg.wait_for_timeout(300)
            r['recall_after_reveal'] = pg.locator('.lesson .chordex.recall').count()
            shot(pg, 'v2b_aufgedeckt')
        if pg.locator('.lesson [data-skip]').count():
            pg.locator('.lesson [data-skip]').click(); pg.wait_for_timeout(600)
    r['rev_done'] = pg.locator('.lesson .step.done h2').inner_text() if pg.locator('.lesson .step.done').count() else ''
    r['rev_after'] = pg.evaluate("(() => { const s = GTApp.st().rev; return ['w:C|G', 'c:D', 'w:Am|C'].map(k => k + ' Box ' + s[k].box + ' fällig ' + (s[k].due - GTApp.dayNo())); })()")
    pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
    pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
    # Leitner-Kästen: gut = eine Box höher und später wieder, schlecht = eine Box tiefer und morgen wieder
    r['leitner'] = pg.evaluate("""(() => { const t = GTApp.dayNo(), s = GTApp.st().rev, out = [], f = k => k.slice(2) + ': Box ' + s[k].box + ', in ' + (s[k].due - t) + ' T';
      GTApp.revResult('w:C|G', 'good'); out.push('gut ' + f('w:C|G'));
      GTApp.revResult('c:D', 'bad'); out.push('schlecht ' + f('c:D'));
      GTApp.revResult('c:G', 'good'); out.push('gut, nicht fällig ' + f('c:G'));
      GTApp.revResult('c:Em', 'bad'); out.push('schlecht, nicht fällig ' + f('c:Em'));
      return out; })()""")
    # 2) Wechsel-Tipps: Wechsel-Training (beide Richtungen) und Drill C ↔ Am mit Mikro
    pg.evaluate("GTApp.openTool('change')"); pg.wait_for_timeout(500)
    pg.select_option('.ov.in [data-a]', 'C'); pg.select_option('.ov.in [data-b]', 'Am'); pg.wait_for_timeout(200)
    r['trainer_tip'] = pg.locator('.ov.in .ctip.pre').inner_text().replace('\n', ' | ')
    shot(pg, 'v3_wechsel_training')
    pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
    t0 = time.time(); tip = ''; keep = glide = 0
    pg.evaluate("GTApp.openDrill('C', 'Am')"); pg.wait_for_timeout(600)
    start_mic(pg)
    for k in range(80):
        pg.wait_for_timeout(250)
        if pg.locator('.lesson .chg .ctip').count() and pg.evaluate("!document.querySelector('.lesson .chg .ctip').hidden"):
            tip = pg.locator('.lesson .chg .ctip').inner_text()
            keep = pg.locator('.lesson .chg-now .mk-keep').count(); glide = pg.locator('.lesson .chg-now .mk-glide').count()
            break
    r['drill_tip'] = tip; r['drill_rings'] = [keep, glide]; r['drill_secs'] = round(time.time() - t0, 1)
    shot(pg, 'v4_wechsel_tipp')
    pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
    # 3) Ergebnis pro Griff und Tagesbilanz
    pg.evaluate("GTApp.openPlayer(GTApp.findSong('will-the-circle~leicht'))"); pg.wait_for_timeout(700)
    pg.evaluate(top + ".querySelector('.pbox')._dbg.showResult({stars:1, score:0.55, chordAcc:0.6, timing:0.5, mode:'play', combo:3, byChord:[{c:'C', acc:0.35, n:4},{c:'D', acc:0.7, n:3},{c:'G', acc:0.92, n:6}]})"); pg.wait_for_timeout(400)
    r['cacc'] = [x.replace('\n', ' ') for x in pg.locator('.psheet .cac').all_inner_texts()]
    shot(pg, 'v5_treffer_pro_griff')
    if pg.locator('.psheet .cac').count():
        pg.locator('.psheet .cac').first.click(); pg.wait_for_timeout(600)
        r['cacc_opens'] = pg.locator('.ov.in .ovh h2').last.inner_text()
        pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
    pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
    pg.evaluate("(() => { const s = GTApp.st(); s.workout = Object.assign(s.workout || {}, { snap: { chg: { 'C|G': 3.4, 'Am|C': 3.2 }, rev: { 'w:C|G': 1, 'c:D': 2 }, known: ['Em', 'G', 'C', 'D'] } }); s.chg['C|G'].avg = 2.6; s.rev['c:D'].box = 3; })()")
    pg.evaluate("GTApp.workoutDone()"); pg.wait_for_timeout(700)
    r['gains'] = pg.locator('.gains').inner_text().replace('\n', ' | ') if pg.locator('.gains').count() else 'keine'
    shot(pg, 'v6_tagesbilanz')
    errs_all += errs
    ctx.close(); b.close()
    # 4) Ab und Auf: Anhören mit Pfeilen, dann selbst. Das Audio läuft taktgenau zum Song (statt Mikro-Schleife mit zufälliger Phase)
    b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
    pg.add_init_script("localStorage.setItem('guitarpal.v1', JSON.stringify({onboarded:true}))")
    pg.add_init_script(MIC_PATCH)
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(600)
    pg.evaluate("GTApp.openLesson('l1-auf')"); pg.wait_for_timeout(500)
    r['auf_info'] = pg.locator('.lesson .step h2').first.inner_text()
    pg.locator('.lesson [data-next]').click(); pg.wait_for_timeout(600)
    start_mic(pg)
    r['listen_mode'] = pg.evaluate(LESSON_PB + ".P.mode")
    r['listen_hits'] = pg.evaluate(LESSON_PB + ".hits.map(h => h.dir === 'up' ? '▲' : '▼').join('')")
    pg.locator('.lesson .player [data-go]').click()
    pg.wait_for_timeout(5000)
    shot(pg, 'v7_anhoeren_pfeile')
    for k in range(80):
        pg.wait_for_timeout(250)
        if pg.locator('.lesson .psheet.result:not([hidden])').count(): break
    r['listen_done'] = pg.locator('.lesson .psheet.result').inner_text().replace('\n', ' | ') if pg.locator('.lesson .psheet.result:not([hidden])').count() else ''
    shot(pg, 'v7b_gut_zugehoert')
    if pg.locator('.lesson .psheet [data-next]').count():
        pg.locator('.lesson .psheet [data-next]').click(); pg.wait_for_timeout(700)
    r['du_step'] = pg.locator('.lesson .step h2').first.inner_text()
    r['du_mode'] = pg.evaluate(LESSON_PB + ".P.mode")
    # a) ab und auf (Aufschläge leise), b) nur Abschläge, c) Klicks statt Gitarre
    for tag, wav in (('du', 'open_du60.wav'), ('nur_ab', 'open_d60.wav'), ('klicks', 'clicks60.wav')):
        if tag != 'du':
            pg.locator('.lesson .psheet [data-again]').click(); pg.wait_for_timeout(500)
        pg.locator('.lesson .player [data-go]').click(); pg.wait_for_timeout(150)
        r[tag + '_feed'] = pg.evaluate(FEED, [LESSON_PB, '/test/e2e/' + wav, 0.4])
        for k in range(140):
            pg.wait_for_timeout(250)
            if pg.locator('.lesson .psheet.result:not([hidden])').count(): break
            if k == 36 and tag == 'du': shot(pg, 'v8_ab_auf_spielen')
        hs = pg.evaluate(LESSON_PB + ".hits.map(h => [h.dir || 'down', h.res || '', h.dt === undefined ? null : Math.round(h.dt * 1000)])")
        cnt = lambda d, res: len([h for h in hs if h[0] == d and h[1] in res])
        r[tag] = {'ab': f"{cnt('down', ('perfect', 'good'))}/{len([h for h in hs if h[0] == 'down'])} getroffen, {cnt('down', ('miss',))} verpasst",
                  'auf': f"{cnt('up', ('perfect', 'good'))}/{len([h for h in hs if h[0] == 'up'])} gehört, {cnt('up', ('quiet',))} leise, {cnt('up', ('miss',))} verpasst",
                  'dt_ms': sorted([h[2] for h in hs if h[2] is not None])[::4],
                  'ergebnis': pg.locator('.lesson .psheet.result').inner_text().replace('\n', ' | ')[:160] if pg.locator('.lesson .psheet.result:not([hidden])').count() else ''}
        if tag == 'du': shot(pg, 'v9_ab_auf_ergebnis')
    errs_all += errs
    ctx.close(); b.close()
    # 5) Song-Weg: Etappe Anhören vorne; begonnene Wege springen nicht zurück; Anhören schließt die Etappe ab
    b = browser(p, os.path.join(ROOT, 'test/e2e/valley.wav'))
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
    pg.add_init_script(V10_INIT)
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(800)
    pg.evaluate("(() => { const s = GTApp.st(); s.stages['wagon-wheel~leicht:griffe'] = { stars: 3, plays: 1 }; })()")
    r['sw_cur_neu'] = pg.evaluate("(() => { const p = GTApp.pathState(GTApp.findSong('tom-dooley~leicht')); return p.stages[p.cur].id + ' (' + p.stages.map(s => s.id).join(', ') + ')'; })()")
    r['sw_cur_begonnen'] = pg.evaluate("(() => { const p = GTApp.pathState(GTApp.findSong('wagon-wheel~leicht')); return p.stages[p.cur].id + ' ' + p.done + '/' + p.total; })()")
    pg.evaluate("GTApp.openSongWeg('tom-dooley~leicht')"); pg.wait_for_timeout(600)
    r['sw_first'] = pg.locator('.sw .stages .stg').first.inner_text().replace('\n', ' | ')
    shot(pg, 'v10_songweg_anhoeren')
    pg.locator('[data-stage="0"]').click(); pg.wait_for_timeout(900)
    start_mic(pg)
    r['stage_mode'] = pg.evaluate(LESSON_PB + ".P.mode")
    r['stage_guide'] = pg.evaluate(LESSON_PB + ".P.guide")
    pg.locator('.lesson .player [data-go]').click(); pg.wait_for_timeout(3500)
    shot(pg, 'v11_etappe_anhoeren')
    pg.evaluate(LESSON_PB + ".listenDone()"); pg.wait_for_timeout(300)
    pg.locator('.lesson .psheet [data-next]').click(); pg.wait_for_timeout(800)
    r['stage_done'] = pg.locator('.lesson .step.done h2').inner_text() if pg.locator('.lesson .step.done').count() else ''
    shot(pg, 'v12_etappe_anhoeren_fertig')
    r['stage_rec'] = pg.evaluate("GTApp.st().stages['tom-dooley~leicht:anhoeren'] || null")
    r['song_award'] = pg.evaluate("GTApp.st().songStats['tom-dooley~leicht'] || null")
    errs_all += errs
    ctx.close(); b.close()
    results['v10'] = {'r': r, 'errors': errs_all[:12]}


QUER = [('se_q', 667, 375, '0px', '0px', '0px', '0px'), ('ip15_q', 844, 390, '47px', '47px', '0px', '21px'), ('ipad_q', 1180, 820, '0px', '0px', '24px', '20px')]
# Wo liegt ein Element? sichtbar = ganz im Fenster, ohne zu scrollen
VIS = """(sel => { const e = [...document.querySelectorAll(sel)].filter(x => x.offsetParent || x.getClientRects().length).pop(); if (!e) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), vis: r.top >= 0 && r.bottom <= innerHeight + 1 }; })"""
def quer(p):
    # Alle neuen Bildschirme aus v0.9 im Querformat
    out = {}
    only = os.environ.get('DEV')
    for (tag, w, h, sl, sr, st_, sb) in QUER:
        if only and tag not in only.split(','):
            continue
        m, errs = {}, []
        def ctx_for(wav, init=None):
            b = browser(p, os.path.join(ROOT, 'test/e2e/' + wav))
            c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1')
            pg = c.new_page()
            pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
            pg.on('console', lambda x: errs.append(f'console.{x.type}: {x.text}') if x.type == 'error' else None)
            if init: pg.add_init_script(init)
            pg.add_init_script(f"document.addEventListener('DOMContentLoaded', () => {{ const s = document.createElement('style'); s.textContent = ':root{{--sl:{sl} !important;--sr:{sr} !important;--st:{st_} !important;--sb:{sb} !important}}'; document.head.appendChild(s); }})")
            pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(700)
            return b, pg
        def snap(pg, name, *sels):
            shot(pg, f'q_{tag}_{name}')
            r = pg.evaluate(METRICS)
            r['el'] = {s_: pg.evaluate(VIS + f"('{s_}')") for s_ in sels}
            m[name] = r
        nxt = "(() => { const b = [...document.querySelectorAll('.ov.in [data-next]')].pop(); b.click(); })()"
        # 1) Neuer Nutzer: Onboarding, Lernpfad, Heute, Level-0-Lektionen
        b, pg = ctx_for('g_mini.wav')
        pg.evaluate("localStorage.clear()"); pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(800)
        snap(pg, 'onb', '.onb [data-mic]')
        start_mic(pg)
        snap(pg, 'onb_mic', '.onb [data-start]')
        pg.locator('.onb [data-start]').click(); pg.wait_for_timeout(700)
        snap(pg, 'l0_info1', '.lesson [data-next]')
        pg.evaluate(nxt); pg.wait_for_timeout(300); pg.evaluate(nxt); pg.wait_for_timeout(500)
        snap(pg, 'l0_tune', '.lesson .stimm [data-ref]')
        pg.locator('.lesson [data-skip]').click(); pg.wait_for_timeout(400)
        snap(pg, 'l0_strings', '.lesson [data-next]')
        pg.evaluate(nxt); pg.wait_for_timeout(500)
        snap(pg, 'l0_notes', '.lesson .notes .msg')
        pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(400)
        pg.locator('[data-tab="kurs"]').first.click(); pg.wait_for_timeout(400)
        snap(pg, 'kurs')
        pg.locator('[data-tab="heute"]').first.click(); pg.wait_for_timeout(400)
        snap(pg, 'heute', '[data-workout]')
        pg.evaluate("GTApp.openLesson('l0-finger')"); pg.wait_for_timeout(500)
        snap(pg, 'finger', '.lesson [data-next]')
        pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
        # Takt mit Leersaiten, Ergebnis mit „Langsamer“
        pg.evaluate("GTApp.openLesson('l0-takt')"); pg.wait_for_timeout(500)
        pg.evaluate(nxt); pg.wait_for_timeout(600)
        snap(pg, 'rhythm', '.lesson .player [data-go]', '.lesson .player .hw')
        pg.evaluate("document.querySelector('.lesson .exbox .player').parentElement._dbg.showResult({stars:1, score:0.5, chordAcc:0.6, timing:0.4, mode:'play', combo:0})"); pg.wait_for_timeout(400)
        snap(pg, 'rhythm_result', '.lesson .psheet [data-slower]', '.lesson .psheet [data-next]')
        pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
        # Mini-G: Info, Übung, Wechsel
        pg.evaluate("GTApp.openLesson('l0-g')"); pg.wait_for_timeout(500)
        snap(pg, 'minig_info', '.lesson [data-next]', '.lesson [data-hear]')
        pg.evaluate(nxt); pg.wait_for_timeout(500)
        start_mic(pg); pg.wait_for_timeout(500)
        snap(pg, 'minig_chord', '.lesson .chordex .msg', '.lesson [data-gc]')
        for k in range(60):
            pg.wait_for_timeout(250)
            if 'Wechsel' in pg.locator('.lesson .step h2').first.inner_text(): break
        pg.wait_for_timeout(500)
        snap(pg, 'change', '.lesson .chg .msg', '.lesson .chg-stat')
        pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
        # Hilfe: Mini-C verlangt, Mini-G gespielt
        pg.evaluate("GTApp.openLesson('l0-c')"); pg.wait_for_timeout(500)
        pg.evaluate(nxt); pg.wait_for_timeout(500)
        start_mic(pg)
        for k in range(140):
            pg.wait_for_timeout(250)
            if pg.locator('.lesson .help:not([hidden])').count(): break
        pg.wait_for_timeout(700)
        snap(pg, 'help', '.lesson .help', '.lesson .help [data-hgc]', '.lesson .chordex .msg')
        pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
        # Bibliothek, Wechsel-Training
        pg.evaluate("GTApp.openTool('chords')"); pg.wait_for_timeout(500)
        snap(pg, 'lib')
        pg.locator('.libc[data-c="G*"]').click(); pg.wait_for_timeout(500)
        snap(pg, 'chordtest', '.ov.in [data-gc]')
        pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
        pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
        pg.evaluate("GTApp.openTool('change')"); pg.wait_for_timeout(500)
        snap(pg, 'changetool', '.ov.in [data-go]', '.ov.in [data-a]')
        b.close()
        # 2) Griff-Check Em in der Lektion (Mikro zupft Saite für Saite)
        b, pg = ctx_for('em_strings.wav', "localStorage.setItem('guitarpal.v1', JSON.stringify({onboarded:true}))")
        pg.evaluate("GTApp.openLesson('l0-em')"); pg.wait_for_timeout(500)
        snap(pg, 'em_info', '.lesson [data-next]', '.lesson [data-hear]')
        pg.evaluate(nxt); pg.wait_for_timeout(500)
        start_mic(pg); pg.wait_for_timeout(300)
        pg.locator('.lesson [data-skip]').click(); pg.wait_for_timeout(600)
        snap(pg, 'check', '.lesson .gcheck .msg', '.lesson .gs.cur', '.lesson [data-gskip]')
        for k in range(160):
            pg.wait_for_timeout(250)
            if pg.locator('.lesson .gcheck.done').count(): break
        pg.wait_for_timeout(400)
        snap(pg, 'check_done', '.lesson .gcheck.done h3', '.lesson [data-gdone]', '.lesson [data-gagain]')
        b.close()
        # 3) Song-Weg Einstieg, Spieler, verpasste Etappe mit Hilfen, Schleifenziel
        init = """localStorage.setItem('guitarpal.v1', JSON.stringify({ onboarded: true, lessons: { 'l0-halten': {stars:3,plays:1}, 'l0-takt': {stars:2,plays:1}, 'l0-finger': {stars:3,plays:1}, 'l0-em': {stars:3,plays:1}, 'l0-g': {stars:2,plays:1}, 'l0-d': {stars:2,plays:1} }, stages: { 'wagon-wheel~leicht:langsam': { stars: 0, plays: 1 } }, paths: { 'wagon-wheel': { lv: 'leicht' } } }))"""
        b, pg = ctx_for('valley.wav', init)
        pg.evaluate("GTApp.openSongWeg('tom-dooley')"); pg.wait_for_timeout(500)
        snap(pg, 'songweg', '.swlv', '.sw .stages [data-stage]')
        pg.locator('.sw [data-free]').click(); pg.wait_for_timeout(600)
        pg.locator('.player [data-go]').click(); pg.wait_for_timeout(300)
        start_mic(pg); pg.wait_for_timeout(4000)
        snap(pg, 'player', '.player [data-go]', '.player .hw', '.player .pnow')
        pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
        pg.locator('.ov.in [data-close]').last.click(); pg.wait_for_timeout(300)
        idx = pg.evaluate("GTApp.songPath(GTApp.findSong('wagon-wheel~leicht')).stages.findIndex(s => s.id === 'langsam')")
        pg.evaluate(f"GTApp.openSongWeg('wagon-wheel~leicht', {idx})"); pg.wait_for_timeout(900)
        pg.locator('.lesson [data-skip]').click(); pg.wait_for_timeout(800)
        snap(pg, 'stagehelp', '.lesson .helplist', '.lesson [data-again]', '.lesson [data-hlv]')
        pg.locator('.lesson [data-hloop]').click(); pg.wait_for_timeout(900)
        dbg = "(x => [...document.querySelectorAll('.ov')].pop().querySelector('.pbox')._dbg.loopPass(x))"
        for k in range(5):
            pg.evaluate(dbg + "({mode:'play', stars:2, score:0.8})"); pg.wait_for_timeout(150)
            if pg.locator('.psheet.result:not([hidden])').count(): break
        snap(pg, 'loopdone', '.ov.in .psheet [data-close]', '.ov.in .psheet [data-lmore]')
        b.close()
        out[tag] = {'m': m, 'errors': errs[:10]}
    results['quer'] = out



def quer10(p):
    # Neue Bildschirme aus v0.10 im Querformat (und auf dem iPad)
    out = {}
    only = os.environ.get('DEV')
    for (tag, w, h, sl, sr, st_, sb) in QUER:
        if only and tag not in only.split(','):
            continue
        m, errs = {}, []
        def ctx_for(wav, inits):
            b = browser(p, os.path.join(ROOT, 'test/e2e/' + wav))
            c = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1')
            pg = c.new_page()
            pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
            pg.on('console', lambda x: errs.append(f'console.{x.type}: {x.text}') if x.type == 'error' else None)
            for i in inits: pg.add_init_script(i)
            pg.add_init_script(f"document.addEventListener('DOMContentLoaded', () => {{ const s = document.createElement('style'); s.textContent = ':root{{--sl:{sl} !important;--sr:{sr} !important;--st:{st_} !important;--sb:{sb} !important}}'; document.head.appendChild(s); }})")
            pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(800)
            return b, pg
        def snap(pg, name, *sels):
            shot(pg, f'q10_{tag}_{name}')
            r = pg.evaluate(METRICS)
            r['el'] = {s_: pg.evaluate(VIS + f"('{s_}')") for s_ in sels}
            m[name] = r
        close = lambda pg: (pg.locator('.ov.in [data-close]').last.click(), pg.wait_for_timeout(300))
        b, pg = ctx_for('c_am.wav', [V10_INIT])
        snap(pg, 'heute', '[data-workout]')
        pg.evaluate("GTApp.openMyChords()"); pg.wait_for_timeout(500)
        snap(pg, 'meine_griffe', '.ov.in [data-revgo]')
        pg.locator('.ov.in [data-revgo]').click(); pg.wait_for_timeout(700)
        start_mic(pg)
        snap(pg, 'wdh_wechsel', '.lesson .chg .ctip', '.lesson .chg-stat', '.lesson [data-skip]')
        pg.locator('.lesson [data-skip]').click(); pg.wait_for_timeout(600)
        snap(pg, 'aus_dem_kopf', '.lesson [data-reveal]', '.lesson .chordex .msg', '.lesson [data-skip]')
        close(pg); close(pg)
        pg.evaluate("GTApp.openDrill('C', 'Am')"); pg.wait_for_timeout(600)
        start_mic(pg)
        for k in range(60):
            pg.wait_for_timeout(250)
            if pg.evaluate("(() => { const t = document.querySelector('.lesson .chg .ctip'); return !!t && !t.hidden; })()"): break
        snap(pg, 'wechsel_tipp', '.lesson .chg .ctip', '.lesson .chg-stat', '.lesson .chg .msg')
        close(pg)
        pg.evaluate("GTApp.openTool('change')"); pg.wait_for_timeout(500)
        pg.select_option('.ov.in [data-a]', 'C'); pg.select_option('.ov.in [data-b]', 'Am'); pg.wait_for_timeout(200)
        snap(pg, 'wechsel_training', '.ov.in .ctip.pre', '.ov.in [data-go]')
        close(pg)
        pg.evaluate("GTApp.openPlayer(GTApp.findSong('will-the-circle~mittel'))"); pg.wait_for_timeout(700)
        pg.evaluate("[...document.querySelectorAll('.ov')].pop().querySelector('.pbox')._dbg.showResult({stars:2, score:0.74, chordAcc:0.7, timing:0.8, mode:'play', combo:9, byChord:[{c:'C', acc:0.35, n:4},{c:'D', acc:0.7, n:3},{c:'G', acc:0.92, n:6}], ups:{heard:5, n:16}, spot:{a:'G', b:'C', sec:'Refrain'}})"); pg.wait_for_timeout(500)
        snap(pg, 'ergebnis', '.psheet .cacc', '.psheet .rups', '.psheet [data-close]')
        close(pg)
        pg.evaluate("(() => { const s = GTApp.st(); s.workout = Object.assign(s.workout || {}, { snap: { chg: { 'C|G': 3.4 }, rev: { 'c:D': 2 }, known: ['Em', 'G', 'C', 'D'] } }); s.chg['C|G'].avg = 2.6; s.rev['c:D'].box = 3; })()")
        pg.evaluate("GTApp.workoutDone()"); pg.wait_for_timeout(700)
        snap(pg, 'tagesbilanz', '.gains', '.wkdone [data-close]')
        b.close()
        # Ab und Auf: Anhören, „Gut zugehört“, Spielen mit Pfeilen
        b, pg = ctx_for('open_du60.wav', ["localStorage.setItem('guitarpal.v1', JSON.stringify({onboarded:true}))"])
        pg.evaluate("GTApp.openLesson('l1-auf')"); pg.wait_for_timeout(500)
        pg.locator('.lesson [data-next]').click(); pg.wait_for_timeout(600)
        start_mic(pg)
        pg.locator('.lesson .player [data-go]').click(); pg.wait_for_timeout(5500)
        snap(pg, 'anhoeren', '.lesson .player .hw', '.lesson .player [data-go]')
        pg.evaluate(LESSON_PB + ".listenDone()"); pg.wait_for_timeout(400)
        snap(pg, 'gut_zugehoert', '.lesson .psheet [data-next]', '.lesson .psheet [data-again]')
        pg.locator('.lesson .psheet [data-next]').click(); pg.wait_for_timeout(700)
        pg.locator('.lesson .player [data-go]').click(); pg.wait_for_timeout(6500)
        snap(pg, 'ab_auf', '.lesson .player .hw', '.lesson .player [data-go]', '.lesson .ptime .tgbar', '.lesson .ptime .tgv')
        b.close()
        out[tag] = {'m': m, 'errors': errs[:10]}
    results['quer10'] = out


def timing(p):
    # Timing-Anzeige: Messleiste, Anschlagsmarken im Laufband, Auswertung früh/genau/spät (Audio taktgenau eingespeist)
    out = {}
    for (tag, w, h) in [('h', 390, 844), ('q', 844, 390)]:
        b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
        pg.add_init_script("localStorage.setItem('guitarpal.v1', JSON.stringify({onboarded:true, settings:{latencyMeasured:true, latency:0.06}}))")
        pg.add_init_script(MIC_PATCH)
        pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(700)
        r = {}
        pg.evaluate("GTApp.openLesson('l1-auf')"); pg.wait_for_timeout(500)
        pg.locator('.lesson [data-next]').click(); pg.wait_for_timeout(500)
        start_mic(pg)
        pg.locator('.lesson [data-skip]').click(); pg.wait_for_timeout(600)
        r['step'] = pg.locator('.lesson .step h2').first.inner_text()
        r['gauge_hidden_before'] = pg.evaluate("document.querySelector('.lesson .ptime').hidden")
        pg.locator('.lesson .player [data-go]').click(); pg.wait_for_timeout(150)
        r['feed'] = pg.evaluate(FEED, [LESSON_PB, '/test/e2e/open_d60_off.wav', 0.4])
        snaps = []
        for k in range(150):
            pg.wait_for_timeout(250)
            if k in (26, 34) and tag == 'h' or k == 30 and tag == 'q':
                snaps.append({'label': pg.locator('.lesson .tgv').inner_text(), 'dots': pg.locator('.lesson .tgd em').count(), 'msg': pg.locator('.lesson .pstat .msg').inner_text()})
                shot(pg, f't_{tag}_spielen_{k}')
            if pg.locator('.lesson .psheet.result:not([hidden])').count(): break
        r['snaps'] = snaps
        r['hits'] = pg.evaluate(LESSON_PB + ".hits.filter(h => h.dir !== 'up').map(h => (h.res || '-') + (h.dt !== undefined && h.dt !== null ? ':' + Math.round(h.dt * 1000) : ''))")
        r['result'] = pg.locator('.lesson .psheet .rtime').inner_text().replace('\n', ' | ') if pg.locator('.lesson .psheet .rtime').count() else 'fehlt'
        r['vis'] = {s_: pg.evaluate(VIS + f"('{s_}')") for s_ in ['.lesson .psheet .rtime', '.lesson .psheet [data-next]']}
        pg.wait_for_timeout(900)  # Sterne-Animation abwarten
        shot(pg, f't_{tag}_ergebnis')
        out[tag] = {'r': r, 'errors': errs[:8]}
        ctx.close(); b.close()
    results['timing'] = out


def neustart(p):
    # v0.13: App per QR-Code/Link auf einem anderen Gerät öffnen und den Kurs dort von null beginnen
    import numpy as np, cv2
    out = {}
    OLD = {'onboarded': True, 'news': '0.12', 'xp': 640,
           'lessons': {'l0-halten': {'stars': 3}, 'l0-takt': {'stars': 2}, 'l0-em': {'stars': 3}},
           'stages': {'tom-dooley:anhoeren': {'stars': 3, 'plays': 1, 'last': 1}}, 'known': {'Em': 1, 'G*': 1},
           'settings': {'latency': 0.11, 'latencyMeasured': True, 'goal': 15},
           'songs': [{'id': 'u1', 'title': 'Mein Song', 'artist': 'Ich', 'key': 'G', 'bpm': 90, 'beats': 4, 'sections': [{'name': 'Strophe', 'lines': ['G C D G']}]}],
           'yt': {'tom-dooley': {'v': 'abc'}}, 'days': {'2026-12-14': 900}, 'badges': {'erste': 1}}
    seed = "if (!sessionStorage.getItem('seeded')) { localStorage.setItem('guitarpal.v1', " + json.dumps(json.dumps(OLD)) + "); sessionStorage.setItem('seeded', '1'); }"
    state = "(() => { const s = GTApp.st(); return { lessons: Object.keys(s.lessons).length, xp: s.xp, stages: Object.keys(s.stages).length, known: Object.keys(s.known).length, latency: s.settings.latency, measured: s.settings.latencyMeasured, goal: s.settings.goal, songs: s.songs.length, yt: Object.keys(s.yt).length, days: Object.keys(s.days).length, badges: Object.keys(s.badges).length, news: s.news, onboarded: s.onboarded }; })()"
    def decode(png):
        img = cv2.imdecode(np.frombuffer(png, np.uint8), cv2.IMREAD_GRAYSCALE)
        return cv2.QRCodeDetector().detectAndDecode(img)[0]
    for (tag, w, h) in [('h', 390, 844), ('q', 667, 375)]:
        r = {}
        b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
        ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
        pg.add_init_script(seed)
        pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(800)
        r['news_btns'] = pg.locator('.card.news [data-newsgo]').all_inner_texts()
        # 1) QR-Code unter „Ich“
        pg.evaluate("GTApp.go('ich')"); pg.wait_for_timeout(300)
        pg.locator('[data-handoff]').click(); pg.wait_for_timeout(500)
        r['qr'] = decode(pg.locator('.handoff .qrbox svg').screenshot())
        r['qr_url_text'] = pg.locator('.handoff .qrurl').inner_text()
        r['vis'] = {s_: pg.evaluate(VIS + f"('{s_}')") for s_ in ['.handoff .qrbox svg', '.handoff [data-copylink]', '.handoff [data-close]']}
        shot(pg, f'neu_{tag}_qr')
        pg.locator('.handoff [data-close]').click(); pg.wait_for_timeout(300)
        # 2) Link mit ?start=neu auf einem Gerät mit altem Stand: erst fragen
        pg.goto(f'http://localhost:{PORT}/index.html?start=neu'); pg.wait_for_timeout(900)
        r['url_clean'] = 'start=neu' not in pg.url
        r['prompt'] = pg.locator('.ov.sheet h3').first.inner_text() if pg.locator('.ov.sheet').count() else 'fehlt'
        r['prompt_vis'] = pg.evaluate(VIS + "('.ov.sheet [data-ok]')")
        shot(pg, f'neu_{tag}_frage')
        pg.locator('.ov.sheet [data-ok]').click(); pg.wait_for_timeout(1200)
        r['after_fresh'] = pg.evaluate(state)
        r['onboarding'] = pg.locator('.ov.onb').count()
        r['heute_next'] = pg.evaluate("document.querySelector('[data-workout]') ? 1 : 0")
        pg.locator('.ov.onb [data-close]').click(); pg.wait_for_timeout(400)
        r['l0_first'] = pg.evaluate("GTApp.nextSong ? 1 : 0")
        # 3) Unter „Ich“ von vorn beginnen, diesmal ohne eigene Songs
        pg.evaluate("GTApp.st().lessons['l0-halten'] = {stars: 3}; GTApp.st().xp = 120;")
        pg.evaluate("GTApp.go('ich')"); pg.wait_for_timeout(300)
        pg.locator('[data-restart]').click(); pg.wait_for_timeout(400)
        shot(pg, f'neu_{tag}_restart')
        r['restart_vis'] = pg.evaluate(VIS + "('.restart [data-ok]')")
        pg.locator('.restart [data-keep="songs"]').uncheck()
        pg.locator('.restart [data-ok]').click(); pg.wait_for_timeout(1200)
        r['after_restart'] = pg.evaluate(state)
        r['onboarding2'] = pg.locator('.ov.onb').count()
        r['errors'] = errs[:8]
        ctx.close()
        # 4) Neues Gerät ohne Stand: direkt die Einführung, keine Frage
        ctx2 = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True)
        pg2 = ctx2.new_page(); errs2 = []
        pg2.on('pageerror', lambda e: errs2.append('pageerror: ' + str(e)))
        pg2.goto(f'http://localhost:{PORT}/?start=neu'); pg2.wait_for_timeout(900)
        r['new_device'] = {'prompt': pg2.locator('.ov.sheet').count(), 'onboarding': pg2.locator('.ov.onb').count(), 'url_clean': 'start=neu' not in pg2.url, 'errors': errs2[:4]}
        shot(pg2, f'neu_{tag}_neues_geraet')
        ctx2.close(); b.close()
        out[tag] = r
    results['neustart'] = out


def runden(p):
    # v0.14: Griffwechsel in drei Runden (ruhig, zügiger mit Ziel, aus dem Kopf), Mikro wechselt C und Am
    r = {}
    b = browser(p, os.path.join(ROOT, 'test/e2e/c_am_long.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openDrill('C', 'Am')"); pg.wait_for_timeout(600)
    start_mic(pg)
    heads, pauses, blind, peek = [], [], False, False
    t0 = time.time()
    for k in range(400):
        pg.wait_for_timeout(250)
        if pg.locator('.lesson .step.done').count(): break
        h = pg.locator('.lesson .chg-round .rn').inner_text() if pg.locator('.lesson .chg-round .rn').count() else ''
        if h and (not heads or heads[-1] != h): heads.append(h)
        pz = pg.locator('.lesson .chg-pause:not([hidden])')
        if pz.count():
            t = pz.inner_text().replace('\n', ' | ')
            if not pauses or pauses[-1] != t.split(' | Weiter')[0]:
                pauses.append(t.split(' | Weiter')[0])
                if len(pauses) == 1: shot(pg, 'runden_pause')
        if pg.evaluate("!!document.querySelector('.lesson .chg.blind')"):
            if not blind: shot(pg, 'runden_blind')
            blind = True
        if pg.evaluate("!!document.querySelector('.lesson .chg.blind.peek')"): peek = True
    r['secs'] = round(time.time() - t0, 1)
    r['heads'] = heads; r['pauses'] = pauses; r['blind'] = blind; r['peek'] = peek
    r['done'] = pg.locator('.lesson .step.done').inner_text().replace('\n', ' | ')[:200] if pg.locator('.lesson .step.done').count() else 'nicht fertig'
    r['chg'] = pg.evaluate("GTApp.st().chg['Am|C'] || null")
    r['errors'] = errs[:6]
    shot(pg, 'runden_fertig')
    b.close()
    results['runden'] = r

def klang(p):
    # v0.14: Klang-Check im Griff-Test: D erst sauber, dann mit gedämpfter hoher e-Saite
    r = {}
    b = browser(p, os.path.join(ROOT, 'test/e2e/d_klang.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openChordTest('D')")
    pg.wait_for_timeout(500)
    start_mic(pg)
    seen, msgs, dead_svg = [], [], False
    for k in range(80):
        pg.wait_for_timeout(250)
        kl = pg.locator('.klang').first
        t = kl.inner_text() if kl.count() else ''
        if t and (not seen or seen[-1] != t): seen.append(t)
        m = pg.locator('.test .msg').first.inner_text() if pg.locator('.test .msg').count() else ''
        if m and (not msgs or msgs[-1] != m): msgs.append(m)
        if pg.evaluate("!!document.querySelector('.bigdiag svg .fd-dead, .bigdiag svg .deadstr')"):
            if not dead_svg: shot(pg, 'klang_stumpf')
            dead_svg = True
    r['klang'] = seen; r['msgs'] = msgs[-6:]; r['dead_svg'] = dead_svg
    r['errors'] = errs[:6]
    b.close()
    results['klang'] = r

def einmessen(p):
    # v0.14: Gitarre einmessen: Ruhe, sechs leere Saiten, dann die gelernten Griffe C und Am je dreimal
    r = {}
    b = browser(p, os.path.join(ROOT, 'test/e2e/calib.wav'))
    pg, errs = page_for(b)
    pg.evaluate("(() => { const s = GTApp.st(); s.known = { C: 1, Am: 1 }; })()")
    pg.evaluate("GTApp.openTool('calib')"); pg.wait_for_timeout(500)
    r['intro'] = pg.locator('.cal-intro').inner_text().replace('\n', ' | ')[:300]
    shot(pg, 'einmessen_start')
    pg.locator('.cal-intro [data-go]').click(); pg.wait_for_timeout(300)
    start_mic(pg)
    steps, msgs, shotStr, shotChord = [], [], False, False
    for k in range(200):
        pg.wait_for_timeout(250)
        if pg.locator('.cal-done').count(): break
        h, m = pg.evaluate("(() => { const q = s => { const e = document.querySelector(s); return e ? e.textContent.trim() : ''; }; return [q('.cal-step h3') || q('.cal-step .cname'), q('.cal-step .msg')]; })()")
        if h and (not steps or steps[-1] != h): steps.append(h)
        if m and (not msgs or msgs[-1] != m): msgs.append(m)
        if not shotStr and pg.locator('.cal-str .done').count() >= 3: shot(pg, 'einmessen_saiten'); shotStr = True
        if not shotChord and pg.locator('.cal-step .ndots i.done').count() >= 1: shot(pg, 'einmessen_griff'); shotChord = True
    r['steps'] = steps; r['msgs'] = msgs[-10:]
    r['done'] = pg.locator('.cal-done').inner_text().replace('\n', ' | ')[:400] if pg.locator('.cal-done').count() else 'nicht fertig'
    shot(pg, 'einmessen_fertig')
    r['calib'] = pg.evaluate("(() => { const c = GTApp.st().calib; return c ? { tune: c.tune, strings: c.strings, chords: Object.keys(c.chords), floor: c.floor } : null; })()")
    pg.locator('.cal-done [data-close]').click(); pg.wait_for_timeout(300)
    r['pers'] = pg.evaluate("(() => { const t = GTRecog.target('C', 0), c = GTApp.st().calib.chords.C; return c ? +GTDSP.dot(Float64Array.from(c.c), t.c).toFixed(3) : null; })()")
    r['errors'] = errs[:6]
    b.close()
    results['einmessen'] = r

def pfad(p):
    # v0.14: Lernpfad mit Song-Stationen und Festigen
    r = {}
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    done = ['l0-halten', 'l0-takt', 'l0-finger', 'l0-em', 'l0-g', 'l0-d']
    pg.add_init_script("""(() => { if (localStorage.getItem('guitarpal.v1')) return; const L = {}; %s.forEach(id => L[id] = { stars: 2, plays: 1, last: 1 });
      localStorage.setItem('guitarpal.v1', JSON.stringify({ onboarded: true, lessons: L })); })()""" % json.dumps(done))
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(700)
    r['next0'] = pg.evaluate("(() => { const n = GTApp.nextNode(); return n.kind + ':' + n.id; })()")
    # Lektion „Dein erster Song“ durchklicken (Übungen überspringen), dann „Weiter“
    pg.evaluate("GTApp.openLesson('l0-song1')"); pg.wait_for_timeout(500)
    for k in range(12):
        if pg.locator('.lesson .step.done').count(): break
        if pg.locator('.lesson .lbody [data-next]').count() and pg.locator('.lesson .lbody [data-next]').first.is_visible(): pg.locator('.lesson .lbody [data-next]').first.click()
        elif pg.locator('.lesson [data-skip]').count(): pg.locator('.lesson [data-skip]').first.click()
        pg.wait_for_timeout(450)
    r['ende'] = pg.locator('.lesson .step.done').inner_text().replace('\n', ' | ')[:300] if pg.locator('.lesson .step.done').count() else 'kein Ende'
    shot(pg, 'pfad_lektion_ende')
    pg.locator('.lesson .step.done [data-nn]').click(); pg.wait_for_timeout(800)
    r['danach'] = pg.evaluate("(() => { const o = [...document.querySelectorAll('.ov.in')].pop(); return o ? (o.querySelector('h2') || {}).textContent + ' | ' + ((o.querySelector('.swhead h3, .swb h3, .swb h2') || {}).textContent || '') : 'nichts'; })()")
    shot(pg, 'pfad_songweg')
    pg.evaluate("[...document.querySelectorAll('.ov.in [data-close]')].reverse().forEach(b => b.click())"); pg.wait_for_timeout(500)
    pg.locator('#tabs [data-tab="kurs"]').click(); pg.wait_for_timeout(500)
    r['kurs1'] = pg.evaluate("[...document.querySelectorAll('.lvl:first-of-type .pn')].map(n => n.className.replace('pn ', '') + ':' + n.querySelector('b').textContent).slice(4, 11)")
    shot(pg, 'pfad_kurs_station')
    # Station geschafft: Song-Weg bis „Langsam im Takt“ bestanden
    pg.evaluate("""(() => { const s = GTApp.st(); ['anhoeren','griffe','wechsel','teile','langsam'].forEach(k => s.stages['lady-may~einstieg:' + k] = { stars: 2, plays: 1 }); })()""")
    r['next1'] = pg.evaluate("(() => { const n = GTApp.nextNode(); return n.kind + ':' + n.id + (n.festigen ? ' (festigen)' : ''); })()")
    # Wackliger Wechsel: Mini-G ↔ Mini-D dauert 3,4 s → vor Mini-C erst ein Song mit bekannten Griffen
    pg.evaluate("""(() => { const s = GTApp.st(); s.lessons['l0-song1'] = { stars: 2, plays: 1 }; s.chg['D*|G*'] = { n: 6, avg: 3.4 }; })()""")
    r['next2'] = pg.evaluate("(() => { const n = GTApp.nextNode(); return n.kind + ':' + n.id + (n.festigen ? ' (festigen: ' + n.why + ')' : ''); })()")
    pg.evaluate("GTApp.go('heute')"); pg.wait_for_timeout(400)
    pg.evaluate("GTApp.go('kurs')"); pg.wait_for_timeout(500)
    r['kurs2'] = pg.evaluate("[...document.querySelectorAll('.lvl:first-of-type .pn')].map(n => n.className.replace('pn ', '') + ':' + n.querySelector('b').textContent).slice(6, 11)")
    pg.evaluate("document.querySelector('.pn.fest') && document.querySelector('.pn.fest').scrollIntoView({block: 'center'})"); pg.wait_for_timeout(300)
    shot(pg, 'pfad_kurs_festigen')
    pg.evaluate("GTApp.go('heute')"); pg.wait_for_timeout(500)
    r['heute'] = pg.locator('.card.workout').first.inner_text().replace('\n', ' | ')[:200]
    shot(pg, 'pfad_heute_festigen')
    r['onpath'] = pg.evaluate("[GTApp.onPath(GTApp.findSong('lady-may~einstieg')), GTApp.onPath(GTApp.findSong('amarillo-by-morning'))]")
    # alle Stationen: Song da, Stufe vorhanden, Griffe nur aus Gelerntem?
    r['stationen'] = pg.evaluate("""(() => GTApp.pathList().filter(n => n.kind === 'song').map(n => { const s = GTApp.findSong(n.id); return n.id + (s ? '' : ' FEHLT') + (s && s.lv !== (n.ms.lv === 'orig' ? undefined : n.ms.lv) && n.ms.lv !== 'orig' ? ' STUFE ' + s.lv : ''); }))()""")
    r['errors'] = errs[:8]
    b.close()
    results['pfad'] = r

def ctx_state(b, state):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type in ('error', 'warning') else None)
    pg.add_init_script("if (!sessionStorage.getItem('gp_init')) { sessionStorage.setItem('gp_init', 1); localStorage.setItem('guitarpal.v1', " + json.dumps(json.dumps(state)) + "); }")
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(700)
    return pg, errs


def tempo(p):
    # v0.14: Tempo-Knopf im Player und in einer Song-Weg-Etappe (langsamer = Übungsrunde)
    r = {}
    st = {'onboarded': True, 'news': '0.20', 'settings': {'latencyMeasured': True},
          'lessons': {k: {'stars': 3} for k in ['l0-halten', 'l0-takt', 'l0-finger', 'l0-em', 'l0-g', 'l0-d']},
          'stages': {f'tom-dooley~einstieg:{k}': {'stars': 3, 'plays': 1, 'last': 1} for k in ['anhoeren', 'griffe', 'wechsel', 'teile']}}
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    pg, errs = ctx_state(b, st)
    pg.evaluate("GTApp.openPlayer(GTApp.findSong('tom-dooley'))"); pg.wait_for_timeout(500)
    r['chip'] = pg.locator('.player-ov .tchip').inner_text().replace('\n', ' ')
    pg.locator('.player-ov .tchip').click(); pg.wait_for_timeout(300)
    r['sheet'] = pg.locator('.player-ov .tsheet').inner_text().replace('\n', ' | ')[:200]
    shot(pg, 'tempo_sheet')
    pg.locator('.player-ov [data-tpre="0.6"]').click(); pg.wait_for_timeout(300)
    pg.locator('.player-ov [data-tstep="-0.05"]').click(); pg.wait_for_timeout(300)
    r['P_tempo'] = pg.evaluate("document.querySelector('.player-ov .pbox')._dbg.P.tempo")
    r['remembered'] = pg.evaluate("GTApp.st().tempo['tom-dooley']")
    pg.locator('.player-ov [data-shut]').click(); pg.wait_for_timeout(200)
    pg.locator('.player-ov [data-close]').first.click(); pg.wait_for_timeout(400)
    pg.evaluate("GTApp.openSongWeg('tom-dooley~einstieg')"); pg.wait_for_timeout(500)
    pg.locator('.sw [data-stage].primary').first.click(); pg.wait_for_timeout(700)
    start_mic(pg)
    r['stage_chip'] = pg.locator('.lesson .tchip').inner_text().replace('\n', ' ') if pg.locator('.lesson .tchip').count() else 'kein Knopf'
    pg.locator('.lesson .tchip').click(); pg.wait_for_timeout(300)
    pg.locator('.lesson [data-tpre="0.6"]').click(); pg.wait_for_timeout(300)
    pg.locator('.lesson [data-shut]').click(); pg.wait_for_timeout(200)
    r['stage_msg'] = pg.locator('.lesson .pstat .msg').inner_text()
    pg.evaluate("document.querySelector('.lesson .exbox > div')._dbg.showResult({stars: 3, score: 0.92, mode: 'play', chordAcc: 0.9, timing: 0.9})"); pg.wait_for_timeout(400)
    pg.locator('.lesson [data-next]').click(); pg.wait_for_timeout(900)
    r['slowed'] = pg.locator('.lesson .step.done').inner_text().replace('\n', ' | ')[:300]
    r['stage_rec'] = pg.evaluate("GTApp.st().stages['tom-dooley~einstieg:langsam'] || null")
    shot(pg, 'tempo_uebungsrunde')
    r['errors'] = errs[:6]
    b.close()
    results['tempo'] = r


def station(p):
    # v0.14: Song-Station im Pfad: „Langsam im Takt“ geschafft → „Weiter im Lernpfad“ öffnet die nächste Lektion
    r = {}
    st = {'onboarded': True, 'news': '0.20', 'settings': {'latencyMeasured': True},
          'lessons': {k: {'stars': 2} for k in ['l0-halten', 'l0-takt', 'l0-finger', 'l0-em', 'l0-g', 'l0-d', 'l0-song1']},
          'stages': {f'lady-may~einstieg:{k}': {'stars': 3, 'plays': 1, 'last': 1} for k in ['anhoeren', 'griffe', 'wechsel', 'teile']}}
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    pg, errs = ctx_state(b, st)
    r['vorher'] = pg.evaluate("(() => { const n = GTApp.nextNode(); return n.kind + ':' + n.id; })()")
    pg.evaluate("GTApp.openSongWeg('lady-may~einstieg')"); pg.wait_for_timeout(500)
    shot(pg, 'station_songweg')
    pg.locator('.sw [data-stage].primary').first.click(); pg.wait_for_timeout(700)
    start_mic(pg)
    r['etappe'] = pg.locator('.lesson h2').first.inner_text()
    pg.evaluate("document.querySelector('.lesson .exbox > div')._dbg.showResult({stars: 3, score: 0.92, mode: 'play', chordAcc: 0.9, timing: 0.9})"); pg.wait_for_timeout(400)
    pg.locator('.lesson [data-next]').click(); pg.wait_for_timeout(900)
    r['ende'] = pg.locator('.lesson .step.done').inner_text().replace('\n', ' | ')[:400]
    shot(pg, 'station_geschafft')
    pg.locator('.lesson [data-pathnx]').click(); pg.wait_for_timeout(1200)
    r['danach'] = pg.evaluate("[...document.querySelectorAll('.ov.in')].map(o => o.className.replace('ov ', '') + ':' + ((o.querySelector('.lbody h2, .ovh h2') || {}).textContent || ''))")
    r['errors'] = errs[:6]
    b.close()
    results['station'] = r

def strait(p):
    # v0.15: George-Strait-Songs in der Liste, im Player, im Song-Weg und als Station im Pfad
    r = {}
    st = {'onboarded': True, 'news': '0.14', 'settings': {'latencyMeasured': True},
          'lessons': {k: {'stars': 2} for k in ['l0-halten', 'l0-takt', 'l0-finger', 'l0-em', 'l0-g', 'l0-d', 'l0-song1', 'l0-c']},
          'stages': {f'{x}:{k}': {'stars': 3} for x in ['lady-may~einstieg', 'broken-window-serenade~einstieg'] for k in ['anhoeren', 'griffe', 'wechsel', 'teile', 'langsam']}}
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    pg, errs = ctx_state(b, st)
    r['news'] = pg.locator('.news').first.inner_text().replace('\n', ' | ')[:300] if pg.locator('.news').count() else 'keine'
    shot(pg, 'strait_news')
    pg.locator('[data-newsgo="strait"]').first.click(); pg.wait_for_timeout(600)
    r['liste'] = pg.evaluate("[...document.querySelectorAll('.list .row b, .list .srow b, .list b')].map(e => e.textContent.trim()).filter(Boolean).slice(0, 14)")
    shot(pg, 'strait_liste')
    r['next'] = pg.evaluate("(() => { const n = GTApp.nextNode(); return n.kind + ':' + n.id; })()")
    for sid in ['i-just-want-to-dance-with-you', 'troubadour~einstieg', 'heartland~leicht']:
        pg.evaluate(f"GTApp.openPlayer(GTApp.findSong('{sid}'))"); pg.wait_for_timeout(700)
        r['player_' + sid] = pg.evaluate("(() => { const o = document.querySelector('.player-ov'); return o ? o.innerText.split('\\n').slice(0, 3).join(' | ') : 'kein Player'; })()")
        if sid == 'i-just-want-to-dance-with-you': shot(pg, 'strait_player')
        pg.evaluate("[...document.querySelectorAll('.ov.in [data-close]')].reverse().forEach(b => b.click())"); pg.wait_for_timeout(400)
    pg.evaluate("GTApp.openSongWeg('troubadour~einstieg')"); pg.wait_for_timeout(600)
    r['songweg'] = pg.evaluate("(() => { const o = [...document.querySelectorAll('.ov.in')].pop(); return o ? o.innerText.replace(/\\n+/g, ' | ').slice(0, 260) : 'nichts'; })()")
    shot(pg, 'strait_songweg')
    pg.evaluate("[...document.querySelectorAll('.ov.in [data-close]')].reverse().forEach(b => b.click())"); pg.wait_for_timeout(400)
    pg.evaluate("GTApp.go('kurs')"); pg.wait_for_timeout(500)
    r['kurs'] = pg.evaluate("[...document.querySelectorAll('.lvl:first-of-type .pn')].map(n => n.className.replace('pn ', '') + ':' + n.querySelector('b').textContent).slice(7, 12)")
    pg.evaluate("document.querySelector('.pn.cur') && document.querySelector('.pn.cur').scrollIntoView({block: 'center'})"); pg.wait_for_timeout(300)
    shot(pg, 'strait_kurs')
    r['errors'] = errs[:6]
    b.close()
    results['strait'] = r

def coe(p):
    # v0.16: David Allan Coe als eigene Gruppe, Eddie Rabbitt und Southern Nights unter Klassiker, zwei neue Stationen
    r = {}
    st = {'onboarded': True, 'news': '0.15', 'settings': {'latencyMeasured': True}, 'lessons': {'l0-halten': {'stars': 2}, 'l0-takt': {'stars': 2}}}
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    pg, errs = ctx_state(b, st)
    r['news'] = pg.locator('.news').first.inner_text().replace('\n', ' | ')[:240] if pg.locator('.news').count() else 'keine'
    pg.locator('[data-newsgo="coe"]').first.click(); pg.wait_for_timeout(600)
    r['gruppe'] = pg.evaluate("(document.querySelector('.chiprow .on') || {}).textContent")
    r['liste'] = pg.evaluate("[...document.querySelectorAll('.list h3, .list .rt b, .list b')].map(e => e.textContent.trim()).filter(t => t.length > 3).slice(0, 7)")
    shot(pg, 'coe_liste')
    for sid in ['willie-waylon-and-me', 'cocaine-carolina~leicht', 'drivin-my-life-away', 'southern-nights~leicht', 'i-love-a-rainy-night']:
        pg.evaluate(f"GTApp.openPlayer(GTApp.findSong('{sid}'))"); pg.wait_for_timeout(600)
        r['player_' + sid] = pg.evaluate("(() => { const o = document.querySelector('.player-ov'); return o ? o.innerText.split('\\n').slice(0, 3).join(' | ') : 'kein Player'; })()")
        if sid == 'willie-waylon-and-me': shot(pg, 'coe_player')
        pg.evaluate("[...document.querySelectorAll('.ov.in [data-close]')].reverse().forEach(b => b.click())"); pg.wait_for_timeout(300)
    r['stationen'] = pg.evaluate("GTApp.pathList().filter(n => n.kind === 'song').map(n => n.id).filter(id => /cocaine|drivin/.test(id))")
    r['alle_da'] = pg.evaluate("GTApp.pathList().filter(n => n.kind === 'song' && !GTApp.findSong(n.id)).map(n => n.id)")
    r['errors'] = errs[:6]
    b.close()
    results['coe'] = r

# Lautsprecher-Übersprechen: Was die App abspielt, landet leiser und leicht verzögert auch im Mikrofon
BLEED_PATCH = MIC_PATCH + """;
(() => { const N = AudioNode.prototype.connect; window.__bleed = 0;
  AudioNode.prototype.connect = function (d, ...r) { const x = N.call(this, d, ...r);
    if (d === this.context.destination && !this.__bl && this.context.createDelay) { this.__bl = 1; const c = this.context, dl = c.createDelay(0.1), g = c.createGain(); dl.delayTime.value = 0.012; g.gain.value = window.__bleed; window.__bleedG = g; N.call(this, dl); N.call(dl, g); const t = setInterval(() => { if (window.__micIn) { clearInterval(t); N.call(g, window.__micIn); } }, 30); }
    return x; }; })();"""


def render_part(events, total, path, amp=0.45, late=0.0):
    """Eigene Gitarre als WAV: events = [(Zeit in s, Bünde, Dauer in s)]. Unabhängig vom Klang der App."""
    import numpy as np
    sys.path.insert(0, os.path.join(ROOT, 'test'))
    from gen_audio import strum, write, SR
    out = np.zeros(int((total + 1.5) * SR))
    for (t, frets, dur) in events:
        x = strum(frets, dur=max(0.25, dur), amp=amp)
        k = int(0.03 * SR); x[-k:] *= np.linspace(1, 0, k)
        i = int((t + late) * SR); x = x[:max(0, len(out) - i)]
        out[i:i + len(x)] += x
    write(path, out)


def mine(p):
    # v0.17: Nur deine Griffe. Unbekannte Griffe spielt die App (auch hörbar im Mikro), gewertet werden nur die eigenen
    out = {}
    tmp = os.path.join(ROOT, 'test/e2e/tmp_mine.wav')
    for tag, bleed, plays in [('ohne_lautsprecher', 0, True), ('mit_lautsprecher', 0.35, True), ('nur_app', 0.35, False)]:
        b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
        ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=1, has_touch=True)
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
        pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
        pg.add_init_script("localStorage.setItem('guitarpal.v1', JSON.stringify({onboarded:true, news:'0.17', known:{Em:1,'G*':1,'D*':1}, settings:{latencyMeasured:true, latency:0.06}}))")
        pg.add_init_script(BLEED_PATCH)
        pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(600)
        r = {}
        r['anteil'] = pg.evaluate("(() => { const m = GTApp.mineBest(GTApp.findSong('a-bar-song')); return [m.song.lv, Math.round(m.share * 100), m.miss]; })()")
        pg.evaluate("window.__bleed = %s; const s0 = GTApp.mineBest(GTApp.findSong('a-bar-song')).song; window.__o = GTApp.openPlayer(Object.assign({}, s0, { form: [0, 1] }), { mine: 'a-bar-song', mode: 'play', capo: 0, tempo: 1 })" % bleed)
        pg.wait_for_timeout(500)
        D = "document.querySelector('.player-ov .pbox')._dbg"
        info = pg.evaluate("""(() => { const d = %s, bpm = Math.round(d.tl ? GTApp.mineBest(GTApp.findSong('a-bar-song')).song.bpm * d.P.tempo : 0), spb = 60 / bpm;
          return { spb, total: d.tl.total * spb, auto: d.tl.events.filter(e => e.auto).length, eigene: d.tl.events.filter(e => !e.auto).length,
            ev: d.hits.map(h => [h.at * spb, GTTheory.shapeFor(h.ev.c).f, (h.ev.start + h.ev.dur - h.at) * spb]) }; })()""" % D)
        r['griffe'] = {'app': info['auto'], 'eigene': info['eigene'], 'dauer_s': round(info['total'])}
        render_part(info['ev'] if plays else [], info['total'], tmp)
        pg.locator('.player-ov [data-go]').click(); pg.wait_for_timeout(500)
        if pg.locator('.player-ov [data-mic]').count(): pg.locator('.player-ov [data-mic]').click(); pg.wait_for_timeout(400)
        r['feed'] = pg.evaluate(FEED, [D, '/test/e2e/tmp_mine.wav', 0.0])
        for _ in range(int(info['total'] * 4) + 40):
            pg.wait_for_timeout(250)
            if pg.locator('.player-ov .psheet.result:not([hidden])').count(): break
        h = pg.evaluate(D + ".hits.map(h => h.res)")
        r['anschlaege'] = {k: h.count(k) for k in set(h)}
        r['griffe_ok'] = pg.evaluate(D + ".tl.events.filter(e => e.tgt && !e.auto).map(e => e.frames ? Math.round(100 * Math.min(1, e.ok / (e.frames * 0.5))) : -1).join(' ')")
        r['ergebnis'] = pg.locator('.player-ov .psheet').inner_text().replace('\n', ' | ')[:420]
        r['stand'] = pg.evaluate("[GTApp.st().mine, GTApp.st().songStats]")
        if tag == 'mit_lautsprecher': shot(pg, 'mine_ergebnis')
        r['errors'] = errs[:5]
        out[tag] = r
        ctx.close(); b.close()
    # Warte-Modus: die App spielt ihren Griff dazwischen, danach wartet sie wieder
    b = browser(p, os.path.join(ROOT, 'test/e2e/g_mini.wav'))
    pg, errs = page_for(b)
    pg.evaluate("Object.assign(GTApp.st().known, {'G*': 1, 'D*': 1}); const s1 = { id: 'x', title: 'Test', bpm: 90, beats: 4, pattern: 'w', sections: [{ name: 'A', lines: ['G* C* G* C* C* G*'] }] }; GTApp.openPlayer(s1, { mine: 'x', mode: 'wait', capo: 0 })")
    pg.wait_for_timeout(400)
    pg.locator('.player-ov [data-go]').click(); start_mic(pg)
    seen = []
    for _ in range(140):
        pg.wait_for_timeout(200)
        t = pg.evaluate("(() => { const q = s => (document.querySelector('.player-ov ' + s) || {}).textContent || ''; return q('.pnow .lbl') + ' ' + q('.pnow .cname') + ' → ' + q('.pnext .lbl') + ' ' + q('.pnext .cname') + ' [' + q('.score') + ']'; })()")
        if not seen or seen[-1] != t: seen.append(t)
        if pg.locator('.player-ov .psheet.result:not([hidden])').count(): break
    out['warten'] = {'ablauf': seen[:16], 'fertig': pg.locator('.player-ov .psheet.result:not([hidden])').count(), 'errors': errs[:5]}
    b.close()
    if os.path.exists(tmp): os.remove(tmp)
    results['mine'] = out

FEEDNOW = """async url => { const ctx = GTAudio.ctx, ab = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()); const s = ctx.createBufferSource(); s.buffer = ab; s.connect(window.__micIn); s.start(); window.__fed = s; return ab.duration; }"""


def patched(b, state, w=390, h=844, bleed=False):
    ctx = b.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.on('console', lambda m: errs.append(f'console.{m.type}: {m.text}') if m.type == 'error' else None)
    pg.add_init_script("if (!sessionStorage.getItem('gp_init')) { sessionStorage.setItem('gp_init', 1); localStorage.setItem('guitarpal.v1', " + json.dumps(json.dumps(state)) + "); }")
    pg.add_init_script(BLEED_PATCH if bleed else MIC_PATCH)
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(600)
    return pg, errs


def stimmen(p):
    # v0.17: Stimm-Check. A-Saite ist 30 Cent zu tief und wird in zwei Schritten nachgestimmt, bei G zupft man erst die B-Saite
    import numpy as np
    sys.path.insert(0, os.path.join(ROOT, 'test'))
    from gen_audio import pluck, write, SR
    out = {}
    plan = [(0, 0), (1, -30), (1, -14), (1, 2), (2, 3), (4, 0), (3, -4), (4, 1), (5, 5), (1, -3)]
    parts = []
    for (i, c) in plan:
        x = pluck([40, 45, 50, 55, 59, 64][i], 2.6, amp=0.5, detune=c); k = int(0.05 * SR); x[-k:] *= np.linspace(1, 0, k); parts += [x, np.zeros(int(0.25 * SR))]
    tmp = os.path.join(ROOT, 'test/e2e/tmp_stimm.wav'); write(tmp, np.concatenate(parts))
    for tag, w, h in [('h', 390, 844), ('q', 844, 390)]:
        b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
        pg, errs = patched(b, {'onboarded': True, 'news': '0.20'}, w, h)
        r = {}
        pg.evaluate("GTApp.openStimm()"); pg.wait_for_timeout(400); start_mic(pg)
        pg.evaluate(FEEDNOW, '/test/e2e/tmp_stimm.wav')
        seen = []
        for k in range(140):
            pg.wait_for_timeout(200)
            if pg.locator('.ov.in .step.done').count(): break
            t = pg.evaluate("(document.querySelector('.stimm .tn-note b') || {}).textContent + ': ' + (document.querySelector('.stimm .tn-cents') || {}).textContent")
            if not seen or seen[-1] != t: seen.append(t)
            if k == 20: shot(pg, f'stimm_{tag}')
        r['ablauf'] = seen if tag == 'h' else len(seen)
        r['ende'] = pg.locator('.ov.in .step.done').inner_text().replace('\n', ' | ') if pg.locator('.ov.in .step.done').count() else 'nicht fertig'
        r['stand'] = pg.evaluate("GTApp.st().tuned")
        shot(pg, f'stimm_{tag}_ende')
        # „Ton hören“ spielt aus dem Lautsprecher und darf nicht als gestimmt zählen
        pg.evaluate("document.querySelectorAll('.ov [data-close]').forEach(b => b.click())"); pg.wait_for_timeout(400)
        r['errors'] = errs[:5]; out[tag] = r
        b.close()
    b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
    pg, errs = patched(b, {'onboarded': True, 'news': '0.20'}, bleed=True)
    pg.evaluate("window.__bleed = 0.5; GTApp.openStimm()"); pg.wait_for_timeout(400); start_mic(pg)
    pg.locator('.stimm [data-ref]').click(); pg.wait_for_timeout(500); pegel = pg.evaluate("Math.round(GTAudio.det.peakLevel)"); pg.wait_for_timeout(3700)
    out['referenzton'] = {'saite': pg.locator('.stimm .tn-note b').inner_text(), 'pegel': pegel, 'gestimmt': pg.locator('.stimm .tstr.done').count(), 'errors': errs[:4]}
    b.close(); os.remove(tmp)
    results['stimmen'] = out


def training(p):
    # v0.17: ganzes Training von „Heute“ aus: Blöcke laufen nahtlos, Abbruch zählt nicht, am Ende zählt der Tag
    r = results['training'] = {}
    b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
    L = ['l0-halten', 'l0-takt', 'l0-finger', 'l0-em', 'l0-g', 'l0-d']
    pg, errs = patched(b, {'onboarded': True, 'news': '0.20', 'lessons': {k: {'stars': 3, 'plays': 1} for k in L}})
    top = lambda: pg.locator('.ov.in').last
    r['plan'] = pg.evaluate("GTApp.workoutPlan().next.map(b => b.id + ' ' + b.min)")
    r['karte'] = pg.locator('.card.workout').inner_text().replace('\n', ' | ')[:260]
    r['aufgaben_weg'] = pg.locator('.missions').count() == 0
    r['serie_vorher'] = pg.evaluate("GTApp.streak()")
    # Abbrechen: nichts wird abgehakt
    pg.locator('[data-workout]').click(); pg.wait_for_timeout(500); start_mic(pg)
    top().locator('.ovh [data-close]').click(); pg.wait_for_timeout(700)
    r['nach_abbruch'] = pg.locator('.wklist li.done').count()
    pg.locator('[data-workout]').click(); pg.wait_for_timeout(500)
    log = []
    for k in range(260):
        pg.wait_for_timeout(220)
        if pg.locator('.wkdone').count(): break
        t = top()
        if t.locator('[data-wnext]').count() and t.locator('[data-wnext]').last.is_visible():
            head = t.locator('h2, h3').first.inner_text(); nxt = t.locator('.wknext b').inner_text() if t.locator('.wknext').count() else 'Ende'
            log.append(f'{head} → {nxt}')
            if len(log) == 2: shot(pg, 'training_weiter')
            t.locator('[data-wnext]').last.click(); pg.wait_for_timeout(700); continue
        if t.locator('[data-skipall]').count(): t.locator('[data-skipall]').click(); continue
        if t.locator('.pbox').count():   # Schlusssong: ohne zu spielen bis zum Ergebnis vorspulen
            pg.evaluate("(() => { const d = document.querySelector('.player-ov .pbox')._dbg; d.showResult({ stars: 2, score: 0.7, chordAcc: 0.7, timing: 0.7, mode: 'play', combo: 5 }); })()"); pg.wait_for_timeout(400); continue
        if t.locator('.psheet:not([hidden]) [data-next]').count(): t.locator('.psheet:not([hidden]) [data-next]').click(); continue
        if t.locator('[data-next]').count() and t.locator('[data-next]').first.is_visible(): t.locator('[data-next]').first.click(); continue
        if t.locator('[data-skip]').count() and t.locator('[data-skip]').first.is_visible(): t.locator('[data-skip]').first.click(); continue
    r['verlauf'] = log
    if not pg.locator('.wkdone').count(): r['haengt_bei'] = top().inner_text().replace('\n', ' | ')[:400]; shot(pg, 'training_haengt')
    r['ende'] = pg.locator('.wkdone').inner_text().replace('\n', ' | ')[:300] if pg.locator('.wkdone').count() else 'nicht fertig'
    shot(pg, 'training_ende')
    r['tag_zaehlt'] = pg.evaluate("[GTApp.streak(), Object.keys(GTApp.st().trained).length, Math.round((GTApp.st().days[Object.keys(GTApp.st().trained)[0]] || 0))]")
    r['bloecke'] = pg.evaluate("GTApp.st().workout.log.map(x => x.id + ' ' + x.sec + 's')")
    pg.locator('.wkdone [data-close]').click(); pg.wait_for_timeout(600)
    r['karte_danach'] = pg.locator('.card.workout').inner_text().replace('\n', ' | ')[:300]
    r['ring'] = pg.locator('.goal').inner_text().replace('\n', ' | ')
    r['pfadkarte'] = pg.locator('.card.next h2').first.inner_text() if pg.locator('.card.next').count() else 'keine'
    shot(pg, 'training_heute_danach')
    pg.reload(); pg.wait_for_timeout(600)
    r['nach_neustart'] = pg.evaluate("[GTApp.workoutPlan().next.length, GTApp.streak()]")
    pg.evaluate("GTApp.go('ich')"); pg.wait_for_timeout(300)
    r['woche'] = pg.locator('.wgoal').inner_text(); r['abzeichen'] = pg.evaluate("[...document.querySelectorAll('.bd.on b')].map(b => b.textContent)")
    r['errors'] = errs[:6]
    b.close()
    results['training'] = r

def verstimmt(p):
    # v0.17: Eine verstimmte leere Saite wird aus dem Griff erkannt; die Leiste führt direkt zum Stimmen dieser Saite
    import numpy as np
    sys.path.insert(0, os.path.join(ROOT, 'test'))
    import gen_audio as G
    out = {}
    tmp = os.path.join(ROOT, 'test/e2e/tmp_verst.wav')
    def strums(cents, n=6):
        parts = []
        for _ in range(n):
            x = np.zeros(int(1.5 * G.SR))
            for j, (i, f) in enumerate([(i, f) for i, f in enumerate(G.SHAPES['Em']) if f >= 0]):
                st = int(j * 0.016 * G.SR); y = G.pluck(G.STRINGS[i] + f, 1.5 - st / G.SR, 0.45, cents.get(i, 0)); x[st:st + len(y)] += y
            parts.append(x)
        G.write(tmp, np.concatenate(parts))
    for tag, cents in [('g_saite_38_tief', {3: -38}), ('hohe_e_40_hoch', {5: 40}), ('gestimmt', {3: 6, 4: -7, 5: 9, 0: -5})]:
        strums(cents)
        b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
        pg, errs = patched(b, {'onboarded': True, 'news': '0.20'})
        pg.evaluate("GTApp.openChordTest('Em')"); pg.wait_for_timeout(400); start_mic(pg)
        pg.evaluate(FEEDNOW, '/test/e2e/tmp_verst.wav')
        r = {'leiste': 'keine'}
        for _ in range(48):
            pg.wait_for_timeout(200)
            if pg.locator('.tunebar').count():
                r['leiste'] = pg.locator('.tunebar span').inner_text(); shot(pg, 'verst_' + tag); break
        if pg.locator('.tunebar').count():
            pg.locator('[data-tunego]').click(); pg.wait_for_timeout(700)
            r['stimmt_saite'] = pg.evaluate("document.querySelector('.stimm .tn-note').textContent")
        r['errors'] = errs[:4]; out[tag] = r
        b.close()
    os.remove(tmp)
    results['verstimmt'] = out


def klang_song(p):
    # v0.17: Klang-Check beim Spielen mit Band (auch aus dem Lautsprecher): bei G ist die D-Saite stumm
    out = {}
    tmp = os.path.join(ROOT, 'test/e2e/tmp_ks.wav')
    D = "document.querySelector('.player-ov .pbox')._dbg"
    for tag, mute in [('d_saite_stumm', True), ('sauber', False)]:
        b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
        pg, errs = patched(b, {'onboarded': True, 'news': '0.20', 'known': {'G': 1, 'C': 1}, 'settings': {'latencyMeasured': True, 'latency': 0.06}}, bleed=True)
        pg.evaluate("window.__bleed = 0.35; GTApp.openPlayer({ id: 'ks', title: 'Klangtest', bpm: 92, beats: 4, pattern: 'h', groove: 'two', sections: [{ name: 'A', lines: ['G C G C', 'G C G C'] }] }, { mode: 'play', capo: 0, tempo: 1 })"); pg.wait_for_timeout(400)
        info = pg.evaluate("(() => { const d = %s, spb = 60 / 92; return { total: d.tl.total * spb, ev: d.hits.map(h => [h.at * spb, h.ev.c, spb * 2]) }; })()" % D)
        G = [3, 2, -1 if mute else 0, 0, 0, 3]; C = [-1, 3, 2, 0, 1, 0]
        render_part([(t, G if c == 'G' else C, d) for (t, c, d) in info['ev']], info['total'], tmp)
        pg.locator('.player-ov [data-go]').click(); pg.wait_for_timeout(300); pg.locator('.player-ov [data-mic]').click(); pg.wait_for_timeout(400)
        pg.evaluate(FEED, [D, '/test/e2e/tmp_ks.wav', 0.0])
        for _ in range(160):
            pg.wait_for_timeout(250)
            if pg.locator('.player-ov .psheet.result:not([hidden])').count(): break
        pg.wait_for_timeout(900)
        r = {'klang': pg.locator('.kline').inner_text().replace('\n', ' | ') if pg.locator('.kline').count() else 'keine Zeile', 'treffer': pg.evaluate(D + ".hits.map(h => h.res).join(' ')"), 'leiste': pg.locator('.tunebar').count(), 'errors': errs[:4]}
        shot(pg, 'klangsong_' + tag); out[tag] = r
        b.close()
    os.remove(tmp)
    results['klang_song'] = out

DBGP = "document.querySelector('.lesson .exbox > div')._dbg"


def groove_wav(info, tmp):
    """Boom-Chick zu den Schlägen des Players: Basstöne gezupft, dazu Schläge über die dünnen Saiten"""
    import numpy as np
    sys.path.insert(0, os.path.join(ROOT, 'test'))
    import gen_audio as G
    out = np.zeros(int((info['total'] + 1.5) * G.SR))
    for (t, k, bs, fr, c, fat) in info['ev']:
        low = [i for i in range(3) if fr[i] >= 0]; low = low if len(low) > 1 else [1, 2]
        x = G.strum(fr, dur=info['spb'] * 1.9, amp=0.42, only=low if k == 'b' else [3, 4, 5]) if fat or k == 's' else G.pluck(G.STRINGS[bs] + max(0, fr[bs]), info['spb'] * 1.9, 0.5)
        n = int(0.03 * G.SR); x[-n:] *= np.linspace(1, 0, n); i = int(t * G.SR); x = x[:max(0, len(out) - i)]; out[i:i + len(x)] += x
    G.write(tmp, out)


def play_groove(pg, tmp, pic=None):
    """Den offenen Player mit der erzeugten Gitarre spielen, bis das Ergebnis da ist"""
    pg.wait_for_function(DBGP + " && " + DBGP + ".tl")
    info = pg.evaluate("(() => { const d = %s, spb = 60 / Math.round(d.song.bpm * d.P.tempo); return { spb, pat: d.P.pattern, tempo: d.P.tempo, song: d.song.id, total: d.tl.total * spb, ev: d.hits.map(h => [h.at * spb, h.k, h.bs, GTTheory.shapeFor(h.ev.c).f, h.ev.c, !!h.fat]) }; })()" % DBGP)
    groove_wav(info, tmp)
    pg.locator('.lesson [data-go]').click(); pg.wait_for_timeout(200)
    pg.evaluate(FEED, [DBGP, '/test/e2e/' + os.path.basename(tmp), 0.0])
    for k in range(int(info['total'] * 4) + 60):
        pg.wait_for_timeout(250)
        if k == 40 and pic: shot(pg, pic)
        if pg.locator('.lesson .psheet.result:not([hidden])').count(): break
    h = pg.evaluate(DBGP + ".hits.map(h => h.k + ':' + h.res)")
    r = {'anschlag': [info['song'], info['pat'], info['tempo'], round(info['total'])], 'basssaiten': sorted({f"{e[4]}: {'EADGBe'[e[2]]}" for e in info['ev'] if e[1] == 'b'}), 'treffer': {k: h.count(k) for k in sorted(set(h))}}
    pg.locator('.lesson .psheet [data-next]').click(); pg.wait_for_timeout(700)
    return r


def country(p):
    # v0.20: Bonus Country-Anschlag im Song: erst dick und dünn, dann eine Basssaite. Band aus dem Lautsprecher. Dazu Anschlag je Song und im Video
    r = results['country'] = {}
    sid = 'diggin-up-bones~leicht'
    tmp = os.path.join(ROOT, 'test/e2e/tmp_country.wav')
    J = lambda **k: {'s': {}, 'b': {}, 'n': 50, 'j': {'v': 1, 'at': 'dd', 'lv': {a: {'n': 1, 'ok': 1, 'bpm': b + 4, 'best': b} for a, b in k.items()}}}
    base = {'onboarded': True, 'news': '0.20', 'known': {'E': 1, 'A': 1, 'B7': 1, 'Em': 1, 'G': 1, 'C': 1, 'D': 1}, 'settings': {'latencyMeasured': True, 'latency': 0.06}, 'stages': {sid + ':' + k: {'stars': 3, 'plays': 1} for k in ['anhoeren', 'griffe', 'wechsel', 'teile', 'langsam']}}
    bon = lambda pg: pg.locator('.stg.bonus').inner_text().replace('\n', ' | ')
    b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
    pg, errs = patched(b, base)
    pg.evaluate(f"GTApp.openSongWeg('{sid}')"); pg.wait_for_timeout(500)
    r['gesperrt'] = bon(pg); r['fortschritt'] = pg.locator('.swhero .swprog b').inner_text()
    r['anschlag_ohne'] = pg.evaluate("['wabash-cannonball', 'old-habits'].map(x => GTApp.playPat(GTApp.findSong(x)))")
    pg.evaluate("document.querySelector('.stg.bonus [data-tool]').click()"); pg.wait_for_timeout(500); r['ueben_fuehrt_zum_anschlag'] = pg.locator('.jamv .ovh h2').inner_text(); pg.context.close()
    for tag, cs in [('stufe1', J(dd=64)), ('stufe2', J(dd=72)), ('stufe3', J(dd=72, dw=66, es=60))]:
        n = int(tag[-1]); stg = dict(base['stages'], **{f'{sid}:country{k}': {'stars': 2, 'plays': 1} for k in range(1, n)})
        pg, errs = patched(b, dict(base, cs=cs, stages=stg), bleed=True)
        pg.evaluate(f"window.__bleed = 0.35; GTApp.openSongWeg('{sid}')"); pg.wait_for_timeout(500)
        pg.evaluate("document.querySelector('.stg.bonus').scrollIntoView({block: 'center'})"); pg.wait_for_timeout(200)
        x = {'vorher': bon(pg)}
        if n == 1: shot(pg, 'country_songweg')
        pg.locator('[data-stage="country"]').click(); pg.wait_for_timeout(600); start_mic(pg)
        x.update(play_groove(pg, tmp, 'country_spielen' if n != 2 else None))
        x['abschluss'] = pg.locator('.lesson .step.done').inner_text().replace('\n', ' | ')[:200]
        if n == 3: shot(pg, 'country_fertig'); x['anschlag_mit'] = pg.evaluate("GTApp.playPat(GTApp.findSong('wabash-cannonball'))")
        pg.locator('.lesson .step.done [data-close]').last.click(); pg.wait_for_timeout(500)
        x['danach'] = [bon(pg), pg.locator('.swhero .swprog b').inner_text()]; x['errors'] = errs[:5]
        r[tag] = x; pg.context.close()
    b.close(); os.remove(tmp)
    # Lektion Boom-Chick: drei Runden, überspringen geht immer; Song direkt aus dem Trainer; Anschlag über dem Video
    b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav')); own = {'at': 1, 'm': 3, 'bpm': 106, 'capo': 0, 't': [1.3 + i * 1.698 for i in range(16)], 'b': ['D'] * 2 + ['D7'] * 2 + ['G'] * 4 + ['A7'] * 4 + ['D'] * 4, 'end': 28.5, 'fit': 1, 'cover': 0.9}
    pg, errs = patched(b, dict(base, cs=J(dd=70, dw=62), yt={'old-habits': {'v': 'AbCdEfGhIjK', 'off': 0, 'own': own}}, known=dict(base['known'], A7=1, D7=1)))
    pg.evaluate(YT_FAKE); pg.evaluate("GTApp.openLesson('l2-boom')"); pg.wait_for_timeout(700); start_mic(pg)
    x = {'titel': pg.locator('.jam h2').inner_text(), 'griffe': pg.locator('.jch b').inner_text(), 'ohne_stufen': pg.locator('.jlv').count() == 0}
    for _ in range(3): pg.locator('.lesson [data-skip]').click(); pg.wait_for_timeout(500)
    x['ende'] = pg.locator('.lesson .step.done').inner_text().replace('\n', ' | ')[:120]; r['lektion'] = x; pg.locator('.lesson [data-close]').first.click(); pg.wait_for_timeout(500)
    pg.evaluate("GTApp.openGroove()"); pg.wait_for_timeout(500); r['songs'] = [t.replace('\n', ' | ') for t in pg.locator('[data-jsong]').all_inner_texts()]
    pg.locator('[data-jsong]').first.click(); pg.wait_for_timeout(600); r['aus_dem_trainer'] = [pg.locator('.player-ov .ptitle b').inner_text(), pg.locator('.player-ov .pmeta').inner_text(), pg.evaluate("document.querySelector('.player-ov .pbox')._dbg.P.pattern")]
    pg.locator('.player-ov [data-close]').first.click(); pg.wait_for_timeout(400); pg.locator('.jamv [data-close]').first.click(); pg.wait_for_timeout(400)
    pg.evaluate("GTApp.openSongWeg('old-habits')"); pg.wait_for_timeout(500); pg.evaluate("document.querySelector('[data-ytplay]').click()"); pg.wait_for_timeout(700)
    pg.locator('.player [data-set]').click(); pg.wait_for_timeout(250); pg.locator('[data-ypat="dd"]').click(); pg.wait_for_timeout(150); pg.locator('[data-shut]').click(); pg.evaluate("window.__ytLast.playVideo(); window.__ytLast.seekTo(9)"); pg.wait_for_timeout(600); shot(pg, 'country_video')
    r['video'] = pg.evaluate("(() => { const d = document.querySelector('.player-ov .pbox')._dbg; return [d.P.pattern, d.P.hand, GTApp.st().yt['old-habits'].pat]; })()"); r['errors'] = errs[:5]; b.close()


VIRT = """async (o) => { const ctx = GTAudio.unlock(), buf = {}; await GTAudio.startMic();
  for (const m of o.midis) buf[m] = await ctx.decodeAudioData(await (await fetch('/test/e2e/tmp_n' + m + '.wav')).arrayBuffer());
  let seed = o.seed || 1; const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }, gauss = () => { let u = 0; for (let i = 0; i < 6; i++) u += rnd(); return (u - 3) / Math.SQRT2; };
  const ring = {}, S = GTTheory.STRING_MIDI, V = window.__vp = Object.assign({ late: 0, jit: 0.02, miss: 0, full: 0, wrong: 0 }, o), nodes = [];
  const pluck = (s, m, t, v) => { t = Math.max(t, ctx.currentTime + 0.005); if (ring[s]) { ring[s].g.setValueAtTime(ring[s].v, t); ring[s].g.linearRampToValueAtTime(0, t + 0.012); }
    const q = ctx.createBufferSource(), g = ctx.createGain(); q.buffer = buf[m]; g.gain.value = v; q.connect(g); g.connect(window.__micIn); q.start(t); ring[s] = { g: g.gain, v }; nodes.push([q, t]); };
  const play = (d, h, t) => { const sh = GTTheory.shapeFor(h.c), T = i => S[i] + Math.max(0, sh.f[i]), own = [0,1,2,3,4,5].filter(i => sh.f[i] >= 0), r = rnd();
    let set = h.k === 'b' && !h.fat ? (r < V.full ? own : [r < V.full + V.wrong ? h.str + 1 : h.str]) : d.strs(h); if (h.dir === 'up') set = set.slice().reverse();
    set.forEach((i, k) => pluck(i, T(i), t + k * 0.01, (h.k === 'b' ? (h.fat ? 0.65 : 0.9) : h.dir === 'up' ? 0.4 : 0.6) * (0.85 + 0.3 * rnd()))); };
  let cur = null;
  setInterval(() => { const el = document.querySelector('.jam'), d = el && el._dbg; if (!d || V.off) return;
    if (d.state === 'run' && d.tr && d.tr !== cur) { const now = ctx.currentTime; for (const [q, t] of nodes) if (t > now) try { q.stop(); } catch (e) {} cur = d.tr; for (const h of d.hits) { if (h.app || h.at < cur.from || rnd() < V.miss) continue; play(d, h, cur.timeOf(h.at) + V.late + V.jit * gauss() + GTAudio.latency); } }
  }, 25); }"""


def notes_wav(midis):
    import numpy as np
    sys.path.insert(0, os.path.join(ROOT, 'test'))
    import gen_audio as G
    out = []
    for m in midis:
        f = os.path.join(ROOT, f'test/e2e/tmp_n{m}.wav'); G.write(f, np.asarray(G.pluck(m, 2.4, 0.5))); out.append(f)
    return out


def anschlag(p):
    # v0.20: Country-Anschlag als Runde mit Band. GuitarPal spielt vor, ein virtueller Spieler macht nach; Band und App-Gitarre kommen aus dem Lautsprecher
    r = results['anschlag'] = {}
    midis = [40, 43, 45, 47, 48, 50, 52, 54, 55, 57, 59, 60, 62, 64, 66, 67]
    files = notes_wav(midis)
    st0 = {'onboarded': True, 'news': '0.20', 'xp': 100, 'known': {'Em': 1, 'G': 1, 'C': 1}, 'lessons': {'l0-em': {'stars': 3}}, 'chg': {'C|G': {'n': 5, 'avg': 1.8, 'best': 1.2}}}
    D = "document.querySelector('.jam')._dbg"
    G = D + ".res.hits.filter(h => !h.app).reduce((a, h) => { const k = h.k + (h.dir === 'up' ? '^' : '') + ':' + h.res; a[k] = (a[k] || 0) + 1; return a; }, {})"
    def runde(pg, name=None, lim=150):
        pg.locator('[data-jgo]').click(); seen = []
        for k in range(int(lim * 5)):
            pg.wait_for_timeout(200); t = pg.locator('.jsay').inner_text().replace('\n', ' ')
            if t and (not seen or seen[-1] != t) and not any(w in t for w in ['Genau', 'Etwas', 'Folge']): seen.append(t)
            if name and k == 150: shot(pg, name)
            if pg.locator('.jr, .step.done').count(): break
        return {'ansagen': seen[:14], 'treffer': pg.evaluate(D + '.res ? ' + G + ' : null') if pg.locator('.jam').count() else None, 'ergebnis': (pg.locator('.jr .sheet-card, .step.done').first.inner_text() if pg.locator('.jr, .step.done').count() else 'NICHT FERTIG').replace('\n', ' | ')[:260]}
    b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
    # Erste Runde mit gutem Spieler, dann jede weitere Stufe einmal
    pg, errs = patched(b, st0, bleed=True)
    pg.evaluate("GTApp.go('kurs')"); pg.wait_for_timeout(200); r['karte'] = pg.locator('.cscard').inner_text().replace('\n', ' | ')
    pg.locator('.cscard').click(); pg.wait_for_timeout(500)
    if pg.locator('.jamh [data-mic]').count(): pg.locator('.jamh [data-mic]').click(); pg.wait_for_timeout(900)
    shot(pg, 'cs_start'); r['stufen'] = pg.locator('.jlv button').all_inner_texts()
    pg.evaluate(VIRT, {'midis': midis}); pg.evaluate("window.__bleed = 0.3; if (window.__bleedG) window.__bleedG.gain.value = 0.3")
    r['dd'] = runde(pg, 'cs_runde'); shot(pg, 'cs_ergebnis'); r['stand'] = pg.evaluate("GTApp.st().cs"); r['danach'] = pg.locator('.jr .btn.primary').inner_text()
    pg.locator('.jr .btn.primary').click(); pg.wait_for_timeout(3000); r['zweite_runde'] = pg.evaluate(f"[{D}.bpm, {D}.plan.map(x => x.who + x.bars).join(' ')]")
    # Tempo mitten im Spiel: der Takt beginnt neu, nichts bleibt hängen
    pg.evaluate("document.querySelector('[data-jt=\"4\"]').click()"); pg.wait_for_timeout(2500); r['tempo_im_spiel'] = pg.evaluate(f"[{D}.bpm, {D}.state, Math.round({D}.tr.beatAt(GTAudio.ctx.currentTime))]")
    pg.locator('[data-jgo]').click(); pg.wait_for_timeout(400)
    if pg.locator('.jr').count(): pg.locator('.jr .lnk').click(); pg.wait_for_timeout(200)
    for lv in ['dw', 'es', 'ra', 'wb']:
        pg.evaluate(f"document.querySelector('[data-jlv={lv}]').click()"); pg.wait_for_timeout(300); r[lv] = runde(pg, 'cs_' + lv); pg.locator('.jr .lnk').click(); pg.wait_for_timeout(300)
    r['stand_ende'] = pg.evaluate("Object.entries(GTApp.st().cs.j.lv).map(([k, v]) => k + ' ' + v.ok + ' ' + v.best + ' → ' + v.bpm)"); r['songs'] = pg.locator('[data-jsong]').all_inner_texts(); r['errors'] = errs[:5]
    pg.context.close()
    # Niemand spielt: Die Band aus dem Lautsprecher darf nicht als Spieler zählen, und nichts wird heruntergestuft
    pg, errs = patched(b, st0, bleed=True); pg.evaluate("GTApp.openGroove()"); pg.wait_for_timeout(500)
    if pg.locator('.jamh [data-mic]').count(): pg.locator('.jamh [data-mic]').click(); pg.wait_for_timeout(900)
    pg.evaluate("window.__bleed = 0.3; if (window.__bleedG) window.__bleedG.gain.value = 0.3"); r['stille'] = runde(pg); r['stille_stand'] = pg.evaluate("GTApp.st().cs.j.lv.dd"); pg.context.close()
    # Schwacher Spieler: Vorschlag statt Strafe, beim dritten Mal geschafft
    pg, errs = patched(b, dict(st0, cs={'s': {}, 'b': {}, 'n': 10, 'j': {'v': 1, 'at': 'dd', 'lv': {'dd': {'n': 2, 'ok': 0, 'bpm': 56, 'best': 0}}}}), bleed=True)
    pg.evaluate(VIRT, {'midis': midis, 'jit': 0.13, 'miss': 0.3, 'late': 0.05, 'seed': 5}); pg.evaluate("GTApp.openGroove()"); pg.wait_for_timeout(700)
    r['schwach'] = runde(pg); r['schwach_stand'] = pg.evaluate("GTApp.st().cs.j.lv.dd"); r['errors2'] = errs[:5]; b.close()
    for f in files: os.remove(f)


def richtig(p):
    # v0.17: „Das war richtig“ zählt den Anschlag, speichert den Klang und gibt ihn als ZIP heraus
    import zipfile, wave, io
    r = {}
    b = browser(p, os.path.join(ROOT, 'test/e2e/g.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openChordTest('D')"); pg.wait_for_timeout(400); start_mic(pg)
    n = 0
    for _ in range(90):
        pg.wait_for_timeout(200)
        el = pg.locator('.ov.in [data-right]')
        if el.count() and el.is_visible():
            if n == 0: shot(pg, 'richtig_knopf'); pg.wait_for_timeout(500)
            el.click(); n += 1; pg.wait_for_timeout(300)
            r.setdefault('meldungen', []).append(pg.locator('.test .msg').inner_text())
            if n >= 3: break
    r['getippt'] = n
    pg.wait_for_timeout(500)
    r['hinweis'] = pg.evaluate("[...document.querySelectorAll('.toast')].map(t => t.textContent).join(' / ')")
    pg.evaluate("[...document.querySelectorAll('.ov [data-close]')].forEach(x => x.click())"); pg.wait_for_timeout(400)
    pg.evaluate("GTApp.go('ich')"); pg.wait_for_timeout(400)
    r['ich'] = pg.locator('.clipb').inner_text().replace('\n', ' | ') if pg.locator('.clipb').count() else 'fehlt'
    pg.locator('[data-clipsout]').click(); pg.wait_for_timeout(500)
    with pg.expect_download() as d: pg.locator('.ov.in [data-ok]').click()
    f = d.value.path(); z = zipfile.ZipFile(f); w = wave.open(io.BytesIO(z.read(z.namelist()[1])))
    import array
    x = array.array('h', w.readframes(w.getnframes())); sr = w.getframerate()
    e = lambda a, c: round((sum(v * v for v in x[int(a * sr):int(c * sr)]) / max(1, int((c - a) * sr))) ** 0.5)
    r['zip'] = {'name': d.value.suggested_filename, 'dateien': z.namelist(), 'sekunden': round(w.getnframes() / sr, 2), 'pegel_vor_nach': [e(0, 0.15), e(0.25, 0.6)], 'liste': json.loads(z.read('liste.json'))[0]}
    r['stand'] = pg.evaluate("GTApp.st().right")
    # Lektion, Griffwechsel und Warte-Modus: Knopf bringt die Übung weiter
    pg.wait_for_timeout(600)
    for name, op, cnt in [('lektion', "GTApp.openLesson('l1-d')", ".ndots i.done"), ('wechsel', "GTApp.openDrill('D', 'A')", '.cnt'), ('song', "GTApp.openPlayer({ id: 'q', title: 'Q', bpm: 90, beats: 4, sections: [{ name: 'A', lines: ['D A D A'] }] }, { mode: 'wait', capo: 0 })", '.score')]:
        pg.evaluate(op); pg.wait_for_timeout(500)
        if name == 'lektion': pg.locator('.ov.in [data-next]').first.click(); pg.wait_for_timeout(400)
        if name == 'song': pg.locator('.ov.in [data-go]').click()
        start_mic(pg); k = 0
        for _ in range(70):
            pg.wait_for_timeout(200)
            el = pg.locator('.ov.in').last.locator('[data-right]')
            if el.count() and el.first.is_visible():
                if name == 'song' and k == 0: shot(pg, 'richtig_song')
                el.first.click(); k += 1; pg.wait_for_timeout(250)
                if k >= 2: break
        r[name] = [k, pg.locator('.ov.in').last.locator(cnt).count() if name == 'lektion' else pg.locator('.ov.in').last.locator(cnt).first.inner_text()]
        pg.evaluate("[...document.querySelectorAll('.ov [data-close]')].forEach(x => x.click())"); pg.wait_for_timeout(500)
    pg.evaluate("GTApp.go('heute')"); pg.evaluate("GTApp.go('ich')"); pg.wait_for_timeout(300)
    pg.locator('[data-clipsdel]').click(); pg.wait_for_timeout(300); pg.locator('.ov.in [data-ok]').click(); pg.wait_for_timeout(500)
    r['geloescht'] = pg.locator('.clipb').count() == 0
    r['errors'] = errs[:6]
    b.close()
    results['richtig'] = r

# Video und Aufnahme starten im selben Moment, wie in echt
FEEDVID = """async url => { const ctx = GTAudio.ctx, ab = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer()); const s = ctx.createBufferSource(); s.buffer = ab; s.connect(window.__micIn); s.start(); window.__fed = s; window.__ytLast.playVideo(); return ab.duration; }"""


def original(pg, sid, tmp, wrong=False):
    """„Aufnahme“ eines Songs: in jeder Strophe zwei andere Akkordlängen, zwei Halbtöne höher, 3 % schneller. Oder ein ganz anderer Song."""
    import numpy as np
    sys.path.insert(0, os.path.join(ROOT, 'test'))
    import gen_audio as G
    ch = pg.evaluate(f"(() => {{ const s = GTApp.findSong('{sid}'), t = GTApp.timeline(s, 0); return {{ bpm: s.bpm, ev: t.events.map(e => [e.c, e.dur]) }}; }})()")
    per = len(ch['ev']) // 2; add = {1: 4, 4: 4}          # in jeder Strophe: 2. und 5. Akkord einen Takt länger
    spb = 60 / (ch['bpm'] * 1.03); t = 2.0; true = []
    seq = [(c, beats + add.get(i % per, 0)) for i, (c, beats) in enumerate(ch['ev'])] if not wrong else [(c, b2) for c, b2 in zip(['Em', 'A7', 'Bm', 'Em', 'F', 'Am', 'E', 'B7', 'Em', 'A', 'Bm', 'F'], [8, 4, 12, 6, 8, 6, 8, 10, 4, 8, 12, 8])]
    n = int((sum(b2 for _, b2 in seq) * spb + 5) * G.SR); wav = np.zeros(n)
    for (c, b2) in seq:
        true.append(round(t, 2))
        for q in range(int(b2)):
            fr = [f + 2 if f >= 0 else -1 for f in G.SHAPES[c]]; x = G.strum(fr, dur=spb * 1.4, amp=0.4); i = int(t * G.SR); x = x[:max(0, n - i)]; wav[i:i + len(x)] += x; t += spb
    G.write(tmp, wav + np.random.default_rng(3).normal(0, 0.004, n))
    return ch, seq, true, n / G.SR


def orig_page(b, sid, yt=None):
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True)
    pg = ctx.new_page(); errs = []
    pg.on('pageerror', lambda e: errs.append('pageerror: ' + str(e)))
    pg.add_init_script("if (!sessionStorage.getItem('gp_init')) { sessionStorage.setItem('gp_init', 1); localStorage.setItem('guitarpal.v1', JSON.stringify({onboarded:true, news:'0.20', yt: %s, stages: {'%s:griffe': {stars: 3, plays: 2}}, settings:{latencyMeasured:true, latency:0.02}})); }" % (json.dumps(yt or {}), sid))
    pg.add_init_script(MIC_PATCH); pg.add_init_script(YT_FAKE)
    # Rechnet wirklich der Hintergrund-Prozess? Seine Antworten mitzählen
    pg.add_init_script("(() => { const W = Worker; window.__bg = []; window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener('message', e => window.__bg.push(e.data ? 'ok' : 'leer')); this.addEventListener('error', e => window.__bg.push('Fehler ' + e.message)); } }; })()")
    pg.goto(f'http://localhost:{PORT}/index.html'); pg.wait_for_timeout(600)
    return pg, errs


def gehoert(own, seq, true, dur, cap):
    """Anteil der Zeit, in der der gehörte Akkord stimmt (Grundton und Dur/Moll, klingend). own: Ergebnis der App, cap: Kapo der Aufnahme"""
    N = {'C': 0, 'Db': 1, 'C#': 1, 'D': 2, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'G': 7, 'Ab': 8, 'G#': 8, 'A': 9, 'Bb': 10, 'B': 11}
    def snd(c, k):
        m = re.match(r'([A-G][b#]?)(m(?!aj))?', c)
        return None if c == 'N.C.' else ((N[m.group(1)] + k) % 12, bool(m.group(2)))
    ok = n = 0; ends = own['t'][1:] + [own['end']]
    for i, b in enumerate(own['b']):
        T = (ends[i] - own['t'][i]) / own['m']; a = 0
        for x in b.split(' '):
            c, _, z = x.partition(':'); z = int(z) if z else own['m']
            for q in range(int(own['t'][i] * 10 + a * T * 10), int(own['t'][i] * 10 + (a + z) * T * 10)):
                k = [j for j, w in enumerate(true) if w <= q / 10]
                if k and not any(abs(w - q / 10) < 0.35 for w in true) and q / 10 < dur - 3: n += 1; ok += snd(c, own['capo']) == snd(seq[k[-1]][0], cap)
            a += z
    return round(ok / max(1, n), 3)


def video(p):
    # v0.19: Link einfügen, Video einmal laufen lassen, fertig. GuitarPal hört die Akkorde aus dem Video heraus und lehnt keinen Link mehr ab
    out = results['video'] = {}; tmp = os.path.join(ROOT, 'test/e2e/tmp_orig.wav'); sid = 'wabash-cannonball'
    wait = lambda pg, t0, lim: pg.wait_for_timeout(max(0, int((lim - (time.time() - t0)) * 1000)))
    for tag, wrong in [('richtig', False), ('anderer_song', True), ('halb', False), ('abgebrochen', False), ('leise', False), ('neu', True)]:
        b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav')); pg, errs = orig_page(b, sid); r = {}
        ch, seq, true, dur = original(pg, sid, tmp, wrong); key = sid
        pg.evaluate(f"window.__ytDur = {dur}; window.__ytTitle = 'Test Band - Mein Lied (Official Video) [HD]'")
        if tag == 'neu':
            pg.evaluate("GTApp.go('songs')"); pg.wait_for_timeout(300); shot(pg, 'video_songseite')
        else:
            pg.evaluate(f"GTApp.openSongWeg('{sid}')"); pg.wait_for_timeout(500)
        if tag == 'richtig': shot(pg, 'video_link')
        pg.locator('.ov .ytlink input' if tag != 'neu' else '.ytlink input').first.fill('https://www.youtube.com/watch?v=AbCdEfGhIjK'); pg.wait_for_timeout(900)
        r['hinweis'] = pg.locator('.hmsg').inner_text(); r['mikro_an'] = pg.evaluate("GTAudio.on")
        if tag == 'leise': pg.evaluate("window.__micIn.gain.value = 0.0003")
        pg.evaluate(FEEDVID, '/test/e2e/tmp_orig.wav'); t0 = time.time()
        if tag == 'abgebrochen':
            wait(pg, t0, 9); pg.locator('.hearv [data-close]').first.click(); pg.wait_for_timeout(1500)
            r['gespeichert'] = pg.evaluate(f"!!GTApp.st().yt['{sid}'].own"); r['karte'] = pg.locator('.ytcard').inner_text().replace('\n', ' | ')
        elif tag == 'halb':
            wait(pg, t0, 34); pg.locator('.hearv [data-close]').first.click(); pg.wait_for_timeout(3500)
            r['toast'] = pg.evaluate("(document.getElementById('toast') || {}).textContent || ''"); own = pg.evaluate(f"GTApp.st().yt['{sid}'].own"); r['bis'] = own and own.get('part')
            r['richtig'] = own and gehoert(own, seq, true, 34, 2); r['karte'] = pg.locator('.ytcard').inner_text().replace('\n', ' | ')
        else:
            if tag == 'leise': wait(pg, t0, 8); r['hinweis_leise'] = pg.locator('.hmsg').inner_text()
            if tag == 'richtig': wait(pg, t0, 20); r['live'] = pg.locator('.hrow').inner_text().replace('\n', ' '); shot(pg, 'video_hoert')
            wait(pg, t0, dur if tag != 'leise' else 26)
            if tag == 'anderer_song': pg.locator('[data-hend]').click()
            else: pg.evaluate("window.__ytLast.o.events.onStateChange({ data: 0 })")
            t1 = time.time(); pg.locator('.hres').wait_for(timeout=45000); r['rechenzeit_s'] = round(time.time() - t1, 1); r['hintergrund'] = pg.evaluate("window.__bg.length > 3")
            r['ergebnis'] = pg.locator('.hres').inner_text().replace('\n', ' | ')[:330]; pg.wait_for_timeout(250); shot(pg, 'video_' + tag)
            if tag == 'leise':
                r['gespeichert'] = pg.evaluate(f"!!GTApp.st().yt['{sid}'].own"); pg.locator('[data-h="neu"]').click(); pg.wait_for_timeout(900); r['nochmal'] = pg.locator('.hmsg').inner_text()
                # Mikrofon bleibt stehen, während das Video läuft: Hinweis statt endlosem „Hört zu …“
                pg.evaluate("GTAudio.ctx.resume = () => Promise.resolve(); GTAudio.ctx.suspend(); window.__ytLast.playVideo()"); pg.wait_for_timeout(5600); r['mikro_steht'] = pg.locator('.hmsg').inner_text()
            elif tag == 'neu':
                r['titel'] = [pg.locator('.hres [data-f="title"]').input_value(), pg.locator('.hres [data-f="artist"]').input_value()]
                pg.locator('[data-hsave]').click(); pg.wait_for_timeout(900); shot(pg, 'video_neu_song')
                x = pg.evaluate("(() => { const s = GTApp.st().songs[0]; return [s.id, s.title, s.artist, s.source, s.beats, s.bpm, s.capo, s.key, s.sections.length, Object.keys(GTApp.st().yt).length]; })()"); r['song'] = x[1:]
                own = pg.evaluate(f"GTApp.st().yt['{x[0]}'].own"); r['richtig'] = gehoert(own, seq, true, dur, 2); r['etappen'] = pg.locator('.stg b').all_inner_texts()
                pg.locator('[data-ytplay]').click(); pg.wait_for_timeout(900); r['mitspielen'] = pg.locator('.pmeta').inner_text(); pg.locator('.player-ov [data-close]').first.click(); pg.wait_for_timeout(400)
                pg.locator('.ov [data-close]').last.click(); pg.wait_for_timeout(400); pg.reload(); pg.wait_for_timeout(700); r['nach_neustart'] = pg.evaluate("GTApp.st().songs.map(s => s.title)")
                pg.evaluate("GTApp.go('songs')"); pg.wait_for_timeout(300); pg.locator('button:has-text("Meine Songs")').first.click(); pg.wait_for_timeout(300); r['liste'] = pg.locator('body').inner_text().count('Mein Lied')
            else:
                own = pg.evaluate(f"GTApp.st().yt['{sid}'].own"); r['richtig'] = gehoert(own, seq, true, dur, 2 if not wrong else 2); r['takt'] = [own['m'], own['bpm'], own['capo'], own['fit'], len(own['b'])]
                r['blatt_unveraendert'] = pg.evaluate(f"GTApp.timeline(GTApp.findSong('{sid}'), 0).events.map(e => [e.c, e.dur])") == ch['ev']; r['etappen_bleiben'] = pg.evaluate(f"GTApp.st().stages['{sid}:griffe']")
                pg.locator('[data-h="play"]').click(); pg.wait_for_timeout(1300); r['mitspielen'] = [pg.locator('.pmeta').inner_text(), pg.evaluate("GTAudio.on")]
                pg.evaluate("window.__ytLast.playVideo()"); got = []
                for q in [1, 3, 6, 9]:
                    pg.evaluate(f"window.__ytLast.seekTo({true[q] + 1.2})"); pg.wait_for_timeout(350); got.append([pg.locator('.pnow .cname').inner_text().replace('mini', '').strip(), seq[q][0]])
                r['akkorde'] = got; shot(pg, 'video_mitspielen_' + tag)
                pg.locator('.player-ov [data-close]').first.click(); pg.wait_for_timeout(500); r['karte'] = pg.locator('.ytcard').inner_text().replace('\n', ' | ')
                if own['capo']:
                    pg.locator('[data-ytmore]').click(); pg.wait_for_timeout(350); pg.locator('[data-m="kapo"]').click(); pg.wait_for_timeout(400); r['ohne_kapo'] = pg.locator('.ytcard small').inner_text()
                pg.reload(); pg.wait_for_timeout(700); r['nach_neustart'] = pg.evaluate(f"GTApp.ytSyncOf(GTApp.findSong('{sid}')).map.length")
        r['errors'] = errs[:5]; out[tag] = r; b.close()
    os.remove(tmp)
    # Video darf nicht eingebettet werden: verständlich sagen und gleich zum nächsten Link. Danach: Akkord-Netz nicht ladbar
    b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav')); pg, errs = orig_page(b, sid); r = {}
    pg.evaluate(f"GTApp.openSongWeg('{sid}')"); pg.wait_for_timeout(500)
    pg.locator('.ov .ytlink input').fill('https://youtu.be/AbCdEfGhIjK'); pg.wait_for_timeout(900)
    pg.evaluate("window.__ytLast.o.events.onError({ data: 150 })"); pg.wait_for_timeout(300)
    r['text'] = pg.locator('.hres').inner_text().replace('\n', ' | '); shot(pg, 'video_gesperrt')
    pg.locator('[data-h="weg"]').click(); pg.wait_for_timeout(500); r['feld_wieder_da'] = pg.locator('.ov .ytlink input').count(); r['errors'] = errs[:5]; b.close(); out['gesperrt'] = r
    b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav')); pg, errs = orig_page(b, sid); r = {}
    pg.route('**/model/**', lambda q: q.abort()); pg.evaluate(f"GTApp.openSongWeg('{sid}')"); pg.wait_for_timeout(500)
    pg.locator('.ov .ytlink input').fill('https://youtu.be/AbCdEfGhIjK'); pg.wait_for_timeout(1200); r['text'] = pg.locator('.hmsg').inner_text()
    pg.unroute('**/model/**'); pg.locator('.hearv [data-close]').first.click(); pg.wait_for_timeout(500); pg.locator('[data-ytplay]').click(); pg.wait_for_timeout(900); r['danach'] = pg.locator('.hmsg').inner_text(); b.close(); out['ohne_netz'] = r
    results['video'] = out


def sichern(p):
    # v0.17: Datei sichern, auf dem zweiten Gerät zusammenführen, frühere Stände, beschädigter Speicher, Neustart mit Rückweg
    r = {}
    day = time.strftime('%Y-%m-%d')
    phone = {'onboarded': True, 'news': '0.20', 'xp': 340, 'days': {'2026-12-18': 640, day: 300}, 'lessons': {'l0-em': {'stars': 3, 'plays': 2, 'last': 5}, 'l0-g': {'stars': 1, 'plays': 1, 'last': 6}}, 'stages': {'lady-may~einstieg:auftritt': {'stars': 2, 'plays': 1, 'last': 9}}, 'known': {'Em': 100}, 'settings': {'sens': 1.2, 'latency': 0.11, 'goal': 15}}
    pad = {'onboarded': True, 'news': '0.20', 'xp': 50, 'days': {'2026-12-19': 200}, 'lessons': {'l0-em': {'stars': 2, 'plays': 5, 'last': 8}, 'l0-halten': {'stars': 3, 'plays': 1, 'last': 2}}, 'settings': {'sens': 0.8, 'latency': 0.2}}
    b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
    A_, ea = patched(b, phone); A_.evaluate("GTApp.st().xp += 60"); A_.evaluate("GTApp.go('ich')"); A_.wait_for_timeout(300)
    with A_.expect_download() as d: A_.locator('#view [data-bakout], [data-bakout]').first.click()
    f = d.value.path(); r['datei'] = d.value.suggested_filename; A_.wait_for_timeout(400)
    r['status'] = A_.evaluate("[...document.querySelectorAll('.note')].map(x => x.textContent).find(t => /Sicherung/.test(t))")
    B_, eb = patched(b, pad); B_.evaluate("GTApp.go('ich')"); B_.wait_for_timeout(300)
    def load(pg, path):
        with pg.expect_file_chooser() as fc: pg.locator('[data-bakin]').first.click()
        fc.value.set_files(path); pg.wait_for_timeout(500)
    load(B_, f)
    r['vergleich'] = B_.locator('.bakcmp').inner_text().replace('\n', ' | ').replace('\t', ' ')[:300]
    B_.locator('.bakcmp [data-ok]').click(); B_.wait_for_timeout(500)
    get = lambda pg: pg.evaluate("(() => { const s = GTApp.st(); return { xp: s.xp, tage: s.days, lektionen: Object.fromEntries(Object.entries(s.lessons).map(([k, v]) => [k, v.stars])), gemeistert: Object.keys(s.stages), latenz: s.settings.latency, streng: s.settings.sens }; })()")
    r['zusammen'] = get(B_)
    load(B_, f); B_.locator('.bakcmp [data-ok]').click(); B_.wait_for_timeout(500)
    r['nochmal_gleich'] = get(B_) == r['zusammen']
    # Neues, leeres Gerät: Stand übernehmen
    C_, ec = patched(b, {'onboarded': True, 'news': '0.20'}); C_.evaluate("GTApp.go('ich')"); C_.wait_for_timeout(300); load(C_, f)
    r['neues_geraet'] = [C_.locator('.bakcmp h3').inner_text(), C_.locator('.bakcmp [data-ok]').inner_text()]
    C_.locator('.bakcmp [data-ok]').click(); C_.wait_for_timeout(500); r['neu_stand'] = get(C_)['xp']
    # Kurs von vorn und zurück
    B_.evaluate("GTApp.go('ich')"); B_.wait_for_timeout(200)
    B_.locator('[data-restart]').click(); B_.wait_for_timeout(300); B_.locator('.restart [data-ok]').click(); B_.wait_for_timeout(1200)
    r['nach_neustart'] = [get(B_)['xp'], len(get(B_)['lektionen'])]
    B_.evaluate("[...document.querySelectorAll('.ov [data-close]')].forEach(x => x.click())"); B_.wait_for_timeout(400)
    B_.evaluate("GTApp.go('ich')"); B_.wait_for_timeout(300); B_.locator('[data-snaps]').click(); B_.wait_for_timeout(300)
    r['kopien'] = [x.split('\n')[0] for x in B_.locator('.snap').all_inner_texts()]
    B_.locator('.snap [data-back]').first.click(); B_.wait_for_timeout(300); B_.locator('.ov.in').last.locator('[data-ok]').click(); B_.wait_for_timeout(600)
    x = get(B_); r['zurueckgeholt'] = [x['xp'] == r['zusammen']['xp'], x['lektionen'] == r['zusammen']['lektionen'], x['tage'] == r['zusammen']['tage']]
    # Falsche Datei
    bad = os.path.join(ROOT, 'test/e2e/tmp_bad.json'); open(bad, 'w').write('{"foo": 1}')
    B_.evaluate("GTApp.go('ich')"); B_.wait_for_timeout(200); load(B_, bad); r['falsche_datei'] = [B_.locator('.bakcmp').count(), get(B_) == x]; os.remove(bad)
    # Beschädigter Speicher: jüngste Kopie gilt, das Beschädigte bleibt beiseitegelegt
    D_, ed = patched(b, phone); D_.wait_for_timeout(300)
    D_.evaluate("localStorage.setItem('guitarpal.v1', localStorage.getItem('guitarpal.v1').slice(0, 300))"); D_.evaluate("(() => { const s = localStorage.getItem('guitarpal.v1'); window.onpagehide = null; })()")
    D_.reload(); D_.wait_for_timeout(1300)
    r['beschaedigt'] = [get(D_)['xp'], len(get(D_)['lektionen']), D_.evaluate("Object.keys(localStorage).filter(k => k.includes('snap')).map(k => k.split('.')[3]).sort().join(',')"), D_.evaluate("(document.querySelector('#toast') || {}).textContent")]
    r['errors'] = (ea + eb + ec + ed)[:6]
    # Safari-Tab: Warnung mit richtiger Reihenfolge, auf „Heute“ als Karte
    ctx = b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, user_agent='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1')
    S_ = ctx.new_page(); S_.add_init_script("localStorage.setItem('guitarpal.v1', " + json.dumps(json.dumps(phone)) + ")"); S_.goto(f'http://localhost:{PORT}/index.html'); S_.wait_for_timeout(600)
    r['tab_warnung'] = S_.locator('.bakcard .warnbox li').all_inner_texts()
    b.close()
    results['sichern'] = r

SCEN = {'anschlag': anschlag, 'video': video, 'sichern': sichern, 'richtig': richtig, 'country': country, 'klang_song': klang_song, 'verstimmt': verstimmt, 'training': training, 'stimmen': stimmen, 'mine': mine, 'coe': coe, 'strait': strait, 'tempo': tempo, 'station': station, 'pfad': pfad, 'einmessen': einmessen, 'klang': klang, 'runden': runden, 'neustart': neustart, 'timing': timing, 'v10': v10, 'quer10': quer10, 'quer': quer, 'anfang': anfang, 'ux': ux, 'youtube': youtube, 'schleife': schleife, 'stufen': stufen, 'geraete': geraete, 'lernpfad': lernpfad, 'songweg_run': songweg_run, 'yousician': yousician, 'sheet': sheet, 'chair': chair, 'import_sheet': import_sheet, 'tour': tour, 'lesson_em': lesson_em, 'lesson_notes': lesson_notes, 'player_wait': player_wait, 'player_play': player_play, 'rhythm': rhythm, 'import': importer}
try:
    with sync_playwright() as p:
        for name in (sys.argv[1:] or SCEN.keys()):
            try:
                SCEN[name](p)
            except Exception as e:
                tb = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename.endswith('e2e.py')]
                results[name] = {'EXCEPTION': repr(e)[:400], 'zeilen': tb}
finally:
    srv.terminate()
print(json.dumps(results, indent=1, ensure_ascii=False))
