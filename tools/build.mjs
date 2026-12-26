// Baut dist/: index.html (alles inline), sw.js, manifest
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const src = f => fs.readFileSync(path.join(root, 'src', f), 'utf8');
const order = ['theory.js', 'dsp.js', 'recog.js', 'data.js', 'arrange.js', 'parser.js', 'synth.js', 'audio.js', 'ui.js', 'yt.js', 'qr.js', 'backup.js', 'listen.js', 'groove.js', 'app.js'];
const worklet = src('tap-worklet.js');
const js = order.map(f => `/* ---- ${f} ---- */\n` + (f === 'audio.js' ? src(f).replace("/*WORKLET*/''", () => JSON.stringify(worklet)) : src(f))).join('\n');
const css = src('style.css');
// Klammern im CSS prüfen: eine verirrte } macht die folgende Regel still ungültig
{
  let d = 0, line = 1;
  const t = css.replace(/\/\*[\s\S]*?\*\//g, m => m.replace(/[^\n]/g, ' '));
  for (const ch of t) {
    if (ch === '\n') line++;
    else if (ch === '{') d++;
    else if (ch === '}' && --d < 0) { console.error(`style.css: überzählige } in Zeile ${line}`); process.exit(1); }
  }
  if (d) { console.error(`style.css: ${d} offene {`); process.exit(1); }
}
let html = src('index.html').replace('/*CSS*/', () => css).replace('/*JS*/', () => js.replace(/<\/script/gi, '<\\/script'));
const hash = crypto.createHash('sha1').update(html).digest('hex').slice(0, 10);
const dist = root; // GitHub Pages liefert das Repo-Wurzelverzeichnis aus
fs.mkdirSync(dist, { recursive: true });
fs.writeFileSync(path.join(dist, 'index.html'), html);
fs.writeFileSync(path.join(dist, 'tap-worklet.js'), worklet);
fs.writeFileSync(path.join(dist, 'sw.js'), `const CACHE = 'gp-${hash}';
const SHELL = ['./', './index.html', './tap-worklet.js', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== 'gp-fonts' && k !== 'gt-fonts' && k !== 'gp-model-1').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.origin === location.origin) {
    if (e.request.mode === 'navigate') {
      e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put('./index.html', c)); return r; }).catch(() => caches.match('./index.html')));
      return;
    }
    // Das Akkord-Netz (3 MB) erst laden, wenn es gebraucht wird, dann behalten
    if (u.pathname.includes('/model/')) { e.respondWith(caches.open('gp-model-1').then(c => c.match(e.request).then(r => r || fetch(e.request).then(res => { if (res.ok) c.put(e.request, res.clone()); return res; })))); return; }
    e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
  } else if (/fonts\\.(googleapis|gstatic)\\.com$/.test(u.hostname)) {
    e.respondWith(caches.open('gp-fonts').then(c => c.match(e.request).then(r => r || fetch(e.request).then(res => { c.put(e.request, res.clone()); return res; }))));
  }
});
`);
fs.writeFileSync(path.join(dist, 'manifest.webmanifest'), JSON.stringify({
  name: 'GuitarPal', short_name: 'GuitarPal', lang: 'de', start_url: './', scope: './', display: 'standalone',
  background_color: '#23578c', theme_color: '#23578c', orientation: 'any',
  icons: [{ src: 'icon-192.png', sizes: '192x192', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png' }, { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }]
}, null, 1));
fs.writeFileSync(path.join(dist, '.nojekyll'), '');
console.log('index.html', (html.length / 1024).toFixed(0) + ' KB', 'cache', hash);
