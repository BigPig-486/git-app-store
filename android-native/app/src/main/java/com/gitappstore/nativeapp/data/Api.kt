package com.gitappstore.nativeapp.data

import com.gitappstore.nativeapp.App
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONArray
import org.json.JSONObject
import org.json.JSONTokener
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.net.URLEncoder

object Api {
    // 服务端基址（不在界面任何位置展示）
    const val BASE = "https://your-server.example.com"
    private val JSON = "application/json; charset=utf-8".toMediaType()

    private fun enc(s: String) = URLEncoder.encode(s, "UTF-8")

    private fun get(path: String): String {
        val req = Request.Builder()
            .url(if (path.startsWith("http")) path else BASE + path)
            .header("User-Agent", "GitAppStore-Android/1.2")
            .apply { Store.token?.let { header("Authorization", "Bearer $it") } }
            .build()
        App.http.newCall(req).execute().use { r ->
            val body = r.body?.string() ?: ""
            if (!r.isSuccessful) throw ApiException(r.code, body.take(200))
            return body
        }
    }

    private fun post(path: String, json: JSONObject): JSONObject {
        val req = Request.Builder()
            .url(BASE + path)
            .header("User-Agent", "GitAppStore-Android/1.2")
            .apply { Store.token?.let { header("Authorization", "Bearer $it") } }
            .post(json.toString().toRequestBody(JSON))
            .build()
        App.http.newCall(req).execute().use { r ->
            val body = r.body?.string() ?: "{}"
            val obj = runCatching { JSONObject(body) }.getOrElse { JSONObject() }
            if (!r.isSuccessful) throw ApiException(r.code, obj.optString("error").ifBlank { obj.optString("message").ifBlank { "请求失败(${r.code})" } })
            return obj
        }
    }

    suspend fun list(tab: String = "featured", q: String = "", category: String = "", page: Int = 1, size: Int = 20): Paged = withContext(Dispatchers.IO) {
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

    suspend fun postReview(appId: String, rating: Int, content: String, media: List<String>): JSONObject = withContext(Dispatchers.IO) {
        post("/api/reviews", JSONObject().put("appId", appId).put("rating", rating).put("content", content).put("media", JSONArray(media)))
    }

    suspend fun checkUpdates(items: JSONArray): JSONArray = withContext(Dispatchers.IO) {
        val o = post("/api/updates", JSONObject().put("items", items))
        o.optJSONArray("items") ?: o.optJSONArray("results") ?: JSONArray()
    }

    suspend fun uploadMedia(bytes: ByteArray, name: String, mime: String): String = withContext(Dispatchers.IO) {
        val req = Request.Builder()
            .url(BASE + "/api/media")
            .header("User-Agent", "GitAppStore-Android/1.2")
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
            shots = shots, releases = releases, stars = o.optInt("stars"),
            license = license, sourceUrl = o.optString("sourceUrl"), packageName = o.optString("packageName"),
            platform = platform, type = o.optString("type"), featured = o.optBoolean("featured"),
            pin = o.optBoolean("pin"), tags = tags, changelog = o.optString("changelog"),
            updatedAt = o.optString("updatedAt"),
            rating = Rating(
                ratingObj?.optDouble("avg", 0.0)?.toFloat() ?: 0f,
                ratingObj?.optInt("count", 0) ?: 0,
            ),
            openSource = license.isNotBlank() || o.optString("sourceUrl").contains("github.com"),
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
