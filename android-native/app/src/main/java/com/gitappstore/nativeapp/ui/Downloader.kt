package com.gitappstore.nativeapp.ui

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.widget.Toast
import androidx.compose.runtime.mutableStateMapOf
import androidx.core.content.FileProvider
import com.gitappstore.nativeapp.App
import com.gitappstore.nativeapp.data.Api
import com.gitappstore.nativeapp.data.AppItem
import com.gitappstore.nativeapp.data.Store
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.Request
import java.io.File
import java.io.IOException
import java.net.SocketTimeoutException
import java.net.UnknownHostException
import java.util.concurrent.ConcurrentHashMap

sealed interface DlState {
    data object Idle : DlState
    /** progress < 0 表示服务器没给 Content-Length，进度不确定 */
    data class Running(val progress: Float, val bytes: Long, val total: Long) : DlState
    /** 静默安装中：silent=true 表示走 Shizuku，全程没有系统安装界面 */
    data class Installing(val progress: Float, val silent: Boolean) : DlState
    /** 已装好，可以直接打开 */
    data class Installed(val packageName: String) : DlState
    data class Done(val file: File) : DlState
    data class Failed(val msg: String) : DlState
}

/**
 * 原生下载器：OkHttp 直连下载 APK 到私有目录，完成后走系统安装器或 Shizuku 静默安装。
 *
 * 这里踩过的坑，都做了处理：
 * 1. 下载中途进程被杀 / 网络断开后状态会永远卡在「下载中」，再点下载直接 return —— 现在带心跳，
 *    超过 25 秒没有进度就允许重开，界面上也能点进度环取消。
 * 2. 商店应用的直链可能解析到「应用宝客户端」等无关包 —— 现在按 fsname/包名挑最匹配的那条。
 * 3. getExternalFilesDir 可能返回 null —— 退回内部 filesDir，不再抛 NPE。
 * 4. 服务器不给 Content-Length 时进度环一直 0% 像卡死 —— 改成不确定进度动画。
 */
object Downloader {
    val states = mutableStateMapOf<String, DlState>()
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val jobs = ConcurrentHashMap<String, Job>()
    private val lastTick = ConcurrentHashMap<String, Long>()
    private const val STALE_MS = 25_000L

    /**
     * 下载一律用浏览器 UA。应用宝 CDN 对「App 式 UA」更敏感，带浏览器 UA 至少能少挨一次挑战。
     * 真正的挑战由 ChallengeSolver 用 WebView 跑脚本解决。
     */
    private const val UA = ChallengeSolver.BROWSER_UA

    /** 不是安装包（拿到的是 CDN 的挑战页 / 错误页）：换下一个来源再试，不要当失败弹给用户。 */
    private class NotInstallerException(message: String) : IOException(message)

    /**
     * 开始下载一个商店应用。
     *
     * 关键变化（1.4.1）：
     * 1. 服务端解析出来的候选链接全部留着当备用源，某一条被 CDN 拦截就换下一条，不再死磕第一条。
     * 2. 真正下到的文件必须是 zip/APK（头 4 字节 50 4B 03 04），不是就当被拦，触发 Cookie 重试。
     */
    fun startApp(app: AppItem) {
        if (isBusy(app.id)) return
        launchJob(app.id) {
            val candidates = ArrayList<Pair<String, String>>()
            val needsResolve = app.type == "store" || app.downloadUrl.isBlank() || app.downloadUrl.contains("/api/store/apk")
            if (needsResolve) {
                val links = Api.storeApk(app.id)
                val pkg = app.packageName
                /* 包名对得上的排前面，其余留作兜底 */
                val exact = links.filter { pkg.isNotBlank() && it.second.startsWith(pkg, ignoreCase = true) }
                candidates += exact
                candidates += links.filter { it !in exact }
            } else {
                candidates += app.downloadUrl to app.name
            }
            if (candidates.isEmpty()) throw IllegalStateException("没有解析到官方安装包直链，可点「官网下载」")

            var lastErr: Throwable? = null
            /* 先试最匹配的那条官方直链：直接连 CDN，速度最快 */
            val first = candidates.first()
            if (first.first.isNotBlank()) {
                try {
                    val file = fetch(app.id, first.first, first.second.ifBlank { app.name }, expectApk = true)
                    installNow(app, file)
                    return@launchJob
                } catch (e: NotInstallerException) {
                    lastErr = e
                    setState(app.id, DlState.Running(0f, 0L, 0L))
                }
            }
            /* 直链被 CDN 拦住、或本机 WebView 解不了挑战：让服务端代下（它已经会跑那段挑战脚本），
               虽然要过一遍服务器带宽，但保证能拿到真包而不是一个网页 */
            if (needsResolve) {
                val proxy = Api.BASE + "/api/store/download?id=" + java.net.URLEncoder.encode(app.id, "UTF-8")
                try {
                    val file = fetch(app.id, proxy, app.name + ".apk", expectApk = true)
                    installNow(app, file)
                    return@launchJob
                } catch (e: Throwable) {
                    lastErr = e
                }
            } else {
                /* 非商店应用（GitHub 资产等）：按顺序把剩下的来源试一遍 */
                for (url in candidates.drop(1).take(3).map { it.first }) {
                    if (url.isBlank()) continue
                    try {
                        val file = fetch(app.id, url, app.name, expectApk = true)
                        installNow(app, file)
                        return@launchJob
                    } catch (e: Throwable) {
                        lastErr = e
                    }
                }
            }
            throw lastErr ?: IOException("所有下载来源都没给出安装包，稍后重试或点「官网下载」")
        }
    }

    /** 详情页里 GitHub Release 的某个资产（.apk / .exe / .zip 都有可能）。 */
    fun start(appId: String, url: String, fileName: String) {
        if (isBusy(appId)) return
        launchJob(appId) {
            val isApk = fileName.endsWith(".apk", ignoreCase = true) || url.contains(".apk", ignoreCase = true)
            val file = fetch(appId, url, fileName, expectApk = isApk)
            setState(appId, DlState.Done(file))
        }
    }

    fun cancel(id: String) {
        jobs.remove(id)?.cancel()
        lastTick.remove(id)
        states[id] = DlState.Idle
    }

    private fun isBusy(id: String): Boolean {
        val st = states[id]
        if (st !is DlState.Running) return false
        val active = jobs[id]?.isActive == true
        val fresh = System.currentTimeMillis() - (lastTick[id] ?: 0L) < STALE_MS
        if (active && fresh) return true
        // 卡住的旧状态：清掉重来
        jobs.remove(id)?.cancel()
        lastTick.remove(id)
        states[id] = DlState.Idle
        return false
    }

    private fun launchJob(id: String, block: suspend () -> Unit) {
        states[id] = DlState.Running(0f, 0L, 0L)
        lastTick[id] = System.currentTimeMillis()
        jobs[id] = scope.launch {
            try {
                block()
            } catch (e: CancellationException) {
                setState(id, DlState.Failed("已取消，点「重试」可以重新下载"))
            } catch (e: Throwable) {
                setState(id, DlState.Failed(friendly(e)))
            } finally {
                jobs.remove(id)
                lastTick.remove(id)
            }
        }
    }

    private suspend fun setState(id: String, st: DlState) {
        withContext(Dispatchers.Main) { states[id] = st }
    }

    private fun friendly(e: Throwable): String = when (e) {
        is UnknownHostException -> "网络不通或服务器解析失败，检查手机网络后再试"
        is SocketTimeoutException -> "下载超时，网络太慢或服务器没响应，稍后重试"
        is IOException -> e.message?.takeIf { it.isNotBlank() } ?: "网络中断，稍后重试"
        else -> e.message?.takeIf { it.isNotBlank() } ?: (e.javaClass.simpleName + " 下载失败")
    }

    /**
     * 下载完成后的安装动作。
     * 静默安装开着、且 Shizuku 已就绪 → 直接以 shell 身份装完，全程不弹系统安装界面，
     * 安装进度实时回填到列表与详情页；否则退回系统安装器，让用户点「安装」。
     */
    private suspend fun installNow(app: AppItem, file: File) {
        val silent = Store.shizukuEnabled && ShizukuHelper.ready()
        if (!silent) {
            setState(app.id, DlState.Done(file))
            return
        }
        setState(app.id, DlState.Installing(0f, true))
        val res = withContext(Dispatchers.IO) {
            ShizukuHelper.installStreaming(file) { p ->
                postState(app.id, DlState.Installing(p, true))
            }
        }
        if (res.ok) {
            setState(app.id, DlState.Installed(app.packageName))
        } else {
            setState(app.id, DlState.Failed("静默安装失败：" + res.message))
        }
    }

    /** 静默安装成功后可点「打开」。 */
    fun open(pkg: String): Boolean {
        if (pkg.isBlank()) return false
        return runCatching {
            val it = App.ctx.packageManager.getLaunchIntentForPackage(pkg) ?: return false
            it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            App.ctx.startActivity(it)
            true
        }.getOrDefault(false)
    }

    /** 从后台线程把状态写回主线程（安装进度回调是从 IO 线程来的）。 */
    private fun postState(id: String, st: DlState) {
        runCatching {
            android.os.Handler(android.os.Looper.getMainLooper()).post { states[id] = st }
        }
    }

    /** 发一个下载请求。cookie 非空时带上（CDN 挑战通过后拿到的通行证）。 */
    private fun openApk(url: String, cookie: String? = null): okhttp3.Response {
        val b: Request.Builder = Request.Builder()
            .url(url)
            .header("User-Agent", UA)
            .header("Accept", "*/*")
            .header("Accept-Language", "zh-CN,zh;q=0.9")
        if (!cookie.isNullOrBlank()) b.header("Cookie", cookie)
        return App.dlHttp.newCall(b.build()).execute()
    }

    /**
     * 判断这次响应到底是不是安装包。
     * CDN 挑战页是 text/html + 首字节 `<`，以前就是它被当成 APK 存下来导致「装不上」。
     */
    private fun isInstaller(resp: okhttp3.Response): Boolean {
        if (!resp.isSuccessful) return false
        val ct: String = resp.header("Content-Type").orEmpty()
        if (ct.contains("text/html", true) || ct.contains("application/json", true)) return false
        val magic: ByteArray = runCatching { resp.peekBody(8L).bytes() }.getOrNull() ?: return false
        // APK 就是 zip：头两个字节是 50 4B ('P' 'K')
        if (magic.size < 2) return false
        return magic[0] == 0x50.toByte() && magic[1] == 0x4B.toByte()
    }

    private suspend fun fetch(
        appId: String,
        url: String,
        name: String,
        expectApk: Boolean
    ): File = withContext(Dispatchers.IO) {
        val baseDir = App.ctx.getExternalFilesDir(null) ?: App.ctx.filesDir
        val dir = File(baseDir, "apk").apply { mkdirs() }
        val safe = name.ifBlank { "app.apk" }
            .replace(Regex("[^\\w.\\-\\u4e00-\\u9fa5]"), "_")
            .let { if (it.endsWith(".apk", true) || !expectApk) it else "$it.apk" }
        val out = File(dir, safe)
        if (out.exists()) out.delete()

        var resp: okhttp3.Response = openApk(url)
        if (expectApk && !isInstaller(resp)) {
            /* 只有「返回网页」这一种情况才值得解挑战；服务器报错就直接把错误抛出去 */
            val code = resp.code
            val contentType: String = resp.header("Content-Type").orEmpty()
            resp.close()
            if (!contentType.contains("text/html", true)) {
                throw NotInstallerException("下载源没有给安装包（HTTP $code）")
            }
            /* 被 CDN 挑战：先看有没有解过的 Cookie，没有再让隐藏 WebView 跑一遍挑战脚本 */
            var cookie = ChallengeSolver.cachedCookie(url)
            if (cookie.isNullOrBlank()) {
                setState(appId, DlState.Running(0f, 0L, 0L))
                cookie = ChallengeSolver.solve(url)
            }
            if (cookie.isNullOrBlank()) {
                throw NotInstallerException("下载源返回的是拦截网页而不是安装包")
            }
            resp = openApk(url, cookie)
            if (!isInstaller(resp)) {
                resp.close()
                throw NotInstallerException("带上通行证后下载源仍然只返回了网页")
            }
        }

        resp.use { r ->
            if (!r.isSuccessful) throw IOException("服务器返回 HTTP ${r.code}")
            val total = r.body?.contentLength() ?: -1L
            val body = r.body ?: throw IOException("服务器没有返回内容")
            body.byteStream().use { input ->
                out.outputStream().use { os ->
                    val buf = ByteArray(128 * 1024)
                    var sum = 0L
                    var lastEmit = 0L
                    while (true) {
                        val read = input.read(buf)
                        if (read <= 0) break
                        os.write(buf, 0, read)
                        sum += read
                        val now = System.currentTimeMillis()
                        if (now - lastEmit > 120) {
                            lastEmit = now
                            lastTick[appId] = now
                            val p = if (total > 0) sum.toFloat() / total else -1f
                            setState(appId, DlState.Running(p, sum, total))
                        }
                    }
                }
            }
        }
        if (out.length() <= 0L) throw IOException("下载到的文件是空的，可能是服务器拒绝了请求")
        if (expectApk && !looksLikeApkFile(out)) {
            out.delete()
            throw NotInstallerException("下载下来的不是安装包（可能是 CDN 拦截页）")
        }
        setState(appId, DlState.Running(1f, out.length(), out.length()))
        out
    }

    /** 落盘后再核一次 zip 签名，防止半路被塞了 HTML。 */
    private fun looksLikeApkFile(f: File): Boolean = runCatching {
        f.inputStream().use { ins ->
            val head = ByteArray(4)
            if (ins.read(head) < 4) return@use false
            head[0] == 0x50.toByte() && head[1] == 0x4B.toByte()
        }
    }.getOrDefault(false)

    fun install(file: File) {
        val ctx = App.ctx
        if (!file.exists() || file.length() <= 0) {
            toast("安装包不见了，请重新下载")
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !ctx.packageManager.canRequestPackageInstalls()) {
            toast("请先允许「安装未知应用」，回来后点一次「安装」")
            runCatching {
                ctx.startActivity(
                    Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + ctx.packageName))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                )
            }
            return
        }
        val uri = runCatching { FileProvider.getUriForFile(ctx, ctx.packageName + ".fileprovider", file) }.getOrNull()
        if (uri == null) {
            toast("安装包路径异常，删掉重下即可")
            return
        }
        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        val ok = runCatching { ctx.startActivity(intent) }.isSuccess
        if (!ok) toast("没有找到可用的系统安装器")
    }

    private fun toast(msg: String) {
        runCatching {
            android.os.Handler(android.os.Looper.getMainLooper()).post {
                Toast.makeText(App.ctx, msg, Toast.LENGTH_LONG).show()
            }
        }
    }
}
