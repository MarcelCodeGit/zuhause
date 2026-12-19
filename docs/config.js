// =====================================================================
//  Zuhause – Einstellungen
//  Trag hier deine Werte ein (siehe Anleitung, Schritt 4).
//  Solange supabaseUrl leer ist, läuft die App im Demo-Modus:
//  Alles funktioniert, aber die Daten bleiben nur auf diesem Gerät.
// =====================================================================
window.ZUHAUSE_CONFIG = {
  // Name der App (wird oben und auf dem Home-Bildschirm angezeigt)
  appName: "Zuhause",

  // Supabase → Project Settings → Data API → Project URL
  // Beispiel: "https://abcdefghijklmnop.supabase.co"
  supabaseUrl: "https://rltqqxqvrnlavjuqpemu.supabase.co",

  // Supabase → Project Settings → API Keys → Publishable key (beginnt mit "sb_publishable_")
  // Dieser Schlüssel darf öffentlich sein. NIEMALS den "secret key" hier eintragen!
  supabaseKey: "sb_publishable_35d_ypNkAA_CEJD2651IIg_N19GBYij",

  // Öffentlicher Push-Schlüssel aus tools/vapid.html ("Public Key").
  // Den privaten Schlüssel NIEMALS hier eintragen – der gehört nur in GitHub Secrets.
  vapidPublicKey: "BNXlReaWYeAUNEL-tFszhhqDXfR2DHuNptkWdzRUQlReFHy8OQovmnE8rUr30d7L3il4ozY5AWY6jx_qyavRXfU",
};
