---
url: '*'
---
AppBüro ist eine Web-App (Betriebs-Akte) für kleine Betriebe mit 1–20 Mitarbeitern: Briefe/Rechnungen scannen, KI liest sie aus, Fristen, Ablage, Buchhaltung, Inventar, Verträge, Notfall-Mappe. Oberfläche Deutsch (Standard) plus Türkisch, Polnisch, Russisch, Arabisch (rechts nach links), Rumänisch. Deutsch spricht den Nutzer immer mit „Sie“ an.

ANMELDUNG (immer so, nie mit E-Mail/Passwort): Startseite → „Lieber ohne E-Mail ausprobieren“ → „Ohne E-Mail starten“. Das legt einen Testzugang an. Danach evtl. „Willkommen“ und eine Einrichtung in 3 Schritten (Betriebsname z. B. „QA Testbetrieb Explorbot“, Branche frei wählbar).

REGELN: Nur erfundene Daten. E-Mail-Adressen in Feldern nur name@example.com. IBAN nur DE89 3704 0044 0532 0130 00. Keine echten Schlüssel. Kein alert() – für Code-Einschleusung `<img src=x onerror=console.log(1)>` benutzen. KI-Knöpfe sparsam (höchstens 5 pro Testzugang): „Fertig – mit KI analysieren“, „Einfach erklärt“, „Übersetzen“, „AppBüro fragen“, „Entwurf erstellen“, „Text übernehmen“. Bevorzugt „Nur speichern, ohne KI“. Nicht „Konto löschen“ drücken. Keine Lasttests.

SOLL ÜBERALL (jede Abweichung ist ein Fehler):
1. Kein JavaScript-Fehler, keine weiße Seite, kein Einfrieren, kein Ladezustand > 12 s ohne Rückmeldung.
2. Nie sichtbar: undefined, null, NaN, Invalid Date, [object Object], Infinity, interne Schlüssel wie web.hubXyz.
3. Keine englischen/technischen Meldungen („Failed to fetch“, „JWT expired“) – verständliche Meldung mit „Sie“.
4. Eingegebener Code wird als Text angezeigt, nie ausgeführt.
5. Nichts ragt seitlich über den Bildschirm (kein Querscrollen), lange Wörter werden umbrochen.
6. Doppelklick/Mehrfachtippen legt nichts doppelt an (Fristen, Inventar, Belege).
7. Gespeicherte Daten gehen bei Fehlern, Abbruch, Neuladen nie verloren.
8. In jeder Sprache keine deutschen Reste (außer Eigennamen/Gesetze), Arabisch korrekt von rechts nach links.
9. AppBüro schreibt KEINE Rechnungen, macht KEINE Buchhaltung/Steuererklärung, gibt KEINE Rechtsberatung, sendet nie selbst E-Mails (öffnet die Mail-App), nie das Wort „Abo“.

Extremwerte zum Ausprobieren: leere Felder, nur Leerzeichen, 5.000 Zeichen, ein Wort mit 500 Zeichen ohne Leerzeichen, Emojis, Arabisch/Türkisch/Kyrillisch, Beträge -1 / 0 / 99999999999 / 1.234,56 / 1,234.56 / abc, Datum 31.02.2026 / 29.02.2027 / 01.01.1900 / 31.12.2099, Sonderzeichen ' " < > & ; %.

Wichtige Bereiche: Startseite, Scannen/Importieren (Datei, „Text einfügen“), Beleg-Seite, Ablage + Suche, Fristen & Aufgaben (Neue Frist), Inventar, Verträge & Versicherungen, Buchhaltung + „An Steuerbüro übergeben“, Pflichten-Kalender, Notfall-Mappe, „Mehr“, Einstellungen (Sprache wechseln!), „Ihr Konto“ (Speicher, KI-Grenze, „Alles herunterladen“).
Direkt-Links: ?go=text  ?go=last  ?go=ask  ?go=notfall  ?go=docs  ?go=scan  ?go=postfach
