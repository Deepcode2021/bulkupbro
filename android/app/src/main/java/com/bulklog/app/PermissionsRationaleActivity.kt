package com.bulklog.app

import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity

/**
 * Displays BulkLog's Health Connect privacy rationale when invoked from
 * Android Health Connect settings or the permission dialog info link.
 */
class PermissionsRationaleActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = ScrollView(this).apply {
            setBackgroundColor(Color.parseColor("#101110"))
            setPadding(48, 72, 48, 72)
        }

        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.START
        }

        val title = TextView(this).apply {
            text = "BulkLog Health Connect Privacy"
            textSize = 22f
            setTextColor(Color.parseColor("#F5F5F0"))
            setPadding(0, 0, 0, 24)
        }

        val body = TextView(this).apply {
            text = buildString {
                appendLine("BulkLog reads only the fitness data types you explicitly enable:")
                appendLine()
                appendLine("• Steps: Displayed in your daily activity summary and progress charts.")
                appendLine("• Active Calories Burned: Shown separately from food intake to give activity context without reducing your bulking meal targets.")
                appendLine("• Body Weight: Imported alongside your manual weigh-ins without ever overwriting manual entries automatically.")
                appendLine("• Exercise Sessions: Logged as activity context alongside your training check-ins.")
                appendLine()
                appendLine("BulkLog does not request background health reads initially and never sells or shares your health data. You can disconnect or delete imported fitness data anytime from Profile → Fitness Connections.")
            }
            textSize = 15f
            setLineSpacing(6f, 1.15f)
            setTextColor(Color.parseColor("#969B94"))
            setPadding(0, 0, 0, 36)
        }

        val closeButton = Button(this).apply {
            text = "Close"
            setBackgroundColor(Color.parseColor("#B7F36B"))
            setTextColor(Color.parseColor("#101110"))
            setOnClickListener { finish() }
        }

        container.addView(title)
        container.addView(body)
        container.addView(closeButton)
        root.addView(container)
        setContentView(root)
    }
}
