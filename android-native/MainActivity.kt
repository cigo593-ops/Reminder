package com.reminder.istber

import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.util.Base64
import android.webkit.JavascriptInterface
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import java.io.File

class MainActivity : ComponentActivity() {

    private lateinit var webView: WebView
    private var filePathCallback: ValueCallback<Array<Uri>>? = null

    private val filePickerLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        filePathCallback?.onReceiveValue(uris)
        filePathCallback = null
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Point this to your published GitHub Pages URL
        val githubPagesUrl = "https://<YOUR-USERNAME>.github.io/<YOUR-REPO>/"

        webView = WebView(this).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.allowFileAccess = true
            webViewClient = WebViewClient()
            webChromeClient = object : WebChromeClient() {
                override fun onShowFileChooser(
                    view: WebView?,
                    callback: ValueCallback<Array<Uri>>?,
                    params: FileChooserParams?
                ): Boolean {
                    filePathCallback?.onReceiveValue(null)
                    filePathCallback = callback
                    val intent = params?.createIntent() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                        type = "audio/*"
                    }
                    filePickerLauncher.launch(intent)
                    return true
                }
            }
            addJavascriptInterface(AlarmBridge(this@MainActivity), "AndroidAlarmBridge")
        }

        setContentView(webView)
        ensureExactAlarmPermission()
        webView.loadUrl(githubPagesUrl)
    }

    private fun ensureExactAlarmPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val am = getSystemService(Context.ALARM_SERVICE) as AlarmManager
            if (!am.canScheduleExactAlarms()) {
                startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM))
            }
        }
    }

    class AlarmBridge(private val context: Context) {

        @JavascriptInterface
        fun saveCustomAudioBase64(fileName: String, base64Data: String) {
            val bytes = Base64.decode(base64Data, Base64.DEFAULT)
            val outFile = File(context.filesDir, "custom_alarm_audio")
            outFile.writeBytes(bytes)
            context.getSharedPreferences("alarm_prefs", Context.MODE_PRIVATE)
                .edit()
                .putString("audio_path", outFile.absolutePath)
                .putString("audio_name", fileName)
                .apply()
        }

        @JavascriptInterface
        fun scheduleExactAlarm(
            id: String,
            triggerAtMillis: Long,
            title: String,
            description: String,
            audioName: String
        ) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(context, AlarmReceiver::class.java).apply {
                putExtra("id", id)
                putExtra("title", title)
                putExtra("description", description)
                putExtra("audioName", audioName)
            }
            val pending = PendingIntent.getBroadcast(
                context,
                id.hashCode(),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )

            // setAlarmClock wakes device from Doze and shows system alarm icon
            val showIntent = PendingIntent.getActivity(
                context,
                0,
                Intent(context, MainActivity::class.java),
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val info = AlarmManager.AlarmClockInfo(triggerAtMillis, showIntent)
            am.setAlarmClock(info, pending)

            context.getSharedPreferences("scheduled_alarms", Context.MODE_PRIVATE)
                .edit()
                .putString(id, "$triggerAtMillis|$title|$description|$audioName")
                .apply()
        }

        @JavascriptInterface
        fun cancelAlarm(id: String) {
            val am = context.getSystemService(Context.ALARM_SERVICE) as AlarmManager
            val intent = Intent(context, AlarmReceiver::class.java)
            val pending = PendingIntent.getBroadcast(
                context,
                id.hashCode(),
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            am.cancel(pending)
            context.getSharedPreferences("scheduled_alarms", Context.MODE_PRIVATE)
                .edit()
                .remove(id)
                .apply()
        }
    }
}
