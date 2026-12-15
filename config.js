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
  inviteOnly: true,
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
    // 15.12.2026: ein Absatz, ein Häkchen für alle Vereinbarungen aus require ({test} {avv} {agb} = Links). Leer = je Vereinbarung ein Häkchen.
    consentText: 'Ich handle als Unternehmer und nicht als Verbraucher. Ich habe die für mich geltenden Unterlagen gelesen ({agb}, {avv} sowie bei Testzugang die {test}) und stimme ihnen zu. Falls ich Gesundheitsdaten oder andere besondere Daten (Art. 9 DSGVO) speichere, habe ich dafür eine Rechtsgrundlage.',
    require: [
      { kind: 'test', page: 'test', version: 'ENTWURF-2026-12-15', label: 'Ich habe die Testvereinbarung gelesen und stimme ihr zu.' },
      { kind: 'avv', page: 'avv', version: 'ENTWURF-2026-12-13', label: 'Ich schließe den Vertrag zur Auftragsverarbeitung (AVV) ab.' },
      { kind: 'b2b', page: 'agb', version: 'ENTWURF-2026-12-14', label: 'Ich handle als Unternehmer und bin kein Verbraucher. Ich habe die AGB gelesen.' },
      { kind: 'art9', page: 'avv', version: 'ENTWURF-2026-12-15', label: 'Falls ich Gesundheitsdaten oder andere besondere Daten (Art. 9 DSGVO) speichere, habe ich dafür eine Rechtsgrundlage.' },
    ],
  },
};
