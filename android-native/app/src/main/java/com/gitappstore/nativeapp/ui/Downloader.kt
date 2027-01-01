package com.gitappstore.nativeapp.ui

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.compose.runtime.mutableStateMapOf
import androidx.core.content.FileProvider
import com.gitappstore.nativeapp.App
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.Request
import java.io.File

sealed interface DlState {
    data object Idle : DlState
    data class Running(val progress: Float, val bytes: Long, val total: Long) : DlState
    data class Done(val file: File) : DlState
    data class Failed(val msg: String) : DlState
}

/** 原生下载器：OkHttp 直连下载 APK 到私有目录，完成后拉起系统安装器（无 WebView 参与）。 */
object Downloader {
    val states = mutableStateMapOf<String, DlState>()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    fun start(appId: String, url: String, fileName: String) {
        if (states[appId] is DlState.Running) return
        states[appId] = DlState.Running(0f, 0L, 0L)
        scope.launch {
            try {
                val dir = File(App.ctx.getExternalFilesDir(null), "apk").apply { mkdirs() }
                val safe = fileName.ifBlank { "app.apk" }.replace(Regex("[^\\w.\\-]"), "_").let {
                    if (it.endsWith(".apk")) it else "$it.apk"
                }
                val out = File(dir, safe)
                if (out.exists()) out.delete()
                val req = Request.Builder().url(url).header("User-Agent", "GitAppStore-Android/1.2").build()
                App.http.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) throw IllegalStateException("HTTP ${resp.code}")
                    val total = resp.body?.contentLength() ?: -1L
                    resp.body?.byteStream()?.use { input ->
                        out.outputStream().use { os ->
                            val buf = ByteArray(64 * 1024)
                            var read: Int
                            var done = 0L
                            var lastEmit = 0L
                            while (input.read(buf).also { read = it } > 0) {
                                os.write(buf, 0, read)
                                done += read
                                val now = System.currentTimeMillis()
                                if (now - lastEmit > 120) {
                                    lastEmit = now
                                    val p = if (total > 0) done.toFloat() / total else 0f
                                    withContext(Dispatchers.Main) {
                                        states[appId] = DlState.Running(p, done, total)
                                    }
                                }
                            }
                        }
                    }
                }
                withContext(Dispatchers.Main) { states[appId] = DlState.Done(out) }
            } catch (e: Exception) {
                withContext(Dispatchers.Main) { states[appId] = DlState.Failed(e.message ?: "下载失败") }
            }
        }
    }

    fun install(file: File) {
        val ctx = App.ctx
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !ctx.packageManager.canRequestPackageInstalls()) {
            val i = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.packageName))
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            ctx.startActivity(i)
            return
        }
        val uri = FileProvider.getUriForFile(ctx, ctx.packageName + ".fileprovider", file)
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        runCatching { ctx.startActivity(intent) }
    }
}
