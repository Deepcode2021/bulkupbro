package com.bulklog.app.healthconnect

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import java.time.Duration
import java.time.Instant
import java.time.LocalDateTime
import java.time.Period
import java.time.ZoneId
import kotlin.math.roundToInt

data class NormalizedHealthRecordPayload(
    val recordType: String,
    val value: Double,
    val unit: String,
    val startTime: String,
    val endTime: String,
    val sourceApp: String,
    val sourceDevice: String?,
    val externalRecordId: String,
    val title: String? = null,
)

data class ReadFitnessResponsePayload(
    val records: List<NormalizedHealthRecordPayload>,
    val warnings: List<String>,
    val revokedTypes: List<String>,
)

object HealthConnectReader {
    private const val PAGE_SIZE = 200
    private const val MAX_HISTORICAL_DAYS = 30L

    fun mapSourceAppLabel(packageName: String): String = when (packageName) {
        "com.sec.android.app.shealth" -> "Samsung Health"
        "com.google.android.apps.fitness" -> "Google Fit"
        else -> packageName.ifBlank { "Health Connect" }
    }

    /**
     * Reads enabled record types within [startInstant, endInstant], clamped safely
     * against Health Connect's standard 30-day historical read limit when needed.
     */
    suspend fun readEnabledRecords(
        client: HealthConnectClient,
        enabledTypes: Set<FitnessTypeKey>,
        requestedStart: Instant,
        requestedEnd: Instant,
    ): ReadFitnessResponsePayload {
        val now = Instant.now()
        val endInstant = if (requestedEnd.isAfter(now)) now else requestedEnd
        val minAllowedStart = now.minus(Duration.ofDays(MAX_HISTORICAL_DAYS))
        val startInstant = if (requestedStart.isBefore(minAllowedStart)) minAllowedStart else requestedStart

        val zone = ZoneId.systemDefault()
        val startLocal = LocalDateTime.ofInstant(startInstant, zone)
            .toLocalDate()
            .atStartOfDay()
        val endLocal = LocalDateTime.ofInstant(endInstant, zone)

        val (_, grantedMap) = HealthConnectPermissions.getGrantedStatusByType(client, enabledTypes)

        val results = mutableListOf<NormalizedHealthRecordPayload>()
        val warnings = mutableListOf<String>()
        val revokedTypes = mutableListOf<String>()

        if (enabledTypes.contains(FitnessTypeKey.STEPS)) {
            if (grantedMap[FitnessTypeKey.STEPS] == true) {
                readAggregatedSteps(client, startLocal, endLocal, zone, results, warnings, revokedTypes)
            } else {
                revokedTypes.add(FitnessTypeKey.STEPS.wireValue)
            }
        }

        if (enabledTypes.contains(FitnessTypeKey.ACTIVE_CALORIES)) {
            if (grantedMap[FitnessTypeKey.ACTIVE_CALORIES] == true) {
                readAggregatedActiveCalories(client, startLocal, endLocal, zone, results, warnings, revokedTypes)
            } else {
                revokedTypes.add(FitnessTypeKey.ACTIVE_CALORIES.wireValue)
            }
        }

        if (enabledTypes.contains(FitnessTypeKey.WEIGHT)) {
            if (grantedMap[FitnessTypeKey.WEIGHT] == true) {
                readPaginatedWeights(client, startInstant, endInstant, results, warnings, revokedTypes)
            } else {
                revokedTypes.add(FitnessTypeKey.WEIGHT.wireValue)
            }
        }

        if (enabledTypes.contains(FitnessTypeKey.EXERCISE)) {
            if (grantedMap[FitnessTypeKey.EXERCISE] == true) {
                readPaginatedExercises(client, startInstant, endInstant, results, warnings, revokedTypes)
            } else {
                revokedTypes.add(FitnessTypeKey.EXERCISE.wireValue)
            }
        }

        return ReadFitnessResponsePayload(
            records = results,
            warnings = warnings,
            revokedTypes = revokedTypes,
        )
    }

    private suspend fun readAggregatedSteps(
        client: HealthConnectClient,
        startLocal: LocalDateTime,
        endLocal: LocalDateTime,
        zone: ZoneId,
        out: MutableList<NormalizedHealthRecordPayload>,
        warnings: MutableList<String>,
        revokedTypes: MutableList<String>,
    ) {
        try {
            // LocalDateTime filter avoids Instant IllegalStateException in aggregateGroupByPeriod
            // and aligns daily buckets strictly to the user's local midnight boundaries.
            val buckets = client.aggregateGroupByPeriod(
                AggregateGroupByPeriodRequest(
                    metrics = setOf(StepsRecord.COUNT_TOTAL),
                    timeRangeFilter = TimeRangeFilter.between(startLocal, endLocal),
                    timeRangeSlicer = Period.ofDays(1),
                )
            )

            for (bucket in buckets) {
                val count = bucket.result[StepsRecord.COUNT_TOTAL] ?: continue
                if (count <= 0L) continue

                val origins = bucket.result.dataOrigins.map { mapSourceAppLabel(it.packageName) }.distinct()
                val sourceLabel = if (origins.isEmpty()) "Health Connect" else origins.joinToString(", ")
                val dayKey = bucket.startTime.toLocalDate().toString()
                val startUtc = bucket.startTime.atZone(zone).toInstant().toString()
                val endUtc = bucket.endTime.atZone(zone).toInstant().toString()

                out.add(
                    NormalizedHealthRecordPayload(
                        recordType = FitnessTypeKey.STEPS.wireValue,
                        value = count.toDouble(),
                        unit = "steps",
                        startTime = startUtc,
                        endTime = endUtc,
                        sourceApp = sourceLabel,
                        sourceDevice = null,
                        externalRecordId = "hc_steps_agg_$dayKey",
                    )
                )
            }
        } catch (_: SecurityException) {
            revokedTypes.add(FitnessTypeKey.STEPS.wireValue)
        } catch (ex: Exception) {
            warnings.add("Steps sync skipped: ${ex.message ?: "unknown error"}")
        }
    }

    private suspend fun readAggregatedActiveCalories(
        client: HealthConnectClient,
        startLocal: LocalDateTime,
        endLocal: LocalDateTime,
        zone: ZoneId,
        out: MutableList<NormalizedHealthRecordPayload>,
        warnings: MutableList<String>,
        revokedTypes: MutableList<String>,
    ) {
        try {
            val buckets = client.aggregateGroupByPeriod(
                AggregateGroupByPeriodRequest(
                    metrics = setOf(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL),
                    timeRangeFilter = TimeRangeFilter.between(startLocal, endLocal),
                    timeRangeSlicer = Period.ofDays(1),
                )
            )

            for (bucket in buckets) {
                val energy = bucket.result[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL] ?: continue
                val kcal = energy.inKilocalories
                if (kcal <= 0.0) continue

                val origins = bucket.result.dataOrigins.map { mapSourceAppLabel(it.packageName) }.distinct()
                val sourceLabel = if (origins.isEmpty()) "Health Connect" else origins.joinToString(", ")
                val dayKey = bucket.startTime.toLocalDate().toString()
                val startUtc = bucket.startTime.atZone(zone).toInstant().toString()
                val endUtc = bucket.endTime.atZone(zone).toInstant().toString()

                out.add(
                    NormalizedHealthRecordPayload(
                        recordType = FitnessTypeKey.ACTIVE_CALORIES.wireValue,
                        value = (kcal * 10.0).roundToInt() / 10.0,
                        unit = "kcal",
                        startTime = startUtc,
                        endTime = endUtc,
                        sourceApp = sourceLabel,
                        sourceDevice = null,
                        externalRecordId = "hc_active_cal_agg_$dayKey",
                    )
                )
            }
        } catch (_: SecurityException) {
            revokedTypes.add(FitnessTypeKey.ACTIVE_CALORIES.wireValue)
        } catch (ex: Exception) {
            warnings.add("Active calories sync skipped: ${ex.message ?: "unknown error"}")
        }
    }

    private suspend fun readPaginatedWeights(
        client: HealthConnectClient,
        startInstant: Instant,
        endInstant: Instant,
        out: MutableList<NormalizedHealthRecordPayload>,
        warnings: MutableList<String>,
        revokedTypes: MutableList<String>,
    ) {
        try {
            var pageToken: String? = null
            do {
                val response = client.readRecords(
                    ReadRecordsRequest(
                        recordType = WeightRecord::class,
                        timeRangeFilter = TimeRangeFilter.between(startInstant, endInstant),
                        pageSize = PAGE_SIZE,
                        pageToken = pageToken,
                    )
                )

                for (record in response.records) {
                    val kg = record.weight.inKilograms
                    if (!kg.isFinite() || kg <= 0.0) continue

                    val isoTime = record.time.toString()
                    val deviceModel = listOfNotNull(
                        record.metadata.device?.manufacturer,
                        record.metadata.device?.model
                    ).joinToString(" ").ifBlank { null }

                    out.add(
                        NormalizedHealthRecordPayload(
                            recordType = FitnessTypeKey.WEIGHT.wireValue,
                            value = (kg * 1000.0).roundToInt() / 1000.0,
                            unit = "kg",
                            startTime = isoTime,
                            endTime = isoTime,
                            sourceApp = mapSourceAppLabel(record.metadata.dataOrigin.packageName),
                            sourceDevice = deviceModel,
                            externalRecordId = record.metadata.id,
                        )
                    )
                }

                pageToken = response.pageToken
            } while (pageToken != null)
        } catch (_: SecurityException) {
            revokedTypes.add(FitnessTypeKey.WEIGHT.wireValue)
        } catch (ex: Exception) {
            warnings.add("Weight sync skipped: ${ex.message ?: "unknown error"}")
        }
    }

    private suspend fun readPaginatedExercises(
        client: HealthConnectClient,
        startInstant: Instant,
        endInstant: Instant,
        out: MutableList<NormalizedHealthRecordPayload>,
        warnings: MutableList<String>,
        revokedTypes: MutableList<String>,
    ) {
        try {
            var pageToken: String? = null
            do {
                val response = client.readRecords(
                    ReadRecordsRequest(
                        recordType = ExerciseSessionRecord::class,
                        timeRangeFilter = TimeRangeFilter.between(startInstant, endInstant),
                        pageSize = PAGE_SIZE,
                        pageToken = pageToken,
                    )
                )

                for (record in response.records) {
                    val minutes = Duration.between(record.startTime, record.endTime)
                        .toMinutes()
                        .coerceAtLeast(1L)
                    val deviceModel = listOfNotNull(
                        record.metadata.device?.manufacturer,
                        record.metadata.device?.model
                    ).joinToString(" ").ifBlank { null }

                    out.add(
                        NormalizedHealthRecordPayload(
                            recordType = FitnessTypeKey.EXERCISE.wireValue,
                            value = minutes.toDouble(),
                            unit = "minutes",
                            startTime = record.startTime.toString(),
                            endTime = record.endTime.toString(),
                            sourceApp = mapSourceAppLabel(record.metadata.dataOrigin.packageName),
                            sourceDevice = deviceModel,
                            externalRecordId = record.metadata.id,
                            title = record.title,
                        )
                    )
                }

                pageToken = response.pageToken
            } while (pageToken != null)
        } catch (_: SecurityException) {
            revokedTypes.add(FitnessTypeKey.EXERCISE.wireValue)
        } catch (ex: Exception) {
            warnings.add("Exercise sync skipped: ${ex.message ?: "unknown error"}")
        }
    }
}
