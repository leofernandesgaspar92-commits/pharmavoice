// PharmaVoice Pro – Lizenz-Server (Stripe)
// Ohne Abhängigkeiten (Node 18+). Erstellt Stripe-Checkout-Sitzungen, prüft Zahlungen
// und stellt signierte Pro-Lizenzen aus, die die App offline prüft.
//
// Umgebungsvariablen (nur auf dem Server, NIE in App oder Repo):
//   STRIPE_SECRET_KEY      sk_live_… bzw. sk_test_…
//   PRICE_MONTHLY          price_…  (Abo monatlich)
//   PRICE_YEARLY           price_…  (Abo jährlich)
//   LICENSE_PRIVATE_KEY    ECDSA-P256-Schlüssel (PEM, PKCS8) – siehe keygen.js
//   APP_URL                https://leofernandesgaspar92-commits.github.io/pharmavoice/
//   ALLOWED_ORIGINS        kommagetrennt, z. B. https://leofernandesgaspar92-commits.github.io
//   TERMS_REQUIRED         "1" = Zustimmung zu AGB im Checkout verlangen (AGB-URL im Stripe-Dashboard)
//   TERMS_URL              Link zu agb.html (wird im Zustimmungstext verlinkt)
//   PORT                   (vom Hoster gesetzt)
'use strict';
const http = require('http');
const crypto = require('crypto');
const { createEngpassService } = require('./engpass');

const ENV = process.env;
const STRIPE = ENV.STRIPE_API_BASE || 'https://api.stripe.com';
const GRACE_SECONDS = 3 * 24 * 3600;   // Kulanz nach Periodenende (Zahlungsverzug)

// ── Stripe-API (form-encoded, wie von Stripe verlangt) ──
function formEncode(obj, prefix, out = []) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') formEncode(v, key, out);
    else out.push(encodeURIComponent(key) + '=' + encodeURIComponent(String(v)));
  }
  return out.join('&');
}
async function stripe(method, path, params) {
  const url = STRIPE + path + (method === 'GET' && params ? '?' + formEncode(params) : '');
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: 'Bearer ' + ENV.STRIPE_SECRET_KEY,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: method === 'GET' ? undefined : formEncode(params || {}),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error((data.error && data.error.message) || 'Stripe-Fehler');
    err.status = res.status >= 500 ? 502 : 400;
    throw err;
  }
  return data;
}

// ── Lizenz: base64url(payload).base64url(ECDSA-P256-SHA256 im P1363-Format) ──
const b64u = (buf) => Buffer.from(buf).toString('base64url');
function signLicense(payload) {
  const body = b64u(JSON.stringify(payload));
  const sig = crypto.sign('sha256', Buffer.from(body), {
    key: ENV.LICENSE_PRIVATE_KEY, dsaEncoding: 'ieee-p1363',
  });
  return body + '.' + b64u(sig);
}
function readLicense(token) {
  const [body, sig] = String(token || '').split('.');
  if (!body || !sig) return null;
  const pub = crypto.createPublicKey(ENV.LICENSE_PRIVATE_KEY);
  const ok = crypto.verify('sha256', Buffer.from(body), { key: pub, dsaEncoding: 'ieee-p1363' },
    Buffer.from(sig, 'base64url'));
  if (!ok) return null;
  try { return JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch (e) { return null; }
}

// Periodenende: ältere API-Versionen am Abo, neuere an den Abo-Positionen
function periodEnd(sub) {
  if (sub.current_period_end) return sub.current_period_end;
  const item = sub.items && sub.items.data && sub.items.data[0];
  return (item && item.current_period_end) || 0;
}
function licenseFor(sub) {
  const active = ['active', 'trialing', 'past_due'].includes(sub.status);
  if (!active) return null;
  const item = sub.items && sub.items.data && sub.items.data[0];
  const price = item && item.price && item.price.id;
  return signLicense({
    v: 1,
    sub: sub.id,
    cus: typeof sub.customer === 'string' ? sub.customer : sub.customer && sub.customer.id,
    plan: price === ENV.PRICE_YEARLY ? 'yearly' : 'monthly',
    exp: periodEnd(sub) + GRACE_SECONDS,
  });
}

// ── Lieferengpässe (BASG) ──
const engpass = createEngpassService({ urls: ENV.BASG_URLS ? ENV.BASG_URLS.split(',') : undefined });

// ── Endpunkte ──
const routes = {
  async 'GET /engpaesse'() { return engpass.payload(); },

  async 'POST /checkout'(body) {
    const price = body.plan === 'yearly' ? ENV.PRICE_YEARLY : ENV.PRICE_MONTHLY;
    if (!price) throw Object.assign(new Error('Plan nicht konfiguriert'), { status: 400 });
    const base = ENV.APP_URL;
    const lang = /^[a-z]{2}$/.test(body.lang || '') ? body.lang : 'auto';
    const s = await stripe('POST', '/v1/checkout/sessions', {
      mode: 'subscription',
      line_items: { 0: { price, quantity: 1 } },
      success_url: base + (base.includes('?') ? '&' : '?') + 'pro_session={CHECKOUT_SESSION_ID}',
      cancel_url: base,
      allow_promotion_codes: 'true',
      locale: lang,
      consent_collection: ENV.TERMS_REQUIRED === '1' ? { terms_of_service: 'required' } : undefined,
      // Digitale Inhalte (FAGG): ausdrückliche Zustimmung zum sofortigen Beginn + Kenntnis vom Verlust des Widerrufsrechts
      custom_text: ENV.TERMS_REQUIRED === '1' && ENV.TERMS_URL ? { terms_of_service_acceptance: { message:
        `Ich stimme den [AGB](${ENV.TERMS_URL}) zu und verlange ausdrücklich, dass PharmaVoice Pro sofort freigeschaltet wird. ` +
        'Mir ist bekannt, dass ich dadurch mein Widerrufsrecht verliere.' } } : undefined,
    });
    return { url: s.url };
  },

  async 'POST /verify'(body) {
    if (!/^cs_[A-Za-z0-9_]+$/.test(body.session_id || '')) throw Object.assign(new Error('Ungültige Sitzung'), { status: 400 });
    const s = await stripe('GET', '/v1/checkout/sessions/' + body.session_id, { expand: { 0: 'subscription' } });
    if (s.status !== 'complete' || !s.subscription || typeof s.subscription !== 'object') return { active: false };
    const license = licenseFor(s.subscription);
    return license ? { active: true, license } : { active: false };
  },

  async 'POST /refresh'(body) {
    const lic = readLicense(body.license);
    if (!lic || !/^sub_/.test(lic.sub || '')) return { active: false };
    const sub = await stripe('GET', '/v1/subscriptions/' + lic.sub);
    const license = licenseFor(sub);
    return license ? { active: true, license } : { active: false };
  },

  async 'POST /portal'(body) {
    const lic = readLicense(body.license);
    if (!lic || !lic.cus) throw Object.assign(new Error('Keine gültige Lizenz'), { status: 400 });
    const p = await stripe('POST', '/v1/billing_portal/sessions', { customer: lic.cus, return_url: ENV.APP_URL });
    return { url: p.url };
  },

  // stripe_key: nur ob ein echter Schlüssel hinterlegt ist (nie der Wert selbst)
  async 'GET /health'() { return { ok: true, stripe_key: /^(sk|rk)_(live|test)_/.test(ENV.STRIPE_SECRET_KEY || '') }; },
};

function corsHeaders(origin) {
  const allowed = (ENV.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean)
    .concat(['capacitor://localhost', 'https://localhost', 'http://localhost']);
  const h = { 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' };
  if (origin && allowed.includes(origin)) h['Access-Control-Allow-Origin'] = origin;
  return h;
}

const server = http.createServer(async (req, res) => {
  const cors = corsHeaders(req.headers.origin);
  const send = (status, obj) => { res.writeHead(status, { 'Content-Type': 'application/json', ...(req.method === 'GET' && req.url.startsWith('/engpaesse') ? { 'Cache-Control': 'public, max-age=900' } : {}), ...cors }); res.end(JSON.stringify(obj)); };
  if (req.method === 'OPTIONS') { res.writeHead(204, cors); return res.end(); }
  const route = routes[req.method + ' ' + req.url.split('?')[0]];
  if (!route) return send(404, { error: 'Nicht gefunden' });
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 10000) return send(413, { error: 'Zu groß' }); }
  let body = {};
  try { body = raw ? JSON.parse(raw) : {}; } catch (e) { return send(400, { error: 'Ungültiges JSON' }); }
  try { send(200, await route(body)); }
  catch (e) { send(e.status || 500, { error: e.status ? e.message : 'Serverfehler' }); if (!e.status) console.error(e); }
});

if (require.main === module) {
  for (const k of ['STRIPE_SECRET_KEY', 'PRICE_MONTHLY', 'LICENSE_PRIVATE_KEY', 'APP_URL']) {
    if (!ENV[k]) { console.error('Fehlende Umgebungsvariable: ' + k); process.exit(1); }
  }
  server.listen(ENV.PORT || 8787, () => console.log('PharmaVoice-Lizenzserver läuft auf Port ' + (ENV.PORT || 8787)));
}
module.exports = { server, signLicense, readLicense };
