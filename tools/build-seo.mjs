// Erzeugt die öffentlichen Wirkstoff-Seiten (Deutsch + Englisch) und die Sitemap aus den Daten der App.
//   node tools/build-seo.mjs        → schreibt w/ und sitemap.xml im Projektordner (GitHub Pages liefert sie aus)
// Quelle der Wahrheit bleibt www/index.html (MEDS, MED_INFO, Übersetzungen, englische Namen).
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = fs.readFileSync(path.join(ROOT, 'www/index.html'), 'utf8');
const BASE = 'https://leofernandesgaspar92-commits.github.io/pharmavoice/';
const PLAY = 'https://play.google.com/store/apps/details?id=com.pharmavoice.app';
const API = 'https://pharmavoice-pro.onrender.com';
const APOPULSE = 'https://www.apopulse.com/?utm_source=pharmavoice&utm_medium=seo&utm_campaign=engpass';
const SKIP_CAT = new Set(['Darreichungsform', 'Medizinprodukt']);
const TODAY = new Date().toISOString().slice(0, 10);

// ── Daten aus der App-Datei lesen (Literal ausschneiden, in Sandbox auswerten) ──
function literal(name) {
  const start = SRC.indexOf('const ' + name + ' =');
  if (start < 0) throw new Error('nicht gefunden: ' + name);
  let i = SRC.indexOf('=', start) + 1;
  while (/\s/.test(SRC[i])) i++;
  const open = SRC[i], close = open === '[' ? ']' : '}';
  let depth = 0, j = i;
  for (; j < SRC.length; j++) {
    const c = SRC[j];
    if (c === '"' || c === "'" || c === '`') { const q = c; j++; while (SRC[j] !== q) { if (SRC[j] === '\\') j++; j++; } continue; }
    if (c === '/' && SRC[j + 1] === '/') { while (SRC[j] !== '\n') j++; continue; }
    if (c === '/' && SRC[j + 1] === '*') { j = SRC.indexOf('*/', j) + 1; continue; }
    if (c === open) depth++;
    else if (c === close && --depth === 0) { j++; break; }
  }
  return vm.runInNewContext('(' + SRC.slice(i, j) + ')');
}
const MEDS = literal('MEDS').filter(m => !SKIP_CAT.has(m.category));
const INFO = literal('MED_INFO');
const IND = literal('IND_I18N');
const CLS = literal('CLASS_I18N');
const CAT = literal('CATEGORY_I18N');
const EN = (() => { const a = SRC.indexOf('/*PV_EN_MEDS*/') + 14, b = SRC.indexOf('/*END_EN_MEDS*/'); return JSON.parse(SRC.slice(a, b).replace(/<\\\//g, '</')); })();

// ── Hilfen ──
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const slug = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ORD = { de: ['ersten', 'zweiten', 'dritten', 'vierten', 'fünften', 'sechsten', 'siebten', 'achten', 'neunten'], en: ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth'] };
const cap = (syl, i) => syl.map((x, k) => k === i ? x.toUpperCase() : x.toLowerCase());
const firstSentence = t => String(t || '').split(/(?<=[.!?])\s(?=[A-ZÄÖÜ])/)[0];

// Pro Sprache: Anzeigedaten je Wirkstoff
function entry(m, lang) {
  const info = INFO[m.name] || {};
  if (lang === 'de') {
    const syl = cap(m.syllables, m.si);
    return { key: m.name, name: m.name, slug: slug(m.name), syl, si: m.si, ipa: m.phonetic || '', cat: m.category,
      cls: info.drugClass && info.drugClass !== '—' ? info.drugClass : '', ind: info.indication || '', atc: info.atcCode && info.atcCode !== '—' ? info.atcCode : '' };
  }
  const e = EN[m.name]; if (!e) return null;
  return { key: m.name, name: e.n, slug: slug(e.n), syl: e.syl, si: e.si, ipa: e.ipa, cat: (CAT[m.category] || [])[0] || '',
    cls: (info.drugClass && CLS[info.drugClass] && CLS[info.drugClass].en) || '', ind: (IND[m.name] && IND[m.name].en) || '',
    atc: info.atcCode && info.atcCode !== '—' ? info.atcCode : '' };
}

const T = {
  de: {
    locale: 'de_AT', dir: 'w/de/', tts: 'de-DE', home: 'Wirkstoffe',
    title: e => `${e.name} aussprechen: ${e.syl.join('·')} – Betonung & Aussprache | PharmaVoice`,
    h1: e => `${e.name} richtig aussprechen`,
    desc: (e, o) => `Wie spricht man ${e.name} aus? Silben: ${e.syl.join('·')}, Betonung auf der ${o} Silbe${e.ipa ? ', Lautschrift ' + e.ipa : ''}. Zum Anhören und Üben in der PharmaVoice-App.`,
    stress: (e, o) => `Betonung auf der <b>${o}</b> Silbe`, listen: '🔊 Anhören', open: 'In der App üben', play: 'Im Play Store', cat: 'Gruppe', cls: 'Wirkstoffklasse', ind: 'Anwendung',
    atc: 'ATC-Code', related: 'Weitere Wirkstoffe dieser Gruppe', all: 'Alle Wirkstoffe von A bis Z', note: 'Lernhilfe zur Aussprache – keine medizinische oder pharmazeutische Beratung.',
    report: 'Fehler gefunden? Bitte melden', other: 'English version', faq1: e => `Wie spricht man ${e.name} aus?`, faq2: e => `Wofür wird ${e.name} eingesetzt?`,
    faq1a: (e, o) => `${e.syl.join('·')} – die Betonung liegt auf der ${o} Silbe.${e.ipa ? ' Lautschrift: ' + e.ipa : ''}`,
    eng: 'Laut der amtlichen BASG-Liste sind aktuell einzelne Präparate dieses Wirkstoffs eingeschränkt verfügbar.', engMore: 'Aktuelle Engpässe bei ApoPulse', imp: 'Impressum', dp: 'Datenschutz',
    indexTitle: 'Wirkstoffe richtig aussprechen – A bis Z | PharmaVoice', indexH1: 'Wirkstoffe richtig aussprechen', indexDesc: 'Aussprache, Silben und Betonung von über 400 Wirkstoffen – zum Anhören und Üben in der PharmaVoice-App.',
  },
  en: {
    locale: 'en', dir: 'w/en/', tts: 'en-GB', home: 'Drugs',
    title: e => `How to pronounce ${e.name}: ${e.syl.join('·')} – stress & pronunciation | PharmaVoice`,
    h1: e => `How to pronounce ${e.name}`,
    desc: (e, o) => `How do you pronounce ${e.name}? Syllables: ${e.syl.join('·')}, stress on the ${o} syllable${e.ipa ? ', IPA ' + e.ipa : ''}. Listen and practise in the PharmaVoice app.`,
    stress: (e, o) => `Stress on the <b>${o}</b> syllable`, listen: '🔊 Listen', open: 'Practise in the app', play: 'Get it on Google Play', cat: 'Group', cls: 'Drug class', ind: 'Use',
    atc: 'ATC code', related: 'More drugs in this group', all: 'All drugs A–Z', note: 'Pronunciation study aid – not medical or pharmaceutical advice.',
    report: 'Spotted a mistake? Tell us', other: 'Deutsche Version', faq1: e => `How do you pronounce ${e.name}?`, faq2: e => `What is ${e.name} used for?`,
    faq1a: (e, o) => `${e.syl.join('·')} – the stress is on the ${o} syllable.${e.ipa ? ' IPA: ' + e.ipa : ''}`,
    eng: 'According to the official Austrian BASG list, individual products containing this substance are currently restricted.', engMore: 'Current shortages on ApoPulse', imp: 'Legal notice', dp: 'Privacy',
    indexTitle: 'How to pronounce drug names – A to Z | PharmaVoice', indexH1: 'How to pronounce drug names', indexDesc: 'Pronunciation, syllables and stress for over 400 drug names – listen and practise in the PharmaVoice app.',
  },
};

const CSS = `:root{--bg:#f5f7fb;--card:#fff;--text:#16202e;--muted:#5e6a80;--green:#0aa593;--border:rgba(22,32,48,.12)}
@media(prefers-color-scheme:dark){:root{--bg:#0f1724;--card:#17212f;--text:#e8eef7;--muted:#9fb0c6;--green:#2dd4bf;--border:rgba(255,255,255,.14)}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;line-height:1.6}
.wrap{max-width:720px;margin:0 auto;padding:20px 16px 56px}header{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:8px}
header a{color:var(--text);text-decoration:none;font-weight:800}header a.alt{font-weight:600;color:var(--green);font-size:14px}
h1{font-size:28px;margin:18px 0 6px;line-height:1.2}h2{font-size:17px;margin:26px 0 8px}p{margin:8px 0}.muted{color:var(--muted);font-size:14px}
.card{background:var(--card);border:1px solid var(--border);border-radius:16px;padding:18px;margin:14px 0}
.syl{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.syl span{padding:8px 14px;border-radius:12px;background:rgba(10,165,147,.1);border:1px solid var(--border);font-size:20px;font-weight:600}
.syl span.s{background:rgba(245,183,0,.2);border-color:#d4a000;font-weight:800}.ipa{font-family:ui-monospace,Menlo,monospace;color:var(--muted)}
.btns{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}.btn{display:inline-block;padding:12px 18px;border-radius:12px;font-weight:700;text-decoration:none;border:1px solid var(--border);color:var(--text);background:var(--card);cursor:pointer;font:inherit;font-weight:700}
.btn.p{background:var(--green);color:#04211d;border-color:transparent}dl{margin:0}dt{font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin-top:12px}dd{margin:2px 0 0}
.eng{border-color:#e08a2e;background:rgba(224,138,46,.1)}ul.rel{padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:8px}ul.rel a{display:inline-block;padding:6px 12px;border:1px solid var(--border);border-radius:99px;text-decoration:none;color:var(--text);background:var(--card)}
.az a{display:inline-block;margin:4px 8px 4px 0;color:var(--green);text-decoration:none}.az h2{border-bottom:1px solid var(--border);padding-bottom:4px}footer{margin-top:36px;border-top:1px solid var(--border);padding-top:14px;font-size:13px;color:var(--muted)}footer a{color:var(--muted);margin-right:12px}`;

const ENG_SCRIPT = (lang, key, txt) => `<script>(function(){try{var t=function(s){return String(s||'').toLowerCase().split(/[^a-zäöüßéèç]+/).filter(Boolean)};var n=t(${JSON.stringify(key)});if(!n.length||n[0].length<4)return;
fetch(${JSON.stringify(API + '/engpaesse')}).then(function(r){return r.json()}).then(function(d){if(!d||!d.ok)return;var hit=(d.items||[]).some(function(it){var x=' '+t(it.w).join(' ')+' ';return x.indexOf(' '+n.join(' ')+' ')>-1});if(hit)document.getElementById('eng').hidden=false}).catch(function(){})}catch(e){}})();</script>`;

function page(lang, e, list, otherLang, o) {
  const L = T[lang], ord = ORD[lang][Math.min(e.si, 8)];
  const url = BASE + L.dir + e.slug + '.html';
  const alt = otherLang ? `${BASE}${T[otherLang.lang].dir}${otherLang.e.slug}.html` : '';
  const related = list.filter(x => x.cat === e.cat && x.key !== e.key).slice(0, 8);
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'PharmaVoice', item: BASE }, { '@type': 'ListItem', position: 2, name: L.home, item: BASE + L.dir }, { '@type': 'ListItem', position: 3, name: e.name, item: url }] },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: [
      { '@type': 'Question', name: L.faq1(e), acceptedAnswer: { '@type': 'Answer', text: L.faq1a(e, ord) } },
      ...(e.ind ? [{ '@type': 'Question', name: L.faq2(e), acceptedAnswer: { '@type': 'Answer', text: firstSentence(e.ind) } }] : [])] }];
  const app = `${BASE}?w=${encodeURIComponent(e.key)}&utm_source=seo&utm_medium=web&utm_campaign=${lang}`;
  const mail = `mailto:leofernandesgaspar92@gmail.com?subject=${encodeURIComponent('PharmaVoice – ' + e.name)}&body=${encodeURIComponent(url + '\n\n')}`;
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(L.title(e))}</title><meta name="description" content="${esc(L.desc(e, ord))}"><link rel="canonical" href="${url}">
<link rel="alternate" hreflang="${lang}" href="${url}">${alt ? `<link rel="alternate" hreflang="${otherLang.lang}" href="${alt}">` : ''}
<meta property="og:title" content="${esc(L.h1(e))}"><meta property="og:description" content="${esc(L.desc(e, ord))}"><meta property="og:type" content="article"><meta property="og:url" content="${url}">
<meta property="og:image" content="${BASE}store-assets/feature-graphic.png"><meta name="theme-color" content="#0aa593">
<style>${CSS}</style><script type="application/ld+json">${JSON.stringify(ld)}</script></head><body><div class="wrap">
<header><a href="${BASE}${L.dir}">💊 PharmaVoice</a>${alt ? `<a class="alt" href="${alt}" hreflang="${otherLang.lang}">${L.other}</a>` : ''}</header>
<h1>${esc(L.h1(e))}</h1>
<div class="card"><div class="syl" aria-label="${esc(e.syl.join(' '))}">${e.syl.map((s, i) => `<span${i === e.si ? ' class="s"' : ''}>${esc(s)}</span>`).join('')}</div>
<p>${L.stress(e, ord)}.${e.ipa ? ` <span class="ipa">${esc(e.ipa)}</span>` : ''}</p>
<div class="btns"><button class="btn" id="say" type="button">${L.listen}</button><a class="btn p" href="${app}">${L.open}</a><a class="btn" href="${PLAY}">${L.play}</a></div></div>
<div class="card eng" id="eng" hidden><p>⚠️ ${L.eng}</p><p><a href="${APOPULSE}">${L.engMore} ↗</a></p></div>
<div class="card"><dl>${e.cat ? `<dt>${L.cat}</dt><dd>${esc(e.cat)}</dd>` : ''}${e.cls ? `<dt>${L.cls}</dt><dd>${esc(e.cls)}</dd>` : ''}${e.ind ? `<dt>${L.ind}</dt><dd>${esc(e.ind)}</dd>` : ''}${e.atc ? `<dt>${L.atc}</dt><dd>${esc(e.atc)}</dd>` : ''}</dl></div>
${related.length ? `<h2>${L.related}</h2><ul class="rel">${related.map(r => `<li><a href="${r.slug}.html">${esc(r.name)}</a></li>`).join('')}</ul>` : ''}
<p><a href="${BASE}${L.dir}">${L.all}</a></p>
<footer><p>${L.note} <a href="${mail}">${L.report}</a></p><a href="${BASE}impressum.html">${L.imp}</a><a href="${BASE}datenschutz.html">${L.dp}</a></footer></div>
<script>document.getElementById('say').onclick=function(){try{var u=new SpeechSynthesisUtterance(${JSON.stringify(e.name)});u.lang=${JSON.stringify(L.tts)};u.rate=.8;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(x){}}</script>
${ENG_SCRIPT(lang, e.key, L.eng)}</body></html>`;
}

function indexPage(lang, list) {
  const L = T[lang], url = BASE + L.dir;
  const byLetter = new Map();
  [...list].sort((a, b) => a.name.localeCompare(b.name, lang)).forEach(e => { const k = e.name[0].toUpperCase(); (byLetter.get(k) || byLetter.set(k, []).get(k)).push(e); });
  const other = lang === 'de' ? 'en' : 'de';
  return `<!DOCTYPE html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(L.indexTitle)}</title><meta name="description" content="${esc(L.indexDesc)}"><link rel="canonical" href="${url}">
<link rel="alternate" hreflang="${lang}" href="${url}"><link rel="alternate" hreflang="${other}" href="${BASE}${T[other].dir}">
<meta property="og:title" content="${esc(L.indexH1)}"><meta property="og:description" content="${esc(L.indexDesc)}"><meta property="og:image" content="${BASE}store-assets/feature-graphic.png">
<style>${CSS}</style></head><body><div class="wrap"><header><a href="${BASE}">💊 PharmaVoice</a><a class="alt" href="${BASE}${T[other].dir}" hreflang="${other}">${L.other}</a></header>
<h1>${esc(L.indexH1)}</h1><p class="muted">${esc(L.indexDesc)}</p><div class="btns"><a class="btn p" href="${BASE}?utm_source=seo&utm_medium=web&utm_campaign=index-${lang}">${L.open}</a><a class="btn" href="${PLAY}">${L.play}</a></div>
<div class="az">${[...byLetter.entries()].map(([k, v]) => `<h2>${k}</h2><p>${v.map(e => `<a href="${e.slug}.html">${esc(e.name)}</a>`).join('')}</p>`).join('')}</div>
<footer><p>${L.note}</p><a href="${BASE}impressum.html">${L.imp}</a><a href="${BASE}datenschutz.html">${L.dp}</a></footer></div></body></html>`;
}

// ── Schreiben ──
const out = path.join(ROOT, 'w');
fs.rmSync(out, { recursive: true, force: true });
const urls = [BASE, BASE + 'w/'];
const lists = {};
for (const lang of ['de', 'en']) {
  const list = MEDS.map(m => entry(m, lang)).filter(Boolean);
  const seen = new Set(); list.forEach(e => { if (seen.has(e.slug)) e.slug += '-' + slug(e.key); seen.add(e.slug); });
  lists[lang] = list;
}
const byKey = lang => new Map(lists[lang].map(e => [e.key, e]));
const maps = { de: byKey('de'), en: byKey('en') };
fs.mkdirSync(path.join(out, 'de'), { recursive: true }); fs.mkdirSync(path.join(out, 'en'), { recursive: true });
for (const lang of ['de', 'en']) {
  const other = lang === 'de' ? 'en' : 'de';
  for (const e of lists[lang]) {
    const oe = maps[other].get(e.key);
    fs.writeFileSync(path.join(out, lang, e.slug + '.html'), page(lang, e, lists[lang], oe ? { lang: other, e: oe } : null));
    urls.push(BASE + T[lang].dir + e.slug + '.html');
  }
  fs.writeFileSync(path.join(out, lang, 'index.html'), indexPage(lang, lists[lang]));
  urls.push(BASE + T[lang].dir);
}
fs.writeFileSync(path.join(out, 'index.html'), `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PharmaVoice – Wirkstoffe</title><meta name="robots" content="noindex,follow"><meta http-equiv="refresh" content="0; url=de/"></head><body><p><a href="de/">Deutsch</a> · <a href="en/">English</a></p></body></html>`);
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...new Set(urls)].map(u => `<url><loc>${u}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')}\n</urlset>\n`);
console.log(`Seiten: de ${lists.de.length}, en ${lists.en.length}, Sitemap-Einträge ${new Set(urls).size}`);
