// Test der BASG-Verarbeitung gegen eine nachgebaute Liste (kein Netzwerk, keine echten Daten).
'use strict';
const http = require('http');
const assert = require('assert');
const { parseBasg, createEngpassService } = require('./engpass');

const XML = `<?xml version="1.0" encoding="UTF-8"?><Packungen>
<Packung><Zulassungsnummer>1-1</Zulassungsnummer><Bezeichnung_Arzneispezialitaet>Metformin Test 500 mg</Bezeichnung_Arzneispezialitaet><Status>nicht verfügbar</Status><Wirkstoffe>Metformin hydrochlorid</Wirkstoffe><Datum_voraussichtliche_Wiederbelieferung>2027-01-15</Datum_voraussichtliche_Wiederbelieferung></Packung>
<Packung><Zulassungsnummer>1-1</Zulassungsnummer><Bezeichnung_Arzneispezialitaet>Metformin Test 500 mg</Bezeichnung_Arzneispezialitaet><Status>eingeschränkt verfügbar</Status><Wirkstoffe>Metformin hydrochlorid</Wirkstoffe><Datum_voraussichtliche_Wiederbelieferung>2026-12-30</Datum_voraussichtliche_Wiederbelieferung></Packung>
<Packung><Zulassungsnummer>1-2</Zulassungsnummer><Bezeichnung_Arzneispezialitaet>Metformin Andere 850 mg</Bezeichnung_Arzneispezialitaet><Status>eingeschränkt verfügbar</Status><Wirkstoffe>Metformin hydrochlorid</Wirkstoffe></Packung>
<Packung><Zulassungsnummer>2-1</Zulassungsnummer><Bezeichnung_Arzneispezialitaet>Amoxi &amp; Clav</Bezeichnung_Arzneispezialitaet><Status>verfügbar gemäß § 4 (1)</Status><Wirkstoffe>Amoxicillin trihydrat, Clavulansäure</Wirkstoffe><Datum_voraussichtliche_Wiederbelieferung>05.02.2027</Datum_voraussichtliche_Wiederbelieferung></Packung>
<Packung><Zulassungsnummer>3-1</Zulassungsnummer><Bezeichnung_Arzneispezialitaet>Alles gut</Bezeichnung_Arzneispezialitaet><Status>verfügbar</Status><Wirkstoffe>Ibuprofen</Wirkstoffe></Packung>
</Packungen>`;

(async () => {
  // Parser
  const items = parseBasg(XML);
  assert.equal(items.length, 2, 'verfügbare Präparate sind kein Engpass');
  const met = items.find(i => /Metformin/.test(i.w));
  assert.equal(met.s, 'kritisch');            // schlechtester Status gewinnt
  assert.equal(met.n, 2);                      // 2 verschiedene Präparate, Packungsgrößen zählen nicht doppelt
  assert.equal(met.bis, '2026-12-30');         // früheste erwartete Wiederbelieferung
  const amo = items.find(i => /Amoxicillin/.test(i.w));
  assert.equal(amo.s, 'eingeschraenkt'); assert.equal(amo.bis, '2027-02-05');
  assert.equal(items[0].w, met.w);             // kritische zuerst
  assert.ok(!items.some(i => /Ibuprofen/.test(i.w)));

  // Dienst mit Mock-Server: Cache, Ausfall → alter Stand, unlesbares Dokument überschreibt nichts
  let hits = 0, mode = 'ok';
  const srv = http.createServer((q, r) => { hits++; if (mode === 'down') { r.writeHead(503); return r.end(); } r.writeHead(200, { 'Content-Type': 'application/xml' }); r.end(mode === 'junk' ? '<html>wartung</html>' : XML); });
  await new Promise(r => srv.listen(0, r));
  let t = 1_000_000;
  const svc = createEngpassService({ urls: ['http://127.0.0.1:' + srv.address().port + '/x.xml'], now: () => t });
  let p = await svc.payload();
  assert.ok(p.ok && p.aktuell && p.anzahl === 2 && p.quelle === 'BASG');
  await svc.payload(); assert.equal(hits, 1, 'zweiter Abruf kommt aus dem Cache');
  t += 7 * 3600 * 1000; mode = 'down';
  p = await svc.payload(); assert.ok(p.ok && !p.aktuell && p.anzahl === 2, 'bei Ausfall bleibt der alte Stand, als „nicht aktuell“ markiert');
  mode = 'junk'; t += 1000;
  p = await svc.payload(); assert.ok(p.ok && p.anzahl === 2, 'Wartungsseite überschreibt den guten Stand nicht');
  t += 8 * 24 * 3600 * 1000; mode = 'down';
  p = await svc.payload(); assert.equal(p.ok, false); assert.deepEqual(p.items, []);
  srv.close();
  console.log('Engpass-Tests bestanden ✔');
})().catch(e => { console.error('TEST FEHLGESCHLAGEN:', e); process.exit(1); });
