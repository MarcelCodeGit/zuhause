// Hell/Dunkel: läuft vor dem ersten Bild, damit nichts aufblitzt. Gilt nur für dieses Gerät.
(function () {
  var KEY = 'zuhause:theme';
  var DEF = { mode: 'auto', when: 'system', from: '20:00', to: '07:00', shopLight: true };
  var forced = null;
  var mq = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function get() {
    var s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* egal */ }
    return Object.assign({}, DEF, s || {});
  }
  // Sonnenauf-/untergang in Minuten seit Mitternacht (Ortszeit des Geräts), auf wenige Minuten genau
  function sun(date, lat, lon) {
    var start = new Date(date.getFullYear(), 0, 0);
    var n = Math.floor((date - start) / 86400000);
    var g = (2 * Math.PI / 365) * (n - 1);
    var eq = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
    var dec = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g);
    var la = lat * Math.PI / 180;
    var c = Math.cos(90.833 * Math.PI / 180) / (Math.cos(la) * Math.cos(dec)) - Math.tan(la) * Math.tan(dec);
    var ha = Math.acos(Math.max(-1, Math.min(1, c))) * 180 / Math.PI;
    var off = -date.getTimezoneOffset();
    return { rise: Math.round(720 - 4 * (lon + ha) - eq + off), set: Math.round(720 - 4 * (lon - ha) - eq + off) };
  }
  function mins(t) { var p = String(t).split(':'); return Number(p[0]) * 60 + Number(p[1] || 0); }
  function isDark(s, now) {
    if (s.mode === 'dark') return true;
    if (s.mode === 'light') return false;
    var m = now.getHours() * 60 + now.getMinutes();
    if (s.when === 'sun') { var t = sun(now, 48.2, 10.05); return m >= t.set || m < t.rise; } // Raum Ulm/Memmingen
    if (s.when === 'times') { var a = mins(s.from), b = mins(s.to); return a < b ? m >= a && m < b : m >= a || m < b; }
    return Boolean(mq && mq.matches);
  }
  function apply() {
    var dark = forced ? forced === 'dark' : isDark(get(), new Date());
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', dark ? '#0C0D0E' : '#F3F4F3');
  }
  window.ZuhauseTheme = {
    get: get, isDark: isDark, sun: sun, apply: apply,
    set: function (patch) { try { localStorage.setItem(KEY, JSON.stringify(Object.assign(get(), patch))); } catch (e) { /* egal */ } apply(); },
    force: function (t) { if (forced !== t) { forced = t; apply(); } },
  };
  apply();
  if (mq && mq.addEventListener) mq.addEventListener('change', apply);
  setInterval(apply, 60000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) apply(); });
})();
