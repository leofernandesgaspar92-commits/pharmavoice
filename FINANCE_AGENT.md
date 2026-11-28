# PharmaVoice – Finanzabteilung (Finance Agent)

Auftrag: PharmaVoice profitabel machen, ohne den Kern zu beschädigen (übersichtlich, ehrlich,
Lernen + Spielen). Diese Datei ist das Arbeitsdokument der Finanzabteilung – wie
`IMPROVEMENT_AGENT.md` für die Produktentwicklung. Jede Runde: Kennzahlen prüfen → nächste
Maßnahme wählen → umsetzen → Ergebnis hier eintragen.

> ⚠️ Keine Rechts- oder Steuerberatung. Alles mit ⚖️ vor dem Start mit WKO-Gründerservice /
> Steuerberater klären.

---

## 1. Ausgangslage (Stand v1.3)

| Kennzahl | Wert |
|---|---|
| Downloads | ~10 |
| Umsatz | 0 € (alles kostenlos, keine Werbung, kein Tracking) |
| Kosten | ~0 € laufend (GitHub Pages gratis, Play-Konto einmalig bezahlt) |
| Stärken | Nische ohne echte Konkurrenz, 440 kuratierte Wirkstoffe, 12 Sprachen, offline |

**Ehrliche Einordnung:** Bei 10 Nutzern bringt *jedes* Bezahlmodell praktisch 0 €. Die erste
Aufgabe der Finanzabteilung ist darum **Reichweite in zahlungsbereiten Zielgruppen** – die
Bezahltechnik ist der zweite Schritt.

---

## 2. Erlösmodelle – priorisiert

| # | Modell | Potenzial | Aufwand | Bewertung |
|---|---|---|---|---|
| 1 | **B2B-Lizenzen** (Berufsschulen PKA/PTA, Apothekenketten, Großhandel, Pharma-Außendienst-Schulung) | hoch – ein Vertrag = hunderte Nutzer | mittel (Verkauf, Rechnung) | ⭐ **Bester Hebel.** Passt zu deinem Netzwerk (Herba Chemosan, Außendienst). Abrechnung per Rechnung oder Stripe-Link. |
| 2 | **Pro-Abo für Einzelnutzer** | mittel | mittel–hoch | Sinnvoll ab ~1.000 aktiven Nutzern. Typische Umwandlung 1–5 %. |
| 3 | **Einmalkauf „Pro auf Lebenszeit"** | niedrig–mittel | gering | Gute Ergänzung zum Abo; viele Lernende mögen keine Abos. |
| 4 | Sponsoring / Partnerschaft (Fachverlag, Kammer) | mittel | mittel | Nur seriöse Partner, klar gekennzeichnet, kein Werbe-Tracking. |
| 5 | Werbung | sehr niedrig | gering | ❌ Nicht empfohlen: kleine Nische, schadet Vertrauen + Datenschutz-Versprechen. |

**Rechenbeispiel Pro-Abo** (Annahme 3 % zahlen, Ø 20 €/Jahr):
- 1.000 aktive Nutzer → 30 Zahlende → ~600 €/Jahr
- 10.000 aktive Nutzer → 300 Zahlende → ~6.000 €/Jahr
- Ein B2B-Vertrag mit einer Berufsschule (z. B. 150 Lernende × 5 €) → ~750 €/Jahr

→ Ein einziger B2B-Kunde ist heute mehr wert als das ganze Einzel-Abo.

---

## 3. Was gehört in „Pro"? (Kern bleibt gratis)

Regel: **Das Lernen der 440 Wirkstoffe bleibt kostenlos.** Pro verkauft Komfort und Prüfungsnutzen,
keine künstlichen Sperren.

Vorschlag Pro:
- 🎓 **Prüfungsmodus** (PKA/PTA-Prüfungssimulation mit Auswertung und Zeugnis-PDF)
- 📋 **Eigene Lernlisten** (z. B. „Sortiment meiner Apotheke")
- ☁️ **Cloud-Sync** über mehrere Geräte (braucht Backend)
- 📊 **Detaillierte Statistik** (Schwachstellen nach Kategorie, Verlauf)
- ⚡ **Unbegrenzte Energie** (falls Energie bleibt – sonst weglassen, nicht künstlich verknappen)

Preisvorschlag (zu testen): **2,99 €/Monat · 19,99 €/Jahr · 39,99 € einmalig**.

---

## 4. Bezahltechnik – was erlaubt ist

| Kanal | Erlaubte Zahlungsart | Gebühr (ca.) | Hinweis |
|---|---|---|---|
| **Android-App aus Google Play** | **Google Play Billing** (Pflicht für digitale Inhalte/Abos in der App) | 15 % bei Abos | Stripe direkt in der Play-App ist für digitale Inhalte grundsätzlich **nicht erlaubt** → Ablehnung/Sperre möglich. Ausnahmen nur über Googles Programme (z. B. alternative Abrechnung im EWR) – Bedingungen in der Play Console prüfen, ändern sich laufend. |
| **Web-Version** (GitHub Pages) | **Stripe** ✅ | ca. 1,5 % + 0,25 € (EU-Karten) | Erlaubt. Braucht ein kleines Backend zur Freischaltung. |
| **B2B / Schulen** | **Stripe-Rechnung / Zahlungslink** oder Überweisung ✅ | wie oben | Freischaltung per Lizenzcode. |

**Technik-Architektur (geplant):**
1. App bekommt ein neutrales **Freischalt-System** (`entitlement`): „Pro aktiv bis …", egal woher.
2. **Stripe Checkout** (Web) + **Webhook** auf einem kleinen Server (z. B. Render, Cloudflare
   Workers) → stellt nach Zahlung einen **signierten Lizenzschlüssel** aus.
3. App prüft die Signatur offline (kein Geheimnis in der App).
4. Später: **Google Play Billing** für die Android-App, gleiche Freischaltung.
5. **Niemals** den Stripe-Secret-Key in die App oder ins Repo – nur auf dem Server.

---

## 5. ⚖️ Pflichten vor dem ersten verkauften Abo (Österreich)

- [ ] **Gewerbe/Selbstständigkeit** klären (Verkauf von Software/Abos) – WKO-Gründerservice ist gratis.
- [ ] **Arbeitgeber** (Nebentätigkeit): Dienstvertrag auf Nebenbeschäftigungs-/Konkurrenzklausel prüfen.
- [ ] **Steuer:** Einkommensteuer; Umsatzsteuer – Kleinunternehmerregelung prüfen. Bei Verkäufen an
      Privatkunden in andere EU-Länder gelten OSS-Regeln → Stripe Tax oder Merchant-of-Record
      (Paddle, Lemon Squeezy) erwägen, die die Steuer übernehmen.
- [ ] **Impressum, AGB, Widerrufsbelehrung** (digitale Inhalte/Abo), Kündigungsbutton.
- [ ] **Datenschutzerklärung** erweitern (Zahlungsdaten über Stripe, Server).
- [ ] **Play Console:** Händlerstatus aktualisieren, Data-Safety-Formular anpassen, wenn Zahlungen/Server dazukommen.

---

## 6. Fahrplan der Finanzabteilung

| Phase | Ziel | Maßnahmen |
|---|---|---|
| **A – jetzt** | 1.000 echte Nutzer | LinkedIn, Berufsschulen, Apotheken im Umfeld, Store-Texte in 12 Sprachen online stellen |
| **B – parallel** | 1. B2B-Pilot | 1-seitiges Angebot für Berufsschule/Apothekenkette, Lizenzcode-Freischaltung |
| **C – ab ~1.000 Nutzern** | Pro-Abo Web | Stripe Checkout + Lizenz-Server + Pro-Funktionen |
| **D – danach** | Pro-Abo Android | Google Play Billing, gleiche Freischaltung |

## 7. Kennzahlen (bei jeder Runde aktualisieren)

| Datum | Downloads | aktive Nutzer (Woche) | Zahlende | Umsatz/Monat | B2B-Gespräche |
|---|---|---|---|---|---|
| 2026-11 | ~10 | ? | 0 | 0 € | 0 |

## 8. Entscheidungen & Stand

- ✅ Bezahlweg: Stripe in der Web-Version + B2B, Google Play Billing in der Android-App (später)
- ✅ Gewerbe vorhanden (Handelsgewerbe, GISA 40028903) · ✅ Stripe-Konto vorhanden
- ⚖️ Prüfen: deckt das Handelsgewerbe den Verkauf digitaler Abos ab? (WKO, ggf. „Dienstleistungen in der automatischen Datenverarbeitung")
- ⚖️ Impressum: vollständige Geschäftsanschrift für Online-Verkäufe nötig
- ✅ Pro-Umfang v1: Prüfungsmodus + Detail-Statistik (Kern bleibt gratis)
- ✅ Technik gebaut: Lizenz-Server (`server/`), Pro-System in der App, AGB-Entwurf (`agb.html`) – noch **inaktiv**
- ⏭️ Nächster Schritt: Einrichtung laut `server/README.md` im Stripe-Testmodus
