// Push-Benachrichtigungen und Zahl am App-Symbol
import { deviceLabel, isIOS, isStandalone } from './ui.js';

// Was geht auf diesem Gerät?
//  'ok'           – kann eingeschaltet werden
//  'ios-install'  – iPhone/iPad: erst zum Home-Bildschirm hinzufügen
//  'unsupported'  – Browser kann es nicht
//  'not-configured' – vapidPublicKey fehlt in config.js
export function pushAvailability(config) {
  if (!('serviceWorker' in navigator)) return 'unsupported';
  if (isIOS() && !isStandalone()) return 'ios-install';
  if (!('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (!config.vapidPublicKey) return 'not-configured';
  return 'ok';
}

export async function getPushState(config) {
  const availability = pushAvailability(config);
  if (availability !== 'ok') return availability;
  if (Notification.permission === 'denied') return 'denied';
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'enabled' : 'off';
}

export async function enablePush(backend, household, config) {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error(permission === 'denied'
      ? 'Benachrichtigungen sind blockiert. Bitte in den Einstellungen des Geräts/Browsers erlauben.'
      : 'Benachrichtigungen wurden nicht erlaubt.');
  }
  const reg = await navigator.serviceWorker.ready;
  const key = urlBase64ToUint8Array(config.vapidPublicKey);
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub.options?.applicationServerKey, key)) {
    await sub.unsubscribe(); // Schlüssel wurde geändert
    sub = null;
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const json = sub.toJSON();
  await backend.upsert('push_subscriptions', [{
    endpoint: json.endpoint,
    household_id: household.id,
    p256dh: json.keys.p256dh,
    auth: json.keys.auth,
    device: deviceLabel(),
  }], { onConflict: 'endpoint' });
  return sub;
}

export async function disablePush(backend) {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  const endpoint = sub.endpoint;
  await sub.unsubscribe();
  await backend.remove('push_subscriptions', { endpoint }).catch(() => {});
}

// Zeigt eine Benachrichtigung direkt auf diesem Gerät (ohne Server) – zum Testen
export async function localTestNotification(appName) {
  const reg = await navigator.serviceWorker.ready;
  await reg.showNotification(appName, {
    body: 'So sehen Benachrichtigungen aus. 👋',
    icon: 'icons/icon-192.png',
    badge: 'icons/badge-96.png',
    tag: 'test',
  });
}

// ---------- Zahl am App-Symbol (iPhone, Windows, Mac; Android zeigt nur einen Punkt) ----------
let lastBadge = -1;
export function setAppBadge(count) {
  if (!('setAppBadge' in navigator) || count === lastBadge) return;
  lastBadge = count;
  const p = count > 0 ? navigator.setAppBadge(count) : navigator.clearAppBadge();
  p?.catch?.(() => {});
}

// ---------- Hilfsfunktionen ----------
export function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function sameKey(a, b) {
  if (!a) return true; // unbekannt → nicht unnötig neu abonnieren
  const x = new Uint8Array(a);
  if (x.length !== b.length) return false;
  return x.every((v, i) => v === b[i]);
}
