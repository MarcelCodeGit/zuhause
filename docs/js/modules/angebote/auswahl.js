// Mehrere Marken im Angebot passen zu einem Artikel: alle zeigen und eine wählen. Das günstigste steht oben.
import { h, openSheet } from '../../ui.js';

// „0,10 € Bonus“ bleibt in einer Zeile
export const together = (text) => text.replace(/ (€|Bonus|pro)/g, '\u00a0$1');

// deals: aus dealsFrom() oder dealFinder(), sortiert. current = key der gezeigten Marke. onPick(deal, istGünstigstes)
export function openAuswahl({ name, deals, current = '', onPick }) {
  const best = deals[0];
  const priced = deals.filter((d) => d.p != null);
  const lowest = priced.reduce((a, b) => (b.p < a.p ? b : a), priced[0]);
  const tag = (d) => (d === best ? 'Am günstigsten' : d === lowest && lowest.p < best.p ? 'Kleinster Preis' : '');
  const row = (d) => h('button', { class: 'list-row an-choice', type: 'button', role: 'radio', 'aria-checked': String(d.key === current), onclick: () => { sheet.close(); onPick(d, d === best); } },
    h('span', { class: 'an-dot', 'aria-hidden': 'true' }),
    h('span', { class: 'grow' }, h('span', { class: 'title', text: d.product || d.name }), h('span', { class: 'sub', text: together([d.size, d.base, d.bonus ? `${d.bonus} Bonus` : ''].filter(Boolean).join(' · ')) }), tag(d) ? h('span', { class: `pill${d === best ? ' deal' : ''}`, text: tag(d) }) : null),
    h('strong', { class: 'an-choice-p', text: d.price || 'Preis im Markt' }));
  const sheet = openSheet({
    title: `${name} im Angebot`,
    body: [h('div', { class: 'list', role: 'radiogroup', 'aria-label': 'Welche Marke?' }, deals.map(row)),
      deals.filter((d) => / pro (kg|l)$/.test(d.base || '')).length > 1 ? h('p', { class: 'hint', style: { margin: '12px 4px 0' }, text: 'Verglichen wird der Preis pro Kilo oder Liter, weil die Packungen verschieden groß sind.' }) : null],
  });
}
