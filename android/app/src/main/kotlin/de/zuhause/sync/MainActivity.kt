package de.zuhause.sync

import android.Manifest
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.text.InputType
import android.view.View
import android.view.WindowInsets
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeoutOrNull
import java.text.DateFormat
import java.util.Date

class MainActivity : Activity() {
    private lateinit var api: Api
    private lateinit var list: LinearLayout
    private var message = ""
    private var busy = false
    private var health: HealthState? = null // null = wird noch geprüft

    private class HealthState(val status: Int, val granted: Set<String>, val wanted: Set<String>)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        rememberCrashes()
        api = Api(this)
        list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val scroll = ScrollView(this).apply { addView(list) }
        val pad = dp(20)
        scroll.setOnApplyWindowInsetsListener { v, insets ->
            if (Build.VERSION.SDK_INT >= 30) {
                val bars = insets.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.ime())
                v.setPadding(pad, pad + bars.top, pad, pad + bars.bottom)
            }
            insets
        }
        scroll.setPadding(pad, pad, pad, pad)
        actionBar?.hide()
        setContentView(scroll)
    }

    override fun onResume() {
        super.onResume()
        draw()
        if (!api.loggedIn) return
        loadHealth()
        if (!busy) syncNow()
    }

    /** Ein Absturz wird beim nächsten Öffnen als Text angezeigt, damit man ihn fotografieren kann. */
    private fun rememberCrashes() {
        val prefs = getSharedPreferences("crash", MODE_PRIVATE)
        prefs.getString("text", null)?.let { message = "Beim letzten Mal ist ein Fehler passiert:\n$it"; prefs.edit().clear().apply() }
        val before = Thread.getDefaultUncaughtExceptionHandler()
        if (before is CrashNote) return
        Thread.setDefaultUncaughtExceptionHandler(CrashNote(applicationContext, before))
    }

    /** Nie im Hauptfaden: Bis Android 13 antwortet Health Connect dort erst, wenn der Hauptfaden frei ist. */
    private fun loadHealth() {
        Thread {
            val data = HealthData(applicationContext)
            val state = try {
                val status = data.status()
                if (status != HealthConnectClient.SDK_AVAILABLE) HealthState(status, emptySet(), emptySet())
                else HealthState(status, runBlocking { withTimeoutOrNull(8_000) { data.granted() } }.orEmpty(), data.wanted())
            } catch (e: Throwable) {
                HealthState(HealthConnectClient.SDK_UNAVAILABLE, emptySet(), emptySet())
            }
            runOnUiThread { health = state; if (!isDestroyed) draw() }
        }.start()
    }

    private fun draw() {
        list.removeAllViews()
        try {
            drawAll()
        } catch (e: Throwable) {
            text("Fehler beim Anzeigen: $e", 15f)
        }
    }

    private fun drawAll() {
        text("Zuhause Schritte", 26f)
        if (message.isNotEmpty()) text(message, 16f)
        if (!api.loggedIn) return drawLogin()

        val last = Sync.lastSync(this)
        text("Angemeldet als ${api.email.orEmpty()}" + if (last > 0) "\nLetzter Abgleich: ${DateFormat.getDateTimeInstance(DateFormat.SHORT, DateFormat.SHORT).format(Date(last))}" else "", 14f)
        button(if (busy) "Wird abgeglichen …" else "Jetzt abgleichen", !busy) { syncNow() }

        text("1. Schritte vom Handy", 19f)
        val phone = PhoneSteps(this)
        when {
            !phone.supported() -> text("Bitte die Google-Play-Dienste im Play Store aktualisieren.", 15f)
            phone.allowed() -> text("✓ Aktiv. Gezählt wird ab jetzt, auch wenn diese App zu ist.", 15f)
            else -> {
                text("Erlaube den Zugriff auf „Körperliche Aktivität“.", 15f)
                button("Erlauben") {
                    if (Build.VERSION.SDK_INT >= 29) requestPermissions(arrayOf(Manifest.permission.ACTIVITY_RECOGNITION), REQUEST_ACTIVITY)
                }
            }
        }

        text("2. Samsung-Uhr (optional)", 19f)
        drawHealth()

        text("3. Damit es im Hintergrund klappt", 19f)
        text("Xiaomi stoppt Apps gern. In den App-Einstellungen „Autostart“ einschalten und bei „Energiesparmodus“ „Keine Beschränkungen“ wählen.", 15f)
        button("App-Einstellungen öffnen") { open(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:$packageName"))) }

        text("Datenschutz", 19f)
        text("Diese App liest nur Schritte, Trainings und Strecke. Sie schickt sie ausschließlich in eure eigene Zuhause-Datenbank. Deine Schritte siehst nur du, Trainings erscheinen im gemeinsamen Sport-Bereich.", 15f)
        button("Abmelden") { api.logout(); Sync.cancel(this); message = "Abgemeldet."; draw() }
    }

    private fun drawLogin() {
        text("Melde dich mit denselben Daten an wie in der Zuhause-App.", 16f)
        val email = EditText(this).apply { hint = "E-Mail"; inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS; setText(api.email.orEmpty()) }
        val password = EditText(this).apply { hint = "Passwort"; inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD }
        list.addView(email); list.addView(password)
        button("Anmelden", !busy) {
            val mail = email.text.toString().trim()
            val pass = password.text.toString()
            if (mail.isNotEmpty() && pass.isNotEmpty()) background("Anmeldung läuft …") {
                api.login(mail, pass)
                "Angemeldet. Jetzt noch die Schritte unten durchgehen."
            }
        }
        text("Diese App liest Schritte und Trainings und schickt sie nur in eure eigene Zuhause-Datenbank.", 14f)
    }

    private fun drawHealth() {
        val state = health ?: return text("Wird geprüft …", 15f)
        when (state.status) {
            HealthConnectClient.SDK_AVAILABLE -> {
                val granted = state.granted
                val wanted = state.wanted
                if (granted.containsAll(HealthData.PERMISSIONS)) {
                    text("✓ Health Connect verbunden. In Samsung Health muss die Weitergabe an Health Connect eingeschaltet sein.", 15f)
                    if (!granted.containsAll(wanted)) text("Ohne Hintergrund-Erlaubnis kommen Daten der Uhr nur, wenn du diese App öffnest.", 15f)
                    else if (wanted == HealthData.PERMISSIONS) text("Dein Health Connect kann nicht im Hintergrund lesen. Daten der Uhr kommen, wenn du diese App öffnest.", 15f)
                } else text("Erlaube Schritte, Training und Strecke.", 15f)
                if (!granted.containsAll(wanted)) button("Health Connect verbinden") {
                    val intent = PermissionController.createRequestPermissionResultContract().createIntent(this, wanted)
                    try { startActivityForResult(intent, REQUEST_HEALTH) } catch (e: ActivityNotFoundException) { message = "Health Connect lässt sich nicht öffnen."; draw() }
                }
            }
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> {
                text("Dafür braucht es die App „Health Connect“ von Google.", 15f)
                button("Im Play Store öffnen") { open(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=com.google.android.apps.healthdata"))) }
            }
            else -> text("Health Connect läuft auf diesem Gerät nicht. Die Schritte vom Handy zählen trotzdem.", 15f)
        }
    }

    private fun syncNow() {
        Sync.schedule(this)
        background("Wird abgeglichen …") {
            val r = Sync.run(applicationContext)
            buildString {
                append("Heute: ${r.today} Schritte (Handy ${r.phone}, Health Connect ${r.health})")
                if (r.workouts > 0) append("\n${r.workouts} Training(s) übernommen")
                r.notes.forEach { append("\n$it") }
            }
        }
    }

    private fun background(start: String, work: () -> String) {
        if (busy) return
        busy = true
        message = start
        draw()
        Thread {
            val result = try { work() } catch (e: Throwable) { e.message ?: "Das hat nicht geklappt: $e" }
            runOnUiThread {
                busy = false
                message = result
                if (!isDestroyed) draw()
                if (api.loggedIn && health == null) loadHealth() // nach der ersten Anmeldung
            }
        }.start()
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        draw() // onResume gleicht danach ab
    }

    private fun open(intent: Intent) = try { startActivity(intent) } catch (e: ActivityNotFoundException) { message = "Das lässt sich hier nicht öffnen."; draw() }
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()
    private fun text(s: String, size: Float) = list.addView(TextView(this).apply { text = s; textSize = size; setPadding(0, dp(if (size > 18f) 18 else 4), 0, dp(4)) })
    private fun button(label: String, on: Boolean = true, click: (View) -> Unit) = list.addView(Button(this).apply { text = label; isEnabled = on; isAllCaps = false; minHeight = dp(48); setOnClickListener(click) })

    private companion object { const val REQUEST_ACTIVITY = 1; const val REQUEST_HEALTH = 2 }
}

private class CrashNote(private val context: Context, private val before: Thread.UncaughtExceptionHandler?) : Thread.UncaughtExceptionHandler {
    override fun uncaughtException(thread: Thread, error: Throwable) {
        val at = error.stackTrace.firstOrNull { it.className.startsWith("de.zuhause") } ?: error.stackTrace.firstOrNull()
        context.getSharedPreferences("crash", Context.MODE_PRIVATE).edit().putString("text", "$error\n$at".take(600)).commit()
        before?.uncaughtException(thread, error)
    }
}
