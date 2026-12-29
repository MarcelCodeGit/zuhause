// Einkaufsmodus: Bildschirm bleibt an, Fortschritt, und die App lernt euren Weg durch den Laden.
import { CATEGORY_BY_ID } from './catalog.js';

// Neue Reihenfolge aus der Abhak-Reihenfolge. Nicht besuchte Abteilungen behalten ihren Platz,
// die besuchten werden in der Reihenfolge eingeordnet, in der ihr sie abgelaufen seid.
// order: komplette aktuelle Reihenfolge · visited: Abteilungen in der Reihenfolge des ersten Abhakens
export function learnOrder(order, visited) {
  const seen = [...new Set(visited)].filter((id) => order.includes(id));
  if (seen.length < 3) return null; // zu wenig, um etwas zu lernen
  const slots = order.map((id) => seen.includes(id));
  let next = 0;
  const result = order.map((id, i) => (slots[i] ? seen[next++] : id));
  return result.join() === order.join() ? null : result;
}

// Bildschirm anlassen (wo der Browser es kann). Wird nach dem Zurückkehren in die App neu angefordert.
export function createWakeLock() {
  let lock = null;
  let wanted = false;
  const acquire = async () => {
    if (!wanted || !('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
    try {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener?.('release', () => { lock = null; });
    } catch { lock = null; }
  };
  const onVisible = () => { if (wanted && !lock) acquire(); };
  document.addEventListener('visibilitychange', onVisible);
  return {
    supported: 'wakeLock' in navigator,
    async on() { wanted = true; await acquire(); },
    off() { wanted = false; lock?.release?.().catch(() => {}); lock = null; },
    destroy() { this.off(); document.removeEventListener('visibilitychange', onVisible); },
  };
}

// Liste als Text, z. B. für WhatsApp
// infoOf: Menge und Marke aus dem Prospekt, z. B. „• Mais (1 Dose, Bonduelle Goldmais 1,11 €)“
export function listAsText(list, items, order, infoOf = (i) => ({ rest: i.spec })) {
  const active = items.filter((i) => !i.checked && !i.deleted);
  const lines = [`${list.emoji || '🛒'} ${list.name} – ${active.length} ${active.length === 1 ? 'Artikel' : 'Artikel'}`];
  for (const catId of order) {
    const group = active.filter((i) => (CATEGORY_BY_ID[i.category] ? i.category : 'sonstiges') === catId)
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
    if (!group.length) continue;
    lines.push('', `${CATEGORY_BY_ID[catId].emoji} ${CATEGORY_BY_ID[catId].name}`);
    for (const it of group) {
      const { rest, product, price, soon } = infoOf(it);
      const extra = [rest, product ? [soon ? 'ab Montag' : '', product, price].filter(Boolean).join(' ') : ''].filter(Boolean).join(', ');
      lines.push(`• ${it.name}${extra ? ` (${extra})` : ''}`);
    }
  }
  return lines.join('\n');
}

// Teilen-Menü des Geräts, sonst in die Zwischenablage. Rückgabe: 'shared' | 'copied' | 'cancelled' | 'failed'
export async function shareText({ title, text, url }) {
  if (navigator.share) {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (e) {
      if (e?.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
