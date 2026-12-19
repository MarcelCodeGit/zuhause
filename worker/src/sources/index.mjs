// Alle Preisquellen. Neue Quelle: Datei mit search(watch, ctx) anlegen und hier eintragen
// (und in docs/js/modules/travel/travel.js bei SOURCES, damit man sie in der App auswählen kann).
// Alle Quellen suchen mit deutschem Markt (Google: gl=de + geo_search, Skyscanner: gl=de,
// Airbnb: airbnb.de). Booking.com wird über Google Hotels abgedeckt: Google vergleicht aus
// Deutschland auch Booking.com, Expedia & Co. – eine direkte Booking-Suche über SerpApi
// kann das Land nicht festlegen und liefert deshalb keine verlässlichen deutschen Preise.
import { googleFlights, googleStays } from './google.mjs';
import { skyscanner } from './skyscanner.mjs';
import { airbnb } from './airbnb.mjs';
import { googleExplore } from './explore.mjs';

const STAYS = ['hotel', 'rental', 'villa'];

export const SOURCES = {
  google_flights: { label: 'Google Flights', kinds: ['flight'], search: googleFlights },
  skyscanner: { label: 'Skyscanner', kinds: ['flight'], search: skyscanner },
  google_hotels: { label: 'Google Hotels', kinds: STAYS, search: googleStays },
  airbnb: { label: 'Airbnb', kinds: STAYS, search: airbnb },
  google_explore: { label: 'Google Flights (Entdecken)', kinds: ['explore'], search: googleExplore },
};
const FALLBACK = { flight: 'google_flights', explore: 'google_explore' };

// Welche Quellen fragt dieser Wächter ab? (alte Wächter ohne Auswahl: nur Google)
export function sourcesFor(watch) {
  const fits = (id) => SOURCES[id] && SOURCES[id].kinds.includes(watch.kind);
  const wanted = Array.isArray(watch.params?.sources) ? [...new Set(watch.params.sources.filter(fits))] : [];
  if (wanted.length) return wanted;
  return [FALLBACK[watch.kind] || 'google_hotels'];
}
