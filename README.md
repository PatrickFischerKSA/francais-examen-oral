# Français – Examen oral

[Zur Übungslandschaft](https://patrickfischerksa.github.io/francais-examen-oral/)

Fünf Themen mit je fünf Leitfragen, Satzanfängen und optionalem Timer. «Neues Thema» bevorzugt zufällig noch offene Themen.

## Rückmeldung

- Schreibe einen Satz. Nach einer kurzen Pause erscheinen Grammatik- und Schreibhinweise. Ein Klick übernimmt den ausgewählten Vorschlag. Prüfe dabei den Sinn des Satzes.
- Lies den geschriebenen Satz über das Mikrofon vor. Die Seite vergleicht die erkannten Wörter der Reihe nach mit dem Text. Ausgelassene und unsicher erkannte Wörter kannst du langsam anhören und neu einsprechen.
- Sprich bei leerem Feld frei. Prüfe die automatische Mitschrift und trage bei Abweichungen den gemeinten Wortlaut ein. Erst damit hat der Vergleich eine unabhängige Vorlage.
- «Runde abschliessen» fasst alle fünf Rückmeldungen zusammen. Eine Aufnahme oder mindestens zwei Wortbestandteile pro Zeile genügen für den Zähler.

Die Hinweise können unvollständig oder falsch sein. Der Wortvergleich misst Verständlichkeit nur indirekt. Er liefert keine Lautanalyse oder Note. Hintergrundgeräusche, Namen, Akzente und gleich klingende Wörter können die Ergebnisse beeinflussen. Die Grammatikprüfung beurteilt den angezeigten Text und prüft keinen Themenbezug.

## Betrieb und Datenschutz

GitHub Pages von main und / mit .nojekyll (für das Wörterbuchverzeichnis). Lokal mit `python3 -m http.server 8000 --bind 127.0.0.1` starten und http://127.0.0.1:8000 öffnen. Mikrofonzugriff benötigt HTTPS oder localhost. Kein API-Schlüssel.

Grammatik und Spracherkennung laufen auf dem Gerät. Beim ersten Sprechen lädt der Browser rund 45 MB von dieser Seite. Aufnahmen bleiben bis zum Neuladen im Arbeitsspeicher, bei Wiederholung wird die alte Aufnahme ersetzt. Texte einschliesslich Mitschriften und Fortschritt stehen im lokalen Browserspeicher. «Neu beginnen» löscht das aktuelle Thema. Für eigene Texte wird eine lokale französische Stimme bevorzugt. Ist keine verfügbar, fragt die Seite vor der Verwendung der Browser-Standardstimme nach.

## Mitgelieferte Komponenten

- [Grammalecte 1.10.0](https://www.grammalecte.net/moz/thunderbird-grammalecte-fr-v1.10.0.xpi) von Olivier R., basierend auf Lightproof. JavaScript-Quellcode und Daten in vendor/grammalecte, angepasster Worker in vendor/check.js. [GPLv3](vendor/GRAMMALECTE-LICENSE.txt).
- [vosk-browser 0.0.8](https://github.com/ccoreilly/vosk-browser) (npm-Paket, dist/vosk.js) und [Vosk small fr 0.22 von Alpha Cephei](https://alphacephei.com/vosk/models), unveränderte Modelldaten als tar.gz mit Ordner model. [Apache 2.0](vendor/APACHE-2.0.txt).

## Mustersätze

Nach «Runde abschliessen» öffnet «Fünf Mustersätze» je eine einfache Beispielantwort pro Leitfrage. Mit ▷ lässt sich ein Satz anhören, mit «Alle vorlesen» die ganze Reihe. Die Vorlesefunktion nutzt die französische Sprachausgabe des Browsers. Für die Beispiele werden nur die vorgegebenen Sätze verwendet.
