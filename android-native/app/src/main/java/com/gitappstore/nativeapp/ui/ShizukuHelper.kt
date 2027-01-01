package com.gitappstore.nativeapp.ui

import android.app.PendingIntent
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.os.ParcelFileDescriptor
import com.gitappstore.nativeapp.App
import moe.shizuku.server.IShizukuService
import rikka.shizuku.Shizuku
import java.io.File

/**
 * Shizuku 静默安装。
 *
 * 思路照 komi-store 的做法：不用系统安装器界面，而是以 shell 身份把 APK 直接管道喂给
 * `pm install -S <size>`，装完才算结束。因为是我们自己把字节推进去的，
 * 所以安装过程本身也能算出真实进度（已写入 / 总大小）。
 *
 * 关于 binder 接收器：Shizuku 的 binder 只能通过 `rikka.shizuku.ShizukuProvider` 送达，
 * 而它是 ContentProvider，会在 Application 之前初始化，个别 ROM 上初始化失败会「一打开就闪退」。
 * 所以清单里把它静态设为 disabled，只有用户真正要开静默安装时才动态启用，下次启动才加载。
 */
object ShizukuHelper {
    const val REQ_CODE = 4210
    const val ENABLED = true

    private const val PROVIDER_CLASS = "rikka.shizuku.ShizukuProvider"

    data class InstallResult(val ok: Boolean, val message: String = "")

    private fun providerComponent() = ComponentName(App.ctx.packageName, PROVIDER_CLASS)

    /** binder 接收器是否已被启用（启用后需要重启应用才真正加载）。 */
    fun providerEnabled(): Boolean = runCatching {
        App.ctx.packageManager.getComponentEnabledSetting(providerComponent()) ==
            PackageManager.COMPONENT_ENABLED_STATE_ENABLED
    }.getOrDefault(false)

    /** 打开静默安装时调用：启用 binder 接收器，下次启动生效。 */
    fun enableProvider(): Boolean = runCatching {
        App.ctx.packageManager.setComponentEnabledSetting(
            providerComponent(),
            PackageManager.COMPONENT_ENABLED_STATE_ENABLED,
            PackageManager.DONT_KILL_APP,
        )
        true
    }.getOrDefault(false)

    fun disableProvider(): Boolean = runCatching {
        App.ctx.packageManager.setComponentEnabledSetting(
            providerComponent(),
            PackageManager.COMPONENT_ENABLED_STATE_DISABLED,
            PackageManager.DONT_KILL_APP,
        )
        true
    }.getOrDefault(false)

    /** 已启用但还没收到 binder —— 说明需要重启应用。 */
    fun needsRestart(): Boolean = providerEnabled() && !rawBinderAlive()

    private fun rawBinderAlive(): Boolean = try {
        Shizuku.pingBinder()
    } catch (e: Throwable) {
        false
    }

    fun available(): Boolean {
        if (!ENABLED) return false
        if (!providerEnabled()) return false
        return rawBinderAlive()
    }

    fun granted(): Boolean = try {
        if (!available()) false
        else Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED
    } catch (e: Throwable) {
        false
    }

    fun ready(): Boolean = available() && granted()

    fun requestPermission() {
        try {
            if (available() && !granted()) Shizuku.requestPermission(REQ_CODE)
        } catch (e: Throwable) {
        }
    }

    private fun service(): IShizukuService? = try {
        val binder = Shizuku.getBinder()
        if (binder == null || !binder.pingBinder()) null else IShizukuService.Stub.asInterface(binder)
    } catch (e: Throwable) {
        null
    }

    private fun userId(): String = (android.os.Process.myUid() / 100000).toString()

    /**
     * 静默安装：把 apk 流式写入 `pm install` 的 stdin，边写边回报进度。
     * 必须在后台线程调用（会阻塞到安装结束）。
     */
    fun installStreaming(file: File, onProgress: (Float) -> Unit): InstallResult {
        if (!ENABLED) return InstallResult(false, "静默安装已关闭")
        if (!ready()) return InstallResult(false, "Shizuku 未就绪或未授权")
        val svc = service() ?: return InstallResult(false, "拿不到 Shizuku 服务")
        val size = file.length()
        if (size <= 0L) return InstallResult(false, "安装包为空，请重新下载")

        return try {
            val proc = svc.newProcess(
                arrayOf("pm", "install", "--user", userId(), "-r", "-d", "-S", size.toString()),
                null,
                null,
            )
            var writeError: Throwable? = null
            val stdout = StringBuilder()
            val stderr = StringBuilder()

            val writer = Thread {
                try {
                    ParcelFileDescriptor.AutoCloseOutputStream(proc.outputStream).use { out ->
                        file.inputStream().use { input ->
                            val buf = ByteArray(64 * 1024)
                            var sum = 0L
                            while (true) {
                                val len = input.read(buf)
                                if (len <= 0) break
                                out.write(buf, 0, len)
                                sum += len
                                onProgress((sum.toFloat() / size).coerceIn(0f, 1f))
                            }
                            out.flush()
                        }
                    }
                } catch (t: Throwable) {
                    writeError = t
                }
            }

            val reader = Thread {
                runCatching {
                    ParcelFileDescriptor.AutoCloseInputStream(proc.inputStream).bufferedReader()
                        .forEachLine { stdout.append(it).append('\n') }
                }
                runCatching {
                    ParcelFileDescriptor.AutoCloseInputStream(proc.errorStream).bufferedReader()
                        .forEachLine { stderr.append(it).append('\n') }
                }
            }

            writer.start()
            reader.start()

            val finished = runCatching { proc.waitForTimeout(180_000L, "静默安装超时") }.getOrDefault(false)
            runCatching { writer.join(3000) }
            runCatching { reader.join(3000) }
            val code = runCatching { proc.exitValue() }.getOrDefault(-1)
            val text = (stdout.toString() + "\n" + stderr.toString()).trim()
            runCatching { proc.destroy() }

            if (!finished) {
                return InstallResult(false, "安装超时（pm 没响应）")
            }
            if (text.contains("Success", ignoreCase = true) || (code == 0 && writeError == null && text.isBlank())) {
                onProgress(1f)
                InstallResult(true)
            } else {
                val err = writeError?.message ?: text
                InstallResult(false, friendly(err))
            }
        } catch (t: Throwable) {
            InstallResult(false, t.message ?: "静默安装失败")
        }
    }

    /** 兼容旧调用：不带进度的静默安装。 */
    fun install(apkPath: String): Boolean = installStreaming(File(apkPath)) {}.ok

    fun uninstall(pkg: String): Boolean {
        if (!ready()) return false
        return try {
            val svc = service() ?: return false
            val proc = svc.newProcess(arrayOf("pm", "uninstall", "--user", userId(), pkg), null, null)
            val code = proc.waitFor()
            runCatching { proc.destroy() }
            code == 0
        } catch (e: Throwable) {
            false
        }
    }

    private fun friendly(raw: String): String {
        val text = raw.trim().ifBlank { "未知错误" }
        return when {
            text.contains("VERSION_DOWNGRADE", true) -> "设备上已装更高版本，先卸载再装"
            text.contains("UPDATE_INCOMPATIBLE", true) || text.contains("signatures do not match", true) ->
                "签名与已装版本不一致，先卸载旧版本"
            text.contains("INSUFFICIENT_STORAGE", true) -> "存储空间不足"
            text.contains("USER_RESTRICTED", true) -> "系统限制了安装（小米需关掉「MIUI 优化」或允许未知来源）"
            text.contains("ALREADY_EXISTS", true) -> "系统里已有同名包，先卸载"
            text.contains("INSTALL_FAILED", true) -> text.substringAfter("INSTALL_FAILED").trim().ifBlank { text }
            else -> text
        }
    }

    fun versionName(): String = try {
        App.ctx.packageManager.getPackageInfo("moe.shizuku.privileged.api", 0).versionName ?: ""
    } catch (e: Throwable) {
        ""
    }

    fun shizukuInstalled(): Boolean = try {
        App.ctx.packageManager.getPackageInfo("moe.shizuku.privileged.api", 0) != null
    } catch (e: Throwable) {
        false
    }

    /** 设置页一句话状态。 */
    fun statusText(): String = when {
        !ENABLED -> "静默安装已关闭"
        shizukuInstalled().not() -> "未安装 Shizuku：装上后才能静默安装"
        !providerEnabled() -> "未开启：打开开关后重启应用生效"
        needsRestart() -> "已开启，重启应用后生效"
        !available() -> "Shizuku 服务未运行，请先启动 Shizuku"
        !granted() -> "Shizuku 已就绪，点「授权」允许本应用"
        else -> "已授权 · Shizuku v${versionName().ifBlank { "?" }}"
    }

    /** 重启自己：静默安装的 binder 接收器要等下次进程启动才加载。 */
    fun restartApp() {
        runCatching {
            val ctx = App.ctx
            val intent = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: return
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            val pi = PendingIntent.getActivity(
                ctx, 4211, intent,
                PendingIntent.FLAG_CANCEL_CURRENT or PendingIntent.FLAG_IMMUTABLE,
            )
            val am = ctx.getSystemService(android.app.AlarmManager::class.java)
            am.set(android.app.AlarmManager.RTC, System.currentTimeMillis() + 500, pi)
            android.os.Process.killProcess(android.os.Process.myPid())
        }
    }
}
