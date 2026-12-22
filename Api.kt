package de.zuhause.sync

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

class LoginNeeded(message: String) : Exception(message)

/** Spricht mit eurer Supabase-Datenbank. Das Passwort wird nie gespeichert, nur das Anmelde-Token. */
class Api(context: Context) {
    private val prefs = context.applicationContext.getSharedPreferences("zuhause", Context.MODE_PRIVATE)

    val email: String? get() = prefs.getString("email", null)
    val loggedIn: Boolean get() = prefs.getString("refresh", null) != null

    fun login(email: String, password: String) {
        val body = JSONObject().put("email", email).put("password", password)
        val (code, text) = request("POST", "/auth/v1/token?grant_type=password", body.toString(), null)
        if (code in 400..403 || code == 422) throw LoginNeeded("E-Mail oder Passwort stimmt nicht.")
        if (code !in 200..299) throw IOException("Anmeldung ging nicht (Fehler $code).")
        store(JSONObject(text))
        prefs.edit().putString("email", email).remove("household").apply()
    }

    fun logout() = prefs.edit().clear().apply()

    private fun store(session: JSONObject) {
        // commit statt apply: Das alte Token ist nach dem Tausch ungültig, das neue darf nicht verloren gehen
        prefs.edit()
            .putString("access", session.getString("access_token"))
            .putString("refresh", session.getString("refresh_token"))
            .putString("user", session.getJSONObject("user").getString("id"))
            .putLong("expires", System.currentTimeMillis() + session.optLong("expires_in", 3600) * 1000)
            .commit()
    }

    private fun token(): String {
        val access = prefs.getString("access", null)
        if (access != null && System.currentTimeMillis() < prefs.getLong("expires", 0) - 60_000) return access
        val refresh = prefs.getString("refresh", null) ?: throw LoginNeeded("Bitte anmelden.")
        val (code, text) = request("POST", "/auth/v1/token?grant_type=refresh_token", JSONObject().put("refresh_token", refresh).toString(), null)
        if (code in 400..403) {
            prefs.edit().remove("refresh").remove("access").apply()
            throw LoginNeeded("Bitte neu anmelden.")
        }
        if (code !in 200..299) throw IOException("Server nicht erreichbar (Fehler $code).")
        store(JSONObject(text))
        return prefs.getString("access", null)!!
    }

    val userId: String get() = prefs.getString("user", null) ?: throw LoginNeeded("Bitte anmelden.")

    fun household(): String {
        prefs.getString("household", null)?.let { return it }
        val rows = JSONArray(rest("GET", "/members?select=household_id&user_id=eq.${enc(userId)}&limit=1", null, null))
        if (rows.length() == 0) throw IOException("Für dieses Konto gibt es noch keinen Haushalt.")
        return rows.getJSONObject(0).getString("household_id").also { prefs.edit().putString("household", it).apply() }
    }

    fun upsert(table: String, rows: JSONArray, onConflict: String, ignore: Boolean) {
        if (rows.length() == 0) return
        val mode = if (ignore) "ignore-duplicates" else "merge-duplicates"
        rest("POST", "/$table?on_conflict=$onConflict", rows.toString(), "resolution=$mode,return=minimal")
    }

    private fun rest(method: String, path: String, body: String?, prefer: String?): String {
        val (code, text) = request(method, "/rest/v1$path", body, token(), prefer)
        if (code == 401) throw LoginNeeded("Bitte neu anmelden.")
        if (code == 404) throw IOException("Die Datenbank ist noch nicht auf dem neuen Stand. Bitte schema.sql ausführen.")
        if (code !in 200..299) throw IOException("Speichern ging nicht (Fehler $code).")
        return text
    }

    private fun request(method: String, path: String, body: String?, bearer: String?, prefer: String? = null): Pair<Int, String> {
        val con = URL(BuildConfig.SUPABASE_URL + path).openConnection() as HttpURLConnection
        try {
            con.requestMethod = method
            con.connectTimeout = 15_000
            con.readTimeout = 20_000
            con.setRequestProperty("apikey", BuildConfig.SUPABASE_KEY)
            con.setRequestProperty("Accept", "application/json")
            if (bearer != null) con.setRequestProperty("Authorization", "Bearer $bearer")
            if (prefer != null) con.setRequestProperty("Prefer", prefer)
            if (body != null) {
                con.doOutput = true
                con.setRequestProperty("Content-Type", "application/json")
                con.outputStream.use { it.write(body.toByteArray()) }
            }
            val code = con.responseCode
            val stream = if (code < 400) con.inputStream else con.errorStream
            return code to (stream?.bufferedReader()?.use { it.readText() } ?: "")
        } finally {
            con.disconnect()
        }
    }

    private fun enc(s: String) = URLEncoder.encode(s, "UTF-8")
}
