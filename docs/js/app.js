// Zuhause – Start der App: Anmeldung, Haushalt, Tabs und Module
import { h, icon, toast, openSheet, store, isStandalone } from './ui.js';
import { createBackend, SCHEMA_VERSION } from './backend.js';
import { MODULES } from './modules/index.js';
import { SyncedCollection } from './sync.js';
import { stash, takeShared, openShare } from './share.js';

// Android „Teilen → Zuhause“: merken, nach dem Start öffnet share.js das Fenster
(() => {
  const q = new URLSearchParams(location.search);
  if (!['shared', 'share_url', 'share_text', 'share_title'].some((k) => q.has(k))) return;
  stash(q);
  history.replaceState(null, '', `${location.pathname}#/heute`);
})();
import { initInstall, installApp, installState, onInstallChange } from './install.js';
import { setAppBadge } from './push.js';

const config = window.ZUHAUSE_CONFIG || {};
const appName = config.appName || 'Zuhause';
const root = document.getElementById('app');
const state = { user: null, household: null, members: [] };
let backend;
let shell = null;

boot().catch((e) => renderFatal(e));

async function boot() {
  document.title = appName;
  initInstall();
  registerServiceWorker();
  backend = await createBackend(config);
  try { state.user = await backend.currentUser(); } catch { state.user = null; }
  backend.onAuthChange((user, event) => {
    if (event === 'SIGNED_OUT' && state.user) {
      state.user = null;
      teardownShell();
      renderAuth();
    }
  });
  await route();
}

// ---------- Ablauf: angemeldet? Haushalt vorhanden? ----------
async function route() {
  if (!state.user) return renderAuth();
  const cacheKey = `zuhause:household:${state.user.id}`;
  const cached = store.get(cacheKey);
  if (cached?.household) {
    state.household = cached.household;
    state.members = cached.members || [];
    if (!shell) renderShell();
  } else if (!shell) {
    renderSplash();
  }
  try {
    const result = await backend.loadHousehold(state.user.id);
    if (!result) {
      store.remove(cacheKey);
      teardownShell();
      return renderOnboarding();
    }
    store.set(cacheKey, result);
    const switched = !state.household || state.household.id !== result.household.id;
    state.household = result.household;
    state.members = result.members;
    if (switched || !shell) { teardownShell(); renderShell(); } else shell.householdChanged();
  } catch (e) {
    if (!cached?.household) renderFatal(e, true);
  }
}

// Zurück in der App: Hat die andere Person inzwischen Vorlieben oder Coupons geändert? Nur dann neu zeichnen
let looked = 0;
async function refreshHousehold() {
  if (document.visibilityState !== 'visible' || !shell || !state.user || !navigator.onLine || Date.now() - looked < 30000) return;
  looked = Date.now();
  const result = await backend.loadHousehold(state.user.id).catch(() => null);
  if (!result || !shell || result.household.id !== state.household?.id) return;
  if (JSON.stringify([result.household, result.members]) === JSON.stringify([state.household, state.members])) return;
  store.set(`zuhause:household:${state.user.id}`, result);
  state.household = result.household;
  state.members = result.members;
  shell.householdChanged();
}
document.addEventListener('visibilitychange', refreshHousehold);

// ---------- Anmeldung ----------
function renderAuth() {
  let mode = 'signin';
  const email = h('input', { class: 'input', type: 'email', autocomplete: 'email', inputmode: 'email', required: true, placeholder: 'name@beispiel.de' });
  const password = h('input', { class: 'input', type: 'password', autocomplete: 'current-password', required: true, minlength: '8', placeholder: 'Mindestens 8 Zeichen' });
  const error = h('div', { class: 'form-error', role: 'alert' });
  const submit = h('button', { class: 'btn block', type: 'submit' });
  const switchText = h('span');
  const switchBtn = h('button', { class: 'btn ghost small', type: 'button', onclick: () => { mode = mode === 'signin' ? 'signup' : 'signin'; update(); } });
  const lead = h('p', { class: 'lead' });
  function update() {
    submit.textContent = mode === 'signin' ? 'Anmelden' : 'Konto erstellen';
    switchText.textContent = mode === 'signin' ? 'Noch kein Konto?' : 'Schon ein Konto?';
    switchBtn.textContent = mode === 'signin' ? 'Registrieren' : 'Anmelden';
    password.autocomplete = mode === 'signin' ? 'current-password' : 'new-password';
    lead.textContent = mode === 'signin' ? 'Schön, dass ihr da seid.' : 'Jede Person bekommt ein eigenes Konto.';
    error.textContent = '';
  }
  const form = h('form', { class: 'card', onsubmit: async (e) => {
    e.preventDefault();
    error.textContent = '';
    submit.disabled = true;
    try {
      if (mode === 'signin') {
        state.user = await backend.signIn(email.value.trim(), password.value);
      } else {
        if (password.value.length < 8) throw new Error('Das Passwort muss mindestens 8 Zeichen haben.');
        const res = await backend.signUp(email.value.trim(), password.value);
        if (res.needsConfirmation) {
          error.textContent = '';
          toast('Konto erstellt. Bitte bestätige die E-Mail und melde dich dann an.', { duration: 8000 });
          mode = 'signin';
          update();
          return;
        }
        state.user = res.user;
      }
      await route();
    } catch (err) {
      error.textContent = err.message || String(err);
    } finally {
      submit.disabled = false;
    }
  } },
    h('label', { class: 'field' }, h('span', { text: 'E-Mail' }), email),
    h('label', { class: 'field' }, h('span', { text: 'Passwort' }), password),
    error,
    submit,
  );
  root.replaceChildren(h('div', { class: 'auth' },
    h('div', { class: 'auth-box' },
      h('img', { class: 'auth-logo', src: 'icons/icon-192.png', alt: '' }),
      h('h1', { text: appName }),
      lead,
      form,
      h('div', { class: 'switch' }, switchText, ' ', switchBtn),
    )));
  update();
}

// ---------- Haushalt anlegen oder beitreten ----------
function renderOnboarding() {
  const name = h('input', { class: 'input', placeholder: 'z. B. Unser Zuhause', maxlength: '60' });
  const myName = h('input', { class: 'input', placeholder: 'Wie sollen wir dich nennen?', maxlength: '40', autocomplete: 'given-name' });
  const code = h('input', { class: 'input', placeholder: 'z. B. 9F3A1C7B', maxlength: '12', autocapitalize: 'characters', autocomplete: 'off', style: { textTransform: 'uppercase', letterSpacing: '.1em' } });
  const myName2 = h('input', { class: 'input', placeholder: 'Wie sollen wir dich nennen?', maxlength: '40', autocomplete: 'given-name' });
  const err1 = h('div', { class: 'form-error', role: 'alert' });
  const err2 = h('div', { class: 'form-error', role: 'alert' });

  async function run(btn, errEl, fn) {
    errEl.textContent = '';
    btn.disabled = true;
    try { await fn(); await route(); } catch (e) { errEl.textContent = e.message; } finally { btn.disabled = false; }
  }
  const createBtn = h('button', { class: 'btn block', type: 'submit', text: 'Haushalt anlegen' });
  const joinBtn = h('button', { class: 'btn block secondary', type: 'submit', text: 'Beitreten' });
  root.replaceChildren(h('div', { class: 'auth' }, h('div', { class: 'auth-box' },
    h('img', { class: 'auth-logo', src: 'icons/icon-192.png', alt: '' }),
    h('h1', { text: 'Fast geschafft' }),
    h('p', { class: 'lead', text: 'Eine Person legt den Haushalt an, die andere tritt mit dem Einladungscode bei.' }),
    h('form', { class: 'card', onsubmit: (e) => { e.preventDefault(); run(createBtn, err1, () => backend.createHousehold(name.value.trim(), myName.value.trim())); } },
      h('h2', { text: 'Neuen Haushalt anlegen', style: { fontSize: '18px', marginBottom: '14px' } }),
      h('label', { class: 'field' }, h('span', { text: 'Name des Haushalts' }), name),
      h('label', { class: 'field' }, h('span', { text: 'Dein Name' }), myName),
      err1, createBtn),
    h('form', { class: 'card', onsubmit: (e) => { e.preventDefault(); run(joinBtn, err2, () => backend.joinHousehold(code.value, myName2.value.trim())); } },
      h('h2', { text: 'Mit Einladungscode beitreten', style: { fontSize: '18px', marginBottom: '14px' } }),
      h('label', { class: 'field' }, h('span', { text: 'Einladungscode' }), code),
      h('label', { class: 'field' }, h('span', { text: 'Dein Name' }), myName2),
      err2, joinBtn),
    h('div', { class: 'switch' }, h('button', { class: 'btn ghost small', type: 'button', text: 'Abmelden', onclick: signOut })),
  )));
}

// ---------- Hauptansicht mit Tabs ----------
function renderShell() {
  const banners = h('div', { class: 'banners' });
  const view = h('main', { class: 'view' });
  let shellEl = null;
  const tabbar = h('nav', { class: 'tabbar', 'aria-label': 'Bereiche' });
  const mounted = new Map();
  const badges = new Map();
  const householdListeners = new Set();
  let active = null;
  let schemaOutdated = false;
  // Gemeinsam genutzte Tabellen (z. B. Vorrat für Einkauf und Küche): eine Instanz pro Tabelle
  const collections = new Map();

  const ctx = {
    backend,
    config,
    appName,
    get user() { return state.user; },
    get household() { return state.household; },
    get members() { return state.members; },
    toast,
    openSheet,
    navigate,
    signOut,
    reloadHousehold: () => route(),
    onHouseholdChange(fn) { householdListeners.add(fn); return () => householdListeners.delete(fn); },
    householdChanged: () => shell?.householdChanged(),
    setBadge(id, count) {
      const el = badges.get(id);
      if (el) { el.textContent = count > 99 ? '99+' : String(count); el.hidden = !count; el.title = `${count} offen`; }
      if (id === 'einkauf') setAppBadge(count);
    },
    reportError(e) {
      if (['PGRST205', '42P01'].includes(e?.code)) return; // Tabelle fehlt noch: Das Banner „Datenbank-Update nötig“ erklärt es
      toast(e?.network ? 'Offline – wird später übertragen.' : (e?.message || 'Da ist etwas schiefgelaufen.'));
    },
    collection(table) {
      let entry = collections.get(table);
      if (!entry) {
        const c = new SyncedCollection({ backend, table, householdId: state.household.id, live: !['blind_secrets', 'blind_hints', 'blind_notes'].includes(table), onError: (e) => ctx.reportError(e) });
        entry = { c, ready: c.start().catch(() => {}) };
        collections.set(table, entry);
      }
      return entry.c;
    },
    collectionReady(table) { ctx.collection(table); return collections.get(table).ready; },
    // Übergabe zwischen Bereichen, z. B. Zutaten aus der Küche → Einkaufsliste
    handoff: new Map(),
  };

  for (const mod of MODULES) {
    if (mod.hidden) continue; // Bereiche ohne eigenen Tab (z. B. „Lernen“ – erreichbar über „Mehr“)
    const badge = h('span', { class: 'badge', hidden: true });
    badges.set(mod.id, badge);
    const tab = h('button', { class: `tab${mod.more ? ' tab-more' : ''}`, type: 'button', dataset: { id: mod.id }, onclick: () => navigate(`#/${mod.id}`) },
      h('span', { class: 'tab-pill' }, icon(mod.icon, 'ic')),
      h('span', { class: 'tab-label', text: mod.title }),
      badge);
    tabbar.append(tab);
  }

  async function activate(id, params) {
    const mod = MODULES.find((m) => m.id === id) || MODULES[0];
    for (const tab of tabbar.children) {
      if (tab.dataset.id === (mod.parent || mod.id)) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    }
    if (active && active !== mod.id) {
      const prev = mounted.get(active);
      if (prev) { prev.el.hidden = true; prev.instance?.hide?.(); }
    }
    active = mod.id;
    shellEl?.setAttribute('data-active', mod.id);
    let entry = mounted.get(mod.id);
    if (!entry) {
      const el = h('section', { class: 'module', 'data-module': mod.id });
      view.append(el);
      entry = { el, instance: null, ready: null };
      mounted.set(mod.id, entry);
      entry.ready = (async () => {
        try {
          const impl = (await mod.load()).default;
          entry.instance = await impl.mount(el, ctx);
          const head = el.querySelector('.mod-head');
          // Kreis mit dem eigenen Anfangsbuchstaben → „Mehr“ (auf dem Handy statt eines eigenen Tabs)
          if (head && mod.id !== 'mehr') {
            const mine = state.members.find((m) => m.user_id === state.user?.id)?.display_name || state.user?.email || '?';
            head.append(h('button', { class: 'avatar-btn', type: 'button', 'aria-label': 'Mehr: Haushalt und Einstellungen', onclick: () => navigate('#/mehr'), text: mine.trim().charAt(0).toUpperCase() || '?' }));
          }
        } catch (e) {
          console.error(e);
          el.replaceChildren(h('div', { class: 'empty' },
            h('div', { class: 'big', text: '😕' }),
            h('strong', { text: 'Dieser Bereich konnte nicht geladen werden.' }),
            h('span', { text: e.message || String(e) })));
        }
      })();
    }
    entry.el.hidden = false;
    entry.el.classList.remove('enter');
    void entry.el.offsetWidth; // Animation neu starten
    entry.el.classList.add('enter');
    await entry.ready;
    if (active === mod.id) entry.instance?.show?.(params);
  }

  function onHash() {
    const [path, query] = location.hash.replace(/^#\/?/, '').split('?');
    activate(path || MODULES[0].id, new URLSearchParams(query || ''));
  }

  // Hinweise oben: Demo-Modus, offline, installieren
  function renderBanners() {
    banners.replaceChildren();
    if (schemaOutdated) {
      banners.append(h('div', { class: 'banner warn' },
        h('span', { class: 'emoji', text: '🛠️' }),
        h('span', { text: 'Datenbank-Update nötig: Bitte supabase/schema.sql im Supabase-SQL-Editor noch einmal ausführen (Anleitung: „Updates einspielen“). Bis dahin klappen neue Funktionen nicht.' })));
    }
    if (backend.mode === 'demo') {
      banners.append(h('div', { class: 'banner warn' },
        h('span', { class: 'emoji', text: '🧪' }),
        h('span', { text: 'Demo-Modus: Daten bleiben nur auf diesem Gerät. Für die Synchronisierung config.js ausfüllen (siehe Anleitung).' })));
    }
    if (!navigator.onLine) {
      banners.append(h('div', { class: 'banner' }, icon('offline'),
        h('span', { text: 'Offline – ihr könnt weiter abhaken, alles wird später übertragen.' })));
    }
    const inst = installState();
    const snoozed = (store.get('zuhause:installSnooze', 0) || 0) > Date.now();
    if (inst !== 'installed' && !snoozed) {
      banners.append(h('div', { class: 'banner' },
        h('span', { class: 'emoji', text: '📲' }),
        h('span', { style: { flex: '1' }, text: `${appName} als App aufs Handy oder den PC holen?` }),
        h('button', { class: 'btn small', type: 'button', text: 'Installieren', onclick: () => installApp(appName) }),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Später', onclick: () => {
          store.set('zuhause:installSnooze', Date.now() + 14 * 86400000);
          renderBanners();
        } }, icon('close'))));
    }
  }

  const onOnline = () => renderBanners();
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOnline);
  const offInstall = onInstallChange(renderBanners);
  window.addEventListener('hashchange', onHash);

  shellEl = h('div', { class: 'shell' }, h('div', { class: 'aurora', 'aria-hidden': 'true' }), banners, view, tabbar);
  root.replaceChildren(shellEl);
  renderBanners();
  onHash();
  takeShared().then((s) => { if (s) openShare(ctx, s); });
  // Passt die Datenbank zur App-Version? (sonst schlagen neue Felder fehl)
  backend.schemaVersion?.().then((v) => {
    if (v < SCHEMA_VERSION) { schemaOutdated = true; renderBanners(); }
  }).catch(() => {});

  shell = {
    householdChanged() { householdListeners.forEach((fn) => fn(state.household, state.members)); },
    destroy() {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOnline);
      offInstall();
      for (const entry of mounted.values()) entry.instance?.destroy?.();
      for (const { c } of collections.values()) c.stop();
      collections.clear();
      setAppBadge(0);
    },
  };
}

function teardownShell() {
  shell?.destroy();
  shell = null;
}

function navigate(hash) {
  if (location.hash === hash) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = hash;
}

async function signOut() {
  await backend.signOut();
  const uid = state.user?.id;
  state.user = null;
  state.household = null;
  teardownShell();
  // lokale Kopien dieses Kontos löschen
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith('zuhause:') && key !== 'zuhause:installSnooze') localStorage.removeItem(key);
    }
  } catch { /* egal */ }
  if (uid) store.remove(`zuhause:household:${uid}`);
  renderAuth();
}

function renderSplash() {
  root.replaceChildren(h('div', { class: 'splash', 'aria-busy': 'true' },
    h('img', { src: 'icons/icon-192.png', alt: '', width: '72', height: '72' })));
}

function renderFatal(e, retry = false) {
  console.error(e);
  root.replaceChildren(h('div', { class: 'auth' }, h('div', { class: 'auth-box card' },
    h('div', { class: 'empty' },
      h('div', { class: 'big', text: e?.network ? '📡' : '⚠️' }),
      h('strong', { text: e?.network ? 'Keine Verbindung' : 'Das hat nicht geklappt' }),
      h('span', { text: e?.message || String(e) })),
    h('div', { class: 'row' },
      retry ? h('button', { class: 'btn', type: 'button', text: 'Nochmal versuchen', onclick: () => route() }) : null,
      state.user ? h('button', { class: 'btn secondary', type: 'button', text: 'Abmelden', onclick: signOut }) : null),
  )));
}

// ---------- Offline-Fähigkeit & Updates ----------
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').catch((e) => console.warn('Service Worker:', e));
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloading) return;
    toast('Neue Version ist da.', {
      actionLabel: 'Neu laden', duration: 12000,
      onAction: () => { reloading = true; location.reload(); },
    });
  });
  // Klick auf eine Benachrichtigung, während die App offen ist
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'navigate' && e.data.url) {
      const url = new URL(e.data.url, location.href);
      if (url.hash) navigate(url.hash);
    }
    // Die andere Person ändert gerade die Einkaufsliste, während die App offen ist
    if (e.data?.type === 'notice' && e.data.title && !location.hash.startsWith('#/einkauf')) {
      const { hash } = new URL(e.data.url || './', location.href);
      toast(e.data.title, hash ? { actionLabel: 'Ansehen', duration: 6000, onAction: () => navigate(hash) } : { duration: 5000 });
    }
  });
}

// Beim Öffnen aus dem Home-Bildschirm: zuletzt benutzten Tab merken
if (isStandalone()) document.documentElement.classList.add('standalone');

