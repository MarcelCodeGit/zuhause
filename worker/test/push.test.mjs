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

test('Kurzzeit-Ausweise: je Push-Dienst einer, gültig signiert, keine fremden Adressen', async () => {
  const { fakeDb } = await import('./helpers.mjs');
  const { issuePasses, serviceOrigin } = await import('../src/push.mjs');
  const { publicKey, privateKey } = await keysLikeVapidPage();
  const db = fakeDb({ push_subscriptions: [
    { endpoint: 'https://fcm.googleapis.com/fcm/send/abc' }, { endpoint: 'https://fcm.googleapis.com/wp/def' },
    { endpoint: 'https://web.push.apple.com/xyz' }, { endpoint: 'https://wns2-par02p.notify.windows.com/w/?token=1' },
    { endpoint: 'https://boese.example.com/fcm.googleapis.com' }, { endpoint: 'https://fcm.googleapis.com.example.com/x' },
  ] });
  const now = () => new Date();
  const n = await issuePasses({ db, now, cfg: { vapidPublicKey: publicKey, vapidPrivateKey: privateKey, vapidSubject: 'https://max.github.io/zuhause/' }, log() {} });
  assert.equal(n, 3);
  assert.deepEqual(db.tables.push_passes.map((p) => p.origin).sort(), ['https://fcm.googleapis.com', 'https://web.push.apple.com', 'https://wns2-par02p.notify.windows.com']);
  const pass = db.tables.push_passes.find((p) => p.origin === 'https://fcm.googleapis.com');
  const [, jwt, key] = pass.header.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(key, publicKey);
  const [head, body, sig] = jwt.split('.');
  const claims = JSON.parse(Buffer.from(body, 'base64url').toString());
  assert.equal(claims.aud, 'https://fcm.googleapis.com');
  assert.ok(claims.exp - Date.now() / 1000 < 24 * 3600 && claims.exp - Date.now() / 1000 > 19 * 3600);
  const pub = await crypto.subtle.importKey('raw', Buffer.from(publicKey, 'base64url'), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, Buffer.from(sig, 'base64url'), Buffer.from(`${head}.${body}`)));
  assert.equal(serviceOrigin('http://fcm.googleapis.com/x'), null);
  assert.equal(serviceOrigin('https://fcm.googleapis.com:8443/x'), null);
});
