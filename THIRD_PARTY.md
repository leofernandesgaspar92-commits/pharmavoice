# Fremde Bausteine und Daten in PharmaVoice

| Baustein | Wofür | Lizenz | Wie eingebunden |
|---|---|---|---|
| FSRS (open-spaced-repetition) | Lernplan: wann ein Wirkstoff wiederholt wird | MIT | Verfahren und Standard-Parameter, eigene Umsetzung in `www/index.html` (`FSRS`) |
| Wikidata | Wirkstoffnamen auf Spanisch, Portugiesisch, Französisch, Italienisch (`i18n/names/`) | CC0 | Abruf über `tools/`, gefiltert mit `tools/apply-wikidata-names.mjs`; Rohdaten in `tools/data/wikidata-raw.json` |
| Thorsten-Voice (Stimme) über Piper | 440 deutsche Aufnahmen der Wirkstoffnamen (`audio/de/`) | Stimme/Datensatz CC0; Piper nur als Werkzeug beim Erzeugen | `tools/voice/build-voice.py`, Betonung aus der Lautschrift der App |
| BASG Vertriebseinschränkungen | Lieferlage (AT) | öffentliche Daten des BASG | Abruf über den eigenen Server (`server/engpass.js`) |
| Capacitor und Plugins | Android-App | MIT | npm-Abhängigkeiten |

Regel für neue Bausteine: nur MIT, Apache-2.0, BSD oder CC0/gemeinfrei in die App. GPL/AGPL-Code nicht einbauen,
höchstens als getrenntes Werkzeug beim Erstellen von Daten. Daten und Stimmen mit „nicht kommerziell“ sind ausgeschlossen.
