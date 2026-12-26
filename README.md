# GuitarPal

GuitarPal ist ein Gitarrentrainer für Country, der übers Mikrofon zuhört, ähnlich wie Yousician oder Simply Guitar, aber ohne Abo. Er läuft als Web-App im Browser und kann auf iPhone und iPad zum Home-Bildschirm hinzugefügt werden.

**App:** https://appdev1504.github.io/gitarren-trainer/

Auf iPhone oder iPad in Safari öffnen, dann **Teilen › Zum Home-Bildschirm**. Danach startet der Trainer wie eine App und läuft auch offline.

## Neu in v0.20: Country-Anschlag mit Band

- **Vormachen, nachmachen.** Der Weg mit neun Schritten aus v0.18 ist weg. Jetzt läuft eine Runde wie ein kleines Stück: GuitarPal spielt zwei Takte vor, dann bist du dran, mit Schlagzeug und Bass, ein bis zwei Minuten lang. Beim ersten Mal übernimmst du erst nur den Boom, dann nur den Chick, dann beides.
- **Eine Bewegung statt zwei:** Der Daumen (oder das Plektrum) geht immer nach unten, erst über die dicken Saiten, dann über die dünnen. Eine einzelne Saite muss anfangs niemand treffen.
- **Fünf Stufen, alle offen:** Dick und dünn, Mit Griffwechsel, Eine Basssaite, Mit Rückschlag, Wechselbass. Geübt wird mit Griffen, die schon sitzen; „Griff“ wechselt durch.
- **Gezeigt auf den sechs Saiten** wie im Laufband: rote Balken für die dicken, blaue für die dünnen Saiten, ein Punkt für die einzelne Basssaite. Umrisse spielt GuitarPal, gefüllte Balken du. Die gezeichnete Hand hat dieselbe Lage (tiefe E-Saite unten), so wie man auf die eigene Hand schaut.
- **Nichts hält an:** Das Mikrofon lobt und zählt mit, sperrt aber nichts. Danach gibt es einen Vorschlag (etwas schneller, ruhiger, nächste Stufe oder gleich ein Song), spätestens nach der dritten Runde gilt eine Stufe als geschafft. Das Tempo lässt sich mitten im Spiel ändern.
- **Im Song:** Der Bonus Country-Anschlag beginnt mit „Dick und dünn“ und endet mit der einzelnen Basssaite. Songs mit Boom-Chick im Original werden bis zur Stufe „Eine Basssaite“ mit dicken und dünnen Saiten gespielt.
- **Über dem YouTube-Video:** In den Einstellungen des Videos lässt sich der Anschlag einblenden (Einfach, Dick und dünn, Boom-Chick).
- Der Stand aus v0.18 wird übernommen: Was dort geschafft war, ist es auch hier. Beim Zusammenführen zweier Geräte gilt je Stufe der bessere Stand.
- Geprüft mit einem virtuellen Spieler aus erzeugten Nylonklängen, Band und App-Gitarre über den nachgebildeten Lautsprecher: 84 bis 98 % der Schläge erkannt, auch wenn die Band am Mikrofon fast so laut ist wie die Gitarre. Spielt niemand, zählt die App keinen einzigen Schlag. Mit echter Gitarre am iPhone ist es noch nicht gemessen.

## v0.19: Jedes YouTube-Video geht

- **Link einfügen, Video einmal laufen lassen, fertig.** GuitarPal hört die Akkorde aus dem Video selbst heraus. Bis v0.18 wurde die Akkordfolge aus dem Song-Blatt an die Aufnahme gelegt; stimmte das Blatt nicht, lehnte die App das richtige Original ab. Jetzt gilt, was im Video zu hören ist, und kein Link wird mehr abgelehnt.
  - Das Song-Blatt hilft nur noch bei den Namen der Griffe, beim Kapo und beim Tempo. Liegt es daneben, zählt das Gehörte: Bei bis zu 10 % falschem Tempo fand das Programm in 14 echten Aufnahmen fast immer das richtige.
  - Takt (3/4 oder 4/4), Tempo, Taktanfänge und Kapo kommen aus der Aufnahme. Ist es mit Kapo leichter, sagt die App, wie es klingt. „Ohne Kapo spielen“ steht unter „Ändern“.
  - Wird das Video früher geschlossen, bleibt gespeichert, was bis dahin zu hören war.
- **Song aus YouTube** (Seite „Songs“): Aus jedem Video wird ein eigener Song mit Stufen, Song-Weg und Band. Titel und Interpret schlägt die App aus dem Videotitel vor.
- **Wie es funktioniert:** Ein Akkord-Netz (BTC, Park u. a., ISMIR 2019) läuft im Hintergrund auf dem Gerät. Es wird beim ersten Mal geladen (3 MB) und dann behalten. Der Ton verlässt das Gerät nicht und wird nicht gespeichert.
  - Gemessen an 14 frei lizenzierten Aufnahmen mit nachgebildetem Handy-Klang, verglichen mit dem Original-Netz an der sauberen Datei: im Mittel zu 80 % der Zeit derselbe Akkord, bei Songs mit Band und Gesang meist 81 bis 96 %, bei zwei untypischen Stücken nur 29 und 54 %. Ohne Song-Blatt ist es fast gleich (80 %). Am iPhone mit echtem YouTube-Ton ist es noch nicht gemessen.
- **Old Habits** läuft jetzt im Dreivierteltakt, wie im Original.
- **Entfallen:** „Nur zuhören und Takte anpassen“ (`src/align.js`). Angepasste Taktlängen und Videos aus v0.17 und v0.18 funktionieren weiter.

## v0.18: Country-Anschlag in kleinen Schritten, Videos ohne Mittippen

- **Eigener Weg für die Anschlaghand** (Karte auf der Kurs-Seite, Kachel unter Werkzeuge): neun Schritte zu zwei bis vier Minuten.
  1. Boom: nur der Daumen, eine Saite, ohne Griff. 2. Chick: nur die Finger. 3. Beides ohne Takt, die App wartet. 4. In Zeitlupe, ein Schlag alle zwei Zählzeiten. 5. Boom-Chick im Takt auf Em. 6. Andere Griffe, andere Basssaite. 7. Mit Griffwechsel, die 4 davor ist frei zum Umgreifen. 8. Erster Song. 9. Wechselbass.
  - Eine gezeichnete Hand macht die Bewegung vor, die Punkte darunter zeigen Reihenfolge und Basssaite. Geübt wird nur mit Griffen, die schon sitzen, und mit dem Wechsel, der am leichtesten fällt.
  - Ist eine Hand-Bewegung noch neu, spielt die App die andere dazu. Ein Anschlag startet die Übung, damit beide Hände an der Gitarre bleiben.
- **Tempo-Leiter:** Eine gute Runde macht die nächste etwas schneller, eine schwache etwas langsamer, nie unter 40 BPM. Beim nächsten Mal geht es knapp unter dem besten sauberen Tempo weiter. Ein Schritt ist mit dem Zieltempo geschafft, spätestens aber beim dritten Mal. Danach gibt es „Auf Tempo“ bis 96 BPM und weiter.
- **Jeden Tag eine kurze Runde im Training**, erst der nächste Schritt, später die Tempo-Leiter.
- **Bass oder Schlag?** GuitarPal hört, ob beim Boom nur die eine Saite klingt, nennt eine falsche Saite beim Namen und gibt nach der Übung einen Tipp zu dem, was am meisten bremst.
  - Gemessen an Griffen, zusammengesetzt aus 1.629 echten Nylontönen: Basston 99,8 % erkannt, Schlag 99,4 %, Schlag als Bass durchgewinkt 6 %, falsche Saite 97 % gemeldet. Noch nicht an einem echten iPhone gemessen.
- **In Songs:** Der Bonus Country-Anschlag hat drei Stufen (Zeitlupe, dein Tempo, wie auf der Bühne) und richtet sich nach dem eigenen Tempo. Songs mit Boom-Chick im Original werden mit Schlägen auf 1 und 3 gespielt, bis Schritt 7 geschafft ist. Die Lektion „Boom-Chick“ nutzt dieselben Übungen.
- **YouTube: Link einfügen, Video starten, fertig.** Beim ersten Abspielen hört GuitarPal mit, zeigt nach einigen Sekunden die passenden Akkorde und speichert den Abgleich am Ende des Videos. Ab dem zweiten Mal bleibt das Mikrofon aus. Mittippen gibt es nur noch als Ausweg unter „Ändern“.
  - Passt eine Aufnahme nur ungefähr, legt die App die Akkorde grob über das Video und lässt das Song-Blatt unverändert. Passt sie gar nicht oder erlaubt der Kanal kein Einbetten, sagt die App das und fragt nach einem anderen Link.
  - Gemessen nur an simulierten Band-Aufnahmen: Alle 44 rasten ein, im Mittel elf Sekunden nach dem ersten Akkord, danach stimmt der angezeigte Akkord zu 88 % (schwere Aufnahmen 82 %). Am Ende gespeichert: 40 genau, 4 grob. Der genaue Abgleich läuft im Hintergrund (Web Worker).
- **Kleinigkeiten:** Fortschrittsbalken in Lektionen auch im Querformat sichtbar.
- Fortschritt bleibt erhalten, geprüft mit acht echten alten Versionen (v0.6 bis v0.17) und 60 beschädigten Ständen.

## v0.17: Fortschritt gesichert, Training, das zählt, nur deine Griffe

- **Fortschritt sichern.**
  - Vor jedem Update legt die App von selbst eine genaue Kopie des alten Stands an, ebenso vor dem Laden einer Sicherung, vor „Kurs von vorn beginnen“ und wenn ein Stand beschädigt ist. Unter „Ich“ › Frühere Stände geht es dorthin zurück.
  - „Als Datei sichern“ schreibt den ganzen Stand in eine Datei für iCloud, „Dateien“ oder AirDrop. „Sicherung laden“ zeigt beide Stände nebeneinander und führt sie zusammen: von Lektionen, Sternen und Bestwerten bleibt jeweils das Beste, Übungszeit und XP von iPhone und iPad werden addiert. Dieselbe Datei zweimal zu laden zählt nichts doppelt.
  - Läuft die App nur im Safari-Tab, erklärt sie, wie sie samt Fortschritt auf den Home-Bildschirm kommt. Safari kann die Daten einer Webseite löschen, die man sieben Tage nicht nutzt; die App auf dem Home-Bildschirm ist davon nicht betroffen.
  - Kann eine Seite nicht angezeigt werden, erscheint eine Notfallseite mit „Fortschritt als Datei sichern“ und „Frühere Stände“ statt eines leeren Bildschirms.
  - Geprüft mit sieben echten alten Versionen (v0.6 bis v0.16) und 60 zufällig beschädigten Ständen: Nichts ging verloren.
- **Das Training füllt das Tagesziel:** Stimmen, Wiederholen, die nächsten Schritte im Lernpfad (höchstens eine Lektion mit neuen Griffen pro Tag) und zum Schluss ein Song nur mit deinen Griffen. Ist ein Block schneller vorbei als geschätzt, kommt noch einer dazu. Ein ganz geschafftes Training zählt immer als Übetag, auch wenn die Minuten nicht ganz reichen. Die Tagesaufgaben sind dafür weg.
- **Stimm-Check:** sechs Saiten nacheinander mit klarer Ansage („29 Cent zu tief, Wirbel etwas fester“), als erster Block im Training. Beim Üben schätzt die App aus jedem Griff die Stimmung der leeren Saiten und meldet sich, wenn eine zweimal hintereinander mehr als 28 Cent daneben liegt. Bei erzeugten Griffen mit einer um 35 oder 50 Cent verstimmten Saite wurden alle gefunden. An 1.964 echten Anschlägen gestimmter Gitarren: einzeln 3,4 % Fehlalarm, zweimal hintereinander 0,2 %.
- **Nur deine Griffe:** Griffe, die du noch nicht kannst, spielt die App, den Rest spielst du. Die App wählt die Stufe, auf der du am meisten selbst spielst, und sagt am Ende, wie viel das war und welche Griffe noch fehlen. Angeboten wird jeder Song, den du mindestens zur Hälfte selbst spielen kannst.
- **Klang-Check überall:** auch beim Griffwechsel, im Warte-Modus und im Takt mit Band. Im Ergebnis steht, welche Saite bei welchem Griff stumpf klang, mit einem Knopf zum Üben. Mit beigemischtem Schlagzeug (−12, −6, 0 dB): 95,5, 92,5 und 89,4 % der stummen Saiten erkannt, zweimal hintereinander 0,4, 0,4 und 1,3 % Fehlalarm.
- **„Das war richtig“:** Überhört die App einen richtigen Griff, tippst du darauf. Der Anschlag zählt, und die letzten 1,5 Sekunden Klang bleiben als Aufnahme auf dem Gerät (höchstens 60). Unter „Ich“ lassen sie sich als ZIP teilen oder löschen. Damit lässt sich die Erkennung an deiner Gitarre verbessern.
- **Bonus-Etappe Country-Anschlag** nach jedem Song-Weg, je nach Groove Boom-Chick, Ab-Auf oder Folk mit 80 % Tempo. Im Laufband steht, welche Basssaite auf 1 und 3 dran ist. Die Etappe zählt nicht für „gemeistert“, an begonnenen Song-Wegen ändert sich nichts.
- **Takte am Original:** Bei 62 der 82 Songs sind die Taktlängen geschätzt. Läuft das Original im Video der App oder auf einem anderen Gerät, hört GuitarPal zu, legt die bekannte Akkordfolge an die Aufnahme und schlägt korrigierte Taktlängen vor. Danach laufen die Akkorde synchron zum Video, ohne Mittippen. Sterne bleiben, Zurücksetzen geht jederzeit.
  - Gemessen nur an simulierten Band-Aufnahmen, nicht an den echten Songs: richtige Dauern 72 → 94 %, unter schweren Bedingungen (lauter Gesang, Hall, Rauschen) 72 → 87 %. Ein falscher Song wurde in 1 von 216 Fällen angenommen. Passt es nicht, sagt die App das und ändert nichts.
- **Kleinigkeiten:** Die Startseite rechnet schneller als in v0.16. Quer steht der Startknopf neben der Überschrift. Meldungen erscheinen oben, damit sie keine Knöpfe verdecken.

## v0.16: David Allan Coe, Eddie Rabbitt, Southern Nights

- **Neue Gruppe David Allan Coe** mit sieben Songs (nur Akkorde, ohne Text; Tonart und Tempo wie im Original, Takte geschätzt): Willie, Waylon and Me (F → G, Kapo 3, 115 BPM, mit Tonartwechsel vor dem Refrain), Cocaine Carolina (G, 90 BPM), You Never Even Called Me by My Name (C, 105 BPM), The Ride (C, Kapo 3, 89 BPM), Longhaired Redneck (G, 91 BPM), Jack Daniel's, If You Please (D, 102 BPM) und Mona Lisa Lost Her Smile (B♭, Kapo 3, 94 BPM). Coe zählt jetzt zu den Lieblings-Interpreten, deren Songs die App bevorzugt vorschlägt.
- **Unter Klassiker:** Drivin' My Life Away (E, 168 BPM) und I Love a Rainy Night (C, 128 BPM) von Eddie Rabbitt, Southern Nights von Glen Campbell (E, 95 BPM, geschrieben von Allen Toussaint).
- **Zwei neue Song-Stationen:** Cocaine Carolina (Leicht: G, C, D) nach der Lektion „G – C – D“, Drivin' My Life Away (Leicht: D, G, C, Bm7, A mit Kapo 2) nach Bm7. Der Pfad hat jetzt 28 Song-Stationen, die Bibliothek 82 Songs.

## v0.15: Mehr George Strait

- **Acht neue Songs von George Strait** (nur Akkorde, ohne Text; Tonart und Tempo wie im Original, Takte geschätzt): I Just Want to Dance with You (C, 114 BPM), Troubadour (B, Kapo 4, 68 BPM), Ocean Front Property (D, 156 BPM), Write This Down (A♭, Kapo 1, 124 BPM), Unwound (B♭, Kapo 1, 139 BPM), Love Without End, Amen (D → E, 88 BPM), Carrying Your Love with Me (B♭, Kapo 3, 138 BPM) und Heartland (E♭, Kapo 1, 157 BPM). Jeder Song hat seine Stufen (Einstieg, Leicht, Mittel, Original) und einen Song-Weg. Zusammen mit Amarillo by Morning, Check Yes or No, All My Ex's Live in Texas und The Chair sind es zwölf Strait-Songs.
- **Drei neue Song-Stationen im Lernpfad:** Troubadour (Einstieg: Mini-G, Em, Mini-C) gleich nach Mini-C, Unwound (Leicht: A, E, D) nach E-Dur, I Just Want to Dance with You (Leicht: C, G, Fmaj7) nach Fmaj7. Damit hat der Pfad 26 Song-Stationen.

## v0.14: Songs im Lernpfad, Tempo, Klang-Check, Einmessen

- **Langsamerer Lernpfad mit Songs dazwischen.** Ein neuer Griff pro Lektion: Volles G, dann D, dann C. Septakkorde, F und Bm sind auf je zwei Lektionen verteilt (D7, dann A7 und E7; Fmaj7, dann F; Bm7, dann Bm). Zwischen den Lektionen stehen 23 Song-Stationen mit genau den Griffen, die gerade dran sind, z. B. Lady May (Einstieg) nach Mini-G und Mini-D, Broken Window Serenade nach Mini-C, Whiskey Bent and Hell Bound und Something in the Orange nach G, C und D. Eine Station gilt als geschafft, wenn der Song langsam im Takt sitzt (Song-Weg-Etappe „Langsam im Takt“). Die Lektion danach ist bis dahin gesperrt, lässt sich aber trotzdem öffnen.
- **„Weiter“ führt direkt zum Song.** Am Ende einer Lektion zeigt die App den nächsten Schritt; ist es ein Song, startet „Weiter zum Song“ gleich die nächste offene Etappe. Nach „Langsam im Takt“ geht „Weiter im Lernpfad“ zur nächsten Lektion. Heute zeigt die Song-Station als nächsten Schritt.
- **Festigen.** Bringt die nächste Lektion neue Griffe und dauert ein bekannter Wechsel im Schnitt noch länger als 2,5 s (oder die letzte Song-Station hatte weniger als zwei Sterne), schiebt die App einen Song nur mit bekannten Griffen ein, möglichst mit dem wackligen Wechsel. Höchstens einen pro Lektion.
- **Griffwechsel in drei Runden:** in Ruhe, dann zügiger mit Zielzeit aus der ersten Runde, dann aus dem Kopf ohne Griffbild (nach 5 s Hänger blendet es sich wieder ein). Dazwischen eine kurze Pause mit der Zeit pro Wechsel. In Song-Wegen zwei Runden.
- **Klang-Check:** Nach jedem erkannten Griff schätzt die App, wie laut jede Saite klingt (Halbton-Profil kurz nach dem Anschlag, alle Saiten mit ihren Obertönen gemeinsam per NNLS). Klingt dieselbe Saite zweimal hintereinander stumpf, markiert die App sie rot im Griffbild und sagt, welcher Finger fester drücken oder steiler stehen soll. Gemessen an 590 echten sauberen Griffen: einzeln 9,3 % Fehlalarm, zweimal hintereinander 0,5 %. Erzeugte Griffe mit stummer, prüfbarer Saite: 96 % erkannt. Fehlt durch die stumme Saite die Terz (etwa die hohe e-Saite bei D), erkennt die App den Griff gar nicht erst und sagt wie bisher, welche Saite kaum klingt. Saiten, deren Ton auf einem Oberton einer tieferen liegt, und die tiefe E- und A-Saite prüft der Check nicht.
- **Tempo-Knopf** oben rechts in jedem Song: Schnellwahl 50 bis 100 %, ±5 %, die App merkt sich das Tempo pro Song. In Song-Weg-Etappen zählt ein Durchgang unter dem Etappen-Tempo als Übungsrunde, danach schlägt die App das nächste Tempo vor.
- **Gitarre einmessen** (Werkzeuge und „Ich“): zwei Sekunden Ruhe, jede leere Saite einmal (Stimmung, mit Hinweis, wenn eine Saite abweicht), dann jeder Griff, den man schon kann, dreimal. Der eigene Klang zählt danach bei der Erkennung mit. An echten Aufnahmen (vier Gitarren, zwei Räume, je drei Anschläge eingemessen): erkannt 94,4 → 95,5 %, im Spiel-Modus 86 → 90 % der Analysefenster, Fehlalarme unverändert 0,2 %.

## v0.13: Auf anderem Gerät von vorn beginnen

- **Auf anderem Gerät öffnen** (unter „Ich“ › Geräte und Daten): Die App zeigt einen QR-Code und den Link dazu. Mit der Kamera des iPads scannen, oder auf dem iPhone „Link senden“ und per AirDrop schicken. Auf dem anderen Gerät beginnt der Kurs bei null: Lektion 1, keine Sterne, nichts freigeschaltet, mit der Einführung samt Mikrofon-Freigabe. Der Fortschritt auf dem ersten Gerät bleibt, wie er ist.
- **Alter Stand auf dem anderen Gerät:** Öffnet der Link ein Gerät, auf dem schon geübt wurde, fragt die App: „Kurs von vorn beginnen?“ oder „Weitermachen“. Vorher lässt sich der alte Stand sichern (kopieren). Der Zusatz `?start=neu` verschwindet sofort aus der Adresse, damit er nicht im Lesezeichen auf dem Home-Bildschirm landet und bei jedem Start fragt.
- **Kurs von vorn beginnen** geht auch direkt auf jedem Gerät, ebenfalls unter „Ich“. Gelöscht werden Lektionen, Sterne, Song-Wege, Wiederholungen, Streak, Statistik und Abzeichen. Einstellungen (Latenz, Erkennung, Ansicht, Tagesziel) und eigene Songs mit ihren YouTube-Verknüpfungen bleiben, beides lässt sich abwählen. Das ersetzt „Alles zurücksetzen“.
- **Den eigenen Stand mitnehmen** statt neu anfangen geht wie bisher mit „Fortschritt kopieren“ und „Fortschritt einfügen“.
- **Behoben:** Ein Neustart konnte alten Fortschritt zurückbringen, weil der Speicher Grundeinstellungen mit dem laufenden Stand teilte. Jetzt beginnt jeder Neustart mit einer frischen Kopie.
- Den QR-Code erzeugt die App selbst (`src/qr.js`, ohne fremde Bibliothek). Getestet ist er mit dem QR-Leser von OpenCV, für Adressen bis 213 Zeichen.

## Neu in v0.12: Hank Williams Jr.

- **Zehn Songs von Hank Williams Jr.** in einer eigenen Gruppe: Family Tradition, Whiskey Bent and Hell Bound, A Country Boy Can Survive, Old Habits, Texas Women, Dixie on My Mind, If Heaven Ain't a Lot Like Dixie, All My Rowdy Friends Are Coming Over Tonight, Born to Boogie und There's a Tear in My Beer, das Duett mit Hank Williams senior. Gespeichert sind wie bei allen Songs nur Akkorde, Teile, Tonart, Kapo und Tempo, kein Text. Die Abläufe sind aus mehreren Akkordseiten zusammengestellt und als ungefähr markiert, Tonart und Tempo entsprechen dem Original.
- **Jeder Song in Stufen von Einstieg bis Original.** If Heaven Ain't a Lot Like Dixie steht im Original in F mit Bb, in Leicht spielst du mit Kapo 3 D, G und A. There's a Tear in My Beer klingt mit Kapo 1 und C-Griffen wie das Original (dort einen Halbton tiefer gestimmt). Born to Boogie ist im halben Tempo gezählt.
- **Im Lernpfad:** Whiskey Bent and Hell Bound geht nach „G – C – D“ in Level 1 auf, Old Habits nach den Septakkorden und Family Tradition nach „B7 und die Tonart E“ in Level 2.
- **Neuigkeiten:** Der Hinweis auf „Heute“ fasst alles zusammen, was seit dem letzten Wegklicken neu ist, mit Knöpfen zu den Hank-Songs und zum Latenz-Messen.
- **Genauere Hinweise:** Klingt ein Griff klar nach einem anderen Akkord, nennt die App diesen Akkord, statt einen einzelnen Ton zu bemängeln. „Klingt nach Moll statt Dur“ kommt nur noch, wenn die falsche Terz wirklich zu hören ist.

## Neu in v0.11: Genauere Erkennung und Timing-Anzeige

- **Mit echten Gitarren gemessen:** Bisher wurde die Erkennung nur mit Klängen aus dem Rechner geprüft. Jetzt laufen zwei öffentliche Datensätze mit echten Aufnahmen durch genau den Code der App:
  - 2.000 Akkorde (A, Am, Bm, C, D, Dm, E, Em, F, G; vier Gitarren, je zur Hälfte im schalltoten und im lauten Raum): erkannt 94,4 % statt 88,2 %, im Spiel-Modus stimmt das Urteil in 86,6 % statt 72,4 % der Momente. Fehlalarme (falscher Griff als richtig gezählt) bleiben bei 0,2 %. Auch mit 30 Cent verstimmter Gitarre (94,5 %, vorher 87,3 %) und mit Metronom-Klicks im Mikro (94,2 %, vorher 87,7 %) bleibt die Erkennung auf diesem Niveau.
  - 1.685 Einzeltöne einer Konzertgitarre: 96,9 % erkannt, 0,8 % Fehlalarme. Auch schnarrende oder gedämpfte Töne werden zu 93,4 % erkannt.
  - Echte Anschläge zählt die App jetzt zu 94 % statt 86,5 %. Metronom-Klicks und Schlagzeug lösen weiterhin keinen Anschlag aus.
- **Was sich an der Erkennung geändert hat:**
  - Der Griff-Check wertet erst aus, wenn der harte Anschlag vorbei ist (etwa 0,2 s). Dessen Obertöne klangen sonst wie eine falsche Terz. Erkannt ist ein Griff trotzdem im Mittel nach 0,3 s.
  - Ein Griff zählt nur, wenn seine prägenden Töne hörbar mitklingen: die Terz, bei G7 auch die Septime. Grundton und Quinte allein reichen nicht. Dafür verdrängt ein Teilgriff wie der Powerchord den vollen Griff nicht mehr, nur weil die Terz etwas leiser ist.
  - Einzeltöne werden seltener eine Oktave zu hoch oder zu tief gehört. Die App prüft dafür, welche Obertöne wirklich klingen.
- **Hinweis auf die Saite:** Fehlt ein Ton im Griff, sagt die App, wo: „Fast! Nur der Ton auf der G-Saite klingt kaum. Drück den Zeigefinger im 1. Bund fester, direkt hinter dem Bundstäbchen.“ Bei einer leeren Saite heißt es, die Finger steiler zu stellen. Klingt ein Dur-Griff nach Moll, sagt die App auch das.
- **Timing-Anzeige beim Mitspielen:**
  - Unter dem Laufband zeigt eine Leiste nach jedem Anschlag, wo er lag: links zu früh, in der Mitte genau, rechts zu spät. Grün heißt genau (bis 75 ms daneben), gelb knapp daneben (bis 170 ms), rot verpasst. Die letzten acht Anschläge bleiben als Punkte stehen, der neueste ist größer.
  - Darüber steht „Genau!“ oder zum Beispiel „Zu spät · 90 ms“.
  - Im Laufband markiert ein Strich jeden gehörten Anschlag, verbunden mit dem Pfeil, der gemeint war.
  - Im Ergebnis steht, wie viele Anschläge zu früh, genau und zu spät waren, dazu ein Tipp, ob du eher hetzt oder schleppst. Liegen die Anschläge fast immer gleich weit daneben, liegt es meist an der Verzögerung von Lautsprecher oder Mikrofon. Dann führt ein Knopf direkt zu „Latenz messen“, ebenso solange die Latenz noch nie gemessen wurde.
  - Knapp verspätete Anschläge (bis 170 ms) zählen jetzt zuverlässig, statt als verpasst zu gelten.
- **Kleinigkeiten:** Auf dem iPhone SE quer passt das Tagestraining samt Startknopf auf den Schirm. Im Querformat steht der Ergebnis-Titel neben den Sternen, damit die Timing-Auswertung ohne Scrollen sichtbar ist.

## Neu in v0.10: Effektiver üben

- **Wiederholen mit System:** Jeder Griff und jeder Wechsel, den du übst, steht auf einer von fünf Stufen: Wackelt, Klappt oft, Wird sicher, Sitzt, Sicher. Was sitzt, kommt seltener dran (nach 1, 2, 4, 7 und 14 Tagen), was hakt, schon morgen wieder. Fällige Wiederholungen sind der erste Block im Tagestraining. Die App bewertet selbst: bei Wechseln das Tempo gegen ein Ziel pro Stufe (von 4 s bis 1,6 s), bei Griffen, wie schnell sie sauber klangen. Was du schon geübt hast, wird übernommen.
- **Griffe aus dem Kopf:** Beim Wiederholen ist das Griffbild verschwommen. Du greifst aus dem Gedächtnis, das festigt den Griff mehr als Abschauen. „Griffbild zeigen“ hilft, wenn es nicht klappt.
- **Meine Griffe** (unter Ich und Werkzeuge): alle Griffe und Wechsel mit Stufe, Durchschnitt, Bestwert und nächster Wiederholung. Ein Tipp auf einen Griff startet den Griff-Test, ein Tipp auf einen Wechsel das Training dazu.
- **Wechsel-Tipps:** Bei jedem Wechsel steht, welche Finger liegen bleiben, welche nur rutschen und wohin der Rest wandert. Bei C → Am zum Beispiel: „Zeige- und Mittelfinger bleiben liegen. Nur der Ringfinger wandert auf die G-Saite, 2. Bund.“ Im Griffbild sind die Ankerfinger eingekreist (durchgezogen: liegen lassen, gestrichelt: rutschen). Gibt es keinen Anker, sagt der Tipp, mit welchem Finger du anfängst. Die Tipps stehen im Wechsel-Training, in den Lektionen, im Warte-Modus und im Ergebnis bei „Hier hakt es noch“.
- **Ab- und Aufschläge:** Neu sind die Anschläge „Ab-Auf in Achteln“, „Ab, Ab-Auf“ und der Folk-Schlag (Ab, Ab-Auf, Auf-Ab-Auf), dazu die Lektionen „Ab und Auf“ (Level 1) und „Der Folk-Schlag“ (Level 2). Pfeile im Laufband zeigen ▼ runter und ▲ hoch, die Begleitgitarre spielt Aufschläge nur auf den dünnen Saiten.
  - Die App hört an der Stelle, an der ein Aufschlag kommen soll, gezielt nach. Metronom-Klicks zählen dabei nicht.
  - Ein überhörter Aufschlag ist kein Fehler und reißt keine Serie. Wer die Aufschläge ganz auslässt, bekommt in den Rhythmus-Übungen höchstens zwei Sterne und den Hinweis, die Hand auch nach oben durchschwingen zu lassen.
  - Im Ergebnis steht, wie viele Aufschläge die App gehört hat.
- **Erst anhören:** Jeder Song-Weg beginnt mit der Etappe „Anhören“. Die Gitarre spielt vor, du schaust mit, wann welcher Griff kommt. Bereits begonnene Song-Wege springen nicht zurück. Auch die ersten Songs in Level 0 und die neuen Anschläge fangen mit Anhören an.
- **Auswertung pro Griff:** Nach dem Spielen zeigt das Ergebnis die Trefferquote jedes Griffs in Rot, Gelb oder Grün. Ein Tipp darauf öffnet den Griff zum Üben. Die Quoten fließen ins Wiederholen ein.
- **Tagesbilanz:** Am Ende des Tagestrainings steht, was heute besser geworden ist: schnellere Wechsel, neue Griffe und Griffe, die jetzt sicherer sitzen.
- **Querformat und Kleinigkeiten:**
  - Auf dem Handy quer stehen die Blöcke des Tagestrainings nebeneinander. In Ergebnis-Fenstern bleiben die Knöpfe immer sichtbar.
  - In der Griff-Übung passen Rückmeldung und Hilfe gleichzeitig auf den Schirm, die Song-Seite ist auch auf dem iPhone SE quer zweispaltig.
  - Nach einer stummen Phase des Mikrofons (Start oder Unterbrechung) stellt sich die Erkennung schneller wieder auf das Raumrauschen ein.

## Neu in v0.9: Sanfter Einstieg für absolute Anfänger

- **Level 0 „Erste Schritte“** steht jetzt vor Level 1: neun kurze Lektionen mit je 4 bis 5 Minuten. Gitarre halten und mit dem Daumen anschlagen, stimmen, die sechs Saiten, im Takt anschlagen mit leeren Saiten, Fingernummern und Bundstäbchen, dann Em, Mini-G, Mini-D und Mini-C. Dazwischen kommen zwei erste Songs (Down in the Valley, Will the Circle Be Unbroken). Danach gehen Tom Dooley und Something in the Orange als Song-Wege auf. Einen Einstufungstest gibt es nicht, der Kurs beginnt bei null.
- **Mini-Griffe:** G, C, D, Am, E, A und G7 als Teil des vollen Griffs, mit einem oder zwei Fingern und meist nur auf den vier dünnen Saiten. In Griffbild und Laufband heißen sie Mini-G usw. In der Griff-Bibliothek haben sie einen eigenen Abschnitt, im Wechsel-Training sind sie wählbar. Spielst du beim Mini-Griff den vollen Griff, zählt das auch.
- **Neue Stufe „Einstieg“** vor Leicht, für alle Songs: Mini-Griffe, ein Schlag pro Takt, 85 % Tempo. Der Kapo sitzt dort, wo möglichst viele Mini-Griffe passen. Nach Level 0 gehen damit 22 der 51 Songs, darunter Feathered Indians, Lady May, Wagon Wheel, Something in the Orange und A Bar Song. Die App schlägt Einstieg vor, solange G, C und D noch nicht als volle Griffe sitzen.
- **Level 1 „Volle Griffe“** baut darauf auf: Aus Mini-G, Mini-C und Mini-D werden Finger für Finger die vollen Griffe, dann folgen zwei und vier Schläge pro Takt und die beiden Songs mit vollen Griffen. Die Basstöne stehen jetzt am Anfang von Level 2, direkt vor Boom-Chick. Bisheriger Fortschritt wird übernommen.
- **Griff-Check Saite für Saite:** Du hältst den Griff und zupfst jede Saite einzeln. Die App sagt, welche Saite nicht sauber klingt und warum: Sie klingt leer (der Finger drückt nicht), gedämpft (ein Finger berührt sie), im falschen Bund, eine leere Saite wird gedrückt, oder du hast eine andere Saite erwischt. Den Check gibt es in den Lektionen, bei jedem Griff in der Bibliothek und als Knopf in jeder Griff-Übung.
- **Hilfe statt Frust:**
  - Klappt ein Griff nach drei Versuchen oder einer halben Minute nicht, erscheinen ein Tipp zum Griff, der Griff-Check, „Erkennung lockerer“ und „Später üben“.
  - Hinweise sagen genauer, was los ist, zum Beispiel „Nur die vier dünnen Saiten anschlagen“ oder „Für Mini-C: Zeigefinger auf die B-Saite, 1. Bund“. Hängt ein Wechsel lange, kommt ein ruhiger Tipp.
  - Nach einem schwachen Durchgang im Takt bietet die Lektion „Langsamer (90 %)“ an. Ist der nächste Durchgang besser, steht das im Ergebnis, etwa „Besser als eben: +22 %“.
  - Reicht es für eine Etappe im Song-Weg nicht, schlägt die App vor, den hakenden Wechsel zu üben oder den Song in Schleife zu spielen, bis das Tempo der Etappe sitzt. Ab dem zweiten Fehlversuch bietet sie zusätzlich eine leichtere Stufe an. Auf der Stufe Einstieg reicht für „Langsam im Takt“ ein Stern.
  - Bei einem Schlag pro Takt zählt der ausklingende Akkord nicht mehr als Fehlgriff.
  - Am ersten Tag wärmt das Tagestraining Finger und Anschlag auf statt Griffe, die du noch nicht kennst. Einen Song-Block gibt es erst, wenn zwei Griffe sitzen.
- **Querformat (v0.9.1):** Alle neuen Bildschirme gehen auch quer. Auf dem Handy stehen Griffbild oder Bild links, Text, Knöpfe und Hilfen rechts, ohne Scrollen. Getestet auf iPhone SE, iPhone 15 und iPad, je quer und hoch.

## Neu in v0.8: Erlebnis wie bei Yousician und Simply Guitar

- **Tagestraining:** Oben auf „Heute“ steht dein Training für den Tag, wie das Daily Workout bei Yousician: Aufwärmen, die nächste Lektion und die nächste Etappe im Song-Weg, zusammen etwa 10 Minuten. Ein Knopf startet es, danach führt die App von Block zu Block („Aufwärmen geschafft · Als Nächstes …“). Brichst du einen Block ab, geht es später mit „Weiter trainieren“ dort weiter. Am Ende gibt es eine Zusammenfassung, 20 XP Trainingsbonus und Konfetti.
- **Rückmeldung beim Spielen:** Im Laufband steigt nach jedem Anschlag „Perfekt“, „Etwas früh“ oder „Etwas spät“ an der Jetzt-Linie auf. Reißt eine lange Serie, steht dort „Serie gerissen“. Der aktuelle Akkord leuchtet grün, solange er sauber klingt.
- **Feiern:** Sterne kommen mit einer kurzen Gitarrenmelodie, bei drei Sternen, einem neuen Bestwert oder einer gemeisterten Stufe gibt es Konfetti. Ein neuer Bestwert wird im Ergebnis markiert. Abschalten kannst du das unter Ich › Einstellungen › Klänge und Konfetti; bei „Bewegung reduzieren“ in iOS bleibt das Konfetti ohnehin aus.
- **Song-Bibliothek:** Jeder Song hat ein eigenes Cover aus Farben und Initialen. Oben steht „Für dich“ mit Songs, die du jetzt schon spielen kannst (sonst die mit den wenigsten neuen Griffen), als Leiste zum Wischen. Dazu kommt eine Suche nach Song oder Interpret, auch über deine eigenen Songs.

## Neu in v0.7: Mit dem Original von YouTube

- Auf jeder Song-Seite gibt es den Abschnitt **„Mit dem Original“**. Du fügst den YouTube-Link deiner Lieblingsversion ein; das klappt mit allen üblichen Link-Formen aus der YouTube-App (Teilen › Link kopieren).
- **Mittippen:** Das Video läuft, und du tippst auf „Jetzt“, sobald der angezeigte Akkord in der Aufnahme beginnt. Mit „Zurück“ nimmst du einen Tipp zurück, mit „Teil überspringen“ lässt du einen Teil aus, den die Aufnahme nicht hat. Schon ein Tipp am Anfang reicht für den Start; je mehr du tippst, desto genauer laufen die Akkorde, auch wenn die Taktlängen im Song nur ungefähr stimmen.
- **Mit dem Original spielen:** Oben läuft das Video, darunter laufen Griffbild und Laufband im Takt der Aufnahme mit, in der gewählten Stufe (Leicht, Mittel oder Original). Die App sagt dir, wo der Kapo hin muss, damit du in der Tonart der Aufnahme spielst.
- Im Zahnrad stellst du das Video auf 50, 75 oder 100 % Tempo und verschiebst die Akkorde mit **Versatz**, falls sie etwas zu früh oder zu spät kommen. Die **Schleife** funktioniert auch hier: Der gewählte Teil springt am Ende zurück, mit einer Sekunde Anlauf.
- Über den Lautsprecher gibt es hier **keine Sterne**, weil das Mikrofon die Aufnahme mithört und darin dieselben Akkorde stecken. Sterne holst du weiter im Song-Weg mit der Band. Die Zeit mit dem Original zählt trotzdem als Übungszeit.
- Das Video läuft im datensparsamen Modus von YouTube (youtube-nocookie.com) und braucht Internet. Link, Mittipp-Zeiten, Tempo und Versatz liegen bei deinem Fortschritt und wandern mit „Fortschritt kopieren“ aufs iPad.
- Manche offiziellen Videos sperren das Einbetten in andere Apps. Dann zeigt die App das an; ein Audio- oder Lyric-Video derselben Aufnahme klappt meist.

## Neu in v0.6.1: In Schleife üben

- Im Player gibt es neben Start einen **Schleifen-Knopf**. Du wählst einen Teil, zum Beispiel den Refrain, oder mehrere Teile hintereinander. Die App spielt nur diesen Abschnitt, immer wieder von vorn, mit einem Takt zum Einzählen. Das geht in allen drei Modi: Warten, Im Takt und Anhören.
- **Tempo steigern:** Wenn du das einschaltest, startest du langsamer, zum Beispiel mit 70 %. Nach jedem Durchgang mit zwei Sternen wird es 5 % schneller, bis zum Originaltempo. Dann gibt es +10 XP, und du spielst weiter in Schleife oder den ganzen Song.
- Oben im Player steht, welcher Teil läuft, der wievielte Durchgang es ist und das aktuelle Tempo. Im Akkordblatt werden die anderen Teile blass.
- Hakt es nach einem Song an einer Stelle, kannst du den Teil im Ergebnis direkt mit „Schleife“ üben.
- In den Etappen des Song-Wegs gibt es keine Schleife; dort legt jede Etappe Tempo und Ablauf fest.

## Neu in v0.6: Country Mix und Stufen pro Song

- **23 neue Songs aus deinem Spotify-Mix „Country Mix“**, zum Beispiel Neon Moon, Boot Scootin' Boogie, When It Rains It Pours, Something in the Orange, I Remember Everything, A Bar Song (Tipsy), White Horse, 'Til You Can't, Buy Dirt, Springsteen, Wondering Why, Heartache Medication, Tennessee Orange, Where the Wild Things Are, Worst Way, Pretty Little Poison und Choosin' Texas. Wagon Wheel, Tennessee Whiskey und Forever and Ever, Amen waren schon dabei und stehen jetzt auch im Filter „Country Mix“. Gespeichert sind nur Akkorde, Teile, Tonart, Kapo und Tempo, kein Songtext. Die Abläufe sind nach Akkordseiten zusammengestellt und als ungefähr markiert.
- **Jeder Song hat bis zu drei Stufen wie bei Yousician: Leicht, Mittel und Original.** Das gilt auch für eingefügte Songs.
  - **Leicht:** nur Grundgriffe (F wird Fmaj7, Bm wird Bm7, B wird B7, Cadd9 wird C), höchstens ein Akkord pro Takt, ein Schlag pro Takt. Wo es hilft, rückt der Kapo so, dass der Song in der Originaltonart klingt, aber mit leichteren Griffen. Wondering Why (E, F#m, A, B) wird so mit Kapo 2 zu D, Em, G, A.
  - **Mittel:** Griffe ohne Barré, Farben wie Cadd9, Am7 oder Dsus4 bleiben. Höchstens zwei Akkorde pro Takt, Schläge auf 1 und 3.
  - **Original:** so wie im Song.
- **Jede Stufe hat ihren eigenen Song-Weg** mit eigenen Sternen. Auf der Song-Seite wechselst du oben die Stufe; darunter steht, was vereinfacht wurde. Die App schlägt die Stufe vor, deren Griffe du schon kannst, und nach dem Meistern die nächste.
- In der Songliste stehen die Griffe der empfohlenen Stufe; das Abzeichen rechts sagt, was das Original verlangt (Grundgriffe, Zusatzgriffe oder Barré).

## Neu in v0.5: Querformat, iPhone und iPad

- **Echtes Querformat**: Im Player stehen links der aktuelle Griff groß auf dem Griffbrett und der nächste Akkord, rechts läuft das Laufband über die ganze Höhe. Lektionen zeigen das Griffbild links und Text und Steuerung rechts. Stimmgerät, Wechseltraining und Song-Seite sind zweispaltig.
- **Seitenleiste statt Tab-Leiste**, wenn das Handy quer liegt und auf dem iPad quer. Die Startseite, Songs und Profil nutzen auf breiten Bildschirmen zwei Spalten.
- **Notch, Dynamic Island und Home-Balken** werden in jeder Lage freigehalten. Die Uhrzeit oben bleibt in der Home-Bildschirm-App immer lesbar.
- **iOS-Audio**: Die App spielt auch bei eingeschaltetem Stummschalter. Nach dem Mikro geht die Lautstärke wieder auf normal. Unterbrechen Anrufe oder Siri das Mikro, hält der Player an und das Mikro startet beim nächsten Tippen neu. Beim Wechsel in eine andere App hält der Player ebenfalls an.
- **Bildschirm bleibt an** beim Üben, auch in der Home-Bildschirm-App auf älteren iOS-Versionen
- Kein Zoomen beim Doppeltippen, keine Textvergrößerung beim Drehen, keine Farbfehler auf iOS vor 17.5
- Getestet mit iPhone SE, iPhone 15, iPhone 15 Pro Max (je hoch und quer), iPad mini, iPad Air quer und iPad Pro hoch

## Neu in v0.4: Song-Weg und Lernpfad

- **Song-Weg für jeden Song**: Ein Tipp auf einen Song öffnet seine Seite mit sechs Etappen.
  1. *Neue Griffe* mit Live-Test. Kennst du schon alle Griffe, heißt die Etappe *Griffe auffrischen*.
  2. *Wechsel üben*: die schwierigsten Wechsel aus genau diesem Song, nach deinen gemessenen Wechselzeiten ausgewählt
  3. *Teil für Teil* im Warte-Modus: Strophe, Refrain usw., gleiche Teile nur einmal
  4. *Langsam im Takt*: 70 % Tempo, Schläge auf 1 und 3
  5. *Schneller*: 85 % Tempo mit Original-Anschlag
  6. *Auftritt*: ganzer Song im Originaltempo. Mit zwei Sternen ist der Song gemeistert.
  Die Etappen 4–6 gehen erst ab zwei Sternen weiter. Bei Songs mit Kapo lässt sich wählen, ob du mit Kapo (Original) oder ohne spielst.
- **Lernpfad wie bei Yousician**: Der Kurs ist ein Weg mit Stationen, Sternen und Schlössern. Zwischen den Lektionen liegen Meilensteine, also Song-Wege für Songs von Childers, Strait und Travis.
- **Level 3 „Griffe für deine Songs“**: Cadd9, F (über Fmaj7), Kapo, G/B-Walk-down und Bm (über Bm7). Danach gehen Feathered Indians, Whitehouse Road, Country Roads, Lady May, Forever and Ever, Amen und Check Yes or No.
- **Tagesaufgaben**: drei pro Tag mit XP und Bonus, zum Beispiel eine Etappe schaffen, 30 Griffwechsel oder eine 16er-Serie im Takt
- **Fähigkeiten**: Griffe, Wechsel, Rhythmus und Songs in Stufen 1–10, berechnet aus deinem echten Spiel. Dazu kommen Abzeichen und eine Wochenübersicht.
- **Aufwärmen**: zwei Minuten mit den Wechseln, die zuletzt am langsamsten waren
- **Im Player**: Serien-Zähler für Treffer in Folge, Songteile im Laufband und ein Fortschrittsbalken. Nach jedem Durchgang zeigt das Ergebnis die Stelle, die am meisten hakt, und übt sie auf Tipp gezielt.

## Neu in v0.3: Griffe auf dem Griffbrett wie bei Yousician

- **Griffbilder auf dem Griffbrett**: Jeder Akkord liegt quer auf einem Holz-Griffbrett, hohe e-Saite oben wie in Tabs. Die Finger sind farbig (1 Zeige blau, 2 Mittel orange, 3 Ring rot, 4 kleiner Finger grün), Leersaiten haben einen Ring, gedämpfte Saiten ein ×, Barrés einen Balken, darunter stehen die Bundzahlen. Gilt überall: Player, Griff-Bibliothek, Kurs, Wechseltraining, Akkordblatt und Import-Vorschau.
- **Laufband als Saiten-Highway**: sechs Saiten auf Holz, die Akkorde fahren als farbige Blöcke auf die Jetzt-Linie zu. Am Anfang jedes Blocks steht der Griff mit Bundzahlen auf den Saiten, eingefärbt nach Finger. Der Akkordname bleibt an der Linie stehen, solange der Akkord läuft. Im Takt-Modus zeigen Pfeile unter dem Griffbrett die Anschläge.
- **Großer Griff für den aktuellen Akkord**, daneben der nächste Akkord als kleines Griffbrett
- Laufband ist jetzt die Standardansicht, das Akkordblatt bleibt umschaltbar
- Unter „Ich › Griffbilder“ lässt sich auf die klassischen Griffbilder zurückschalten
- Layouts für iPhone (auch mit Safari-Leiste und iPhone SE), iPad hoch und quer sowie Handy quer

## Was v0.2 kann

- **Stimmgerät** mit automatischer Saitenerkennung (Genauigkeit unter 1 Cent) und Referenztönen
- **Akkorderkennung** übers Mikro. Die App weiß, welcher Griff dran ist, und prüft gezielt gegen rund 150 Alternativen: andere Akkorde, Einzeltöne, Powerchords, Leersaiten und Geräusche
- **Kurs**, Level 1–2: Saiten, Basstöne, Em, G, D, C, Wechsel, Rhythmus, Boom-Chick, A, E, Am, D7/A7/E7, B7
- **Song-Player** mit drei Modi:
  - *Warten*: wartet bei jedem Akkord auf dich
  - *Im Takt*: generierte Band, Wertung für Griff und Timing
  - *Anhören*: Gitarre spielt vor
- **Song-Library mit 31 Songs**: Tyler Childers, George Strait, Randy Travis, Country-Klassiker, gemeinfreie Traditionals und Übungsgrooves. Die Songs enthalten nur Akkorde mit Teilen, Tonart und Kapo, keine Songtexte.
- **Akkordblatt**: Der Song ist wie ein Chord-Sheet in Teile und Zeilen gegliedert. Der aktuelle Akkord ist markiert und scrollt mit. Oben zeigt eine Leiste alle Griffbilder des Songs, ein Tipp darauf öffnet den Griff mit Anhören und Live-Test.
- **Griff-Finder**: Jeder Akkord bekommt ein korrektes Griffbild, auch Slash-Akkorde (C/G, E7/G#, G/F#), Sus-, Septimen-, verminderte und Barré-Akkorde.
- **Eigene Songs**: Akkord-Sheets im Ultimate-Guitar-Stil oder als ChordPro einfügen. Kapo und Teile wie [Verse] werden erkannt, und die Akkorde stehen im Akkordblatt über deinem Text.
- **Werkzeuge**: Griff-Bibliothek mit Live-Test, 1-Minuten-Wechseltraining, Metronom, Latenzmessung
- **Motivation**: Sterne, XP, Stufen, Streak mit Tagesziel

Alles wird auf dem Gerät ausgewertet, gesendet wird nichts. Aufnahmen speichert die App nur, wenn du „Das war richtig“ antippst: die letzten 1,5 Sekunden, nur auf dem Gerät, bis du sie teilst oder löschst. Fortschritt und eigene Songs liegen nur im Browser des Geräts. Unter „Ich“ kannst du den Fortschritt als Datei sichern und auf einem anderen Gerät laden.

## Aufbau

| Datei | Inhalt |
|---|---|
| `src/dsp.js` | FFT, Tonhöhe (McLeod), Chroma mit Obertonmodell, Anschlagserkennung per spektralem Fluss |
| `src/recog.js` | Akkord- und Tonprüfung, Griff-Check Saite für Saite, Bass oder Schlag, Prüfung echter Anschläge (gegen Drums aus dem Lautsprecher) |
| `src/theory.js` | Akkordsymbole, Griffbibliothek, Barrégriffe, Griff-Finder |
| `src/synth.js` | Nylon-Gitarre, Drums, Bass, Klick, Transport |
| `src/audio.js` | AudioContext, Mikrofon (AudioWorklet), Latenz, Wake Lock |
| `src/data.js` | Kurs und Song-Library (Akkordblatt-Format, siehe Kommentar in der Datei) |
| `src/arrange.js` | Stufen pro Song: Einstieg, Leicht und Mittel aus dem Original berechnet (Kapo-Wahl, Griffe vereinfachen, Mini-Griffe, Akkorde pro Takt) |
| `src/groove.js` | Country-Anschlag: fünf Stufen, Ablauf einer Runde, Auswertung, Vorschlag danach, Übernahme alter Stände (ohne Oberfläche) |
| `src/yt.js` | Mitspielen mit dem Original: YouTube-Player, Link-Erkennung, Uhr zwischen Videozeit und Zählzeit |
| `src/parser.js` | Akkord-Sheet-Import |
| `src/backup.js` | Sicherung als Datei, automatische Kopien, Zusammenführen zweier Geräte ohne Doppelzählung, WAV und ZIP für „Das war richtig“ |
| `src/listen.js`, `model/btc.bin` | Akkorde aus einer Aufnahme heraushören: Abtastrate, Konstante-Q-Analyse, Akkord-Netz mit 8-Bit-Gewichten, Tempo, Betonungen, Takte, Kapo und Griffnamen. Läuft als Web Worker. `tools/export_chordnet.py` packt die Gewichte ohne PyTorch |
| `src/qr.js` | QR-Code als SVG (Byte-Modus, Fehlerkorrektur M, Version 1–10) für „Auf anderem Gerät öffnen“ |
| `src/app.js`, `src/ui.js`, `src/style.css` | Oberfläche |

`node tools/build.mjs` baut daraus `index.html` (alles inline) plus Service Worker. GitHub Pages liefert das Repo-Wurzelverzeichnis aus.

## Tests

```
python3 test/gen_audio.py test/audio   # synthetische Nylon-Aufnahmen erzeugen
node test/run_dsp.js                   # Erkennung offline prüfen
node test/run_songs.js                 # alle Songs und ihre Stufen prüfen (-v zeigt die Griffe pro Stufe)
node test/run_yt.js                    # YouTube-Links und Takt-Uhr fürs Mitspielen
node test/run_backup.js                # Sicherung: zusammenführen, doppelt laden, beschädigte Stände, ZIP
node test/run_listen.js                # Akkorde heraushören: Tempo, 3/4 oder 4/4, Kapo, Sprünge im Video, unbekannte Songs, Rauschen (-v zeigt Werte)
node test/run_groove.js                # Country-Anschlag: Stufen und Ablauf, Auswertung mit erdachten Spielern, alte Stände, Bass oder Schlag
python3 test/umstieg.py                # Fortschritt aus echten alten Versionen (aus der Git-Geschichte) übernehmen, dazu 60 beschädigte Stände; vor jedem Release laufen lassen
python3 test/gen_mini.py test/audio    # Mini-Griffe und einzelne Saiten erzeugen
node test/run_mini.js                  # Mini-Griffe, Griff-Check sowie Ab- und Aufschläge offline prüfen
python3 test/gen_e2e_mini.py           # Mikro-Ersatz für Level 0 und v0.10
python3 test/e2e.py                    # Chrome mit simuliertem Mikrofon (WAV-Dateien unter test/e2e/); Rhythmus-Tests speisen das Audio taktgenau ein
python3 test/e2e.py neustart           # QR-Code (mit OpenCV gelesen), Link mit ?start=neu, Kurs von vorn beginnen
python3 test/e2e.py sichern training stimmen verstimmt mine klang_song richtig   # Szenarien zu v0.17
python3 test/e2e.py anschlag country   # Szenarien zu v0.20: virtueller Spieler für den Anschlag, Bonus im Song, Lektion, Anschlag über dem Video
python3 test/e2e.py video youtube      # Szenarien zu v0.19: Anhören mit simulierter Aufnahme, anderer Song, abgebrochen, zu leise, eigener Song
node test/eval_real.js <Guitar_Only>   # Akkord-Erkennung an 2.000 echten Aufnahmen messen (--detune, --noise, --gain, --clicks für Härtefälle)
node test/eval_notes.js <dataset>      # Einzeltöne an echten Konzertgitarren-Aufnahmen messen
node test/eval_klang.js --real <Guitar_Only> --mix <schlagzeug.wav> --mixdb -6   # Klang-Check, auch mit Band aus dem Lautsprecher
node test/eval_tune.js --real <Guitar_Only>   # Warnung vor verstimmten Saiten: Fehlalarme an gestimmten Gitarren
```

Die beiden Datensätze liegen nicht im Repo: „Guitar Only“ (Osmalskyj u. a. 2012), zum Beispiel unter github.com/maoz-grossman/Chord-recognition im Ordner `jim2012Chords/Guitar_Only`, und der Datensatz zum Poor-Tone-Detector (WASPAA 2023) unter github.com/dkentaogawa/poor-tone-detector-for-classical-guitar, Ordner `dataset`.

## Fahrplan

- **v1.0, was noch fehlt:**
  - **Test mit echter Nylon-Gitarre am iPhone:** Beim Üben „Das war richtig“ antippen, wenn die App etwas überhört, und die Aufnahmen unter „Ich“ teilen. Damit wird die Erkennung auf Gitarre, iPhone-Mikrofon und Raum abgestimmt. Bisher ist sie nur an fremden Aufnahmen gemessen. Dasselbe gilt für Boom und Chick.
  - **Videos am iPhone prüfen:** Das Heraushören ist an 14 echten Aufnahmen mit nachgebildetem Handy-Klang gemessen, noch nicht mit echtem YouTube-Ton am iPhone. Stimmen die Akkorde nicht, hilft „Bericht teilen“ unter „Ändern“ (Messwerte ohne Ton).
  - **Level 4 „Fingerpicking & Travis“** mit Zupfmustern (Travis, Pinch), dazu gezupfte Fassungen wie bei Lady May.
  - **Schriften lokal** statt von Google: läuft dann komplett offline und lädt nichts von fremden Servern.
  - **Bedienungshilfen:** VoiceOver-Beschriftungen überall, Kontraste nach WCAG AA, größere Schrift aus den iOS-Einstellungen.
  - **Song-Editor:** eigene und mitgelieferte Songs von Hand korrigieren (Teile, Akkorde, Tempo, Kapo). Für Videos hört die App die Takte seit v0.19 selbst heraus.
- **Danach (1.x):** Level 5 „Licks & Intros“ und Level 6 „Volle Barrés“, AirPods-Kalibrierung, automatischer Sync zwischen iPhone und iPad (bisher über die Sicherungsdatei), weitere Songs.

## Fremde Bestandteile

- `model/btc.bin`: Akkord-Netz aus „A Bi-Directional Transformer for Musical Chord Recognition“ (Park, Choi, Jeon, Kim, Park; ISMIR 2019), github.com/jayg996/BTC-ISMIR19, Gewichte auf 8 Bit gerundet. MIT-Lizenz, Copyright (c) 2019 Jonggwon Park, Text in `model/LICENSE-BTC.txt`.
