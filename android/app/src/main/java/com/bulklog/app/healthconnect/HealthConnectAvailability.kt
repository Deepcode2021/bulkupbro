package com.bulklog.app.healthconnect

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import androidx.health.connect.client.HealthConnectClient

enum class AvailabilityState(val wireValue: String) {
    AVAILABLE("AVAILABLE"),
    NOT_INSTALLED("NOT_INSTALLED"),
    NOT_SUPPORTED("NOT_SUPPORTED"),
}

data class AvailabilityResult(
    val status: AvailabilityState,
    val sdkStatusCode: Int,
    val providerPackageName: String,
    val androidSdkInt: Int,
)

object HealthConnectAvailability {
    const val PROVIDER_PACKAGE_NAME = "com.google.android.apps.healthdata"

    fun check(context: Context): AvailabilityResult {
        val sdkStatus = HealthConnectClient.getSdkStatus(context, PROVIDER_PACKAGE_NAME)
        val status = when (sdkStatus) {
            HealthConnectClient.SDK_AVAILABLE -> AvailabilityState.AVAILABLE
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> AvailabilityState.NOT_INSTALLED
            else -> AvailabilityState.NOT_SUPPORTED
        }

        return AvailabilityResult(
            status = status,
            sdkStatusCode = sdkStatus,
            providerPackageName = PROVIDER_PACKAGE_NAME,
            androidSdkInt = Build.VERSION.SDK_INT,
        )
    }

    fun buildSettingsOrInstallIntent(context: Context): Intent {
        val availability = check(context)
        if (availability.status == AvailabilityState.AVAILABLE) {
            val settingsIntent = Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            if (settingsIntent.resolveActivity(context.packageManager) != null) {
                return settingsIntent
            }
        }

        val playStoreUri = Uri.parse("market://details?id=$PROVIDER_PACKAGE_NAME&url=healthconnect%3A%2F%2Fonboarding")
        val playIntent = Intent(Intent.ACTION_VIEW, playStoreUri).apply {
            setPackage("com.android.vending")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        if (playIntent.resolveActivity(context.packageManager) != null) {
            return playIntent
        }

        return Intent(
            Intent.ACTION_VIEW,
            Uri.parse("https://play.google.com/store/apps/details?id=$PROVIDER_PACKAGE_NAME")
        ).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
    }
}
