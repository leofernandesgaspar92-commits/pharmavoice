# PharmaVoice Pro – Einrichtung (Stripe + Lizenz-Server)

Solange in `www/index.html` `PRO_API` leer ist, bleibt alles kostenlos und **kein Kauf ist sichtbar**.
Pro geht erst live, wenn alle Schritte unten erledigt sind. Immer zuerst im **Testmodus** von Stripe.

## Wie es funktioniert
1. Nutzer tippt in der **Web-Version** auf „Weiter zur Zahlung" → Server erstellt eine Stripe-Checkout-Sitzung.
2. Nach der Zahlung kehrt Stripe zur App zurück → Server prüft die Zahlung bei Stripe und gibt eine
   **signierte Lizenz** aus. Die App prüft die Signatur mit dem öffentlichen Schlüssel – auch offline.
3. Alle paar Tage fragt die App den Abo-Status ab (Verlängerung/Kündigung).
4. In der **Android-App** wird *kein* Stripe-Kauf angeboten (Google-Play-Regeln). Wer im Web gekauft hat,
   kann den Code dort unter „Pro → Code einlösen" eintragen. Google Play Billing folgt in einem späteren Schritt.

Der **geheime Stripe-Schlüssel** liegt nur auf dem Server – nie in der App, nie im Repo.

## Schritt 1 – Stripe (Testmodus)
1. dashboard.stripe.com → oben **Testmodus** einschalten.
2. **Produktkatalog → Produkt hinzufügen**: „PharmaVoice Pro"
   - Preis 1: 2,99 € · wiederkehrend · monatlich → Preis-ID `price_…` notieren
   - Preis 2: 19,99 € · wiederkehrend · jährlich → Preis-ID notieren
3. **Einstellungen → Billing → Kundenportal**: aktivieren (Kündigen erlauben).
4. **Einstellungen → Öffentliche Details**: AGB-URL eintragen
   `https://leofernandesgaspar92-commits.github.io/pharmavoice/agb.html`
5. **Entwickler → API-Schlüssel**: Geheimschlüssel `sk_test_…` – nur für Schritt 3, nirgends sonst speichern.

## Schritt 2 – Lizenz-Schlüssel erzeugen
Im Projektordner:
```
node server/keygen.js
```
- `LICENSE_PRIVATE_KEY` (ganzer Block inkl. BEGIN/END) → nur auf den Server (Schritt 3).
- `PRO_PUBLIC_KEY` (eine Zeile `{"kty":"EC",…}`) → in `www/index.html` bei `const PRO_PUBLIC_KEY =`.

## Schritt 3 – Server bei Render
1. render.com → **New → Web Service** → GitHub-Repo `pharmavoice` wählen.
2. **Root Directory**: `server` · **Build Command**: leer · **Start Command**: `node server.js` · Plan: Free.
3. **Environment Variables**:

| Name | Wert |
|---|---|
| `STRIPE_SECRET_KEY` | `sk_test_…` |
| `PRICE_MONTHLY` | `price_…` (monatlich) |
| `PRICE_YEARLY` | `price_…` (jährlich) |
| `LICENSE_PRIVATE_KEY` | Block aus Schritt 2 |
| `APP_URL` | `https://leofernandesgaspar92-commits.github.io/pharmavoice/` |
| `ALLOWED_ORIGINS` | `https://leofernandesgaspar92-commits.github.io` |
| `TERMS_REQUIRED` | `1` |
| `TERMS_URL` | `https://leofernandesgaspar92-commits.github.io/pharmavoice/agb.html` |

4. Nach dem Deploy: `https://<dein-dienst>.onrender.com/health` muss `{"ok":true}` zeigen.
   (Hinweis: Der Gratis-Plan schläft bei Inaktivität ein – die erste Anfrage dauert dann ~30 s.)

## Schritt 4 – App verbinden
In `www/index.html`:
```js
const PRO_API = 'https://<dein-dienst>.onrender.com';
const PRO_PUBLIC_KEY = {"kty":"EC","crv":"P-256","x":"…","y":"…"};
```
Testkauf mit Stripe-Testkarte `4242 4242 4242 4242`, beliebiges Datum in der Zukunft, beliebige CVC.

## Schritt 5 – Live schalten (erst nach den ⚖️-Punkten in FINANCE_AGENT.md)
- [ ] AGB (`agb.html`) prüfen lassen, Platzhalter (USt-Hinweis, Anschrift) ergänzen
- [ ] Impressum: vollständige Geschäftsanschrift (Pflicht beim Online-Verkauf)
- [ ] Datenschutzerklärung Abschnitt 6 durch den Text unten ersetzen
- [ ] Stripe: Konto aktivieren, Produkte im **Live-Modus** anlegen, `sk_live_…` + Live-Preis-IDs in Render eintragen
- [ ] Neue Web-Version veröffentlichen; Play-Console-Data-Safety unverändert (Android-App verkauft nichts)

**Text für datenschutz.html (Abschnitt 6):**
> **6. Kauf von PharmaVoice Pro (Web-Version)** – Wenn du Pro kaufst, erfolgt die Zahlung über
> Stripe Payments Europe Ltd. (Irland), die dabei Zahlungs- und Kontaktdaten als eigener Verantwortlicher
> bzw. Auftragsverarbeiter verarbeitet (Datenschutz: stripe.com/at/privacy). Unser Lizenz-Server (Render
> Services, Inc.) erhält nur die Stripe-Abo-ID und speichert keine Zahlungsdaten; in der App wird nur der
> signierte Lizenz-Code lokal gespeichert. Rechtsgrundlage: Vertragserfüllung (Art. 6 Abs. 1 lit. b DSGVO).

## Tests
```
cd server && node test.js
```
Testet Checkout, Zahlungsprüfung, Abo-Verlängerung/Kündigung, Portal und gefälschte Lizenzen
gegen einen nachgebauten Stripe-Server (kein Netzwerk, keine echten Zahlungen).
