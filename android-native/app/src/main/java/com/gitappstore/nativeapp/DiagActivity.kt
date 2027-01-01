package com.gitappstore.nativeapp

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.graphics.Typeface
import android.os.Build
import android.os.Bundle
import android.text.method.ScrollingMovementMethod
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import java.net.HttpURLConnection
import java.net.URL

/**
 * 现场自检页。
 *
 * 用最原始的 View 实现、跑在独立进程 :diag 里，所以主界面（Compose）无论怎么崩，
 * 这个页面都能打开，用来回答三个问题：装的是什么版本、上次崩在哪里、这台机器上的
 * 网络/包管理/Compose 运行库是否正常。
 */
class DiagActivity : Activity() {

    private lateinit var report: TextView

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(0xFFFFFBF5.toInt())
            setPadding(dp(18), dp(28), dp(18), dp(18))
        }

        root.addView(TextView(this).apply {
            text = "Git App-Store 自检"
            textSize = 21f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(0xFF1E1B13.toInt())
        })
        root.addView(TextView(this).apply {
            text = "这个页面和主界面不在同一个进程，主界面闪退也打得开。把下面内容截图或「复制全部」发给我即可。"
            textSize = 12f
            setTextColor(0xFF4E4639.toInt())
            setPadding(0, dp(4), 0, dp(10))
        })

        report = TextView(this).apply {
            textSize = 10.5f
            typeface = Typeface.MONOSPACE
            setTextColor(0xFF1E1B13.toInt())
            setTextIsSelectable(true)
            movementMethod = ScrollingMovementMethod()
            text = "正在检测…"
        }
        val scroll = ScrollView(this).apply {
            addView(report, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
            setBackgroundColor(0xFFFFFFFF.toInt())
            setPadding(dp(12), dp(12), dp(12), dp(12))
        }
        root.addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

        val row1 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER }
        fun button(parent: LinearLayout, label: String, onClick: () -> Unit): Button =
            Button(this).apply {
                text = label
                textSize = 12.5f
                setOnClickListener { onClick() }
                parent.addView(this, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                    setMargins(dp(3), 0, dp(3), 0)
                })
            }
        button(row1, "复制全部") {
            runCatching {
                (getSystemService(CLIPBOARD_SERVICE) as ClipboardManager)
                    .setPrimaryClip(ClipData.newPlainText("Git App-Store 自检", report.text.toString()))
                Toast.makeText(this, "已复制", Toast.LENGTH_SHORT).show()
            }
        }
        button(row1, "分享") {
            runCatching {
                val i = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_TEXT, report.text.toString())
                }
                startActivity(Intent.createChooser(i, "分享自检信息"))
            }
        }
        button(row1, "重新检测") { runChecks() }
        root.addView(row1, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            setMargins(0, dp(10), 0, 0)
        })

        val row2 = LinearLayout(this).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER }
        button(row2, "启动主界面") {
            runCatching { startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
        }
        button(row2, "清空崩溃记录") {
            CrashLog.clear(this)
            Toast.makeText(this, "已清空", Toast.LENGTH_SHORT).show()
            runChecks()
        }
        root.addView(row2, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
            setMargins(0, dp(4), 0, 0)
        })

        setContentView(root)
        runChecks()
    }

    private fun runChecks() {
        report.text = "正在检测…"
        Thread {
            val sb = StringBuilder()
            sb.appendLine("== 应用 ==")
            sb.appendLine("包名：" + packageName)
            sb.appendLine("版本：" + versionName())
            sb.appendLine("进程：" + currentProcessTag())

            sb.appendLine()
            sb.appendLine("== 设备 ==")
            sb.appendLine("厂商/机型：" + Build.MANUFACTURER + " " + Build.MODEL)
            sb.appendLine("系统：Android " + Build.VERSION.RELEASE + " (API " + Build.VERSION.SDK_INT + ") / " + Build.DISPLAY)
            sb.appendLine("ABI：" + Build.SUPPORTED_ABIS.joinToString(", "))
            sb.appendLine()

            sb.appendLine("== 关键组件 ==")
            sb.appendLine("Compose 运行库：" + probe("androidx.compose.runtime.Composer"))
            sb.appendLine("Material3：" + probe("androidx.compose.material3.MaterialThemeKt"))
            sb.appendLine("Coil 图片库：" + probe("coil.compose.AsyncImageKt"))
            sb.appendLine("OkHttp：" + probe("okhttp3.OkHttpClient"))
            sb.appendLine("Shizuku API：" + probe("rikka.shizuku.Shizuku"))
            sb.appendLine()

            sb.appendLine("== 能力 ==")
            sb.appendLine("已安装应用：" + installedCount())
            sb.appendLine("写文件：" + writeProbe())
            sb.appendLine("服务器：" + serverProbe())
            sb.appendLine()

            sb.appendLine("== 上次崩溃 ==")
            val log = CrashLog.read(this)
            if (log.isBlank()) sb.appendLine("没有崩溃记录。")
            else sb.appendLine(log)

            runOnUiThread { report.text = sb.toString() }
        }.start()
    }

    private fun versionName(): String = runCatching {
        packageManager.getPackageInfo(packageName, 0).versionName ?: "?"
    }.getOrDefault("?")

    private fun currentProcessTag(): String = runCatching {
        if (Build.VERSION.SDK_INT < 28) return@runCatching "自检进程 (:diag)"
        val info = android.app.Application.getProcessName()
        if (info == null) "未知" else if (info.endsWith(":diag")) "自检进程 (:diag)，与主界面隔离" else info
    }.getOrDefault("未知")

    private fun probe(className: String): String = runCatching {
        Class.forName(className)
        "可用"
    }.getOrElse { "缺失(" + (it.javaClass.simpleName) + ")" }

    private fun installedCount(): String = runCatching {
        packageManager.getInstalledApplications(0).size.toString() + " 个"
    }.getOrElse { "读取失败(" + it.javaClass.simpleName + ")" }

    private fun writeProbe(): String = runCatching {
        val f = java.io.File(filesDir, "diag-probe.txt")
        f.writeText("ok")
        "正常"
    }.getOrElse { "失败(" + it.javaClass.simpleName + ")" }

    private fun serverProbe(): String = runCatching {
        val conn = URL("https://your-server.example.com/api/health").openConnection() as HttpURLConnection
        conn.connectTimeout = 4000
        conn.readTimeout = 4000
        val code = conn.responseCode
        val body = conn.inputStream.bufferedReader().readText().take(80)
        conn.disconnect()
        "HTTP " + code + " " + body
    }.getOrElse { "连接失败(" + it.javaClass.simpleName + ": " + (it.message ?: "") + ")" }
}
