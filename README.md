# Français – Examen oral

[Zur Übungslandschaft](https://patrickfischerksa.github.io/francais-examen-oral/)

Fünf Themen mit je fünf Leitfragen, Satzanfängen und optionalem Timer. «Neues Thema» bevorzugt zufällig noch offene Themen.

## Rückmeldung

- Schreibe einen Satz. Nach einer kurzen Pause erscheinen Grammatik- und Schreibhinweise. Ein Klick übernimmt den ausgewählten Vorschlag. Prüfe dabei den Sinn des Satzes.
- Lies den geschriebenen Satz über das Mikrofon vor. Die Seite vergleicht die erkannten Wörter der Reihe nach mit dem Text. Ausgelassene und unsicher erkannte Wörter kannst du langsam anhören und neu einsprechen.
- Sprich bei leerem Feld frei. Prüfe die automatische Mitschrift und trage bei Abweichungen den gemeinten Wortlaut ein. Erst damit hat der Vergleich eine unabhängige Vorlage.
- «Runde abschliessen» fasst alle fünf Rückmeldungen zusammen. Eine Aufnahme oder mindestens zwei Wortbestandteile pro Zeile genügen für den Zähler.

Die Hinweise können unvollständig oder falsch sein. Der Wortvergleich misst Verständlichkeit nur indirekt. Für die getrennte Lautanalyse gibt es eine eigene Option. Hintergrundgeräusche, Namen, Akzente und gleich klingende Wörter können die Ergebnisse beeinflussen. Die Grammatikprüfung beurteilt den angezeigten Text und prüft keinen Themenbezug.

## Betrieb und Datenschutz

GitHub Pages von main und / mit .nojekyll (für das Wörterbuchverzeichnis). Lokal mit `python3 -m http.server 8000 --bind 127.0.0.1` starten und http://127.0.0.1:8000 öffnen. Mikrofonzugriff benötigt HTTPS oder localhost. Kein API-Schlüssel.

Grammatik und Spracherkennung laufen auf dem Gerät. Beim ersten Sprechen lädt der Browser rund 45 MB von dieser Seite. Aufnahmen bleiben bis zum Neuladen im Arbeitsspeicher, bei Wiederholung wird die alte Aufnahme ersetzt. Texte einschliesslich Mitschriften und Fortschritt stehen im lokalen Browserspeicher. «Neu beginnen» löscht das aktuelle Thema. Für eigene Texte wird eine lokale französische Stimme bevorzugt. Ist keine verfügbar, fragt die Seite vor der Verwendung der Browser-Standardstimme nach.

## Mitgelieferte Komponenten

- [Grammalecte 1.10.0](https://www.grammalecte.net/moz/thunderbird-grammalecte-fr-v1.10.0.xpi) von Olivier R., basierend auf Lightproof. JavaScript-Quellcode und Daten in vendor/grammalecte, angepasster Worker in vendor/check.js. [GPLv3](vendor/GRAMMALECTE-LICENSE.txt).
- [vosk-browser 0.0.8](https://github.com/ccoreilly/vosk-browser) (npm-Paket, dist/vosk.js) und [Vosk small fr 0.22 von Alpha Cephei](https://alphacephei.com/vosk/models), unveränderte Modelldaten als tar.gz mit Ordner model. [Apache 2.0](vendor/APACHE-2.0.txt).

## Mustersätze

Nach «Runde abschliessen» öffnet «Fünf Mustersätze» je eine einfache Beispielantwort pro Leitfrage. Mit ▷ lässt sich ein Satz anhören, mit «Alle vorlesen» die ganze Reihe. Die Vorlesefunktion nutzt die französische Sprachausgabe des Browsers. Für die Beispiele werden nur die vorgegebenen Sätze verwendet.

## Individuelle Lautanalyse

«Laute automatisch prüfen» aktivieren oder nach einer Aufnahme «Laute prüfen» wählen. Bei freiem Sprechen zuerst die Mitschrift überprüfen. Das Ziel ist der im Feld stehende Satz. Für eine aussagekräftige Rückmeldung deshalb am besten vor der Aufnahme schreiben. Eine Aufnahme bis 15 Sekunden verwenden, Zahlen ausschreiben und bei störendem Hintergrundgeräusch wiederholen.

Das zusätzliche Modell und Wörterbuch laden beim ersten Einsatz rund 140 MB. Die Auswertung läuft in einem Web Worker auf dem Gerät. Der Browser benötigt ausreichend Arbeitsspeicher und WebAssembly mit SIMD. Der normale Wortvergleich bleibt davon unabhängig. Die Seite versendet keine Aufnahmen und speichert keine Lautprofile dauerhaft.

Der Worker normalisiert das Audiosignal bei 16 kHz, verdichtet die CTC-Ausgabe zu Lauten und ordnet sie mit gewichteter Editierdistanz dem Wörterbuchtext zu. Er toleriert einige regionale Varianten, stumme e und Bindungen. Bei fehlender Übereinstimmung mit dem Satz entfällt die Wertung. Für orange Hinweise sind ein hoher Modellwert und passende Nachbarlaute erforderlich. «Meine Stelle» spielt die ungefähre Umgebung des erkannten Lauts ab. Die Übersicht zählt die Hinweise für die aktuelle Runde. Die Schwellen sind heuristisch, keine kalibrierte Benotung. Modellfehler, Akzente, mehrdeutige Wörter und abweichende Lautfolgen können die Einschätzung verfälschen. Der Gleitlaut /ɥ/ bleibt bei /yi/ offen.

### Quellen der Lautanalyse

- [Cnam-LMSSC/wav2vec2-french-phonemizer](https://huggingface.co/Cnam-LMSSC/wav2vec2-french-phonemizer) von Malo Olivier, Julien Hauret und Éric Bavu (2023), MIT. [Modellkarte](vendor/ipa/README.md). Für diese Seite nach ONNX exportiert, lineare Gewichte dynamisch auf 8 Bit quantisiert und in drei Dateien aufgeteilt. Die veröffentlichten Benchmarkwerte der Modellkarte beziehen sich auf das Original.
- [ipa-dict fr_FR](https://github.com/open-dict-data/ipa-dict) von dohliam, [MIT](vendor/ipa/dict-license). Einzelwörter als JSON, jeweils erste Variante, mit Ergänzungen und Anpassungen.
- [ONNX Runtime Web 1.22.0](https://github.com/microsoft/onnxruntime), [MIT](vendor/ipa/ort-license).

## Persönlicher Aussprachetrainer

Klicke auf einen orange markierten Laut oder in der Auswertung auf «Laut üben». Der Trainer bündelt die markierten Laute der aktuellen Runde. Wähle ein Wort, höre dir die Vorlage an und tippe auf «Nachsprechen». Sprich den angezeigten Text einschliesslich «Je dis», sofern aktiviert. Mit «Stopp» beendest du die Aufnahme, spätestens nach sieben Sekunden endet sie automatisch.

Für jeden Versuch wird der ausgewählte Laut im Zielwort erneut mit der Aufnahme verglichen. Bei mehreren Vorkommen müssen für Grün alle passen. Unsichere Vergleiche bleiben offen. Einzelne kurze Wörter sind für das Modell besonders schwierig, deshalb ist «Je dis …» voreingestellt. Die Bewertungen sind Übungshinweise.

Der Trainer verwendet das vorhandene Lautmodell. Er behält die letzten vier Ergebnisse pro Thema, Laut und Wort bis zum Neuladen oder Zurücksetzen des Themas. Die Übungsaufnahme wird beim nächsten Versuch, beim Wortwechsel und beim Schliessen verworfen. Die ursprünglichen Satzaufnahmen und ihre Bewertung bleiben erhalten.

## Lernstatistik

Über «Lernstatistik» sind die letzten sieben Kalendertage als Balkendiagramm und alle bisherigen Übungstage pro Laut abrufbar. Ein Klick auf den Laut öffnet die Tageswerte. «Üben» startet den Trainer. «Alle Laute trainieren» funktioniert auch ohne vorherige Satzaufnahme.

Die Statistik beginnt mit der ersten auswertbaren Lautanalyse ab dieser Version. Pro Satzaufnahme und Laut zählt höchstens eine Bewertung. Orange hat Vorrang, andernfalls zählt ein grüner Treffer. Graue Stellen bleiben offen. Bei erneuter Analyse derselben Aufnahme nach einer Textänderung ersetzt das Ergebnis den bisherigen Eintrag. Im Trainer zählt pro Versuch nur der Ziellaut.

- **Sicher** bedeutet mindestens vier Treffer in den letzten fünf eindeutigen Bewertungen, zuletzt ein Treffer und mindestens zwei lokale Kalendertage mit Treffern insgesamt.
- **Gezielt üben** gilt bei einer zuletzt orangefarbenen Bewertung oder weniger als vier Treffern in fünf Bewertungen.
- **Weiter festigen** umfasst alle anderen bewerteten Laute.

Die Einteilung ist eine Übungshilfe. Die Statistik speichert im lokalen Browserspeicher nur Datum, zufällige Kennung sowie Laut und Bewertung. Es gibt keine Synchronisation. Wer dasselbe Browserprofil nutzt, teilt den Lernstand. «Neu beginnen» behält die Statistik. «Statistik löschen» entfernt sie getrennt von den Antworten. Das Löschen der Websitedaten entfernt auch den Lernstand.

## Tägliches 5-Minuten-Training

Auf der Startseite oder in der Lernstatistik öffnet sich der Tagesplan. Er verwendet die aktuellen Lautbewertungen im selben Browser. Laute aus «Gezielt üben» kommen zuerst, geordnet nach der Anzahl orangefarbener Bewertungen in den letzten fünf Versuchen. Bei Gleichstand haben Laute mit mehr Bewertungen Vorrang. Danach folgen «Weiter festigen», neue Laute und zuletzt sichere Laute zur Wiederholung.

- Bei mindestens zwei schwierigen Lauten lautet die fünfminütige Folge A, B, C, A, B. Bei einem schwierigen Laut ist es A, B, A, C, A. Wiederholungen starten mit anderen Beispielwörtern.
- Ohne schwierige Laute werden fünf unterschiedliche Laute ausgewählt. Ohne bisherige Bewertungen beginnt das Training mit /y/, /u/, /ɔ̃/, /ɑ̃/ und /ɛ̃/.
- Jede Minute wechselt der Ziellaut automatisch. Während der Mikrofonfreigabe und Auswertung pausiert der Timer. Eine angefangene Aufnahme darf zu Ende gesprochen werden. Die tatsächliche Dauer kann deshalb über fünf Minuten liegen.
- «Pause», «Später weiter» oder der Wechsel in einen anderen Tab unterbrechen das Training. Der Tagesplan, die Restzeit und die Anzahl der Ergebnisse pro Minute bleiben im Browser gespeichert. Die Uhrzeit des Geräts bestimmt den Kalendertag.
- Jeder eindeutige Versuch aktualisiert die Lernstatistik sofort. Die Auswahl bleibt in der laufenden Runde konstant. Am Folgetag oder beim Start einer weiteren Runde werden die Laute neu ausgewählt. «Statistik löschen» entfernt auch den gespeicherten Tagesplan.

## Trainingsserie und Abzeichen

Der Stern auf der Startseite und der Eintrag in der Lernstatistik öffnen die persönliche Serie. Die Übersicht zeigt die vergangenen sieben Kalendertage, die aktuelle Serie, den Rekord und die bereits freigeschalteten Abzeichen.

- Ein Tag zählt nach fünf Trainingsminuten und mindestens einem Sprechversuch, auch wenn die Bewertung offen bleibt. Es zählt der lokale Abschlusstag. Mehrere Runden am selben Tag zählen einmal.
- Bis zum Ende des heutigen Tages kann die Serie von gestern fortgesetzt werden. Nach einem ausgelassenen Kalendertag beginnt eine neue Serie. Rekord und Abzeichen bleiben erhalten.
- Nach 1, 3, 7, 14, 30, 60 und 100 aufeinanderfolgenden Tagen wird jeweils ein Abzeichen freigeschaltet.
- Gespeichert werden nur die Abschlusstage im aktuellen Browserprofil. Das letzte noch gespeicherte vollständige Tagestraining wird übernommen. Ältere Einzelbewertungen belegen keine vollständigen Trainingstage. «Statistik löschen» entfernt auch die Serie und Abzeichen.

## Tägliche Erinnerung

Unter [Erinnerung](https://patrickfischerksa.github.io/francais-examen-oral/#erinnerung) lässt sich die Uhrzeit einstellen. Standardmässig erscheint ab 18 Uhr Ortszeit ein Hinweis auf der Seite, sofern das Tagesziel noch offen ist. «Heute ausblenden» gilt bis zum nächsten Kalendertag. Die Einstellungen bleiben im aktuellen Browserprofil.

**Smartphone-Push** funktioniert auch ohne offenen Tab. Auf dem iPhone ab iOS 16.4 die Seite in Safari über Teilen → Zum Home-Bildschirm hinzufügen und vom neuen Symbol aus starten. In der App oder einem unterstützten Android-Browser die Erinnerung öffnen, die Uhrzeit wählen, «Push auch bei geschlossener Seite» einschalten, speichern und Mitteilungen erlauben. Für die Abmeldung dieselbe Option ausschalten und online speichern. [WebKit zur Installation](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)

Das Tagestraining im selben Browserprofil bzw. derselben installierten App absolvieren. Der Server überspringt Tage mit gemeldetem Abschluss oder «Heute ausblenden». Der Service Worker prüft den lokalen Stand nochmals, wenn ein Push eintrifft. Eine andere Installation hat ihren eigenen Stand. Für die Übermittlung ist eine Verbindung nötig. Bei Zeitumstellung oder Reise wird die Gerätezeitzone bei der nächsten Synchronisation übernommen. Push-Zustellung kann sich verzögern oder durch Geräteeinstellungen ausbleiben.

Der Cloudflare-Worker speichert je Anmeldung die Push-Subscription, Uhrzeit, Zeitzone, Datum des letzten gemeldeten Abschlusses bzw. Ausblendens, letzten Versandtag und Aktualisierungszeit. Die vollständige Lernstatistik, Sprachdaten und Antworten gehen nicht an den Worker. Beim Abmelden wird der Eintrag gelöscht, ebenso bei abgelaufener Subscription oder nach 90 Tagen ohne Synchronisation beim nächsten Alarm. Vor dem Löschen von Websitedaten Push abmelden.

Als unabhängige Alternative die ICS-Datei für die gewünschte Uhrzeit einmal in die Kalender-App importieren. Der tägliche Termin dauert fünf Minuten, enthält einen Alarm zum Start und öffnet über [den Trainingslink](https://patrickfischerksa.github.io/francais-examen-oral/#training) die Tagesvorschau. Im Kalender die Alarmberechtigung und die übernommene Uhrzeit prüfen. Der Kalender kennt den Lernstand nicht und erinnert auch nach dem Training. Importierte Termine direkt im Kalender ändern oder löschen.

## Betrieb des Push-Dienstes

GitHub Pages liefert die Web-App inklusive Manifest und Service Worker. Der Code des Versanddienstes steht in [push-service](push-service/). Der separat bereitgestellte Cloudflare Worker verwendet ein SQLite Durable Object mit Alarm pro Anmeldung. Die veröffentlichte Web-App ist als anfragende Origin konfiguriert. Die Browser senden ausschliesslich bei aktivierter Anmeldung Daten über den Push-Abgleich.

Für Updates in `push-service` mit Node.js 24 die Befehle `npm ci`, `npm test` und `npx wrangler deploy` ausführen. Ein Git-Push aktualisiert nur die Web-App. Die VAPID-Schlüssel sind als Worker-Secrets hinterlegt. Für einen neuen, separaten Dienst einmalig mit `node init-keys.js .dev.vars-push.json` ein Schlüsselpaar erzeugen, beim ersten Deployment mit `--secrets-file .dev.vars-push.json` hochladen und die lokale Schlüsseldatei sicher entfernen. Beim bestehenden Dienst Schlüssel beibehalten, damit vorhandene Anmeldungen funktionieren.

## Testbenachrichtigung

1. Auf dem Smartphone in [Erinnerung](https://patrickfischerksa.github.io/francais-examen-oral/#erinnerung) Push aktivieren, speichern und den Zugriff erlauben.
2. «Test in 30 Sekunden senden» antippen und auf «Test eingeplant» warten. Dann die Übungsseite schliessen oder zum Home-Bildschirm wechseln.
3. Die Meldung «Français · Testbenachrichtigung» bestätigt den Empfang auf diesem Gerät. Die Anzeige in der App bestätigt nur die Planung. Bei Problemen Internetverbindung, Mitteilungsberechtigung und Fokusmodus prüfen.

Der Worker sendet einmalig an die gespeicherte Anmeldung. Der Test ist unabhängig von Tagesabschluss, ausgeblendeter Erinnerung und Trainingsserie. Weitere Klicks vor dem Versand behalten den Termin bei. Zwischen zwei Testaufträgen muss mindestens eine Minute liegen. Abmelden vor dem Versand löscht den Auftrag. Die Testmeldung verfällt nach drei Minuten. Bei einem Tipp auf die Nachricht öffnen sich die Erinnerungseinstellungen.

## Automatische Push-Diagnose

Die [Push-Diagnose](https://patrickfischerksa.github.io/francais-examen-oral/#diagnose) prüft Installation, Mitteilungsberechtigung, aktive Push-Anmeldung und den Status des letzten Tests. Nach dem Schliessen der App dieselbe Installation erneut öffnen. Die Diagnose läuft beim Zurückkehren automatisch und lässt sich über «Erneut prüfen» aktualisieren. Sie versendet selbst keine Nachricht.

Der Versanddienst speichert pro Anmeldung nur den letzten Testzeitpunkt und dessen Versandstatus. Die Statusabfrage erfordert die passende Push-Anmeldung. Die Bestätigung des Empfangs, der Anzeigeanforderung und eines möglichen Antippens bleibt lokal im Browser. Eine Annahme beim Push-Dienst beweist keinen Empfang. Auch eine erfolgreiche Anzeigeanforderung belegt kein sichtbares Banner. Fokusmodus, Stummschaltung und Betriebssystemeinstellungen werden nicht ausgelesen.

Bei einem fehlenden Empfang öffne die App nach rund einer Minute erneut. Drei Minuten nach dem geplanten Test meldet die Diagnose bei fehlender Bestätigung, dass der Test nicht sicher zugestellt wurde. Prüfe die Gerätehinweise und bei Bedarf die [Apple-Hilfe](https://support.apple.com/de-ch/108781) oder die [Chrome-Hilfe für Android](https://support.google.com/chrome/answer/3220216?hl=de&co=GENIE.Platform%3DAndroid).

### Reparieren und erneut testen

Öffne die Push-Diagnose auf dem betroffenen Smartphone und tippe auf «Reparieren und erneut testen». Ist Push ausgeschaltet, heisst die Schaltfläche «Push aktivieren und testen». Damit aktivierst du auch die tägliche Erinnerung zur angezeigten Uhrzeit.

Die App aktualisiert den Hintergrundempfang, prüft die Anmeldung und erneuert sie bei Bedarf. Sie gleicht Uhrzeit und Tagesabschluss ab und plant automatisch einen Test. Lernstatistik und Serie bleiben erhalten. Schliesse die App nach der Bestätigung. Der Test kommt normalerweise nach etwa 30 Sekunden. Läuft noch die Wartezeit des vorherigen Tests, verschiebt sich der Versand automatisch auf die angezeigte Zeit.

Öffne dieselbe App wieder, um den Empfang zu prüfen. Ohne Internet oder bei gesperrten Mitteilungen folge zuerst den Hinweisen der Diagnose. Die App kann die Freigabe am Smartphone nicht selbst erteilen.

### Automatische Hintergrundprüfung

Bei aktiviertem Push und erteilten Mitteilungsrechten prüft die App die Anmeldung beim Start, nach der Rückkehr ins Netz, beim Zurückkehren zur Seite und im laufenden Betrieb etwa alle 15 Minuten. Kurze Wechsel zwischen Apps lösen höchstens alle fünf Minuten eine Prüfung aus. In der Push-Diagnose steht das Ergebnis der letzten Prüfung der geöffneten Seite. Die Prüfung verschickt keine Testnachricht und fordert keine Berechtigung an.

Bei geschlossener Seite nutzt der Service Worker verfügbare Browserereignisse für Anmeldungswechsel, ausstehende Abgleiche und regelmässige Prüfungen (angefragter Mindestabstand zwölf Stunden). Ob und wann diese Ereignisse stattfinden, entscheidet das Gerät. Der lokale Cache enthält dafür auch die Push-Anmeldung und den Zeitpunkt des letzten Abgleichs der Seite. Nach 90 Tagen ohne solchen Abgleich ruht die automatische Hintergrundprüfung. Bei der nächsten Nutzung prüft die App wieder.

Fehlende oder nachweislich ungültige Anmeldungen werden nach Möglichkeit erneuert. Die App gleicht Erinnerungszeit, Zeitzone, Tagesabschluss und Ausblendung ab. Bei vorübergehenden Versandfehlern versucht der Server die Tageserinnerung am selben Tag bis zu zweimal erneut, normalerweise nach einer und dann fünf Minuten. Ein zwischenzeitlich gemeldeter Abschluss oder das Ausblenden stoppt die Wiederholung. Bei einer abgelaufenen Adresse löscht der Dienst die Anmeldedaten und hinterlegt für 24 Stunden lediglich eine Sperrfrist im zugehörigen Geräteobjekt. Dadurch erkennt die App, dass eine neue Adresse nötig ist.

Mitteilungsrechte, Fokusmodus und die tatsächliche Sichtbarkeit eines Banners kann die automatische Prüfung nicht ändern oder verifizieren. Für einen echten Versandtest bleibt «Reparieren und erneut testen» verfügbar.
