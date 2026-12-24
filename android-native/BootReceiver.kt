package com.reminder.istber

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != Intent.ACTION_BOOT_COMPLETED) return
        val prefs = context.getSharedPreferences("scheduled_alarms", Context.MODE_PRIVATE)
        val bridge = MainActivity.AlarmBridge(context)
        val now = System.currentTimeMillis()
        for ((id, raw) in prefs.all) {
            val parts = (raw as? String)?.split("|", limit = 4) ?: continue
            val triggerAt = parts.getOrNull(0)?.toLongOrNull() ?: continue
            if (triggerAt > now) {
                bridge.scheduleExactAlarm(
                    id,
                    triggerAt,
                    parts.getOrElse(1) { "REMİNDER" },
                    parts.getOrElse(2) { "" },
                    parts.getOrElse(3) { "" }
                )
            }
        }
    }
}
