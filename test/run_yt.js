// Prüft Link-Erkennung und Takt-Uhr fürs Mitspielen mit YouTube: node test/run_yt.js
const Y = require('../src/yt.js');
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FEHLER', m); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

// Links
const ID = 'AbCdEfGhIjK';
for (const s of [ID, `https://youtu.be/${ID}`, `https://youtu.be/${ID}?si=xyz`, `https://www.youtube.com/watch?v=${ID}`, `https://m.youtube.com/watch?feature=share&v=${ID}&t=10`,
  `https://music.youtube.com/watch?v=${ID}&list=RD`, `https://www.youtube.com/shorts/${ID}`, `https://www.youtube-nocookie.com/embed/${ID}`, ` https://youtube.com/live/${ID} `]) ok(Y.id(s) === ID, 'Link ' + s);
for (const s of ['', 'hallo', 'https://vimeo.com/123456', 'https://youtube.com/watch?v=kurz']) ok(Y.id(s) === null, 'kein Link ' + s);

// Uhr ohne Tipps: Song-Tempo ab Videozeit 0
let c = Y.clock(null, 120);
ok(near(c.beat(1), 2) && near(c.time(4), 2), 'ohne Tipps');
// ein Tipp: Zählzeit 0 bei 3,0 s
c = Y.clock({ map: [[3, 0]] }, 120);
ok(near(c.beat(3), 0) && near(c.beat(4), 2) && near(c.beat(2), -2) && near(c.time(8), 7), 'ein Tipp');
// mehrere Tipps, dazwischen linear, danach mit dem letzten Stück
c = Y.clock({ map: [[2, 0], [4, 4], [8, 8]] }, 120);
ok(near(c.beat(3), 2) && near(c.beat(6), 6) && near(c.beat(9), 9), 'zwischen und nach den Tipps');
ok(near(c.time(6), 6) && near(c.time(2), 3) && near(c.time(10), 10), 'Umkehrung');
for (const b of [-3, 0, 1.5, 5, 7.9, 12]) ok(near(c.beat(c.time(b)), b, 1e-9), 'hin und zurück ' + b);
// Versatz verschiebt alles
c = Y.clock({ map: [[2, 0], [4, 4]], off: 0.5 }, 120);
ok(near(c.beat(2.5), 0) && near(c.time(4), 4.5), 'Versatz');
// unsinnige Punkte werden ignoriert
c = Y.clock({ map: [[2, 0], [NaN, 4], [6, 8]] }, 120);
ok(near(c.beat(4), 4), 'NaN ignoriert');
console.log(fails ? `${fails} Fehler` : 'YouTube: alles in Ordnung');
process.exit(fails ? 1 : 0);
