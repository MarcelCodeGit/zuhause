// Datenzugriff: Supabase (echte Synchronisierung) oder Demo-Modus (nur dieses Gerät).
// Beide haben dieselben Methoden, damit die Module nichts davon wissen müssen.
import { uuid, todayISO } from './ui.js';

export async function createBackend(config) {
  if (config.supabaseUrl && config.supabaseKey) {
    const { createClient } = await import('../vendor/supabase.js');
    return new SupabaseBackend(createClient, config);
  }
  return new DemoBackend();
}

// ---------- Fehler ----------
export class AppError extends Error {
  constructor(message, { network = false, code = '' } = {}) {
    super(message);
    this.network = network;
    this.code = code;
  }
}

const NETWORK_RE = /failed to fetch|fetch failed|networkerror|network request failed|load failed|the internet connection|err_internet|timed? ?out|aborted/i;

export function toAppError(error) {
  if (!error) return null;
  if (error instanceof AppError) return error;
  const raw = error.message || String(error);
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  const network = offline || NETWORK_RE.test(raw) || error.name === 'AuthRetryableFetchError' || error.status === 0;
  return new AppError(translate(raw, error.code, network), { network, code: error.code || '' });
}

function translate(msg, code, network) {
  if (network) return 'Keine Verbindung zum Server. Bitte Internet prüfen.';
  if (/invalid login credentials/i.test(msg)) return 'E-Mail oder Passwort stimmt nicht.';
  if (/already registered|already been registered|user_already_exists/i.test(msg)) return 'Für diese E-Mail gibt es schon ein Konto – bitte anmelden.';
  if (/password should be at least|weak.?password/i.test(msg)) return 'Das Passwort ist zu kurz (mindestens 8 Zeichen).';
  if (/email not confirmed/i.test(msg)) return 'Die E-Mail-Adresse ist noch nicht bestätigt. Tipp: In Supabase „Confirm email“ ausschalten (siehe Anleitung).';
  if (/unable to validate email|invalid format|email address .* is invalid/i.test(msg)) return 'Bitte eine gültige E-Mail-Adresse eingeben.';
  if (/signups? not allowed|signup is disabled/i.test(msg)) return 'Neue Registrierungen sind ausgeschaltet.';
  if (/rate limit|too many requests/i.test(msg)) return 'Zu viele Versuche – bitte kurz warten.';
  if (code === 'P0002' || /einladungscode nicht gefunden/i.test(msg)) return 'Diesen Einladungscode gibt es nicht. Bitte noch einmal prüfen.';
  if (/jwt expired|invalid jwt|refresh token/i.test(msg)) return 'Deine Anmeldung ist abgelaufen. Bitte neu anmelden.';
  if (code === '42501' || /row-level security|permission denied/i.test(msg)) return 'Dafür fehlt die Berechtigung.';
  if (/relation .* does not exist|could not find the (table|function)/i.test(msg)) return 'Die Datenbank ist noch nicht eingerichtet (schema.sql ausführen, siehe Anleitung).';
  if (/invalid api key|no api key/i.test(msg)) return 'Der Supabase-Schlüssel in config.js stimmt nicht.';
  return msg;
}

function check({ data, error }) {
  if (error) throw toAppError(error);
  return data;
}

// =====================================================================
//  Supabase
// =====================================================================
export class SupabaseBackend {
  constructor(createClient, config) {
    this.mode = 'cloud';
    this.host = new URL(config.supabaseUrl).host;
    this.sb = createClient(config.supabaseUrl, config.supabaseKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'zuhause-auth' },
      realtime: { params: { eventsPerSecond: 10 } },
    });
  }

  // ----- Anmeldung -----
  async currentUser() {
    const { data } = await this.sb.auth.getSession();
    return data.session?.user ?? null;
  }
  onAuthChange(callback) {
    const { data } = this.sb.auth.onAuthStateChange((event, session) => callback(session?.user ?? null, event));
    return () => data.subscription.unsubscribe();
  }
  async signIn(email, password) {
    try {
      return check(await this.sb.auth.signInWithPassword({ email, password })).user;
    } catch (e) { throw toAppError(e); }
  }
  async signUp(email, password) {
    try {
      const data = check(await this.sb.auth.signUp({
        email, password, options: { emailRedirectTo: location.origin + location.pathname },
      }));
      return { user: data.user, needsConfirmation: !data.session };
    } catch (e) { throw toAppError(e); }
  }
  async signOut() {
    await this.sb.auth.signOut({ scope: 'local' }).catch(() => {});
  }
  async updatePassword(password) {
    try { check(await this.sb.auth.updateUser({ password })); } catch (e) { throw toAppError(e); }
  }

  // ----- Haushalt -----
  async loadHousehold(userId) {
    const rows = await this.run(this.sb.from('members')
      .select('household_id, display_name, joined_at, households ( * )')
      .eq('user_id', userId)
      .order('joined_at', { ascending: false })
      .limit(1));
    if (!rows.length || !rows[0].households) return null;
    const household = rows[0].households;
    const members = await this.run(this.sb.from('members')
      .select('user_id, display_name, joined_at')
      .eq('household_id', household.id)
      .order('joined_at'));
    return { household, members };
  }
  createHousehold(name, displayName) {
    return this.rpc('create_household', { p_name: name, p_display_name: displayName });
  }
  joinHousehold(code, displayName) {
    return this.rpc('join_household', { p_code: code, p_display_name: displayName });
  }
  newInviteCode(householdId) {
    return this.rpc('new_invite_code', { p_household: householdId });
  }
  // Stand der Datenbank (supabase/schema.sql). Alte Datenbanken kennen die Funktion noch nicht → 0
  async schemaVersion() {
    try { return Number(check(await this.sb.rpc('schema_version'))) || 0; } catch (e) {
      const err = toAppError(e);
      if (err.network) throw err;
      return 0;
    }
  }

  // ----- Allgemeiner Tabellen-Zugriff -----
  async rpc(fn, args) {
    try { return check(await this.sb.rpc(fn, args)); } catch (e) { throw toAppError(e); }
  }
  async run(query) {
    try { return check(await query); } catch (e) { throw toAppError(e); }
  }
  select(table, { eq = {}, order, ascending = true, limit, columns = '*' } = {}) {
    let q = this.sb.from(table).select(columns);
    for (const [k, v] of Object.entries(eq)) q = q.eq(k, v);
    if (order) q = q.order(order, { ascending });
    if (limit) q = q.limit(limit);
    return this.run(q);
  }
  insert(table, rows) {
    return this.run(this.sb.from(table).insert(rows));
  }
  upsert(table, rows, { onConflict = 'id' } = {}) {
    return this.run(this.sb.from(table).upsert(rows, { onConflict }));
  }
  update(table, match, patch) {
    let q = this.sb.from(table).update(patch);
    for (const [k, v] of Object.entries(match)) q = q.eq(k, v);
    return this.run(q);
  }
  remove(table, match) {
    let q = this.sb.from(table).delete();
    for (const [k, v] of Object.entries(match)) q = q.eq(k, v);
    return this.run(q);
  }

  // Änderungen anderer Geräte live empfangen
  subscribe(table, filter, onChange, onStatus) {
    const [column, value] = Object.entries(filter)[0];
    const channel = this.sb
      .channel(`zh-${table}-${uuid().slice(0, 8)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table, filter: `${column}=eq.${value}` },
        (payload) => onChange(payload.eventType, payload.new, payload.old))
      .subscribe((status) => onStatus?.(status));
    return () => { this.sb.removeChannel(channel); };
  }
}

// =====================================================================
//  Demo-Modus: alles im Browser-Speicher, zum Ausprobieren ohne Server
// =====================================================================
export const SCHEMA_VERSION = 13; // muss zu supabase/schema.sql (Funktion schema_version) passen
const DEMO_KEY = 'zuhause-demo-db-v4';
const DEMO_USER = { id: '00000000-0000-4000-8000-000000000001', email: 'demo@zuhause.app' };

export class DemoBackend {
  constructor() {
    this.mode = 'demo';
    this.host = 'Dieses Gerät';
    this.listeners = new Set();
    this.db = this.load() || demoSeed();
    this.save();
    try {
      this.channel = new BroadcastChannel('zuhause-demo');
      this.channel.onmessage = (msg) => {
        this.db = this.load() || this.db;
        const { table, type, row, old } = msg.data || {};
        if (table) this.emit(table, type, row, old, false);
      };
    } catch { /* ältere Browser */ }
    // Kleine Vorführung: Nach ein paar Sekunden trägt die „Partnerin“ etwas ein – so sieht man,
    // wie Neues vom anderen Handy markiert wird. Passiert nur einmal.
    if (!this.db.meta?.partnerDemo) setTimeout(() => this.partnerAdds(), 15000);
  }
  partnerAdds() {
    this.db = this.load() || this.db;
    if (this.db.meta?.partnerDemo) return;
    this.db.meta = { ...(this.db.meta || {}), partnerDemo: true };
    const list = this.rows('shopping_lists').find((l) => !l.deleted);
    if (!list || this.rows('shopping_items').some((i) => i.list_id === list.id && i.name === 'Erdbeeren' && !i.deleted)) { this.save(); return; }
    const now = new Date().toISOString();
    const row = {
      id: uuid(), household_id: list.household_id, list_id: list.id, name: 'Erdbeeren', emoji: '🍓', category: 'obst-gemuese', spec: '',
      checked: false, deleted: false, buy_count: 0, added_by: PARTNER, updated_by: PARTNER, created_at: now, updated_at: now,
    };
    this.rows('shopping_items').push(row);
    this.save();
    this.emit('shopping_items', 'INSERT', structuredClone(row));
  }
  load() {
    try { return JSON.parse(localStorage.getItem(DEMO_KEY)); } catch { return null; }
  }
  save() {
    try { localStorage.setItem(DEMO_KEY, JSON.stringify(this.db)); } catch { /* voll */ }
  }
  emit(table, type, row, old, broadcast = true) {
    for (const l of this.listeners) {
      if (l.table !== table) continue;
      const [col, val] = Object.entries(l.filter)[0];
      const subject = row || old;
      if (subject && subject[col] === val) l.onChange(type, row, old);
    }
    if (broadcast) this.channel?.postMessage({ table, type, row, old });
  }
  rows(table) {
    if (!this.db[table]) this.db[table] = [];
    return this.db[table];
  }
  async tick() { await new Promise((r) => setTimeout(r, 40)); }

  async currentUser() { return DEMO_USER; }
  onAuthChange() { return () => {}; }
  async signIn() { return DEMO_USER; }
  async signUp() { return { user: DEMO_USER, needsConfirmation: false }; }
  async signOut() {}
  async updatePassword() {}

  async loadHousehold() {
    await this.tick();
    const household = this.rows('households')[0];
    return { household, members: this.rows('members') };
  }
  async createHousehold() { return this.rows('households')[0]; }
  async joinHousehold() { throw new AppError('Im Demo-Modus kann man keinem Haushalt beitreten.'); }
  async newInviteCode(householdId) {
    const h = this.rows('households').find((x) => x.id === householdId);
    h.invite_code = Math.random().toString(16).slice(2, 10).toUpperCase();
    this.save();
    return h.invite_code;
  }
  async rpc() { throw new AppError('Im Demo-Modus nicht verfügbar.'); }
  async schemaVersion() { return SCHEMA_VERSION; }

  async select(table, { eq = {}, order, ascending = true, limit } = {}) {
    await this.tick();
    let out = this.rows(table).filter((r) => Object.entries(eq).every(([k, v]) => r[k] === v));
    if (order) out = [...out].sort((a, b) => (a[order] > b[order] ? 1 : a[order] < b[order] ? -1 : 0) * (ascending ? 1 : -1));
    if (limit) out = out.slice(0, limit);
    return structuredClone(out);
  }
  async insert(table, rows) {
    await this.tick();
    for (const r of rows) {
      const row = { id: uuid(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...r };
      this.rows(table).push(row);
      this.emit(table, 'INSERT', structuredClone(row));
    }
    this.save();
  }
  async upsert(table, rows, { onConflict = 'id' } = {}) {
    await this.tick();
    const keys = onConflict.split(',');
    for (const r of rows) {
      const list = this.rows(table);
      const i = list.findIndex((x) => keys.every((k) => x[k] === r[k]));
      if (i >= 0) {
        list[i] = { ...list[i], ...r, updated_at: new Date().toISOString() };
        this.emit(table, 'UPDATE', structuredClone(list[i]));
      } else {
        const row = { id: uuid(), created_at: new Date().toISOString(), updated_at: new Date().toISOString(), ...r };
        list.push(row);
        this.emit(table, 'INSERT', structuredClone(row));
      }
    }
    this.save();
  }
  async update(table, match, patch) {
    await this.tick();
    for (const row of this.rows(table)) {
      if (Object.entries(match).every(([k, v]) => row[k] === v)) {
        Object.assign(row, patch, { updated_at: new Date().toISOString() });
        this.emit(table, 'UPDATE', structuredClone(row));
      }
    }
    this.save();
  }
  async remove(table, match) {
    await this.tick();
    const list = this.rows(table);
    for (let i = list.length - 1; i >= 0; i--) {
      if (Object.entries(match).every(([k, v]) => list[i][k] === v)) {
        const [old] = list.splice(i, 1);
        this.emit(table, 'DELETE', null, old);
      }
    }
    this.save();
  }
  subscribe(table, filter, onChange, onStatus) {
    const l = { table, filter, onChange };
    this.listeners.add(l);
    setTimeout(() => onStatus?.('SUBSCRIBED'), 0);
    return () => this.listeners.delete(l);
  }
}

// Beispieldaten, damit man im Demo-Modus gleich etwas sieht
const PARTNER = '00000000-0000-4000-8000-000000000002';
function demoSeed() {
  const hid = '00000000-0000-4000-8000-0000000000aa';
  const now = Date.now();
  const iso = (msAgo) => new Date(now - msAgo).toISOString();
  const list1 = uuid();
  const list2 = uuid();
  const item = (list_id, name, emoji, category, spec = '', checked = false, ago = 0, { by = DEMO_USER.id, count = 0 } = {}) => ({
    id: uuid(), household_id: hid, list_id, name, emoji, category, spec, checked, deleted: false,
    buy_count: count, added_by: by, updated_by: by, created_at: iso(ago + 1000), updated_at: iso(ago),
  });
  const flightId = uuid();
  const villaId = uuid();
  const hotelId = uuid();
  const exploreId = uuid();
  const pastId = uuid();
  const points = [];
  const series = (watchId, prices, everyDays = 1) => prices.forEach((p, i) => points.push({
    id: points.length + 1, watch_id: watchId, household_id: hid, price: p,
    checked_at: iso((prices.length - i) * 86400000 * everyDays),
  }));
  series(flightId, [262, 255, 249, 251, 238, 232, 229, 214, 219, 205, 198, 189]);
  series(villaId, [1890, 1890, 1845, 1820, 1835, 1790, 1760, 1755]);
  series(hotelId, [612, 598, 604, 590, 575]);
  series(exploreId, [164, 158, 149, 152, 141, 129, 133, 118]);
  series(pastId, [389, 372, 365, 349, 352], 3);
  // "Überall hin": in vier Monaten
  const target = new Date(now); target.setDate(1); target.setMonth(target.getMonth() + 4);
  const ym = `${target.getFullYear()}-${String(target.getMonth() + 1).padStart(2, '0')}`;
  const until = new Date(Date.UTC(target.getFullYear(), target.getMonth() + 1, 0)).toISOString().slice(0, 10);
  const day = (d) => `${ym}-${String(d).padStart(2, '0')}`;
  const monthName = new Intl.DateTimeFormat('de-DE', { month: 'long' }).format(target);
  return {
    meta: { created: iso(0) },
    households: [{ id: hid, name: 'Unser Zuhause', invite_code: 'DEMO2026', settings: { weekly_digest: false }, created_at: iso(86400000 * 30) }],
    members: [
      { household_id: hid, user_id: DEMO_USER.id, display_name: 'Du', joined_at: iso(86400000 * 30) },
      { household_id: hid, user_id: PARTNER, display_name: 'Partnerin', joined_at: iso(86400000 * 29) },
    ],
    shopping_lists: [
      { id: list1, household_id: hid, name: 'Supermarkt', emoji: '🛒', category_order: [], learn_order: true, position: 0, deleted: false, created_at: iso(9e8), updated_at: iso(9e8) },
      { id: list2, household_id: hid, name: 'Drogerie', emoji: '🧴', category_order: [], learn_order: true, position: 1, deleted: false, created_at: iso(9e8), updated_at: iso(9e8) },
    ],
    shopping_items: [
      item(list1, 'Bananen', '🍌', 'obst-gemuese', '', false, 3600e3 * 30, { count: 8 }),
      item(list1, 'Tomaten', '🍅', 'obst-gemuese', '500 g', false, 3600e3 * 29, { by: PARTNER, count: 5 }),
      item(list1, 'Avocado', '🥑', 'obst-gemuese', '2 Stück', false, 3600e3 * 28, { by: PARTNER, count: 3 }),
      item(list1, 'Brötchen', '🥖', 'brot', '6x', false, 3600e3 * 27, { count: 12 }),
      item(list1, 'Milch', '🥛', 'kuehl', '2 l', false, 3600e3 * 26, { count: 15 }),
      item(list1, 'Mozzarella', '🧀', 'kuehl', '', false, 3600e3 * 25, { by: PARTNER, count: 4 }),
      item(list1, 'Nudeln', '🍝', 'vorrat', '', false, 3600e3 * 24, { count: 6 }),
      item(list1, 'Kaffeebohnen', '☕', 'kaffee-tee', '', false, 3600e3 * 23, { by: PARTNER, count: 7 }),
      item(list1, 'Spülmittel', '🧽', 'haushalt', '', false, 3600e3 * 22, { count: 2 }),
      item(list1, 'Eier', '🥚', 'kuehl', '', true, 3600e3 * 20, { count: 14 }),
      item(list1, 'Butter', '🧈', 'kuehl', '', true, 3600e3 * 22, { count: 9 }),
      item(list1, 'Äpfel', '🍎', 'obst-gemuese', '', true, 3600e3 * 26, { count: 6 }),
      item(list1, 'Joghurt', '🥛', 'kuehl', '', true, 3600e3 * 50, { count: 11 }),
      item(list1, 'Toilettenpapier', '🧻', 'drogerie', '', true, 3600e3 * 70, { count: 4 }),
      item(list1, 'Haferflocken', '🥣', 'fruehstueck', '', true, 3600e3 * 90, { count: 10 }),
      item(list2, 'Zahnpasta', '🪥', 'drogerie', '', false, 3600e3 * 40, { count: 3 }),
      item(list2, 'Duschgel', '🧴', 'drogerie', '', false, 3600e3 * 41, { by: PARTNER, count: 2 }),
    ],
    catalog_overrides: [],
    travel_watches: [
      {
        id: flightId, household_id: hid, kind: 'flight', title: 'Frankfurt → Mallorca',
        params: { from: 'FRA', to: 'PMI', outbound: todayISO(150), return: todayISO(157), adults: 2, children: 0, stops: 1, out_from: 7, alert_low: true, sources: ['google_flights', 'skyscanner'] },
        threshold: 200, currency: 'EUR', check_every_hours: 24, active: true,
        next_check_at: new Date(now + 5 * 3600e3).toISOString(), last_checked_at: iso(3 * 3600e3),
        last_price: 189, best_price: 189, last_notified_price: 189, last_error: null,
        last_result: {
          title: 'Condor · direkt', detail: 'FRA 07:00 → PMI 09:10 · 2 Std. 10 Min. · über Condor · Preis inkl. Rückflug',
          link: 'https://www.skyscanner.de', source: 'skyscanner', insight: { level: 'low', low: 210, high: 320 },
          sources: [
            { source: 'google_flights', price: 214, title: 'Condor · direkt', link: 'https://www.google.com/travel/flights' },
            { source: 'skyscanner', price: 189, title: 'Condor · direkt', link: 'https://www.skyscanner.de' },
          ],
        },
        created_at: iso(12 * 86400000), updated_at: iso(3 * 3600e3),
      },
      {
        id: exploreId, household_id: hid, kind: 'explore', title: `Ab Frankfurt im ${monthName}`,
        params: { from: 'FRA', ym, month: target.getMonth() + 1, until, duration: 'weekend', interest: 'popular', stops: 1, adults: 2, children: 0, max_hours: 4, sources: ['google_explore'] },
        threshold: 150, currency: 'EUR', check_every_hours: 24, active: true,
        next_check_at: new Date(now + 9 * 3600e3).toISOString(), last_checked_at: iso(6 * 3600e3),
        last_price: 118, best_price: 118, last_notified_price: 118, last_error: null,
        last_result: {
          title: 'Lissabon, Portugal', detail: 'direkt · TAP · 3 Std. · Hin & zurück', link: 'https://www.google.com/travel/explore', source: 'google_explore',
          destinations: [
            { name: 'Lissabon', country: 'Portugal', price: 118, hotel: 88, start: day(8), end: day(10), stops: 0, airline: 'TAP', link: 'https://www.google.com/travel/explore' },
            { name: 'Barcelona', country: 'Spanien', price: 134, hotel: 121, start: day(15), end: day(17), stops: 0, airline: 'Vueling', link: 'https://www.google.com/travel/explore' },
            { name: 'Rom', country: 'Italien', price: 149, hotel: 96, start: day(22), end: day(24), stops: 0, airline: 'ITA', link: 'https://www.google.com/travel/explore' },
            { name: 'Palma', country: 'Spanien', price: 162, hotel: 104, start: day(1), end: day(3), stops: 0, airline: 'Condor', link: 'https://www.google.com/travel/explore' },
            { name: 'Kopenhagen', country: 'Dänemark', price: 171, hotel: 139, start: day(5), end: day(7), stops: 0, airline: 'SAS', link: 'https://www.google.com/travel/explore' },
          ],
          sources: [{ source: 'google_explore', price: 118, title: 'Lissabon, Portugal', link: 'https://www.google.com/travel/explore' }],
        },
        created_at: iso(9 * 86400000), updated_at: iso(6 * 3600e3),
      },
      {
        id: villaId, household_id: hid, kind: 'villa', title: 'Villa auf Mallorca',
        params: { destination: 'Mallorca', checkin: todayISO(150), checkout: todayISO(157), adults: 2, children: 0, min_rating: 8, bedrooms: 2, pool: true, sources: ['google_hotels', 'airbnb'] },
        threshold: 1500, currency: 'EUR', check_every_hours: 48, active: true,
        next_check_at: new Date(now + 14 * 3600e3).toISOString(), last_checked_at: iso(10 * 3600e3),
        last_price: 1755, best_price: 1755, last_notified_price: null, last_error: null,
        last_result: {
          title: 'Finca mit Pool bei Santanyí', detail: 'Villa in Santanyí · ★ 4,9 · 2 Schlafzimmer · 251 € pro Nacht',
          link: 'https://www.airbnb.de', source: 'airbnb',
          sources: [
            { source: 'google_hotels', price: 1790, title: 'Villa Es Pins', via: 'Booking.com', link: 'https://www.google.com/travel/hotels' },
            { source: 'airbnb', price: 1755, title: 'Finca mit Pool bei Santanyí', link: 'https://www.airbnb.de' },
          ],
        },
        created_at: iso(8 * 86400000), updated_at: iso(10 * 3600e3),
      },
      {
        id: hotelId, household_id: hid, kind: 'hotel', title: 'Hotel in Lissabon',
        params: { destination: 'Lissabon', checkin: todayISO(60), checkout: todayISO(64), adults: 2, children: 0, min_rating: 8, sources: ['google_hotels'] },
        threshold: 450, currency: 'EUR', check_every_hours: 24, active: false,
        next_check_at: new Date(now + 20 * 3600e3).toISOString(), last_checked_at: iso(2 * 86400000),
        last_price: 575, best_price: 575, last_notified_price: null, last_error: null,
        last_result: {
          title: 'Hotel in der Alfama', detail: '★ 4,5 · 144 € pro Nacht', link: 'https://www.google.com/travel/hotels', source: 'google_hotels', via: 'Booking.com',
          sources: [
            { source: 'google_hotels', price: 575, title: 'Hotel in der Alfama', via: 'Booking.com', link: 'https://www.google.com/travel/hotels' },
          ],
        },
        created_at: iso(5 * 86400000), updated_at: iso(2 * 86400000),
      },
      {
        id: pastId, household_id: hid, kind: 'hotel', title: 'Wochenende in Wien',
        params: { destination: 'Wien', checkin: todayISO(-20), checkout: todayISO(-18), adults: 2, children: 0, min_rating: 8, sources: ['google_hotels'] },
        threshold: 360, currency: 'EUR', check_every_hours: 24, active: false,
        next_check_at: iso(20 * 86400000), last_checked_at: iso(21 * 86400000),
        last_price: 352, best_price: 349, last_notified_price: 349, last_error: 'Reisedatum ist vorbei – Wächter pausiert.',
        last_result: { title: 'Hotel am Naschmarkt', detail: '★ 4,3 · 176 € pro Nacht', link: 'https://www.google.com/travel/hotels', source: 'google_hotels', via: 'Expedia', sources: [] },
        created_at: iso(40 * 86400000), updated_at: iso(20 * 86400000),
      },
    ],
    price_points: points,
    push_subscriptions: [],
    api_usage: [{ month: new Date().toISOString().slice(0, 7), searches: 37 }],
  };
}
