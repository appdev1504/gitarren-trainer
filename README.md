# gitarren-trainer

Ein Gitarrentrainer für Country, der übers Mikrofon zuhört, ähnlich wie Yousician oder Simply Guitar, aber ohne Abo. Er läuft als Web-App im Browser und kann auf iPhone und iPad zum Home-Bildschirm hinzugefügt werden.

**App:** https://appdev1504.github.io/gitarren-trainer/

Auf iPhone oder iPad in Safari öffnen, dann **Teilen › Zum Home-Bildschirm**. Danach startet der Trainer wie eine App und läuft auch offline.

## Was v0.1 kann

- **Stimmgerät** mit automatischer Saitenerkennung (Genauigkeit unter 1 Cent) und Referenztönen
- **Akkorderkennung** übers Mikro. Die App weiß, welcher Griff dran ist, und prüft gezielt gegen rund 150 Alternativen: andere Akkorde, Einzeltöne, Powerchords, Leersaiten und Geräusche
- **Kurs**, Level 1–2: Saiten, Basstöne, Em, G, D, C, Wechsel, Rhythmus, Boom-Chick, A, E, Am, D7/A7/E7, B7
- **Song-Player** mit drei Modi:
  - *Warten*: wartet bei jedem Akkord auf dich
  - *Im Takt*: generierte Band, Wertung für Griff und Timing
  - *Anhören*: Gitarre spielt vor
- **Klassiker** (gemeinfrei) und **eigene Songs**: Akkord-Sheets im Ultimate-Guitar-Stil einfügen, Kapo und Teile wie [Verse] werden erkannt
- **Werkzeuge**: Griff-Bibliothek mit Live-Test, 1-Minuten-Wechseltraining, Metronom, Latenzmessung
- **Motivation**: Sterne, XP, Stufen, Streak mit Tagesziel

Alles wird auf dem Gerät ausgewertet. Es wird nichts aufgenommen und nichts gesendet. Fortschritt und eigene Songs liegen nur im Browser des Geräts. Unter „Ich“ kannst du den Fortschritt kopieren und auf einem anderen Gerät einfügen.

## Aufbau

| Datei | Inhalt |
|---|---|
| `src/dsp.js` | FFT, Tonhöhe (McLeod), Chroma mit Obertonmodell, Anschlagserkennung per spektralem Fluss |
| `src/recog.js` | Akkord- und Tonprüfung, Prüfung echter Anschläge (gegen Drums aus dem Lautsprecher) |
| `src/theory.js` | Akkordsymbole, Griffbibliothek, Barrégriffe |
| `src/synth.js` | Nylon-Gitarre, Drums, Bass, Klick, Transport |
| `src/audio.js` | AudioContext, Mikrofon (AudioWorklet), Latenz, Wake Lock |
| `src/data.js` | Kurs und Songs |
| `src/parser.js` | Akkord-Sheet-Import |
| `src/app.js`, `src/ui.js`, `src/style.css` | Oberfläche |

`node tools/build.mjs` baut daraus `index.html` (alles inline) plus Service Worker. GitHub Pages liefert das Repo-Wurzelverzeichnis aus.

## Tests

```
python3 test/gen_audio.py test/audio   # synthetische Nylon-Aufnahmen erzeugen
node test/run_dsp.js                   # Erkennung offline prüfen
python3 test/e2e.py                    # Chrome mit simuliertem Mikrofon (WAV-Dateien unter test/e2e/)
```

## Fahrplan

- **v0.2**: YouTube-Sync durch Mittippen, AirPods-Kalibrierung, Loops
- **v0.3**: Boom-Chick- und Travis-Erkennung (Basston getrennt), Licks mit Tab-Ansicht, Level 3–4
- **v0.4**: Kapo und Barré (Level 5), Sync zwischen iPhone und iPad
