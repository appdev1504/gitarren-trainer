/* Gitarren-Trainer · Kurs und vorinstallierte Songs */
(function (root) {
  'use strict';

  // Saiten: 6 = tiefe E … 1 = hohe e
  const LEVELS = [
    {
      id: 'l1', title: 'Level 1 · Wieder reinkommen', sub: 'Stimmen, Em, G, D, C und dein erster Song',
      lessons: [
        {
          id: 'l1-saiten', title: 'Stimmen und die sechs Saiten', min: 4,
          steps: [
            { t: 'info', title: 'Erst stimmen', text: 'Nylonsaiten dehnen sich stark. Stimm deshalb vor jedem Üben kurz nach. Halt das iPhone oder iPad etwa 30–50 cm vor das Schallloch.' },
            { t: 'tune' },
            { t: 'info', title: 'Die Saiten von dick nach dünn', text: '**E – A – D – G – B – e**. Merksatz: **E**in **A**nfänger **D**er **G**itarre **B**raucht **E**ifer. In deutschen Büchern heißt die B-Saite oft H-Saite, auf Akkordblättern steht aber B.', visual: 'strings' },
            { t: 'notes', title: 'Zupf jede Saite', text: 'Zupf die Saite, die aufleuchtet. Die App hört zu und geht weiter, sobald sie den Ton erkennt.', seq: [[6, 0], [5, 0], [4, 0], [3, 0], [2, 0], [1, 0]] },
            { t: 'notes', title: 'Und rückwärts', text: 'Jetzt von der dünnen zur dicken Saite.', seq: [[1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0]] }
          ]
        },
        {
          id: 'l1-bass', title: 'Erste Töne greifen: die Basstöne', min: 4,
          steps: [
            { t: 'info', title: 'Hinter das Bundstäbchen', text: 'Drück mit der Fingerkuppe **direkt hinter** das Metallstäbchen, nicht darauf. So klingt der Ton sauber und du brauchst wenig Kraft. Der Daumen liegt locker hinten am Hals.' },
            { t: 'notes', title: 'G, C und D im Bass', text: 'Diese Basstöne brauchst du später für den Boom-Chick-Rhythmus: **G** (tiefe E-Saite, 3. Bund), **C** (A-Saite, 3. Bund), **D** (leere D-Saite).', seq: [[6, 3], [5, 3], [4, 0], [6, 3], [5, 3], [4, 0]] },
            { t: 'notes', title: 'Der Walk-up', text: 'Ein typischer Country-Lauf von G nach C: G – A – B – C. Erst langsam, dann flüssiger.', seq: [[6, 3], [5, 0], [5, 2], [5, 3], [6, 3], [5, 0], [5, 2], [5, 3]] }
          ]
        },
        {
          id: 'l1-em', title: 'Em – dein erster Akkord', min: 4,
          steps: [
            { t: 'info', title: 'E-Moll', chord: 'Em', text: 'Nur zwei Finger: Mittelfinger und Ringfinger je im 2. Bund auf A- und D-Saite. Dann alle sechs Saiten mit einem lockeren Abschlag von oben nach unten.' },
            { t: 'chord', chord: 'Em', reps: 3, text: 'Schlag Em an. Wenn es grün wird: Finger kurz lösen, neu greifen, nochmal.' }
          ]
        },
        {
          id: 'l1-takt', title: 'Im Takt: ein Schlag pro Zählzeit', min: 4,
          steps: [
            { t: 'info', title: 'Zählen und schlagen', text: 'Zähl mit dem Klick **1 – 2 – 3 – 4** und schlag auf jede Zahl einmal nach unten. Der Arm pendelt aus dem Handgelenk, nicht aus der Schulter. Erst kommt ein Takt nur Klick zum Einzählen.' },
            { t: 'rhythm', chords: ['Em', 'Em', 'Em', 'Em'], bpm: 66, pattern: 'q' },
            { t: 'rhythm', chords: ['Em', 'Em', 'Em', 'Em'], bpm: 80, pattern: 'q' }
          ]
        },
        {
          id: 'l1-g', title: 'G-Dur', min: 4,
          steps: [
            { t: 'info', title: 'Der wichtigste Country-Akkord', chord: 'G', text: 'Zeigefinger auf die A-Saite im 2. Bund, Mittelfinger auf die tiefe E-Saite im 3. Bund, Ringfinger auf die hohe e-Saite im 3. Bund. Alle sechs Saiten anschlagen.' },
            { t: 'chord', chord: 'G', reps: 3 },
            { t: 'change', chords: ['Em', 'G'], reps: 8, text: 'Wechsel zwischen Em und G. Tipp: Bei Em liegen Mittel- und Ringfinger schon fast da, wo G sie braucht. Erst langsam, Tempo kommt von allein.' }
          ]
        },
        {
          id: 'l1-d', title: 'D-Dur', min: 4,
          steps: [
            { t: 'info', title: 'Das Dreieck', chord: 'D', text: 'Zeigefinger G-Saite 2. Bund, Mittelfinger hohe e-Saite 2. Bund, Ringfinger B-Saite 3. Bund. Nur die vier hohen Saiten anschlagen, also ab der leeren D-Saite.' },
            { t: 'chord', chord: 'D', reps: 3 },
            { t: 'change', chords: ['G', 'D'], reps: 8 }
          ]
        },
        {
          id: 'l1-c', title: 'C-Dur', min: 5,
          steps: [
            { t: 'info', title: 'Die Treppe', chord: 'C', text: 'Ringfinger A-Saite 3. Bund, Mittelfinger D-Saite 2. Bund, Zeigefinger B-Saite 1. Bund. Ab der A-Saite anschlagen. Wenn die hohe e-Saite dumpf klingt, Finger steiler stellen.' },
            { t: 'chord', chord: 'C', reps: 3 },
            { t: 'change', chords: ['G', 'C'], reps: 8 }
          ]
        },
        {
          id: 'l1-gcd', title: 'G – C – D: das Country-Fundament', min: 6,
          steps: [
            { t: 'info', title: 'I – IV – V', text: 'G, C und D tragen hunderte Country-Songs, von Hank Williams bis Tyler Childers. Wer diese drei sauber wechselt, kann sofort mitspielen.' },
            { t: 'change', chords: ['C', 'D'], reps: 6 },
            { t: 'rhythm', chords: ['G', 'G', 'C', 'C', 'G', 'G', 'D', 'G'], bpm: 66, pattern: 'h', text: 'Zwei Schläge pro Takt, auf 1 und 3. So bleibt Zeit zum Umgreifen.' },
            { t: 'rhythm', chords: ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G'], bpm: 70, pattern: 'q' }
          ]
        },
        {
          id: 'l1-song1', title: 'Erster Song: Down in the Valley', min: 4,
          steps: [
            { t: 'info', title: 'Walzer im Dreiertakt', text: 'Ein Klassiker im 3/4-Takt: **1**-2-3, **1**-2-3. Erst spielst du im Warte-Modus, die App wartet bei jedem Wechsel auf dich. Danach mit Band im Takt.' },
            { t: 'song', song: 'down-in-the-valley', mode: 'wait' },
            { t: 'song', song: 'down-in-the-valley', mode: 'play' }
          ]
        },
        {
          id: 'l1-song2', title: 'Will the Circle Be Unbroken', min: 5,
          steps: [
            { t: 'info', title: 'Die Hymne des Country', text: 'G, C und D im Two-Beat. Dieser Song ist seit über 100 Jahren bei jeder Country-Session dabei.' },
            { t: 'song', song: 'will-the-circle', mode: 'wait' },
            { t: 'song', song: 'will-the-circle', mode: 'play' }
          ]
        }
      ]
    },
    {
      id: 'l2', title: 'Level 2 · Country-Rhythmus', sub: 'Boom-Chick, A, E, Am, Septakkorde',
      lessons: [
        {
          id: 'l2-boom', title: 'Boom-Chick: Bass und Schlag', min: 5,
          steps: [
            { t: 'info', title: 'Der Johnny-Cash-Groove', text: 'Auf **1** zupfst du nur den Basston (bei G die tiefe E-Saite), auf **2** schlägst du die hohen Saiten. Auf **3** kommt ein anderer Basston (bei G die D-Saite), auf **4** wieder ein Schlag. Boom – chick – boom – chick. Die App zählt vorerst jeden Anschlag; die Prüfung der einzelnen Basstöne folgt mit v0.3.', chord: 'G' },
            { t: 'rhythm', chords: ['G', 'G', 'G', 'G'], bpm: 70, pattern: 'bc' },
            { t: 'rhythm', chords: ['G', 'G', 'C', 'C', 'D', 'D', 'G', 'G'], bpm: 76, pattern: 'bc' }
          ]
        },
        {
          id: 'l2-a', title: 'A-Dur', min: 4,
          steps: [
            { t: 'info', title: 'Drei Finger nebeneinander', chord: 'A', text: 'Zeige-, Mittel- und Ringfinger im 2. Bund auf D-, G- und B-Saite. Ab der A-Saite anschlagen. Auf dem breiten Nylon-Griffbrett haben die Finger gut Platz nebeneinander.' },
            { t: 'chord', chord: 'A', reps: 3 },
            { t: 'change', chords: ['A', 'D'], reps: 8 }
          ]
        },
        {
          id: 'l2-e', title: 'E-Dur', min: 4,
          steps: [
            { t: 'info', title: 'Em plus ein Finger', chord: 'E', text: 'Wie Em, nur kommt der Zeigefinger dazu: G-Saite, 1. Bund. Alle sechs Saiten.' },
            { t: 'chord', chord: 'E', reps: 3 },
            { t: 'change', chords: ['A', 'E'], reps: 8, text: 'A – D – E ist die Tonart vieler George-Strait-Songs.' }
          ]
        },
        {
          id: 'l2-am', title: 'A-Moll', min: 4,
          steps: [
            { t: 'info', title: 'Die E-Form, eine Saite versetzt', chord: 'Am', text: 'Gleiche Griffform wie E-Dur, nur um eine Saite Richtung Boden versetzt: Zeigefinger B-Saite 1. Bund, Mittelfinger D-Saite 2. Bund, Ringfinger G-Saite 2. Bund. Ab der A-Saite anschlagen.' },
            { t: 'chord', chord: 'Am', reps: 3 },
            { t: 'change', chords: ['Am', 'C'], reps: 8 }
          ]
        },
        {
          id: 'l2-sept', title: 'Septakkorde: D7, A7, E7', min: 6,
          steps: [
            { t: 'info', title: 'Der Country-Sound', chord: 'D7', text: 'Septakkorde ziehen zum nächsten Akkord hin, typisch für Klassiker und Western Swing. D7: Zeigefinger B-Saite 1. Bund, Mittelfinger G-Saite 2. Bund, Ringfinger hohe e-Saite 2. Bund.' },
            { t: 'chord', chord: 'D7', reps: 2 },
            { t: 'info', title: 'A7 und E7', chord: 'A7', text: 'A7 ist A ohne Mittelfinger. Bei E7 lässt du den Ringfinger von E weg.' },
            { t: 'chord', chord: 'A7', reps: 2 },
            { t: 'chord', chord: 'E7', reps: 2 },
            { t: 'change', chords: ['G', 'D7'], reps: 6 }
          ]
        },
        {
          id: 'l2-b7', title: 'B7 und die Tonart E', min: 5,
          steps: [
            { t: 'info', title: 'Vier Finger', chord: 'B7', text: 'Mittelfinger A-Saite 2. Bund, Zeigefinger D-Saite 1. Bund, Ringfinger G-Saite 2. Bund, kleiner Finger hohe e-Saite 2. Bund. B-Saite bleibt leer. E – A – B7 ist die Lieblingstonart von Johnny Cash und Randy Travis.' },
            { t: 'chord', chord: 'B7', reps: 3 },
            { t: 'change', chords: ['E', 'B7'], reps: 6 },
            { t: 'rhythm', chords: ['E', 'E', 'A', 'A', 'B7', 'B7', 'E', 'E'], bpm: 76, pattern: 'bc' }
          ]
        },
        {
          id: 'l2-songs', title: 'Songs: Sunny Side und Cannonball', min: 6,
          steps: [
            { t: 'song', song: 'keep-on-the-sunny-side', mode: 'play' },
            { t: 'song', song: 'wabash-cannonball', mode: 'play' }
          ]
        }
      ]
    },
    { id: 'l3', title: 'Level 3 · Fingerpicking & Travis', sub: 'Daumen-Wechselbass, Pinch, Lady-May-Feeling', soon: 'kommt mit v0.3', lessons: [] },
    { id: 'l4', title: 'Level 4 · Licks & Intros', sub: 'G-Run, Hammer-ons, Slides, Fills à la Strait', soon: 'kommt mit v0.3', lessons: [] },
    { id: 'l5', title: 'Level 5 · Kapo & Barré', sub: 'Bm, F#m, Songs in jeder Tonart', soon: 'kommt mit v0.4', lessons: [] }
  ];

  // Gemeinfreie Traditionals. bars: ein Eintrag pro Takt, zwei Akkorde = halber Takt je Akkord
  const SONGS = [
    {
      id: 'down-in-the-valley', title: 'Down in the Valley', artist: 'Traditional', year: '19. Jh.', bpm: 100, beats: 3, groove: 'waltz', pattern: 'q', level: 1,
      sections: [{ name: 'Strophe', bars: ['G', 'G', 'G', 'D', 'D', 'D', 'D', 'G'] }], form: [0, 0, 0, 0]
    },
    {
      id: 'clementine', title: 'Oh My Darling, Clementine', artist: 'Traditional', year: '1884', bpm: 112, beats: 3, groove: 'waltz', pattern: 'q', level: 1,
      sections: [{ name: 'Refrain', bars: ['G', 'G', 'G', 'D', 'D', 'G', 'D', 'G'] }], form: [0, 0, 0, 0]
    },
    {
      id: 'red-river-valley', title: 'Red River Valley', artist: 'Traditional', year: '1870er', bpm: 96, beats: 4, groove: 'two', pattern: 'h', level: 1,
      sections: [{ name: 'Strophe', bars: ['G', 'G', 'G', 'D', 'D', 'D', 'D', 'G', 'G', 'G', 'C', 'C', 'G', 'D', 'G', 'G'] }], form: [0, 0]
    },
    {
      id: 'will-the-circle', title: 'Will the Circle Be Unbroken', artist: 'Habershon & Gabriel', year: '1907', bpm: 100, beats: 4, groove: 'two', pattern: 'h', level: 1,
      sections: [{ name: 'Refrain', bars: ['G', 'G', 'G', 'G', 'C', 'C', 'G', 'G', 'G', 'G', 'G', 'G', 'D', 'D', 'G', 'G'] }], form: [0, 0]
    },
    {
      id: 'amazing-grace', title: 'Amazing Grace', artist: 'Traditional', year: '1779/1835', bpm: 84, beats: 3, groove: 'waltz', pattern: 'q', level: 1,
      sections: [{ name: 'Strophe', bars: ['G', 'G', 'C', 'G', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'G', 'G', 'D', 'G', 'G'] }], form: [0, 0]
    },
    {
      id: 'shell-be-coming', title: "She'll Be Coming 'Round the Mountain", artist: 'Traditional', year: 'um 1900', bpm: 112, beats: 4, groove: 'two', pattern: 'h', level: 1,
      sections: [{ name: 'Strophe', bars: ['G', 'G', 'G', 'G', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'C', 'G', 'D', 'G', 'G'] }], form: [0, 0]
    },
    {
      id: 'keep-on-the-sunny-side', title: 'Keep on the Sunny Side', artist: 'Blenkhorn & Entwisle', year: '1899', bpm: 108, beats: 4, groove: 'two', pattern: 'bc', level: 2,
      sections: [{ name: 'Refrain', bars: ['G', 'G', 'C', 'G', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'G', 'G', 'D', 'G', 'G'] }], form: [0, 0]
    },
    {
      id: 'wabash-cannonball', title: 'Wabash Cannonball', artist: 'Traditional', year: '1904', bpm: 116, beats: 4, groove: 'train', pattern: 'bc', level: 2,
      sections: [{ name: 'Strophe', bars: ['G', 'G', 'C', 'C', 'D', 'D', 'G', 'G', 'G', 'G', 'C', 'C', 'D', 'D', 'G', 'G'] }], form: [0, 0]
    },
    {
      id: 'groove-a', title: 'Übung: Two-Step in A', artist: 'Übungsgroove', year: '', bpm: 92, beats: 4, groove: 'two', pattern: 'bc', level: 2,
      sections: [{ name: 'Runde', bars: ['A', 'A', 'D', 'D', 'E', 'E', 'A', 'A', 'A', 'A', 'D', 'D', 'A', 'E', 'A', 'A'] }], form: [0, 0]
    },
    {
      id: 'groove-e', title: 'Übung: Boom-Chick in E', artist: 'Übungsgroove', year: '', bpm: 96, beats: 4, groove: 'train', pattern: 'bc', level: 2,
      sections: [{ name: 'Runde', bars: ['E', 'E', 'E', 'E', 'A', 'A', 'E', 'E', 'B7', 'B7', 'E', 'E', 'B7', 'B7', 'E', 'E'] }], form: [0, 0]
    },
    {
      id: 'groove-am', title: 'Übung: Moll-Ballade', artist: 'Übungsgroove', year: '', bpm: 76, beats: 4, groove: 'ballad', pattern: 'q', level: 2,
      sections: [{ name: 'Runde', bars: ['Am', 'Am', 'C', 'C', 'G', 'G', 'D', 'D', 'Am', 'Am', 'C', 'G', 'D', 'D', 'Am', 'Am'] }], form: [0, 0]
    }
  ];

  // Anschlagsmuster: Schläge relativ zum Takt (in Zählzeiten). b = Basston erwartet, s = Schlag
  const PATTERNS = {
    w: { name: 'Ein Schlag pro Takt', hits: beats => [{ at: 0, k: 's' }] },
    h: { name: 'Halbe (1 und 3)', hits: beats => beats === 3 ? [{ at: 0, k: 's' }] : [{ at: 0, k: 's' }, { at: 2, k: 's' }] },
    q: { name: 'Viertel', hits: beats => Array.from({ length: beats }, (_, i) => ({ at: i, k: 's' })) },
    bc: { name: 'Boom-Chick', hits: beats => beats === 3 ? [{ at: 0, k: 'b' }, { at: 1, k: 's' }, { at: 2, k: 's' }] : [{ at: 0, k: 'b' }, { at: 1, k: 's' }, { at: 2, k: 'b' }, { at: 3, k: 's' }] }
  };

  const api = { LEVELS, SONGS, PATTERNS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GTData = api;
})(typeof self !== 'undefined' ? self : this);
