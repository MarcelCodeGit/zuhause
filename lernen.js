// „Lernen“: jede Woche eine Lektion (ca. 30 Min.) mit Übungen, Praxisaufgabe und Wiederholung.
// Fortschritt ist privat (Tabelle learn_progress, nur eigene Zeilen).
import { h, icon, toast, todayISO, fill } from '../../ui.js';
import { getPushState, enablePush } from '../../push.js';
import { TRACKS, ROADMAP, READY, loadLesson } from './curriculum.js';
import { weekNumber, currentLesson, mondayOf, dueCards, reviewCard, initialCards, scoreOf, streakWeeks } from './srs.js';
import { renderBlock, INTERACTIVE } from './blocks.js';

const KIND_LABEL = { video: '▶️ Video', artikel: '📄 Artikel', kurs: '🎓 Kurs', doku: '📘 Doku', paper: '📑 Paper', tool: '🧰 Werkzeug' };

export default {
  async mount(root, ctx) {
    const me = ctx.user.id;
    const progress = ctx.collection('learn_progress');
    const settings = ctx.collection('user_settings');
    const mySettings = () => settings.all().find((s) => s.user_id === me) || null;
    const learnCfg = () => mySettings()?.settings?.learn || {};
    const saveLearn = (patch) => {
      const row = mySettings();
      const next = { ...(row?.settings || {}), learn: { ...learnCfg(), ...patch } };
      if (row) settings.patch(row.id, { settings: next }); else settings.insert({ user_id: me, settings: next });
    };
    const rows = () => progress.all().filter((p) => !p.user_id || p.user_id === me);
    const rowOf = (id) => rows().find((p) => p.lesson === id) || null;
    const ensureRow = (id) => rowOf(id) || progress.insert({ user_id: me, lesson: id, status: 'started', answers: {}, cards: {} });

    let view = { name: 'home' };
    let visible = true;
    const head = h('header', { class: 'mod-head' });
    const body = h('div', { class: 'learn' });
    root.append(head, body);
    const cache = new Map();
    const getLesson = async (id) => { if (!cache.has(id)) cache.set(id, await loadLesson(id)); return cache.get(id); };

    function render() {
      if (!visible) return;
      if (view.name === 'lesson') return drawLesson();
      if (view.name === 'review') return drawReview();
      return drawHome();
    }

    // ---------------- Startseite ----------------
    async function drawHome() {
      fill(head, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Zurück zu Mehr', onclick: () => ctx.navigate('#/mehr') }, h('span', { class: 'flip' }, icon('right'))), h('h1', { class: 'grow', text: 'Lernen' }));
      const today = todayISO();
      const cfg = learnCfg();
      const all = rows();
      const done = new Set(all.filter((p) => p.status === 'done').map((p) => p.lesson));
      if (!cfg.start) {
        fill(body, h('section', { class: 'learn-hero intro' },
          h('div', { class: 'lh-eyebrow', text: 'Dein Wissens-Fahrplan' }),
          h('h2', { text: 'Jede Woche ein Thema – in 30 Minuten.' }),
          h('p', { text: 'AI & Agenten, Data Science und Prozesse & Optimierung im Wechsel. Jede Lektion: verständlich erklärt, mit Übungen, einer Praxisaufgabe und einem Video oder Artikel zum Vertiefen. Karteikarten kommen danach in sinnvollen Abständen wieder, damit es hängen bleibt.' }),
          h('div', { class: 'lh-tracks' }, Object.values(TRACKS).map((t) => h('span', { class: 'lh-track', style: { '--t': t.color } }, `${t.emoji} ${t.label}`))),
          h('button', { class: 'btn light', type: 'button', onclick: () => { saveLearn({ start: mondayOf(today) }); toast('Los geht’s – Woche 1 ist offen'); } }, icon('play'), 'Mit Woche 1 starten')),
          roadmapList(done, 1));
        return;
      }
      const week = weekNumber(cfg.start, today);
      const cur = currentLesson(ROADMAP, READY, done, week);
      const due = dueCards(all, today);
      const scores = all.filter((p) => p.status === 'done' && p.score != null).map((p) => p.score);
      const streak = streakWeeks(all.filter((p) => p.done_at).map((p) => p.done_at), today);
      const L = cur.lesson;
      const T = L ? TRACKS[L.track] : null;
      const started = L ? rowOf(L.id) : null;
      const answered = started ? Object.keys(started.answers || {}).length : 0;

      const hero = L ? h('section', { class: 'learn-hero', style: { '--t': T.color } },
        h('div', { class: 'lh-eyebrow', text: `${cur.behind ? 'Nachholen' : 'Diese Woche'} · Lektion ${L.n} · ${T.emoji} ${T.label}` }),
        h('h2', { text: L.title }),
        h('p', { text: L.teaser }),
        h('div', { class: 'lh-meta' }, h('span', {}, icon('clock'), 'ca. 30 Min.'), started ? h('span', {}, icon('check'), `${answered} Übungen gemacht`) : null),
        h('button', { class: 'btn light', type: 'button', onclick: () => openLesson(L.id) }, icon('play'), started ? 'Weiterlernen' : 'Lektion starten'),
        cur.behind ? h('p', { class: 'lh-note', text: `Noch ${cur.behind} weitere ${cur.behind === 1 ? 'Lektion' : 'Lektionen'} offen – kein Stress, eine nach der anderen.` }) : null)
        : h('section', { class: 'learn-hero done' },
          h('div', { class: 'lh-eyebrow', text: `Woche ${week} · alles erledigt` }),
          h('h2', { text: cur.next ? 'Stark – diese Woche ist geschafft.' : 'Alle verfügbaren Lektionen erledigt 🎉' }),
          cur.next ? h('p', { text: `Ab Montag: „${cur.next.title}“.` }) : h('p', { text: 'Neue Lektionen kommen mit dem nächsten Update.' }),
          cur.next ? h('button', { class: 'btn light ghosty', type: 'button', onclick: () => openLesson(cur.next.id) }, icon('right'), 'Jetzt schon vorziehen') : null);

      const review = h('section', { class: `card learn-review${due.length ? ' due' : ''}` },
        h('div', { class: 'lr-icon', text: '🗂️' }),
        h('div', { class: 'grow' }, h('strong', { text: due.length ? `${due.length} Karten zum Wiederholen` : 'Wiederholung' }),
          h('p', { class: 'hint', text: due.length ? '2–3 Minuten. Was du heute wiederholst, sitzt in einem Monat noch.' : done.size ? 'Heute ist nichts fällig. Die nächsten Karten kommen von selbst.' : 'Nach der ersten Lektion kommen hier Karteikarten zum Wiederholen.' })),
        due.length ? h('button', { class: 'btn small', type: 'button', onclick: () => { view = { name: 'review', queue: due, i: 0, flipped: false, stats: { ok: 0, no: 0 } }; render(); } }, 'Los') : null);

      const stats = h('div', { class: 'learn-stats' },
        stat(`${done.size}`, `von ${ROADMAP.length} Lektionen`),
        stat(`${streak}`, streak === 1 ? 'Woche am Stück' : 'Wochen am Stück'),
        stat(scores.length ? `${Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)} %` : '–', 'Ø Übungen richtig'));

      const push = await getPushState(ctx.config).catch(() => 'unsupported');
      const pushOn = Boolean(mySettings()?.settings?.push?.learn);
      const pushRow = h('label', { class: 'list-row switch-row' },
        h('span', { class: 'emoji', text: '🔔' }),
        h('span', { class: 'grow' }, h('div', { class: 'title', text: 'Montags erinnern' }), h('div', { class: 'sub', text: 'Push am Montagvormittag mit dem Thema der Woche' })),
        h('input', { type: 'checkbox', role: 'switch', class: 'switch', checked: pushOn && push === 'on', onchange: async (e) => {
          const on = e.currentTarget.checked;
          if (on && push !== 'on') {
            try { await enablePush(ctx.backend, ctx.household, ctx.config); } catch (err) { toast(err.message); e.currentTarget.checked = false; return; }
          }
          const row = mySettings();
          const s = row?.settings || {};
          const next = { ...s, push: { ...(s.push || {}), learn: on } };
          if (row) settings.patch(row.id, { settings: next }); else settings.insert({ user_id: me, settings: next });
          toast(on ? 'Erinnerung an' : 'Erinnerung aus');
        } }));

      fill(body, hero, review, stats, h('div', { class: 'card list-card' }, pushRow), roadmapList(done, week));
    }

    const stat = (v, l) => h('div', { class: 'ls' }, h('b', { text: v }), h('span', { text: l }));

    function roadmapList(done, week) {
      const blocks = [];
      for (let q = 0; q < 4; q++) {
        const part = ROADMAP.slice(q * 13, q * 13 + 13);
        blocks.push(h('details', { class: 'card learn-road', open: q === Math.floor((Math.max(1, week) - 1) / 13) },
          h('summary', {}, h('span', { text: `Quartal ${q + 1}` }), h('span', { class: 'hint', text: `Lektion ${part[0].n}–${part.at(-1).n} · ${part.filter((l) => done.has(l.id)).length} erledigt` })),
          part.map((l) => {
            const ready = READY.includes(l.id);
            const st = done.has(l.id) ? 'done' : rowOf(l.id) ? 'started' : ready ? 'open' : 'soon';
            const T = TRACKS[l.track];
            const inner = [
              h('span', { class: `lr-n st-${st}`, style: { '--t': T.color }, text: st === 'done' ? '✓' : String(l.n) }),
              h('span', { class: 'grow' }, h('div', { class: 'title', text: l.title }), h('div', { class: 'sub', text: `${T.emoji} ${T.short} · ${st === 'soon' ? 'in Vorbereitung' : st === 'done' ? `erledigt${rowOf(l.id)?.score != null ? ` · ${rowOf(l.id).score} %` : ''}` : st === 'started' ? 'angefangen' : l.n === week ? 'diese Woche' : l.teaser}` })),
              ready ? icon('right') : null,
            ];
            return ready ? h('button', { class: `list-row lr-item st-${st}`, type: 'button', onclick: () => openLesson(l.id) }, inner) : h('div', { class: 'list-row lr-item st-soon' }, inner);
          })));
      }
      return h('div', { class: 'learn-roadmap' }, h('h3', { class: 'section-title', text: 'Fahrplan – 52 Wochen' }), blocks);
    }

    // ---------------- Lektion ----------------
    async function openLesson(id) {
      view = { name: 'lesson', id };
      body.replaceChildren(h('p', { class: 'hint', text: 'Lektion wird geladen …' }));
      await getLesson(id);
      ensureRow(id);
      render();
      window.scrollTo({ top: 0 });
    }

    function drawLesson() {
      const L = cache.get(view.id);
      const meta = ROADMAP.find((x) => x.id === view.id);
      if (!L || !meta) { view = { name: 'home' }; return render(); }
      const T = TRACKS[meta.track];
      const row = rowOf(view.id);
      const answers = { ...(row?.answers || {}) };
      const record = (bid, value) => {
        answers[bid] = value;
        const r = rowOf(view.id);
        if (r) progress.patch(r.id, { answers: { ...(r.answers || {}), [bid]: value } });
        updateBar();
      };
      const interactiveIds = L.blocks.map((b, i) => (INTERACTIVE.has(b.type) ? String(i) : null)).filter(Boolean);
      const bar = h('div', { class: 'lesson-progress' }, h('i'));
      const updateBar = () => {
        const n = interactiveIds.filter((i) => answers[i]).length;
        bar.firstChild.style.width = `${interactiveIds.length ? (n / interactiveIds.length) * 100 : 0}%`;
        bar.title = `${n} von ${interactiveIds.length} Übungen`;
      };
      fill(head, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Zur Übersicht', onclick: () => { view = { name: 'home' }; render(); window.scrollTo({ top: 0 }); } }, h('span', { class: 'flip' }, icon('right'))),
        h('h1', { class: 'grow lesson-h1', text: `Lektion ${meta.n}` }));
      const isDone = row?.status === 'done';
      fill(body,
        bar,
        h('article', { class: 'lesson', style: { '--t': T.color } },
          h('header', { class: 'lesson-head' },
            h('div', { class: 'lh-eyebrow', text: `${T.emoji} ${T.label} · Woche ${meta.n} · ca. ${L.minutes || 30} Min.` }),
            h('h2', { text: meta.title }),
            h('p', { class: 'lesson-lead', text: L.lead || meta.teaser }),
            L.goals?.length ? h('div', { class: 'lesson-goals' }, h('div', { class: 'lb-ct', text: 'Danach kannst du …' }), h('ul', {}, L.goals.map((g) => h('li', { text: g })))) : null),
          L.blocks.map((b, i) => renderBlock(b, String(i), { answers, record, lessonId: view.id })),
          L.summary?.length ? h('section', { class: 'lb-summary' }, h('h2', { text: 'Das Wichtigste in Kürze' }), h('ul', {}, L.summary.map((s) => h('li', { text: s })))) : null,
          L.cards?.length ? h('section', { class: 'lb-cards' }, h('h2', { text: `Deine ${L.cards.length} Karteikarten` }), h('p', { class: 'hint', text: 'Kommen nach dem Abschluss in die Wiederholung – erst morgen, dann in immer größeren Abständen.' }),
            h('div', { class: 'lb-cardgrid' }, L.cards.map(([f, bk]) => flipCard(f, bk)))) : null,
          L.resources?.length ? h('section', { class: 'lb-res' }, h('h2', { text: 'Vertiefen (optional)' }),
            L.resources.map((r) => h('a', { class: 'list-row', href: r.url, target: '_blank', rel: 'noopener noreferrer' },
              h('span', { class: 'grow' }, h('div', { class: 'title', text: r.title }), h('div', { class: 'sub', text: [KIND_LABEL[r.kind] || r.kind, r.minutes ? `${r.minutes} Min.` : '', r.lang === 'en' ? 'Englisch' : '', r.note].filter(Boolean).join(' · ') })), icon('external')))) : null,
          h('section', { class: 'lesson-end' },
            isDone ? h('p', { class: 'lesson-done', text: `✓ Erledigt${row.score != null ? ` – ${row.score} % der Übungen beim ersten Versuch richtig` : ''}.` }) : null,
            h('button', { class: 'btn block', type: 'button', onclick: () => finish(L, meta) }, icon('check'), isDone ? 'Nochmal als erledigt speichern' : 'Lektion abschließen'))));
      updateBar();
    }

    function flipCard(front, back) {
      let open = false;
      const el = h('button', { class: 'lb-flip', type: 'button', 'aria-pressed': 'false' });
      const draw = () => { fill(el, h('span', { class: 'lbf-side', text: open ? 'Antwort' : 'Frage' }), h('span', { text: open ? back : front })); el.setAttribute('aria-pressed', String(open)); el.classList.toggle('open', open); };
      el.addEventListener('click', () => { open = !open; draw(); });
      draw();
      return el;
    }

    function finish(L, meta) {
      const today = todayISO();
      const r = rowOf(meta.id) || ensureRow(meta.id);
      const total = L.blocks.filter((b) => INTERACTIVE.has(b.type)).length;
      const ans = r.answers || {};
      const score = scoreOf(Object.fromEntries(Object.entries(ans).filter(([k]) => INTERACTIVE.has(L.blocks[Number(k)]?.type))), total);
      const keepCards = r.status === 'done' && Object.keys(r.cards || {}).length ? r.cards : initialCards(L.cards?.length || 0, today);
      progress.patch(r.id, { status: 'done', score, cards: keepCards, done_at: r.done_at || new Date().toISOString() });
      toast(score != null ? `Geschafft! ${score} % beim ersten Versuch richtig.` : 'Geschafft!');
      view = { name: 'home' };
      render();
      window.scrollTo({ top: 0 });
    }

    // ---------------- Wiederholung ----------------
    async function drawReview() {
      fill(head, h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Zur Übersicht', onclick: () => { view = { name: 'home' }; render(); } }, h('span', { class: 'flip' }, icon('right'))), h('h1', { class: 'grow', text: 'Wiederholen' }));
      const v = view;
      if (v.i >= v.queue.length) {
        fill(body, h('section', { class: 'learn-hero done' }, h('div', { class: 'lh-eyebrow', text: 'Wiederholung geschafft' }), h('h2', { text: `${v.stats.ok} gewusst · ${v.stats.no} nochmal` }),
          h('p', { text: 'Gewusste Karten kommen erst in ein paar Tagen wieder, die anderen schon morgen.' }),
          h('button', { class: 'btn light', type: 'button', onclick: () => { view = { name: 'home' }; render(); } }, 'Zur Übersicht')));
        return;
      }
      const item = v.queue[v.i];
      const L = await getLesson(item.lesson);
      const card = L?.cards?.[item.idx];
      if (!card) { v.i++; return drawReview(); }
      const meta = ROADMAP.find((x) => x.id === item.lesson);
      const T = TRACKS[meta.track];
      const grade = (knew) => {
        const r = rowOf(item.lesson);
        if (r) progress.patch(r.id, { cards: { ...(r.cards || {}), [item.idx]: reviewCard(r.cards?.[item.idx], knew, todayISO()) } });
        v.stats[knew ? 'ok' : 'no']++;
        v.i++; v.flipped = false;
        drawReview();
      };
      fill(body,
        h('div', { class: 'lesson-progress' }, h('i', { style: { width: `${(v.i / v.queue.length) * 100}%` } })),
        h('p', { class: 'hint', text: `Karte ${v.i + 1} von ${v.queue.length} · ${T.emoji} ${meta.title}` }),
        h('button', { class: `review-card${v.flipped ? ' open' : ''}`, type: 'button', style: { '--t': T.color }, onclick: () => { v.flipped = true; drawReview(); } },
          h('span', { class: 'lbf-side', text: v.flipped ? 'Frage' : 'Frage – erst selbst überlegen, dann antippen' }),
          h('span', { class: 'rc-front', text: card[0] }),
          v.flipped ? h('span', { class: 'rc-back' }, h('span', { class: 'lbf-side', text: 'Antwort' }), card[1]) : null),
        v.flipped ? h('div', { class: 'row review-btns' },
          h('button', { class: 'btn secondary', type: 'button', onclick: () => grade(false) }, icon('refresh'), 'Nochmal'),
          h('button', { class: 'btn', type: 'button', onclick: () => grade(true) }, icon('check'), 'Gewusst')) : null);
    }

    const unsubs = [progress.subscribe(() => { if (view.name === 'home') render(); }), settings.subscribe(() => { if (view.name === 'home') render(); })];
    await Promise.all([ctx.collectionReady('learn_progress'), ctx.collectionReady('user_settings')]);
    render();

    return {
      show(params) {
        visible = true;
        const l = params?.get?.('lektion');
        if (l && READY.includes(l)) { window.history.replaceState(null, '', '#/lernen'); openLesson(l); } else render();
      },
      hide() { visible = false; },
      destroy() { unsubs.forEach((u) => u()); },
    };
  },
};
