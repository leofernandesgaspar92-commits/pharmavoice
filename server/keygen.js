// Erzeugt das Schlüsselpaar für Pro-Lizenzen.
// Privater Schlüssel → nur als Umgebungsvariable LICENSE_PRIVATE_KEY auf dem Server.
// Öffentlicher Schlüssel (JWK) → in die App (PRO_PUBLIC_KEY in www/index.html).
'use strict';
const crypto = require('crypto');
const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
console.log('=== LICENSE_PRIVATE_KEY (GEHEIM, nur auf den Server) ===');
console.log(privateKey.export({ type: 'pkcs8', format: 'pem' }));
console.log('=== PRO_PUBLIC_KEY (in die App eintragen) ===');
const jwk = publicKey.export({ format: 'jwk' });
console.log(JSON.stringify({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }));
