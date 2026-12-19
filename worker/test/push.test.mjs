// Prüft, dass Schlüssel aus docs/tools/vapid.html zu web-push passen und eine
// Nachricht so verschlüsselt wird, dass ein Gerät sie wieder entschlüsseln kann.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createECDH, randomBytes } from 'node:crypto';
import { setVapidDetails, generateRequestDetails } from 'web-push';
import ece from 'http_ece';

const b64url = (buf) => Buffer.from(buf).toString('base64url');

async function keysLikeVapidPage() {
  // genau wie docs/tools/vapid.html (WebCrypto)
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const raw = await crypto.subtle.exportKey('raw', pair.publicKey);
  const jwk = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return { publicKey: b64url(raw), privateKey: jwk.d };
}

test('Schlüssel aus vapid.html werden von web-push akzeptiert und verschlüsseln korrekt', async () => {
  const { publicKey, privateKey } = await keysLikeVapidPage();
  assert.equal(Buffer.from(publicKey, 'base64url').length, 65);
  assert.equal(Buffer.from(privateKey, 'base64url').length, 32);
  setVapidDetails('https://max.github.io/zuhause/', publicKey, privateKey);

  // Ein "Gerät" mit eigenem Schlüsselpaar, wie es der Browser beim Abonnieren erzeugt
  const device = createECDH('prime256v1');
  device.generateKeys();
  const authSecret = randomBytes(16);
  const subscription = {
    endpoint: 'https://web.push.apple.com/QGuQyavXutnMH_test',
    keys: { p256dh: b64url(device.getPublicKey()), auth: b64url(authSecret) },
  };
  const payload = JSON.stringify({ title: '✈️ FRA → PMI: 189 €', body: 'Unter eurer Schwelle von 200 €.' });
  const req = generateRequestDetails(subscription, payload, { TTL: 3600, urgency: 'high' });

  assert.equal(req.endpoint, subscription.endpoint);
  assert.equal(req.headers['Content-Encoding'], 'aes128gcm');
  assert.equal(req.headers.Urgency, 'high');
  assert.match(req.headers.Authorization, /^vapid t=[\w-]+\.[\w-]+\.[\w-]+, k=/);
  assert.ok(req.headers.Authorization.includes(publicKey));

  // Das Gerät entschlüsselt
  const plain = ece.decrypt(req.body, { version: 'aes128gcm', privateKey: device, authSecret: b64url(authSecret) });
  assert.equal(plain.toString('utf8'), payload);

  // Der Token ist für Apples Push-Server ausgestellt
  const jwt = req.headers.Authorization.match(/t=([^,]+)/)[1];
  const claims = JSON.parse(Buffer.from(jwt.split('.')[1], 'base64url').toString());
  assert.equal(claims.aud, 'https://web.push.apple.com');
  assert.equal(claims.sub, 'https://max.github.io/zuhause/');
});
