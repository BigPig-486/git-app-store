package com.gitappstore.nativeapp.data

import com.gitappstore.nativeapp.App
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.URLEncoder

object Api {
    // 服务端基址（不在界面任何位置展示）
    const val BASE = "https://your-server.example.com"
    private val JSON = "application/json; charset=utf-8".toMediaType()
    private const val UA = "GitAppStore-Android/1.3"

    private fun enc(s: String) = URLEncoder.encode(s, "UTF-8")

    private fun get(path: String): String {
        val req = Request.Builder()
            .url(if (path.startsWith("http")) path else BASE + path)
            .header("User-Agent", UA)
            .apply { Store.token?.let { header("Authorization", "Bearer $it") } }
            .build()
        App.http.newCall(req).execute().use { r ->
            val body = r.body?.string() ?: ""
            if (!r.isSuccessful) throw ApiException(r.code, body.take(200))
            return body
        }
    }

    private fun post(path: String, json: JSONObject): JSONObject = postRaw(path, json.toString())

    private fun postRaw(path: String, body: String): JSONObject {
        val req = Request.Builder()
            .url(BASE + path)
            .header("User-Agent", UA)
            .apply { Store.token?.let { header("Authorization", "Bearer $it") } }
            .post(body.toRequestBody(JSON))
            .build()
        App.http.newCall(req).execute().use { r ->
            val txt = r.body?.string() ?: "{}"
            val obj = runCatching { JSONObject(txt) }.getOrElse { JSONObject() }
            if (!r.isSuccessful) throw ApiException(
                r.code,
                obj.optString("error").ifBlank { obj.optString("message").ifBlank { "请求失败(${r.code})" } }
            )
            return obj
        }
    }

    suspend fun list(tab: String = "featured", q: String = "", category: String = "", page: Int = 1, size: Int = 20): Paged =
        withContext(Dispatchers.IO) {
            var url = "/api/apps?tab=$tab&page=$page&size=$size"
            if (q.isNotBlank()) url += "&q=${enc(q)}"
            if (category.isNotBlank() && category != "全部") url += "&category=${enc(category)}"
            val root = JSONObject(get(url))
            val arr = root.optJSONArray("items") ?: JSONArray()
            Paged(parseApps(arr), root.optInt("total", arr.length()), root.optInt("page", page), root.optInt("size", size))
        }

    suspend fun detail(id: String): AppItem = withContext(Dispatchers.IO) {
        val root = JSONObject(get("/api/apps/${enc(id)}"))
        val o = root.optJSONObject("app") ?: root
        parseApp(o)
    }

    suspend fun reviews(id: String): List<Review> = withContext(Dispatchers.IO) {
        val root = JSONObject(get("/api/apps/${enc(id)}?sub=reviews"))
        val arr = root.optJSONArray("reviews") ?: root.optJSONArray("items") ?: JSONArray()
        (0 until arr.length()).map { parseReview(arr.getJSONObject(it)) }
    }

    suspend fun meta(): Meta = withContext(Dispatchers.IO) {
        val o = JSONObject(get("/api/meta"))
        Meta(o.optInt("users"), o.optInt("reviews"), o.optInt("apps"), o.optString("version"))
    }

    suspend fun me(): JSONObject = withContext(Dispatchers.IO) {
        JSONObject(get("/api/me"))
    }

    suspend fun sendCode(email: String, purpose: String = "register"): String = withContext(Dispatchers.IO) {
        val o = post("/api/auth/send-code", JSONObject().put("email", email).put("purpose", purpose))
        o.optString("devCode")
    }

    suspend fun register(email: String, code: String, password: String): JSONObject = withContext(Dispatchers.IO) {
        post("/api/auth/register", JSONObject().put("email", email).put("code", code).put("password", password))
    }

    suspend fun login(email: String, password: String): JSONObject = withContext(Dispatchers.IO) {
        post("/api/auth/login", JSONObject().put("email", email).put("password", password))
    }

    suspend fun reset(email: String, code: String, password: String): JSONObject = withContext(Dispatchers.IO) {
        post("/api/auth/reset", JSONObject().put("email", email).put("code", code).put("password", password))
    }

    /** 更新个人资料（昵称 / 简介 / 头像地址） */
    suspend fun updateProfile(name: String? = null, bio: String? = null, avatar: String? = null): JSONObject =
        withContext(Dispatchers.IO) {
            val body = JSONObject()
            if (name != null) body.put("name", name)
            if (bio != null) body.put("bio", bio)
            if (avatar != null) body.put("avatar", avatar)
            post("/api/me", body)
        }

    suspend fun postReview(appId: String, rating: Int, content: String, media: List<String>): JSONObject =
        withContext(Dispatchers.IO) {
            post("/api/reviews", JSONObject().put("appId", appId).put("rating", rating).put("content", content).put("media", JSONArray(media)))
        }

    /** 已装应用更新检测：GET /api/updates?items=[...]（gh: / custom: / store: 三种 id） */
    suspend fun checkUpdates(items: JSONArray): JSONArray = withContext(Dispatchers.IO) {
        val o = JSONObject(get("/api/updates?items=${enc(items.toString())}"))
        o.optJSONArray("updates") ?: o.optJSONArray("items") ?: JSONArray()
    }

    /** 商店应用版本批量检测（应用宝数据源），返回 {packageName -> version} */
    suspend fun storeVersions(items: List<Pair<String, String>>): Map<String, String> = withContext(Dispatchers.IO) {
        if (items.isEmpty()) return@withContext emptyMap()
        val arr = JSONArray()
        items.forEach { (pkg, name) -> arr.put(JSONObject().put("packageName", pkg).put("name", name)) }
        val out = mutableMapOf<String, String>()
        var i = 0
        while (i < arr.length()) {
            val chunk = JSONArray()
            var j = i
            while (j < arr.length() && j < i + 20) { chunk.put(arr.get(j)); j++ }
            i = j
            runCatching {
                val o = post("/api/store/versions", JSONObject().put("items", chunk))
                val res = o.optJSONArray("items") ?: JSONArray()
                (0 until res.length()).forEach { k ->
                    val r = res.getJSONObject(k)
                    val pkg = r.optString("packageName")
                    val ver = r.optString("version")
                    if (pkg.isNotBlank() && ver.isNotBlank()) out[pkg] = ver
                }
            }
        }
        out
    }

    /** 商店应用 APK 直链解析结果：url 到 文件名（服务端已按包名挑过，第一条最匹配） */
    suspend fun storeApk(id: String): List<Pair<String, String>> = withContext(Dispatchers.IO) {
        val o = JSONObject(get("/api/store/apk?id=${enc(id)}"))
        val links = o.optJSONArray("links") ?: JSONArray()
        (0 until links.length()).mapNotNull { i ->
            val it = links.optJSONObject(i) ?: return@mapNotNull null
            val url = it.optString("url")
            if (url.isBlank()) null else url to it.optString("name")
        }
    }

    suspend fun uploadMedia(bytes: ByteArray, name: String, mime: String): String = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url(BASE + "/api/media?name=" + enc(name))
            .header("User-Agent", UA)
            .apply { Store.token?.let { header("Authorization", "Bearer $it") } }
            .post(bytes.toRequestBody(mime.toMediaType()))
            .build()
        App.http.newCall(req).execute().use { r ->
            val body = r.body?.string() ?: ""
            if (!r.isSuccessful) throw ApiException(r.code, "上传失败")
            val o = JSONObject(body)
            o.optString("url").ifBlank { o.optString("path") }
        }
    }

    fun abs(url: String): String = when {
        url.isBlank() -> ""
        url.startsWith("http") -> url
        url.startsWith("data:") -> url
        else -> BASE + url
    }

    private fun parseApps(arr: JSONArray): List<AppItem> = (0 until arr.length()).map { parseApp(arr.getJSONObject(it)) }

    private fun parseApp(o: JSONObject): AppItem {
        val shots = o.optJSONArray("shots")?.let { a -> (0 until a.length()).map { abs(a.getString(it)) } } ?: emptyList()
        val releases = o.optJSONArray("releases")?.let { a ->
            (0 until a.length()).map { i ->
                val r = a.getJSONObject(i)
                Release(
                    tag = r.optString("tag"), name = r.optString("name"),
                    publishedAt = r.optString("publishedAt"), assetName = r.optString("assetName"),
                    size = r.optLong("size"), downloadUrl = abs(r.optString("downloadUrl")),
                )
            }
        } ?: emptyList()
        val platform = o.optJSONArray("platform")?.let { a -> (0 until a.length()).map { a.getString(it) } } ?: emptyList()
        val tags = o.optJSONArray("tags")?.let { a -> (0 until a.length()).map { a.getString(it) } } ?: emptyList()
        val ratingObj = o.optJSONObject("rating")
        val license = o.optString("license")
        return AppItem(
            id = o.optString("id"), name = o.optString("name"), developer = o.optString("developer"),
            description = o.optString("description"), category = o.optString("category"),
            version = o.optString("version"), size = o.optLong("size"),
            downloadUrl = abs(o.optString("downloadUrl")), icon = abs(o.optString("icon")),
            color = o.optString("color"), shots = shots, releases = releases, stars = o.optInt("stars"),
            license = license, sourceUrl = o.optString("sourceUrl"), storeUrl = o.optString("storeUrl"),
            packageName = o.optString("packageName"),
            platform = platform, type = o.optString("type"), featured = o.optBoolean("featured"),
            pin = o.optBoolean("pin"), tags = tags, changelog = o.optString("changelog"),
            updatedAt = o.optString("updatedAt"),
            rating = Rating(
                ratingObj?.optDouble("avg", 0.0)?.toFloat() ?: 0f,
                ratingObj?.optInt("count", 0) ?: 0,
            ),
            openSource = license.isNotBlank() || o.optString("sourceUrl").contains("github.com"),
            adult = o.optBoolean("adult"),
        )
    }

    private fun parseReview(o: JSONObject): Review {
        val media = o.optJSONArray("media")?.let { a -> (0 until a.length()).map { abs(a.getString(it)) } } ?: emptyList()
        return Review(
            id = o.optString("id"), appId = o.optString("appId"),
            userName = o.optString("userName").ifBlank { o.optString("user") },
            rating = o.optInt("rating"), content = o.optString("content"),
            status = o.optString("status"), createdAt = o.optString("createdAt"),
            media = media, reply = o.optString("reply"),
        )
    }
}

class ApiException(val code: Int, override val message: String) : Exception(message)
