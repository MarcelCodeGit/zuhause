package de.zuhause.sync

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import kotlinx.coroutines.runBlocking
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.temporal.ChronoUnit
import kotlin.math.roundToLong

data class SyncResult(val today: Long, val phone: Long, val health: Long, val workouts: Int, val notes: List<String>)

object Sync {
    private const val DAYS = 7L

    /** Liest die letzten 7 Tage und schickt sie in die Datenbank. Immer nur ein Abgleich gleichzeitig. */
    @Synchronized
    fun run(context: Context): SyncResult = runBlocking {
        val api = Api(context)
        val zone = ZoneId.systemDefault()
        val today = LocalDate.now(zone)
        val start = today.minusDays(DAYS - 1).atStartOfDay(zone).toInstant()
        val now = Instant.now()
        val end = now.truncatedTo(ChronoUnit.SECONDS)
        val notes = ArrayList<String>()

        var phone = emptyMap<Instant, Long>()
        val phoneSteps = PhoneSteps(context)
        if (phoneSteps.allowed()) {
            try {
                phoneSteps.subscribe()
                phone = phoneSteps.hours(start, end)
            } catch (e: Exception) {
                notes += "Handy-Schritte nicht lesbar: ${e.message}"
            }
        }

        var health = emptyMap<Instant, Long>()
        var workouts = emptyList<Workout>()
        val healthData = HealthData(context)
        try {
            if (healthData.granted().containsAll(HealthData.PERMISSIONS)) {
                health = healthData.hours(start, end)
                workouts = healthData.workouts(start, end)
            }
        } catch (e: Exception) {
            notes += "Health Connect nicht lesbar: ${e.message}"
        }
        if (phone.isEmpty() && health.isEmpty() && notes.isNotEmpty()) throw IOException(notes.joinToString("\n"))

        val household = api.household()
        val user = api.userId
        val days = mergeHours(phone, health, zone).filter { it.total > 0 }
        api.upsert("activity_days", JSONArray(days.map {
            JSONObject().put("household_id", household).put("user_id", user).put("day", it.day.toString())
                .put("steps", it.total.coerceAtMost(200_000)).put("steps_phone", it.phone.coerceAtMost(200_000))
                .put("steps_health", it.health.coerceAtMost(200_000)).put("synced_at", now.toString())
        }), "user_id,day", ignore = false)

        // Trainings nur einmal schicken: Was in der Web-App gelöscht wurde, soll nicht wiederkommen
        val prefs = context.getSharedPreferences("sync", Context.MODE_PRIVATE)
        val sent = prefs.getStringSet("sent", emptySet()).orEmpty()
        val fresh = workouts.filter { it.id !in sent }
        api.upsert("sport_sessions", JSONArray(fresh.map {
            JSONObject().put("household_id", household).put("user_id", user)
                .put("day", it.start.atZone(zone).toLocalDate().toString()).put("type", it.type).put("minutes", it.minutes)
                .put("distance_km", it.km?.takeIf { km -> km > 0 }?.let { km -> (km * 100).roundToLong() / 100.0 } ?: JSONObject.NULL)
                .put("steps", it.steps?.coerceAtMost(200_000) ?: JSONObject.NULL)
                .put("external_id", "hc:${it.id}".take(80))
        }), "user_id,external_id", ignore = true)
        // Nur IDs aus dem 7-Tage-Fenster aufheben
        if (workouts.isNotEmpty()) prefs.edit().putStringSet("sent", workouts.map { it.id }.toSet()).commit()

        val t = days.find { it.day == today }
        prefs.edit().putLong("last", now.toEpochMilli()).apply()
        SyncResult(t?.total ?: 0, t?.phone ?: 0, t?.health ?: 0, fresh.size, notes)
    }

    fun lastSync(context: Context): Long = context.getSharedPreferences("sync", Context.MODE_PRIVATE).getLong("last", 0)

    fun schedule(context: Context) {
        val scheduler = context.getSystemService(JobScheduler::class.java)
        if (scheduler.getPendingJob(1) != null) return
        scheduler.schedule(
            JobInfo.Builder(1, ComponentName(context, SyncJob::class.java))
                .setPeriodic(60 * 60 * 1000L)
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPersisted(true)
                .build(),
        )
    }

    fun cancel(context: Context) = context.getSystemService(JobScheduler::class.java).cancel(1)
}

/** Stündlicher Abgleich im Hintergrund */
class SyncJob : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        Thread {
            val retry = try {
                Sync.run(applicationContext)
                false
            } catch (e: LoginNeeded) {
                false
            } catch (e: Exception) {
                true
            }
            jobFinished(params, retry)
        }.start()
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean = true
}
