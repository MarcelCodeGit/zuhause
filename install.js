// "App installieren": Symbol auf den Home-Bildschirm / ins Startmenü
import { h, openSheet, isIOS, isStandalone } from './ui.js';

let deferredPrompt = null;
const listeners = new Set();

export function initInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // eigenen Knopf zeigen statt der Browser-Leiste
    deferredPrompt = e;
    listeners.forEach((fn) => fn());
  });
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null;
    listeners.forEach((fn) => fn());
  });
}

export function onInstallChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// 'installed' | 'prompt' (ein Tipp genügt) | 'ios' | 'manual'
export function installState() {
  if (isStandalone()) return 'installed';
  if (deferredPrompt) return 'prompt';
  if (isIOS()) return 'ios';
  return 'manual';
}

export async function installApp(appName) {
  if (deferredPrompt) {
    const prompt = deferredPrompt;
    deferredPrompt = null;
    prompt.prompt();
    const choice = await prompt.userChoice.catch(() => null);
    listeners.forEach((fn) => fn());
    return choice?.outcome === 'accepted';
  }
  showInstallHelp(appName);
  return false;
}

export function showInstallHelp(appName) {
  const steps = isIOS()
    ? [
        'Öffne diese Seite in Safari.',
        'Tippe unten auf das Teilen-Symbol (Quadrat mit Pfeil nach oben). Bei neueren iOS-Versionen zuerst auf „…“ tippen.',
        'Wähle „Zum Home-Bildschirm“ – eventuell etwas nach unten scrollen.',
        'Lass „Als Web-App öffnen“ eingeschaltet und tippe auf „Hinzufügen“.',
        `Ab jetzt ${appName} immer über das neue Symbol öffnen – nur dann gibt es Push-Nachrichten.`,
      ]
    : /Android/i.test(navigator.userAgent)
      ? [
          'Öffne diese Seite in Chrome.',
          'Tippe oben rechts auf das Menü (drei Punkte).',
          'Wähle „App installieren“ bzw. „Zum Startbildschirm hinzufügen“.',
          'Bestätige mit „Installieren“ – das Symbol erscheint auf dem Startbildschirm.',
        ]
      : [
          'Öffne diese Seite in Microsoft Edge oder Google Chrome.',
          'Klicke rechts in der Adressleiste auf das Installieren-Symbol (Bildschirm mit Pfeil).',
          'Falls keins zu sehen ist: Menü (drei Punkte) → „Apps“ bzw. „Streamen, speichern und teilen“ → „… als App installieren“.',
          `Danach findest du ${appName} im Startmenü und kannst es an die Taskleiste anheften.`,
        ];
  openSheet({
    title: 'Als App installieren',
    body: [
      h('ol', { style: { margin: '0 0 8px', paddingLeft: '22px', lineHeight: '1.55' } },
        steps.map((s) => h('li', { text: s, style: { marginBottom: '8px' } }))),
      h('p', { class: 'muted small', text: 'Die App braucht keinen App Store und aktualisiert sich von selbst.' }),
    ],
  });
}
