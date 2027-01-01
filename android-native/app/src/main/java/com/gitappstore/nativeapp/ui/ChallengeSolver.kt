package com.gitappstore.nativeapp.ui

import android.annotation.SuppressLint
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import com.gitappstore.nativeapp.App
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.withContext

/**
 * 应用宝的下载 CDN（腾讯 EdgeOne）现在对「不是浏览器」的请求一律返回一段 988 字节的 JS 挑战页：
 * 页面上没有任何安装包，只有一段混淆脚本，跑完才会得到 __tst_status / EO_Bot_Ssid 两个 Cookie，
 * 带 Cookie 重放请求才 302 到真正的 .apk。
 *
 * 直接用 OkHttp / HttpURLConnection 永远只能拿到这段 HTML —— 以前就是这么把 988 字节的网页
 * 当安装包存下来的，装的时候必然报「解析包失败」，用户看到的现象就是「下载不了」。
 *
 * 这里的解法：用一个不上屏、不可见的 WebView 把那段脚本当作浏览器跑一遍（它本来就是给浏览器执行的），
 * 脚本执行后 Cookie 会写进系统的 CookieManager，取出来交给下载器带 Cookie 重下即可。
 * 成功率取决于 CDN 脚本结构，所以结果做了 20 分钟缓存，失败就退回提示而不是死循环。
 */
object ChallengeSolver {
    const val BROWSER_UA =
        "Mozilla/5.0 (Linux; Android 13; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) " +
            "Chrome/126.0.0.0 Mobile Safari/537.36"

    private const val WAIT_MS = 9_000L
    private const val COOKIE_TTL_MS = 20 * 60_000L

    private val cookieCache = HashMap<String, Pair<String, Long>>()

    private fun hostOf(url: String): String? = runCatching {
        java.net.URI(url).host?.lowercase()
    }.getOrNull()

    /** 之前解过同一台 CDN 就拿缓存，省掉一次 WebView 启动。 */
    fun cachedCookie(url: String): String? {
        val host = hostOf(url) ?: return null
        val hit = cookieCache[host] ?: return null
        if (System.currentTimeMillis() - hit.second > COOKIE_TTL_MS) {
            cookieCache.remove(host)
            return null
        }
        return hit.first
    }

    /** 跑一遍挑战脚本，返回形如 "__tst_status=...; EO_Bot_Ssid=..." 的 Cookie 串；失败返回 null。 */
    suspend fun solve(url: String): String? = withContext(Dispatchers.Main) {
        val manager = CookieManager.getInstance()
        manager.setAcceptCookie(true)
        var view: WebView? = null
        try {
            view = buildWebView()
            view.loadUrl(url)
            val deadline = System.currentTimeMillis() + WAIT_MS
            while (System.currentTimeMillis() < deadline) {
                val cookie = runCatching { manager.getCookie(url) }.getOrNull().orEmpty()
                if (cookie.contains("EO_Bot_Ssid") || cookie.contains("__tst_status")) {
                    val host = hostOf(url)
                    if (host != null && cookie.isNotBlank()) {
                        cookieCache[host] = cookie to System.currentTimeMillis()
                    }
                    return@withContext cookie.ifBlank { null }
                }
                delay(200)
            }
            null
        } catch (e: Throwable) {
            null
        } finally {
            runCatching {
                view?.stopLoading()
                view?.settings?.javaScriptEnabled = false
                view?.destroy()
            }
            runCatching { manager.flush() }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun buildWebView(): WebView {
        val w = WebView(App.ctx)
        w.settings.javaScriptEnabled = true
        w.settings.domStorageEnabled = true
        w.settings.userAgentString = BROWSER_UA
        // 挑战页只有脚本，不加载图片/不用能省就省
        w.settings.loadsImagesAutomatically = false
        w.settings.blockNetworkImage = true
        w.settings.setSupportMultipleWindows(false)
        w.isVerticalScrollBarEnabled = false
        w.isHorizontalScrollBarEnabled = false
        // 不上屏：宽高给 0，且不 attach 到任何窗口
        w.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest): Boolean = false
        }
        runCatching { CookieManager.getInstance().setAcceptThirdPartyCookies(w, true) }
        return w
    }
}
