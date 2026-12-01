package com.bulklog.app.healthconnect

import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.time.Instant
import java.time.temporal.ChronoUnit

@CapacitorPlugin(name = "HealthConnect")
class HealthConnectPlugin : Plugin() {
    private val pluginScope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private var permissionLauncher: ActivityResultLauncher<Set<String>>? = null
    private var pendingPermissionCall: PluginCall? = null
    private var pendingRequestedTypes: List<FitnessTypeKey> = FitnessTypeKey.entries

    override fun load() {
        super.load()
        permissionLauncher = activity.registerForActivityResult(
            PermissionController.createRequestPermissionResultContract()
        ) { grantedPermissions ->
            val call = pendingPermissionCall ?: return@registerForActivityResult
            pendingPermissionCall = null
            val requestedTypes = pendingRequestedTypes
            val payload = buildPermissionPayload(grantedPermissions, requestedTypes)
            call.resolve(payload)
        }
    }

    override fun handleOnDestroy() {
        pluginScope.cancel()
        super.handleOnDestroy()
    }

    @PluginMethod
    fun checkAvailability(call: PluginCall) {
        val result = HealthConnectAvailability.check(context)
        val ret = JSObject().apply {
            put("status", result.status.wireValue)
            put("sdkStatusCode", result.sdkStatusCode)
            put("providerPackageName", result.providerPackageName)
            put("androidSdkInt", result.androidSdkInt)
        }
        call.resolve(ret)
    }

    @PluginMethod
    fun openHealthConnectSettings(call: PluginCall) {
        try {
            val intent = HealthConnectAvailability.buildSettingsOrInstallIntent(context)
            context.startActivity(intent)
            call.resolve(JSObject().apply { put("opened", true) })
        } catch (ex: Exception) {
            call.reject("Unable to open Health Connect settings: ${ex.message}")
        }
    }

    @PluginMethod
    fun getPermissionStatus(call: PluginCall) {
        val availability = HealthConnectAvailability.check(context)
        if (availability.status != AvailabilityState.AVAILABLE) {
            call.resolve(
                buildUnavailablePermissionPayload(
                    availability.status.wireValue,
                    parseRequestedTypes(call)
                )
            )
            return
        }

        val requestedTypes = parseRequestedTypes(call)
        pluginScope.launch(Dispatchers.IO) {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val (granted, _) = HealthConnectPermissions.getGrantedStatusByType(client, requestedTypes)
                call.resolve(buildPermissionPayload(granted, requestedTypes))
            } catch (ex: Exception) {
                call.reject("Failed to check Health Connect permissions: ${ex.message}")
            }
        }
    }

    @PluginMethod
    fun requestPermissions(call: PluginCall) {
        val availability = HealthConnectAvailability.check(context)
        if (availability.status != AvailabilityState.AVAILABLE) {
            call.reject("Health Connect is not available (${availability.status.wireValue}).")
            return
        }

        val launcher = permissionLauncher
        if (launcher == null) {
            call.reject("Health Connect permission launcher is not initialized.")
            return
        }

        if (pendingPermissionCall != null) {
            call.reject("A permission request is already in progress.")
            return
        }

        val requestedTypes = parseRequestedTypes(call)
        val permissions = HealthConnectPermissions.permissionsFor(requestedTypes)
        if (permissions.isEmpty()) {
            call.resolve(buildPermissionPayload(emptySet(), requestedTypes))
            return
        }

        pendingRequestedTypes = requestedTypes
        pendingPermissionCall = call
        launcher.launch(permissions)
    }

    @PluginMethod
    fun readFitnessData(call: PluginCall) {
        val availability = HealthConnectAvailability.check(context)
        if (availability.status != AvailabilityState.AVAILABLE) {
            call.reject("Health Connect is not available (${availability.status.wireValue}).")
            return
        }

        val requestedTypes = parseRequestedTypes(call).toSet()
        val now = Instant.now()
        val startIso = call.getString("startTimeIso")
        val endIso = call.getString("endTimeIso")

        val startInstant = try {
            if (!startIso.isNullOrBlank()) Instant.parse(startIso) else now.minus(14, ChronoUnit.DAYS)
        } catch (_: Exception) {
            now.minus(14, ChronoUnit.DAYS)
        }

        val endInstant = try {
            if (!endIso.isNullOrBlank()) Instant.parse(endIso) else now
        } catch (_: Exception) {
            now
        }

        pluginScope.launch(Dispatchers.IO) {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val response = HealthConnectReader.readEnabledRecords(
                    client = client,
                    enabledTypes = requestedTypes,
                    requestedStart = startInstant,
                    requestedEnd = endInstant,
                )

                val recordsArray = JSArray()
                for (item in response.records) {
                    val obj = JSObject().apply {
                        put("record_type", item.recordType)
                        put("value", item.value)
                        put("unit", item.unit)
                        put("start_time", item.startTime)
                        put("end_time", item.endTime)
                        put("source_app", item.sourceApp)
                        put("source_device", item.sourceDevice)
                        put("external_record_id", item.externalRecordId)
                        if (item.title != null) {
                            put("title", item.title)
                        }
                    }
                    recordsArray.put(obj)
                }

                val warningsArray = JSArray().apply {
                    response.warnings.forEach { put(it) }
                }
                val revokedArray = JSArray().apply {
                    response.revokedTypes.forEach { put(it) }
                }

                call.resolve(
                    JSObject().apply {
                        put("records", recordsArray)
                        put("warnings", warningsArray)
                        put("revokedTypes", revokedArray)
                        put("syncedAt", Instant.now().toString())
                    }
                )
            } catch (ex: Exception) {
                call.reject("Failed to read Health Connect data: ${ex.message}")
            }
        }
    }

    private fun parseRequestedTypes(call: PluginCall): List<FitnessTypeKey> {
        val rawArray = call.getArray("types") ?: return FitnessTypeKey.entries
        val parsed = mutableListOf<FitnessTypeKey>()
        for (i in 0 until rawArray.length()) {
            val item = rawArray.optString(i)
            FitnessTypeKey.fromWire(item)?.let { parsed.add(it) }
        }
        return if (parsed.isEmpty()) FitnessTypeKey.entries else parsed.distinct()
    }

    private fun buildPermissionPayload(
        grantedPermissions: Set<String>,
        requestedTypes: List<FitnessTypeKey>,
    ): JSObject {
        val statusByType = JSObject()
        for (type in FitnessTypeKey.entries) {
            val isGranted = grantedPermissions.contains(HealthConnectPermissions.permissionFor(type))
            statusByType.put(type.wireValue, if (isGranted) "GRANTED" else "DENIED")
        }

        val grantedList = JSArray().apply {
            grantedPermissions.forEach { put(it) }
        }

        val allRequestedGranted = requestedTypes.all {
            grantedPermissions.contains(HealthConnectPermissions.permissionFor(it))
        }

        return JSObject().apply {
            put("availability", AvailabilityState.AVAILABLE.wireValue)
            put("grantedPermissions", grantedList)
            put("statusByType", statusByType)
            put("allRequestedGranted", allRequestedGranted)
        }
    }

    private fun buildUnavailablePermissionPayload(
        availability: String,
        requestedTypes: List<FitnessTypeKey>,
    ): JSObject {
        val statusByType = JSObject()
        for (type in requestedTypes) {
            statusByType.put(type.wireValue, "UNAVAILABLE")
        }
        return JSObject().apply {
            put("availability", availability)
            put("grantedPermissions", JSArray())
            put("statusByType", statusByType)
            put("allRequestedGranted", false)
        }
    }
}
