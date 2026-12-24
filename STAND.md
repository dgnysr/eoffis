# Entwicklungsstand AppBüro Web-App

*AppBüro – digitaler Büroassistent und Betriebsakte für kleine Betriebe (1–20 Mitarbeitende). Bis 10.12.2026 hieß die App „eOffis“; ältere Einträge unten nennen bewusst noch den früheren Namen (Historie).*

**Aktueller Stand:** 19.12.2026 Einladungspflicht AUS (Dogans Ja auf der Karte „Den Einladungscode jetzt entfernen?“): `appbuero_invite_only()` in schema.sql → false, `inviteOnly: false` in config.js/config.example.js. Folge: kein Hinweis „nur mit Einladung“ auf der Startseite, kein Feld „Einladungscode“ im Fenster „Bevor es losgeht“, Server (Datenbank kv, KI, appbuero-api) prüft keinen Code mehr. Einladungscodes, Einlösungen und die Betreiber-Ansicht „Einladungscodes“ bleiben unverändert erhalten; Wiedereinschalten = beide Schalter auf true. Test p3_einladung um Prüfungen „Pflicht aus“ ergänzt. 19.12.2026 Entwurf (Zweig zustimmung-ein-haekchen-v2, NICHT live, wartet auf Dogans Ja): EIN Häkchen „Ich handle als Unternehmer und habe die AGB, die Datenschutzerklärung und den Auftragsverarbeitungsvertrag gelesen. Ich akzeptiere sie.“ wie Rechts-Chat, Art. 9 bleibt eigenes Häkchen mit neuem Rechts-Chat-Wortlaut „Ich gebe in AppBüro möglicherweise Gesundheitsdaten (Art. 9 DSGVO) ein, zum Beispiel durch Scannen oder Hochladen. Für deren Verarbeitung gilt der Auftragsverarbeitungsvertrag. Ich bin als Verantwortlicher für die Rechtmäßigkeit dieser Daten verantwortlich.“, Fassung ENTWURF-2026-12-19B. 19.12.2026 Zustimmungsfenster „Bevor es losgeht“ neu (Dogans Ja, Wortlaut Rechts-Chat): Häkchen 1 „Ich handle als Unternehmer.“, Häkchen 2 „Ich habe die AGB, die Datenschutzerklärung und den Auftragsverarbeitungsvertrag gelesen. Ich akzeptiere sie.“ (alle drei verlinkt), eigenes Häkchen Art. 9 „Ich speichere in AppBüro möglicherweise Gesundheitsdaten (Art. 9 DSGVO). Dafür gilt der Auftragsverarbeitungsvertrag.“; Satz darunter unverändert; Fassung b2b/agb/avv/art9 → ENTWURF-2026-12-19, alle Konten bestätigen einmal neu; Links mit eigenem Text {avv:…} in host.js; nur Deutsch; Tests p2_rechtliches angepasst, alle grün. 17.12.2026 Phase 2 Umbenennung LIVE; 16.12.2026 abends KI-Vorwarnung oben mit „Kunde werden“ LIVE; 16.12.2026 KI-Monatsgrenzen je Paket LIVE; Stand 11.12.2026 (Veröffentlichungsreife Paket P1 „Sicherheit aufräumen“); davor 11.12.2026 (AppBüro LIVE: Mail-Domain appbuero.de bei INWX/Brevo, Umbenennung zusammengeführt); davor 10.12.2026 (Umbenennung eOffis → AppBüro vorbereitet); davor 08.12.2026 (Herz-und-Nieren-Test: 31 Funde + Muster behoben); davor 07.12.2026 nachmittags (schlechte Handyfotos: Foto-Prüfung, Aufbereitung für die KI, Lesbarkeit, „Neu fotografieren“); davor 07.12.2026 (Blindtest-Funde behoben); davor 05.12.2026 (Testphase, Preise, „An Steuerbüro übergeben“, geführte Einrichtung); davor 28.11.2026 (Design 3: ruhige Oberfläche ohne KI-Merkmale; davor 27.11.: Entscheidungen Archiv/Löschung, Geldwäsche 2027, MaBV, gesetzliche Hinweise, Kündigungsfristen) – Paket 1–3, Design 2026, Sicherheit (A), Probezeit (B), Server-Einrichtung per Knopfdruck, Betriebs-Akte: Inventar und Pflichten-Kalender (Branch `main`) – live unter https://dgnysr.github.io/eoffis/

## 24.12.2026 – Endlosschleife in „Buchhaltung“ behoben (Nachtest 2, Dogans Auftrag: sofort)
- Ursache: `VIEWS.acc.after` lud den gespeicherten PC-Ordner nach, solange `S.pcName` leer war. Liefert der Browser einen Ordner ohne Namen, baute sich die Seite endlos neu auf und fragte dabei jedes Mal `shares` ab. Die Zeile stammt vom 08.11.2026, nicht aus der Fassung 14:49; ausgelöst durch den namenlosen Testordner in Konto A (F-57-Test). Freigabe-Links allein lösen sie nicht aus.
- Jetzt: Ordner genau einmal nachladen, leerer Name → „Hauptordner des Laufwerks“; Freigabe-Links höchstens alle 30 s vom Server (sofort neu nach Anlegen/Sperren). Test tests/schleife.js: 9 Seiten, 3 Ordner-Fälle, aktive/gesperrte/abgelaufene Links.

## 24.12.2026 – Bestätigung nach „Konto löschen“ (Löschtest Konto C) – Zweig nachtest-2026-12-24, NOCH NICHT LIVE (Dogans Ja nötig)
- Nach dem Löschen steht auf der Startseite einmalig „Ihr Konto und alle Unterlagen wurden gelöscht.“ (6 Sprachen). Der Hinweis war schon da, verschwand aber durch das Neuladen.
- Reste-Prüfung Konto C in der Datenbank: keine (ER-090).

## 24.12.2026 – Übrige Funde aus Nachtest 2 (Dogans Auftrag)
- KI-Hinweis „Kostet 2 KI-Auswertungen …“ steht jetzt am Beleg in Schritt 3 vor „Antwort“/„Stellungnahme“ (dort startet die KI sofort) und bei „Kündigung schreiben“ im Vertrag.
- Inventar (`invApply`): still zusammengeführt wird nur noch bei gleicher Seriennummer, gleicher Rechnungsnummer oder Lieferschein + Rechnung. Andere Rechnungsnummer = eigener Gegenstand. Rechnungsnummer unbekannt = eigener Gegenstand mit Rückfrage (`dup_of`, Karte „Möglicherweise doppelt“ am Beleg und im Inventar). Meldung über `invResult`.
- Möbel: gewollt wie Geräte ab 20 € netto angehakt (Wortliste), nur unbekannte Stückware ab 250 € ohne Häkchen.

## 24.12.2026 – Funde aus dem Nachtest – LIVE 24.12. nachmittags (Dogans Auftrag 24.12.)
Nur Oberfläche (src/, host.js), keine Änderung an Datenbank oder Server. Neues Modul src/nachtest1224.js (Texte „nt“, 6 Sprachen), Test tests/nachtest_1224.js.
- F-48: Steuerberater-ZIP (`exportZip`) nimmt jetzt `docFile` (E-Rechnung/ZUGFeRD = empfangenes Original), SHA-256 in Uebersicht.csv wird von genau der Datei im ZIP gebildet. Bei Fotos/normalen PDFs gibt es weiterhin kein aufbewahrtes Original (nur die Seiten) → erzeugte PDF mit passender Prüfsumme.
- F-53: Datum bleibt beim Sprachwechsel. F-57: Schreib-Erlaubnis wird vor dem Speichern des Ordners geprüft. F-43: frühere Vorlagentitel (`DUT_FORMER`) und `auto_title` je Frist; selbst geänderte Titel bleiben.
- F-58 Startkachel bei 0 KI; F-06 Gutschrift-Lesekarte ohne Fälligkeit/IBAN; O-25 „Markierung entfernen“ mit Rückfrage; `hoTarget` = eingestelltes Programm (außer ZIP); Antwortentwurf nennt die KI-Kosten vor dem Klick.
- Server-Antwort 429 beim Erneuern der Anmeldung: supabase-js löschte die Sitzung. `authFetch` in host.js gibt 429 als 503 weiter und rechnet die Ablaufzeit nach der Geräteuhr (sonst dauerndes Erneuern bei falscher Uhr).

## 24.12.2026 – Inventar-Vorschlag bei E-Rechnungen ohne KI – LIVE seit 24.12. zusammen mit den Nachtest-Funden (Dogans Ja 24.12. 14:40 Berlin)
- Neues Modul src/inventar.js, Test tests/inventar_regeln.js. Nach dem Speichern einer E-Rechnung Karte „Das könnte in Ihr Inventar gehören“ mit Häkchen; „Mit KI prüfen“ nur auf Knopfdruck. Nichts gefunden → nur kleiner Knopf unten am Beleg.
- Regeln: Zeit-/Verbrauchseinheiten, Leistungen, Verbrauchsmaterial und Zubehör raus; Gerätewörter ab 20 € netto je Stück angehakt (bis 10 Stück); andere Stückware ab 250 € netto ohne Häkchen, in Einzelhandel/Juwelier gar nicht. Werte IR_MIN / IR_MIN_WORD.
- E-Rechnungs-Positionen merken jetzt die Einheit (unit). Ältere Belege ohne Einheit werden trotzdem geprüft.

## 24.12.2026 – Funde aus dem Herz-und-Nieren-Test (F-01 … F-61) – Zweig herztest-2026-12-24, LIVE 24.12. ca. 12:47 Berlin (Dogans Auftrag 24.12.: Funde beheben und Live-Uhrzeit melden)
Nur Oberfläche (src/, host.js); keine Änderung an Datenbank, Server-Funktionen oder Einstellungen. Neues Modul src/herztest1224.js (Texte „hf“ in 6 Sprachen, gemeinsame Bausteine), Test tests/herztest_1224.js (in run_all.sh).
- S2: F-56 Teilen scheitert (Windows: canShare sagt ja, share() bricht mit NotAllowedError ab) → Meldung + „Datei herunterladen“, nichts wird fälschlich als übergeben markiert. F-49 E-Rechnung mit sehr vielen Positionen (Datensatz-Grenze 256 KB): höchstens 500 im Beleg, Original vollständig, bei Fehlern kein halber Beleg. F-06 Gutschrift (Typ 381 u. a., negativer Betrag): nichts zu bezahlen, keine Frist, kein QR-Code. F-22 kein seitliches Scrollen bei langen Namen.
- Daten/Fristen: F-60, F-47 (Datum nötig), F-14, F-40 (Speicher vorher prüfen), F-50/F-28 (Aufbewahrung ab Jahresende: 8 Jahre Buchungsbelege, 6 Geschäftsbriefe/Verträge, 10 Bücher/Abschlüsse), F-52, F-44/F-45 (Bremse nach 5 Fehlversuchen je Gerät: 30 s, dann verdoppelt bis 15 min; schützt nicht gegen direkten Zugriff auf den Server, dort gelten die Grenzen von Supabase).
- F-09: E-Rechnungen starten keine KI mehr ungefragt; Knopf „Auf Anschaffungen prüfen (1 KI-Auswertung)“.
- F-38/F-58: KI-Rest kommt vom Server (ai_usage, nur eigene Zeilen).
- Zwei-Faktor-Anmeldung heißt für Kunden „Zusatzsicherheit beim Anmelden“ (Einstellungen).
- Nicht geändert: F-01, F-20 (kein App-Fehler), F-05 (bunny-Umzug), F-26, F-39, F-41 (gewollt, Testplan anpassen).

## 22.12.2026 – Werkzeug „Testkonten anlegen“ um 6 Konten erweitert (Dogans Ja auf der Karte)
Neu: KI1 (299/300), KIS (Paket Start, 97/120), VOLL80 (160 MB), VOLL95 (190 MB), R-KURZ (Anfrage endet vor dem Testende), MIG (Pflichten mit Vorlagen-Stand vor dem 20.12.). Neue Eingabe „nur“: legt nur die genannten Konten neu an, die übrigen bleiben unberührt. Keine Änderung an der App.

## 22.12.2026 – Anmeldeseiten in 6 Sprachen – Zweig anmeldung-6-sprachen-neu, LIVE 22.12. ca. 14:45 Berlin (Dogans Ja auf der Karte)
Zweig anmeldung-6-sprachen vom 20.12. mit main vom 22.12. (Fehlerliste, Start-Korrektur) zusammengeführt.
Beim Zusammenführen korrigiert: Arabisch „Steuerbüro“ stand als Finanzamt, Polnisch duzte in 12 Texten (jetzt Państwo/unpersönlich, wie in der App).
Startbildschirm, „Ohne E-Mail“, Anmelden, Passwort vergessen/neues Passwort, „Bevor es losgeht“ mit Einladungscode und Zwei-Faktor-Code in DE/TR/PL/RU/AR/RO (Sie-Form, Arabisch rechts nach links). Sprachwahl: schlichte Zeile mit allen Sprachnamen in eigener Schrift oben auf der Seite, ohne Flaggen, ohne Hinweis auf eine Zielgruppe. Reihenfolge: gemerkte Sprache (appbuero.lang) → Browsersprache → Deutsch. Die App übernimmt die Sprache für die Einrichtung und merkt sich spätere Wechsel für die nächste Anmeldeseite. Rechtstexte aus config.js (Häkchen, consentNote) und die Namen Impressum/Datenschutz/AGB bleiben deutsch (kommen aus dem Rechts-Chat). Tests: tests/i18n_audit.js um 20 Prüfungen erweitert.

## 22.12.2026 – Start hängt nicht mehr ohne Ende bei „Daten werden geladen …“ – Zweig haengen-beim-laden, LIVE 22.12. ca. 09:45 Berlin (Dogans Ja auf der Karte)
- Anlass: Dogans Android-Handy. Nachgestellt: Hält ein anderes Fenster der App die Anmelde-Sperre (navigator.locks, supabase-js), wartete der Start ohne Zeitgrenze und ohne eine einzige Server-Anfrage.
- host.js authLock: höchstens 4 s auf die Sperre warten, dann ohne sie weiter (danach je Aufruf 0,2 s, bis sie wieder frei ist).
- src/app.js: auch vor dem Laden (Anmeldung/Zustimmung) nach 15 s Hinweis „lassen sich gerade nicht laden“ mit neuem Knopf „Erneut versuchen“ (lädt die Seite neu).
- Test tests/start_haengt.js (in run_all.sh); mit dem alten Stand rot, mit dem neuen grün.

## 21.12.2026 abends – Fehlerliste Runde 3 (Dogan) – Zweig fehlerliste-runde3-2026-12-21, LIVE 21.12. ca. 21:10 Berlin (Dogans Ja auf der Karte)
- Ein Textbaustein fx.reply („Wir melden uns innerhalb von 2 Werktagen.“, 6 Sprachen) für Bestätigung nach der Anfrage (wn.done), Kontoübersicht (lu.stReq, lu.stReqUntil) und Paketseite (wn.reqSoon, vorher „… melden uns per E-Mail.“). Server-Mails enthalten keinen solchen Satz.
- Freiwilliger Vorschlag: Hinweise (toast) 5,5 s statt 2,6 s sichtbar.

## 21.12.2026 nachmittags – Nachtrag Fehlerliste (Dogan) – LIVE 21.12. ca. 15:20 Berlin (Dogans Ja auf der Karte)
- EO-CL-38: „Erinnerungen einschalten“ hängt nie ohne Ende: Erlaubnis-Frage des Browsers höchstens 60 s (danach Hinweis „keine Antwort … erneut tippen und „Zulassen“ wählen“), Anmelden beim Push-Dienst höchstens 15 s (danach „konnten nicht eingeschaltet werden“), sonst „✓ Erinnerung ist an …“. 6 Sprachen.
- EO-CL-18: „Wir melden uns in Kürze.“ → „Wir melden uns innerhalb von 2 Werktagen.“ (wn.done, 6 Sprachen).

## 21.12.2026 – Kundentest-Fehlerliste (FEHLER_UND_LOESUNGEN.md, 30 offene Nummern) – LIVE 21.12. ca. 13:50 Berlin (Dogans Ja auf der Karte, Commit 7c708ff, Live-Seite prüfen grün: https://github.com/dgnysr/eoffis/actions/runs/50803850015)
- Neues Modul src/fehler1221.js (Texte „fx“ in 6 Sprachen), Test tests/fehlerliste_1221.js (in run_all.sh).
- EO-CL-37: Laden gescheitert (ohne Internet/Server-Fehler) → Hinweis „Keine Internetverbindung … Erneut versuchen“ statt Einrichtungsassistent; automatisch neu laden, sobald online.
- EO-CL-38: Erinnerung einschalten zeigt „Wird eingeschaltet …“, danach „✓ Erinnerung ist an – jeden Morgen zwischen 7 und 8 Uhr“ (auch auf Start), Fehler als verständlicher Satz (Zeitgrenze 20 s), „an“ nur mit echtem Browser-Abo.
- EO-CL-35: Spracheingabe-Fehler (audio-capture, network, no-speech, alle anderen) als ganzer Satz, Cursor ins Textfeld; „aborted“ ohne Meldung.
- EO-CL-05: Mitarbeiter nur 0–999. EO-CL-06: Pflichten-Assistent öffnet sich nach F5 wieder an derselben Stelle. EO-CL-16: PDF über 50 Seiten wird abgewiesen (nicht mehr abgeschnitten), kaputte PDF mit Satz. EO-CL-40: Betrag ohne Währungszeichen → Euro. EO-CL-26: Anforderungs-/Erinnerungsschreiben zählen nicht als Firmenunterlage. EO-CL-22: Monatsordner ohne Umlaut (03_Maerz). EO-CL-23: Währung im Gesamt-Export immer gefüllt. EO-CL-39: Menüleiste deckend. EO-CL-14: Link „Datenschutzerklärung lesen“. EO-CL-18: „Bestätigung ausstehend – … {{mail}}“ + „Erneut senden“. EO-CL-17: Knopf „Branche melden“. EO-CL-33: 12-Sekunden-Uhr startet erst nach Anmeldung/Zustimmung.
- Service Worker: Zwischenspeicher appbuero-shell-v2, ältere appbuero-shell-* werden gelöscht.
- Schon behoben (seit 08.12., geprüft): EO-CL-29, -01, -04, -13, -15, -19, -21, -02, -03, -07, -10, -27, -28, -31; EO-CL-32 (nur noch „AppBüro“, Entscheidung Dogan 21.12.).

## 20.12.2026 abends – LIVE (Dogans Ja 20.12. 17:43 Berlin, Zweig abacus-maengel-2026-12-20): Abacus-Funde behoben
- Übersetzungen (Abacus Auftrag c, jeder Fund gegen Code geprüft): 765 Texte in TR/PL/RU/AR/RO korrigiert – „Steuerbüro“ nicht mehr als Finanzamt (AR/RO/RU), TR einheitlich „mali müşavir“; „Fristschreiben“ = Schreiben mit Frist (nicht Fristverlängerung); „Kein Handlungsbedarf erkannt“ mit Vorbehalt; fehlende Sätze ergänzt (scan.txtCut 50 Seiten, advisorZip Inventarliste, tooLarge, calHow, calGoogleHint, ba.wNote, kto.stTrial „kostenlos“, LIESMICH vollständig); höfliche Anrede durchgehend (TR siz, PL Państwo/unpersönlich, RO dumneavoastră, Nachricht an Vertrauensperson höflich); Zahlformen PL/RU/AR/RO neutral („Liczba stron: 2“), wo keine Pluralregel (herztest.js HZ_PL) greift; „Ablage“ ≠ „Archiv“ in allen 5 Sprachen; Kündigungsfrist/Zahlweise/Kleinunternehmerregelung/Landesfeiertage richtig; docs.searchAsk in allen Sprachen mit Auftrags-Beispiel.
- Deutsch: web.noAi ohne veralteten claude.ai-Satz; „Finalisieren/Finalisiert“ → „Endgültig abschließen/abgeschlossen“; „Fristen in den nächsten 7 Tagen“.
- Neuer Fehler (beim Prüfen gefunden): Löschwort beim Konto-Löschen wurde je nach Handy-Sprache abgelehnt (Türkisch „sil“ → „SIL“ ≠ „SİL“, Polnisch ohne „Ń“, Rumänisch Ş/Ș). Jetzt Vergleich nach App-Sprache ohne Akzente (konto.js ktoWordOk), Test in herztest_fix.js.
- Tests lokal: 1043 Prüfungen, 0 Fehler (+3 neue Löschwort-Prüfungen).
## 20.12.2026 nachmittags – LIVE (Dogans Ja 20.12. 14:34 Berlin: „das, was jetzt machbar ist“; Zweig rechts-antworten-2026-12-20): Rechts-Chat-Antworten 20.12. Punkte 1–7
- Punkt 1 Testvereinbarung: rechtliches/testvereinbarung.html = nur noch der Satz aus dem Rechts-Chat („Mit dem Testzugang erhalte ich 35 Tage vollen Zugang … Es gelten die AGB und der Auftragsverarbeitungsvertrag.“), gilt nur für Testkunden. Satz unter den Häkchen (legal.consentNote) = derselbe Satz mit Links, ohne „Für zahlende Kunden gelten die Fristen aus den AGB“. Fassung test → ENTWURF-2026-12-20 (alle Konten bestätigen einmal neu). Entfallen aus der Testvereinbarung: alte Abschnitte Gerichtsstand, „kein automatisches Abo“, Haftung, KI-Hinweis, Grenzen 5/Tag + 20 MB (veraltet) – müssen in die AGB.
- Punkt 2 Info-Karte „E-Rechnungspflicht“ (6 Sprachen): Empfang seit 2025, AppBüro empfängt XRechnung/ZUGFeRD, Grundprüfung nach EN 16931, Original unverändert, stellt derzeit keine E-Rechnungen aus, ab wann der Kunde selbst ausstellen muss, mit dem Steuerberater klären – ohne Jahreszahlen, weil die Kleinunternehmer-Frage offen ist (passt zur parallel live gegangenen Fassung „nur Empfang“, Test erechnung B5). „Grundprüfung“ statt „prüft nach EN 16931“, weil keine amtliche KoSIT-Prüfung.
- Punkt 3 Häkchen: bereits live seit 19.12. (Fassung 19B), Wortlaut identisch bis auf „(Art. 9 DSGVO)“ im Gesundheitsdaten-Häkchen – unverändert gelassen.
- Punkt 7 KI-Hinweis: Bausteine als Entwurf in agb.html und datenschutz.html (Grenzen 120/300 als Platzhalter).
- Punkt 6 Sacheinlage: nichts in der App.
- Platzhalter (nicht eingebaut): AVV Anlage 2 (Apple/Google, Beleg Sicherung bunny Frankfurt), Impressum (Anschrift/Telefon widersprechen bisherigen Angaben – keine Daten im öffentlichen Repo), §-Nummern AGB § 11 / AVV § 9, Kleinunternehmer-Frage (Steuerberater).
- Folgearbeit (Dogan 20.12.): AGB-Entwurf um „Testzugang“ (keine automatische Umwandlung in einen kostenpflichtigen Vertrag – „Abo“ ersetzt –, Haftung nur Vorsatz/grobe Fahrlässigkeit) und „Anwendbares Recht und Gerichtsstand“ (Köln, soweit Kaufmann) ergänzt – Wortlaut aus der alten Testvereinbarung. AVV Anlage 2: Google-Anmeldung und Push-Dienste der Browser ergänzt (laut Technische Fakten); Apple-Anmeldung ist nicht eingeschaltet → kein eigener Eintrag, Hinweis + Prüfpunkt; bunny-Sicherung Frankfurt: Nachweis als Platzhalter (Bildschirmfoto Speicherzone).
- Tests: p2_rechtliches angepasst + neue Prüfung (Info-Karte 6 Sprachen, KI-Bausteine, AGB-Übernahme, Anlage 2 mit 10 Diensten, Platzhalter). Alle Prüfungen grün (1040, 0 Fehler).

## 20.12.2026 – LIVE (Dogans Ja 20.12. 14:34 Berlin, Commit baac5bb): Vier Auffälligkeiten
Vier Auffälligkeiten aus dem Testplan behoben: „Termin per Sprache“ in Sie-Form (auch TR/PL/RO höflich); E-Rechnungs-Prüfkarte „1 Mangel“ in Einzahl, PL/RU mit drei Formen (einBadKey); Info-Karte „E-Rechnungspflicht“ nennt nur noch den Empfang (Platzhalter bis Rechts-Chat, 6 Sprachen); Freigabe-Seite fürs Steuerbüro in 6 Sprachen (Browsersprache oder ?lang=, Arabisch von rechts), Meldungen nach Server-Code statt deutschem Server-Text. Gesamtprüfung grün.

## 20.12.2026 – Werkzeug „Testkonten anlegen“ (Dogans Ja zur DB-Änderung)
Workflow testkonten.yml + scripts/testkonten.mjs (nur per Hand): legt die Testkonten appbuero-qa-*@example.com nach Teil L2 der Testbeschreibung an bzw. stellt sie neu (Einrichtung über die Live-App, Zustände per SQL, MFA, KI-Verbrauch, Speicher-Zähler VOLL). Zugangsdaten nur verschlüsselt im Protokoll, Klartext nur in der Testbeschreibung im Projektordner. App unverändert.

## 20.12.2026 – LIVE (Dogans Ja 20.12. 12:09 Berlin, Commit 02e28c0): E-Rechnungen empfangen vervollständigt + Pflichten-Kalender
- Server einrichten (duties.sql) + Live-Seite prüfen grün. Echt-Test live per neuem Workflow „E-Rechnungen live prüfen“ (live_erechnung.yml, nur Dispatch, Roboter-Prüfung nur während des Laufs aus): Lauf 50625492614 – XRechnung + ZUGFeRD erkannt, Grundprüfung ok, Originale nach Neuladen Byte für Byte vom Server, Steuerbüro-Datei = Original, Konto gelöscht ohne Reste. Rot nur wegen falscher Prüfbedingungen im Skript (analyzed_at, Inventar-KI-Aufruf je E-Rechnung ist gewollt) – Skript korrigiert.
- **Original unverändert:** Empfangene E-Rechnungen (XRechnung-XML UBL/CII, ZUGFeRD/Factur-X-PDF) werden Byte für Byte in der neuen Sammlung `origs` gespeichert (Base64-Teile ≤ 180.000 Zeichen wegen 256-KB-Grenze je Datensatz, SHA-256, höchstens 10 MB), aus allen Eingängen: Datei importieren, Beleg-Postfach, „E-Rechnung lesen“, „Frühere Belege hochladen“, Teilen. Seitenbilder/XML-Seite sind nur Anzeige-Kopie (`einCopy`, jetzt auch byte-sicher – vorher scheiterte eine XML > 200.000 Zeichen mit Umlauten). Große XML werden aus dem Original ausgelesen (vorher: gekürzt → nicht erkannt). Beleg: Feld `origs` [{pid,name,mime,size,sha256,parts,main}], Knopf „Original herunterladen“.
- **Grundprüfung EN 16931** (Dogan 20.12.: Grundprüfung in der App, KoSIT später): `einvCheck` in src/erechnung.js – Pflichtangaben BR-01–BR-11, BR-16, Positionen BR-21–26, Summen BR-CO-10/13/14/15/16/17/18, BR-S-02, Profil MINIMUM/BASIC WL = Mangel, XRechnung ohne Käuferreferenz = Hinweis. Ergebnis `einvoice_check` im Beleg, Karte „E-Rechnung geprüft“ bzw. „N Mängel gefunden“ (6 Sprachen). Rechnung wird immer gespeichert. Gegen 86 KoSIT-Testrechnungen, 55 Korpus-XML und 76 ZUGFeRD-Korpus-PDFs geprüft: keine Fehlalarme außer echten Summenfehlern und MINIMUM/BASIC WL.
- **Weitergabe:** „An Steuerbüro übergeben“ (DATEV per Mail, Lexware, sevDesk, ZIP, PC-Ordner), Notfall-Mappe, „Alles herunterladen“ geben das Original weiter (XML bzw. ZUGFeRD-PDF), nicht mehr die Bild-PDF ohne XML. Fehlt ein Teil oder passt die Prüfsumme nicht: Kopie wie bisher.
- **Beleg-Postfach:** Mail mit XRechnung-XML + PDF-Ansicht wird EIN Beleg (vorher blieb sie still im Scan hängen). Zwei E-Rechnungen in einer Mail → Hinweis „Bitte jede E-Rechnung einzeln speichern“, Scan öffnet sich.
- **Löschen:** „Endgültig löschen“, Beispiel-Aufräumen, Scan verwerfen/Seite entfernen, Doppelte bei „Frühere Belege“ löschen das Original mit.
- **Pflichten-Kalender (duties.sql, braucht „Server einrichten“):** `alle.versicherungen` nur noch „Trifft evtl. zu“ (Bedingung facts.optional); `alle.erechnung` nur Empfang („E-Rechnungen empfangen und im Original aufbewahren“), keine Termine zum Ausstellen bis zur Bestätigung durch den Rechts-Chat.
- Keine Änderung an schema.sql, keine Secrets. Neuer Test tests/erechnung.js (22 Prüfungen, echtes pdf.js, Muster in tests/einvoice/ – Apache 2.0, Quellen in QUELLEN.txt).

## WEG BIS ZUR VERÖFFENTLICHUNG (Stand 11.12.2026, 18 Uhr – ausführlich in der Arbeitsliste OFFENE_ARBEITEN)
Erledigt (live): Umbenennung AppBüro · INWX/Mail Easy · Dienste umbenannt · P1 Sicherheit · P2 Plätze Rechtstexte · P3 nur mit Einladungscode · Pflichtpunkte 1–3, 5–11.
Pflichtpunkt 12 (90 Tage Lesemodus + 5 Hinweise für zahlende Kunden) LIVE seit 11.12.
Offen, in dieser Reihenfolge (Rechtstexte, Praxistest und Online-Gang hängen an der UG-Übernahme, nicht an einem Datum):
1. 12.12. Server-Lauf, System-Wache, Sicherung, Testzugang-Löschung prüfen.
2. Rechtstexte einsetzen – erst NACH DER ÜBERNAHME DER UG (Hinweis Rechts-Chat 11.12.: Datenschutz-Unterlagen + Lizenzvertrag als Entwurf, AGB/Datenschutzerklärung/Impressum folgen nach UG-Übernahme). Bis dahin nur Platzhalter, nichts fest einbauen, Claude formuliert keine Rechtstexte.
3. ✅ Phase 2 Umbenennung LIVE 17.12. .
4. P4 Umzug bunny.net + appbuero.de (19.12.: Schritte 1–3 erledigt – Zonen appbuero-web, Variablen/Secrets, Workflow „Auf bunny.net veröffentlichen“, Testadresse https://appbuero-web.b-cdn.net/; Schritt 4 Workflow „bunny-Regeln setzen“ für Dateityp .mjs/.webmanifest + Sicherheits-Kopfzeilen) → 5. Repository privat (Punkt 13).
6. pdf.js ≥ 4.8 (Punkt 7, Ja nötig).
7. Praxistest mit fremden Betrieben (nach 2, also nach UG-Übernahme; Einladungscodes aus der App).
8. Fremder Software-Test (mit Einladungscode) → Funde beheben.
9. Vor Online-Gang (nach 2, also nach UG-Übernahme): Startseite, Google-Freigabe + `showGoogle: true`. (Einladungspflicht schon aus seit 19.12.2026.)
10. Vor zahlenden Kunden: Konten auf UG/GmbH, Supabase Pro (Punkt 4), Stripe (P8) + Punkt 12, P5–P7.
11. Ganz am Ende: Menschen-Test (Fiverr) → online.

## PFLICHTPUNKTE VOR DEM START (Dogan 11.12.2026, aus den Technischen Fakten) – vor jeder Umsetzung Dogans Freigabe
Stand 11.12.2026, 18:00 Uhr. Punkte 2 und 3 live belegt: Sicherung 11.12. 2 Teile, 801 Zeilen in Frankfurt probeweise eingespielt. ✅ = live erledigt (Freigabe P1 vom 11.12.), ☐ = offen.
1. ✅ App-Text unter „Mehr“ („Daten verlassen die EU nicht … alle Dienstleister mit AVV“) ersetzt – 6 Sprachen, live seit Commit 74402b3 (siehe P1).
2. ✅ Einzelne Unterlagen endgültig löschbar (Ja 11.12.): Knopf „Endgültig löschen“ im Schritt „Ablegen“ der Unterlage, Rückfrage mit Hinweis auf Aufbewahrungspflicht (bei archivierten Unterlagen mit Datum) und auf Freigabe-Links; löscht Dokument, alle Seitenbilder, zugehörige Fristen/Aufgaben (auch erledigte) und Antwortschreiben im Konto (= auf allen Geräten); Inventar bleibt ohne Verweis. 6 Sprachen. `src/veroeff.js`, Test `tests/einzel_loeschen.js`.
3. ✅ Nächtliche Sicherung ganz in Frankfurt (Ja 11.12.): neue Server-Funktion `appbuero-backup` (fest eu-central-1) liest die Datenbank, verschlüsselt (gleiches Format, AES-256-GCM, BACKUP_KEY), legt Teile `appbuero-<Tag>/part-NNNN.enc` + `manifest.json` (nur Zahlen) bei bunny Frankfurt ab, prüft jeden Teil und spielt ihn probeweise in Probe-Tabellen ein (zurückgerollt). GitHub (`backup.yml`, `systemwache.yml`) stößt nur an, sieht nur Zahlen, hat keinen Datenbank-/bunny-Zugang mehr in diesen Workflows; die Wiederherstellungs-Probe der System-Wache läuft ebenfalls in Frankfurt. Anstoß-Kennwort = sha256('appbuero-backup-trigger:' + BACKUP_KEY). „Server einrichten“ legt BACKUP_KEY, BUNNY_STORAGE_KEY/ZONE/HOST als Supabase-Secrets ab. Wiederherstellen auf eigenem Rechner: `node scripts/backup.mjs --decrypt part-0001.enc part-0002.enc … > sicherung.ndjson`.
4. ☐ Supabase Pro (tägliche Sicherungen, Passwort-Leck-Schutz) – erst wenn das Konto auf die UG läuft; Kosten vorher nennen (Paket P5).
5. ✅ Server-Funktionen fest auf eu-central-1 (Frankfurt) – live, im Funktions-Log belegt (Region eu-central-1 auch bei Aufruf aus den USA).
6. ✅ Funde des Supabase-Sicherheitsberaters behoben (Suchpfade, 3 ungeschützte Funktionen, pg_net) – live geprüft. Rest: `eoffis_plan` (wird in Phase 2 der Umbenennung gelöscht), Passwort-Leck-Schutz (nur mit Pro, Punkt 4).
7. ✅ jsPDF 4.2.1, pdf.js mit `isEvalSupported:false` (offizielle Abhilfe), wöchentliche Lückenprüfung live. Offen: pdf.js auf Version ≥ 4.8 (braucht Laden als Modul) – braucht Ja.
8. ✅ Rückweg zu api.anthropic.com entfernt; Secrets `ANTHROPIC_API_KEY` und `AI_PROVIDER` am 11.12. um 15:13 Uhr von „Server einrichten“ gelöscht (Teil der P1-Freigabe, lief vor Dogans Nachricht „vorher fragen“). Der Anthropic-Schlüssel selbst war laut Notiz seit 05.12. abgelaufen.
9. ✅ AWS-Protokollierung der Modellaufrufe: in eu-north-1 (Region, über die AppBüro alle KI-Aufrufe schickt; dort gilt die Einstellung auch für die Verteilung im EU-Profil) AUS (`loggingConfig: null`), Workflow „Bedrock-Protokollierung prüfen“, 11.12. Andere EU-Regionen sind für das Konto per AWS-Organisationsrichtlinie gesperrt (dort kann auch niemand etwas einschalten).
10. ✅ Google-Knopf ausgeblendet (Dogans Entscheidung 11.12., Variante A): EIN Schalter `showGoogle: false` in config.js blendet „Mit Google …“ überall aus (Anmelden, „Konto sichern“); Google bleibt im Server eingerichtet. **PFLICHT VOR DEM ONLINE-GANG: nach Startseite + Datenschutzerklärung + Google-Freigabe (Status „In Produktion“) `showGoogle: true` setzen** und „Mit Google“ einmal echt testen.
11. ✅ Hinweis an jeder KI-erkannten Frist (P2, 11.12.): Kennzeichen „KI-erkannt – bitte prüfen“ in Fristenliste und „Heute“, Hinweis in der Frist, an den Fristen der Unterlage und im Kalender-Angebot; 6 Sprachen. E-Rechnungs-Daten (aus der Datei) und eigene Erinnerungen nicht gekennzeichnet; ändert der Kunde das Datum selbst, entfällt das Kennzeichen.
12. ✅ Zahlende Kunden nach Vertragsende (Dogans Entscheidung + Mailtexte freigegeben 11.12.) – LIVE seit 11.12. ~18:35 (Dogans Ja, Merge c94a33f; Server einrichten + Live-Seite grün; live geprüft: 2 neue Felder, Funktion nur für den Server, 90 Tage, 0 Konten mit Enddatum → für heutige Kunden ändert sich nichts). Erster Tageslauf mit Teil „contract“: 12.12. 06:00 UTC:
   - Datenbank (`schema.sql`): `subscriptions.paid_until` (bezahlt bis; leer = unbefristet wie heute, später setzt Stripe den Wert) + `contract_notified`; Regel `contract_readonly_days` 90 in `appbuero_plan()`. `appbuero_account` liefert nach Vertragsende `readonly` (90 Tage, Speichern gesperrt), dann `expired`, mit `contract: true`; nach „Ich möchte AppBüro weiter nutzen“ (Anfrage nach Vertragsende) `requested` = alles nutzbar, keine Löschung (gleiche Regel wie beim Test, EO-BT-13). Verlängert (paid_until in der Zukunft) → alles normal, alte Hinweise zählen nicht mehr.
   - `appbuero_contract_due()`: Hinweise Tag 0 (Vertragsende), +30, 14/7/2 Tage vor der Löschung; immer nur die jüngste fällige Stufe (nach Ausfall keine Flut); Löschung frühestens 2 Tage nach dem letzten Hinweis.
   - Server (`appbuero-api` `contractDaily`, im täglichen Lauf): Mails 1–5 genau nach Dogans freigegebenem Text in 6 Sprachen (Arabisch von rechts nach links), Anrede mit Betriebsname, Knopf „Ich möchte AppBüro weiter nutzen“ (?abo=1) + „Alles herunterladen“ (?export=1), Fußzeile mit Impressum/Datenschutz (Anbieter-Name erst, wenn Secret `OPERATOR_NAME` gesetzt ist – kein Platzhalter in echten Mails), zusätzlich Push. Nicht angenommene Mail wird nicht vermerkt → nächster Tag erneut. Vor dem Löschen zweite Prüfung, danach Mail 6 (kurze Bestätigung ohne Knopf).
   - App: Hinweis oben „Die Dienste von AppBüro sind wegen Vertragsende nur noch im Lesemodus. Keine Sorge …“ mit Knopf „Ich möchte AppBüro weiter nutzen“; Erklärung beim Sperren („Wegen Vertragsende …“), 6 Sprachen (`src/veroeff.js` P12_TEXT, `src/konto.js`).
   - Prüfungen: `tests/db/test.sql` (14, u. a. Zeitreise 96 Tage: Hinweise genau Tag 0/30/76/83/88, Löschung Tag 90; Ausfall des Laufs), `tests/functions_test.js` (17, alle 6 Mails in allen 6 Sprachen), `tests/p12_vertragsende.js` (10, App).
   - Offen: Wer setzt `paid_until`? Heute niemand (alle Freischaltungen unbefristet). Kommt mit P8 Stripe; bis dahin kann der Betreiber es per SQL setzen. Löschkonzept (Verarbeitungsverzeichnis) um „90 Tage nach Vertragsende“ ergänzen – Text kommt aus dem Rechts-Chat.
13. ☐ Repository auf privat stellen – nach dem Umzug auf bunny.net (P4).
Vorgeschlagene Reihenfolge der offenen Punkte: 7 (pdf.js) → 13 (nach P4) → 4 (wenn UG) → 12 (mit P8).

## 19.12.2026 – „AppBüro weiter nutzen“ ohne Bezahlung nur 30 Tage LIVE (Dogans Entscheidung 18.12., Ja zum Live-Gang 19.12. 09:03 Berlin, Commit be71671)
- Grund: Bisher schaltete die Anfrage jedes Konto (auch anonym) dauerhaft frei, ohne Lesemodus und Löschung (Widerspruch zur Testphase 35 + 30 Tage, Prüfung 15.12. W1/T1).
- Datenbank (`schema.sql`): Regel `request_days` 30 in `appbuero_plan()`. `appbuero_account` (Test-Weg): `requested` nur bis Anfrage + 30 Tage (`request_until`); danach Lesemodus 30 Tage ab dem späteren Ende (Testende oder Anfrage-Ende), dann Löschung mit Warnung 7 Tage vorher wie beim Test (`trial_end`/`delete_at` entsprechend). `abo_request()` setzt das Datum nur einmal (zweite Anfrage verlängert nicht; nach Vertragsende zählt eine neue). `appbuero_trial_due` berücksichtigt abgelaufene Anfragen wieder.
- Server (`appbuero-api`): vor jedem Löschen zweite Prüfung über `appbuero_account` – gelöscht wird nur bei Zustand `expired` und nie bei Freischaltung.
- App: Zustand bestimmt allein der Server; „Ihr Konto“ zeigt „Anfrage eingegangen – Sie können AppBüro bis TT.MM.JJJJ weiter voll nutzen. Wir melden uns.“ (6 Sprachen, `lu.stReqUntil`).
- Bewusst unverändert: Anfrage nach Vertragsende zahlender Kunden (Pflichtpunkt 12) – es gibt noch keine Zahlenden; vor Stripe (P8) entscheiden.
- Prüfungen: `tests/db/test.sql` (+14), `tests/functions_test.js` (+1), `tests/blindtest_fix.js` (+1). Gesamt 1006 Prüfungen, 0 Fehler.
- LIVE 19.12.: Server einrichten grün, Live-Seite prüfen grün, System-Wache 14/14; Datenbank gelesen: request_days 30, neue appbuero_account/abo_request/appbuero_trial_due aktiv, 0 Konten mit Anfrage. Testreihe 1015 Prüfungen (2 Zwei-Faktor-Prüfungen unter Last Zeitgrenze, einzeln 7/7 grün).

## 17.12.2026 – Phase 2 Umbenennung LIVE (Dogans Ja 17.12. 22:36 Berlin, Commit 03b5b84)
Live-Nachweis: „Server einrichten“ grün (eoffis-api, EOFFIS_ENC_KEY, Wache-Konto entfernt), danach live gelesen: 0 Funktionen `eoffis*`, `share_attempt(p_id, p_hash)`, Cron nur `appbuero-morgen`, Server-Funktionen nur appbuero-api/appbuero-backup/smooth-processor; „Live-Seite prüfen“ 35/35 und „System-Wache“ 14/14 grün. Brevo-Weiterleitung `belege.eoffis.de`: erst 403 („api key is not authorized for resource webhooks“ – Brevo-Schlüssel darf Webhooks nur lesen/schreiben, nicht löschen). 18.12. (Dogans Ja): Schlüssel-Bereich Webhooks kurz auf „Alle“, Weiterleitung per „Server einrichten“ gelöscht, Bereich zurück auf „Lesen/Schreiben“; Kontrolllauf grün ohne alten Eintrag, belege.appbuero.de weiter PASS. „Server einrichten“ loggt Brevo-Fehlertexte jetzt mit (c83dd36).
- 18.12. (Dogans Ja): Turnstile-Widget „AppBüro Anmeldung“ ohne eoffis.de/eoffis.com (+www); bleibt: appbuero.de, www.appbuero.de, dgnysr.github.io (Site-Key unverändert). Danach „Live-Seite prüfen“ 35/35 und System-Wache 14/14 grün (Roboter-Prüfung an, lehnt ohne/falsches Token ab).
- 18.12. (Dogans Ja): Brevo-API-Schlüssel heißt jetzt „AppBüro“ (Schlüssel und Rechte unverändert; Brevo-Organisation hieß schon „AppBüro“). Danach System-Wache 14/14 grün (Mail-Versand mit Anhang → Postfach, Anmelde-Mails über Brevo).
- 18.12. (Dogans Ja): GitHub-Secret `EOFFIS_ENC_KEY` war nicht vorhanden (nur Namen geprüft). IONOS eoffis.de: 12 Brevo-Einträge gelöscht (MX/TXT/DMARC/DKIM von `belege`, brevo-code, brevo1/2-DKIM, mail/img.mail/r.mail). Unverändert: IONOS-Postfach info@eoffis.de (MX mx00/mx01, SPF, IONOS-DKIM, autodiscover, _dmarc) und Standard-Website-Einträge.
- 18.12. (Dogans Ja): Brevo-Domains eoffis.de und belege.eoffis.de gelöscht; alter Absender „eOffis <privat>“ gelöscht, dafür Absender „AppBüro <info@appbuero.de>“ angelegt (sofort verifiziert, DKIM appbuero.de, DMARC ok). Brevo hat jetzt nur noch appbuero.de + belege.appbuero.de. System-Wache danach: Mail-Ketten grün; einziger Fehler „Sicherung wiederherstellbar“ (bunny.net-Liste → 401) besteht schon seit 13:25 (11:38 noch grün) und hängt nicht an der Umbenennung.
Vorbereitung vom 12.12. (Branch `phase2-umbenennung`) auf den aktuellen Stand von `main` übertragen, alle Tests grün.
- **Datenbank (`schema.sql`):** alte Funktionen `eoffis_account`, `eoffis_mailkey`, `eoffis_plan`, `eoffis_trial_due` werden gelöscht (live geprüft: nichts ruft sie mehr auf); `share_attempt` ohne zweiten Prüfwert `p_hash_alt` (live 0 aktive Freigabe-Links, alte Links seit 15.12. abgelaufen).
- **Server (`appbuero-api`, `freigabe.js`):** `check_alt` entfernt.
- **„Server einrichten“ (`supabase_setup.mjs`) räumt einmalig auf:** alte Server-Funktion `eoffis-api` (live noch aktiv, alter Code ohne Einladungs-/Zwei-Faktor-Prüfung), Supabase-Secret `EOFFIS_ENC_KEY`, Konto `eoffis-wache@example.com`, Brevo-Weiterleitung `belege.eoffis.de`; Cron-Übergangsname `eoffis-morgen` entfällt (live nur noch `appbuero-morgen`).
- Live-Bestand 17.12. (nur gelesen): keine Testkonten `eoffis-qa-*` mehr, 0 Kundendaten-Zeilen mit „eOffis“ (eine empfangene Mail enthält das Wort im Text – Kundendokument, bleibt unverändert).
- **Bleibt bewusst bis zum Umzug auf appbuero.de:** Live-Adresse/Repository-Name `dgnysr/eoffis`, Übernahme `eoffis.*`-Browserspeicher (`host.js`), `eoffis-fs` (`src/buchhaltung.js`), alte Caches (`sw.js`), Repo-Variable `BUNNY_STORAGE_ZONE=eoffis-sicherung`. Bis 10.01.2027: Entschlüsseln alter Sicherungen (`EOFFISBK1`, `eoffis-*.enc`).
- **Außerhalb des Codes offen (je Dogans Ja):** Turnstile-Widget enthält noch eoffis.de/eoffis.com (+www); GitHub-Secret `EOFFIS_ENC_KEY` falls vorhanden (für Claude nicht lesbar); Brevo-Kontoname „eOffis“; IONOS-Einträge eoffis.de (MX belege, Brevo); Dokumente im Projektordner (Startseiten-Entwurf, Vertrieb, Testplan) nennen noch „eOffis“.

## 18.12.2026 abends – LIVE (Dogans Ja 18.12. 21:00 Berlin): Zustimmung zwei Häkchen + Satz, AVV Anlage 2, Einführungspreis 3 Monate ab Online-Gang + 12 Monate Preisgarantie. Alle Punkte stehen auf /mnt/project-files/rechtstexte/ANWALT_PRUEFLISTE.md; ändert der Anwalt etwas, wird nachgezogen. Bestehende Konten stimmen einmal neu zu.

## 18.12.2026 – ENTWURF: AWS-Zeile in AVV Anlage 2 nach Rechts-Chat (18.12.), Entwurf auf neuesten main gebracht
Anlage 2: „Amazon Web Services (Amazon Bedrock)“, Zweck KI-Auswertung, Verarbeitung innerhalb der EU (Region eu-north-1, EU-Inferenzprofil), US-Unternehmen, Zugriffe aus Drittländern (Support) nicht auszuschließen, Absicherung über AWS-Auftragsverarbeitungsvertrag [Prüfung: Standardvertragsklauseln im AWS-DPA] [Prüfpunkt Anwalt]. Anthropic steht nicht in Anlage 2 (App nutzt nur Bedrock EU). Platzhalter in eckigen Klammern bleiben für den Anwalt. Zweig mit main zusammengeführt (Umbenennung Phase 2). 1004 Prüfungen, 0 Fehler. Nicht live.

## 17.12.2026 mittags – ENTWURF: Einführungspreis 3 Monate ab Online-Gang + Preisgarantie 12 Monate (Dogan 17.12.)
EO_PRICES.goLive '2027-01-01', introMonths 3 → introUntil wird berechnet (31.03.2027). Verschiebt sich der Online-Gang, nur goLive ändern; App-Text und KI-Hinweis folgen, Startseite von Hand. Text: „Einführungspreis bis {{date}}. Wer bis dahin startet, erhält eine Preisgarantie für 12 Monate ab Vertragsbeginn.“ (6 Sprachen). Test p2_rechtliches (Enddatum inkl. Monatsende/Schaltjahr), paket13.

## 17.12.2026 – ENTWURF (Zweig rechts-antworten-2026-12-17, nicht live): Antworten Rechts-Chat zu Zustimmung, Anlage 2, Testvereinbarung-Satz, Einführungspreis
Auf neuestem main aufgebaut (enthält Zweig avv-entwurf-2026-12-13). Noch ohne Anwaltsprüfung.
- Zustimmung: zwei getrennte, nicht vorausgewählte Häkchen „Ich nutze AppBüro für meine gewerbliche oder berufliche Tätigkeit.“ (b2b, ENTWURF-2026-12-17) und „Ich habe die AGB und die Datenschutzerklärung gelesen und akzeptiere sie.“ (agb, mit Links), dazu das bestehende Häkchen Art. 9. Darunter der Satz (legal.consentNote) „Mit der Registrierung bestätige ich … Für zahlende Kunden gelten die Fristen aus den AGB.“ mit Links; er deckt AVV und Testvereinbarung (ohne eigenes Häkchen). Jede Vereinbarung wird weiter einzeln mit Fassung gespeichert. „Ein Häkchen für alles“ (consentText) entfernt.
- AVV Anlage 2: je Dienst Name, Sitz, Zweck, Art der Daten, Ort, Drittland (Supabase, AWS Bedrock, Brevo, bunny.net, Cloudflare Turnstile, GitHub Pages, INWX, IONOS); Absatz Drittlandübermittlung (Standardvertragsklauseln) und Änderungshinweis 30 Tage (App + E-Mail). Fassung avv ENTWURF-2026-12-17. Prüfpunkte gelb.
- Einführungspreis: „Einführungspreis bis {{date}}.“ statt „… behält diesen Preis dauerhaft“ (6 Sprachen); Startseiten-Entwurf ebenso. Netto + brutto bleiben.
- Tests: p2_rechtliches neu (Häkchen + Satz, Anlage 2, Preistext), paket13 angepasst. 999 Prüfungen, 0 Fehler.

## 16.12.2026 abends – KI-Vorwarnung oben mit Knopf „Kunde werden“ (Dogans Ja 16.12. 18:51 Berlin)
- Ersetzt den einmaligen Toast „Noch n von 300 …“: Hinweis steht an der Stelle des Speicher-Hinweises (Start, Ablage, Scannen, Mehr), sobald ≤ 20 % übrig sind (mindestens bei 2), bei 0 rot. Gilt bis Monatsende (Serverzeit UTC).
- Text: „Noch 60 von 300 KI-Auswertungen in diesem Monat. Einführungspreis bei Anmeldung bis 31.03.2027: Start 14,90 €, Komplett 29,90 € netto im Monat.“ + Knopf „Kunde werden“ → „AppBüro weiter nutzen“ (unverbindliche Anfrage, kassiert nichts). Preise/Datum aus EO_PRICES; danach „Als Kunde ab 19,90 € netto im Monat.“ „dauerhaft“ erst nach Bestätigung durch den Rechts-Chat. Nach Anfrage/als Kunde nur der Hinweis. 6 Sprachen, nie „Abo“.
- Technik: src/konto.js (ktoAiQuota, merkt den Rest aus dem Ereignis appbuero-ai-quota in localStorage appbuero.aiQuota); host.js meldet auch eine aufgebrauchte Monatsgrenze. Keine Server- oder Datenbankänderung. Tests: paket4 K05b, konto_anzeige angepasst.

## 16.12.2026 – KI-Monatsgrenzen je Paket + Link „?tarif=1“ LIVE (Dogans Ja 16.12. 18:01 Berlin)
- Entscheidung Dogan 16.12. (nach Preisprüfung): Start 120 KI-Auswertungen + 3 $ Kostenbremse je Monat, Komplett und Testphase 300 + 5 $. Ohne E-Mail bleibt 5 am Tag. Tageslimit 150 entfällt.
- Datenbank: `subscriptions.plan` ('start' | 'komplett', leer = Komplett), `ai_usage.usd` (Kosten je Konto und Tag), neue Server-Funktionen `ai_take_month` (zählt den Kalendermonat, sperrt Parallelaufrufe) und `ai_user_spend_add`. Alte `ai_take` bleibt bis zum Aufräumen bestehen.
- KI-Funktion: Grenzen über Secrets AI_START_MONTH_LIMIT / AI_FULL_MONTH_LIMIT / AI_START_MONTH_USD / AI_FULL_MONTH_USD (Standard 120/300/3/5); verständliche Meldung bei erreichter Grenze; Antwort enthält den Verbrauch.
- App: Hinweis „Noch n von 300 KI-Auswertungen in diesem Monat“ ab 80 %, höchstens einmal am Tag (6 Sprachen); Paketlisten 30→120 und 150→300.
- Wort „Tarif“ statt „Abo“ (Dogan 16.12.): In App, Mails und Rechtstext-Seiten stand schon kein „Abo“ mehr. Neu: Links in Mails/Push heißen `?tarif=1`; alte Links `?abo=1` funktionieren weiter. Interne Namen (z. B. `abo_request`) bleiben unsichtbar.
- Monatswechsel nach Serverzeit (UTC): Neuer Monat beginnt in Deutschland um 1 Uhr (Sommer 2 Uhr).

## 16.12.2026 – Häkchen Gesundheitsdaten (Art. 9 DSGVO) live (Dogans Ja)
Im Fenster „Bevor es losgeht“ kommt ein viertes Häkchen: „Falls ich Gesundheitsdaten oder andere besondere Daten (Art. 9 DSGVO) speichere, habe ich dafür eine Rechtsgrundlage.“ mit Link (lesen) auf die AVV. config.js legal.require: kind art9, Fassung ENTWURF-2026-12-15, einmal beim Konto-Start, bestehende Konten bestätigen es einmal beim nächsten Öffnen. Nur dieses Häkchen aus Zweig avv-entwurf-2026-12-13 übernommen; „ein Häkchen für alles“, AVV-Text/Anlage 2 und Testvereinbarung-Text bleiben Entwurf (warten auf Rechts-Chat). Keine Datenbank-Änderung (kind passt zur Prüfregel). Test: p2_rechtliches.

## 15.12.2026 – ENTWURF: Testvereinbarung (Rechts-Chat) + Zustimmungssatz für Test- und zahlende Kunden
rechtliches/testvereinbarung.html mit Text aus dem Rechts-Chat (Fassung test ENTWURF-2026-12-15, Betreiber Platzhalter). consentText: „… Ich habe die für mich geltenden Unterlagen gelesen (AGB, AVV sowie bei Testzugang die Testvereinbarung) und stimme ihnen zu. …“. Abweichungen zur App an Rechts-Chat gemeldet: 5 KI/20 MB nur ohne E-Mail (mit E-Mail 150/200 MB); kein Hinweis vor KI-Tageslimit; Punkt 5 „bevor die App sie einträgt“ (App trägt sofort mit Kennzeichen ein); Wort „Abo“. 977 Prüfungen, 0 Fehler.

## 15.12.2026 – ENTWURF (Zweig avv-entwurf-2026-12-13, nicht live): ein Absatz, ein Häkchen + Art. 9
config.js legal.consentText = ein Absatz mit allen Erklärungen ({test} {avv} {agb} → Links); host.js zeigt dann EIN Häkchen, speichert aber jede Vereinbarung aus require einzeln (Art + Fassung + Zeit). Neu in require: art9 (Fassung ENTWURF-2026-12-15). AVV-Entwurf 13.12. mit Sitz Köln/Geschäftsanschrift und Testkonten-Frist. Offen vor Live: Anlage 2 vom Rechts-Chat, Bestätigung „ein Häkchen“ und „AGB … stimme zu“, Betreibername, Dogans Ja. 976 Prüfungen, 0 Fehler.

## 15.12.2026 – AVV-Entwurf vom 13.12.2026 eingebaut (Text aus dem Rechts-Chat)
rechtliches/avv.html: Abschnitte 1–12 + Anlagen 1–2 wörtlich aus dem Rechts-Chat; „[Prüfpunkt Anwalt]“ gelb markiert (mark in seite.css). Abweichungen nur: „eOffis“ → „AppBüro“, Auftragnehmer als Platzhalter (data-op name/address, kommt aus config.js). Fassung avv ENTWURF-2026-12-11 → ENTWURF-2026-12-13 → alle Konten bestätigen den AVV einmal neu. Test in p2_rechtliches (Köln, 90 Tage, 5 Hinweise, kein Klarname). 972 Prüfungen, 0 Fehler.

## 15.12.2026 – KI-Fristen-Hinweis neu formuliert + Symbol-Fehler behoben (Dogans Ja)
Hinweis klein und grau direkt unter dem Datum (Frist) bzw. unter den erkannten Terminen (Schreiben) statt als Karte oben. Texte (6 Sprachen, src/veroeff.js vr.aiTask/aiHint): Frist „Für Sie aus dem Schreiben erkannt, damit Sie keine Frist übersehen. Bitte kurz mit dem Original abgleichen – keine Rechtsauskunft.“ · Schreiben „AppBüro hat diese Termine für Sie markiert, damit Sie keine Frist übersehen. Bitte kurz mit dem Schreiben abgleichen – keine Rechtsauskunft. AppBüro übernimmt keine Gewähr für Fristen.“ Bewusst nicht „damit keine Frist verstreicht“ (klingt nach Zusage). Fehler seit 11.12.: ⓘ-Symbol in p.small ohne Größe → bildschirmbreit; CSS in shell.html + Test (p2_rechtliches). 971 Prüfungen, 0 Fehler.

## 14.12.2026 – Häkchen „Unternehmer + AGB“ vor der ersten Nutzung
Im Fenster „Bevor es losgeht“ (Zustimmung wie Testvereinbarung/AVV, gespeichert in public.consents mit Fassung + Zeitpunkt) kommt ein drittes Häkchen: „Ich handle als Unternehmer und bin kein Verbraucher. Ich habe die AGB gelesen.“ mit Link (lesen) auf rechtliches/agb.html. config.js legal.require: kind b2b, Fassung ENTWURF-2026-12-14. Bestehende Konten bestätigen es einmal beim nächsten Öffnen. Keine Datenbank-Änderung nötig. Fenster ist wie bisher nur auf Deutsch. Tests: p2_rechtliches (Prüfung der 3 Zustimmungen), gesamt 971/0.

## 14.12.2026 – Roboter-Prüfung (Turnstile) wird täglich echt getestet
Anlass: Cloudflare meldete beim Widget „AppBüro Anmeldung“ „Siteverify wird nicht aufgerufen“. Befund: Die App gibt den Token an Supabase weiter, Supabase prüft ihn selbst bei Cloudflare (Bot Protection, Secret TURNSTILE_SECRET); Site Key passt zum Widget. In den 24 Std. davor gab es keine echte Anmeldung → 0 % erklärbar. Lücke: Die System-Wache prüfte nur den Schalter „an“. Neu: Sie schickt täglich „Passwort vergessen“ für niemand@example.invalid ohne und mit falschem Token; beides muss mit Captcha-Fehler abgelehnt werden, sonst rot. Kein Konto, keine Mail. Test in tests/systemwache_test.js (auch Fall „falscher Token kommt durch“ → rot).

## 13.12.2026 – Private Angaben aus dem öffentlichen Code
- `tests/postfach.js`: echte Mail-Adresse und Postfach-Kennung durch Beispielwerte ersetzt; Betreiber-Hinweis in diesem Dokument neutral (in main seit 4e4fa59).
- `tests/p2_rechtliches.js`: Schutzprüfung „keine echten Betreiberdaten“ nennt die Sperrwörter nicht mehr im Klartext, sondern als Prüfwerte (sha256, 16 Zeichen; Wörter und Wortpaare, ohne Akzente). Hinweis: Prüfwerte verhindern das Mitlesen, nicht gezieltes Raten.
- Offen (Dogans Entscheidung): alte Angaben stehen noch im Git-Verlauf.

## 13.12.2026 – Schneller Start live (Dogans Ja 07:32 Berlin)
- PDF-/ZIP-Bibliotheken (pdf.js, jsPDF, JSZip, pdf-lib) nur noch prefetch + Einbinden bei Bedarf (libsReady() in app.js, SRI aus #libs-JSON); Service Worker sichert sie weiter für ohne Internet. Schutz gegen Einbetten (host.js), Kontrast Hinweistext #5f6672 (5,2:1).
- Lighthouse lokal: erster Inhalt Handy 16,4 → 8,1 s, PC 2,8 → 1,5 s; Barrierefreiheit 100. Gesamtlauf 969/0. live_check prüft auch die nachgeladenen Dateien; Live-Seite prüfen grün.

## 13.12.2026 – Push-Hinweis „zwischen 7 und 8 Uhr“ live (Dogans Ja)
- Tageslauf 06:00 UTC = 7 Uhr Winter / 8 Uhr Sommer; Text in 6 Sprachen angepasst, Test P2-PT in tests/paket2.js. Live-Seite prüfen grün.

## 12.12.2026 – Zwei-Faktor-Anmeldung für Kunden live (Dogans Ja 12.12. 14:56 Berlin)
- Einstellungen → Karte „Zwei-Faktor-Anmeldung“ (Code-App, TOTP), freiwillig; Anmeldung fragt danach den Code ab (mfaGate in host.js). DB: public.mfa_ok() + restriktive Regeln „nur mit zweitem Faktor“ auf 8 Tabellen + Dateien; Server-Funktionen antworten 403 mfa_required ohne Code. Einladungscodes-Verwaltung verlangt ebenfalls mfa_ok().
- Merge d09b09d; Gesamtlauf 964 Prüfungen, 10 Zeitüberschreitungen unter Last (Paket11 allein 19/19 grün). Server einrichten 25/25, Live-Seite prüfen grün. Live-DB: 9 restriktive Regeln, mfa_ok vorhanden, 0 Faktoren.
- NUR ANGENOMMEN: Einrichten mit echter Code-App gegen Live (Roboter-Prüfung blockiert Cloud-Tests) → mit Dogan am Handy testen.

## 12.12.2026 – pdf.js 6 live (Dogans Ja 12.12. 14:50 Berlin)
- pdf.js 3.11 → 6.5.438 (legacy ESM: vendor/pdf.min.mjs + pdf.worker.min.mjs, als type=module mit SRI). Behebt GHSA-wgrm-67xf-hhpq; .github/luecken_akzeptiert.txt ohne akzeptierte Lücke. ZUGFeRD-Anhänge über getAttachmentContent (v6 liefert Map ohne Inhalt).
- scripts/lueckenpruefung.mjs: Datei der akzeptierten Lücken per Env LUECKEN_AKZEPTIERT überschreibbar (nur Test).
- Gesamtlauf 951 Prüfungen, 0 Fehler; Live-Seite prüfen, Lückenprüfung, Bibliotheken bereitstellen grün (lädt vendor/pdf.min.mjs).
- Ebenfalls gebaut, NICHT live: Zwei-Faktor für Kunden (Branch p7-zwei-faktor, braucht DB-Änderung + eigenes Ja). Datenpannen-Ablauf, Umzugsanleitung, Lade-/Sicherheitsbericht nur im Projektordner (nicht im Repo).

## 11.12.2026 – Veröffentlichungsreife P3: Test nur mit Einladungscode (Dogans Freigabe P1–P3)
- **Sperre im Server** (nicht nur in der App): ohne eingelösten Code speichert ein Konto nichts (Trigger `kv_guard_write` → `appbuero_invite_required`), keine KI, keine Freigaben, keine Erinnerungs-Geräte, keine Branchen-Vorschläge, kein Lexware-Schlüssel.
- **EIN Schalter** `public.appbuero_invite_only()` in schema.sql (heute `true`) + Hinweis `inviteOnly: true` in config.js. Zum öffentlichen Start beide umstellen.
- **Bestandskonten** (angelegt vor 11.12.2026 18:00 UTC: Betreiber, Testkonten, Wache) gelten als eingeladen.
- **Kunde:** Startseite zeigt „nur mit Einladung“; nach dem Start fragt das Fenster „Bevor es losgeht“ zusätzlich nach dem Einladungscode (Groß/klein, Leerzeichen, Bindestrich egal). 5 Fehlversuche → 15 Minuten gesperrt. Verbrauchte/abgelaufene Codes mit eigenem Hinweis.
- **Betreiber** (E-Mail in `operators`, bestätigt): „Mehr“ → „Einladungscodes“: Anzahl (1–50), Notiz, Nutzungen je Code, Gültigkeit in Tagen → Codes `XXXXX-XXXXX` werden NUR einmal angezeigt („Alle kopieren“); gespeichert ist nur ein Prüfwert (SHA-256). Übersicht zeigt Notiz, Nutzung, Ablauf – keine Codes.
- Server-Selbsttest prüft live: neues Konto ohne Code speichert nichts, Einmal-Code einlösen, danach speichern. „KI-Test live“, „Herunterladen und Löschen live prüfen“ und System-Wache angepasst (Einmal-Code bzw. Eintrag für Testkonten). **Fremde Test-Dienste (QA.tech, Explorbot) brauchen künftig einen Code** – vor dem Lauf erzeugen.
- „Start“ in der App zeigt unten Impressum · Datenschutz · AGB (Handytest Dogan).
- Prüfungen: `tests/p3_einladung.js` (12), DB-Tests P3 (14), Funktionen (2), Server-Einrichtung angepasst.

## 11.12.2026 – Veröffentlichungsreife P2: technische Plätze für die Rechtstexte (Dogans Freigabe P1–P3)
- **Betreiber zentral** in `config.js` → `legal.operator` (heute nur Platzhalter `{{BETREIBER}}` …). Betreiberwechsel (neue GmbH) = nur dort ändern.
- **Seiten** `rechtliches/impressum.html`, `datenschutz.html`, `agb.html`, `avv.html`, `testvereinbarung.html`: Platzhalter-Bereich zwischen den Kommentaren „RECHTSTEXT“; Betreiberangaben kommen per `seite.js` aus config.js. Texte liefert der Rechts-Chat – Claude schreibt keine Rechtstexte.
- **Links** Impressum · Datenschutz · AGB auf jeder Anmeldeseite und im Zustimmungsfenster; „Mehr“ → **Rechtliches**: Anbieter + alle 5 Texte (andere Sprachen mit Hinweis „auf Deutsch“).
- **Zustimmung** vor der Nutzung (`legal.require`: Testvereinbarung + AVV, je mit Fassung): Fenster „Bevor es losgeht“ mit Häkchen, „Zustimmen und weiter“ / „Nicht zustimmen und abmelden“. Neue Tabelle `public.consents` (Art, Fassung, Weg, Zeit vom Server; nur anfügen, nichts änderbar; mit Konto gelöscht). Neue Fassung → `version` in config.js erhöhen → alle bestätigen beim nächsten Öffnen nur die geänderte neu. Zustimmungen sind in „Alles herunterladen“ enthalten.
- **KI-Fristen-Hinweis** (Pflichtpunkt 11) siehe oben.
- **Cookie-Hinweis:** nicht eingebaut – AppBüro setzt keine Cookies und nutzt keine Analyse/Werbung; nur technisch nötige Speicher im Gerät (Anmeldung, Einstellungen, Offline-Hülle). Turnstile (Cloudflare) als Roboter-Schutz. Bewertung durch den Rechts-Chat (§ 25 TDDDG) – siehe Technische Fakten.
- Prüfungen: `tests/p2_rechtliches.js` (22), DB-Tests für `consents` (7).

## 11.12.2026 – Veröffentlichungsreife P1: Sicherheit aufräumen (Dogans Freigabe P1–P3)
- **KI nur Bedrock EU, ohne Rest:** Der frühere Weg zu api.anthropic.com (USA) ist aus der KI-Funktion entfernt (auch kein Notbetrieb, keine Umschalter `AI_PROVIDER`/`AI_US_FALLBACK`). Die Funktion startet nur mit EU-Region (`eu-…`) und EU-Modell (`eu.…`), sonst 503 `not_configured` ohne technische Einzelheiten. „Server einrichten“ löscht nach dem Bereitstellen die alten Secrets `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `AI_PROVIDER`, `AI_US_FALLBACK`; der Workflow übergibt sie nicht mehr.
- **Server-Funktionen immer in Frankfurt:** App (`host.js`), Freigabe-Seite, täglicher Lauf (pg_cron), Brevo-Eingang (Beleg-Postfach) und Selbsttest rufen die Funktionen mit `?forceFunctionRegion=eu-central-1` auf (sonst startet Supabase sie im nächstgelegenen Rechenzentrum, z. B. USA). Query-Parameter statt Kopfzeile wegen CORS.
- **Datenbank (Supabase-Sicherheitsprüfung):** feste Suchpfade für `kv_mine`, `kv_touch`, `appbuero_plan`; Trigger-Funktionen `kv_guard_write`, `kv_account_bytes`, `kv_touch` und Supabases `rls_auto_enable` nicht mehr direkt aufrufbar; `pg_net` vom öffentlichen Schema nach `extensions` (einmal entfernen und neu anlegen, im selben Schritt wie der Zeitplan). `eoffis_plan` bleibt bis Phase 2 der Umbenennung (alter Name, wird dann gelöscht). Bleibt offen: Schutz vor bekannten Passwörtern (nur mit Supabase Pro, Paket P5).
- **Bibliotheken:** jsPDF 2.5.1 → 4.2.1 (alle bekannten Lücken bis 4.2.0, u. a. PDF-/JavaScript-Einschleusung, DoS). pdf.js bleibt 3.11.174, öffnet PDFs aber nur mit `isEvalSupported:false` (offizielle Abhilfe für CVE-2024-4367; CSP verbietet eval zusätzlich). Umstieg auf pdf.js ≥ 4.8 braucht Laden als Modul (kein UMD mehr) – offen.
- **Wöchentliche Lückenprüfung:** Workflow „Lückenprüfung“ (`luecken.yml`, montags 05:23 UTC, auch bei Änderung von `vendor/VERSIONS`) prüft alle ausgelieferten Bibliotheken und die npm-Pakete der Server-Funktionen gegen die npm-Lückendatenbank (`scripts/lueckenpruefung.mjs`). Rot → Fehlermail. Begründete Ausnahmen in `.github/luecken_akzeptiert.txt` (derzeit nur pdf.js, s. o.).
- **Eigenes Fehlerprotokoll:** Die App meldet unerwartete Fehler an die Tabelle `client_errors` (nur Fehlertext, eigene Datei/Zeile, App-Version, grobe Geräteart; kein Konto-Bezug; E-Mail-Adressen, Links, Ziffernfolgen entfernt; höchstens 5 je Seitenaufruf; Abbrüche, Netzfehler und Browser-Erweiterungen nicht). Nur der Server liest; höchstens 300 Meldungen/Stunde; Löschung nach 30 Tagen; täglicher Lauf mailt dem Betreiber eine Kurzfassung, wenn es Fehler gab.
- **Datenschutz-Kurztext in der App (6 Sprachen) wahrheitsgemäß:** „Ihre Daten verlassen die EU nicht“ und „Alle Dienstleister arbeiten mit AVV“ entfernt (nicht belegt). Neu: Speicherung Frankfurt, KI in EU-Rechenzentren ohne Training, Hilfsdienste außerhalb der EU (Sicherung, Roboter-Schutz, Push) mit Verweis auf die Datenschutzerklärung, andere Kunden sehen nichts. Alte, nicht mehr genutzte Texte („Claude (Anthropic)“) aus `HOST_TEXT` entfernt.
- **Tests:** neu `tests/p1_sicherheit.js` (u. a. echte jsPDF-4.2.1-Funktionen, Fehlerprotokoll in der Web-App, Lückenprüfung), Erweiterungen in `db/test.sql`, `functions_test.js`, `setup_test.js`; Test-Weiterleitungen verlangen jetzt die Frankfurt-Vorgabe.

## 11.12.2026 – AppBüro live (Schritt 3: Dienste)
- DNS appbuero.de wieder bei INWX (Nameserver ns.inwx.de/ns2.inwx.de/ns3.inwx.eu, kein Cloudflare – Dogans Entscheidung). INWX-Parking-A-Einträge (*, @, www) bleiben bis zum Hosting-Umzug.
- Brevo: Domains appbuero.de (Branding-Subdomain mail) und belege.appbuero.de authentifiziert (brevo-code, DKIM brevo1/brevo2, DMARC mit rua). MX belege.appbuero.de → inbound1/2.sendinblue.com.
- info@appbuero.de: INWX „Mail Easy“ (Weiterleitung an das Betreiber-Postfach, nur Weiterleitung, kein Postfach). INWX legte beim Verknüpfen MX, SPF und einen zweiten _dmarc an; der doppelte DMARC-Eintrag wurde entfernt. Testmail an info@ kam an.
- Secret MAIL_FROM = „AppBüro <info@appbuero.de>“. Variable BUNNY_STORAGE_ZONE gesetzt (bisherige Sicherungszone, bis die neue Zone „appbuero-sicherung“ angelegt ist).
- Zusammengeführt nach main (Dogans Ja): Server einrichten 22/22, Live-Seite grün, Mail-Wache grün. System-Wache nach zwei Korrekturen 11/12: echte Brevo-Mail und Anmelde-Mail von info@appbuero.de kommen an wachepostfach@belege.appbuero.de an; Sicherung wiederherstellbar. Offen nur „Täglicher Server-Lauf“ (neuer Zeitplan appbuero-morgen läuft erstmals 12.12. 06:00 UTC).
- Korrekturen beim Live-Gang: Wache-Postfachadresse dem neuen Wache-Konto zugeordnet; Sicherungszone per Variable (Standardname im Code zeigte auf eine noch nicht vorhandene Zone).
- Offen: Text in 5 Kunden-Pflichten („… liest sie ein“), Phase 2 (alte Teile löschen, mit Ja), Turnstile-/Supabase-/Google-Namen, Hosting-Umzug auf bunny.net.

## 10.12.2026 – Umbenennung eOffis → AppBüro (Markenkonflikt OFFIS)
**Anlass:** „OFFIS“ ist für den OFFIS e.V. als deutsche und EU-Marke geschützt (u. a. Klassen 9, 35, 41, 42). Die App heißt ab sofort überall **AppBüro** (kein ®/™, Marke nicht eingetragen); technische Bezeichner `appbuero` / `APPBUERO_…`. Hauptdomain künftig appbuero.de (INWX, DNS Cloudflare); appbüro.de, appburo.de, appburo.com erst ab Start per 301. eoffis.de/.com werden nicht weitergeleitet und nicht mehr verwendet. Bestandsaufnahme (Schritt 1): https://claude.ai/artifact/4V4iU3ZaJoo42TsXZ1qraK. Entscheidungen Dogan 10.12.: Hosting appbuero.de auf **bunny.net**; interne Namen **komplett** umbenennen (mit Übergang); Beleg-Postfach neu **belege.appbuero.de**, alte Adressen enden.

**Geändert (Branch `rename-appbuero`):**
- Alle sichtbaren Texte in 6 Sprachen (Oberfläche, Hilfen, Fehlermeldungen, Push, Probezeit- und Anmelde-Mails, Offline-Seite, Freigabe-/Einrichtungsseite, GoBD-Verfahrensdoku, LIESMICH im ZIP, Pflichtenliste „E-Rechnung“); Türkisch mit passenden Endungen (AppBüro’yu / ’ya / ’nun). Seitentitel, Meta, Manifest (name/short_name), iPhone-Titel. KI-Systemprompt „Büroassistent von AppBüro“ – Grenzen (Größe, Seiten, Zähler, Kostenbremse) unverändert.
- Absendername der Mails immer „AppBüro“ (Adresse weiter aus Secret `MAIL_FROM`).
- Dateien/Exporte: `appbuero-app.js`, `AppBuero_Alles_…zip`, `AppBuero_Steuerberater_…zip`, `AppBuero_Fristen_…ics`, `AppBuero_Inventar_…csv`, `Daten/appbuero_daten.json`, Kalender „AppBüro Fristen“.
- Bezeichner: `window.APPBUERO_HOST/CONFIG`, Browser-Speicher `appbuero.*`, IndexedDB `appbuero-fs`, Caches `appbuero-shell-v1`/`appbuero-share`, Ereignisse/Push-Tags `appbuero-*`, Secret `APPBUERO_ENC_KEY` (live 0 Lexware-Schlüssel gespeichert → gefahrlos neu), Sicherungen `appbuero-<Datum>.enc` mit Kennung `APPBUEROBK1`, Git-Name `appbuero-bot`.
- Datenbank: `appbuero_plan/_account/_trial_due/_mailkey`, Auslöser `appbuero_operator_activate`, Fehlercodes `appbuero_read_only/_quota`, Zeitplan `appbuero-morgen`; Server-Funktion `appbuero-api` (KI-Funktion heißt live weiter `smooth-processor`, enthält keinen Namen).
- Mail-Wache prüft die DNS-Einträge der tatsächlichen Absender-Domain (aus `MAIL_FROM`), System-Wache den Absender aus `MAIL_FROM`.
- Tests: neu `tests/umbenennung.js` (kein früherer Name in ausgelieferten Dateien, Schreibweise, türkische Endungen, Übergang Anmeldung/Einstellungen/PC-Ordner, Oberfläche in 6 Sprachen); Freigabe-Übergang in `functions_test.js` und `db/test.sql`; Sicherungs-Übergang in `backup_test.js`. Upgrade alter Live-Datenbank → neues `schema.sql` an einer Kopie geprobt (zweimal fehlerfrei, alte Funktionen bleiben für die alte Server-Funktion erhalten).

**Befristeter Übergangscode (Gruppe D, wird entfernt):**
- Browser-Speicher `eoffis.*` → `appbuero.*` einmalig übernehmen (`host.js`), PC-Ordner aus `eoffis-fs` (`src/buchhaltung.js`), alte Caches löschen (`sw.js`) – entfällt mit dem Umzug auf appbuero.de.
- Freigabe-Links von vor der Umbenennung: zweiter Prüfwert `check_alt` (`freigabe.js`, `appbuero-api`, `share_attempt(…, p_hash_alt)`) – entfällt nach dem 15.12.2026 (letzter alter Link läuft ab).
- Sicherungen mit früherer Kennung/früherem Dateinamen lesbar und nach 30 Tagen gelöscht (`backup.mjs`, `systemwache.mjs`) – entfällt nach dem 10.01.2027.
- `schema.sql`: alter Auslöser wird entfernt; `supabase_setup.mjs`: alter Zeitplan wird entfernt.
- Phase 2 (nach Live-Prüfung, mit Dogans Ja): alte Datenbank-Funktionen `eoffis_*`, alte Server-Funktion `eoffis-api`, alte Brevo-Weiterleitung `belege.eoffis.de`, Secret `EOFFIS_ENC_KEY`, Wache-Konto `eoffis-wache@example.com` löschen; Testkonten `eoffis-qa-*` umbenennen oder nach Härtetest löschen.

**Bleibt bewusst (Gruppe D):** Historie in diesem Dokument und im Git-Verlauf; bereits erzeugte Kundendokumente (GoBD: unverändert); Live-Adresse `https://dgnysr.github.io/eoffis/` und Repository-Name `dgnysr/eoffis` bis zum Hosting-Umzug (danach Repository `appbuero`, privat).

**Offen:**
- Betreiber: noch offen. Nirgends als Tatsache eintragen; in Impressum/AGB/DSE/Mail-Fußzeilen nur Platzhalter `{{BETREIBER}}` (Handelsregister, Steuernummer ebenso Platzhalter). Derzeit enthält die App noch keine Betreiberangaben.
- Vor Live-Einspielung (Schritt 3): Brevo-Domain appbuero.de (DKIM/DMARC/brevo-code bei Cloudflare), MX `belege.appbuero.de` → Brevo, Secret `MAIL_FROM` auf `AppBüro <info@appbuero.de>`, Postfach info@appbuero.de; sonst werden Mail-Wache, System-Wache und Beleg-Postfach rot.
- Schritt 3 einzeln: Supabase-Projektname „AppBüro“, Auth-URLs + appbuero.de, Google-Anmeldung (Name, Domain), Turnstile-Hostname appbuero.de, bunny.net (Webseiten-Speicher appbuero.de, neue Sicherungszone `appbuero-sicherung`), Cloudflare (keine Weiterleitungen vor dem Start).
- Kundendaten: 5 Pflichten enthalten den alten Satz „… – eOffis liest sie ein“ → nach Sicherung ersetzen (Dogans Ja).
- Bildschirmfotos `material/screenshots/` und Startseite `startseite/` neu aufnehmen bzw. umbenennen.
## 08.12.2026 abends – Fremdtests, Mail-Ausfall behoben, Mail-Wache
- **Fremdtests:** Explorbot (Workflow „Explorbot-Test“, `qa/explorbot/`, Bedrock EU Haiku 4.5) einmal gelaufen: 4 Fälle, kein Fehler, ~4–5 $ → nicht wiederholen ohne Dogans Ja. QA.tech-Probe (Projekt web-app_6oR3): kein bestätigter eOffis-Fehler. Unterlagen: Projektordner `uebergabe/FREMDTEST_DIENST_2026-12-07.md`, `uebergabe/FIVERR_MENSCHENTEST_VORBEREITUNG_2026-12-08.md`, `herztest/`.
- **Roboter-Prüfung umschalten** (`roboter_pruefung.yml`, `scripts/roboter_pruefung.mjs`): modus aus/an, nach 36 Std. automatisch wieder an.
- **Mail-Ausfall 07./08.12.:** Brevo lehnte alle Mails ab („sender info@eoffis.de is not valid“), weil `_dmarc.eoffis.de` ein CNAME auf IONOS war. Dogan hat bei IONOS einen TXT-Eintrag `v=DMARC1; p=none; rua=mailto:rua@dmarc.brevo.com` gesetzt → Brevo „authentifiziert“, Testmail angenommen. Werkzeug: `brevo_pruefen.yml`.
- **Mail-Wache** (`brevo_wache.yml`): alle 6 Std.; rot (Fehlermail) bei Brevo-„error“/Absender-Ablehnung oder fehlendem DMARC-TXT/DKIM/brevo-code.
- **Offen:** (1) `trialDaily` setzt `notified_*` schon bei Annahme durch Brevo → bei Ausfall keine Wiederholung der Tag-28/35-Mails. (2) Google-OAuth noch im Status „Test“, Knöpfe „Mit Google …“ aber für alle sichtbar → Entscheidung Dogan (Empfehlung: ausblenden bis Freigabe E8). (3) Testreste (newuser@example.com, anonyme Testzugänge, eoffis-qa-*) nach Abschluss-Härtetest löschen.

## 08.12.2026 – Herz-und-Nieren-Test (frischer Claude Code am PC): alle 31 Funde EO-CL-01 … 31 + gleiche Muster behoben
- **Beträge** (`src/app.js` `parseAmountInput`, `amtMsg`, `amtStr`): ein Prüfer für Beleg, Inventar, Vertragskosten. Datum, e-Schreibweise, Minus, „1,299“, unbekannte Währung, > 99.999.999,99 → Hinweis am Feld (`fieldErr`); ab 1 Mio. Rückfrage (zweites „Speichern“). Währung wird übernommen (`currency`), QR-Code nur bei EUR. Ganze Zahlen: `parseIntInput` (Mitarbeiter, Verlängerung, eigene Steuerregel) – nie still begrenzt.
- **Freigabe-Link** (EO-CL-29): 8-Zeichen-Code (`shareCodeNew`, ohne 0/O/1/I/L), Code im Schlüssel (PBKDF2) + Prüfwert `code_hash` = sha256('eoffis-share:'+id+':'+CODE); Server-RPC `share_attempt` sperrt nach 5 Fehlversuchen (`shares.fails`, `locked_at`), `eoffis-api share_get` antwortet 403/423. Alte 6-stellige Links gehen weiter.
- **Dateien:** `sniffKind` prüft Inhalt statt Endung; XML nur als echte E-Rechnung; PDF > 50 Seiten gekürzt mit Hinweis; kaputte PDF mit Dateiname. `safeName` ä→ae. ZIP Jahr/MM_Monat/Ordner (deutsch), nach Datum.
- **Einrichtung/Einstellungen gleich streng** (`src/herztest.js`): Name, E-Mail, PLZ, Telefon, Steuernummer, USt-IdNr.; „Sonstiges“ vorgewählt; Testzugang ohne E-Mail ohne Online-Konten-Frage und ohne Beleg-Postfach.
- **Testzugang:** „Testzugang verlassen“ in „Ihr Konto“; Anfrage im Testzugang ohne E-Mail geht nach E-Mail-Eintrag automatisch ab; `host.js` merkt den Testzugang (`eoffis.anonKeep`) → Startseite „Testzugang fortsetzen“, gelöscht bei „Trotzdem abmelden“.
- **Sonstiges:** Einzahl/Mehrzahl über `Intl.PluralRules` (6 Sprachen), automatisch angelegte Aufgaben in App-Sprache, Pflichten-Assistent-Entwurf übersteht Neuladen, Branchensuche mit Schreibvarianten, kurze Wörter nicht unscharf, „Endgültig löschen“ ausgegraut bis Häkchen + Wort, Datenschutz-Text (Frankfurt, AWS EU), Offline-Start über Service-Worker-Cache, Hinweise Bundesland/PC-Benachrichtigung, Checkliste im Firma-Ordner ohne Fehltreffer.
- Tests: neu `tests/herztest_fix.js` (52), `share_attempt` in `tests/db/test.sql` und `functions_test.js`; ältere Tests an neue Regeln angepasst. Soll: SOLL_BESCHREIBUNG Teil K.

## 07.12.2026 – Schlechte Handyfotos zuverlässig erkennen (Foto-Härtetest)
- **Messung:** `scripts/foto_bilder.py` erzeugt 6 Muster-Schreiben (Rechnung, Mahnung, Finanzamt-Bescheid, Vertrag, handschriftliche Quittung, türkische Rechnung) × 10 Fotoarten (sauber, schief, dunkel, verwackelt, Knick, Schatten, abgeschnitten, winzig, Blitz, alles zusammen). `scripts/foto_haertetest.js` schickt sie durch den echten Scan-Ablauf (Kamera → A4-Zuschnitt → „Fertig – mit KI analysieren“) an Bedrock EU (Sonnet 4.6) und vergleicht Betrag, Frist, Absender. Workflow „Foto-Härtetest“ (nur von Hand, ca. 3 $ je 60 Bilder).
- **Ergebnis 07.12.:** vorher 53/60 richtig, **6 still falsch** (u. a. Finanzamt-Frist 10.01. statt 11.01. bei verwackeltem Foto, Mahnung 341,45 statt 391,45 €). Nachher 53/60 richtig, **0 still falsch**: alle übrigen 7 melden „nicht sicher lesbar“.
- **Foto-Prüfung ohne KI** (`src/foto.js`, `fotoQuality`): dunkel, unscharf, zu klein (< 700 px), Spiegelung → Hinweis über „Fertig – mit KI analysieren“ mit „Neu aufnehmen“ (ersetzt die Seite an gleicher Stelle); Weitermachen bleibt möglich. Nur für Fotos (`photo: true` an der Seite), nie für PDFs/Text.
- **Kopie für die KI** (`fotoEnhance`): Papierhelligkeit je Feld schätzen und ausgleichen (Schatten, Dunkelheit), Schwarzpunkt strecken. Gespeichert bleibt das Original.
- **Lesbarkeit:** KI liefert `legibility` (good/partial/poor) + `unreadable_parts`, rät unsichere Ziffern/Daten nicht. Beleg zeigt „Nicht alles war sicher lesbar …“ mit „Neu fotografieren“: ersetzt die Seiten desselben Belegs, entfernt offene unveränderte Fristen der alten Auswertung, wertet neu aus.
- **Foto-Tipp** unter „Foto aufnehmen“ (Wortlaut Dogan 07.12.): „Für ein genaues Ergebnis: Brief flach hinlegen, bei gutem Licht ohne Blitz, ganzes Blatt im Bild, Handy ruhig halten.“ – 6 Sprachen.
- Tests: `tests/foto.js` (FO-00 … FO-08), in `run_all.sh`. Soll: SOLL_BESCHREIBUNG Teil J.
- Recherche: Sonnet 5.5 mit EU-Verarbeitung derzeit über keinen anderen Weg erreichbar (Google EU: Kontingent 0 für kleine Konten; Anthropic direkt nur USA/weltweit; Microsoft noch nicht EU).

## 07.12.2026 – Blindtest: alle Funde behoben (EO-BT-01 … 13 + S4, Dogan: „keine bekannte Lücke stehen lassen“)
- EO-BT-13: Nach „Unverbindlich anfragen“ sofort voller Umfang. Server: neuer Zustand `requested` in `eoffis_account` (Schreibschutz greift nicht), `eoffis_trial_due` lässt angefragte Konten ganz aus, `eoffis-api` prüft direkt vor jedem Löschen nochmals `subscriptions` (Dogans Ja 07.12.). App: keine Lösch-/Lesemodus-Hinweise, „Ihr Konto“: „Anfrage eingegangen …“. Preisseite ohne Vorauswahl, Anfrage erst nach Wahl.
- EO-BT-05: Doppelklick-Schutz für alle Knöpfe (`src/luecken.js`: Sperre solange `guard` läuft + 0,6 s für Anlegen/Speichern/Senden ohne neue Eingabe).
- EO-BT-06: Lange Wörter werden mit einmal gemessenen Zeichenbreiten umbrochen (vorher tausende `measureText` → Seite hing), Text-Seiten tragen ihren Text, der zusätzlich an die KI geht; ganz leere/einfarbige Seiten → Hinweis statt KI-Aufruf (`isBlankCanvas`).
- EO-BT-07: Alle fehlenden Texte in TR/PL/RU/AR/RO (`src/sprachen.js`, rund 250 je Sprache); neue Prüfung `tests/i18n_audit.js` (Schlüssel + sichtbare deutsche Reste auf 10 Hauptseiten).
- EO-BT-01/02/03: Gescheiterte Roboter-Prüfung → klare Anleitung (neu laden / anderer Browser / Werbeblocker), nie „Verbindung prüfen“; hinter Start-/Anmeldeseite kein „Daten werden geladen …“.
- EO-BT-04: „Testzugang verlassen“ (statt „Demo“) fragt im ungesicherten Testzugang erst nach. EO-BT-08: Hinweise direkt am Feld (Bezeichnung, Uhrzeit HH:MM). EO-BT-09 (Dogan 07.12.): Frist am Sonntag/Feiertag bleibt, Hinweis auf nächsten Werktag. EO-BT-10: „1e309“/Anzahl ≤ 0 abgelehnt. EO-BT-11: „Ihr Konto“ mit Speicher und „Kostenloser Test · noch n Tage (bis …)“. EO-BT-12: Browser-/Handy-„Zurück“ bleibt in der App.
- S4: Lesemodus öffnet Formulare gar nicht erst, „noch X Tage“ auch über 14 Tage, „1 Seite“, Komma bei MB, Suche nur mit Emoji/Zeichen → nichts gefunden, „Aufgabe für Sie“, keine Prompt-Hinweise unter „Gesetzliche Hinweise“.
- Tests: neu `blindtest_fix.js`, `i18n_audit.js`; Testbilder mit Inhalt (`testPng`), ältere Tests an die neuen Regeln angepasst.

## 05.12.2026 – Vertriebsentscheidungen umgesetzt (Testphase, Preise, Steuerbüro, Einrichtung)
- Startbildschirm „35 Tage kostenlos testen“: E-Mail-Feld + „Kostenlos testen“ (startet anonym, trägt die E-Mail sofort nach, Bestätigungslink nebenbei; vergebene Adresse → „Zu meinem Konto“/„Hier weiter testen“). Link „Lieber ohne E-Mail ausprobieren“ → Hinweisseite „Ohne E-Mail starten“/„Doch E-Mail eintragen“. „Anmelden“ führt zu den bisherigen Feldern (host.js).
- Regel für ALLE (schema.sql, Dogan 05.12. 13:31): Tag 1–35 Test (Hinweis ab Tag 28 „Noch n Tage Test“), Tag 36–65 nur lesen + „Alles herunterladen“, Tag 66 Löschung – außer „eOffis weiter nutzen“ wurde angefragt. eoffis_plan: readonly_days 30, delete_warn_days 7, keine 12-Monats-Erinnerung mehr. Nachrichten: warn/end/delete_warn bzw. anon_warn/anon_end/anon_delwarn (Push + E-Mail, 6 Sprachen, nie „Abo“). Alte Testzugänge (delete_at = Testende) zeigen in der App weiter die alten Lösch-Hinweise, bis der Server läuft.
- src/weiter.js (neu): Seite „eOffis weiter nutzen“ (Start/Komplett, netto + brutto, Einführungsangebot bis 31.03.2027 als EINE Konstante EO_PRICES, danach 19,90/39,90 €), Knopf „Unverbindlich anfragen“ (kein Bezahlen), gewähltes Paket in profile.plan_wish. Kein „Abo“ mehr in App, Server, Mails.
- Geführte Einrichtung: Schritt 1 Betrieb → Schritt 2 Pflichten-Assistent mit vorgewählter Branche → Schritt 3 Startseite mit hervorgehobenem Scan-Knopf. Willkommen: neuer Vorteil „Nie wieder Dokumente in Ordnern durchwühlen“ und „Briefe auf Wunsch in Ihrer Sprache übersetzt“ unter der Sprachauswahl.
- Buchhaltung: EIN Knopf „An Steuerbüro übergeben“ (ersetzt „Alle übertragen“/„An Steuerberater“), fragt beim ersten Mal DATEV/Lexware/sevDesk/ZIP/Anderes, merkt es sich, „Ziel ändern“.
- Tests: neu paket13.js (30), site_auth 41, Datenbank 96, Server 58; Gesamtlauf 580 Prüfungen, alle grün nach Anpassung alter Prüfungen.

## 04.12.2026 – Beleg: „Übersetzen“ als Knopf mit Sprachliste (Wunsch Dogan)
- Statt 7 Sprach-Knöpfen stehen nur noch „Einfach erklärt“ und „Übersetzen“ (mit Pfeil) nebeneinander. Ein Tipp auf „Übersetzen“ klappt die Sprachen auf, die Wahl übersetzt und schließt die Liste; die Übersetzung steht in einer Karte mit dem Sprachnamen.
- Die eingestellte App-Sprache fehlt in der Liste (dafür gibt es „Einfach erklärt“); bei türkischer App steht dort „Deutsch“.
- Tests: paket10 (Liste, App-Sprache fehlt, Auf-/Zuklappen, 320 px), functional F10. Gesamtlauf 546 Prüfungen, 0 Fehler.

## 04.12.2026 – Nächtliche verschlüsselte Sicherung (Punkt 6, bis Supabase Pro)
- Entscheidung Dogan 04.12.: eigene Sicherung jetzt, Pro-Tarif erst vor zahlenden Kunden.
- Workflow „Nächtliche Sicherung“ (backup.yml, 1:17 UTC) + scripts/backup.mjs: alle Tabellen aus public + auth.users/identities seitenweise über die Verwaltungs-API → gzip → AES-256-GCM (Schlüssel BACKUP_KEY, scrypt) → bunny.net Storage (Falkenstein) → wieder laden + prüfen → älter als 30 Tage löschen.
- Wiederherstellen: `BACKUP_KEY=… node scripts/backup.mjs --decrypt eoffis-JJJJ-MM-TT.enc > sicherung.ndjson` (eine Zeile je Datensatz).
- Nicht gesichert: Dateien im Speicher (Beleg-Postfach max. 30 Tage, Freigabe-Links) – nur vorübergehend.
- Einrichtung durch Dogan: bunny-Konto, Storage-Zone (Falkenstein), Secrets BACKUP_KEY + BUNNY_STORAGE_KEY, Variable BUNNY_STORAGE_ZONE. Ohne Secrets bleibt der Lauf grün mit Hinweis.
- Tests: tests/backup_test.js 9/0.

## 04.12.2026 – Testzugang ohne E-Mail: Löschung nach 35 Tagen mit Hinweisen
- Entscheidung Dogan 04.12.: Testzugänge (anonym, „Kostenlos testen“) werden am Ende der Probezeit (35 Tage) gelöscht, kein 12-Monats-Archiv.
- 7 Tage und 1 Tag vorher: Push (falls erlaubt, Stufen `anon_warn`/`anon_last`) und auf jeder Seite der App ein Hinweis „Ihr Testzugang wird in … gelöscht … Möchten Sie eOffis weiter nutzen?“ mit Knopf „Konto sichern“ (alles bleibt erhalten). Keine E-Mail möglich (keine Adresse).
- schema.sql: `eoffis_account.delete_at` = Probezeit-Ende für Testzugänge; `eoffis_trial_due` neue Stufen. Stand 04.12.: 7 Testzugänge, ältester vom 05.11. → erste Löschungen ab ca. 10.12.
- Tests: Datenbank 96/0, Anmeldung 30/0, Paket4 angepasst; Gesamtlauf 536/0.

## 04.12.2026 – KI nur noch in der EU (kein Ausweichweg zu Anthropic USA)
- Entscheidung Dogan 04.12.: Belege verlassen nie die EU. Scheitert Bedrock, wird der Auftrag einmal erneut über Bedrock gestellt (provider `bedrock-retry`); erst danach Fehlermeldung an den Kunden.
- Notbetrieb nur über Secret `AI_US_FALLBACK=1` (dann DSE-Hinweis nötig). Tests functions_test.js 57/0.

## 04.12.2026 – G4 Rechnungen aus Online-Konten (nur Wege ohne Passwort)
- Entscheidung Dogan 04.12.: eOffis holt NICHT selbst mit Zugangsdaten ab (90–95 % der Kunden würden es nicht erlauben; GetMyInvoices ab 19 €/Monat zusätzlich, fremde Passwörter = Risiko).
- Einrichtung fragt einmal (nur mit Beleg-Postfach, nicht im Test ohne Konto): „Rechnungen aus Online-Konten (z. B. Telefon, Strom, Versicherung): Wie sollen sie zu eOffis kommen?“ – „Ich lade sie selbst hoch“ (vorausgewählt) / „Per E-Mail an eOffis“ + „eOffis fragt nie nach Ihren Passwörtern.“
- „Per E-Mail an eOffis“ → Profil `online_invoices: 'mail'`, öffnet Beleg-Postfach mit Hinweiskarte (Adresse im Kundenkonto bei „Rechnung per E-Mail“ eintragen; sonst herunterladen und „Datei importieren“). Der Hinweis steht dauerhaft auch unter „Einmal einrichten“. 6 Sprachen.
- Tests: tests/postfach.js +2; Gesamtlauf 527/0.

## Weiterentwickeln (Ausgangspunkt für jede neue Sitzung)
1. Repository `dgnysr/eoffis` klonen – **immer auf dem neuesten Stand von `main` aufbauen**.
2. Quellcode ändern in `src/app.js`, `src/buchhaltung.js` (Paket 1), `src/heute.js` (Paket 2), `src/unterlagen.js` (Paket 3), `src/design.js` (Design 2026), `src/konto.js` (Probezeit, Speicher, Abo), `src/betriebsakte.js` (Betriebs-Akte: Inventar, Pflichten-Kalender), `src/design3.js` (Design 3, wird zuletzt geladen), `src/shell.html` (CSS), `src/i18n.json` (Texte, 6 Sprachen). Zusatzmodule fügt `build_site.py` vor `boot();` ein.
3. `cd src && python3 build_site.py` erzeugt `index.html` + `eoffis-app.js` (mit Prüfsummen und Sicherheitsrichtlinie).
4. Tests: **`bash tests/run_all.sh`** (Datenbank, Server-Funktionen, Oberfläche, echte Bibliotheken unter CSP).
5. Commit + Push auf `main` → GitHub Pages veröffentlicht automatisch (1–2 Min.).
6. Bibliotheken nie von fremden Servern laden: Version in `vendor/VERSIONS` ändern → Workflow „Bibliotheken bereitstellen“ holt sie aus npm und schreibt `vendor/SHA384SUMS`.

Backend: Supabase-Projekt `lqohxlxemawzrtdqjnci` (`supabase/schema.sql`), KI-Funktion `smooth-processor` (Code: `supabase/functions/ai/index.ts`, „Verify JWT“ aus), Server-Funktion `eoffis-api` (Code: `supabase/functions/eoffis-api/index.ts`, „Verify JWT“ aus). Schlüssel: nur der öffentliche Publishable Key steht in `config.js`. Einrichtungsschritte siehe `README.md` → „Einrichtung Sicherheit & Probezeit“.

## Nächste Sitzung
**Einstieg: `UEBERGABE.md`** (Stand 27.11.2026 – was fertig ist, wo was liegt, offene Schritte in Reihenfolge).
Server: GitHub → Actions → „Server einrichten“ → *Run workflow* (ersetzt die Handarbeit aus `README.md`; offen bleibt nur Apple).

## Änderungsverlauf
### 08.12.2026 – KI-Kostenbremse
- Dogan hob das AWS-Ausgabenlimit auf 710 $ (AWS-Mindestwert wegen Prognose). Damit das nie erreicht wird, eigene Bremse: Tabelle `ai_spend` (nur Server), RPCs `ai_budget` / `ai_spend_add`. Die Funktion „ai“ prüft vor jeder Auswertung Tagesdeckel `AI_DAY_CAP_USD` (Standard 20) und Monatsdeckel `AI_MONTH_CAP_USD` (Standard 50, gezählt ab 08.12., also zusätzlich zu ~17 $ vorher) und bucht danach die Kosten aus den Token (3,30 / 16,50 USD je Mio. Ein-/Ausgabe-Token, leicht über AWS-Preis). Deckel erreicht → „vorübergehend pausiert“ (503 busy), kein KI-Aufruf. Prüfung nicht möglich → KI läuft weiter (AWS-Limit als letzte Sicherung).
- Täglicher Lauf protokolliert „KI-Kosten: … Monat … USD“.
- Tests: db_test +8, functions_test +3. Gesamtlauf 742/0.
### 04.12.2026 – Ursache der Bedrock-JSON-Fehler gefunden und behoben
- Fehlerform im Log (03.12., 3×): Sonnet 4.6 schreibt deutsche Anführungszeichen als „Wort" (gerades Schlusszeichen) bzw. "Wort" mitten im Text → ungültiges JSON → Ausweich über Anthropic.
- `repairJson`: gerades " nach offenem „ wird zu “; ein " im Text (nicht gefolgt von , } ] :) wird maskiert. System-Anweisung zusätzlich: im JSON nur „…“ verwenden.
- Tests: `functions_test.js` +1.
### 03.12.2026 – F1 Beleg-Postfach mit Gmail ERFOLGREICH getestet; Anhang-Namen lesbar
- Echttest mit Dogan: Gmail-Weiterleitungsadresse bestätigt (2. Bestätigungsmail kam vollständig an), Gmail-Filter (Betreff „Rechnung“ + Anhang) leitet weiter, „Rechnung Test“ mit PDF (317 KB) kam im Beleg-Postfach an. F1 erledigt.
- Gefunden: Anhang-Namen kommen von Brevo teils prozent-kodiert („Lidl_Kn%C3%B6llchen.pdf“). `mailFileName()` in `host.js` (App, beim Übernehmen) und `eoffis-api` (Server, beim Speichern; getrennt eingespielt) macht daraus „Lidl_Knöllchen.pdf“, Pfadzeichen werden ersetzt. Test `tests/postfach.js` +1. Gesamtlauf 524/0.
### 03.12.2026 – Beleg-Postfach: Links nur aus echten URL-Zeichen; Server speichert Klartext
- Server-Teil eingespielt (Dogans Ja): `eoffis-api` speichert eingehende Mails als Klartext (`mailText`, `RawTextBody` bevorzugt, vorher Brevos gekürzte Fassung) – Server einrichten 22/22.
- Dogans Klick auf den Gmail-Bestätigungslink endete bei Google 404 (Pfad „/“). Die Mail war danach gelöscht, Ursache nicht mehr nachprüfbar; wahrscheinlich war der Link in Brevos gekürzter Fassung unvollständig (gespeichert waren nur 765 Zeichen). Vorsorglich: Links in der Vorschau bestehen nur noch aus echten URL-Zeichen (unsichtbare Zeichen wie U+200B verlängern sie nicht mehr). Neuer Test mit vollständigem Gmail-Text (Bestätigungs-, Abbruch- und Hilfe-Link exakt). Gesamtlauf 523/0.
### 03.12.2026 – Beleg-Postfach: HTML-Mails als lesbarer Text (Gmail-Test mit Dogan)
- Gmail-Weiterleitungstest: Bestätigungsmail kam im Beleg-Postfach an (Adresse ug7…, 10 Zeichen). Die Vorschau zeigte aber rohes, maskiertes HTML („&lt;html&gt;&lt;meta …“).
- Neu `mailText()` (App, `src/postfach.js`): maskiertes/doppelt maskiertes HTML → Klartext, Kopf/Stil/Skript/Kommentare entfernt, Absätze/Listen als Zeilen, Links als „Text (Adresse)“, nur http/https; arbeitet linear (riesige oder kaputte Mails hängen nicht). Vorschau zeigt bis 1.500 Zeichen, Links anklickbar (neuer Tab). Auch „Übernehmen“ ohne Anhang nutzt den Klartext.
- Server (`eoffis-api`) speichert künftig gleich den Klartext (bevorzugt `RawTextBody`) – getrennt eingespielt, da Push unter `supabase/` den Server-Lauf startet.
- Tests: `tests/postfach.js` +2 (12 Extremfälle inkl. Gmail-Text, Fremd-Code, 200.000 Zeichen, kaputte Tags; App und Server liefern dasselbe). Gesamtlauf 522/0.
### 03.12.2026 – Symbol „Beleg-Postfach“ unter „Mehr“ war leer
- Das Briefumschlag-Symbol `mail` fehlte in der Symbolliste (auch auf dem Knopf „Adresse kopieren“). Ergänzt; neuer Test in `tests/postfach.js` prüft, dass jedes Symbol unter „Mehr“ und jedes im Code genutzte Symbol vorhanden ist. Gesamtlauf 520/0.
### 03.12.2026 – Beleg-Postfach: kürzere Adressen (Wunsch Dogan)
- Neue Adressen haben 6 statt 10 Zeichen (z. B. `k7f3am@belege.eoffis.de`), Alphabet ohne verwechselbare Zeichen (kein i, l, o, 0, 1; rund 887 Mio. Möglichkeiten). Schutz gegen Fremd-Post weiterhin über Spamfilter (Brevo-Spamwert ≥ 5 wird verworfen) und höchstens 50 Mails pro Kunde und Tag.
- Bestehende 10-Zeichen-Adressen (auch die des Betreibers) bleiben unverändert gültig; der Server nimmt weiter 6–16 Zeichen an.
- `inbox_address()`: Kollision mit vergebener Adresse → neuer Versuch (bis 50), gleichzeitige Doppelaufrufe desselben Kunden → immer dieselbe Adresse (kein Fehler mehr).
- Angebote/Kostenvoranschläge/Werbung → Ordner „Sonstiges“ statt „Buchhaltung“: bereits am 02.12. veröffentlicht (Commit 6270d33).
- Tests: `parallel_db.sh` +7 (echtes PostgreSQL: alte Adresse bleibt, 28 Kunden × 5 gleichzeitige Abrufe, 6 Zeichen/Alphabet, erzwungene Kollision, ohne Anmeldung keine Adresse). Gesamtlauf 519/0.
### 02.12.2026 – Sonnet-5.5-Prüfung im täglichen Serverlauf
- GitHub hat den Zeitplan von „Bedrock-Modell prüfen“ am 01. und 02.12. nicht ausgeführt. Darum prüft jetzt zusätzlich der tägliche Serverlauf (`eoffis-api` „daily“, 7 Uhr) mit einem Mini-Aufruf, ob `BEDROCK_NEXT_MODEL` (Standard `eu.anthropic.claude-sonnet-5-5`) freigeschaltet ist. Ergebnis im Funktions-Log: „Modellprüfung …: FREI/GESPERRT“. Entfällt automatisch, sobald das Modell aktiv ist.
- Tests: `functions_test.js` +2.
### 01.12.2026 – Mail-Fenster: nur noch EIN Sende-Knopf (Wunsch Dogan)
- Zwei Sende-Wege verwirrten. Jetzt genau ein Knopf, das Gerät entscheidet: PC „Anhänge speichern und Mail-Programm öffnen“ (Standard-Mailprogramm, z. B. Thunderbird), Handy/Tablet „Mail-App öffnen (mit Anhängen)“ (Teilen-Menü, iPhone „Mail“). Tests paket11 angepasst.
### 01.12.2026 – Bedrock-Antworten „kein JSON“ (Ausweich griff 10×)
- Server-Log 30.11.: 10 Dokument-Auswertungen über Bedrock (Sonnet 4.6) lieferten kein lesbares JSON; die Ausfallsicherung beantwortete alle über Anthropic (Kunde merkte nichts, aber doppelte Wartezeit).
- `parseJson`: nimmt jetzt den ersten vollständigen JSON-Wert (Erklärtext mit eigenen Klammern danach stört nicht mehr). Bleibt ein Fehler, protokolliert die Funktion nur die FORM (Länge, Fehlerstelle, Zeichenklassen) – keine Inhalte – zur Ursachensuche.
- Tests: `functions_test.js` +1.
### 30.11.2026 abends – Jedes Suchfeld tolerant und mit klarer Rückmeldung (Einzeltest Dogan am Handy)
- Lupe oben / Suchfeld auf „Mehr“ suchten nur Funktionen → bei „Hausverwaltung“ nur „–“. Jetzt: Unterlagen (tolerant, Treffer öffnet Beleg, „Alle n Treffer in der Ablage“) UND Funktionen; nichts gefunden → „Nichts gefunden für „…““.
- Ablage-Suche ohne Treffer zeigte „Noch keine Belege – Scannen“ (Tipp daneben führte zum Scannen) → Hinweis „Nichts gefunden …“.
- Branchensuche im Pflichten-Kalender ebenfalls tolerant (Tippfehler/Umlaute) + Hinweis bei keinem Treffer.
- Tests `tests/suche.js` (9), functional F14 angepasst. Gesamtlauf 496/0.
### 30.11.2026 – Verbesserungen aus den Einzeltests mit Dogan (Mail-Weg, Suche, Namen)
- **Mail mit Anhängen:** Am PC zeigt das Windows-Teilen-Menü klassische Mail-Programme (Thunderbird) nicht → am PC Hauptknopf „Anhänge speichern und Mail-Programm öffnen“ (Standard-Mailprogramm mit Empfänger/Betreff/Text, PDFs in „Downloads“), Teilen-Menü als zweiter Knopf. Handy/Tablet: Teilen-Menü zuerst (iPhone „Mail“ mit Anhängen + Text), zweiter Knopf öffnet das Mail-Programm direkt mit Empfänger/Betreff. Erkennung `mailMobile()`.
- **Dateinamen:** Nur Buchhaltungsbelege heißen nach dem Buchhaltungs-Schema (Datum_Absender_Nummer_Betrag); alles andere nach Titel_Absender (Mietvertrag hieß vorher wie ein Brief des Vermieters).
- **Verträge ohne Schreibdatum** heißen nach dem Vertragsbeginn statt nach dem Scan-Tag. **Gesetzliche Hinweise:** KI nennt nur genau passende Vorschriften (Miete: § 545/550/580a/542 BGB), sonst keine.
- **Tolerante Suche** (`docSearch`): Anführungs-/Satzzeichen egal, Groß/klein, ä=ae/ß=ss/Akzente, Wörter in beliebiger Reihenfolge, Tippfehler (1 ab 4, 2 ab 8 Buchstaben), Datum im Format TT.MM.JJJJ. 5.000 Belege: erste Suche < 1,5 s, danach < 200 ms. Tests `tests/suche.js` (7), paket11 +2. Gesamtlauf 494/0.
### 30.11.2026 – Extremtest der GANZEN App + echter KI-Test gegen den Live-Server
- Wunsch Dogan: jede Funktion mit Extremwerten prüfen, damit kein Kunde je einen Fehler oder Hänger sieht.
- **Neu `tests/extrem_app.js`:** legt echte Daten über die echten Abläufe an (Rechnung mit Inventar, Mietvertrag, Behördenbrief, Pflichten, Aufgaben), erzeugt von jedem Datensatz 6 Extremvarianten (3.000 Zeichen, HTML/Script, Arabisch, Emoji, leer, Steuerzeichen, Riesen-/Negativbeträge, unmögliche Daten, 300 Listeneinträge) und drückt auf jeder erreichbaren Seite jeden Knopf (Felder vorher mit Extremwerten gefüllt, Rückfragen bestätigt/abgebrochen). Prüft: kein JS-Fehler, kein Fremd-Code, kein „undefined/NaN/Invalid Date“/Schlüsseltext, nichts ragt seitlich heraus (360 px), kein Hänger > 12 s. Durchgänge `normal | unsinn | ausfall | arabisch` (je ~520 Knöpfe, alle bestanden); im Gesamtlauf `normal` (`EXTREM=all` für alle vier).
- **Behoben:** Suchfeld-Verzögerung warf Fehler, wenn man inzwischen die Seite wechselte (Ablage, Funktionssuche, Branchensuche); unbekannte Aufgaben-Art zeigte „tasks.kind_undefined“ (zusammengesetzte Texte fallen jetzt auf „Sonstiges“ bzw. leer zurück); sehr lange Wörter schoben die Seite seitlich auf (Zeilenumbruch überall); Antwortschreiben übernahm den Stand eines anderen Briefs (Absturz); „Invalid Date“ bei kaputten Zeitangaben; erwarteter KI-Ausfall wurde als Programmfehler protokolliert; Anforderungs-Suche merkte sich alte Titel nach dem Bearbeiten (Zwischenspeicher prüft jetzt Änderungen) und sortierte Gleichstände zufällig (jetzt nach Belegdatum); Frage-Suche nannte interne Ordnernamen („mietvertraege“).
- **Wunsch Dogan:** Ausgegrauter Knopf „Antwort mit 0 Anlage(n)“ entfällt; stattdessen Hinweis „Noch nichts davon in Ihrer Ablage. Scannen Sie die Unterlagen …“ (6 Sprachen).
- **Neu: Workflow „KI-Test live“** (`scripts/ki_e2e.mjs`, nur von Hand): Wegwerf-Testkonto, veröffentlichte App im Browser, echte KI: 8 Briefe (normal, Mietvertrag, Arabisch, Türkisch, 30.000 Zeichen, Unsinn, Prompt-Angriff, Extrembeträge), 7 Übersetzungen, 4 Fragen/Aufträge, Antwortschreiben, 4 Aufrufe gleichzeitig; Testkonto wird danach gelöscht. Erster Lauf 30/30.
### 30.11.2026 – KI-Fehler nach Bedrock-Umstellung abgesichert
- Dogan sah bei „Text einfügen“ einmal „Die KI konnte nicht antworten“ (Server: 502 von Bedrock, 11:52).
- **Ausfallsicherung (`supabase/functions/ai/index.ts`):** Scheitert Bedrock (Fehler, Auslastung, Antwort kein JSON), läuft derselbe Auftrag automatisch über Anthropic (`provider: anthropic-fallback`, Grund in `fallback_reason` und im Funktions-Log). Kunde sieht keinen Fehler.
- **JSON-Reparatur:** echte Zeilenumbrüche/Tabs in Zeichenketten und Kommas vor `}`/`]` werden repariert, bevor eine Antwort als Fehler gilt.
- **Live-Prüfung „Server einrichten“:** zusätzlich Dokument-Auswertung als JSON (wie „Text einfügen“) und mit Seitenbild (wie Scan) direkt über Bedrock; scheitert eine davon, bleibt die KI beim bisherigen Anbieter. Hinweis-Annotation mit Grund.
- Tests: `functions_test.js` +3, `setup_test.js` angepasst. Gesamtlauf 484/0.
### 30.11.2026 – Extremtest der 8 neuen Funktionen (L1–L8) + Direkt-Links
- Wunsch Dogan: alle 8 Funktionen mit kaum vorstellbaren Werten und vielen Kunden gleichzeitig prüfen.
- **Behoben:** Doppelklick legte doppelt an bzw. öffnete doppelt (Frage-Suche, Mail vorbereiten, Freigabe-Link, Text einfügen, Notfall-Ordner); veraltete KI-Antwort überschrieb neue Frage; sehr langer eingefügter Text erzeugte 400+ Seiten (jetzt max. Seitenzahl + Hinweis „gekürzt“); Notfall-Mappe max. 100 Belege mit Hinweis; Suche nach verlangten Unterlagen bei 5000 Belegen zu langsam (jetzt Zwischenspeicher, <100 ms).
- **Direkt-Links für Tests:** `?go=text` (Text einfügen), `?go=ask` (Frage-Suche), `?go=notfall`, `?go=docs`, `?go=scan`, `?go=last` (neuester Beleg).
- Tests: neu `tests/paket12.js` (12: 8 Kunden parallel auf einer Datenbank, Doppelklicks, zwei Geräte mit Konflikt, 5000 Belege, Grenzwerte QR/Text/Notfall, KI-Unsinn, Direkt-Links) und `tests/parallel_db.sh` (7, echtes PostgreSQL: 60 parallele KI-Kontingent-Abrufe → genau 10, 30 Kunden × 20 parallele Schreibvorgänge ohne fremde Daten). Gesamtlauf 481/0.
### 30.11.2026 – KI über Amazon Bedrock EU mit Claude Sonnet 4.6
- Entscheidung Dogan: KI läuft ab jetzt über Amazon Bedrock in der EU (Region Stockholm eu-north-1, EU-Inferenzprofil `eu.anthropic.claude-sonnet-4-6`, Daten bleiben in der EU). Sonnet 5.5 ist für das AWS-Konto noch gesperrt (AccessDeniedException), Freischaltung bei AWS angefragt.
- Modell einstellbar: GitHub-Repo-Variable `BEDROCK_MODEL_ID` (Settings → Secrets and variables → Actions → Variables). Wechsel auf 5.5 später: Variable auf `eu.anthropic.claude-sonnet-5-5` setzen, „Server einrichten“ starten. Bedrock schaltet sich weiterhin nur nach bestandenem Testaufruf scharf, sonst bleibt der bisherige Anbieter. Testlauf meldet jetzt das Modell.
- „Server einrichten“ startet auch bei Änderungen an `server.yml`. Tests: `tests/setup_test.js` +1. Gesamtlauf 462/0.
### 30.11.2026 – „Passwort vergessen?“ als eigene, schlichte Seite
- Wunsch Dogan: Nach „Passwort vergessen?“ erscheint nur noch „Passwort zurücksetzen“ mit E-Mail-Feld, „Link senden“ und „Zurück zur Anmeldung“ (kein Passwortfeld, kein Testen/Google). Bereits eingetippte E-Mail wird übernommen; Roboter-Prüfung bleibt aktiv. Nach dem Senden: Hinweis „nur der Link aus der neuesten Mail gilt“, kein zweiter Senden-Knopf. Fehler auf Deutsch (ungültige Adresse, zu schnell erneut angefordert, Senden fehlgeschlagen) statt englischer Servermeldung.
- Tests: `tests/passwort_reset.js` +8 (jetzt 19). Gesamtlauf 461/0.
### 30.11.2026 – Link „Passwort zurücksetzen“ lud endlos
- **Ursache:** Ein abgelaufener oder schon benutzter Link (z. B. aus der älteren von zwei Mails, Supabase: „One-time token not found“) kommt mit `#error=access_denied&error_code=otp_expired` zurück. supabase-js meldete daraufhin ab (`SIGNED_OUT`), `host.js` lud neu – der Fehler stand aber noch in der Adresse → Endlosschleife, kein Passwort-Formular.
- **Behoben (`host.js`):** Fehler-Parameter (`error`, `error_code`, `error_description`) werden vor dem Start von supabase-js aus Adresse (Hash und Query) entfernt; die Anmeldeseite zeigt „Der Link aus der E-Mail ist abgelaufen oder wurde schon benutzt … nur den Link aus der neuesten Mail“. Neuladen nach Abmelden immer ohne Hash. Gültiger Link: Formular „Neues Passwort festlegen“ bleibt sicher stehen (wird nicht von anderen Anmelde-Ereignissen überdeckt), Passwort gleich dem alten → deutscher Hinweis.
- Tests: neu `tests/passwort_reset.js` (11) mit dem **echten** supabase-js und simuliertem Auth-Server (mit altem Code: Endlosschleife reproduziert). Gesamtlauf 453/0.
### 29.11.2026 – Unterlagen beilegen, Auftrag per Frage-Suche/Sprache, Extremtest aller neuen Funktionen
- **Verlangte Unterlagen (H1):** Die KI-Auswertung liefert `requested_documents` (nur wenn ein Schreiben ausdrücklich Unterlagen verlangt; Name + Suchwörter, höchstens 10, bereinigt in `reqDocsClean`). Beleg-Seite: Karte „Dieses Schreiben verlangt Unterlagen“ mit Treffer je Anforderung aus der Ablage (Titel/Art zählen mehr als Volltext, ohne Beispiele und ohne das Schreiben selbst), Auswahl änderbar oder „nicht beilegen“ (`req_pick`), fehlt → „jetzt scannen“. „Antwort mit Anlagen vorbereiten“ öffnet das Mail-Fenster (Empfänger aus dem Schreiben, Betreff mit Datum/Aktenzeichen, Text mit „Sie“ und Liste).
- **Auftrag (H2):** In der Frage-Suche (Ablage) erkennt die KI Aufträge wie „Schick den Mietvertrag Kölner Straße an meinen Steuerberater“ (`action: send`). Empfänger nur aus der Frage selbst, aus der Kontaktliste (Steuerberater-Adresse aus den Einstellungen, ausdrücklich genannte Antwort-Adressen aus Schreiben) oder leer – erfundene Adressen werden verworfen. Mikrofon-Knopf neben dem Suchfeld (nur wenn der Browser Spracherkennung kann): Diktat → Frage-Suche startet.
- **Mail-Fenster (`src/anlagen.js`):** An/Betreff/Text änderbar, Anhänge entfernbar. Handy: Teilen-Menü mit PDFs, Betreff und Text; Empfänger-Adresse wird kopiert. PC: Anhänge werden gespeichert, Mail-Programm öffnet mit An/Betreff/Text. eOffis sendet NIE selbst – der Nutzer drückt in seiner Mail-App auf „Senden“. Vermerk `mails` am Schreiben.
- **Extremtest:** neu `tests/paket11.js` (17): Müll-/Grenzwerte der KI-Antwort, Auswahl speichern, Teilen-Abbruch, ungültige Adresse, PC-Weg (mailto-Kodierung), erfundene Adressen, unbekannte Beleg-IDs, Schadcode in Titeln/Absendern/KI-Antwort (Suche, Mappe, Mail, Anforderungen), Spracheingabe, Text einfügen 30.001 Zeichen + Emojis, QR bei Fremdwährung, Teilen > 20 Dateien, alle neuen Texte in 6 Sprachen + „Sie“, Arabisch ohne Querscrollen. Gefunden und behoben: Anhang-Liste im Mail-Fenster war unsichtbar; Anforderungs-Karte war gequetscht. Gesamtlauf 442/0.
### 29.11.2026 – Text einfügen (Schreiben als E-Mail-Text oder aus einem Online-Postfach)
- Scan-Seite: aufklappbare Frage „Schreiben als E-Mail-Text bekommen? Text hier einfügen“ (Idee Dogan). Der eingefügte Text wird als saubere A4-Seite gesetzt (Kopfzeile „Als Text eingefügt am …“, Umbruch, lange Wörter/Links hart umbrochen, Arabisch/Hebräisch von rechts, höchstens 30.000 Zeichen, mehrere Seiten möglich) und dann wie ein Scan behandelt: „Mit KI auswerten“, Fristen, Einfach erklärt, Übersetzen, Ablage.
- Tests: `tests/paket10.js` +2 (jetzt 18). Gesamtlauf 425/0.
### 29.11.2026 – Notfall-Mappe (neue Funktion 5 von 5)
- Neues Modul `src/notfall.js` (in `build_site.py` vor `design3.js`). „Mehr“ → Unterlagen → „Notfall-Mappe“: wichtigste Unterlagen für eine Vertretung sammeln (Feld `emergency` am Beleg). Vorschläge aus der Ablage: Verträge und Ordner Firma, Versicherungen, Bank, Mietverträge, Personal, Behörden, Finanzamt (keine archivierten, keine Beispiele).
- „Mappe freigeben“ nutzt den vorhandenen verschlüsselten Freigabe-Link (Link + 6-stelliger Code, 7/30 Tage) mit eigenen Texten; Inhalt ist ein ZIP nach Ordnern mit `Uebersicht.csv` (Titel, Absender, Vertragsnummer, Vertragsende, Kündbar bis). Der Steuerberater-Vermerk („an Steuerberater übergeben“) wird dabei nicht gesetzt. Aktive Links sind auf derselben Seite sichtbar und widerrufbar.
- Neues Symbol `lock`; `HUB` ist jetzt `let`, damit Module Einträge ergänzen können.
- Tests: `tests/paket10.js` +2 (jetzt 16). Gesamtlauf 423/0.
### 29.11.2026 – „Teilen an eOffis“ (neue Funktion 4 von 5)
- `manifest.webmanifest`: `share_target` (POST, Dateien: Bilder, PDF, XML). Ist eOffis auf dem Handy installiert (Android: „Zum Startbildschirm hinzufügen“), erscheint eOffis im Teilen-Menü von WhatsApp, Mail, Galerie usw. iPhone unterstützt das bei Web-Apps nicht.
- `sw.js`: fängt nur diese eine POST-Anfrage ab, legt bis zu 20 Dateien kurz im Zwischenspeicher `eoffis-share` ab (leere verworfen, Name mit Umlauten erhalten) und öffnet die App mit `?shared=1`. Alle anderen Anfragen unverändert.
- `takeShared()` in `src/app.js`: übernimmt die Dateien wie „Datei importieren“ (Scan-Seite, KI-Auswertung wie gewohnt), leert den Zwischenspeicher, entfernt `?shared=1` aus der Adresse. Bei neuer Einrichtung erst nach dem Speichern der Betriebsdaten; im Test ohne Konto nur Hinweis.
- Tests: neu `tests/share_sw.js` (7, Service Worker in Node nachgebildet), `tests/paket10.js` +2 (jetzt 14).
### 29.11.2026 – Frage-Suche (neue Funktion 3 von 5)
- Ablage, Suchfeld („Suchen oder fragen, z. B. „Wo ist der Mietvertrag?““): Bei einer Frage (Fragezeichen oder ab 3 Wörtern) erscheint der Knopf „eOffis fragen“. Die KI antwortet in 1–3 Sätzen nur aus den eigenen Unterlagen (Titel, Absender, Art, Ordner, Datum, Betrag, Fälligkeit, Vertragsende, Kündbar-bis, Kurzbeschreibung, Textanfang) und zeigt bis zu 5 passende Belege zum Antippen. Nichts erfinden, ehrlich „nicht gefunden“. Hinweis: KI-Antwort, im Beleg prüfen.
- Grenzen: Verzeichnis höchstens 80.000 Zeichen (neueste zuerst), Beispielbelege ausgenommen, unbekannte/doppelte Beleg-IDs der KI werden verworfen. Normale Wortsuche bleibt unverändert. Sprache per Diktier-Taste der Handy-Tastatur.
- Tests: `tests/paket10.js` +3 (jetzt 12). Gesamtlauf 412/0.
### 29.11.2026 – Überweisungs-QR-Code (neue Funktion 2 von 5)
- Beleg-Seite, Zahlungsdaten: Knopf „Mit Banking-App bezahlen (QR-Code)“ zeigt einen GiroCode (EPC-QR, Version 002, UTF-8), den deutsche Banking-Apps einlesen: Empfänger, IBAN, BIC (falls gültig), Betrag, Verwendungszweck (Zahlungsreferenz oder Rechnungsnummer). eOffis überweist weiterhin nichts selbst.
- Kein Code bei ungültiger IBAN (Prüfziffer), IBAN außerhalb SEPA, fremder Währung, fehlendem Empfänger oder wenn die Rechnung als bezahlt markiert ist. Betrag ≤ 0 oder zu groß → ohne Betrag. Zeilenumbrüche entfernt, Längen nach EPC gekürzt (Name 70, Zweck 140, gesamt ≤ 331 Byte). Mit echtem QR-Leser (jsQR) geprüft, auch mit Umlauten.
- Neue Bibliothek `qrcode-generator@1.4.4` in `vendor/` (VERSIONS + SHA384SUMS, wie die anderen aus npm).
- Tests: `tests/paket10.js` +3 (jetzt 9). Gesamtlauf 409/0.
### 29.11.2026 – Briefe einfach erklärt (neue Funktion 1 von 5 aus dem Brainstorming)
- Beleg-Seite, Karte „Übersetzen“: neuer erster Knopf „Einfach erklärt“ (6 Sprachen). Die KI erklärt den Brief in einfacher Sprache in der Sprache der Oberfläche, gegliedert in „Wer schreibt?“, „Was will der Absender?“, „Bis wann?“, „Was müssen Sie tun?“; Deutsch immer mit „Sie“, nichts erfinden.
- Darunter fester Hinweis: KI-Erklärung, kann Fehler enthalten, keine Rechtsberatung, maßgeblich ist der Originalbrief. Arabisch von rechts nach links. Keine neue Seite, kein Server-Umbau.
- Tests: neu `tests/paket10.js` (6). Gesamtlauf 406/0.
### 28.11.2026 – Design 3: ruhige Oberfläche ohne typische KI-Merkmale (mit Dogan in 4 Vorschau-Runden abgestimmt)
- Neues Modul `src/design3.js` (zuletzt geladen) und CSS-Ebene „Design 3“ am Ende von `src/shell.html`. Vorschau: https://claude.ai/artifact/Ah6s9aq8oAS57ac3yHkHRF
- Eine Handlungsfarbe Petrol; Symbole einfarbig Petrol auf hellem Petrol (keine bunten Kästchen mehr); keine Schatten.
- Feste Statusfarben: Rot = überfällig oder ≤ 3 Tage, Gelborange = ≤ 14 Tage/offen, Grün = erledigt (nur als Schrift oder Fläche hinter dem Symbol).
- Start: Datum („Samstag, 28. November“) und Betriebsname statt „Guten Morgen“ und Kennzahl-Kacheln; Scan-Karte flach (ohne Verlauf, ca. ein Drittel niedriger) mit schlichter Beleg-Linienzeichnung; „Termin per Sprache eintragen“ bleibt darunter.
- Fristen (Start und Fristen-Seite): Datumsblock links („01 DEZ“), darunter „noch X Tage“/„heute“/„morgen“/„seit X Tagen überfällig“ farbig; kein doppeltes Datum, keine „·“-Trenner.
- Beleg: Absender nicht doppelt (steht er im Titel, zeigt die Unterzeile nur das Datum); Ordner-Pille entfällt; Frage ohne „Vorschlag“: „In „Ordner“ ablegen?“ → „Ja, ablegen“ (6 Sprachen).
- Kopfzeile: Registerstreifen statt App-Kachel, Sprache nur als Kürzel („DE“) ohne Flagge; untere Leiste ohne schwebenden Scan-Knopf.
- Listenzeilen: „·“ in Untertiteln durch Komma ersetzt.
- Tests: neuer `tests/design3.js` (8 Extremfall-Prüfungen: überfällig/heute/morgen/3/4/14/15 Tage, ohne/ungültiges Datum, langer Betriebsname, Sonderzeichen im Absender, 6 Sprachen + Arabisch, dunkler Modus mit Kontrast ≥ 4,5:1, keine Konsolenfehler); `paket1.js` P1-09 auf neue Frage angepasst. Gesamtlauf 400/0.

### 27.11.2026 – Lücken aus dem Konzept, Roboter-Prüfung
- **Garantie-Ende als Frist:** Jeder Gegenstand in Betrieb mit „Garantie bis“ in der Zukunft bekommt genau eine Frist unter „Fristen“, 30 Tage vor Ablauf (läuft sie früher ab: heute), mit Hinweis „Mängel vor Ablauf melden“ (`warrSync` in `src/betriebsakte.js`, Felder `asset_id`, `warranty_until` an der Frist). Garantie geändert → Frist neu; verkauft/ausgemustert/gelöscht/Garantie entfernt → offene Frist entfernt; erledigte oder verschobene Fristen bleiben. 6 Sprachen.
- **Inventarliste im Steuerberater-ZIP:** `advisorZip` legt `Inventar.csv` bei, sobald es Inventar gibt.
- **Roboter-Prüfung (Cloudflare Turnstile):** Widget „eOffis Anmeldung“ (Domains dgnysr.github.io, eoffis.de, eoffis.com mit www), Site Key in `config.js`. „Server einrichten“ schaltet die Prüfung in Supabase ein, sobald das GitHub-Secret `TURNSTILE_SECRET` gesetzt ist – und nur, wenn die App den Site Key kennt.
- Selbsttest von „Server einrichten“ mit Roboter-Prüfung: setzt für die Dauer der Prüfung den offiziellen Cloudflare-Test-Schlüssel, meldet sich mit Test-Token an und stellt danach in jedem Fall den echten Schlüssel wieder her.
- Tests: neu `tests/paket9.js` (7), `tests/setup_test.js` +4. Gesamtlauf 384 Prüfungen, 0 Fehler.
### 27.11.2026 – E-Mail über Brevo und Anmeldung mit Google
- Brevo: Domain eoffis.de authentifiziert (mail.eoffis.de), Absender info@eoffis.de, Anmelde- und Erinnerungs-Mails live (Test-Mail angekommen).
- Google-Anmeldung eingeschaltet (Google Cloud Projekt „eoffis“, Status „Test“; veröffentlichen erst nach Startseite + Datenschutzerklärung auf eoffis.de). „Server einrichten“ 11/11.
- Antwort-Adresse info@eoffis.de: IONOS-Weiterleitung an das Betreiber-Postfach (im Vertrag enthalten); „Server einrichten“ mit Test-Mails prüft sie mit. Anmelde-Mails (Bestätigen, Anmelde-Link, Kennwort) jetzt auf Deutsch mit „Sie“ (14/14).
- Google meldet manche Gmail-Konten als @googlemail.com: Betreiber-Freischaltung behandelt @googlemail.com und @gmail.com gleich (`eoffis_mailkey`, Test in tests/db/test.sql). Hinweis: Google-Anmeldung mit @googlemail.com legt ein eigenes Konto an, getrennt von einem früheren E-Mail-Konto @gmail.com.

### 27.11.2026 – Entscheidungen von Dogan umgesetzt
- **Feiertage je Bundesland:** Auswahl bei der Einrichtung und in den Einstellungen (`profile.bundesland`); Fristen am Feiertag rücken auf den nächsten Werktag. Gezählt werden nur landesweite Feiertage (nicht örtliche wie Fronleichnam in Teilen Sachsens/Thüringens oder Mariä Himmelfahrt in Bayern), damit eine Frist nie zu spät berechnet wird.
- **Vorbereitet für eigene Domain eoffis.de (IONOS):** „Server einrichten“ stellt Anmelde-Mails auf Brevo um, sobald die Secrets `BREVO_SMTP_USER`, `BREVO_SMTP_KEY`, `MAIL_FROM` vorhanden sind, und schaltet die Anmeldung mit Google ein (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, dazu `oauth: ['google']` in config.js).
- **Nach der Probezeit 12 Monate Archiv** (nur lesen + herunterladen) statt 30 Tage; Erinnerung alle 90 Tage, letzte Warnung 30 Tage vor der Löschung (`eoffis_plan`: readonly_days 365, delete_warn_days 30, remind_days 90; neue Spalte `subscriptions.notified_remind`, Stufe `remind` in `eoffis_trial_due`). Jede Nachricht nennt die Aufbewahrungspflicht (8/10 Jahre, § 147 AO, § 257 HGB) und hat den Link „Alles herunterladen“ (`?export=1`). Eine Löschwarnung zählt nur, wenn sie im letzten Zeitfenster verschickt wurde (alte Warnungen nach der 7-Tage-Regel lösen keine Löschung aus). Begründung: gesetzestreueste Lösung (Art. 28 Abs. 3 g, Art. 5 Abs. 1 e DSGVO); später in AGB/AVV aufnehmen.
- **„Alles herunterladen“** (Konto-Fenster, Archiv-Hinweis, Nur-lesen-Hinweis, E-Mail-Link): ZIP mit `Unterlagen/<Ordner>/<Jahr>/…pdf|xml`, `Uebersicht.csv` (Formelschutz), `Daten/eoffis_daten.json` (alle Sammlungen außer Seitenbildern) und `LIESMICH.txt` mit Aufbewahrungshinweis (`ktoExportAll` in `src/konto.js`).
- **Konto sofort löschen auf ausdrücklichen Wunsch:** Hinweis auf die Aufbewahrungspflicht, Häkchen „heruntergeladen / muss nicht mehr aufbewahren“ und Bestätigungswort (LÖSCHEN, in jeder Sprache das eigene Wort); Server-Aktion `account_delete` in `eoffis-api` prüft `confirm` + `retention_ack`, löscht Freigabe-Dateien und Konto.
- **Pflichtenlisten:** Juwelier und Makler „Ab 10.07.2027: EU-Geldwäscheverordnung umsetzen“ (fester Stichtag 01.06.2027, neue Regel `{"date":…}`); Makler: „MaBV: Prüfbericht oder Negativerklärung einreichen“ für jeden Makler, Form bestätigt die IHK (61 Vorlagen).
- **Gesetzliche Hinweise beim Scannen:** KI meldet Auffälligkeiten (`legal_hints`: hohe Barzahlung/GwG, Barzahlung beim Immobilienkauf, zu kurze Fristen, fehlende Rechtsbehelfs-/Widerrufsbelehrung, Mindestlohn/Nachweisgesetz, Kassenbeleg, Datenschutz …), Anzeige „Gesetzliche Hinweise“ mit „keine Rechtsberatung“.
- **Verpasste Kündigungsfrist:** Verträge mit automatischer Verlängerung springen beim Öffnen auf die nächste Kündigungsmöglichkeit (Verlängerungszeitraum aus dem Vertrag, sonst 12 Monate; Monatsende korrekt), offene Frist wird verschoben, Hinweis „Frist verpasst – nächste Möglichkeit …“. Neues Feld „Verlängert sich um (Monate)“.
- Tests: `tests/archiv_loeschen.js`, `tests/paket8.js`, Ergänzungen in `tests/db/test.sql` und `tests/functions_test.js`.
### 21.11.2026 – Extremfall-Prüfung (fachlich und technisch)
- **Probezeit-Löschung:** gelöscht wird nur, wenn die Warnung „in 7 Tagen gelöscht“ wirklich mindestens 7 Tage vorher verschickt wurde (auch nach Ausfall des täglichen Laufs), und nie, solange eine Abo-Anfrage vorliegt (`eoffis_trial_due`).
- **Freigabe-Links:** abgelaufene verschlüsselte Dateien löscht der tägliche Lauf automatisch (Datensparsamkeit); der Eintrag bleibt als „abgelaufen“.
- **Beträge:** `parseMoney` versteht englische Schreibweise (1,234.56), Minus hinten (12,50-), Klammern, „12,–“, Leerzeichen/Apostroph als Tausendertrenner; Datumsangaben in Beträgen werden abgelehnt.
- **Währung:** „€“, „Euro“, „$“, „TL“ usw. werden zu ISO-Codes (`normCur`); unbekannte Zeichen führen nicht mehr zum Absturz der Dokumentansicht. Steuerberater-ZIP und Belegliste haben eine Spalte „Währung“.
- **CSV/Excel:** Texte, die in Excel als Formel liefen (=, +, @, -Text), werden entschärft (`csvSafe`) – Steuerberater-Liste, Belegliste, Inventar.
- **Datum:** auch TT.MM.JJ, TT/MM/JJJJ und ISO mit Uhrzeit; Jahre außerhalb 1900–2199 abgelehnt. Monatliche/jährliche Serien behalten den ursprünglichen Tag (31.01. → 28.02. → 31.03.; 29.02. im nächsten Schaltjahr wieder).
- **Doppelte Belege:** gleiche Datei → Rückfrage vor dem Speichern; gleicher Absender + Rechnungsnummer (+ Betrag) → Warnung „Möglicherweise doppelt“ in der Dokumentansicht (Storno mit anderem Betrag nicht).
- **Scans:** leere/kaputte/nicht lesbare Bilder brechen den Import der übrigen Dateien nicht mehr ab; sehr große Fotos (48 MP) und Großformat-PDFs werden vor dem Zeichnen verkleinert (sonst leere Seite auf iPhones).
- **Ohne Internet:** verständliche Meldung statt „Failed to fetch“ (6 Sprachen).
- **KI-Anweisung:** Rechnungen ohne USt mit Grund (Kleinunternehmer § 19, Reverse-Charge § 13b, innergemeinschaftlich/Ausfuhr) gelten als korrekt; Fremdwährung braucht USt in Euro; Storno/Gutschrift negativ; Währung als ISO-Code; unlesbare Dokumente erfinden nichts.
- **Pflichtenlisten:** neu `alle.erechnung` (Empfang seit 2025, Ausstellen ab 2027/2028), `alle.minijob_arbeitszeit` (Merkmal „Minijobber“, 6 Sprachen), `gastro.arbeitszeit`, `gastro.sofortmeldung` (59 Vorlagen).
- Tests: neu `tests/paket7.js` (11), DB +3, Server +1; `siteharness` bestätigt die Doppel-Rückfrage in älteren Tests automatisch. Gesamt 331 Prüfungen, 0 Fehler.

### 21.11.2026 – Anrede „Sie“ und Fußzeile bei den Pflichtenlisten
- Alle deutschen Texte (App, Anmeldung, E-Mails des Servers, Pflichtenlisten in der Datenbank, App-Name) sprechen die Kunden mit „Sie“ an. Die KI wird angewiesen, deutsche Texte ebenfalls mit „Sie“ zu formulieren. Andere Sprachen unverändert.
- Neue Fußzeile `dut.foot` (6 Sprachen) in allen Ansichten der Pflichtenlisten (Übersicht, Einrichtung, einzelne Pflicht, eigener Punkt): nicht rechtlich geprüft, keine Haftung, Kundenverantwortung, Empfehlung Prüfung durch Steuerberater/Kammer.
- Tests: P22 (Fußzeile), P23 (keine „du“-Formen in deutschen Texten). Gesamt 316 Prüfungen, 0 Fehler.

### 21.11.2026 – Betriebs-Akte B: Pflichten-Kalender je Branche
- **Pflichtenlisten in der Datenbank:** neu `supabase/duties.sql` (wird vom Workflow „Server einrichten“ nach `schema.sql` eingespielt, beliebig oft; Version steigt bei inhaltlicher Änderung automatisch). 55 Vorlagen: alle Betriebe (Steuererklärungen, Aufbewahrung, Datenschutz, Transparenzregister, Kasse/TSE, mit Mitarbeitern: BG-Lohnnachweis, SV-Jahresmeldung, Gefährdungsbeurteilung, Unterweisung, Betriebsarzt, Ersthelfer, Feuerlöscher, E-Check, Aushänge, Fahrzeuge …), Einzelhandel (LUCID, Waage), **Juwelier** (goAML, Risikoanalyse, Identifizierung, Ankauf, Waage, Einbruchmeldeanlage), **Immobilienmakler** (§ 34c, Weiterbildung 20 h/3 J., GwG, Energieausweis, MaBV, Verwalter-Haftpflicht), **Friseur** (Handwerksrolle, Preisaushang, Hygieneplan, Hautschutz, Vorsorge Feuchtarbeit, Gefahrstoffe), Gastronomie, Handwerk, Reinigung. Neue Funktionen `industry_list()`, `industry_suggest()` (höchstens 20 Vorschläge je Konto).
- **App** (`src/betriebsakte.js`, Sammlung `duties/`, `host.js` → `EOFFIS_HOST.duties`): Menü „Mehr“ → „Pflichten-Kalender“ und Karte auf der Startseite. Ablauf: Branche(n) ankreuzen (Suche, „Meine Branche fehlt“ → Vorschlag an den Betreiber) und Merkmale (Mitarbeiterzahl, Kasse, Fahrzeug, Gesellschaft, je Branche z. B. Waage, Goldankauf, Kundengelder) → Meldung „eOffis arbeitet für deinen Betrieb nach dieser Pflichtenliste: …“ (zutreffende angekreuzt, „trifft evtl. zu“ zum Ankreuzen) → „Möchtest du noch weitere Punkte hinzufügen?“ → Haftungshinweis mit „Verstanden“ → Kalender.
- Jede aktive Pflicht mit Termin hat genau eine Frist unter „Fristen“ (Heute-Liste, Morgen-Erinnerung, Kalender-Export inklusive). Erledigt – auch direkt in „Fristen“ – setzt den nächsten Termin (feste Tage wie 16.02., sonst Abstand ab Erledigung). Verschieben in „Fristen“ wird übernommen; gelöschte Fristen aktiver Pflichten werden wieder angelegt.
- **Nachweis:** „Erledigt – Nachweis scannen“ (der nächste Scan wird automatisch Nachweis; endet beim Verlassen), „Nachweis aus der Ablage wählen“ oder ohne Nachweis. Beleg zeigt „Nachweis für: …“. E-Check-Pflicht zeigt die elektrischen Geräte aus dem Inventar.
- Branche später ändern: bisherige Entscheidungen bleiben, nicht mehr passende Pflichten → „Trifft nicht zu“ (Nachweise bleiben). Neue/geänderte Vorlagen: Texte werden still aktualisiert („aktualisiert“), neue Punkte als Hinweis zum Prüfen. Eigene Punkte jederzeit.
- 6 Sprachen (Vorlagentexte deutsch). Tests: `tests/db/test.sql` +11 (Inhalt, Versionen, Vorschläge), neu `tests/paket6.js` (21), `setup_test.js` prüft Pflichtenliste und Branchen (10/10). Gesamtlauf: 314 Prüfungen, 0 Fehler.
### 21.11.2026 – Betriebs-Akte A: Inventar direkt aus Rechnungen
- Neues Modul `src/betriebsakte.js`, Sammlung `assets/` in kv. Menü „Mehr“ → „Betriebs-Akte“ → „Inventar“.
- Die KI-Auswertung erkennt jetzt angeschaffte langlebige Gegenstände (`INV_PROMPT` in `app.js`: Geräte, Maschinen, IT, Möbel, Fahrzeuge, Kassen/Waagen, Software, Einrichtung – branchenoffen, ohne Verbrauchsmaterial, Ware, Dienstleistungen) und trägt sie automatisch ein: Name, Art, Hersteller, Modell, Seriennummer, Anzahl, Einzelpreis netto/brutto, Kaufdatum, Lieferant, Garantie bis, „elektrisch“.
- Keine Doppelten: gleiche Seriennummer, oder gleicher Name + Lieferant innerhalb 60 Tagen (Lieferschein ↔ Rechnung ergänzt Preis/Datum; erneut gescannte Rechnung wird zusammengeführt). Erneute Analyse legt nichts doppelt an; entfernte Gegenstände kommen nicht wieder.
- Im Beleg: Karte „Ins Inventar übernommen“ mit „Entfernen“, dazu einmalig die Frage „Möchtest du an dieser Stelle alle früheren Rechnungen, Lieferscheine, Belege … hochladen, damit deine Inventarliste vervollständigt wird?“ (Ja / Später / Nicht mehr fragen; auch oben im Inventar).
- **Frühere Belege hochladen:** beliebig viele Dateien, jede wird ein eigener Beleg (bereits vorhandene per Prüfsumme übersprungen), ausgewertet und abgelegt. Fällt die KI aus (Tageslimit), werden die übrigen nur abgelegt → „Weiter auswerten“. Ein angefangener Scan bleibt erhalten.
- **Bereits gescannte Belege durchsuchen:** prüft ältere Rechnungen ohne Bilder anhand des erkannten Texts, bis zu 10 Belege je KI-Anfrage (günstig). E-Rechnungen (XML) werden über ihre Positionen geprüft.
- Inventar-Ansicht: Anzahl und Anschaffungswert, nach Art gruppiert, ausgemusterte/verkaufte getrennt; Bearbeiten (Standort, Zustand, Garantie …), von Hand hinzufügen, löschen, Liste als CSV für Excel/Versicherung.
- Einrichtung/Einstellungen: Branchen „Juwelier“ und „Immobilienmakler“ ergänzt. 6 Sprachen.
- Tests: neu `tests/paket5.js` (18); `tests/harness.js` findet Playwright und Bibliotheken jetzt auch in anderen Umgebungen, KI-Antworten pro Test steuerbar (`aiHook`). Gesamtlauf: 282 Prüfungen, 0 Fehler.
### 20.11.2026 – Kontoanzeige oben rechts
- Auf jeder Seite (außer der Einrichtung) neben der Sprachwahl: orange „Testzugang“ bzw. grün der Name der E-Mail-Adresse. Antippen zeigt „Dein Konto“: Testzugang erklärt + „Konto sichern“ + „Ich habe schon ein Konto – anmelden“, bzw. „Angemeldet als …“ + „Abmelden“; dazu Testzeitraum/Abo-Status.
- Abmelden aus einem ungesicherten Testzugang (auch über Einstellungen) warnt zuerst, dass die Unterlagen sonst verloren sind.
- Anzeige schon bei der Einrichtung; bei eigenem Konto „✓ Konto gesichert“; „Kostenlose Probezeit bis …“ statt „Testzugang bis …“.
- 6 Sprachen; Test `tests/konto_anzeige.js` (11). Gesamtlauf: 264 Prüfungen, 0 Fehler.
### 18.11.2026 – Server-Einrichtung per Knopfdruck, Datenbank für die Betriebs-Akte
- **Workflow „Server einrichten“** (`.github/workflows/server.yml` → `scripts/supabase_setup.mjs`): weckt das Supabase-Projekt auf, spielt `schema.sql` ein, setzt fehlende Geheimschlüssel (EOFFIS_ENC_KEY nur einmal, Push-Schlüsselpaar, CRON_SECRET bei jedem Lauf neu, SITE_URL), stellt KI-Funktion (`aiFunction` aus `config.js`) und `eoffis-api` ohne „Verify JWT“ bereit, stellt die Anmeldung ein (anonym testen, Konto sichern, Rücksprung-Adresse), plant den täglichen Lauf (06:00 UTC, `daily`), aktiviert Push und Freigabe-Links in `config.js` und prüft danach alles wie ein Kunde (anonym anmelden, speichern, Branchen, Pflichtenliste, Probezeit, beide Funktionen, Datentrennung, Zeitplan; Testkonto wird gelöscht). Beliebig oft ausführbar; läuft bei Änderungen unter `supabase/` automatisch.
  Einmalig nötig: Repository-Secret `SUPABASE_ACCESS_TOKEN`. Optional: Secrets `BREVO_API_KEY`, `MAIL_FROM`, Secret `OPERATOR_EMAIL` (eigenes Konto dauerhaft frei).
- **Betriebs-Akte in der Datenbank:** Inventar, Pflichten und Angebote als kv-Sammlungen `assets/`, `duties/`, `offers/` (keine Tabellenänderung nötig, weitere Sammlungen jederzeit). Neue Tabellen `industries` (offen erweiterbar, Oberbranche wird geerbt, z. B. Juwelier → Einzelhandel, Suchwörter, Namen je Sprache), `duty_templates` (Pflichtvorlagen je Branche oder `alle`, Wiederholung, Fälligkeitsregel, Nachweis, Rechtsgrundlage, Bedingungen wie Mitarbeiterzahl/Merkmale, Version), Funktion `duty_list(Branchen[], Angaben)` (mehrere Branchen gleichzeitig, unbekannte Branche → nur allgemeine Pflichten, `applies` statt Weglassen), `industry_requests` (Kunde schlägt fehlende Branche vor). Vorlagen nur für den Betreiber änderbar.
- **Fehler behoben (beim ersten echten Lauf gefunden):** Ein Konto mit Unterlagen ließ sich nicht löschen (Speicherzähler-Trigger legte für den gelöschten Nutzer einen neuen Zähler an → Fremdschlüssel-Fehler). Betraf auch die automatische Löschung nach der Probezeit. Jetzt wird beim Löschen nur abgezogen.
- Tests: `tests/db/test.sql` +16, neu `tests/setup_test.js` (19, Einrichtung gegen nachgebildete Supabase). Gesamtlauf: 248 Prüfungen, 0 Fehler.
### 08.11.2026 – Paket A (Sicherheit) und Paket B (Probezeit)
- **KI-Zähler** nur noch über den Service-Schlüssel (`ai_take(p_owner, …)`, `ai_give_back(p_owner)`); Nutzer können ihn nicht mehr zurücksetzen.
- **KI-Anfragen begrenzt:** höchstens 20 Seiten, 100.000 Zeichen, 1,5 MB je Seitenbild, nur JPEG/PNG, Antwort ≤ 6.000 Token; nach Ablauf der Probezeit keine KI.
- **Speicherlimit** je Konto: 200 MB (ohne E-Mail 20 MB), gezählt in `kv_usage` per Trigger; Hinweis ab 80 %/95 %, bei „voll“ Erklärung mit „Platz freimachen“/„Konto sichern“.
- **Lexware-Schlüssel** nur noch verschlüsselt (AES-GCM, Secret `EOFFIS_ENC_KEY`) in `secrets` auf dem Server; App speichert nur „gespeichert“ + letzte 4 Zeichen; alte Schlüssel werden beim Öffnen automatisch umgestellt.
- **Bibliotheken** aus `vendor/` (per GitHub-Workflow aus npm), jedes Skript mit Prüfsumme (`integrity`), Sicherheitsrichtlinie (CSP) in `index.html`, `freigabe.html`, `setup.html`; App-Code in `eoffis-app.js`, Skripte von `freigabe.html`/`setup.html` ausgelagert; `setup.html` lädt immer die aktuellen Dateien.
- **Testzugang neu:** Start „Kostenlos testen“ ohne E-Mail (anonym, eigener Bereich `main`), optional Roboter-Prüfung (Cloudflare Turnstile, `turnstileSiteKey`), Apple/Google (`oauth`); 5 KI-Auswertungen/Tag ohne E-Mail.
- **E-Mail im passenden Moment:** nach der ersten erkannten Frist (höchstens alle 3 Tage), beim KI-Limit, bei vollem Speicher, in Einstellungen/Abo; Daten bleiben erhalten (`updateUser({ email })` bzw. `linkIdentity`); nach dem Bestätigungslink optional Passwort festlegen.
- **Probezeit:** 28 Tage voller Umfang → Nachricht „endet in 7 Tagen“ → nach 35 Tagen letzte Nachricht mit Abo-Knopf → 30 Tage nur lesen (Trigger `kv_guard_write`) → Löschung (Warnung 7 Tage vorher). Nachrichten per Push und E-Mail (Brevo), in der Sprache des Kunden; täglicher Lauf `daily` in `eoffis-api`. Abo-Seite (`?abo=1`) mit „Abo anfragen“ bis zum Bezahlsystem.
- Morgen-Erinnerung: seitenweise und parallel (getestet mit 2.500 Geräten).
- Tests neu: `tests/db_test.sh` (51 Prüfungen auf echtem PostgreSQL), `tests/functions_test.js` (34), `tests/paket4.js` (15), `tests/csp_libs.js` (8), `tests/run_all.sh`; bestehende Tests angepasst. Gesamtlauf: 214 Prüfungen, 0 Fehler.

### 08.11.2026 – Gesamttest und Sicherheitsprüfung (kein App-Code geändert)
- Alle Tests grün: functional.js 25/25, site_auth.js 15/15, picker.js 7/7 (mit siteharness), paket1.js 23/23, paket2.js 12/12, paket3.js 13/13
- Angriffstest der Datenbank-Regeln (schema.sql auf lokalem PostgreSQL, Konto A gegen B und ohne Anmeldung): Daten sauber getrennt
- Offene Lecks (Umsetzung nach Freigabe): 1) `ai_give_back` ist für Nutzer aufrufbar → KI-Tageslimit umgehbar; 2) KI-Funktion nimmt beliebige Texte/Bilder auch von anonymen Konten an → Missbrauch auf eigene Kosten; 3) kein Speicherlimit je Konto; dazu Lexware-Schlüssel unverschlüsselt in `kv`, keine CSP/Prüfsummen für CDN-Skripte, anonyme Konten werden nie gelöscht
- Skalierung: Scanseiten liegen in der Datenbank (Gratis-Tarif 500 MB ≈ 2.500 Seiten); Morgen-Erinnerung versendet nacheinander in einem Aufruf (Zeitlimit ab einigen hundert Geräten)
### 08.11.2026 – Design 2026 (neue Oberfläche)
- Neues Modul `src/design.js`, neue CSS-Ebene am Ende von `src/shell.html`. Ziel: Gestaltung nach dem Vorbild der Apple- und Microsoft-Apps.
  - Systemschrift (SF Pro/Segoe UI) statt Webfont; keine Google-Fonts-Ladezeit mehr.
  - Markenfarbe Petrolgrün `#0a6b5b`; Navigations- und Tab-Leiste aus durchscheinendem Material.
  - Große Titel auf Ablage, Fristen und Mehr; gruppierte Listen ohne Rahmen; jeder Ordner hat eine eigene Farbe.
  - Dialoge als Blatt von unten; Kurzmeldung als Kapsel.
- Startseite: Datum und Begrüßung, drei Kennzahlen (Fristen in 7 Tagen, zu prüfen, nicht übertragen), Scan-Karte mit Beleg-Illustration.
- Dokument: Kopfbereich mit Titel, Absender, Datum und Betrag. Fristen: Fälligkeit farbig in der Unterzeile, „!“-Markierung für hohe Priorität.
- Neues App-Symbol (`icon.svg`, PNG 180/192/512 für iPhone und Android). Anmeldeseite und Willkommensseite neu gestaltet.
- Branche bei der Einrichtung nicht mehr auf „Gastronomie“ vorbelegt (Standard „Sonstiges“).
- `tests/shots.js` erstellt Bildschirmfotos aller Hauptansichten (hell und dunkel).

### 08.11.2026 – Paket 3: Verfahrensdokumentation, Verträge, Firmenunterlagen-PDF, Freigabe-Link
- Neues Modul `src/unterlagen.js` (6 Sprachen, Test `tests/paket3.js`, 13 Prüfungen).
- **Verfahrensdokumentation (GoBD):** Assistent im Firma-Ordner, einfach (12 Fragen) oder vollständig (16 Fragen). Die eOffis-Teile (Scannen, Prüfsumme, Ordner, Aufbewahrung, Server in der EU) werden automatisch ergänzt. Ergebnis: deutsches PDF, Ablage unter „Firma & Stammdaten“, jährliche Erinnerung (`template_key: 'vdoc'`). Antworten bleiben gespeichert und werden beim Neu-Erstellen vorbelegt.
- **Verträge & Versicherungen:** Neue Übersicht (`contracts`), sortiert nach Kündigungsfrist, mit Jahreskosten. Bearbeiten (`contract`): Partner, Nummer, Beginn/Ende, Kündigungsfrist, automatische Verlängerung, Kosten und Zahlweise, Leistung. Die KI liest diese Felder neu mit. Erinnerung jetzt 30 und 7 Tage vorher. Ein Klick öffnet das Kündigungsschreiben.
- **Firmenunterlagen als ein PDF:** Aus dem Firma-Ordner werden Unterlagen gewählt und zu einem PDF zusammengefasst. Optional wird „Nur zur Vorlage bei … – Datum“ schräg auf jede Seite gedruckt. Danach speichern oder teilen.
- **Freigabe-Link für den Steuerberater:** Die Belege werden im Browser mit AES-GCM verschlüsselt (Schlüssel aus dem Link-Teil nach # und einem 6-stelligen Code). Gültig 7 oder 30 Tage, jederzeit sperrbar. Die Empfängerseite ist `freigabe.html`, die Server-Aktion `share_get` liegt in `eoffis-api`. Tabelle und Bucket `shares` stehen in `supabase/schema.sql`. **Inaktiv bis zur Server-Einrichtung:** `shares: true` in `config.js` setzen. Bis dahin zeigt die App einen Hinweis.

### 08.11.2026 – Paket 2: Heute-Liste, Termine per Sprache, Morgen-Erinnerung, Sprachwahl, Vorauszahlungen
- Startseite: unter „Dokument scannen“ der Knopf „Termin per Sprache eintragen“ und die Liste „Heute & demnächst“ (Fristen/Termine, offene Antworten, fehlende Firmenunterlagen; Überfälliges zuerst, 5 sichtbar, „Weitere anzeigen“)
- Termin per Sprache (Start und Fristen): Spracherkennung des Browsers in 6 Sprachen, KI erkennt Titel/Datum/Uhrzeit/Art (ohne KI: einfache Erkennung inkl. Wochentage), prüfen → speichern → Handy-Kalender (.ics, Erinnerung 24 h + 1 h) oder Google Kalender; ohne Spracherkennung Texteingabe (Tastatur-Mikrofon)
- Fristen mit Uhrzeit (`due_time`), auch im Frist-Editor und in Kalenderdateien
- Sprachwahl oben rechts auf jeder Seite: Flagge + Name, Liste mit 6 Sprachen; Standard Deutsch
- Morgen-Erinnerung (Web Push): Karte auf Start/Einstellungen (einschalten, Test, aus, später; iPhone-Hinweis „Zum Home-Bildschirm“), `sw.js`, Server-Teil in `eoffis-api` (push_subscribe/unsubscribe/test, push_daily per pg_cron 06:00 UTC), Tabelle `push_subs` in `schema.sql`. Aktiv erst nach Server-Einrichtung (VAPID-Schlüssel, `vapidPublicKey` in `config.js`)
- Vorauszahlungsbescheid: KI liest `prepayments`, Karte „Vorauszahlungen erkannt“ → Fristen (letzte vierteljährlich wiederkehrend), neuer Bescheid ersetzt offene; keine doppelten Zahlungsfristen
- Tests: paket2.js (11/11), functional.js und paket1.js weiter grün
### 08.11.2026 – Paket 1: eOffis ist kein Buchhaltungsprogramm mehr, sondern legt Belege ab und überträgt sie
- Entfernt: Rechnungen schreiben, Mahnungen, Zahlungen/Kontoabgleich, DATEV-Buchungsstapel; Einstellungen ohne IBAN/Rechnungspräfix. Frühere finalisierte Ausgangsrechnungen bleiben unter Mehr → „Frühere Ausgangsrechnungen“ einsehbar (PDF/XRechnung/ZUGFeRD)
- KI erkennt Buchhaltungsbelege (`acc_type`: Rechnung, Quittung/Kassenbon, Lieferschein, Kontoauszug, Gutschrift), Belegnummer und Bezugsnummern
- Nach der Analyse (bzw. nach „Nur speichern“ mit Auswahl der Belegart) zwei Möglichkeiten: „An Buchhaltungsprogramm übertragen“ oder „In Ordner ‚Buchhaltung‘ ablegen“; bei anderen Schreiben Ordner-Vorschlag mit Bestätigung
- Neuer Ordner „Buchhaltung (Rechnungen, Lieferscheine)“ (ersetzt „Rechnungen“, Kontoauszüge kommen hierher): Jahr → Monat → Belegart, nicht übertragene orange markiert, Auswahl (auch ganzer Monat), Sammel-Übertragen, an Steuerberater (ZIP Jahr/Monat/Belegart + Übersicht.csv), auf PC
- Programme: Lexware Office (Tarif XL: direkt per API-Schlüssel über `eoffis-api`; ohne XL: Teilen → Lexware-App), DATEV (Upload Mail), sevDesk (Autobox), anderes Programm (eigene Adresse). Abfrage beim ersten Übertragen, änderbar in den Einstellungen; API-Schlüssel getrennt vom Profil gespeichert
- Übertragung über das Teilen-Menü des Handys (Adresse kopieren → Mail-App); am PC Herunterladen + Mail-Programm + „als übertragen markieren“; Kennzeichen „Übertragen an … am …“ und Warnung bei erneutem Senden
- Dateiname `Datum_Absender_Nummer_Betrag.pdf`; PC-Ordner (Chrome/Edge am PC) speichert zusätzlich Jahr/Monat/Belegart
- Lieferschein ↔ Rechnung: Vorschlag (gleicher Absender, genannte Nummer, zeitliche Nähe), verknüpfen/ablehnen/lösen; verknüpfte Lieferscheine werden mit der Rechnung übertragen
- Monatliche Frist „Belege des Vormonats an Steuerberater senden“ (jeweils am 5.)
- Texte in allen 6 Sprachen; Tests: functional.js angepasst (24/24), neuer paket1.js (22/22)
### 07.11.2026
- Keine Beispielunterlagen mehr: „Demo starten“ heißt jetzt „Ohne Konto testen“ und beginnt leer mit den eigenen Betriebsdaten
- Früher angelegte Beispielunterlagen (Frischemarkt, Finanzamt, Getränke Nord, Muster Event, Beispiel-Fristen, Beispiel-Betrieb „Demo Bistro“) werden beim Öffnen automatisch gelöscht; selbst gescannte Unterlagen bleiben
- Demo-Hinweise auf Start- und Einrichtungsseite entfernt; im Testbereich unter „Mehr“: „Alle Testdaten löschen“
### 06.11.2026 – Oberfläche aufgeräumt (iPhone-Bedienung, DATEV-nüchtern)
- Startseite nur noch: großer Knopf „Dokument scannen“, „Nächste Fristen“ (3), „Zuletzt gescannt“ (3, mit „zu prüfen“) – je mit „Alle ›“
- Schnellknöpfe, Zahlen-Kacheln und Funktionssuche von der Startseite entfernt; gesetzliche Hinweise unter „Mehr“
- Untere Leiste: Start · Belege · Scannen · Fristen · Mehr („Rechnungen“ jetzt unter Mehr → Geld)
- Kopfzeile: Lupe öffnet die Funktionssuche; bei Fristen „+“ für neue Frist; Demo-Hinweis als schmale Zeile
- Scan-Seite: ein großer Knopf „Foto aufnehmen“, darunter „Galerie“ und „Datei“; Einfügefeld und Tipps unter „Weitere Optionen“; Seitenliste erst ab der ersten Seite
- Belege: Ordner-Chips in einer wischbaren Zeile; Fristen: Steuerfristenkalender und Kalender-Export als Listenzeilen
- Neue „Ablage“ (statt „Belege“) wie die Dateien-App: Suche über alle Unterlagen, „Eingang – zu prüfen“, Ordnerliste mit Anzahl, Ansichten (Verträge, Erledigt, Archiv, Alle) → Tipp öffnet den Ordner
- Neue Ordner: „Firma & Stammdaten“ (mit Checkliste Gewerbeanmeldung, Handelsregister, Ausweis, Steuernummer, USt-IdNr., Gesellschaftsvertrag, Betriebshaftpflicht – fehlende per Tipp nachscannen), „Bank & Kredite“, „Versicherungen“; KI-Prompt erklärt die Ordner; Kontoauszüge landen unter „Bank & Kredite“
- Tests an neue Oberfläche angepasst (functional.js 32/32, site_auth.js, picker.js grün)
### 05.11.2026
- Mehrseitiger Scan: „Weitere Seite scannen“, „Fertig – mit KI analysieren“, „Nur speichern, ohne KI“
- Antwortschreiben: oben rechts nur „Ort, Datum“ auf Höhe der PLZ/Ort-Zeile des Empfängers; Bezug/„Ihr Zeichen“ in der Betreffzeile
- Nach der KI-Analyse: Fristen automatisch unter „Fristen“; Vorschlag „In Handy-Kalender eintragen“ (.ics, Erinnerung 1 Woche + 1 Tag vorher, 9 Uhr) bzw. einzeln Google Kalender
### Davor
- Eigenständige Web-App (GitHub Pages + Supabase) statt Artefakt, Anmeldung/Demo, KI über Supabase, Kamera/Galerie/Import am Handy

## 02.12.2026 – F1 Beleg-Postfach gebaut (noch ausgeschaltet)
- Jeder Kunde bekommt <key>@belege.eoffis.de (RPC inbox_address). Brevo „Inbound parsing“ schickt Mails an eoffis-api?inbound=<INBOUND_SECRET>; Anhänge (PDF/Bilder ≤ 10 MB, max. 10, 50 Mails/Tag) landen im privaten Speicher „inbox“, Tabelle public.inbox; nach 30 Tagen gelöscht (täglicher Lauf).
- App: „Mehr“ → „Beleg-Postfach“ (Adresse kopieren, eingegangene Mails, „Übernehmen“ = wie Datei importieren + KI, „Löschen“, Anleitung automatische Weiterleitung Gmail/Outlook/IONOS/web.de/iPhone), Hinweis auf der Startseite, ?go=postfach. Tests: tests/postfach.js, Server-Selbsttest (Adresse, falsches Kennwort, Mail kommt an, Brevo-Webhook).
- DNS 02.12.: MX belege.eoffis.de → inbound1.sendinblue.com (10) / inbound2.sendinblue.com (20) bei IONOS eingetragen. Einschalten für Kunden: config.js `inbox: true` nach erfolgreichem Echttest.
