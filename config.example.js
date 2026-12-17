// Zugangsdaten des Supabase-Projekts (Project Settings → API). Der „anon public“-Schlüssel ist für Browser gedacht
// und darf öffentlich sein; die Daten schützt die Zeilensicherheit (RLS) in der Datenbank.
window.APPBUERO_CONFIG = {
  supabaseUrl: 'https://DEIN-PROJEKT.supabase.co',
  supabaseAnonKey: 'DEIN-ANON-KEY',
  aiFunction: 'ai',
  vapidPublicKey: '', // öffentlicher VAPID-Schlüssel für die Morgen-Erinnerung (siehe supabase/functions/appbuero-api)
  shares: false, // Freigabe-Links: true, sobald Bucket und Tabelle „shares“ angelegt sind (supabase/schema.sql)
  turnstileSiteKey: '', // Roboter-Prüfung (Cloudflare Turnstile, „Site Key“); leer = aus. Gleichzeitig in Supabase → Authentication → Bot Protection einschalten
  oauth: [], // Anmeldung per Fingertipp, z. B. ['apple', 'google'] – erst eintragen, wenn der Anbieter in Supabase eingerichtet ist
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
      { kind: 'test', page: 'test', version: 'ENTWURF-2026-12-17', label: 'Ich habe die Testvereinbarung gelesen und stimme ihr zu.' },
      { kind: 'avv', page: 'avv', version: 'ENTWURF-2026-12-13', label: 'Ich schließe den Vertrag zur Auftragsverarbeitung (AVV) ab.' },
      { kind: 'b2b', page: 'agb', version: 'ENTWURF-2026-12-14', label: 'Ich handle als Unternehmer und bin kein Verbraucher. Ich habe die AGB gelesen.' },
      { kind: 'art9', page: 'avv', version: 'ENTWURF-2026-12-15', label: 'Falls ich Gesundheitsdaten oder andere besondere Daten (Art. 9 DSGVO) speichere, habe ich dafür eine Rechtsgrundlage.' },
    ],
  },
};
