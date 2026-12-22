package de.zuhause.sync

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateGroupByDurationRequest
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.fitness.FitnessLocal
import com.google.android.gms.fitness.LocalRecordingClient
import com.google.android.gms.fitness.data.LocalDataType
import com.google.android.gms.fitness.data.LocalField
import com.google.android.gms.fitness.request.LocalDataReadRequest
import com.google.android.gms.tasks.Tasks
import java.time.Duration
import java.time.Instant
import java.util.concurrent.TimeUnit

/** Schrittsensor des Handys. Gezählt wird von den Google-Play-Diensten, auch wenn diese App zu ist (bis 10 Tage zurück). */
class PhoneSteps(private val context: Context) {
    fun allowed(): Boolean = Build.VERSION.SDK_INT < 29 ||
        context.checkSelfPermission(Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED

    fun supported(): Boolean = GoogleApiAvailability.getInstance()
        .isGooglePlayServicesAvailable(context, LocalRecordingClient.LOCAL_RECORDING_CLIENT_MIN_VERSION_CODE) == ConnectionResult.SUCCESS

    fun subscribe() {
        Tasks.await(FitnessLocal.getLocalRecordingClient(context).subscribe(LocalDataType.TYPE_STEP_COUNT_DELTA), 20, TimeUnit.SECONDS)
    }

    fun hours(start: Instant, end: Instant): Map<Instant, Long> {
        val request = LocalDataReadRequest.Builder()
            .aggregate(LocalDataType.TYPE_STEP_COUNT_DELTA)
            .bucketByTime(1, TimeUnit.HOURS)
            .setTimeRange(start.epochSecond, end.epochSecond, TimeUnit.SECONDS)
            .build()
        val response = Tasks.await(FitnessLocal.getLocalRecordingClient(context).readData(request), 30, TimeUnit.SECONDS)
        val out = HashMap<Instant, Long>()
        for (bucket in response.buckets) {
            val steps = bucket.dataSets.flatMap { it.dataPoints }.sumOf { it.getValue(LocalField.FIELD_STEPS).asInt().toLong() }
            if (steps > 0) out[Instant.ofEpochSecond(bucket.getStartTime(TimeUnit.SECONDS))] = steps
        }
        return out
    }
}

data class Workout(val id: String, val start: Instant, val type: String, val minutes: Long, val km: Double?, val steps: Long?)

/** Health Connect: Schritte und Trainings, die z. B. Samsung Health von der Uhr dorthin schreibt. */
class HealthData(private val context: Context) {
    companion object {
        val PERMISSIONS = setOf(
            HealthPermission.getReadPermission(StepsRecord::class),
            HealthPermission.getReadPermission(ExerciseSessionRecord::class),
            HealthPermission.getReadPermission(DistanceRecord::class),
        )
        private val TYPES = mapOf(
            ExerciseSessionRecord.EXERCISE_TYPE_RUNNING to "laufen",
            ExerciseSessionRecord.EXERCISE_TYPE_RUNNING_TREADMILL to "laufen",
            ExerciseSessionRecord.EXERCISE_TYPE_SOCCER to "fussball",
            ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING to "gym",
            ExerciseSessionRecord.EXERCISE_TYPE_WEIGHTLIFTING to "gym",
            ExerciseSessionRecord.EXERCISE_TYPE_BIKING to "rad",
            ExerciseSessionRecord.EXERCISE_TYPE_BIKING_STATIONARY to "rad",
            ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_POOL to "schwimmen",
            ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_OPEN_WATER to "schwimmen",
            ExerciseSessionRecord.EXERCISE_TYPE_HIKING to "wandern",
            ExerciseSessionRecord.EXERCISE_TYPE_YOGA to "yoga",
            ExerciseSessionRecord.EXERCISE_TYPE_TENNIS to "tennis",
            ExerciseSessionRecord.EXERCISE_TYPE_SKIING to "ski",
            ExerciseSessionRecord.EXERCISE_TYPE_SNOWBOARDING to "ski",
        )
    }

    fun status(): Int = HealthConnectClient.getSdkStatus(context)
    private val client by lazy { HealthConnectClient.getOrCreate(context) }

    suspend fun granted(): Set<String> =
        if (status() == HealthConnectClient.SDK_AVAILABLE) client.permissionController.getGrantedPermissions() else emptySet()

    /** Erlaubnis fürs Lesen im Hintergrund gibt es nur in neueren Health-Connect-Versionen */
    fun wanted(): Set<String> {
        val background = client.features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND) == HealthConnectFeatures.FEATURE_STATUS_AVAILABLE
        return if (background) PERMISSIONS + HealthPermission.PERMISSION_READ_HEALTH_DATA_IN_BACKGROUND else PERMISSIONS
    }

    suspend fun hours(start: Instant, end: Instant): Map<Instant, Long> =
        client.aggregateGroupByDuration(
            AggregateGroupByDurationRequest(
                metrics = setOf(StepsRecord.COUNT_TOTAL),
                timeRangeFilter = TimeRangeFilter.between(start, end),
                timeRangeSlicer = Duration.ofHours(1),
            ),
        ).mapNotNull { r -> r.result[StepsRecord.COUNT_TOTAL]?.takeIf { it > 0 }?.let { r.startTime to it } }.toMap()

    /** Spaziergänge fehlen hier absichtlich: Sie stecken schon in den Schritten. */
    suspend fun workouts(start: Instant, end: Instant): List<Workout> {
        val sessions = client.readRecords(ReadRecordsRequest(ExerciseSessionRecord::class, TimeRangeFilter.between(start, end))).records
        return sessions.mapNotNull { s ->
            val type = TYPES[s.exerciseType] ?: return@mapNotNull null
            val minutes = Duration.between(s.startTime, s.endTime).toMinutes()
            if (minutes !in 10..1440) return@mapNotNull null
            val sums = client.aggregate(
                AggregateRequest(
                    metrics = setOf(StepsRecord.COUNT_TOTAL, DistanceRecord.DISTANCE_TOTAL),
                    timeRangeFilter = TimeRangeFilter.between(s.startTime, s.endTime),
                ),
            )
            Workout(s.metadata.id, s.startTime, type, minutes, sums[DistanceRecord.DISTANCE_TOTAL]?.inKilometers, sums[StepsRecord.COUNT_TOTAL])
        }
    }
}
