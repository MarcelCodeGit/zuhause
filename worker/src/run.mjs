// Preiswächter – ein Durchlauf. Wird von GitHub Actions alle 3 Stunden gestartet
// (.github/workflows/preiswaechter.yml). Lokal testen: siehe README.
import { pathToFileURL } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { callSerpApi, ProviderError, BudgetError } from './serpapi.mjs';
import { SOURCES, sourcesFor } from './sources/index.mjs';
import { bagInfo } from './sources/bags.mjs';
import {
  decide, isExpired, buildNotification, buildGoalNotification, monthKey, startOfNextMonth, readConfig, isDigestTime, weekKey, buildDigest,
} from './evaluate.mjs';
import { createPusher, issuePasses } from './push.mjs';
import { isReminderTime, isDatesTime, sendReminders, runDates } from './wir.mjs';
import { runLearn } from './learn.mjs';
import { runLeaflets } from './prospekt.mjs';
import { goalHits, newHits } from '../../docs/js/modules/travel/goals.js';

export async function main({
  env = process.env,
  db: injectedDb,
  fetchImpl = fetch,
  send: injectedSend,
  now = () => new Date(),
  log = console.log,
} = {}) {
  const cfg = readConfig(env);
  const db = injectedDb || createClient(cfg.supabaseUrl, cfg.secretKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const send = injectedSend || createPusher({ publicKey: cfg.vapidPublicKey, privateKey: cfg.vapidPrivateKey, subject: cfg.vapidSubject });

  if (cfg.testPush) return sendTestPush(db, send, log);

  // Zuerst, damit Nachrichten der Einkaufsliste auch bei einem Fehler weiter unten funktionieren
  try { await issuePasses({ db, now, cfg, log }); } catch (e) { log(`⚠️  Sofort-Nachrichten übersprungen: ${e.message} (Tipp: supabase/schema.sql nach Updates erneut ausführen)`); }

  // Prospekt vor den Preisen: braucht kein SerpApi und soll samstags vor 8 Uhr fertig sein
  try { await runLeaflets({ db, send, now, log, cfg, rows, notifyUser, fetchImpl }); } catch (e) { log(`⚠️  Prospekt übersprungen: ${e.message} (Tipp: supabase/schema.sql nach Updates erneut ausführen)`); }

  const code = await checkWatches({ cfg, db, fetchImpl, send, now, log });
  // Sonntags ab 17 Uhr: Wochenrückblick für Haushalte, die ihn eingeschaltet haben
  if (isDigestTime(now())) {
    try {
      await sendDigests({ cfg, db, send, now, log });
    } catch (e) {
      log(`⚠️  Wochenrückblick übersprungen: ${e.message} (Tipp: supabase/schema.sql nach Updates erneut ausführen)`);
    }
  }
  // „Wir“: Müll-Erinnerung am Vorabend, montags Date-Ideen
  const helpers = { db, send, now, log, cfg, rows, notifyUser };
  if (isReminderTime(now())) {
    try { await sendReminders(helpers); } catch (e) { log(`⚠️  Erinnerungen übersprungen: ${e.message} (Tipp: supabase/schema.sql nach Updates erneut ausführen)`); }
  }
  if (isDatesTime(now())) {
    try { await runDates({ ...helpers, call: budgetedCall({ cfg, db, fetchImpl, now }) }); } catch (e) { log(`⚠️  Date-Ideen übersprungen: ${e.message}`); }
    try { await runLearn(helpers); } catch (e) { log(`⚠️  Lern-Erinnerung übersprungen: ${e.message} (Tipp: supabase/schema.sql nach Updates erneut ausführen)`); }
  }
  return code;
}

async function checkWatches({ cfg, db, fetchImpl, send, now, log }) {
  const started = now();
  const due = rows(await db.from('travel_watches').select('*')
    .eq('active', true)
    .lte('next_check_at', started.toISOString())
    .order('next_check_at', { ascending: true })
    .limit(cfg.maxPerRun));
  log(`🔎 ${due.length} Preiswächter sind dran.`);
  if (!due.length) return 0;

  // Jede Anfrage an SerpApi läuft hierüber: zählt das Monatsbudget mit
  const month = monthKey(started);
  const budget = { used: rows(await db.from('api_usage').select('searches').eq('month', month))[0]?.searches ?? 0 };
  const ctx = {
    now: () => now().getTime(),
    cache: dbCache(db, cfg),
    async call(params) {
      if (budget.used >= cfg.monthlyLimit) throw new BudgetError();
      const res = await callSerpApi(params, { apiKey: cfg.serpApiKey, fetchImpl });
      budget.used = await bumpUsage(db, month, budget.used, cfg);
      return res;
    },
  };

  const stats = { checked: 0, notified: 0, pushes: 0, errors: 0, expired: 0 };
  let fatal = null;
  let stop = null; // 'budget' | 'quota'

  for (let i = 0; i < due.length && !stop && !fatal; i++) {
    const watch = due[i];
    const label = `„${watch.title}“`;

    if (isExpired(watch, now())) {
      await update(db, watch.id, { active: false, last_error: 'Reisedatum ist vorbei – Wächter pausiert.' }, cfg);
      stats.expired++;
      log(`⏹️  ${label}: Reisedatum vorbei → pausiert.`);
      continue;
    }

    // Alle gewählten Quellen abfragen
    const results = [];
    ctx.flexBest = null;
    ctx.flexTop = null;
    ctx.google = null;
    for (const id of sourcesFor(watch)) {
      const source = SOURCES[id];
      try {
        const r = await source.search(watch, ctx);
        results.push({ source: id, label: source.label, ...r });
      } catch (e) {
        if (e instanceof BudgetError) { stop = 'budget'; break; }
        const err = e instanceof ProviderError ? e : new ProviderError(e.message || String(e), { retry: true });
        if (err.quota) { stop = 'quota'; break; }
        if (err.fatal) { fatal = err; break; }
        stats.errors++;
        results.push({ source: id, label: source.label, price: null, error: err.message, retry: err.retry });
        log(`⚠️  ${label} · ${source.label}: ${err.message}`);
      }
    }

    const answered = results.filter((r) => !r.error);
    if (!answered.length) {
      // Keine Quelle hat geantwortet (oder Budget/Schlüssel-Problem vor der ersten Antwort)
      if (stop) break;
      const message = fatal ? fatal.message : results.map((r) => `${r.label}: ${r.error}`).join(' · ') || 'Suche fehlgeschlagen';
      const retry = !fatal && results.some((r) => r.retry);
      await update(db, watch.id, {
        last_error: message.slice(0, 300),
        last_checked_at: now().toISOString(),
        next_check_at: new Date(now().getTime() + (retry ? 3 : Number(watch.check_every_hours) || 24) * 3600e3).toISOString(),
      }, cfg);
      continue;
    }

    stats.checked++;
    // Preise „nur zum Vergleich“ (Skyscanner ohne Gepäckgebühren) lösen keinen Alarm aus
    const best = answered.filter((r) => r.price != null && !r.info).sort((a, b) => a.price - b.price)[0] || null;
    // Koffer: Preis einmal bei Google nachfragen und auf den Gesamtpreis rechnen
    let bag = null;
    let total = best ? best.price : null;
    if (best && watch.kind === 'flight' && watch.params?.checked > 0) {
      try { bag = await bagInfo(watch, best.trip, ctx); } catch (e) { log(`   Kofferpreis nicht abrufbar: ${e.message}`); bag = { state: 'unknown' }; }
      bag.count = Number(watch.params.checked);
      if (bag.state === 'fee') total = Math.round((total + bag.fee * bag.count) * 100) / 100;
    }
    // „Überall hin“: Ist ein Ziel der Bucket List dabei? Kostet keine zusätzliche Suche
    let goals = null;
    if (watch.kind === 'explore') {
      try {
        const open = rows(await db.from('bucket_items').select('id, title, description, status').eq('household_id', watch.household_id).eq('status', 'open'));
        goals = newHits(goalHits(open, answered.find((r) => Array.isArray(r.all))?.all), watch.last_result?.goals);
      } catch (e) { log(`   Bucket List nicht lesbar: ${e.message}`); }
    }
    const decision = decide(watch, total, now());
    const patch = {
      ...decision.patch,
      last_result: {
        title: best?.title || null,
        detail: best?.detail || null,
        link: best?.link || answered.find((r) => r.link)?.link || null,
        source: best?.source || null,
        via: best?.via || null,
        insight: answered.find((r) => r.insight)?.insight || null, // Googles Preis-Einschätzung (Flüge)
        destinations: answered.find((r) => Array.isArray(r.destinations))?.destinations || null, // "Überall hin"
        history: answered.find((r) => Array.isArray(r.history))?.history || null, // Googles Preisverlauf
        calendar: answered.find((r) => r.calendar)?.calendar || null, // flexible Daten: Preise je Abflugtag
        best_dates: watch.params?.flex && best?.trip?.o && !best.best ? { o: best.trip.o, r: best.trip.r || null, p: best.price, route: `${best.trip.from}-${best.trip.to}` } : answered.find((r) => r.best)?.best || null,
        trip: best?.trip || null, // Airline, Zeiten, Flughäfen für die Karte
        bag,
        ...(goals ? { goals: goals.map(({ tell, title, ...g }) => g) } : {}), // Treffer der Bucket List
        sources: results.map((r) => ({
          source: r.source, price: r.price ?? null, title: r.title || null, detail: r.detail || null,
          link: r.link || null, via: r.via || null, error: r.error || null, ...(r.info ? { info: true } : {}),
        })),
      },
    };
    await insertPricePoint(db, watch, total, cfg);
    await update(db, watch.id, patch, cfg);
    log(`✅ ${label}: ${results.map((r) => `${r.label} ${r.error ? 'Fehler' : r.price ?? '–'}`).join(' · ')} (Schwelle ${watch.threshold})${decision.notify ? (decision.low ? ' → neuer Tiefstpreis!' : ' → Benachrichtigung!') : ''}`);

    if (decision.notify) {
      stats.notified++;
      const payload = buildNotification(watch, { ...best, price: total, bag }, {
        again: decision.again, low: decision.low, previousBest: decision.previousBest,
        sourceLabel: watch.kind === 'explore' ? '' : best.label, via: best.via,
      });
      stats.pushes += await notifyHousehold(db, send, watch.household_id, payload, log, cfg);
    }
    // Höchstens zwei Bucket-List-Treffer auf einmal melden, die günstigsten zuerst
    for (const g of (goals || []).filter((x) => x.tell).sort((a, b) => a.price - b.price).slice(0, 2)) {
      log(`🌟 Bucket List: „${g.title}“ → ${g.name} ${g.price}`);
      stats.pushes += await notifyHousehold(db, send, watch.household_id, buildGoalNotification(g, watch), log, cfg);
    }
  }

  // Budget oder Kontingent erschöpft → Rest auf den nächsten Monat verschieben
  if (stop) {
    const message = stop === 'quota' ? 'SerpApi-Kontingent ist aufgebraucht – geht am 1. weiter.' : new BudgetError().message;
    log(`🛑 ${message} (${budget.used}/${cfg.monthlyLimit} Suchen)`);
    const nowIso = now().toISOString();
    for (const w of due) {
      const fresh = rows(await db.from('travel_watches').select('id, last_checked_at').eq('id', w.id))[0];
      if (fresh && fresh.last_checked_at && fresh.last_checked_at >= started.toISOString() && fresh.last_checked_at <= nowIso) continue; // in diesem Lauf geprüft
      if (isExpired(w, now())) continue;
      await update(db, w.id, { next_check_at: startOfNextMonth(now()), last_error: message }, cfg);
    }
  }

  log(`Fertig: ${stats.checked} geprüft, ${stats.notified} Treffer gemeldet (${stats.pushes} Push), ${stats.errors} Fehler, ${stats.expired} abgelaufen. Suchen diesen Monat: ${budget.used}.`);
  if (fatal) {
    log(`❌ ${fatal.message}`);
    return 1; // GitHub schickt dem Repo-Besitzer dann eine E-Mail
  }
  return 0;
}

// ---------- Datenbank ----------
function rows(res) {
  if (res.error) throw new Error(`Datenbank: ${res.error.message}`);
  return res.data || [];
}

async function update(db, id, patch, cfg) {
  if (cfg.dryRun) return;
  rows(await db.from('travel_watches').update(patch).eq('id', id));
}

async function insertPricePoint(db, watch, price, cfg) {
  if (cfg.dryRun) return;
  rows(await db.from('price_points').insert({ watch_id: watch.id, household_id: watch.household_id, price }));
}

async function bumpUsage(db, month, used, cfg) {
  if (cfg.dryRun) return used + 1;
  const res = await db.rpc('bump_api_usage', { p_month: month, p_n: 1 });
  if (res.error) throw new Error(`Datenbank: ${res.error.message}`);
  return typeof res.data === 'number' ? res.data : used + 1;
}

// Kleiner Zwischenspeicher (z. B. Skyscanner-Orts-IDs), Tabelle provider_cache
function dbCache(db, cfg) {
  const memory = new Map();
  return {
    async get(key) {
      if (memory.has(key)) return memory.get(key);
      const res = await db.from('provider_cache').select('value').eq('key', key);
      const value = res.error ? null : res.data?.[0]?.value ?? null;
      if (value) memory.set(key, value);
      return value;
    },
    async set(key, value) {
      memory.set(key, value);
      if (cfg.dryRun) return;
      await db.from('provider_cache').upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
    },
  };
}

// SerpApi-Aufruf mit Monatsbudget (für Zusatzfunktionen außerhalb der Preiswächter)
function budgetedCall({ cfg, db, fetchImpl, now }) {
  return async (params) => {
    const month = monthKey(now());
    const used = rows(await db.from('api_usage').select('searches').eq('month', month))[0]?.searches ?? 0;
    if (used >= cfg.monthlyLimit - 5) throw new BudgetError(); // Reserve für die Preiswächter
    const res = await callSerpApi(params, { apiKey: cfg.serpApiKey, fetchImpl });
    await bumpUsage(db, month, used, cfg);
    return res;
  };
}

// ---------- Benachrichtigungen ----------
async function notifyUser(db, send, userId, payload, log, cfg) {
  const subs = rows(await db.from('push_subscriptions').select('endpoint, p256dh, auth, device').eq('user_id', userId));
  let delivered = 0;
  for (const sub of subs) {
    if (cfg.dryRun) { log(`   [Test] würde an ${sub.device || 'Gerät'} senden: ${payload.title}`); continue; }
    const r = await send(sub, payload);
    if (r.ok) { delivered++; continue; }
    if (r.gone) await db.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
  }
  return delivered;
}

async function notifyHousehold(db, send, householdId, payload, log, cfg) {
  const subs = rows(await db.from('push_subscriptions').select('endpoint, p256dh, auth, device').eq('household_id', householdId));
  if (!subs.length) {
    log('   (Noch kein Gerät hat Benachrichtigungen eingeschaltet.)');
    return 0;
  }
  let delivered = 0;
  for (const sub of subs) {
    if (cfg.dryRun) { log(`   [Test] würde an ${sub.device || 'Gerät'} senden: ${payload.title}`); continue; }
    const r = await send(sub, payload);
    if (r.ok) { delivered++; continue; }
    if (r.gone) {
      log(`   ${sub.device || 'Gerät'}: Abo abgelaufen → entfernt.`);
      await db.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    } else {
      log(`   ${sub.device || 'Gerät'}: Push fehlgeschlagen (${r.status || 'Netz'}) ${r.message || ''}`);
    }
  }
  log(`   📣 an ${delivered} von ${subs.length} Geräten zugestellt.`);
  return delivered;
}

// ---------- Wochenrückblick ----------
async function sendDigests({ cfg, db, send, now, log }) {
  const households = rows(await db.from('households').select('id, settings'))
    .filter((hh) => hh.settings && hh.settings.weekly_digest === true);
  if (!households.length) return;
  const week = weekKey(now());
  for (const hh of households) {
    const key = `digest:${hh.id}:${week}`;
    if (rows(await db.from('provider_cache').select('key').eq('key', key)).length) continue; // schon gesendet
    const watches = rows(await db.from('travel_watches').select('*').eq('household_id', hh.id).eq('active', true));
    const since = new Date(now().getTime() - 8 * 86400000).toISOString();
    const points = rows(await db.from('price_points').select('watch_id, price, checked_at')
      .eq('household_id', hh.id).gte('checked_at', since).order('checked_at', { ascending: true }));
    // Nach geänderten Reisedaten zählen nur Preise der neuen Suche
    const since2 = new Map(watches.map((w) => [w.id, w.params?.since || '']));
    const payload = buildDigest(watches, points.filter((p) => Date.parse(p.checked_at) >= (Date.parse(since2.get(p.watch_id) || 0) || 0)), now());
    if (payload) {
      log(`📊 Wochenrückblick für einen Haushalt: ${payload.body}`);
      await notifyHousehold(db, send, hh.id, payload, log, cfg);
    }
    if (!cfg.dryRun) {
      rows(await db.from('provider_cache').upsert({ key, value: { sent: Boolean(payload) }, updated_at: now().toISOString() }, { onConflict: 'key' }));
    }
  }
}

async function sendTestPush(db, send, log) {
  const subs = rows(await db.from('push_subscriptions').select('endpoint, p256dh, auth, device, household_id'));
  log(`🔔 Test-Benachrichtigung an ${subs.length} Gerät(e) …`);
  let ok = 0;
  for (const sub of subs) {
    const r = await send(sub, { title: '🔔 Test vom Preiswächter', body: 'Wenn du das liest, kommen Preis-Alarme auf diesem Gerät an.', url: './#/reisen', tag: 'test' });
    if (r.ok) ok++;
    else if (r.gone) await db.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    log(`   ${sub.device || 'Gerät'}: ${r.ok ? 'zugestellt ✅' : `fehlgeschlagen (${r.status || 'Netz'}) ${r.message || ''}`}`);
  }
  if (!subs.length) log('   Kein Gerät gefunden – erst in der App unter „Mehr“ Benachrichtigungen einschalten.');
  return subs.length && !ok ? 1 : 0;
}

// ---------- Direkt gestartet ----------
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
    .then((code) => process.exit(code ?? 0))
    .catch((e) => {
      console.error(`❌ ${e.message}`);
      process.exit(1);
    });
}
