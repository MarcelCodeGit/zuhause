// Reise-Preiswächter: Flüge, „Überall hin“, Hotels, Ferienwohnungen und Villen.
// Gesucht wird im Hintergrund (GitHub Actions, siehe worker/). Fällt ein Preis unter
// eure Schwelle, kommt eine Push-Nachricht auf alle eingeschalteten Geräte.
import { h, icon, toast, fmtPrice, relTime } from '../../ui.js';
import { SyncedCollection } from '../../sync.js';
import { getPushState, enablePush } from '../../push.js';
import { showInstallHelp } from '../../install.js';
import {
  KINDS, SOURCES, FREE_SEARCHES, WORKER_EVERY_H, viaText, sourcesOf, searchesPerMonth, subtitle, insightBox,
  destinationList, isPast, safeLink,
} from './common.js';
import { openWatchForm } from './form.js';
import { openWatchDetail } from './detail.js';
import { createGuide } from './guide.js';

export { KINDS, SOURCES, sourcesOf };

export default {
  async mount(root, ctx) {
    const hid = ctx.household.id;
    const watches = new SyncedCollection({ backend: ctx.backend, table: 'travel_watches', householdId: hid, onError: (e) => ctx.reportError(e) });
    const pointsCache = new Map();
    let usage = null;
    let highlight = null;
    let visible = true;
    let archiveOpen = false;

    const pushBox = h('div');
    const summary = h('div', { class: 'summary' });
    const listEl = h('div', { class: 'stack' });
    const archiveEl = h('div');
    // Zwei Bereiche: Preiswächter und Reiseziel-Guide („Entdecken“)
    let pane = 'watch';
    let guide = null;
    const newBtn = h('button', { class: 'btn small', type: 'button', onclick: () => openForm(null) }, icon('plus'), 'Neu');
    const paneTabs = h('div', { class: 'subtabs', role: 'tablist', 'aria-label': 'Reisen' });
    const watchPane = h('div', {}, pushBox, summary, listEl, archiveEl);
    const guidePane = h('div', { hidden: true });
    root.append(
      h('header', { class: 'mod-head' }, h('h1', { class: 'grow', text: 'Reisen' }), newBtn),
      paneTabs, watchPane, guidePane);
    function setPane(p, place) {
      pane = p;
      paneTabs.replaceChildren(...[['watch', 'Preiswächter'], ['guide', 'Entdecken']].map(([id, label]) => h('button', {
        type: 'button', role: 'tab', 'aria-selected': String(id === pane), text: label, onclick: () => setPane(id),
      })));
      watchPane.hidden = pane !== 'watch';
      guidePane.hidden = pane !== 'guide';
      newBtn.hidden = pane !== 'watch';
      if (pane === 'guide') {
        if (!guide) guide = createGuide(guidePane, { ctx, watches });
        guide.show(place);
      }
    }
    setPane('watch');

    const openForm = (existing, template = null) => openWatchForm({
      watches, existing, template, onSaved: (id) => { highlight = id; render(); },
    });

    // ---------- Push-Hinweis ----------
    async function renderPush() {
      let state;
      try { state = await getPushState(ctx.config); } catch { state = 'unsupported'; }
      const box = (emoji, text, button) => h('div', { class: 'card', style: { marginBottom: '14px', display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' } },
        h('span', { class: 'emoji', style: { fontSize: '26px' }, text: emoji }),
        h('span', { style: { flex: '1 1 200px' }, text }), button);
      if (state === 'enabled') return pushBox.replaceChildren();
      if (ctx.backend.mode === 'demo') {
        return pushBox.replaceChildren(box('🔕', 'Im Demo-Modus gibt es keine Push-Nachrichten. Nach der Einrichtung meldet sich die App hier, sobald ein Preis unter eure Schwelle fällt.'));
      }
      const texts = {
        off: ['🔔', 'Schaltet Benachrichtigungen ein, damit ihr Schnäppchen sofort mitbekommt – auf jedem Gerät einzeln.'],
        'ios-install': ['📲', 'Auf dem iPhone gibt es Push-Nachrichten nur, wenn die App vom Home-Bildschirm aus geöffnet wird.'],
        denied: ['🔕', 'Benachrichtigungen sind auf diesem Gerät blockiert. Bitte in den Einstellungen für diese App erlauben.'],
        unsupported: ['🔕', 'Dieser Browser kann keine Push-Nachrichten empfangen. Tipp: App installieren oder anderen Browser nutzen.'],
        'not-configured': ['🔧', 'Push ist noch nicht eingerichtet: In config.js fehlt der „vapidPublicKey“ (siehe Anleitung, Schritt 3).'],
      };
      const [emoji, text] = texts[state] || texts.unsupported;
      let button = null;
      if (state === 'off') {
        button = h('button', { class: 'btn small', type: 'button', onclick: async () => {
          button.disabled = true;
          try { await enablePush(ctx.backend, ctx.household, ctx.config); toast('Benachrichtigungen sind an 🔔'); } catch (e) { toast(e.message); }
          button.disabled = false;
          renderPush();
        } }, icon('bell'), 'Einschalten');
      } else if (state === 'ios-install') {
        button = h('button', { class: 'btn small secondary', type: 'button', text: 'So geht’s', onclick: () => showInstallHelp(ctx.appName) });
      }
      pushBox.replaceChildren(box(emoji, text, button));
    }

    // ---------- Übersicht ----------
    async function loadUsage() {
      try {
        const month = new Date().toISOString().slice(0, 7);
        const rows = await ctx.backend.select('api_usage', { eq: { month } });
        usage = rows[0]?.searches ?? 0;
      } catch { usage = null; }
      renderSummary();
    }

    function renderSummary() {
      const active = watches.all().filter((w) => w.active);
      const planned = active.reduce((sum, w) => sum + searchesPerMonth(w), 0);
      const deals = active.filter((w) => w.last_price != null && Number(w.last_price) <= Number(w.threshold)).length;
      summary.replaceChildren(...[
        h('span', {}, h('b', { text: String(active.length) }), ' Wächter aktiv'),
        deals ? h('span', { class: 'pill deal', text: `🎉 ${deals} unter der Schwelle` }) : null,
        h('span', {}, 'ca. ', h('b', { text: String(planned) }), ' Suchen/Monat geplant'),
        usage != null ? h('span', {}, h('b', { text: String(usage) }), ` von ${FREE_SEARCHES} gratis verbraucht`) : null,
        planned > FREE_SEARCHES - 10 ? h('span', { class: 'pill error', text: 'Mehr als das Gratis-Kontingent – seltener suchen lassen' }) : null,
      ].filter(Boolean));
    }

    // ---------- Preisverlauf ----------
    async function loadPoints(w, limit = 30) {
      const key = `${w.id}|${w.last_checked_at || ''}|${limit}`;
      if (!pointsCache.has(key)) {
        const rows = (await ctx.backend.select('price_points', { eq: { watch_id: w.id }, order: 'checked_at', ascending: false, limit })).reverse();
        pointsCache.set(key, rows);
      }
      return pointsCache.get(key);
    }

    function sparkline(rows, threshold) {
      const pts = rows.filter((r) => r.price != null).slice(-30);
      if (pts.length < 2) return null;
      const W = 300; const H = 56; const pad = 5;
      const vals = pts.map((p) => Number(p.price));
      let min = Math.min(...vals, Number(threshold));
      let max = Math.max(...vals, Number(threshold));
      if (max - min < 1) { max += 1; min -= 1; }
      const x = (i) => pad + (i * (W - 2 * pad)) / (vals.length - 1);
      const y = (v) => pad + (H - 2 * pad) * (1 - (v - min) / (max - min));
      const line = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
      const area = `${line} L${x(vals.length - 1).toFixed(1)},${H} L${x(0).toFixed(1)},${H} Z`;
      const last = vals.length - 1;
      const wrap = h('div');
      // Nur eigene Zahlen – keine Daten von außen im Markup
      wrap.innerHTML = `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Preisverlauf der letzten ${vals.length} Prüfungen">`
        + `<path class="area" d="${area}"/>`
        + `<line class="thr" x1="0" x2="${W}" y1="${y(threshold).toFixed(1)}" y2="${y(threshold).toFixed(1)}" vector-effect="non-scaling-stroke"/>`
        + `<path class="line" d="${line}" vector-effect="non-scaling-stroke"/>`
        + `<path d="M${x(last).toFixed(1)},${y(vals[last]).toFixed(1)}h0" stroke="var(--accent)" stroke-width="8" stroke-linecap="round" vector-effect="non-scaling-stroke"/>`
        + '</svg>';
      return wrap.firstChild;
    }

    async function fillSpark(w, slot, priceRow) {
      try {
        const rows = await loadPoints(w, 30);
        const svg = sparkline(rows, w.threshold);
        if (svg) slot.replaceChildren(svg);
        // Hat die letzte Suche einen neuen Tiefstpreis gebracht?
        const vals = rows.filter((x) => x.price != null).map((x) => Number(x.price));
        if (priceRow && vals.length >= 2 && vals[vals.length - 1] < Math.min(...vals.slice(0, -1))) {
          priceRow.append(h('span', { class: 'pill low', text: '📉 Neuer Tiefstpreis' }));
        }
      } catch { /* offline: einfach ohne Verlauf */ }
    }

    function toggleActive(w) {
      watches.patch(w.id, { active: !w.active, next_check_at: new Date().toISOString(), last_error: null });
      toast(w.active ? 'Pausiert – es wird nicht mehr gesucht.' : 'Läuft wieder – die nächste Suche kommt bald.');
    }

    const showDetail = (w) => openWatchDetail(w, {
      watches, loadPoints, toggleActive,
      edit: (x) => openForm(watches.get(x.id) || x),
      copy: (x) => openForm(null, x),
      explore: (place) => setPane('guide', place),
    });

    // ---------- Karten ----------
    function card(w) {
      const kind = KINDS[w.kind] || KINDS.flight;
      const price = w.last_price != null ? Number(w.last_price) : null;
      const below = price != null && price <= Number(w.threshold);
      const now = Date.now();
      let status;
      if (!w.active) status = h('span', { class: 'pill', text: 'Pausiert' });
      else if (w.last_error) status = h('span', { class: 'pill error', text: w.last_error });
      else if (price == null && w.last_checked_at) status = h('span', { class: 'pill', text: 'Gerade keine Angebote gefunden' });
      else if (price == null) status = h('span', { class: 'pill', text: 'Wartet auf die erste Suche' });
      else if (below) status = h('span', { class: 'pill deal', text: w.kind === 'explore' ? '🎉 Ziel unter eurer Schwelle' : '🎉 Unter eurer Schwelle' });
      else status = h('span', { class: 'pill', text: `${fmtPrice(price - Number(w.threshold), w.currency)} über Schwelle` });

      const next = Math.max(new Date(w.next_check_at).getTime(), now);
      const meta = [
        `Schwelle ${fmtPrice(w.threshold, w.currency)}`,
        w.kind === 'explore' ? null : `sucht bei ${sourcesOf(w).map((id) => SOURCES[id]?.label || id).join(', ')}`,
        w.best_price != null ? `Bestpreis bisher ${fmtPrice(w.best_price, w.currency)}` : null,
        w.last_checked_at ? `geprüft ${relTime(w.last_checked_at)}` : null,
        w.active ? (next - now < 60000 ? `nächste Suche in spätestens ${WORKER_EVERY_H} Std.` : `nächste Suche ${relTime(new Date(next).toISOString())}`) : null,
      ].filter(Boolean).join(' · ');

      const r = w.last_result;
      const sparkSlot = h('button', { class: 'spark-btn', type: 'button', 'aria-label': 'Preisverlauf und Details öffnen', onclick: () => showDetail(w) });
      const compared = w.kind !== 'explore' && Array.isArray(r?.sources) && r.sources.length > 1 ? r.sources : null;
      const compare = compared ? h('div', { class: 'compare', role: 'list', 'aria-label': 'Preise je Quelle' },
        [...compared]
          .sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity))
          .map((x) => {
            const isBest = x.source === r.source && x.price != null;
            const content = [
              h('span', { class: 'cmp-src' }, SOURCES[x.source]?.label || x.source,
                x.via ? h('span', { class: 'cmp-via', text: viaText(x.via) }) : null),
              isBest ? h('span', { class: 'pill deal', text: 'günstigste' }) : null,
              h('span', { class: 'cmp-price', text: x.error ? 'nicht erreichbar' : x.price == null ? 'nichts gefunden' : fmtPrice(x.price, w.currency) }, x.info && x.price != null ? h('small', { class: 'cmp-note', text: 'ohne Gepäck' }) : null),
              safeLink(x.link) ? icon('external') : null,
            ];
            return safeLink(x.link)
              ? h('a', { class: `cmp-row${isBest ? ' best' : ''}`, role: 'listitem', href: x.link, target: '_blank', rel: 'noopener noreferrer', title: x.title || '' }, content)
              : h('div', { class: `cmp-row${x.error ? ' err' : ''}`, role: 'listitem', title: x.error || '' }, content);
          })) : null;
      const link = safeLink(r?.link);
      const priceRow = h('div', { class: 'watch-price' },
          h('span', { class: `price${price == null ? ' none' : ''}`, text: price == null ? 'Noch kein Preis' : fmtPrice(price, w.currency) }),
          w.kind === 'explore' && r?.title && price != null ? h('span', { class: 'price-where', text: `nach ${r.title.split(',')[0]}` }) : null,
          status);
      const el = h('article', { class: `card watch${w.active ? '' : ' paused'}`, id: `watch-${w.id}` },
        h('div', { class: 'watch-top' },
          h('div', { class: 'watch-kind', 'aria-hidden': 'true', text: kind.emoji }),
          h('div', { style: { flex: '1', minWidth: '0' } },
            h('div', { class: 'watch-title', text: w.title }),
            h('div', { class: 'watch-sub', text: subtitle(w) }))),
        priceRow,
        insightBox(w),
        h('div', { class: 'watch-meta', text: meta }),
        sparkSlot,
        w.kind === 'explore' ? destinationList(w, 3) : null,
        compare,
        w.kind !== 'explore' && r?.title ? h('div', { class: 'watch-offer' },
          r.source && SOURCES[r.source] ? h('div', { class: 'o-src', text: `Günstigstes Angebot · ${SOURCES[r.source].label}${r.via ? ` ${viaText(r.via)}` : ''}` }) : null,
          h('div', { class: 'o-title', text: r.title }),
          r.detail ? h('div', { class: 'muted', text: r.detail }) : null) : null,
        h('div', { class: 'watch-actions' },
          !w.active
            ? h('button', { class: 'btn small', type: 'button', onclick: () => toggleActive(w) }, icon('play'), 'Fortsetzen')
            : link && w.kind !== 'explore' ? h('a', { class: 'btn small', href: link, target: '_blank', rel: 'noopener noreferrer' }, 'Angebot ansehen', icon('external')) : null,
          h('button', { class: 'btn small secondary', type: 'button', onclick: () => showDetail(w) }, icon('chart'), w.kind === 'explore' ? 'Alle Ziele' : 'Details')),
      );
      fillSpark(w, sparkSlot, below || !w.active ? null : priceRow);
      return el;
    }

    // Vergangene Reisen: kompakt im Archiv, mit „Kopieren“ für das nächste Mal
    function archiveRow(w) {
      return h('div', { class: 'list-row archive-row' },
        h('span', { class: 'emoji', text: KINDS[w.kind]?.emoji || '🔔' }),
        h('span', { class: 'grow' },
          h('div', { class: 'title', text: w.title }),
          h('div', { class: 'sub', text: [subtitle(w), w.best_price != null ? `Bestpreis ${fmtPrice(w.best_price, w.currency)}` : null].filter(Boolean).join(' · ') })),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `${w.title} als Vorlage für neuen Wächter`, title: 'Als Vorlage kopieren', onclick: () => openForm(null, w) }, icon('copy')),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': `${w.title} öffnen`, title: 'Details', onclick: () => showDetail(w) }, icon('chart')));
    }

    function render() {
      renderSummary();
      if (!visible) return;
      const all = watches.all();
      const archived = all.filter((w) => !w.active && isPast(w))
        .sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
      const current = all.filter((w) => !archived.includes(w))
        .sort((a, b) => (b.active - a.active) || String(b.created_at).localeCompare(String(a.created_at)));
      if (!current.length) {
        listEl.replaceChildren(h('div', { class: 'card' }, h('div', { class: 'empty' },
          h('div', { class: 'big', text: '🏝️' }),
          h('strong', { text: watches.serverLoaded ? (archived.length ? 'Gerade keine aktiven Wächter' : 'Noch keine Preiswächter') : 'Wird geladen …' }),
          h('span', { text: 'Legt fest, wohin ihr wollt und wie viel es höchstens kosten darf – oder lasst die App mit „Überall hin“ nach günstigen Zielen suchen.' }),
          h('button', { class: 'btn', type: 'button', style: { marginTop: '10px' }, onclick: () => openForm(null) }, icon('plus'), 'Wächter anlegen'))));
      } else {
        listEl.replaceChildren(...current.map(card));
      }
      if (archived.length) {
        const details = h('details', { class: 'archive', open: archiveOpen },
          h('summary', {}, icon('archive'), `Archiv: vergangene Reisen (${archived.length})`),
          h('div', { class: 'list' }, archived.map(archiveRow)));
        details.addEventListener('toggle', () => { archiveOpen = details.open; });
        archiveEl.replaceChildren(details);
      } else {
        archiveEl.replaceChildren();
      }
      if (highlight) {
        const target = document.getElementById(`watch-${highlight}`);
        highlight = null;
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' });
          target.animate([{ boxShadow: '0 0 0 3px var(--deal)' }, { boxShadow: '0 0 0 0 transparent' }], { duration: 1800 });
        }
      }
    }

    // ---------- Start ----------
    watches.subscribe(render);
    render();
    renderPush();
    await watches.start();
    loadUsage();
    const onVisible = () => { if (document.visibilityState === 'visible') { renderPush(); loadUsage(); } };
    document.addEventListener('visibilitychange', onVisible);
    const timer = setInterval(() => { if (visible) render(); }, 60000);

    return {
      show(params) {
        visible = true;
        highlight = params?.get?.('watch') || null;
        if (params?.get?.('entdecken') != null) setPane('guide', params.get('entdecken') || undefined);
        else if (highlight) setPane('watch');
        render();
        renderPush();
      },
      hide() { visible = false; },
      destroy() {
        watches.stop();
        guide?.destroy();
        clearInterval(timer);
        document.removeEventListener('visibilitychange', onVisible);
      },
    };
  },
};

