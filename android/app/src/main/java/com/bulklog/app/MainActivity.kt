package com.bulklog.app

import android.os.Bundle
import androidx.activity.EdgeToEdge
import com.bulklog.app.healthconnect.HealthConnectPlugin
import com.getcapacitor.BridgeActivity

class MainActivity : BridgeActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(HealthConnectPlugin::class.java)
        super.onCreate(savedInstanceState)
        EdgeToEdge.enable(this)
    }
}
