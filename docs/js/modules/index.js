// =====================================================================
//  Hier sind alle Bereiche (Tabs) der App eingetragen.
//
//  Neue Funktion hinzufügen:
//   1. Ordner anlegen, z. B. js/modules/putzplan/putzplan.js
//   2. Die Datei exportiert ein Objekt mit mount(element, ctx) – siehe
//      js/modules/vorlage/vorlage.js als Beispiel.
//   3. Hier eine Zeile ergänzen. Fertig.
//
//  icon: einer der Namen aus js/ui.js (cart, plane, home, list, bell, more …)
// =====================================================================
export const MODULES = [
  { id: 'einkauf', title: 'Einkauf', icon: 'cart', load: () => import('./shopping/shopping.js') },
  { id: 'kueche', title: 'Küche', icon: 'pot', load: () => import('./kitchen/kitchen.js') },
  { id: 'reisen', title: 'Reisen', icon: 'plane', load: () => import('./travel/travel.js') },
  // { id: 'vorlage', title: 'Vorlage', icon: 'list', load: () => import('./vorlage/vorlage.js') },
  { id: 'mehr', title: 'Mehr', icon: 'more', load: () => import('./settings/settings.js') },
];
