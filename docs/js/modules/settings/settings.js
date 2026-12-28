// "Mehr": Haushalt, Einladung, Geräte & Benachrichtigungen, Konto
import { h, icon, toast, openSheet, confirmDialog } from '../../ui.js';
import { getPushState, enablePush, disablePush, localTestNotification } from '../../push.js';
import { openDisplay, themeLabel } from './display.js';
import { openHomeSettings } from '../heute/heute.js';
import { installApp, installState, onInstallChange } from '../../install.js';

export default {
  async mount(root, ctx) {
    const body = h('div');
    root.append(h('header', { class: 'mod-head' }, h('h1', { class: 'grow', text: 'Mehr' }), h('button', { class: 'icon-btn filled more-close', type: 'button', 'aria-label': 'Schließen', onclick: () => (window.history.length > 1 ? window.history.back() : ctx.navigate('#/heute')) }, icon('close'))), body);

    async function render() {
      const household = ctx.household;
      const members = ctx.members || [];
      const demo = ctx.backend.mode === 'demo';
      let push;
      try { push = await getPushState(ctx.config); } catch { push = 'unsupported'; }
      const inst = installState();

      const codeEl = h('div', { class: 'code', text: household.invite_code || '—' });
      const nameIn = h('input', { class: 'input', value: household.name, maxlength: '60' });

      const initial = (m) => (m.display_name || '?').trim().charAt(0).toUpperCase() || '?';
      body.replaceChildren(
        // ----- Überblick -----
        h('div', { class: 'household-hero' },
          h('div', { class: 'hh-icon', 'aria-hidden': 'true' }, h('img', { src: 'icons/icon.svg', alt: '' })),
          h('div', { class: 'grow' },
            h('div', { class: 'hh-name', text: household.name }),
            h('div', { class: 'hh-sub', text: `${members.length} ${members.length === 1 ? 'Mitglied' : 'Mitglieder'}${demo ? ' · Demo' : ''}` })),
          h('div', { class: 'hh-avatars' }, members.slice(0, 4).map((m) => h('span', { class: `hh-av${m.user_id === ctx.user.id ? ' me' : ''}`, title: m.display_name || '', text: initial(m) })))),
        // ----- Lernen (eigener Bereich ohne Tab) -----
        h('button', { class: 'learn-entry', type: 'button', onclick: () => ctx.navigate('#/lernen') },
          h('span', { class: 'le-icon', text: '🎓' }),
          h('span', { class: 'grow' }, h('div', { class: 'le-title', text: 'Lernen' }), h('div', { class: 'le-sub', text: 'Jede Woche ein Thema: AI, Data Science, Prozesse' })),
          icon('right')),
        // ----- Für mich -----
        h('div', { class: 'section-title', text: 'Für dich' }),
        h('div', { class: 'list' },
          link('Meine Startseite', 'Kacheln auf „Heute“ auswählen', () => openHomeSettings(ctx)),
          link('Darstellung', themeLabel(), () => openDisplay(render))),
        // ----- Haushalt -----
        h('div', { class: 'section-title', text: 'Haushalt' }),
        h('div', { class: 'card' },
          h('label', { class: 'field' }, h('span', { text: 'Name' }),
            h('div', { style: { display: 'flex', gap: '8px' } }, nameIn,
              h('button', { class: 'btn small secondary', type: 'button', style: { minHeight: '48px' }, text: 'Speichern', onclick: async () => {
                const name = nameIn.value.trim();
                if (!name || name === household.name) return;
                try { await ctx.backend.update('households', { id: household.id }, { name }); await ctx.reloadHousehold(); toast('Gespeichert'); } catch (e) { toast(e.message); }
              } }))),
          h('div', { class: 'field', style: { marginBottom: '0' } },
            h('span', { text: 'Einladungscode für deine Partnerin / deinen Partner' }),
            codeEl,
            h('div', { class: 'row', style: { flexWrap: 'wrap' } },
              h('button', { class: 'btn small secondary', type: 'button', onclick: () => share(household) }, icon('share'), 'Teilen'),
              h('button', { class: 'btn small secondary', type: 'button', onclick: async () => {
                try { await navigator.clipboard.writeText(household.invite_code); toast('Code kopiert'); } catch { toast(household.invite_code); }
              } }, icon('copy'), 'Kopieren'),
              h('button', { class: 'btn small ghost', type: 'button', onclick: async () => {
                if (!await confirmDialog('Neuen Code erzeugen? Der alte funktioniert dann nicht mehr. Wer schon dabei ist, bleibt dabei.', { title: 'Neuer Einladungscode', ok: 'Neu erzeugen' })) return;
                try { await ctx.backend.newInviteCode(household.id); await ctx.reloadHousehold(); toast('Neuer Code erzeugt'); } catch (e) { toast(e.message); }
              } }, icon('refresh'), 'Neuer Code')),
            h('span', { class: 'hint', text: 'Die andere Person registriert sich in der App und wählt „Mit Einladungscode beitreten“.' }))),
        h('div', { class: 'section-title', text: 'Mitglieder' }),
        h('div', { class: 'list' }, members.map((m) => h('div', { class: 'list-row' },
          h('span', { class: 'emoji', text: m.user_id === ctx.user.id ? '🙂' : '💛' }),
          h('span', { class: 'grow' },
            h('div', { class: 'title', text: m.display_name || 'Ohne Namen' }),
            h('div', { class: 'sub', text: m.user_id === ctx.user.id ? 'Du' : 'Mitglied' }))))),

        // ----- Preiswächter -----
        h('div', { class: 'section-title', text: 'Preiswächter' }),
        h('div', { class: 'list' },
          row('📊', 'Wochenrückblick am Sonntag',
            'Sonntags gegen Abend eine Push-Nachricht mit allen Preisen und was sich seit letzter Woche getan hat. Kostet keine Suchen.',
            digestSwitch(household))),

        // ----- Dieses Gerät -----
        h('div', { class: 'section-title', text: 'Dieses Gerät' }),
        h('div', { class: 'list' },
          row('📲', 'Als App installieren',
            inst === 'installed' ? 'Ist installiert – Symbol auf dem Home-Bildschirm / im Startmenü.' : 'Symbol auf den Home-Bildschirm bzw. ins Startmenü legen.',
            inst === 'installed' ? null : h('button', { class: 'btn small', type: 'button', text: 'Installieren', onclick: () => installApp(ctx.appName) })),
          row('🔔', 'Benachrichtigungen', pushText(push, demo), pushButton(push, demo)),
          push === 'enabled'
            ? row('🧪', 'Test', 'Schickt eine echte Nachricht über euren Server auf dein Gerät.',
              h('button', { class: 'btn small secondary', type: 'button', text: 'Testen', onclick: (e) => testPush(e.currentTarget) }))
            : null,
          row('🔢', 'Zahl am App-Symbol', 'Zeigt, wie viele Artikel noch auf der Einkaufsliste stehen (iPhone & Windows; Android zeigt einen Punkt). Auf dem iPhone nur mit eingeschalteten Benachrichtigungen.', null),
        ),

        // ----- Nachrichten (nur für diese Person) -----
        h('div', { class: 'section-title', text: 'Nachrichten an dich' }),
        h('div', { class: 'list' },
          row('🛒', 'Einkaufsliste', `Wenn ${partnerName()} etwas einträgt, streicht oder einkauft. Nur beim ersten Artikel, danach ist Ruhe.`, pushSwitch('einkauf', 'Nachrichten zur Einkaufsliste')),
          row('🏷️', 'Neuer Prospekt', 'Samstags um 8 Uhr: Angebote von eurer Liste und Ideen zum Kochen.', pushSwitch('prospekt', 'Nachricht zum neuen Prospekt'))),

        // ----- Konto -----
        h('div', { class: 'section-title', text: 'Konto' }),
        h('div', { class: 'list' },
          row('👤', ctx.user.email || 'Angemeldet', demo ? 'Demo-Modus' : `Server: ${ctx.backend.host}`, null),
          demo ? null : row('🔑', 'Passwort ändern', '', h('button', { class: 'btn small secondary', type: 'button', text: 'Ändern', onclick: changePassword })),
          demo ? null : row('🚪', 'Abmelden', 'Auf diesem Gerät abmelden. Die Daten bleiben im Haushalt.',
            h('button', { class: 'btn small secondary', type: 'button', text: 'Abmelden', onclick: async () => {
              if (await confirmDialog('Auf diesem Gerät abmelden?', { title: 'Abmelden', ok: 'Abmelden' })) ctx.signOut();
            } })),
          demo ? null : row('👋', 'Haushalt verlassen', 'Du siehst die gemeinsamen Daten dann nicht mehr.',
            h('button', { class: 'btn small danger', type: 'button', text: 'Verlassen', onclick: leave })),
        ),
        h('p', { class: 'muted small', style: { textAlign: 'center', margin: '28px 0 0' } }, `${ctx.appName} · Version 3.1`),
      );
    }

    function link(title, sub, fn) {
      return h('button', { class: 'list-row', type: 'button', onclick: fn }, h('span', { class: 'grow' }, h('div', { class: 'title', text: title }), h('div', { class: 'sub', text: sub })), icon('right'));
    }

    function row(emoji, title, sub, action) {
      return h('div', { class: 'list-row' },
        h('span', { class: 'grow' }, h('div', { class: 'title', text: title }), sub ? h('div', { class: 'sub', text: sub }) : null),
        action);
    }

    // Schalter für den ganzen Haushalt (households.settings.weekly_digest)
    function digestSwitch(household) {
      const on = household.settings?.weekly_digest === true;
      const box = h('input', { type: 'checkbox', class: 'switch', role: 'switch', checked: on, 'aria-label': 'Wochenrückblick am Sonntag' });
      box.addEventListener('change', async () => {
        box.disabled = true;
        const settings = { ...(household.settings || {}), weekly_digest: box.checked };
        try {
          await ctx.backend.update('households', { id: household.id }, { settings });
          await ctx.reloadHousehold();
          toast(box.checked ? 'Wochenrückblick ist an – gilt für euch beide.' : 'Wochenrückblick ist aus.');
        } catch (e) {
          box.checked = !box.checked;
          toast(e.message);
        }
        box.disabled = false;
      });
      return box;
    }

    // Eigene Nachrichten an/aus (user_settings.settings.push, an ist der Normalfall)
    const mine = () => { const c = ctx.collection('user_settings'); return c.all().find((s) => s.user_id === ctx.user.id) || c.all().find((s) => !s.user_id) || null; };
    const partnerName = () => (ctx.members || []).find((m) => m.user_id !== ctx.user.id)?.display_name || 'die andere Person';
    function pushSwitch(topic, label) {
      const box = h('input', { type: 'checkbox', class: 'switch', role: 'switch', checked: mine()?.settings?.push?.[topic] !== false, 'aria-label': label });
      box.addEventListener('change', () => {
        const c = ctx.collection('user_settings');
        const r = mine();
        const push = { ...(r?.settings?.push || {}), [topic]: box.checked };
        if (r) c.patch(r.id, { settings: { ...(r.settings || {}), push } });
        else c.insert({ user_id: ctx.user.id, settings: { push } });
        toast(box.checked ? 'Eingeschaltet' : 'Ausgeschaltet');
      });
      return box;
    }

    // Echte Nachricht über den Server schicken. Klappt das nicht, sagt die App, woran es liegt.
    async function testPush(btn) {
      btn.disabled = true;
      const local = () => localTestNotification(ctx.appName).catch(() => {});
      try {
        const r = await ctx.backend.rpc('push_test');
        if (r?.sent) {
          toast('Unterwegs. Sie sollte gleich kommen.');
          await new Promise((ok) => setTimeout(ok, 6000));
          const answers = await ctx.backend.rpc('push_test_result').catch(() => []);
          const bad = (answers || []).find((a) => !(a.status >= 200 && a.status < 300));
          if (bad) toast(`Der Push-Dienst hat abgelehnt (${bad.status || 'keine Antwort'}). ${String(bad.error || '').slice(0, 90)}`, { duration: 12000 });
        } else if (r?.wait) toast('Gerade eben schon geschickt. Kurz warten.');
        else {
          const st = await ctx.backend.rpc('push_status').catch(() => null);
          await local();
          toast(!st?.net ? 'Das war nur ein Beispiel vom Gerät: In Supabase fehlt „pg_net“. Bitte schema.sql noch einmal ausführen.'
            : !st.mine ? 'Das war nur ein Beispiel vom Gerät: Bitte Benachrichtigungen einmal aus- und wieder einschalten.'
              : 'Das war nur ein Beispiel vom Gerät. Echte Nachrichten gehen nach dem nächsten Lauf des Preiswächters, spätestens in 3 Stunden.', { duration: 12000 });
        }
      } catch (e) {
        await local();
        toast(e.network ? 'Offline. Das war nur ein Beispiel vom Gerät.' : 'Das war nur ein Beispiel vom Gerät: Bitte zuerst schema.sql in Supabase ausführen.', { duration: 9000 });
      }
      btn.disabled = false;
    }

    function pushText(state, demo) {
      if (demo) return 'Im Demo-Modus nicht verfügbar.';
      return {
        enabled: 'An. Alle Nachrichten kommen auf dieses Gerät.',
        off: 'Aus. Für Preis-Alarme, Einkaufsliste und Prospekt einschalten.',
        denied: 'Blockiert – in den Geräte-Einstellungen für diese App erlauben.',
        'ios-install': 'Auf dem iPhone erst die App installieren und vom Home-Bildschirm öffnen.',
        'not-configured': 'Noch nicht eingerichtet (vapidPublicKey in config.js).',
        unsupported: 'Dieser Browser unterstützt keine Push-Nachrichten.',
      }[state] || '';
    }

    function pushButton(state, demo) {
      if (demo) return null;
      if (state === 'off') {
        return h('button', { class: 'btn small', type: 'button', text: 'Einschalten', onclick: async (e) => {
          e.currentTarget.disabled = true;
          try { await enablePush(ctx.backend, ctx.household, ctx.config); toast('Benachrichtigungen sind an'); } catch (err) { toast(err.message); }
          render();
        } });
      }
      if (state === 'enabled') {
        return h('button', { class: 'btn small secondary', type: 'button', text: 'Ausschalten', onclick: async () => {
          try { await disablePush(ctx.backend); toast('Benachrichtigungen aus'); } catch (err) { toast(err.message); }
          render();
        } });
      }
      return null;
    }

    async function share(household) {
      const url = location.origin + location.pathname;
      const text = `Komm in unseren Haushalt „${household.name}“ in der App ${ctx.appName}: ${url}\nEinladungscode: ${household.invite_code}`;
      if (navigator.share) {
        try { await navigator.share({ title: ctx.appName, text }); return; } catch (e) { if (e.name === 'AbortError') return; }
      }
      try { await navigator.clipboard.writeText(text); toast('Einladung kopiert – jetzt z. B. per WhatsApp schicken.'); } catch { toast(household.invite_code); }
    }

    function changePassword() {
      const pw = h('input', { class: 'input', type: 'password', autocomplete: 'new-password', minlength: '8', placeholder: 'Mindestens 8 Zeichen' });
      const error = h('div', { class: 'form-error' });
      const sheet = openSheet({
        title: 'Passwort ändern',
        body: [h('label', { class: 'field' }, h('span', { text: 'Neues Passwort' }), pw), error],
        footer: [h('button', { class: 'btn', type: 'button', text: 'Speichern', onclick: async () => {
          if (pw.value.length < 8) { error.textContent = 'Mindestens 8 Zeichen.'; return; }
          try { await ctx.backend.updatePassword(pw.value); sheet.close(); toast('Passwort geändert'); } catch (e) { error.textContent = e.message; }
        } })],
      });
    }

    async function leave() {
      const ok = await confirmDialog(`Haushalt „${ctx.household.name}“ wirklich verlassen? Mit dem Einladungscode kannst du später wieder beitreten.`, { title: 'Haushalt verlassen', ok: 'Verlassen', danger: true });
      if (!ok) return;
      try {
        await disablePush(ctx.backend).catch(() => {});
        await ctx.backend.remove('members', { household_id: ctx.household.id, user_id: ctx.user.id });
        await ctx.reloadHousehold();
      } catch (e) { toast(e.message); }
    }

    const offHousehold = ctx.onHouseholdChange(render);
    const offInstall = onInstallChange(render);
    await render();
    ctx.collectionReady('user_settings').then(() => render());
    return {
      show() { render(); },
      destroy() { offHousehold(); offInstall(); },
    };
  },
};
