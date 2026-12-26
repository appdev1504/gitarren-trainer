/* GuitarPal · UI-Helfer: Icons, Griffbilder, Griffbrett, Sterne */
(function (root) {
  'use strict';
  const T = root.GTTheory;
  const U = {};

  U.esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.$ = (s, el = document) => el.querySelector(s);
  U.$$ = (s, el = document) => [...el.querySelectorAll(s)];
  // **fett** in Texten
  U.rich = s => U.esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  // Akkordname für die Anzeige: Mini-Griffe heißen intern "G*", sichtbar „Mini-G“ (Text) bzw. G mit kleinem „mini“ (HTML)
  U.cn = s => { s = String(s === undefined || s === null ? '' : s); return /\*$/.test(s) ? 'Mini-' + s.slice(0, -1) : s; };
  U.cnH = s => { s = String(s === undefined || s === null ? '' : s); return /\*$/.test(s) ? `${U.esc(s.slice(0, -1))}<small class="mini">mini</small>` : U.esc(s); };
  U.cnList = (arr, sep = ', ') => arr.map(U.cn).join(sep);

  const P = {
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M15 18l-6-6 6-6"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" stroke="none"/>',
    restart: '<path d="M4 5v5h5"/><path d="M5.5 15a7 7 0 1 0 1.6-7.3L4 10"/>',
    loop: '<path d="M17 2.5l3 3-3 3"/><path d="M4 11.5v-2a4 4 0 0 1 4-4h12"/><path d="M7 21.5l-3-3 3-3"/><path d="M20 12.5v2a4 4 0 0 1-4 4H4"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
    flame: '<path d="M12 3c.6 3.2 4.8 5 4.8 10.2A4.8 4.8 0 0 1 12 18a4.8 4.8 0 0 1-4.8-4.8c0-2.6 1.6-4 2.4-5.6.4 1.6 1.1 2.4 2 2.6C11.8 8 11.4 5.6 12 3z"/><path d="M12 21c2.6 0 4.5-1.4 5-3.4"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1z"/>',
    home: '<path d="M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-4v-6h-6v6H5a1 1 0 0 1-1-1z"/>',
    path: '<path d="M5 19c3 0 3-4 7-4s4 4 7 4"/><circle cx="5" cy="6" r="2"/><circle cx="12" cy="10" r="2"/><circle cx="19" cy="6" r="2"/><path d="M6.6 7.2L10.4 9M13.6 9l3.8-1.8"/>',
    music: '<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
    tools: '<path d="M4 20h16"/><path d="M7 20V9M12 20V4M17 20v-7"/><circle cx="7" cy="8" r="2"/><circle cx="12" cy="4" r="0.5"/><circle cx="17" cy="12" r="2"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
    tuner: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l3.5-6"/><path d="M4 21h16"/>',
    metro: '<path d="M8.5 3h7L19 21H5z"/><path d="M12 15l5.5-8"/><path d="M7 17h10"/>',
    grid: '<rect x="5" y="3" width="14" height="18" rx="1"/><path d="M5 8h14M9.7 3v18M14.3 3v18M5 12.5h14M5 17h14"/>',
    swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    ear: '<path d="M6 10a6 6 0 1 1 12 0c0 3-2 4-3 5.5S14 20 11.5 20 8 18 8 18"/><path d="M10 10a2 2 0 1 1 4 0"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
    headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1.5"/><rect x="17" y="14" width="4" height="7" rx="1.5"/>',
    wave: '<path d="M3 12h2l2-6 3 12 3-15 3 15 2-6h3"/>',
    up: '<path d="M8 20V5M3 10l5-5 5 5M16 4v15M11 14l5 5 5-5"/>',
    qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 18h2v2h-2zM14 20h2M20 14v2"/>',
    share: '<path d="M12 15V3M8 7l4-4 4 4"/><path d="M7 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-1"/>'
  };
  U.icon = (n, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;

  U.stars = (n, max = 3) => `<span class="stars" aria-label="${n} von ${max} Sternen">${Array.from({ length: max }, (_, i) => U.icon('star', i < n ? 'on' : 'off')).join('')}</span>`;

  /* ---------- Griffbild (vertikal, tiefe E links) ---------- */
  U.chordSVG = function (sym, o = {}) {
    const sh = T.shapeFor(sym);
    const lefty = !!o.lefty;
    if (!sh) return `<div class="nodiag"><b>${U.esc(sym)}</b><span>kein Griffbild</span></div>`;
    const fr = sh.f.slice(), fg = (sh.g || []).slice();
    if (lefty) { fr.reverse(); fg.reverse(); }
    const played = fr.filter(f => f > 0);
    const maxF = played.length ? Math.max(...played) : 1, minF = played.length ? Math.min(...played) : 1;
    const base = maxF <= 4 ? 1 : minF;
    const rows = Math.max(4, maxF - base + 1);
    const W = 100, L = base > 1 ? 20 : 12, R = 8, top = 22, sx = (W - L - R) / 5, sy = 19, H = top + rows * sy + 8;
    const x = i => L + i * sx, y = f => top + (f - base + 0.5) * sy;
    let s = `<svg class="diag" viewBox="0 0 ${W} ${H}" role="img" aria-label="Griffbild ${U.esc(sym)}">`;
    for (let j = 0; j <= rows; j++) s += `<line x1="${L}" x2="${W - R}" y1="${top + j * sy}" y2="${top + j * sy}" class="fret${j === 0 && base === 1 ? ' nut' : ''}"/>`;
    for (let i = 0; i < 6; i++) s += `<line x1="${x(i)}" x2="${x(i)}" y1="${top}" y2="${top + rows * sy}" class="str"/>`;
    // Klang-Check: Saite, die stumpf klingt
    if (o.dead) for (const d of o.dead) { const i = lefty ? 5 - d : d; s += `<line x1="${x(i)}" x2="${x(i)}" y1="${top - 14}" y2="${top + rows * sy}" class="deadstr"/>`; }
    if (base > 1) s += `<text x="${L - 4}" y="${top + 0.5 * sy + 4}" class="fno" text-anchor="end">${base}</text>`;
    let bx = null;
    if (sh.b) {
      let [bf, a, b] = sh.b;
      if (lefty) { const a2 = 5 - b, b2 = 5 - a; a = a2; b = b2; }
      s += `<rect x="${x(a) - 6}" y="${y(bf) - 6.4}" width="${x(b) - x(a) + 12}" height="12.8" rx="6.4" class="barre"/>`;
      bx = { f: bf, lo: a, hi: b };
      s += `<text x="${x(lefty ? b : a)}" y="${y(bf) + 3.6}" class="fing" text-anchor="middle">1</text>`;
    }
    fr.forEach((f, i) => {
      if (f < 0) s += `<text x="${x(i)}" y="${top - 7}" class="xo" text-anchor="middle">×</text>`;
      else if (f === 0) s += `<circle cx="${x(i)}" cy="${top - 10.5}" r="3.6" class="open"/>`;
      else if (!(bx && f === bx.f && fg[i] === 1 && i >= bx.lo && i <= bx.hi)) {
        const si = lefty ? 5 - i : i;
        if (o.keep && o.keep.has(si)) s += `<circle cx="${x(i)}" cy="${y(f)}" r="9.2" class="mk-keep"/>`;
        else if (o.glide && o.glide.has(si)) s += `<circle cx="${x(i)}" cy="${y(f)}" r="9.2" class="mk-glide"/>`;
        s += `<circle cx="${x(i)}" cy="${y(f)}" r="6.4" class="dot"/>`;
        if (fg[i]) s += `<text x="${x(i)}" y="${y(f) + 3.6}" class="fing" text-anchor="middle">${fg[i] === 5 ? 'D' : fg[i]}</text>`;
      }
    });
    s += '</svg>';
    return s;
  };

  /* ---------- Griffbrett-Griff (wie bei Yousician): Saiten waagerecht, hohe e oben, Sattel links ---------- */
  // Fingerfarben: 1 Zeige, 2 Mittel, 3 Ring, 4 kleiner, 5 Daumen
  U.FINGER = { 1: '#2f7de1', 2: '#e39b0b', 3: '#e5484d', 4: '#23a26a', 5: '#8e6bd6' };
  // Akkordfarbe nach Grundton (gleicher Akkord = gleiche Farbe, hilft beim schnellen Erkennen)
  const ROOTCOL = ['#e5484d', '#e8590c', '#f08c00', '#d4a106', '#e0b300', '#2fa86a', '#12a594', '#1c9bd6', '#3e63dd', '#5b5bd6', '#8e4ec6', '#c2298a'];
  U.chordColor = function (sym) {
    const ch = T.parseChord(sym);
    return ch ? ROOTCOL[ch.root] : '#8a8f98';
  };
  U.fretSVG = function (sym, o = {}) {
    const sh = T.shapeFor(sym);
    if (!sh) return `<div class="nodiag"><b>${U.esc(sym)}</b><span>kein Griffbild</span></div>`;
    const fr = sh.f, fg = sh.g || [];
    const played = fr.filter(f => f > 0);
    const maxF = played.length ? Math.max(...played) : 0, minF = played.length ? Math.min(...played) : 1;
    const base = maxF <= 5 ? 1 : minF;
    const C = !!o.compact;
    const nF = C ? Math.max(3, maxF - base + 1) : Math.max(4, Math.min(5, maxF - base + 2));
    // kompakt („Danach“): schmaler, ohne Saitennamen, damit die Punkte groß bleiben
    // o.w / o.sy: schmaleres Griffbrett für kleine Kacheln (Punkte bleiben lesbar)
    const W = o.w || (C ? 160 : 300), labW = C ? 0 : 16, markW = C ? 15 : 22, nutX = labW + markW, right = C ? 3 : 6;
    const sy = o.sy || (C ? 18 : 17), top = C ? 10 : 13, H = top + 5 * sy + (C ? (base > 1 ? 20 : 9) : 24);
    const fw = (W - nutX - right) / nF;
    const L = !!o.lefty, X = x => L ? W - x : x, anchor = a => L ? (a === 'start' ? 'end' : a === 'end' ? 'start' : a) : a;
    const yI = i => top + (5 - i) * sy; // Saiten-Index 0 = tiefe E (unten) … 5 = hohe e (oben)
    let s = `<svg class="fd${o.compact ? ' compact' : ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Griff ${U.esc(sym)} auf dem Griffbrett">`;
    const x1 = X(nutX), x2 = X(W - right);
    s += `<rect x="${Math.min(x1, x2)}" y="${top - 8}" width="${Math.abs(x2 - x1)}" height="${5 * sy + 16}" rx="5" class="fd-wood"/>`;
    for (let k = 0; k < nF; k++) {
      const n = base + k, cx = X(nutX + (k + 0.5) * fw);
      // Bundmarkierung nur, wenn dort kein Finger auf D- oder G-Saite liegt
      if ([3, 5, 7, 9, 15, 17].includes(n) && fr[2] !== n && fr[3] !== n) s += `<circle cx="${cx}" cy="${top + 2.5 * sy}" r="3.6" class="fd-inlay"/>`;
      if (n === 12) s += `<circle cx="${cx}" cy="${top + 1.5 * sy}" r="4" class="fd-inlay"/><circle cx="${cx}" cy="${top + 3.5 * sy}" r="4" class="fd-inlay"/>`;
    }
    for (let k = 0; k <= nF; k++) {
      const x = X(nutX + k * fw);
      s += `<line x1="${x}" x2="${x}" y1="${top - 8}" y2="${top + 5 * sy + 8}" class="${k === 0 && base === 1 ? 'fd-nut' : 'fd-fret'}"/>`;
    }
    for (let i = 0; i < 6; i++) {
      const y = yI(i);
      if (o.dead && o.dead.includes(i)) s += `<line x1="${x1}" x2="${x2}" y1="${y}" y2="${y}" class="fd-dead"/>`;
      s += `<line x1="${x1}" x2="${x2}" y1="${y}" y2="${y}" class="fd-str" stroke-width="${(0.9 + (5 - i) * 0.32).toFixed(2)}"/>`;
      if (!C) s += `<text x="${X(labW / 2 + 1)}" y="${y + 3.6}" class="fd-lab" text-anchor="middle">${'EADGBe'[i]}</text>`;
      const mx = X(labW + markW / 2 + 1);
      if (fr[i] < 0) s += `<text x="${mx}" y="${y + 4.2}" class="fd-x" text-anchor="middle">×</text>`;
      else if (fr[i] === 0) s += `<circle cx="${mx}" cy="${y}" r="5.4" class="fd-open"/>`;
    }
    const r = Math.min(sy * 0.47, fw * 0.3);
    let bx = null;
    if (sh.b) {
      const [bf, a, b] = sh.b, cx = X(nutX + (bf - base + 0.5) * fw);
      bx = { f: bf, lo: a, hi: b };
      s += `<rect x="${cx - r}" y="${yI(b) - r}" width="${2 * r}" height="${yI(a) - yI(b) + 2 * r}" rx="${r}" fill="${U.FINGER[1]}" class="fd-dot"/>`;
      s += `<text x="${cx}" y="${yI(b) + (C ? 5 : 4.4)}" class="fd-num" text-anchor="middle">1</text>`;
    }
    fr.forEach((f, i) => {
      if (!(f > 0)) return;
      if (bx && f === bx.f && fg[i] === 1 && i >= bx.lo && i <= bx.hi) return;
      const cx = X(nutX + (f - base + 0.5) * fw), cy = yI(i), fing = fg[i] || 0;
      // Wechsel: Ring um Finger, die liegen bleiben (durchgezogen) oder nur gleiten (gestrichelt)
      if (o.keep && o.keep.has(i)) s += `<circle cx="${cx}" cy="${cy}" r="${(r + 3.6).toFixed(1)}" class="mk-keep"/>`;
      else if (o.glide && o.glide.has(i)) s += `<circle cx="${cx}" cy="${cy}" r="${(r + 3.6).toFixed(1)}" class="mk-glide"/>`;
      s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${U.FINGER[fing] || '#6b7280'}" class="fd-dot"/>`;
      s += `<text x="${cx}" y="${cy + (C ? 5 : 4.4)}" class="fd-num" text-anchor="middle">${fing === 5 ? 'D' : (fing || '')}</text>`;
    });
    if (!o.compact) {
      for (let k = 0; k < nF; k++) s += `<text x="${X(nutX + (k + 0.5) * fw)}" y="${H - 5}" class="fd-fno" text-anchor="middle">${base + k}</text>`;
    } else if (base > 1) {
      s += `<text x="${X(nutX + 0.5 * fw)}" y="${H - 2}" class="fd-fno" text-anchor="middle">${base}. Bund</text>`;
    }
    s += '</svg>';
    return s;
  };
  U.legend = () => U.style === 'box' ? '' : `<p class="legend" aria-label="Fingerfarben">${[[1, 'Zeige'], [2, 'Mittel'], [3, 'Ring'], [4, 'kleiner Finger']].map(([k, n]) => `<span><i style="background:${U.FINGER[k]}"></i>${k} ${n}</span>`).join('')}</p>`;
  // Einheitlicher Aufruf: Stil "neck" (Griffbrett, Standard) oder "box" (klassisches Griffbild)
  U.style = 'neck';
  U.diagram = (sym, o = {}) => (U.style === 'box' ? U.chordSVG(sym, o) : U.fretSVG(sym, o));

  // Fingerbeschreibung aus dem Griff
  const FN = ['', 'Zeigefinger', 'Mittelfinger', 'Ringfinger', 'kleiner Finger', 'Daumen'];
  const SN = ['tiefe E-Saite', 'A-Saite', 'D-Saite', 'G-Saite', 'B-Saite', 'hohe e-Saite'];
  U.FN = FN;
  U.SN = SN;
  U.fingerText = function (sym) {
    const sh = T.shapeFor(sym);
    if (!sh) return '';
    const parts = [];
    if (sh.b) parts.push(`${FN[1]} als Barré im ${sh.b[0]}. Bund`);
    sh.f.forEach((f, i) => {
      if (f > 0 && sh.g && sh.g[i] && !(sh.b && sh.g[i] === 1 && f === sh.b[0])) parts.push(`${FN[sh.g[i]]}: ${SN[i]}, ${f}. Bund`);
    });
    const first = sh.f.findIndex(f => f >= 0);
    parts.push(first <= 0 ? 'alle sechs Saiten anschlagen' : `ab der ${SN[first]} anschlagen`);
    return parts.join(' · ');
  };

  /* ---------- Griffbrett für Einzeltöne (wie Tabulatur: hohe e oben) ---------- */
  /* Schlag der rechten Hand im Laufband: Balken über mehrere Saiten oder Punkt auf einer. o: { x, y0, y1, one, k, dir, app
     (spielt GuitarPal: nur Umriss), res, near (0–1, kurz vor der Jetzt-Linie), past, sy (Saitenabstand), font, ok, label } */
  U.BOOM = '#e0523f'; U.CHICK = '#4a90d9';
  U.strokeMark = function (g, o) {
    const hit = o.res === 'perfect' || o.res === 'good', c = o.k === 'b' ? U.BOOM : U.CHICK, w = (o.dir === 'up' ? 18 : o.one ? o.sy * 0.94 : 28) * (1 + o.near * 0.18), pad = (o.one ? o.sy * 0.47 : o.sy * 0.42) * (1 + o.near * 0.1);
    const x = o.x - w / 2, y = o.y0 - pad, h = o.y1 - o.y0 + 2 * pad, r = Math.min(o.one ? o.sy : 12, w / 2, h / 2);
    g.globalAlpha = o.app ? (o.past ? 0.25 : 0.8) : o.past && !hit ? 0.42 : 1;
    g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
    if (o.app) { g.fillStyle = 'rgba(20,12,8,.55)'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = o.near > 0.2 ? '#ffe2a0' : c; g.stroke(); }
    else { g.fillStyle = hit ? o.ok : o.res === 'miss' ? '#8d8377' : c; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.85)'; g.stroke(); }
    g.fillStyle = o.app ? '#f4ead6' : '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const my = (o.y0 + o.y1) / 2 + 1;
    if (o.label) { g.font = `800 ${Math.round(o.sy * 0.5)}px ${o.font}`; g.fillText(o.label, o.x, my); }
    else if (hit) { g.font = `800 16px ${o.font}`; g.fillText('✓', o.x, my); }
    g.globalAlpha = 1; g.textAlign = 'left';
  };

  /* Schlaghand, wie du sie siehst, wenn du auf deine Gitarre schaust: tiefe E-Saite unten (dir am nächsten), wie im Laufband.
     Der Daumen führt, die Hand geht mit. Bewegung über --ty am <svg>, Klasse hit = schneller Schlag, Saiten mit Klasse on schwingen. */
  U.hand = function (r = 0, o = {}) {
    const W = 340, H = 162, lx = o.lefty ? W - 18 : 18, y = i => 34 + (5 - i) * 21, w = [4.4, 3.8, 3.1, 2.5, 2.1, 1.7];
    let s = `<svg class="ghand${o.lefty ? ' lefty' : ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Der Daumen schlägt von den dicken zu den dünnen Saiten">`;
    s += `<rect class="gtop" x="0" y="0" width="${W}" height="${H}" rx="16"/><g class="gmir"><circle class="gros" cx="112" cy="86" r="69"/><circle class="ghole" cx="112" cy="86" r="62"/></g>`;
    s += `<rect class="gzb" x="34" y="${y(2) - 9}" width="${W - 34}" height="${y(0) - y(2) + 18}" rx="7"/><rect class="gzs" x="34" y="${y(5) - 9}" width="${W - 34}" height="${y(3) - y(5) + 18}" rx="7"/>`;
    for (let i = 0; i < 6; i++) s += `<line class="ghs${i < 3 ? ' wound' : ''}" data-s="${i}" x1="0" x2="${W}" y1="${y(i)}" y2="${y(i)}" stroke-width="${w[i]}"/>`;
    s += `<g class="glab">${'EADGBe'.split('').map((n, i) => `<g class="gl"><circle cx="${lx}" cy="${y(i)}" r="9.5"/><text x="${lx}" y="${y(i) + 4}" text-anchor="middle">${n}</text></g>`).join('')}</g>`;
    // Rechte Hand von rechts, Handrücken oben: Daumen unten auf der tiefen E-Saite, die Finger locker eingerollt darüber
    const fing = (x, yy, rot, len) => `<path class="gskin" transform="rotate(${rot} ${x} ${yy})" d="M${x + 9} ${yy - 9.5}H${x + len}V${yy + 9.5}H${x + 9}a9.5 9.5 0 0 1 0-19z"/>`;
    s += `<g class="gmir"><g class="ghd"><g transform="translate(0 ${y(0) + 15}) scale(1 -1)">${fing(232, 60, 14, 150)}${fing(228, 42, 8, 150)}
      <path class="gskin" d="M${W + 8} -6C322 -2 306 6 301 26c-5 19-2 38 9 52 8 10 20 17 38 20z"/>
      <path class="gskin" d="M178 4.500C205 1 238-3 270-1c30 2 56 10 84 24v34c-28-15-54-24-84-27-30-2.500-60-2-91-5-12-2-13-18.500-1-20.500z"/><path class="gtip" d="M178 4.500c9-1.200 18-2.300 28-3.300l1 25.300c-9-.2-18-.6-28-1.500-12-2-13-18.500-1-20.500z"/><rect class="gnail" x="174" y="7.500" width="17" height="11" rx="5.500"/></g></g></g>`;
    return s + '</svg>';
  };

  U.neckSVG = function (string, fret, o = {}) {
    const frets = Math.max(5, fret + 1), W = 320, top = 14, sy = 16, L = 40, fw = (W - L - 10) / frets, H = top + 5 * sy + 22;
    let s = `<svg class="neck" viewBox="0 0 ${W} ${H}" role="img" aria-label="${SN[6 - string]}, ${fret === 0 ? 'leer' : fret + '. Bund'}">`;
    s += `<rect x="${L}" y="${top - 6}" width="${W - L - 10}" height="${5 * sy + 12}" rx="3" class="wood"/>`;
    for (let j = 0; j <= frets; j++) s += `<line x1="${L + j * fw}" x2="${L + j * fw}" y1="${top - 6}" y2="${top + 5 * sy + 6}" class="${j === 0 ? 'nut' : 'fret'}"/>`;
    for (const m of [3, 5]) if (m <= frets) s += `<circle cx="${L + (m - 0.5) * fw}" cy="${top + 2.5 * sy}" r="3.5" class="inlay"/>`;
    for (let i = 0; i < 6; i++) {
      const sNo = i + 1, yy = top + i * sy, on = sNo === string;
      s += `<line x1="${L}" x2="${W - 10}" y1="${yy}" y2="${yy}" class="gs${on ? ' on' : ''}" stroke-width="${0.8 + i * 0.35}"/>`;
      s += `<text x="10" y="${yy + 4}" class="sl${on ? ' on' : ''}" text-anchor="middle">${'eBGDAE'[i]}</text>`;
    }
    const yy = top + (string - 1) * sy;
    if (fret === 0) s += `<circle cx="${L - 0}" cy="${yy}" r="7" class="target open"/><text x="${L}" y="${yy + 3.5}" class="tn" text-anchor="middle">0</text>`;
    else s += `<circle cx="${L + (fret - 0.5) * fw}" cy="${yy}" r="8" class="target"/><text x="${L + (fret - 0.5) * fw}" y="${yy + 4}" class="tn" text-anchor="middle">${fret}</text>`;
    for (let j = 1; j <= frets; j++) s += `<text x="${L + (j - 0.5) * fw}" y="${H - 4}" class="fnum" text-anchor="middle">${j}</text>`;
    s += '</svg>';
    return s;
  };
  U.noteLabel = (string, fret) => `${SN[6 - string].replace(/^./, c => c.toUpperCase())}, ${fret === 0 ? 'leer' : fret + '. Bund'}`;

  U.toast = function (msg, kind = '') {
    let el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.className = 'show ' + kind;
    el.textContent = msg;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.className = ''; }, 2400);
  };

  root.GTUI = U;
})(typeof self !== 'undefined' ? self : this);
