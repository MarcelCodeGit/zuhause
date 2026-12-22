// „Wir“ im Hintergrund-Job: Müll-Erinnerung am Vorabend, Date-Ideen am Montag (inkl. Veranstaltungen)
import { berlinToday, weekKey } from './evaluate.mjs';
import { httpsOrNull } from './serpapi.mjs';

export const WASTE = {
  rest: 'Restmüll', bio: 'Biotonne', papier: 'Papier', gelb: 'Gelber Sack', glas: 'Glas', gruen: 'Grüngut', sonder: 'Problemstoffe',
};
export const HOMES = {
  memmingen: 'Memmingen', ulm: 'Ulm', illertissen: 'Illertissen', kempten: 'Kempten', mindelheim: 'Mindelheim', biberach: 'Biberach an der Riß', kaufbeuren: 'Kaufbeuren',
};

function berlinParts(now) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Berlin', weekday: 'short', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now).map((x) => [x.type, x.value]));
  return { weekday: parts.weekday, hour: Number(parts.hour) };
}
// Der Job läuft alle 3 Std. – im Winter um 19:17, im Sommer um 20:17 Uhr liegt ein Lauf im Fenster
export function isReminderTime(now = new Date()) {
  const { hour } = berlinParts(now);
  return hour >= 18 && hour <= 22;
}
export function isDatesTime(now = new Date()) {
  const { weekday, hour } = berlinParts(now);
  return weekday === 'Mon' && hour >= 6 && hour <= 13;
}
export function tomorrowBerlin(now = new Date()) {
  const [y, m, d] = berlinToday(now).split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + 1));
  return t.toISOString().slice(0, 10);
}

// Nachricht für eine Person: nur die Müllarten, die sie eingeschaltet hat
export function buildReminder(events, prefs = {}, day = '') {
  const muell = prefs.muell || {};
  const waste = [...new Set(events.filter((e) => e.kind === 'muell' && muell[e.waste] === true).map((e) => e.waste))];
  const others = prefs.termine === true ? events.filter((e) => e.kind !== 'muell' && e.title) : [];
  if (!waste.length && !others.length) return null;
  const names = waste.map((w) => WASTE[w] || w);
  const list = (arr) => (arr.length <= 1 ? arr.join('') : `${arr.slice(0, -1).join(', ')} und ${arr[arr.length - 1]}`);
  if (waste.length) {
    const extra = others.length ? ` Außerdem: ${others.map((e) => `${e.title}${e.time ? ` (${e.time})` : ''}`).join(', ')}.` : '';
    return { title: `🗑️ Morgen: ${list(names)}`, body: `Heute Abend rausstellen.${extra}`.slice(0, 240), url: './#/wir', tag: `muell-${day}` };
  }
  return { title: `📅 Morgen: ${others[0].title}${others.length > 1 ? ` (+${others.length - 1})` : ''}`, body: others.map((e) => `${e.title}${e.time ? ` um ${e.time}` : ''}`).join(' · ').slice(0, 240), url: './#/wir', tag: `termin-${day}` };
}

// Google Events (SerpApi) → Veranstaltungen
export function parseEvents(json, limit = 6) {
  const out = [];
  for (const e of json?.events_results || []) {
    const title = String(e.title || '').trim();
    if (!title) continue;
    out.push({
      title: title.slice(0, 200),
      when_text: String(e.date?.when || e.date?.start_date || '').slice(0, 120),
      venue: String(e.venue?.name || '').slice(0, 200),
      address: (Array.isArray(e.address) ? e.address.join(', ') : String(e.address || '')).slice(0, 300),
      link: httpsOrNull(e.link)?.slice(0, 800) || null,
      thumbnail: httpsOrNull(e.thumbnail || e.image)?.slice(0, 800) || null,
    });
    if (out.length >= limit) break;
  }
  return out;
}

// ---------- Abläufe ----------
export async function sendReminders({ db, send, now, log, cfg, rows, notifyUser }) {
  const day = tomorrowBerlin(now());
  const events = rows(await db.from('calendar_events').select('household_id, kind, waste, title, time').eq('day', day));
  if (!events.length) return 0;
  const settings = rows(await db.from('user_settings').select('user_id, household_id, settings'));
  let sent = 0;
  for (const s of settings) {
    const prefs = s.settings?.push;
    if (!prefs) continue;
    const mine = events.filter((e) => e.household_id === s.household_id);
    const payload = buildReminder(mine, prefs, day);
    if (!payload) continue;
    const key = `remind:${s.user_id}:${day}`;
    if (rows(await db.from('provider_cache').select('key').eq('key', key)).length) continue;
    log(`🗑️  Erinnerung: ${payload.title}`);
    sent += await notifyUser(db, send, s.user_id, payload, log, cfg);
    if (!cfg.dryRun) rows(await db.from('provider_cache').upsert({ key, value: { sent: true }, updated_at: now().toISOString() }, { onConflict: 'key' }));
  }
  return sent;
}

export async function runDates({ db, send, now, log, cfg, rows, notifyUser, call }) {
  const week = weekKey(now());
  const households = rows(await db.from('households').select('id, settings'));
  for (const hh of households) {
    const key = `dates:${hh.id}:${week}`;
    if (rows(await db.from('provider_cache').select('key').eq('key', key)).length) continue;
    const home = HOMES[hh.settings?.dates?.home] || HOMES.memmingen;
    // Veranstaltungen: 1 Suche pro Woche und Haushalt (zählt zum Gratis-Kontingent)
    let events = [];
    if (cfg.serpApiKey && hh.settings?.dates?.events !== false) {
      try {
        const { json } = await call({ engine: 'google_events', q: `Veranstaltungen ${home}`, hl: 'de', gl: 'de', htichips: 'date:week' });
        events = parseEvents(json);
      } catch (e) {
        log(`🎟️  Veranstaltungen übersprungen: ${e.message}`);
      }
    }
    if (!cfg.dryRun) {
      rows(await db.from('date_events').delete().eq('household_id', hh.id));
      if (events.length) rows(await db.from('date_events').insert(events.map((e) => ({ ...e, household_id: hh.id, week }))));
    }
    log(`💞 Date-Ideen KW ${week.slice(-2)}: ${events.length} Veranstaltungen ab ${home}.`);
    // Push an alle, die es eingeschaltet haben
    const users = rows(await db.from('user_settings').select('user_id, household_id, settings').eq('household_id', hh.id))
      .filter((s) => s.settings?.push?.dates === true);
    for (const u of users) {
      await notifyUser(db, send, u.user_id, {
        title: '💞 10 neue Date-Ideen',
        body: events.length ? `Für diese Woche – plus ${events.length} Veranstaltungen rund um ${home}.` : `Frische Vorschläge für diese Woche rund um ${home}.`,
        url: './#/wir?tab=dates', tag: `dates-${week}`,
      }, log, cfg);
    }
    if (!cfg.dryRun) rows(await db.from('provider_cache').upsert({ key, value: { events: events.length }, updated_at: now().toISOString() }, { onConflict: 'key' }));
  }
}
