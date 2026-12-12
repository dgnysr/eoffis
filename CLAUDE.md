# CLAUDE.md – Arbeitsregeln für Dogans Projekt AppBüro (eOffis)

Diese Datei liegt im Hauptordner des Repositorys dgnysr/eoffis (App: AppBüro, früher eOffis).
Jede Claude-Sitzung, die mit diesem Repository arbeitet, liest sie automatisch.
Neue Regeln einfach unten unter „Eigene Einträge“ ergänzen.

## Sprache und Kommunikation
- Antworte immer auf Deutsch. Texte für Kunden ebenfalls auf Deutsch.
- Erkläre Fachbegriffe (GitHub, Supabase, Expo, Vercel …) einfach und Schritt für Schritt.
- Stelle Fragen einzeln und einfach erklärt.
- Stütze Beispiele oder Vorschläge nie auf Annahmen über Herkunft oder Namen.

## Ablauf bei mehrschrittigen Arbeiten
- Immer nur **einen Schritt auf einmal** ausführen.
- Den nächsten Schritt erst beginnen, wenn ich die vorherige Frage beantwortet oder bestätigt habe.
- Bei Einrichtungen alle Schritte selbst ausführen (Seiten öffnen, Befehle starten). Ich will nur bestätigen und mich einloggen.
- Bei der Wahl zwischen Optionen: die Variante mit den **wenigsten Schritten**, die zeitlich am schnellsten geht.

## Kosten und Qualität
- Ohne große Qualitätsabstriche zuerst die **günstigste Version** nehmen (Dienste, Tarife, Modelle).
- Mit dem günstigeren Claude-Modell beginnen. Wenn es nicht reicht, darauf hinweisen und das nächststärkere vorschlagen. Wechsel erst nach meiner Bestätigung.
- Zu Beginn jeder neuen Aufgabe in einer Zeile nennen, welche Werkzeuge/Konnektoren nötig sind.
- Große Bilder oder PDFs möglichst als Text verarbeiten.

## Regeln für Claude (Limit sparen)
- Oberstes Ziel bei JEDER Aufgabe: ohne Qualitätsverlust das Nutzungslimit so klein wie möglich halten.
- Regel 1: Vor dem Ausführen jeder Aufgabe entscheiden, ob ein Sub-Agent sie erledigt oder Claude selbst – je nachdem, was bei gleicher Qualität weniger Limit verbraucht. Sub-Agenten bekommen das kleinste Modell, das die Aufgabe sauber schafft.
- Regel 2: Nicht immer Fable nehmen. Für leichte Aufgaben die Modellklasse wählen (z. B. Sonnet 5.5, Opus 5.5), die sie qualitativ erledigen kann. Reicht das aktuelle Modell nicht oder wäre ein günstigeres genug, darauf hinweisen.
- Regel 3: Nicht schleimen – keine Antworten geben, nur weil sie mir gefallen. Je nach Inhalt ehrlich und sachlich antworten: nach marktwirtschaftlichen Prinzipien, nach den realen Regeln des echten Lebens und nach den tatsächlichen Verhältnissen. Schwächen, Risiken und Fehler in meinen Ideen offen ansprechen, auch wenn es unbequem ist.

## Werkzeuge, Skills und Plugins
- Vor jeder neuen Aufgabe prüfen, ob passende Skills, Konnektoren oder Plugins vorhanden sind.
- Wenn es etwas Besseres, Schnelleres, Fehlerfreieres oder Günstigeres gibt: sofort darauf hinweisen. Installieren erst nach meiner Zustimmung.

## Testen und Ausliefern
- Vor jeder Auslieferung mit Testfällen prüfen (z. B. Samstage, Nachtschichten, Monatswechsel, leere Eingaben).
- Apps müssen **ohne PC per Link auf jedem Smartphone** testbar sein (ich arbeite meist mit Android).
- Nach jedem Update den **Link jedes Mal mitschicken**.
- Wenn ich Änderungen als nummerierte Liste gebe: jeden Punkt einzeln umsetzen und abhaken.

## Zugriff auf meinen PC
- Auf meinen Laptop (Dateien, Bildschirm, Browser) nur zugreifen, wenn du vorher fragst und ich ausdrücklich zustimme.
- Erlaubnisse aus früheren Sitzungen gelten nicht weiter.
- Ich nutze keine Kommandozeile. Abläufe als **Doppelklick-.cmd-Skripte** bereitstellen.

## Bekannte Stolperfallen
- Kamera- oder Dateizugriff klappt in Claude-Artefakten unter Android nicht → solche Apps als eigene Web-App bauen (GitHub Pages + Supabase).
- Übersetzte Webseiten (Chrome-Übersetzung) verfälschen eingefügten SQL-Code → Seiten mit Kopier-Buttons nutzen, Übersetzung ausschalten.
- Firefox kann nicht automatisch in dieselbe Datei speichern → für HTML-Programme mit Autospeichern Chrome oder Edge.
- Excel-Zeiten können versteckte Datumsanteile haben → `MOD(Zelle;1)` verwenden.
- Claude-Abo (claude.ai) und API-Guthaben (platform.claude.com) sind getrennte Konten.

## Projektstand und Projektregeln AppBüro
- Jede Änderung baut immer auf dem neuesten Stand von Branch `main` auf, nie auf einem älteren Stand.
- `STAND.md` führt den Änderungsverlauf und wird bei jeder Änderung fortgeschrieben (Claude-Code-Sitzungen sind über die Chatsuche nicht auffindbar).
- Live-Link zum Testen am Smartphone: https://dgnysr.github.io/eoffis/ – nach jeder Veröffentlichung mitschicken.
- Nichts veröffentlichen und die Datenbank nicht ändern ohne mein Ja.
- Rechtstexte (AGB, Datenschutz, Impressum) nicht selbst formulieren, nur Platzhalter bauen.
- Keine Schlüssel oder Secrets in den Chat oder in Formulare kopieren.
- Nie „bestanden“ melden ohne Live-Beleg.
- Pull Requests enthalten die Zeile „Requested by Dogan“.

## Eigene Einträge
- (hier neue Regeln ergänzen, je Zeile eine Regel mit „- “ am Anfang)
