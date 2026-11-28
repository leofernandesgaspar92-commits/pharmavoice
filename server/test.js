// Test gegen einen nachgebauten Stripe-Server (keine echten Zahlungen, kein Netzwerk).
'use strict';
const http = require('http');
const crypto = require('crypto');
const assert = require('assert');

const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
const now = Math.floor(Date.now() / 1000);
let subStatus = 'active';
const seen = [];

const mock = http.createServer((req, res) => {
  let raw = '';
  req.on('data', c => raw += c);
  req.on('end', () => {
    seen.push({ method: req.method, url: req.url, body: raw, auth: req.headers.authorization });
    const j = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
    const sub = () => ({ id: 'sub_123', status: subStatus, customer: 'cus_9',
      items: { data: [{ current_period_end: now + 30 * 86400, price: { id: 'price_y' } }] } });
    if (req.url === '/v1/checkout/sessions') return j({ url: 'https://checkout.stripe.test/c/pay' });
    if (req.url.startsWith('/v1/checkout/sessions/cs_ok')) return j({ status: 'complete', subscription: sub() });
    if (req.url.startsWith('/v1/checkout/sessions/cs_open')) return j({ status: 'open', subscription: null });
    if (req.url.startsWith('/v1/subscriptions/sub_123')) return j(sub());
    if (req.url === '/v1/billing_portal/sessions') return j({ url: 'https://billing.stripe.test/p' });
    res.writeHead(404); res.end('{}');
  });
});

(async () => {
  await new Promise(r => mock.listen(0, r));
  Object.assign(process.env, {
    STRIPE_API_BASE: 'http://127.0.0.1:' + mock.address().port,
    STRIPE_SECRET_KEY: 'sk_test_x', PRICE_MONTHLY: 'price_m', PRICE_YEARLY: 'price_y',
    LICENSE_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }),
    APP_URL: 'https://example.test/app/', ALLOWED_ORIGINS: 'https://example.test',
  });
  const { server, readLicense } = require('./server');
  await new Promise(r => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = async (p, body, origin) => {
    const r = await fetch(base + p, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) }, body: JSON.stringify(body) });
    return { status: r.status, cors: r.headers.get('access-control-allow-origin'), json: await r.json() };
  };

  // Checkout
  let r = await post('/checkout', { plan: 'yearly', lang: 'de' }, 'https://example.test');
  assert.equal(r.json.url, 'https://checkout.stripe.test/c/pay');
  assert.equal(r.cors, 'https://example.test');
  const co = seen.find(s => s.url === '/v1/checkout/sessions');
  assert.ok(co.body.includes('mode=subscription'));
  assert.ok(co.body.includes(encodeURIComponent('line_items[0][price]') + '=price_y'));
  assert.ok(decodeURIComponent(co.body).includes('pro_session={CHECKOUT_SESSION_ID}'));
  assert.equal(co.auth, 'Bearer sk_test_x');

  // Fremde Herkunft bekommt keinen CORS-Header
  r = await post('/checkout', { plan: 'monthly' }, 'https://evil.test');
  assert.equal(r.cors, null);

  // Verify: bezahlt → signierte Lizenz
  r = await post('/verify', { session_id: 'cs_ok_1' });
  assert.equal(r.json.active, true);
  const lic = readLicense(r.json.license);
  assert.equal(lic.sub, 'sub_123'); assert.equal(lic.plan, 'yearly'); assert.ok(lic.exp > now + 30 * 86400);

  // Verify: nicht bezahlt / ungültige ID
  assert.equal((await post('/verify', { session_id: 'cs_open_1' })).json.active, false);
  assert.equal((await post('/verify', { session_id: '../../x' })).status, 400);

  // Gefälschte Lizenz wird abgelehnt
  const forged = r.json; // (inaktiv) – baue eine manipulierte Lizenz
  const good = (await post('/verify', { session_id: 'cs_ok_2' })).json.license;
  const [body, sig] = good.split('.');
  const evil = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, 'base64url')), exp: 9999999999 })).toString('base64url') + '.' + sig;
  assert.equal(readLicense(evil), null);
  assert.equal((await post('/refresh', { license: evil })).json.active, false);

  // Refresh: aktiv → neue Lizenz; gekündigt → inaktiv
  assert.equal((await post('/refresh', { license: good })).json.active, true);
  subStatus = 'canceled';
  assert.equal((await post('/refresh', { license: good })).json.active, false);

  // Portal
  r = await post('/portal', { license: good });
  assert.equal(r.json.url, 'https://billing.stripe.test/p');
  assert.equal((await post('/portal', { license: 'x.y' })).status, 400);

  console.log('Alle Server-Tests bestanden ✔');
  server.close(); mock.close();
})().catch(e => { console.error('TEST FEHLGESCHLAGEN:', e); process.exit(1); });
