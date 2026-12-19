// =====================================================================
//  Vorlage für ein neues Modul (Tab).
//  Kopieren, umbenennen und in js/modules/index.js eintragen.
//
//  ctx enthält u. a.:
//   ctx.backend      – Datenzugriff (select, insert, update, remove, subscribe …)
//   ctx.household    – { id, name, invite_code }
//   ctx.user         – angemeldete Person
//   ctx.toast(text)  – kurzer Hinweis unten
//   ctx.openSheet()  – Fenster von unten (siehe js/ui.js)
//   ctx.setBadge(id, zahl) – Zahl am Tab
//
//  Für synchronisierte Daten: eine Tabelle mit household_id anlegen
//  (siehe supabase/schema.sql als Muster, inkl. Row Level Security) und
//  SyncedCollection aus js/sync.js verwenden – dann gibt es Offline-Modus
//  und Echtzeit-Abgleich automatisch.
// =====================================================================
import { h } from '../../ui.js';

export default {
  async mount(root, ctx) {
    root.append(
      h('header', { class: 'mod-head' }, h('h1', { class: 'grow', text: 'Vorlage' })),
      h('div', { class: 'card' },
        h('p', { text: `Hallo aus dem Haushalt „${ctx.household.name}“!` })),
    );
    return {
      show() { /* Tab wird angezeigt */ },
      hide() { /* Tab wird verlassen */ },
      destroy() { /* Abmelden: Abos beenden */ },
    };
  },
};
