// Übernimmt geprüfte Wirkstoffnamen (es/pt/fr/it) aus tools/data/wikidata-raw.json nach i18n/names/<sprache>.json.
// Quelle: Wikidata (CC0). Ein Name wird nur übernommen, wenn er dem deutschen oder englischen Namen erkennbar ähnelt –
// so fallen Salze, Handelsnamen und falsche Treffer heraus. Aufruf: node tools/apply-wikidata-names.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const raw = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/data/wikidata-raw.json'), 'utf8')).out;
const src = fs.readFileSync(path.join(ROOT, 'www/index.html'), 'utf8');
const A = '/*PV_EN_MEDS*/', B = '/*END_EN_MEDS*/';
const EN = JSON.parse(src.slice(src.indexOf(A) + A.length, src.indexOf(B)).replace(/<\\\//g, '</'));
const skip = new Set([...src.matchAll(/name:"([^"]+)"[^\n]*category:"(Darreichungsform|Medizinprodukt)"/g)].map(m => m[1]));
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ph/g, 'f').replace(/th/g, 't').replace(/y/g, 'i').replace(/k/g, 'c').replace(/z/g, 'c').replace(/[^a-z]/g, '');
const plain = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const ACID = /^(acido|acide) /;
function ok(label, de, en) {
  if (!label || /[()0-9,;±+]/.test(label) || label.split(' ').length > 3) return false;
  const l = label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/saeure$|säure$/i.test(de) || / acid$/i.test(en)) return ACID.test(l) && norm(l.replace(ACID, '')).slice(0, 3) === norm(de).slice(0, 3);
  if (l.includes(' ')) return false;
  const L = norm(label);
  return [de, en].some(n => { const N = norm(n); let i = 0; while (i < N.length && i < L.length && N[i] === L[i]) i++;
    return i >= Math.min(5, N.length - 2) && Math.abs(N.length - L.length) <= 4; });
}
const stats = {};
for (const lang of ['es', 'pt', 'fr', 'it']) {
  const names = {};
  for (const [de, r] of Object.entries(raw)) {
    if (skip.has(de) || !EN[de]) continue;
    const label = r[lang];
    // Französisch behält h/ph/th/y: ein Name, der sie verliert, ist ein Fehleintrag (z. B. spanische Form unter „fr")
    if (lang === 'fr' && label && !ACID.test(plain(label)) && plain(label).slice(0, 3) !== plain(EN[de].n).slice(0, 3)) continue;
    if (ok(label, de, EN[de].n)) names[de] = label.toLowerCase() === label ? label[0].toUpperCase() + label.slice(1) : label;
  }
  for (const base of ['www/i18n/names', 'i18n/names']) {
    fs.mkdirSync(path.join(ROOT, base), { recursive: true });
    fs.writeFileSync(path.join(ROOT, base, lang + '.json'), JSON.stringify(names));
  }
  stats[lang] = Object.keys(names).length;
}
console.log('übernommen:', stats);
