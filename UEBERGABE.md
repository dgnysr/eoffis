# Übergabe – hier weitermachen (Stand: Dienstag, 08.12.2026)

Dieses Dokument ist der Einstieg für jede neue Sitzung, egal ob vom Smartphone oder PC.
**So geht es weiter:** Im Claude-Projekt „Betriebsakte mit AppBüro“ schreiben: *„Weitermachen laut UEBERGABE.md und STAND.md im Repo dgnysr/eoffis.“*
Alle Einzelheiten jeder Änderung stehen in `STAND.md` (Änderungsverlauf, neueste oben).

> **10.12.2026 – Umbenennung:** Die App heißt jetzt **AppBüro** (vorher „eOffis“, Markenkonflikt OFFIS). Umsetzung auf Branch `rename-appbuero` (Code fertig, noch nicht live); Ablauf, Übergangscode und offene Schritte: STAND.md, Eintrag 10.12.2026. Betreiber künftig nur als Platzhalter `{{BETREIBER}}` (UG noch nicht übernommen).

> **08.12.2026 – neuester Stand:** Herz-und-Nieren-Test (frischer Claude Code am PC, 31 Funde EO-CL-01 … 31) ausgewertet, alle Funde + gleiche Muster behoben und live (Details STAND.md, Soll Teil K, Tests `tests/herztest_fix.js`). Server: Freigabe-Link sperrt nach 5 falschen Codes (`share_attempt`, Dogans Ja 08.12.). Nächster Schritt laut Test-Reihenfolge (OFFENE_ARBEITEN): fremder Software-Test (Explorbot/QA.tech) – Roboter-Prüfung dafür nur während des Laufs ausschalten.

> **PAUSE 05.12.2026:** Vertriebsentscheidungen live (Commit 881dece): Startbildschirm „35 Tage kostenlos testen“; Regel für alle 35 Tage Test (Hinweis ab Tag 28) + 30 Tage nur lesen + Löschung außer Anfrage; Seite „AppBüro weiter nutzen“ (Start 14,90 / Komplett 29,90 € netto, Einführungsangebot bis 31.03.2027 = Konstante EO_PRICES in src/weiter.js, danach 19,90/39,90 €; kein Bezahlen, „Unverbindlich anfragen“); ein Knopf „An Steuerbüro übergeben“; geführte Einrichtung in 3 Schritten. Nie „Abo“ schreiben. Aufgabenliste: Projektdatei `uebergabe/OFFENE_ARBEITEN_2026-11-27.md`, Abschnitt „AKTUELLE AUFGABENLISTE (Stand 05.12.2026)“.

> **PAUSE 04.12.2026, ca. 13:05 Uhr – neuester Stand:** Heute erledigt und live: G4 (Einrichtungsfrage „Rechnungen aus Online-Konten“ ohne Passwort), Beleg-Postfach für Kunden an, E4 (AV-Verträge gelten bei allen Diensten automatisch), KI nur noch in der EU (kein USA-Ausweichweg), Testzugang ohne E-Mail nach 35 Tagen gelöscht (Hinweis 7 Tage + 1 Tag vorher, „Konto sichern“), nächtliche verschlüsselte Sicherung zu bunny.net Frankfurt (Workflow „Nächtliche Sicherung“, erste Sicherung geprüft; BACKUP_KEY nur bei Dogan). Entschieden: App zieht mit der Startseite (E7) zu bunny.net; Support-Mails 3 Jahre; neue Dienstleister 30 Tage vorher per Mail + App ankündigen; Supabase Pro erst vor zahlenden Kunden. Entwurf Verarbeitungsverzeichnis + Löschkonzept + Notfallplan: https://claude.ai/artifact/UuaD8U1obo97yxfPcJQUs5 (offen: Vertretung, wenn Dogan nicht erreichbar; bunny in Dienstleister-Tabelle). **Wartet auf Dogan:** Karte Rechtstexte-Anbieter (Empfehlung IT-Recht Kanzlei SaaS B2B 19,90 € netto/Monat, monatlich kündbar; Alternative eRecht24 Business 40 €/Monat); AWS-Ausgabelimit auf 50 $ erhöhen (noch nicht bestätigt); Anthropic-Schlüssel läuft 05.12. aus (wird nicht mehr gebraucht, außer Notbetrieb). Danach: E1/E6 Rechtstexte, E7 Startseite + Umzug zu bunny, E8 Google-Anmeldung veröffentlichen, L4 am Handy. Arbeitsliste: Projektdatei `uebergabe/OFFENE_ARBEITEN_2026-11-27.md`.

> **Stand 30.11.2026 (abends):** Extremtest der ganzen App (`tests/extrem_app.js`) und Workflow „KI-Test live“ (`ki_e2e.yml`, nur von Hand) eingeführt, Gesamtlauf 496/0. Einzeltests der neuen Funktionen mit Dogan laufen: bestanden L6, L1, L7 Teil 1+2, L3, L8, QR-Inhalt, tolerante Suche. **Am PC als Nächstes:** L7 Teil 3 (Mail über Thunderbird), L2 mit Banking-App, L5 Notfall-Mappe, L4 Teilen (Android). Genaue Schritte: Projektdatei `uebergabe/OFFENE_ARBEITEN_2026-11-27.md`, Abschnitt „Neue Funktionen aus dem Brainstorming“ → „MORGEN AM PC“. Vor jeder Veröffentlichung: `bash tests/run_all.sh`; bei neuen KI-Funktionen zusätzlich „KI-Test live“ starten.

## VOR DEM ONLINE-GANG – bevor fremde Betriebe echte Daten eingeben (Dogan 04.12.2026, dauerhaft pflegen)
Jeder Thread prüft diese Liste bei jedem Stand. Erledigtes mit Datum abhaken. Auslöser: Praxistest mit fremden Betrieben (E10), Veröffentlichung Google-Anmeldung (E8) oder appbuero.de öffentlich – was zuerst kommt. Dann Karte an Dogan.
1. [ ] Rechtstexte: IT-Recht Kanzlei „SaaS B2B“ buchen (19,90 € netto/Monat, Dogan, geführt Schritt für Schritt); Impressum, Datenschutzerklärung, AGB und AVV in App und Startseite einbauen; Telefonnummer und USt-IdNr. klären (E1, E5, E6, E19).
2. [ ] appbuero.de: Startseite fertig (Entwurf https://claude.ai/artifact/VdHqXdMryRQzaHWQ1TbHWA, Datei /mnt/project-files/startseite/), App zu bunny.net umziehen und testen, dann DNS bei IONOS auf bunny umschalten (E7). Dabei mitziehen: Supabase-Anmelde-Adressen, Google-OAuth-Ursprünge, Turnstile-Domain, live_check-Adresse, Push. Nutzer melden sich einmal neu an.
3. [ ] Google-Anmeldung veröffentlichen (E8), erst nach 1 und 2.
4. [ ] Pflichtenlisten fachlich prüfen lassen (E9: IHK, Kammer oder Steuerberater).
5. [ ] Notfallplan: Vertretung festlegen, wenn Dogan länger nicht erreichbar ist (Abschnitt 7 im Verarbeitungsverzeichnis https://claude.ai/artifact/UuaD8U1obo97yxfPcJQUs5); bunny.net in die Dienstleister-Tabelle aufnehmen.
6. [ ] IONOS-Zwei-Faktor-Anmeldung einschalten.
Vor dem Härtetest (wenn alle Funktionen fertig sind): E22 Beleg-Postfach behalten? mit Dogan besprechen.
Zusätzlich VOR ZAHLENDEN KUNDEN: (a) Supabase Pro (25 $/Monat, tägliche Sicherung des Anbieters); (b) AWS-Ausgabenlimit erhöhen (Empfehlung 20 → 50 $, sonst stoppt die KI-Auswertung); (c) Bezahlsystem (ganz am Ende).

## Wo was liegt
| Was | Wo |
|---|---|
| App (live, Handy + PC) | https://dgnysr.github.io/eoffis/ – Ihr Betreiber-Konto ist dauerhaft freigeschaltet |
| Quellcode, alle Änderungen | GitHub `dgnysr/eoffis`, Branch `main` (jede Änderung ist dort gespeichert und veröffentlicht) |
| Entwicklungsstand | `STAND.md` (Änderungsverlauf), `README.md` (Aufbau) |
| Server | Supabase-Projekt `lqohxlxemawzrtdqjnci` (Region EU). Einrichtung/Aktualisierung: GitHub → Actions → „Server einrichten“ → *Run workflow* |
| Geheimschlüssel | nur als GitHub-Secrets: `SUPABASE_ACCESS_TOKEN` (läuft nie ab, nur Projekt AppBüro), `OPERATOR_EMAIL`; in Supabase: KI-Schlüssel, Verschlüsselung, Push, täglicher Lauf |
| Konzept | https://claude.ai/code/artifact/a0a522ed-d18f-4250-aea2-1de5b8296dad (Stand 15.11.2026) |
| Auswertung 08.11. | `material/Auswertung_2026-11-08.md` |

## Arbeitskriterien (Dogan, gelten für jeden Schritt)
1. Am Ende reibungslos und wasserdicht funktionieren (Vorrang, mit Tests).
2. Unter Einhaltung von 1: möglichst wenig Token verbrauchen.
3. So bauen, dass die Anwendung auch bei der schrillsten Idee/Anwendungsart funktioniert (branchenoffen, robust).
Jedes Paket: Tests grün (`bash tests/run_all.sh`), Eintrag in `STAND.md`, Veröffentlichung auf `main`. Deutsch, Kunden werden mit „Sie“ angesprochen.

## Was fertig ist (bis 27.11.2026)
- **Grundfunktionen (bis 08.11.):** Scannen + KI-Auswertung, 10 Ordner, Fristen mit Morgen-Erinnerung, Termine per Sprache (6 Sprachen), Antwortschreiben, Firmen-Checkliste, GoBD-Verfahrensdokumentation, Verträge + Kündigung, Belege an Lexware/DATEV/sevDesk, Steuerberater-ZIP und Freigabe-Link, Probezeit 35 Tage, Speicher-/KI-Limits, Sicherheit (verschlüsselte Schlüssel, CSP, Prüfsummen).
- **Server (18.–20.11.):** vollständig eingerichtet und live geprüft (9/9), Einrichtung per Knopfdruck, täglicher Lauf 7 Uhr, Push und Freigabe-Links aktiv. Fehler „Konten mit Unterlagen nicht löschbar“ behoben.
- **Kontoanzeige (20.11.):** oben rechts orange „Testzugang“ bzw. grün „✓ Konto gesichert“; Konto sichern, Anmelden, Abmelden mit Schutz vor Datenverlust.
- **Betriebs-Akte A – Inventar (21.11.):** direkt aus Rechnungen, frühere Belege nachladen, keine Doppelten, CSV.
- **Betriebs-Akte B – Pflichten-Kalender (21.11.):** Pflichtenlisten je Branche in der Datenbank (61 Vorlagen, u. a. Juwelier, Makler, Friseur, Gastro), Branche ankreuzen, eigene Punkte, Nachweis scannen, Haftungshinweis.
- **Anrede „Sie“** in allen deutschen Texten; **Extremfall-Prüfung** (Beträge, Währungen, Daten, Doppelbelege, große Scans, offline, sichere Löschung).
- **Entscheidungen 27.11.:** nach der Probezeit 12 Monate Archiv (nur lesen), Erinnerungen alle 90 Tage, letzte Warnung 30 Tage vorher, dann Löschung; „Alles herunterladen“ (ZIP) und Löschen auf ausdrücklichen Wunsch mit Hinweis auf die Aufbewahrungspflicht 8/10 Jahre; Geldwäsche-Verordnung ab 10.07.2027 und MaBV (Prüfbericht oder Negativerklärung, IHK bestätigt Form) in den Listen; gesetzliche Hinweise beim Scannen; verpasste Kündigungsfrist → nächster Termin automatisch.
- **Konzept-Lücken (27.11.):** Garantie-Ende als Frist, Inventarliste im Steuerberater-ZIP. Liste aller offenen Arbeiten: Projektdatei `uebergabe/OFFENE_ARBEITEN_2026-11-27.md`.
- **Wert-Analyse (27.11.):** https://claude.ai/artifact/1wWiJPbpQwCmgYsX3fhyoJ (Nutzen 160–400 €/Monat je Betrieb, Kosten 2,50–3,50 €/Kunde, Gewinnschwelle 3 Kunden, Empfehlung 29/49 €).
- Tests: siehe letzter Eintrag in `STAND.md`.

## Offen – nächste Schritte (Reihenfolge laut Fahrplan)
1. **ERLEDIGT 27.11.:** E-Mail über Brevo live (Domain appbuero.de authentifiziert, Absender info@appbuero.de) und Anmeldung mit Google eingeschaltet (Status „Test“, Secrets gesetzt, „Server einrichten“ 11/11). Feiertage je Bundesland erledigt. Google-Anmeldung live getestet. info@appbuero.de leitet an das Betreiber-Postfach weiter (IONOS). Anmelde-Mails auf Deutsch. IONOS-Kontakt- und Domain-Inhaber-Adresse aktualisiert (ICANN-Bestätigungsmails beachten).
2. **Test mit echten Betrieben** (1–2 Juweliere, Makler oder Friseure) – wird von Dogan organisiert. Dabei fragen: Offline-Scannen gewünscht?
3. **Nach dem Praxistest von selbst ansprechen:** Modul C (Vertrags-Check/Angebotsvergleich, Sammlung `offers/` vorbereitet) – ob und wie; Modul D (Verwertung alter Geräte: eBay-API, Kleinanzeigen-Kopierpaket, Awin/AdCell, eBay Partner Network – oder nur ein Link) – ob und wie. eBay-Entwicklerkonto „emfid“ besteht, Schlüssel nur als GitHub-Secret.
4. **Vor echten Kunden:** Startseite und Datenschutzerklärung auf appbuero.de (IONOS; App dort erreichbar machen), dann Google-Anmeldung in der Google Cloud (Projekt „appbuero“, Google Auth Platform) von „Test“ auf „Veröffentlicht“ stellen – bis dahin nur eingetragene Testnutzer (max. 100) mit Google.
5. **IN ARBEIT (27.11.): Impressum + Datenschutzerklärung.** Entwurf: https://claude.ai/artifact/1sCuNAALNQUdAW31Fuxf6T (Vergleich 5 Anbieter, Impressum, DSE, kritische Punkte). Noch NICHT in der App. Wartet auf Dogans Entscheidungen: Impressum-Angaben (Name/Firma, Rechtsform, zustellfähige Adresse), KI über EU-Rechenzentrum (Bedrock/Vertex Frankfurt) statt Anthropic USA, IONOS-Postfach statt Gmail-Weiterleitung, Prüfung durch Fachperson. Danach: AV-Verträge mit Supabase/Brevo/Cloudflare/KI-Anbieter (Dogan klickt, Schritt für Schritt), dann AGB/AVV mit Archiv- und Löschregel (12 Monate, Warnungen, Löschen auf Wunsch).
6. Erledigt 27.11.: Zwei-Faktor-Anmeldung Supabase (Codes auf Dogans PC), Roboter-Prüfung Turnstile live (im Claude-Browser schlägt sie absichtlich fehl, im normalen Browser geht sie). Rest: Anmeldung mit Apple nur bei Nachfrage. Brevo-Schlüssel im Nov. 2027 vorsorglich erneuern.
7. Später: Leistungsnachweis vor Ort → Lexware. Bezahlsystem ganz am Ende (Abo 29/49 €/Monat).
