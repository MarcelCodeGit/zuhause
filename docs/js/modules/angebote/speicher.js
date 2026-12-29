// Gemeinsame Einstellungen des Haushalts lesen und ändern (Markt, Vorlieben, Coupons). Beide Handys sehen dasselbe.
import { store, toast } from '../../ui.js';
import { readCoupons } from './coupons.js';

export function createSettings(ctx) {
  const settings = () => ctx.household.settings || {};
  let queue = Promise.resolve();
  // Erst den neuesten Stand holen, damit nichts von der anderen Person verloren geht. change darf zweimal laufen
  const save = (key, change) => {
    const id = ctx.household.id;
    const local = change(settings()[key] || {});
    // Auch im gemerkten Stand auf dem Gerät, sonst zeigt der nächste Start kurz die alten Werte
    const keep = (next) => { if (ctx.household?.id !== id) return; ctx.household.settings = next; const k = `zuhause:household:${ctx.user.id}`; const old = store.get(k); if (old?.household?.id === id) store.set(k, { ...old, household: { ...old.household, settings: next } }); };
    keep({ ...settings(), [key]: local }); // sofort sichtbar
    queue = queue.then(async () => {
      let fresh = settings();
      try { const [row] = await ctx.backend.select('households', { eq: { id }, columns: 'settings' }); if (row?.settings) fresh = row.settings; } catch { /* offline: lokaler Stand */ }
      const next = { ...fresh, [key]: change(fresh[key] || {}) };
      await ctx.backend.update('households', { id }, { settings: next });
      keep(next);
    }).catch((e) => toast(e.network ? 'Offline. Bitte später noch einmal speichern.' : e.message));
    return queue;
  };
  return { settings, save };
}

// Nur die Coupons: für Einkaufsliste und „Teilen an Zuhause“, ohne die Gerichte zu laden
export function createCoupons(ctx, { settings, save } = createSettings(ctx)) {
  return {
    ctx,
    coupons: () => readCoupons(settings().coupons),
    // Einkaufsliste und Angebote zeigen dieselben Coupons, deshalb allen Bescheid geben
    saveCoupons: (change) => { const done = save('coupons', (cur) => ({ list: change(readCoupons(cur)) })); ctx.householdChanged?.(); return done; },
  };
}
