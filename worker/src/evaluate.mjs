// Entscheidungen des Preiswächters – ohne Netzwerk, damit sie leicht zu testen sind.
import { money, dayRange } from './serpapi.mjs';

const KIND_EMOJI = { flight: '✈️', hotel: '🏨', rental: '🏡', villa: '🏝️', explore: '🌍' };
export const FURTHER_DROP = 0.97; // erneut melden, wenn der Preis nochmal ≥ 3 % fällt
export const NEW_LOW_DROP = 0.98; // "neuer Tiefstpreis" erst ab 2 % unter dem bisherigen Bestpreis

// Heutiges Datum in Deutschland als "YYYY-MM-DD"
export function berlinToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin' }).format(now);
}

// Monat für den Suchen-Zähler (UTC, genau wie in der App)
export function monthKey(now = new Date()) {
  return now.toISOString().slice(0, 7);
}

export function startOfNextMonth(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 30)).toISOString();
}

// Reisedatum vorbei (oder heute)? "Überall hin" läuft bis zum Ende des gewählten Monats.
export function isExpired(watch, now = new Date()) {
  const p = watch.params || {};
  if (watch.kind === 'explore') return Boolean(p.until) && p.until < berlinToday(now);
  if (watch.kind === 'flight' && p.flex) return !p.flex.end || p.flex.end <= berlinToday(now);
  const start = watch.kind === 'flight' ? p.outbound : p.checkin;
  return !start || start <= berlinToday(now);
}

// Neuer Preis → was wird gespeichert, wird benachrichtigt?
export function decide(watch, price, now = new Date()) {
  const threshold = Number(watch.threshold);
  const hours = Number(watch.check_every_hours) || 24;
  const patch = {
    last_checked_at: now.toISOString(),
    next_check_at: new Date(now.getTime() + hours * 3600e3).toISOString(),
    last_price: price,
    last_error: null,
  };
  const previousBest = watch.best_price == null ? null : Number(watch.best_price);
  if (price != null) {
    patch.best_price = previousBest == null ? price : Math.min(previousBest, price);
  }
  const below = price != null && price <= threshold;
  const lastNotified = watch.last_notified_price == null ? null : Number(watch.last_notified_price);
  let notify = false;
  let again = false;
  let low = false;
  if (below) {
    if (lastNotified == null) notify = true;
    else if (price <= lastNotified * FURTHER_DROP) { notify = true; again = true; }
    if (notify) patch.last_notified_price = price;
  } else if (price != null) {
    patch.last_notified_price = null; // wieder über der Schwelle → nächstes Unterschreiten wird gemeldet
    // Auf Wunsch: auch über der Schwelle melden, wenn es einen neuen Tiefstpreis gibt
    if (watch.params?.alert_low && previousBest != null && price <= previousBest * NEW_LOW_DROP) {
      notify = true;
      low = true;
    }
  }
  return { patch, notify, again, below, low, previousBest };
}

export function buildNotification(watch, result, { again = false, low = false, previousBest = null, sourceLabel = '', via = '' } = {}) {
  const currency = watch.currency || 'EUR';
  const emoji = low ? '📉' : KIND_EMOJI[watch.kind] || '🔔';
  // Flüge: Preis pro Person, wie auf den Vergleichsportalen
  const people = watch.kind === 'flight' ? Math.max(1, (Number(watch.params?.adults) || 1) + (Number(watch.params?.children) || 0)) : 1;
  const each = (v) => money(people > 1 ? Math.round(Number(v) / people) : Number(v), currency);
  const price = `${each(result.price)}${people > 1 ? ' pro Person' : ''}`;
  const threshold = each(watch.threshold);
  const viaText = via ? (via === 'direkt beim Anbieter' ? ' (direkt beim Anbieter)' : ` über ${via}`) : '';
  let body;
  if (watch.kind === 'explore') {
    const under = (result.destinations || []).filter((d) => d.price <= Number(watch.threshold));
    const list = (under.length ? under : (result.destinations || []).slice(0, 1))
      .slice(0, 4).map((d) => `${d.name} ${money(d.price, currency)}`).join(', ');
    body = low
      ? `Neuer Tiefstpreis (vorher ${money(previousBest, currency)}): ${list}. Eure Schwelle: ${threshold}.`
      : `${again ? 'Noch günstiger! ' : ''}${under.length === 1 ? '1 Ziel' : `${under.length} Ziele`} unter ${threshold}: ${list}.`;
  } else {
    const where = (sourceLabel
      ? ` Bei ${sourceLabel}${viaText}${result.title ? `: ${result.title}` : ''}`
      : (result.title ? ` ${result.title}` : ''))
      + (watch.params?.flex && result.trip?.o ? ` · Termin ${dayRange(result.trip.o, result.trip.r)}` : result.best?.o ? ` · Termin ${dayRange(result.best.o, result.best.r)}` : '')
      + ({ free: ' · Koffer inklusive', fee: ' · inkl. Koffer', none: ' · ohne Koffer', unknown: ' · Kofferpreis unbekannt' }[result.bag?.state] || '');
    body = low
      ? `Neuer Tiefstpreis – vorher ${each(previousBest)}, eure Schwelle liegt bei ${threshold}.${where}`
      : `${again ? 'Noch günstiger! ' : ''}Unter eurer Schwelle von ${threshold}.${where}`;
  }
  const what = watch.kind === 'explore' && result.title ? ` ${String(result.title).split(',')[0]}` : '';
  return {
    title: `${emoji} ${watch.title}:${what} ${price}`.slice(0, 120),
    body: body.slice(0, 240),
    url: `./#/reisen?watch=${watch.id}`,
    tag: `watch-${watch.id}`,
  };
}

// Ein Ziel der Bucket List taucht bei „Überall hin“ auf. Preis wie überall pro Person
export function buildGoalNotification(goal, watch) {
  const people = Math.max(1, (Number(watch.params?.adults) || 1) + (Number(watch.params?.children) || 0));
  const price = money(people > 1 ? Math.round(goal.price / people) : goal.price, watch.currency || 'EUR');
  return {
    title: `🌟 Bucket List: ${goal.name} ab ${price}${people > 1 ? ' pro Person' : ''}`.slice(0, 120),
    body: `Passt zu „${goal.title}“${goal.start ? `, ${dayRange(goal.start, goal.end)}` : ''}. Gefunden mit „Überall hin“.`.slice(0, 240),
    url: './#/wir?tab=bucket',
    tag: `bucket-${goal.id}`,
  };
}

// ---------- Wochenrückblick (sonntags ab 17 Uhr deutscher Zeit) ----------
function berlinParts(now) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((x) => [x.type, x.value]));
  return { weekday: parts.weekday, hour: Number(parts.hour) };
}
export function isDigestTime(now = new Date()) {
  const { weekday, hour } = berlinParts(now);
  return weekday === 'Sun' && hour >= 17;
}
// Kalenderwoche (ISO) als "2026-W51" – dient als Merker, damit pro Woche nur einmal gesendet wird
export function weekKey(now = new Date()) {
  const [y, m, d] = berlinToday(now).split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const year = date.getUTCFullYear();
  const week = Math.ceil(((date - Date.UTC(year, 0, 1)) / 86400000 + 1) / 7);
  return `${year}-W${String(week).padStart(2, '0')}`;
}
// Preise der Woche zusammenfassen. points: [{ watch_id, price, checked_at }] der letzten ~8 Tage
export function buildDigest(watches, points, now = new Date()) {
  const active = watches.filter((w) => w.active && w.last_price != null);
  if (!active.length) return null;
  const weekAgo = now.getTime() - 6.5 * 86400000;
  const lines = active
    .map((w) => {
      const mine = points.filter((p) => p.watch_id === w.id && p.price != null)
        .sort((a, b) => String(a.checked_at).localeCompare(String(b.checked_at)));
      const before = [...mine].reverse().find((p) => Date.parse(p.checked_at) <= weekAgo) || mine[0];
      const price = Number(w.last_price);
      const delta = before ? Math.round(price - Number(before.price)) : 0;
      const below = price <= Number(w.threshold);
      const change = delta ? ` (${delta < 0 ? '−' : '+'}${money(Math.abs(delta), w.currency || 'EUR')})` : '';
      return { below, delta, text: `${w.title} ${money(price, w.currency || 'EUR')}${change}${below ? ' ✓' : ''}` };
    })
    .sort((a, b) => (b.below - a.below) || (a.delta - b.delta));
  const deals = lines.filter((l) => l.below).length;
  const cheaper = lines.filter((l) => l.delta < 0).length;
  const lead = deals
    ? `${deals} unter eurer Schwelle. `
    : cheaper ? `${cheaper} ${cheaper === 1 ? 'Preis ist' : 'Preise sind'} gefallen. ` : 'Kaum Bewegung diese Woche. ';
  let body = lead;
  for (const [i, l] of lines.entries()) {
    const next = `${i ? ' · ' : ''}${l.text}`;
    if ((body + next).length > 230) { body += ' …'; break; }
    body += next;
  }
  return {
    title: `📊 Wochenrückblick: ${active.length} Preiswächter`,
    body,
    url: './#/reisen',
    tag: 'weekly-digest',
  };
}

export function readConfig(env) {
  const cfg = {
    supabaseUrl: (env.SUPABASE_URL || '').trim().replace(/\/+$/, ''),
    // Schlüssel enthalten nie Leerzeichen – beim Kopieren mitgerutschte Zeilenumbrüche werden entfernt
    secretKey: (env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY || '').replace(/\s+/g, ''),
    serpApiKey: (env.SERPAPI_KEY || '').replace(/\s+/g, ''),
    vapidPublicKey: (env.VAPID_PUBLIC_KEY || '').replace(/\s+/g, ''),
    vapidPrivateKey: (env.VAPID_PRIVATE_KEY || '').replace(/\s+/g, ''),
    vapidSubject: (env.VAPID_SUBJECT || env.APP_URL || 'https://github.com').trim(),
    appUrl: (env.APP_URL || '').trim(),
    monthlyLimit: positiveInt(env.MONTHLY_SEARCH_LIMIT, 240),
    maxPerRun: positiveInt(env.MAX_SEARCHES_PER_RUN, 20),
    testPush: /^(1|true|yes)$/i.test(String(env.TEST_PUSH || '')),
    dryRun: /^(1|true|yes)$/i.test(String(env.DRY_RUN || '')),
  };
  const missing = [];
  if (!cfg.supabaseUrl) missing.push('SUPABASE_URL');
  if (!cfg.secretKey) missing.push('SUPABASE_SECRET_KEY');
  if (!cfg.vapidPublicKey) missing.push('VAPID_PUBLIC_KEY');
  if (!cfg.vapidPrivateKey) missing.push('VAPID_PRIVATE_KEY');
  if (!cfg.serpApiKey && !cfg.testPush) missing.push('SERPAPI_KEY');
  if (missing.length) {
    throw new Error(`Es fehlen GitHub-Secrets: ${missing.join(', ')}. (Repository → Settings → Secrets and variables → Actions)`);
  }
  if (!/^https:\/\//.test(cfg.supabaseUrl)) throw new Error('SUPABASE_URL muss mit https:// beginnen.');
  if (/^sb_publishable_/.test(cfg.secretKey)) {
    throw new Error('SUPABASE_SECRET_KEY enthält den Publishable Key. Hier gehört der Secret Key (beginnt mit "sb_secret_") hin.');
  }
  return cfg;
}

function positiveInt(value, fallback) {
  const n = parseInt(value, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
