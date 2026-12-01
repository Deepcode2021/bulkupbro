package com.bulklog.app.healthconnect

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord

enum class FitnessTypeKey(val wireValue: String) {
    STEPS("steps"),
    ACTIVE_CALORIES("active_calories"),
    WEIGHT("weight"),
    EXERCISE("exercise");

    companion object {
        fun fromWire(value: String): FitnessTypeKey? =
            entries.firstOrNull { it.wireValue == value }
    }
}

object HealthConnectPermissions {
    private val permissionMap: Map<FitnessTypeKey, String> = mapOf(
        FitnessTypeKey.STEPS to HealthPermission.getReadPermission(StepsRecord::class),
        FitnessTypeKey.ACTIVE_CALORIES to HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class),
        FitnessTypeKey.WEIGHT to HealthPermission.getReadPermission(WeightRecord::class),
        FitnessTypeKey.EXERCISE to HealthPermission.getReadPermission(ExerciseSessionRecord::class),
    )

    fun permissionFor(type: FitnessTypeKey): String =
        permissionMap.getValue(type)

    fun permissionsFor(types: Collection<FitnessTypeKey>): Set<String> =
        types.mapTo(linkedSetOf()) { permissionFor(it) }

    fun allSupportedPermissions(): Set<String> =
        permissionMap.values.toSet()

    suspend fun getGrantedStatusByType(
        client: HealthConnectClient,
        types: Collection<FitnessTypeKey> = FitnessTypeKey.entries,
    ): Pair<Set<String>, Map<FitnessTypeKey, Boolean>> {
        val granted = client.permissionController.getGrantedPermissions()
        val statusMap = linkedMapOf<FitnessTypeKey, Boolean>()
        for (type in types) {
            statusMap[type] = granted.contains(permissionFor(type))
        }
        return granted to statusMap
    }
}
