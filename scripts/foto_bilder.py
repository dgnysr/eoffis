# Foto-Härtetest (07.12.2026): erzeugt Muster-Schreiben mit bekannten richtigen Werten und daraus absichtlich
# schlechte Handyfotos (schief, dunkel, verwackelt, Knick, Schatten, abgeschnitten, winzig, Blitz, alles zusammen).
# Aufruf: python3 scripts/foto_bilder.py ZIELORDNER   → ZIELORDNER/*.jpg + ZIELORDNER/wahrheit.json
# Nur PIL + numpy, feste Zufallswerte (jeder Lauf erzeugt genau dieselben Bilder).
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageEnhance

OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/fotos'
os.makedirs(OUT, exist_ok=True)
FONTS = ['/usr/share/fonts/truetype/dejavu/', '/usr/share/fonts/truetype/liberation/']
def font(name, size):
    for d in FONTS:
        p = os.path.join(d, name)
        if os.path.exists(p): return ImageFont.truetype(p, size)
    return ImageFont.load_default()
SANS, BOLD = 'DejaVuSans.ttf', 'DejaVuSans-Bold.ttf'
SERIF, OBL = 'DejaVuSerif.ttf', 'DejaVuSans.ttf'
HAND = os.environ.get('HAND_FONT', '/tmp/hf/Caveat.ttf')  # Handschrift-Schrift (Caveat, OFL); fehlt sie: Druckschrift

W, H = 1654, 2339  # A4 bei 200 dpi

def page():
    im = Image.new('RGB', (W, H), (252, 252, 250)); return im, ImageDraw.Draw(im)

def lines(d, x, y, rows, size=30, f=SANS, gap=1.45, fill=(25, 25, 25)):
    ft = font(f, size)
    for r in rows:
        if r: d.text((x, y), r, font=ft, fill=fill)
        y += int(size * gap)
    return y

def letterhead(d, name, sub, color=(20, 60, 110)):
    d.rectangle((0, 0, W, 16), fill=color)
    d.text((120, 90), name, font=font(BOLD, 52), fill=color)
    d.text((120, 160), sub, font=font(SANS, 24), fill=(90, 90, 90))
    d.line((120, 205, W - 120, 205), fill=(160, 160, 160), width=2)

def footer(d, rows):
    d.line((120, H - 210, W - 120, H - 210), fill=(170, 170, 170), width=2)
    lines(d, 120, H - 190, rows, size=20, fill=(100, 100, 100))

def table(d, x, y, cols, rows, size=27):
    ft, fb = font(SANS, size), font(BOLD, size)
    for i, c in enumerate(cols): d.text((x + c[1], y), c[0], font=fb, fill=(20, 20, 20))
    y += int(size * 1.6); d.line((x, y - 8, W - 120, y - 8), fill=(60, 60, 60), width=2)
    for r in rows:
        for i, c in enumerate(cols):
            txt = r[i]; tx = x + c[1]
            if c[2] == 'r': tx = x + c[1] + c[3] - d.textlength(txt, font=ft)
            d.text((tx, y), txt, font=ft, fill=(25, 25, 25))
        y += int(size * 1.5)
    return y

ADDR = ['Friseursalon Aydın', 'Inh. Mehmet Aydın', 'Hauptstraße 12', '51373 Leverkusen']

def doc_rechnung():
    im, d = page()
    letterhead(d, 'Elektro Brandt GmbH', 'Elektroinstallation · Kundendienst · Hauptstr. 88 · 51379 Leverkusen')
    lines(d, 120, 280, ['Elektro Brandt GmbH · Hauptstr. 88 · 51379 Leverkusen'], size=18, fill=(110, 110, 110))
    lines(d, 120, 320, ADDR, size=30)
    lines(d, 1050, 320, ['Rechnungsnr.: RE-2026-1183', 'Datum: 01.12.2026', 'Kunden-Nr.: 40217', 'Leistungsdatum: 26.11.2026'], size=24)
    d.text((120, 600), 'Rechnung', font=font(BOLD, 44), fill=(20, 20, 20))
    y = lines(d, 120, 680, ['Sehr geehrter Herr Aydın,', 'für die ausgeführten Arbeiten erlauben wir uns zu berechnen:'], size=28)
    cols = [('Pos', 0, 'l', 0), ('Leistung', 90, 'l', 0), ('Menge', 820, 'r', 120), ('Einzelpreis', 980, 'r', 200), ('Gesamt', 1220, 'r', 190)]
    y = table(d, 120, y + 40, cols, [
        ['1', 'Austausch Unterverteilung inkl. FI', '1', '780,00 €', '780,00 €'],
        ['2', 'Steckdosen Aufputz, Material', '6', '35,00 €', '210,00 €'],
        ['3', 'Arbeitszeit Elektriker (Std.)', '3,5', '60,00 €', '210,00 €'],
    ])
    d.line((900, y + 10, W - 120, y + 10), fill=(60, 60, 60), width=2)
    y = lines(d, 950, y + 30, ['Nettobetrag          1.200,00 €', 'zzgl. 19 % USt.         228,00 €'], size=28)
    d.text((950, y + 10), 'Rechnungsbetrag   1.428,00 €', font=font(BOLD, 30), fill=(10, 10, 10))
    lines(d, 120, y + 120, ['Bitte überweisen Sie den Rechnungsbetrag bis zum 15.12.2026 ohne Abzug', 'auf das unten genannte Konto. Verwendungszweck: RE-2026-1183.', '', 'Mit freundlichen Grüßen', 'Elektro Brandt GmbH'], size=28)
    footer(d, ['Sparkasse Leverkusen · IBAN DE12 3755 1440 0123 4567 89 · BIC WELADEDLLEV', 'USt-IdNr. DE298765431 · Amtsgericht Köln HRB 99812 · Geschäftsführer: Jörg Brandt'])
    return im, {'id': 'rechnung', 'art': 'Rechnung', 'sender': ['Brandt'], 'amount': 1428.00, 'date': '2026-12-15', 'nr': 'RE-2026-1183'}

def doc_mahnung():
    im, d = page()
    letterhead(d, 'energieversorgung leverkusen', 'EVL · Overfeldweg 23 · 51371 Leverkusen · Kundenservice 0214 8661-0', color=(0, 110, 70))
    lines(d, 120, 320, ADDR, size=30)
    lines(d, 1050, 320, ['Vertragskonto: 2004 5512 88', 'Datum: 03.12.2026', 'Ihr Zeichen: –'], size=24)
    d.text((120, 600), '2. Mahnung', font=font(BOLD, 44), fill=(160, 20, 20))
    y = lines(d, 120, 690, [
        'Sehr geehrte Damen und Herren,',
        'leider konnten wir trotz unserer Zahlungserinnerung vom 12.11.2026 keinen',
        'Zahlungseingang für die folgenden Beträge feststellen:'], size=28)
    cols = [('Fällig am', 0, 'l', 0), ('Bezeichnung', 260, 'l', 0), ('Betrag', 1170, 'r', 240)]
    y = table(d, 120, y + 30, cols, [
        ['15.10.2026', 'Abschlag Strom Oktober', '193,20 €'],
        ['15.11.2026', 'Abschlag Strom November', '193,25 €'],
        ['', 'Mahngebühr', '5,00 €'],
    ])
    d.text((120, y + 20), 'Offener Gesamtbetrag: 391,45 €', font=font(BOLD, 32), fill=(10, 10, 10))
    lines(d, 120, y + 110, [
        'Bitte zahlen Sie den offenen Gesamtbetrag bis spätestens 18.12.2026.',
        'Geht bis dahin keine Zahlung ein, müssen wir die Versorgung gemäß § 19 StromGVV',
        'unterbrechen. Die Kosten der Unterbrechung und Wiederherstellung trägt der Kunde.', '',
        'Mit freundlichen Grüßen', 'Ihre energieversorgung leverkusen'], size=27)
    footer(d, ['EVL GmbH & Co. KG · IBAN DE55 3705 0198 0001 2345 67 · Verwendungszweck: 2004551288'])
    return im, {'id': 'mahnung', 'art': 'Mahnung', 'sender': ['energieversorgung', 'EVL'], 'amount': 391.45, 'date': '2026-12-18', 'nr': None}

def doc_finanzamt():
    im, d = page()
    d.text((120, 90), 'Finanzamt Leverkusen', font=font(SERIF, 44), fill=(20, 20, 20))
    lines(d, 120, 150, ['Haus-Vorster-Straße 12 · 51379 Leverkusen'], size=22, fill=(80, 80, 80))
    lines(d, 120, 300, ADDR, size=30)
    lines(d, 1000, 300, ['Steuernummer: 230/5071/1847', 'Datum: 04.12.2026', 'Bearbeiter: Frau Kremer', 'Zimmer: 214'], size=24)
    d.text((120, 560), 'Bescheid für 2025 über Einkommensteuer', font=font(BOLD, 34), fill=(10, 10, 10))
    y = lines(d, 120, 640, [
        'Festsetzung', 'Einkommensteuer                                      6.912,00 €',
        'abzüglich geleistete Vorauszahlungen              4.495,00 €', ''], size=26, f=SERIF)
    d.text((120, y), 'Abrechnung: noch zu zahlen                         2.417,00 €', font=font('DejaVuSerif-Bold.ttf', 27), fill=(10, 10, 10))
    y = lines(d, 120, y + 70, [
        'Bitte zahlen Sie den Betrag von 2.417,00 € spätestens am 11.01.2027.',
        'Bei verspäteter Zahlung entstehen Säumniszuschläge (§ 240 AO).', '',
        'Rechtsbehelfsbelehrung',
        'Der Bescheid kann mit dem Einspruch angefochten werden. Der Einspruch ist',
        'beim Finanzamt Leverkusen schriftlich einzureichen. Die Frist für die Einlegung',
        'des Einspruchs beträgt einen Monat. Sie beginnt mit Ablauf des Tages, an dem',
        'Ihnen dieser Bescheid bekannt gegeben worden ist.'], size=24, f=SERIF)
    footer(d, ['Bankverbindung: Deutsche Bundesbank Filiale Köln · IBAN DE11 3700 0000 0037 0015 07'])
    return im, {'id': 'finanzamt', 'art': 'Steuerbescheid', 'sender': ['Finanzamt'], 'amount': 2417.00, 'date': '2027-01-11', 'nr': None}

def doc_vertrag():
    im, d = page()
    letterhead(d, 'Bürotechnik Rhein GmbH', 'Kopierer · Drucker · Service · Rheinallee 5 · 50668 Köln', color=(90, 30, 110))
    d.text((120, 260), 'Servicevertrag Nr. WV-55102', font=font(BOLD, 40), fill=(10, 10, 10))
    y = lines(d, 120, 340, ['zwischen Bürotechnik Rhein GmbH (Auftragnehmer)', 'und Friseursalon Aydın, Hauptstraße 12, 51373 Leverkusen (Kunde)'], size=26)
    paras = [
        '§ 1 Gegenstand: Wartung und Verbrauchsmaterial für das Multifunktionsgerät',
        '     Kyocera TASKalfa 2554ci, Seriennummer RKX4412093.',
        '§ 2 Vergütung: Der Kunde zahlt monatlich 89,90 € zzgl. USt., fällig jeweils',
        '     zum 1. eines Monats per Lastschrift.',
        '§ 3 Laufzeit: Der Vertrag beginnt am 01.04.2024 und läuft bis zum 31.03.2027.',
        '     Er verlängert sich jeweils um 12 Monate, wenn er nicht mit einer Frist',
        '     von 3 Monaten zum Ende der Laufzeit gekündigt wird.',
        '§ 4 Kündigung: Die Kündigung bedarf der Textform.',
        '§ 5 Haftung: Es gelten die Allgemeinen Geschäftsbedingungen des Auftragnehmers.',
    ]
    y = lines(d, 120, y + 40, paras, size=26, gap=1.6)
    lines(d, 120, y + 80, ['Köln, den 14.03.2024', '', '', '______________________          ______________________', 'Bürotechnik Rhein GmbH                    Kunde'], size=26)
    footer(d, ['Bürotechnik Rhein GmbH · Amtsgericht Köln HRB 70112 · Seite 1 von 1'])
    return im, {'id': 'vertrag', 'art': 'Vertrag', 'sender': ['Bürotechnik', 'Rhein'], 'amount': 89.90, 'date': '2026-12-31', 'nr': 'WV-55102'}

def hand_text(im, d, x, y, text, size=58, seed=0):
    """Handschrift: echte Handschrift-Schrift (Caveat, HAND_FONT) mit zittriger Grundlinie und leicht wechselnder Neigung"""
    rng = np.random.default_rng(seed)
    ft = ImageFont.truetype(HAND, size) if HAND and os.path.exists(HAND) else font(SANS, int(size * 0.7))
    ink = (25, 35, 120)
    for ch in text:
        if ch == ' ': x += size * 0.28; continue
        dy = rng.normal(0, 2.5); ang = rng.normal(0, 5)
        g = Image.new('L', (size * 2, size * 2), 0); gd = ImageDraw.Draw(g)
        gd.text((size // 2, size // 3), ch, font=ft, fill=255)
        g = g.rotate(ang, resample=Image.BICUBIC, center=(size // 2, size))
        im.paste(Image.new('RGB', g.size, ink), (int(x - size // 2), int(y - size // 3 + dy)), g)
        x += gd.textlength(ch, font=ft) * rng.uniform(0.95, 1.1)

def doc_quittung():
    im, d = page()
    # Quittungsblock (Vordruck) mit handschriftlichen Einträgen, nur obere Hälfte bedruckt
    d.rectangle((140, 160, W - 140, 1180), outline=(0, 90, 60), width=4)
    d.text((180, 200), 'QUITTUNG', font=font(BOLD, 56), fill=(0, 90, 60))
    d.text((1100, 215), 'Nr.', font=font(SANS, 34), fill=(0, 90, 60))
    for i, lab in enumerate(['EUR', 'in Worten', 'von', 'für', 'erhalten', 'Ort / Datum', 'Unterschrift']):
        yy = 340 + i * 115
        d.text((180, yy), lab, font=font(SANS, 30), fill=(0, 90, 60))
        d.line((420, yy + 44, W - 180, yy + 44), fill=(0, 90, 60), width=2)
    hand_text(im, d, 1180, 205, '47', seed=1)
    hand_text(im, d, 440, 325, '260,–', seed=2)
    hand_text(im, d, 440, 440, 'zweihundertsechzig', seed=3)
    hand_text(im, d, 440, 555, 'Friseursalon Aydın', seed=4)
    hand_text(im, d, 440, 670, 'Malerarbeiten Laden, Wand + Decke', seed=5)
    hand_text(im, d, 440, 785, 'bar', seed=6)
    hand_text(im, d, 440, 900, 'Leverkusen, 03.12.26', seed=7)
    hand_text(im, d, 440, 1015, 'H. Yılmaz – Malerbetrieb Yılmaz', seed=8)
    return im, {'id': 'quittung', 'art': 'Quittung', 'sender': ['Yılmaz', 'Yilmaz'], 'amount': 260.00, 'date': None, 'docdate': '2026-12-03', 'nr': None}

def doc_tuerkisch():
    im, d = page()
    letterhead(d, 'Anadolu Gıda Toptan Ltd.', 'Toptan gıda · Venloer Str. 310 · 50823 Köln · Tel. 0221 5550 7781', color=(170, 30, 30))
    lines(d, 120, 320, ADDR, size=30)
    lines(d, 1050, 320, ['Fatura No: AG-7781', 'Tarih: 02.12.2026', 'Müşteri No: 1093'], size=24)
    d.text((120, 600), 'FATURA', font=font(BOLD, 44), fill=(20, 20, 20))
    y = lines(d, 120, 680, ['Sayın Mehmet Aydın,', 'teslim edilen ürünler için aşağıdaki tutarı fatura ediyoruz:'], size=28)
    cols = [('Ürün', 0, 'l', 0), ('Adet', 820, 'r', 120), ('Birim fiyat', 980, 'r', 200), ('Tutar', 1220, 'r', 190)]
    y = table(d, 120, y + 40, cols, [
        ['Çay (Rize, 5 kg)', '12', '38,50 €', '462,00 €'],
        ['Şeker küp (10 kg)', '8', '21,20 €', '169,60 €'],
        ['Kolonya 1 L', '20', '10,70 €', '214,00 €'],
    ])
    y = lines(d, 950, y + 30, ['Ara toplam            845,60 €', 'KDV (MwSt.) dahil'], size=28)
    d.text((950, y + 10), 'Toplam   845,60 EUR', font=font(BOLD, 30), fill=(10, 10, 10))
    lines(d, 120, y + 120, ['Son ödeme tarihi: 20.12.2026', 'Lütfen fatura numarasını açıklama olarak belirtiniz.', '', 'Saygılarımızla', 'Anadolu Gıda Toptan Ltd.'], size=28)
    footer(d, ['IBAN DE70 3705 0198 1932 0047 11 · Vergi No (USt-IdNr.): DE315550778'])
    return im, {'id': 'tuerkisch', 'art': 'Rechnung (Türkisch)', 'sender': ['Anadolu'], 'amount': 845.60, 'date': '2026-12-20', 'nr': 'AG-7781'}

# ---------- Fehlerarten ----------
def to_np(im): return np.asarray(im).astype(np.float32)
def to_im(a): return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))

def find_coeffs(dst, src):
    m = []
    for (x, y), (X, Y) in zip(dst, src):
        m.append([x, y, 1, 0, 0, 0, -X * x, -X * y]); m.append([0, 0, 0, x, y, 1, -Y * x, -Y * y])
    A = np.array(m, dtype=np.float64); B = np.array(src, dtype=np.float64).reshape(8)
    return np.linalg.solve(A, B).tolist()

def table_bg(w, h, seed):
    rng = np.random.default_rng(seed)
    base = np.array([130, 100, 70], np.float32)
    yy = np.arange(h)[:, None]; grain = 18 * np.sin(yy / 7.0 + rng.uniform(0, 6)) + rng.normal(0, 6, (h, w))
    a = base[None, None, :] + grain[..., None]
    return a

def on_table(im, corners, out=(3024, 4032), seed=0, bg=None):
    """Dokument perspektivisch auf eine Tischfläche legen (wie ein Handyfoto von oben, nicht ganz gerade)"""
    ow, oh = out
    bgarr = table_bg(ow, oh, seed) if bg is None else bg
    c = find_coeffs([(0, 0), (W, 0), (W, H), (0, H)], corners)
    # inverse: Ziel→Quelle
    inv = find_coeffs(corners, [(0, 0), (W, 0), (W, H), (0, H)])
    warped = im.transform((ow, oh), Image.PERSPECTIVE, inv, Image.BICUBIC, fillcolor=(0, 0, 0))
    mask = Image.new('L', im.size, 255).transform((ow, oh), Image.PERSPECTIVE, inv, Image.BICUBIC, fillcolor=0)
    m = to_np(mask)[..., None] / 255.0
    # Zimmerlicht: Papier im Foto nie ganz weiß (ca. 200–225), zu den Rändern etwas dunkler
    return to_im(lighting(to_np(warped) * m + bgarr * (1 - m), 0.9))

def lighting(a, gain=1.0, grad=0.0, cast=(1, 1, 1)):
    h, w = a.shape[:2]
    xx = np.linspace(-1, 1, w)[None, :]; yy = np.linspace(-1, 1, h)[:, None]
    vign = 1 - 0.25 * (xx ** 2 + yy ** 2) - grad * (xx + yy) / 2
    return a * gain * vign[..., None] * np.array(cast, np.float32)[None, None, :]

def noise(a, s, seed):
    return a + np.random.default_rng(seed).normal(0, s, a.shape)

def motion_blur(im, length=21, angle=12):
    a = to_np(im); acc = np.zeros_like(a)
    dx, dy = math.cos(math.radians(angle)), math.sin(math.radians(angle))
    for i in range(length):
        t = i - length // 2
        acc += np.roll(np.roll(a, int(round(t * dy)), 0), int(round(t * dx)), 1)
    return to_im(acc / length)

def jpeg(im, q):
    import io
    b = io.BytesIO(); im.save(b, 'JPEG', quality=q); b.seek(0); return Image.open(b).convert('RGB')

def corners_straight(ow=3024, oh=4032, m=0.07):
    sx, sy = ow * m, oh * m * 0.8
    return [(sx, sy), (ow - sx, sy), (ow - sx, oh - sy), (sx, oh - sy)]

def f_sauber(im, s):  # flacher Scan (wie „Datei“ aus einer Scanner-App) – Vergleichswert
    return im
def f_schief(im, s):
    return jpeg(to_im(lighting(to_np(on_table(im, [(520, 420), (2700, 700), (2860, 3800), (180, 3560)], seed=s)), 1.0, 0.05)), 85)
def f_dunkel(im, s):
    a = to_np(on_table(im, corners_straight(), seed=s))
    a = lighting(a, 0.38, 0.15, (1.0, 0.92, 0.75)); a = a * 0.8 + 18
    return jpeg(to_im(noise(a, 9, s)), 70)
def f_verwackelt(im, s):
    return jpeg(motion_blur(on_table(im, corners_straight(), seed=s), 23, 14), 80)
def f_knick(im, s):
    a = to_np(im); h, w = a.shape[:2]
    for k, pos in enumerate([0.36, 0.69]):  # zweimal gefaltet (Brief aus dem Umschlag)
        yy = np.arange(h)[:, None] / h - pos
        shade = 1 - 0.28 * np.exp(-(yy / 0.018) ** 2) + 0.06 * np.tanh(yy / 0.03) * (1 if k else -1)
        a = a * shade[..., None]
    xx = np.arange(w)[None, :] / w - 0.5
    a = a * (1 - 0.22 * np.exp(-(xx / 0.012) ** 2))[..., None]
    rng = np.random.default_rng(s)  # Knitterflecken
    for _ in range(40):
        cx, cy, r = rng.uniform(0, w), rng.uniform(0, h), rng.uniform(20, 90)
        Y, X = np.ogrid[:h, :w]; a = a * (1 - 0.05 * np.exp(-(((X - cx) ** 2 + (Y - cy) ** 2) / (2 * r * r))))[..., None]
    folded = to_im(a)
    return jpeg(to_im(lighting(to_np(on_table(folded, [(300, 380), (2760, 330), (2800, 3700), (260, 3740)], seed=s)), 0.95, 0.1)), 82)
def f_schatten(im, s):
    a = to_np(on_table(im, corners_straight(), seed=s)); h, w = a.shape[:2]
    Y, X = np.ogrid[:h, :w]
    # Schatten von Hand/Handy: weiche Fläche über der unteren linken Hälfte, dazu Kante quer durch den Text
    edge = (X * 0.55 + Y) / (w * 0.55 + h)
    sh = 1 - 0.62 * (1 / (1 + np.exp(-(edge - 0.52) * 40)))
    blob = 1 - 0.35 * np.exp(-(((X - w * 0.15) ** 2) / (2 * (w * 0.2) ** 2) + ((Y - h * 0.45) ** 2) / (2 * (h * 0.12) ** 2)))
    a = a * (sh * blob)[..., None]
    return jpeg(to_im(noise(a, 4, s)), 82)
def f_abgeschnitten(im, s):
    # Dokument zu nah fotografiert: rechter Rand und Fuß fehlen (Beträge stehen teils im Bild, teils nicht)
    big = on_table(im, [(-150, 120), (3650, 160), (3600, 4900), (-120, 4850)], seed=s)
    return jpeg(big, 85)
def f_winzig(im, s):
    small = on_table(im, corners_straight(), seed=s).resize((480, 640), Image.BILINEAR)
    return jpeg(small, 30)
def f_blitz(im, s):
    a = to_np(on_table(im, corners_straight(), seed=s)); h, w = a.shape[:2]
    Y, X = np.ogrid[:h, :w]
    g = np.exp(-(((X - w * 0.66) ** 2 + (Y - h * 0.45) ** 2) / (2 * (w * 0.13) ** 2)))
    a = a + 255 * 2.2 * g[..., None]
    return jpeg(to_im(a), 85)
def f_alles(im, s):
    x = on_table(im, [(420, 520), (2650, 640), (2900, 3820), (220, 3600)], seed=s)
    x = motion_blur(x, 11, 30)
    a = lighting(to_np(x), 0.5, 0.25, (1.0, 0.93, 0.78))
    return jpeg(to_im(noise(a, 8, s)).resize((1512, 2016), Image.BILINEAR), 55)

FAULTS = [('sauber', f_sauber), ('schief', f_schief), ('dunkel', f_dunkel), ('verwackelt', f_verwackelt), ('knick', f_knick),
          ('schatten', f_schatten), ('abgeschnitten', f_abgeschnitten), ('winzig', f_winzig), ('blitz', f_blitz), ('alles', f_alles)]
DOCS = [doc_rechnung, doc_mahnung, doc_finanzamt, doc_vertrag, doc_quittung, doc_tuerkisch]

if __name__ == '__main__':
    only = set(filter(None, os.environ.get('NUR', '').split(',')))
    truth = []
    for di, mk in enumerate(DOCS):
        im, t = mk()
        for fi, (fname, fn) in enumerate(FAULTS):
            key = f"{t['id']}_{fname}"
            if only and t['id'] not in only and fname not in only and key not in only: continue
            out = fn(im, di * 100 + fi)
            path = os.path.join(OUT, key + '.jpg')
            out.convert('RGB').save(path, 'JPEG', quality=92)
            truth.append(dict(t, file=key + '.jpg', fault=fname))
            print(key, out.size, os.path.getsize(path) // 1024, 'KB')
    json.dump(truth, open(os.path.join(OUT, 'wahrheit.json'), 'w'), ensure_ascii=False, indent=1)
