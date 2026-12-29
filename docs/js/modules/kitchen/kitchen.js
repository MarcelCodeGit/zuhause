// Küche: Rezepte (mit Link-Import), Wochenplan, Vorrat und das persönliche Ernährungstagebuch.
// Zutaten wandern per Übergabe in die Einkaufsliste (dort mit Vorschau; was im Vorrat ist, ist abgewählt).
import { h, toast, todayISO } from '../../ui.js';
import { loadFoods, setOwnFoods } from './foods.js';
import { nutritionOf } from './common.js';
import { recipeList, openImport, openRecipe, openEditor } from './recipes.js';
import { weekPlan } from './plan.js';
import { pantryView } from './pantry.js';
import { nutritionView } from './nutrition.js';

const TABS = [['rezepte', 'Rezepte'], ['ideen', 'Ideen'], ['plan', 'Wochenplan'], ['vorrat', 'Vorrat'], ['ernaehrung', 'Ernährung']];

// Rezeptideen: Liste und Warenkunde sind groß, deshalb erst beim ersten Öffnen laden
function lazyIdeas(k) {
  const el = h('div', {}, h('p', { class: 'hint', text: 'Rezeptideen werden geladen …' }));
  let view = null;
  let loading = null;
  let q = null;
  return {
    el,
    draw() {
      if (view) { view.draw(); return; }
      loading ||= import('./ideas.js').then((m) => { view = m.ideaList(k); el.replaceChildren(view.el); if (q != null) view.search(q); else view.draw(); })
        .catch(() => { loading = null; el.replaceChildren(h('p', { class: 'hint', text: 'Die Rezeptideen konnten nicht geladen werden. Bitte mit Internet noch einmal öffnen.' })); });
    },
    search(text) { q = text; view?.search(text); },
  };
}

export default {
  async mount(root, ctx) {
    const me = ctx.user.id;
    const k = {
      ctx, me,
      recipes: ctx.collection('recipes'),
      plan: ctx.collection('meal_plan'),
      pantry: ctx.collection('pantry_items'),
      log: ctx.collection('food_log'),
      settings: ctx.collection('user_settings'),
      sport: ctx.collection('sport_sessions'),
      steps: ctx.collection('activity_days'),
      own: ctx.collection('food_items'),
    };
    let tab = ctx.backend.mode === 'demo' ? 'rezepte' : (localStorage.getItem('zuhause:kitchenTab') || 'rezepte');
    if (!TABS.some(([id]) => id === tab)) tab = 'rezepte';
    let visible = true;

    k.toShopping = (lines, { title = 'Zutaten hinzufügen', source = '' } = {}) => {
      const text = lines.filter(Boolean).join('\n');
      if (!text) { toast('Keine Zutaten gefunden.'); return; }
      ctx.handoff.set('shopping:bulk', { text, title, source });
      ctx.navigate('#/einkauf?bulk=1');
    };
    k.mySettings = () => k.settings.all().find((s) => s.user_id === me) || k.settings.all().find((s) => !s.user_id) || null;
    k.saveSettings = (patch) => {
      const row = k.mySettings();
      if (row) k.settings.patch(row.id, { settings: { ...(row.settings || {}), ...patch } });
      else k.settings.insert({ user_id: me, settings: patch });
      toast('Gespeichert');
    };
    k.logFood = (entry) => {
      const r1 = (x) => Math.round((Number(x) || 0) * 10) / 10;
      const row = k.log.insert({
        user_id: me, day: entry.day || todayISO(), meal: entry.meal || 'mittag', label: String(entry.label).slice(0, 120),
        recipe_id: entry.recipe_id || null, food_code: entry.food_code || null,
        grams: entry.grams ? r1(entry.grams) : null, servings: entry.servings ? r1(entry.servings) : null,
        kcal: Math.min(20000, Math.round(entry.kcal || 0)), protein: Math.min(2000, r1(entry.protein)), carbs: Math.min(2000, r1(entry.carbs)),
        fat: Math.min(2000, r1(entry.fat)), fiber: Math.min(500, r1(entry.fiber)),
      });
      toast(`${row.label}: ${row.kcal} kcal eingetragen`, { actionLabel: 'Rückgängig', onAction: () => k.log.remove(row.id) });
    };
    k.logRecipe = async (recipe, servings = 1, { day = todayISO(), meal } = {}) => {
      try { await loadFoods(); } catch { /* ohne Nährwerte geht es auch */ }
      const n = nutritionOf(recipe) || { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
      const hr = new Date().getHours();
      k.logFood({
        day, meal: meal || (hr < 10 ? 'fruehstueck' : hr < 15 ? 'mittag' : hr < 17 ? 'snack' : 'abend'),
        label: recipe.title, recipe_id: recipe.id, servings,
        kcal: n.kcal * servings, protein: n.protein * servings, carbs: n.carbs * servings, fat: n.fat * servings, fiber: (n.fiber || 0) * servings,
      });
    };

    const views = {
      rezepte: recipeList(k),
      ideen: lazyIdeas(k),
      plan: weekPlan(k),
      vorrat: pantryView(k),
      ernaehrung: nutritionView(k),
    };
    const tabBar = h('div', { class: 'subtabs', role: 'tablist', 'aria-label': 'Küche' });
    const content = h('div', { class: 'kitchen-body' });
    root.append(h('header', { class: 'mod-head' }, h('h1', { class: 'grow', text: 'Küche' })), tabBar, content);

    k.showTab = (id, { week, q } = {}) => {
      if (!views[id]) return;
      tab = id;
      try { localStorage.setItem('zuhause:kitchenTab', id); } catch { /* egal */ }
      if (week && views.plan.setWeek) views.plan.setWeek(week);
      if (q != null && id === 'ideen') views.ideen.search(q);
      render();
    };

    function render() {
      setOwnFoods(k.own.all());
      if (!visible) return;
      tabBar.replaceChildren(...TABS.map(([id, label]) => h('button', {
        type: 'button', role: 'tab', 'aria-selected': String(id === tab), text: label, onclick: () => k.showTab(id),
      })));
      const v = views[tab];
      if (content.firstChild !== v.el) content.replaceChildren(v.el);
      v.draw();
      const soon = k.pantry.all().filter((p) => p.best_before && p.best_before <= todayISO(2)).length;
      ctx.setBadge?.('kueche', soon || 0);
    }

    const unsubs = [k.recipes, k.plan, k.pantry, k.log, k.settings, k.sport, k.steps, k.own].map((c) => c.subscribe(() => render()));
    // Nährwerte im Hintergrund laden, danach Badges/kcal zeigen
    loadFoods().then(() => render()).catch(() => {});
    await Promise.all(['recipes', 'meal_plan', 'pantry_items', 'food_log', 'user_settings', 'sport_sessions', 'activity_days', 'food_items'].map((t) => ctx.collectionReady(t)));
    render();

    function handleParams(params) {
      const t = params?.get?.('tab');
      if (t && views[t]) k.showTab(t);
      if (params?.get?.('share')) {
        let shared = null;
        try { shared = JSON.parse(sessionStorage.getItem('zuhause:share') || 'null'); sessionStorage.removeItem('zuhause:share'); } catch { /* egal */ }
        window.history.replaceState(null, '', '#/kueche');
        if (shared?.recipe?.title || shared?.recipe?.ingredients?.length) { const r = shared.recipe; k.showTab('rezepte'); setTimeout(() => openEditor(k, null, { prefill: { ...r, image_url: r.image, source_url: r.source || shared.url } }), 50); } else if (shared?.url) { k.showTab('rezepte'); setTimeout(() => openImport(k, shared.url), 50); }
      }
      const rid = params?.get?.('rezept');
      if (rid && k.recipes.get(rid)) { k.showTab('rezepte'); openRecipe(k, rid); }
      if (t || params?.get?.('rezept')) window.history.replaceState(null, '', '#/kueche');
    }

    return {
      show(params) { visible = true; render(); handleParams(params); },
      hide() { visible = false; },
      destroy() { unsubs.forEach((u) => u()); },
    };
  },
};
