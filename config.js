// Verbindung zum Supabase-Projekt „AppBüro“ (öffentliche Angaben – die Daten schützt die Zeilensicherheit in der Datenbank)
window.APPBUERO_CONFIG = {
  supabaseUrl: 'https://lqohxlxemawzrtdqjnci.supabase.co',
  supabaseAnonKey: 'sb_publishable_h6XL-yl-SfsYSRztC0Ekmg_pEwMRxWf',
  aiFunction: 'smooth-processor', // Name der KI-Funktion in Supabase
  vapidPublicKey: 'BLQVsRwnkF8YI1p7mbX8IlbXFcCgqeTEIEA-n-JAv_O67D7GAfUQ_H5heCciTmilSlJMiVm4Lhpaof0o_jyNPuc', // öffentlicher Schlüssel für die Morgen-Erinnerung (Web Push); leer = noch nicht eingerichtet
  shares: true, // Freigabe-Links für den Steuerberater (true, sobald Bucket/Tabelle „shares“ angelegt sind)
  inbox: true, // Beleg-Postfach (F1): Adressen <kennung>@belege.appbuero.de, MX + Brevo-Weiterleitung
  turnstileSiteKey: '0x4AAAAAAGV8f45y0AS5zOJs', // Roboter-Prüfung (Cloudflare Turnstile, „Site Key“); leer = aus. Gleichzeitig in Supabase → Authentication → Bot Protection einschalten
  oauth: ['google'], // Anmeldung per Fingertipp, z. B. ['apple', 'google'] – erst eintragen, wenn der Anbieter in Supabase eingerichtet ist
  // Pflichtpunkt 10 (Dogan 11.12.2026): Google-Knopf ausgeblendet, solange Google die Anmeldung nicht freigegeben hat (Status „Test“).
  // PFLICHT vor dem Online-Gang: nach Startseite + Datenschutzerklärung + Google-Freigabe hier auf true stellen (siehe STAND.md).
  showGoogle: false,
  // P3 (11.12.2026): Hinweis auf der Startseite „nur mit Einladung“. Die Sperre selbst sitzt im Server (appbuero_invite_only() in schema.sql) –
  // zum öffentlichen Start beide umstellen.
  inviteOnly: false, // 19.12.2026 (Dogans Ja): Einladungspflicht aus – kein Hinweis, kein Code-Feld; Server-Schalter ebenfalls aus
  // P2 Rechtliches (11.12.2026): Betreiber und Rechtstexte ZENTRAL. Bei Betreiberwechsel (z. B. neue GmbH) nur hier ändern.
  // Die Texte selbst stehen in rechtliches/*.html (Platzhalter, bis die geprüften Texte eingefügt sind).
  // require: welche Vereinbarungen jedes Konto vor der Nutzung bestätigen muss. Neue Fassung → version erhöhen →
  // alle bestätigen beim nächsten Öffnen neu; gespeichert mit Datum/Uhrzeit des Servers in der Tabelle public.consents.
  legal: {
    operator: {
      name: '{{BETREIBER}}', address: '{{BETREIBER_ANSCHRIFT}}', manager: '{{BETREIBER_VERTRETEN_DURCH}}', register: '{{BETREIBER_REGISTER}}',
      vatId: '{{BETREIBER_UST_ID}}', email: '{{BETREIBER_EMAIL}}', phone: '{{BETREIBER_TELEFON}}',
    },
    pages: {
      impressum: 'rechtliches/impressum.html', datenschutz: 'rechtliches/datenschutz.html', agb: 'rechtliches/agb.html',
      avv: 'rechtliches/avv.html', test: 'rechtliches/testvereinbarung.html',
    },
    // 19.12.2026 (Dogan, Wortlaut Rechts-Chat, noch ohne Anwaltsprüfung): ein Häkchen Unternehmer + AGB + Datenschutz + AVV (alle drei verlinkt, Fassung 19B),
    // dazu das eigene Häkchen Art. 9. Neue Fassung ENTWURF-2026-12-19 → alle Konten bestätigen einmal neu. Einträge ohne box: true bestätigt der Satz consentNote (Knopf „Zustimmen und weiter“). {agb} {datenschutz} {avv} {test} = Links.
    // 20.12.2026 (Rechts-Chat Punkt 1, ENTWURF, nicht live): Testvereinbarung = ein Satz mit Verweis auf AGB und AVV, gilt nur für Testkunden.
    // Fristen für zahlende Kunden (90 Tage Lesemodus, 5 Hinweise) stehen NICHT hier, sondern in AGB und AVV [Platzhalter: §-Nummern AGB § 11 / AVV § 9 bestätigen].
    consentNote: 'Mit „Zustimmen und weiter“ stimme ich der {test} zu: Mit dem Testzugang erhalte ich 35 Tage vollen Zugang zu AppBüro. Danach stehen mir 30 Tage Lesezugriff zum Herunterladen meiner Daten zur Verfügung. Danach werden die Daten gelöscht. Es gelten die {agb} und der {avv:Auftragsverarbeitungsvertrag}.',
    require: [
      { kind: 'agb', page: 'agb', version: 'ENTWURF-2026-12-19B', box: true, label: 'Ich handle als Unternehmer und habe die {agb}, die {datenschutz} und den {avv:Auftragsverarbeitungsvertrag} gelesen. Ich akzeptiere sie.' },
      { kind: 'b2b', page: 'agb', version: 'ENTWURF-2026-12-19B', read: false, label: 'Ich handle als Unternehmer (bestätigt mit dem Häkchen AGB/Datenschutz/AVV).' },
      { kind: 'art9', page: 'avv', version: 'ENTWURF-2026-12-19B', box: true, label: 'Ich gebe in AppBüro möglicherweise Gesundheitsdaten (Art. 9 DSGVO) ein, zum Beispiel durch Scannen oder Hochladen. Für deren Verarbeitung gilt der {avv:Auftragsverarbeitungsvertrag}. Ich bin als Verantwortlicher für die Rechtmäßigkeit dieser Daten verantwortlich.' },
      { kind: 'avv', page: 'avv', version: 'ENTWURF-2026-12-19B', label: 'Ich habe den Auftragsverarbeitungsvertrag gelesen und akzeptiere ihn (bestätigt mit dem Häkchen AGB/Datenschutz/AVV).' },
      { kind: 'test', page: 'test', version: 'ENTWURF-2026-12-20', label: 'Ich habe die Testvereinbarung gelesen und stimme ihr zu.' },
    ],
  },
};
