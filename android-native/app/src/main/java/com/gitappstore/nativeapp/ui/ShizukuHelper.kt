package com.gitappstore.nativeapp.ui

import android.content.pm.PackageManager
import com.gitappstore.nativeapp.App
import moe.shizuku.server.IShizukuService
import rikka.shizuku.Shizuku

/**
 * Shizuku 静默安装：
 * 用户需要先安装 Shizuku 并在 Shizuku 里手动勾选本应用授权，
 * 然后在「设置 → Shizuku 静默安装」里打开开关、勾选允许静默安装的应用。
 * 安装动作通过 Shizuku 服务以 shell 身份执行 `pm install`，全程走系统安装器以外的方式。
 */
object ShizukuHelper {
    const val REQ_CODE = 4210

    /**
     * 启动稳定性排查期间关闭。
     * Shizuku 依赖一个会先于 Application 初始化的 ContentProvider，
     * 在部分 ROM 上初始化失败会直接闪退且抓不到堆栈，所以先摘掉，改用系统安装器。
     */
    const val ENABLED = false

    fun available(): Boolean {
        if (!ENABLED) return false
        return try {
            Shizuku.pingBinder()
        } catch (e: Throwable) {
            false
        }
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

    /** 以 shell 身份执行 pm install，成功返回 true。 */
    fun install(apkPath: String): Boolean {
        if (!ready()) return false
        return try {
            val svc = service() ?: return false
            val process = svc.newProcess(arrayOf("sh", "-c", "pm install -r -d " + quote(apkPath)), null, null)
            val code = process.waitFor()
            runCatching { process.destroy() }
            code == 0
        } catch (e: Throwable) {
            false
        }
    }

    fun uninstall(pkg: String): Boolean {
        if (!ready()) return false
        return try {
            val svc = service() ?: return false
            val process = svc.newProcess(arrayOf("sh", "-c", "pm uninstall " + quote(pkg)), null, null)
            val code = process.waitFor()
            runCatching { process.destroy() }
            code == 0
        } catch (e: Throwable) {
            false
        }
    }

    private fun quote(s: String) = "'" + s.replace("'", "'\\''") + "'"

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
}
