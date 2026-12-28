// Web-Push an iPhone, Android und Windows (über die Push-Dienste von Apple, Google, Microsoft, Mozilla)
import { setVapidDetails, sendNotification, getVapidHeaders } from 'web-push';

export function createPusher({ publicKey, privateKey, subject }) {
  setVapidDetails(subject, publicKey, privateKey);
  return async function send(subscription, payload) {
    try {
      await sendNotification(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        JSON.stringify(payload),
        { TTL: 12 * 3600, urgency: 'high', timeout: 20000 },
      );
      return { ok: true };
    } catch (e) {
      const status = e.statusCode || 0;
      return { ok: false, gone: status === 404 || status === 410, status, message: String(e.body || e.message || e).slice(0, 200) };
    }
  };
}

// ---------- Kurzzeit-Ausweise ----------
// Damit die Datenbank die andere Person sofort wecken kann (Einkaufsliste, Prospekt), bekommt sie alle 3 Stunden
// fertig signierte Ausweise, je Push-Dienst einen, 20 Stunden gültig. Der private Schlüssel selbst bleibt in GitHub.
const SERVICES = [/^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
export const PASS_HOURS = 20;

export function serviceOrigin(endpoint) {
  try {
    const u = new URL(endpoint);
    return u.protocol === 'https:' && !u.port && SERVICES.some((re) => re.test(u.hostname)) ? u.origin : null;
  } catch { return null; }
}

export async function issuePasses({ db, now, cfg, log }) {
  const res = await db.from('push_subscriptions').select('endpoint');
  if (res.error) throw new Error(res.error.message);
  const origins = [...new Set((res.data || []).map((r) => serviceOrigin(r.endpoint)).filter(Boolean))];
  if (!origins.length || cfg.dryRun) return 0;
  const exp = Math.floor(now().getTime() / 1000) + PASS_HOURS * 3600;
  const rows = origins.map((origin) => ({
    origin,
    header: getVapidHeaders(origin, cfg.vapidSubject, cfg.vapidPublicKey, cfg.vapidPrivateKey, 'aes128gcm', exp).Authorization,
    expires_at: new Date(exp * 1000).toISOString(),
  }));
  const up = await db.from('push_passes').upsert(rows, { onConflict: 'origin' });
  if (up.error) throw new Error(up.error.message);
  log(`🔑 ${rows.length === 1 ? 'Ausweis' : `${rows.length} Ausweise`} für Sofort-Nachrichten erneuert.`);
  return rows.length;
}
