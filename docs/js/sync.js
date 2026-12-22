// Eine Tabelle des Haushalts, lokal gespiegelt:
// - zeigt sofort den letzten Stand (auch offline)
// - Änderungen wirken sofort und werden im Hintergrund übertragen
// - ohne Verbindung landen sie in einer Warteschlange und werden später gesendet
// - Änderungen vom anderen Gerät kommen live herein
import { store, uuid } from './ui.js';

export class SyncedCollection {
  constructor({ backend, table, householdId, onError, live = true }) {
    this.live = live; // false = nie über Realtime (geheime Tabellen)
    this.backend = backend;
    this.table = table;
    this.householdId = householdId;
    this.onError = onError;
    this.cacheKey = `zuhause:${householdId}:${table}`;
    const cached = store.get(this.cacheKey, null);
    this.rows = new Map((cached?.rows || []).map((r) => [r.id, r]));
    this.pending = new Map(cached?.pending || []); // noch zu senden
    this.inFlight = new Map();                     // wird gerade gesendet
    this.listeners = new Set();
    this.flushing = false;
    this.serverLoaded = false;
    this.online = navigator.onLine;
    this.emitQueued = false;
  }

  // ---------- Lesen ----------
  get(id) { return this.rows.get(id); }
  all() { return [...this.rows.values()]; }
  get pendingCount() { return this.pending.size + this.inFlight.size; }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  emit() {
    if (this.emitQueued) return;
    this.emitQueued = true;
    queueMicrotask(() => {
      this.emitQueued = false;
      for (const fn of this.listeners) fn(this);
    });
  }

  // Eigene, noch nicht bestätigte Änderungen über einen Server-Stand legen.
  // Rückgabe null = Zeile ist lokal gelöscht.
  overlay(id, base) {
    let row = base;
    for (const op of [this.inFlight.get(id), this.pending.get(id)]) {
      if (!op) continue;
      if (op.op === 'delete') return null;
      if (row || op.op === 'insert') row = { ...(row || {}), ...op.data };
    }
    return row;
  }

  // ---------- Start / Stopp ----------
  async start() {
    this.emit();
    if (this.live) this.unsubscribe = this.backend.subscribe(
      this.table, { household_id: this.householdId },
      (type, row, old) => this.applyRemote(type, row, old),
      (status) => {
        // Nach einem Verbindungsabbruch einmal alles neu laden, damit nichts fehlt
        if (status === 'SUBSCRIBED') {
          if (this.subscribedOnce) this.refresh();
          this.subscribedOnce = true;
        }
      },
    );
    this.onOnline = () => { this.online = true; this.flush(); this.refresh(); };
    this.onOffline = () => { this.online = false; this.emit(); };
    this.onVisible = () => {
      if (document.visibilityState === 'visible') { this.flush(); this.refresh(); }
    };
    window.addEventListener('online', this.onOnline);
    window.addEventListener('offline', this.onOffline);
    document.addEventListener('visibilitychange', this.onVisible);
    await this.refresh();
    this.flush();
  }

  stop() {
    this.unsubscribe?.();
    window.removeEventListener('online', this.onOnline);
    window.removeEventListener('offline', this.onOffline);
    document.removeEventListener('visibilitychange', this.onVisible);
    clearTimeout(this.flushTimer);
  }

  async refresh() {
    try {
      const serverRows = await this.backend.select(this.table, { eq: { household_id: this.householdId } });
      const next = new Map();
      for (const r of serverRows) {
        const row = this.overlay(r.id, r);
        if (row) next.set(r.id, row);
      }
      // Eigene neue Zeilen, die der Server noch nicht kennt
      for (const id of [...this.inFlight.keys(), ...this.pending.keys()]) {
        if (next.has(id)) continue;
        const row = this.overlay(id, null);
        if (row) next.set(id, row);
      }
      this.rows = next;
      this.serverLoaded = true;
      this.online = true;
      this.save();
      this.emit();
      return true;
    } catch (e) {
      if (e.network) this.online = false;
      else this.onError?.(e);
      this.emit();
      return false;
    }
  }

  applyRemote(type, row, old) {
    if (type === 'DELETE') {
      const id = old?.id;
      if (id && !this.pending.has(id) && !this.inFlight.has(id)) this.rows.delete(id);
    } else if (row?.id) {
      const merged = this.overlay(row.id, row);
      if (merged) this.rows.set(row.id, merged);
      else this.rows.delete(row.id);
    }
    this.save();
    this.emit();
  }

  // ---------- Schreiben ----------
  insert(data) {
    const now = new Date().toISOString();
    const row = { id: uuid(), created_at: now, ...data, household_id: this.householdId, updated_at: now };
    this.rows.set(row.id, row);
    this.queue(row.id, 'insert', row);
    return row;
  }

  patch(id, patch) {
    const current = this.rows.get(id);
    if (!current) return;
    this.rows.set(id, { ...current, ...patch, updated_at: new Date().toISOString() });
    this.queue(id, 'patch', patch);
  }

  remove(id) {
    this.rows.delete(id);
    const op = this.pending.get(id);
    if (op?.op === 'insert' && !this.inFlight.has(id)) this.pending.delete(id); // war nie auf dem Server
    else this.pending.set(id, { op: 'delete', data: {} });
    this.save();
    this.emit();
    this.scheduleFlush();
  }

  queue(id, op, data) {
    const existing = this.pending.get(id);
    if (existing && existing.op !== 'delete') existing.data = { ...existing.data, ...data };
    else this.pending.set(id, { op, data: { ...data } });
    this.save();
    this.emit();
    this.scheduleFlush();
  }

  scheduleFlush(delay = 250) {
    clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => this.flush(), delay);
  }

  async flush() {
    if (this.flushing || this.pending.size === 0) return;
    this.flushing = true;
    let networkFailed = false;
    try {
      for (const id of [...this.pending.keys()]) {
        const op = this.pending.get(id);
        if (!op) continue; // inzwischen zurückgenommen (z. B. „Rückgängig“ während des Sendens)
        this.pending.delete(id);
        this.inFlight.set(id, op);
        try {
          if (op.op === 'insert') await this.backend.upsert(this.table, [op.data], { onConflict: 'id' });
          else if (op.op === 'patch') await this.backend.update(this.table, { id }, op.data);
          else if (op.op === 'delete') await this.backend.remove(this.table, { id });
          this.inFlight.delete(id);
          this.online = true;
        } catch (e) {
          this.inFlight.delete(id);
          if (e.network) {
            // Zurück in die Warteschlange – zusammen mit allem, was inzwischen dazukam
            const newer = this.pending.get(id);
            if (!newer) this.pending.set(id, op);
            else if (newer.op !== 'delete') {
              this.pending.set(id, { op: op.op === 'insert' ? 'insert' : newer.op, data: { ...op.data, ...newer.data } });
            }
            this.online = false;
            networkFailed = true;
            break;
          }
          // Der Server hat die Änderung abgelehnt → verwerfen und neu laden
          console.error(`[${this.table}]`, e);
          this.onError?.(e);
          this.refresh();
        }
      }
    } finally {
      this.flushing = false;
      this.save();
      this.emit();
      if (this.pending.size) this.scheduleFlush(networkFailed ? 15000 : 250);
    }
  }

  save() {
    // inFlight wird mitgespeichert, falls die App mitten im Senden geschlossen wird
    const pending = new Map(this.inFlight);
    for (const [id, op] of this.pending) {
      const prev = pending.get(id);
      pending.set(id, prev && op.op !== 'delete' ? { op: prev.op === 'insert' ? 'insert' : op.op, data: { ...prev.data, ...op.data } } : op);
    }
    store.set(this.cacheKey, { rows: [...this.rows.values()], pending: [...pending] });
  }
}
