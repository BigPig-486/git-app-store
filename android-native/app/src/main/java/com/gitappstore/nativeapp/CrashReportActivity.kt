package com.gitappstore.nativeapp

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.graphics.Typeface
import android.os.Bundle
import android.text.method.ScrollingMovementMethod
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast

/**
 * 崩溃详情页：故意用最原始的 View 实现，不碰 Compose / Material3，
 * 保证「主界面因为任何原因崩了」它自己一定能显示出来。
 */
class CrashReportActivity : Activity() {

    private fun dp(v: Int): Int = (v * resources.displayMetrics.density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val log = CrashLog.read(this)

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(0xFFFFFBF5.toInt())
            setPadding(dp(18), dp(28), dp(18), dp(18))
        }

        root.addView(TextView(this).apply {
            text = "上次启动失败"
            textSize = 21f
            typeface = Typeface.DEFAULT_BOLD
            setTextColor(0xFF1E1B13.toInt())
        })

        root.addView(TextView(this).apply {
            text = "把下面这段发给开发者，就能定位问题。也可以点「复制全部」。"
            textSize = 12f
            setTextColor(0xFF4E4639.toInt())
            setPadding(0, dp(4), 0, dp(10))
        })

        val body = TextView(this).apply {
            text = if (log.isBlank()) "没有崩溃记录。" else log
            textSize = 10.5f
            typeface = Typeface.MONOSPACE
            setTextColor(0xFF1E1B13.toInt())
            setTextIsSelectable(true)
            movementMethod = ScrollingMovementMethod()
        }
        val scroll = ScrollView(this).apply {
            addView(body, ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
            setBackgroundColor(0xFFFFFFFF.toInt())
            setPadding(dp(12), dp(12), dp(12), dp(12))
        }
        root.addView(scroll, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f))

        val buttons = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(0, dp(12), 0, 0)
        }

        fun button(label: String, onClick: () -> Unit): Button =
            Button(this).apply {
                text = label
                textSize = 13f
                setOnClickListener { onClick() }
                buttons.addView(this, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f).apply {
                    setMargins(dp(3), 0, dp(3), 0)
                })
            }

        button("复制全部") {
            runCatching {
                val cm = getSystemService(CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("Git App-Store 崩溃日志", log))
                Toast.makeText(this, "已复制，直接粘贴发给我就行", Toast.LENGTH_SHORT).show()
            }
        }
        button("分享") {
            runCatching {
                val i = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_TEXT, log)
                }
                startActivity(Intent.createChooser(i, "分享崩溃日志"))
            }
        }
        button("清除并重开") {
            CrashLog.clear(this)
            runCatching {
                startActivity(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            }
            finish()
        }

        root.addView(buttons)
        setContentView(root)
    }
}
