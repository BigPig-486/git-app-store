package com.gitappstore.nativeapp

import android.content.Context
import android.content.Intent
import android.os.Build
import java.io.File
import java.io.PrintWriter
import java.io.StringWriter
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * 崩溃捕获与落盘。
 *
 * 目的：真机上闪退时，用户和开发者都能直接看到完整堆栈，而不是只剩 MIUI 的
 * 「因自身问题闪退」一句话。堆栈会写入应用私有目录，同时拉起一个独立进程的
 * 崩溃详情页（普通 View 实现，不依赖 Compose，避免二次崩溃）。
 */
object CrashLog {
    private const val FILE_NAME = "crash-last.txt"
    @Volatile
    private var installed = false

    fun file(context: Context = App.ctx): File = File(context.filesDir, FILE_NAME)

    fun hasLog(context: Context = App.ctx): Boolean = runCatching { file(context).exists() }.getOrDefault(false)

    fun read(context: Context = App.ctx): String = runCatching {
        val f = file(context)
        if (f.exists()) f.readText() else ""
    }.getOrDefault("")

    fun clear(context: Context = App.ctx) {
        runCatching { file(context).delete() }
    }

    fun write(context: Context, throwable: Throwable?, where: String) {
        runCatching {
            val text = buildString {
                appendLine("时间：" + SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.CHINA).format(Date()))
                appendLine("位置：" + where)
                appendLine("应用：Git App-Store " + versionName(context))
                appendLine("机型：" + Build.MANUFACTURER + " " + Build.MODEL + " · Android " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ")")
                appendLine("线程：" + Thread.currentThread().name)
                appendLine("---------------- 堆栈 ----------------")
                if (throwable == null) {
                    appendLine("（没有异常对象，可能为系统层/native 崩溃）")
                } else {
                    val sw = StringWriter()
                    PrintWriter(sw).use { throwable.printStackTrace(it) }
                    append(sw.toString())
                }
            }
            runCatching { file(context).writeText(text) }
            // 再写一份到外部私有目录，方便用文件管理器或电脑取出来
            runCatching {
                val ext = File(context.getExternalFilesDir(null) ?: context.filesDir, FILE_NAME)
                ext.writeText(text)
            }
        }
    }

    private fun versionName(context: Context): String = runCatching {
        context.packageManager.getPackageInfo(context.packageName, 0).versionName ?: "?"
    }.getOrDefault("?")

    /** 安装全局未捕获异常处理；重复调用安全。 */
    fun install(context: Context) {
        if (installed) return
        installed = true
        val previous = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, error ->
            runCatching { write(context, error, "未捕获异常（" + thread.name + "）") }
            runCatching {
                context.startActivity(
                    Intent(context, CrashReportActivity::class.java).addFlags(
                        Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK
                    )
                )
            }
            // 留一点时间让崩溃页在独立进程里起来
            runCatching { Thread.sleep(450) }
            if (previous != null) {
                previous.uncaughtException(thread, error)
            } else {
                android.os.Process.killProcess(android.os.Process.myPid())
                kotlin.system.exitProcess(10)
            }
        }
    }

    /** 手动记录一次（用于界面里 try/catch 后上报）。 */
    fun report(context: Context, throwable: Throwable, where: String) {
        write(context, throwable, where)
        runCatching {
            context.startActivity(
                Intent(context, CrashReportActivity::class.java)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
            )
        }
    }
}
