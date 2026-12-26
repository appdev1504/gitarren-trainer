/* GuitarPal · Stand sichern: Kopien vor Updates, Zusammenführen zweier Geräte, Dateien, gespeicherte Klänge
   Alles hier rechnet nur mit dem übergebenen Stand und ist damit in Node testbar (test/run_backup.js). */
(function (root) {
  'use strict';
  const B = {};
  const num = x => (typeof x === 'number' && isFinite(x) ? x : 0);
  const clone = x => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
  const isObj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const maxMap = (a, b) => { const o = Object.assign({}, a); for (const k in b || {}) o[k] = Math.max(num(o[k]), num(b[k])); return o; };

  /* ---------- Zählwerk je Gerät ----------
     XP und Übungssekunden dürfen beim Zusammenführen weder verloren gehen noch doppelt zählen, auch wenn man
     dieselbe Sicherung mehrmals lädt. Deshalb merkt sich jedes Gerät (dev) seinen eigenen Zuwachs:
     Summe = base (Stand beim Umstieg auf v0.17) + Zuwachs jedes Geräts. Gespeichert wird in st.led nur base und der
     Zuwachs der anderen Geräte; der eigene ergibt sich aus der Summe. */
  function full(s) {
    if (!s.led || !s.led.base) return { base: { xp: num(s.xp), days: Object.assign({}, s.days) }, by: {} };
    const base = { xp: num(s.led.base.xp), days: Object.assign({}, s.led.base.days) }, by = {}, od = {};
    let ox = 0;
    for (const [d, v] of Object.entries(s.led.by || {})) {
      if (d === s.dev) continue;
      by[d] = { xp: num(v.xp), days: Object.assign({}, v.days) };
      ox += by[d].xp;
      for (const k in by[d].days) od[k] = num(od[k]) + num(by[d].days[k]);
    }
    if (s.dev) {
      const days = {};
      for (const k in s.days || {}) { const r = num(s.days[k]) - num(base.days[k]) - num(od[k]); if (r > 0) days[k] = r; }
      by[s.dev] = { xp: Math.max(0, num(s.xp) - base.xp - ox), days };
    }
    return { base, by };
  }
  function join(a, b) {
    const by = {}, none = { xp: 0, days: {} };
    for (const d of new Set([...Object.keys(a.by), ...Object.keys(b.by)])) {
      const x = a.by[d] || none, y = b.by[d] || none;
      by[d] = { xp: Math.max(x.xp, y.xp), days: maxMap(x.days, y.days) };
    }
    return { base: { xp: Math.max(a.base.xp, b.base.xp), days: maxMap(a.base.days, b.base.days) }, by };
  }
  function totals(L) {
    let xp = L.base.xp;
    const days = Object.assign({}, L.base.days);
    for (const v of Object.values(L.by)) { xp += v.xp; for (const k in v.days) days[k] = num(days[k]) + num(v.days[k]); }
    return { xp, days };
  }
  // Zählwerk in einen Stand schreiben, der auf Gerät dev liegt
  function applyLed(st, L, dev) {
    const t = totals(L), by = {};
    for (const d in L.by) if (d !== dev) by[d] = L.by[d];
    st.dev = dev; st.led = { base: L.base, by }; st.xp = t.xp; st.days = t.days;
    return st;
  }
  B.newDev = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  // Neuer oder alter Stand ohne Zählwerk: Alles bis hierher ist die gemeinsame Grundlage
  B.initLed = function (st) {
    if (!st.dev) st.dev = B.newDev();
    if (!st.led || !st.led.base) st.led = { base: { xp: num(st.xp), days: Object.assign({}, st.days) }, by: {} };
    return st;
  };

  /* ---------- Zwei Stände zusammenführen ----------
     a = dieses Gerät, b = Sicherung. Überall gewinnt der bessere Wert. Einstellungen und das Einmessen bleiben von
     diesem Gerät, weil Mikrofon und Latenz am Gerät hängen. */
  const rec = (x, y) => { // { stars, plays, last }
    if (!x || !y) return clone(x || y);
    const o = Object.assign({}, clone(y), clone(x));
    for (const k of ['stars', 'plays', 'last', 'n', 'best']) if (k in x || k in y) o[k] = Math.max(num(x[k]), num(y[k]));
    return o;
  };
  const mapBy = (a, b, f) => { const o = {}; for (const k of new Set([...Object.keys(a || {}), ...Object.keys(b || {})])) o[k] = f((a || {})[k], (b || {})[k]); return o; };
  const earliest = (x, y) => (x && y ? Math.min(num(x) || Infinity, num(y) || Infinity) : x || y);
  const vnum = x => String(x || '0').split('.').reduce((a, n) => a * 1000 + (+n || 0), 0);
  B.merge = function (a, b) {
    const o = clone(a);
    applyLed(o, join(full(a), full(b)), a.dev || B.newDev());
    for (const k of ['lessons', 'stages', 'songStats', 'mine']) if (a[k] || b[k]) o[k] = mapBy(a[k], b[k], rec);
    o.changes = Object.assign(mapBy(a.changes, b.changes, (x, y) => (Array.isArray(x) || Array.isArray(y) ? x || y : Math.max(num(x), num(y)))));
    o.known = mapBy(a.known, b.known, earliest);
    o.badges = mapBy(a.badges, b.badges, earliest);
    // Wechselzeiten: die Messung mit mehr Versuchen ist die verlässlichere
    o.chg = mapBy(a.chg, b.chg, (x, y) => { if (!x || !y) return clone(x || y); const w = clone(num(y.n) > num(x.n) ? y : x); w.best = Math.min(num(x.best) || 99, num(y.best) || 99); return w; });
    // Wiederholung: der zuletzt geübte Stand gilt
    o.rev = mapBy(a.rev, b.rev, (x, y) => { if (!x || !y) return clone(x || y); return clone(num(y.last) > num(x.last) || (num(y.last) === num(x.last) && num(y.n) > num(x.n)) ? y : x); });
    o.songs = clone(a.songs || []);
    for (const s of b.songs || []) if (!o.songs.some(x => x.id === s.id)) o.songs.push(clone(s));
    o.paths = Object.assign({}, clone(b.paths), clone(a.paths));
    o.tempo = Object.assign({}, b.tempo, a.tempo);
    o.yt = mapBy(a.yt, b.yt, (x, y) => { if (!x || !y) return clone(x || y); const n = q => (q.own && q.own.b ? (q.own.part ? 5e3 : 1e4) + q.own.b.length : 0) + (q.map || []).length + (q.auto && q.auto.p ? q.auto.p.length : 0); return clone(n(y) > n(x) ? y : x); });
    o.fix = mapBy(a.fix, b.fix, (x, y) => { if (!x || !y) return clone(x || y); return clone(num(y.at) > num(x.at) ? y : x); });
    o.festigen = mapBy(a.festigen, b.festigen, (x, y) => { if (!x || !y) return clone(x || y); return Object.assign({}, clone(y), clone(x), x.done || y.done ? { done: true } : {}); });
    // Country-Anschlag: je Schritt und je Übung gilt der bessere Stand
    const ca = a.cs || {}, cb = b.cs || {};
    o.cs = { s: mapBy(ca.s, cb.s, (x, y) => { const r = rec(x, y); if (x && y) r.ok = x.ok || y.ok ? 1 : 0; return r; }), b: maxMap(ca.b, cb.b), n: Math.max(num(ca.n), num(cb.n)) };
    // Stufen seit v0.20. Kennt ein Gerät sie noch nicht, werden sie beim Öffnen aus den alten Schritten ergänzt (v fehlt)
    const ja = ca.j || {}, jb = cb.j || {};
    if (ca.j || cb.j) o.cs.j = { v: ja.v && jb.v ? 1 : 0, at: num((ja.lv || {})[ja.at] && ja.lv[ja.at].last) >= num((jb.lv || {})[jb.at] && jb.lv[jb.at].last) ? ja.at || jb.at : jb.at || ja.at, lv: mapBy(ja.lv, jb.lv, (x, y) => { const r = rec(x, y); if (x && y) { r.ok = x.ok || y.ok ? 1 : 0; r.bpm = (num(y.last) > num(x.last) ? y : x).bpm; } return r; }) };
    o.trained = Object.assign({}, b.trained, a.trained);
    o.bestCombo = Math.max(num(a.bestCombo), num(b.bestCombo));
    if (o.rhythm === null || o.rhythm === undefined) o.rhythm = b.rhythm === undefined ? null : b.rhythm;
    if (!o.goal) o.goal = b.goal || null;
    o.onboarded = !!(a.onboarded || b.onboarded);
    if (vnum(b.news) > vnum(a.news)) o.news = b.news;
    const wa = a.workout, wb = b.workout;
    if (wb && (!wa || String(wb.day) > String(wa.day))) o.workout = clone(wb);
    else if (wa && wb && wa.day === wb.day) { o.workout.done = [...new Set([...(wa.done || []), ...(wb.done || [])])]; o.workout.fin = !!(wa.fin || wb.fin); }
    // Felder, die es hier noch nicht gibt (z. B. aus einer neueren Version), übernehmen
    for (const k in b) if (!(k in o) && k !== '_gp') o[k] = clone(b[k]);
    delete o._gp;
    return o;
  };
  // Stand durch eine Sicherung ersetzen. Was am Gerät hängt (Mikrofon, Latenz, Einmessen), kommt nur mit, wenn die
  // Sicherung vom gleichen Gerätetyp stammt, etwa beim Umzug vom Safari-Tab auf den Home-Bildschirm.
  const DEVSET = ['latency', 'latencyMeasured', 'sens', 'headphones'];
  B.replace = function (a, b, same) {
    const o = clone(b);
    delete o._gp;
    applyLed(o, full(b), a.dev || B.newDev());
    if (!same) {
      o.settings = Object.assign({}, o.settings);
      for (const k of DEVSET) if (a.settings && k in a.settings) o.settings[k] = a.settings[k];
      if (a.calib) o.calib = clone(a.calib); else delete o.calib;
    }
    return o;
  };
  // Zu einer früheren Kopie zurück: Neues Üben zählt ab hier auf ein frisches Zählwerk
  B.restore = s => { const o = clone(s); delete o._gp; return applyLed(o, full(s), B.newDev()); };
  B.summary = function (s) {
    const dk = Object.keys(s.days || {}).filter(k => num(s.days[k]) >= 60).sort();
    return {
      lessons: Object.values(s.lessons || {}).filter(x => x && x.stars > 0).length,
      stages: Object.values(s.stages || {}).filter(x => x && x.stars > 0).length,
      songs: new Set(Object.entries(s.stages || {}).filter(([k, v]) => k.endsWith(':auftritt') && v.stars >= 2).map(([k]) => k.split(':')[0].split('~')[0])).size,
      xp: num(s.xp), days: dk.length, lastDay: dk[dk.length - 1] || null,
      min: Math.round(Object.values(s.days || {}).reduce((x, y) => x + num(y), 0) / 60), own: (s.songs || []).length
    };
  };

  /* ---------- Datei ----------
     Der Stand selbst plus ein Feld _gp. So kann auch eine ältere App-Version den Text noch einfügen. */
  B.pack = (st, ver, device, now) => JSON.stringify(Object.assign({}, st, { _gp: { app: 'GuitarPal', format: 1, ver, device, at: now || Date.now() } }));
  B.unpack = function (txt) {
    const j = JSON.parse(String(txt).trim().replace(/^\uFEFF/, ''));
    if (!isObj(j) || !(isObj(j.settings) || isObj(j.lessons) || isObj(j.stages))) throw new Error('kein GuitarPal-Stand');
    return { state: j, info: isObj(j._gp) ? j._gp : {} };
  };
  B.device = function () {
    const u = (typeof navigator !== 'undefined' && navigator.userAgent) || '';
    if (/iPhone/.test(u)) return 'iPhone';
    if (/iPad/.test(u) || (typeof navigator !== 'undefined' && navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iPad';
    if (/Android/.test(u)) return 'Android';
    return /Macintosh/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : 'Gerät';
  };

  /* ---------- Automatische Kopien auf dem Gerät ----------
     Exakte Kopie des gespeicherten Texts, Angaben stehen im Schlüssel: guitarpal.snap.<Zeit>.<Anlass>.<Version> */
  const SP = 'guitarpal.snap.';
  B.snaps = function (ls) {
    const out = [];
    try {
      for (let i = 0; i < ls.length; i++) {
        const k = ls.key(i);
        if (!k || !k.startsWith(SP)) continue;
        const [at, why, ...v] = k.slice(SP.length).split('.');
        out.push({ key: k, at: +at, why, ver: v.join('.') });
      }
    } catch (e) { /* gesperrt */ }
    return out.sort((x, y) => y.at - x.at);
  };
  B.snap = function (ls, raw, why, ver, now) {
    if (!raw) return null;
    const have = B.snaps(ls), twin = have.find(x => x.why === why && ls.getItem(x.key) === raw);
    if (twin) return twin.key;     // genau dieser Stand ist aus diesem Anlass schon gesichert
    let at = now || Date.now();
    while (have.some(x => x.at === at)) at++;
    const key = `${SP}${at}.${why}.${ver || '0'}`;
    const put = () => { try { ls.setItem(key, raw); return true; } catch (e) { return false; } };
    let ok = put();
    // Speicher voll: die älteste Kopie weicht der neuen
    for (let n = 0; !ok && n < 8; n++) { const old = B.snaps(ls).pop(); if (!old) break; ls.removeItem(old.key); ok = put(); }
    // Je Anlass bleiben die zwei neuesten
    const same = B.snaps(ls).filter(x => x.why === why);
    for (const x of same.slice(2)) try { ls.removeItem(x.key); } catch (e) { /* */ }
    return ok ? key : null;
  };

  /* ---------- WAV und ZIP (ohne Kompression) ---------- */
  B.wav = function (pcm, sr) { // pcm: Int16Array
    const b = new ArrayBuffer(44 + pcm.length * 2), v = new DataView(b), s = (o, t) => { for (let i = 0; i < t.length; i++) v.setUint8(o + i, t.charCodeAt(i)); };
    s(0, 'RIFF'); v.setUint32(4, 36 + pcm.length * 2, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, pcm.length * 2, true);
    for (let i = 0; i < pcm.length; i++) v.setInt16(44 + i * 2, pcm[i], true);
    return new Uint8Array(b);
  };
  let crcT = null;
  function crc32(u8) {
    if (!crcT) { crcT = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; } }
    let c = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) c = crcT[(c ^ u8[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  B.zip = function (files, now) { // [{ name, data: Uint8Array | string }] → Uint8Array
    const enc = new TextEncoder(), d = new Date(now || Date.now()), parts = [], cent = [];
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    let off = 0;
    for (const f of files) {
      const nm = enc.encode(f.name), dt = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(dt);
      const h = new DataView(new ArrayBuffer(30)), c = new DataView(new ArrayBuffer(46));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(10, time, true); h.setUint16(12, date, true);
      h.setUint32(14, crc, true); h.setUint32(18, dt.length, true); h.setUint32(22, dt.length, true); h.setUint16(26, nm.length, true);
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(12, time, true); c.setUint16(14, date, true);
      c.setUint32(16, crc, true); c.setUint32(20, dt.length, true); c.setUint32(24, dt.length, true); c.setUint16(28, nm.length, true); c.setUint32(42, off, true);
      parts.push(new Uint8Array(h.buffer), nm, dt);
      cent.push(new Uint8Array(c.buffer), nm);
      off += 30 + nm.length + dt.length;
    }
    const cl = cent.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cl, true); e.setUint32(16, off, true);
    const all = [...parts, ...cent, new Uint8Array(e.buffer)], out = new Uint8Array(all.reduce((a, x) => a + x.length, 0));
    let p = 0;
    for (const x of all) { out.set(x, p); p += x.length; }
    return out;
  };

  /* ---------- Gespeicherte Klänge („Das war richtig“) in IndexedDB ---------- */
  const MAXC = 60;
  let dbP = null;
  function db() {
    if (dbP) return dbP;
    dbP = new Promise((res, rej) => {
      let r;
      try { r = indexedDB.open('guitarpal', 1); } catch (e) { return rej(e); }
      r.onupgradeneeded = () => { r.result.createObjectStore('clips', { keyPath: 'id', autoIncrement: true }); };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
    dbP.catch(() => { dbP = null; });
    return dbP;
  }
  const req = r => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  B.clips = {
    async add(meta, sr, pcm) {
      const s = (await db()).transaction('clips', 'readwrite').objectStore('clips');
      await req(s.add({ meta, sr, pcm: pcm.buffer.slice(pcm.byteOffset, pcm.byteOffset + pcm.byteLength) }));
      const keys = await req(s.getAllKeys());
      for (const k of keys.slice(0, Math.max(0, keys.length - MAXC))) s.delete(k);
      return Math.min(MAXC, keys.length);
    },
    async all() { return req((await db()).transaction('clips').objectStore('clips').getAll()); },
    async count() { return req((await db()).transaction('clips').objectStore('clips').count()); },
    async clear() { return req((await db()).transaction('clips', 'readwrite').objectStore('clips').clear()); }
  };

  B.full = full; B.totals = totals;
  if (typeof module !== 'undefined' && module.exports) module.exports = B;
  else root.GTBackup = B;
})(typeof self !== 'undefined' ? self : this);
