// Kleine Helfer für Oberfläche, Formatierung und lokalen Speicher.

// ---------- DOM ----------
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key === 'html') el.innerHTML = value; // nur für eigene, feste Inhalte (Icons)
    else if (key === 'style' && typeof value === 'object') Object.assign(el.style, value);
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key === 'value') el.value = value;
    else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (value === true) el.setAttribute(key, '');
    else el.setAttribute(key, String(value));
  }
  appendChildren(el, children);
  return el;
}

export function appendChildren(el, children) {
  for (const child of children.flat(Infinity)) {
    if (child == null || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

// ---------- Icons (eigene, schlichte Linien-Icons) ----------
const PATHS = {
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2.5 3.5h2.6l2.4 12h11.2l2-8.5H6.3"/>',
  plane: '<path d="M21 15.5v-1.8l-8-5V3.8a1.5 1.5 0 0 0-3 0v4.9l-8 5v1.8l8-2.4v4.7l-2.4 1.9v1.4l3.9-1.1 3.9 1.1v-1.4L13 17.8v-4.7z"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.6" fill="currentColor" stroke="none"/>',
  home: '<path d="M3.5 11.2 12 4l8.5 7.2"/><path d="M6 9.6V20h12V9.6"/><path d="M10 20v-5.5h4V20"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.3-4.3"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  edit: '<path d="M4 20h4L19.2 8.8a2.8 2.8 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  up: '<path d="m6 15 6-6 6 6"/>',
  right: '<path d="m9 6 6 6-6 6"/>',
  bell: '<path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.8 1.8H4.2z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  sort: '<path d="M7 20V4M3.5 7.5 7 4l3.5 3.5M17 4v16M13.5 16.5 17 20l3.5-3.5"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/>',
  pause: '<path d="M8.5 5v14M15.5 5v14"/>',
  play: '<path d="M7.5 5.2v13.6L19 12z"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2.2"/><path d="M5 15V5.5A1.5 1.5 0 0 1 6.5 4H15"/>',
  share: '<path d="M12 3.5v12M7.5 8 12 3.5 16.5 8"/><path d="M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6"/>',
  logout: '<path d="M10 4H5.5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1H10"/><path d="m15 16 4-4-4-4M19 12H9.5"/>',
  undo: '<path d="M9 14.5 4 9.5l5-5"/><path d="M4 9.5h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r=".9" fill="currentColor"/><circle cx="4.5" cy="12" r=".9" fill="currentColor"/><circle cx="4.5" cy="18" r=".9" fill="currentColor"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14"/>',
  offline: '<path d="M3 3l18 18"/><path d="M8.6 16.4a5 5 0 0 1 6.8 0M5.2 12.9a10 10 0 0 1 4.3-2.4M18.8 12.9a10 10 0 0 0-2.2-1.6M2 9.3a15 15 0 0 1 4.3-2.6M22 9.3A15 15 0 0 0 11 5.6"/><circle cx="12" cy="20" r=".9" fill="currentColor"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l3 3M14.5 8.5l2 2"/>',
  user: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  mic: '<rect x="9" y="3" width="6" height="11.5" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/>',
  dots: '<circle cx="12" cy="5.5" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><circle cx="12" cy="18.5" r="1.6" fill="currentColor" stroke="none"/>',
  paste: '<rect x="5" y="4.5" width="14" height="16" rx="2.2"/><path d="M9 4.5V3.8A1.3 1.3 0 0 1 10.3 2.5h3.4A1.3 1.3 0 0 1 15 3.8v.7M9 10h6M9 14h6M9 18h3.5"/>',
  chart: '<path d="M4 4v16h16"/><path d="m7.5 14.5 3.5-4 3 2.5 5-6.5"/>',
  archive: '<rect x="3.5" y="4.5" width="17" height="4.5" rx="1.2"/><path d="M5 9v9.5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  pot: '<path d="M4 10h16v6.5A3.5 3.5 0 0 1 16.5 20h-9A3.5 3.5 0 0 1 4 16.5z"/><path d="M2 10h2M20 10h2M9 6.5c0-1 1-1.5 1-2.5M13 6.5c0-1 1-1.5 1-2.5"/>',
  minus: '<path d="M5 12h14"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2.2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"/><path d="M5 19c3-4 6-6.5 10-8.5"/>',
  pin: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  route: '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h7.5a3 3 0 0 0 0-6h-7a3 3 0 0 1 0-6H16"/>',
  barcode: '<path d="M4 6v12M7 6v12M10.5 6v12M14 6v12M16.5 6v12M20 6v12"/>',
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  camera: '<path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.5" r="3.6"/>',
  wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v4"/><path d="M4 7.5v10A2.5 2.5 0 0 0 6.5 20H20V9H6.5A2.5 2.5 0 0 1 4 7.5z"/><circle cx="16" cy="14.5" r="1.2"/>',
  sparkle: '<path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  shuffle: '<path d="M4 7h3.5c4.5 0 4.5 10 9 10H20M4 17h3.5c1.6 0 2.6-1.3 3.4-3M14 10c.8-1.7 1.8-3 3.5-3H20"/><path d="m17.5 4.5 2.5 2.5-2.5 2.5M17.5 14.5l2.5 2.5-2.5 2.5"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.3 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.3-3.8-8.5s1.2-6.1 3.8-8.5z"/>',
  layers: '<path d="m12 4 8.5 4.5L12 13 3.5 8.5z"/><path d="m4 12.5 8 4.2 8-4.2M4 16.3l8 4.2 8-4.2"/>',
  star: '<path d="m12 4 2.4 5 5.4.7-4 3.8 1 5.4L12 16.3 7.2 18.9l1-5.4-4-3.8 5.4-.7z"/>',
};

export function icon(name, cls = 'icon') {
  const span = document.createElement('span');
  span.className = cls;
  span.setAttribute('aria-hidden', 'true');
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${PATHS[name] || ''}</svg>`;
  return span;
}

// ---------- Hinweis-Leiste ("Toast") ----------
let toastEl = null;
let toastTimer = null;
// Ein offenes Fenster liegt über allem. Damit die Meldung darüber steht und sich antippen lässt, zieht sie so lange dort ein
function placeToast() {
  const host = [...document.querySelectorAll('dialog[open]')].pop() || document.body;
  if (toastEl.parentNode !== host) host.append(toastEl);
  if (host === document.body || !toastEl.showPopover) { toastEl.removeAttribute('popover'); return; }
  toastEl.setAttribute('popover', 'manual');
  try { if (toastEl.matches(':popover-open')) toastEl.hidePopover(); toastEl.showPopover(); } catch { toastEl.removeAttribute('popover'); }
}
export function toast(message, { actionLabel, onAction, duration = 3800 } = {}) {
  toastEl ||= h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' });
  placeToast();
  clearTimeout(toastTimer);
  toastEl.replaceChildren(h('span', { class: 'msg', text: message }));
  toastEl.classList.toggle('no-action', !actionLabel);
  if (actionLabel) {
    toastEl.append(h('button', {
      text: actionLabel,
      onclick: () => { hideToast(); onAction?.(); },
    }));
  }
  requestAnimationFrame(() => toastEl.classList.add('show'));
  toastTimer = setTimeout(hideToast, duration);
}
export function hideToast() {
  clearTimeout(toastTimer);
  toastEl?.classList.remove('show');
}

// ---------- Bottom Sheet (Dialog von unten) ----------
export function openSheet({ title, body, footer, onClose, wide = false }) {
  const titleEl = h('h2', { text: title, tabindex: '-1', autofocus: true });
  const dlg = h('dialog', { class: 'sheet' + (wide ? ' wide' : ''), 'aria-label': title },
    h('div', { class: 'sheet-head' },
      titleEl,
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Schließen', onclick: () => close() }, icon('close')),
    ),
    h('div', { class: 'sheet-body' }, body),
    footer ? h('div', { class: 'sheet-foot' }, footer) : null,
  );
  let closed = false;
  function close() {
    if (closed) return;
    closed = true;
    const stays = toastEl && dlg.contains(toastEl); // die Meldung überlebt ihr Fenster
    if (dlg.open) dlg.close();
    if (stays) placeToast();
    dlg.remove();
    onClose?.();
  }
  dlg.addEventListener('close', close);
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  // Tipp auf den abgedunkelten Hintergrund schließt
  dlg.addEventListener('pointerdown', (e) => { if (e.target === dlg) dlg.dataset.downOnBackdrop = '1'; });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg && dlg.dataset.downOnBackdrop === '1') close();
    delete dlg.dataset.downOnBackdrop;
  });
  document.body.append(dlg);
  dlg.showModal();
  titleEl.focus({ preventScroll: true });
  return { el: dlg, close };
}

export function confirmDialog(message, { title = 'Sicher?', ok = 'OK', cancel = 'Abbrechen', danger = false } = {}) {
  return new Promise((resolve) => {
    let result = false;
    const sheet = openSheet({
      title,
      body: h('p', { text: message, style: { margin: '4px 0 8px' } }),
      footer: [
        h('button', { class: 'btn secondary', type: 'button', text: cancel, onclick: () => sheet.close() }),
        h('button', { class: 'btn' + (danger ? ' danger' : ''), type: 'button', text: ok, onclick: () => { result = true; sheet.close(); } }),
      ],
      onClose: () => resolve(result),
    });
  });
}

// ---------- Formatierung ----------
const priceFormats = new Map();
export function fmtPrice(value, currency = 'EUR') {
  if (value == null || Number.isNaN(Number(value))) return '–';
  const n = Number(value);
  const digits = n >= 100 || Number.isInteger(n) ? 0 : 2;
  const key = currency + digits;
  if (!priceFormats.has(key)) {
    priceFormats.set(key, new Intl.NumberFormat('de-DE', { style: 'currency', currency, minimumFractionDigits: digits, maximumFractionDigits: digits }));
  }
  return priceFormats.get(key).format(n);
}

export function parseDate(isoDate) {
  // "2027-07-01" als Kalendertag (ohne Zeitzonen-Verschiebung)
  const [y, m, d] = String(isoDate).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12);
}
export function fmtDate(isoDate, { year = true, weekday = false } = {}) {
  if (!isoDate) return '';
  return new Intl.DateTimeFormat('de-DE', {
    day: '2-digit', month: '2-digit', year: year ? 'numeric' : undefined, weekday: weekday ? 'short' : undefined,
  }).format(parseDate(isoDate));
}
export function todayISO(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function nightsBetween(a, b) {
  return Math.round((parseDate(b) - parseDate(a)) / 86400000);
}

export function relTime(iso, now = Date.now()) {
  if (!iso) return '';
  const diff = (new Date(iso).getTime() - now) / 1000;
  const abs = Math.abs(diff);
  const future = diff > 0;
  let text;
  if (abs < 60) return future ? 'gleich' : 'gerade eben';
  if (abs < 3600) text = `${Math.round(abs / 60)} Min.`;
  else if (abs < 86400) text = `${Math.round(abs / 3600)} Std.`;
  else {
    const days = Math.round(abs / 86400);
    text = `${days} ${days === 1 ? 'Tag' : 'Tagen'}`;
  }
  return future ? `in ${text}` : `vor ${text}`;
}

// ---------- Sonstiges ----------
export function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const hex = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const store = {
  get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      return raw == null ? fallback : JSON.parse(raw);
    } catch { return fallback; }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* Speicher voll oder privat */ }
  },
  remove(key) {
    try { localStorage.removeItem(key); } catch { /* egal */ }
  },
};

export function debounce(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

export function deviceLabel() {
  const ua = navigator.userAgent;
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows-PC';
  if (/Macintosh/i.test(ua)) return 'Mac';
  return 'Gerät';
}

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}
export function isIOS() {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

// Inhalt ersetzen; null/false werden übersprungen, Arrays aufgelöst
export function fill(el, ...children) {
  el.replaceChildren();
  return appendChildren(el, children);
}
