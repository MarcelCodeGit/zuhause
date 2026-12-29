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

  // ----- Rezept von einer Webseite holen (Supabase Edge Function „recipe-import“) -----
  async importRecipe(url) {
    let res;
    try {
      res = await this.sb.functions.invoke('recipe-import', { body: { url } });
    } catch (e) { throw toAppError(e); }
    if (res.error) {
      let msg = '';
      try { msg = (await res.error.context?.json?.())?.error || ''; } catch { /* kein JSON */ }
      const status = res.error.context?.status;
      if (status === 404) throw new AppError('Die Rezept-Funktion ist noch nicht eingerichtet (siehe Anleitung, Schritt „Edge Function“).');
      throw new AppError(msg || 'Das Rezept konnte nicht geladen werden.');
    }
    return res.data;
  }

  // ----- Geteilten Link ansehen: Art, Titel, Preis, Datum … (null = nicht möglich) -----
  async inspectLink(url) {
    const res = await this.sb.functions.invoke('recipe-import', { body: { url, mode: 'any' } });
    if (res.error || !res.data) return null;
    // Ältere Fassung der Funktion kennt nur Rezepte
    return res.data.kind ? res.data : { kind: 'recipe', title: res.data.title, image: res.data.image, recipe: res.data };
  }

  // Fotos von Unsplash, Pexels und Pixabay über unsere Edge Function „place-photos“.
  // Nicht eingerichtet oder gerade gestört: leer zurück und fünf Minuten nicht mehr fragen, die Karte nimmt dann Wikimedia.
  async placePhotos(places) {
    if (this.photosOff && Date.now() - this.photosOff < 3e5) return [];
    try {
      const res = await this.sb.functions.invoke('place-photos', { body: { places } });
      if (!res.error && res.data?.services?.length) return res.data.photos || [];
    } catch { /* unten */ }
    this.photosOff = Date.now();
    return [];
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
export const SCHEMA_VERSION = 25; // muss zu supabase/schema.sql (Funktion schema_version) passen
const DEMO_KEY = 'zuhause-demo-db-v17';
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
  async importRecipe(url) {
    // Demo: immer dasselbe Beispielrezept
    await new Promise((r) => setTimeout(r, 300));
    return {
      title: 'Pasta mit Burrata und Kirschtomaten', source: url, servings: 2, minutes: 25,
      image: null,
      ingredients: ['250 g Spaghetti', '300 g Kirschtomaten', '1 Burrata', '2 Zehen Knoblauch', '3 EL Olivenöl', '1 Bund Basilikum', 'Salz und Pfeffer'],
      steps: ['Spaghetti in Salzwasser kochen.', 'Tomaten halbieren und mit Knoblauch in Olivenöl schmoren.', 'Pasta untermischen, Burrata darauf zupfen, mit Basilikum servieren.'],
    };
  }
  async inspectLink(url) {
    await new Promise((r) => setTimeout(r, 250));
    return window.__ZUHAUSE_LINK_MOCK ? window.__ZUHAUSE_LINK_MOCK(url) : null;
  }
  async placePhotos(places) { return window.__ZUHAUSE_FOTO_MOCK ? window.__ZUHAUSE_FOTO_MOCK(places) : []; }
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
  const flexId = uuid();
  // Googles Preisverlauf (letzte 60 Tage) und ein Preiskalender für den Flex-Wächter
  const googleHistory = (base, days = 60) => Array.from({ length: 30 }, (_, i) => [now - (days - i * 2) * 86400e3, Math.round(base + 34 * Math.sin(i / 3.2) + (i % 4) * 6)]);
  const ddmm = (iso) => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.`;
  const calendar = (offset, bump) => Array.from({ length: 31 }, (_, i) => ({ o: todayISO(60 + i), r: todayISO(67 + i), p: Math.round(392 + bump + 70 * Math.abs(Math.sin((i + offset) / 4)) + (i % 5) * 9) }));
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
    households: [{ id: hid, name: 'Unser Zuhause', invite_code: 'DEMO2026', settings: { weekly_digest: false, cost: { split: { [DEMO_USER.id]: 200, [PARTNER]: 200 }, balance: { amount: 640, date: todayISO(-3) } }, dates: { home: 'memmingen', maxMin: 90 }, prospekt: { market: '100200', name: 'Beispielmarkt' } }, created_at: iso(86400000 * 30) }],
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
        params: { from: 'FRA', to: 'PMI', outbound: todayISO(150), return: todayISO(157), adults: 2, children: 0, stops: 1, checked: 2, out_from: 7, alert_low: true, sources: ['google_flights', 'skyscanner'] },
        threshold: 200, currency: 'EUR', check_every_hours: 24, active: true,
        next_check_at: new Date(now + 5 * 3600e3).toISOString(), last_checked_at: iso(3 * 3600e3),
        last_price: 189, best_price: 189, last_notified_price: 189, last_error: null,
        last_result: {
          title: 'Condor · direkt', detail: 'FRA 07:00 → PMI 09:10 · 2 Std. 10 Min. · über Condor · Preis inkl. Rückflug',
          trip: { from: 'FRA', to: 'PMI', o: todayISO(150), r: todayISO(157), airline: 'Condor', stops: 0, out: ['07:00', '09:10'], back: ['18:05', '20:20'] }, bag: { state: 'free', count: 2 },
          link: 'https://www.skyscanner.de', source: 'skyscanner', insight: { level: 'low', low: 210, high: 320 }, history: googleHistory(236),
          sources: [
            { source: 'google_flights', price: 214, title: 'Condor · direkt', link: 'https://www.google.com/travel/flights' },
            { source: 'skyscanner', price: 189, title: 'Condor · direkt', link: 'https://www.skyscanner.de' },
          ],
        },
        created_at: iso(12 * 86400000), updated_at: iso(3 * 3600e3),
      },
      {
        id: flexId, household_id: hid, kind: 'flight', title: 'MUC/STR/FMM/FDH → Madeira',
        params: { from: 'MUC,STR,FMM,FDH', to: 'FNC', flex: { start: todayISO(60), end: todayISO(90), nights: 7 }, adults: 2, children: 0, stops: 0, bags: 2, sources: ['google_calendar'] },
        threshold: 450, currency: 'EUR', check_every_hours: 24, active: true,
        next_check_at: new Date(now + 7 * 3600e3).toISOString(), last_checked_at: iso(5 * 3600e3),
        last_price: 418, best_price: 418, last_notified_price: 418, last_error: null,
        last_result: {
          title: 'Condor · direkt', detail: `${ddmm(todayISO(60))}–${ddmm(todayISO(67))} · MUC 06:30 → FNC 10:05 · 4 Std. 35 Min. · Preis inkl. Rückflug · mit Handgepäck-Trolley`,
          link: 'https://www.google.com/travel/flights', source: 'google_calendar', insight: { level: 'typical', low: 380, high: 520 }, history: googleHistory(452),
          best_dates: { o: todayISO(60), r: todayISO(67), p: 392, route: 'MUC-FNC' },
          calendar: { 'MUC-FNC': { at: iso(5 * 3600e3), prices: calendar(0, 0) }, 'STR-FNC': { at: iso(29 * 3600e3), prices: calendar(3, 18) } },
          sources: [{ source: 'google_calendar', price: 418, title: 'Condor · direkt', link: 'https://www.google.com/travel/flights' }],
        },
        created_at: iso(2 * 86400000), updated_at: iso(5 * 3600e3),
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
    ...demoKitchen(hid, iso),
    ...demoLeaflets(hid, iso),
    ...demoWir(hid, iso),
    ...demoGeld(hid, iso),
    push_subscriptions: [],
    api_usage: [{ month: new Date().toISOString().slice(0, 7), searches: 37 }],
  };
}

// Küche im Demo-Modus: ein paar Rezepte, ein Wochenplan, Vorrat und eine eigene Vorlage
// Zwei erfundene Prospekte: diese und nächste Woche (Name | Menge | Preis | alter Preis | Grundpreis | Kleingedrucktes | Bonus)
function demoLeaflets(hid, iso) {
  const read = (text) => text.trim().split('\n').map((l, i) => { const [n, q, p, o, u, d, b] = l.split('|'); return { n, q, ...(p ? { p: Number(p) } : {}), ...(b ? { b: Number(b) } : {}), pg: 1 + Math.floor(i / 6), ...(o ? { o: Number(o) } : {}), ...(u ? { u } : {}), ...(d ? { d } : {}) }; });
  const now = read(`
Rinderhackfleisch|je 500-g-Pckg.|4.99|6.49|1 kg = 9.98|
Bella Mozzarella|je 125-g-Pckg.|0.79|1.19|1 kg = 6.32|
Rispentomaten|je 500-g-Schale|1.29||1 kg = 2.58|Herkunft: Spanien
Rote Paprika|je 500-g-Netz|1.79||1 kg = 3.58|Herkunft: Spanien
Hofgut Spaghetti oder Penne|je 500-g-Pckg.|0.79|1.39|1 kg = 1.58|versch. Sorten|0.1
Casa Kidneybohnen|je 400-g-Dose|0.69||1 kg = 2.76||0.1
Casa Goldmais|je 300-g-Dose|0.89||1 kg = 2.97||0.1
Weiche Wraps|je 6-St.-Pckg.|1.49|||
Avocado|je St.|0.89|||Herkunft: Peru
Serrano Schinken|je 100-g-Pckg.|1.99|2.79|1 kg = 19.90|luftgetrocknet
Mailänder Salami|je 100-g-Pckg.|1.49||1 kg = 14.90||0.1
Hähnchenbrustfilet|je 400-g-Pckg.|5.49||1 kg = 13.73|
Lachsfilet|je 250-g-Pckg.|5.99||1 kg = 23.96|tiefgefroren
Schweineschnitzel|je 100 g|0.99|||
Hirtenkäse|je 200-g-Pckg.|1.59||1 kg = 7.95||0.2
Seetal Joghurt natur|je 500-g-Becher|0.89||1 kg = 1.78|
Weidemilch 3,8%|je 1-l-Pckg.|1.09|||
Alpenbutter|je 250-g-Pckg.|1.69|2.19|1 kg = 6.76|
Röstwerk Caffè Crema|je 1-kg-Btl.|9.99|14.99||ganze Bohnen
Vollmilchschokolade|je 100-g-Tafel|0.89||1 kg = 8.90|versch. Sorten|0.1
Color Waschmittel|je 40-WL-Pckg.|6.99||1 WL = 0.17|
Toilettenpapier|je 8 Rollen|2.95|||3-lagig
Zucchini|je 1 kg|1.99|||Herkunft: Italien
Festkochende Kartoffeln|je 2-kg-Netz|2.49||1 kg = 1.25|
`);
  const next = read(`
Bananen|je 1 kg|1.19|||Herkunft: Ecuador
Mini Kirschtomaten|je 250-g-Schale|||||0.1
Blumenkohl|je St.|1.79|||Herkunft: Italien
Champignons|je 400-g-Schale|1.79||1 kg = 4.48|
Spinat|je 250-g-Btl.|1.49||1 kg = 5.96|
Rinderhackfleisch|je 400-g-Pckg.|4.79||1 kg = 11.98|
Parmaschinken|je 80-g-Pckg.|2.49|3.29|1 kg = 31.13|
Gnocchi|je 500-g-Pckg.|1.19||1 kg = 2.38||0.2
Ricotta|je 250-g-Becher|1.29||1 kg = 5.16|
Grana Padano|je 200-g-Stück|3.49|4.99|1 kg = 17.45||0.5
Bio Eier|je 10-St.-Pckg.|2.79|||
Käse-Tortellini|je 500-g-Pckg.|1.99||1 kg = 3.98||0.3
Schmand|je 200-g-Becher|0.69||1 kg = 3.45|
Putengeschnetzeltes|je 400-g-Pckg.|4.99||1 kg = 12.48|
Fischstäbchen|je 450-g-Pckg.|3.29||1 kg = 7.31|tiefgefroren
Tafeläpfel|je 1 kg|1.99|||Herkunft: Deutschland
Haferflocken|je 500-g-Pckg.|0.79||1 kg = 1.58|
Zahnpasta|je 75-ml-Tube|0.95||100 ml = 1.27|
Apfelschorle|je 6 x 1-l-Fl.|3.49||1 l = 0.58|zzgl. Pfand
Spülmaschinentabs|je 40-St.-Pckg.|5.99|7.99|1 St. = 0.15|
`);
  const monday = -((new Date().getDay() + 6) % 7);
  const row = (offset, offers, week) => ({ id: uuid(), household_id: hid, market: '100200', week, valid_from: todayISO(monday + offset), valid_to: todayISO(monday + offset + 5), version: 1, pages: 4, source_url: null, offers, notice: null, announced_at: null, checked_at: iso(36e5), created_at: iso(36e5), updated_at: iso(36e5) });
  return { leaflets: [row(0, now, '2000-01'), row(7, next, '2000-02')], leaflet_status: [{ id: uuid(), household_id: hid, market: '100200', state: 'ok', message: '', checked_at: iso(36e5) }] };
}

function demoKitchen(hid, iso) {
  const r1 = uuid(); const r2 = uuid(); const r3 = uuid(); const r4 = uuid();
  const base = { household_id: hid, nutrition: null, image_url: null, created_at: iso(5e8), updated_at: iso(5e8) };
  const recipes = [
    { ...base, id: r1, title: 'Käsespätzle mit Röstzwiebeln', servings: 4, minutes: 40, favorite: true, tags: ['vegetarisch', 'schwäbisch'],
      source_url: 'https://www.chefkoch.de/',
      ingredients: ['500 g Mehl', '5 Eier', '150 ml Wasser', '1 TL Salz', '250 g Bergkäse, gerieben', '3 Zwiebeln', '2 EL Butter', '1 Bund Schnittlauch'],
      steps: ['Mehl, Eier, Wasser und Salz zu einem zähen Teig schlagen.', 'Teig portionsweise ins kochende Salzwasser schaben, aufschwimmen lassen.', 'Spätzle abwechselnd mit Käse schichten, Zwiebeln in Butter rösten und darüber geben.'] },
    { ...base, id: r2, title: 'Hähnchen-Bowl mit Reis und Edamame', servings: 2, minutes: 25, favorite: false, tags: ['proteinreich', 'schnell'], source_url: null,
      ingredients: ['300 g Hähnchenbrust', '150 g Basmatireis', '150 g Edamame', '1 Gurke', '2 Karotten', '1 Avocado', '3 EL Sojasoße', '1 EL Sesam'],
      steps: ['Reis kochen.', 'Hähnchen in Streifen schneiden und scharf anbraten, mit Sojasoße ablöschen.', 'Gemüse schneiden und alles in Schalen anrichten, mit Sesam bestreuen.'] },
    { ...base, id: r3, title: 'Overnight Oats mit Skyr', servings: 1, minutes: 5, favorite: false, tags: ['Frühstück'], source_url: null,
      ingredients: ['50 g Haferflocken', '150 g Skyr', '100 ml Milch', '1 TL Honig', '80 g Heidelbeeren'],
      steps: ['Alles in einem Glas verrühren.', 'Über Nacht in den Kühlschrank stellen.'] },
    { ...base, id: r4, title: 'Pasta mit Salsiccia und Fenchel', servings: 2, minutes: 30, favorite: true, tags: ['italienisch'], source_url: null,
      ingredients: ['250 g Rigatoni', '300 g Salsiccia', '1 Fenchel', '1 Zwiebel', '2 Zehen Knoblauch', '100 ml Weißwein', '100 g Sahne', '40 g Parmesan'],
      steps: ['Salsiccia aus der Pelle drücken und krümelig anbraten.', 'Fenchel und Zwiebel dazugeben, mit Weißwein ablöschen.', 'Sahne einrühren, mit der Pasta und Parmesan mischen.'] },
  ];
  const plan = [
    [0, 'abend', r2, 2], [1, 'abend', r4, 2], [2, 'fruehstueck', r3, 1], [3, 'abend', r1, 4], [5, 'abend', null, 2, 'Essen beim Italiener'],
  ].map(([d, slot, rid, servings, title]) => ({
    id: uuid(), household_id: hid, day: todayISO(d), slot, recipe_id: rid, title: title || recipes.find((r) => r.id === rid)?.title || '',
    servings, note: '', created_at: iso(2e8), updated_at: iso(2e8),
  }));
  const pantry = [
    ['Mehl', '🌾', 'backen', '', null], ['Eier', '🥚', 'kuehl', '6 Stück', todayISO(9)], ['Basmatireis', '🍚', 'vorrat', '', null],
    ['Parmesan', '🧀', 'kuehl', 'angebrochen', todayISO(2)], ['Sojasoße', '🥢', 'konserven', '', null], ['Skyr', '🥛', 'kuehl', '', todayISO(-1)],
  ].map(([name, emoji, category, spec, best]) => ({ id: uuid(), household_id: hid, name, emoji, category, spec, best_before: best, created_at: iso(3e8), updated_at: iso(3e8) }));
  const log = [
    ['fruehstueck', 'Overnight Oats mit Skyr', 452, 27, 64, 9, r3, 1],
    ['mittag', 'Vollkornbrot mit Frischkäse', 380, 13, 48, 14, null, null],
  ].map(([meal, label, kcal, protein, carbs, fat, rid, servings]) => ({
    id: uuid(), household_id: hid, user_id: DEMO_USER.id, day: todayISO(), meal, label, recipe_id: rid, food_code: null, grams: null, servings,
    kcal, protein, carbs, fat, fiber: 6, created_at: iso(2e7), updated_at: iso(2e7),
  }));
  for (let d = 1; d <= 5; d++) {
    log.push({ id: uuid(), household_id: hid, user_id: DEMO_USER.id, day: todayISO(-d), meal: 'abend', label: 'Abendessen', recipe_id: null, food_code: null, grams: null, servings: null,
      kcal: 1500 + ((d * 337) % 700), protein: 70 + ((d * 13) % 40), carbs: 180, fat: 60, fiber: 20, created_at: iso(d * 864e5), updated_at: iso(d * 864e5) });
  }
  return {
    recipes, meal_plan: plan, pantry_items: pantry, food_log: log,
    user_settings: [{ id: uuid(), household_id: hid, user_id: DEMO_USER.id, settings: { tax: { profiles: { [new Date().getFullYear()]: 'master' } } }, created_at: iso(1e8), updated_at: iso(1e8) }],
    shopping_templates: [{ id: uuid(), household_id: hid, name: 'Unser Wocheneinkauf', emoji: '🏠', items: ['Milch', 'Skyr', 'Haferflocken', 'Bananen', 'Äpfel', 'Brot', 'Eier', 'Gurke', 'Tomaten'], created_at: iso(4e8), updated_at: iso(4e8) }],
    trip_spots: [[PARTNER, 'Funchal', 32.65, -16.91, 'Hauptstadt von Madeira, Portugal'], [PARTNER, 'Hallstatt', 47.56, 13.65, 'Ort am See, Österreich'], [DEMO_USER.id, 'Hallstatt', 47.56, 13.65, 'Ort am See, Österreich']]
      .map(([by, name, lat, lon, note]) => ({ id: uuid(), household_id: hid, place: 'Weltkarte', item_key: `karte:${by.slice(-8)}:${name.toLowerCase()}`, name, category: 'karte', lat, lon, day: null, position: 0, note, image_url: null, created_at: iso(5e8), updated_at: iso(5e8) })),
  };
}

// „Wir“ im Demo-Modus: Müllplan als Serien, zwei Termine, Kosten, ein paar Date-Einträge
// „Geld“ im Demo-Modus: drei Töpfe und ein paar Steuer-Einträge (Masterstudium)
function demoGeld(hid, iso) {
  const y = new Date().getFullYear();
  const hist = (vals) => vals.map((v, i) => ({ d: todayISO(-30 * (vals.length - 1 - i)), v }));
  const goal = (o) => ({ id: uuid(), household_id: hid, owner_id: null, target: null, target_date: null, note: '', position: 0, created_at: iso(5e9), updated_at: iso(1e8), ...o });
  const savings_goals = [
    goal({ kind: 'notgroschen', name: 'Notgroschen', emoji: '🛟', balance: 3200, target: 5000, monthly: 150, rate: 2.2, history: hist([2400, 2550, 2700, 2850, 3050, 3200]), note: 'Tagesgeld', position: 0 }),
    goal({ kind: 'ziel', name: 'Urlaub Japan', emoji: '✈️', balance: 1150, target: 4500, target_date: `${y + 1}-09-01`, monthly: 200, rate: 2, history: hist([450, 650, 850, 1150]), position: 1 }),
    goal({ kind: 'depot', name: 'ETF-Depot', emoji: '📈', owner_id: DEMO_USER.id, balance: 6840, monthly: 100, rate: 6, history: hist([5900, 6120, 6010, 6380, 6600, 6840]), note: 'MSCI World', position: 2 }),
  ];
  const t = (category, title, meta, day, has_receipt = true) => ({ id: uuid(), household_id: hid, user_id: DEMO_USER.id, year: y, category, title, amount: 0, meta, day, has_receipt, note: '', created_at: iso(1e8), updated_at: iso(1e8) });
  const tax_items = [
    t('fahrt', 'Fahrten zur Uni', { km: 24, days: 110 }, null, false),
    t('homeoffice', 'Lernen zu Hause', { days: 95 }, null, false),
    t('semester', 'Semesterbeitrag WiSe', { amount: 168.5 }, `${y}-09-15`),
    t('semester', 'Semesterbeitrag SoSe', { amount: 168.5 }, `${y}-02-20`),
    t('arbeitsmittel', 'Laptop', { price: 1199, kind: 'computer', share: 80 }, `${y}-04-08`),
    t('literatur', 'Fachbücher & Druck Masterarbeit', { amount: 96.4 }, `${y}-11-02`, false),
    t('telefon', 'Handy & Internet', { monthly: 45, months: 12 }, null, false),
  ];
  return { savings_goals, tax_items, learn_progress: [] };
}

function demoWir(hid, iso) {
  const ev = [];
  const base = { household_id: hid, time: null, note: '', created_by: DEMO_USER.id, created_at: iso(1e8), updated_at: iso(1e8) };
  const monday = (() => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; })();
  const iso2 = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const series = (waste, offsetDays, everyDays, n) => {
    const sid = uuid();
    for (let i = 0; i < n; i++) {
      const d = new Date(monday); d.setDate(d.getDate() + offsetDays + i * everyDays);
      ev.push({ ...base, id: uuid(), kind: 'muell', waste, title: '', day: iso2(d), series_id: sid });
    }
  };
  series('rest', 0, 14, 14); series('bio', 3, 14, 14); series('gelb', 10, 14, 14); series('papier', 12, 56, 4);
  ev.push({ ...base, id: uuid(), kind: 'termin', waste: null, title: 'Geburtstag Mama', day: todayISO(5), time: null, series_id: null });
  ev.push({ ...base, id: uuid(), kind: 'termin', waste: null, title: 'Zahnarzt', day: todayISO(9), time: '08:30', series_id: null });
  const c = (name, emoji, amount, every_months, next_due) => ({ id: uuid(), household_id: hid, name, emoji, amount, every_months, next_due, end_date: null, category: 'sonstiges', note: '', active: true, created_at: iso(2e8), updated_at: iso(2e8) });
  const cost_items = [
    c('Lebensmittel', '🛒', 300, 1, todayISO(12)), c('Strom', '⚡', 72, 1, todayISO(8)), c('Internet', '🌐', 35, 1, todayISO(4)),
    c('Streaming', '🎬', 13.99, 1, todayISO(15)), c('Rundfunkbeitrag', '📺', 55.08, 3, todayISO(26)), c('Haftpflicht', '🛡️', 65.4, 12, todayISO(70)),
    c('Hausrat', '🏡', 89, 12, todayISO(130)), c('Urlaub Madeira', '✈️', 1200, 0, todayISO(160)),
  ];
  const date_log = [
    { id: uuid(), household_id: hid, idea_key: 'blautopf', title: 'Blautopf in Blaubeuren', status: 'done', rating: 5, note: 'Unglaublich blau – nächstes Mal mit Wanderung.', done_on: todayISO(-40), created_by: DEMO_USER.id, created_at: iso(3e9), updated_at: iso(3e9) },
    { id: uuid(), household_id: hid, idea_key: 'nebelhorn', title: 'Nebelhorn & Gipfelblick', status: 'like', rating: null, note: '', done_on: null, created_by: DEMO_USER.id, created_at: iso(2e9), updated_at: iso(2e9) },
  ];
  const date_ideas = [{ id: uuid(), household_id: hid, created_by: PARTNER, title: 'Ramen-Abend: selbst Nudelsuppe kochen', emoji: '🍜', category: 'zuhause', place: 'zu Hause', description: 'Brühe am Vormittag ansetzen, abends Toppings zusammen schnippeln. Rezept liegt in der Küche.', link: null, budget: 1, hours: 3, indoor: true, season: 'all', in_rotation: true, created_at: iso(4e8), updated_at: iso(4e8) }];
  const day = (n) => todayISO(n);
  const wishlist_items = [
    { id: uuid(), household_id: hid, created_by: DEMO_USER.id, wanted_by: DEMO_USER.id, title: 'Stabmixer', kind: 'must', room: 'kueche', price: 39.99, link: null, note: 'alter ist kaputt', status: 'open', bought_at: null, bought_price: null, position: 0, created_at: iso(3e8), updated_at: iso(3e8) },
    { id: uuid(), household_id: hid, created_by: PARTNER, wanted_by: PARTNER, title: 'Duschvorhang', kind: 'must', room: 'bad', price: 25, link: null, note: '', status: 'open', bought_at: null, bought_price: null, position: 0, created_at: iso(2e8), updated_at: iso(2e8) },
    { id: uuid(), household_id: hid, created_by: PARTNER, wanted_by: null, title: 'Esstisch Eiche 160 cm', kind: 'wish', room: 'wohnen', price: 890, link: null, note: 'ausziehbar wäre super', status: 'open', bought_at: null, bought_price: null, position: 0, created_at: iso(5e8), updated_at: iso(5e8) },
    { id: uuid(), household_id: hid, created_by: DEMO_USER.id, wanted_by: DEMO_USER.id, title: 'Siebträgermaschine', kind: 'wish', room: 'kueche', price: null, link: null, note: '', status: 'open', bought_at: null, bought_price: null, position: 0, created_at: iso(6e8), updated_at: iso(6e8) },
    { id: uuid(), household_id: hid, created_by: DEMO_USER.id, wanted_by: null, title: 'Wäscheständer', kind: 'must', room: 'keller', price: 30, link: null, note: '', status: 'bought', bought_at: day(-20), bought_price: 27.9, position: 0, created_at: iso(9e8), updated_at: iso(9e8) },
  ];
  const bucket_items = [
    { id: uuid(), household_id: hid, created_by: PARTNER, title: 'Nordlichter sehen', emoji: '🌌', category: 'reisen', description: 'Am liebsten in Tromsø, im Februar.', target_year: Number(day(0).slice(0, 4)) + 1, steps: [{ t: 'Beste Reisezeit herausfinden', done: true }, { t: 'Urlaub einreichen', done: false }, { t: 'Flug + Hütte buchen', done: false }], status: 'open', done_on: null, done_note: '', rating: null, position: 0, created_at: iso(5e8), updated_at: iso(5e8) },
    { id: uuid(), household_id: hid, created_by: DEMO_USER.id, title: 'Zu Fuß über die Alpen (E5)', emoji: '🏔️', category: 'abenteuer', description: 'Oberstdorf → Meran in 6 Etappen.', target_year: null, steps: [], status: 'open', done_on: null, done_note: '', rating: null, position: 0, created_at: iso(4e8), updated_at: iso(4e8) },
    { id: uuid(), household_id: hid, created_by: DEMO_USER.id, title: 'Heißluftballon fahren', emoji: '🎈', category: 'erleben', description: '', target_year: null, steps: [], status: 'done', done_on: day(-90), done_note: 'Über dem Allgäu bei Sonnenaufgang – unvergesslich.', rating: 5, position: 0, created_at: iso(9e8), updated_at: iso(9e8) },
  ];
  const sport_sessions = [
    { id: uuid(), household_id: hid, user_id: DEMO_USER.id, day: day(0), type: 'laufen', minutes: 35, distance_km: 6.2, together: false, note: '', created_at: iso(1e6), updated_at: iso(1e6) },
    { id: uuid(), household_id: hid, user_id: PARTNER, day: day(-1), type: 'yoga', minutes: 45, distance_km: null, together: false, note: '', created_at: iso(9e7), updated_at: iso(9e7) },
    { id: uuid(), household_id: hid, user_id: DEMO_USER.id, day: day(-8), type: 'fussball', minutes: 90, distance_km: null, together: false, note: 'Training', created_at: iso(7e8), updated_at: iso(7e8) },
    { id: uuid(), household_id: hid, user_id: PARTNER, day: day(-9), type: 'rad', minutes: 60, distance_km: 22, together: true, note: '', created_at: iso(7.5e8), updated_at: iso(7.5e8) },
    { id: uuid(), household_id: hid, user_id: DEMO_USER.id, day: day(-9), type: 'rad', minutes: 60, distance_km: 22, together: true, note: '', created_at: iso(7.5e8), updated_at: iso(7.5e8) },
  ];
  const bd = uuid();
  const blind_dates = [{ id: bd, household_id: hid, created_by: PARTNER, day: day(4), time: '18:30', tip: 'Zieh dich warm an', reveal_at: new Date(`${day(4)}T18:30`).toISOString(), revealed: false, hints_total: 2, event_id: null, created_at: iso(3600e3), updated_at: iso(3600e3) }];
  const blind_hints = [{ id: uuid(), household_id: hid, blind_id: bd, created_by: PARTNER, text: 'Es wird rutschig', show_on: day(0), created_at: iso(3600e3), updated_at: iso(3600e3) }];
  const proposals = [{ id: uuid(), household_id: hid, title: 'Eislaufen', day: day(3), time: '19:00', votes: { [PARTNER]: 'yes' }, status: 'open', created_by: PARTNER, created_at: iso(3600e3), updated_at: iso(3600e3) }];
  const activity_days = [6120, 9480, 7310, 11250, 4890, 8020, 5400].map((steps, i) => ({ id: uuid(), household_id: hid, user_id: DEMO_USER.id, day: day(i - 6), steps, steps_phone: steps, steps_health: null, steps_manual: null, synced_at: null, created_at: iso(1e6), updated_at: iso(1e6) }));
  return { calendar_events: ev, cost_items, date_log, date_events: [], date_ideas, wishlist_items, bucket_items, sport_sessions, activity_days, food_items: [], proposals, blind_dates, blind_secrets: [], blind_hints };
}
