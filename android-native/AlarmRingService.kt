package com.reminder.istber

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.os.IBinder
import androidx.core.app.NotificationCompat
import java.io.File

class AlarmRingService : Service() {

    private var player: MediaPlayer? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == "STOP_ALARM") {
            stopAlarmAndSelf()
            return START_NOT_STICKY
        }

        val title = intent?.getStringExtra("title") ?: "REMİNDER"
        val description = intent?.getStringExtra("description") ?: ""
        startForegroundNotification(title, description)
        startAlarmAudio()
        return START_NOT_STICKY
    }

    private fun startForegroundNotification(title: String, description: String) {
        val channelId = "reminder_alarm_channel"
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val ch = NotificationChannel(
                channelId,
                "REMİNDER Alarms",
                NotificationManager.IMPORTANCE_HIGH
            ).apply {
                setBypassDnd(true)
            }
            nm.createNotificationChannel(ch)
        }

        val stopIntent = Intent(this, AlarmRingService::class.java).apply { action = "STOP_ALARM" }
        val stopPending = PendingIntent.getService(
            this,
            99,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val openPending = PendingIntent.getActivity(
            this,
            100,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val notif = NotificationCompat.Builder(this, channelId)
            .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
            .setContentTitle(title)
            .setContentText(description.ifBlank { "Alarm triggered" })
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setFullScreenIntent(openPending, true)
            .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Dismiss", stopPending)
            .setOngoing(true)
            .build()

        startForeground(1001, notif)
    }

    private fun startAlarmAudio() {
        stopPlayer()
        val audioPath = getSharedPreferences("alarm_prefs", Context.MODE_PRIVATE)
            .getString("audio_path", null)
        val audioUri: Uri = if (audioPath != null && File(audioPath).exists()) {
            Uri.fromFile(File(audioPath))
        } else {
            RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM)
        }

        // USAGE_ALARM plays on the Android Alarm stream, bypassing Ringer Silent/Vibrate mode
        val attrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build()

        player = MediaPlayer().apply {
            setAudioAttributes(attrs)
            setDataSource(this@AlarmRingService, audioUri)
            isLooping = true
            prepare()
            start()
        }
    }

    private fun stopPlayer() {
        player?.let {
            if (it.isPlaying) it.stop()
            it.release()
        }
        player = null
    }

    private fun stopAlarmAndSelf() {
        stopPlayer()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    override fun onDestroy() {
        stopPlayer()
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null
}
