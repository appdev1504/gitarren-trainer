/* GuitarPal · Mitspielen mit dem Original von YouTube
   Das Video läuft im offiziellen YouTube-Player (datensparsamer Modus youtube-nocookie.com).
   Die Akkorde folgen der Videozeit: Beim ersten Abspielen hört die App mit und merkt sich zu jedem Akkordwechsel
   die Videozeit. Dazwischen wird gleichmäßig verteilt, davor und danach gilt das Song-Tempo. */
(function (root) {
  'use strict';

  // Video-ID aus allen üblichen Link-Formen (youtu.be, watch?v=, shorts, embed, music.youtube.com)
  const RX = /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([A-Za-z0-9_-]{11})/;
  function id(s) {
    s = String(s || '').trim();
    if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
    const m = RX.exec(s);
    return m ? m[1] : null;
  }

  // Uhr: Videozeit (s) ↔ Zählzeit im Song. sync = { map: [[zeit, zählzeit], …], off: Versatz in s }
  function clock(sync, bpm) {
    const pts = ((sync && sync.map) || []).filter(p => isFinite(p[0]) && isFinite(p[1])).sort((a, b) => a[1] - b[1]);
    const spb = 60 / (bpm || 100), off = (sync && sync.off) || 0;
    // Sekunden pro Zählzeit ab Punkt i: bis zum nächsten Punkt, nach dem letzten wie das letzte Stück, sonst Song-Tempo
    const slope = i => {
      const a = pts[i], b = pts[i + 1] || null, p = pts[i - 1] || null;
      if (b && b[1] > a[1] && b[0] > a[0]) return (b[0] - a[0]) / (b[1] - a[1]);
      if (p && a[1] > p[1] && a[0] > p[0]) return (a[0] - p[0]) / (a[1] - p[1]);
      return spb;
    };
    return {
      points: pts.length,
      beat(t) {
        t -= off;
        if (!pts.length) return t / spb;
        if (t <= pts[0][0]) return pts[0][1] + (t - pts[0][0]) / spb;
        for (let i = 1; i < pts.length; i++) {
          if (t <= pts[i][0]) { const a = pts[i - 1], b = pts[i]; return a[1] + (t - a[0]) / Math.max(1e-6, b[0] - a[0]) * (b[1] - a[1]); }
        }
        const l = pts.length - 1;
        return pts[l][1] + (t - pts[l][0]) / slope(l);
      },
      time(b) {
        if (!pts.length) return b * spb + off;
        if (b <= pts[0][1]) return pts[0][0] + (b - pts[0][1]) * spb + off;
        for (let i = 1; i < pts.length; i++) {
          if (b <= pts[i][1]) { const a = pts[i - 1], c = pts[i]; return a[0] + (b - a[1]) / Math.max(1e-6, c[1] - a[1]) * (c[0] - a[0]) + off; }
        }
        const l = pts.length - 1;
        return pts[l][0] + (b - pts[l][1]) * slope(l) + off;
      }
    };
  }

  // YouTube-IFrame-API einmal laden. In Tests ersetzt window.__ytFake die API.
  let api = null;
  function load() {
    if (root.__ytFake) return Promise.resolve(root.__ytFake);
    if (root.YT && root.YT.Player) return Promise.resolve(root.YT);
    if (api) return api;
    api = new Promise((res, rej) => {
      const prev = root.onYouTubeIframeAPIReady;
      root.onYouTubeIframeAPIReady = () => { if (typeof prev === 'function') prev(); res(root.YT); };
      const s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      s.onerror = () => { api = null; rej(new Error('offline')); };
      document.head.appendChild(s);
      setTimeout(() => { if (!(root.YT && root.YT.Player)) { api = null; rej(new Error('timeout')); } }, 15000);
    });
    return api;
  }

  // Ein Video im Element el. getCurrentTime() kommt in groben Schritten; dazwischen zählt die Uhr weiter.
  function video(el, vid, ev = {}) {
    let p = null, ready = false, playing = false, rate = 1, base = 0, at = 0, dead = false;
    const sync = () => { if (p && ready) { base = +p.getCurrentTime() || 0; at = performance.now(); } };
    const v = {
      get ready() { return ready; },
      get playing() { return playing; },
      time() {
        if (!p || !ready) return 0;
        const t = +p.getCurrentTime() || 0;
        if (Math.abs(t - base) > 1e-4) { base = t; at = performance.now(); }
        return playing ? base + Math.min(0.5, (performance.now() - at) / 1000) * rate : base;
      },
      play() { if (p && ready) p.playVideo(); },
      pause() { if (p && ready) p.pauseVideo(); },
      seek(t) { if (p && ready) { p.seekTo(Math.max(0, t), true); base = Math.max(0, t); at = performance.now(); } },
      duration() { try { return (p && ready && p.getDuration && +p.getDuration()) || 0; } catch (e) { return 0; } },
      title() { try { const d = p && ready && p.getVideoData && p.getVideoData(); return (d && d.title) || ''; } catch (e) { return ''; } },
      setRate(r) { rate = r; if (p && ready && p.setPlaybackRate) p.setPlaybackRate(r); },
      destroy() { dead = true; try { if (p && p.destroy) p.destroy(); } catch (e) { /* schon weg */ } p = null; }
    };
    load().then(Y => {
      if (dead) return;
      const holder = document.createElement('div');
      el.appendChild(holder);
      p = new Y.Player(holder, {
        host: 'https://www.youtube-nocookie.com', videoId: vid, width: '100%', height: '100%',
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, origin: location.origin },
        events: {
          onReady: () => { ready = true; sync(); if (rate !== 1 && p.setPlaybackRate) p.setPlaybackRate(rate); if (ev.ready) ev.ready(); },
          onStateChange: e => { playing = e.data === 1; sync(); if (ev.state) ev.state(e.data); },
          onError: e => { if (ev.error) ev.error(e.data); }
        }
      });
    }).catch(() => { if (ev.error) ev.error('offline'); });
    return v;
  }

  // Fehlercodes der YouTube-API in Klartext
  function errText(code) {
    if (code === 101 || code === 150) return 'Der Kanal erlaubt das Video nur auf YouTube selbst. Nimm eine andere Version, zum Beispiel ein Lyric- oder Audio-Video.';
    if (code === 153) return 'YouTube konnte das Video hier nicht starten. Lade GuitarPal neu und versuch es noch einmal.';
    if (code === 100) return 'Das Video gibt es nicht mehr oder es ist privat.';
    if (code === 2) return 'Der Link ist ungültig.';
    if (code === 'offline') return 'YouTube ist gerade nicht erreichbar. Fürs Original brauchst du Internet.';
    return 'Das Video lässt sich gerade nicht abspielen.';
  }

  const api2 = { id, clock, load, video, errText };
  if (typeof module !== 'undefined' && module.exports) module.exports = api2;
  else root.GTYT = api2;
})(typeof self !== 'undefined' ? self : this);
