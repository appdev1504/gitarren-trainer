/* GuitarPal · Kurs und vorinstallierte Songs */
(function (root) {
  'use strict';

  // Saiten: 6 = tiefe E … 1 = hohe e
  const LEVELS = [
    {
      id: 'l0', title: 'Level 0 · Erste Schritte', sub: 'Halten, anschlagen, greifen. Mit Mini-Griffen aus ein oder zwei Fingern spielst du nach ein paar Tagen erste Songs',
      lessons: [
        {
          id: 'l0-halten', title: 'Gitarre halten und stimmen', min: 4,
          steps: [
            { t: 'info', title: 'So sitzt du richtig', text: 'Setz dich aufrecht auf einen Stuhl ohne Armlehnen. Die Gitarre liegt mit ihrer Taille auf deinem **rechten Oberschenkel**, der Hals zeigt leicht nach oben. Der rechte Unterarm liegt locker auf der Zarge, die Hand hängt über dem Schallloch. Die linke Hand greift, die rechte schlägt an. Spielst du links, ist alles gespiegelt (Einstellung unter „Ich“).' },
            { t: 'info', title: 'Anschlagen mit dem Daumen', text: 'Auf Nylonsaiten klingt der **Daumen** warm und weich, ein Plektrum brauchst du nicht. Streich mit der Daumenkuppe locker von der dicken zur dünnen Saite. Die Bewegung kommt aus dem Handgelenk, als würdest du Wasser von der Hand schütteln.' },
            { t: 'tune' },
            { t: 'info', title: 'Die Saiten von dick nach dünn', text: '**E – A – D – G – B – e**. Merksatz: **E**in **A**nfänger **D**er **G**itarre **B**raucht **E**ifer. In deutschen Büchern heißt die B-Saite oft H-Saite, auf Akkordblättern steht B. In der App liegt die dünne e-Saite oben, wie in Tabulaturen. Beim Spielen ist es umgekehrt: Die dicke E-Saite ist deinem Gesicht am nächsten.', visual: 'strings' },
            { t: 'notes', title: 'Zupf jede Saite', text: 'Zupf die Saite, die aufleuchtet. Die App hört zu und geht weiter, sobald sie den Ton erkennt.', seq: [[6, 0], [5, 0], [4, 0], [3, 0], [2, 0], [1, 0]] }
          ]
        },
        {
          id: 'l0-takt', title: 'Im Takt anschlagen', min: 4,
          steps: [
            { t: 'info', title: 'Noch ohne Greifen', text: 'Die linke Hand hat Pause. Du schlägst nur die leeren Saiten an, alle sechs, mit dem Daumen von oben nach unten. Zähl mit dem Klick **1 – 2 – 3 – 4**. Vorher kommt ein Takt zum Einzählen.' },
            { t: 'rhythm', chords: ['Leersaiten', 'Leersaiten', 'Leersaiten', 'Leersaiten'], bpm: 60, pattern: 'w', title: 'Ein Schlag pro Takt', text: 'Nur auf die **1** anschlagen und dann klingen lassen.' },
            { t: 'rhythm', chords: ['Leersaiten', 'Leersaiten', 'Leersaiten', 'Leersaiten'], bpm: 60, pattern: 'h', title: 'Zwei Schläge pro Takt', text: 'Auf **1** und **3**.' },
            { t: 'rhythm', chords: ['Leersaiten', 'Leersaiten', 'Leersaiten', 'Leersaiten'], bpm: 66, pattern: 'q', title: 'Auf jede Zählzeit', text: 'Auf **1, 2, 3 und 4**. Bleib locker, der Arm pendelt einfach weiter.' }
          ]
        },
        {
          id: 'l0-finger', title: 'Finger auf die Saite', min: 4,
          steps: [
            { t: 'info', title: 'Deine Finger haben Nummern', text: '**1** Zeigefinger, **2** Mittelfinger, **3** Ringfinger, **4** kleiner Finger. Diese Zahlen und Farben stehen in jedem Griffbild auf den Punkten. Der Daumen liegt locker hinten am Hals, ungefähr hinter dem Mittelfinger.', visual: 'fingers' },
            { t: 'info', title: 'Direkt hinter das Bundstäbchen', text: 'Drück mit der **Fingerkuppe** direkt hinter das Metallstäbchen, nicht darauf und nicht mitten ins Feld. So klingt der Ton sauber und du brauchst wenig Kraft. Halte die Finger gewölbt wie kleine Bögen, dann berühren sie die Nachbarsaiten nicht.' },
            { t: 'notes', title: 'Ringfinger: hohe e-Saite, 3. Bund', text: 'Erst die leere hohe e-Saite, dann mit dem **Ringfinger** im 3. Bund. Diesen Ton brauchst du gleich für das Mini-G.', seq: [[1, 0], [1, 3], [1, 0], [1, 3]] },
            { t: 'notes', title: 'Zeigefinger: B-Saite, 1. Bund', text: 'Jetzt die B-Saite: erst leer, dann mit dem **Zeigefinger** im 1. Bund. Das ist der Ton für das Mini-C.', seq: [[2, 0], [2, 1], [2, 0], [2, 1]] },
            { t: 'notes', title: 'Drei Finger nacheinander', text: 'Auf der hohen e-Saite: Zeigefinger im 1. Bund, Mittelfinger im 2., Ringfinger im 3. Jeder Finger hat seinen Bund. Langsam, es geht nur ums saubere Klingen.', seq: [[1, 1], [1, 2], [1, 3], [1, 2], [1, 1]] },
            { t: 'info', title: 'Wenn die Fingerkuppen ziepen', text: 'In den ersten zwei Wochen tun die Fingerkuppen oft etwas weh. Das ist normal und vergeht, weil sich Hornhaut bildet. Nylonsaiten sind dabei viel sanfter als Stahlsaiten. Lieber jeden Tag 10 Minuten als einmal pro Woche eine Stunde.' }
          ]
        },
        {
          id: 'l0-em', title: 'Dein erster Griff: Em', min: 4,
          steps: [
            { t: 'info', title: 'E-Moll mit zwei Fingern', chord: 'Em', text: '**Mittelfinger** auf die A-Saite, **Ringfinger** auf die D-Saite, beide im 2. Bund. Dann alle sechs Saiten mit dem Daumen anschlagen. Em ist der leichteste volle Griff.' },
            { t: 'chord', chord: 'Em', reps: 3, text: 'Schlag Em an. Wenn es grün wird: Finger kurz lösen, neu greifen, nochmal.' },
            { t: 'check', chord: 'Em', text: 'Jetzt prüft die App jede Saite einzeln. So findest du sofort, welche noch nicht sauber klingt.' },
            { t: 'rhythm', chords: ['Em', 'Em', 'Em', 'Em'], bpm: 60, pattern: 'h', title: 'Em im Takt', text: 'Zwei Schläge pro Takt, auf **1** und **3**.' }
          ]
        },
        {
          id: 'l0-g', title: 'Mini-G: ein Finger', min: 4,
          steps: [
            { t: 'info', title: 'G mit einem Finger', chord: 'G*', text: 'Nur der **Ringfinger** greift: hohe e-Saite, 3. Bund. Schlag nur die **vier dünnen Saiten** an, also ab der D-Saite. Das ist der obere Teil vom vollen G, die anderen Finger kommen in Level 1 dazu.' },
            { t: 'chord', chord: 'G*', reps: 3, text: 'Tipp: Setz den Daumen auf die D-Saite und streich von dort nach unten. So bleiben die zwei dicken Saiten still.' },
            { t: 'change', chords: ['Em', 'G*'], reps: 6, text: 'Wechsel zwischen Em und Mini-G. Lass dir Zeit, die App wartet auf dich.' },
            { t: 'rhythm', chords: ['Em', 'Em', 'G*', 'G*', 'Em', 'Em', 'G*', 'G*'], bpm: 60, pattern: 'w', title: 'Em und Mini-G im Takt', text: 'Ein Schlag pro Takt. Die anderen drei Zählzeiten hast du Zeit zum Umgreifen.' }
          ]
        },
        {
          id: 'l0-d', title: 'Mini-D: zwei Finger', min: 4,
          steps: [
            { t: 'info', title: 'D mit zwei Fingern', chord: 'D*', text: '**Zeigefinger** auf die G-Saite im 2. Bund, **Ringfinger** auf die B-Saite im 3. Bund. Die hohe e-Saite bleibt frei. Wieder nur die **vier dünnen Saiten** anschlagen.' },
            { t: 'chord', chord: 'D*', reps: 3 },
            { t: 'check', chord: 'D*', text: 'Saite für Saite. Klingt die leere hohe e-Saite dumpf, berührt sie dein Ringfinger. Stell ihn steiler.' },
            { t: 'change', chords: ['G*', 'D*'], reps: 6, text: 'Der Ringfinger bleibt im 3. Bund und wechselt nur von der hohen e-Saite auf die B-Saite daneben. Der Zeigefinger kommt dazu.' }
          ]
        },
        {
          id: 'l0-song1', title: 'Dein erster Song', min: 5,
          steps: [
            { t: 'info', title: 'Down in the Valley', text: 'Ein Walzer im Dreiertakt mit nur zwei Griffen: Mini-G und Mini-D. Erst spielst du im **Warte-Modus**: Die App wartet bei jedem Wechsel auf dich. Danach mit Band, langsam und mit einem Schlag pro Takt.' },
            { t: 'song', song: 'down-in-the-valley~einstieg', mode: 'listen', title: 'Erst anhören', text: 'So klingt der Song. Schau mit, wann Mini-G und Mini-D kommen.' },
            { t: 'song', song: 'down-in-the-valley~einstieg', mode: 'wait' },
            { t: 'song', song: 'down-in-the-valley~einstieg', mode: 'play', tempo: 0.8 }
          ]
        },
        {
          id: 'l0-c', title: 'Mini-C: ein Finger', min: 4,
          steps: [
            { t: 'info', title: 'C mit einem Finger', chord: 'C*', text: 'Nur der **Zeigefinger** greift: B-Saite, 1. Bund. Wieder die **vier dünnen Saiten** anschlagen. Klingt etwas offener als das volle C und passt überall, wo C steht.' },
            { t: 'chord', chord: 'C*', reps: 3 },
            { t: 'change', chords: ['G*', 'C*'], reps: 6, text: 'Vom Mini-G zum Mini-C: Ringfinger weg, Zeigefinger auf die B-Saite in den 1. Bund.' },
            { t: 'change', chords: ['C*', 'D*'], reps: 6, text: 'Vom Mini-C zum Mini-D: Der Zeigefinger wandert von der B-Saite auf die G-Saite in den 2. Bund, der Ringfinger kommt auf die B-Saite in den 3. Bund.' }
          ]
        },
        {
          id: 'l0-gcd', title: 'Drei Griffe, hundert Songs', min: 5,
          steps: [
            { t: 'info', title: 'G, C und D', text: 'Mit G, C und D spielst du hunderte Country-Songs. Als Mini-Griffe gehen sie schon jetzt, die vollen Griffe lernst du in Level 1. Bei den Songs heißt die passende Stufe **Einstieg**.' },
            { t: 'rhythm', chords: ['G*', 'G*', 'C*', 'C*', 'G*', 'G*', 'D*', 'D*'], bpm: 60, pattern: 'w', title: 'G, C und D im Takt', text: 'Ein Schlag pro Takt. Zum Umgreifen hast du drei Zählzeiten.' },
            { t: 'song', song: 'will-the-circle~einstieg', mode: 'listen', title: 'Erst anhören', text: 'Hör dir den Song einmal an und schau mit, wann G, C und D kommen.' },
            { t: 'song', song: 'will-the-circle~einstieg', mode: 'wait' },
            { t: 'song', song: 'will-the-circle~einstieg', mode: 'play', tempo: 0.8 }
          ]
        }
      ],
      // Song-Stationen gehören fest zum Pfad: geschafft, wenn der Song langsam im Takt sitzt (Song-Weg bis „Langsam im Takt“)
      milestones: [
        { after: 'l0-song1', song: 'lady-may', lv: 'einstieg', why: 'Dein erster Country-Song: Tyler Childers mit Mini-G und Mini-D' },
        { after: 'l0-c', song: 'broken-window-serenade', lv: 'einstieg', why: 'Nur zwei Griffe: Mini-C und Em' },
        { after: 'l0-c', song: 'troubadour', lv: 'einstieg', why: 'George Strait mit Mini-G, Em und Mini-C, ganz ruhig' },
        { after: 'l0-gcd', song: 'whiskey-bent-and-hell-bound', lv: 'einstieg', why: 'Hank Williams Jr. mit drei Mini-Griffen' },
        { after: 'l0-gcd', song: 'something-in-the-orange', lv: 'einstieg', why: 'Zach Bryan: Em, Mini-C, Mini-G, Mini-D' }
      ]
    },
    {
      id: 'l1', title: 'Level 1 · Volle Griffe', sub: 'Aus Mini-G, Mini-C und Mini-D werden volle Griffe. Dazu zwei und vier Schläge pro Takt',
      lessons: [
        {
          id: 'l1-g', title: 'Volles G: Finger für Finger', min: 5,
          steps: [
            { t: 'info', title: 'Vom Mini-G zum vollen G', chord: 'G', text: 'Der **Ringfinger** bleibt, wo er beim Mini-G ist: hohe e-Saite, 3. Bund. Dazu kommt der **Mittelfinger** auf die tiefe E-Saite im 3. Bund und der **Zeigefinger** auf die A-Saite im 2. Bund. Jetzt alle sechs Saiten anschlagen.' },
            { t: 'chord', chord: 'G', reps: 3 },
            { t: 'check', chord: 'G', text: 'Saite für Saite. Klingt die A-Saite dumpf, berührt sie der Mittelfinger. Stell ihn steiler.' },
            { t: 'change', chords: ['Em', 'G'], reps: 6, text: 'Tipp: Erst den Ringfinger auf die hohe e-Saite setzen, dann die beiden anderen. Mit der Zeit setzt du alle drei gleichzeitig.' },
            { t: 'rhythm', chords: ['G', 'G', 'Em', 'Em', 'G', 'G', 'Em', 'Em'], bpm: 60, pattern: 'w', title: 'G und Em im Takt' }
          ]
        },
        {
          id: 'l1-d', title: 'Volles D: Finger für Finger', min: 5,
          steps: [
            { t: 'info', title: 'Vom Mini-D zum vollen D', chord: 'D', text: '**Zeigefinger** (G-Saite, 2. Bund) und **Ringfinger** (B-Saite, 3. Bund) bleiben wie beim Mini-D. Dazu kommt der **Mittelfinger** auf die hohe e-Saite im 2. Bund, es entsteht ein kleines Dreieck. Nur die vier dünnen Saiten anschlagen.' },
            { t: 'chord', chord: 'D', reps: 3 },
            { t: 'check', chord: 'D' },
            { t: 'change', chords: ['G', 'D'], reps: 6 },
            { t: 'change', chords: ['Em', 'D'], reps: 6, text: 'Von Em nach D wandern alle Finger. Tipp: Zeigefinger zuerst, dann die beiden anderen.' },
            { t: 'rhythm', chords: ['G', 'G', 'D', 'D', 'G', 'G', 'D', 'D'], bpm: 60, pattern: 'w', title: 'G und D im Takt' }
          ]
        },
        {
          id: 'l1-c', title: 'Volles C: Finger für Finger', min: 5,
          steps: [
            { t: 'info', title: 'Vom Mini-C zum vollen C', chord: 'C', text: 'Der **Zeigefinger** bleibt auf der B-Saite im 1. Bund. Dazu kommt der **Mittelfinger** auf die D-Saite im 2. Bund und der **Ringfinger** auf die A-Saite im 3. Bund, wie eine Treppe. Ab der A-Saite anschlagen.' },
            { t: 'chord', chord: 'C', reps: 3 },
            { t: 'check', chord: 'C', text: 'Saite für Saite. Klingt die hohe e-Saite dumpf, liegt der Zeigefinger zu flach.' },
            { t: 'change', chords: ['G', 'C'], reps: 6 },
            { t: 'change', chords: ['C', 'D'], reps: 6, text: 'Von C nach D wandern alle Finger. Tipp: Zeigefinger zuerst, dann die beiden anderen.' },
            { t: 'rhythm', chords: ['G', 'G', 'C', 'C', 'G', 'G', 'C', 'C'], bpm: 60, pattern: 'w', title: 'G und C im Takt' }
          ]
        },
        {
          id: 'l1-takt', title: 'Zwei Schläge pro Takt', min: 4,
          steps: [
            { t: 'info', title: 'Auf 1 und 3', text: 'Jetzt schlägst du auf **1** und **3**. Die **4** ist zum Umgreifen da: Die Hand darf schon los, bevor der neue Takt beginnt. Ein kurzer Leersaiten-Klang beim Wechsel ist völlig normal, das machen auch Profis.' },
            { t: 'rhythm', chords: ['G', 'G', 'C', 'C', 'G', 'G', 'D', 'D'], bpm: 60, pattern: 'h' },
            { t: 'rhythm', chords: ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G'], bpm: 66, pattern: 'h' }
          ]
        },
        {
          id: 'l1-gcd', title: 'G – C – D: das Country-Fundament', min: 5,
          steps: [
            { t: 'info', title: 'I – IV – V', text: 'G, C und D tragen hunderte Country-Songs, von Hank Williams bis Tyler Childers. Jetzt auf jede Zählzeit: **1 – 2 – 3 – 4**. Der Arm pendelt durch, auch wenn du mal danebenliegst.' },
            { t: 'rhythm', chords: ['G', 'G', 'C', 'C', 'G', 'G', 'D', 'G'], bpm: 60, pattern: 'q' },
            { t: 'rhythm', chords: ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G'], bpm: 70, pattern: 'q' }
          ]
        },
        {
          id: 'l1-auf', title: 'Ab und Auf', min: 5,
          steps: [
            { t: 'info', title: 'Die Hand pendelt immer', text: 'Runter auf jeder Zahl, hoch auf dem **und** dazwischen: **1 und 2 und 3 und 4 und**. Die Hand pendelt gleichmäßig weiter wie ein Uhrpendel. Beim Aufschlag reichen die drei, vier dünnen Saiten. Auf Nylon geht es runter mit der Daumenkuppe und hoch mit dem Nagel des Zeigefingers. Die App hört auf beides. Der Aufschlag darf ruhig leiser sein als der Abschlag.' },
            { t: 'rhythm', listen: true, chords: ['G', 'G'], bpm: 60, pattern: 'du', title: 'Erst anhören', text: 'So klingt Ab-Auf. ▼ heißt runter, ▲ heißt hoch.' },
            { t: 'rhythm', chords: ['Leersaiten', 'Leersaiten', 'Leersaiten', 'Leersaiten'], bpm: 60, pattern: 'du', title: 'Ab-Auf mit leeren Saiten', text: 'Erst ohne Griff, damit sich die Hand ans Pendeln gewöhnt.' },
            { t: 'rhythm', chords: ['G', 'G', 'C', 'C'], bpm: 60, pattern: 'du', title: 'Ab-Auf mit G und C' },
            { t: 'rhythm', chords: ['G', 'C', 'G', 'D', 'G', 'C', 'D', 'G'], bpm: 66, pattern: 'ddu', title: 'Ab, Ab-Auf', text: 'Jetzt nur noch auf **2 und** und **4 und** hoch: **Ab, Ab-Auf, Ab, Ab-Auf**. Die Hand pendelt trotzdem durch, auf den anderen „und“ schwingt sie in der Luft.' }
          ]
        },
        {
          id: 'l1-song1', title: 'Down in the Valley mit vollen Griffen', min: 4,
          steps: [
            { t: 'info', title: 'Derselbe Walzer, jetzt mit vollem G und D', text: 'Kennst du schon aus Level 0. Erst im Warte-Modus, danach mit Band im Takt: **1**-2-3, **1**-2-3.' },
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
      ],
      // Song-Stationen (siehe Level 0): Songs mit genau den Griffen, die gerade dran sind
      milestones: [
        { after: 'l1-d', song: 'lady-may', lv: 'leicht', why: 'Lady May jetzt mit vollem G und D' },
        { after: 'l1-c', song: 'whiskey-bent-and-hell-bound', lv: 'leicht', why: 'G, D und C, alle voll gegriffen' },
        { after: 'l1-gcd', song: 'cocaine-carolina', lv: 'leicht', why: 'David Allan Coe mit G, C und D' },
        { after: 'l1-gcd', song: 'wagon-wheel', lv: 'leicht', why: 'Der Lagerfeuer-Klassiker mit G, D, Em und C' },
        { after: 'l1-song2', song: 'feathered-indians', lv: 'leicht', why: 'Tyler Childers mit G, D, C und Em' }
      ]
    },
    {
      id: 'l2', title: 'Level 2 · Country-Rhythmus', sub: 'Am, Basstöne, Boom-Chick, A, E und Septakkorde, ein neuer Griff pro Lektion',
      lessons: [
        {
          id: 'l2-am', title: 'A-Moll', min: 4,
          steps: [
            { t: 'info', title: 'Die E-Form, eine Saite versetzt', chord: 'Am', text: 'Gleiche Griffform wie E-Dur, nur um eine Saite Richtung Boden versetzt: Zeigefinger B-Saite 1. Bund, Mittelfinger D-Saite 2. Bund, Ringfinger G-Saite 2. Bund. Ab der A-Saite anschlagen.' },
            { t: 'chord', chord: 'Am', reps: 3 },
            { t: 'change', chords: ['Am', 'C'], reps: 8 }
          ]
        },
        {
          id: 'l2-bass', title: 'Einzelne Basstöne', min: 4,
          steps: [
            { t: 'info', title: 'Hinter das Bundstäbchen', text: 'Für Boom-Chick brauchst du einzelne Basstöne. Drück mit der Fingerkuppe **direkt hinter** das Metallstäbchen, der Daumen liegt locker hinten am Hals.' },
            { t: 'notes', title: 'G, C und D im Bass', text: 'Diese Basstöne brauchst du gleich für den Boom-Chick-Rhythmus: **G** (tiefe E-Saite, 3. Bund), **C** (A-Saite, 3. Bund), **D** (leere D-Saite).', seq: [[6, 3], [5, 3], [4, 0], [6, 3], [5, 3], [4, 0]] },
            { t: 'notes', title: 'Der Walk-up', text: 'Ein typischer Country-Lauf von G nach C: G – A – B – C. Erst langsam, dann flüssiger.', seq: [[6, 3], [5, 0], [5, 2], [5, 3], [6, 3], [5, 0], [5, 2], [5, 3]] }
          ]
        },
        {
          id: 'l2-boom', title: 'Boom-Chick mit G, C und D', min: 5,
          steps: [
            { t: 'info', vis: 'strings', chords: ['G', 'C', 'D'], title: 'Boom-Chick mit vollen Griffen', text: 'Auf **1** und **3** zupft der Daumen die tiefste Saite des Griffs, auf **2** und **4** streichen die Finger über die dünnen Saiten. Fällt dir das noch schwer? Dann mach zuerst den Weg **Country-Anschlag** oben auf der Kurs-Seite: neun kleine Schritte, der erste nur mit dem Daumen.' },
            { t: 'groove', mode: 'wait', chords: ['G', 'C', 'D'], bars: '0:bsbs 1:bsbs 2:bsbs 0:bsbs', title: 'Erst ohne Takt', text: 'Die App wartet nach jedem Schlag auf dich.' },
            { t: 'groove', mode: 'flow', key: 'saiten', chords: ['G', 'C', 'D'], bars: '0:bsbs 0:bsbs 0:bsbs 0:bsbs', rotate: true, from: 44, to: 56, rounds: 4, title: 'Jede Runde ein anderer Griff', text: 'Klappt eine Runde, wird es etwas schneller. Sonst wird es langsamer.' },
            { t: 'groove', mode: 'flow', key: 'wechsel', chords: ['G', 'C'], bars: '0:bsbs 0:bsb. 1:bsbs 1:bsb.', from: 42, to: 54, rounds: 4, title: 'Mit Griffwechsel', text: 'Auf der **4** vor dem Wechsel ist Luft zum Umgreifen.' }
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
          id: 'l2-sept', title: 'D7: dein erster Septakkord', min: 4,
          steps: [
            { t: 'info', title: 'Der Country-Sound', chord: 'D7', text: 'Septakkorde ziehen zum nächsten Akkord hin, typisch für Klassiker und Western Swing. D7: Zeigefinger B-Saite 1. Bund, Mittelfinger G-Saite 2. Bund, Ringfinger hohe e-Saite 2. Bund. Nur die vier dünnen Saiten anschlagen.' },
            { t: 'chord', chord: 'D7', reps: 3 },
            { t: 'change', chords: ['G', 'D7'], reps: 6 },
            { t: 'rhythm', chords: ['G', 'G', 'D7', 'D7', 'G', 'G', 'D7', 'G'], bpm: 66, pattern: 'h', title: 'G und D7 im Takt' }
          ]
        },
        {
          id: 'l2-a7', title: 'A7 und E7', min: 5,
          steps: [
            { t: 'info', title: 'Weniger Finger als A und E', chord: 'A7', text: 'A7 ist A ohne Mittelfinger: Zeigefinger D-Saite 2. Bund, Ringfinger B-Saite 2. Bund, die G-Saite klingt leer. Ab der A-Saite anschlagen.' },
            { t: 'chord', chord: 'A7', reps: 3 },
            { t: 'change', chords: ['D', 'A7'], reps: 6 },
            { t: 'info', title: 'E7', chord: 'E7', text: 'Bei E7 lässt du den Ringfinger von E weg: Mittelfinger A-Saite 2. Bund, Zeigefinger G-Saite 1. Bund. Alle sechs Saiten.' },
            { t: 'chord', chord: 'E7', reps: 3 },
            { t: 'change', chords: ['A', 'E7'], reps: 6 }
          ]
        },
        {
          id: 'l2-b7', title: 'B7 und die Tonart E', min: 5,
          steps: [
            { t: 'info', title: 'Vier Finger', chord: 'B7', text: 'Mittelfinger A-Saite 2. Bund, Zeigefinger D-Saite 1. Bund, Ringfinger G-Saite 2. Bund, kleiner Finger hohe e-Saite 2. Bund. B-Saite bleibt leer. E – A – B7 ist die Lieblingstonart von Johnny Cash und Randy Travis.' },
            { t: 'chord', chord: 'B7', reps: 3 },
            { t: 'change', chords: ['E', 'B7'], reps: 6 },
            { t: 'rhythm', chords: ['E', 'E', 'A', 'A', 'B7', 'B7', 'E', 'E'], bpm: 66, pattern: 'h', title: 'E, A und B7 im Takt' }
          ]
        },
        {
          id: 'l2-folk', title: 'Der Folk-Schlag', min: 5,
          steps: [
            { t: 'info', title: 'Ab, Ab-Auf, Auf-Ab-Auf', text: 'Der meistgespielte Schlag in Country und Folk, zum Beispiel bei Wagon Wheel. Gezählt: **1, 2 und, und 4 und**. Auf der **3** trifft die Hand nichts: Sie schwingt runter in der Luft und kommt mit einem Aufschlag zurück. Genau dieser Luftschlag macht den Groove.' },
            { t: 'rhythm', listen: true, chords: ['G', 'G'], bpm: 66, pattern: 'folk', title: 'Erst anhören', text: 'Hör auf die Lücke auf der 3.' },
            { t: 'rhythm', chords: ['Leersaiten', 'Leersaiten', 'Leersaiten', 'Leersaiten'], bpm: 60, pattern: 'folk', title: 'Folk-Schlag mit leeren Saiten' },
            { t: 'rhythm', chords: ['G', 'G', 'C', 'C'], bpm: 66, pattern: 'folk', title: 'Mit G und C' },
            { t: 'rhythm', chords: ['G', 'C', 'D', 'G', 'G', 'C', 'D', 'G'], bpm: 72, pattern: 'folk', title: 'G, C und D' },
            { t: 'song', song: 'will-the-circle', mode: 'play', pattern: 'folk', tempo: 0.66 }
          ]
        },
        {
          id: 'l2-songs', title: 'Songs: Sunny Side und Cannonball', min: 6,
          steps: [
            { t: 'song', song: 'keep-on-the-sunny-side', mode: 'play' },
            { t: 'song', song: 'wabash-cannonball', mode: 'play' }
          ]
        }
      ],
      milestones: [
        { after: 'l2-am', song: 'heartache-medication', lv: 'leicht', why: 'Jon Pardi mit G, Am und D' },
        { after: 'l2-boom', song: 'deeper-than-the-holler', lv: 'leicht', why: 'Randy Travis mit G, C, Am, D und Em' },
        { after: 'l2-a', song: 'old-habits', lv: 'leicht', why: 'Hank Williams Jr. mit D, G und A' },
        { after: 'l2-e', song: 'all-my-rowdy-friends', lv: 'leicht', why: 'Hank Williams Jr. mit A, D und E' },
        { after: 'l2-e', song: 'unwound', lv: 'leicht', why: 'George Straits erste Single mit A, E und D' },
        { after: 'l2-a7', song: 'old-habits', lv: 'orig', why: 'Old Habits im Original mit A7 und D7' },
        { after: 'l2-b7', song: 'family-tradition', lv: 'leicht', why: 'Hank Williams Jr. mit E, A und B7' },
        { after: 'l2-songs', song: 'folsom-prison-blues', lv: 'leicht', why: 'Johnny Cash mit E, A und B7' },
        { after: 'l2-songs', song: 'diggin-up-bones', lv: 'leicht', why: 'Randy Travis mit E, A und B7' }
      ]
    },
    {
      id: 'l3', title: 'Level 3 · Griffe für deine Songs', sub: 'Cadd9, F, Kapo, G/B und Bm. Damit gehen Childers, Strait und Travis',
      lessons: [
        {
          id: 'l3-cadd9', title: 'Cadd9: der Childers-Sound', min: 5,
          steps: [
            { t: 'info', title: 'Ein Akkord, der schwebt', chord: 'Cadd9', text: 'Cadd9 klingt offener als C und steckt in vielen Tyler-Childers-Songs. Mittelfinger A-Saite 3. Bund, Zeigefinger D-Saite 2. Bund, Ringfinger B-Saite 3. Bund, kleiner Finger hohe e-Saite 3. Bund. Ab der A-Saite anschlagen.' },
            { t: 'chord', chord: 'Cadd9', reps: 3 },
            { t: 'info', title: 'Von G nach Cadd9', chord: 'G', text: 'Von G aus rutschen Mittel- und Zeigefinger je eine Saite weiter Richtung Boden, auf A- und D-Saite. Der Ringfinger geht von der hohen e-Saite auf die B-Saite, und der kleine Finger setzt sich auf die hohe e-Saite. Die Bünde bleiben gleich.' },
            { t: 'change', chords: ['G', 'Cadd9'], reps: 8 },
            { t: 'change', chords: ['Cadd9', 'D'], reps: 6 },
            { t: 'rhythm', chords: ['G', 'G', 'Cadd9', 'Cadd9', 'G', 'G', 'D', 'D'], bpm: 72, pattern: 'q' }
          ]
        },
        {
          id: 'l3-fmaj7', title: 'Fmaj7: F ohne Barré', min: 4,
          steps: [
            { t: 'info', title: 'Fmaj7 als Einstieg', chord: 'Fmaj7', text: 'Wie C, nur rutschen Ring- und Mittelfinger je eine Saite weiter Richtung Boden: Ringfinger D-Saite 3. Bund, Mittelfinger G-Saite 2. Bund. Der Zeigefinger bleibt auf der B-Saite im 1. Bund. Ab der D-Saite anschlagen. Klingt weich und passt fast überall, wo F steht.' },
            { t: 'chord', chord: 'Fmaj7', reps: 3 },
            { t: 'change', chords: ['C', 'Fmaj7'], reps: 8, text: 'Ring- und Mittelfinger behalten ihre Form und wandern nur eine Saite weiter. Der Zeigefinger bleibt, wo er ist.' },
            { t: 'rhythm', chords: ['G', 'G', 'Fmaj7', 'Fmaj7', 'C', 'C', 'G', 'G'], bpm: 66, pattern: 'h' }
          ]
        },
        {
          id: 'l3-f', title: 'F mit kleinem Barré', min: 5,
          steps: [
            { t: 'info', title: 'Das kleine Barré', chord: 'F', text: 'Jetzt legt sich der Zeigefinger flach über B- und hohe e-Saite im 1. Bund. Roll ihn leicht auf die Daumenseite, dann drückt die harte Kante. Ringfinger D-Saite 3. Bund, Mittelfinger G-Saite 2. Bund. Ab der D-Saite anschlagen.' },
            { t: 'chord', chord: 'F', reps: 3 },
            { t: 'change', chords: ['C', 'F'], reps: 8, text: 'Ring- und Mittelfinger behalten ihre Form und wandern nur eine Saite weiter. Der Zeigefinger bleibt im 1. Bund und legt sich flach.' },
            { t: 'change', chords: ['G', 'F'], reps: 6 },
            { t: 'rhythm', chords: ['G', 'G', 'F', 'F', 'C', 'C', 'G', 'G'], bpm: 68, pattern: 'h' }
          ]
        },
        {
          id: 'l3-kapo', title: 'Der Kapodaster', min: 4,
          steps: [
            { t: 'info', title: 'Gleiche Griffe, höherer Klang', text: 'Der Kapo drückt alle Saiten in einem Bund herunter. Du greifst weiter G, C und D, es klingt aber höher. So spielen Childers, Strait und Co. ihre Songs in der Originaltonart. Setz ihn **direkt hinter** das Bundstäbchen, gerade und so fest, dass nichts schnarrt. Danach kurz nachstimmen.' },
            { t: 'info', title: 'Kapo in den 2. Bund', chord: 'G', text: 'Setz den Kapo jetzt in den **2. Bund**. Der G-Griff klingt damit wie A, und die App hört auf A. Kein Kapo zur Hand? Dann überspring die nächsten Schritte. In jedem Song-Weg kannst du auch ohne Kapo spielen.' },
            { t: 'chord', chord: 'G', capo: 2, reps: 2, title: 'G mit Kapo im 2. Bund' },
            { t: 'change', chords: ['G', 'D'], capo: 2, reps: 6, title: 'G ↔ D mit Kapo' },
            { t: 'rhythm', chords: ['G', 'G', 'D', 'D', 'Em', 'Em', 'C', 'C'], bpm: 76, pattern: 'q', capo: 2 }
          ]
        },
        {
          id: 'l3-gb', title: 'Bassläufe mit G/B', min: 5,
          steps: [
            { t: 'info', title: 'Der Walk-down', chord: 'G/B', text: 'G/B ist ein G mit B im Bass: Zeigefinger A-Saite 2. Bund, Ringfinger hohe e-Saite 3. Bund, ab der A-Saite anschlagen. Zwischen C und Am entsteht so ein Basslauf nach unten: C, G/B, Am. Den hörst du in Lady May.' },
            { t: 'chord', chord: 'G/B', reps: 3 },
            { t: 'change', chords: ['C', 'G/B'], reps: 6 },
            { t: 'change', chords: ['G/B', 'Am'], reps: 6 },
            { t: 'rhythm', chords: ['C', 'G/B', 'Am', 'Am', 'F', 'F', 'C', 'C'], bpm: 70, pattern: 'h' }
          ]
        },
        {
          id: 'l3-bm7', title: 'Bm7: Moll ohne Barré', min: 4,
          steps: [
            { t: 'info', title: 'Bm7 als Brücke', chord: 'Bm7', text: 'Bm7 ist die leichte Schwester von Bm: Zeigefinger A-Saite 2. Bund, Mittelfinger G-Saite 2. Bund, Ringfinger hohe e-Saite 2. Bund. Ab der A-Saite anschlagen. Passt fast überall, wo Bm steht.' },
            { t: 'chord', chord: 'Bm7', reps: 3 },
            { t: 'change', chords: ['D', 'Bm7'], reps: 6 },
            { t: 'change', chords: ['G', 'Bm7'], reps: 6 },
            { t: 'rhythm', chords: ['D', 'D', 'Bm7', 'Bm7', 'G', 'G', 'A', 'A'], bpm: 66, pattern: 'h' }
          ]
        },
        {
          id: 'l3-bm', title: 'Bm mit Barré', min: 5,
          steps: [
            { t: 'info', title: 'Das Barré im 2. Bund', chord: 'Bm', text: 'Der Zeigefinger liegt flach von der A-Saite bis zur hohen e-Saite im 2. Bund. Ringfinger D-Saite 4. Bund, kleiner Finger G-Saite 4. Bund, Mittelfinger B-Saite 3. Bund. Das ist die Am-Form, zwei Bünde höher, mit dem Zeigefinger als Kapo. Nylonsaiten sind weich, das hilft.' },
            { t: 'chord', chord: 'Bm', reps: 3 },
            { t: 'change', chords: ['D', 'Bm'], reps: 6 },
            { t: 'change', chords: ['G', 'Bm'], reps: 6 },
            { t: 'rhythm', chords: ['D', 'D', 'Bm', 'Bm', 'G', 'G', 'A', 'A'], bpm: 70, pattern: 'h' }
          ]
        }
      ],
      milestones: [
        { after: 'l3-cadd9', song: 'feathered-indians', lv: 'orig', why: 'Feathered Indians im Original mit Cadd9' },
        { after: 'l3-fmaj7', song: 'whitehouse-road', lv: 'leicht', why: 'Tyler Childers mit G, Fmaj7 und C' },
        { after: 'l3-fmaj7', song: 'i-just-want-to-dance-with-you', lv: 'leicht', why: 'George Strait mit C, G und Fmaj7' },
        { after: 'l3-f', song: 'white-horse', lv: 'orig', why: 'Chris Stapleton mit Am, F, C und G' },
        { after: 'l3-kapo', song: 'country-roads', lv: 'orig', why: 'John Denver mit Kapo' },
        { after: 'l3-gb', song: 'lady-may', lv: 'orig', why: 'Lady May im Original mit Basslauf' },
        { after: 'l3-bm7', song: 'check-yes-or-no', lv: 'leicht', why: 'George Strait mit D, A, G und Bm7' },
        { after: 'l3-bm7', song: 'drivin-my-life-away', lv: 'leicht', why: 'Eddie Rabbitt mit D, G, C, Bm7 und A' },
        { after: 'l3-bm', song: 'forever-and-ever-amen', lv: 'orig', why: 'Randy Travis im Original' }
      ]
    },
    { id: 'l4', title: 'Level 4 · Fingerpicking & Travis', sub: 'Daumen-Wechselbass, Pinch, Lady-May-Feeling', soon: 'kommt bald', lessons: [] },
    { id: 'l5', title: 'Level 5 · Licks & Intros', sub: 'G-Run, Hammer-ons, Slides, Fills à la Strait', soon: 'kommt bald', lessons: [] },
    { id: 'l6', title: 'Level 6 · Volle Barrés', sub: 'F#m, B, C#m und der Tonartwechsel aus Amarillo by Morning', soon: 'kommt bald', lessons: [] }
  ];

  /* Songs. Zwei Formate:
     - bars:  ein Eintrag pro Takt ("G" oder "G C" = je halber Takt)
     - lines: Akkordblatt-Zeilen wie auf einem Chord-Sheet (ohne Text). Token: "G" = 1 Takt,
              "G:2" = 2 Takte, "G:h" = halber, "G:q" = Viertel-Takt. Eine Zeile mit nur einem Akkord
              ohne Angabe = 2 Takte. "|" ist nur Optik. " x2" am Zeilenende wiederholt die Zeile.
     approx: Akkorde stimmen, Taktlängen sind angenähert (im Warte-Modus egal). */
  const SONGS = [
    // ---------- Tyler Childers ----------
    {
      id: 'feathered-indians', title: 'Feathered Indians', artist: 'Tyler Childers', group: 'Tyler Childers', year: '2017', key: 'G', capo: 0,
      bpm: 87, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Gleiche Tonart wie das Original (dort Kapo 5 mit D-Griffen).',
      sections: [
        { name: 'Intro', lines: ['G D Cadd9 x2'] },
        { name: 'Strophe 1', lines: ['G:2 D:2', 'Cadd9:4', 'G:2 D:2', 'Cadd9:4'] },
        { name: 'Zwischenspiel', lines: ['G D Cadd9'] },
        { name: 'Strophe 2', lines: ['G:2 D:2', 'Cadd9:4', 'G:2 D:2', 'Cadd9:4'] },
        { name: 'Refrain', lines: ['D7 Cadd9 x4', 'Em D Cadd9 x2', 'D:2', 'Cadd9:2 G:2'] },
        { name: 'Zwischenspiel', lines: ['G D Cadd9 x2'] },
        { name: 'Strophe 3', lines: ['G:2 D:2', 'Cadd9:4', 'G:2 D:2', 'Cadd9:4'] },
        { name: 'Refrain', lines: ['D7 Cadd9 x4', 'Em D Cadd9 x2', 'D:2', 'Cadd9:2 G:2'] },
        { name: 'Outro', lines: ['G D Cadd9 x2', 'Em:2'] }
      ]
    },
    {
      id: 'lady-may', title: 'Lady May', artist: 'Tyler Childers', group: 'Tyler Childers', year: '2017', key: 'Eb', capo: 3,
      bpm: 92, beats: 4, groove: 'ballad', pattern: 'h', approx: true,
      tip: 'Im Original gezupft. Geschlagen klingt es mit denselben Griffen auch gut.',
      sections: [
        { name: 'Intro', lines: ['| C | F:h C:h | F:h C:h | Am:q G/B:q C:h | x2'] },
        { name: 'Strophe 1', lines: ['| C | F:h C:h | F:h C:h | Am:q G/B:q C:h | x2'] },
        { name: 'Refrain', lines: ['| Am:q G/B:q C:h | F:h C:h | Am:q G/B:q C:h | F:h C:h | x2'] },
        { name: 'Zwischenspiel', lines: ['| C | F:h C:h | F:h C:h | Am:q G/B:q C:h | x2'] },
        { name: 'Strophe 2', lines: ['| C | F:h C:h | Am:q G/B:q C:h | F:h C:h | x2'] },
        { name: 'Refrain', lines: ['| Am:q G/B:q C:h | F:h C:h | Am:q G/B:q C:h | F:h C:h | x2'] },
        { name: 'Outro', lines: ['| C | F:h C:h | F:h C:h | Am:q G/B:q C:h |'] }
      ]
    },
    {
      id: 'all-yourn', title: "All Your'n", artist: 'Tyler Childers', group: 'Tyler Childers', year: '2019', key: 'B', capo: 4,
      bpm: 76, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['G Am C Bm:h Am:h G'] },
        { name: 'Strophe 1', lines: ['G Am C Bm:h Am:h G x4'] },
        { name: 'Refrain', lines: ['G Am Bm:h Am:h C G x2'] },
        { name: 'Zwischenspiel', lines: ['G Am C Bm:h Am:h G'] },
        { name: 'Strophe 2', lines: ['G Am C Bm:h Am:h G x2'] },
        { name: 'Refrain', lines: ['G Am Bm:h Am:h C G x2'] },
        { name: 'Zwischenspiel', lines: ['G Am C Bm:h Am:h G'] },
        { name: 'Refrain', lines: ['G Am Bm:h Am:h C G x3'] },
        { name: 'Outro', lines: ['G Am C Bm:h Am:h G', 'G:h F:h Eb:2'] }
      ]
    },
    {
      id: 'whitehouse-road', title: 'Whitehouse Road', artist: 'Tyler Childers', group: 'Tyler Childers', year: '2017', key: 'G', capo: 0,
      bpm: 88, beats: 4, groove: 'train', pattern: 'q', approx: true,
      tip: 'Gleiche Tonart wie das Original (dort Drop D, Kapo 5). Hier in Normalstimmung.',
      sections: [
        { name: 'Intro', lines: ['G F C x2'] },
        { name: 'Strophe 1', lines: ['G:2', 'F:h C:h G', 'G:2', 'F:h C:h G', 'G:2', 'F:h C:h G', 'G:2', 'F:h C:h G'] },
        { name: 'Refrain', lines: ['G:2', 'F C', 'G:2', 'F C', 'G:2', 'F C', 'G:2', 'F C'] },
        { name: 'Zwischenspiel', lines: ['G F C G F C'] },
        { name: 'Strophe 2', lines: ['G:2', 'F:h C:h G', 'G:2', 'F:h C:h G', 'G:2', 'F:h C:h G', 'G:2', 'F C'] },
        { name: 'Refrain', lines: ['G:2', 'F C', 'G:2', 'F C', 'G:2', 'F C', 'G:2', 'F C', 'F C'] },
        { name: 'Zwischenspiel', lines: ['G F C'] },
        { name: 'Strophe 3', lines: ['G:2', 'F:h C:h G', 'G:2', 'F:h C:h G', 'C:2', 'C:2'] },
        { name: 'Refrain', lines: ['G:2', 'F C', 'G:2', 'F C', 'G:2', 'F C', 'G:2', 'F C G x3'] },
        { name: 'Outro', lines: ['F C G F C G'] }
      ]
    },
    // ---------- George Strait ----------
    {
      id: 'amarillo-by-morning', title: 'Amarillo by Morning', artist: 'George Strait', group: 'George Strait', year: '1982', key: 'D → E', capo: 0,
      bpm: 120, beats: 4, groove: 'two', pattern: 'h', approx: true,
      tip: 'Vor der letzten Strophe geht es einen Ganzton hoch nach E.',
      sections: [
        { name: 'Intro', lines: ['D F#m G A x2'] },
        { name: 'Strophe 1', lines: ['D F#m G D', 'D F#m G A7', 'G A', 'D F#m Bm', 'D F#m G A', 'D:2'] },
        { name: 'Zwischenspiel', lines: ['D F#m G A'] },
        { name: 'Strophe 2', lines: ['D F#m G D', 'D F#m G A7', 'G A', 'D F#m Bm', 'D F#m G A', 'D:2'] },
        { name: 'Tonartwechsel', lines: ['D F#m G A'] },
        { name: 'Strophe 3 (in E)', lines: ['E G#m A E', 'E G#m A B7', 'A B7', 'E G#m C#m', 'E B7 A B7', 'E A:h B7:h', 'E B7 A B7', 'E:2'] },
        { name: 'Outro', lines: ['E G#m A B x2', 'E:2'] }
      ]
    },
    {
      id: 'check-yes-or-no', title: 'Check Yes or No', artist: 'George Strait', group: 'George Strait', year: '1995', key: 'F', capo: 3,
      bpm: 112, beats: 4, groove: 'two', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['D A G x2'] },
        { name: 'Strophe 1', lines: ['D A G x3', 'G A'] },
        { name: 'Refrain', lines: ['D Bm G', 'A:2', 'D Bm G', 'A:2', 'G A'] },
        { name: 'Zwischenspiel', lines: ['D A G x2'] },
        { name: 'Strophe 2', lines: ['D A G x4', 'G A'] },
        { name: 'Refrain', lines: ['D Bm G', 'A:2', 'D Bm G', 'A:2', 'G A'] },
        { name: 'Outro', lines: ['D A G x2'] }
      ]
    },
    {
      id: 'all-my-exs', title: "All My Ex's Live in Texas", artist: 'George Strait', group: 'George Strait', year: '1987', key: 'A', capo: 0,
      bpm: 126, beats: 4, groove: 'two', pattern: 'bc', approx: true,
      tip: 'B♭dim ist ein Durchgangsakkord zwischen Bm und A. Zur Not einfach weglassen.',
      sections: [
        { name: 'Intro', lines: ['A E:h E7:h E:h E7:h A'] },
        { name: 'Refrain', lines: ['A:2 E E7', 'E E7 Bm Bbdim:h A:h', 'E:2 E7:2', 'E E7 A:2'] },
        { name: 'Strophe 1', lines: ['A:2 Bm:2', 'E E7 E A', 'Bm:2', 'B7 E'] },
        { name: 'Refrain', lines: ['A:2 E E7', 'E E7 Bm Bbdim:h A:h', 'E:2 E7:2', 'E E7 A:2'] },
        { name: 'Solo', lines: ['A E:h E7:h E:h E7:h A'] },
        { name: 'Strophe 2', lines: ['A:2 Bm:2', 'E E7 E A', 'Bm:2', 'B7 E'] },
        { name: 'Refrain', lines: ['A:2 E E7', 'E E7 Bm Bbdim:h A:h', 'E:2 E7:2', 'E E7 A:2'] },
        { name: 'Schluss', lines: ['E:h E7:h E:h E7:h', 'E A:2'] }
      ]
    },
    {
      id: 'the-chair', title: 'The Chair', artist: 'George Strait', group: 'George Strait', year: '1985', key: 'A', capo: 2,
      bpm: 90, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      tip: 'Der Song hat keinen Refrain. Achte auf die Basslinie: C/D, E7/G#, G/F#, Am/G.',
      sections: [
        { name: 'Teil 1', lines: ['G:h Gsus2:h G:h Gsus2:h G', 'Am7 C/D D7 G', 'Am D7 Gsus2:h G:h', 'G Am7', 'C/D D7', 'Gsus2:h G:h Gsus2:h G:h Am', 'D7 Am7 D7', 'G Am D7 Gsus2:h G:h'] },
        { name: 'Teil 2', lines: ['G Am', 'C Bm Am E7/G#', 'Am D7 G', 'Am7 C/D G Am7', 'C/D G', 'Am D7', 'G G/F# Em'] },
        { name: 'Schluss', lines: ['C Bm Am E7/G# Am', 'D7 Gsus2:h G:h Am/G G', 'C Bm Am E7/G# Am', 'D7 Gsus2:h G:h Am/G G'] }
      ]
    },
    // George Strait, Teil 2 (nur Akkorde, ohne Text; Tonart und Tempo wie im Original, Takte geschätzt)
    {
      id: 'i-just-want-to-dance-with-you', title: 'I Just Want to Dance with You', artist: 'George Strait', group: 'George Strait', year: '1998', key: 'C', capo: 0,
      bpm: 114, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Vier Griffe reichen: C, F, G und G7. C7 ist nur ein kurzer Übergang zurück zum F.',
      sections: [
        { name: 'Intro', lines: ['C:4'] },
        { name: 'Strophe 1', lines: ['C:2', 'C G7', 'G G7:h G:h', 'G7:h G:h C'] },
        { name: 'Strophe 2', lines: ['C:2', 'C G7', 'G G7:h G:h', 'G7:h G:h C'] },
        { name: 'Refrain', lines: ['F:2 C:2', 'G7 G', 'G7:h G:h C:h C7:h', 'F:2 C:2', 'G7 G', 'G7:h G:h C'] },
        { name: 'Strophe 3', lines: ['C:2', 'C G7', 'G G7:h G:h', 'G7:h G:h C'] },
        { name: 'Strophe 4', lines: ['C:2', 'C G7', 'G G7:h G:h', 'G7:h G:h C'] },
        { name: 'Refrain', lines: ['F:2 C:2', 'G7 G', 'G7:h G:h C:h C7:h', 'F:2 C:2', 'G7 G', 'G7:h G:h C'] },
        { name: 'Solo', lines: ['F:2 C:2', 'G7 G', 'G7:h G:h C:h C7:h', 'F:2 C:2', 'G7 G', 'G7:h G:h C'] },
        { name: 'Schluss', lines: ['G7:h G:h C x3'] }
      ]
    },
    {
      id: 'troubadour', title: 'Troubadour', artist: 'George Strait', group: 'George Strait', year: '2008', key: 'B', capo: 4,
      bpm: 68, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      tip: 'Nur drei Griffe: G, Em und C. Mit Kapo im 4. Bund klingt es wie das Original.',
      sections: [
        { name: 'Intro', lines: ['G Em C G'] },
        { name: 'Strophe 1', lines: ['G Em', 'C G', 'G Em', 'C G'] },
        { name: 'Refrain', lines: ['G Em C G', 'G Em C G'] },
        { name: 'Zwischenspiel', lines: ['G Em C G'] },
        { name: 'Strophe 2', lines: ['G Em C G', 'G Em C G'] },
        { name: 'Refrain', lines: ['G Em C G', 'G Em C G'] },
        { name: 'Übergang', lines: ['G Em C G', 'Em'] },
        { name: 'Schluss', lines: ['C G G Em', 'C G'] }
      ]
    },
    {
      id: 'ocean-front-property', title: 'Ocean Front Property', artist: 'George Strait', group: 'George Strait', year: '1987', key: 'D', capo: 0,
      bpm: 156, beats: 4, groove: 'two', pattern: 'h', approx: true,
      tip: 'Dmaj7 ist D mit dem Ringfinger eine Saite tiefer: alle drei dünnen Saiten im 2. Bund. Im Refrain wechseln G und A auf jeder halben Note.',
      sections: [
        { name: 'Intro', lines: ['D Dmaj7 G:h A:h G:h A:h', 'D G G:h A:h D'] },
        { name: 'Strophe 1', lines: ['D G D:2', 'G D A:2', 'D G D:2', 'G D G:h A:h D'] },
        { name: 'Refrain', lines: ['D Dmaj7 G:h A:h G:h A:h', 'D Dmaj7 G A', 'D Dmaj7 G:h A:h Bm:h A/C#:h', 'D G A D'] },
        { name: 'Zwischenspiel', lines: ['D Dmaj7 G:h A:h G:h A:h', 'D Dmaj7 G A', 'D Dmaj7 G:h A:h G:h A:h', 'D G G:h A:h D'] },
        { name: 'Strophe 2', lines: ['D G D:2', 'G D A:2', 'D G D:2', 'G D G:h A:h D'] },
        { name: 'Refrain', lines: ['D Dmaj7 G:h A:h G:h A:h', 'D Dmaj7 G A', 'D Dmaj7 G:h A:h Bm:h A/C#:h', 'D G A D'] },
        { name: 'Refrain', lines: ['D Dmaj7 G:h A:h G:h A:h', 'D Dmaj7 G A', 'D Dmaj7 G:h A:h Bm:h A/C#:h', 'D G A D'] },
        { name: 'Schluss', lines: ['Dmaj7 G A D'] }
      ]
    },
    {
      id: 'write-this-down', title: 'Write This Down', artist: 'George Strait', group: 'George Strait', year: '1999', key: 'Ab', capo: 1,
      bpm: 124, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Kapo im 1. Bund. Der Refrain läuft über A und C zurück nach G.',
      sections: [
        { name: 'Intro', lines: ['G:2 A:2', 'D:2 G D'] },
        { name: 'Strophe 1', lines: ['D:h G:h G', 'A:2', 'D:2', 'G D', 'G:2', 'A:2', 'C:2', 'D:h G:h D'] },
        { name: 'Refrain', lines: ['D:h G:h G', 'A:2', 'C D', 'G:2', 'D:h G:h G', 'A:2', 'C D', 'G:2'] },
        { name: 'Zwischenspiel', lines: ['G:2 A:2', 'D:2 G:2', 'D:2'] },
        { name: 'Strophe 2', lines: ['D:h G:h G', 'A:2', 'D:2', 'G D', 'G:2', 'A:2', 'C D', 'G D'] },
        { name: 'Refrain', lines: ['D:h G:h G', 'A:2', 'C D', 'G:2', 'D:h G:h G', 'A:2', 'C D', 'G:2'] },
        { name: 'Bridge', lines: ['Bm:2 D:2', 'C:2 D:2'] },
        { name: 'Refrain', lines: ['D:h G:h G', 'A:2', 'C D', 'G:2', 'D:h G:h G', 'A:2', 'C D', 'G:2'] },
        { name: 'Schluss', lines: ['A:2 D:2', 'D G:3'] }
      ]
    },
    {
      id: 'unwound', title: 'Unwound', artist: 'George Strait', group: 'George Strait', year: '1981', key: 'Bb', capo: 1,
      bpm: 139, beats: 4, groove: 'two', pattern: 'h', approx: true,
      tip: 'Seine erste Single, drei Griffe: A, D und E. Mit Kapo im 1. Bund wie im Original.',
      sections: [
        { name: 'Intro', lines: ['A:4', 'E:2 A:2'] },
        { name: 'Strophe 1', lines: ['A E A:2', 'A:2 E:2', 'E A D:2', 'D A E A'] },
        { name: 'Refrain', lines: ['A D A:2', 'A:2 E:2', 'E A D:2', 'D A E A'] },
        { name: 'Zwischenspiel', lines: ['A:4', 'E:2 A:2'] },
        { name: 'Strophe 2', lines: ['A E A:2', 'A:2 E:2', 'E A D:2', 'D A E A'] },
        { name: 'Refrain', lines: ['A D A:2', 'A:2 E:2', 'E A D:2', 'D A E A'] },
        { name: 'Schluss', lines: ['D A E A', 'A:2 E A'] }
      ]
    },
    {
      id: 'love-without-end-amen', title: 'Love Without End, Amen', artist: 'George Strait', group: 'George Strait', year: '1990', key: 'D → E', capo: 0,
      bpm: 88, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Vor der dritten Strophe geht es mit B7 einen Ganzton hoch nach E: E, A und B statt D, G und A.',
      sections: [
        { name: 'Intro', lines: ['D G D A'] },
        { name: 'Strophe 1', lines: ['D:h G:h D', 'D A', 'G:h A:h D:h G:h', 'D A D:2'] },
        { name: 'Refrain', lines: ['D:h G:h D', 'D A', 'G:h A:h D:h G:h', 'D A D', 'D A D'] },
        { name: 'Strophe 2', lines: ['D:h G:h D', 'D A', 'G:h A:h D:h G:h', 'D A D:2'] },
        { name: 'Refrain', lines: ['D:h G:h D', 'D A', 'G:h A:h D:h G:h', 'D A D', 'D A D'] },
        { name: 'Tonartwechsel', lines: ['B7:2'] },
        { name: 'Strophe 3 (in E)', lines: ['E:h A:h E', 'E B', 'A:h B:h E:h A:h', 'E B E:2'] },
        { name: 'Refrain (in E)', lines: ['E:h A:h E', 'E B', 'A:h B:h E:h A:h', 'A:h E:h B', 'E B E', 'E B E:2'] }
      ]
    },
    {
      id: 'carrying-your-love-with-me', title: 'Carrying Your Love with Me', artist: 'George Strait', group: 'George Strait', year: '1997', key: 'Bb', capo: 3,
      bpm: 138, beats: 4, groove: 'two', pattern: 'h', approx: true,
      tip: 'Kapo im 3. Bund. D/F# und D/A sind kleine Basslauf-Griffe, zur Not einfach D spielen.',
      sections: [
        { name: 'Intro', lines: ['G Bm7 C:2', 'G Bm7 D:2'] },
        { name: 'Strophe 1', lines: ['D:h G:h G:3', 'D:h G:h G:3', 'C:2 G D', 'D/F# D/A D7:2'] },
        { name: 'Refrain', lines: ['G:2 Em:2', 'C:2 D:2', 'G:2 Em:2', 'C Dsus4:h D:h G:2'] },
        { name: 'Zwischenspiel', lines: ['G Bm7 C:2', 'G Bm7 D:2'] },
        { name: 'Strophe 2', lines: ['D:h G:h G:3', 'D:h G:h G:3', 'C:2 G D', 'D/F# D/A D7:2'] },
        { name: 'Refrain', lines: ['G:2 Em:2', 'C:2 D:2', 'G:2 Em:2', 'C Dsus4:h D:h G:2'] },
        { name: 'Schluss', lines: ['G Em C Dsus4:h D:h', 'G:2 Em:2', 'C Dsus4:h D:h G:2', 'G Bm7 C:2', 'G Bm7 D:2', 'G Em C D', 'G Em C Dsus4:h D:h'] }
      ]
    },
    {
      id: 'heartland', title: 'Heartland', artist: 'George Strait', group: 'George Strait', year: '1993', key: 'Eb', capo: 1,
      bpm: 157, beats: 4, groove: 'two', pattern: 'h', approx: true,
      tip: 'Kapo im 1. Bund. Am Ende des Refrains läuft der Bass von Bm über A, G und F#m nach E hinunter.',
      sections: [
        { name: 'Intro', lines: ['D G A D'] },
        { name: 'Strophe 1', lines: ['D:4', 'G:2 A:2', 'G D:2 G', 'D G A:2'] },
        { name: 'Refrain', lines: ['C G', 'D:2', 'C G', 'A:2', 'Bm G', 'D G', 'Bm:h A:h G:h F#m:h E', 'A D'] },
        { name: 'Strophe 2', lines: ['D:4', 'G:2 A:2', 'G D:2 G', 'D G A:2'] },
        { name: 'Refrain', lines: ['C G', 'D:2', 'C G', 'A:2', 'Bm G', 'D G', 'Bm:h A:h G:h F#m:h E', 'A D'] },
        { name: 'Solo', lines: ['D:4', 'G:2 A:2', 'G D:2 G', 'D G A:2'] },
        { name: 'Refrain', lines: ['C G', 'D:2', 'C G', 'A:2', 'Bm G', 'D G', 'Bm:h A:h G:h F#m:h E', 'A D'] },
        { name: 'Schluss', lines: ['A D:3'] }
      ]
    },
    // ---------- Randy Travis ----------
    {
      id: 'forever-and-ever-amen', title: 'Forever and Ever, Amen', artist: 'Randy Travis', group: 'Randy Travis', year: '1987', key: 'D', capo: 0, mix: true,
      bpm: 92, beats: 4, groove: 'two', pattern: 'bc', approx: true,
      sections: [
        { name: 'Strophe 1', lines: ['D G D', 'G D', 'G D', 'E A', 'D G D', 'G D', 'G D', 'E A'] },
        { name: 'Refrain', lines: ['D:h G:h D:h G:h D', 'G D', 'E A', 'D G D', 'G D', 'G:h A:h D:h G:h E:h A:h D'] },
        { name: 'Strophe 2', lines: ['G D', 'G D', 'G D', 'E A', 'D G:2', 'G D', 'G A D', 'E A D'] },
        { name: 'Refrain', lines: ['D:h G:h D:h G:h D', 'G D', 'E A', 'D G D', 'G D', 'G:h A:h D:h G:h E:h A:h D'] },
        { name: 'Schluss', lines: ['G A D', 'G:h A:h D:h G:h E:h A:h', 'Bm G E A D:2'] }
      ]
    },
    {
      id: 'deeper-than-the-holler', title: 'Deeper Than the Holler', artist: 'Randy Travis', group: 'Randy Travis', year: '1988', key: 'G', capo: 0,
      bpm: 104, beats: 4, groove: 'two', pattern: 'h', approx: true,
      tip: 'Hier in G, die einfachste Tonart. Das Original klingt in F (Kapo 3 mit D-Griffen).',
      sections: [
        { name: 'Strophe 1', lines: ['G C G C x3', 'G C G C G', 'Am G', 'C Am C D'] },
        { name: 'Refrain', lines: ['G C G C', 'G Em Am D', 'G C G D Em', 'Am C', 'Am D G:2'] },
        { name: 'Strophe 2', lines: ['G C G C', 'G C G C G', 'Am G', 'C Am C D'] },
        { name: 'Refrain', lines: ['G C G C', 'G Em Am D', 'G C G D Em', 'Am C', 'Am D G:2'] },
        { name: 'Refrain', lines: ['G C G C', 'G Em Am D', 'G C G D Em', 'Am C', 'Am D G:2'] }
      ]
    },
    {
      id: 'diggin-up-bones', title: "Diggin' Up Bones", artist: 'Randy Travis', group: 'Randy Travis', year: '1986', key: 'E', capo: 0,
      bpm: 96, beats: 4, groove: 'two', pattern: 'bc', approx: true,
      sections: [
        { name: 'Strophe 1', lines: ['E:2', 'E:2', 'E A E', 'E B7 E'] },
        { name: 'Refrain', lines: ['E:2', 'E B7', 'E A E', 'E B7 E'] },
        { name: 'Strophe 2', lines: ['E:2', 'E:2', 'E A E', 'E B7 E'] },
        { name: 'Refrain', lines: ['E:2', 'E B7', 'E A E', 'E B7 E'] },
        { name: 'Solo', lines: ['E:2', 'E B7', 'E A E', 'E B7 E'] },
        { name: 'Refrain', lines: ['E:2', 'E B7', 'E A E', 'E B7 E:2'] }
      ]
    },
    // ---------- Hank Williams Jr. (nur Akkorde, ohne Text) ----------
    {
      id: 'family-tradition', title: 'Family Tradition', artist: 'Hank Williams Jr.', group: 'Hank Williams Jr.', year: '1979', key: 'E', capo: 0,
      bpm: 127, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Nur drei Griffe: E, A und B7. Ein guter erster Hank-Song.',
      sections: [
        { name: 'Intro', lines: ['E:4'] },
        { name: 'Strophe 1', lines: ['E:2 A:2', 'B7:2 E:2', 'A:4', 'B7:2 E:2'] },
        { name: 'Strophe 2', lines: ['E:2 A:2', 'B7:2 E:2', 'A:4', 'B7:2 E:2'] },
        { name: 'Refrain', lines: ['E:4', 'A:4', 'B7:2 E:2', 'A:4', 'B7:2 E:2'] },
        { name: 'Strophe 3', lines: ['E:2 A:2', 'B7:2 E:2', 'A:4', 'B7:2 E:2'] },
        { name: 'Refrain', lines: ['E:4', 'A:4', 'B7:2 E:2', 'A:4', 'B7:2 E:2'] },
        { name: 'Solo', lines: ['E:2 A:2', 'B7:2 E:2', 'A:4', 'B7:2 E:2'] },
        { name: 'Refrain', lines: ['E:4', 'A:4', 'B7:2 E:2', 'A:4', 'B7:2 E:4'] }
      ]
    },
    {
      id: 'whiskey-bent-and-hell-bound', title: 'Whiskey Bent and Hell Bound', artist: 'Hank Williams Jr.', group: 'Hank Williams Jr.', year: '1979', key: 'G', capo: 0,
      bpm: 104, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Drei Griffe: G, C und D. Passt gut nach der Lektion „G – C – D“.',
      sections: [
        { name: 'Intro', lines: ['G:2 D:2'] },
        { name: 'Strophe 1', lines: ['G:2 C G', 'G:2 D:2', 'G:2 C G', 'G:2 D G'] },
        { name: 'Refrain', lines: ['G:2 C G', 'G:2 D:2', 'G:2 C G', 'D:2 G:2', 'G:2 D G'] },
        { name: 'Strophe 2', lines: ['G:2 C G', 'G:2 D:2', 'G:2 C G', 'G:2 D G'] },
        { name: 'Refrain', lines: ['G:2 C G', 'G:2 D:2', 'G:2 C G', 'D:2 G:2', 'G:2 D G:2'] }
      ]
    },
    {
      id: 'country-boy-can-survive', title: 'A Country Boy Can Survive', artist: 'Hank Williams Jr.', group: 'Hank Williams Jr.', year: '1982', key: 'D', capo: 0,
      bpm: 75, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      tip: 'Im Original in Drop-D-Stimmung (tiefe E-Saite auf D). Hier in Normalstimmung, beim D bleibt die tiefe E-Saite still.',
      sections: [
        { name: 'Intro', lines: ['D Am7 F D'] },
        { name: 'Strophe 1', lines: ['D Am7 G D', 'D Am7 G D'] },
        { name: 'Strophe 2', lines: ['D Am7 G D', 'D Am7 G D', 'G A7 D', 'C G D'] },
        { name: 'Refrain', lines: ['G F C G', 'G F C G'] },
        { name: 'Strophe 3', lines: ['D Am7 G D', 'D Am7 G D', 'G A7 D', 'C G D'] },
        { name: 'Strophe 4', lines: ['D Am7 G D', 'D Am7 G D', 'G A7 D', 'C G D'] },
        { name: 'Refrain', lines: ['G F C G', 'G F C G'] },
        { name: 'Outro', lines: ['C G D', 'Am7 G D'] }
      ]
    },
    {
      id: 'old-habits', title: 'Old Habits', artist: 'Hank Williams Jr.', group: 'Hank Williams Jr.', year: '1980', key: 'D', capo: 0,
      bpm: 106, beats: 4, groove: 'ballad', pattern: 'h', approx: true,
      tip: 'Das D7 führt jedes Mal zum G. Gut, um Septakkorde zu üben.',
      sections: [
        { name: 'Intro', lines: ['D G A7 D'] },
        { name: 'Strophe 1', lines: ['D D7 G:2', 'A7:2 D:2', 'D D7 G:2', 'A7:2 D:2'] },
        { name: 'Strophe 2', lines: ['D D7 G:2', 'A7:2 D:2', 'D D7 G:2', 'A7:2 D:2'] },
        { name: 'Refrain', lines: ['G:2 D:2', 'A7:2 D D7', 'G:2 D:2', 'A7:2 D:2'] },
        { name: 'Zwischenspiel', lines: ['D D7 G:2', 'A7:2 D:2'] },
        { name: 'Refrain', lines: ['G:2 D:2', 'A7:2 D D7', 'G:2 D:2', 'A7:2 D:2'] },
        { name: 'Schluss', lines: ['A7:2 D:2'] }
      ]
    },
    {
      id: 'texas-women', title: 'Texas Women', artist: 'Hank Williams Jr.', group: 'Hank Williams Jr.', year: '1981', key: 'D → E', capo: 0,
      bpm: 74, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Vor der dritten Strophe geht es einen Ganzton hoch nach E, wie bei Amarillo by Morning.',
      sections: [
        { name: 'Intro', lines: ['D:2'] },
        { name: 'Strophe 1', lines: ['D A', 'D:1', 'G:1', 'D:h A:h D'] },
        { name: 'Refrain', lines: ['G:h D:h A:h D:h', 'G:h D:h E:h A:h', 'G:h D:h A:h D:h', 'G:h D:h C:h A:h D'] },
        { name: 'Strophe 2', lines: ['D A', 'D:1', 'G:1', 'D:h A:h D'] },
        { name: 'Refrain', lines: ['G:h D:h A:h D:h', 'G:h D:h E:h A:h', 'G:h D:h A:h D:h', 'G:h D:h C:h A:h D'] },
        { name: 'Tonartwechsel', lines: ['D:h E:h'] },
        { name: 'Strophe 3 (in E)', lines: ['E B', 'E:1', 'A:1', 'E:h B:h E'] },
        { name: 'Refrain (in E)', lines: ['A:h E:h B:h E:h', 'A:h E:h F#:h B:h', 'A:h E:h B:h E:h', 'A:h E:h G:h B:h E'] },
        { name: 'Outro', lines: ['A:h E:h B:h E:h', 'A:h E:h F#:h B:h', 'A:h E:h B:h E:h', 'A:h E:h D:h B:h E:2'] }
      ]
    },
    {
      id: 'dixie-on-my-mind', title: 'Dixie on My Mind', artist: 'Hank Williams Jr.', group: 'Hank Williams Jr.', year: '1981', key: 'D', capo: 0,
      bpm: 104, beats: 4, groove: 'train', pattern: 'q', approx: true,
      tip: 'Der Refrain endet mit F – G – D. Das F klingt fremd, genau das gibt den Southern-Rock-Sound.',
      sections: [
        { name: 'Intro', lines: ['D G D A'] },
        { name: 'Strophe 1', lines: ['D G D A', 'D G D:h A:h D', 'D G D A', 'D G D:h A:h D'] },
        { name: 'Refrain', lines: ['G D A:2', 'G D F:h G:h D', 'F:h G:h D'] },
        { name: 'Strophe 2', lines: ['D G D A', 'D G D:h A:h D', 'D G D A', 'D G D:h A:h D'] },
        { name: 'Refrain', lines: ['G D A:2', 'G D F:h G:h D', 'F:h G:h D'] },
        { name: 'Refrain', lines: ['G D A:2', 'G D F:h G:h D', 'F:h G:h D:2'] }
      ]
    },
    {
      id: 'if-heaven-aint-a-lot-like-dixie', title: "If Heaven Ain't a Lot Like Dixie", artist: 'Hank Williams Jr.', group: 'Hank Williams Jr.', year: '1982', key: 'F', capo: 0,
      bpm: 78, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      tip: 'Bb ist ein Barré-Griff. In den leichteren Stufen setzt der Trainer einen Kapo, dann geht es ohne Barré.',
      sections: [
        { name: 'Intro', lines: ['Bb C7 F:2'] },
        { name: 'Refrain', lines: ['F Bb C7 F', 'Bb C7 F:2', 'Bb:4', 'F C7 F:2'] },
        { name: 'Strophe', lines: ['F Bb C7 F', 'Bb C7 F:2', 'Bb:4', 'F C7 F:2'] },
        { name: 'Refrain', lines: ['F Bb C7 F', 'Bb C7 F:2', 'Bb:4', 'F C7 F:2'] },
        { name: 'Schluss', lines: ['Bb C7 F:2'] }
      ]
    },
    {
      id: 'all-my-rowdy-friends', title: 'All My Rowdy Friends Are Coming Over Tonight', artist: 'Hank Williams Jr.', group: 'Hank Williams Jr.', year: '1984', key: 'A', capo: 0,
      bpm: 145, beats: 4, groove: 'train', pattern: 'h', approx: true,
      tip: 'Ein Rock-’n’-Roll-Shuffle mit A7, D7 und E7. Im Original treibt dazu ein Riff, Bläser spielen die Einwürfe.',
      sections: [
        { name: 'Intro', lines: ['A7:4'] },
        { name: 'Strophe 1', lines: ['A7:4', 'A7:4', 'D7:2 A7:2', 'E7 D7 A7:2'] },
        { name: 'Refrain', lines: ['A7:4', 'D7:2 A7:2', 'E7:2 D7:2', 'A7:4'] },
        { name: 'Strophe 2', lines: ['A7:4', 'A7:4', 'D7:2 A7:2', 'E7 D7 A7:2'] },
        { name: 'Refrain', lines: ['A7:4', 'D7:2 A7:2', 'E7:2 D7:2', 'A7:4'] },
        { name: 'Solo', lines: ['A7:4', 'A7:4', 'D7:2 A7:2', 'E7 D7 A7:2'] },
        { name: 'Refrain', lines: ['A7:4', 'D7:2 A7:2', 'E7:2 D7:2', 'A7:4'] },
        { name: 'Schluss', lines: ['A7:2'] }
      ]
    },
    {
      id: 'born-to-boogie', title: 'Born to Boogie', artist: 'Hank Williams Jr.', group: 'Hank Williams Jr.', year: '1987', key: 'E', capo: 0,
      bpm: 89, beats: 4, groove: 'train', pattern: 'q', approx: true,
      tip: 'Ein schneller Boogie, hier im halben Tempo gezählt: Ein Takt hier sind zwei im Original. Strophe 5 steht einen Ganzton höher in F#.',
      sections: [
        { name: 'Intro', lines: ['E:2'] },
        { name: 'Strophe 1', lines: ['E:2', 'A E', 'B:h A:h E'] },
        { name: 'Strophe 2', lines: ['E:2', 'A E', 'B:h A:h E'] },
        { name: 'Strophe 3', lines: ['E:2', 'A E', 'B:h A:h E'] },
        { name: 'Strophe 4', lines: ['E:2', 'A E', 'B:h A:h F#'] },
        { name: 'Strophe 5 (in F#)', lines: ['F#:2', 'B F#', 'C#:h B:h C#:h B:h'] },
        { name: 'Solo (wieder in E)', lines: ['E:2', 'A E', 'F#:h B:h E'] },
        { name: 'Strophe 6', lines: ['E:2', 'A E', 'B:h A:h E'] },
        { name: 'Strophe 7', lines: ['E:2', 'A E', 'B:h A:h E'] },
        { name: 'Outro', lines: ['E A', 'E A', 'E F#:h B:h', 'E:2'] }
      ]
    },
    {
      id: 'tear-in-my-beer', title: "There's a Tear in My Beer", artist: 'Hank Williams Jr. & Hank Williams', group: 'Hank Williams Jr.', year: '1989', key: 'Db', capo: 1,
      bpm: 143, beats: 4, groove: 'two', pattern: 'bc', approx: true,
      tip: 'Ein Song von Hank Williams senior, 1989 als Duett mit seinem Sohn. Gleiche Tonart wie das Original (dort einen Halbton tiefer gestimmt, mit D-Griffen).',
      sections: [
        { name: 'Intro', lines: ['D7 G7 C:2'] },
        { name: 'Strophe 1', lines: ['C:4', 'G7:4', 'C:4', 'C:2 C7:2', 'F:2 C:2', 'D7:2 G7:2', 'C:4', 'D7 G7 C:2'] },
        { name: 'Strophe 2', lines: ['C:4', 'G7:4', 'C:4', 'C:2 C7:2', 'F:2 C:2', 'D7:2 G7:2', 'C:4', 'D7 G7 C:2'] },
        { name: 'Strophe 3', lines: ['C:4', 'G7:4', 'C:4', 'C:2 C7:2', 'F:2 C:2', 'D7:2 G7:2', 'C:4', 'D7 G7 C:2'] },
        { name: 'Schluss', lines: ['D7 G7 C:2'] }
      ]
    },
    // ---------- David Allan Coe (nur Akkorde, ohne Text; Tonart und Tempo wie im Original, Takte geschätzt) ----------
    {
      id: 'willie-waylon-and-me', title: 'Willie, Waylon and Me', artist: 'David Allan Coe', group: 'David Allan Coe', year: '1976', key: 'F → G', capo: 3,
      bpm: 115, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Kapo im 3. Bund. Die Strophen laufen über Em, G, D und A; vor dem Refrain geht es einen Ganzton hoch nach E.',
      sections: [
        { name: 'Intro', lines: ['Em:2'] },
        { name: 'Strophe 1', lines: ['Em G', 'D A', 'Em G', 'D A', 'Bm A', 'Bm A', 'G F#m', 'A:h G:h D'] },
        { name: 'Tonartwechsel', lines: ['E:2'] },
        { name: 'Refrain', lines: ['E:2', 'E B', 'E A', 'E:h B:h E'] },
        { name: 'Solo', lines: ['E:2', 'E B', 'E A', 'E:h B:h E'] },
        { name: 'Zurück nach D', lines: ['Em:2'] },
        { name: 'Strophe 2', lines: ['Em G', 'D A', 'Em G', 'D A', 'Bm A', 'Bm A', 'Bm F#m', 'A:h G:h D'] },
        { name: 'Tonartwechsel', lines: ['E:2'] },
        { name: 'Refrain', lines: ['E:2', 'E B', 'E A', 'E:h B:h E'] },
        { name: 'Solo', lines: ['E:2', 'E B', 'E A', 'E:h B:h E'] },
        { name: 'Zurück nach D', lines: ['Em:2'] },
        { name: 'Strophe 3', lines: ['Em G', 'D A', 'Em G', 'D A', 'Bm A', 'Bm A', 'G F#m', 'A:h G:h D'] }
      ]
    },
    {
      id: 'cocaine-carolina', title: 'Cocaine Carolina', artist: 'David Allan Coe', group: 'David Allan Coe', key: 'G', capo: 0,
      bpm: 90, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Drei Griffe: G, C und D. Die Strophe beginnt auf G, der Refrain auf C.',
      sections: [
        { name: 'Intro', lines: ['G C D G'] },
        { name: 'Strophe 1', lines: ['G C', 'D G', 'G C', 'D G'] },
        { name: 'Strophe 2', lines: ['C G', 'D G', 'C G', 'D G'] },
        { name: 'Refrain', lines: ['C G', 'D G', 'C G', 'D G'] },
        { name: 'Zwischenspiel', lines: ['G C', 'D G'] },
        { name: 'Strophe 3', lines: ['C G', 'D G', 'C G', 'D G'] },
        { name: 'Refrain', lines: ['C G', 'D G', 'C G', 'D G'] },
        { name: 'Schluss', lines: ['C G', 'D G'] }
      ]
    },
    {
      id: 'you-never-even-called-me', title: 'You Never Even Called Me by My Name', artist: 'David Allan Coe', group: 'David Allan Coe', year: '1975', key: 'C', capo: 0,
      bpm: 105, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Geschrieben von Steve Goodman und John Prine. Die gesprochenen Teile laufen nur über C und G.',
      sections: [
        { name: 'Intro', lines: ['C G C G'] },
        { name: 'Strophe 1', lines: ['C G:h C:h', 'F C', 'F C', 'G:h C:h G', 'C G:h C:h', 'G C', 'F C:h Am:h', 'D G'] },
        { name: 'Refrain', lines: ['F C', 'G C', 'F C', 'G:h C:h G'] },
        { name: 'Strophe 2', lines: ['C G:h C:h', 'F C', 'F C', 'G:h C:h G', 'C G:h C:h', 'G C', 'F C:h Am:h', 'D G'] },
        { name: 'Refrain', lines: ['F C', 'G C', 'F C', 'G:h C:h G'] },
        { name: 'Gesprochen', lines: ['C:2 G:2', 'G:2 C:2', 'G:2 C G', 'C'] },
        { name: 'Strophe 3', lines: ['C G:h C:h', 'G C', 'F C:h Am:h', 'D G'] },
        { name: 'Refrain', lines: ['F C', 'G C', 'F C', 'G:h C:h G'] },
        { name: 'Schluss', lines: ['C G C F', 'C G F C', 'F G C:2'] }
      ]
    },
    {
      id: 'the-ride', title: 'The Ride', artist: 'David Allan Coe', group: 'David Allan Coe', year: '1983', key: 'C', capo: 3,
      bpm: 89, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      tip: 'Kapo im 3. Bund, dann reichen A, C, D, G und E. Der Refrain beginnt mit G, D, A.',
      sections: [
        { name: 'Intro', lines: ['G D A:2', 'G D A:2'] },
        { name: 'Strophe 1', lines: ['A C', 'C:2', 'D A', 'A C', 'D A', 'A C', 'D A', 'A C', 'D A'] },
        { name: 'Refrain', lines: ['G D A:2', 'A:2', 'E:2', 'G D A:2', 'G D A:2'] },
        { name: 'Strophe 2', lines: ['A C', 'C:2', 'D A', 'A C', 'D A', 'A C', 'D A', 'A C', 'D A'] },
        { name: 'Refrain', lines: ['G D A:2', 'A:2', 'E:2', 'G D A:2', 'G D A:2'] },
        { name: 'Schluss', lines: ['G D A:2', 'G D A:2'] }
      ]
    },
    {
      id: 'longhaired-redneck', title: 'Longhaired Redneck', artist: 'David Allan Coe', group: 'David Allan Coe', year: '1976', key: 'G', capo: 0,
      bpm: 91, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Jede Strophe hat dieselben vier Zeilen. D/F# ist nur ein Basston zwischen G und Em, zur Not einfach D.',
      sections: [
        { name: 'Intro', lines: ['G:2'] },
        { name: 'Strophe 1', lines: ['C D G:2', 'G:2 C:2', 'C G D/F# Em', 'Am:2 D:2'] },
        { name: 'Strophe 2', lines: ['C D G:2', 'G:2 C:2', 'C G D/F# Em', 'Am:2 D:2'] },
        { name: 'Strophe 3', lines: ['C D G:2', 'G:2 C:2', 'C G D/F# Em', 'Am:2 D:2'] },
        { name: 'Refrain', lines: ['G:2 C:2', 'D G D:2', 'G:2 C:2', 'Am:2 D:2'] },
        { name: 'Strophe 4', lines: ['C D G:2', 'G:2 C:2', 'C G D/F# Em', 'Am:2 D:2'] },
        { name: 'Strophe 5', lines: ['C D G:2', 'G:2 C:2', 'C G D/F# Em', 'Am:2 D:2'] },
        { name: 'Refrain', lines: ['G:2 C:2', 'D G D:2', 'G:2 C:2', 'Am:2 D:2'] },
        { name: 'Schluss', lines: ['C D G:2', 'G:2 C:2'] }
      ]
    },
    {
      id: 'jack-daniels-if-you-please', title: "Jack Daniel's, If You Please", artist: 'David Allan Coe', group: 'David Allan Coe', year: '1978', key: 'D', capo: 0,
      bpm: 102, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Im Original beginnt der Refrain ohne Begleitung. Danach immer G, A7, D.',
      sections: [
        { name: 'Refrain', lines: ['G A7 D:2', 'G A7 D:2', 'G A7 D:2', 'G A7 D:2'] },
        { name: 'Strophe 1', lines: ['G A7 D:2', 'G A7 D:2', 'Bm G A7 D', 'G A7 D:2'] },
        { name: 'Refrain', lines: ['G A7 D:2', 'G A7 D:2', 'G A7 D:2', 'G A7 D:2'] },
        { name: 'Strophe 2', lines: ['G A7 D:2', 'G A7 D:2', 'Bm G A7 D', 'G A7 D:2'] },
        { name: 'Refrain', lines: ['G A7 D:2', 'G A7 D:2', 'G A7 D:2', 'G A7 D:2'] },
        { name: 'Schluss', lines: ['G A7 D:2'] }
      ]
    },
    {
      id: 'mona-lisa-lost-her-smile', title: 'Mona Lisa Lost Her Smile', artist: 'David Allan Coe', group: 'David Allan Coe', year: '1984', key: 'Bb', capo: 3,
      bpm: 94, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      tip: 'Kapo im 3. Bund. Fast alles ist G, Am, D und wieder G.',
      sections: [
        { name: 'Intro', lines: ['G Am D G', 'D G Am D', 'G C D G'] },
        { name: 'Strophe 1', lines: ['G Am', 'D G', 'G Am', 'D G', 'G Am', 'D G', 'G Am', 'D G'] },
        { name: 'Bridge', lines: ['G D Em:2', 'Am C D Bm', 'D:2 G:2'] },
        { name: 'Strophe 2', lines: ['G Am', 'D G', 'G Am', 'D G', 'G Am', 'D G', 'G Am', 'D G'] },
        { name: 'Zwischenspiel', lines: ['Am D G D', 'G Am D G'] },
        { name: 'Strophe 3', lines: ['G Am', 'D G', 'G Am', 'D G'] },
        { name: 'Schluss', lines: ['G Am D G', 'C D G:2'] }
      ]
    },
    // ---------- Klassiker ----------
    // Eddie Rabbitt und Glen Campbell (nur Akkorde, ohne Text; Tonart und Tempo wie im Original, Takte geschätzt)
    {
      id: 'drivin-my-life-away', title: "Drivin' My Life Away", artist: 'Eddie Rabbitt', group: 'Klassiker', year: '1980', key: 'E', capo: 0,
      bpm: 168, beats: 4, groove: 'two', pattern: 'h', approx: true,
      tip: 'Die Strophe bleibt lange auf E und wechselt erst am Zeilenende zu A. Im Refrain kommt D dazu, das gibt den Roadtrip-Sound.',
      sections: [
        { name: 'Intro', lines: ['E:4'] },
        { name: 'Strophe 1', lines: ['E:3 A', 'E:3 A', 'E:3 A', 'E:4'] },
        { name: 'Refrain', lines: ['E:2 D:2', 'A:2 E:2', 'E:2 D:2', 'A C#m A E'] },
        { name: 'Strophe 2', lines: ['E:3 A', 'E:3 A', 'E:3 A', 'E:4'] },
        { name: 'Refrain', lines: ['E:2 D:2', 'A:2 E:2', 'E:2 D:2', 'A C#m A E'] },
        { name: 'Bridge', lines: ['A:4', 'A:4', 'B:4', 'B:4'] },
        { name: 'Refrain', lines: ['E:2 D:2', 'A:2 E:2', 'E:2 D:2', 'A C#m A E'] },
        { name: 'Schluss', lines: ['E:2 D:2', 'A:2 E:2', 'E:2 D:2', 'A C#m A E'] }
      ]
    },
    {
      id: 'i-love-a-rainy-night', title: 'I Love a Rainy Night', artist: 'Eddie Rabbitt', group: 'Klassiker', year: '1980', key: 'C', capo: 0,
      bpm: 128, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'C, F, G und ein kurzes Am. Im Refrain kommen F und G als schnelle Zwischenschläge nach dem C.',
      sections: [
        { name: 'Intro', lines: ['C:4'] },
        { name: 'Strophe 1', lines: ['C:2 F C', 'C:2 F C', 'G Am:h G:h', 'F G'] },
        { name: 'Refrain', lines: ['C F:h G:h', 'C F:h G:h', 'C F:h G:h', 'C:2', 'F G'] },
        { name: 'Strophe 2', lines: ['C:2 F C', 'C:2 F C', 'G Am:h G:h', 'F G'] },
        { name: 'Refrain', lines: ['C F:h G:h', 'C F:h G:h', 'C F:h G:h', 'C:2', 'F G'] },
        { name: 'Zwischenspiel', lines: ['C F:h C:h', 'G:2', 'C F:h C:h', 'G:2'] },
        { name: 'Bridge', lines: ['G Am:h G:h', 'F G', 'C F:h G:h', 'C F:h G:h'] },
        { name: 'Refrain', lines: ['C F:h G:h', 'C F:h G:h', 'C F:h G:h', 'C:2', 'F G'] },
        { name: 'Schluss', lines: ['C F:h G:h x8'] }
      ]
    },
    {
      id: 'southern-nights', title: 'Southern Nights', artist: 'Glen Campbell', group: 'Klassiker', year: '1977', key: 'E', capo: 0,
      bpm: 95, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Geschrieben von Allen Toussaint. Das Original ist voller Septakkorde; die Stufe Leicht kommt mit einfachen Griffen aus.',
      sections: [
        { name: 'Intro', lines: ['A:h E:h F#7:h E:h', 'B:h A:h B7:h B7sus4:h'] },
        { name: 'Strophe 1', lines: ['E E C#7 F#7', 'A A B7 B7', 'G#m C#m F#m B7'] },
        { name: 'Strophe 2', lines: ['E E C#7 F#7', 'A A B7 B7', 'G#m C#m F#m:h B7:h E'] },
        { name: 'Refrain', lines: ['E E C#7 F#7', 'A A B7 B7', 'G#m C#m F#m B7'] },
        { name: 'Refrain', lines: ['E E C#7 F#7', 'A A B7 B7', 'G#m C#m F#m:h B7:h E'] },
        { name: 'Refrain', lines: ['E E C#7 F#7', 'A A B7 E'] },
        { name: 'Schluss', lines: ['A:h E:h F#7:h E:h', 'B:h A:h B7:h B7sus4:h', 'E:2'] }
      ]
    },
    {
      id: 'wagon-wheel', title: 'Wagon Wheel', artist: 'Old Crow Medicine Show', group: 'Klassiker', year: '2004', key: 'A', capo: 2, mix: true,
      bpm: 140, beats: 4, groove: 'train', pattern: 'q',
      sections: [
        { name: 'Intro', lines: ['G D Em C', 'G D C:2'] },
        { name: 'Strophe 1', lines: ['G D Em C', 'G D C:2', 'G D Em C', 'G D C:2'] },
        { name: 'Refrain', lines: ['G D Em C', 'G D C:2', 'G D Em C', 'G D C:2'] },
        { name: 'Zwischenspiel', lines: ['G D Em C', 'G D C:2'] },
        { name: 'Strophe 2', lines: ['G D Em C', 'G D C:2', 'G D Em C', 'G D C:2'] },
        { name: 'Refrain', lines: ['G D Em C', 'G D C:2', 'G D Em C', 'G D C:2'] }
      ]
    },
    {
      id: 'country-roads', title: 'Take Me Home, Country Roads', artist: 'John Denver', group: 'Klassiker', year: '1971', key: 'A', capo: 2,
      bpm: 82, beats: 4, groove: 'two', pattern: 'q',
      sections: [
        { name: 'Intro', lines: ['G:4'] },
        { name: 'Strophe 1', lines: ['G:2 Em:2', 'D:2 C G', 'G:2 Em:2', 'D:2 C G'] },
        { name: 'Refrain', lines: ['G:2 D:2', 'Em:2 C:2', 'G:2 D:2', 'C:2 G:2'] },
        { name: 'Strophe 2', lines: ['G:2 Em:2', 'D:2 C G', 'G:2 Em:2', 'D:2 C G'] },
        { name: 'Refrain', lines: ['G:2 D:2', 'Em:2 C:2', 'G:2 D:2', 'C:2 G:2'] },
        { name: 'Bridge', lines: ['Em D G:2', 'C G D:2', 'Em F C G', 'D:2 D7:2'] },
        { name: 'Refrain', lines: ['G:2 D:2', 'Em:2 C:2', 'G:2 D:2', 'C:2 G:2'] },
        { name: 'Outro', lines: ['D:2 G:2 x2'] }
      ]
    },
    {
      id: 'folsom-prison-blues', title: 'Folsom Prison Blues', artist: 'Johnny Cash', group: 'Klassiker', year: '1955', key: 'E', capo: 0,
      bpm: 112, beats: 4, groove: 'train', pattern: 'bc',
      tip: 'Der Boom-Chick-Klassiker: Basston, Schlag, Basston, Schlag.',
      sections: [
        { name: 'Intro', lines: ['E:4'] },
        { name: 'Strophe 1', lines: ['E:4', 'E:2 E7:2', 'A:2 E:2', 'B7:2 E:2'] },
        { name: 'Strophe 2', lines: ['E:4', 'E:2 E7:2', 'A:2 E:2', 'B7:2 E:2'] },
        { name: 'Solo', lines: ['E:4', 'E:2 E7:2', 'A:2 E:2', 'B7:2 E:2'] },
        { name: 'Strophe 3', lines: ['E:4', 'E:2 E7:2', 'A:2 E:2', 'B7:2 E:2'] },
        { name: 'Strophe 4', lines: ['E:4', 'E:2 E7:2', 'A:2 E:2', 'B7:2 E:2'] }
      ]
    },
    {
      id: 'tennessee-whiskey', title: 'Tennessee Whiskey', artist: 'Chris Stapleton', group: 'Klassiker', year: '2015', key: 'A', capo: 0, mix: true,
      bpm: 144, beats: 3, groove: 'waltz', pattern: 'w',
      tip: 'Nur zwei Akkorde. Das Original ist im 6/8-Takt; hier zählt jeder Takt drei Achtel.',
      sections: [
        { name: 'Intro', lines: ['A:4 Bm:4 x2'] },
        { name: 'Strophe 1', lines: ['A:4 Bm:4 x4'] },
        { name: 'Refrain', lines: ['A:4 Bm:4 x4'] },
        { name: 'Strophe 2', lines: ['A:4 Bm:4 x4'] },
        { name: 'Refrain', lines: ['A:4 Bm:4 x4'] },
        { name: 'Outro', lines: ['A:4 Bm:4', 'A:4'] }
      ]
    },
    // ---------- Country Mix: Songs aus deiner Spotify-Playlist (nur Akkorde, ohne Text) ----------
    {
      id: 'neon-moon', title: 'Neon Moon', artist: 'Brooks & Dunn', group: 'Country Mix', year: '1992', key: 'A', capo: 0,
      bpm: 102, beats: 4, groove: 'two', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['Asus2:4'] },
        { name: 'Strophe 1', lines: ['A:4', 'D:2 A:2'] },
        { name: 'Strophe 2', lines: ['A:4', 'D:2 A:2', 'E:2 D A'] },
        { name: 'Refrain', lines: ['D:2 E:2', 'D:2 E:2', 'D:2 E:2', 'A:4'] },
        { name: 'Solo', lines: ['A:4', 'D:2 A:2', 'E:2 D A'] },
        { name: 'Strophe 3', lines: ['A:4', 'D:2 A:2', 'E:2 D A'] },
        { name: 'Refrain', lines: ['D:2 E:2', 'D:2 E:2', 'D:2 E:2', 'A:4'] },
        { name: 'Outro', lines: ['Asus2:2 A:2'] }
      ]
    },
    {
      id: 'when-it-rains-it-pours', title: 'When It Rains It Pours', artist: 'Luke Combs', group: 'Country Mix', year: '2017', key: 'G', capo: 0,
      bpm: 128, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Im Original ist die Gitarre einen Halbton tiefer gestimmt. Zum Mitspielen mit der Aufnahme alle Saiten einen Halbton runter stimmen.',
      sections: [
        { name: 'Intro', lines: ['G Cadd9 G Cadd9'] },
        { name: 'Strophe 1', lines: ['G Cadd9 G Cadd9 x4', 'D:2 Cadd9:2'] },
        { name: 'Refrain', lines: ['G Cadd9 G Cadd9', 'G Cadd9 D:2', 'G Cadd9 G Cadd9', 'G Cadd9 D Cadd9', 'D:2 G Cadd9'] },
        { name: 'Strophe 2', lines: ['G Cadd9 G Cadd9 x4', 'D:2 Cadd9:2'] },
        { name: 'Refrain', lines: ['G Cadd9 G Cadd9', 'G Cadd9 D:2', 'G Cadd9 G Cadd9', 'G Cadd9 D Cadd9', 'D:2 G Cadd9'] },
        { name: 'Bridge', lines: ['Am7 Em7 C:2', 'Am7 Em7 C D'] },
        { name: 'Refrain', lines: ['G Cadd9 G Cadd9', 'G Cadd9 D:2', 'G Cadd9 G Cadd9', 'G Cadd9 D Cadd9', 'D:2 G Cadd9'] },
        { name: 'Outro', lines: ['D:2 G:2'] }
      ]
    },
    {
      id: 'something-in-the-orange', title: 'Something in the Orange', artist: 'Zach Bryan', group: 'Country Mix', year: '2022', key: 'Em', capo: 0,
      bpm: 108, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      tip: 'Im Original gezupft. Geschlagen klingt es mit denselben Griffen auch gut.',
      sections: [
        { name: 'Intro', lines: ['Em Cadd9 G', 'G D Em'] },
        { name: 'Strophe 1', lines: ['Em Cadd9 G', 'G D Em', 'Em Cadd9 G', 'G D Em'] },
        { name: 'Strophe 2', lines: ['Em Cadd9 G', 'G D Em', 'Em Cadd9 G', 'G D Em'] },
        { name: 'Refrain', lines: ['Cadd9 G', 'D Em', 'Cadd9:2', 'G D Em'] },
        { name: 'Zwischenspiel', lines: ['Cadd9 G D Em x2'] },
        { name: 'Strophe 3', lines: ['Em Cadd9 G', 'G D Em', 'Em Cadd9 G', 'G D Em'] },
        { name: 'Refrain', lines: ['Cadd9 G', 'D Em', 'Cadd9:2', 'G D Em'] },
        { name: 'Zwischenspiel', lines: ['Cadd9 G D Em x2'] },
        { name: 'Refrain', lines: ['Cadd9 G', 'D Em', 'Cadd9:2', 'G D Em'] },
        { name: 'Schluss', lines: ['Cadd9 G D Em', 'Cadd9 G D Em:2'] }
      ]
    },
    {
      id: 'a-bar-song', title: 'A Bar Song (Tipsy)', artist: 'Shaboozey', group: 'Country Mix', year: '2024', key: 'F#m', capo: 2,
      bpm: 81, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Der ganze Song ist eine Schleife aus vier Takten. Wenn die sitzt, kannst du alles.',
      sections: [
        { name: 'Intro', lines: ['Em G C G:h D:h'] },
        { name: 'Strophe 1', lines: ['Em G C G:h D:h x4'] },
        { name: 'Refrain', lines: ['Em G C G:h D:h x4'] },
        { name: 'Strophe 2', lines: ['Em G C G:h D:h x4'] },
        { name: 'Refrain', lines: ['Em G C G:h D:h x4'] },
        { name: 'Outro', lines: ['Em G C G:h D:h x2', 'Em:4'] }
      ]
    },
    {
      id: 'boot-scootin-boogie', title: "Boot Scootin' Boogie", artist: 'Brooks & Dunn', group: 'Country Mix', year: '1992', key: 'E', capo: 0,
      bpm: 131, beats: 4, groove: 'train', pattern: 'q', approx: true,
      tip: 'Ein Shuffle wie ein Blues in E: zwölf Takte, drei Akkorde.',
      sections: [
        { name: 'Intro', lines: ['E:4'] },
        { name: 'Strophe 1', lines: ['E:4', 'A:2 E:2', 'B A E:2'] },
        { name: 'Refrain', lines: ['A:2 E:2', 'A:2 E:2', 'B:2 E:2'] },
        { name: 'Strophe 2', lines: ['E:4', 'A:2 E:2', 'B A E:2'] },
        { name: 'Refrain', lines: ['A:2 E:2', 'A:2 E:2', 'B:2 E:2'] },
        { name: 'Solo', lines: ['E:4', 'A:2 E:2', 'B A E:2'] },
        { name: 'Refrain', lines: ['A:2 E:2', 'A:2 E:2', 'B:2 E:2'] },
        { name: 'Schluss', lines: ['B:2 E:2'] }
      ]
    },
    {
      id: 'i-remember-everything', title: 'I Remember Everything', artist: 'Zach Bryan & Kacey Musgraves', group: 'Country Mix', year: '2023', key: 'C', capo: 0,
      bpm: 78, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['Am G C G', 'Am G C:2', 'G:2 Am:2'] },
        { name: 'Strophe 1', lines: ['Am G C:2', 'C G Am:2', 'Am G C:2', 'C G Am:2'] },
        { name: 'Refrain', lines: ['F C G Am x2', 'F C G Am', 'F G C:2'] },
        { name: 'Strophe 2', lines: ['Am G C:2', 'C G Am:2', 'Am G C:2', 'C G Am:2'] },
        { name: 'Refrain', lines: ['F C G Am x2', 'F C G Am', 'F G C:2'] },
        { name: 'Strophe 3', lines: ['Am G C:2', 'C G Am:2', 'Am G C:2', 'C G Am:2'] },
        { name: 'Refrain', lines: ['F C G Am x2', 'F C G Am', 'F G C:2'] },
        { name: 'Outro', lines: ['Am G C:2', 'C G Am:2'] }
      ]
    },
    {
      id: 'white-horse', title: 'White Horse', artist: 'Chris Stapleton', group: 'Country Mix', year: '2023', key: 'C#m', capo: 4,
      bpm: 146, beats: 4, groove: 'two', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['Am:4'] },
        { name: 'Strophe 1', lines: ['F C G Am', 'F C G:2', 'F C G Am', 'F C G:2'] },
        { name: 'Refrain', lines: ['Am:2 G Am', 'F:2 C F', 'G:2 Am F', 'C F G:2', 'Am:4'] },
        { name: 'Strophe 2', lines: ['F C G Am', 'F C G:2', 'F C G Am', 'F C G:2'] },
        { name: 'Refrain', lines: ['Am:2 G Am', 'F:2 C F', 'G:2 Am F', 'C F G:2', 'Am:4'] },
        { name: 'Solo', lines: ['G Am F C', 'G:2 Am F', 'C:2 G:2'] },
        { name: 'Refrain', lines: ['Am:2 G Am', 'F:2 C F', 'G:2 Am F', 'C F G:2', 'Am:4'] },
        { name: 'Outro', lines: ['G Am F C x2', 'G Am:3'] }
      ]
    },
    {
      id: 'til-you-cant', title: "'Til You Can't", artist: 'Cody Johnson', group: 'Country Mix', year: '2021', key: 'Db', capo: 1,
      bpm: 82, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['C:4'] },
        { name: 'Strophe 1', lines: ['C:2 Am7:2', 'F C:3'] },
        { name: 'Refrain', lines: ['C F C Am7', 'D:2 C:2', 'F:4', 'C:4'] },
        { name: 'Strophe 2', lines: ['C:2 Am7:2', 'F C:3'] },
        { name: 'Refrain', lines: ['C F C Am7', 'D:2 C:2', 'F:4', 'C:4'] },
        { name: 'Bridge', lines: ['C:2 Am7 Am', 'F G C G'] },
        { name: 'Refrain', lines: ['C F C Am7', 'D:2 C:2', 'F:4', 'C:4'] },
        { name: 'Outro', lines: ['C F:3', 'F C'] }
      ]
    },
    {
      id: 'buy-dirt', title: 'Buy Dirt', artist: 'Jordan Davis & Luke Bryan', group: 'Country Mix', year: '2021', key: 'E', capo: 4,
      bpm: 87, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['C:4'] },
        { name: 'Strophe 1', lines: ['C G F C', 'C G F:2'] },
        { name: 'Refrain', lines: ['C G Am F x3', 'C:4'] },
        { name: 'Strophe 2', lines: ['C G C F', 'C G F:2'] },
        { name: 'Refrain', lines: ['C G Am F x2', 'Am G F C'] },
        { name: 'Bridge', lines: ['G:4'] },
        { name: 'Refrain', lines: ['C G Am F x3', 'C:4'] }
      ]
    },
    {
      id: 'shouldve-been-a-cowboy', title: "Should've Been a Cowboy", artist: 'Toby Keith', group: 'Country Mix', year: '1993', key: 'G', capo: 0,
      bpm: 132, beats: 4, groove: 'two', pattern: 'bc', approx: true,
      sections: [
        { name: 'Intro', lines: ['G D C D x2'] },
        { name: 'Strophe 1', lines: ['G D C D x4'] },
        { name: 'Refrain', lines: ['G D C D x4'] },
        { name: 'Strophe 2', lines: ['G D C D x4'] },
        { name: 'Refrain', lines: ['G D C D x4'] },
        { name: 'Solo', lines: ['G D C D x2'] },
        { name: 'Refrain', lines: ['G D C D x4'] },
        { name: 'Schluss', lines: ['G D C D', 'G:4'] }
      ]
    },
    {
      id: 'springsteen', title: 'Springsteen', artist: 'Eric Church', group: 'Country Mix', year: '2012', key: 'D', capo: 0,
      bpm: 104, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['D G D G'] },
        { name: 'Strophe 1', lines: ['D D G Bm:h A:h x2'] },
        { name: 'Strophe 2', lines: ['D D G Bm:h A:h x2', 'D G D G'] },
        { name: 'Refrain', lines: ['D A Bm G', 'D A Bm G', 'Em:2 D:2', 'D G D G'] },
        { name: 'Strophe 3', lines: ['D D G Bm:h A:h x2', 'D G D G'] },
        { name: 'Refrain', lines: ['D A Bm G', 'D A Bm G', 'Em:2 D:2', 'D G D G'] },
        { name: 'Bridge', lines: ['Bm A D G', 'Em:2 A:2'] },
        { name: 'Refrain', lines: ['D A Bm G', 'D A Bm G', 'Em:2 D:2', 'D G D G'] }
      ]
    },
    {
      id: 'wondering-why', title: 'Wondering Why', artist: 'The Red Clay Strays', group: 'Country Mix', year: '2022', key: 'E', capo: 0,
      bpm: 150, beats: 4, groove: 'two', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['E:2 F#m:2', 'A B E B'] },
        { name: 'Strophe 1', lines: ['E:2 F#m:2', 'A B E B', 'E:2 F#m:2', 'A B E B'] },
        { name: 'Strophe 2', lines: ['E:2 F#m:2', 'A B E B', 'E:2 F#m:2', 'A B E B'] },
        { name: 'Refrain', lines: ['E:2 F#m:2', 'A B E B x2'] },
        { name: 'Strophe 3', lines: ['E:2 F#m:2', 'A B E B', 'E:2 F#m:2', 'A B E B'] },
        { name: 'Refrain', lines: ['E:2 F#m:2', 'A B E B x2'] },
        { name: 'Bridge', lines: ['A:2 B:2', 'E:2 F#m:2', 'A:2 B:2'] },
        { name: 'Refrain', lines: ['E:2 F#m:2', 'A B E B x2'] },
        { name: 'Refrain', lines: ['E:2 F#m:2', 'A B E:2'] }
      ]
    },
    {
      id: 'heartache-medication', title: 'Heartache Medication', artist: 'Jon Pardi', group: 'Country Mix', year: '2019', key: 'A', capo: 2,
      bpm: 95, beats: 4, groove: 'two', pattern: 'bc', approx: true,
      sections: [
        { name: 'Intro', lines: ['G:2 Am7 D'] },
        { name: 'Strophe 1', lines: ['G:4', 'Am7 D Am7 D', 'G:4', 'Am7 D G:2'] },
        { name: 'Refrain', lines: ['G:2 Am7 D', 'Am7 D Am7 D', 'G:2 Am7 D'] },
        { name: 'Strophe 2', lines: ['G:4', 'Am7 D Am7 D', 'G:4', 'Am7 D G:2'] },
        { name: 'Refrain', lines: ['G:2 Am7 D', 'Am7 D Am7 D', 'G:2 Am7 D'] },
        { name: 'Bridge', lines: ['Am7 D Am7 D'] },
        { name: 'Refrain', lines: ['G:2 Am7 D', 'Am7 D Am7 D', 'G:2 Am7 D'] },
        { name: 'Outro', lines: ['G Am7 D G', 'Am7 D G:2'] }
      ]
    },
    {
      id: 'broken-window-serenade', title: 'Broken Window Serenade', artist: 'Whiskey Myers', group: 'Country Mix', year: '', key: 'Em', capo: 0,
      bpm: 75, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      tip: 'Nur zwei Griffe, Cadd9 und Em. Ideal, um den Anschlag sauber zu bekommen.',
      sections: [
        { name: 'Intro', lines: ['Cadd9:2 Em:2 x2'] },
        { name: 'Strophe 1', lines: ['Cadd9:2 Em:2 x4'] },
        { name: 'Refrain', lines: ['Cadd9:2 Em:2 x4'] },
        { name: 'Strophe 2', lines: ['Cadd9:2 Em:2 x4'] },
        { name: 'Refrain', lines: ['Cadd9:2 Em:2 x4'] },
        { name: 'Solo', lines: ['Cadd9:2 Em:2 x2'] },
        { name: 'Refrain', lines: ['Cadd9:2 Em:2 x4'] },
        { name: 'Schluss', lines: ['Cadd9:2 Em:2'] }
      ]
    },
    {
      id: 'fall-in-love', title: 'Fall in Love', artist: 'Bailey Zimmerman', group: 'Country Mix', year: '2022', key: 'A', capo: 2,
      bpm: 136, beats: 4, groove: 'two', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['Am C G D x2'] },
        { name: 'Strophe 1', lines: ['Am C G D x4'] },
        { name: 'Refrain', lines: ['C G D Em', 'C G D Em', 'C G D Am', 'Am C G D'] },
        { name: 'Strophe 2', lines: ['Am C G D x4'] },
        { name: 'Refrain', lines: ['C G D Em', 'C G D Em', 'C G D Am', 'Am C G D'] },
        { name: 'Zwischenspiel', lines: ['Am C G D x2'] },
        { name: 'Refrain', lines: ['C G D Em', 'C G D Em', 'C G D Am', 'Am C G D'] },
        { name: 'Outro', lines: ['Am C G D', 'Am:4'] }
      ]
    },
    {
      id: 'tennessee-orange', title: 'Tennessee Orange', artist: 'Megan Moroney', group: 'Country Mix', year: '2022', key: 'A', capo: 2,
      bpm: 156, beats: 3, groove: 'waltz', pattern: 'q', approx: true,
      tip: 'Ein Walzer: eins-zwei-drei, Betonung auf der Eins.',
      sections: [
        { name: 'Intro', lines: ['G:2 Em:2'] },
        { name: 'Strophe 1', lines: ['G:2 Em:2', 'Am:2 C:2', 'G:2 Em:2', 'Am:2 C:2'] },
        { name: 'Strophe 2', lines: ['G:2 Em:2', 'Am:2 C:2', 'Am:2 G:2', 'C:4'] },
        { name: 'Refrain', lines: ['G D Em C', 'G D Em7 Em', 'C Am C Am', 'D:2 G:2'] },
        { name: 'Strophe 3', lines: ['G:2 Em:2', 'Am:2 C:2', 'Am:2 G:2', 'C:4'] },
        { name: 'Refrain', lines: ['G D Em C', 'G D Em7 Em', 'C Am C Am', 'D:2 G:2'] },
        { name: 'Zwischenspiel', lines: ['G D Em C x2'] },
        { name: 'Refrain', lines: ['G D Em C', 'G D Em7 Em', 'C Am C Am', 'D:2 G:2'] },
        { name: 'Outro', lines: ['Am D G:2', 'D Em C D', 'G:4'] }
      ]
    },
    {
      id: 'next-thing-you-know', title: 'Next Thing You Know', artist: 'Jordan Davis', group: 'Country Mix', year: '2022', key: 'F', capo: 3,
      bpm: 139, beats: 4, groove: 'two', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['D Bm7 A G'] },
        { name: 'Strophe 1', lines: ['G D Bm D', 'G D Bm A', 'G:4'] },
        { name: 'Refrain', lines: ['D:2 Bm7 A', 'G:2 D:2', 'Bm7 A G:2', 'D Bm G:2'] },
        { name: 'Strophe 2', lines: ['D Bm A G', 'D Bm A G'] },
        { name: 'Refrain', lines: ['D:2 Bm7 A', 'G:2 D:2', 'Bm7 A G:2', 'D Bm G:2'] },
        { name: 'Bridge', lines: ['G D:2 Bm7', 'A G:3'] },
        { name: 'Refrain', lines: ['D:2 Bm7 A', 'G:2 D:2', 'Bm7 A G:2', 'D Bm G:2'] },
        { name: 'Outro', lines: ['D:2 Bm7 A', 'G D Bm G', 'D Bm:3'] }
      ]
    },
    {
      id: 'country-girl', title: 'Country Girl (Shake It for Me)', artist: 'Luke Bryan', group: 'Country Mix', year: '2011', key: 'Em', capo: 0,
      bpm: 106, beats: 4, groove: 'two', pattern: 'q', approx: true,
      tip: 'Im Original Powerchords aus Grundton und Quinte. Auf der Nylongitarre klingen die vollen Griffe besser.',
      sections: [
        { name: 'Intro', lines: ['Em G D Em x2'] },
        { name: 'Strophe 1', lines: ['Em G D Em x4'] },
        { name: 'Refrain', lines: ['Em G A Em x4'] },
        { name: 'Strophe 2', lines: ['Em G D Em x4'] },
        { name: 'Refrain', lines: ['Em G A Em x4'] },
        { name: 'Solo', lines: ['Em G D Em x2'] },
        { name: 'Refrain', lines: ['Em G A Em x4'] },
        { name: 'Schluss', lines: ['Em:4'] }
      ]
    },
    {
      id: 'where-the-wild-things-are', title: 'Where the Wild Things Are', artist: 'Luke Combs', group: 'Country Mix', year: '2023', key: 'Eb', capo: 1,
      bpm: 117, beats: 4, groove: 'two', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['D:4'] },
        { name: 'Strophe 1', lines: ['D G G D', 'D G G D', 'Bm G D:2', 'G:2 A D'] },
        { name: 'Strophe 2', lines: ['D G G D', 'D G G D', 'Bm G D:2', 'G:2 A D'] },
        { name: 'Refrain', lines: ['Bm G D A', 'Bm G D A', 'G D Em:2', 'A:2 D:2'] },
        { name: 'Strophe 3', lines: ['D G G D', 'D G G D', 'Bm G D:2', 'G:2 A D'] },
        { name: 'Refrain', lines: ['Bm G D A', 'Bm G D A', 'G D Em:2', 'A:2 D:2'] },
        { name: 'Bridge', lines: ['G F#m Em A x2'] },
        { name: 'Refrain', lines: ['Bm G D A', 'Bm G D A', 'G D Em:2', 'A:2 D:2'] },
        { name: 'Outro', lines: ['A:2 D:2'] }
      ]
    },
    {
      id: 'worst-way', title: 'Worst Way', artist: 'Riley Green', group: 'Country Mix', year: '2024', key: 'G#m', capo: 4,
      bpm: 80, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      tip: 'Im Original Am, F, C, G mit einen Halbton tiefer gestimmter Gitarre. Mit Kapo 4 und diesen Griffen klingt es genauso.',
      sections: [
        { name: 'Intro', lines: ['Em C G D x2'] },
        { name: 'Strophe 1', lines: ['Em C G D x4'] },
        { name: 'Refrain', lines: ['Em C G D x4'] },
        { name: 'Strophe 2', lines: ['Em C G D x4'] },
        { name: 'Refrain', lines: ['Em C G D x4'] },
        { name: 'Bridge', lines: ['Em C G D x2'] },
        { name: 'Refrain', lines: ['Em C G D x4'] },
        { name: 'Outro', lines: ['Em C G D', 'Em:4'] }
      ]
    },
    {
      id: 'pretty-little-poison', title: 'Pretty Little Poison', artist: 'Warren Zeiders', group: 'Country Mix', year: '2023', key: 'Em', capo: 0,
      bpm: 112, beats: 3, groove: 'waltz', pattern: 'q', approx: true,
      tip: 'Im Original einen Halbton tiefer gestimmt. Zum Mitspielen mit der Aufnahme alle Saiten einen Halbton runter stimmen.',
      sections: [
        { name: 'Intro', lines: ['Em:2 G:2 D:2 A:2'] },
        { name: 'Strophe 1', lines: ['Em:2 G:2 D:2 A:2 x2'] },
        { name: 'Refrain', lines: ['Em:2 G:2 D:2 A:2 x2'] },
        { name: 'Strophe 2', lines: ['Em:2 G:2 D:2 A:2 x2'] },
        { name: 'Refrain', lines: ['Em:2 G:2 D:2 A:2 x2'] },
        { name: 'Bridge', lines: ['Em:2 G:2 D:2 A:2 x2'] },
        { name: 'Refrain', lines: ['Em:2 G:2 D:2 A:2 x2'] },
        { name: 'Outro', lines: ['Em:2 G:2 D:2 A:2', 'Em:4'] }
      ]
    },
    {
      id: 'better-me-for-you', title: 'Better Me for You (Brown Eyes)', artist: 'Max McNown', group: 'Country Mix', year: '2024', key: 'C', capo: 0,
      bpm: 76, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['Am C G:2'] },
        { name: 'Strophe 1', lines: ['Am C G:2 x4'] },
        { name: 'Refrain', lines: ['F C G Am x2'] },
        { name: 'Strophe 2', lines: ['Am C G:2 x4'] },
        { name: 'Refrain', lines: ['F C G Am x2'] },
        { name: 'Bridge', lines: ['Dm Am C G x2'] },
        { name: 'Refrain', lines: ['F C G Am x2'] },
        { name: 'Outro', lines: ['F C G Am', 'F C G:2'] }
      ]
    },
    {
      id: 'choosin-texas', title: "Choosin' Texas", artist: 'Ella Langley', group: 'Country Mix', year: '2025', key: 'Db', capo: 1,
      bpm: 112, beats: 4, groove: 'ballad', pattern: 'q', approx: true,
      sections: [
        { name: 'Intro', lines: ['Dm C Dm F', 'C:4'] },
        { name: 'Strophe 1', lines: ['Dm C Dm C', 'Dm C F C x2'] },
        { name: 'Refrain', lines: ['F C G Am', 'F G C:2', 'Dm C Dm C'] },
        { name: 'Strophe 2', lines: ['Dm C Dm C', 'Dm C F C x2'] },
        { name: 'Refrain', lines: ['F C G Am', 'F G C:2', 'Dm C Dm C'] },
        { name: 'Bridge', lines: ['Am F C G x2'] },
        { name: 'Refrain', lines: ['F C G Am', 'F G C:2', 'Dm C Dm C'] },
        { name: 'Outro', lines: ['Dm C Dm F', 'C:4'] }
      ]
    },
    // ---------- Traditionals (gemeinfrei) ----------
    {
      id: 'down-in-the-valley', title: 'Down in the Valley', artist: 'Traditional', group: 'Traditionals', year: '19. Jh.', key: 'G', bpm: 100, beats: 3, groove: 'waltz', pattern: 'q', level: 1,
      sections: [{ name: 'Strophe', bars: ['G', 'G', 'G', 'D', 'D', 'D', 'D', 'G'] }], form: [0, 0, 0, 0]
    },
    {
      id: 'clementine', title: 'Oh My Darling, Clementine', artist: 'Traditional', group: 'Traditionals', year: '1884', key: 'G', bpm: 112, beats: 3, groove: 'waltz', pattern: 'q', level: 1,
      sections: [{ name: 'Refrain', bars: ['G', 'G', 'G', 'D', 'D', 'G', 'D', 'G'] }], form: [0, 0, 0, 0]
    },
    {
      id: 'tom-dooley', title: 'Tom Dooley', artist: 'Traditional', group: 'Traditionals', year: '19. Jh.', key: 'G', bpm: 104, beats: 4, groove: 'two', pattern: 'bc',
      sections: [{ name: 'Refrain', lines: ['G G G D7', 'D7 D7 D7 G'] }, { name: 'Strophe', lines: ['G G G D7', 'D7 D7 D7 G'] }], form: [0, 1, 0, 1, 0]
    },
    {
      id: 'red-river-valley', title: 'Red River Valley', artist: 'Traditional', group: 'Traditionals', year: '1870er', key: 'G', bpm: 96, beats: 4, groove: 'two', pattern: 'h', level: 1,
      sections: [{ name: 'Strophe', bars: ['G', 'G', 'G', 'D', 'D', 'D', 'D', 'G', 'G', 'G', 'C', 'C', 'G', 'D', 'G', 'G'] }], form: [0, 0]
    },
    {
      id: 'will-the-circle', title: 'Will the Circle Be Unbroken', artist: 'Habershon & Gabriel', group: 'Traditionals', year: '1907', key: 'G', bpm: 100, beats: 4, groove: 'two', pattern: 'h', level: 1,
      sections: [{ name: 'Refrain', bars: ['G', 'G', 'G', 'G', 'C', 'C', 'G', 'G', 'G', 'G', 'G', 'G', 'D', 'D', 'G', 'G'] }], form: [0, 0]
    },
    {
      id: 'amazing-grace', title: 'Amazing Grace', artist: 'Traditional', group: 'Traditionals', year: '1779/1835', key: 'G', bpm: 84, beats: 3, groove: 'waltz', pattern: 'q', level: 1,
      sections: [{ name: 'Strophe', bars: ['G', 'G', 'C', 'G', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'G', 'G', 'D', 'G', 'G'] }], form: [0, 0]
    },
    {
      id: 'shell-be-coming', title: "She'll Be Coming 'Round the Mountain", artist: 'Traditional', group: 'Traditionals', year: 'um 1900', key: 'G', bpm: 112, beats: 4, groove: 'two', pattern: 'h', level: 1,
      sections: [{ name: 'Strophe', bars: ['G', 'G', 'G', 'G', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'C', 'G', 'D', 'G', 'G'] }], form: [0, 0]
    },
    {
      id: 'saints', title: 'When the Saints Go Marching In', artist: 'Traditional', group: 'Traditionals', year: 'um 1900', key: 'G', bpm: 120, beats: 4, groove: 'two', pattern: 'q',
      sections: [{ name: 'Strophe', lines: ['G G G G', 'G G D7 D7', 'G G7 C C', 'G D7 G G'] }], form: [0, 0, 0]
    },
    {
      id: 'swing-low', title: 'Swing Low, Sweet Chariot', artist: 'Traditional (Spiritual)', group: 'Traditionals', year: '19. Jh.', key: 'G', bpm: 80, beats: 4, groove: 'ballad', pattern: 'h',
      sections: [{ name: 'Refrain', lines: ['G C:h G:h', 'G D7', 'G C:h G:h', 'G D7:h G:h'] }], form: [0, 0, 0]
    },
    {
      id: 'banks-of-the-ohio', title: 'Banks of the Ohio', artist: 'Traditional', group: 'Traditionals', year: '19. Jh.', key: 'G', bpm: 92, beats: 4, groove: 'ballad', pattern: 'h',
      sections: [{ name: 'Strophe', lines: ['G G D7 D7', 'D7 D7 G G'] }, { name: 'Refrain', lines: ['G G7 C C', 'G D7 G G'] }], form: [0, 1, 0, 1]
    },
    {
      id: 'oh-susanna', title: 'Oh! Susanna', artist: 'Stephen Foster', group: 'Traditionals', year: '1848', key: 'G', bpm: 116, beats: 4, groove: 'two', pattern: 'bc',
      sections: [{ name: 'Strophe', lines: ['G G G D7', 'G G D7 G', 'G G G D7', 'G G D7 G'] }, { name: 'Refrain', lines: ['C C G G', 'G G D7 D7', 'G G G D7', 'G G D7 G'] }], form: [0, 1, 0, 1]
    },
    {
      id: 'keep-on-the-sunny-side', title: 'Keep on the Sunny Side', artist: 'Blenkhorn & Entwisle', group: 'Traditionals', year: '1899', key: 'G', bpm: 108, beats: 4, groove: 'two', pattern: 'bc', level: 2,
      sections: [{ name: 'Refrain', bars: ['G', 'G', 'C', 'G', 'G', 'G', 'D', 'D', 'G', 'G', 'C', 'G', 'G', 'D', 'G', 'G'] }], form: [0, 0]
    },
    {
      id: 'wabash-cannonball', title: 'Wabash Cannonball', artist: 'Traditional', group: 'Traditionals', year: '1904', key: 'G', bpm: 116, beats: 4, groove: 'train', pattern: 'bc', level: 2,
      sections: [{ name: 'Strophe', bars: ['G', 'G', 'C', 'C', 'D', 'D', 'G', 'G', 'G', 'G', 'C', 'C', 'D', 'D', 'G', 'G'] }], form: [0, 0]
    },
    // ---------- Übungsgrooves ----------
    {
      id: 'groove-a', title: 'Übung: Two-Step in A', artist: 'Übungsgroove', group: 'Übungen', year: '', key: 'A', bpm: 92, beats: 4, groove: 'two', pattern: 'bc', level: 2,
      sections: [{ name: 'Runde', bars: ['A', 'A', 'D', 'D', 'E', 'E', 'A', 'A', 'A', 'A', 'D', 'D', 'A', 'E', 'A', 'A'] }], form: [0, 0]
    },
    {
      id: 'groove-e', title: 'Übung: Boom-Chick in E', artist: 'Übungsgroove', group: 'Übungen', year: '', key: 'E', bpm: 96, beats: 4, groove: 'train', pattern: 'bc', level: 2,
      sections: [{ name: 'Runde', bars: ['E', 'E', 'E', 'E', 'A', 'A', 'E', 'E', 'B7', 'B7', 'E', 'E', 'B7', 'B7', 'E', 'E'] }], form: [0, 0]
    },
    {
      id: 'groove-am', title: 'Übung: Moll-Ballade', artist: 'Übungsgroove', group: 'Übungen', year: '', key: 'Am', bpm: 76, beats: 4, groove: 'ballad', pattern: 'q', level: 2,
      sections: [{ name: 'Runde', bars: ['Am', 'Am', 'C', 'C', 'G', 'G', 'D', 'D', 'Am', 'Am', 'C', 'G', 'D', 'D', 'Am', 'Am'] }], form: [0, 0]
    }
  ];
  const GROUPS = ['Country Mix', 'Tyler Childers', 'George Strait', 'Randy Travis', 'Hank Williams Jr.', 'David Allan Coe', 'Klassiker', 'Traditionals', 'Übungen'];

  // Anschlagsmuster: Schläge relativ zum Takt (in Zählzeiten). b = Basston erwartet, s = Schlag
  const PATTERNS = {
    w: { name: 'Ein Schlag pro Takt', hits: beats => [{ at: 0, k: 's' }] },
    h: { name: 'Halbe (1 und 3)', hits: beats => beats === 3 ? [{ at: 0, k: 's' }] : [{ at: 0, k: 's' }, { at: 2, k: 's' }] },
    q: { name: 'Viertel', hits: beats => Array.from({ length: beats }, (_, i) => ({ at: i, k: 's' })) },
    bc: { name: 'Boom-Chick', hits: beats => beats === 3 ? [{ at: 0, k: 'b' }, { at: 1, k: 's' }, { at: 2, k: 's' }] : [{ at: 0, k: 'b' }, { at: 1, k: 's' }, { at: 2, k: 'b' }, { at: 3, k: 's' }] },
    // Leichtere Fassungen auf dem Weg dorthin: halb so viele Schläge, oder die letzte Zählzeit bleibt frei zum Umgreifen
    bc2: { name: 'Boom-Chick in Zeitlupe', hits: beats => [{ at: 0, k: 'b' }, { at: beats === 3 ? 1 : 2, k: 's' }] },
    bcl: { name: 'Boom-Chick mit Luft', hits: beats => beats === 3 ? [{ at: 0, k: 'b' }, { at: 1, k: 's' }] : [{ at: 0, k: 'b' }, { at: 1, k: 's' }, { at: 2, k: 'b' }] },
    // Mit Aufschlägen: dir 'up' = von unten nach oben (Pfeil hoch im Laufband)
    du: { name: 'Ab-Auf in Achteln', hits: beats => Array.from({ length: beats * 2 }, (_, i) => ({ at: i / 2, k: 's', dir: i % 2 ? 'up' : 'down' })) },
    ddu: { name: 'Ab, Ab-Auf', hits: beats => beats === 3
      ? [{ at: 0, k: 's', dir: 'down' }, { at: 1, k: 's', dir: 'down' }, { at: 1.5, k: 's', dir: 'up' }, { at: 2, k: 's', dir: 'down' }]
      : [{ at: 0, k: 's', dir: 'down' }, { at: 1, k: 's', dir: 'down' }, { at: 1.5, k: 's', dir: 'up' }, { at: 2, k: 's', dir: 'down' }, { at: 3, k: 's', dir: 'down' }, { at: 3.5, k: 's', dir: 'up' }] },
    folk: { name: 'Folk-Schlag', hits: beats => beats === 3
      ? [{ at: 0, k: 's', dir: 'down' }, { at: 1, k: 's', dir: 'down' }, { at: 1.5, k: 's', dir: 'up' }, { at: 2, k: 's', dir: 'down' }, { at: 2.5, k: 's', dir: 'up' }]
      : [{ at: 0, k: 's', dir: 'down' }, { at: 1, k: 's', dir: 'down' }, { at: 1.5, k: 's', dir: 'up' }, { at: 2.5, k: 's', dir: 'up' }, { at: 3, k: 's', dir: 'down' }, { at: 3.5, k: 's', dir: 'up' }] }
  };

  const api = { LEVELS, SONGS, PATTERNS, GROUPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GTData = api;
})(typeof self !== 'undefined' ? self : this);
