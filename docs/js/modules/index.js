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
//  tagline: kleine Zeile über der Überschrift (optional)
// =====================================================================
export const MODULES = [
  { id: 'heute', title: 'Heute', icon: 'sun', tagline: '', load: () => import('./heute/heute.js') },
  { id: 'einkauf', title: 'Einkauf', icon: 'cart', tagline: '', load: () => import('./shopping/shopping.js') },
  { id: 'kueche', title: 'Küche', icon: 'pot', tagline: 'Was kochen wir heute?', load: () => import('./kitchen/kitchen.js') },
  { id: 'wir', title: 'Wir', icon: 'heart', tagline: 'Kalender, Dates, Bucket List & Sport', load: () => import('./wir/wir.js') },
  { id: 'geld', title: 'Geld', icon: 'wallet', tagline: 'Konto, Sparen & Steuer', load: () => import('./geld/geld.js') },
  { id: 'reisen', title: 'Reisen', icon: 'plane', tagline: 'Preise & Ziele im Blick', load: () => import('./travel/travel.js') },
  // { id: 'vorlage', title: 'Vorlage', icon: 'list', load: () => import('./vorlage/vorlage.js') },
  // Ohne eigenen Tab (parent = welcher Tab leuchtet)
  { id: 'angebote', title: 'Angebote', icon: 'cart', tagline: 'Prospekt eures Marktes', hidden: true, parent: 'einkauf', load: () => import('./angebote/angebote.js') },
  { id: 'anschaffungen', title: 'Anschaffungen', icon: 'cart', tagline: 'Must-haves & Wünsche für die Wohnung', hidden: true, parent: 'einkauf', load: () => import('./anschaffungen/anschaffungen.js') },
  { id: 'lernen', title: 'Lernen', icon: 'sparkle', tagline: 'Jede Woche ein Thema', hidden: true, parent: 'mehr', load: () => import('./lernen/lernen.js') },
  { id: 'mehr', title: 'Mehr', icon: 'user', more: true, tagline: 'Haushalt & Einstellungen', load: () => import('./settings/settings.js') },
];
