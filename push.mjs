// Web-Push an iPhone, Android und Windows (über die Push-Dienste von Apple, Google, Microsoft, Mozilla)
import { setVapidDetails, sendNotification } from 'web-push';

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
