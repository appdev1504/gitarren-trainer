"""Ende-zu-Ende: echte Seite in Chrome, Mikrofon = WAV-Datei. python3 test/e2e.py [szenario]"""
import os, sys, time, subprocess, json
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = ROOT
SHOTS = os.path.join(ROOT, 'test', 'shots')
os.makedirs(SHOTS, exist_ok=True)
PORT = 8765

srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT), '-d', DIST], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.8)
results = {}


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
        pg.add_init_script("localStorage.setItem('gitarren-trainer.v1', JSON.stringify({onboarded:true}))")
    pg.goto(f'http://localhost:{PORT}/index.html')
    pg.wait_for_timeout(600)
    return pg, errs


def shot(pg, name):
    pg.screenshot(path=os.path.join(SHOTS, name + '.png'))


def start_mic(pg):
    btn = pg.locator('[data-mic]').first
    if btn.count() and btn.is_visible():
        btn.click()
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
        if m.count() and 'Sauber' in m.inner_text():
            ok = True
            break
    shot(pg, '06_griff_test_G')
    results['tour'] = {'micLevel': lvl, 'chordTestG': ok, 'errors': errs[:10]}
    b.close()


def lesson_em(p):
    b = browser(p, os.path.join(ROOT, 'test/e2e/em.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openLesson('l1-em')")
    pg.wait_for_timeout(400)
    shot(pg, '10_lesson_info')
    pg.locator('[data-next]').click()
    pg.wait_for_timeout(400)
    start_mic(pg)
    done = False
    t0 = time.time()
    for _ in range(120):
        pg.wait_for_timeout(250)
        if pg.locator('.step.done').count():
            done = True
            break
        if _ == 8:
            shot(pg, '11_lesson_chord')
    shot(pg, '12_lesson_done')
    st = pg.evaluate("GTApp.st().lessons")
    results['lesson_em'] = {'done': done, 'secs': round(time.time() - t0, 1), 'stored': st, 'errors': errs[:10]}
    b.close()


def lesson_notes(p):
    b = browser(p, os.path.join(ROOT, 'test/e2e/open.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openLesson('l1-saiten')")
    pg.wait_for_timeout(300)
    pg.locator('[data-next]').click()
    pg.wait_for_timeout(300)
    start_mic(pg)
    pg.wait_for_timeout(2500)
    shot(pg, '20_tuner_step')
    pg.locator('[data-done]').click()
    pg.wait_for_timeout(300)
    pg.locator('[data-next]').click()
    pg.wait_for_timeout(400)
    dots = 0
    t0 = time.time()
    for _ in range(80):
        pg.wait_for_timeout(250)
        dots = pg.locator('.notes .ndots i.done').count()
        title = pg.locator('.step h2').first.inner_text() if pg.locator('.step h2').count() else ''
        if 'rückwärts' in title:
            dots = 6
            break
        if _ == 6:
            shot(pg, '21_notes_step')
    results['lesson_notes'] = {'notesDone': dots, 'secs': round(time.time() - t0, 1), 'errors': errs[:10]}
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
    b = browser(p, os.path.join(ROOT, 'test/e2e/em_q66.wav'))
    pg, errs = page_for(b)
    pg.evaluate("GTApp.openLesson('l1-takt')")
    pg.wait_for_timeout(300)
    pg.locator('[data-next]').click()
    pg.wait_for_timeout(300)
    start_mic(pg)
    pg.locator('.ex [data-go]').click()
    pg.wait_for_timeout(300)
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
    pg.locator('[data-st="meine"]').click()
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


SCEN = {'tour': tour, 'lesson_em': lesson_em, 'lesson_notes': lesson_notes, 'player_wait': player_wait, 'player_play': player_play, 'rhythm': rhythm, 'import': importer}
try:
    with sync_playwright() as p:
        for name in (sys.argv[1:] or SCEN.keys()):
            try:
                SCEN[name](p)
            except Exception as e:
                results[name] = {'EXCEPTION': repr(e)[:400]}
finally:
    srv.terminate()
print(json.dumps(results, indent=1, ensure_ascii=False))
