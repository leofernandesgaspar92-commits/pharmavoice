// Lieferengpässe aus der amtlichen BASG-Liste (Vertriebseinschränkungen, öffentlich, täglich aktualisiert).
// Quelle: https://www.basg.gv.at/fileadmin/uploadVERE/VertriebseinschraenkungenASP.xml
//         (Doku: https://www.basg.gv.at/fuer-unternehmen/datenbereitstellung-vertriebseinschraenkungen)
//
// Der Server fasst die Liste je Wirkstoff zusammen und hält sie zwischengespeichert, weil Browser die
// BASG-Datei nicht direkt abrufen dürfen (CORS). Es werden keine Daten über Nutzer erhoben.
//
// Ehrlichkeit: Ein Eintrag heißt „mindestens ein Präparat dieses Wirkstoffs ist eingeschränkt“ – nicht,
// dass der Wirkstoff insgesamt fehlt. Ersatzwirkstoffe liefert BASG nicht; sie werden hier nicht erfunden.
'use strict';

const DEFAULT_URLS = [
  'https://www.basg.gv.at/fileadmin/uploadVERE/VertriebseinschraenkungenASP.xml',
  'https://webservices.basg.gv.at/medicineshortage/export/v1/download',
];
const UA = 'Mozilla/5.0 (compatible; PharmaVoice/1.4; +https://leofernandesgaspar92-commits.github.io/pharmavoice/)';
const TTL_MS = 6 * 3600 * 1000;           // frisch genug: BASG aktualisiert nachts
const STALE_MS = 7 * 24 * 3600 * 1000;    // bei Ausfall älteren Stand weiter ausliefern (mit Datum)
const RANK = { eingeschraenkt: 1, kritisch: 2 };

function decode(s) {
  return String(s || '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(parseInt(n, 10)))
    .trim();
}
function tag(block, name) {
  const m = block.match(new RegExp('<' + name + '[^>]*>([\\s\\S]*?)</' + name + '>', 'i'));
  return m ? decode(m[1].replace(/<[^>]+>/g, '')) : '';
}
function mapStatus(t) {
  t = (t || '').toLowerCase();
  if (t.includes('nicht verf')) return 'kritisch';
  if (t.includes('eingeschr') || t.includes('§ 4') || t.includes('gemäß')) return 'eingeschraenkt';
  return null;  // „verfügbar“ ist kein Engpass
}
function isoDate(s) {
  const iso = String(s || '').match(/(\d{4})-(\d{2})-(\d{2})/);
  if (iso) return iso[0];
  const de = String(s || '').match(/(\d{2})\.(\d{2})\.(\d{4})/);
  return de ? `${de[3]}-${de[2]}-${de[1]}` : '';
}

/** XML → [{ w, s, n, bis }] je Wirkstoff-Angabe: schlechtester Status, Zahl der Präparate, früheste erwartete Wiederbelieferung. */
function parseBasg(xml) {
  const packs = [...String(xml).matchAll(/<Packung\b[^>]*>([\s\S]*?)<\/Packung>/gi)];
  const byW = new Map();          // Wirkstoff-Text → { s, produkte:Set, bis }
  for (const p of packs) {
    const b = p[1];
    const s = mapStatus(tag(b, 'Status'));
    if (!s) continue;
    const w = tag(b, 'Wirkstoffe').replace(/\s+/g, ' ').slice(0, 120);
    const produkt = tag(b, 'Bezeichnung_Arzneispezialitaet') || tag(b, 'Zulassungsnummer');
    if (!w || !produkt) continue;
    const bis = isoDate(tag(b, 'Datum_voraussichtliche_Wiederbelieferung'));
    const e = byW.get(w) || { s, produkte: new Set(), bis: '' };
    if (RANK[s] > RANK[e.s]) e.s = s;
    e.produkte.add(produkt);
    if (bis && (!e.bis || bis < e.bis)) e.bis = bis;
    byW.set(w, e);
  }
  return [...byW.entries()]
    .map(([w, e]) => ({ w, s: e.s, n: e.produkte.size, bis: e.bis }))
    .sort((a, b) => RANK[b.s] - RANK[a.s] || b.n - a.n || a.w.localeCompare(b.w));
}

function createEngpassService({ fetchImpl = fetch, urls = DEFAULT_URLS, now = () => Date.now() } = {}) {
  let cache = null;              // { t, items }
  let inflight = null;

  async function load() {
    let lastErr = null;
    for (const url of urls) {
      try {
        const r = await fetchImpl(url, {
          headers: { 'User-Agent': UA, Accept: 'application/xml, text/xml, */*', 'Accept-Language': 'de-AT,de;q=0.9' },
          signal: AbortSignal.timeout(12000), redirect: 'follow',
        });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const xml = await r.text();
        const items = parseBasg(xml);
        // Eine leere Liste ist möglich (nichts knapp), aber ein unlesbares Dokument darf den guten Stand nicht überschreiben.
        if (!items.length && !/<Packung\b/i.test(xml)) throw new Error('keine Packungen im Dokument');
        return items;
      } catch (e) { lastErr = e; }
    }
    throw lastErr || new Error('keine Quelle');
  }

  async function get() {
    const t = now();
    if (cache && t - cache.t < TTL_MS) return { ...cache, fresh: true };
    inflight = inflight || load().finally(() => { inflight = null; });
    try {
      const items = await inflight;
      cache = { t: now(), items };
      return { ...cache, fresh: true };
    } catch (e) {
      if (cache && t - cache.t < STALE_MS) return { ...cache, fresh: false };
      throw e;
    }
  }

  async function payload() {
    try {
      const c = await get();
      return { ok: true, quelle: 'BASG', stand: new Date(c.t).toISOString(), aktuell: c.fresh, anzahl: c.items.length, items: c.items };
    } catch (e) {
      return { ok: false, quelle: 'BASG', items: [] };
    }
  }
  return { payload, get };
}

module.exports = { parseBasg, createEngpassService, DEFAULT_URLS };
