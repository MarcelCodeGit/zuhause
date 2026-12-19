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
  supabaseUrl: "",

  // Supabase → Project Settings → API Keys → Publishable key (beginnt mit "sb_publishable_")
  // Dieser Schlüssel darf öffentlich sein. NIEMALS den "secret key" hier eintragen!
  supabaseKey: "",

  // Öffentlicher Push-Schlüssel aus tools/vapid.html ("Public Key").
  // Den privaten Schlüssel NIEMALS hier eintragen – der gehört nur in GitHub Secrets.
  vapidPublicKey: "",
};
