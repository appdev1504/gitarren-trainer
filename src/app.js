/* GuitarPal · App */
(function () {
  'use strict';
  const T = GTTheory, R = GTRecog, DATA = GTData, AR = GTArrange, PR = GTParser, S = GTSynth, A = GTAudio, U = GTUI, YTM = GTYT, QR = GTQR, BK = GTBackup, HL = GTListen, GR = GTGroove;
  const { esc, $, $$, icon } = U;
  const VERSION = '0.19.0';
  // Eigener Quelltext, für Rechnungen im Hintergrund (earStart). Nur jetzt lesbar: render() ersetzt später den Seiteninhalt
  const SRC = (document.currentScript || {}).textContent || '';

  /* ================= Speicher ================= */
  const KEY = 'guitarpal.v1', OLD_KEY = 'gitarren-trainer.v1';
  const DEFAULTS = {
    settings: { sens: 1, latency: 0.06, latencyMeasured: false, goal: 10, headphones: false, band: 0.7, lefty: false, view: 'band', diag: 'neck', ui: 3, sfx: true },
    lessons: {}, songStats: {}, changes: {}, xp: 0, days: {}, songs: [], tempo: {}, onboarded: false,
    // Lernkurve (v0.4)
    stages: {},      // 'songId:etappe' -> { stars, plays, last }
    paths: {},       // songId -> { capo, lv } (lv = gewählte Stufe: leicht, mittel, orig)
    goal: null,      // Song-Weg, an dem du gerade dran bist
    known: {},       // sicher gespielte Griffe -> Zeitpunkt
    chg: {},         // 'A|B' -> { n, avg, best } Sekunden pro Wechsel
    rhythm: null,    // gleitendes Timing aus Songs im Takt (0..1)
    bestCombo: 0, missions: null, badges: {}, badgesInit: false,
    yt: {},          // songId -> { v: Video-ID, map: [[Videozeit, Zählzeit], …], off: Versatz in s, rate }
    workout: null,   // Tagestraining: { day, done: [Block-IDs], xp0, fin, snap }
    rev: {},         // Wiederholung mit Abstand: 'c:G' / 'w:C|G' -> { box 1–5, due, last (Tagesnummer), n }
    revInit: false,
    news: null,      // zuletzt gesehener Neuigkeiten-Hinweis (Versions-ID)
    // v0.17
    trained: {},     // Tag -> 1: Training ganz geschafft (zählt für die Serie)
    tuned: null,     // letzter Stimm-Check: { day, c: [Cent je Saite] }
    mine: {},        // „Nur deine Griffe“: songId -> { n, best (Anteil selbst gespielt), last }
    fix: {},         // Takte am Original angepasst: songId -> { at, sig, k: {Akkord: halbe Takte}, half, bpm }
    right: {},       // „Das war richtig“ getippt: Griff -> Anzahl (bis zum Hinweis aufs Einmessen)
    bak: null,       // letzte Sicherung als Datei: { at } bzw. Erinnerung verschoben bis { later }
    // v0.18 Country-Anschlag: s = Schritt -> { n, ok, stars, last }, b = Übung -> bestes sauberes Tempo, n = Schläge insgesamt
    cs: { s: {}, b: {}, n: 0 }
  };
  function merge(a, b) {
    const o = Array.isArray(a) ? a.slice() : Object.assign({}, a);
    for (const k in b) if (!(b[k] === null && a[k] && typeof a[k] === 'object')) o[k] = (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k])) ? merge(a[k], b[k]) : b[k];
    return o;
  }
  // Immer eine frische Kopie: Teilt st Objekte mit DEFAULTS, landet Fortschritt in DEFAULTS und käme nach einem Neustart zurück
  const blank = () => JSON.parse(JSON.stringify(DEFAULTS));
  // Laden: Vor dem ersten Start einer neuen Version wird der alte Stand kopiert, bevor irgendetwas daran geändert wird.
  // Ein beschädigter Stand wird nie überschrieben, sondern beiseitegelegt; dann gilt die jüngste Kopie.
  let st, loadNote = '', newVer = false;
  const LS = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const rawSt = (() => { try { return LS.getItem(KEY) || LS.getItem(OLD_KEY); } catch (e) { return null; } })();
  try {
    st = merge(blank(), rawSt ? JSON.parse(rawSt) : {});
    if (rawSt && st.ver !== VERSION) { BK.snap(LS, rawSt, 'update', st.ver || 'vor-0.17'); newVer = true; }
  } catch (e) {
    st = blank();
    BK.snap(LS, rawSt, 'beschaedigt', '0');
    const c = BK.snaps(LS).find(x => x.why !== 'beschaedigt');
    if (c) try { st = merge(blank(), JSON.parse(LS.getItem(c.key))); loadNote = `Dein Stand war beschädigt. Geladen ist die Kopie vom ${new Date(c.at).toLocaleDateString('de-DE')}.`; } catch (e2) { st = blank(); }
  }
  // Alte Stände auf den heutigen Aufbau bringen (beim Start und beim Laden einer Sicherung). Hier wird nie etwas gelöscht.
  function migrate(s) {
    // Kaputte Stellen (leere Einträge, falscher Typ) dürfen keine Seite lahmlegen. Echte Daten bleiben unberührt.
    for (const k of ['settings', 'lessons', 'songStats', 'changes', 'days', 'tempo', 'stages', 'paths', 'known', 'chg', 'badges', 'yt', 'rev', 'trained', 'mine', 'fix', 'right', 'cs']) {
      if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = JSON.parse(JSON.stringify(DEFAULTS[k] || {}));
      for (const i in s[k]) if (s[k][i] === null || s[k][i] === undefined) delete s[k][i];
    }
    s.settings = Object.assign({}, DEFAULTS.settings, s.settings);
    for (const k of ['s', 'b']) if (!s.cs[k] || typeof s.cs[k] !== 'object') s.cs[k] = {};
    if (!(s.cs.n > 0)) s.cs.n = 0;
    s.songs = (Array.isArray(s.songs) ? s.songs : []).filter(x => x && x.id && Array.isArray(x.sections));
    if (s.workout && (typeof s.workout !== 'object' || !s.workout.day)) s.workout = null;
    if ((s.settings.ui || 0) < 3) { s.settings.view = 'band'; s.settings.diag = 'neck'; s.settings.ui = 3; }
    // v0.9: Lektionen umgezogen (Level 0 „Erste Schritte“), Fortschritt mitnehmen
    for (const [a, b] of [['l1-saiten', 'l0-halten'], ['l1-em', 'l0-em'], ['l1-bass', 'l2-bass']]) {
      if (s.lessons[a] && !s.lessons[b]) s.lessons[b] = s.lessons[a];
      delete s.lessons[a];
    }
    // v0.17: Ein ganz geschafftes Training zählt als Übetag, auch das letzte aus der Zeit davor
    if (s.workout && s.workout.fin && s.workout.day) s.trained[s.workout.day] = 1;
    BK.initLed(s);
    s.ver = VERSION;
  }
  // Scheitert das Umstellen, startet die App trotzdem: Die genaue Kopie von eben liegt unter „Frühere Stände“
  try { migrate(st); } catch (e) { console.error(e); loadNote = 'Beim Update ist etwas schiefgegangen. Dein alter Stand liegt unter „Ich“ › Frühere Stände.'; }
  let saveT = null, saveBad = false;
  function save(now) {
    clearTimeout(saveT);
    const w = () => {
      saveT = null;
      try { LS.setItem(KEY, JSON.stringify(st)); saveBad = false; }
      catch (e) { if (!saveBad) { saveBad = true; setTimeout(() => U.toast('Speichern klappt gerade nicht. Sichere deinen Fortschritt unter „Ich“ als Datei.', 'bad'), 0); } }
    };
    if (now) w(); else saveT = setTimeout(w, 400);
  }
  if (newVer) save(true);
  // Noch nicht Geschriebenes sichern, wenn die App in den Hintergrund geht oder geschlossen wird
  const flush = () => { if (saveT) save(true); };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('pagehide', flush);
  U.style = st.settings.diag || 'neck';
  A.latency = st.settings.latency;
  A.setSens(st.settings.sens);
  applyCalib();
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* */ }

  /* ================= Fortschritt ================= */
  const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const todaySec = () => st.days[dayKey()] || 0;
  // Ein Tag zählt, wenn das Tagesziel erreicht oder das Training ganz geschafft ist
  const dayOk = k => !!(st.trained && st.trained[k]) || (st.days[k] || 0) >= st.settings.goal * 60;
  function streak() {
    let n = 0;
    const d = new Date();
    if (!dayOk(dayKey(d))) d.setDate(d.getDate() - 1);
    while (dayOk(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function bestStreak() {
    let best = 0, run = 0, prev = null;
    for (const k of [...new Set([...Object.keys(st.days), ...Object.keys(st.trained || {})])].sort()) {
      run = dayOk(k) ? (prev && dayNo(k) - dayNo(prev) === 1 ? run + 1 : 1) : 0;
      prev = k;
      best = Math.max(best, run);
    }
    return Math.max(best, streak());
  }
  const levelOf = xp => Math.floor((1 + Math.sqrt(1 + 8 * xp / 100)) / 2);
  const xpFor = lv => 50 * lv * (lv - 1);
  function award(kind, id, stars) {
    const box = kind === 'lesson' ? st.lessons : kind === 'stage' ? st.stages : st.songStats;
    const old = box[id] || { stars: 0, plays: 0 };
    const gain = Math.max(0, stars - old.stars) * 10 + 5;
    box[id] = { stars: Math.max(old.stars, stars), plays: old.plays + 1, last: Date.now() };
    const lvBefore = levelOf(st.xp);
    st.xp += gain;
    save(true);
    checkBadges();
    return { gain, levelUp: levelOf(st.xp) > lvBefore, best: box[id].stars };
  }
  const allLessons = () => DATA.LEVELS.flatMap(l => l.lessons.map(x => Object.assign({ level: l }, x)));

  /* ---------- Lernpfad: Lektionen und Song-Stationen in einer Reihe ----------
     Eine Song-Station gehört fest zum Pfad. Geschafft ist sie, wenn der Song langsam im Takt sitzt (Song-Weg-Etappe
     „Langsam im Takt“ bestanden), auf ihrer Stufe oder einer schwereren. */
  const stationKey = ms => ms.song + (ms.lv && ms.lv !== 'orig' ? '~' + ms.lv : '');
  function stationSong(ms) { const base = findSong(ms.song); return base ? lvSong(base, ms.lv || 'orig') : null; }
  // Sterne, ab denen „Langsam im Takt“ geschafft ist. Einstieg: Hier reicht ein Stern, damit der Weg für Anfänger nicht
  // an der ersten Takt-Etappe hängt.
  const slowPass = song => (song.lv === 'einstieg' ? 1 : 2);
  function slowOk(song) { const r = st.stages[song.id + ':langsam']; return !!(r && r.stars >= slowPass(song)); }
  function stationDone(ms) {
    const base = findSong(ms.song);
    if (!base) return true;
    const L = lvList(base);
    let i = L.findIndex(x => x.lv === (ms.lv || 'orig'));
    if (i < 0) i = L.length - 1;
    return L.slice(i).some(x => isMastered(x.song.id) || slowOk(x.song));
  }
  function pathList() {
    const out = [];
    for (const L of DATA.LEVELS) {
      if (L.soon) continue;
      for (const ls of L.lessons) {
        out.push({ kind: 'lesson', id: ls.id, lesson: ls, L });
        for (const ms of (L.milestones || [])) if (ms.after === ls.id) out.push({ kind: 'song', id: stationKey(ms), ms, L });
      }
    }
    return out;
  }
  const nodeDone = n => (n.kind === 'lesson' ? lessonDone(n.id) : n.festigen ? slowOk(nodeSong(n)) : stationDone(n.ms));
  const nodeSong = n => (n.kind !== 'song' ? null : n.festigen ? findSong(n.id) : stationSong(n.ms));
  // Nächster Schritt auf dem Pfad. Vor einer Lektion mit neuen Griffen kann ein Festigen-Song stehen.
  function nextNode() {
    const list = pathList(), i = list.findIndex(n => !nodeDone(n));
    if (i < 0) return null;
    const n = list[i];
    return (n.kind === 'lesson' && festigen(n, list.slice(0, i))) || n;
  }
  function openNode(n, onClose) {
    if (!n) return;
    if (n.kind === 'lesson') return openLesson(n.id, onClose);
    // Song-Station: gleich mit der nächsten offenen Etappe loslegen (der Song-Weg liegt darunter)
    const id = n.festigen ? n.id : stationKey(n.ms), song = findSong(id), p = song ? pathState(song) : null;
    return openSongWeg(id, p && p.cur >= 0 ? p.cur : undefined);
  }
  // Gehört der Song (diese Stufe) zum Lernpfad? Dann führt „Weiter“ nach der Etappe zurück auf den Pfad.
  function onPath(song) {
    if (!song) return false;
    if (Object.values(st.festigen || {}).some(f => f.song === song.id)) return true;
    const b = baseOf(song);
    return pathList().some(n => n.kind === 'song' && n.ms.song === (b ? b.id : song.id));
  }

  /* ---------- Festigen ----------
     Bevor eine Lektion neue Griffe bringt: Sitzen die bekannten? Wenn ein Wechsel im Schnitt länger als 2,5 s dauert
     oder die letzte Song-Station weniger als zwei Sterne hatte, kommt erst ein Song nur mit bekannten Griffen.
     Höchstens einer vor jeder Lektion; die Lektion bleibt offen, wer will, kann direkt weiter. */
  function newChordsIn(lesson) {
    const known = knownChords();
    return [...new Set(lesson.steps.filter(x => (x.t === 'chord' || x.t === 'info') && x.chord).map(x => x.chord))].filter(c => !known.has(c));
  }
  function shakyPairs() {
    const known = knownChords();
    return Object.entries(st.chg || {}).filter(([k, v]) => v && v.n >= 4 && v.avg > 2.5 && k.split('|').every(c => known.has(c))).map(([k]) => k.split('|'));
  }
  function festigen(n, before) {
    if (!newChordsIn(n.lesson).length) return null;
    st.festigen = st.festigen || {};
    const f = st.festigen[n.id];
    if (f) {
      if (f.done) return null;
      const song = findSong(f.song);
      if (!song) return null;
      if (slowOk(song)) { f.done = true; save(); return null; }
      return { kind: 'song', festigen: true, id: f.song, why: f.why, before: n.id, L: n.L };
    }
    const pairs = shakyPairs();
    const lastSt = [...before].reverse().find(x => x.kind === 'song');
    const lastSong = lastSt ? stationSong(lastSt.ms) : null, lastRec = lastSong && st.stages[lastSong.id + ':langsam'];
    const weakSong = !!(lastRec && lastRec.stars < 2);
    if (!pairs.length && !weakSong) return null;
    const pick = festigenSong(pairs, lastSong);
    if (!pick) return null;
    const why = pairs.length ? `Der Wechsel ${U.cnList(pairs[0], ' ↔ ')} braucht noch Zeit. Erst üben, dann ${U.cnList(newChordsIn(n.lesson))}.` : `${lastSong.title} klappte noch nicht ganz rund. Ein Song mehr mit deinen Griffen, dann geht es weiter.`;
    st.festigen[n.id] = { song: pick.id, why };
    save();
    return { kind: 'song', festigen: true, id: pick.id, why, before: n.id, L: n.L };
  }
  // Song nur mit bekannten Griffen, möglichst mit den wackligen Wechseln, Lieblingsinterpreten zuerst
  function festigenSong(pairs, avoid) {
    const known = knownChords(), want = new Set(pairs.flat()), cands = [];
    // Songs aus Stationen und Lektionen kennt man schon: lieber einen neuen
    const used = new Set(pathList().flatMap(x => (x.kind === 'song' ? [x.ms.song] : x.lesson.steps.filter(y => y.t === 'song').map(y => String(y.song).split('~')[0]))));
    for (const base of DATA.SONGS) {
      if (base.group === 'Übungen' || (avoid && baseOf(avoid) && baseOf(avoid).id === base.id)) continue;
      const L = lvList(base);
      // die schwerste Stufe, deren Griffe man schon kann
      for (let k = L.length - 1; k >= 0; k--) {
        const ch = songChords(L[k].song);
        if (!ch.every(c => known.has(c))) continue;
        const hit = ch.filter(c => want.has(c)).length;
        cands.push({ song: L[k].song, score: hit * 3 + (FAV.includes(base.group) || base.mix ? 2 : 0) + (used.has(base.id) ? 0 : 1.5) - 0.3 * Math.max(0, ch.length - 3) - 0.01 * difficulty(L[k].song) });
        break;
      }
    }
    cands.sort((a, b) => b.score - a.score);
    for (const c of cands.slice(0, 12)) if (!slowOk(c.song)) return c.song;
    return null;
  }
  function learnedChords() {
    const set = new Set();
    for (const l of allLessons()) {
      if (!(st.lessons[l.id] && st.lessons[l.id].stars > 0)) continue;
      for (const s of l.steps) { if (s.chord) set.add(s.chord); (s.chords || []).forEach(c => set.add(c)); }
    }
    set.delete('Leersaiten');
    return set;
  }
  // Akkordfolge eines Songs (ohne Wiederholung direkt hintereinander), zwischengespeichert
  const seqCache = new WeakMap();
  function chordSeq(song) {
    if (!seqCache.has(song)) {
      const seq = [];
      for (const e of timeline(song, 0).events) { if (e.nc) continue; if (seq[seq.length - 1] !== e.c) seq.push(e.c); }
      seqCache.set(song, seq);
    }
    return seqCache.get(song);
  }
  const songChords = s => [...new Set(chordSeq(s))];
  const lessonDone = id => !!(st.lessons[id] && st.lessons[id].stars > 0);
  const fmt1 = x => x.toFixed(1).replace('.', ',');
  const starsFor = sc => sc >= 0.85 ? 3 : sc >= 0.68 ? 2 : sc >= 0.4 ? 1 : 0;

  /* ================= Lernkurve: Griffe, Wechsel, Aufgaben, Abzeichen ================= */
  // Meldungen nacheinander zeigen, damit sie sich nicht überschreiben
  const noteQ = [];
  let noteBusy = false;
  /* ================= Feiern: kurze Gitarrenmelodie und Konfetti ================= */
  const sfxOn = () => st.settings.sfx !== false;
  const calm = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  function jingle(stars) {
    if (!sfxOn() || !(stars > 0)) return;
    try {
      A.unlock();
      const c = S.ctx();
      if (!c) return;
      const t0 = c.currentTime + 0.12, arp = [55, 59, 62, 67];   // G-Dur aufwärts, wie die Sterne nacheinander
      for (let i = 0; i < Math.min(stars + 1, 4); i++) S.note(arp[i], t0 + i * 0.15, 0.5);
      if (stars >= 3) S.strum([43, 47, 50, 55, 59, 67], t0 + 0.62, 'down', 0.4, 0.022);
    } catch (e) { /* Ton ist Beiwerk */ }
  }
  function confetti(n = 110) {
    if (!sfxOn() || calm()) return;
    const cv = document.createElement('canvas'), W = innerWidth, H = innerHeight, dpr = Math.min(2, devicePixelRatio || 1);
    cv.className = 'confetti';
    cv.width = W * dpr; cv.height = H * dpr;
    document.body.appendChild(cv);
    const g = cv.getContext('2d');
    g.scale(dpr, dpr);
    const cols = ['#e0a526', '#2e6da4', '#c0392b', '#3c9a5f', '#f4ead6', '#7a4fb5'];
    const ps = Array.from({ length: n }, (_, i) => ({ x: W / 2 + (Math.random() - 0.5) * W * 0.4, y: H * 0.32, vx: (Math.random() - 0.5) * 10, vy: -4 - Math.random() * 11, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.35, w: 6 + Math.random() * 6, c: cols[i % cols.length] }));
    const t0 = performance.now();
    (function frame(now) {
      const k = (now - t0) / 1900;
      g.clearRect(0, 0, W, H);
      if (k >= 1) { cv.remove(); return; }
      g.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1;
      for (const p of ps) {
        p.vy += 0.32; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.a += p.va;
        g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.w / 4, p.w, p.w / 2); g.restore();
      }
      requestAnimationFrame(frame);
    })(t0);
  }
  function celebrate(stars, big) {
    jingle(stars);
    if (big) setTimeout(() => confetti(), 220);
  }

  function notify(msg, kind = '') { noteQ.push([msg, kind]); if (!noteBusy) nextNote(); }
  function nextNote() {
    const n = noteQ.shift();
    if (!n) { noteBusy = false; return; }
    noteBusy = true;
    U.toast(n[0], n[1]);
    setTimeout(nextNote, 2600);
  }
  function addXP(n) {
    const lv = levelOf(st.xp);
    st.xp += n;
    if (levelOf(st.xp) > lv) notify(`Stufe ${levelOf(st.xp)} erreicht!`, 'good');
    save();
  }
  // Griffe: aus Lektionen gelernt oder irgendwo sicher gespielt
  function knownChords(withMini = true) {
    const set = learnedChords();
    for (const c of Object.keys(st.known)) set.add(c);
    // Wer den vollen Griff kann, kann auch den Mini-Griff (der ist ein Teil davon)
    if (withMini) for (const [full, mini] of Object.entries(T.MINI)) if (set.has(full)) set.add(mini);
    set.delete('Leersaiten');
    return set;
  }
  function markKnown(c) {
    if (!c || c === 'Leersaiten') return;
    if (!st.rev['c:' + c] && T.shapeFor(c)) revItem('c:' + c);
    if (!st.known[c]) { st.known[c] = Date.now(); save(); checkBadges(); }
  }
  // Wechselzeiten pro Akkordpaar (gleitender Mittelwert)
  const chgKey = (a, b) => [a, b].sort().join('|');
  function recordChange(a, b, secs) {
    if (!a || !b || a === b || !(secs > 0)) return;
    secs = Math.min(8, Math.max(0.2, secs));
    const k = chgKey(a, b), c = st.chg[k] || { n: 0, avg: secs, best: secs };
    c.avg = c.n ? c.avg * 0.7 + secs * 0.3 : secs;
    c.n++;
    c.best = Math.min(c.best, secs);
    st.chg[k] = c;
    if (!st.rev['w:' + k]) revItem('w:' + k);
    save();
    track('wechsel', 1);
  }
  function weakChanges(n = 2) {
    return Object.entries(st.chg).filter(([, v]) => v.n >= 2).sort((a, b) => b[1].avg - a[1].avg).slice(0, n).map(([k, v]) => ({ pair: k.split('|'), avg: v.avg }));
  }

  /* ================= Wiederholung mit Abstand (Leitner-Boxen) =================
     Jeder Griff und jeder Wechsel wandert bei Erfolg eine Box weiter und kommt dann seltener dran:
     Box 1 täglich … Box 5 alle 14 Tage. Hakt es, geht er eine Box zurück und kommt morgen wieder. */
  const REV_DAYS = [0, 1, 2, 4, 7, 14];
  const REV_NAME = ['', 'Wackelt', 'Klappt oft', 'Wird sicher', 'Sitzt', 'Sicher'];
  const CHG_GOAL = [4, 4, 3, 2.5, 2, 1.6];   // Ziel-Sekunden pro Wechsel je Box
  const dayNo = (k = dayKey()) => Math.round(new Date(k + 'T12:00:00').getTime() / 864e5);
  const revKey = { chord: c => 'c:' + c, change: (a, b) => 'w:' + chgKey(a, b) };
  function revItem(key) {
    const t = dayNo();
    if (!st.rev[key]) st.rev[key] = { box: 1, due: t + 1, last: t, n: 0 };
    return st.rev[key];
  }
  // v: 'good' | 'ok' | 'bad'. Nur fällige Einträge steigen auf, damit Dauerüben an einem Tag nichts aufbläht.
  function revResult(key, v) {
    if (!key || /Leersaiten/.test(key)) return;
    const t = dayNo(), it = revItem(key), due = it.due <= t;
    if (due) {
      if (v === 'good') it.box = Math.min(5, it.box + 1);
      if (v === 'bad') it.box = Math.max(1, it.box - 1);
      it.due = t + (v === 'good' ? REV_DAYS[it.box] : 1);
    } else if (v === 'bad') { it.box = Math.max(1, it.box - 1); it.due = t + 1; }
    it.last = t; it.n++;
    save();
  }
  const revChord = (c, v) => revResult(revKey.chord(c), v);
  function revChange(a, b, avg) {
    if (!a || !b || a === b || !(avg > 0)) return;
    const it = revItem(revKey.change(a, b)), goal = CHG_GOAL[it.box];
    revResult(revKey.change(a, b), avg <= goal ? 'good' : avg <= goal * 1.5 ? 'ok' : 'bad');
  }
  // Fällige Wiederholungen: am längsten überfällig zuerst, dann die schwächsten; Wechsel und Griffe gemischt
  function revDue(max = 3) {
    const t = dayNo(), known = knownChords(false);
    const items = Object.entries(st.rev).filter(([k, v]) => v.due <= t && (k.startsWith('w:') ? k.slice(2).split('|').every(c => known.has(c)) : known.has(k.slice(2))))
      .sort((x, y) => (x[1].due - y[1].due) || (x[1].box - y[1].box));
    const w = items.filter(([k]) => k.startsWith('w:')), c = items.filter(([k]) => k.startsWith('c:')), out = [];
    while (out.length < max && (w.length || c.length)) { if (w.length) out.push(w.shift()); if (out.length < max && c.length) out.push(c.shift()); }
    return out.map(([k, v]) => ({ key: k, kind: k[0] === 'w' ? 'change' : 'chord', chords: k.slice(2).split('|'), box: v.box, over: t - v.due }));
  }
  const revDueCount = () => { const t = dayNo(), known = knownChords(false); return Object.entries(st.rev).filter(([k, v]) => v.due <= t && k.slice(2).split('|').every(c => known.has(c))).length; };
  // Beim ersten Start mit v0.10: bekannte Griffe und gemessene Wechsel übernehmen
  function revSeed() {
    if (st.revInit) return;
    const t = dayNo();
    for (const c of knownChords(false)) if (T.shapeFor(c) && !st.rev['c:' + c]) st.rev['c:' + c] = { box: 2, due: t, last: t - 1, n: 1 };
    for (const [k, v] of Object.entries(st.chg)) if (v.n >= 2 && !st.rev['w:' + k]) st.rev['w:' + k] = { box: v.avg <= 2 ? 3 : v.avg <= 3 ? 2 : 1, due: t, last: t - 1, n: 1 };
    st.revInit = true;
  }

  // Nach jedem Fortschritt: neues Abzeichen? (Die Tagesaufgaben gibt es seit v0.17 nicht mehr, das Training deckt sie ab.)
  function track() { checkBadges(); }

  // Abzeichen
  const BADGES = [
    { id: 'em', name: 'Erster Griff', text: 'Em gespielt', ic: 'grid', ok: () => lessonDone('l0-em') },
    { id: 'mini', name: 'Erste Runde', text: 'G, C und D als Mini-Griffe', ic: 'music', ok: () => lessonDone('l0-gcd') },
    { id: 'gcd', name: 'Fundament', text: 'G, C und D sitzen', ic: 'grid', ok: () => lessonDone('l1-gcd') },
    { id: 'song1', name: 'Erster Song', text: 'Einen Song zu Ende gespielt', ic: 'music', ok: () => Object.values(st.songStats).some(x => x.stars > 0) },
    { id: 'master1', name: 'Gemeistert', text: 'Einen Song-Weg geschafft', ic: 'star', ok: () => masteredCount() >= 1 },
    { id: 'master3', name: 'Repertoire', text: 'Drei Song-Wege geschafft', ic: 'star', ok: () => masteredCount() >= 3 },
    { id: 'barre', name: 'Barré-Einstieg', text: 'F oder Bm sicher gespielt', ic: 'grid', ok: () => { const k = knownChords(); return k.has('F') || k.has('Bm'); } },
    { id: 'streak7', name: 'Eine Woche', text: '7 Tage am Stück geübt', ic: 'flame', ok: () => streak() >= 7 },
    { id: 'serie32', name: '32er-Serie', text: '32 Treffer in Folge im Takt', ic: 'metro', ok: () => st.bestCombo >= 32 },
    { id: 'wechsel30', name: 'Schnelle Hand', text: '30 Wechsel in einer Minute', ic: 'swap', ok: () => Object.entries(st.changes).some(([k, v]) => k !== 'last' && v >= 30) },
    { id: 'tag', name: 'Fleißig', text: 'Einen Übetag ganz geschafft', ic: 'check', ok: () => Object.keys(st.trained || {}).length > 0 }
  ];
  function checkBadges(silent) {
    for (const b of BADGES) {
      if (st.badges[b.id]) continue;
      let ok = false;
      try { ok = b.ok(); } catch (e) { ok = false; }
      if (!ok) continue;
      st.badges[b.id] = Date.now();
      if (!silent) notify(`Abzeichen: ${b.name}`, 'good');
      save();
    }
  }

  // Fähigkeiten (Stufe 1–10)
  function skills() {
    const kc = knownChords(false).size;
    const ts = Object.values(st.chg).filter(c => c.n >= 2).map(c => c.avg).sort((x, y) => x - y);
    const h = ts.length >> 1, med = !ts.length ? null : ts.length % 2 ? ts[h] : (ts[h - 1] + ts[h]) / 2;
    const TH = [3, 2.5, 2.1, 1.8, 1.5, 1.25, 1.05, 0.9, 0.75];
    const m = masteredCount(), played = Object.values(st.songStats).filter(x => x.stars > 0).length;
    return [
      { name: 'Griffe', lv: Math.min(10, 1 + Math.floor(kc / 3)), info: `${kc} ${kc === 1 ? 'Griff' : 'Griffe'} sicher` },
      { name: 'Wechsel', lv: med === null ? 1 : 1 + TH.filter(t => med <= t).length, info: med === null ? 'Noch keine Wechsel gemessen' : `Ø ${fmt1(med)} s pro Wechsel` },
      { name: 'Rhythmus', lv: st.rhythm == null ? 1 : Math.min(10, 1 + Math.floor(st.rhythm * 10)), info: st.rhythm == null ? 'Noch kein Song im Takt' : `Timing ${Math.round(st.rhythm * 100)} %` },
      { name: 'Songs', lv: Math.min(10, 1 + m * 2 + Math.floor(played / 3)), info: `${m} gemeistert · ${played} gespielt` }
    ];
  }

  /* ================= Nur deine Griffe =================
     Fast jeder Song wird sofort spielbar: Griffe, die du noch nicht kannst, spielt die App, den Rest spielst du.
     Pro Song gilt die Stufe, auf der du am meisten selbst spielst. */
  const beatCache = new WeakMap();
  function chordBeats(song) {   // Griff -> Zählzeiten im ganzen Song
    if (!beatCache.has(song)) {
      const m = new Map();
      for (const e of timeline(song, 0).events) if (!e.nc) m.set(e.c, (m.get(e.c) || 0) + e.dur);
      beatCache.set(song, m);
    }
    return beatCache.get(song);
  }
  function mineShare(song, known = knownChords()) {
    let a = 0, t = 0;
    for (const [c, b] of chordBeats(song)) { t += b; if (known.has(c)) a += b; }
    return t ? a / t : 0;
  }
  function mineBest(base, known = knownChords()) {
    let best = null;
    for (const L of lvList(base)) {
      const share = mineShare(L.song, known);
      if (!best || share > best.share + 0.02 || (share > 0.999 && share >= best.share)) best = { base, song: L.song, share, miss: songChords(L.song).filter(c => !known.has(c)), n: songChords(L.song).filter(c => known.has(c)).length };
    }
    return best;
  }
  const songMin = (song, tempo = 1) => timeline(song, 0).total / (song.bpm * tempo);
  // Songs, die ohnehin gerade dran sind: die nächste Station auf dem Pfad und was heute schon im Training war
  function busySongs() {
    const nn = nextNode(), n = nn && nn.kind === 'song' ? nn : pathList().find(x => x.kind === 'song' && !nodeDone(x)), song = n && nodeSong(n), out = new Set();
    if (song) out.add(baseOf(song).id);
    if (st.workout && st.workout.day === dayKey()) for (const x of st.workout.log || []) { const m = /^S:([^:~]+)/.exec(x.id); if (m) out.add(m[1]); }
    return out;
  }
  // Vorschläge: viel selbst spielen, Lieblinge zuerst, Abwechslung von Tag zu Tag
  function mineList(n = 8) {
    const known = knownChords(), t = dayNo(), out = [];
    if (knownChords(false).size < 2) return out;
    const skip = busySongs();
    const wob = id => { let h = 2166136261 ^ t; for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return ((h >>> 0) % 1000) / 1000; };
    for (const b of [...DATA.SONGS, ...st.songs]) {
      if (b.group === 'Übungen' || skip.has(b.id)) continue;
      const m = mineBest(b, known);
      if (!m || m.n < 2 || m.share < 0.5) continue;
      const r = st.mine[b.id], ago = r && r.last ? t - dayNo(dayKey(new Date(r.last))) : 99;
      m.score = m.share * 2 + (FAV.includes(b.group) || b.mix ? 0.5 : 0) + 0.15 * Math.min(4, m.n) + wob(b.id) * 0.5 - (ago < 1 ? 3 : ago < 3 ? 1.2 : ago < 7 ? 0.4 : 0);
      out.push(m);
    }
    return out.sort((x, y) => y.score - x.score).slice(0, n);
  }
  const pct = x => Math.round(x * 100) + ' %';
  // Song des Tages: bleibt über den Tag gleich, „Anderer Song“ schaltet weiter
  function mineToday() {
    const w = workoutState(), known = knownChords(), cur = w.mine && findSong(w.mine);
    if (cur && !busySongs().has(w.mine)) { const m = mineBest(baseOf(cur), known); if (m && m.n >= 2 && m.share >= 0.5) return m; }
    const m = mineList(1)[0] || null;
    if (m) { w.mine = m.base.id; save(); }
    return m;
  }
  function mineNext() {
    const w = workoutState(), seen = new Set([w.mine, ...(w.mineSeen || [])]);
    let m = mineList(24).find(x => !seen.has(x.base.id));
    if (!m) { w.mineSeen = []; m = mineList(2).find(x => x.base.id !== w.mine); } else w.mineSeen = [...seen].filter(Boolean);
    if (m) { w.mine = m.base.id; save(); }
  }
  // cut: im Training höchstens gut vier Minuten, sonst jeder Teil einmal
  function openMine(id, onClose, o = {}) {
    const b = findSong(id);
    if (!b) return;
    const base = baseOf(b), m = mineBest(base), song = o.cut && songMin(m.song) > 4.5 ? shortSong(m.song) : m.song;
    return openPlayer(song, { mine: base.id, mode: 'play', capo: pathCapo(m.song), tempo: st.tempo[m.song.id], onClose, workout: o.workout });
  }

  /* ================= Song-Weg ================= */
  const isMastered = id => !!(st.stages[id + ':auftritt'] && st.stages[id + ':auftritt'].stars >= 2);
  const masteredCount = () => new Set(Object.entries(st.stages).filter(([k, v]) => k.endsWith(':auftritt') && v.stars >= 2).map(([k]) => k.split(':')[0].split('~')[0])).size;
  // Gehörte Songs haben nummerierte Teile mit Zeitangabe („Teil 3 · 0:48“): dort zählt die Nummer, sonst fällt sie weg
  const secName = (song, si) => { const n = String((song.sections[si] || {}).name || 'Teil'); return /^Teil \d/.test(n) ? n.replace(/ · .*/, '') : n.replace(/\s*\d+$/, '') || 'Teil'; };
  // Teile mit gleicher Akkordfolge nur einmal üben (Strophe 1 und 2 sind derselbe Teil)
  function uniqueSections(song) {
    const form = song.form || song.sections.map((_, i) => i), seen = new Set(), out = [];
    for (const si of form) {
      const sec = song.sections[si];
      if (!sec) continue;
      const sig = JSON.stringify(sec.lines || sec.bars || (sec.seq || []).map(e => [e.c, e.b]));
      if (seen.has(sig)) continue;
      seen.add(sig); out.push(si);
    }
    return out;
  }
  const partSong = (song, form, suffix) => Object.assign({}, song, { id: song.id + '#' + form.join('-'), title: song.title + (suffix ? ' · ' + suffix : ''), form });
  function shortSong(song) {
    const us = uniqueSections(song), full = timeline(song, 0).total;
    // Aus einem Video gehört: keine Strophen und Refrains bekannt, die ersten anderthalb Minuten reichen
    if (song.source === 'video') {
      const form = [];
      for (let i = 0; i < song.sections.length; i++) { form.push(i); if (songMin(partSong(song, form)) >= 1.5) break; }
      const part = partSong(song, form, 'Kurzfassung');
      return timeline(part, 0).total >= 0.75 * full ? song : part;
    }
    let part = partSong(song, us, 'Kurzfassung');
    // Immer noch über drei Minuten: von jedem Teil (Strophe, Refrain …) nur die erste Fassung
    if (songMin(part) > 3) {
      const seen = new Set(), one = us.filter(si => { const n = secName(song, si); if (seen.has(n)) return false; seen.add(n); return true; });
      if (one.length >= 2) part = partSong(song, one, 'Kurzfassung');
    }
    return timeline(part, 0).total >= 0.75 * full ? song : part;
  }
  // Wie viele Finger beim Wechsel umgesetzt werden (grob), Barré zählt extra
  function moveCost(a, b) {
    const pa = T.shapeFor(a), pb = T.shapeFor(b);
    if (!pa || !pb) return 3;
    const pos = sh => new Set(sh.f.map((f, i) => (f > 0 ? `${i}:${f}:${sh.g ? sh.g[i] : 0}` : null)).filter(Boolean));
    const A = pos(pa), B = pos(pb);
    let d = 0;
    for (const x of A) if (!B.has(x)) d++;
    for (const x of B) if (!A.has(x)) d++;
    return d / 2 + (pa.b ? 1 : 0) + (pb.b ? 1 : 0);
  }
  const gripCost = c => { const sh = T.shapeFor(c); return sh ? sh.f.filter(f => f > 0).length + (sh.b ? 2 : 0) : 0; };
  // Die schwierigsten Wechsel im Song: gemessen, sonst geschätzt
  function hardPairs(song, n = 3) {
    const seq = chordSeq(song), cnt = new Map(), known = knownChords();
    for (let i = 1; i < seq.length; i++) { const k = chgKey(seq[i - 1], seq[i]); cnt.set(k, (cnt.get(k) || 0) + 1); }
    const score = k => {
      const [a, b] = k.split('|'), m = st.chg[k];
      if (m && m.n >= 2) return m.avg;
      return 1 + moveCost(a, b) * 0.35 + (known.has(a) ? 0 : 0.8) + (known.has(b) ? 0 : 0.8);
    };
    return [...cnt.keys()].filter(k => k.split('|').every(c => T.shapeFor(c))).sort((x, y) => score(y) - score(x) || cnt.get(y) - cnt.get(x)).slice(0, n).map(k => k.split('|'));
  }
  const pathCapo = song => {
    if (!song.capo) return 0;
    const p = st.paths[song.id];
    return p && p.capo !== undefined ? p.capo : (lessonDone('l3-kapo') ? song.capo : 0);
  };
  function songPath(song) {
    const capo = pathCapo(song), beats = song.beats || 4, taught = learnedChords(), chords = songChords(song).filter(c => T.shapeFor(c));
    // neu = noch in keiner Lektion gelernt (so bleiben die Etappen eines Songs stabil, während du übst)
    const fresh = chords.filter(c => !taught.has(c)), stages = [];
    const capoTxt = capo ? ` Mit Kapo im ${capo}. Bund.` : '';
    // 1 Griffe
    if (fresh.length) {
      for (let i = 0; i < fresh.length; i += 4) {
        const part = fresh.slice(i, i + 4);
        stages.push({ id: i ? 'griffe' + (i / 4 + 1) : 'griffe', ic: 'grid', title: i ? 'Weitere neue Griffe' : 'Neue Griffe', sub: U.cnList(part), pass: 1, min: Math.max(1, Math.round(part.length * 1.3)),
          steps: part.flatMap(c => [{ t: 'info', title: `Neuer Griff: ${U.cn(c)}`, chord: c, text: (T.isMini(c) ? `Der Mini-Griff ist ein Teil des vollen ${T.fullOf(c)}. ` : '') + U.fingerText(c) + '.' }, { t: 'chord', chord: c, reps: 3, capo }]) });
      }
    } else {
      const pick = chords.slice().sort((x, y) => gripCost(y) - gripCost(x)).slice(0, 4);
      stages.push({ id: 'griffe', ic: 'grid', title: 'Griffe auffrischen', sub: U.cnList(pick), pass: 1, min: Math.max(1, Math.round(pick.length * 0.6)), steps: pick.map(c => ({ t: 'chord', chord: c, reps: 2, capo })) });
    }
    // 2 Wechsel
    const pairs = hardPairs(song, 3);
    if (pairs.length) stages.push({ id: 'wechsel', ic: 'swap', title: 'Wechsel üben', sub: pairs.map(x => U.cnList(x, ' ↔ ')).join(' · '), pass: 1, min: pairs.length,
      steps: pairs.map(x => ({ t: 'change', chords: x, reps: 8, capo, text: `Die Stelle, an der es in diesem Song am ehesten hakt.${capoTxt}` })) });
    // 3 Teil für Teil im Warte-Modus
    const us = uniqueSections(song).slice(0, 5);
    const evN = us.reduce((a, si) => a + chordSeq(partSong(song, [si])).length, 0);
    stages.push({ id: 'teile', ic: 'path', title: 'Teil für Teil', sub: `${us.map(si => secName(song, si)).join(', ')} im Warte-Modus`, pass: 1, min: Math.max(1, Math.round(evN * 2.5 / 60 + us.length * 0.3)),
      steps: us.map(si => ({ t: 'song', songObj: partSong(song, [si], secName(song, si)), mode: 'wait', capo, title: /^Teil/.test(secName(song, si)) ? secName(song, si) : `Teil: ${secName(song, si)}`, text: `Die App wartet bei jedem Akkord auf dich.${capoTxt}` })) });
    // 4–6 Im Takt, Tempo-Leiter
    const short = shortSong(song), sb = timeline(short, 0).total, fb = timeline(song, 0).total, pat = playPat(song);
    const shortTxt = short === song ? 'ganzer Song' : 'jeder Teil einmal';
    // Langsam: Schläge auf 1 und 3, außer die Stufe hat ohnehin nur einen Schlag pro Takt (Leicht)
    const slow = pat === 'w' ? 'w' : 'h', slowTxt = slow === 'w' || beats === 3 ? 'ein Schlag pro Takt' : 'Schläge auf 1 und 3';
    const easy = song.lv === 'einstieg';
    stages.push({ id: 'langsam', ic: 'metro', title: 'Langsam im Takt', sub: `70 % Tempo · ${slowTxt} · ${shortTxt}`, pass: slowPass(song), min: Math.max(1, Math.round(sb / (song.bpm * 0.7) + 0.3)),
      steps: [{ t: 'song', songObj: short, mode: 'play', tempo: 0.7, pattern: slow, capo, title: 'Langsam im Takt', text: `70 % Tempo, ${slowTxt}. ${easy ? 'Schon ein Stern öffnet die nächste Etappe.' : 'Ab zwei Sternen geht die nächste Etappe auf.'}${capoTxt}` }] });
    stages.push({ id: 'schneller', ic: 'metro', title: 'Schneller', sub: `85 % Tempo · ${(DATA.PATTERNS[pat] || DATA.PATTERNS.q).name} · ${shortTxt}`, pass: 2, min: Math.max(1, Math.round(sb / (song.bpm * 0.85) + 0.3)),
      steps: [{ t: 'song', songObj: short, mode: 'play', tempo: 0.85, pattern: pat, capo, title: 'Schneller', text: `85 % Tempo mit ${song.lv ? 'dem Anschlag dieser Stufe' : 'dem Original-Anschlag'}. Ab zwei Sternen geht es weiter.${capoTxt}` }] });
    stages.push({ id: 'auftritt', ic: 'star', title: 'Auftritt', sub: `ganzer Song · ${song.bpm} BPM`, pass: 2, min: Math.max(1, Math.round(fb / song.bpm + 0.3)),
      steps: [{ t: 'song', songObj: song, mode: 'play', tempo: 1, pattern: pat, capo, title: 'Auftritt', award: true, text: `Der ganze Song ${easy ? 'im ruhigen Einstiegs-Tempo' : 'im Originaltempo'}. Mit zwei Sternen hast du ${song.lv ? `die Stufe ${song.lvLabel}` : 'ihn'} gemeistert.${capoTxt}` }] });
    // 0 Erst anhören: Wer den Song im Ohr hat, lernt ihn schneller (Gitarre spielt vor, du schaust mit)
    // Höchstens gut zwei Minuten: Strophe und Refrain reichen, um den Song im Ohr zu haben
    let ear = short;
    if (sb / song.bpm > 2.3) {
      const pick = [];
      for (const si of uniqueSections(song)) { pick.push(si); if (songMin(partSong(song, pick)) >= 1.5) break; }
      ear = partSong(song, pick, 'Hörprobe');
    }
    const eb = songMin(ear);
    stages.unshift({ id: 'anhoeren', ic: 'ear', title: 'Anhören', sub: `${ear === short ? shortTxt : 'Hörprobe'} · Gitarre spielt vor`, pass: 1, min: Math.max(1, Math.round(eb + 0.3)),
      steps: [{ t: 'song', songObj: ear, mode: 'listen', tempo: 1, pattern: pat, capo, title: 'Erst anhören', text: 'Hör zu und schau mit, wann welcher Griff kommt. Danach greifst du selbst.' }] });
    return { song, capo, stages, bonus: countryStage(song, capo, short) };
  }
  // Anschlag, mit dem ein Song gespielt wird. Boom-Chick erst, wenn er mit Griffwechseln klappt, vorher Schläge auf 1 und 3
  const playPat = song => (song.pattern === 'bc' && !csReady() ? 'h' : song.pattern || 'q');
  // Bonus nach den Etappen: derselbe Song mit echtem Country-Anschlag, in drei kleinen Stufen und im eigenen Tempo. Er zählt
  // weder für den Fortschritt noch für „gemeistert“, damit sich an begonnenen Song-Wegen nichts ändert.
  function countryStage(song, capo, short) {
    const g = song.groove || 'two', b3 = (song.beats || 4) === 3, boom = g !== 'ballad';
    const rung = (id, pat, tempo, title, sub, text, need, pass) => ({ id, pat, tempo, title, sub: `${sub} · ${Math.round(tempo * 100)} % Tempo`, need, pass, min: Math.max(1, Math.round(songMin(short, tempo) + 0.3)),
      steps: [{ t: 'song', songObj: short, mode: 'play', tempo, pattern: pat, capo, title: `Country-Anschlag: ${title}`, text }] });
    let R;
    if (boom) {
      if (playPat(song) === 'bc') return null;
      const mine = csPart(song, 'bcl'), st4 = csOk('zeitlupe') ? '' : 'zeitlupe', st7 = csOk('wechsel') ? '' : 'wechsel';
      R = [
        rung('country1', 'bc2', csPart(song, 'bc2'), 'In Zeitlupe', `Boom auf 1, Chick auf ${b3 ? 2 : 3}`, `Boom auf **1**, Chick auf **${b3 ? 2 : 3}**. Der Buchstabe im Punkt zeigt die Basssaite.`, st4, 1),
        rung('country2', b3 ? 'bc' : 'bcl', mine, 'Dein Tempo', b3 ? 'Boom, Chick, Chick' : 'die 4 ist frei zum Umgreifen', b3 ? 'Boom auf **1**, Chick auf **2** und **3**.' : 'Boom, Chick, Boom, dann Luft zum Umgreifen.', st7, 1),
        rung('country', 'bc', Math.max(mine, 0.8), 'Wie auf der Bühne', 'Boom-Chick auf jede Zahl', 'Auf **1** und **3** zupfst du nur die Basssaite, auf **2** und **4** streichst du über die dünnen Saiten.', st7, 2)
      ];
    } else {
      const folk = lessonDone('l2-folk'), full = folk ? 'folk' : 'ddu', lid = folk ? 'l2-folk' : 'l1-auf', ls = allLessons().find(l => l.id === lid), need = ls && !lessonDone(lid) ? 'L:' + ls.title : '';
      if (full === song.pattern || !DATA.PATTERNS[full]) return null;
      R = [
        rung('country1', 'q', 0.65, 'Nur Abschläge', 'ein Schlag auf jede Zahl', 'Runter auf jeder Zahl. Die Hand pendelt schon wie später.', '', 1),
        rung('country2', full, 0.65, 'Ganz ruhig', DATA.PATTERNS[full].name, 'Folge den Pfeilen: ▼ runter, ▲ hoch. Die Hand pendelt immer weiter.', need, 1),
        rung('country', full, 0.8, 'Wie auf der Bühne', DATA.PATTERNS[full].name, 'Folge den Pfeilen: ▼ runter, ▲ hoch.', need, 2)
      ];
    }
    return { bonus: true, ic: 'metro', name: boom ? 'Boom-Chick' : 'Ab-Auf', boom, rungs: R };
  }
  function pathState(song) {
    const p = songPath(song);
    let cur = -1, done = 0;
    // Wege, die schon vor v0.10 begonnen wurden, beginnen nicht wieder beim Anhören
    const begun = p.stages.some(sg => sg.id !== 'anhoeren' && st.stages[song.id + ':' + sg.id]);
    p.stages.forEach((sg, i) => {
      sg.rec = st.stages[song.id + ':' + sg.id] || null;
      sg.passed = !!(sg.rec && sg.rec.stars >= sg.pass) || (sg.id === 'anhoeren' && begun);
      if (sg.passed) done++; else if (cur < 0) cur = i;
    });
    p.stages.forEach((sg, i) => { sg.cur = i === cur; sg.locked = cur >= 0 && i > cur; });
    if (p.bonus) {
      const b = p.bonus, slow = p.stages.find(x => x.id === 'langsam');
      const recOf = r => st.stages[song.id + ':' + r.id] || null, top = recOf(b.rungs[2]);
      b.rungs.forEach(r => { r.rec = recOf(r); r.passed = !!(r.rec && r.rec.stars >= r.pass) || !!(top && top.stars >= 2); });
      b.passed = b.rungs[2].passed;
      b.at = b.passed ? 2 : b.rungs.findIndex(r => !r.passed);
      // Die laufende Stufe steckt ihre Angaben direkt in den Bonus: So lässt er sich wie jede andere Etappe spielen
      const r = b.rungs[b.at];
      Object.assign(b, { id: r.id, title: r.title, sub: r.sub, min: r.min, steps: r.steps, rec: r.rec, pass: r.pass });
      b.need = r.need.startsWith('L:') ? '' : r.need;
      b.why = slow && !slow.passed ? 'Erst „Langsam im Takt“' : r.need.startsWith('L:') ? `Erst die Lektion „${r.need.slice(2)}“` : r.need ? `Erst im Country-Anschlag bis „${GR.step(r.need).title}“` : '';
      b.locked = !!b.why;
    }
    Object.assign(p, { done, total: p.stages.length, cur, mastered: isMastered(song.id) });
    return p;
  }
  // Welcher Song als Nächstes dran ist
  const FAV = ['Country Mix', 'Tyler Childers', 'George Strait', 'Randy Travis', 'Hank Williams Jr.', 'David Allan Coe'];
  function nextSong() {
    if (st.goal) { const g = findSong(st.goal); if (g && !isMastered(g.id)) return { song: g, goal: true, reason: 'Hier warst du dran' }; }
    const nn = nextNode();
    if (nn && nn.kind === 'song') { const s = nodeSong(nn); if (s) return { song: s, goal: false, reason: nn.festigen ? 'Erst festigen: nur Griffe, die du kannst' : 'Song-Station auf deinem Lernpfad', node: nn }; }
    const known = knownChords();
    if (knownChords(false).size < 2) {
      const first = (DATA.LEVELS[0].milestones || [])[0], s0 = first && stationSong(first);
      if (s0 && !stationDone(first)) return { song: s0, goal: false, reason: 'Dein erster Song, sobald Mini-G und Mini-D sitzen' };
    }
    const c = DATA.SONGS.filter(x => x.group !== 'Übungen' && !bestMastered(x))
      .map(x => { const s = curSong(x); return { x: s, miss: songChords(s).filter(ch => !known.has(ch)), d: difficulty(s), fav: FAV.includes(x.group) || x.mix ? 1 : 0 }; })
      .sort((a, b) => a.miss.length - b.miss.length || b.fav - a.fav || a.d - b.d)[0];
    if (!c) return null;
    return { song: c.x, goal: false, reason: c.miss.length ? `Dir ${c.miss.length === 1 ? 'fehlt nur' : 'fehlen'} ${U.cnList(c.miss)}` : 'Alle Griffe kennst du schon' };
  }

  /* ================= Übungszeit ================= */
  let lastAct = 0, lastOnsetFrame = -1;
  setInterval(() => {
    if (!stack.some(o => o.practice) || stack.some(o => o.quiet) || document.visibilityState !== 'visible' || !A.on || !A.det) return;
    const det = A.det, o = det.onsets[det.onsets.length - 1];
    if (o && o.frame !== lastOnsetFrame) { lastOnsetFrame = o.frame; lastAct = performance.now(); }
    if (det.peakLevel > det.floor + 22) lastAct = performance.now();
    if (performance.now() - lastAct < 15000) {
      const k = dayKey(), before = st.days[k] || 0;
      st.days[k] = before + 1;
      if (before < st.settings.goal * 60 && st.days[k] >= st.settings.goal * 60) U.toast('Tagesziel geschafft! Deine Streak läuft weiter.', 'good');
      save();
    }
  }, 1000);

  /* ================= Song-Zeitleiste und Akkordblatt ================= */
  // Teile in Form-Reihenfolge → Zeilen → Akkorde (jeder mit eindeutiger Ref fürs Akkordblatt)
  function sheetModel(song) {
    const beats = song.beats || 4;
    const form = song.form || song.sections.map((_, i) => i);
    return form.map((si, fi) => {
      const sec = song.sections[si] || { name: '', lines: [] };
      const lines = AR.secLines(sec, beats);
      lines.forEach((ln, li) => ln.toks.forEach((t, ti) => { t.ref = t.ref || `f${fi}-l${li}-t${ti}`; }));
      return { name: sec.name, lines };
    });
  }
  function timeline(song, capo = 0) {
    const beats = song.beats || 4, events = [], secs = [];
    let t = 0;
    sheetModel(song).forEach((sec, fi) => {
      let first = true;
      const s0 = t;
      for (const ln of sec.lines) for (let r = 0; r < ln.rep; r++) for (const tk of ln.toks) {
        const last = events[events.length - 1];
        if (last && last.c === tk.c && !first) { last.dur += tk.b; last.refs.push({ ref: tk.ref, start: t, dur: tk.b }); }
        else events.push({ c: tk.c, start: t, dur: tk.b, sec: first ? sec.name : null, fi, refs: [{ ref: tk.ref, start: t, dur: tk.b }] });
        first = false;
        t += tk.b;
      }
      if (t > s0) secs.push({ fi, name: sec.name, start: s0, end: t });
    });
    for (const ev of events) {
      if (ev.c === 'N.C.' || !T.parseChord(ev.c)) { ev.nc = true; continue; }
      ev.midi = T.chordMidi(ev.c, capo);
      ev.tgt = ev.midi ? R.target(ev.c, capo) : null;
      const ch = T.parseChord(ev.c);
      ev.root = 40 + (((ch.bass + capo) % 12 - 4 + 12) % 12);
    }
    return { events, total: t, beats, secs };
  }
  // Ausschnitt für die Schleife: Teile a bis b (Form-Reihenfolge), beginnt bei Zählzeit 0
  function sliceTl(tl, a, b) {
    const evs = tl.events.filter(e => e.fi >= a && e.fi <= b);
    if (!evs.length) return tl;
    const off = evs[0].start, last = evs[evs.length - 1];
    const events = evs.map((e, i) => Object.assign({}, e, { start: e.start - off, sec: i === 0 && !e.sec ? (tl.secs.find(x => x.fi === e.fi) || {}).name || null : e.sec, refs: e.refs.map(r => Object.assign({}, r, { start: r.start - off })) }));
    return { events, total: last.start + last.dur - off, beats: tl.beats, secs: tl.secs.filter(x => x.fi >= a && x.fi <= b).map(x => Object.assign({}, x, { start: x.start - off, end: x.end - off })), off };
  }
  // Schwierigkeit aus den Griffen: 1 offene Akkorde, 2 Slash/Sus/kleines F, 3 Barré
  const EASY = new Set(['G', 'C', 'D', 'Em', 'Am', 'E', 'A', 'Dm', 'D7', 'A7', 'E7', 'G7', 'C7', 'B7', 'Cadd9', 'Em7', 'Am7']);
  function difficulty(song) {
    let lv = 1;
    for (const c of songChords(song)) {
      const sh = T.shapeFor(c);
      if (sh && sh.b && sh.b[2] - sh.b[1] >= 3) return 3;
      if (!EASY.has(c) && !T.isMini(c)) lv = 2;
    }
    return lv;
  }
  const DIFF = ['', 'Grundgriffe', 'Zusatzgriffe', 'Barré'];

  function chordStrip(song, capo) {
    return `<div class="strip" aria-label="Griffe in diesem Song">${songChords(song).map(c => `<button class="sc" data-chord="${esc(c)}" data-capo="${capo || 0}">${U.diagram(c, { lefty: st.settings.lefty, compact: true })}<b>${U.cnH(c)}</b></button>`).join('')}</div>`;
  }
  function sheetHTML(song) {
    if (song.sheet && song.sheet.lines) {
      const byLine = new Map();
      for (const [ref, v] of Object.entries(song.sheet.occ || {})) { if (!byLine.has(v[0])) byLine.set(v[0], []); byLine.get(v[0]).push({ ref, col: v[1], len: v[2] }); }
      return '<div class="txt">' + song.sheet.lines.map((ln, i) => {
        const oc = (byLine.get(i) || []).sort((a, b) => a.col - b.col);
        if (!oc.length) return `<div class="tl${/^\s*\[.*\]\s*$/.test(ln) ? ' hd' : ''}">${esc(ln) || '&nbsp;'}</div>`;
        let h = '', p = 0;
        for (const o of oc) { h += esc(ln.slice(p, o.col)) + `<span class="ch" data-ref="${o.ref}">${esc(ln.slice(o.col, o.col + o.len))}</span>`; p = o.col + o.len; }
        return `<div class="tl cl">${h}${esc(ln.slice(p))}</div>`;
      }).join('') + '</div>';
    }
    return sheetModel(song).map((sec, fi) => `<section class="shs" data-fi="${fi}"><h4>${esc(sec.name)}</h4>${sec.lines.map(ln =>
      `<div class="shl">${ln.toks.map(t => `<span class="ch${t.bars < 1 ? ' short' : ''}" data-ref="${t.ref}" style="--w:${Math.min(4, Math.max(0.5, t.bars))}">${U.cnH(t.c)}</span>`).join('')}${ln.rep > 1 ? `<i class="rep">×${ln.rep}</i>` : ''}</div>`).join('')}</section>`).join('');
  }
  // Welche Basssaite beim Boom-Chick? Auf 1 die tiefste des Griffs, auf 3 möglichst die Quinte (bei G erst E, dann D)
  const bassCache = new Map();
  function bassStrings(sym) {
    if (!bassCache.has(sym)) {
      const sh = T.shapeFor(sym), pc = T.parseChord(T.isMini(sym) ? T.fullOf(sym) : sym);
      let r = 0, a = 0;
      if (sh) {
        r = Math.max(0, sh.f.findIndex(f => f >= 0));
        // Mini-Griff: tiefste Saite, die einen Ton des Akkords hat (beim Mini-C die G-Saite, nicht das leere D)
        if (T.isMini(sym) && pc) { const i = sh.f.findIndex((f, k) => f >= 0 && pc.pcs.includes((T.STRING_MIDI[k] + f) % 12)); if (i >= 0) r = i; }
        a = [0, 1, 2].find(i => i !== r && pc && (T.STRING_MIDI[i] + Math.max(0, sh.f[i])) % 12 === (pc.root + 7) % 12);
        if (a === undefined) a = r < 3 && sh.f[r + 1] >= 0 ? r + 1 : r;
      }
      bassCache.set(sym, [r, a]);
    }
    return bassCache.get(sym);
  }
  /* ---------- Takte am Original: gespeicherte Anpassung auf den Song anwenden ----------
     Der Datensatz bleibt unverändert in sec0/bpm0, damit sich alles zurücknehmen lässt. */
  const chartSig = song => { let h = 5381; for (const e of timeline(song, 0).events) for (const ch of e.c + e.dur + ';') h = ((h * 33) ^ ch.charCodeAt(0)) >>> 0; return h.toString(36); };
  function resetSong(base) {
    if (base.sec0) { base.sections = base.sec0; delete base.sec0; }
    if (base.bpm0) { base.bpm = base.bpm0; delete base.bpm0; }
    delete base.fixed;
    AR.forget(base); seqCache.delete(base); beatCache.delete(base);
  }
  function applyFix(base) {
    resetSong(base);
    const f = st.fix[base.id];
    // Passt die Anpassung nicht mehr zum Datensatz (Song in einem Update überarbeitet), gilt wieder der Datensatz
    if (!f || !f.k || f.sig !== chartSig(base)) return;
    const next = AR.fixSections(base, base.sections, f.k, f.half);
    base.sec0 = base.sections; base.sections = next;
    if (f.bpm) { base.bpm0 = base.bpm; base.bpm = f.bpm; }
    base.fixed = true;
    AR.forget(base); seqCache.delete(base); beatCache.delete(base);
  }
  const applyFixes = () => { for (const b of [...DATA.SONGS, ...st.songs]) if (st.fix[b.id] || b.sec0) try { applyFix(b); } catch (e) { resetSong(b); } };

  const eventAt = (tl, b) => tl.events.find(e => b >= e.start && b < e.start + e.dur) || null;
  function hitsFor(tl, pid) {
    const pat = DATA.PATTERNS[pid] || DATA.PATTERNS.q, per = pat.hits(tl.beats), hits = [];
    const bars = Math.ceil(tl.total / tl.beats);
    for (let b = 0; b < bars; b++) for (const h of per) {
      const at = b * tl.beats + h.at;
      if (at >= tl.total) continue;
      const ev = eventAt(tl, at);
      if (!ev || ev.nc || ev.auto) continue;
      hits.push({ at, k: h.k, dir: h.dir, ev, res: null, bs: h.k === 'b' ? bassStrings(ev.c)[h.at >= 2 && csOk('wechselbass') ? 1 : 0] : undefined });
    }
    return hits;
  }
  function findSong(id) {
    if (!id) return null;
    const [b, lv] = String(id).split('~');
    const base = DATA.SONGS.find(s => s.id === b) || st.songs.find(s => s.id === b);
    if (!base || !lv) return base || null;
    return AR.levelSong(base, lv) || base;
  }

  /* ================= Stufen: Leicht, Mittel, Original ================= */
  const lvList = base => AR.levels(base);
  const baseOf = s => (s && s.baseId ? findSong(s.baseId) || s : s);
  const lvSong = (base, lv) => { const L = lvList(base); return (L.find(x => x.lv === lv) || L[L.length - 1]).song; };
  // Empfehlung: die schwerste Stufe, deren Griffe du schon kannst; ist sie gemeistert, die nächste
  function recLevel(base) {
    const L = lvList(base), known = knownChords();
    // Wer den vollen Griff kann, kann auch den Mini-Griff
    const has = c => known.has(c) || (T.isMini(c) && known.has(T.fullOf(c)));
    let i = -1;
    L.forEach((x, k) => { if (songChords(x.song).every(has)) i = k; });
    if (i < 0) {
      // Keine Stufe ganz bekannt: die mit den wenigsten neuen Griffen. Einstieg nur, solange G, C und D noch nicht voll sitzen.
      const beginner = !['G', 'C', 'D'].every(c => known.has(c));
      let best = Infinity;
      L.forEach((x, k) => {
        if ((x.lv === 'orig' && L.length > 1) || (x.lv === 'einstieg' && !beginner)) return;
        const miss = songChords(x.song).filter(c => !has(c)).length;
        if (miss < best) { best = miss; i = k; }
      });
      if (i < 0) i = 0;
    }
    while (i < L.length - 1 && isMastered(L[i].song.id)) i++;
    return L[i].lv;
  }
  function curLevel(base) {
    const p = st.paths[base.id];
    return p && p.lv && lvList(base).some(x => x.lv === p.lv) ? p.lv : recLevel(base);
  }
  const curSong = base => lvSong(base, curLevel(base));
  function bestMastered(base) { let b = null; for (const x of lvList(base)) if (isMastered(x.song.id)) b = x; return b; }
  // Schläge pro Takt als kurze Angabe für die Stufenwahl
  function strumsTxt(song) {
    const p = song.pattern || 'q';
    if (p === 'bc') return 'Boom-Chick';
    const n = (DATA.PATTERNS[p] || DATA.PATTERNS.q).hits(song.beats || 4).length;
    return n === 1 ? '1 Schlag' : `${n} Schläge`;
  }
  // Was an dieser Stufe anders ist als im Original
  function lvNote(song) {
    const s = song.simpl;
    if (!s) return 'Griffe, Wechsel und Anschlag wie im Original.';
    const out = [];
    // Einstieg: die Mini-Griffe zuerst nennen
    const minis = song.lv === 'einstieg' ? songChords(song).filter(T.isMini) : [];
    if (minis.length) out.push(`Mini-Griffe mit ein oder zwei Fingern: ${U.cnList(minis)}`);
    if (s.capoTo !== s.capoFrom) out.push(s.capoTo ? `Kapo im ${s.capoTo}. Bund: klingt wie das Original, mit leichteren Griffen` : 'Ohne Kapo, mit anderen Griffen in derselben Tonart');
    const pairs = s.pairs.filter(([a, b]) => !(T.isMini(b) && T.fullOf(b) === a));
    const pr = pairs.slice(0, 5).map(([a, b]) => `${a} → ${U.cn(b)}`);
    if (pr.length) out.push((s.capoTo !== s.capoFrom ? 'Griffe: ' : 'Vereinfacht: ') + pr.join(', ') + (pairs.length > 5 ? ' …' : ''));
    if (s.merged) out.push(song.lv === 'mittel' ? 'höchstens zwei Akkorde pro Takt' : 'höchstens ein Akkord pro Takt');
    if (s.tempo && s.tempo < 1) out.push(`ruhigeres Tempo (${Math.round(s.tempo * 100)} %)`);
    if (s.pattern !== s.patternFrom) out.push('Anschlag: ' + (s.pattern === 'w' || (s.pattern === 'h' && song.beats === 3) ? 'ein Schlag pro Takt' : s.pattern === 'h' ? 'Schläge auf 1 und 3' : ((DATA.PATTERNS[s.pattern] || {}).name || s.pattern)));
    const t = out.join(' · ');
    return t ? t[0].toUpperCase() + t.slice(1) + '.' : '';
  }

  /* ================= Grundgerüst: Tabs + Overlays ================= */
  const TABS = [
    { id: 'heute', label: 'Heute', icon: 'home' },
    { id: 'kurs', label: 'Kurs', icon: 'path' },
    { id: 'songs', label: 'Songs', icon: 'music' },
    { id: 'werkzeuge', label: 'Werkzeuge', icon: 'tools' },
    { id: 'ich', label: 'Ich', icon: 'user' }
  ];
  let tab = 'heute';
  const stack = [];
  const closeAll = () => stack.slice().reverse().forEach(o => o.close());

  function shell() {
    document.body.innerHTML = `
      <main id="view" tabindex="-1"></main>
      <nav id="tabs" aria-label="Bereiche">${TABS.map(t => `<button data-tab="${t.id}" aria-label="${t.label}">${icon(t.icon)}<span>${t.label}</span></button>`).join('')}</nav>`;
    $('#tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) go(b.dataset.tab); });
    window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (TABS.some(t => t.id === h) && h !== tab) go(h, true); });
    const h = location.hash.slice(1);
    go(TABS.some(t => t.id === h) ? h : 'heute', true);
  }
  function go(id, fromHash) {
    tab = id;
    if (!fromHash) { try { history.replaceState(null, '', '#' + id); } catch (e) { location.hash = id; } }
    $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === id));
    render();
    $('#view').scrollTop = 0;
    window.scrollTo(0, 0);
  }
  function render() {
    // frisches Element, damit sich Event-Listener nicht stapeln
    const old = $('#view'), v = old.cloneNode(false);
    let html = '', bad = null;
    try { html = VIEWS[tab](); } catch (e) { bad = e; console.error(e); html = rescueHTML(e); }
    v.innerHTML = html;
    old.replaceWith(v);
    if (bad) bindRescue(v); else if (BIND[tab]) BIND[tab](v);
  }
  // Notfall: Statt einer leeren Seite gibt es den Fortschritt als Datei und den Weg zurück zu einer Kopie
  function rescueHTML(e) {
    return `<header class="top"><h1>Hier klemmt etwas</h1></header><section class="pad rescue"><p>GuitarPal kann diese Seite gerade nicht anzeigen. Dein Fortschritt ist noch da.</p>
      <div class="datal"><button class="tool" data-rfile>${icon('share')}<span><b>Fortschritt als Datei sichern</b><small>Am besten zuerst</small></span></button>
      <button class="tool" data-rsnap>${icon('restart')}<span><b>Frühere Stände</b><small>Zurück zu einer automatischen Kopie</small></span></button>
      <button class="tool" data-rload>${icon('loop')}<span><b>Neu laden</b><small>Holt auch die neueste Version</small></span></button></div>
      <p class="note small">${esc(String((e && e.message) || e))} · v${VERSION}</p></section>`;
  }
  function bindRescue(v) {
    v.addEventListener('click', e => {
      if (e.target.closest('[data-rfile]')) { let raw = ''; try { raw = LS.getItem(KEY) || JSON.stringify(st); } catch (x) { raw = JSON.stringify(st); } fileOut(`GuitarPal-Stand-${dayKey()}.json`, raw, 'application/json', () => U.toast('Gesichert.', 'good')); }
      if (e.target.closest('[data-rsnap]')) openSnaps();
      if (e.target.closest('[data-rload]')) location.reload();
    });
  }

  function overlay(cls, html, opts = {}) {
    const el = document.createElement('section');
    el.className = 'ov ' + cls;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.innerHTML = html;
    document.body.appendChild(el);
    document.body.classList.add('has-ov');
    requestAnimationFrame(() => el.classList.add('in'));
    const o = {
      el, practice: !!opts.practice, cleanups: [],
      add(fn) { this.cleanups.push(fn); },
      close() {
        if (this.closed) return;
        this.closed = true;
        this.cleanups.forEach(fn => { try { fn(); } catch (e) { console.warn(e); } });
        const i = stack.indexOf(this);
        if (i >= 0) stack.splice(i, 1);
        el.classList.remove('in');
        setTimeout(() => el.remove(), 220);
        if (!stack.length) document.body.classList.remove('has-ov');
        if (!stack.some(x => x.practice)) { A.stopMic(5000); A.wantAwake = false; A.keepAwake(false); }
        if (opts.onClose) opts.onClose();
        render();
      }
    };
    stack.push(o);
    if (o.practice) { A.cancelStop(); A.wantAwake = true; A.keepAwake(true); }
    el.addEventListener('click', e => { if (e.target.closest('[data-close]')) o.close(); });
    return o;
  }
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && stack.length) stack[stack.length - 1].close(); });

  /* ================= Mikrofon-Freigabe ================= */
  let micLost = false;
  A.lost = () => {
    micLost = true;
    notify('Das Mikrofon wurde unterbrochen. Tipp einmal auf den Bildschirm, dann geht es weiter.', 'bad');
    document.dispatchEvent(new CustomEvent('gt-miclost'));
  };
  // iOS: Audio und Mikro nach einer Unterbrechung beim nächsten Tippen wieder starten; :active-Zustände aktivieren
  document.addEventListener('touchstart', () => {}, { passive: true });
  document.addEventListener('pointerdown', () => {
    if (A.ctx && A.ctx.state !== 'running') A.ctx.resume().catch(() => {});
    if (micLost && !A.on && stack.some(x => x.practice)) { micLost = false; A.startMic().then(() => U.toast('Mikrofon läuft wieder', 'good')).catch(() => { micLost = true; }); }
  }, { passive: true });
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function micGate(box, ready, o = {}) {
    if (A.on && A.det) { A.cancelStop(); ready(); return; }
    // kompakt im Player: eine Zeile statt einer ganzen Seite
    if (o.mini) box.innerHTML = `<div class="gate mini">${icon('mic')}<span>Die App hört über das Mikro zu, nur auf deinem Gerät.</span><button class="btn primary" data-mic>Mikrofon starten</button><p class="err" hidden></p></div>`;
    else box.innerHTML = `
      <div class="gate">
        <div class="gate-ic">${icon('mic')}</div>
        <h3>Mikrofon an</h3>
        <p>Die App hört deiner Gitarre zu. Alles wird nur auf deinem Gerät ausgewertet, nichts wird gesendet. Ein Anschlag wird nur gespeichert, wenn du „Das war richtig“ tippst, und auch dann nur hier.</p>
        <button class="btn primary big" data-mic>Mikrofon starten</button>
        ${IOS ? '<p class="note small">Klingt die Band danach leiser? Einfach die Lauter-Taste drücken. iOS merkt sich die Lautstärke, solange das Mikro läuft.</p>' : ''}
        <p class="err" hidden></p>
      </div>`;
    $('[data-mic]', box).addEventListener('click', async () => {
      A.unlock();
      const err = $('.err', box);
      try { await A.startMic(); ready(); }
      catch (e) {
        err.hidden = false;
        err.textContent = (e && e.name === 'NotAllowedError')
          ? 'Kein Zugriff aufs Mikrofon. Erlaube es unter Einstellungen › Safari › Mikrofon (bzw. bei der Website) und lade neu.'
          : 'Mikrofon nicht verfügbar. Die App muss über https laufen (nicht als Datei) und braucht ein Mikrofon.';
      }
    });
  }
  function meterHTML() { return '<div class="meter" aria-hidden="true"><i></i></div>'; }

  /* ---------- Klang-Check: Klingt jede Saite des Griffs? ----------
     Nach einem erkannten Griff 0,3 s Klang abwarten und die Saiten einzeln schätzen. Dieselbe Saite muss zweimal
     hintereinander stumpf klingen, bevor GuitarPal sie meldet: Einzelne Anschläge täuschen zu oft. */
  const KACC = { 1: 'Zeigefinger', 2: 'Mittelfinger', 3: 'Ringfinger', 4: 'kleinen Finger', 5: 'Daumen' };
  function klangTip(sym, str) {
    const sh = T.shapeFor(sym);
    if (!sh) return '';
    const f = sh.f[str], g = sh.g || [];
    if (f > 0) return `Die ${U.SN[str]} klingt stumpf. Drück den ${KACC[g[str]] || 'Finger'} im ${f}. Bund fester, mit der Kuppe direkt hinter dem Bundstäbchen.`;
    // Eine leere Saite dämpft meist der Finger, der auf der nächsttieferen Saite greift und flach daraufliegt
    let nb = -1;
    for (let k = str - 1; k >= 0; k--) if (sh.f[k] > 0) { nb = k; break; }
    const who = nb >= 0 && g[nb] ? `Wahrscheinlich liegt dein ${U.FN[g[nb]]} von der ${U.SN[nb]} daran.` : 'Ein Finger liegt daran.';
    return `Die leere ${U.SN[str]} klingt stumpf. ${who} Stell die Finger steiler, wie kleine Bögen.`;
  }
  // Liegt ein anderes Fenster über diesem Element? Dann darf die Übung darunter nicht mithören.
  const covered = el => { const t = stack[stack.length - 1]; return !!t && !t.el.contains(el); };
  // Kam zwischen den Samples a und b ein neuer echter Anschlag? (Schlagzeug aus dem Lautsprecher zählt nicht)
  const strumBetween = (det, a, b) => det.onsets.some(x => x.frame > a && x.frame < b && R.strumIsReal(det, x, 9, true));

  /* ---------- Verstimmte Saite erkannt ----------
     Hört bei jedem Griff mit. Liegt eine leere Saite zweimal hintereinander ähnlich weit daneben, erscheint eine Leiste. */
  const TW = new R.TuneWatch(), tuneTold = new Set();
  function tunePush(frame, sym, capo) {      // true, sobald genug Klang da war (oder nichts mehr kommt)
    const det = A.det, sr = det.sr;
    if (det.total - frame > 1.6 * sr) return true;
    const r = R.stringTune(det, frame, sym, capo);
    if (!r) return false;
    if (!strumBetween(det, frame + 0.06 * sr, frame + 0.42 * sr)) { const hit = TW.push(r); if (hit && !tuneTold.has(hit.s)) tuneBar(hit); }
    return true;
  }
  function tuneAfter(frame, sym, capo) {
    if (!A.det || frame === null || frame === undefined) return;
    const det = A.det, id = setInterval(() => {
      let end = true;
      try { end = det !== A.det || !stack.length || tunePush(frame, sym, capo); } catch (e) { /* */ }
      if (end) clearInterval(id);
    }, 70);
  }
  function tuneBar(hit) {
    const o = stack[stack.length - 1];
    if (!o || $('.tunebar', o.el)) return;
    tuneTold.add(hit.s);
    const b = document.createElement('div');
    b.className = 'tunebar'; b.setAttribute('role', 'status');
    b.innerHTML = `<span>Die <b>${U.SN[hit.s]}</b> klingt verstimmt, rund ${Math.abs(Math.round(hit.c))} Cent zu ${hit.c < 0 ? 'tief' : 'hoch'}.</span><button class="btn primary" data-tunego>${icon('tuner')}Stimmen</button><button class="icon-btn" data-tunex aria-label="Ausblenden">${icon('close')}</button>`;
    o.el.appendChild(b);
    b.addEventListener('click', e => {
      e.stopPropagation();
      if (e.target.closest('[data-tunex]')) b.remove();
      if (e.target.closest('[data-tunego]')) { b.remove(); document.dispatchEvent(new CustomEvent('gt-pause')); openStimm(null, false, hit.s); }
    });
    setTimeout(() => b.remove(), 14000);
  }
  // Was die letzten Griffe über die Stimmung verraten: größte Abweichung und wie viele Saiten gemessen sind
  const tuneState = () => { const v = Object.entries(TW.prev); return { n: v.length, worst: v.reduce((a, [k, c]) => (Math.abs(c) > Math.abs(a.c) ? { s: +k, c } : a), { s: -1, c: 0 }) }; };

  /* ---------- „Das war richtig“ ----------
     Hat GuitarPal einen richtigen Griff nicht erkannt, sagt man es mit einem Tipp: Der Anschlag zählt, und knapp zwei
     Sekunden Klang bleiben auf dem Gerät. Unter „Ich“ lassen sie sich als Datei teilen und damit die Erkennung verbessern. */
  const RIGHT = '<button class="lnk rightb" data-right hidden>Das war richtig</button>';
  let clipN = 0;
  BK.clips.count().then(n => { clipN = n; }, () => {});
  function rightHelper(box, onRight) {
    const el = $('[data-right]', box);
    let cur = null, tm = 0, tg = 0;
    const grab = c => {
      const det = A.det;
      if (c.pcm || !det) return;
      const from = c.frame - Math.round(0.2 * det.sr), end = Math.min(det.total, c.frame + Math.round(1.6 * det.sr));
      if (det.total - from > det.size || end <= from) return;
      const f = det.copy(new Float32Array(end - from), end), p = new Int16Array(f.length);
      for (let i = 0; i < f.length; i++) p[i] = Math.max(-1, Math.min(1, f[i])) * 32767;
      c.pcm = p; c.sr = det.sr;
    };
    const hide = () => { cur = null; clearTimeout(tm); clearTimeout(tg); if (el) el.hidden = true; };
    if (el) el.addEventListener('click', () => { const c = cur; if (!c) return; grab(c); hide(); saveClip(c); onRight(); });
    return {
      hide,
      // bei jedem „wrong“ aufrufen; ein neuer Anschlag ersetzt den alten
      wrong(chk, sym, capo, where) {
        const det = A.det;
        if (!el || !chk.onset || !det || (cur && cur.frame === chk.onset.frame)) return;
        const c = cur = { frame: chk.onset.frame, sym, capo, where, hint: chk.hint ? chk.hint.name : null, missing: chk.missing === undefined ? null : chk.missing };
        el.hidden = false;
        clearTimeout(tm); clearTimeout(tg);
        tg = setTimeout(() => grab(c), Math.max(0, 1650 - 1000 * (det.total - c.frame) / det.sr));
        tm = setTimeout(hide, 12000);
      }
    };
  }
  function saveClip(c) {
    st.right[c.sym] = (st.right[c.sym] || 0) + 1;
    const n = st.right[c.sym], cal = n >= 3;
    if (cal) st.right[c.sym] = 0;
    save();
    const say = () => U.toast(cal ? `${U.cn(c.sym)} hat GuitarPal jetzt dreimal überhört. Miss unter „Werkzeuge“ deine Gitarre ein, dann wird es besser.` : 'Gezählt. Der Klang bleibt nur auf deinem Gerät.');
    if (!c.pcm) return say();
    const meta = { at: Date.now(), griff: c.sym, kapo: c.capo, gehoert: c.hint, fehlt: c.missing, wo: c.where, sens: st.settings.sens, stimmung: A.det ? A.det.tune : 0, eingemessen: !!st.calib, version: VERSION, geraet: BK.device() };
    BK.clips.add(meta, c.sr, c.pcm).then(k => { clipN = k; }, () => {});
    say();
  }
  function clipsOut() {
    BK.clips.all().then(list => {
      if (!list.length) return U.toast('Noch keine Aufnahmen gespeichert.');
      const nm = (x, i) => `${String(i + 1).padStart(2, '0')}_${String(x.meta.griff).replace('*', '-mini').replace('/', '-')}.wav`;
      const files = [{ name: 'liste.json', data: JSON.stringify(list.map((x, i) => Object.assign({ datei: nm(x, i), sr: x.sr }, x.meta)), null, 1) }, ...list.map((x, i) => ({ name: nm(x, i), data: BK.wav(new Int16Array(x.pcm), x.sr) }))];
      const zip = BK.zip(files), o = overlay('sheet', `<div class="sheet-card"><h3>Aufnahmen teilen</h3><p>${list.length} ${list.length === 1 ? 'Anschlag' : 'Anschläge'}, die GuitarPal nicht erkannt hat, als ZIP-Datei mit kurzen Klängen und den Griff-Namen.</p>
        <div class="btnrow"><button class="btn" data-close>Abbrechen</button><button class="btn primary" data-ok>${icon('share')}Teilen</button></div></div>`);
      // Teilen braucht einen frischen Fingertipp, deshalb der Zwischenschritt
      $('[data-ok]', o.el).addEventListener('click', () => fileOut(`GuitarPal-Klaenge-${dayKey()}.zip`, zip, 'application/zip', () => { o.close(); U.toast('Fertig.', 'good'); }));
    }, () => U.toast('Die Aufnahmen lassen sich gerade nicht lesen.', 'bad'));
  }

  /* ---------- Klang mitzählen: pro Griff und Saite, wie oft sie stumpf war ---------- */
  function klangCount(stat, sym, r) {
    if (!r || r.silent || !r.notes.some(n => !r.unsure.includes(n.s))) return;
    const e = stat[sym] = stat[sym] || { n: 0, dead: {} };
    e.n++;
    for (const d of r.dead) e.dead[d] = (e.dead[d] || 0) + 1;
  }
  // Auffällig: mindestens dreimal und bei mindestens 40 % der Anschläge. Einzelne Fehlalarme (je Saite bis 16 % mit
  // Schlagzeug aus dem Lautsprecher) reichen dafür nicht.
  function klangBad(stat) {
    return Object.entries(stat).flatMap(([c, e]) => (e.n < 4 ? [] : Object.entries(e.dead).filter(([, k]) => k >= 3 && k / e.n >= 0.4).map(([d, k]) => ({ c, s: +d, k, n: e.n })))).sort((a, b) => b.k / b.n - a.k / a.n);
  }
  const klangN = stat => Object.values(stat).reduce((a, e) => a + e.n, 0);
  function klangLine(stat) {
    const bad = klangBad(stat);
    if (bad.length) return `<div class="kline bad"><div><b>Klang: ${U.cnH(bad[0].c)}</b><span>Die ${U.SN[bad[0].s]} klang bei ${bad[0].k} von ${bad[0].n} Anschlägen stumpf.</span><small>${esc(klangTip(bad[0].c, bad[0].s).replace(/^Die [^.]*klingt stumpf\. /, ''))}</small></div><button class="btn" data-ctest="${esc(bad[0].c)}">${icon('grid')}Üben</button></div>`;
    return klangN(stat) >= 8 ? `<p class="kline ok">${icon('check')}Deine Griffe klingen sauber.</p>` : '';
  }

  // Prüft den Anschlag ab Sample frame; cb({state, strings}, roh) einmal, sobald genug Klang da ist. Liefert eine Stopp-Funktion.
  function klangAfter(frame, sym, capo, kw, cb) {
    if (!A.det || frame === null || frame === undefined) return () => {};
    const t0 = performance.now();
    const id = setInterval(() => {
      let r = null;
      try { r = R.klang(A.det, frame, sym, capo); } catch (e) { clearInterval(id); return; }
      if (r) { clearInterval(id); if (!strumBetween(A.det, frame + 0.05 * A.det.sr, frame + 0.28 * A.det.sr)) cb(kw.push(r), r); }
      else if (performance.now() - t0 > 1500) clearInterval(id);
    }, 40);
    return () => clearInterval(id);
  }
  // Plakette unter dem Griff und stumpfe Saite im Griffbild. Liefert den Tipp (oder '')
  function klangShow(box, sym, v) {
    const k = $('.klang', box), svg = $('.bigdiag svg', box);
    const dead = v.state === 'dead' ? v.strings : [];
    if (svg && (dead.length || svg.querySelector('.fd-dead, .deadstr'))) svg.outerHTML = U.diagram(sym, { lefty: st.settings.lefty, dead });
    if (!k) return '';
    if (v.state === 'clean') { k.className = 'klang clean'; k.innerHTML = `${icon('check')}Klingt sauber`; return ''; }
    if (v.state === 'dead') { k.className = 'klang dead'; k.textContent = `Stumpf: ${dead.map(d => U.SN[d]).join(', ')}`; return klangTip(sym, dead[0]); }
    k.className = 'klang'; k.textContent = '';
    return '';
  }
  function updMeter(box) {
    const m = $('.meter i', box);
    if (!m || !A.det) return;
    const v = Math.max(0, Math.min(1, (A.det.peakLevel + 65) / 50));
    m.style.transform = `scaleX(${v.toFixed(3)})`;
  }

  /* ================= Ansichten ================= */
  const VIEWS = {}, BIND = {};

  // Hinweis auf „Heute“, was neu ist: alles seit dem zuletzt weggeklickten Hinweis, neuester zuerst.
  // Von älteren Versionen nur der erste Punkt, damit die Karte kurz bleibt.
  const NEWS = [
    { id: '0.19', title: 'Neu: Jedes YouTube-Video geht', btn: ['yt', 'music', 'Song aus YouTube'], items: [
      'Link einfügen, Video einmal laufen lassen, fertig. GuitarPal hört die Akkorde jetzt aus dem Video selbst heraus und lehnt keinen Link mehr ab.',
      'Das geht auch mit Songs, die nicht in der App sind: Unter „Songs“ wird aus jedem Video ein eigener Song mit Stufen und Song-Weg.',
      'Takt, Tempo und Kapo kommen aus dem Video. Ohne Kapo spielen geht unter „Ändern“.',
      'Old Habits ist berichtigt: Der Song läuft im Dreivierteltakt.'] },
    { id: '0.18', title: 'Neu: Country-Anschlag in kleinen Schritten, Videos ohne Mittippen', btn: ['groove', 'metro', 'Country-Anschlag üben'], items: [
      'Country-Anschlag: neun kleine Schritte. Erst nur der Daumen, dann nur die Finger, dann beides ohne Takt, in Zeitlupe und erst am Ende mit Griffwechsel.',
      'Das Tempo passt sich dir an: Klappt eine Runde, wird es etwas schneller, sonst langsamer. Jeden Tag gibt es davon eine kurze Runde im Training.',
      'GuitarPal hört, ob beim Boom nur die eine Saite klingt, und sagt dir, was am meisten bremst.',
      'Im Song hat der Bonus jetzt drei Stufen und beginnt in deinem Tempo.',
      'YouTube: Link einfügen, Video starten, fertig. GuitarPal hört beim ersten Abspielen mit und legt die Akkorde selbst über das Video.'] },
    { id: '0.17', title: 'Neu: Training, das zählt, und jeder Song sofort spielbar', btn: ['mine', 'star', 'Song mit deinen Griffen'], items: [
      'Dein Fortschritt ist gesichert: Vor diesem Update hat GuitarPal eine Kopie angelegt. Unter „Ich“ sicherst du ihn jetzt auch als Datei und führst iPhone und iPad zusammen.',
      'Das Training füllt dein Tagesziel und zählt als Übetag, auch wenn die Minuten nicht ganz reichen. Dafür sind die Tagesaufgaben weg.',
      'Nur deine Griffe: Griffe, die du noch nicht kannst, spielt die App. So geht fast jeder Song sofort.',
      'Stimm-Check vor dem Üben, und GuitarPal meldet verstimmte Saiten von selbst.',
      'Den Klang prüft GuitarPal jetzt auch beim Griffwechsel und in Songs. Hört es falsch, tippst du „Das war richtig“.',
      'Bonus-Etappe Country-Anschlag, und die Takte lassen sich am Original abgleichen (im Song unter „Mit dem Original“).'] },
    { id: '0.16', title: 'Neu: David Allan Coe, Eddie Rabbitt, Southern Nights', btn: ['coe', 'music', 'David-Allan-Coe-Songs'], items: [
      'Eigene Gruppe David Allan Coe: Willie, Waylon and Me, Cocaine Carolina, You Never Even Called Me by My Name, The Ride, Longhaired Redneck, Jack Daniel\'s, If You Please und Mona Lisa Lost Her Smile.',
      'Unter Klassiker: Drivin\' My Life Away und I Love a Rainy Night von Eddie Rabbitt, Southern Nights von Glen Campbell.',
      'Cocaine Carolina steht im Lernpfad nach G, C und D, Drivin\' My Life Away nach Bm7.'] },
    { id: '0.15', title: 'Neu: acht Songs von George Strait', btn: ['strait', 'music', 'George-Strait-Songs'], items: [
      'I Just Want to Dance with You, Troubadour, Ocean Front Property, Write This Down, Unwound, Love Without End, Amen, Carrying Your Love with Me und Heartland, jeweils mit Einstieg, Leicht und Original.',
      'Troubadour kommt im Lernpfad gleich nach Mini-C: nur Mini-G, Em und Mini-C, ganz ruhig.',
      'Unwound steht nach E-Dur im Pfad, I Just Want to Dance with You nach Fmaj7.'] },
    { id: '0.14', title: 'Neu: Songs im Lernpfad, Tempo, Einmessen', btn: ['calib', 'wave', 'Gitarre einmessen'], items: [
      'Der Lernpfad geht langsamer: ein neuer Griff pro Lektion und dazwischen echte Country-Songs mit genau diesen Griffen. „Weiter“ führt direkt zum Song.',
      'Sitzen die Wechsel noch nicht, kommt vor neuen Griffen erst ein Song zum Festigen.',
      'Griffwechsel üben in drei Runden: in Ruhe, zügiger, dann aus dem Kopf.',
      'Nach jedem Anschlag sagt GuitarPal, ob der Griff sauber klingt oder welche Saite stumpf ist.',
      'Tempo-Knopf oben rechts in jedem Song. Und unter Werkzeuge: Gitarre einmessen, damit die Erkennung deine Gitarre kennt.'] },
    { id: '0.13', title: 'Neu: Auf anderem Gerät von vorn beginnen', btn: ['handoff', 'qr', 'QR-Code zeigen'], items: [
      'Unter „Ich“ öffnest du GuitarPal per QR-Code oder AirDrop auf einem anderen Gerät. Dort beginnt der Kurs bei null, hier bleibt dein Fortschritt.',
      'Auf jedem Gerät kannst du den Kurs auch von vorn beginnen. Einstellungen und eigene Songs bleiben.'] },
    { id: '0.12', title: 'Neu: Hank Williams Jr.', btn: ['hank', 'music', 'Hank-Songs ansehen'], items: [
      'Zehn Songs von Hank Williams Jr., jeder in Stufen von Einstieg bis Original.',
      'Whiskey Bent and Hell Bound, Old Habits und Family Tradition sind Meilensteine im Lernpfad.'] },
    { id: '0.11', title: 'Neu: Genauere Erkennung und Timing', items: [
      'Griffe und Töne werden zuverlässiger erkannt, und beim Mitspielen zeigt eine Leiste nach jedem Anschlag: zu früh, genau oder zu spät.',
      'Fehlt ein Ton, sagt die App, auf welcher Saite.',
      'Im Ergebnis siehst du, wie viele Anschläge genau waren, mit einem Tipp dazu.'] }
  ];
  const vnum = x => String(x || '0').split('.').reduce((a, n) => a * 1000 + (+n || 0), 0);
  function newsCard() {
    const fresh = NEWS.filter(n => vnum(n.id) > vnum(st.news));
    if (!fresh.length) return '';
    // Ohne gemessene Latenz liegt die Timing-Leiste oft gleichmäßig daneben: dann direkt zum Messen
    const lat = !st.settings.latencyMeasured && fresh.some(n => n.id === '0.11');
    const items = fresh.flatMap((n, i) => i ? n.items.slice(0, 1) : n.items).concat(lat ? ['Miss einmal die Latenz, dann zeigt die Timing-Leiste genau an.'] : []);
    const btns = fresh.filter(n => n.btn).map(n => n.btn).concat(lat ? [['lat', 'headphones', 'Latenz messen']] : []);
    return `<article class="card news"><div class="newsh"><span class="kicker">${esc(fresh.length > 1 ? 'Neu in GuitarPal' : fresh[0].title)}</span><button class="icon-btn" data-newsx aria-label="Hinweis ausblenden">${icon('close')}</button></div>
      <ul>${items.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${btns.length ? `<div class="btnrow">${btns.map(([k, ic, l]) => `<button class="btn" data-newsgo="${k}">${icon(ic)}${esc(l)}</button>`).join('')}</div>` : ''}</article>`;
  }
  // Karte „Nur deine Griffe“: ein Song, der jetzt schon geht
  function mineCard(m) {
    const r = st.mine[m.base.id];
    return `<article class="card mcard">
      <span class="kicker">Nur deine Griffe</span>
      <div class="mcrow">${cover(m.base)}<div><h2>${esc(m.base.title)}</h2><p>${esc(m.base.artist || 'Eigener Song')}${m.song.lvLabel ? ` · ${esc(m.song.lvLabel)}` : ''}</p></div></div>
      <div class="mshare" role="img" aria-label="${pct(m.share)} spielst du selbst"><i style="width:${Math.round(m.share * 100)}%"></i></div>
      <p class="mst2">${m.share > 0.999 ? 'Alle Griffe sitzen: Du spielst den ganzen Song.' : `Du spielst <b>${pct(m.share)}</b>, ${U.cnList(m.miss.slice(0, 3))}${m.miss.length > 3 ? ' und mehr' : ''} übernimmt die App.`}${r && r.n ? ` Schon ${r.n}-mal gespielt.` : ''}</p>
      <div class="btnrow"><button class="btn" data-minenext>${icon('swap')}Anderer Song</button><button class="btn primary" data-mine="${esc(m.base.id)}">${icon('play')}Spielen</button></div>
    </article>`;
  }
  VIEWS.heute = () => {
    const goal = st.settings.goal, sec = todaySec(), pc = Math.min(1, sec / (goal * 60));
    const nn = nextNode(), nl = nn && nn.kind === 'lesson' ? allLessons().find(l => l.id === nn.id) : null, stk = streak(), lv = levelOf(st.xp);
    const nsong = nn && nn.kind === 'song' ? nodeSong(nn) : null, nsp = nsong ? pathState(nsong) : null;
    const known = knownChords(), wDone = !workoutPlan().next.length, mine = mineToday();
    const playable = DATA.SONGS.filter(s => s.group !== 'Übungen' && !bestMastered(s) && !(mine && mine.base.id === s.id) && songChords(curSong(s)).every(c => known.has(c))).slice(0, 3);
    const hour = new Date().getHours();
    const hi = hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Hallo' : 'Guten Abend';
    const r = 34, C = 2 * Math.PI * r;
    const ns = nextSong(), np = ns ? pathState(ns.song) : null, dayDone = dayOk(dayKey());
    return `
      <header class="hero">
        <div class="hero-top">
          <h1>${hi}!</h1>
          <div class="chips">
            <span class="chip fire" title="Tage in Folge geübt">${icon('flame')}${stk} ${stk === 1 ? 'Tag' : 'Tage'}</span>
            <span class="chip xp">${icon('star')}Stufe ${lv}</span>
          </div>
        </div>
        <div class="goal">
          <svg viewBox="0 0 80 80" class="ring" aria-hidden="true"><circle cx="40" cy="40" r="${r}" class="bg"/><circle cx="40" cy="40" r="${r}" class="fg" stroke-dasharray="${C}" stroke-dashoffset="${(C * (1 - (dayDone ? 1 : pc))).toFixed(1)}"/></svg>
          <div><b>${Math.floor(sec / 60)} von ${goal} Minuten</b><span>${pc >= 1 ? 'Tagesziel erreicht. Stark!' : dayDone ? 'Training geschafft, der Tag zählt' : 'Tagesziel heute'}</span></div>
        </div>
      </header>
      <section class="pad">${workoutCard()}${newsCard()}${backupCard()}<div class="home"><div class="hc">
        ${!wDone ? '' : nl ? `
        <article class="card next">
          <span class="kicker">Lernpfad · ${esc(nl.level.title)}</span>
          <h2>${esc(nl.title)}</h2>
          <p>${nl.min} Minuten · ${nl.steps.length} Schritte</p>
          <button class="btn primary big" data-lesson="${nl.id}">${icon('play')}Weiter lernen</button>
        </article>` : nsong && nsp ? `
        <article class="card next swcard">
          <span class="kicker">Lernpfad · ${nn.festigen ? 'Festigen' : 'Song-Station'}</span>
          <h2>${esc(nsong.title)}${nsong.lvLabel ? ` <span class="lvchip">${esc(nsong.lvLabel)}</span>` : ''}</h2>
          <p>${esc(nsong.artist || '')}${nsong.artist ? ' · ' : ''}${esc(nn.festigen ? nn.why : (nn.ms.why || 'Song-Station auf deinem Lernpfad'))}</p>
          <div class="swprog"><div class="bar"><i style="width:${Math.round(100 * nsp.done / nsp.total)}%"></i></div><b>${nsp.done}/${nsp.total}</b></div>
          <button class="btn primary big wide" data-sw="${esc(nsong.id)}" data-st="${nsp.cur}">${icon('play')}${nsp.cur >= 0 ? `Etappe ${nsp.cur + 1}: ${esc(nsp.stages[nsp.cur].title)}` : 'Song-Weg öffnen'}</button>
        </article>` : `<article class="card next"><span class="kicker">Lernpfad</span><h2>Alle Lektionen geschafft</h2><p>Level 4 mit Fingerpicking kommt bald. Bis dahin: Song-Wege!</p></article>`}
        ${wDone && ns && np && !(nsong && ns.song.id === nsong.id) ? `
        <article class="card swcard">
          <span class="kicker">${ns.goal ? 'Dein Song-Weg' : 'Dein nächster Song'}</span>
          <h2>${esc(ns.song.title)}${ns.song.lvLabel ? ` <span class="lvchip">${esc(ns.song.lvLabel)}</span>` : ''}</h2>
          <p>${esc(ns.song.artist || '')}${ns.song.artist ? ' · ' : ''}${esc(ns.reason)}</p>
          <div class="swprog"><div class="bar"><i style="width:${Math.round(100 * np.done / np.total)}%"></i></div><b>${np.done}/${np.total}</b></div>
          <button class="btn ${nl ? '' : 'primary '}big wide" data-sw="${esc(ns.song.id)}" data-st="${np.cur}">${icon(np.cur >= 0 ? 'play' : 'star')}${np.cur >= 0 ? `Etappe ${np.cur + 1}: ${esc(np.stages[np.cur].title)}` : 'Song-Weg ansehen'}</button>
        </article>` : ''}
        ${mine ? mineCard(mine) : ''}
        </div><div class="hc">
        <div class="quick four">
          <button data-warm>${icon('wave')}<span>Aufwärmen</span></button>
          <button data-tool="tuner">${icon('tuner')}<span>Stimmen</span></button>
          <button data-tool="chords">${icon('grid')}<span>Griffe</span></button>
          <button data-tool="change">${icon('swap')}<span>Wechsel</span></button>
        </div>
        </div></div>
        ${playable.length ? `<h3 class="sec">Hier sitzen schon alle Griffe</h3><div class="list">${playable.map(songRow).join('')}</div>` : ''}
        ${inTab() && !hasProgress() ? `<p class="hint">${icon('plus')} Tipp: In Safari auf „Teilen“ › „Zum Home-Bildschirm“ und von dort öffnen. Dann startet GuitarPal wie eine App, läuft auch offline, und dein Fortschritt ist sicherer.</p>` : ''}
      </section>`;
  };
  BIND.heute = v => {
    v.addEventListener('click', e => {
      if (e.target.closest('[data-workout]')) return startWorkout();
      if (e.target.closest('[data-bakout]')) return backupOut();
      if (e.target.closest('[data-baklater]')) { st.bak = Object.assign({}, st.bak, { later: Date.now() + 7 * 864e5 }); save(); return render(); }
      const nw = e.target.closest('[data-newsx],[data-newsgo]');
      if (nw) { st.news = NEWS[0].id; save(); render(); const g = nw.dataset.newsgo; if (g === 'lat') openTool('latency'); else if (g === 'calib') openTool('calib'); else if (g === 'handoff') openHandoff(); else if (g === 'groove') openGroove(); else if (g === 'yt') { songGroup = 'Alle'; songQuery = ''; go('songs'); } else if (g === 'mine') { const m = mineToday(); if (m) openMine(m.base.id); else go('songs'); } else if (g === 'hank' || g === 'strait' || g === 'coe') { songGroup = { hank: 'Hank Williams Jr.', strait: 'George Strait', coe: 'David Allan Coe' }[g]; songQuery = ''; go('songs'); } return; }
      if (e.target.closest('[data-minenext]')) { mineNext(); const y = window.scrollY; render(); window.scrollTo(0, y); return; }
      const mi = e.target.closest('[data-mine]'); if (mi) return openMine(mi.dataset.mine);
      const l = e.target.closest('[data-lesson]'); if (l) return openLesson(l.dataset.lesson);
      const w = e.target.closest('[data-sw]'); if (w) return openSongWeg(w.dataset.sw, +w.dataset.st);
      if (e.target.closest('[data-warm]')) return openWarmup();
      const t = e.target.closest('[data-tool]'); if (t) return openTool(t.dataset.tool);
      const s = e.target.closest('[data-song]'); if (s) return openSongWeg(s.dataset.song);
    });
  };

  function cover(s, size = 's') {
    let h = 7;
    for (const ch of String(s.baseId || s.id)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const h1 = h % 360, h2 = (h1 + 35 + (h >> 9) % 70) % 360;
    const words = String(s.title).replace(/\(.*?\)/g, '').replace(/^(the|a)\s+/i, '').split(/[\s-]+/).filter(w => /^[\p{L}\d]/u.test(w));
    const ini = words.slice(0, 2).map(w => w[0].toUpperCase()).join('') || '♪';
    return `<span class="cover ${size}" style="--h1:${h1};--h2:${h2}" aria-hidden="true"><b>${esc(ini)}</b></span>`;
  }
  function songRow(s) {
    const lv = curLevel(s), a = lvSong(s, lv), cs = songChords(a), known = knownChords(), d = difficulty(s), p = pathState(a), bm = bestMastered(s);
    const meta = [s.artist, s.year, s.key ? 'Tonart ' + s.key : '', a.capo ? 'Kapo ' + a.capo : ''].filter(Boolean).map(esc).join(' · ');
    const prog = bm ? `<span class="mst">${icon('star')}${bm.lv === 'orig' ? 'Gemeistert' : esc(AR.LABEL[bm.lv])}</span>` : p.done ? `<span class="sprog"><i style="width:${Math.round(100 * p.done / p.total)}%"></i></span><small class="sprt">${p.done}/${p.total}</small>` : '';
    return `<button class="row" data-song="${esc(s.id)}">${cover(s)}
      <span class="row-main"><b>${esc(s.title)}</b><small>${meta}</small>
      <span class="cchips">${lv !== 'orig' ? `<em class="lvt">${esc(AR.LABEL[lv])}</em>` : ''}${cs.slice(0, 9).map(c => `<i class="${known.has(c) ? 'k' : ''}">${U.cnH(c)}</i>`).join('')}${cs.length > 9 ? `<i>+${cs.length - 9}</i>` : ''}</span></span>
      <span class="row-end"><span class="diff d${d}" title="Was das Original verlangt">${DIFF[d]}</span>${prog}</span></button>`;
  }

  // Lernpfad: Lektionen und Song-Stationen als ein Weg
  function lessonIcon(ls) {
    const ts = ls.steps.map(x => x.t);
    if (ts.includes('song')) return 'music';
    if (ts.includes('tune') || ts.includes('notes')) return 'tuner';
    if (ts.includes('chord')) return 'grid';
    if (ts.includes('rhythm') || ts.includes('groove')) return 'metro';
    return 'path';
  }
  const PX = [26, 40, 63, 76, 70, 58, 36, 22];
  VIEWS.kurs = () => {
    const nn = nextNode(), all = pathList();
    let prevDone = true, html = '', lessonsDone = 0, lessonsAll = 0, songsDone = 0, songsAll = 0;
    for (const L of DATA.LEVELS) {
      if (L.soon) { html += `<div class="lvl soon"><div class="lvh"><h2>${esc(L.title)}</h2><p>${esc(L.sub)}</p><span class="soonb">${esc(L.soon)}</span></div></div>`; continue; }
      const nodes = [];
      for (const pn of all.filter(x => x.L === L)) {
        if (pn.kind === 'lesson') {
          // Festigen-Song steht direkt vor der Lektion, für die er gedacht ist
          if (nn && nn.festigen && nn.before === pn.id) {
            const fs = findSong(nn.id), fp = fs ? pathState(fs) : null;
            if (fs) nodes.push({ kind: 'song', fest: true, id: nn.id, title: fs.title, meta: `${fs.artist || 'Song'} · ${fs.lvLabel || 'Original'}`, done: false, locked: false, cur: true, open: !!fp && fp.done > 0, prog: fp ? fp.done / Math.max(1, fp.total) : 0, ic: 'star' });
          }
          const ls = pn.lesson, sl = st.lessons[ls.id], done = !!(sl && sl.stars > 0), locked = !done && !prevDone;
          lessonsAll++; if (done) lessonsDone++;
          nodes.push({ kind: 'lesson', id: ls.id, title: ls.title, meta: `${ls.min} Min`, stars: sl ? sl.stars : 0, done, locked, cur: !!(nn && nn.kind === 'lesson' && nn.id === ls.id), ic: lessonIcon(ls) });
          prevDone = done;
        } else {
          const song = stationSong(pn.ms);
          if (!song) continue;
          const done = stationDone(pn.ms), locked = !done && !prevDone, pr = pathState(song);
          const li = pr.stages.findIndex(x => x.id === 'langsam'), goalN = li >= 0 ? li + 1 : pr.total;
          const got = pr.stages.slice(0, goalN).filter(x => x.passed).length;
          songsAll++; if (done) songsDone++;
          nodes.push({ kind: 'song', id: stationKey(pn.ms), title: song.title, meta: done ? (bestMastered(baseOf(song)) ? 'Gemeistert' : `Geschafft · ${song.lvLabel || 'Original'}`) : `${song.artist || 'Song'} · ${song.lvLabel || 'Original'}${got ? ` · ${got} von ${goalN}` : ''}`, done, locked, cur: !!(nn && nn.kind === 'song' && !nn.festigen && nn.id === stationKey(pn.ms)), open: !done && got > 0, prog: got / goalN, ic: 'star', why: pn.ms.why });
          prevDone = done;
        }
      }
      const doneN = L.lessons.filter(l => lessonDone(l.id)).length;
      const ROW = 92, H = nodes.length * ROW + 20;
      const pts = nodes.map((n, k) => [PX[k % PX.length], k * ROW + 46]);
      const curve = arr => arr.map((pt, k) => (k ? `C ${arr[k - 1][0]} ${arr[k - 1][1] + ROW / 2} ${pt[0]} ${pt[1] - ROW / 2} ${pt[0]} ${pt[1]}` : `M ${pt[0]} ${pt[1]}`)).join(' ');
      let reach = nodes.findIndex(n => !n.done);
      if (reach < 0) reach = nodes.length - 1;
      const nS = nodes.filter(n => n.kind === 'song' && !n.fest).length;
      html += `<div class="lvl"><div class="lvh"><h2>${esc(L.title)}</h2><p>${esc(L.sub)}</p>
          <div class="lvbar"><i style="width:${Math.round(100 * doneN / Math.max(1, L.lessons.length))}%"></i></div><small>${doneN} von ${L.lessons.length} Lektionen · ${nS} Songs</small></div>
        <div class="pathbox" style="height:${H}px">
          <svg class="pline" viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${curve(pts)}" class="pl-all"/>${reach > 0 ? `<path d="${curve(pts.slice(0, reach + 1))}" class="pl-done"/>` : ''}</svg>
          ${nodes.map((n, k) => {
            const [x, y] = pts[k];
            const cls = ['pn', n.kind, n.fest ? 'fest' : '', n.done ? 'done' : '', n.locked ? 'locked' : '', n.cur ? 'cur' : '', n.open ? 'open' : '', x >= 50 ? 'r' : ''].filter(Boolean).join(' ');
            return `<button class="${cls}" style="left:${x}%;top:${y}px;--p:${Math.round((n.prog || 0) * 100)}%" ${n.kind === 'lesson' ? `data-lesson="${esc(n.id)}"` : `data-sw="${esc(n.id)}"`}>
              <span class="pc">${icon(n.locked ? 'lock' : n.done ? 'check' : n.ic)}</span>
              <span class="pt">${n.kind === 'song' ? `<em>${n.fest ? 'Festigen' : 'Song'}</em>` : ''}<b>${esc(n.title)}</b><small>${esc(n.meta)}</small>${n.kind === 'lesson' && n.done ? U.stars(n.stars) : ''}</span>
              ${n.cur ? `<span class="pgo">${n.kind === 'song' ? 'Spielen' : 'Start'}</span>` : ''}</button>`;
          }).join('')}
        </div></div>`;
    }
    const sk = skills();
    return `<header class="top"><h1>Lernpfad</h1><p>Zwischen den Lektionen spielst du echte Country-Songs mit den Griffen, die du gerade gelernt hast. Sitzt ein Song langsam im Takt, geht es weiter. ${lessonsDone} von ${lessonsAll} Lektionen, ${songsDone} von ${songsAll} Songs.</p>
      <div class="skrow">${sk.map(k => `<span><b>${k.lv}</b>${esc(k.name)}</span>`).join('')}</div></header>
      <section class="pad">${csCard()}${html}</section>`;
  };
  BIND.kurs = v => v.addEventListener('click', e => {
    if (e.target.closest('[data-tool="groove"]')) return openGroove();
    const w = e.target.closest('[data-sw]');
    if (w) {
      if (w.classList.contains('locked')) return confirmSheet('Song noch gesperrt', 'Dieser Song braucht die Griffe aus der Lektion davor. Du kannst seinen Song-Weg trotzdem öffnen.', 'Trotzdem öffnen', () => openSongWeg(w.dataset.sw));
      return openSongWeg(w.dataset.sw);
    }
    const l = e.target.closest('[data-lesson]');
    if (!l) return;
    if (l.classList.contains('locked')) {
      confirmSheet('Lektion überspringen?', 'Davor kommt noch eine Lektion oder ein Song. Mit den Songs dazwischen sitzen die Griffe besser. Du kannst die Lektion trotzdem starten.', 'Trotzdem starten', () => openLesson(l.dataset.lesson));
    } else openLesson(l.dataset.lesson);
  });

  let songGroup = 'Alle';
  let songQuery = '';
  VIEWS.songs = () => {
    const groups = ['Alle', ...DATA.GROUPS, 'Meine Songs'];
    const chips = `<div class="chiprow" role="tablist">${groups.map(g => `<button data-g="${esc(g)}" class="${g === songGroup ? 'on' : ''}">${esc(g)}${g === 'Meine Songs' ? ` (${st.songs.length})` : ''}</button>`).join('')}</div>`;
    const body = songsBody();
    const search = songGroup === 'Meine Songs' ? '' : `<div class="ssearch">${icon('music')}<input type="search" value="${esc(songQuery)}" placeholder="Song oder Interpret suchen" aria-label="Song suchen" autocomplete="off" autocapitalize="off" spellcheck="false"></div>`;
    return `<header class="top"><h1>Songs</h1>${chips}</header><section class="pad">${search}<div class="sbody">${body}</div></section>`;
  };
  function songsBody() {
    let body;
    if (songGroup === 'Meine Songs') {
      body = `${ytNew()}<button class="btn big wide" data-import>${icon('plus')}Song als Akkord-Sheet einfügen</button>
        ${st.songs.length ? `<div class="list">${st.songs.map(s => `<div class="rowwrap">${songRow(s)}<button class="icon-btn" data-del="${esc(s.id)}" aria-label="${esc(s.title)} löschen">${icon('trash')}</button></div>`).join('')}</div>`
        : `<div class="empty"><p>Hier landen deine eigenen Songs. Füg oben einen YouTube-Link ein oder kopier das Akkord-Sheet eines Songs, etwa von Ultimate Guitar, und füg es ein. Teile wie [Verse] und die Kapo-Angabe werden erkannt, die Akkorde stehen dann über deinem Text.</p></div>`}`;
    } else if (songQuery.trim()) {
      body = songSearchHTML();
    } else {
      const list = DATA.SONGS.filter(x => songGroup === 'Alle' || x.group === songGroup || (songGroup === 'Country Mix' && x.mix));
      const by = DATA.GROUPS.map(g => [g, list.filter(x => x.group === g)]).filter(([, l]) => l.length);
      body = `<p class="note">${songGroup === 'Country Mix' ? 'Songs aus deiner Playlist „Country Mix“. ' : ''}Jeder Song hat bis zu vier Stufen: Einstieg mit Mini-Griffen, Leicht, Mittel und Original. Zu jeder Stufe gehört ein Song-Weg. Grün = Griff sitzt schon.</p>` +
        by.map(([g, l]) => `${songGroup === 'Alle' ? `<h3 class="sec">${esc(g)}</h3>` : ''}<div class="list">${l.map(songRow).join('')}</div>`).join('');
      if (songGroup === 'Alle' || songGroup === 'Country Mix') body = (songGroup === 'Alle' ? ytNew() : '') + forYouHTML(songGroup) + body;
    }
    return body;
  }
  const ytNew = () => `<div class="ytnew"><h3>${icon('music')}Song aus YouTube</h3><p class="note">Link einfügen, Video einmal laufen lassen. GuitarPal hört die Akkorde heraus und macht daraus einen Song für dich.</p>${linkBox()}</div>`;
  // „Für dich": jetzt spielbare Songs zuerst (in der empfohlenen Stufe), sonst die mit den wenigsten neuen Griffen
  function forYouHTML(group) {
    const known = knownChords();
    const pool = DATA.SONGS.filter(x => x.group !== 'Übungen' && !bestMastered(x) && (group !== 'Country Mix' || x.group === 'Country Mix' || x.mix))
      .map(x => { const a = curSong(x); return { x, a, miss: songChords(a).filter(c => !known.has(c)).length, fav: x.group === 'Country Mix' || x.mix ? 2 : FAV.includes(x.group) ? 1 : 0 }; })
      .sort((p, q) => p.miss - q.miss || q.fav - p.fav);
    const now = pool.filter(o => !o.miss), pick = (now.length >= 3 ? now : pool).slice(0, 10);
    const part = mineList(60).filter(m => m.share < 0.999 && (group !== 'Country Mix' || m.base.group === 'Country Mix' || m.base.mix)).slice(0, 10);
    const mineH = part.length < 2 ? '' : `<h3 class="sec">Sofort spielen: nur deine Griffe</h3><p class="note">Griffe, die du noch nicht kannst, spielt die App.</p>
      <div class="hscroll fy">${part.map(m => `<button class="scard" data-mine="${esc(m.base.id)}">${cover(m.base, 'm')}<b>${esc(m.base.title)}</b><small>${esc(m.base.artist || '')}</small><span class="sctag">Du spielst ${pct(m.share)}</span></button>`).join('')}</div>`;
    if (!pick.length || (mineH && now.length < 3)) return mineH;
    return mineH + `<h3 class="sec">${now.length >= 3 ? 'Für dich: jetzt spielbar' : 'Für dich: fast spielbar'}</h3>
      <div class="hscroll fy">${pick.map(o => `<button class="scard" data-song="${esc(o.x.id)}">${cover(o.x, 'm')}<b>${esc(o.x.title)}</b><small>${esc(o.x.artist || '')}</small><span class="sctag">${o.a.lvLabel ? esc(o.a.lvLabel) : 'Original'}${o.miss ? ` · ${o.miss} neu` : ''}</span></button>`).join('')}</div>`;
  }
  function songSearchHTML() {
    const q = songQuery.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
    const hits = [...DATA.SONGS, ...st.songs].filter(x => x.group !== 'Übungen' && (norm(x.title).includes(q) || norm(x.artist).includes(q)));
    return hits.length ? `<div class="list">${hits.map(songRow).join('')}</div>` : `<div class="empty"><p>Kein Song gefunden. Eigene Songs fügst du unter „Meine Songs“ als Akkord-Sheet ein.</p></div>`;
  }
  BIND.songs = v => {
    // Gewählte Gruppe sichtbar machen (z. B. „Hank Williams Jr.“ ganz rechts in der Chip-Leiste)
    const chip = v.querySelector('.chiprow button.on'), row = chip && chip.parentElement;
    if (row && chip.offsetLeft + chip.offsetWidth > row.clientWidth) row.scrollLeft = chip.offsetLeft - (row.clientWidth - chip.offsetWidth) / 2;
    bindLink(v, id => { const i = $('.ytlink input', v); if (i) i.value = ''; openVideoSong(id); });
    v.addEventListener('input', e => {
      if (!e.target.matches('.ssearch input')) return;
      songQuery = e.target.value;
      const b = $('.sbody', v);
      if (b) b.innerHTML = songsBody();
    });
    v.addEventListener('click', e => {
    const t = e.target.closest('[data-g]'); if (t) { songGroup = t.dataset.g; render(); return; }
    if (e.target.closest('[data-import]')) return openImport();
    const d = e.target.closest('[data-del]');
    if (d) {
      const s = st.songs.find(x => x.id === d.dataset.del);
      return confirmSheet('Song löschen?', `„${s.title}“ wird von diesem Gerät entfernt.`, 'Löschen', () => { st.songs = st.songs.filter(x => x !== s); if (s.source === 'video') delete st.yt[s.id]; save(true); render(); });
    }
    const mi = e.target.closest('[data-mine]'); if (mi) return openMine(mi.dataset.mine);
    const s = e.target.closest('[data-song]'); if (s) openSongWeg(s.dataset.song);
    });
  };

  VIEWS.werkzeuge = () => `<header class="top"><h1>Werkzeuge</h1></header>
    <section class="pad tools">
      ${[['tuner', 'tuner', 'Stimmen', 'Saite für Saite, in einer halben Minute. Auch als freies Stimmgerät'],
         ['griffe', 'star', 'Meine Griffe', 'Was sitzt und was du heute wiederholen solltest'],
         ['chords', 'grid', 'Griff-Bibliothek', 'Alle Griffe zum Anhören und Testen'],
         ['groove', 'metro', 'Country-Anschlag', 'Boom-Chick in kleinen Schritten, mit wachsendem Tempo'],
         ['change', 'swap', 'Wechsel-Training', 'Eine Minute, zwei Akkorde, so viele Wechsel wie möglich'],
         ['metro', 'metro', 'Metronom', 'Tempo, Takt und Tap-Tempo'],
         ['latency', 'headphones', 'Latenz messen', 'Für genaues Timing, besonders mit AirPods'],
         ['calib', 'wave', 'Gitarre einmessen', 'Deine Gitarre, dein Raum: GuitarPal lernt deinen Klang']]
        .map(([id, ic, t, d]) => `<button class="tool" data-tool="${id}">${icon(ic)}<span><b>${t}</b><small>${d}</small></span></button>`).join('')}
    </section>`;
  BIND.werkzeuge = v => v.addEventListener('click', e => { const t = e.target.closest('[data-tool]'); if (t) openTool(t.dataset.tool); });

  function weekBars() {
    const goal = st.settings.goal, DN = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'];
    const w = [...Array(7)].map((_, k) => { const d = new Date(); d.setDate(d.getDate() - (6 - k)); return { n: DN[d.getDay()], m: Math.floor((st.days[dayKey(d)] || 0) / 60), ok: dayOk(dayKey(d)), today: k === 6 }; });
    const mx = Math.max(goal, ...w.map(x => x.m));
    return w.map(x => `<div class="wd${x.ok ? ' ok' : ''}${x.today ? ' today' : ''}" title="${x.m} Minuten"><b>${x.m || ''}</b><div class="wb"><i style="height:${Math.max(3, Math.round(100 * x.m / mx))}%"></i></div><span>${x.n}</span></div>`).join('') +
      `<p class="wgoal">${w.filter(x => x.ok).length} von 7 Tagen geschafft. Ein Tag zählt ab ${goal} Minuten oder mit einem ganzen Training.</p>`;
  }
  VIEWS.ich = () => {
    const s = st.settings, lv = levelOf(st.xp), next = xpFor(lv + 1), prev = xpFor(lv);
    const total = Object.values(st.days).reduce((a, b) => a + b, 0);
    return `<header class="top"><h1>Ich</h1></header>
    <section class="pad">
      <div class="stats">
        <div><b>${lv}</b><span>Stufe</span></div>
        <div><b>${st.xp}</b><span>XP · noch ${next - st.xp} bis Stufe ${lv + 1}</span></div>
        <div><b>${Math.round(total / 60)}</b><span>Minuten geübt</span></div>
        <div><b>${bestStreak()}</b><span>längste Streak</span></div>
      </div>
      <div class="xpbar"><i style="width:${Math.round(100 * (st.xp - prev) / (next - prev))}%"></i></div>
      <h3 class="sec">Diese Woche</h3>
      <div class="week">${weekBars()}</div>
      <h3 class="sec">Fähigkeiten</h3>
      <div class="skills">${skills().map(k => `<div class="sk"><div class="skh"><b>${esc(k.name)}</b><span>Stufe ${k.lv}</span></div><div class="skbar"><i style="width:${k.lv * 10}%"></i></div><small>${esc(k.info)}</small></div>`).join('')}</div>
      <button class="tool mychords" data-mychords>${icon('star')}<span><b>Meine Griffe</b><small>${(() => { const n = revDueCount(); return n ? `${n} ${n === 1 ? 'Wiederholung' : 'Wiederholungen'} heute fällig` : 'Wie sicher jeder Griff und Wechsel sitzt'; })()}</small></span></button>
      <h3 class="sec">Abzeichen <small class="cnt">${BADGES.filter(b => st.badges[b.id]).length} von ${BADGES.length}</small></h3>
      <div class="badges">${BADGES.map(b => `<div class="bd${st.badges[b.id] ? ' on' : ''}"><span class="bi">${icon(st.badges[b.id] ? b.ic : 'lock')}</span><b>${esc(b.name)}</b><small>${esc(b.text)}</small></div>`).join('')}</div>
      <h3 class="sec">Einstellungen</h3>
      <div class="form">
        <label class="fl">Tagesziel <output>${s.goal} Min</output><input type="range" min="5" max="60" step="5" value="${s.goal}" data-set="goal"></label>
        <label class="fl">Erkennung <output>${s.sens < 0.9 ? 'streng' : s.sens > 1.1 ? 'locker' : 'normal'}</output><input type="range" min="0.6" max="1.4" step="0.1" value="${s.sens}" data-set="sens"></label>
        <label class="fl">Latenz <output>${Math.round(s.latency * 1000)} ms${s.latencyMeasured ? ' (gemessen)' : ''}</output><input type="range" min="0" max="0.4" step="0.005" value="${s.latency}" data-set="latency"></label>
        <div class="btnrow left"><button class="btn" data-tool="latency">${icon('headphones')}Latenz messen</button><button class="btn" data-tool="calib">${icon('wave')}Gitarre einmessen</button></div>
        <p class="note small">${st.calib ? `Eingemessen am ${new Date(st.calib.at).toLocaleDateString('de-DE')}: ${Object.keys(st.calib.chords || {}).length} Griffe.` : 'Noch nicht eingemessen. Zwei Minuten, dann erkennt GuitarPal deine Gitarre besser.'}</p>
        ${clipN ? `<div class="clipb"><p class="note small">${clipN} ${clipN === 1 ? 'Anschlag' : 'Anschläge'} gespeichert, die GuitarPal überhört hat. Mit der Datei lässt sich die Erkennung verbessern.</p><div class="btnrow left"><button class="btn" data-clipsout>${icon('share')}Aufnahmen teilen</button><button class="btn ghost" data-clipsdel>${icon('trash')}Löschen</button></div></div>` : ''}
        <label class="tg"><input type="checkbox" data-set="headphones" ${s.headphones ? 'checked' : ''}><span>Ich übe mit Kopfhörern <small>Dann spielt die Band die Gitarre mit vor und lauter.</small></span></label>
        <div class="fl">Griffbilder<div class="seg" data-diag>${[['neck', 'Griffbrett'], ['box', 'Klassisch']].map(([k, l]) => `<button data-dg="${k}" class="${(s.diag || 'neck') === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
        <label class="tg"><input type="checkbox" data-set="lefty" ${s.lefty ? 'checked' : ''}><span>Linkshänder <small>Griffbilder gespiegelt</small></span></label>
        <label class="tg"><input type="checkbox" data-set="sfx" ${s.sfx !== false ? 'checked' : ''}><span>Klänge und Konfetti <small>Kurze Gitarrenmelodie und Konfetti bei Sternen und geschafften Lektionen</small></span></label>
        <label class="fl">Band-Lautstärke <output>${Math.round(s.band * 100)} %</output><input type="range" min="0" max="1" step="0.05" value="${s.band}" data-set="band"></label>
      </div>
      <h3 class="sec">Fortschritt sichern</h3>
      <p class="note">Dein Fortschritt liegt nur auf diesem Gerät. ${st.bak && st.bak.at ? `Letzte Sicherung: ${agoTxt(st.bak.at)}.` : 'Du hast ihn noch nie als Datei gesichert.'}</p>
      ${inTab() ? tabWarn() : ''}
      <div class="datal">
        <button class="tool" data-bakout>${icon('share')}<span><b>Als Datei sichern</b><small>In „Dateien“ oder iCloud ablegen oder per AirDrop ans andere Gerät schicken</small></span></button>
        <button class="tool" data-bakin>${icon('plus')}<span><b>Sicherung laden</b><small>Auch vom anderen Gerät. Beide Stände werden zusammengeführt, es geht nichts verloren.</small></span></button>
        ${BK.snaps(LS).length ? `<button class="tool" data-snaps>${icon('restart')}<span><b>Frühere Stände</b><small>Vor jedem Update legt GuitarPal eine Kopie an</small></span></button>` : ''}
        <button class="tool handoffbtn" data-handoff>${icon('qr')}<span><b>Auf anderem Gerät öffnen</b><small>Per QR-Code. Dort beginnt der Kurs bei null, bis du eine Sicherung lädst.</small></span></button>
      </div>
      <p class="note">Ohne Dateien geht es auch als Text: <button class="lnk in" data-export>kopieren</button> und auf dem anderen Gerät <button class="lnk in" data-importdata>einfügen</button>.</p>
      <button class="btn ghost danger" data-restart>${icon('restart')}Kurs von vorn beginnen</button>
      <p class="ver">GuitarPal v${VERSION}</p>
    </section>`;
  };
  BIND.ich = v => {
    v.addEventListener('input', e => {
      const k = e.target.dataset.set; if (!k) return;
      const val = e.target.type === 'checkbox' ? e.target.checked : +e.target.value;
      st.settings[k] = val;
      if (k === 'sens') A.setSens(val);
      if (k === 'latency') { A.latency = val; st.settings.latencyMeasured = false; }
      const out = e.target.parentElement.querySelector('output');
      if (out) out.textContent = k === 'goal' ? `${val} Min` : k === 'sens' ? (val < 0.9 ? 'streng' : val > 1.1 ? 'locker' : 'normal') : k === 'latency' ? `${Math.round(val * 1000)} ms` : k === 'band' ? `${Math.round(val * 100)} %` : '';
      save();
    });
    v.addEventListener('click', e => {
      const dg = e.target.closest('[data-dg]');
      if (dg) { st.settings.diag = dg.dataset.dg; U.style = dg.dataset.dg; save(); render(); return; }
      if (e.target.closest('[data-mychords]')) return openMyChords();
      const tl = e.target.closest('[data-tool]'); if (tl) return openTool(tl.dataset.tool);
      if (e.target.closest('[data-handoff]')) return openHandoff();
      if (e.target.closest('[data-restart]')) return openRestart();
      if (e.target.closest('[data-clipsout]')) return clipsOut();
      if (e.target.closest('[data-clipsdel]')) return confirmSheet('Aufnahmen löschen?', 'Die gespeicherten Klänge werden von diesem Gerät entfernt. Dein Fortschritt bleibt.', 'Löschen', () => { BK.clips.clear().then(() => { clipN = 0; render(); }, () => {}); });
      if (e.target.closest('[data-bakout]')) return backupOut();
      if (e.target.closest('[data-bakin]')) return backupIn();
      if (e.target.closest('[data-snaps]')) return openSnaps();
      if (e.target.closest('[data-export]')) copyProgress();
      if (e.target.closest('[data-importdata]')) textSheet('Fortschritt einfügen', 'Füg den kopierten Text ein. Danach siehst du beide Stände im Vergleich.', '', takeBackup);
    });
  };

  /* ================= Kleine Dialoge ================= */
  function confirmSheet(title, text, okLabel, onOk) {
    const o = overlay('sheet', `<div class="sheet-card"><h3>${esc(title)}</h3><p>${esc(text)}</p>
      <div class="btnrow"><button class="btn" data-close>Abbrechen</button><button class="btn primary" data-ok>${esc(okLabel)}</button></div></div>`);
    $('[data-ok]', o.el).addEventListener('click', () => { o.close(); onOk(); });
  }
  function textSheet(title, text, value, onOk) {
    const o = overlay('sheet', `<div class="sheet-card"><h3>${esc(title)}</h3><p>${esc(text)}</p>
      <textarea rows="6">${esc(value)}</textarea>
      <div class="btnrow"><button class="btn" data-close>Schließen</button>${onOk ? '<button class="btn primary" data-ok>Übernehmen</button>' : ''}</div></div>`);
    const ta = $('textarea', o.el);
    if (value) setTimeout(() => ta.select(), 50);
    if (onOk) $('[data-ok]', o.el).addEventListener('click', () => { const v = ta.value; o.close(); onOk(v); });
  }

  /* ================= Fortschritt sichern und laden ================= */
  const agoTxt = at => { const n = dayNo() - dayNo(dayKey(new Date(at))); return n <= 0 ? 'heute' : n === 1 ? 'gestern' : `vor ${n} Tagen`; };
  const dateTxt = at => new Date(at).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' }) + ', ' + new Date(at).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) + ' Uhr';
  // iPhone und iPad: läuft GuitarPal im Safari-Tab statt vom Home-Bildschirm?
  const inTab = () => /iPhone|iPad/.test(BK.device()) && !navigator.standalone;
  const tabWarn = () => `<div class="warnbox"><b>GuitarPal läuft im Browser-Tab</b><p>Safari kann Daten von Webseiten löschen, die du eine Woche lang nicht öffnest. Vom Home-Bildschirm aus passiert das nicht. Diese App dort hat aber einen eigenen Speicher und beginnt leer. Deshalb in dieser Reihenfolge:</p>
    <ol><li>Hier „Als Datei sichern“.</li><li>In Safari auf Teilen › Zum Home-Bildschirm.</li><li>GuitarPal vom Home-Bildschirm öffnen und unter „Ich“ die Sicherung laden.</li></ol></div>`;
  // Datei teilen (Handy, Tablet) oder herunterladen
  function fileOut(name, data, type, done) {
    const down = () => {
      const a = document.createElement('a'), url = URL.createObjectURL(new Blob([data], { type }));
      a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 20000);
      done();
    };
    if (/iPhone|iPad|Android/.test(BK.device()) && navigator.canShare) {
      for (const [n, t] of [[name, type], [name.replace(/\.json$/, '.txt'), 'text/plain']]) {
        if (t === 'text/plain' && !/json/.test(type)) continue;
        let f;
        try { f = new File([data], n, { type: t }); if (!navigator.canShare({ files: [f] })) continue; } catch (e) { continue; }
        navigator.share({ files: [f] }).then(done, e => { if (e && e.name !== 'AbortError') down(); });
        return;
      }
    }
    down();
  }
  function backupOut() {
    flush();
    const dev = BK.device();
    fileOut(`GuitarPal-Stand-${dayKey()}-${dev.replace('ä', 'ae')}.json`, BK.pack(st, VERSION, dev), 'application/json', () => {
      st.bak = { at: Date.now() }; save(true); U.toast('Fortschritt gesichert.', 'good'); if (!stack.length) render();
    });
  }
  function backupIn() {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.json,.txt,application/json,text/plain'; inp.hidden = true; inp.className = 'bakfile';
    document.body.appendChild(inp);
    inp.addEventListener('change', () => {
      const f = inp.files && inp.files[0];
      inp.remove();
      if (!f) return;
      const r = new FileReader();
      r.onload = () => takeBackup(r.result);
      r.onerror = () => U.toast('Die Datei ließ sich nicht lesen.', 'bad');
      r.readAsText(f);
    });
    inp.click();
  }
  // Einen anderen Stand übernehmen. Der bisherige bleibt als Kopie unter „Frühere Stände“.
  function adopt(next, why) {
    flush();
    if (hasProgress()) BK.snap(LS, JSON.stringify(st), why, VERSION);
    st = merge(blank(), next);
    migrate(st);
    U.style = st.settings.diag || 'neck';
    A.latency = st.settings.latency;
    A.setSens(st.settings.sens);
    applyCalib();
    revSeed();
    checkBadges(true); st.badgesInit = true;
    applyFixes();
    save(true);
    closeAll();
    render();
  }
  function takeBackup(txt) {
    let u;
    try { u = BK.unpack(txt); u.state = merge(blank(), u.state); u.state.songs = (u.state.songs || []).filter(x => x && x.id && Array.isArray(x.sections)); }
    catch (e) { U.toast('Das ist keine Sicherung von GuitarPal.', 'bad'); return; }
    const a = BK.summary(st), b = BK.summary(u.state), dev = u.info.device || '', same = !dev || dev === BK.device(), here = hasProgress();
    const rows = [['Lektionen', 'lessons'], ['Etappen', 'stages'], ['Songs gemeistert', 'songs'], ['Übetage', 'days'], ['Minuten geübt', 'min'], ['XP', 'xp']];
    const o = overlay('sheet', `<div class="sheet-card bakcmp"><h3>${here ? 'Sicherung laden' : 'Mit deinem Stand weitermachen'}</h3>
      <table><tr><th></th>${here ? '<th>Hier</th>' : ''}<th>Sicherung${dev || u.info.at ? `<small>${esc([dev, u.info.at ? agoTxt(u.info.at) : ''].filter(Boolean).join(', '))}</small>` : ''}</th></tr>
      ${rows.map(([l, k]) => `<tr><td>${l}</td>${here ? `<td>${a[k]}</td>` : ''}<td>${b[k]}</td></tr>`).join('')}</table>
      <p>${here ? 'Beim Zusammenführen bleibt von beiden Ständen jeweils das Beste, neue Übungszeit wird addiert. Dein jetziger Stand bleibt zusätzlich als Kopie erhalten.' : 'Sterne, Songs und Übungszeit werden übernommen.'}</p>
      <div class="btnrow"><button class="btn" data-close>Abbrechen</button><button class="btn primary" data-ok>${icon('check')}${here ? 'Zusammenführen' : 'Übernehmen'}</button></div>
      ${here ? '<button class="lnk" data-repl>Stattdessen den Stand hier durch die Sicherung ersetzen</button>' : ''}</div>`);
    $('[data-ok]', o.el).addEventListener('click', () => { adopt(here ? BK.merge(st, u.state) : BK.replace(st, u.state, same), 'laden'); U.toast(here ? 'Zusammengeführt.' : 'Übernommen.', 'good'); });
    const r = $('[data-repl]', o.el);
    if (r) r.addEventListener('click', () => { adopt(BK.replace(st, u.state, same), 'laden'); U.toast('Ersetzt. Der alte Stand liegt unter „Frühere Stände“.'); });
  }
  const SNAPWHY = { update: v => `Vor dem Update${v && v !== 'vor-0.17' ? ` von v${v}` : ' auf v0.17'}`, laden: () => 'Vor dem Laden einer Sicherung', neustart: () => 'Vor „Kurs von vorn“', zurueck: () => 'Vor dem Zurückgehen', beschaedigt: () => 'Beschädigter Stand' };
  function openSnaps() {
    const o = overlay('full', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>Frühere Stände</h2><span></span></header>
      <div class="ovb"><p class="note">Diese Kopien legt GuitarPal von selbst an, bevor sich viel ändert. Je Anlass bleiben die zwei neuesten.</p><div class="snapl"></div></div>`);
    const list = BK.snaps(LS).map(x => { let sm = null; try { sm = BK.summary(JSON.parse(LS.getItem(x.key))); } catch (e) { /* beschädigt */ } return Object.assign(x, { sm }); });
    $('.snapl', o.el).innerHTML = list.map((x, i) => `<div class="card snap"><div><b>${esc((SNAPWHY[x.why] || (() => 'Kopie'))(x.ver))}</b><small>${esc(dateTxt(x.at))}</small>
      <p>${x.sm ? `${x.sm.lessons} Lektionen · ${x.sm.stages} Etappen · ${x.sm.min} Min · ${x.sm.xp} XP` : 'Lässt sich nicht lesen'}</p></div>
      <div class="btnrow">${x.sm ? `<button class="btn" data-back="${i}">${icon('restart')}Zurück zu diesem Stand</button>` : ''}<button class="btn ghost" data-raw="${i}">Als Datei</button></div></div>`).join('') || '<p class="note">Noch keine Kopien.</p>';
    o.el.addEventListener('click', e => {
      const b = e.target.closest('[data-back]'), r = e.target.closest('[data-raw]');
      if (r) { const x = list[+r.dataset.raw]; fileOut(`GuitarPal-Kopie-${dayKey(new Date(x.at))}.json`, LS.getItem(x.key) || '', 'application/json', () => U.toast('Gesichert.', 'good')); }
      if (b) {
        const x = list[+b.dataset.back];
        confirmSheet('Zu diesem Stand zurück?', `Es gilt wieder der Stand vom ${dateTxt(x.at)}. Der jetzige bleibt als Kopie erhalten.`, 'Zurückgehen', () => {
          let old; try { old = merge(blank(), JSON.parse(LS.getItem(x.key))); } catch (err) { return U.toast('Diese Kopie lässt sich nicht lesen.', 'bad'); }
          adopt(BK.restore(old), 'zurueck'); U.toast('Alter Stand geladen.');
        });
      }
    });
  }
  // Erinnerung auf „Heute“: noch nie gesichert oder länger als zwei Wochen her, obwohl weiter geübt wurde
  function backupCard() {
    const b = st.bak || {}, days = Object.keys(st.days).filter(k => st.days[k] >= 60), since = b.at ? days.filter(k => k > dayKey(new Date(b.at))).length : days.length;
    if (b.later && b.later > Date.now()) return '';
    const old = b.at ? Date.now() - b.at > 14 * 864e5 && since >= 3 : since >= (inTab() ? 1 : 4);
    if (!old) return '';
    return `<article class="card bakcard"><div class="newsh"><span class="kicker">Fortschritt sichern</span><button class="icon-btn" data-baklater aria-label="Später erinnern">${icon('close')}</button></div>
      ${inTab() ? tabWarn() : `<p>${b.at ? `Zuletzt gesichert: ${agoTxt(b.at)}.` : 'Dein Fortschritt liegt nur auf diesem Gerät.'} Mit einer Datei in iCloud ist er sicher, und du nimmst ihn auch aufs ${BK.device() === 'iPad' ? 'iPhone' : 'iPad'} mit.</p>`}
      <button class="btn primary" data-bakout>${icon('share')}Als Datei sichern</button></article>`;
  }

  /* ================= Gerätewechsel und Neustart ================= */
  function copyProgress() {
    const txt = BK.pack(st, VERSION, BK.device());
    const fallback = () => textSheet('Fortschritt', 'Markiere den Text und kopiere ihn.', txt);
    try { navigator.clipboard.writeText(txt).then(() => U.toast('Kopiert. Auf dem anderen Gerät unter „Ich“ einfügen.'), fallback); } catch (e) { fallback(); }
  }
  const hasProgress = () => !!(Object.keys(st.lessons).length || Object.keys(st.stages).length || Object.keys(st.known).length || st.xp > 0);
  // Adresse der App; mit „?start=neu“ beginnt der Kurs auf dem Gerät, das sie öffnet, bei null
  const appUrl = fresh => location.origin + location.pathname.replace(/index\.html$/, '') + (fresh ? '?start=neu' : '');
  // Kurs von vorn: Lektionen, Sterne, Song-Wege, Wiederholungen, Streak und Abzeichen auf diesem Gerät löschen.
  // Einstellungen und eigene Songs (mit YouTube-Verknüpfungen) bleiben, wenn nichts anderes gewünscht ist.
  function startFresh(opt = {}) {
    closeAll();
    if (hasProgress()) BK.snap(LS, JSON.stringify(st), 'neustart', VERSION);
    const next = blank();
    if (opt.keepSettings !== false) { next.settings = merge(next.settings, st.settings); if (st.calib) next.calib = st.calib; }
    if (opt.keepSongs !== false) { next.songs = st.songs.slice(); next.yt = Object.assign({}, st.yt); next.fix = Object.assign({}, st.fix); }
    next.news = NEWS[0].id;
    st = next;
    migrate(st);
    checkBadges(true); st.badgesInit = true;
    revSeed(); st.revInit = true;
    applyFixes();
    U.style = st.settings.diag || 'neck';
    A.latency = st.settings.latency;
    A.setSens(st.settings.sens);
    save(true);
    songGroup = 'Alle'; songQuery = '';
    go('heute');
    setTimeout(onboarding, 350);
  }
  function openRestart() {
    const o = overlay('sheet', `<div class="sheet-card restart"><h3>Kurs von vorn beginnen?</h3>
      <p>Auf diesem Gerät werden Lektionen, Sterne, Song-Wege, Wiederholungen, Streak und Abzeichen auf null gesetzt. Danach geht es bei Lektion 1 los. Vorher legt GuitarPal eine Kopie an, zu der du unter „Ich“ › „Frühere Stände“ zurückkommst.</p>
      <label class="tg"><input type="checkbox" data-keep="settings" checked><span>Einstellungen behalten <small>Latenz, Erkennung, Ansicht und Tagesziel</small></span></label>
      <label class="tg"><input type="checkbox" data-keep="songs" checked><span>Eigene Songs behalten <small>Mit ihren YouTube-Verknüpfungen</small></span></label>
      <button class="lnk" data-backup>Vorher als Datei sichern</button>
      <div class="btnrow"><button class="btn" data-close>Abbrechen</button><button class="btn primary" data-ok>${icon('restart')}Von vorn beginnen</button></div></div>`);
    $('[data-backup]', o.el).addEventListener('click', backupOut);
    $('[data-ok]', o.el).addEventListener('click', () => {
      const keepSettings = $('[data-keep="settings"]', o.el).checked, keepSongs = $('[data-keep="songs"]', o.el).checked;
      startFresh({ keepSettings, keepSongs });
      U.toast('Neuer Start: Lektion 1 wartet.');
    });
  }
  function openHandoff() {
    const url = appUrl(true);
    const o = overlay('sheet', `<div class="sheet-card handoff"><h3>Auf anderem Gerät öffnen</h3>
      <div class="hofl">
        <p class="hot">Scanne den Code mit der Kamera des iPads oder des anderen Handys. Dort beginnt der Kurs bei null, bei Lektion 1.</p>
        <div class="qrcol"><div class="qrbox">${QR.svg(url, { label: 'QR-Code zum Öffnen von GuitarPal auf einem anderen Gerät' })}</div><p class="qrurl">${esc(url)}</p></div>
        <div class="qract">${navigator.share ? `<button class="btn primary" data-share>${icon('share')}Link senden</button>` : ''}<button class="btn" data-copylink>${icon('copy')}Link kopieren</button></div>
        <ul class="hlist"><li>Dein Fortschritt hier bleibt, wie er ist.</li><li>Willst du dort mit deinem Stand weitermachen: hier unter „Ich“ als Datei sichern, per AirDrop schicken und dort laden.</li><li>Liegt auf dem anderen Gerät schon ein alter Stand, fragt die App vorher nach.</li><li>Dort danach in Safari auf Teilen › Zum Home-Bildschirm, dann startet GuitarPal wie eine App.</li></ul>
      </div>
      <div class="btnrow"><button class="btn" data-close>Fertig</button></div></div>`);
    const share = $('[data-share]', o.el);
    if (share) share.addEventListener('click', () => { navigator.share({ title: 'GuitarPal', text: 'GuitarPal: Country-Gitarre von Anfang an', url }).catch(() => {}); });
    $('[data-copylink]', o.el).addEventListener('click', () => {
      const fallback = () => textSheet('Link', 'Markiere den Link und kopiere ihn.', url);
      try { navigator.clipboard.writeText(url).then(() => U.toast('Link kopiert'), fallback); } catch (e) { fallback(); }
    });
  }
  // Über den Link mit „?start=neu“ geöffnet, aber hier liegt schon ein Stand: erst fragen
  function freshLinkPrompt() {
    const n = Object.keys(st.lessons).length;
    const o = overlay('sheet', `<div class="sheet-card"><h3>Kurs von vorn beginnen?</h3>
      <p>Du hast GuitarPal über den Link zum Neustart geöffnet. Auf diesem Gerät gibt es schon einen Stand: ${n} ${n === 1 ? 'Lektion' : 'Lektionen'}, Stufe ${levelOf(st.xp)}. Von vorn heißt: Lektion 1, keine Sterne, nichts freigeschaltet. Einstellungen und eigene Songs bleiben.</p>
      <button class="lnk" data-backup>Vorher als Datei sichern</button>
      <div class="btnrow"><button class="btn" data-close>Weitermachen</button><button class="btn primary" data-ok>${icon('restart')}Von vorn beginnen</button></div></div>`);
    $('[data-backup]', o.el).addEventListener('click', backupOut);
    $('[data-ok]', o.el).addEventListener('click', () => { startFresh(); U.toast('Neuer Start: Lektion 1 wartet.'); });
  }

  /* ================= Werkzeuge ================= */
  function openTool(id) {
    if (id === 'tuner') return openTuner();
    if (id === 'chords') return openChordLib();
    if (id === 'griffe') return openMyChords();
    if (id === 'change') return openChangeTrainer();
    if (id === 'metro') return openMetronome();
    if (id === 'latency') return openLatency();
    if (id === 'calib') return openCalib();
    if (id === 'groove') return openGroove();
  }

  /* ================= Gitarre einmessen =================
     Ruhe, sechs leere Saiten, dann jeder Griff, den man schon kann, dreimal. Danach kennt die Erkennung die Stimmung
     und den Klang dieser Gitarre in diesem Raum (siehe GTRecog.setPersonal). */
  function applyCalib() {
    const c = st.calib;
    R.setPersonal(c && c.chords ? Object.fromEntries(Object.entries(c.chords).map(([k, v]) => [k, { key: v.key, c: Float64Array.from(v.c) }])) : null);
    A.tune0 = c && typeof c.tune === 'number' ? c.tune : 0;
    if (A.det && c && typeof c.tune === 'number') A.det.tune = c.tune;
  }
  function calibChords() {
    // Griffe, die man schon kann, in der Reihenfolge des Kurses; Mini-Griffe nur, wenn der volle noch nicht sitzt
    const known = knownChords(false), out = [];
    for (const c of known) if (T.shapeFor(c) && !(T.isMini(c) && known.has(T.fullOf(c)))) out.push(c);
    return out.slice(0, 10);
  }
  function openCalib(onClose) {
    const o = overlay('full', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>Gitarre einmessen</h2><span></span></header><div class="ovb center calib"></div>`, { practice: true });
    const body = $('.calib', o.el);
    let timer = null;
    const stop = () => { if (timer) clearInterval(timer); timer = null; };
    o.add(() => { stop(); applyCalib(); if (onClose) onClose(); });
    const chords = calibChords();
    const res = { floor: null, strings: [null, null, null, null, null, null], chords: {} };
    body.innerHTML = `<div class="cal-intro">
        <div class="gate-ic">${icon('wave')}</div>
        <h3>Zeig GuitarPal deine Gitarre</h3>
        <p>Jede Gitarre klingt anders, und jeder Raum auch. Schlag gleich ein paar Töne und Griffe an, dann weiß GuitarPal, wie sie bei dir klingen. Dauert etwa zwei Minuten.</p>
        <ol class="cal-plan"><li><b>Ruhe</b><small>2 Sekunden still sein</small></li><li><b>Leere Saiten</b><small>jede einmal zupfen</small></li><li><b>Deine Griffe</b><small>${chords.length ? `${chords.map(U.cn).join(', ')}, je dreimal` : 'sobald du die ersten gelernt hast'}</small></li></ol>
        <button class="btn primary big" data-go>Los geht's</button></div>`;
    $('[data-go]', body).addEventListener('click', () => micGate(body, quiet));
    R.setPersonal(null); // beim Einmessen nur nach Lehrbuch prüfen
    const frame = (title, inner) => { body.innerHTML = `<div class="cal-step${inner.includes('bigdiag') ? ' dg' : ''}"><p class="cal-k">${title}</p>${inner}<p class="msg"></p>${meterHTML()}<div class="btnrow cal-btns"></div></div>`; return $('.cal-step', body); };
    const msg = (t, k = '') => { const m = $('.cal-step .msg', body); if (m) { m.textContent = t; m.className = 'msg ' + k; } };
    function quiet() {
      const box = frame('Schritt 1 von 3', `<h3>Einen Moment still</h3><p class="note">Ich höre, wie laut es bei dir ohne Gitarre ist.</p><div class="cal-bar"><i></i></div>`);
      const dbs = [], t0 = performance.now();
      stop();
      timer = setInterval(() => {
        updMeter(box);
        const a = A.det.analyze();
        dbs.push(a.db);
        const f = Math.min(1, (performance.now() - t0) / 2200);
        $('.cal-bar i', box).style.transform = `scaleX(${f.toFixed(3)})`;
        if (f >= 1) { stop(); dbs.sort((x, y) => x - y); res.floor = Math.round(dbs[dbs.length >> 1]); strings(0); }
      }, 60);
    }
    function strings(i) {
      if (i >= 6) return chords.length ? chordStep(0) : finish();
      const midi = T.STRING_MIDI[i];
      const box = frame('Schritt 2 von 3', `<h3>Zupf die ${U.SN[i]}</h3><p class="note">Leer, ohne zu greifen, und ausklingen lassen.</p>
        <div class="cal-str">${[0, 1, 2, 3, 4, 5].map(k => `<span class="${k === i ? 'now' : res.strings[k] !== null ? 'done' : ''}"><b>${'EADGBe'[k]}</b><small>${res.strings[k] !== null ? fmtCent(res.strings[k]) : ''}</small></span>`).join('')}</div>`);
      $('.cal-btns', box).innerHTML = `<button class="btn ghost" data-skip>Saite überspringen</button>`;
      $('[data-skip]', box).addEventListener('click', () => { stop(); strings(i + 1); });
      let chk = new R.NoteCheck(A.det, midi, 0.15), wrong = 0;
      stop();
      timer = setInterval(() => {
        updMeter(box);
        const r = chk.update();
        if (r === 'ok') {
          stop();
          res.strings[i] = Math.round((chk.heard - midi) * 100);
          msg(`${fmtCent(res.strings[i])}`, 'good');
          setTimeout(() => { if (!o.closed) strings(i + 1); }, 550);
        } else if (r === 'wrong' && chk.heard !== null) {
          const d = chk.heard - midi;
          wrong++;
          if (Math.abs(d) < 1.6) msg(`Die ${U.SN[i]} ist ${d < 0 ? 'zu tief' : 'zu hoch'} gestimmt. Stimm sie kurz nach und zupf sie nochmal.`, 'warn');
          else msg(`Das klang nach ${T.SHARPS[((Math.round(chk.heard) % 12) + 12) % 12]}. Zupf die ${U.SN[i]} leer.`, 'warn');
          if (wrong === 1) { const b = document.createElement('button'); b.className = 'btn'; b.innerHTML = `${icon('tuner')}Stimmgerät`; b.addEventListener('click', () => openTuner()); $('.cal-btns', box).prepend(b); }
          chk = new R.NoteCheck(A.det, midi, 0.2);
        }
      }, 50);
    }
    function chordStep(i) {
      if (i >= chords.length) return finish();
      const sym = chords[i], tgt = R.target(sym, 0), need = 3;
      const box = frame(`Schritt 3 von 3 · Griff ${i + 1} von ${chords.length}`, `<div class="bigdiag">${U.diagram(sym, { lefty: st.settings.lefty })}</div><div class="cname">${U.cnH(sym)}</div>
        <p class="note">Greif ${esc(U.cn(sym))} und schlag ihn dreimal an, mit kurzer Pause dazwischen.</p><div class="ndots">${'<i></i>'.repeat(need)}</div>`);
      $('.cal-btns', box).innerHTML = `<button class="btn ghost" data-skip>Griff überspringen</button>`;
      $('[data-skip]', box).addEventListener('click', () => { stop(); chordStep(i + 1); });
      const sum = new Float64Array(12);
      let n = 0, armed = A.det.total, on = null, col = null, miss = 0;
      stop();
      timer = setInterval(() => {
        updMeter(box);
        const a = A.det.analyze();
        const lr = R.latestReal(A.det, armed, 8, true);
        if (lr.onset && (!on || lr.onset.frame !== on.frame)) { on = lr.onset; col = new R.Collect(A.det); }
        if (!on) return;
        col.add(a, on.frame);
        if ((A.det.total - on.frame) / A.det.sr < 0.85) return;
        const c = col.result();
        armed = A.det.total + Math.round(0.1 * A.det.sr); on = null;
        if (!c) return;
        // Nur übernehmen, was nach diesem Griff klingt (sonst lernt die App einen Fehlgriff)
        const m = R.judge(c, tgt, 1.3), other = m.best && m.sC > m.sT + 0.04;
        if (m.ok || (m.colorOk && m.sT >= 0.76 && !other)) {
          for (let k = 0; k < 12; k++) sum[k] += c[k];
          n++;
          $$('.ndots i', box).forEach((d, j) => d.classList.toggle('done', j < n));
          msg(n < need ? 'Gut. Nochmal anschlagen.' : 'Gespeichert.', 'good');
          if (n >= need) {
            stop();
            res.chords[sym] = { key: tgt.key, c: Array.from(GTDSP.normalize(sum), v => Math.round(v * 1e4) / 1e4) };
            setTimeout(() => { if (!o.closed) chordStep(i + 1); }, 650);
          }
        } else {
          miss++;
          msg(other ? `Das klang nach ${m.best.name}. Prüf den Griff und schlag nochmal an.` : !m.colorOk ? `Fast. ${toneHint({ missing: m.swapped ? m.swapped[0] : m.missing, swapped: m.swapped }, sym) || 'Prüf jeden Finger und schlag nochmal an.'}` : 'Nicht ganz klar. Alle Saiten des Griffs sauber anschlagen.', 'warn');
          if (miss === 3) msg('Klappt nicht? Überspring den Griff, du kannst ihn später einmessen.', 'warn');
        }
      }, 50);
    }
    function finish() {
      stop();
      const got = res.strings.filter(v => v !== null), srt = got.slice().sort((x, y) => x - y);
      const tune = srt.length >= 3 ? srt[srt.length >> 1] / 100 : (st.calib && st.calib.tune) || 0;
      const off = res.strings.map((v, k) => (v !== null && Math.abs(v - tune * 100) > 12 ? k : -1)).filter(k => k >= 0);
      st.calib = { at: Date.now(), tune: Math.round(tune * 1000) / 1000, floor: res.floor, strings: res.strings, chords: Object.assign({}, (st.calib && st.calib.chords) || {}, res.chords) };
      save();
      applyCalib();
      const nC = Object.keys(res.chords).length;
      body.innerHTML = `<div class="cal-done">
        <div class="gate-ic ok">${icon('check')}</div><h3>Eingemessen</h3>
        <ul class="cal-sum">
          <li><b>Stimmung</b><span>${srt.length >= 3 ? (Math.abs(tune * 100) < 3 ? 'genau auf 440 Hz' : `im Schnitt ${fmtCent(Math.round(tune * 100))}, GuitarPal rechnet das ein`) : 'nicht gemessen'}</span></li>
          ${off.length ? `<li class="warn"><b>Nachstimmen</b><span>${off.map(k => `${U.SN[k]} ${fmtCent(res.strings[k] - Math.round(tune * 100))}`).join(', ')} gegenüber den anderen</span></li>` : ''}
          <li><b>Griffe</b><span>${nC ? Object.keys(res.chords).map(U.cn).join(', ') : chords.length ? 'keiner übernommen' : 'noch keine gelernt'}</span></li>
          ${res.floor !== null && res.floor > -48 ? '<li class="warn"><b>Raum</b><span>ziemlich laut. In einem ruhigeren Raum klappt die Erkennung besser.</span></li>' : ''}
        </ul>
        <p class="note">Ab jetzt hört GuitarPal auf deinen Klang. Hast du neue Griffe gelernt, miss sie hier einfach nach.</p>
        <div class="btnrow">${off.length ? `<button class="btn" data-tun>${icon('tuner')}Stimmgerät</button>` : ''}<button class="btn primary" data-close>Fertig</button></div></div>`;
      const tb = $('[data-tun]', body);
      if (tb) tb.addEventListener('click', () => openTuner());
    }
  }
  const fmtCent = v => (v === 0 ? '±0 Cent' : `${v > 0 ? '+' : '−'}${Math.abs(v)} Cent`);

  // Stimmgerät (auch als Lektionsschritt)
  function tunerWidget(box, o, onDone) {
    const NAMES = T.SHARPS;
    box.innerHTML = `<div class="tuner">
      <div class="tn-note"><b>–</b><small></small></div>
      <svg class="tn-gauge" viewBox="0 0 220 120" aria-hidden="true">
        <path d="M20 110 A90 90 0 0 1 200 110" class="arc"/>
        <path d="M102 21 A90 90 0 0 1 118 21" class="zone"/>
        ${[-50, -25, 0, 25, 50].map(c => { const a = (c / 50) * 70 * Math.PI / 180; return `<line x1="${110 + 82 * Math.sin(a)}" y1="${110 - 82 * Math.cos(a)}" x2="${110 + 92 * Math.sin(a)}" y2="${110 - 92 * Math.cos(a)}" class="tick"/>`; }).join('')}
        <line x1="110" y1="110" x2="110" y2="26" class="needle"/>
        <circle cx="110" cy="110" r="6" class="hub"/>
      </svg>
      <div class="tn-cents">Zupf eine Saite</div>
      <div class="tn-strings">${[6, 5, 4, 3, 2, 1].map(s => `<button data-ref="${s}" class="tstr"><b>${'EADGBe'[6 - s]}</b><small>${s}</small></button>`).join('')}</div>
      <p class="note">Tippe auf eine Saite für den Referenzton.</p>
      ${meterHTML()}
      ${onDone ? '<button class="btn primary big wide" data-done>Gestimmt, weiter</button>' : ''}
    </div>`;
    const hist = [], good = {};
    let holdStart = 0, holdStr = null, muteUntil = 0;
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-ref]');
      if (b) { A.unlock(); S.note(T.STRING_MIDI[6 - +b.dataset.ref], 0, 0.9); muteUntil = performance.now() + 2600; hist.length = 0; }
      if (e.target.closest('[data-done]')) onDone();
    });
    const id = setInterval(() => {
      updMeter(box);
      if (!A.det || performance.now() < muteUntil) return;
      const det = A.det;
      const p = det.detectPitch(undefined, 60, 1100);
      const quiet = det.level < -58;
      if (!p || p.clarity < 0.86 || quiet) return;
      const m = GTDSP.freqToMidi(p.freq);
      hist.push(m);
      if (hist.length > 5) hist.shift();
      const med = hist.slice().sort((a, b) => a - b)[Math.floor(hist.length / 2)];
      let sIdx = 0, best = 99;
      T.STRING_MIDI.forEach((sm, i) => { const d = Math.abs(med - sm); if (d < best) { best = d; sIdx = i; } });
      const useString = best < 2.6;
      const ref = useString ? T.STRING_MIDI[sIdx] : Math.round(med);
      const cents = Math.max(-50, Math.min(50, (med - ref) * 100));
      $('.tn-note b', box).textContent = NAMES[((Math.round(useString ? ref : med) % 12) + 12) % 12];
      $('.tn-note small', box).textContent = useString ? `Saite ${6 - sIdx}` : '';
      const ok = Math.abs(cents) < 5;
      $('.tn-cents', box).textContent = ok ? 'Passt!' : cents < 0 ? `${Math.round(-cents)} Cent zu tief, Wirbel fester` : `${Math.round(cents)} Cent zu hoch, Wirbel lockerer`;
      box.querySelector('.tuner').classList.toggle('ok', ok);
      $('.needle', box).setAttribute('transform', `rotate(${(cents / 50 * 70).toFixed(1)} 110 110)`);
      if (useString) {
        const sNo = 6 - sIdx;
        if (ok) { if (holdStr !== sNo) { holdStr = sNo; holdStart = performance.now(); } else if (performance.now() - holdStart > 600) good[sNo] = true; }
        else holdStr = null;
        $$('.tstr', box).forEach(b => b.classList.toggle('done', !!good[+b.dataset.ref]));
        $$('.tstr', box).forEach(b => b.classList.toggle('cur', +b.dataset.ref === sNo));
      }
    }, 45);
    o.add(() => clearInterval(id));
  }
  /* ================= Stimm-Check =================
     Saite für Saite: zupfen, Abweichung sehen, nachdrehen, weiter. Stimmt alles, dauert es eine halbe Minute.
     Schon 30 Cent daneben kosten ein Drittel der Griffe bei der Erkennung, deshalb steht er am Anfang des Trainings. */
  const TUNE_OK = 8;    // Cent
  const tunedToday = () => !!(st.tuned && st.tuned.day === dayKey() && !st.tuned.skip);
  function stimmWidget(box, o, onDone, opt = {}) {
    const first = Array(6).fill(null), ok = Array(6).fill(false), moved = Array(6).fill(false);
    let cur = opt.start || 0, list = [0, 1, 2, 3, 4, 5].map(i => (i + (opt.start || 0)) % 6), pass = 1, hist = [], okRun = 0, muteUntil = 0, over = false, hold = 0, wrongN = 0, armed = 0;
    box.innerHTML = `<div class="tuner stimm">
      <div class="tn-note"><b>E</b><small></small></div>
      <svg class="tn-gauge" viewBox="0 0 220 120" aria-hidden="true">
        <path d="M20 110 A90 90 0 0 1 200 110" class="arc"/>
        <path d="M95.9 21.1 A90 90 0 0 1 124.1 21.1" class="zone"/>
        ${[-50, -25, 0, 25, 50].map(c => { const a = (c / 50) * 70 * Math.PI / 180; return `<line x1="${110 + 82 * Math.sin(a)}" y1="${110 - 82 * Math.cos(a)}" x2="${110 + 92 * Math.sin(a)}" y2="${110 - 92 * Math.cos(a)}" class="tick"/>`; }).join('')}
        <line x1="110" y1="110" x2="110" y2="26" class="needle"/>
        <circle cx="110" cy="110" r="6" class="hub"/>
      </svg>
      <div class="tn-cents" aria-live="polite"></div>
      <div class="tn-strings">${[0, 1, 2, 3, 4, 5].map(i => `<button data-str="${i}" class="tstr"><b>${'EADGBe'[i]}</b><small>${6 - i}</small></button>`).join('')}</div>
      <p class="note">${opt.why || 'Tippe auf eine Saite, um sie noch einmal zu prüfen.'}</p>
      ${meterHTML()}
      <div class="btnrow"><button class="btn" data-ref>${icon('ear')}Ton hören</button><button class="btn ghost" data-next1>Saite überspringen</button></div></div>`;
    const root = $('.tuner', box), needle = c => $('.needle', box).setAttribute('transform', `rotate(${(Math.max(-50, Math.min(50, c)) / 50 * 70).toFixed(1)} 110 110)`);
    const say = t => { $('.tn-cents', box).textContent = t; };
    function show() {
      hist = []; okRun = 0; wrongN = 0; armed = A.det ? A.det.total : 0;
      root.classList.remove('ok');
      $('.tn-note b', box).textContent = 'EADGBe'[cur];
      $('.tn-note small', box).textContent = `${6 - cur}. Saite${cur === 0 ? ', die dickste' : cur === 5 ? ', die dünnste' : ''}`;
      needle(0);
      say(`Zupf die ${U.SN[cur]}`);
      $$('.tstr', box).forEach((b, i) => { b.classList.toggle('cur', i === cur); b.classList.toggle('done', ok[i]); });
    }
    function advance() {
      const k = list.indexOf(cur), rest = [...list.slice(k + 1), ...list.slice(0, k)].filter(i => !ok[i]);
      if (rest.length) { cur = rest[0]; return show(); }
      // Neu gestimmte Nylonsaiten geben sofort wieder nach: diese noch einmal prüfen
      const again = moved.map((m, i) => (m ? i : -1)).filter(i => i >= 0);
      if (pass === 1 && again.length) {
        pass = 2; list = again; again.forEach(i => { ok[i] = false; }); moved.fill(false); cur = again[0]; show();
        say(`Noch einmal die ${U.SN[cur]}: Frisch gestimmte Saiten geben gern nach.`);
        return;
      }
      end(false);
    }
    function end(skip) {
      if (over) return;
      over = true;
      clearInterval(id);
      const c = first.map(x => (x === null ? null : Math.round(x))), off = c.map((x, i) => [i, x]).filter(([, x]) => x !== null && Math.abs(x) > TUNE_OK);
      st.tuned = Object.assign({ day: dayKey(), at: Date.now() }, skip && !c.some(x => x !== null) ? { skip: true } : { c });
      save();
      TW.reset(); tuneTold.clear();
      onDone({ skip, off, c });
    }
    root.addEventListener('click', e => {
      if (over) return;
      const b = e.target.closest('[data-str]');
      if (b) { cur = +b.dataset.str; ok[cur] = false; if (!list.includes(cur)) list.push(cur); hold = 0; return show(); }
      if (e.target.closest('[data-ref]')) {
        // Den eigenen Ton aus dem Lautsprecher nicht als gestimmte Saite werten
        A.unlock(); S.note(T.STRING_MIDI[cur], 0, 0.9);
        muteUntil = performance.now() + 2600; hist = []; okRun = 0; say('Hör zu, dann zupf selbst.');
      }
      if (e.target.closest('[data-next1]')) { ok[cur] = true; hold = 0; advance(); }
    });
    const id = setInterval(() => {
      updMeter(box);
      const now = performance.now(), det = A.det;
      if (!det || over || now < muteUntil || now < hold) return;
      const on = det.onsets[det.onsets.length - 1], age = on ? (det.total - on.frame) / det.sr : 9;
      // Direkt nach dem Zupfen klingt eine Saite etwas zu hoch: erst danach messen
      if (det.level < -58 || age < det.pitchN / det.sr + 0.1) return;
      const p = det.detectPitch(undefined, 60, 1100);
      if (!p || p.clarity < 0.86) return;
      const want = T.STRING_MIDI[cur], m = R.octaveFix(det, GTDSP.freqToMidi(p.freq), want), d = m - want;
      if (Math.abs(d) > 3.3) {
        // Andere Saite erwischt? Nur bei einem neuen Anschlag (sonst klingt die vorige nach) und nach mehreren Messungen
        if (!on || on.frame < armed) return;
        let k = -1;
        T.STRING_MIDI.forEach((x, i) => { if (Math.abs(m - x) < 1.3) k = i; });
        if (++wrongN >= 4) { root.classList.remove('ok'); say(k >= 0 && k !== cur ? `Das war die ${U.SN[k]}. Zupf die ${U.SN[cur]}.` : `Weit daneben. Dreh erst grob, bis der Ton passt (Knopf „Ton hören“).`); }
        return;
      }
      wrongN = 0;
      hist.push(d * 100);
      if (hist.length > 5) hist.shift();
      if (hist.length < 3) return;
      const med = hist.slice().sort((a, b) => a - b)[hist.length >> 1], a = Math.abs(med);
      if (first[cur] === null && hist.length >= 4) first[cur] = med;
      if (first[cur] !== null && Math.abs(first[cur]) > 25) moved[cur] = pass === 1;
      needle(med);
      const good = a <= TUNE_OK;
      root.classList.toggle('ok', good);
      say(good ? 'Passt!' : a > 60 ? `${med < 0 ? 'Deutlich zu tief: Wirbel fester drehen' : 'Deutlich zu hoch: Wirbel lockern'}` : `${Math.round(a)} Cent zu ${med < 0 ? 'tief, Wirbel etwas fester' : 'hoch, Wirbel etwas lockerer'}`);
      okRun = good ? okRun + 1 : 0;
      if (okRun >= 6) {
        ok[cur] = true;
        $$('.tstr', box)[cur].classList.add('done');
        hold = now + 650;
        const c0 = cur;
        setTimeout(() => { if (!over && cur === c0 && ok[c0]) advance(); }, 600);
        okRun = -99;
      }
    }, 45);
    o.add(() => { over = true; clearInterval(id); });
    show();
    return { skip: () => end(true) };
  }
  const tuneSummary = r => {
    if (r.skip) return 'Übersprungen.';
    if (!r.off.length) return 'Alle Saiten stimmen.';
    if (r.off.length > 2) return `${r.off.length} Saiten nachgestimmt: ${r.off.map(([i]) => 'EADGBe'[i]).join(', ')}.`;
    return r.off.map(([i, c]) => `Die ${U.SN[i]} war ${Math.abs(c)} Cent zu ${c < 0 ? 'tief' : 'hoch'}.`).join(' ') + ' Jetzt passt es.';
  };
  function openStimm(onClose, workout, start) {
    const o = overlay('full', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>Stimmen</h2><button class="link" data-skipall>${workout ? 'Überspringen' : 'Frei'}</button></header><div class="ovb"></div>`, { practice: true, onClose });
    const body = $('.ovb', o.el), sk = $('[data-skipall]', o.el);
    let w = null;
    const done = r => {
      sk.remove();
      body.innerHTML = `<div class="step done"><div class="gate-ic okic">${icon('check')}</div><h2>${r.skip ? 'Weiter geht’s' : 'Gestimmt'}</h2><p class="lead">${esc(tuneSummary(r))}</p>${workout ? workoutFoot() : '<div class="btnrow"><button class="btn primary big" data-close>Fertig</button></div>'}</div>`;
    };
    sk.addEventListener('click', () => { if (!workout) { o.close(); return openTuner(true); } if (w) w.skip(); else { st.tuned = { day: dayKey(), at: Date.now(), skip: true }; save(); done({ skip: true, off: [] }); } });
    micGate(body, () => { w = stimmWidget(body, o, done, { start }); });
    return o;
  }
  // free: einzelne Töne frei anzeigen, ohne Führung
  function openTuner(free) {
    if (!free) return openStimm();
    const o = overlay('full', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>Stimmgerät</h2><span></span></header><div class="ovb"></div>`, { practice: true });
    micGate($('.ovb', o.el), () => tunerWidget($('.ovb', o.el), o));
  }

  // Griff-Bibliothek
  const LIB = ['G', 'C', 'D', 'Em', 'Am', 'E', 'A', 'Dm', 'D7', 'A7', 'E7', 'B7', 'G7', 'C7', 'Cadd9', 'Em7', 'Am7', 'Dsus4', 'Dsus2', 'Asus2', 'Asus4', 'G/B', 'D/F#', 'F', 'Fmaj7', 'Cmaj7', 'Bm', 'F#m'];
  const MINI_LIB = ['G*', 'C*', 'D*', 'Am*', 'E*', 'A*', 'G7*'];
  function openChordLib() {
    const grid = list => `<div class="libgrid dg-${U.style}">${list.map(c => `<button class="libc" data-c="${esc(c)}">${U.diagram(c, { lefty: st.settings.lefty, w: 210, sy: 19 })}<b>${U.cnH(c)}</b></button>`).join('')}</div>`;
    const o = overlay('full', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>Griffe</h2><span></span></header>
      <div class="ovb"><h3 class="sec">Mini-Griffe</h3><p class="note">Ein oder zwei Finger, meist nur die vier dünnen Saiten. Damit spielst du Songs auf der Stufe Einstieg, bevor die vollen Griffe sitzen.</p>${grid(MINI_LIB)}
      <h3 class="sec">Volle Griffe</h3>${grid(LIB)}</div>`);
    o.el.addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) openChordTest(b.dataset.c); });
  }
  function openChordTest(sym, capo = 0) {
    const o = overlay('full', `<header class="ovh"><button class="icon-btn" data-close aria-label="Zurück">${icon('back')}</button><h2>${U.cnH(sym)}</h2><button class="icon-btn" data-hear aria-label="Anhören">${icon('ear')}</button></header>
      <div class="ovb center"><div class="bigdiag">${U.diagram(sym, { lefty: st.settings.lefty })}</div>${U.legend()}<p class="ftext">${esc(U.fingerText(sym))}</p><div class="test"></div>
      <button class="btn" data-gc>${icon('tuner')}Saite für Saite prüfen</button></div>`, { practice: true });
    $('[data-hear]', o.el).addEventListener('click', () => { A.unlock(); S.strum(T.chordMidi(sym, capo), 0, 'down', 0.6); });
    $('[data-gc]', o.el).addEventListener('click', () => openStringCheck(sym, capo));
    if (capo) $('.ftext', o.el).textContent += ` · mit Kapo im ${capo}. Bund`;
    const box = $('.test', o.el);
    micGate(box, () => {
      box.innerHTML = `<div class="live"><div class="sim"><i></i></div><p class="msg">Schlag den Akkord an</p>${RIGHT}<p class="klang" aria-live="polite"></p></div>${meterHTML()}`;
      let chk = new R.ChordCheck(A.det, sym, capo, st.settings.sens), okUntil = 0, kStop = () => {};
      const kw = new R.KlangWatch();
      let cov = false, wMiss = -1, force = false;
      const rb = rightHelper(box, () => { force = true; });
      const id = setInterval(() => {
        updMeter(box);
        if (covered(box)) { cov = true; return; }
        if (cov) { cov = false; chk.rearm(0.3); }
        const s = force ? 'ok' : chk.update();
        force = false;
        $('.sim i', box).style.transform = `scaleX(${Math.max(0, (chk.live - 0.5) / 0.5).toFixed(3)})`;
        const msg = $('.msg', box);
        if (s === 'ok') {
          rb.hide();
          msg.textContent = 'Richtig gegriffen!'; box.classList.add('ok'); okUntil = performance.now() + 1500;
          tuneAfter(chk.onset && chk.onset.frame, sym, capo);
          kStop(); kStop = klangAfter(chk.onset && chk.onset.frame, sym, capo, kw, v => { if (o.closed) return; const tip = klangShow(o.el, sym, v); if (tip) { msg.textContent = tip; box.classList.remove('ok'); okUntil = performance.now() + 4000; } });
          chk.rearm(0.3);
        }
        else if (s === 'wrong' && (chk.hint || chk.missing !== null)) { rb.wrong(chk, sym, capo, 'test'); if (chk.onset && chk.onset.frame !== wMiss) { wMiss = chk.onset.frame; tuneAfter(wMiss, sym, capo); } msg.textContent = toneHint(chk, sym) || `Klingt eher nach ${chk.hint.name}. Prüf die Finger.`; box.classList.remove('ok'); }
        else if (performance.now() > okUntil) { box.classList.remove('ok'); if (s === 'idle') msg.textContent = 'Schlag den Akkord an'; }
      }, 50);
      o.add(() => { clearInterval(id); kStop(); rb.hide(); });
    });
  }

  /* ================= Meine Griffe: Stand der Wiederholung ================= */
  function revWhen(due) {
    const d = due - dayNo();
    return d <= 0 ? 'heute fällig' : d === 1 ? 'morgen wieder' : `in ${d}\u00a0Tagen wieder`;
  }
  const revBar = box => `<span class="rbar" aria-label="Stufe ${box} von 5">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= box ? 'on' : ''}"></i>`).join('')}</span>`;
  function openMyChords() {
    const o = overlay('full', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>Meine Griffe</h2><span></span></header><div class="ovb mych"></div>`);
    const body = $('.mych', o.el);
    function draw() {
      if (o.closed) return;
      const known = knownChords(false), t = dayNo(), n = revDueCount();
      const items = Object.entries(st.rev).filter(([k]) => k.slice(2).split('|').every(c => known.has(c)));
      const chords = items.filter(([k]) => k[0] === 'c').sort((a, b) => (a[1].box - b[1].box) || (a[1].due - b[1].due));
      const pairs = items.filter(([k]) => k[0] === 'w').sort((a, b) => (a[1].box - b[1].box) || (a[1].due - b[1].due));
      body.innerHTML = `<p class="note">Was sitzt, kommt seltener dran, was hakt, morgen wieder. So bleibt alles im Kopf, ohne dass du stundenlang wiederholen musst.</p>
        ${n ? `<div class="revdue"><div><b>${n} ${n === 1 ? 'Wiederholung' : 'Wiederholungen'} heute fällig</b><small>Dauert etwa zwei Minuten</small></div><button class="btn primary" data-revgo>${icon('play')}Jetzt wiederholen</button></div>`
          : `<div class="revdue ok"><div><b>Heute ist alles wiederholt</b><small>${items.length ? 'Morgen kommt das Nächste dran.' : 'Sobald du Griffe gelernt hast, tauchen sie hier auf.'}</small></div></div>`}
        ${chords.length ? `<h3 class="sec">Griffe</h3><div class="revgrid">${chords.map(([k, v]) => `<button class="revc${v.due <= t ? ' due' : ''}" data-rc="${esc(k.slice(2))}"><b>${U.cnH(k.slice(2))}</b>${revBar(v.box)}<small>${REV_NAME[v.box]} · ${revWhen(v.due)}</small></button>`).join('')}</div>` : ''}
        ${pairs.length ? `<h3 class="sec">Wechsel</h3><div class="revlist">${pairs.map(([k, v]) => { const [a, b] = k.slice(2).split('|'), c = st.chg[k.slice(2)]; return `<button class="revw${v.due <= t ? ' due' : ''}" data-rw="${esc(k.slice(2))}"><span><b>${U.cnH(a)} ↔ ${U.cnH(b)}</b><small>${c ? `Ø ${fmt1(c.avg)}\u00a0s · Bestwert ${fmt1(c.best)}\u00a0s` : 'noch nicht gemessen'} · Ziel ${fmt1(CHG_GOAL[v.box])}\u00a0s</small></span>${revBar(v.box)}<small class="rw">${REV_NAME[v.box]} · ${revWhen(v.due)}</small></button>`; }).join('')}</div>` : ''}`;
    }
    o.el.addEventListener('click', e => {
      if (e.target.closest('[data-revgo]')) return openWarmup(draw);
      const c = e.target.closest('[data-rc]');
      if (c) return openChordTest(c.dataset.rc);
      const w = e.target.closest('[data-rw]');
      if (w) { const [a, b] = w.dataset.rw.split('|'); openDrill(a, b, 0, draw); }
    });
    draw();
  }

  /* ================= Griff-Check: Saite für Saite ================= */
  const FNOM = { 1: 'Der Zeigefinger', 2: 'Der Mittelfinger', 3: 'Der Ringfinger', 4: 'Der kleine Finger', 5: 'Der Daumen' };
  const FDAT = { 1: 'dem Zeigefinger', 2: 'dem Mittelfinger', 3: 'dem Ringfinger', 4: 'dem kleinen Finger', 5: 'dem Daumen' };
  // Der Griff stimmt fast, nur ein Ton fehlt oder klingt falsch (z. B. Moll statt Dur): Welche Saite trägt ihn?
  // (Griffbild ohne Kapo-Verschiebung; der Kapo ändert nur die Tonhöhe, nicht welche Saite welchen Griff-Ton hat.)
  function toneHint(chk, target, capo = 0) {
    if (chk.missing === null || chk.missing === undefined) return '';
    const sh = T.shapeFor(target), pc = T.parseChord(T.isMini(target) ? T.fullOf(target) : target);
    if (!sh || !pc) return '';
    const ivl = (chk.missing - (pc.root + capo) + 24) % 12;
    let i = -1;
    for (let k = 5; k >= 0; k--) if (sh.f[k] >= 0 && (T.STRING_MIDI[k] + capo + sh.f[k]) % 12 === chk.missing) { i = k; break; }
    if (i < 0) return '';
    const sn = U.SN[i], open = sh.f[i] === 0;
    const FACC = { 1: 'Zeigefinger', 2: 'Mittelfinger', 3: 'Ringfinger', 4: 'kleinen Finger', 5: 'Daumen' };
    const fix = open ? 'Stell die Finger steiler, damit sie frei klingt.'
      : `Drück den ${FACC[(sh.g || [])[i]] || 'Finger'} im ${sh.f[i]}. Bund fester, direkt hinter dem Bundstäbchen.`;
    if (chk.swapped && (ivl === 3 || ivl === 4)) return `Klingt nach ${ivl === 4 ? 'Moll statt Dur' : 'Dur statt Moll'}. Prüf ${open ? `die leere ${sn}` : `den Ton auf der ${sn}`}: ${fix}`;
    return `Fast! Nur ${open ? `die leere ${sn}` : `der Ton auf der ${sn}`} klingt kaum. ${fix}`;
  }
  // Hinweis bei falschem Griff (Übungen ohne Kapo-Sonderfälle)
  function wrongHint(chk, target) {
    const th = toneHint(chk, target);
    if (th) return th;
    const h = chk.hint, sh = T.shapeFor(target), fromD = !!(sh && sh.f[0] < 0 && sh.f[1] < 0);
    const four = 'Nur die vier dünnen Saiten anschlagen, ab der D-Saite.';
    if (h && h.kind === 'noise') return 'Nicht klar erkannt. Alle Saiten des Griffs sauber anschlagen.';
    if (h && h.kind === 'open') return `Klingt nach Leersaiten. Greif ${U.cn(target)}.`;
    if (h && h.kind === 'chord') return `Klingt nach ${h.name}. ${extraOrGrip(h.name, target)}`;
    return fromD ? `Noch nicht ganz. ${four}` : 'Noch nicht ganz. Drück direkt hinter dem Bundstäbchen.';
  }
  // Zu viele Saiten (der gehörte Akkord enthält den gesuchten) oder ein anderer Griff?
  function extraOrGrip(heard, target) {
    const sh = T.shapeFor(target), fromD = !!(sh && sh.f[0] < 0 && sh.f[1] < 0);
    const tp = T.parseChord(target), hp = T.parseChord(heard);
    if (fromD && tp && hp && tp.pcs.every(x => hp.pcs.includes(x))) return 'Nur die vier dünnen Saiten anschlagen, ab der D-Saite.';
    const fingers = sh ? sh.f.filter(f => f > 0).length : 9;
    if (!sh || fingers > 2 || sh.b) return 'Prüf jeden Finger einzeln.';
    // Ein, zwei Finger: gleich sagen, wohin sie gehören
    const parts = [];
    sh.f.forEach((f, i) => { if (f > 0) parts.push(`${U.FN[(sh.g || [])[i]] || 'Finger'} auf die ${U.SN[i]}, ${f}. Bund`); });
    return `Für ${U.cn(target)}: ${parts.join(', und ')}.`;
  }
  // Kurzer Tipp, wenn ein Griff nicht klappen will
  function chordTip(sym) {
    const sh = T.shapeFor(sym), tips = [];
    if (sh) {
      const first = sh.f.findIndex(f => f >= 0);
      if (first > 0) tips.push(`Schlag erst ab der ${U.SN[first]} an.`);
      // leere Saite unterhalb einer gegriffenen: die Finger müssen steil stehen
      if (sh.f.some((f, i) => f === 0 && sh.f.slice(0, i).some(x => x > 0))) tips.push('Stell die Finger steil wie kleine Bögen, damit die leeren Saiten frei klingen.');
    }
    tips.push('Drück mit der Fingerkuppe direkt hinter dem Bundstäbchen.', 'Der Griff-Check zeigt dir, welche Saite noch nicht klingt.');
    return tips.join(' ');
  }
  // Griff halten, jede Saite einzeln zupfen. onDone(Anteil der Saiten, die auf Anhieb sauber klangen)
  function griffCheck(box, sub, sym, capo, onDone) {
    const sh = T.shapeFor(sym);
    if (!sh) { if (onDone) onDone(1); return; }
    const order = [0, 1, 2, 3, 4, 5].filter(i => sh.f[i] >= 0), g = sh.g || [];
    const midi = i => T.STRING_MIDI[i] + sh.f[i] + capo;
    let res = [], k = 0, chk = null, tries = 0, first = 0, id = 0;
    const what = i => sh.f[i] < 0 ? 'nicht anschlagen' : sh.f[i] === 0 ? 'leer' : `${sh.f[i]}. Bund · ${U.FN[g[i]] || 'Finger'}`;
    const msg = (t, kind = '') => { const m = $('.msg', box); if (m) { m.textContent = t; m.className = 'msg ' + kind; } };
    function why(c, i) {
      const f = sh.f[i];
      switch (c.why) {
        case 'open': return `Die ${U.SN[i]} klingt leer. Drück mit ${FDAT[g[i]] || 'dem Finger'} fester, direkt hinter dem Bundstäbchen im ${f}. Bund.`;
        case 'fret': { const hf = Math.round(c.heard - T.STRING_MIDI[i] - capo); return hf >= 1 ? `Das klang nach dem ${hf}. Bund. ${FNOM[g[i]] || 'Der Finger'} gehört in den ${f}. Bund.` : 'Der Ton ist zu tief. Ist die Gitarre gestimmt?'; }
        case 'pressed': return `Die ${U.SN[i]} soll leer klingen, aber ein Finger drückt sie herunter. Stell die Finger steiler.`;
        case 'dead': return f > 0 ? `Die ${U.SN[i]} klingt gedämpft. Drück fester mit der Fingerkuppe und halte den Finger steil.` : `Die leere ${U.SN[i]} klingt gedämpft. Ein Finger liegt darauf: Wölb die Finger stärker.`;
        case 'string': return `Das war eine andere Saite. Zupf die ${U.SN[i]}.`;
        default: return `Gehört: ${T.SHARPS[((Math.round(c.heard) % 12) + 12) % 12]}, gesucht: ${T.SHARPS[midi(i) % 12]}. Ist die Gitarre gestimmt?`;
      }
    }
    function paint() {
      $$('.gs', box).forEach(el => { const i = +el.dataset.s; el.classList.toggle('cur', i === order[k]); el.classList.toggle('ok', res[i] === 'ok'); el.classList.toggle('bad', res[i] === 'bad'); });
      const i = order[k];
      if (i !== undefined) msg(`Zupf die ${U.SN[i]}${sh.f[i] > 0 ? ` (${sh.f[i]}. Bund)` : ' (leer)'}`);
    }
    function arm(grace) { const i = order[k]; tries = 0; chk = new R.StringCheck(A.det, i, sh.f[i], capo, order.filter(j => j !== i).map(midi), grace); }
    function next() { if (k >= order.length) return finish(); arm(0.15); paint(); }
    function tick() {
      updMeter(box);
      if (k >= order.length || !chk) return;
      const r = chk.update(), i = order[k];
      if (r === 'ok') {
        if (res[i] !== 'bad') first++;
        res[i] = 'ok';
        box.classList.add('flash'); setTimeout(() => box.classList.remove('flash'), 200);
        k++;
        next();
      } else if (r === 'bad') {
        res[i] = 'bad';
        tries++;
        paint();
        msg(why(chk, i) + (tries >= 3 ? ' Du kannst die Saite auch fürs Erste überspringen.' : ''), 'bad');
      }
    }
    function start() {
      res = new Array(6).fill(null); k = 0; first = 0;
      box.innerHTML = `<div class="gcheck">
        <div class="bigdiag">${U.diagram(sym, { lefty: st.settings.lefty })}</div>
        <ol class="gstr" aria-label="Saiten">${[5, 4, 3, 2, 1, 0].map(i => `<li class="gs${sh.f[i] < 0 ? ' mute' : ''}" data-s="${i}"><b>${'EADGBe'[i]}</b><span>${esc(what(i))}</span><i aria-hidden="true"></i></li>`).join('')}</ol>
        <p class="msg" aria-live="polite"></p>${meterHTML()}
        <div class="btnrow"><button class="btn ghost" data-gskip>Saite überspringen</button></div></div>`;
      $('[data-gskip]', box).addEventListener('click', () => { const i = order[k]; if (i === undefined) return; if (!res[i]) res[i] = 'bad'; k++; next(); });
      arm(0);
      paint();
      clearInterval(id);
      id = setInterval(tick, 45);
    }
    function finish() {
      clearInterval(id);
      const n = order.length, bad = order.filter(i => res[i] !== 'ok');
      box.innerHTML = `<div class="gcheck done">
        <div class="bigdiag">${U.diagram(sym, { lefty: st.settings.lefty })}</div>
        <h3>${first === n ? 'Alle Saiten klingen sauber!' : `${first} von ${n} Saiten auf Anhieb sauber`}</h3>
        <p class="lead">${first === n ? 'Genau so soll der Griff klingen.' : bad.length ? esc(`Noch nicht sauber: ${bad.map(i => U.SN[i]).join(', ')}. ${chordTip(sym)}`) : 'Am Ende hat jede Saite geklungen. Beim nächsten Mal klappt es auf Anhieb.'}</p>
        <div class="btnrow"><button class="btn" data-gagain>${icon('restart')}Nochmal prüfen</button><button class="btn primary" data-gdone>Weiter</button></div></div>`;
      if (first === n) { jingle(3); revChord(sym, 'good'); }
      $('[data-gagain]', box).addEventListener('click', start);
      $('[data-gdone]', box).addEventListener('click', () => { if (onDone) onDone(n ? first / n : 1); });
    }
    if (sub) sub.add(() => clearInterval(id));
    start();
  }
  function openStringCheck(sym, capo = 0, onClose) {
    const o = overlay('full', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>${U.cnH(sym)} · Saite für Saite</h2><span></span></header>
      <div class="ovb"><p class="note gnote">Halte den Griff und zupf jede Saite einzeln, von der dicken zur dünnen. Die App sagt dir, welche noch nicht sauber klingt und woran es liegt.</p><div class="gbox"></div></div>`, { practice: true, onClose });
    const box = $('.gbox', o.el);
    micGate(box, () => griffCheck(box, o, sym, capo, () => o.close()));
  }

  // Wechsel-Training (1 Minute)
  function openChangeTrainer() {
    // Wer die vollen Griffe noch nicht kann, startet mit Em und Mini-G
    const known = knownChords();
    const pick = st.changes.last || (known.has('G') && known.has('C') ? ['G', 'C'] : ['Em', 'G*']);
    const opts = [...LIB.slice(0, 16), ...MINI_LIB];
    const optHTML = sel => `<optgroup label="Volle Griffe">${LIB.slice(0, 16).map(c => `<option value="${esc(c)}" ${c === sel ? 'selected' : ''}>${esc(c)}</option>`).join('')}</optgroup><optgroup label="Mini-Griffe">${MINI_LIB.map(c => `<option value="${esc(c)}" ${c === sel ? 'selected' : ''}>${esc(U.cn(c))}</option>`).join('')}</optgroup>`;
    if (!opts.includes(pick[0]) || !opts.includes(pick[1])) pick.splice(0, 2, 'G', 'C');
    const o = overlay('full', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>Wechsel-Training</h2><span></span></header>
      <div class="ovb"><p class="note ctnote">Eine Minute lang zwischen zwei Akkorden wechseln. Jeder erkannte Wechsel zählt. Das ist die schnellste Methode, Griffwechsel flüssig zu bekommen.</p>
      <div class="pickrow"><select data-a aria-label="Erster Griff">${optHTML(pick[0])}</select>${icon('swap')}<select data-b aria-label="Zweiter Griff">${optHTML(pick[1])}</select></div>
      <p class="best"></p><p class="ctip pre"></p><div class="ct"></div></div>`, { practice: true });
    const box = $('.ct', o.el);
    const best = () => {
      const a = $('[data-a]', o.el).value, b = $('[data-b]', o.el).value, k = [a, b].sort().join('-');
      $('.best', o.el).textContent = st.changes[k] ? `Dein Rekord: ${st.changes[k]} Wechsel` : 'Noch kein Rekord';
      // Tipp für beide Richtungen, wenn sie sich unterscheiden
      const t1 = a !== b ? changeTip(a, b, 2) : '', t2 = a !== b ? changeTip(b, a, 2) : '';
      const ct = $('.ctip.pre', o.el);
      ct.innerHTML = t1 ? `<b>${U.cnH(a)} → ${U.cnH(b)}:</b> ${esc(t1)}${t2 && t2 !== t1 ? `<br><b>${U.cnH(b)} → ${U.cnH(a)}:</b> ${esc(t2)}` : ''}` : '';
      ct.hidden = !t1;
    };
    best();
    o.el.addEventListener('change', best);
    micGate(box, () => {
      box.innerHTML = `<button class="btn primary big wide" data-go>${icon('play')}Start (60 s)</button>`;
      box.addEventListener('click', e => {
        if (!e.target.closest('[data-go]')) return;
        const a = $('[data-a]', o.el).value, b = $('[data-b]', o.el).value;
        if (a === b) return U.toast('Wähl zwei verschiedene Akkorde.');
        st.changes.last = [a, b];
        runChange(box, o, [a, b], null, 60, n => {
          const k = [a, b].sort().join('-'), rec = n > (st.changes[k] || 0);
          if (rec) st.changes[k] = n;
          save(true);
          box.innerHTML = `<div class="result"><h3>${n} Wechsel</h3><p>${rec ? 'Neuer Rekord!' : 'Rekord: ' + st.changes[k]}</p><button class="btn primary big wide" data-go>${icon('restart')}Nochmal</button></div>`;
          best();
        });
      });
    });
  }

  // Wechsel üben: entweder Anzahl (reps) oder Zeit (secs). cb(anzahl, durchschnittszeit)
  /* ================= Wechsel-Tipps: Ankerfinger ================= */
  const FNAME = { 1: 'Zeigefinger', 2: 'Mittelfinger', 3: 'Ringfinger', 4: 'kleiner Finger' };
  const FACC = { 1: 'den Zeigefinger', 2: 'den Mittelfinger', 3: 'den Ringfinger', 4: 'den kleinen Finger' };
  const SDAT = ['tiefen E-Saite', 'A-Saite', 'D-Saite', 'G-Saite', 'B-Saite', 'hohen e-Saite'];
  const SFROM = ['tiefen E-', 'A-', 'D-', 'G-', 'B-', 'hohen e-'];
  // „Der Ringfinger“, „Zeige- und Mittelfinger“
  function fingersTxt(gs) {
    if (gs.length === 1) return gs[0] === 4 ? 'Der kleine Finger' : 'Der ' + FNAME[gs[0]];
    const n = gs.map(g => FNAME[g]), last = n.pop();
    return (gs.includes(4) ? n : n.map(x => x.replace('finger', '-'))).join(', ') + ' und ' + last;
  }
  // Tipp für den Wechsel a → b aus den Griffbildern: was bleibt liegen, was gleitet, was zuerst
  function changeTip(a, b, max = 2) {
    const m = T.moveInfo(a, b);
    if (!m) return '';
    const out = [];
    if (m.shift) out.push(`${fingersTxt(m.hop.map(h => h.g))} rutschen zusammen eine Saite weiter zu den ${m.shift > 0 ? 'dünnen' : 'dicken'} Saiten, die Form bleibt gleich.`);
    if (m.keep.length) out.push(`${fingersTxt(m.keep.map(k => k.g))} ${m.keep.length > 1 ? 'bleiben' : 'bleibt'} liegen.`);
    for (const x of m.slide) out.push(`${fingersTxt([x.g])} gleitet auf der ${SDAT[x.s]} vom ${x.from}. in den ${x.to}. Bund.`);
    if (!m.shift) for (const h of m.hop) out.push(`${fingersTxt([h.g])} bleibt im ${h.f}. Bund und wechselt von der ${SFROM[h.from]} auf die ${U.SN[h.to]}.`);
    const rest = [...m.move, ...m.add].sort((x, y) => x.s - y.s);
    if (out.length) {
      if (rest.length === 1) { const r = rest[0]; out.push(m.add.includes(r) ? `Dazu kommt ${FACC[r.g].replace(/^den /, 'der ').replace('kleinen', 'kleine')} auf die ${U.SN[r.s]}, ${r.f}. Bund.` : `Nur ${FACC[r.g].replace(/^den /, 'der ').replace('kleinen', 'kleine')} wandert auf die ${U.SN[r.s]}, ${r.f}. Bund.`); }
    } else if (rest.length === 1) out.push(`Setz ${FACC[rest[0].g]} auf die ${U.SN[rest[0].s]}, ${rest[0].f}. Bund.`);
    else if (rest.length === 2) out.push(`Setz zuerst ${FACC[rest[0].g]} auf die ${U.SN[rest[0].s]}, ${rest[0].f}. Bund, dann ${FACC[rest[1].g]} auf die ${U.SN[rest[1].s]}, ${rest[1].f}. Bund.`);
    else if (rest.length) out.push(`Setz zuerst ${FACC[rest[0].g]} auf die ${U.SN[rest[0].s]}, ${rest[0].f}. Bund.`, 'Der Basston klingt beim Anschlag zuerst, die anderen Finger folgen.');
    return out.slice(0, max).join(' ');
  }
  // Welche Saiten im Zielgriff liegen bleiben bzw. nur gleiten (für die Ringe im Griffbild)
  function changeMarks(a, b) {
    const m = a && b ? T.moveInfo(a, b) : null;
    if (!m) return {};
    return { keep: new Set(m.keep.map(k => k.s)), glide: new Set([...m.slide.map(x => x.s), ...m.hop.map(h => h.to)]) };
  }

  // Griffwechsel üben. rounds > 1: mehrere Runden, damit der Wechsel wirklich sitzt:
  // Runde 1 in Ruhe mit Griffbild, Runde 2 zügiger mit Ziel-Zeit, Runde 3 aus dem Kopf (Griffbild erst, wenn du hängst)
  function runChange(box, o, chords, reps, secs, cb, capo = 0, rounds = 1) {
    let i = 0, n = 0, chk = null, t0 = performance.now(), lastOk = 0, times = [];
    let round = 1, paused = false, goal = 0, peek = false;
    const all = [], RN = ['In Ruhe', 'Zügiger', 'Aus dem Kopf'];
    const tgt = k => chords[k % chords.length];
    const avgOf = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 9);
    box.innerHTML = `<div class="chg${rounds > 1 ? ' rounds' : ''}">
      ${rounds > 1 ? `<div class="chg-round"><b class="rn"></b><span class="rdots">${Array.from({ length: rounds }, () => '<i></i>').join('')}</span><small class="rg"></small></div>` : ''}
      <div class="chg-now"><span class="lbl">Greif</span><div class="cname"></div><div class="cdiag"></div></div>
      <div class="chg-next"><span class="lbl">Danach</span><div class="cname sm"></div></div>
      <div class="chg-stat"><b class="cnt">0</b><span>${reps ? 'von ' + reps + ' Wechseln' : 'Wechsel'}</span>${secs ? '<b class="tm">' + secs + '</b><span>Sekunden</span>' : ''}</div>
      <p class="ctip" aria-live="polite"></p>
      <p class="msg">Schlag den Akkord an</p>${RIGHT}<p class="klang" aria-live="polite"></p>${meterHTML()}
      <div class="chg-pause" hidden></div></div>`;
    let force = false;
    const rb = rightHelper(box, () => { force = true; });
    o.add(rb.hide);
    // Klang: nach jedem Griff kurz melden, in der Rundenpause zusammenfassen
    const kws = {}, kstat = {};
    let kStop = () => {}, kT = 0, cov = false, noT = false;
    const klangFor = (frame, c) => {
      tuneAfter(frame, c, capo);
      kStop(); kStop = klangAfter(frame, c, capo, kws[c] = kws[c] || new R.KlangWatch(), (v, r) => {
        klangCount(kstat, c, r);
        const k = $('.klang', box);
        if (!k) return;
        clearTimeout(kT);
        if (v.state === 'dead') { k.className = 'klang dead'; k.innerHTML = `${U.cnH(c)}: ${esc(v.strings.map(d => U.SN[d]).join(', '))} stumpf`; kT = setTimeout(() => { k.className = 'klang'; k.textContent = ''; }, 3200); }
        else if (v.state === 'clean') { k.className = 'klang clean'; k.innerHTML = `${icon('check')}${U.cnH(c)} sauber`; kT = setTimeout(() => { k.className = 'klang'; k.textContent = ''; }, 1500); }
      });
    };
    o.add(() => { kStop(); clearTimeout(kT); });
    const klangSum = () => { const b = klangBad(kstat)[0]; return b ? `<p class="ksum bad">${U.cnH(b.c)}: Die ${U.SN[b.s]} klang ${b.k}-mal von ${b.n} stumpf. ${esc(klangTip(b.c, b.s).replace(/^Die [^.]*klingt stumpf\. /, ''))}</p>` : klangN(kstat) >= 4 ? `<p class="ksum ok">${icon('check')}Die Griffe klingen sauber.</p>` : ''; };
    const root = $('.chg', box);
    let since = performance.now(), tipped = false;
    const roundHead = () => {
      if (rounds < 2) return;
      $('.rn', box).textContent = `Runde ${round} von ${rounds} · ${RN[Math.min(round, 3) - 1]}`;
      $$('.rdots i', box).forEach((d, k) => { d.classList.toggle('done', k < round - 1); d.classList.toggle('now', k === round - 1); });
      $('.rg', box).textContent = round === 2 && goal ? `Ziel: unter ${fmt1(goal)} s pro Wechsel` : round >= 3 ? 'Ohne Griffbild. Hängst du, erscheint es.' : 'Lass dir Zeit, sauber vor schnell.';
      root.classList.toggle('blind', round >= 3);
    };
    const show = () => {
      const prev = i > 0 ? tgt(i - 1) : null, tip = prev && round < 3 ? changeTip(prev, tgt(i)) : '';
      $('.chg-now .cname', box).innerHTML = U.cnH(tgt(i));
      $('.chg-now .cdiag', box).innerHTML = U.diagram(tgt(i), Object.assign({ lefty: st.settings.lefty }, changeMarks(prev, tgt(i))));
      $('.chg-next .cname', box).innerHTML = U.cnH(tgt(i + 1));
      const ct = $('.ctip', box);
      ct.textContent = tip;
      ct.hidden = !tip;
      chk = new R.ChordCheck(A.det, tgt(i), capo, st.settings.sens, i > 0 ? 0.25 : 0);
      since = performance.now(); tipped = false; peek = false;
      root.classList.remove('peek');
    };
    roundHead();
    show();
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearInterval(id);
      // Gewertet wird die letzte Runde: so zählt, wie gut der Wechsel am Ende sitzt
      cb(n + all.length, avgOf(times.length ? times : all), { rounds: round, all });
    };
    const nextRound = () => {
      const avg = avgOf(times), best = times.length ? Math.min(...times) : 0;
      all.push(...times);
      if (round === 1) goal = Math.max(1.2, Math.min(3, Math.round(avg * 0.8 * 10) / 10));
      paused = true;
      const nextName = RN[Math.min(round + 1, 3) - 1];
      const nextTxt = round + 1 === 2 ? `Runde 2: zügiger. Ziel: unter ${fmt1(goal)} s.` : `Runde ${round + 1}: ${nextName.toLowerCase()}. Das Griffbild kommt nur, wenn du hängst.`;
      const pz = $('.chg-pause', box);
      pz.innerHTML = `<h3>Runde ${round} geschafft</h3><p>Ø ${fmt1(avg)} s pro Wechsel${best ? `, schnellster ${fmt1(best)} s` : ''}.${round === 2 && goal ? (avg <= goal ? ' Ziel erreicht!' : ' Fast, das Ziel bleibt.') : ''}</p>${klangSum()}<p class="nxr">${esc(nextTxt)}</p><button class="btn primary" data-goon>Weiter <span class="cd">4</span></button>`;
      pz.hidden = false;
      let left = 4;
      const go = () => {
        if (!paused) return;
        clearInterval(cdI);
        pz.hidden = true;
        round++; i = 0; n = 0; times = []; paused = false;
        $('.cnt', box).textContent = 0;
        roundHead(); show();
        $('.msg', box).textContent = 'Schlag den ersten Akkord an';
      };
      const cdI = setInterval(() => { left--; const c = $('.cd', pz); if (c) c.textContent = left; if (left <= 0) go(); }, 1000);
      o.add(() => clearInterval(cdI));
      $('[data-goon]', pz).addEventListener('click', go);
    };
    const id = setInterval(() => {
      updMeter(box);
      if (paused) return;
      if (covered(box)) { cov = true; return; }
      if (cov) { cov = false; chk.rearm(0.3); since = performance.now(); noT = true; }   // unterbrochen: dieser Wechsel zählt ohne Zeit
      if (secs) {
        const left = Math.max(0, secs - (performance.now() - t0) / 1000);
        $('.tm', box).textContent = Math.ceil(left);
        if (left <= 0) return finish();
      }
      const s = force ? 'ok' : chk.update();
      force = false;
      const msg = $('.msg', box);
      if (s === 'ok') {
        const now = performance.now();
        let dt = 0;
        rb.hide();
        klangFor(chk.onset && chk.onset.frame, tgt(i));
        if (i > 0) { n++; if (!noT) { dt = (now - lastOk) / 1000; times.push(dt); recordChange(tgt(i - 1), tgt(i), dt); } }
        noT = false;
        lastOk = now;
        $('.cnt', box).textContent = n;
        box.classList.add('flash'); setTimeout(() => box.classList.remove('flash'), 250);
        i++;
        if (reps && n >= reps) { if (round < rounds) return nextRound(); return finish(); }
        show();
        msg.textContent = i === 1 ? 'Gut! Jetzt wechseln.' : dt ? `${fmt1(dt)} s${round === 2 && goal ? (dt <= goal ? ' · unter dem Ziel' : '') : ''}` : '';
        msg.classList.toggle('good', !!(round === 2 && goal && dt && dt <= goal));
      } else if (s === 'wrong') { msg.textContent = wrongHint(chk, tgt(i)); rb.wrong(chk, tgt(i), capo, 'wechsel'); }
      else if (!peek && round >= 3 && performance.now() - since > 5000) {
        // Aus dem Kopf, aber hängst du: Griffbild als Hilfe einblenden
        peek = true; root.classList.add('peek');
      } else if (!tipped && !secs && performance.now() - since > 12000) {
        // Hängt ein Wechsel lange: ruhig bleiben, kleiner Trick statt Druck
        tipped = true;
        msg.textContent = 'Lass dir Zeit. Forme den Griff kurz in der Luft und setz dann alle Finger zusammen auf.';
      }
    }, 50);
    o.add(() => clearInterval(id));
  }

  // Metronom
  function openMetronome() {
    let bpm = 80, beats = 4, m = null, taps = [];
    const o = overlay('full', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>Metronom</h2><span></span></header>
      <div class="ovb center"><div class="metro"><div class="mbpm"><b>${bpm}</b><span>BPM</span></div>
      <div class="mdots">${Array.from({ length: 4 }, () => '<i></i>').join('')}</div>
      <input type="range" min="40" max="200" value="${bpm}" data-bpm aria-label="Tempo">
      <div class="seg" data-beats>${[2, 3, 4].map(b => `<button data-b="${b}" class="${b === beats ? 'on' : ''}">${b}/4</button>`).join('')}</div>
      <div class="btnrow"><button class="btn" data-tap>Tap</button><button class="btn primary big" data-go>${icon('play')}Start</button></div></div></div>`);
    const dots = () => { $('.mdots', o.el).innerHTML = Array.from({ length: beats }, () => '<i></i>').join(''); };
    const restart = () => { if (m) { m.stop(); m = A.ctx && S.metronome(bpm, beats, b => { $$('.mdots i', o.el).forEach((d, i) => d.classList.toggle('on', i === b)); }); } };
    o.el.addEventListener('input', e => { if (e.target.dataset.bpm !== undefined) { bpm = +e.target.value; $('.mbpm b', o.el).textContent = bpm; restart(); } });
    o.el.addEventListener('click', e => {
      const b = e.target.closest('[data-b]');
      if (b) { beats = +b.dataset.b; $$('[data-b]', o.el).forEach(x => x.classList.toggle('on', x === b)); dots(); restart(); }
      if (e.target.closest('[data-go]')) {
        A.unlock();
        if (m) { m.stop(); m = null; $('[data-go]', o.el).innerHTML = icon('play') + 'Start'; }
        else { m = S.metronome(bpm, beats, bb => { $$('.mdots i', o.el).forEach((d, i) => d.classList.toggle('on', i === bb)); }); $('[data-go]', o.el).innerHTML = icon('pause') + 'Stopp'; }
      }
      if (e.target.closest('[data-tap]')) {
        const now = performance.now();
        taps = taps.filter(t => now - t < 2500); taps.push(now);
        if (taps.length >= 3) {
          const d = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
          bpm = Math.max(40, Math.min(200, Math.round(60000 / d)));
          $('.mbpm b', o.el).textContent = bpm; $('[data-bpm]', o.el).value = bpm; restart();
        }
      }
    });
    o.add(() => m && m.stop());
  }

  // Latenz messen
  function openLatency() {
    const o = overlay('full', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>Latenz messen</h2><span></span></header>
      <div class="ovb"><p class="note">Ohne Kopfhörer misst die App automatisch, wie lange ein Klick vom Lautsprecher bis zurück ins Mikro braucht. Sei dabei kurz still.</p>
      <p class="note">Mit AirPods oder Kopfhörern: Schlag bei jedem der acht Klicks die gedämpften Saiten an, genau im Takt.</p>
      <div class="lat"></div></div>`, { practice: true });
    const box = $('.lat', o.el);
    micGate(box, () => {
      box.innerHTML = `<div class="latnow">Aktuell: <b>${Math.round(st.settings.latency * 1000)} ms</b></div><button class="btn primary big wide" data-go>Messen</button><div class="prog"><i></i></div><p class="msg"></p>`;
      box.addEventListener('click', async e => {
        if (!e.target.closest('[data-go]')) return;
        A.unlock();
        $('.msg', box).textContent = 'Hör zu …';
        const r = await A.calibrate(p => { $('.prog i', box).style.transform = `scaleX(${p})`; });
        if (r.latency === null || r.spread > 0.12) {
          $('.msg', box).textContent = 'Keine sauberen Klicks gehört. Ohne Kopfhörer: lauter stellen und still sein. Mit Kopfhörern: bei jedem Klick anschlagen.';
          return;
        }
        st.settings.latency = Math.max(0, Math.min(0.4, r.latency));
        st.settings.latencyMeasured = true;
        A.latency = st.settings.latency;
        save(true);
        $('.latnow b', box).textContent = `${Math.round(st.settings.latency * 1000)} ms`;
        $('.msg', box).textContent = `Gespeichert: ${Math.round(st.settings.latency * 1000)} ms (${r.n} Klicks gehört).`;
      });
    });
  }

  /* ================= Song-Player ================= */
  function openPlayer(song, opts = {}) {
    if (!song) return;
    const o = overlay('full player-ov', `<div class="pbox"></div>`, { practice: true, onClose: opts.onClose });
    const pl = player($('.pbox', o.el), o, song, Object.assign({ standalone: true }, opts));
    return pl;
  }

  // Spieler in ein Element rendern. opts: mode ('wait'|'play'|'listen'), fixedMode, onDone(result), rhythm (Lektion), standalone
  function player(box, o, song, opts = {}) {
    const isImport = song.source === 'import';
    const ytS = opts.yt || null;   // { v, sync, baseId }: Original von YouTube statt Band, ohne Bewertung
    const P = {
      mode: ytS ? 'yt' : opts.mode || (st.songStats[song.id] && st.songStats[song.id].stars ? 'play' : 'wait'),
      // Einstieg ist schon langsamer gesetzt, deshalb dort 100 % als Start
      tempo: opts.tempo || (opts.rhythm ? 1 : (st.tempo[song.id] || (song.lv === 'einstieg' ? 1 : song.level === 2 ? 0.9 : 0.85))),
      pattern: opts.pattern || playPat(song),
      capo: opts.capo !== undefined && opts.capo !== null ? opts.capo : (song.capo || 0),
      drums: !opts.rhythm, bass: !opts.rhythm && st.settings.headphones, click: !!opts.rhythm, guide: false,
      view: opts.rhythm ? 'band' : (st.settings.view || 'band'),
      mine: !!opts.mine,   // Nur deine Griffe: unbekannte Griffe spielt die App
      loop: null       // { a, b, ramp, start, n }: Teile a bis b in Schleife
    };
    let share = 1, wAuto = null, autoT = [];
    let kstat = {}, kq = [], kws = {}, kStopW = () => {};   // Klang: gezählte stumpfe Saiten, Warteschlange im Takt, Wächter je Griff
    const loopOk = !opts.rhythm && !opts.lock;
    let full = null, loopT = 0, loopBase = P.tempo;
    let curRef = null, lastEvI = -1;
    let tl, hits, tr = null, raf = 0, state = 'idle', pauseBeat = 0, lastAna = 0, seen = new Set(), pend = [], fb = null, fbT = 0, fbK = '';
    // Gehörte Anschläge: Schlagzeit b (Taktschläge), Abweichung dt (s, null = keinem Schlag zuzuordnen)
    let strums = [], tg = null;
    let wIdx = 0, wList = [], wChk = null, wT0 = 0, wTimes = [], wPairs = [], wOff = 0, curEv = null, combo = 0, bestCombo = 0;
    const bpm = () => Math.round(song.bpm * P.tempo);

    box.innerHTML = `
      <div class="player${ytS ? ' yt' : ''}">
        <header class="ovh">
          ${opts.standalone ? `<button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button>` : '<span></span>'}
          <div class="ptitle"><b>${esc(song.title)}${song.lvLabel ? ` <em class="lvt">${esc(song.lvLabel)}</em>` : ''}</b><small class="pmeta"></small></div>
          <div class="phr"><button class="tchip" data-tempo aria-label="Tempo ändern"><b class="tcv"></b><small class="tcb"></small></button>${opts.rhythm ? '' : `<button class="icon-btn" data-set aria-label="Einstellungen">${icon('gear')}</button>`}</div>
        </header>
        <div class="pchords">
          <div class="pnow"><span class="lbl">Jetzt</span><div class="cname">–</div></div>
          <div class="pnext"><span class="lbl">Danach</span><div class="nx"><div class="cname sm">–</div><div class="cdiag sm"></div></div></div>
          <div class="pneck"></div>
          <div class="pcount" hidden></div>
        </div>
        ${opts.rhythm ? '' : `<div class="pview"><div class="seg" role="tablist"><button data-view="blatt">Akkordblatt</button><button data-view="band">Laufband</button></div></div>`}
        ${ytS ? '<div class="ytbox"><div class="ytv"></div></div>' : ''}
        <div class="pmain">
          <canvas class="hw" aria-hidden="true"></canvas>
          ${opts.rhythm ? '' : `<div class="sheetv" hidden><p class="shmeta"></p>${chordStrip(song, P.capo)}<div class="shbody">${sheetHTML(song)}</div></div>`}
        </div>
        <div class="ptime" hidden aria-live="polite">
          <div class="tgl"><span>zu früh</span><b class="tgv">Schlag mit dem Klick</b><span>zu spät</span></div>
          <div class="tgbar"><i class="z1"></i><i class="z0"></i><s></s><span class="tgd"></span></div>
        </div>
        <div class="pstat"><span class="msg"></span>${RIGHT}<span class="score"></span></div>
        <div class="pmic"></div>
        <div class="pctrl">
          <button class="icon-btn" data-restart aria-label="Von vorn">${icon('restart')}</button>
          <button class="btn primary big" data-go>${icon('play')}Start</button>
          ${loopOk ? `<button class="icon-btn lp" data-loop aria-label="In Schleife üben" aria-pressed="false">${icon('loop')}</button>` : ''}
          ${opts.fixedMode ? '<span></span>' : `<div class="seg mode" role="tablist">
            <button data-mode="wait">Warten</button><button data-mode="play">Im Takt</button><button data-mode="listen">Anhören</button></div>`}
        </div>
        <div class="psheet" hidden></div>
      </div>`;
    const cv = $('.hw', box), g2 = cv.getContext('2d');
    const css = getComputedStyle(document.documentElement);
    let colors = {};
    const resolve = () => {
      const el = document.createElement('i');
      box.appendChild(el);
      for (const n of ['--line', '--ink', '--muted', '--accent', '--ok', '--bad', '--card', '--primary']) { el.style.color = `var(${n})`; colors[n] = getComputedStyle(el).color; }
      el.remove();
    };
    resolve();
    const mq = window.matchMedia ? matchMedia('(prefers-color-scheme: dark)') : null;
    if (mq && mq.addEventListener) mq.addEventListener('change', resolve);
    const col = n => colors[n] || '#888';

    function rebuild() {
      full = timeline(song, P.capo);
      share = 1;
      if (P.mine) {
        const known = knownChords();
        let a = 0, t = 0;
        for (const e of full.events) { if (e.nc) continue; e.auto = !known.has(e.c); t += e.dur; if (!e.auto) a += e.dur; }
        share = t ? a / t : 1;
      }
      tl = P.loop ? sliceTl(full, P.loop.a, P.loop.b) : full;
      hits = hitsFor(tl, P.pattern);
      box._dbg = { tl, hits, P, song, loopPass, showResult, listenDone, tr: () => tr };
      wList = [];
      let lastC = null;
      for (const e of tl.events) { if (e.nc || !e.tgt) continue; if (e.auto) { lastC = null; continue; } if (lastC === e.c) continue; lastC = e.c; wList.push(e); }
      wAuto = null; autoT.forEach(clearTimeout); autoT = [];
      tl.events.forEach(e => { e.frames = 0; e.ok = 0; });
      strums = []; gaugeReset();
      kstat = {}; kq = []; kws = {}; kStopW();
      metaText();
      $$('.shbody .shs', box).forEach(el => el.classList.toggle('outloop', !!P.loop && !(+el.dataset.fi >= P.loop.a && +el.dataset.fi <= P.loop.b)));
      const lb = $('[data-loop]', box);
      if (lb) { lb.classList.toggle('on', !!P.loop); lb.setAttribute('aria-pressed', String(!!P.loop)); }
      const sm = $('.shmeta', box);
      if (sm) sm.textContent = [song.artist, song.year, P.capo ? `Kapo ${P.capo}. Bund` : 'ohne Kapo', song.fixed ? 'Taktlängen vom Original' : song.approx ? 'Taktlängen geschätzt' : '', song.tip || ''].filter(Boolean).join(' · ');
      $$('.shbody .ch', box).forEach(el => el.classList.remove('now', 'done', 'ok', 'bad', 'auto'));
      if (P.mine) for (const e of tl.events) if (e.auto) for (const r of e.refs) { const el = refEl(r.ref); if (el) el.classList.add('auto'); }
      curRef = null; lastEvI = -1;
      setView(P.view);
      $$('[data-mode]', box).forEach(b => b.classList.toggle('on', b.dataset.mode === P.mode));
      // Timing-Anzeige nur, wenn im Takt gespielt wird (nicht beim Warten oder Anhören, nicht beim YouTube-Video ohne Mikro)
      { const pt = $('.ptime', box); if (pt) pt.hidden = P.mode !== 'play'; const pl = $('.player', box); if (pl) pl.classList.toggle('tplay', P.mode === 'play'); }
      wIdx = 0; wTimes = []; wPairs = []; pauseBeat = 0; curEv = null; combo = 0; bestCombo = 0;
      setChord(P.mode === 'wait' ? wList[0] : tl.events[0], P.mode === 'wait' ? wList[1] : tl.events[1]);
      const e0 = P.mode === 'wait' ? wList[0] : tl.events[0];
      if (e0) markRef(e0.refs[0].ref, true);
      if (P.mine && share < 0.999 && P.mode !== 'listen') msg(`Du spielst ${pct(share)}, die grauen Griffe übernimmt die App.`);
      else msg(ytS ? `${P.capo ? `Kapo in den ${P.capo}. Bund, dann` : 'Dann'} tipp auf das Video. Die Akkorde laufen mit.`.replace(/^Dann t/, 'T') : P.mode === 'wait' ? 'Warte-Modus: Die App wartet bei jedem Akkord auf dich.' : P.mode === 'listen' ? (opts.rhythm ? 'Hör zu und schau auf die Pfeile: ▼ runter, ▲ hoch.' : 'Hör dir den Song mit Gitarre an.') : 'Mit Band im Takt. Erst kommt ein Takt zum Einzählen.');
      $('.score', box).textContent = '';
      draw(P.mode === 'wait' ? 0 : -tl.beats);
    }
    function metaText() {
      $('.pmeta', box).textContent = P.loop ? `Schleife: ${loopName()} · ${P.loop.n + 1}. Durchgang${ytS ? '' : ` · ${Math.round(P.tempo * 100)} %`}`
        : ytS ? `Original von YouTube${P.capo ? ' · Kapo ' + P.capo : ''}${(P.ytRate || 1) !== 1 ? ` · ${Math.round(P.ytRate * 100)} % Tempo` : ''}`
        : `${P.mine ? 'Nur deine Griffe · ' : song.key ? 'Tonart ' + song.key + ' · ' : ''}${P.capo ? 'Kapo ' + P.capo + ' · ' : ''}${bpm()} BPM · ${tl.beats}/4`;
      tchip();
    }
    function setView(v) {
      P.view = v;
      const sv = $('.sheetv', box);
      if (!sv) { P.view = 'band'; }
      cv.hidden = P.view !== 'band';
      if (sv) sv.hidden = P.view !== 'blatt';
      box.querySelector('.player').classList.toggle('blatt', P.view === 'blatt');
      $$('[data-view]', box).forEach(b => b.classList.toggle('on', b.dataset.view === P.view));
      if (P.view === 'band') requestAnimationFrame(() => draw(state === 'run' && tr ? tr.beatAt(A.ctx.currentTime) : (P.mode === 'wait' ? wOff : -tl.beats)));
      else if (curRef) scrollToRef(curRef, true);
    }
    function refEl(ref) { return box.querySelector(`.shbody [data-ref="${ref}"]`); }
    function scrollToRef(ref, instant) {
      const el = refEl(ref), c = $('.sheetv', box);
      if (!el || !c || c.hidden) return;
      const r = el.getBoundingClientRect(), cr = c.getBoundingClientRect();
      // nur scrollen, wenn der Akkord aus dem gut lesbaren Bereich wandert (beim Öffnen: nur, wenn er gar nicht zu sehen ist)
      const visible = r.top >= cr.top + 8 && r.bottom <= cr.bottom - (instant ? 0 : c.clientHeight * 0.3);
      if (!visible) {
        // beim Öffnen nur so weit wie nötig scrollen, damit die Griffleiste oben möglichst sichtbar bleibt
        const top = instant && r.top >= cr.top ? c.scrollTop + (r.bottom - cr.bottom) + 12 : c.scrollTop + (r.top - cr.top) - c.clientHeight * 0.3;
        c.scrollTo({ top: Math.max(0, top), behavior: instant ? 'auto' : 'smooth' });
      }
      const tx = el.closest('.txt');
      if (tx) { const left = el.offsetLeft - 48; if (left < tx.scrollLeft || el.offsetLeft + el.offsetWidth > tx.scrollLeft + tx.clientWidth) tx.scrollTo({ left: Math.max(0, left), behavior: instant ? 'auto' : 'smooth' }); }
    }
    function markRef(ref, instant) {
      if (!ref || ref === curRef) return;
      if (curRef) { const o = refEl(curRef); if (o) o.classList.remove('now'); }
      curRef = ref;
      const el = refEl(ref);
      if (el) { el.classList.add('now'); scrollToRef(ref, instant); }
    }
    const nextMine = ev => { for (let j = tl.events.indexOf(ev) + 1; j < tl.events.length; j++) { const e = tl.events[j]; if (!e.nc && !e.auto) return e; } return null; };
    function markEvent(ev, cls) { if (ev && ev.refs) for (const r of ev.refs) { const el = refEl(r.ref); if (el) { el.classList.remove('ok', 'bad', 'done'); el.classList.add(cls); } } }
    function setChord(ev, nx) {
      if (ev === curEv) return;
      curEv = ev;
      const n = $('.pnow', box), x = $('.pnext', box), lefty = st.settings.lefty;
      // Spielt gerade die App, zeigt das große Griffbild schon deinen nächsten Griff
      const auto = !!(ev && ev.auto), nm = auto ? nextMine(ev) : null, big = auto ? nm : ev;
      $('.lbl', n).textContent = auto ? 'App spielt' : 'Jetzt';
      n.classList.toggle('auto', auto);
      $('.cname', n).innerHTML = ev ? (ev.c === 'N.C.' ? 'Pause' : U.cnH(ev.c)) : '–';
      n.style.setProperty('--cc', ev && !ev.nc && !auto ? U.chordColor(ev.c) : 'var(--line)');
      $('.pneck', box).innerHTML = big && !big.nc ? U.diagram(big.c, { lefty }) : '';
      if (nm) nx = nm;
      $('.lbl', x).textContent = nm ? 'Gleich du' : 'Danach';
      x.classList.toggle('ready', !!nm);
      const nxa = !!(nx && nx.auto);
      x.classList.toggle('auto', nxa);
      $('.cname', x).innerHTML = nx ? (nx.c === 'N.C.' ? 'Pause' : U.cnH(nx.c)) : '–';
      x.style.setProperty('--cc', nx && !nx.nc && !nxa ? U.chordColor(nx.c) : 'var(--line)');
      $('.cdiag', x).innerHTML = nxa ? '<small class="papp">App</small>' : nx && !nx.nc ? U.diagram(nx.c, { lefty, compact: true }) : '';
    }
    function msg(t, kind = '') { const m = $('.msg', box); m.textContent = t; m.className = 'msg ' + kind; }
    // dunkle oder helle Schrift auf einer Farbe
    function textOn(c) {
      const m = /^#?([0-9a-f]{6})$/i.exec(c);
      if (!m) return '#fff';
      const v = parseInt(m[1], 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
      return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#1c1a17' : '#fff';
    }

    /* ----- Zeichnen: Saiten-Highway wie bei Yousician ----- */
    function draw(beat) {
      const dpr = window.devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight;
      if (!W || !H) return;
      if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
      g2.setTransform(dpr, 0, 0, dpr, 0, 0);
      g2.clearRect(0, 0, W, H);
      const ppb = Math.max(54, Math.min(140, W / 7)), x0 = Math.round(Math.min(W * 0.22, 120));
      const X = b => x0 + (b - beat) * ppb;
      const nameH = 40, hitH = P.mode === 'wait' ? 4 : 30;
      const sy = (H - nameH - hitH - 6) / 6.6, laneTop = nameH + 0.8 * sy, laneBot = laneTop + 5 * sy;
      const yI = i => laneTop + (5 - i) * sy; // Saite 0 = tiefe E (unten), 5 = hohe e (oben)
      const fhead = (css.getPropertyValue('--fhead') || 'serif').trim(), fbody = (css.getPropertyValue('--fbody') || 'sans-serif').trim();
      // Griffbrett-Holz
      const wy = nameH, wh = 6.6 * sy;
      const grd = g2.createLinearGradient(0, wy, 0, wy + wh);
      grd.addColorStop(0, '#4b3223'); grd.addColorStop(1, '#2b1d14');
      g2.fillStyle = grd; rr(0, wy, W, wh, 12); g2.fill();
      // Taktstriche
      const b0 = Math.floor(beat - x0 / ppb) - 1, b1 = Math.ceil(beat + (W - x0) / ppb) + 1;
      for (let b = Math.max(0, b0); b <= Math.min(tl.total, b1); b++) {
        const x = X(b), bar = b % tl.beats === 0;
        g2.strokeStyle = bar ? 'rgba(255,238,210,0.30)' : 'rgba(255,238,210,0.10)';
        g2.lineWidth = bar ? 2 : 1;
        g2.beginPath(); g2.moveTo(x + 0.5, wy + 4); g2.lineTo(x + 0.5, wy + wh - 4); g2.stroke();
      }
      // Saiten
      for (let i = 0; i < 6; i++) {
        const y = yI(i);
        g2.strokeStyle = i < 3 ? 'rgba(226,206,170,0.95)' : 'rgba(240,234,222,0.95)';
        g2.lineWidth = 0.9 + (5 - i) * 0.42;
        g2.beginPath(); g2.moveTo(0, y); g2.lineTo(W, y); g2.stroke();
      }
      g2.textBaseline = 'middle';
      // Akkorde: Block über alle Saiten, Griff mit Bundzahlen, Name als Etikett
      const r = Math.max(8, Math.min(sy * 0.46, 15 + Math.max(0, sy - 32) * 0.25, 22));
      for (const e of tl.events) {
        const xa = X(e.start), xb = X(e.start + e.dur);
        if (xb < -30 || xa > W + 30) continue;
        const cur = P.mode === 'wait' ? (wAuto ? wAuto === e : wList[wIdx] === e) : (beat >= e.start && beat < e.start + e.dur);
        const doneUntil = P.mode === 'wait' ? (wList[wIdx] ? wList[wIdx].start : tl.total) : beat;
        const past = e.start + e.dur <= doneUntil && (P.mode !== 'wait' || wIdx > 0);
        let res = null;
        if (past && e.tgt && !e.auto) res = P.mode === 'wait' ? 'ok' : (e.frames > 0 ? (e.ok / Math.max(1, e.frames * 0.5) >= 0.5 ? 'ok' : 'bad') : null);
        const col = e.nc || e.auto ? '#8a8f98' : U.chordColor(e.c);
        const bc = res === 'ok' ? colors['--ok'] : res === 'bad' ? colors['--bad'] : col;
        g2.globalAlpha = cur ? 0.36 : past ? 0.16 : 0.24;
        g2.fillStyle = bc;
        rr(xa + 2, laneTop - sy * 0.62, Math.max(10, xb - xa - 4), (laneBot - laneTop) + sy * 1.24, 10); g2.fill();
        g2.globalAlpha = past ? 0.6 : 1;
        g2.strokeStyle = bc; g2.lineWidth = cur ? 3.5 : 1.6; g2.stroke();
        if (e.auto) {
          // Diesen Griff spielt die App: kein Griffbild, nur der Hinweis
          g2.fillStyle = 'rgba(255,238,210,0.75)'; g2.font = `700 ${Math.round(Math.max(12, Math.min(15, sy * 0.6)))}px ${fbody}`; g2.textAlign = 'center';
          const mx = Math.max(xa + 26, Math.min(xb - 26, Math.max(xa + (xb - xa) / 2, Math.min(xb - 30, x0 + 34))));
          if (xb - xa > 44) g2.fillText('App', mx, (laneTop + laneBot) / 2);
        } else if (!e.nc) {
          const sh = T.shapeFor(e.c);
          // Griff bleibt an der Jetzt-Linie stehen, solange der Akkord läuft
          const cx = cur ? Math.min(Math.max(xa + r + 7, x0 + r + 10), Math.max(xa + r + 7, xb - r - 7)) : xa + r + 7;
          if (sh) for (let i = 0; i < 6; i++) {
            const f = sh.f[i], y = yI(i), fing = sh.g ? sh.g[i] : 0;
            g2.textAlign = 'center';
            if (f < 0) { g2.fillStyle = 'rgba(255,238,210,0.5)'; g2.font = `700 ${Math.round(r * 1.1)}px ${fbody}`; g2.fillText('×', cx, y + 1); continue; }
            if (f === 0) {
              g2.beginPath(); g2.arc(cx, y, r * 0.8, 0, Math.PI * 2);
              g2.fillStyle = '#21160f'; g2.fill(); g2.lineWidth = 2; g2.strokeStyle = '#f4ead6'; g2.stroke();
              g2.fillStyle = '#f4ead6'; g2.font = `800 ${Math.round(r * 0.95)}px ${fbody}`; g2.fillText('0', cx, y + 1);
              continue;
            }
            g2.beginPath(); g2.arc(cx, y, r, 0, Math.PI * 2);
            g2.fillStyle = U.FINGER[fing] || '#6b7280'; g2.fill();
            g2.lineWidth = 1.6; g2.strokeStyle = 'rgba(255,255,255,0.9)'; g2.stroke();
            g2.fillStyle = '#fff'; g2.font = `800 ${Math.round(r * 1.08)}px ${fbody}`; g2.fillText(String(f), cx, y + 1);
          }
        }
        g2.globalAlpha = 1;
        const label = e.c === 'N.C.' ? 'Pause' : U.cn(e.c);
        g2.font = `700 ${cur ? 25 : 21}px ${fhead}`;
        const tw = g2.measureText(label).width + 20, th = nameH - 8;
        let lx = cur ? Math.max(xa + 2, x0 + 8) : xa + 2;
        lx = Math.min(lx, Math.max(xa + 2, xb - tw - 2));
        if (lx + tw > -10 && lx < W + 10) {
          g2.globalAlpha = past ? 0.55 : 1;
          g2.fillStyle = bc; rr(lx, 4, tw, th, 10); g2.fill();
          if (cur) {
            const hot = P.mode === 'play' && e.frames >= 3 && e.ok / e.frames >= 0.5;
            g2.lineWidth = hot ? 4 : 2.5; g2.strokeStyle = hot ? colors['--ok'] : colors['--ink'];
            if (hot) { g2.shadowColor = colors['--ok']; g2.shadowBlur = 14; }
            g2.stroke(); g2.shadowBlur = 0;
          }
          g2.fillStyle = textOn(bc); g2.textAlign = 'left';
          g2.fillText(label, lx + 10, 4 + th / 2 + 1);
          // Songteil (Strophe, Refrain …) neben dem ersten Akkord des Teils
          if (e.sec) {
            g2.font = `700 11.5px ${fbody}`;
            const sn = e.sec.toUpperCase(), sw = g2.measureText(sn).width;
            if (xb - (lx + tw) > sw + 16) { g2.fillStyle = colors['--muted']; g2.fillText(sn, lx + tw + 8, 4 + th / 2 + 1); }
          }
          g2.globalAlpha = 1;
        }
      }
      // Fortschritt im Song
      g2.fillStyle = colors['--line']; g2.fillRect(0, H - 3, W, 3);
      g2.fillStyle = colors['--primary']; g2.fillRect(0, H - 3, W * Math.max(0, Math.min(1, beat / Math.max(1, tl.total))), 3);
      // Saitennamen am linken Rand
      g2.font = `700 11px ${fbody}`; g2.textAlign = 'left';
      for (let i = 0; i < 6; i++) { g2.fillStyle = 'rgba(43,29,20,0.85)'; g2.fillRect(0, yI(i) - 7, 15, 14); g2.fillStyle = 'rgba(255,238,210,0.75)'; g2.fillText('EADGBe'[i], 4, yI(i) + 1); }
      // Anschläge
      if (P.mode !== 'wait') {
        const hy = wy + wh + hitH / 2 + 2;
        for (const h of hits) {
          const x = X(h.at);
          if (x < -10 || x > W + 10) continue;
          g2.fillStyle = h.res === 'perfect' ? colors['--ok'] : h.res === 'good' ? colors['--primary'] : h.res === 'miss' ? colors['--bad'] : colors['--muted'];
          g2.globalAlpha = h.res === 'quiet' ? 0.35 : h.res ? 1 : 0.8;
          // Pfeile: ▼ Abschlag, ▲ Aufschlag (kleiner, wenn die Schläge eng stehen)
          const z = Math.max(4.5, Math.min(8, ppb * 0.2));
          if (h.k === 'b') {
            // Bass: Punkt mit dem Namen der Saite
            g2.beginPath(); g2.arc(x, hy, 10, 0, Math.PI * 2); g2.fill();
            g2.fillStyle = colors['--card']; g2.font = `800 12px ${fbody}`; g2.textAlign = 'center'; g2.fillText('EADGBe'[h.bs || 0], x, hy + 1); g2.textAlign = 'left';
          }
          else if (h.dir === 'up') { g2.beginPath(); g2.moveTo(x - z, hy + z); g2.lineTo(x + z, hy + z); g2.lineTo(x, hy - z); g2.closePath(); g2.fill(); }
          else { g2.beginPath(); g2.moveTo(x - z, hy - z); g2.lineTo(x + z, hy - z); g2.lineTo(x, hy + z); g2.closePath(); g2.fill(); }
        }
        g2.globalAlpha = 1;
        // Wo du wirklich angeschlagen hast: heller Strich, verbunden mit dem Schlag, zu dem er zählt
        // (links davon = zu früh, rechts = zu spät). Anschläge ohne Schlag in der Nähe bleiben grau.
        if (P.mode === 'play') {
          for (const t of strums) {
            const x = X(t.b);
            if (x < -10 || x > W + 10) continue;
            const c = t.dt === null ? colors['--muted'] : Math.abs(t.dt) <= 0.075 ? colors['--ok'] : '#e9a23b';
            if (t.h) { g2.strokeStyle = c; g2.lineWidth = 2; g2.beginPath(); g2.moveTo(X(t.h.at), hy - hitH / 2 + 2); g2.lineTo(x, hy - hitH / 2 + 2); g2.stroke(); }
            g2.fillStyle = '#fff8ec'; g2.fillRect(x - 2.5, hy - hitH / 2, 5, hitH - 2);
            g2.fillStyle = c; g2.fillRect(x - 1.5, hy - hitH / 2 + 1, 3, hitH - 4);
          }
        }
      }
      // Jetzt-Linie mit Schein
      g2.globalAlpha = 0.2; g2.fillStyle = colors['--accent']; g2.fillRect(x0 - 8, wy, 16, wh); g2.globalAlpha = 1;
      g2.strokeStyle = colors['--accent']; g2.lineWidth = 3.5;
      g2.beginPath(); g2.moveTo(x0, 2); g2.lineTo(x0, H - 2); g2.stroke();
      // Urteil zum letzten Anschlag steigt an der Jetzt-Linie auf und verblasst
      const left = fbT - performance.now();
      if (fb && left > 0 && P.mode === 'play') {
        const k = 1 - left / 750, fs = Math.round(Math.max(15, Math.min(24, wh * 0.11)));
        g2.font = `800 ${fs}px ${fbody}`;
        const tw2 = g2.measureText(fb).width + 18, tx = Math.min(W - tw2 / 2 - 4, x0 + 14 + tw2 / 2), ty = wy + wh * 0.32 - k * 18;
        g2.globalAlpha = Math.max(0, 1 - k * k);
        g2.fillStyle = 'rgba(28,18,12,0.72)'; rr(tx - tw2 / 2, ty - fs * 0.75, tw2, fs * 1.5, fs * 0.75); g2.fill();
        g2.fillStyle = fbK === 'good' ? colors['--ok'] : fbK === 'bad' ? colors['--bad'] : '#f4ead6';
        g2.textAlign = 'center'; g2.fillText(fb, tx, ty + 1); g2.textAlign = 'left';
        g2.globalAlpha = 1;
      }
    }
    function rr(x, y, w, h, r) { g2.beginPath(); g2.moveTo(x + r, y); g2.arcTo(x + w, y, x + w, y + h, r); g2.arcTo(x + w, y + h, x, y + h, r); g2.arcTo(x, y + h, x, y, r); g2.arcTo(x, y, x + w, y, r); g2.closePath(); }

    /* ----- Im Takt / Anhören ----- */
    function startPlay(from) {
      A.unlock();
      const vol = st.settings.band;
      S.setLevels({ drums: 0.75 * vol, bass: (st.settings.headphones ? 0.7 : 0.45) * vol, click: opts.rhythm ? 0.9 : 0.6, guitar: 0.8 });
      const listen = P.mode === 'listen';
      if (listen || st.settings.headphones) S.warmGuitar([...new Set(tl.events.flatMap(e => e.midi || []))]);
      else if (P.mine) S.warmGuitar([...new Set(tl.events.flatMap(e => (e.auto ? e.midi : null) || []))]);
      tr = new S.Transport(tl, {
        bpm: bpm(), groove: opts.rhythm ? 'click' : song.groove || 'two', countIn: 1,
        click: P.click || opts.rhythm, bass: P.bass || listen, drums: P.drums && !opts.rhythm, guide: listen || (P.guide && st.settings.headphones),
        pattern: P.pattern, patHits: DATA.PATTERNS[P.pattern].hits(tl.beats),
        onEnd: () => finishPlay()
      });
      tr.start(from || 0);
      state = 'run';
      if (P.mine) msg('');
      $('[data-go]', box).innerHTML = icon('pause') + 'Pause';
      if (A.det) { seen = new Set(A.det.onsets.map(x => x.frame)); pend = []; }
      loop();
    }
    function loop() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
      if (state !== 'run' || !tr) return;
      const ctx = A.ctx, beat = tr.beatAt(ctx.currentTime);
      // Einzählen
      const pc = $('.pcount', box);
      if (beat < 0) { pc.hidden = false; pc.textContent = Math.floor(beat + tr.countBeats) + 1; } else pc.hidden = true;
      const ev = eventAt(tl, Math.max(0, beat));
      if (ev) {
        const ei = tl.events.indexOf(ev);
        setChord(ev, tl.events[ei + 1]);
        const rr = ev.refs.find(r => beat >= r.start && beat < r.start + r.dur) || ev.refs[0];
        if (P.view === 'blatt' && beat >= 0) markRef(rr.ref);
        if (ei !== lastEvI) {
          if (lastEvI >= 0 && P.mode === 'play') { const pe = tl.events[lastEvI]; if (pe.tgt && !pe.auto) markEvent(pe, pe.frames && pe.ok / Math.max(1, pe.frames * 0.5) >= 0.5 ? 'ok' : 'bad'); }
          lastEvI = ei;
        }
      }
      if (P.view === 'band') draw(beat);
      if (P.mode === 'play' && A.det) detectPlay(beat);
      if (fb && performance.now() > fbT) { fb = null; msg(''); }
      updMeter(box);
    }
    function detectPlay(beatNow) {
      const det = A.det, spb = 60 / bpm();
      // Akkord-Frames (~ alle 50 ms)
      if (performance.now() - lastAna > 48) {
        lastAna = performance.now();
        const a = det.analyze();
        const bEnd = tr.beatAt(A.playedAt(det.total)), w0 = det.total - det.chromaN;
        const e = eventAt(tl, bEnd);
        // Nur Fenster werten, die ganz in diesem Akkord liegen und hinter dem letzten Anschlag beginnen: Davor klingt
        // noch der alte Akkord, im Anschlag selbst die Obertöne. Und nur, solange etwas klingt (ein Schlag pro Takt
        // verklingt, das ist kein Fehlgriff).
        let lastOn = -1e12, bassOn = false;
        for (const o of det.onsets) if (o.frame <= det.total && o.frame > lastOn) { lastOn = o.frame; if (o.hit) bassOn = o.hit.k === 'b'; }
        // Nach einem Basston klingt nicht der ganze Griff: nicht werten
        if (!bassOn && e && e.tgt && !e.auto && tr.beatAt(A.playedAt(w0)) >= e.start && w0 >= lastOn + 0.03 * det.sr && a.db > -60) {
          e.frames++;
          const m = R.judge(a.chroma, e.tgt, st.settings.sens);
          if (m.ok) e.ok++;
        }
      }
      // Anschläge
      for (const on of det.onsets) if (!seen.has(on.frame)) { seen.add(on.frame); pend.push(on); }
      // Ein Anschlag braucht 9 Saiten-Teiltöne (Schlagzeug und Klicks aus dem Lautsprecher haben bis zu 8),
      // oder 6 bis 8, wenn die neue Energie fast ganz tonal ist (Klicks und Schlagzeug sind das nicht).
      pend = pend.filter(on => {
        let real = R.strumIsReal(det, on, 9, true);
        if (real === null) return true;
        const b = tr.beatAt(A.playedAt(on.frame));
        // Boom-Chick: Der einzelne Basston geht im klingenden Griff leicht unter, deshalb gezielt nach ihm hören
        if (!real) {
          const bh = hits.find(h => h.k === 'b' && !h.res && Math.abs(b - h.at) * spb <= 0.17);
          if (bh) real = R.bassReal(det, on, bassMidis(bh.ev.c));
          if (real === null) return true;
        }
        if (!real) return false;
        let best = null, bd = 1e9;
        for (const h of hits) { if (h.res) continue; const d = (b - h.at) * spb; if (Math.abs(d) < Math.abs(bd)) { bd = d; best = h; } }
        // Anschläge der App-Gitarre aus dem Lautsprecher sind nicht deine
        if (P.mine && !(best && Math.abs(bd) <= 0.17)) { const ea = eventAt(tl, b + 0.06 / spb); if (ea && ea.auto) return false; }
        if (best && Math.abs(bd) <= 0.17) {
          on.hit = best;
          best.res = Math.abs(bd) <= 0.075 ? 'perfect' : 'good';
          best.dt = bd;
          combo++;
          if (combo > bestCombo) bestCombo = combo;
          strums.push({ b, dt: bd, h: best });
          if (best.k !== 'b' && best.dir !== 'up' && !opts.rhythm && T.shapeFor(best.ev.c)) kq.push({ f: on.frame, c: best.ev.c, k: false, t: false });
          gaugeAdd(bd);
          if ([8, 16, 32, 64, 128].includes(combo)) feedback(`Serie ${combo}!`, 'good');
          else feedback(timingWord(bd), best.res === 'perfect' ? 'good' : 'mid');
        } else strums.push({ b, dt: null });
        return false;
      });
      scanUps(beatNow);
      klangQueue();
      // Abschläge, die nicht kamen, sind Fehler. Ein überhörter Aufschlag zählt nicht als Fehler und reißt keine Serie.
      // Erst aufgeben, wenn auch ein später Anschlag (170 ms) samt Mikro-Latenz und Prüfzeit (gut 100 ms) da wäre.
      const giveUp = 0.17 + A.latency + 0.16;
      for (const h of hits) if (!h.res && (beatNow - h.at) * spb > (h.dir === 'up' ? Math.max(0.6, giveUp) : h.k === 'b' ? giveUp + 0.14 : giveUp)) {
        if (h.dir === 'up') { h.res = 'quiet'; continue; }
        h.res = 'miss'; if (combo >= 4) feedback('Serie gerissen', 'bad'); combo = 0;
      }
      const sc = timingOf(hits);
      $('.score', box).innerHTML = sc !== null ? `${combo >= 4 ? `<b class="combo">Serie ${combo}</b>` : ''}Timing ${Math.round(sc * 100)} %` : '';
    }
    const bassMidis = c => { const sh = T.shapeFor(c); return sh ? [...new Set(bassStrings(c))].map(i => T.STRING_MIDI[i] + Math.max(0, sh.f[i]) + P.capo) : []; };
    // Klang und Stimmung jedes getroffenen Anschlags, sobald er lange genug klingt (nur zählen, beim Spielen nicht stören)
    function klangQueue() {
      const det = A.det, sr = det.sr;
      kq = kq.filter(q => {
        if (det.total - q.f > 1.6 * sr) return false;
        if (!q.k) {
          const r = R.klang(det, q.f, q.c, P.capo);
          if (r) { q.k = true; if (!strumBetween(det, q.f + 0.05 * sr, q.f + 0.28 * sr)) klangCount(kstat, q.c, r); }
        }
        if (q.k && !q.t) q.t = tunePush(q.f, q.c, P.capo);
        return !(q.k && q.t);
      });
    }
    // Timing: Abschläge zählen voll. Ein überhörter Aufschlag ist kein Fehler und reißt keine Serie. In Rhythmus-Übungen
    // gibt er aber nur Teilpunkte, damit die Hand wirklich pendelt (wer alle Aufschläge auslässt, bekommt höchstens zwei Sterne).
    // Teilpunkte für einen überhörten Aufschlag nur, wenn der Abschlag davor saß: Wer gar nicht spielt, bekommt 0 %.
    const hitVal = (h, dn) => h.res === 'perfect' ? 1 : h.res === 'good' ? 0.7 : h.res === 'quiet' && dn && (dn.res === 'perfect' || dn.res === 'good') ? 0.3 : 0;
    function timingOf(list) {
      let sum = 0, n = 0, dn = null;
      for (const h of list) {
        if (h.dir !== 'up') dn = h;
        if (!h.res || (h.res === 'quiet' && !opts.rhythm)) continue;
        sum += hitVal(h, dn); n++;
      }
      return n ? sum / n : null;
    }
    // Aufschläge gezielt an der erwarteten Stelle nachhören, sobald genug Audio da ist
    function scanUps(beatNow) {
      const det = A.det, spb = 60 / bpm(), eighth = spb / 2;
      // Suchfenster nicht bis in den nächsten Abschlag hinein (bei schnellen Songs enger)
      const before = Math.min(0.08, eighth * 0.4), after = Math.max(0.03, Math.min(0.1, eighth - 0.125));
      for (const h of hits) {
        if (h.res || h.dir !== 'up' || (beatNow - h.at) * spb < after + 0.1) continue;
        const fr = A.frameAt(tr.timeOf(h.at)), u = R.upHeard(det, fr, before, after);
        if (u === null) continue;
        if (!u) { h.res = 'quiet'; continue; }
        h.dt = (u.frame - fr) / det.sr;
        h.res = Math.abs(h.dt) <= 0.075 ? 'perfect' : 'good';
        strums.push({ b: h.at + h.dt / spb, dt: h.dt, h });
        combo++;
        if (combo > bestCombo) bestCombo = combo;
      }
    }
    function feedback(t, k) { fb = t; fbK = k; fbT = performance.now() + 750; msg(t, k); }
    // Timing in Worten: bis 75 ms gilt als genau (zählt voll), bis 170 ms als früh/spät (zählt 70 %)
    function timingWord(dt) {
      const ms = Math.round(Math.abs(dt) * 1000);
      return Math.abs(dt) <= 0.075 ? 'Genau!' : `${dt < 0 ? 'Zu früh' : 'Zu spät'} · ${ms} ms`;
    }
    // Messleiste: Mitte = genau auf dem Schlag, links zu früh, rechts zu spät (±200 ms). Die letzten acht Anschläge
    // bleiben als Punkte stehen, der neueste groß. So sieht man auch eine Tendenz (alle etwas rechts = immer spät).
    function gaugeReset() {
      if (!tg) tg = { el: $('.ptime', box), dots: [], sum: 0, n: 0 };
      tg.dots = []; tg.sum = 0; tg.n = 0;
      if (!tg.el) return;
      $('.tgd', tg.el).innerHTML = '';
      const v = $('.tgv', tg.el); v.textContent = 'Schlag mit dem Klick'; v.className = 'tgv';
    }
    function gaugeAdd(dt) {
      if (!tg) gaugeReset();
      if (!tg.el) return;
      tg.n++; tg.sum += dt;
      const x = Math.max(-1, Math.min(1, dt / 0.2)), cls = Math.abs(dt) <= 0.075 ? 'ok' : 'mid';
      tg.dots.push({ x, cls });
      if (tg.dots.length > 8) tg.dots.shift();
      $('.tgd', tg.el).innerHTML = tg.dots.map((d, i) => `<em class="${d.cls}${i === tg.dots.length - 1 ? ' new' : ''}" style="left:${(50 + 50 * d.x).toFixed(1)}%;opacity:${(0.25 + 0.75 * (i + 1) / tg.dots.length).toFixed(2)}"></em>`).join('');
      const v = $('.tgv', tg.el);
      v.textContent = timingWord(dt);
      v.className = 'tgv ' + cls;
    }
    /* ----- Original von YouTube ----- */
    let vid = null, ytClk = null, ytTick = 0;
    function ytFrame() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(ytFrame);
      if (state !== 'run' || !vid) return;
      const fb = ytClk.beat(vid.time()), off = tl.off || 0;
      let beat = fb - off;
      // Schleife: am Ende des Abschnitts zurückspringen, mit einer Sekunde Anlauf
      if (P.loop && beat >= tl.total) { P.loop.n++; metaText(); vid.seek(ytClk.time(off) - 1); beat = -1; }
      const ev = eventAt(tl, Math.max(0, beat));
      if (ev && beat >= 0) {
        const ei = tl.events.indexOf(ev);
        setChord(ev, tl.events[ei + 1]);
        const r2 = ev.refs.find(r => beat >= r.start && beat < r.start + r.dur) || ev.refs[0];
        if (P.view === 'blatt') markRef(r2.ref);
      }
      if (P.view === 'band') draw(beat);
    }
    function ytRun() {
      state = 'run';
      $('[data-go]', box).innerHTML = icon('pause') + 'Pause';
      msg('');
      clearInterval(ytTick);
      // Mitspielen zählt als Übungszeit (hier ohne Mikrofon)
      ytTick = setInterval(() => {
        if (document.visibilityState !== 'visible' || !vid || !vid.playing || A.on) return; // mit Mikro zählt schon die normale Übungszeit
        const k = dayKey(), before = st.days[k] || 0;
        st.days[k] = before + 1;
        if (before < st.settings.goal * 60 && st.days[k] >= st.settings.goal * 60) U.toast('Tagesziel geschafft! Deine Streak läuft weiter.', 'good');
        save();
      }, 1000);
      ytFrame();
    }
    function ytHold(done) {
      state = done ? 'done' : 'paused';
      clearInterval(ytTick);
      cancelAnimationFrame(raf);
      $('[data-go]', box).innerHTML = icon('play') + (done ? 'Nochmal' : 'Weiter');
      if (done) msg('Ende vom Video. Nochmal?');
    }
    if (ytS) {
      ytClk = YTM.clock(ytS.sync, song.bpm);
      P.ytRate = (ytS.sync && ytS.sync.rate) || 1;
      vid = YTM.video($('.ytv', box), ytS.v, {
        ready: () => { if ((P.ytRate || 1) !== 1) vid.setRate(P.ytRate); },
        state: x => {
          if (x === 1) $('.ytbox', box).classList.remove('pulse');
          if (x === 1 && state !== 'run') ytRun(); else if (x === 2 && state === 'run') ytHold(false); else if (x === 0) ytHold(true);
        },
        error: c => {
          msg(YTM.errText(c), 'bad');
          // Dieses Video wird hier nie laufen: gleich zum nächsten Link statt in einer Sackgasse stehen
          if (![2, 100, 101, 150].includes(c)) return;
          const sh = $('.psheet', box);
          sh.hidden = false; sh.className = 'psheet result';
          sh.innerHTML = `<div class="sheet-card"><h3>Dieses Video läuft hier nicht</h3><p>${esc(YTM.errText(c))}</p><div class="btnrow"><button class="btn" data-close>Schließen</button><button class="btn primary" data-lother>${icon('music')}Anderes Video</button></div></div>`;
          $('[data-lother]', sh).addEventListener('click', () => { delete st.yt[ytS.baseId]; save(); o.close(); });
        }
      });
      A.stopMic(0);     // ohne Mikrofon spielt das iPhone das Video in voller Lautstärke
      o.add(() => { clearInterval(ytTick); if (vid) vid.destroy(); });
    }
    function pausePlay() {
      if (!tr) return;
      pauseBeat = Math.max(0, Math.floor(tr.beatAt(A.ctx.currentTime) / tl.beats) * tl.beats);
      tr.stop(); tr = null; state = 'paused';
      $('[data-go]', box).innerHTML = icon('play') + 'Weiter';
      cancelAnimationFrame(raf);
    }
    function finishPlay() {
      // Die letzten Aufschläge noch nachhören, solange die Taktzeit bekannt ist
      if (tr && P.mode === 'play' && A.det) scanUps(Infinity);
      if (tr) { tr.stop(); tr = null; }
      cancelAnimationFrame(raf);
      state = 'done';
      if (P.mode === 'listen') {
        if (P.loop) return loopPass({ mode: 'listen', stars: 0 });
        if (opts.onDone) return listenDone();
        $('[data-go]', box).innerHTML = icon('play') + 'Nochmal'; msg('Jetzt du: Warten oder Im Takt.'); return;
      }
      const evs = tl.events.filter(e => e.tgt && !e.auto);
      let cs = 0;
      for (const e of evs) cs += Math.min(1, e.ok / Math.max(1, e.frames * 0.5));
      const chordAcc = evs.length ? cs / evs.length : 1;
      for (const h of hits) if (!h.res) h.res = h.dir === 'up' ? 'quiet' : 'miss';
      const tm = timingOf(hits), timing = tm === null ? 1 : tm;
      // Rückmeldung zu den Aufschlägen nur, wenn die Abschläge schon sitzen (sonst liegt das Problem woanders)
      const upL = hits.filter(h => h.dir === 'up'), dnL = hits.filter(h => h.dir !== 'up'), dnOk = dnL.filter(h => h.res === 'perfect' || h.res === 'good').length;
      const ups = upL.length && dnOk >= dnL.length * 0.5 ? { heard: upL.filter(h => h.res !== 'quiet').length, n: upL.length } : null;
      const score = 0.55 * chordAcc + 0.45 * timing;
      const stars = starsFor(score);
      const tstats = timingStats(hits);
      if (!opts.rhythm && hits.length >= 8) st.rhythm = st.rhythm == null ? timing : st.rhythm * 0.7 + timing * 0.3;
      if (bestCombo > st.bestCombo) st.bestCombo = bestCombo;
      if (bestCombo) track('serie', bestCombo);
      // Stelle mit den meisten Fehlgriffen: Wechsel dorthin üben
      let worst = null, wr = 1;
      evs.forEach(e => { if (e.frames < 4) return; const r = e.ok / Math.max(1, e.frames * 0.5); if (r < wr) { wr = r; worst = e; } });
      let spot = null;
      if (worst && wr < 0.5) {
        const k = tl.events.indexOf(worst);
        let prev = null;
        for (let j = k - 1; j >= 0; j--) if (!tl.events[j].nc && !tl.events[j].auto && tl.events[j].c !== worst.c) { prev = tl.events[j].c; break; }
        spot = { a: prev, b: worst.c, sec: secOf(worst), fi: worst.fi };
      }
      // Trefferquote pro Griff (fürs Ergebnis und fürs Wiederholen)
      const per = {};
      for (const e of evs) { if (e.frames < 3) continue; (per[e.c] = per[e.c] || []).push(Math.min(1, e.ok / Math.max(1, e.frames * 0.5))); }
      const byChord = Object.entries(per).map(([c, rs]) => ({ c, acc: rs.reduce((a, b) => a + b, 0) / rs.length, n: rs.length })).sort((a, b) => a.acc - b.acc);
      if (!opts.rhythm && !P.loop) for (const x of byChord) if (x.n >= 2) revChord(x.c, x.acc >= 0.75 ? 'good' : x.acc >= 0.4 ? 'ok' : 'bad');
      if (P.loop) return loopPass({ stars, score, chordAcc, timing, mode: 'play', combo: bestCombo, spot, byChord, ups, tstats });
      showResult({ stars, score, chordAcc, timing, mode: 'play', combo: bestCombo, spot, byChord, ups, tstats, klang: kstat });
    }

    function secOf(ev) { for (let j = tl.events.indexOf(ev); j >= 0; j--) if (tl.events[j].sec) return tl.events[j].sec; return ''; }

    /* ----- Warte-Modus ----- */
    function startWait() {
      A.unlock();
      state = 'run';
      wT0 = performance.now();
      $('[data-go]', box).innerHTML = icon('pause') + 'Pause';
      armWait();
      let shown = wOff;
      cancelAnimationFrame(raf);
      const step = () => {
        raf = requestAnimationFrame(step);
        if (state !== 'run') return;
        const target = wAuto ? wAuto.start : wList[wIdx] ? wList[wIdx].start : tl.total;
        shown += (target - shown) * 0.18;
        wOff = shown;
        if (P.view === 'band') draw(shown);
        updMeter(box);
        if (fb && performance.now() > fbT) { fb = null; if (!wAuto) wPrompt(); }
      };
      step();
      const id = setInterval(() => {
        if (state !== 'run' || !wChk) return;
        if (covered(box)) { wCov = true; return; }
        if (wCov) { wCov = false; wChk.rearm(0.3); wT0 = performance.now(); }
        const s = wForce ? 'ok' : wChk.update();
        wForce = false;
        if (s === 'ok') {
          rb.hide();
          const now = performance.now(), wc = wList[wIdx].c, wf = wChk.onset && wChk.onset.frame;
          tuneAfter(wf, wc, P.capo);
          kStopW(); kStopW = klangAfter(wf, wc, P.capo, kws[wc] = kws[wc] || new R.KlangWatch(), (v, r) => {
            klangCount(kstat, wc, r);
            if (v.state === 'dead' && state === 'run') { fb = `${U.cn(wc)}: ${U.SN[v.strings[0]]} klingt stumpf`; fbK = 'bad'; fbT = performance.now() + 2200; msg(fb, 'bad'); }
          });
          if (wIdx > 0 && !wSkip) { const dt = (now - wT0) / 1000; wTimes.push(dt); wPairs.push([wList[wIdx - 1].c, wList[wIdx].c, dt, wList[wIdx]]); recordChange(wList[wIdx - 1].c, wList[wIdx].c, dt); }
          wT0 = now;
          feedback(wIdx === 0 ? 'Los geht’s' : 'Richtig!', 'good');
          const doneUntil = wList[wIdx + 1] ? wList[wIdx + 1].start : tl.total;
          for (const e of tl.events) if (e.start < doneUntil && e.start >= wList[wIdx].start) markEvent(e, 'done');
          wIdx++;
          $('.score', box).textContent = `${Math.min(wIdx, wList.length)} / ${wList.length}`;
          if (wIdx >= wList.length) { clearInterval(id); return finishWait(); }
          const mid = P.mine ? tl.events.filter(e => e.auto && e.start >= wList[wIdx - 1].start && e.start < wList[wIdx].start) : [];
          wSkip = mid.length > 0;
          if (wSkip) appPlays(mid); else armWait();
        } else if (s === 'wrong' && (wChk.hint || wChk.missing !== null)) {
          rb.wrong(wChk, wList[wIdx].c, P.capo, 'song');
          if (wChk.onset && wChk.onset.frame !== wMiss) { wMiss = wChk.onset.frame; tuneAfter(wMiss, wList[wIdx].c, P.capo); }
          msg(toneHint(wChk, wList[wIdx].c, P.capo) || hintText(wChk.hint, wList[wIdx].c), 'bad');
        }
      }, 50);
      o.add(() => clearInterval(id));
      stopWaitTimer = () => clearInterval(id);
    }
    let stopWaitTimer = null, wSkip = false, wCov = false, wMiss = -1, wForce = false;
    const rb = rightHelper(box, () => { wForce = true; });
    o.add(rb.hide);
    // Die App spielt ihre Griffe im Tempo des Songs, höchstens zwei Takte lang, dann bist du wieder dran
    function appPlays(list) {
      wChk = null;
      const spb = 60 / bpm(), c = S.ctx();
      let t = 0.12;
      for (const e of list) {
        const d = Math.min(e.dur, tl.beats * 2);
        autoT.push(setTimeout(() => { wAuto = e; setChord(e, tl.events[tl.events.indexOf(e) + 1]); markRef(e.refs[0].ref); if (!fb) msg('App spielt'); }, t * 1000));
        if (c && e.midi) for (let b = 0; b < d; b += tl.beats === 3 ? 3 : 2) S.strum(e.midi, c.currentTime + t + b * spb, 'down', 0.4, 0.016);
        t += d * spb;
      }
      autoT.push(setTimeout(() => { wAuto = null; if (state === 'run' || state === 'paused') { wT0 = performance.now(); armWait(); } }, t * 1000));
    }
    function hintText(h, target) {
      if (!h) return '';
      const tn = U.cn(target);
      if (h.kind === 'noise') return 'Nicht klar erkannt. Alle Saiten des Griffs sauber anschlagen.';
      if (h.kind === 'open') return 'Klingt nach Leersaiten. Greif ' + tn + '.';
      if (h.kind !== 'chord') return `Klingt nach ${h.name}. Prüf ${tn}.`;
      if (!P.capo) return `Klingt nach ${h.name}. ${extraOrGrip(h.name, target)}`;
      const asShape = T.transposeSym(h.name, -P.capo);
      if (T.chordPcsKey(asShape) === T.chordPcsKey(target, P.capo) || asShape === T.fullOf(target)) return `Klingt fast nach ${tn}. Prüf jeden Finger.`;
      if (h.name === T.fullOf(target) || T.chordPcsKey(h.name) === T.chordPcsKey(target)) return `Klingt nach ${tn} ohne Kapo. Sitzt der Kapo im ${P.capo}. Bund?`;
      return `Klingt nach ${asShape}. ${extraOrGrip(asShape, target)}`;
    }
    function armWait() {
      const ev = wList[wIdx];
      setChord(ev, wList[wIdx + 1]);
      markRef(ev.refs[0].ref);
      wChk = A.det ? new R.ChordCheck(A.det, ev.c, P.capo, st.settings.sens, wIdx > 0 ? 0.25 : 0) : null;
      if (!fb) wPrompt();
    }
    function wPrompt() {
      const ev = wList[wIdx], pv = wIdx > 0 ? wList[wIdx - 1].c : null, tip = ev && pv && pv !== ev.c ? changeTip(pv, ev.c, 1) : '';
      if (ev) msg(tip ? `${U.cn(ev.c)}: ${tip}` : `Spiel ${U.cn(ev.c)}`);
    }
    function finishWait() {
      state = 'done';
      cancelAnimationFrame(raf);
      const avg = wTimes.length ? wTimes.reduce((a, b) => a + b, 0) / wTimes.length : 1;
      const stars = avg <= 1.8 ? 3 : avg <= 3.5 ? 2 : 1;
      const slow = wPairs.slice().sort((x, y) => y[2] - x[2])[0];
      const spot = slow && slow[2] > 2.5 ? { a: slow[0], b: slow[1], sec: secOf(slow[3]), t: slow[2], fi: slow[3].fi } : null;
      // Wiederholung: jedes Wechselpaar mit mindestens zwei Messungen
      const byPair = {};
      for (const [a, b, dt] of wPairs) { if (a === b) continue; const k = chgKey(a, b); (byPair[k] = byPair[k] || []).push(dt); }
      if (!opts.rhythm) for (const [k, ts] of Object.entries(byPair)) if (ts.length >= 2) { const [a, b] = k.split('|'); revChange(a, b, ts.reduce((x, y) => x + y, 0) / ts.length); }
      if (P.loop) return loopPass({ stars, avg, mode: 'wait', score: stars / 3, spot });
      // Der Klang des letzten Griffs kommt gut 0,3 s nach dem Anschlag: so lange warten
      setTimeout(() => { if (state === 'done') showResult({ stars, avg, mode: 'wait', score: stars / 3, spot, klang: kstat }); }, 380);
    }

    /* ----- Ergebnis ----- */
    // Anhören in einer Lektion oder Etappe: kurz bestätigen, dann geht es selbst weiter
    function listenDone() {
      const sheet = $('.psheet', box);
      sheet.hidden = false;
      sheet.className = 'psheet result';
      sheet.innerHTML = `<div class="sheet-card"><h3>Gut zugehört</h3>
        <p>${opts.rhythm ? 'Jetzt spielst du selbst. Die Pfeile zeigen, wann es runter und wann es hoch geht.' : 'Jetzt kennst du den Ablauf. Gleich spielst du selbst.'}</p>
        <div class="btnrow"><button class="btn" data-again>${icon('restart')}Nochmal anhören</button><button class="btn primary" data-next>Weiter</button></div></div>`;
      sheet.onclick = e => {
        if (e.target.closest('[data-again]')) { sheet.hidden = true; reset(); }
        if (e.target.closest('[data-next]')) opts.onDone({ score: 1, stars: 3, mode: 'listen' });
      };
    }
    let lastScore = null;
    // Timing-Auswertung: Anteile genau / zu früh / zu spät und die typische Abweichung (Median, Streuung)
    function timingStats(list) {
      const d = list.filter(h => h.dt !== undefined && h.dt !== null && (h.res === 'perfect' || h.res === 'good')).map(h => h.dt).sort((a, b) => a - b);
      if (d.length < 6) return null;
      const q = p => d[Math.min(d.length - 1, Math.max(0, Math.round(p * (d.length - 1))))];
      return { n: d.length, early: d.filter(x => x < -0.075).length / d.length, late: d.filter(x => x > 0.075).length / d.length,
        ok: d.filter(x => Math.abs(x) <= 0.075).length / d.length, med: q(0.5), iqr: q(0.75) - q(0.25) };
    }
    function timingLine(t) {
      if (!t) return '';
      const ms = Math.round(Math.abs(t.med) * 1000);
      let tip;
      if (Math.abs(t.med) <= 0.03) tip = 'Im Schnitt genau auf dem Schlag. Stark!';
      else if (t.med > 0) tip = `Im Schnitt ${ms} ms zu spät. Schlag mit dem Klick, nicht hinterher: Die Hand schon vor dem Schlag in Bewegung bringen.`;
      else tip = `Im Schnitt ${ms} ms zu früh. Nicht hetzen: Lass den Klick kommen und schlag mit ihm.`;
      // Immer gleich viel daneben (kleine Streuung): eher Verzögerung von Lautsprecher, Kopfhörer oder Mikro als die Hand
      const sys = Math.abs(t.med) >= 0.06 && t.iqr <= 0.07;
      if (sys) tip = `Fast immer gleich viel ${t.med > 0 ? 'zu spät' : 'zu früh'} (${ms} ms). Das kann an der Verzögerung von Lautsprecher, Kopfhörer oder Mikrofon liegen.`;
      const lat = sys || !st.settings.latencyMeasured;
      // Anzahl statt Prozent: sonst stehen zwei verschiedene Prozentwerte (Timing-Punkte und „genau“) direkt untereinander
      const nE = Math.round(t.early * t.n), nL = Math.round(t.late * t.n), nO = t.n - nE - nL;
      return `<div class="rtime"><div class="rtbar" role="img" aria-label="Von ${t.n} Anschlägen ${nE} zu früh, ${nO} genau, ${nL} zu spät"><i class="f" style="flex:${t.early}"></i><i class="g" style="flex:${t.ok}"></i><i class="s" style="flex:${t.late}"></i></div>
        <p><span>${nE} zu früh</span><b>${nO} von ${t.n} genau</b><span>${nL} zu spät</span></p>
        <small>${esc(tip)}${lat ? ` <button class="lnk" data-lat>Latenz messen</button>` : ''}</small></div>`;
    }
    // Aufschläge: Rückmeldung, ohne zu bestrafen (überhörte zählen nicht als Fehler)
    function upsLine(u) {
      if (!u || u.n < 4) return '';
      const q = u.heard / u.n;
      return `<p class="rups">${icon('up')}Aufschläge gehört: <b>${u.heard} von ${u.n}</b>${q < 0.3 ? '<small>Lass die Hand auch nach oben durchschwingen. Zwei, drei dünne Saiten reichen.</small>' : q >= 0.8 ? '<small>Deine Hand pendelt sauber.</small>' : ''}</p>`;
    }
    function showResult(r) {
      r.tempo = P.tempo;
      let aw = { gain: 0, levelUp: false };
      // Teilweise von der App gespielt oder gekürzt: eigene Wertung, damit der Song nicht als geschafft gilt
      const mid = opts.mine || (baseOf(song) || song).id, m0 = P.mine ? st.mine[mid] || { n: 0, stars: 0, share: 0 } : null;
      const part = P.mine && share < 0.999, own = part || (P.mine && String(song.id).includes('#')), was = m0 && m0.n ? m0.share : null;
      const prev = own ? m0.stars : opts.standalone && !opts.rhythm ? ((st.songStats[song.id] || {}).stars || 0) : 3;
      const best = r.stars >= 2 && r.stars > prev;
      if (m0) st.mine[mid] = { n: m0.n + 1, stars: Math.max(m0.stars, r.stars), share: Math.max(m0.share, share), last: Date.now() };
      if (own) { aw = { gain: 5 + 5 * r.stars, levelUp: false }; addXP(aw.gain); }
      else if (!opts.rhythm && opts.standalone) aw = award('song', song.id, r.stars);
      if (r.mode === 'play' && !opts.rhythm && r.stars >= 2) track('takt');
      if (r.stars === 3) track('sterne');
      // Fortschritt sichtbar machen: besser als der Durchgang eben?
      const better = lastScore !== null && r.score > lastScore + 0.02 ? Math.round((r.score - lastScore) * 100) : 0;
      lastScore = r.score;
      // Bei weniger als zwei Sternen in einer Lektion: nochmal etwas langsamer anbieten
      const slower = Math.max(0.5, Math.round((P.tempo - 0.1) * 20) / 20);
      const ease = opts.ease && !opts.lock && r.mode === 'play' && r.stars < 2 && slower < P.tempo - 1e-6;
      const sheet = $('.psheet', box);
      sheet.hidden = false;
      sheet.className = 'psheet result';
      sheet.innerHTML = `<div class="sheet-card">
        ${U.stars(r.stars)}
        <h3>${r.stars === 3 ? 'Klasse!' : r.stars === 2 ? 'Gut gespielt' : r.stars === 1 ? 'Geschafft' : 'Dranbleiben'}</h3>
        ${r.mode === 'wait' ? `<p>Ø ${r.avg.toFixed(1).replace('.', ',')} Sekunden pro Wechsel. ${r.stars < 3 ? 'Unter 1,8 s gibt es drei Sterne.' : ''}</p>`
          : `<div class="rbars"><div><span>Griffe</span><i style="--v:${Math.round(r.chordAcc * 100)}%"></i><b>${Math.round(r.chordAcc * 100)} %</b></div><div><span>Timing</span><i style="--v:${Math.round(r.timing * 100)}%"></i><b>${Math.round(r.timing * 100)} %</b></div></div>${timingLine(r.tstats)}${r.combo >= 4 ? `<p class="rcombo">Längste Serie: <b>${r.combo}</b> Treffer</p>` : ''}${upsLine(r.ups)}`}
        ${r.klang && !opts.rhythm ? klangLine(r.klang) : ''}
        ${part ? `<p class="minep"><b>${pct(share)}</b> des Songs hast du selbst gespielt${was !== null && share > was + 0.02 ? `, beim letzten Mal waren es ${pct(was)}` : ''}. ${(() => { const mi = songChords(song).filter(c => !knownChords().has(c)); return mi.length ? `Den Rest schaffst du mit ${U.cnList(mi.slice(0, 4))}.` : ''; })()}</p>` : ''}
        ${r.byChord && r.byChord.length >= 2 ? `<div class="cacc" aria-label="Treffer pro Griff">${r.byChord.slice(0, 6).map(x => `<button class="cac ${x.acc < 0.5 ? 'bad' : x.acc < 0.75 ? 'mid' : 'good'}" data-ctest="${esc(x.c)}">${U.cnH(x.c)}<b>${Math.round(x.acc * 100)} %</b></button>`).join('')}</div>` : ''}
        ${r.stars === 0 && opts.onDone ? '<p class="note">Jeder Durchgang zählt. Du kannst auch weitermachen und später zurückkommen.</p>' : ''}
        ${r.spot && r.spot.a ? `<div class="spot"><div><b>Hier hakt es noch</b><span><em>${esc(U.cn(r.spot.a))} → ${esc(U.cn(r.spot.b))}</em>${r.spot.sec ? ' · ' + esc(r.spot.sec) : ''} · ${r.spot.t ? fmt1(r.spot.t) + ' s für den Wechsel' : 'viele Fehlgriffe'}</span>${changeTip(r.spot.a, r.spot.b, 1) ? `<small class="stip">${esc(changeTip(r.spot.a, r.spot.b, 1))}</small>` : ''}</div><span class="spotb"><button class="btn" data-drill>${icon('swap')}Wechsel</button>${loopOk && r.spot.fi !== undefined ? `<button class="btn" data-spotloop>${icon('loop')}Schleife</button>` : ''}</span></div>` : ''}
        ${better ? `<p class="newbest">${icon('star')}Besser als eben: +${better} %</p>` : best ? `<p class="newbest">${icon('star')}Neuer Bestwert</p>` : ''}
        ${aw.gain ? `<p class="xpgain">+${aw.gain} XP${aw.levelUp ? ' · Neue Stufe!' : ''}</p>` : ''}
        <div class="btnrow">
          ${ease ? `<button class="btn" data-slower>${icon('metro')}Langsamer (${Math.round(slower * 100)} %)</button>` : ''}
          <button class="btn" data-again>${icon('restart')}Nochmal</button>
          ${opts.workout ? '' : opts.onDone ? '<button class="btn primary" data-next>Weiter</button>' : r.mode === 'wait' ? '<button class="btn primary" data-totakt>Im Takt spielen</button>' : `<button class="btn primary" data-close>Fertig</button>`}
        </div>${opts.workout ? workoutFoot() : ''}</div>`;
      celebrate(r.stars, r.stars === 3 || best);
      sheet.onclick = e => {
        if (e.target.closest('[data-slower]')) { sheet.hidden = true; P.tempo = slower; reset(); msg(`Jetzt mit ${Math.round(slower * 100)} % Tempo. Tipp auf Start.`); return; }
        if (e.target.closest('[data-again]')) { sheet.hidden = true; reset(); }
        if (e.target.closest('[data-totakt]')) { sheet.hidden = true; P.mode = 'play'; reset(); }
        if (e.target.closest('[data-next]')) opts.onDone(r);
        if (e.target.closest('[data-drill]') && r.spot) openDrill(r.spot.a, r.spot.b, P.capo);
        const ct = e.target.closest('[data-ctest]');
        if (ct) openChordTest(ct.dataset.ctest, P.capo);
        if (e.target.closest('[data-lat]')) openTool('latency');
        if (e.target.closest('[data-spotloop]') && r.spot) { sheet.hidden = true; startLoop(r.spot.fi, r.spot.fi, r.mode === 'play', Math.min(P.tempo, 0.75)); }
      };
    }

    /* ----- In Schleife üben ----- */
    const nb = x => String(Math.round(x * 2) / 2).replace('.', ',');
    function loopName(L = P.loop) {
      const nm = fi => (full.secs.find(x => x.fi === fi) || {}).name || '';
      return L.a === L.b ? nm(L.a) : `${nm(L.a)} bis ${nm(L.b)}`;
    }
    function pauseNow() {
      if (state !== 'run') return;
      if (ytS) { if (vid) vid.pause(); return; }
      if (P.mode === 'wait') { state = 'paused'; $('[data-go]', box).innerHTML = icon('play') + 'Weiter'; } else pausePlay();
    }
    function loopSheet() {
      pauseNow();
      const sh = $('.psheet', box), secs = full.secs;
      let sel = P.loop ? { a: P.loop.a, b: P.loop.b } : (() => {
        const ev = P.mode === 'wait' ? wList[wIdx] : eventAt(tl, pauseBeat);
        const fi = ev ? ev.fi : (secs.find(x => /refrain|chorus/i.test(x.name)) || secs[0]).fi;
        return { a: fi, b: fi };
      })();
      let ramp = !ytS && (P.loop ? P.loop.ramp : P.mode === 'play'), start = P.loop ? P.loop.start : Math.min(P.tempo, 0.75), picked = false;
      const draw = () => {
        const bars = secs.filter(x => x.fi >= sel.a && x.fi <= sel.b).reduce((a, x) => a + x.end - x.start, 0) / full.beats;
        sh.innerHTML = `<div class="sheet-card lpsheet"><h3>In Schleife üben</h3>
          <p class="note">Tipp auf einen Teil. Für mehrere Teile tippst du danach auf den letzten.</p>
          <div class="lpick" role="group" aria-label="Teile">${secs.map(x => { const on = x.fi >= sel.a && x.fi <= sel.b; return `<button data-fi="${x.fi}" class="${on ? 'on' : ''}" aria-pressed="${on}">${esc(x.name)}<small>${nb((x.end - x.start) / full.beats)} Takte</small></button>`; }).join('')}</div>
          <p class="lsum"><b>${esc(loopName(sel))}</b> · ${nb(bars)} Takte</p>
          ${ytS ? '' : `<label class="tg"><input type="checkbox" data-lk="ramp" ${ramp ? 'checked' : ''}><span>Tempo steigern <small>Im Takt mit Band. Nach jedem Durchgang mit zwei Sternen 5 % schneller, bis zum Originaltempo.</small></span></label>`}
          ${ramp && !ytS ? `<label class="fl">Starttempo <output>${Math.round(start * 100)} % · ${Math.round(song.bpm * start)} BPM</output><input type="range" min="0.5" max="1" step="0.05" value="${start}" data-lk="start"></label>` : ''}
          <div class="btnrow">${P.loop ? '<button class="btn" data-lstop>Schleife beenden</button>' : '<button class="btn" data-lcancel>Abbrechen</button>'}<button class="btn primary" data-lgo>${icon('loop')}${P.loop ? 'Neu starten' : 'Starten'}</button></div></div>`;
      };
      sh.hidden = false;
      sh.className = 'psheet';
      draw();
      sh.onclick = e => {
        const f = e.target.closest('[data-fi]');
        if (f) { const fi = +f.dataset.fi; sel = picked && sel.a === sel.b && fi !== sel.a ? { a: Math.min(sel.a, fi), b: Math.max(sel.a, fi) } : { a: fi, b: fi }; picked = true; draw(); return; }
        if (e.target.closest('[data-lcancel]')) { sh.hidden = true; return; }
        if (e.target.closest('[data-lstop]')) { sh.hidden = true; stopLoop(); return; }
        if (e.target.closest('[data-lgo]')) { sh.hidden = true; startLoop(sel.a, sel.b, ramp, start); }
      };
      sh.oninput = e => {
        const k = e.target.dataset.lk;
        if (k === 'ramp') { ramp = e.target.checked; draw(); }
        if (k === 'start') { start = +e.target.value; e.target.previousElementSibling.textContent = `${Math.round(start * 100)} % · ${Math.round(song.bpm * start)} BPM`; }
      };
      sh.onchange = sh.oninput;
    }
    const autoGo = ms => { clearTimeout(loopT); loopT = setTimeout(() => { if (state === 'idle' && box.isConnected && !o.closed) $('[data-go]', box).click(); }, ms); };
    // target: Zieltempo der Tempo-Leiter (Standard: Originaltempo, aus einer Etappe heraus deren Tempo)
    function startLoop(a, b, ramp, start, target) {
      if (!P.loop) loopBase = P.tempo;
      P.loop = { a, b, ramp: ramp && !ytS, start, n: 0, target: target || 1 };
      if (P.loop.ramp) { P.tempo = start; P.mode = 'play'; }
      reset();
      if (!ytS) autoGo(250);
    }
    function stopLoop() {
      if (!P.loop) return;
      P.loop = null;
      P.tempo = loopBase;
      reset();
    }
    // Ein Durchgang ist fertig: kurze Rückmeldung, Tempo anpassen, nach einer Atempause von vorn
    function loopPass(r) {
      const L = P.loop;
      if (!L) return;
      L.n++;
      let up = false;
      if (L.ramp && r.mode === 'play' && r.stars >= 2) {
        if (P.tempo >= L.target - 1e-6) return loopDone(r);
        P.tempo = Math.min(L.target, Math.round((P.tempo + 0.05) * 100) / 100);
        up = true;
      }
      if (r.stars === 3) track('sterne');
      const res = r.mode === 'listen' ? '' : r.mode === 'play' ? ` · ${'★'.repeat(r.stars)}${'☆'.repeat(3 - r.stars)} · ${Math.round(r.score * 100)} %` : ` · Ø ${fmt1(r.avg)} s pro Wechsel`;
      reset();
      msg(`${L.n}. Durchgang geschafft${res}${up ? ` · jetzt ${Math.round(P.tempo * 100)} %` : ''}`, r.stars >= 2 ? 'good' : '');
      autoGo(1600);
    }
    function loopDone(r) {
      const L = P.loop;
      addXP(10);
      state = 'done';
      const sheet = $('.psheet', box);
      sheet.hidden = false;
      sheet.className = 'psheet result';
      const part = L.target < 1 - 1e-6;
      sheet.innerHTML = `<div class="sheet-card">${U.stars(r.stars)}<h3>Tempo-Ziel geschafft</h3>
        <p>${esc(loopName())} sitzt ${part ? `mit ${Math.round(L.target * 100)} % Tempo` : 'im Originaltempo'}, nach ${L.n} ${L.n === 1 ? 'Durchgang' : 'Durchgängen'}.${part ? ' Jetzt klappt die Etappe.' : ''}</p>
        <p class="xpgain">+10 XP</p>
        <div class="btnrow"><button class="btn" data-lmore>${icon('loop')}Weiter in Schleife</button>${part && opts.standalone ? '<button class="btn primary" data-close>Zurück zum Song-Weg</button>' : '<button class="btn primary" data-lwhole>Ganzer Song</button>'}</div></div>`;
      sheet.onclick = e => {
        if (e.target.closest('[data-lmore]')) { sheet.hidden = true; L.ramp = false; reset(); autoGo(250); }
        if (e.target.closest('[data-lwhole]')) { sheet.hidden = true; stopLoop(); }
      };
    }

    function reset() {
      clearTimeout(loopT);
      if (vid && vid.playing) vid.pause();
      clearInterval(ytTick);
      if (tr) { tr.stop(); tr = null; }
      if (stopWaitTimer) { stopWaitTimer(); stopWaitTimer = null; }
      cancelAnimationFrame(raf);
      state = 'idle'; wOff = 0; wSkip = false;
      $('[data-go]', box).innerHTML = icon('play') + 'Start';
      rebuild();
    }

    /* ----- Tempo: immer sichtbar oben rechts, auch in Etappen und Lektionen ----- */
    const minT = opts.minTempo || 0;   // Etappe: darunter zählt der Durchgang als Übung
    function tchip() {
      const c = $('.tchip', box);
      if (!c) return;
      const pct = Math.round((ytS ? (P.ytRate || 1) : P.tempo) * 100);
      $('.tcv', c).textContent = pct + ' %';
      $('.tcb', c).textContent = ytS ? 'Video' : bpm() + ' BPM';
      c.classList.toggle('slow', pct < 100);
    }
    function tempoSheet() {
      const sh = $('.psheet', box);
      sh.hidden = false;
      sh.className = 'psheet';
      const cur = ytS ? (P.ytRate || 1) : P.tempo;
      const pre = ytS ? [0.5, 0.75, 1] : [0.5, 0.6, 0.7, 0.8, 0.9, 1];
      const note = ytS ? 'YouTube spielt das Original in diesen Stufen. Die Akkorde laufen mit.'
        : minT ? `Diese Etappe verlangt ${Math.round(minT * 100)} %. Langsamer geht immer, dann zählt der Durchgang als Übung mit XP, die Etappe aber erst ab ${Math.round(minT * 100)} %.`
        : opts.rhythm ? 'Langsamer ist völlig in Ordnung. Erst sauber, dann schneller.'
        : 'Das Tempo merkt sich GuitarPal für diesen Song.';
      sh.innerHTML = `<div class="sheet-card tsheet"><h3>Tempo</h3>
        <div class="tbig"><b>${Math.round(cur * 100)} %</b><span>${ytS ? 'Originalvideo' : `${bpm()} BPM · Original ${song.bpm} BPM`}</span></div>
        ${ytS ? '' : `<div class="tstep"><button class="btn" data-tstep="-0.05" aria-label="5 Prozent langsamer">−5 %</button><input type="range" min="0.4" max="1.2" step="0.05" value="${cur}" data-tval aria-label="Tempo"><button class="btn" data-tstep="0.05" aria-label="5 Prozent schneller">+5 %</button></div>`}
        <div class="seg tpre">${pre.map(v => `<button data-tpre="${v}" class="${Math.abs(v - cur) < 1e-6 ? 'on' : ''}">${Math.round(v * 100)} %</button>`).join('')}</div>
        <p class="note">${esc(note)}</p>
        <button class="btn primary wide" data-shut>Fertig</button></div>`;
      const setT = v => {
        v = Math.round(Math.min(ytS ? 1 : 1.2, Math.max(ytS ? 0.5 : 0.4, v)) * 100) / 100;
        if (ytS) {
          P.ytRate = v;
          if (st.yt[ytS.baseId]) { st.yt[ytS.baseId].rate = v; save(); }
          if (vid) vid.setRate(v);
          metaText();
        } else {
          if (Math.abs(v - P.tempo) < 1e-6) return;
          P.tempo = v;
          if (!opts.lock && !opts.rhythm) { st.tempo[song.id] = v; save(); }
          reset();
        }
        tchip();
        $('.tbig b', sh).textContent = Math.round(v * 100) + ' %';
        if (!ytS) { $('.tbig span', sh).textContent = `${bpm()} BPM · Original ${song.bpm} BPM`; $('[data-tval]', sh).value = v; }
        $$('[data-tpre]', sh).forEach(b => b.classList.toggle('on', Math.abs(+b.dataset.tpre - v) < 1e-6));
        if (minT && v < minT - 1e-6) msg(`${Math.round(v * 100)} %: Übungsrunde. Die Etappe zählt ab ${Math.round(minT * 100)} %.`);
      };
      sh.onclick = e => {
        if (e.target.closest('[data-shut]')) { sh.hidden = true; return; }
        const st1 = e.target.closest('[data-tstep]'), pr = e.target.closest('[data-tpre]');
        if (st1) setT(P.tempo + +st1.dataset.tstep);
        if (pr) setT(+pr.dataset.tpre);
      };
      sh.oninput = e => { if (e.target.matches('[data-tval]')) setT(+e.target.value); };
      sh.onchange = null;
    }

    /* ----- Einstellungen ----- */
    function settingsSheet() {
      const sh = $('.psheet', box);
      sh.hidden = false;
      sh.className = 'psheet';
      if (ytS) {
        const y = st.yt[ytS.baseId] || {}, off = y.off || 0;
        sh.innerHTML = `<div class="sheet-card"><h3>Einstellungen</h3>
          <div class="fl">Tempo des Videos<div class="seg" data-rates>${[[0.5, '50 %'], [0.75, '75 %'], [1, '100 %']].map(([r, l]) => `<button data-rate="${r}" class="${(P.ytRate || 1) === r ? 'on' : ''}">${l}</button>`).join('')}</div></div>
          <label class="fl">Versatz <output>${off > 0 ? '+' : ''}${fmt1(off)} s</output><input type="range" min="-1" max="1" step="0.05" value="${off}" data-yoff></label>
          <p class="note">Kommen die Akkorde zu früh, schieb den Versatz nach rechts, kommen sie zu spät, nach links. Mit Bluetooth-Lautsprechern ist oft etwas Versatz nötig.</p>
          <button class="btn primary wide" data-shut>Fertig</button></div>`;
        sh.onclick = e => {
          if (e.target.closest('[data-shut]')) { sh.hidden = true; return; }
          const rb = e.target.closest('[data-rate]');
          if (rb) { P.ytRate = +rb.dataset.rate; if (st.yt[ytS.baseId]) { st.yt[ytS.baseId].rate = P.ytRate; save(); } if (vid) vid.setRate(P.ytRate); $$('[data-rate]', sh).forEach(b => b.classList.toggle('on', b === rb)); metaText(); }
        };
        sh.oninput = e => {
          if (!e.target.matches('[data-yoff]')) return;
          const v = +e.target.value;
          if (st.yt[ytS.baseId]) { st.yt[ytS.baseId].off = v; save(); }
          ytClk = YTM.clock(Object.assign({}, ytS.sync, { off: v }), song.bpm);
          e.target.previousElementSibling.textContent = `${v > 0 ? '+' : ''}${fmt1(v)} s`;
        };
        sh.onchange = null;
        return;
      }
      sh.innerHTML = `<div class="sheet-card"><h3>Einstellungen</h3>
        ${opts.lock ? `<p class="note">Anschlag und Kapo gibt diese Etappe vor. Das Tempo stellst du oben rechts ein.</p>` : `<label class="fl">Tempo <output>${Math.round(P.tempo * 100)} % · ${bpm()} BPM</output><input type="range" min="0.4" max="1.2" step="0.05" value="${P.tempo}" data-k="tempo"></label>
        <label class="fl">Anschlag<select data-k="pattern">${Object.entries(DATA.PATTERNS).map(([k, v]) => `<option value="${k}" ${k === P.pattern ? 'selected' : ''}>${v.name}</option>`).join('')}</select></label>
        ${isImport || song.capo ? `<label class="fl">Kapo<select data-k="capo">${[0, 1, 2, 3, 4, 5, 6, 7].map(c => `<option value="${c}" ${c === P.capo ? 'selected' : ''}>${c ? c + '. Bund' : 'ohne'}</option>`).join('')}</select></label>` : ''}`}
        ${!opts.lock && !opts.rhythm && (P.mine || (mineShare(song) < 0.999 && mineShare(song) > 0)) ? `<label class="tg"><input type="checkbox" data-k="mine" ${P.mine ? 'checked' : ''}><span>Nur deine Griffe <small>Griffe, die du noch nicht kannst, spielt die App</small></span></label>` : ''}
        <label class="tg"><input type="checkbox" data-k="drums" ${P.drums ? 'checked' : ''}><span>Drums</span></label>
        <label class="tg"><input type="checkbox" data-k="bass" ${P.bass ? 'checked' : ''}><span>Bass <small>Über den Lautsprecher leiser, damit die Erkennung sauber bleibt</small></span></label>
        <label class="tg"><input type="checkbox" data-k="click" ${P.click ? 'checked' : ''}><span>Klick</span></label>
        ${st.settings.headphones ? `<label class="tg"><input type="checkbox" data-k="guide" ${P.guide ? 'checked' : ''}><span>Gitarre spielt mit</span></label>` : ''}
        <button class="btn primary wide" data-shut>Fertig</button></div>`;
      sh.onclick = e => { if (e.target.closest('[data-shut]')) { sh.hidden = true; } };
      sh.oninput = e => {
        const k = e.target.dataset.k; if (!k) return;
        const v = e.target.type === 'checkbox' ? e.target.checked : e.target.tagName === 'SELECT' && k !== 'pattern' ? +e.target.value : e.target.type === 'range' ? +e.target.value : e.target.value;
        P[k] = v;
        if (k === 'tempo') { if (!opts.lock && !opts.rhythm) { st.tempo[song.id] = v; save(); } e.target.previousElementSibling.textContent = `${Math.round(v * 100)} % · ${bpm()} BPM`; tchip(); }
        if (['tempo', 'pattern', 'capo', 'mine'].includes(k)) reset();
      };
      sh.onchange = sh.oninput;
    }

    box.addEventListener('click', e => {
      const vw = e.target.closest('[data-view]');
      if (vw) { st.settings.view = vw.dataset.view; save(); setView(vw.dataset.view); return; }
      const sc = e.target.closest('[data-chord]');
      if (sc) return openChordTest(sc.dataset.chord, +sc.dataset.capo || 0);
      const m = e.target.closest('[data-mode]');
      if (m) { P.mode = m.dataset.mode; reset(); return; }
      if (e.target.closest('[data-tempo]')) return tempoSheet();
      if (e.target.closest('[data-loop]')) return loopSheet();
      if (e.target.closest('[data-set]')) return settingsSheet();
      if (ytS && e.target.closest('[data-restart]')) { if (vid && vid.ready) vid.seek(P.loop ? ytClk.time(tl.off || 0) - 1 : 0); return; }
      if (ytS && e.target.closest('[data-go]')) {
        if (!vid || !vid.ready) { msg('Das Video lädt noch …'); return; }
        if (state === 'run') { vid.pause(); return; }
        if (state === 'done') vid.seek(P.loop ? ytClk.time(tl.off || 0) - 1 : 0);
        else if (state === 'idle' && P.loop) vid.seek(ytClk.time(tl.off || 0) - 1);
        vid.play();
        // Auf dem iPhone darf nur ein Tipp ins Video selbst das Abspielen starten
        setTimeout(() => { if (state !== 'run' && box.isConnected) { msg('Tipp direkt auf das Video, dann geht es los.'); $('.ytbox', box).classList.add('pulse'); } }, 1300);
        return;
      }
      if (e.target.closest('[data-restart]')) return reset();
      if (e.target.closest('[data-go]')) {
        if (state === 'run') { if (P.mode === 'wait') { state = 'paused'; $('[data-go]', box).innerHTML = icon('play') + 'Weiter'; } else pausePlay(); return; }
        if (state === 'done') reset();
        const begin = () => {
          if (P.mode === 'wait') { if (state === 'paused') { state = 'run'; $('[data-go]', box).innerHTML = icon('pause') + 'Pause'; if (wChk && wChk.det !== A.det) armWait(); else if (wChk) wChk.rearm(); } else startWait(); }
          else startPlay(state === 'paused' ? pauseBeat : 0);
        };
        if (P.mode === 'listen') { begin(); return; }
        if (A.on && A.det) begin();
        else micGate($('.pmic', box), () => { $('.pmic', box).innerHTML = meterHTML(); begin(); }, { mini: true });
      }
    });
    if (A.on) $('.pmic', box).innerHTML = meterHTML();
    if (opts.autoStart && P.mode === 'wait' && A.on && A.det) setTimeout(() => { if (state === 'idle' && box.isConnected) $('[data-go]', box).click(); }, 500);
    // Anruf, Siri, App-Wechsel: anhalten statt ins Leere weiterzulaufen
    const halt = () => {
      if (state !== 'run') return;
      if (ytS) { if (vid) vid.pause(); return; }
      if (P.mode === 'wait') { state = 'paused'; $('[data-go]', box).innerHTML = icon('play') + 'Weiter'; } else pausePlay();
    };
    const onVis = () => { if (document.visibilityState === 'hidden') halt(); };
    document.addEventListener('gt-miclost', halt);
    document.addEventListener('gt-pause', halt);
    document.addEventListener('visibilitychange', onVis);
    o.add(() => { clearTimeout(loopT); document.removeEventListener('gt-miclost', halt); document.removeEventListener('gt-pause', halt); kStopW(); autoT.forEach(clearTimeout); document.removeEventListener('visibilitychange', onVis); });
    const ro = new ResizeObserver(() => { if (P.view === 'band') draw(state === 'run' && tr ? tr.beatAt(A.ctx.currentTime) : (P.mode === 'wait' ? wOff : -tl.beats)); });
    ro.observe(cv);
    o.add(() => { ro.disconnect(); if (tr) tr.stop(); cancelAnimationFrame(raf); if (stopWaitTimer) stopWaitTimer(); });
    rebuild();
    // Aus einer Etappe heraus: gleich in Schleife mit Tempo-Leiter starten
    if (opts.loopStart) { const L0 = opts.loopStart; setTimeout(() => { if (box.isConnected && !o.closed) startLoop(L0.a, L0.b, L0.ramp, L0.start, L0.target); }, 50); }
    return { reset };
  }

  /* ================= Lektionen, Etappen, Aufwärmen ================= */
  function openLesson(id, onClose, workout) {
    const lesson = allLessons().find(l => l.id === id);
    if (lesson) runLesson(lesson, { kind: 'lesson', onClose, workout });
  }
  // cfg.kind: 'lesson' | 'stage' (Song-Weg) | 'warmup' | 'drill'
  function runLesson(lesson, cfg = { kind: 'lesson' }) {
    const o = overlay('full lesson', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button>
      <div class="lprog">${lesson.steps.map(() => '<i></i>').join('')}</div><span></span></header><div class="ovb lbody"></div>`, { practice: true, onClose: cfg.onClose });
    const body = $('.lbody', o.el);
    let i = 0, scores = [], clean = [], tok = 0;
    const sub = { add: fn => clean.push(fn) };
    function cleanup() { clean.forEach(fn => { try { fn(); } catch (e) { /* */ } }); clean = []; }
    o.add(cleanup);
    function next(score) {
      if (i >= lesson.steps.length) return;
      if (score !== undefined) scores.push(score);
      cleanup();
      i++;
      step();
    }
    function step() {
      $$('.lprog i', o.el).forEach((d, k) => { d.classList.toggle('done', k < i); d.classList.toggle('cur', k === i); });
      if (i >= lesson.steps.length) return finish();
      const s = lesson.steps[i], my = ++tok;
      // jeder Schritt schaltet höchstens einmal weiter
      const nx = sc => { if (my !== tok) return; tok++; next(sc); };
      sub.redo = () => { if (my !== tok) return; cleanup(); step(); };
      body.scrollTop = 0;
      const skip = '<button class="link skip" data-skip>Überspringen</button>';
      if (s.t === 'info') {
        body.innerHTML = `<div class="step info"><h2>${esc(s.title)}</h2>
          ${s.chord && !s.vis ? `<div class="infochord"><div class="bigdiag">${U.diagram(s.chord, { lefty: st.settings.lefty })}</div>${U.legend()}<button class="btn" data-hear>${icon('ear')}${esc(U.cn(s.chord))} anhören</button></div>` : ''}
          ${s.vis ? infoVis(s) : ''}
          ${s.visual === 'strings' ? `<div class="strvis">${U.neckSVG(6, 0).replace('class="target open"', 'class="target open hide"')}<div class="snames">${['E', 'A', 'D', 'G', 'B', 'e'].map(n => `<b>${n}</b>`).join('')}</div></div>` : ''}
          ${s.visual === 'fingers' ? `<div class="fingervis" aria-hidden="true">${[[1, 'Zeige'], [2, 'Mittel'], [3, 'Ring'], [4, 'Klein']].map(([k, n]) => `<span><i style="background:${U.FINGER[k]}">${k}</i>${n}</span>`).join('')}</div>` : ''}
          <p class="lead">${U.rich(s.text)}</p>
          <button class="btn primary big wide" data-next>Weiter</button></div>`;
        const h = $('[data-hear]', body);
        if (h) h.addEventListener('click', () => { A.unlock(); S.strum(T.chordMidi(s.chord, s.capo || 0), 0, 'down', 0.6); });
        $('[data-next]', body).addEventListener('click', () => { A.unlock(); nx(); });
        if (s.vis) bindVis(body, s, fn => sub.add(fn));
        return;
      }
      body.innerHTML = `<div class="step ex"><h2>${esc(s.title || stepTitle(s))}</h2>${s.text ? `<p class="lead">${U.rich(s.text)}</p>` : ''}<div class="exbox"></div>${skip}</div>`;
      $('[data-skip]', body).addEventListener('click', () => nx(cfg.kind === 'stage' && s.t === 'song' && s.mode === 'play' ? 0 : 0.5));
      const ex = $('.exbox', body);
      micGate(ex, () => runStep(s, ex, nx));
    }
    // Player ganz in den sichtbaren Bereich holen (Start-Knopf und Laufband)
    function showPlayer(pb) {
      requestAnimationFrame(() => {
        const r = pb.getBoundingClientRect(), vh = window.innerHeight;
        if (r.bottom > vh - 4) body.scrollTo({ top: body.scrollTop + Math.min(r.top - 60, r.bottom - vh + 8), behavior: 'smooth' });
      });
    }
    function stepTitle(s) {
      return { tune: 'Stimmen', chord: `${U.cn(s.chord)} anschlagen`, check: `${U.cn(s.chord)}: Saite für Saite`, change: `Wechsel ${s.chords ? U.cnList(s.chords, ' ↔ ') : ''}`, rhythm: 'Im Takt', song: (s.songObj || findSong(s.song) || {}).title || 'Song', notes: 'Töne' }[s.t] || '';
    }
    function runStep(s, ex, nx) {
      if (s.t === 'tune') { const w = stimmWidget(ex, sub, () => nx(1)); const sk = $('[data-skip]', body); if (sk) sk.addEventListener('click', () => w.skip()); return; }
      if (s.t === 'notes') {
        let k = 0, chk = null;
        ex.innerHTML = `<div class="notes"><div class="neckbox"></div><p class="nlabel"></p><div class="ndots">${s.seq.map(() => '<i></i>').join('')}</div><p class="msg">Zupf den Ton</p>${meterHTML()}</div>`;
        const show = () => {
          const [str, fr] = s.seq[k];
          $('.neckbox', ex).innerHTML = U.neckSVG(str, fr);
          $('.nlabel', ex).textContent = U.noteLabel(str, fr);
          $$('.ndots i', ex).forEach((d, j) => { d.classList.toggle('done', j < k); d.classList.toggle('cur', j === k); });
          chk = new R.NoteCheck(A.det, T.STRING_MIDI[6 - str] + fr, k > 0 ? 0.12 : 0);
        };
        show();
        const id = setInterval(() => {
          updMeter(ex);
          const r = chk.update();
          if (r === 'ok') {
            ex.classList.add('flash'); setTimeout(() => ex.classList.remove('flash'), 220);
            k++;
            $('.msg', ex).textContent = 'Richtig!';
            if (k >= s.seq.length) { clearInterval(id); setTimeout(() => nx(1), 450); return; }
            show();
          } else if (r === 'wrong' && chk.heard) {
            const nm = T.SHARPS[((Math.round(chk.heard) % 12) + 12) % 12];
            $('.msg', ex).textContent = `Gehört: ${nm}. Gesucht: ${T.SHARPS[(T.STRING_MIDI[6 - s.seq[k][0]] + s.seq[k][1]) % 12]}`;
          }
        }, 45);
        sub.add(() => clearInterval(id));
        return;
      }
      if (s.t === 'groove') return grooveEx(ex, sub, s, nx, cfg, cfg.kind === 'groove' && i >= lesson.steps.length - 1);
      if (s.t === 'check') return griffCheck(ex, sub, s.chord, s.capo || 0, sc => nx(0.6 + 0.4 * sc));
      if (s.t === 'chord') {
        let n = 0, misses = 0, missAt = -1, helped = false, lastOk = performance.now(), revealed = !s.recall, tArm = performance.now();
        const capo = s.capo || 0, times = [];
        ex.innerHTML = `<div class="chordex${s.recall ? ' recall' : ''}"><div class="bigdiag">${U.diagram(s.chord, { lefty: st.settings.lefty })}${s.recall ? `<button class="btn reveal" data-reveal>${icon('grid')}Griffbild zeigen</button>` : ''}</div>${U.legend()}
          <div class="cname">${U.cnH(s.chord)}</div><p class="ftext">${esc(U.fingerText(s.chord))}${capo ? ` · mit Kapo im ${capo}. Bund` : ''}</p>
          <div class="ndots">${Array.from({ length: s.reps }, () => '<i></i>').join('')}</div>
          <div class="sim"><i></i></div><p class="msg">Schlag ${esc(U.cn(s.chord))} an</p>${RIGHT}<p class="klang" aria-live="polite"></p>${meterHTML()}
          <div class="btnrow"><button class="btn" data-hear>${icon('ear')}Anhören</button><button class="btn" data-gc>${icon('tuner')}Saite für Saite</button></div>
          <div class="help" hidden></div></div>`;
        let chk = new R.ChordCheck(A.det, s.chord, capo, st.settings.sens), kStop = () => {};
        const kw = new R.KlangWatch();
        sub.add(() => kStop());
        $('[data-hear]', ex).addEventListener('click', () => { A.unlock(); S.strum(T.chordMidi(s.chord, capo), 0, 'down', 0.6); });
        $('[data-gc]', ex).addEventListener('click', () => openStringCheck(s.chord, capo, () => chk.rearm(0.3)));
        const rv = $('[data-reveal]', ex);
        if (rv) rv.addEventListener('click', () => { revealed = true; ex.querySelector('.chordex').classList.remove('recall'); rv.remove(); });
        // Wie gut saß der Griff? Fürs Wiederholen: schnell und ohne Griffbild = gut
        const verdict = () => { const avg = times.length ? times.reduce((a, b) => a + b, 0) / times.length : 99; return helped ? 'bad' : avg <= 6 && (!s.recall || !revealed) ? 'good' : avg <= 10 ? 'ok' : 'bad'; };
        // Nach drei Fehlversuchen oder einer halben Minute ohne Treffer: Hilfe anbieten statt weiter zu frusten
        const showHelp = () => {
          if (helped) return;
          helped = true;
          const h = $('.help', ex);
          h.hidden = false;
          // Kasten ins Bild holen (quer und auf kleinen Handys liegt er sonst unter dem Rand)
          requestAnimationFrame(() => { try { h.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'nearest' }); } catch (e) { /* alte Browser */ } });
          // Erst stimmen? Ja, wenn die Griffe eine schiefe Saite verraten, oder wenn heute noch nicht geprüft wurde und
          // die Messung nichts hergibt. Klingt es klar nach einem anderen Griff, liegt es an den Fingern.
          const ts = tuneState(), offS = Math.abs(ts.worst.c) > 22 ? ts.worst : null, other = chk.hint && chk.hint.kind === 'chord' && ts.n > 0;
          const tuneFirst = !!offS || (!tunedToday() && ts.n < 2 && !other);
          h.innerHTML = `<b>${tuneFirst ? 'Klappt noch nicht? Oft ist nur die Gitarre verstimmt.' : 'Klappt noch nicht? Ganz normal am Anfang.'}</b><p>${offS ? `Die ${U.SN[offS.s]} klingt rund ${Math.abs(Math.round(offS.c))} Cent zu ${offS.c < 0 ? 'tief' : 'hoch'}. Dann erkennt GuitarPal auch richtige Griffe schlecht.` : tuneFirst ? 'Nylonsaiten verstimmen sich über Nacht. Dann erkennt GuitarPal auch richtige Griffe schlecht.' : esc(chordTip(s.chord))}</p>
            <div class="btnrow">${tuneFirst ? `<button class="btn primary" data-htune>${icon('tuner')}Erst stimmen</button>` : ''}<button class="btn${tuneFirst ? '' : ' primary'}" data-hgc>${icon('tuner')}Saite für Saite prüfen</button>${st.settings.sens < 1.35 ? '<button class="btn" data-hloose>Erkennung lockerer</button>' : ''}<button class="btn ghost" data-hlater>Später üben</button></div>`;
          h.onclick = e => {
            if (e.target.closest('[data-hgc]')) openStringCheck(s.chord, capo, () => chk.rearm(0.3));
            if (e.target.closest('[data-htune]')) { h.hidden = true; helped = false; misses = 0; openStimm(null, false, offS ? offS.s : 0); return; }
            const lo = e.target.closest('[data-hloose]');
            if (lo) {
              st.settings.sens = Math.min(1.4, Math.round((st.settings.sens + 0.2) * 10) / 10);
              A.setSens(st.settings.sens);
              save();
              chk = new R.ChordCheck(A.det, s.chord, capo, st.settings.sens, 0.2);
              lo.remove();
              U.toast('Erkennung etwas lockerer. Zurückstellen kannst du unter „Ich“.');
            }
            if (e.target.closest('[data-hlater]')) { clearInterval(id); revChord(s.chord, 'bad'); nx(0.5); }
          };
        };
        let hold = 0, cov = false, force = false;
        const rb = rightHelper(ex, () => { force = true; });
        sub.add(rb.hide);
        const id = setInterval(() => {
          updMeter(ex);
          // Solange ein anderes Fenster offen ist (Stimmen, Saite für Saite), hört diese Übung nicht mit
          if (covered(ex)) { cov = true; return; }
          if (cov) { cov = false; chk.rearm(0.3); lastOk = tArm = performance.now(); }
          if (performance.now() < hold) return;
          const r = force ? 'ok' : chk.update();
          force = false;
          $('.sim i', ex).style.transform = `scaleX(${Math.max(0, (chk.live - 0.5) / 0.5).toFixed(3)})`;
          if (r === 'ok') {
            n++;
            rb.hide();
            lastOk = performance.now();
            times.push((lastOk - tArm) / 1000);
            $$('.ndots i', ex).forEach((d, j) => d.classList.toggle('done', j < n));
            ex.classList.add('flash'); setTimeout(() => ex.classList.remove('flash'), 250);
            const last = n >= s.reps;
            tuneAfter(chk.onset && chk.onset.frame, s.chord, capo);
            kStop(); kStop = klangAfter(chk.onset && chk.onset.frame, s.chord, capo, kw, v => { const tip = klangShow(ex, s.chord, v); if (tip && !last) $('.msg', ex).textContent = tip; });
            if (last) { clearInterval(id); markKnown(s.chord); revChord(s.chord, verdict()); $('.msg', ex).textContent = 'Geschafft!'; setTimeout(() => nx(1), 700); return; }
            $('.msg', ex).textContent = 'Richtig! Finger lösen, neu greifen, nochmal.';
            hold = performance.now() + 700;
            setTimeout(() => { chk.rearm(0); tArm = performance.now(); }, 650);
          } else if (r === 'wrong') {
            if (chk.onset && chk.onset.frame !== missAt) { missAt = chk.onset.frame; misses++; tuneAfter(missAt, s.chord, capo); }
            $('.msg', ex).textContent = wrongHint(chk, s.chord);
            rb.wrong(chk, s.chord, capo, 'lektion');
          }
          if (!helped && (misses >= 3 || performance.now() - lastOk > 30000)) showHelp();
        }, 50);
        sub.add(() => clearInterval(id));
        return;
      }
      if (s.t === 'change') {
        // Wechsel wirklich mehrfach üben: in Lektionen und im Drill drei Runden, im Song-Weg zwei, beim Wiederholen eine
        const rounds = s.rounds || (cfg.kind === 'lesson' || cfg.kind === 'drill' ? 3 : cfg.kind === 'stage' ? 2 : 1);
        return runChange(ex, sub, s.chords, s.reps, 0, (n, avg) => { if (n >= 2) revChange(s.chords[0], s.chords[1], avg); nx(avg <= 1.8 ? 1 : avg <= 3.5 ? 0.8 : 0.6); }, s.capo || 0, rounds);
      }
      if (s.t === 'rhythm') {
        const song = { id: 'rhythm', title: 'Im Takt', bpm: s.bpm, beats: 4, groove: 'click', pattern: s.pattern, capo: s.capo || 0, sections: [{ name: '', bars: s.chords }], form: [0] };
        const pb = document.createElement('div');
        ex.innerHTML = '';
        ex.appendChild(pb);
        player(pb, sub, song, { mode: s.listen ? 'listen' : 'play', fixedMode: true, rhythm: true, ease: !s.listen, onDone: r => nx(r.score) });
        showPlayer(pb);
        return;
      }
      if (s.t === 'song') {
        const song = s.songObj || findSong(s.song);
        const pb = document.createElement('div');
        ex.innerHTML = '';
        ex.appendChild(pb);
        const stagePlay = cfg.kind === 'stage' && s.mode === 'play', need = s.tempo || 1;
        player(pb, sub, song, {
          mode: s.mode, fixedMode: true, tempo: stagePlay && cfg.tempoPick ? Math.min(cfg.tempoPick, need) : s.tempo, minTempo: stagePlay ? need : 0,
          pattern: s.pattern, capo: s.capo, lock: !!s.songObj, ease: !s.songObj, autoStart: !!s.songObj && s.mode === 'wait',
          onDone: r => {
            cfg.last = r;
            // Langsamer als die Etappe verlangt: zählt als Übung, nicht für die Etappe
            cfg.slowed = stagePlay && r.tempo < need - 1e-6 ? r.tempo : 0;
            if (r.mode !== 'listen' && !cfg.slowed && (!s.songObj || s.award)) award('song', s.songObj ? cfg.song.id : song.id, r.stars);
            nx(r.score);
          }
        });
        showPlayer(pb);
      }
    }
    function finish() {
      const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 1;
      $$('.lprog i', o.el).forEach(d => d.classList.add('done'));
      if (cfg.kind === 'stage') return finishStage(avg);
      if (cfg.kind === 'groove') return finishGroove(avg);
      if (cfg.kind === 'warmup' || cfg.kind === 'drill') {
        const stars = avg >= 0.85 ? 3 : avg >= 0.7 ? 2 : 1;
        addXP(cfg.kind === 'warmup' ? 15 : 5);
        if (cfg.kind === 'warmup') track('aufwaermen');
        if (stars === 3) track('sterne');
        body.innerHTML = `<div class="step done"><div class="bigstars">${U.stars(stars)}</div><h2>${cfg.kind === 'warmup' ? 'Aufgewärmt' : 'Gut geübt'}</h2>
          <p class="lead">+${cfg.kind === 'warmup' ? 15 : 5} XP. ${cfg.kind === 'warmup' ? 'Die Finger sind warm, jetzt macht der Song-Weg mehr Spaß.' : 'Diese Stelle sitzt jetzt besser. Probier sie gleich im Song.'}</p>
          ${cfg.workout ? workoutFoot() : `<div class="btnrow"><button class="btn primary big" data-close>${cfg.kind === 'warmup' ? 'Fertig' : 'Zurück zum Song'}</button></div>`}</div>`;
        celebrate(stars, false);
        return;
      }
      const stars = avg >= 0.85 ? 3 : avg >= 0.7 ? 2 : 1;
      const prevL = (st.lessons[lesson.id] || {}).stars || 0;
      const aw = award('lesson', lesson.id, stars);
      track('lektion');
      if (stars === 3) track('sterne');
      const nn = cfg.workout ? null : nextNode(), ns = nn ? nodeSong(nn) : null;
      const nxt = !nn ? '' : nn.kind === 'song' && ns
        ? `<div class="unlock">${icon('star')}<div><b>${nn.festigen ? 'Erst festigen' : 'Jetzt kommt ein Song'}</b><span>${esc(ns.title)}${ns.artist ? ` · ${esc(ns.artist)}` : ''}${ns.lvLabel ? ` · ${esc(ns.lvLabel)}` : ''}. ${esc(nn.festigen ? nn.why : nn.ms.why || '')}</span></div></div>`
        : `<div class="unlock next">${icon('path')}<div><b>Als Nächstes</b><span>${esc(nn.lesson.title)}</span></div></div>`;
      body.innerHTML = `<div class="step done"><div class="bigstars">${U.stars(stars)}</div><h2>${esc(lesson.title)}</h2>
        <p class="lead">Lektion geschafft. +${aw.gain} XP${aw.levelUp ? ', neue Stufe!' : ''}</p>
        ${nxt}
        ${cfg.workout ? workoutFoot() : `<div class="btnrow">${nn ? `<button class="btn primary big" data-nn>${icon(nn.kind === 'song' ? 'music' : 'play')}${nn.kind === 'song' ? 'Weiter zum Song' : 'Weiter'}</button>` : ''}<button class="btn big" data-close>Fertig</button></div>`}</div>`;
      celebrate(stars, stars === 3 || !prevL);
      const b = $('[data-nn]', body);
      if (b) b.addEventListener('click', () => { o.close(); setTimeout(() => openNode(nn), 250); });
    }
    // Schritt im Country-Anschlag: geschafft mit dem Zieltempo, spätestens aber beim dritten Mal. Niemand soll festhängen.
    function finishGroove(avg) {
      const d = cfg.cs, leiter = d.id === 'leiter', fl = leiter ? [GR.LEITER] : GR.flows(d), r0 = st.cs.s[d.id] || { n: 0 }, was = !!r0.ok, r = cfg.last && cfg.last.g ? cfg.last : null;
      // Ohne Tempo-Leiter (Schritt 3 und der Song) zählt das Ergebnis; nur überspringen (0,5) reicht nicht
      const reached = fl.length ? fl.every(f => csB(f.key) >= f.to) : avg >= 0.55, some = fl.every(f => csB(f.key) > 0), ok = was || reached || (r0.n >= 2 && some);
      const stars = !fl.length ? (avg >= 0.85 ? 3 : avg >= 0.68 ? 2 : 1) : fl.every(f => csB(f.key) >= f.to + 8) ? 3 : reached ? 2 : 1;
      const gain = ok && !was && !leiter ? 25 : 10;
      if (!leiter) st.cs.s[d.id] = { n: (r0.n || 0) + 1, ok: ok ? 1 : 0, stars: Math.max(r0.stars || 0, stars), last: Date.now() };
      addXP(gain); save(true);
      const cur = csCur(), nxt = ok && cur && !leiter ? cur : null, fresh = ok && !was && !leiter;
      const head = fresh ? 'Schritt geschafft' : leiter && r && r.now > r.old ? 'Neues Bestes' : 'Gut geübt';
      body.innerHTML = `<div class="step done csend"><div class="bigstars">${U.stars(stars)}</div><h2>${head}</h2>
        ${r ? csResult(r) : `<p class="lead">${fresh ? 'Die Bewegung kennst du jetzt.' : 'Jede Runde macht die Bewegung sicherer.'}</p>`}
        ${fresh && !reached ? '<p class="note">Das Zieltempo fehlt noch. Es geht trotzdem weiter, das Tempo kommt mit der Übung.</p>' : ''}
        <p class="note">+${gain} XP</p>
        ${nxt && !cfg.workout ? `<div class="unlock">${icon('path')}<div><b>Als Nächstes: Schritt ${nxt.i + 1}</b><span>${esc(nxt.s.title)}</span></div></div>` : ''}
        ${cfg.workout ? workoutFoot(ok ? '' : `<button class="btn big" data-csagain data-wagain>${icon('restart')}Nochmal</button>`) : `<div class="btnrow">${nxt ? `<button class="btn primary big" data-csnext="${nxt.s.id}">${icon('play')}Weiter</button>` : ''}<button class="btn${nxt ? '' : ' primary'} big" data-csagain>${icon('restart')}Nochmal</button><button class="btn big" data-close>Fertig</button></div>`}</div>`;
      celebrate(stars, fresh);
      $$('[data-csnext],[data-csagain]', body).forEach(b => b.addEventListener('click', () => { A.unlock(); const id = b.dataset.csnext || d.id; o.close(); setTimeout(() => startCs(id, cfg.onClose, cfg.workout), 250); }));
    }
    function finishSlowed(avg) {
      const song = cfg.song, sg = cfg.stage, st0 = sg.steps[0] || {}, need = st0.tempo || 1, got = cfg.slowed;
      const stars = starsFor(avg), up = Math.min(need, Math.round((got + 0.05) * 20) / 20);
      addXP(5);
      const head = stars >= 2 ? 'Gut geübt' : 'Weiter üben';
      const txt = `${stars} ${stars === 1 ? 'Stern' : 'Sterne'} mit ${Math.round(got * 100)} % Tempo, +5 XP. Die Etappe zählt ab ${Math.round(need * 100)} %.${stars >= 2 && up < need ? ` Probier als Nächstes ${Math.round(up * 100)} %.` : ''}`;
      body.innerHTML = `<div class="step done"><div class="bigstars">${U.stars(stars)}</div><h2>${head}</h2>
        <p class="lead">${esc(txt)}</p>
        ${cfg.workout ? workoutFoot(`<button class="btn big" data-tp="${stars >= 2 ? need : got}" data-wagain>${icon('restart')}Nochmal mit ${Math.round((stars >= 2 ? need : got) * 100)} %</button>`) : `<div class="btnrow">${stars >= 2 ? `<button class="btn primary big" data-tp="${need}">${icon('play')}Mit ${Math.round(need * 100)} % spielen</button>` : ''}
          <button class="btn${stars >= 2 ? '' : ' primary'} big" data-tp="${stars >= 2 ? up : got}">${icon('restart')}${stars >= 2 && up > got ? `Mit ${Math.round(up * 100)} % üben` : `Nochmal mit ${Math.round(got * 100)} %`}</button>
          <button class="btn big" data-close>Zum Song-Weg</button></div>`}</div>`;
      celebrate(stars, false);
      $$('[data-tp]', body).forEach(b => b.addEventListener('click', () => {
        const t = +b.dataset.tp;
        o.close();
        setTimeout(() => runStage(song, cfg.index, cfg.onClose, cfg.workout, cfg.setLv, t < need - 1e-6 ? t : 0), 250);
      }));
    }
    function finishStage(avg) {
      const song = cfg.song, sg = cfg.stage;
      if (cfg.slowed) return finishSlowed(avg);
      // Übungs-Etappen (Griffe, Wechsel, Teile) zählen schon durch Mitmachen; im Takt zählt die Wertung
      const scored = (sg.steps || []).some(x => x.t === 'song' && x.mode === 'play');
      const stars = Math.max(sg.pass === 1 && !scored ? 1 : 0, starsFor(avg));
      const wasMastered = isMastered(song.id);
      const aw = award('stage', song.id + ':' + sg.id, stars);
      const passed = stars >= sg.pass;
      if (passed) track('etappe');
      if (stars === 3) track('sterne');
      const master = sg.id === 'auftritt' && passed && !wasMastered;
      if (master) { addXP(50); checkBadges(); }
      const p = pathState(song), nx = p.stages[cfg.index + 1];
      // Song-Station oder Festigen-Song: Mit „Langsam im Takt“ ist das Ziel erreicht, weiter geht es auf dem Pfad
      const pathNx = passed && !cfg.workout && sg.id === 'langsam' && onPath(song) ? nextNode() : null;
      const close = stars > 0 && stars === sg.pass - 1;
      const rungs = sg.bonus ? p.bonus && p.bonus.rungs : null, ri = rungs ? rungs.findIndex(r => r.id === sg.id) : -1, nextRung = rungs && passed && ri < 2 && !p.bonus.locked ? rungs[ri + 1] : null;
      const head = master ? 'Song gemeistert!' : passed && sg.bonus ? (sg.id === 'country' ? 'Klingt nach Country!' : 'Stufe geschafft') : passed ? 'Etappe geschafft' : close ? 'Fast geschafft' : 'Noch nicht ganz';
      const txt = master ? `${song.title} sitzt. +${aw.gain + 50} XP und ein Platz in deinem Repertoire.`
        : sg.bonus ? `+${aw.gain} XP. ${passed ? (sg.id === 'country' ? `So klingt ${song.title} wie auf der Bühne.` : nextRung ? `Als Nächstes: ${nextRung.title}.` : 'Die nächste Stufe geht mit dem nächsten Schritt im Country-Anschlag auf.') : 'Der Anschlag braucht Übung, das ist normal. Das hilft:'}`
        : passed ? `+${aw.gain} XP. ${pathNx ? `${song.title} sitzt langsam im Takt.` : nx ? `Als Nächstes: ${nx.title}.` : ''}`
        : `+${aw.gain} XP. ${sg.pass > 1 ? 'Ab zwei Sternen' : 'Ab einem Stern'} geht die nächste Etappe auf.${cfg.workout ? ' Morgen ist sie wieder dran.' : ' Das hilft:'}`;
      // Hilfen, wenn es nicht gereicht hat: die Stelle üben, die gehakt hat, in Schleife mit Tempo-Leiter, oder eine Stufe leichter
      const help = [], last = cfg.last, st0 = sg.steps[0] || {}, playStage = st0.t === 'song' && st0.mode === 'play';
      const stTempo = st0.tempo || 1, loopFrom = Math.max(0.5, Math.round((stTempo - 0.15) * 20) / 20);
      const base = baseOf(song), L = lvList(base), li = L.findIndex(x => x.lv === (song.lv || 'orig')), lower = li > 0 ? L[li - 1] : null;
      const tries = (st.stages[song.id + ':' + sg.id] || {}).plays || 0;
      if (!passed && !cfg.workout && sg.bonus && p.bonus && p.bonus.boom) {
        const c = csCur();
        help.push(`<button class="hl" data-hcs="${c ? c.s.id : 'leiter'}">${icon('metro')}<span><b>${c ? `Country-Anschlag, Schritt ${c.i + 1}: ${esc(c.s.title)}` : 'Boom-Chick auf Tempo'}</b><small>Zwei, drei Minuten nur für die Anschlaghand</small></span></button>`);
      }
      if (!passed && !cfg.workout) {
        if (last && last.spot && last.spot.a) help.push(`<button class="hl" data-hdrill>${icon('swap')}<span><b>Wechsel ${esc(U.cn(last.spot.a))} → ${esc(U.cn(last.spot.b))} üben</b><small>Hier hat es am meisten gehakt${last.spot.sec ? ` (${esc(last.spot.sec)})` : ''}</small></span></button>`);
        if (playStage) help.push(`<button class="hl" data-hloop>${icon('loop')}<span><b>${last && last.spot && last.spot.sec ? esc(last.spot.sec) : 'Den Song'} in Schleife üben</b><small>Beginnt mit ${Math.round(loopFrom * 100)} % Tempo und wird nach jedem guten Durchgang schneller, bis ${Math.round(stTempo * 100)} %</small></span></button>`);
        if (lower && tries >= 2) help.push(`<button class="hl" data-hlv="${lower.lv}">${icon('path')}<span><b>Stufe ${esc(AR.LABEL[lower.lv])} probieren</b><small>${lower.lv === 'einstieg' ? 'Mit Mini-Griffen aus ein oder zwei Fingern' : 'Weniger Griffe und ein Schlag pro Takt'}</small></span></button>`);
      }
      body.innerHTML = `<div class="step done${master ? ' master' : ''}"><div class="bigstars">${U.stars(stars)}</div><h2>${head}</h2>
        <p class="lead">${esc(txt)}</p>
        ${help.length ? `<div class="helplist">${help.join('')}</div>` : ''}
        <div class="pathmini">${p.stages.map(x => `<i class="${x.passed ? 'done' : ''}${x === sg ? ' now' : ''}"></i>`).join('')}</div>
        ${pathNx ? `<div class="unlock">${icon('path')}<div><b>Song-Station geschafft</b><span>Als Nächstes: ${esc(pathNx.kind === 'lesson' ? pathNx.lesson.title : (nodeSong(pathNx) || {}).title || '')}. ${esc(song.title)} kannst du jederzeit weiter üben.</span></div></div>` : ''}
        ${cfg.workout ? workoutFoot(passed ? '' : `<button class="btn big" data-again data-wagain>${icon('restart')}Nochmal</button>`) : `<div class="btnrow">${pathNx ? `<button class="btn primary big" data-pathnx>${icon('path')}Weiter im Lernpfad</button>` : ''}${nextRung ? `<button class="btn primary big" data-again>${icon('play')}Weiter: ${esc(nextRung.title)}</button>` : ''}${passed && nx && !sg.bonus ? `<button class="btn${pathNx ? '' : ' primary'} big" data-nextstage>${icon('play')}Weiter: ${esc(nx.title)}</button>` : ''}${!passed ? `<button class="btn primary big" data-again>${icon('restart')}Nochmal</button>` : ''}<button class="btn big" data-close>Zum Song-Weg</button></div>`}</div>`;
      const pb = $('[data-pathnx]', body);
      if (pb) pb.addEventListener('click', () => { o.close(); setTimeout(() => { closeAll(); openNode(pathNx); }, 250); });
      celebrate(stars, master || (passed && stars === 3));
      const nb = $('[data-nextstage]', body);
      if (nb) nb.addEventListener('click', () => { o.close(); setTimeout(() => runStage(song, cfg.index + 1, cfg.onClose, false, cfg.setLv), 250); });
      const ab = $('[data-again]', body);
      if (ab) ab.addEventListener('click', () => { o.close(); setTimeout(() => runStage(song, cfg.index, cfg.onClose, cfg.workout, cfg.setLv), 250); });
      body.addEventListener('click', e => {
        const hc = e.target.closest('[data-hcs]');
        if (hc) { o.close(); setTimeout(() => startCs(hc.dataset.hcs, cfg.onClose), 250); }
        if (e.target.closest('[data-hdrill]')) { o.close(); setTimeout(() => openDrill(last.spot.a, last.spot.b, st0.capo || 0), 250); }
        if (e.target.closest('[data-hloop]')) {
          const so = st0.songObj || song, n = (so.form || so.sections.map((_, k) => k)).length;
          const a = last && last.spot && last.spot.fi !== undefined ? last.spot.fi : 0, b = last && last.spot && last.spot.fi !== undefined ? last.spot.fi : n - 1;
          o.close();
          setTimeout(() => openPlayer(so, { capo: st0.capo || 0, pattern: st0.pattern, mode: 'play', tempo: loopFrom, loopStart: { a, b, ramp: true, start: loopFrom, target: stTempo } }), 250);
        }
        const lv = e.target.closest('[data-hlv]');
        if (lv) {
          st.paths[base.id] = Object.assign({}, st.paths[base.id], { lv: lv.dataset.hlv });
          st.goal = lvSong(base, lv.dataset.hlv).id;
          save();
          if (cfg.setLv) cfg.setLv(lv.dataset.hlv);
          o.close();
        }
      });
    }
    step();
  }
  // tempoPick: mit diesem (niedrigeren) Tempo üben, z. B. aus der Übungsrunde heraus
  function runStage(song, idx, onClose, workout, setLv, tempoPick) {
    const p = pathState(song), sg = idx === 'country' ? p.bonus : p.stages[idx];
    if (!sg) return;
    st.goal = song.id;
    save();
    runLesson({ id: song.id + ':' + sg.id, title: sg.title, steps: sg.steps }, { kind: 'stage', song, stage: sg, index: idx, onClose, workout, setLv, tempoPick: tempoPick || 0 });
  }
  // Aufwärmen: die zuletzt langsamsten Wechsel, sonst die zuletzt gelernten Griffe
  function openWarmup(onClose, workout) {
    const weak = weakChanges(2), steps = [], due = revDue(3);
    if (due.length) {
      // Fällige Wiederholungen zuerst: Griffe aus dem Gedächtnis, Wechsel mit Ziel-Tempo
      for (const d of due) {
        if (d.kind === 'change') {
          const c = st.chg[chgKey(d.chords[0], d.chords[1])];
          steps.push({ t: 'change', chords: d.chords, reps: 6, title: `Wiederholen: ${U.cnList(d.chords, ' ↔ ')}`, text: `${c ? `Zuletzt Ø ${fmt1(c.avg)} s. ` : ''}Ziel: unter ${fmt1(CHG_GOAL[d.box])} s pro Wechsel.` });
        } else steps.push({ t: 'chord', chord: d.chords[0], reps: 2, recall: true, title: `Aus dem Kopf: ${U.cn(d.chords[0])}`, text: 'Greif den Akkord, ohne aufs Griffbild zu schauen. Abrufen festigt ihn im Gedächtnis.' });
      }
    } else if (weak.length) {
      for (const w of weak) steps.push({ t: 'change', chords: w.pair, reps: 6, title: `Wechsel ${U.cnList(w.pair, ' ↔ ')}`, text: `Zuletzt im Schnitt ${fmt1(w.avg)} s. Ziel: unter 1,5 s.` });
    } else {
      const k = [...knownChords(false)].filter(c => T.shapeFor(c)).slice(-2);
      if (k.length === 2) steps.push({ t: 'chord', chord: k[0], reps: 2 }, { t: 'chord', chord: k[1], reps: 2 }, { t: 'change', chords: k, reps: 6 });
      else {
        // Ganz am Anfang: Finger und Anschlag lockern statt Griffen, die noch keiner gelernt hat
        steps.push({ t: 'notes', title: 'Finger aufwärmen', text: 'Hohe e-Saite: Zeigefinger im 1. Bund, Mittelfinger im 2., Ringfinger im 3. und zurück.', seq: [[1, 1], [1, 2], [1, 3], [1, 2], [1, 1]] },
          { t: 'rhythm', chords: ['Leersaiten', 'Leersaiten', 'Leersaiten', 'Leersaiten'], bpm: 60, pattern: 'h', title: 'Locker anschlagen', text: 'Leere Saiten auf **1** und **3**.' });
      }
    }
    runLesson({ id: 'warmup', title: 'Aufwärmen', steps }, { kind: 'warmup', onClose, workout });
  }
  function openDrill(a, b, capo, onClose) {
    const t = `Wechsel ${U.cn(a)} ↔ ${U.cn(b)}`;
    runLesson({ id: 'drill', title: t, steps: [{ t: 'change', chords: [a, b], reps: 8, capo: capo || 0, title: t, text: 'Langsam und sauber. Das Tempo kommt von allein.' }] }, { kind: 'drill', onClose });
  }

  /* ================= Country-Anschlag (Boom-Chick) =================
     Ein eigener Weg für die Anschlaghand, neben dem Lernpfad für die Griffe. Schritte und Logik stehen in groove.js. */
  const csB = k => st.cs.b[k] || 0;
  const csOk = id => !!(st.cs.s[id] && st.cs.s[id].ok);
  const csReady = () => csOk('wechsel');
  // Tempo, in dem Boom-Chick mit Griffwechseln klappt (0 = noch nie im Takt)
  const csTempo = () => Math.max(csB('leiter'), csB('wechsel'), csB('wechsel2'), csB('wechselbass')) || Math.max(0, csB('takt') - 8);
  // Griffe für die Übungen, nur aus dem, was schon sitzt
  function csChords(set) {
    if (set === 'open') return ['Leersaiten', 'Em'];
    if (set === 'em') return ['Em'];
    const kn = knownChords(), full = ['G', 'C', 'D', 'Am', 'A', 'E', 'A7', 'D7', 'E7'].filter(c => kn.has(c));
    const pool = [...full, 'Em', ...['G*', 'D*', 'C*'].filter(c => kn.has(c) && !kn.has(T.fullOf(c)))];
    if (set === 'str') {
      const out = [], used = new Set();
      for (const c of pool) { const r = bassStrings(c)[0]; if (!used.has(r) && out.length < 3) { used.add(r); out.push(c); } }
      for (const c of pool) if (out.length < 3 && !out.includes(c)) out.push(c);
      return out;
    }
    // Der Wechsel, der am leichtesten fällt: Hier soll nur die Anschlaghand üben. Gleicher Grundton (E, E7, Em) ist kein
    // echter Wechsel, und eine andere Basssaite übt den Daumen gleich mit
    let best = null;
    for (let i = 0; i < pool.length; i++) for (let j = i + 1; j < pool.length; j++) {
      const a = pool[i], b = pool[j], m = st.chg[chgKey(a, b)];
      const c = (m && m.n >= 2 ? m.avg : 1.4 + moveCost(a, b) * 0.35) + (T.parseChord(a).root === T.parseChord(b).root ? 1.5 : 0) + (bassStrings(a)[0] === bassStrings(b)[0] ? 0.3 : 0);
      if (!best || c < best.c) best = { c, l: [a, b] };
    }
    return best ? best.l : ['Em'];
  }
  function csList() {
    const em = knownChords(false).has('Em'), two = csChords('chg').length > 1;
    let open = true;
    return GR.STEPS.map((s, i) => {
      const r = st.cs.s[s.id] || null, ok = !!(r && r.ok);
      const need = s.set !== 'open' && !em ? 'Erst die Lektion mit Em im Lernpfad' : (s.set === 'str' || s.set === 'chg') && !two ? 'Erst noch einen zweiten Griff lernen' : '';
      const why = ok ? '' : need || (open ? '' : 'Nach dem Schritt davor'), x = { s, i, r, ok, why, need, locked: !!why, cur: !ok && !why };
      if (!ok) open = false;
      return x;
    });
  }
  const csCur = () => csList().find(x => x.cur) || null;
  // Song für die ersten Schritte: nur sichere Griffe, wenige Wechsel, ruhig, Viervierteltakt mit Country-Groove. Mini-Griffe
  // nur, wenn der volle Griff noch fehlt: Bei ihnen liegt der Boom immer auf der D-Saite
  function csSong() {
    const kn = knownChords();
    let best = null;
    for (const b of DATA.SONGS) {
      if (b.group === 'Übungen' || (b.beats || 4) !== 4 || !['two', 'train'].includes(b.groove || 'two')) continue;
      for (const x of lvList(b)) {
        const cs = songChords(x.song).filter(c => T.shapeFor(c));
        if (!cs.length || !cs.every(c => kn.has(c))) continue;
        const tl = timeline(shortSong(x.song), 0), begun = st.stages[x.song.id + ':langsam'];
        const c = tl.events.length / Math.max(1, tl.total / 4) * 2 + cs.length * 0.25 + Math.max(0, x.song.bpm - 90) / 40 + cs.reduce((a, c) => a + (T.isMini(c) ? (kn.has(T.fullOf(c)) ? 0.8 : 0.15) : 0), 0) - (begun && begun.stars ? 0.5 : 0) - (st.goal === x.song.id ? 0.3 : 0);
        if (!best || c < best.c) best = { c, song: x.song };
      }
    }
    return best ? best.song : findSong('will-the-circle~einstieg') || findSong('will-the-circle');
  }
  // Tempo-Anteil für einen Song, passend zum eigenen Boom-Chick-Tempo. In Zeitlupe liegen die Schläge doppelt so weit auseinander.
  const csPart = (song, pat) => Math.round(Math.max(0.5, Math.min(pat === 'bc2' ? 0.75 : 0.8, (pat === 'bc2' ? Math.max(csB('zeitlupe'), csTempo() * 1.35, 60) : Math.max(csTempo(), 46)) / song.bpm)) * 20) / 20;
  function csSteps(def) {
    const ch = csChords(def.set || 'chg'), out = [];
    let song = null;
    for (const x of def.ex) {
      if (x.t === 'csong') {
        song = song || csSong();
        if (song) out.push({ t: 'song', songObj: shortSong(song), mode: 'play', pattern: x.pattern, tempo: csPart(song, x.pattern), capo: pathCapo(song), title: `${x.title}: ${song.title}`, text: x.pattern === 'bc2' ? 'Boom auf **1**, Chick auf **3**. Der Buchstabe im Punkt zeigt die Basssaite.' : 'Boom, Chick, Boom, dann Luft zum Umgreifen.' });
      } else out.push(Object.assign({}, x, { chords: x.chords || ch }, x.chord ? { chord: ch[+x.chord] || x.chord } : {}));
    }
    return out;
  }
  function startCs(id, onClose, workout) {
    const leiter = id === 'leiter', def = leiter ? { id, title: 'Boom-Chick auf Tempo', set: 'chg', ex: [GR.LEITER] } : GR.step(id);
    if (!def) return;
    runLesson({ id: 'cs:' + id, title: def.title, steps: csSteps(def) }, { kind: 'groove', cs: def, onClose, workout });
  }

  /* ---------- Bewegung zeigen ---------- */
  function handGo(svg, k) {
    if (!svg) return;
    const c = k === 's' ? 'chick' : 'boom';
    svg.classList.remove(c); void svg.getBoundingClientRect(); svg.classList.add(c);
    clearTimeout(svg['_' + c]); svg['_' + c] = setTimeout(() => svg.classList.remove(c), k === 's' ? 300 : 340);
  }
  // Für die Erklär-Seiten: Muster in Schleife, mit Klang erst auf Tipp
  function infoVis(s) {
    const ch = s.chords || ['Em'];
    if (s.vis === 'strings' || s.vis === 'strings2') return `<div class="gvtab">${ch.map(c => { const [r, a] = bassStrings(c), f = T.shapeFor(c).f; const nm = i => `<b>${U.SN[i]}</b><small>${f[i] > 0 ? f[i] + '. Bund' : 'leer'}</small>`; return `<div><span class="gvtc">${U.cnH(c)}</span><span class="gvts">${nm(r)}</span>${s.vis === 'strings2' ? `<i>${icon('swap')}</i><span class="gvts">${a === r ? '<b>dieselbe</b>' : nm(a)}</span>` : ''}</div>`; }).join('')}</div>`;
    if (s.vis === 'luft') return `<div class="gvm demo"><div class="gvr nc"><b class="gvc">${U.cnH(ch[0])}</b>${gvPad('b', bassStrings(ch[0])[0])}${gvPad('s')}${gvPad('b', bassStrings(ch[0])[0])}<i class="gp air"><b>Luft</b></i></div><div class="gvr nc"><b class="gvc">${U.cnH(ch[1] || ch[0])}</b>${gvPad('b', bassStrings(ch[1] || ch[0])[0])}${gvPad('s')}${gvPad('b', bassStrings(ch[1] || ch[0])[0])}<i class="gp air"><b>Luft</b></i></div></div>`;
    return `<div class="gvinfo">${s.chord ? `<div class="gvgriff"><b>${U.cnH(s.chord)}</b><div>${U.diagram(s.chord, { lefty: st.settings.lefty })}</div></div>` : ''}${U.hand(0, { lefty: st.settings.lefty })}${gvLegend(s.vis)}<button class="btn" data-visplay>${icon('ear')}Anhören</button></div>`;
  }
  const gvLegend = only => `<div class="gvleg">${only === 'chick' ? '' : '<span class="b"><i></i>Boom: Daumen, dicke Saite</span>'}${only === 'boom' ? '' : '<span class="s"><i></i>Chick: Finger, dünne Saiten</span>'}</div>`;
  const gvPad = (k, str, app, at) => {
    const d = at === undefined ? '' : ` data-h="${at}"`;
    if (k === '.') return '<i class="gp rest"></i>';
    return k === 's' ? `<i class="gp s${app ? ' app' : ''}"${d}><svg viewBox="0 0 30 24" aria-hidden="true"><path d="M5 5h20M5 10h20M5 15h12"/><path d="M22 12v9m-3.6-3.4L22 21l3.6-3.4"/></svg></i>` : `<i class="gp b${app ? ' app' : ''}"${d}><b>${'EADGBe'[str] || ''}</b></i>`;
  };
  function bindVis(body, s, add) {
    const svg = $('.gvinfo .ghand', body);
    if (!svg) return;
    const pat = s.vis === 'boom' ? 'b' : s.vis === 'chick' ? 's' : 'bs';
    let n = 0, snd = 0;
    const id = setInterval(() => {
      const k = pat[n++ % pat.length];
      handGo(svg, k);
      if (snd > 0) { snd--; if (k === 'b') S.note(40, 0, 0.8); else S.strum(T.chordMidi('Em', 0).slice(-4), 0, 'down', 0.5, 0.014); }
    }, 1100);
    add(() => clearInterval(id));
    $('[data-visplay]', body).addEventListener('click', () => { A.unlock(); snd = 4; });
  }

  /* ---------- Übung: ohne Takt (die App wartet) oder im Takt in Runden mit Tempo-Leiter ---------- */
  function grooveEx(ex, sub, s, nx, cfg, last) {
    const flow = s.mode === 'flow', shape = c => T.shapeFor(c), tones = c => shape(c).f.map((f, i) => T.STRING_MIDI[i] + Math.max(0, f)), own = c => shape(c).f.map((f, i) => (f >= 0 ? i : -1)).filter(i => i >= 0);
    const thin = c => { const r = bassStrings(c)[0], t = tones(c); return own(c).filter(i => i > r).slice(-4).map(i => t[i]); };
    const midiOf = h => (h.k === 'b' ? [tones(h.c)[h.str]] : thin(h.c));
    const lad = () => new GR.Ladder({ from: s.from, to: s.to, step: s.step, rounds: s.rounds, best: csB(s.key) });
    let L = flow ? lad() : null, k = 0, bars = [], hits = [], state = 'idle', tr = null, raf = 0, tm = 0, res = [], seen = new Set(), pend = [], typ = [], extra = 0, lastI = -9, off = 0, dts = [], mute = 0, strokes = 0, silent = 0, wi = 0, tries = 0, firstOk = 0, armed = 0, dots = [];
    ex.innerHTML = `<div class="grv ${flow ? 'flow' : 'wait'}">
      <div class="gvtop">${U.hand(0, { lefty: st.settings.lefty })}<div class="gvleg"><span class="b"><i></i>Boom: Daumen</span><span class="s"><i></i>Chick: Finger</span></div></div>
      <div class="gvside"><div class="gvm" aria-hidden="true"></div>
      <div class="gvmsg" aria-live="polite"></div>
      ${flow ? `<div class="ptime gvt"><div class="tgl"><span>zu früh</span><span>zu spät</span></div><div class="tgbar"><i class="z1"></i><i class="z0"></i><s></s><span class="tgd"></span></div></div>
      <div class="gvl"><b class="gvbpm"></b><div class="gvlb"><i class="gvf"></i><i class="gvz"></i><i class="gvn"></i></div><span class="gvgoal"></span></div>` : ''}
      <div class="btnrow gvb"><button class="btn" data-gdemo>${icon('ear')}Vormachen</button>${flow ? `<button class="btn primary" data-ggo>${icon('play')}Start</button>` : ''}</div>${meterHTML()}</div></div>`;
    const root = $('.grv', ex), svg = $('.ghand', ex), M = $('.gvmsg', ex), pads = i => $(`.gp[data-h="${i}"]`, ex);
    const msg = (t, c = '') => { M.className = 'gvmsg ' + c; M.innerHTML = t; };
    const goBtn = (ic, t) => { const b = $('[data-ggo]', ex); if (b) b.innerHTML = icon(ic) + t; };
    function build() {
      const all = GR.bars(s.bars, s.chords);
      bars = s.rotate ? all.map(b => ({ c: s.chords[k % s.chords.length], p: b.p })) : all;
      hits = GR.hits(bars, bassStrings);
      $('.gvm', ex).innerHTML = bars.map((b, i) => {
        const nc = !i || bars[i - 1].c !== b.c;
        return `<div class="gvr${nc ? ' nc' : ''}" data-bar="${i}">${nc && !s.free && b.c !== 'Leersaiten' && hits.some(h => h.c === b.c && !h.app) ? `<button class="gvc" data-gchord="${esc(b.c)}" aria-label="${esc(U.cn(b.c))} ansehen">${U.cnH(b.c)}</button>` : '<b class="gvc"></b>'}${[...b.p].map((ch, q) => { const h = hits.findIndex(x => x.bar === i && x.pos === q); return ch === '.' ? gvPad('.') : gvPad(hits[h].k, hits[h].str, hits[h].app, h); }).join('')}</div>`;
      }).join('');
      const u = hits.find(h => !h.app && h.k === 'b') || hits.find(h => !h.app);
      svg.style.setProperty('--r', u && u.k === 'b' ? u.str : u ? bassStrings(u.c)[0] : 0);
    }
    function ladder() {
      if (!L) return;
      const lo = Math.min(L.from, L.bpm) - 6, hi = Math.max(L.goal, L.bpm, L.best) + 6, x = v => Math.max(0, Math.min(100, 100 * (v - lo) / (hi - lo)));
      const best = Math.max(L.best, L.old);
      $('.gvbpm', ex).innerHTML = `${L.bpm}<small> BPM</small>`;
      $('.gvf', ex).style.width = (best ? x(best) : 0) + '%';
      $('.gvz', ex).style.left = x(L.goal) + '%';
      $('.gvn', ex).style.left = x(L.bpm) + '%';
      $('.gvgoal', ex).textContent = 'Ziel ' + L.goal;
      $('.gvt', ex).style.setProperty('--t', (GR.tol(GR.gap(hits), L.bpm) / 0.26).toFixed(3));
    }
    const mark = (i, c, t) => { const p = pads(i); if (p) { p.classList.remove('next'); p.classList.add(c); if (t) p.dataset.t = t; } };
    const nowPad = i => { $$('.gp.now', ex).forEach(p => p.classList.remove('now')); const r = $(`.gvr[data-bar="${Math.floor(i / 4)}"]`, ex), p = r && r.querySelectorAll('.gp')[i % 4]; if (p) p.classList.add('now'); };
    const thumb = h => { if (h && h.k === 'b') svg.style.setProperty('--r', h.str); };

    /* ----- Töne der App ----- */
    function transport(list, bpm, total, countIn, onEnd) {
      S.setLevels({ click: 0.85, guitar: 0.9, drums: 0, bass: 0 });
      S.warmGuitar([...new Set(list.flatMap(midiOf))]);
      const nextOwn = at => { const h = hits.find(x => !x.app && x.at > at); return h ? h.at - at : 0; };
      const t = new S.Transport({ events: [], total, beats: 4 }, { bpm, groove: 'click', click: flow, countIn, bass: false, drums: false, part: b => list.filter(h => h.at === b).map(h => ({ k: h.k, midi: midiOf(h), off: h.app ? nextOwn(h.at) : 0 })), onEnd });
      return t;
    }
    function halt() { if (tr) { tr.stop(); tr = null; } cancelAnimationFrame(raf); }
    function demo(then) {
      A.unlock(); halt(); clearTimeout(tm);
      const was = state;
      state = 'demo'; build();
      root.classList.add('isdemo');
      msg('Hör zu und schau auf die Hand', 'dim');
      const total = bars.some(b => b.c !== bars[0].c || b.p !== bars[0].p) ? Math.min(8, bars.length * 4) : 4;   // ein Takt reicht, wenn alle gleich sind
      tr = transport(hits.filter(h => h.at < total), flow ? L.bpm : 58, total, 0, () => {
        halt(); state = 'idle'; root.classList.remove('isdemo'); $$('.gp.now', ex).forEach(p => p.classList.remove('now'));
        mute = performance.now() + 500;
        if (then) then(); else if (flow) idle(); else if (was === 'wait' || was === 'demo') wait(true);
      });
      lastI = -9; tr.start(0); frame();
    }
    function frame() {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
      if (!tr || (state !== 'demo' && state !== 'run')) return;
      const b = tr.beatAt(A.ctx.currentTime), i = Math.floor(b + 1e-6);
      if (i !== lastI) {
        lastI = i;
        if (b < 0 && state === 'run') { if (tr.countBeats) msg(`<b class="gvcnt">${i + tr.countBeats + 1}</b>`); }
        else if (b >= 0 && i < bars.length * 4) {
          nowPad(i);
          const h = hits.find(x => x.at === i);
          thumb(h); if (h) handGo(svg, h.k);
          if (state === 'run' && $('.gvcnt', M)) msg('Los!', 'dim');
        }
      }
      if (state !== 'run') return;
      // Der nächste eigene Schlag kündigt sich an: Der Ring zieht sich zusammen und trifft genau auf den Schlag
      const n = hits.findIndex(h => !h.app && !h.res && h.at > b - 0.03), p = n < 0 ? null : pads(n);
      if (p) { const w = Math.min(1.5, GR.gap(hits)); if (!p.classList.contains('next')) { $$('.gp.next', ex).forEach(q => q.classList.remove('next')); p.classList.add('next'); } p.style.setProperty('--p', Math.max(0, Math.min(1, 1 - (hits[n].at - b) / w)).toFixed(3)); }
      if (A.det) listen(b);
      updMeter(ex);
    }

    /* ----- Im Takt ----- */
    function idle() {
      state = 'idle'; ladder(); goBtn('play', k ? 'Weiter' : 'Start');
      msg(k ? 'Pause' : 'Tipp auf Start oder schlag einmal an', 'dim');
      seen = new Set(A.det ? A.det.onsets.map(o => o.frame) : []); mute = Math.max(mute, performance.now() + 400);
      clearInterval(tm);
      // Beide Hände sind an der Gitarre: Ein Anschlag startet die Übung
      tm = setInterval(() => {
        if (state !== 'idle' || !A.det) return;
        updMeter(ex);
        if (covered(ex) || performance.now() < mute) { A.det.onsets.forEach(o => seen.add(o.frame)); return; }
        for (const on of A.det.onsets) { if (seen.has(on.frame)) continue; const r = R.strumIsReal(A.det, on, 5, true); if (r === null) continue; seen.add(on.frame); if (r) { run(); return; } }
      }, 60);
    }
    function run() {
      A.unlock(); clearInterval(tm); clearTimeout(tm); halt();
      state = 'run'; build(); ladder(); goBtn('pause', 'Pause');
      seen = new Set(A.det ? A.det.onsets.map(o => o.frame) : []); pend = []; typ = []; extra = 0; lastI = -9;
      tr = transport(hits.filter(h => h.app), L.bpm, bars.length * 4, 1, () => { tm = setTimeout(endRound, 420); });
      tr.start(0); frame();
    }
    function listen(b) {
      const det = A.det, spb = 60 / L.bpm, tol = GR.tol(GR.gap(hits), L.bpm), give = tol + A.latency + 0.3;
      for (const on of det.onsets) if (!seen.has(on.frame)) { seen.add(on.frame); pend.push(on); }
      pend = pend.filter(on => {
        let real = R.strumIsReal(det, on, 9, true);
        if (real === null) return true;
        const at = tr.beatAt(A.playedAt(on.frame));
        let h = null, bd = 99;
        for (const x of hits) { if (x.app || x.res) continue; const d = (at - x.at) * spb - off; if (Math.abs(d) < Math.abs(bd)) { bd = d; h = x; } }
        const near = h && Math.abs(bd) <= tol;
        if (!real && near && h.k === 'b') { real = R.bassReal(det, on, midiOf(h)); if (real === null) return true; }
        if (!real) return false;
        if (near) { h.res = Math.abs(bd) <= GR.PERFECT ? 'perfect' : 'good'; h.dt = bd; dts.push(bd + off); typ.push([h, on]); strokes++; hitShow(h); center(); }
        else if (at > 0.4 && !hits.some(x => x.app && Math.abs((at - x.at) * spb) < 0.18)) extra++;
        return false;
      });
      typ = typ.filter(([h, on]) => { const z = R.stroke(det, on, tones(h.c), own(h.c), h.k === 'b' ? h.str : bassStrings(h.c)[0]); if (!z) return true; h.z = z; return false; });
      hits.forEach((h, i) => { if (!h.app && !h.res && (b - h.at) * spb > give) { h.res = 'miss'; mark(i, 'miss'); msg('Verpasst, einfach weiter', 'dim'); } });
    }
    // Ohne gemessene Latenz liegt oft alles gleichmäßig daneben. Das ist das Gerät, nicht der Spieler: mitteln
    function center() {
      if (st.settings.latencyMeasured || dts.length < 6) return;
      const l = dts.slice(-12).sort((a, b) => a - b);
      off = Math.max(-0.09, Math.min(0.09, l[l.length >> 1] * 0.8));
    }
    function hitShow(h) {
      const ok = h.res === 'perfect', w = ok ? 'Genau!' : h.dt < 0 ? 'Etwas früh' : 'Etwas spät';
      mark(hits.indexOf(h), ok ? 'ok' : 'mid', ok ? '' : h.dt < 0 ? '‹' : '›');
      msg(w, ok ? 'good' : 'mid');
      const x = Math.max(-1, Math.min(1, h.dt / 0.26));
      dots.push({ x, c: ok ? 'ok' : 'mid' }); if (dots.length > 8) dots.shift();
      $('.tgd', ex).innerHTML = dots.map((d, i) => `<em class="${d.c}${i === dots.length - 1 ? ' new' : ''}" style="left:${(50 + 50 * d.x).toFixed(1)}%;opacity:${(0.25 + 0.75 * (i + 1) / dots.length).toFixed(2)}"></em>`).join('');
    }
    function endRound() {
      if (state !== 'run') return;
      if (A.det) listen(bars.length * 4 + 9);
      halt();
      const g = GR.grade(hits, extra), at = L.bpm;
      if (!g.got) {
        // Nichts gehört: nicht herunterstufen, sondern nachfragen
        if (++silent >= 2) { silent = 0; k++; idle(); msg('Ich höre dich nicht. Spiel etwas lauter oder rück näher ans Gerät.', 'bad'); return; }
      } else silent = 0;
      res.push(g); k++;
      const d = g.got ? L.push(g) : (L.n++, L.done = L.n >= L.max, 'same');
      if (L.best > csB(s.key)) { st.cs.b[s.key] = L.best; save(); }
      ladder();
      if (L.done) return finish();
      const nxt = s.rotate ? ` Jetzt ${U.cnH(s.chords[k % s.chords.length])}.` : '';
      run();
      msg(d === 'up' ? `Sauber!${nxt} Etwas schneller: ${L.bpm}` : d === 'down' ? `Etwas ruhiger: ${L.bpm}.${nxt}` : `Fast. Nochmal mit ${at}.${nxt}`, d === 'up' ? 'good' : '');
      lastI = -4;     // die Meldung bleibt den ersten Schlag vom Einzählen stehen
    }
    function finish() {
      state = 'done'; clearTimeout(tm);
      const g = GR.sum(res), best = Math.max(L.best, L.old), out = { g, best, now: L.best, old: L.old, goal: L.goal, to: s.to, key: s.key, strokes, tip: GR.tip(g, U.SN), reached: L.reached };
      st.cs.n += strokes; save(); strokes = 0;
      cfg.last = out;
      if (last) return nx(g.hit);
      root.innerHTML = csResult(out, `<button class="btn" data-gagain>${icon('restart')}Nochmal</button><button class="btn primary" data-gnext>${icon('play')}Weiter</button>`);
      $('[data-gnext]', root).addEventListener('click', () => { A.unlock(); nx(g.hit); });
      $('[data-gagain]', root).addEventListener('click', () => { A.unlock(); sub.redo(); });
    }

    /* ----- Ohne Takt ----- */
    function wait(keep) {
      state = 'wait'; clearInterval(tm);
      if (!keep) { wi = 0; tries = 0; firstOk = 0; build(); }
      else { build(); hits.forEach((h, i) => { if (i < wi) mark(i, 'ok'); }); }
      seen = new Set(A.det ? A.det.onsets.map(o => o.frame) : []); armed = A.det ? A.det.total + Math.round(0.25 * A.det.sr) : 0;
      ask();
      tm = setInterval(tick, 40);
    }
    function ask() {
      const h = hits[wi];
      if (!h) return;
      $$('.gp.now,.gp.next', ex).forEach(p => p.classList.remove('now', 'next'));
      const p = pads(wi); if (p) { p.classList.add('now', 'next'); p.style.setProperty('--p', 1); }
      root.dataset.want = h.k; thumb(h);
      const nc = wi && hits[wi - 1].c !== h.c && h.c !== 'Leersaiten';
      msg(nc ? `Greif ${U.cnH(h.c)}, dann Boom auf der ${U.SN[h.str]}` : h.k === 'b' ? `Boom${bars.some(b => b.c !== bars[0].c) || /a/.test(s.bars) ? `: ${U.SN[h.str]}` : ''}` : 'Chick', h.k === 'b' ? 'cb' : 'cs');
    }
    function tick() {
      const det = A.det, h = hits[wi];
      updMeter(ex);
      if (!det || !h || state !== 'wait') return;
      if (covered(ex) || performance.now() < mute) { det.onsets.forEach(o => seen.add(o.frame)); armed = det.total; return; }
      for (const on of det.onsets) {
        if (seen.has(on.frame)) continue;
        if (on.frame <= armed) { seen.add(on.frame); continue; }
        let real = R.strumIsReal(det, on, h.k === 'b' ? 3 : 6, true);
        if (real === false && h.k === 'b') real = R.bassReal(det, on, midiOf(h));
        if (real === null) return;
        if (!real) { seen.add(on.frame); continue; }
        const z = R.stroke(det, on, tones(h.c), own(h.c), h.k === 'b' ? h.str : bassStrings(h.c)[0]);
        if (!z) return;
        seen.add(on.frame);
        if (z.silent || z.lost) continue;
        judge(h, z, on);
        return;
      }
    }
    function judge(h, z, on) {
      const ok = h.k === 'b' ? z.boom : z.chick;
      strokes++;
      // Nach zwei Fehlversuchen geht es trotzdem weiter: Es soll fließen, nicht prüfen
      if (ok || tries >= 2) {
        if (!tries && ok) firstOk++;
        mark(wi, ok ? 'ok' : 'mid'); handGo(svg, h.k);
        tries = 0; wi++; armed = on.frame + Math.round(0.1 * A.det.sr);
        if (wi >= hits.length) {
          clearInterval(tm); state = 'done'; delete root.dataset.want; msg('Geschafft!', 'good');
          st.cs.n += strokes; strokes = 0; save();
          tm = setTimeout(() => nx(0.6 + 0.4 * firstOk / hits.length), 900);
          return;
        }
        ask();
        return;
      }
      tries++;
      const p = pads(wi); if (p) { p.classList.remove('no'); void p.offsetWidth; p.classList.add('no'); }
      msg(h.k === 'b' ? (z.other >= 0 ? `Das war die ${U.SN[z.other]}. Gesucht ist die ${U.SN[h.str]}.` : 'Da klangen mehrere Saiten. Nur die eine, mit dem Daumen.') : 'Das war nur eine Saite. Streich über die dünnen.', 'mid');
    }

    ex.addEventListener('click', e => {
      if (e.target.closest('[data-gdemo]')) { clearInterval(tm); clearTimeout(tm); return demo(); }
      const c = e.target.closest('[data-gchord]');
      if (c) { if (state === 'run') { halt(); idle(); } return openChordTest(c.dataset.gchord, 0); }
      if (e.target.closest('[data-ggo]')) { A.unlock(); if (state === 'run') { clearTimeout(tm); halt(); idle(); msg('Pause', 'dim'); } else run(); }
    });
    const stop = () => { if (state === 'run' || state === 'demo') { clearTimeout(tm); halt(); root.classList.remove('isdemo'); if (flow) idle(); else wait(true); } };
    const onVis = () => { if (document.visibilityState === 'hidden') stop(); };
    for (const [t, f] of [['gt-pause', stop], ['gt-miclost', stop], ['visibilitychange', onVis]]) { document.addEventListener(t, f); sub.add(() => document.removeEventListener(t, f)); }
    sub.add(() => { state = 'end'; clearInterval(tm); clearTimeout(tm); halt(); if (strokes) { st.cs.n += strokes; save(); } });
    root._dbg = { get state() { return state; }, get tr() { return tr; }, get hits() { return hits; }, get L() { return L; }, get wi() { return wi; }, get res() { return res; }, get off() { return off; }, get extra() { return extra; } };
    build(); ladder();
    // Beim allerersten Mal macht die App es kurz vor, danach geht es direkt los
    const fresh = cfg.cs && !(st.cs.s[cfg.cs.id] || {}).n && !/hinzuschauen/.test(s.title || '');
    if (fresh && A.ctx && A.ctx.state === 'running') demo(() => (flow ? idle() : wait())); else if (flow) idle(); else wait();
  }
  const csPct = (a, b) => (b ? Math.round(100 * a / b) + ' %' : '–');
  function csResult(r, btns) {
    const up = r.old && r.now > r.old ? `Vorher ${r.old}.` : '';
    return `<div class="gvres"><div class="gvbig"><b>${r.now || r.best || '–'}</b><span>BPM sauber gespielt</span></div>
      <p class="lead">${r.now >= r.goal ? `${up} Ziel erreicht.` : r.now ? `${up} Ziel: ${r.goal}. Beim nächsten Mal geht es knapp darunter weiter.` : `Noch keine saubere Runde. Das ist normal, das Ziel ${r.goal} kommt mit der Übung.`}</p>
      <div class="gvst"><span><b>${csPct(r.g.got, r.g.n)}</b>getroffen</span>${r.g.boomN ? `<span><b>${csPct(r.g.boomOk, r.g.boomN)}</b>Boom sauber</span>` : r.g.chickN ? `<span><b>${csPct(r.g.chickOk, r.g.chickN)}</b>Chick sauber</span>` : ''}<span><b>${r.g.got}</b>Schläge</span></div>
      ${r.tip ? `<div class="unlock next">${icon('ear')}<div><b>Tipp</b><span>${esc(r.tip)}</span></div></div>` : ''}
      ${btns ? `<div class="btnrow">${btns}</div>` : ''}</div>`;
  }

  /* ---------- Übersicht: alle Schritte, Tempo, passende Songs ---------- */
  function openGroove(onClose) {
    const o = overlay('full sw cs', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>Country-Anschlag</h2><span></span></header><div class="ovb swb"></div>`, { onClose: typeof onClose === 'function' ? onClose : undefined });
    const body = $('.swb', o.el);
    function draw() {
      if (o.closed) return;
      const L = csList(), done = L.filter(x => x.ok).length, t = csTempo(), cur = L.find(x => x.cur), all = done === L.length;
      const songs = csOk('wechsel') ? DATA.SONGS.filter(b => b.group !== 'Übungen').map(b => { const s = curSong(b), p = pathState(s).bonus; return p && !p.locked && !p.passed ? { s, d: Math.abs(s.bpm * 0.8 - t) } : null; }).filter(Boolean).sort((a, b) => a.d - b.d).slice(0, 3) : [];
      body.innerHTML = `<div class="swhero"><span class="kicker">${cur ? `Boom-Chick · Schritt ${cur.i + 1}` : 'Boom-Chick'}</span><h1>${all ? 'Der Anschlag sitzt' : cur ? esc(cur.s.title) : 'In kleinen Schritten'}</h1>
          <p class="swmeta">Boom mit dem Daumen, Chick mit den Fingern. Jeden Tag zwei, drei Minuten bringen mehr als einmal lange.</p>
          <div class="swprog"><div class="bar"><i style="width:${Math.round(100 * done / L.length)}%"></i></div><b>${done} von ${L.length} Schritten</b></div>
          ${t || st.cs.n ? `<p class="swmeta">${t ? `Dein Tempo mit Griffwechsel: <b>${t} BPM</b>. ` : ''}${st.cs.n ? `${st.cs.n.toLocaleString('de-DE')} Schläge geübt.` : ''}</p>` : ''}</div>
        <ol class="stages">${L.map(x => `<li class="stg${x.ok ? ' done' : ''}${x.cur ? ' cur' : ''}${x.locked ? ' locked' : ''}"><span class="sn">${x.ok ? icon('check') : x.locked ? icon('lock') : `<b>${x.i + 1}</b>`}</span>
            <div class="sb"><b>${esc(x.s.title)}</b><small>${esc(x.need || `${x.s.sub} · ≈ ${x.s.min} Min`)}</small>${x.r && x.r.stars ? U.stars(x.r.stars) : ''}</div>
            <button class="btn${x.cur ? ' primary' : ''}" data-cs="${x.s.id}" ${x.locked ? 'data-lock' : ''} aria-label="${esc(x.s.title)} ${x.ok ? 'nochmal' : 'starten'}">${x.ok ? icon('restart') : x.locked ? icon('lock') : icon('play') + 'Start'}</button></li>`).join('')}
          <li class="stg bonus${all ? ' cur' : csOk('wechsel') ? '' : ' locked'}"><span class="sn">${icon(csOk('wechsel') ? 'metro' : 'lock')}</span><div class="sb"><b>Auf Tempo</b><small>${csOk('wechsel') ? `${csB('leiter') ? `Bisher ${csB('leiter')} BPM. ` : ''}Jede gute Runde wird schneller · ≈ 3 Min` : 'Nach „Mit Griffwechsel“'}</small></div>${csOk('wechsel') ? `<button class="btn${all ? ' primary' : ''}" data-cs="leiter">${icon('play')}Start</button>` : ''}</li></ol>
        ${songs.length ? `<h3 class="sec">Songs für diesen Anschlag</h3><div class="list">${songs.map(x => songRow(baseOf(x.s))).join('')}</div>` : ''}`;
    }
    o.el.addEventListener('click', e => {
      const b = e.target.closest('[data-cs]');
      if (b) {
        const x = csList().find(q => q.s.id === b.dataset.cs);
        if (x && x.need) return U.toast(x.need + '.');
        if (x && x.locked) return confirmSheet('Schritt überspringen?', 'Die Schritte davor machen diesen leichter. Du kannst trotzdem hier anfangen.', 'Trotzdem starten', () => startCs(x.s.id, draw));
        return startCs(b.dataset.cs, draw);
      }
      const s = e.target.closest('[data-song]');
      if (s) openSongWeg(s.dataset.song);
    });
    draw();
  }
  function csCard(where) {
    const L = csList(), cur = L.find(x => x.cur), done = L.filter(x => x.ok).length, t = csTempo();
    const txt = cur ? `Schritt ${cur.i + 1} von ${L.length}: ${cur.s.title}` : done === L.length ? (t ? `Geschafft. Dein Tempo: ${t} BPM` : 'Alle Schritte geschafft') : (L.find(x => x.need) || {}).need || '';
    return `<button class="cscard${where ? ' ' + where : ''}" data-tool="groove"><span class="csic">${icon('metro')}</span><span class="cstx"><em>Anschlaghand</em><b>Country-Anschlag</b><small>${esc(txt)}</small><span class="csdots">${L.map(x => `<i class="${x.ok ? 'ok' : x.cur ? 'cur' : ''}"></i>`).join('')}</span></span></button>`;
  }

  /* ================= Song-Seite mit Song-Weg ================= */
  function openSongWeg(id, startStage) {
    const first = findSong(id);
    if (!first) return;
    const base = baseOf(first);
    let lv = first.lv || curLevel(base), song = lvSong(base, lv);
    const o = overlay('full sw', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>Song-Weg</h2><span></span></header><div class="ovb swb"></div>`);
    const body = $('.swb', o.el);
    const setLv = l => { lv = l; };
    function draw() {
      if (o.closed) return;
      song = lvSong(base, lv);
      const p = pathState(song), d = difficulty(song), L = lvList(base);
      const capoSel = song.capo ? `<div class="swcapo"><span>Kapo</span><div class="seg" role="tablist">${[[song.capo, `${song.capo}. Bund (Originaltonart)`], [0, 'ohne Kapo']].map(([v, l]) => `<button data-cv="${v}" class="${p.capo === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>` : '';
      // Stufenwahl wie bei Yousician: jede Stufe hat ihren eigenen Song-Weg und eigene Sterne
      const counts = L.map(x => songChords(x.song).length), same = counts.every(n => n === counts[0]);
      const lvSel = L.length > 1 ? `<div class="swlv" role="tablist" aria-label="Stufe">${L.map((x, i) => {
        const n = counts[i], m = isMastered(x.song.id), pp = pathState(x.song);
        const info = m ? 'gemeistert' : pp.done ? `${pp.done}/${pp.total} Etappen` : x.lv === 'einstieg' ? 'Mini-Griffe' : same ? strumsTxt(x.song) : `${n} ${n === 1 ? 'Griff' : 'Griffe'}`;
        return `<button data-lv="${x.lv}" role="tab" aria-selected="${x.lv === lv}" class="${x.lv === lv ? 'on' : ''}"><b>${esc(AR.LABEL[x.lv])}${m ? icon('star') : ''}</b><small>${esc(info)}</small></button>`;
      }).join('')}</div><p class="swnote">${esc(lvNote(song))}</p>` : '';
      body.innerHTML = `
        <div class="swhero${p.mastered ? ' master' : ''}">
          <span class="kicker">${esc(song.artist || 'Eigener Song')}</span>
          <h1>${esc(song.title)}</h1>
          <p class="swmeta">${[song.key ? 'Tonart ' + song.key : '', song.bpm + ' BPM', (song.beats || 4) + '/4', song.lv === 'einstieg' ? 'Mini-Griffe' : DIFF[d]].filter(Boolean).map(esc).join(' · ')}</p>
          ${lvSel}
          <div class="swprog"><div class="bar"><i style="width:${Math.round(100 * p.done / p.total)}%"></i></div><b>${p.mastered ? `${icon('star')}Gemeistert` : `${p.done} von ${p.total} Etappen`}</b></div>
          ${capoSel}
        </div>
        ${ytSection(base, song)}
        <h3 class="sec">Song-Weg mit der Band</h3>
        <ol class="stages">${p.stages.map((sg, i) => `
          <li class="stg${sg.passed ? ' done' : ''}${sg.cur ? ' cur' : ''}${sg.locked ? ' locked' : ''}">
            <span class="sn">${sg.passed ? icon('check') : sg.locked ? icon('lock') : icon(sg.ic)}</span>
            <div class="sb"><b>${esc(sg.title)}</b><small>${esc(sg.sub)} · ≈ ${sg.min} Min${sg.pass > 1 ? ' · Ziel: 2 Sterne' : ''}</small>${sg.rec ? U.stars(sg.rec.stars) : ''}</div>
            ${sg.locked ? '' : `<button class="btn${sg.cur ? ' primary' : ''}" data-stage="${i}" aria-label="${esc(sg.title)} ${sg.cur && !sg.rec ? 'starten' : 'nochmal'}">${sg.cur && !sg.rec ? icon('play') + 'Start' : icon('restart')}</button>`}
          </li>`).join('')}${p.bonus ? `<li class="stg bonus${p.bonus.passed ? ' done' : p.bonus.locked ? ' locked' : ''}">
            <span class="sn">${p.bonus.passed ? icon('check') : p.bonus.locked ? icon('lock') : icon('star')}</span>
            <div class="sb"><b>Country-Anschlag <em class="bns">Bonus</em></b><small>${esc(p.bonus.locked ? p.bonus.why : p.bonus.passed ? `Geschafft · ${p.bonus.name}` : `Stufe ${p.bonus.at + 1} von 3: ${p.bonus.title}. ${p.bonus.sub} · ≈ ${p.bonus.min} Min`)}</small><span class="csdots three">${p.bonus.rungs.map((r, i) => `<i class="${r.passed ? 'ok' : i === p.bonus.at ? 'cur' : ''}"></i>`).join('')}</span></div>
            ${p.bonus.locked ? (p.bonus.need ? `<button class="btn" data-tool="groove" aria-label="Country-Anschlag üben">Üben</button>` : '') : `<button class="btn" data-stage="country" aria-label="Country-Anschlag starten">${p.bonus.passed ? icon('restart') : icon('play') + 'Start'}</button>`}
          </li>` : ''}</ol>
        <div class="btnrow">${(() => { const q = mineShare(song); return q < 0.999 && q >= 0.25 ? `<button class="btn" data-minesw>${icon('star')}Nur deine Griffe (${pct(q)})</button>` : ''; })()}<button class="btn" data-free>${icon('play')}Frei spielen</button></div>
        <h3 class="sec">Griffe in diesem Song</h3>
        ${chordStrip(song, p.capo)}`;
    }
    // Link erkannt: gleich weiter zum Video, ohne noch einmal zu tippen
    bindLink(o.el, v => { st.yt[base.id] = { v, map: null, off: 0 }; save(true); draw(); openOriginal(base, lv, draw); });
    o.el.addEventListener('click', e => {
      if (e.target.closest('[data-ytmore]')) return ytMore(base, lv, draw);
      if (e.target.closest('[data-unfix]')) return confirmSheet('Taktlängen zurücksetzen?', 'Dann gelten wieder die geschätzten Längen. Dein Fortschritt in diesem Song bleibt.', 'Zurücksetzen', () => { delete st.fix[base.id]; applyFix(base); save(true); draw(); });
      if (e.target.closest('[data-ytplay]')) return openOriginal(base, lv, draw);
      if (e.target.closest('[data-tool="groove"]')) return openGroove(draw);
      const lb = e.target.closest('[data-lv]');
      if (lb) { lv = lb.dataset.lv; st.paths[base.id] = Object.assign({}, st.paths[base.id], { lv }); save(); draw(); return; }
      const cv = e.target.closest('[data-cv]');
      if (cv) { st.paths[song.id] = Object.assign({}, st.paths[song.id], { capo: +cv.dataset.cv }); save(); draw(); return; }
      const sg = e.target.closest('[data-stage]');
      if (sg) return runStage(song, sg.dataset.stage === 'country' ? 'country' : +sg.dataset.stage, draw, false, setLv);
      if (e.target.closest('[data-free]')) return openPlayer(song, { capo: pathCapo(song), onClose: draw });
      if (e.target.closest('[data-minesw]')) return openPlayer(song, { mine: base.id, mode: 'play', capo: pathCapo(song), onClose: draw });
      const sc = e.target.closest('[data-chord]');
      if (sc) openChordTest(sc.dataset.chord, +sc.dataset.capo || 0);
    });
    draw();
    if (startStage !== undefined && startStage >= 0) setTimeout(() => runStage(song, startStage, draw, false, setLv), 260);
    return { draw };
  }

  /* ================= Tagestraining =================
     Füllt das Tagesziel: stimmen, wiederholen, ein bis mehrere Schritte auf dem Lernpfad, zum Schluss ein Song nur mit den
     eigenen Griffen. Ist ein Block schneller vorbei als geschätzt, kommt noch einer dazu. Ein ganz geschafftes Training
     zählt immer als Übetag. */
  function workoutState() {
    const d = dayKey();
    if (!st.workout || st.workout.day !== d) {
      const chg = {}, rev = {};
      for (const [k, v] of Object.entries(st.chg)) chg[k] = v.avg;
      for (const [k, v] of Object.entries(st.rev)) rev[k] = v.box;
      st.workout = { day: d, done: [], log: [], xp0: st.xp, fin: false, snap: { chg, rev, known: Object.keys(st.known), cs: csTempo() } };
    }
    const w = st.workout;
    // Heute schon mit einer Version vor v0.17 trainiert: erledigte Blöcke übernehmen
    if (!w.log) w.log = (w.done || []).map(id => ({ id, kind: { warm: 'warm', learn: 'lesson', song: 'song' }[id] || id, title: { warm: 'Aufwärmen', learn: 'Lektion', song: 'Song-Weg' }[id] || 'Block', min: id === 'learn' ? 5 : 2.5 }));
    return w;
  }
  const lessonBlock = l => ({ id: 'L:' + l.id, kind: 'lesson', ic: 'path', title: l.title, sub: 'Neue Lektion', min: l.min, run: cb => openLesson(l.id, cb, true) });
  function stageBlock(song, sg, i, sub) {
    return { id: 'S:' + song.id + ':' + sg.id, kind: 'song', ic: 'music', title: song.title + (song.lvLabel ? ' · ' + song.lvLabel : ''), sub: `${sub || 'Song'}: ${sg.title}`, min: sg.min || 2, run: cb => runStage(song, i, cb, true) };
  }
  // Schritte auf dem Pfad ab hier. Höchstens eine Lektion mit neuen Griffen pro Tag. Was heute schon probiert und nicht
  // geschafft wurde, kommt erst morgen wieder.
  function pathBlocks(w) {
    const did = new Set(w.log.map(x => x.id)), out = [], nn = nextNode();
    let list = pathList().filter(n => !nodeDone(n)), fresh = w.log.some(x => x.fresh) ? 1 : 0, sum = 0;
    if (nn && nn.festigen) list = [nn, ...list];
    for (const n of list) {
      if (n.kind === 'lesson') {
        const neu = newChordsIn(n.lesson).length > 0;
        if ((neu && fresh) || did.has('L:' + n.id)) return out;
        if (neu) fresh++;
        out.push(Object.assign(lessonBlock(n.lesson), { fresh: neu }));
        sum += n.lesson.min;
      } else {
        const song = nodeSong(n), p = song ? pathState(song) : null;
        if (!p) continue;
        const end = p.stages.findIndex(x => x.id === 'langsam');
        for (let i = Math.max(0, p.cur); i <= (end < 0 ? p.total - 1 : end); i++) {
          const sg = p.stages[i], b = stageBlock(song, sg, i, n.festigen ? 'Festigen' : 'Song');
          if (sg.passed) continue;
          if (did.has(b.id)) return out;
          out.push(b); sum += b.min;
        }
      }
      if (sum >= 40) break;
    }
    return out;
  }
  const bonusOpen = song => { const b = pathState(song).bonus; return !!b && !b.locked && !b.passed; };
  // Angefangener eigener Song-Weg: jeden Tag eine Etappe weiter
  function goalBlock(w) {
    const g = st.goal && findSong(st.goal), nn = nextNode(), ns = nn && nodeSong(nn);
    const pick = g && (!isMastered(g.id) || bonusOpen(g)) && !(ns && ns.id === g.id) ? { song: g } : !nn ? nextSong() : null;
    if (!pick || !pick.song || knownChords(false).size < 2) return null;
    const p = pathState(pick.song), bo = p.cur < 0 && p.bonus && !p.bonus.locked && !p.bonus.passed;
    if (p.cur < 0 && !bo) return null;
    const b = bo ? stageBlock(pick.song, Object.assign({}, p.bonus, { title: 'Country-Anschlag, ' + p.bonus.title }), 'country', 'Dein Song-Weg') : stageBlock(pick.song, p.stages[p.cur], p.cur, 'Dein Song-Weg');
    return w.log.some(x => x.id === b.id) ? null : b;
  }
  function mineBlocks(w) {
    const did = w.log.filter(x => x.kind === 'mine').length, first = mineToday(), out = [];
    if (!first) return out;
    const played = new Set(w.log.filter(x => x.kind === 'mine').map(x => x.song));
    for (const m of [first, ...mineList(6).filter(x => x.base.id !== first.base.id)]) {
      if (played.has(m.base.id) || did + out.length >= 3) continue;   // höchstens drei Songs, dann ist Schluss
      const song = songMin(m.song) > 4.5 ? shortSong(m.song) : m.song;
      out.push({ id: 'mine' + (did + out.length + 1), kind: 'mine', song: m.base.id, ic: 'star', title: m.base.title, sub: m.share > 0.999 ? 'Zum Schluss: spiel den Song durch' : `Zum Schluss: Du spielst ${pct(m.share)}, die App den Rest`,
        min: Math.max(2, Math.round(songMin(song, st.tempo[m.song.id] || (m.song.lv === 'einstieg' ? 1 : 0.85)) + 0.4)), run: cb => openMine(m.base.id, cb, { cut: true, workout: true }) });
    }
    return out;
  }
  const warmBlock = () => {
    const due = revDue(3), weak = weakChanges(1)[0];
    return { id: 'warm', kind: 'warm', ic: 'flame', title: due.length ? 'Wiederholen' : 'Aufwärmen', sub: due.length ? due.map(d => U.cnList(d.chords, ' ↔ ')).join(' · ') : weak ? `Wechsel ${U.cnList(weak.pair, ' ↔ ')}` : knownChords(false).size >= 2 ? 'Griffe und Wechsel lockern' : 'Finger und Anschlag lockern', min: 2, run: cb => openWarmup(cb, true) };
  };
  // Country-Anschlag: jeden Tag eine kurze Runde. Sitzt alles und reicht das Tempo, nur noch jeden dritten Tag.
  function grooveBlock(w) {
    if (w.log.some(x => x.kind === 'groove') || !st.lessons['l0-em']) return null;
    const c = csCur(), n = GR.STEPS.length;
    if (c) return { id: 'cs:' + c.s.id, kind: 'groove', ic: 'metro', title: 'Country-Anschlag', sub: `Schritt ${c.i + 1} von ${n}: ${c.s.title}`, min: c.s.min, run: cb => startCs(c.s.id, cb, true) };
    if (!csReady() || (csB('leiter') >= GR.LEITER.to && dayNo() % 3)) return null;
    return { id: 'cs:leiter', kind: 'groove', ic: 'metro', title: 'Country-Anschlag', sub: `Auf Tempo${csTempo() ? `, zuletzt ${csTempo()} BPM` : ''}`, min: 3, run: cb => startCs('leiter', cb, true) };
  }
  const tuneBlock = () => ({ id: 'tune', kind: 'tune', ic: 'tuner', title: 'Stimmen', sub: 'Sechs Saiten kurz prüfen', min: 1, run: cb => openStimm(cb, true) });
  const blockMin = x => (x.sec ? x.sec / 60 : x.min || 2);
  // Was heute noch kommt. plus: so tun, als wäre dieser Block gerade fertig geworden (für „Als Nächstes“ auf der Ergebnisseite)
  function workoutPlan(plus) {
    const w0 = workoutState(), w = plus ? Object.assign({}, w0, { log: [...w0.log, plus] }) : w0, goal = st.settings.goal, next = [];
    const did = id => w.log.some(x => x.id === id);
    let sum = w.log.reduce((a, x) => a + blockMin(x), 0);
    if (w.fin) return { w, next, sum };
    const add = b => { next.push(b); sum += b.min; };
    if (knownChords(false).size && !did('tune') && !(st.tuned && st.tuned.day === w.day)) add(tuneBlock());
    // Der Anschlag wärmt die Hände auf: Das Aufwärmen kommt nur dazu, wenn Wiederholungen fällig sind
    const gb = grooveBlock(w);
    if (Object.keys(st.lessons).length && !did('warm') && (!gb || revDue(1).length)) add(warmBlock());
    if (gb) add(gb);
    const steps = w.log.filter(x => x.kind === 'lesson' || x.kind === 'song').length;
    const path = pathBlocks(w), g = goalBlock(w), mine = mineBlocks(w), end = mine[0] && !w.log.some(x => x.kind === 'mine') ? mine[0].min : 0;
    // Ein Schritt nach vorn gehört immer dazu, danach nur, was noch ins Tagesziel passt
    let k = steps;
    const fits = b => sum + b.min + end <= goal + 1.5;
    if (!k && path[0]) { add(path.shift()); k++; } else if (!k && g) { add(g); k++; }
    if (g && !next.includes(g) && sum < goal - 1 && fits(g)) add(g);
    while (path.length && sum < goal - 1 && fits(path[0])) add(path.shift());
    // Der Song am Ende darf das Ziel etwas überziehen, sonst fiele er an Tagen mit neuer Lektion immer weg
    const sang = w.log.some(x => x.kind === 'mine');
    mine.forEach((m, i) => { if (sum < goal - 1 || (!i && !sang && sum <= goal + 1.5)) add(m); });
    while (path.length && sum < goal - 1) add(path.shift());
    return { w, next, sum };
  }
  // Hat sich etwas getan? (XP, neue Durchgänge, gestimmt) – sonst gilt der Block als abgebrochen
  const progressSig = () => [st.xp, st.tuned ? st.tuned.at : 0, ...['lessons', 'stages', 'mine'].map(k => Object.values(st[k] || {}).reduce((a, x) => a + (x.plays || x.n || 0), 0))].join('|');
  let wk = null;   // laufender Block: { b, go, hold }
  document.addEventListener('click', e => {
    if (!wk) return;
    if (e.target.closest('[data-wnext]')) wk.go = true;       // „Weiter“ auf der Ergebnisseite: danach gleich der nächste Block
    if (e.target.closest('[data-wagain]')) wk.hold = true;    // „Nochmal“: der Block läuft weiter
  }, true);
  function startWorkout() {
    const b = workoutPlan().next[0];
    if (!b) return workoutDone();
    const before = progressSig(), t0 = Date.now(), w = workoutState();
    wk = { b, go: false, hold: false };
    b.run(() => {
      if (wk && wk.hold) { wk.hold = false; return; }
      const go = !!(wk && wk.go);
      wk = null;
      setTimeout(() => {
        if (progressSig() === before) { render(); return; }
        // Zeit für den Block: wirklich verstrichen, aber gedeckelt, falls die App zwischendurch liegen blieb
        w.log.push({ id: b.id, kind: b.kind, title: b.title, sub: b.sub, ic: b.ic, min: b.min, song: b.song, fresh: b.fresh, sec: Math.round(Math.max(30, Math.min((Date.now() - t0) / 1000, b.min * 120 + 60))) });
        save();
        if (!workoutPlan().next.length) workoutDone(); else if (go) startWorkout(); else render();
      }, 260);
    });
  }
  // Ergebnisseite im Training: was als Nächstes kommt, und ein Knopf, der direkt hinführt
  function workoutFoot(again) {
    const n = wk ? workoutPlan(Object.assign({}, wk.b, { sec: 0 })).next[0] : null;
    return `${n ? `<div class="wknext"><span class="wkic">${icon(n.ic)}</span><div><small>Als Nächstes</small><b>${esc(n.title)}</b><small>${esc(n.sub)} · ${n.min} Min</small></div></div>` : '<p class="note">Das war der letzte Block für heute.</p>'}
      <div class="btnrow">${again || ''}<button class="btn primary big" data-close data-wnext>${n ? `${icon('play')}Weiter` : `${icon('check')}Training abschließen`}</button></div>`;
  }
  // Was hat sich heute verbessert? Schnellere Wechsel, Griffe eine Stufe sicherer, neue Griffe
  function dayGains(w) {
    const snap = w.snap || {}, out = [];
    for (const [k, v] of Object.entries(st.chg)) {
      const a = snap.chg && snap.chg[k];
      if (a && v.n >= 2 && a - v.avg >= 0.2) out.push({ d: a - v.avg, t: `${k.split('|').map(U.cnH).join(' ↔ ')}: ${fmt1(a)} s → <b>${fmt1(v.avg)} s</b>` });
    }
    out.sort((x, y) => y.d - x.d);
    const res = out.slice(0, 3).map(x => x.t);
    if (csTempo() > (snap.cs || 0) && snap.cs !== undefined) res.unshift(`Boom-Chick: ${snap.cs ? snap.cs + ' BPM → ' : ''}<b>${csTempo()} BPM</b>`);
    for (const c of Object.keys(st.known)) if (snap.known && !snap.known.includes(c) && c !== 'Leersaiten') res.push(`Neuer Griff: <b>${U.cnH(c)}</b>`);
    for (const [k, v] of Object.entries(st.rev)) {
      const b0 = snap.rev && snap.rev[k];
      if (b0 && v.box > b0 && v.box >= 3) res.push(`${k.slice(2).split('|').map(U.cnH).join(' ↔ ')}: jetzt „${REV_NAME[v.box]}“`);
    }
    return res.slice(0, 5);
  }
  function workoutDone() {
    const w = workoutState(), first = !w.fin;
    if (first) { w.fin = true; st.trained[w.day] = 1; addXP(40); save(true); checkBadges(); }
    const xp = Math.max(0, st.xp - (typeof w.xp0 === 'number' ? w.xp0 : st.xp)), stk = streak(), min = Math.max(1, Math.round(w.log.reduce((a, x) => a + blockMin(x), 0)));
    const more = mineList(3).find(m => !w.log.some(x => x.song === m.base.id));
    const o = overlay('sheet wkd', `<div class="sheet-card wkdone">
      <div class="bigstars">${U.stars(3)}</div>
      <h3>Training geschafft!</h3>
      <p>${w.log.length ? `${min} ${min === 1 ? 'Minute' : 'Minuten'} · ` : ''}+${xp} XP${first ? ' (mit 40 XP Trainingsbonus)' : ''} · ${stk} ${stk === 1 ? 'Tag' : 'Tage'} in Folge</p>
      ${(() => { const g = dayGains(w); return g.length ? `<div class="gains"><b>Heute besser geworden</b><ul>${g.map(x => `<li>${x}</li>`).join('')}</ul></div>` : ''; })()}
      <p class="note">Morgen wartet ein neues Training.${more ? ' Noch Lust auf einen Song?' : ''}</p>
      <div class="btnrow">${more ? `<button class="btn" data-more>${icon('music')}${esc(more.base.title)}</button>` : ''}<button class="btn primary" data-close>Fertig</button></div></div>`, { onClose: () => render() });
    const mb = $('[data-more]', o.el);
    if (mb) mb.addEventListener('click', () => { o.close(); setTimeout(() => openMine(more.base.id), 250); });
    if (first) celebrate(3, true);
    return o;
  }
  function workoutCard() {
    const { w, next } = workoutPlan(), left = next.reduce((a, b) => a + b.min, 0);
    // Etappen desselben Songs in einer Zeile
    const pack = list => {
      const out = [];
      for (const b of list) {
        const l = out[out.length - 1];
        if (l && b.kind === 'song' && l.kind === 'song' && l.title === b.title) { l.sub += ', ' + String(b.sub || '').split(': ').pop(); l.min += b.min || 0; } else out.push(Object.assign({}, b));
      }
      return out;
    };
    const logs = pack(w.log), soon = pack(next);
    const li = (b, cls) => `<li class="${cls}"><span class="wkic">${icon(cls === 'done' ? 'check' : b.ic)}</span><div><b>${esc(b.title)}</b>${b.sub ? `<small>${esc(b.sub)}</small>` : ''}</div>${cls !== 'done' && b.min ? `<span class="wkmin">${b.min} Min</span>` : ''}</li>`;
    // Fertig: nur noch kurz zusammenfassen, damit der Rest der Seite sichtbar wird
    if (w.fin) return `<article class="card workout fin"><div class="wkhead"><span class="kicker">Dein Training heute</span><span>${icon('check')}Geschafft</span></div>
      <p class="wkfin">Der Tag zählt. Morgen gibt es ein neues Training.</p>${logs.length ? `<p class="wksum">${logs.map(b => esc(b.title)).join(' · ')}</p>` : ''}</article>`;
    return `<article class="card workout${next.length ? '' : ' fin'}">
      <div class="wkhead"><span class="kicker">Dein Training heute</span><span>${next.length ? `${w.log.length ? 'noch ' : ''}${Math.round(left)} Min` : 'Geschafft'}</span></div>
      <ol class="wklist">${logs.map(b => li(b, 'done')).join('')}${soon.map((b, i) => li(b, i ? '' : 'cur')).join('')}</ol>
      ${next.length ? `<button class="btn primary big wide" data-workout>${icon('play')}${w.log.length ? 'Weiter trainieren' : 'Training starten'}</button>`
        : `<button class="btn primary big wide" data-workout>${icon('check')}Training abschließen</button>`}
    </article>`;
  }

  /* ================= Mit dem Original (YouTube) =================
     Link einfügen, Video einmal laufen lassen, fertig: GuitarPal hört die Akkorde aus dem Video heraus (listen.js) und merkt
     sich, wann welcher beginnt. Im Video gelten diese Akkorde und nicht die aus dem Song-Blatt. */
  const mmss = t => { const x = Math.max(0, Math.round(t)); return `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`; };
  const vidCache = new Map();
  const barToks = (b, m) => b.split(' ').map(x => { const [c, n] = x.split(':'); return { c, b: n ? +n : m }; });
  // Der Song, wie er im Video klingt: Takte und Akkorde aus dem Gehörten, Griffe und Stufen wie bei jedem Song
  function ytBase(base) {
    const w = (st.yt[base.id] || {}).own;
    if (!w || !w.b || !w.b.length) return base;
    const old = vidCache.get(base.id);
    if (old && old.w === w && old.base === base) return old.s;
    const sections = [], N = w.b.length, bare = !!w.bare && w.capo > 0;
    for (let i = 0; i < N;) {
      const n = N - i < 12 ? N - i : 8;
      sections.push({ name: `Teil ${sections.length + 1} · ${mmss(w.t[i])}`, seq: w.b.slice(i, i + n).flatMap(b => barToks(b, w.m)).map(x => (bare ? { c: sounds(x.c, w.capo), b: x.b } : x)) });
      i += n;
    }
    const s = Object.assign({}, base, { sections, beats: w.m, bpm: w.bpm, capo: bare ? 0 : w.capo, bare, approx: false, video: true });
    for (const k of ['form', 'sec0', 'bpm0', 'fixed', 'tip', 'lv']) delete s[k];
    if (w.m === 3) { s.pattern = 'w'; s.groove = 'waltz'; } else if (base.beats === 3) { s.pattern = 'h'; s.groove = 'two'; }
    vidCache.set(base.id, { w, base, s });
    return s;
  }
  // Uhr zwischen Videozeit und Zählzeit: aus dem Gehörten, bei älteren Ständen aus dem Abgleich oder dem Mittippen
  function ytSyncOf(base) {
    const y = st.yt[base.id];
    if (!y) return null;
    if (y.own && y.own.b && y.own.b.length) { const w = y.own; return Object.assign({}, y, { map: [...w.t.map((t, i) => [t, i * w.m]), [w.end, w.b.length * w.m]] }); }
    if (!y.auto || !y.auto.p) return y;
    const s = Object.assign({}, base, { form: y.auto.form }), evs = timeline(s, 0).events, map = [];
    y.auto.p.forEach((t, n) => {
      if (!evs[n]) return;
      const g = (y.auto.gap || {})[n];           // davor läuft etwas, das nicht im Song-Blatt steht: Zählzeit bleibt stehen
      if (g !== undefined) map.push([g, evs[n].start - 0.01]);
      map.push([t, evs[n].start]);
    });
    const l = evs[evs.length - 1];
    if (l) map.push([y.auto.end, l.start + l.dur]);
    return Object.assign({}, y, { map, form: y.auto.form });
  }
  // Die gewünschte Stufe. Gibt es sie nicht eigens, ist sie gleich der nächsten: Ein Song nur mit leichten Griffen hat kein eigenes „Leicht“
  const lvNear = (base, lv) => { const L = lvList(base), way = { einstieg: ['einstieg', 'leicht'], leicht: ['leicht'], mittel: ['mittel', 'leicht'] }[lv] || []; for (const k of way) { const x = L.find(e => e.lv === k); if (x) return x.song; } return L[L.length - 1].song; };
  const fixTxt = base => { const f = st.fix[base.id]; return f && base.fixed ? `<p class="note">${icon('check')} Taktlängen am ${new Date(f.at).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' })} am Original angepasst. <button class="lnk in" data-unfix>Zurücksetzen</button></p>` : ''; };
  const ytFind = base => 'https://www.youtube.com/results?search_query=' + encodeURIComponent(`${base.title} ${base.artist && base.artist !== 'Traditional' ? base.artist : 'country'}`);
  const linkBox = () => `<div class="ytlink"><input type="url" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="YouTube-Link" aria-label="YouTube-Link"><button class="btn primary" data-ytsave>Einfügen</button></div>`;
  // Eingefügten Link erkennen: beim Einsetzen ins Feld sofort, über den Knopf aus der Zwischenablage
  function bindLink(root, go) {
    root.addEventListener('input', e => { if (!e.target.closest('.ytlink')) return; earLoad().catch(() => {}); if (/youtu/.test(e.target.value) && YTM.id(e.target.value)) go(YTM.id(e.target.value)); });
    root.addEventListener('click', e => {
      if (!e.target.closest('[data-ytsave]')) return;
      const inp = $('input', e.target.closest('.ytlink')), hint = () => { inp.focus(); U.toast('Tipp lange ins Feld und wähl „Einsetzen“.'); };
      A.unlock(); earLoad().catch(() => {});
      const use = txt => {
        const v = YTM.id(txt);
        if (v) return go(v);
        inp.focus(); U.toast(txt ? 'Das ist kein YouTube-Link. Kopier ihn in YouTube über „Teilen“ und „Link kopieren“.' : 'Kopier zuerst in YouTube den Link über „Teilen“.', 'bad');
      };
      if (inp.value.trim()) return use(inp.value);
      // Den kopierten Link direkt aus der Zwischenablage holen; verbietet das der Browser, bleibt das Feld
      if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(use, hint); else hint();
    });
  }
  // Wie ein Griff mit Kapo k klingt
  const plain = HL.namer(null, 0), sounds = (c, k) => { const q = c === 'N.C.' ? null : T.parseChord(c); return q ? plain(((q.root + k) % 12) * 2 + (q.minor ? 1 : 0), !q.minor && q.iv.includes(10)) : c; };
  // Was gehört wurde, in einem Satz: erst die Griffe, mit Kapo auch, wie sie klingen
  function heardTxt(s, res) {
    const L = ytChords(s), k = s.capo || 0, meter = `${res.bpm} BPM${res.m === 3 ? ', Dreivierteltakt' : ''}`;
    return k ? `Mit <b>Kapo ${k}</b> greifst du <b>${L.map(U.cnH).join(', ')}</b>. Das klingt wie ${[...new Set(L.map(c => U.cnH(sounds(c, k))))].join(', ')}. ${meter}.` : `Deine Griffe: <b>${L.map(U.cnH).join(', ')}</b>. ${meter}.`;
  }
  // Welche Griffe kommen im Video vor? Häufigste zuerst
  function ytChords(song) {
    const n = new Map();
    for (const e of timeline(song, 0).events) if (!e.nc) n.set(e.c, (n.get(e.c) || 0) + e.dur);
    const all = [...n.values()].reduce((a, b) => a + b, 0) || 1;
    return [...n].sort((a, b) => b[1] - a[1]).filter(([, d], i) => i < 3 || d / all > 0.02).map(x => x[0]);
  }
  function ytSection(base, song) {
    const y = ytSyncOf(base), head = '<h3 class="sec">Mit dem Original</h3>';
    if (!y || !y.v) return `${head}<div class="ytnew flat">${linkBox()}
      <p class="note small">Link einfügen, Video einmal laufen lassen, fertig. <a class="lnk in" href="${esc(ytFind(base))}" target="_blank" rel="noopener">Auf YouTube suchen</a></p></div>
      ${fixTxt(base)}`;
    const n = y.map ? y.map.length : 0, w = y.own, s = w ? lvNear(ytBase(base), song.lv || 'orig') : null, L = s ? ytChords(s) : [];
    const txt = w ? `${L.slice(0, 5).map(U.cn).join(', ')}${L.length > 5 ? ' …' : ''} · ${w.bpm} BPM${w.m === 3 ? ' · Dreivierteltakt' : ''}${s.capo ? ` · Kapo ${s.capo}` : ''}` : n ? 'Die Akkorde laufen mit dem Video.' : 'Lass das Video einmal laut durchlaufen, ohne Kopfhörer. GuitarPal hört die Akkorde heraus.';
    return `${head}<div class="ytcard"><img src="https://i.ytimg.com/vi/${esc(y.v)}/mqdefault.jpg" alt="" loading="lazy" onerror="this.remove()"><div><b>${n ? (w && w.part ? `Gehört bis ${mmss(w.part)}` : 'Akkorde aus dem Video') : 'Bereit zum Anhören'}</b><small>${txt}</small></div></div>
      ${w && w.part ? '<p class="note small">Für den Rest lass das Video unter „Ändern“ noch einmal ganz durchlaufen.</p>' : ''}
      <div class="btnrow"><button class="btn primary" data-ytplay>${icon('play')}${n ? 'Mit dem Original spielen' : 'Video anhören'}</button><button class="btn" data-ytmore>${icon('gear')}Ändern</button></div>
      ${fixTxt(base)}${n ? '<p class="note">Hier gibt es keine Sterne, weil das Mikrofon auch die Aufnahme hören würde. Sterne holst du im Song-Weg mit der Band.</p>' : ''}`;
  }
  // Mit dem Original spielen. Hat GuitarPal das Video noch nicht gehört, kommt zuerst das Anhören.
  function openOriginal(base, lv, onDone) {
    const y = ytSyncOf(base);
    if (!y || !y.v) return;
    A.unlock();
    if (!y.map || !y.map.length) return openHear(base, lv, onDone);
    const s = lvNear(ytBase(base), lv);
    openPlayer(y.form ? Object.assign({}, s, { form: y.form }) : s, { yt: { v: y.v, sync: y, baseId: base.id }, fixedMode: true, capo: s.capo || 0, onClose: onDone });
  }
  function ytMore(base, lv, onDone) {
    const y = st.yt[base.id] || {}, n = (y.map && y.map.length) || (y.auto && y.auto.p) || y.own;
    const o = overlay('sheet', `<div class="sheet-card"><h3>Video</h3><div class="helplist">
      ${n ? `<button class="hl" data-m="neu">${icon('ear')}<span><b>Neu anhören</b><small>Das Video läuft noch einmal, GuitarPal hört die Akkorde neu heraus</small></span></button>` : ''}
      ${y.own && y.own.capo ? `<button class="hl" data-m="kapo">${icon('grid')}<span><b>${y.own.bare ? `Mit Kapo ${y.own.capo} spielen` : 'Ohne Kapo spielen'}</b><small>${y.own.bare ? 'Leichtere Griffe' : 'Die Griffe werden schwerer, passen aber genauso zum Video'}</small></span></button>` : ''}
      <button class="hl" data-m="weg">${icon('music')}<span><b>Anderes Video</b><small>Entfernt den Link und die Akkorde dazu</small></span></button>
      ${base.source === 'video' ? '' : `<button class="hl" data-m="tipp">${icon('metro')}<span><b>Von Hand mittippen</b><small>Nur nötig, wenn das Anhören nicht klappt</small></span></button>`}
      ${hearReport && hearReport.id === base.id ? `<button class="hl" data-m="bericht">${icon('share')}<span><b>Akkorde falsch? Bericht teilen</b><small>Messwerte ohne Ton, damit sich die Erkennung verbessern lässt</small></span></button>` : ''}</div>
      <div class="btnrow"><button class="btn" data-close>Abbrechen</button></div></div>`);
    o.el.addEventListener('click', e => {
      const b = e.target.closest('[data-m]');
      if (!b) return;
      o.close();
      if (b.dataset.m === 'neu') setTimeout(() => openHear(base, lv, onDone), 240);
      if (b.dataset.m === 'weg') { delete st.yt[base.id]; save(); if (onDone) onDone(); }
      if (b.dataset.m === 'kapo') { y.own = Object.assign({}, y.own, { bare: !y.own.bare }); save(); if (onDone) onDone(); }
      if (b.dataset.m === 'tipp') setTimeout(() => openYtSync(base, onDone), 240);
      if (b.dataset.m === 'bericht') hearShare();
    });
  }

  /* ---------- Video anhören ----------
     Das Mikrofon hört das Video aus dem Lautsprecher. Ein Hintergrund-Prozess rechnet mit, die Seite bleibt flüssig. */
  let earBuf = null, hearReport = null;
  const earLoad = () => earBuf || (earBuf = fetch('model/btc.bin').then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).catch(e => { earBuf = null; throw e; }));
  function earStart(on) {
    try {
      const code = SRC.split('/* ---- listen.js ---- */')[1].split('/* ---- ')[0];
      const w = new Worker(URL.createObjectURL(new Blob([code, 'GTListen.worker(self)'], { type: 'text/javascript' })));
      w.onmessage = e => on(e.data); w.onerror = e => on({ k: 'error', m: e.message });
      return { post: (m, t) => w.postMessage(m, t || []), end: () => w.terminate(), bg: true };
    } catch (e) {
      // Kein Hintergrund-Prozess möglich: in der Seite rechnen
      let live = true; const me = { postMessage: m => setTimeout(() => { if (live) on(m); }, 0) };
      HL.worker(me);
      return { post: m => me.onmessage({ data: m }), end: () => { live = false; } };
    }
  }
  // Was GuitarPal über den Song schon weiß: Griffe, Kapo, Tempo. Hilft beim Heraushören, entscheidet aber nicht.
  function songInfo(base) {
    if (base.neu) return null;
    const n = new Map();
    for (const e of timeline(base, 0).events) if (!e.nc) n.set(e.c, (n.get(e.c) || 0) + e.dur);
    const chords = [...n].map(([c, d]) => { const p = T.parseChord(c); return { c, n: d, r: p.root, m: p.iv.includes(3) && !p.iv.includes(4), sev: p.iv.includes(10) && p.iv.includes(4) }; });
    return { capo: base.capo || 0, bpm: st.songs.includes(base) && base.source !== 'video' ? 0 : base.bpm, beats: base.beats || 4, chords };
  }
  const gripCosts = () => { const M = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], m = ['Cm', 'C#m', 'Dm', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm']; return M.flatMap((x, i) => [AR.gripCost(x), AR.gripCost(m[i])]); };
  function openHear(base, lv, onDone) {
    const v = (st.yt[base.id] || {}).v, info = songInfo(base), nm = HL.namer(info, info ? info.capo : 0);
    if (!v) return;
    const o = overlay('full hearv', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>${esc(base.neu ? 'Song aus YouTube' : base.title)}</h2><span></span></header>
      <div class="ovb"><div class="hearg"><div class="ytbox"><div class="ytv"></div></div>
      <div class="hear"><div class="hmic"></div>
        <p class="hmsg" aria-live="polite">Tipp auf das Video. GuitarPal hört zu.</p>
        <div class="hprog"><div class="bar"><i></i></div><small></small></div>
        <div class="hnow" hidden><b></b><small>gerade zu hören</small></div>
        <div class="hrow" aria-hidden="true"></div>
        <ul class="hlist htips"><li>Laut stellen, ohne Kopfhörer</li><li>Einmal ganz durchlaufen lassen</li><li>Noch nicht mitspielen</li></ul>
        <button class="btn" data-hend hidden>Reicht mir, weiter</button>
      </div></div></div>`);
    o.quiet = true;            // zählt nicht als Übungszeit
    A.wantAwake = true; A.keepAwake(true);
    const el = q => $(q, o.el), box = el('.ytbox');
    let vid = null, det = null, pos = 0, lastV = -1, lastAt = 0, tot = -1, totAt = 0, t0 = 0, loud = [], secs = 0, over = false, closed = false, said = '', cur = null, run = 0, ear = null, netOk = false, dur = 0, wait = 0;
    const say = (t, cl) => { if (t === said) return; said = t; const m = el('.hmsg'); m.textContent = t; m.className = 'hmsg ' + (cl || ''); };
    const heard = L => {
      for (const x of L) {
        if (x.q < 0.35 || x.c === 24) { run = 0; continue; }
        if (cur === x.c) { run = 0; continue; }
        // Ein Wechsel zählt erst, wenn er eine knappe halbe Sekunde hält
        if (++run < 4) continue;
        cur = x.c; run = 0;
        el('.hnow').hidden = false; el('.hnow b').innerHTML = U.cnH(nm(cur, false));
        const r = el('.hrow'), i = document.createElement('i'); i.innerHTML = U.cnH(nm(cur, false)); r.appendChild(i); while (r.children.length > 30) r.firstChild.remove(); r.scrollLeft = 1e6;
      }
    };
    ear = earStart(m => {
      if (m.k === 'ready') netOk = true;
      if (m.k === 'now' && !closed) heard(m.now);
      if (m.k === 'done') { clearTimeout(wait); hearReport = { id: base.id, v, dur, res: m.res, raw: m.raw, bg: !!ear.bg }; ear.end(); done(m.res); }
      if (m.k === 'error') { clearTimeout(wait); console.warn('Anhören:', m.m); ear.end(); done(null); }
    });
    earLoad().then(b => { if (A.ctx) ear.post({ k: 'net', buf: b.slice(0), sr: A.ctx.sampleRate }); }, () => { over = true; say('Das Gehör von GuitarPal ließ sich nicht laden. Dafür braucht es beim ersten Mal Internet.', 'bad'); });
    const finish = () => {
      if (over) return;
      over = true; clearInterval(id);
      dur = (vid && vid.duration()) || dur;
      if (secs < 20) { if (!closed) { over = false; id = setInterval(tick, 100); say('Das war zu kurz. Starte das Video noch einmal.', 'bad'); } else ear.end(); return; }
      if (!closed) { say('Ordne die Akkorde …'); el('.hprog i').style.width = '100%'; }
      wait = setTimeout(() => { ear.end(); done(null); }, 45000);
      ear.post({ k: 'end', song: info, costs: gripCosts(), raw: true });
    };
    const tick = () => {
      const d = A.det;
      if (over || !vid) return;
      if (!d || !A.on) { det = null; return; }
      if (d !== det) { det = d; pos = d.total; tot = -1; }
      if (!vid.playing) { pos = d.total; lastV = -1; return; }
      const now = vid.time(), tm = performance.now();
      if (!t0) { t0 = tm; box.classList.remove('pulse'); }
      dur = vid.duration() || dur;
      if (secs > 45 && el('[data-hend]').hidden) { el('[data-hend]').hidden = false; el('.htips').hidden = true; }
      if (dur) { el('.hprog i').style.width = Math.min(100, 100 * now / dur) + '%'; el('.hprog small').textContent = `${mmss(now)} von ${mmss(dur)}`; }
      // Hält das iPhone das Mikrofon an, sobald das Video läuft? Einmal anstoßen, sonst sagen, was hilft
      if (d.total !== tot) { tot = d.total; totAt = tm; }
      else if (tm - totAt > 1500) { if (A.ctx.state !== 'running') A.ctx.resume().catch(() => {}); if (tm - totAt > 4000) say('Das Mikrofon steht gerade still. Tipp einmal neben das Video.', 'bad'); return; }
      // Steht die Videozeit (Werbung, Laden), nichts aufnehmen
      if (now > lastV + 1e-3) { lastV = now; lastAt = tm; } else if (tm - lastAt > 250) { pos = d.total; return; }
      let have = d.total - pos;
      if (have < d.sr * 0.09) return;
      const max = d.ring.length - 8192; if (have > max) { pos = d.total - max; have = max; }
      const x = new Float32Array(have); let e = 0;
      for (let i = 0; i < have; i++) { const q = d.ring[(pos + i) & d.mask]; x[i] = q; e += q * q; }
      pos += have; secs += have / d.sr;
      loud.push(10 * Math.log10(e / have + 1e-12)); if (loud.length > 40) loud.shift();
      ear.post({ k: 'pcm', x, vt: now - have / d.sr - A.latency }, [x.buffer]);
      if (tm - t0 > 5000 && Math.max(...loud) < -58) say('Ich höre das Video kaum. Mach es lauter und nimm die Kopfhörer raus.', 'bad');
      else if (!netOk && tm - t0 > 3000) say('Lade das Gehör (3 MB, nur beim ersten Mal) …');
      else say(cur === null ? 'Hört zu …' : 'Hört zu und schreibt mit. Lass das Video einmal durchlaufen.');
    };
    let id = setInterval(tick, 100);
    el('[data-hend]').addEventListener('click', e => { e.target.hidden = true; if (vid) vid.pause(); finish(); });
    vid = YTM.video(el('.ytv'), v, {
      state: x => { if (x === 1) box.classList.remove('pulse'); if (x === 0) finish(); },
      error: c => {
        over = true; say(YTM.errText(c), 'bad');
        if ([2, 100, 101, 150].includes(c)) sheet('Dieses Video läuft hier nicht', YTM.errText(c), [['weg', 'music', 'Anderes Video', 1]]);
      }
    });
    setTimeout(() => { if (!closed && !t0) box.classList.add('pulse'); }, 1500);
    const gate = () => { const m = el('.hmic'); micGate(m, () => { m.innerHTML = ''; }, { mini: true }); };
    if (A.on) A.cancelStop(); else A.startMic().catch(gate);
    o.add(() => { closed = true; clearInterval(id); if (!over) finish(); if (vid) vid.destroy(); });
    const part = res => (dur && res.dur < 0.85 * dur ? Math.round(res.end) : undefined);
    /* Ergebnis: Hat GuitarPal die Akkorde klar gehört, gelten sie. Ob sie zum Song-Blatt passen, spielt keine Rolle. */
    function done(res) {
      if (closed && base.neu) return;
      const good = !!res && res.ok && res.clear >= 0.45 && res.b.length >= 4;
      if (good) {
        const t = vid && !closed ? vid.title() : '';
        st.yt[base.id] = { v, off: 0, name: t || undefined, own: { at: Date.now(), m: res.m, bpm: res.bpm, capo: res.capo, t: res.t, b: res.b, end: res.end, fit: res.fit ? 1 : 0, cover: res.cover, part: part(res) } };
        save(true);
      }
      if (closed) { if (secs >= 20 && !base.neu) U.toast(good ? 'Die Akkorde aus dem Video sind gespeichert.' : 'Ich habe das Video noch nicht genug gehört. Lass es einmal ganz durchlaufen.', good ? 'good' : ''); if (good && !base.neu && onDone) onDone(); return; }
      A.stopMic(0);
      if (!good) return sheet(res && res.got > 20 && res.clear < 0.45 ? 'Ich habe das Video kaum gehört' : 'Das hat noch nicht geklappt', 'Mach das Video lauter, nimm die Kopfhörer raus und leg das Gerät frei hin. Dann noch einmal.', [['weg', 'music', 'Anderes Video'], ['neu', 'restart', 'Nochmal', 1]], true);
      if (base.neu) return hearNew(res);
      sheet('Fertig', `${heardTxt(lvNear(ytBase(base), lv), res)} ${res.fit ? '' : 'In meinem Song-Blatt stehen andere Akkorde, im Video gelten die gehörten. '}${part(res) ? 'Der Rest fehlt noch, dafür lass das Video später einmal ganz durchlaufen.' : 'Ab jetzt laufen sie von Anfang an mit.'}`, [['zu', '', 'Schließen'], ['play', 'play', 'Mitspielen', 1]]);
    }
    function sheet(h, txt, btns, rep) {
      const x = document.createElement('div');
      x.className = 'psheet result hres';
      x.innerHTML = `<div class="sheet-card"><h3>${h}</h3><p>${txt}</p><div class="btnrow">${btns.map(([k, ic, t, main]) => `<button class="btn${main ? ' primary' : ''}" data-h="${k}">${ic ? icon(ic) : ''}${t}</button>`).join('')}</div>${rep ? '<button class="lnk" data-h="bericht">Klappt es immer noch nicht? Bericht teilen</button>' : ''}</div>`;
      el('.hearg').appendChild(x);
      x.addEventListener('click', e => {
        const b = e.target.closest('[data-h]'); if (!b) return;
        const k = b.dataset.h, go = f => { o.close(); setTimeout(f, 260); };
        if (k === 'bericht') return hearShare();
        if (k === 'weg') { delete st.yt[base.id]; save(); o.close(); if (onDone) setTimeout(onDone, 0); }
        if (k === 'neu') go(() => openHear(base, lv, onDone));
        if (k === 'zu') { o.close(); if (onDone) setTimeout(onDone, 0); }
        if (k === 'play') go(() => { if (onDone) onDone(); openOriginal(base, lv, onDone); });
      });
    }
    // Neuer Song: Titel aus YouTube vorschlagen und unter „Meine Songs“ ablegen
    function hearNew(res) {
      const y = st.yt[base.id], raw = String(y.name || '').replace(/[([](official|offizielles|lyrics?|audio|video|hd|hq|4k|remaster(ed)?|live)[^)\]]*[)\]]/gi, '').replace(/\s*[|•].*$/, '').replace(/\s{2,}/g, ' ').trim(), sp = raw.split(/\s+[-–—]\s+/), txt = heardTxt(ytBase(Object.assign({}, base)), res);
      vidCache.delete(base.id);
      const x = document.createElement('div');
      x.className = 'psheet result hres';
      x.innerHTML = `<div class="sheet-card"><h3>Fertig</h3><p>${txt}</p>
        <div class="form"><label class="fl">Titel<input type="text" data-f="title" value="${esc(sp.length > 1 ? sp.slice(1).join(' - ') : raw)}" placeholder="Songtitel"></label><label class="fl">Interpret<input type="text" data-f="artist" value="${esc(sp.length > 1 ? sp[0] : '')}" placeholder="z. B. George Strait"></label></div>
        <div class="btnrow"><button class="btn" data-close>Verwerfen</button><button class="btn primary" data-hsave>${icon('check')}Speichern</button></div></div>`;
      el('.hearg').appendChild(x);
      $('[data-hsave]', x).addEventListener('click', () => {
        const f = k => $(`[data-f="${k}"]`, x).value.trim(), song = videoSong(base.id, f('title') || 'Song aus YouTube', f('artist'), y.own);
        base.saved = true; st.songs.unshift(song); save(true); o.close(); songGroup = 'Meine Songs'; go('songs');
        setTimeout(() => openSongWeg(song.id), 260);
      });
    }
  }
  // Eigener Song aus einem Video: verhält sich danach wie jeder andere Song, mit Stufen, Song-Weg und Band
  function videoSong(id, title, artist, w) {
    const s = ytBase({ id, title, artist, beats: 4, pattern: 'h', groove: 'two', sections: [] }), sc = (s.sections || []).map(x => ({ name: x.name.replace(/ · .*/, ''), seq: x.seq }));
    vidCache.delete(id);
    return { id, title, artist, group: 'Meine Songs', source: 'video', key: keyOf(w), capo: w.capo, bpm: w.bpm, beats: w.m, groove: s.groove, pattern: s.pattern, sections: sc };
  }
  // Tonart nur zur Anzeige: der Grundton des Akkords, der am längsten klingt, in Dur oder Moll
  function keyOf(w) {
    const n = new Map(); w.b.forEach((b, i) => { for (const t of barToks(b, w.m)) if (t.c !== 'N.C.') n.set(t.c, (n.get(t.c) || 0) + t.b + (i > w.b.length - 3 ? 4 : 0)); });
    const top = [...n].sort((a, b) => b[1] - a[1])[0], p = top && T.parseChord(top[0]);
    if (!p) return '';
    const M = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], r = (p.root + (w.capo || 0)) % 12;
    return M[r] + (p.iv.includes(3) && !p.iv.includes(4) ? 'm' : '');
  }
  function openVideoSong(v) {
    A.unlock(); earLoad().catch(() => {});
    const base = { id: 'v' + Date.now().toString(36), title: 'Song aus YouTube', neu: true, beats: 4, bpm: 100, sections: [], capo: 0 };
    st.yt[base.id] = { v };
    openHear(base, 'orig', null);
    const o = stack[stack.length - 1]; if (o) o.add(() => setTimeout(() => { if (!base.saved) { delete st.yt[base.id]; save(); } }, 0));
  }
  function hearShare() {
    if (!hearReport) return;
    const r = hearReport, set = { version: VERSION, geraet: navigator.userAgent, video: r.v, song: r.id, dauer: r.dur, hintergrund: r.bg, latenz: A.latency, rate: A.ctx ? A.ctx.sampleRate : 0, ergebnis: r.res, daten: r.raw };
    fileOut('GuitarPal-Bericht.json', JSON.stringify(set), 'application/json', () => U.toast('Bericht erstellt.', 'good'));
  }

  function openYtSync(base, onDone) {
    const y = st.yt[base.id];
    if (!y) return;
    const evs = timeline(base, 0).events;
    const o = overlay('full ytsync', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>Mittippen</h2><span></span></header>
      <div class="ovb"><div class="tapwrap">
        <div class="ytbox"><div class="ytv"></div></div>
        <div class="tapside">
          <p class="note">Starte das Video. Tipp auf den großen Knopf, sobald der angezeigte Akkord in der Aufnahme beginnt. Schon ein Tipp am Anfang reicht für den Start; je mehr du tippst, desto genauer.</p>
          <div class="tapnext" aria-live="polite"></div>
          <button class="tapbtn" data-tap>Jetzt</button>
          <div class="btnrow"><button class="btn" data-tback>${icon('back')}Zurück</button><button class="btn" data-tskip>Teil überspringen</button><button class="btn primary" data-tdone>${icon('check')}Fertig</button></div>
        </div></div></div>`);
    const map = [], hist = [];
    let i = 0;
    const v = YTM.video($('.ytv', o.el), y.v, { error: c => U.toast(YTM.errText(c), 'bad') });
    o.add(() => v.destroy());
    const secAt = k => { for (let j = k; j >= 0; j--) if (evs[j].sec) return evs[j].sec; return ''; };
    const nm = e => e.c === 'N.C.' ? 'Pause' : e.c;
    const show = () => {
      const e = evs[i];
      const nx = evs[i + 1];
      $('.tapnext', o.el).innerHTML = e ? `<span class="kicker">${e.sec ? esc(e.sec) + ' beginnt' : esc(secAt(i))} · ${i + 1} von ${evs.length}</span><b>${esc(nm(e))}</b><small>${nx ? `danach ${nx.sec ? esc(nx.sec) + ' mit ' : ''}${esc(nm(nx))}` : 'letzter Wechsel'}</small>`
        : '<span class="kicker">Alles getippt</span><b>Fertig</b><small>Tipp auf Fertig zum Speichern.</small>';
      $('[data-tap]', o.el).disabled = !e;
    };
    show();
    const tap = () => {
      if (!evs[i]) return;
      if (!v.ready || !v.playing) { U.toast('Starte zuerst das Video.'); return; }
      hist.push({ i, tap: true });
      map.push([Math.round(v.time() * 1000) / 1000, evs[i].start]);
      i++;
      show();
    };
    // pointerdown statt click: der Tipp zählt sofort, ohne die Verzögerung des Klicks
    o.el.addEventListener('pointerdown', e => { if (e.target.closest('[data-tap]')) { e.preventDefault(); tap(); } });
    o.el.addEventListener('click', e => {
      if (e.target.closest('[data-tback]') && hist.length) { const h = hist.pop(); if (h.tap) map.pop(); i = h.i; show(); }
      if (e.target.closest('[data-tskip]') && evs[i]) { hist.push({ i, tap: false }); let j = i + 1; while (j < evs.length && !evs[j].sec) j++; i = j; show(); }
      if (e.target.closest('[data-tdone]')) {
        if (map.length) { st.yt[base.id] = Object.assign({}, st.yt[base.id], { map: map.slice(), auto: undefined }); save(); notify(`Gespeichert: ${map.length} Wechsel`, 'good'); }
        o.close();
        if (onDone) onDone();
      }
    });
  }

  /* ================= Import ================= */
  function openImport() {
    const o = overlay('full', `<header class="ovh"><button class="icon-btn" data-close aria-label="Schließen">${icon('close')}</button><h2>Song einfügen</h2><span></span></header>
      <div class="ovb"><div class="imp">
        <p class="note">Kopier das komplette Akkord-Sheet eines Songs, etwa von Ultimate Guitar, und füg es hier ein. Teile wie [Verse] und [Chorus], „Capo 2“ und Zeilen wie „Intro: G C G D“ werden erkannt. Der Songtext bleibt nur auf deinem Gerät.</p>
        <textarea class="sheet" rows="12" placeholder="[Verse 1]&#10;G              C        G&#10;Zeile mit Text …&#10;&#10;[Chorus]&#10;C        G         D"></textarea>
        <button class="btn primary big wide" data-parse>Einlesen</button>
        <div class="prev"></div></div></div>`);
    const prev = $('.prev', o.el);
    $('[data-parse]', o.el).addEventListener('click', () => {
      const txt = $('.sheet', o.el).value;
      const res = PR.parseSheet(txt);
      if (!res.sections.length) { prev.innerHTML = '<p class="err">Keine Akkorde gefunden. Achte darauf, dass die Akkordzeilen mit kopiert sind.</p>'; return; }
      prev.innerHTML = `<h3 class="sec">Vorschau</h3>
        <div class="form">
          <label class="fl">Titel<input type="text" data-f="title" value="${esc(res.title)}" placeholder="Songtitel"></label>
          <label class="fl">Interpret<input type="text" data-f="artist" value="${esc(res.artist)}" placeholder="z. B. George Strait"></label>
          <div class="two"><label class="fl">Tempo (BPM)<input type="number" inputmode="numeric" min="40" max="220" value="96" data-f="bpm"></label>
          <label class="fl">Takt<select data-f="beats"><option value="4">4/4</option><option value="3">3/4 (Walzer)</option></select></label></div>
          <div class="two"><label class="fl">Kapo<select data-f="capo">${[0, 1, 2, 3, 4, 5, 6, 7].map(c => `<option value="${c}" ${c === res.capo ? 'selected' : ''}>${c ? c + '. Bund' : 'ohne'}</option>`).join('')}</select></label>
          <label class="fl">Takte pro Textzeile<select data-f="bpl"><option value="2">2</option><option value="4" selected>4</option><option value="8">8</option></select></label></div>
        </div>
        <p class="note">${res.sections.length} Teile: ${res.sections.map(s => esc(s.name)).join(', ')}. Das Timing aus dem Sheet ist eine Schätzung. Im Warte-Modus spielt das keine Rolle.</p>
        <div class="libgrid small dg-${U.style}">${res.chords.map(c => `<div class="libc${res.unknown.includes(c) ? ' unk' : ''}">${U.diagram(c, { lefty: st.settings.lefty, w: 210, sy: 19 })}<b>${esc(c)}</b></div>`).join('')}</div>
        ${res.unknown.length ? `<p class="err">Ohne Griffbild: ${res.unknown.map(esc).join(', ')}. Diese Stellen werden nicht bewertet.</p>` : ''}
        <button class="btn primary big wide" data-save>${icon('check')}Speichern</button>`;
      $('[data-save]', prev).addEventListener('click', () => {
        const f = k => $(`[data-f="${k}"]`, prev).value;
        const song = PR.toSong(res, { title: f('title').trim() || 'Mein Song', artist: f('artist').trim(), bpm: Math.max(40, Math.min(220, +f('bpm') || 96)), beats: +f('beats'), capo: +f('capo'), barsPerLine: +f('bpl') });
        song.pattern = song.beats === 3 ? 'q' : 'h';
        st.songs.unshift(song);
        save(true);
        o.close();
        songGroup = 'Meine Songs';
        go('songs');
        setTimeout(() => openPlayer(song, { mode: 'wait' }), 250);
      });
    });
  }

  /* ================= Erster Start ================= */
  function onboarding() {
    const o = overlay('full onb', `<div class="ovb center onbx">
      <h1>GuitarPal</h1>
      <p class="lead">Dein Country-Kurs mit Mikrofon-Feedback. So geht's:</p>
      <ol class="steps"><li><b>Mikro erlauben.</b> Die App hört zu und sagt dir, ob Griff und Timing sitzen.</li><li><b>Stimmen.</b> Nylonsaiten verstimmen sich schnell.</li><li><b>Erste Schritte.</b> Halten, stimmen, anschlagen. Kurze Lektionen, ganz ohne Vorwissen.</li></ol>
      <div class="onbmic"></div>
      <button class="link" data-close>Später</button></div>`, { practice: true, onClose: () => { st.onboarded = true; save(true); } });
    const box = $('.onbmic', o.el);
    micGate(box, () => {
      box.innerHTML = `<p class="note">Zupf eine Saite. Der Balken sollte deutlich ausschlagen.</p>${meterHTML()}<button class="btn primary big wide" data-start>${icon('play')}Erste Lektion starten</button>`;
      const id = setInterval(() => updMeter(box), 50);
      o.add(() => clearInterval(id));
      $('[data-start]', box).addEventListener('click', () => { o.close(); setTimeout(() => openLesson('l0-halten'), 250); });
    });
  }

  /* ================= Start =================
     Kein Fehler in den Daten darf den Start verhindern: Jeder Schritt ist abgesichert, die Ansichten fängt render() ab. */
  const safe = fn => { try { return fn(); } catch (e) { console.error(e); return undefined; } };
  safe(applyFixes);
  if (loadNote) setTimeout(() => U.toast(loadNote, 'bad'), 900);
  safe(() => { if (!st.badgesInit) { checkBadges(true); st.badgesInit = true; save(); } });
  safe(() => { if (!st.revInit) { revSeed(); save(); } });
  // Neuigkeiten nur für alle, die schon vorher geübt haben (neue Nutzer starten ohnehin mit allem)
  if (st.news !== NEWS[0].id && !Object.keys(st.lessons).length) { st.news = NEWS[0].id; save(); }
  // Über QR-Code oder Link „?start=neu“ geöffnet: Kurs hier von null beginnen, Parameter gleich wieder entfernen
  // (sonst landet er im Lesezeichen auf dem Home-Bildschirm und fragt bei jedem Start)
  const startNew = /[?&]start=neu(&|$)/.test(location.search);
  if (startNew) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) { /* */ } }
  shell();
  if (startNew && hasProgress()) setTimeout(freshLinkPrompt, 300);
  else if (startNew || !st.onboarded) { if (startNew && st.onboarded) { st.onboarded = false; save(); } setTimeout(onboarding, 300); }
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('./sw.js').catch(() => {});
  window.GTApp = { st: () => st, openPlayer, openLesson, openTool, openChordTest, pathList, nextNode, stationDone, onPath, festigenSong, findSong, timeline, openSongWeg, pathState, songPath, openWarmup, nextSong, skills, go, workoutPlan, startWorkout, openMine, mineList, mineBest, mineShare, openStimm, streak, dayOk, openOriginal, openHear, openVideoSong, ytBase, ytSyncOf, songInfo, HL, applyFix, changeTip, revDue, revResult, dayNo, workoutDone, openMyChords, openDrill, openGroove, startCs, csList, csChords, csSong, csTempo, grooveBlock, levels: id => AR.levels(findSong(id)), curLevel: id => curLevel(findSong(id)) };
})();
