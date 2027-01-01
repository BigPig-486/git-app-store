package com.gitappstore.nativeapp.data

data class Rating(val avg: Float = 0f, val count: Int = 0)

data class Release(
    val tag: String = "",
    val name: String = "",
    val publishedAt: String = "",
    val assetName: String = "",
    val size: Long = 0,
    val downloadUrl: String = "",
)

data class AppItem(
    val id: String = "",
    val name: String = "",
    val developer: String = "",
    val description: String = "",
    val category: String = "",
    val version: String = "",
    val size: Long = 0,
    val downloadUrl: String = "",
    val icon: String = "",
    val color: String = "",
    val shots: List<String> = emptyList(),
    val releases: List<Release> = emptyList(),
    val stars: Int = 0,
    val license: String = "",
    val sourceUrl: String = "",
    val storeUrl: String = "",
    val packageName: String = "",
    val platform: List<String> = emptyList(),
    val type: String = "",
    val featured: Boolean = false,
    val pin: Boolean = false,
    val tags: List<String> = emptyList(),
    val changelog: String = "",
    val updatedAt: String = "",
    val rating: Rating = Rating(),
    val openSource: Boolean = false,
    val adult: Boolean = false,
)

data class Review(
    val id: String = "",
    val appId: String = "",
    val userName: String = "",
    val rating: Int = 0,
    val content: String = "",
    val status: String = "",
    val createdAt: String = "",
    val media: List<String> = emptyList(),
    val reply: String = "",
)

data class Meta(val users: Int = 0, val reviews: Int = 0, val apps: Int = 0, val version: String = "")

data class Paged(val items: List<AppItem>, val total: Int, val page: Int, val size: Int)

/** 已安装应用（系统 PackageManager 读出） */
data class InstalledApp(
    val packageName: String = "",
    val label: String = "",
    val version: String = "",
    val isSystem: Boolean = false,
)

/** 一次“检测更新”的结果行 */
data class UpdateRow(
    val app: AppItem,
    val installedVersion: String = "",
    val latestVersion: String = "",
    val catalogPackage: String = "",
    val kind: String = "store",     // store / github / custom
    val note: String = "",
    val installable: Boolean = true,
) {
    val hasUpdate: Boolean get() = latestVersion.isNotBlank() && installedVersion.isNotBlank() && versionNewer(latestVersion, installedVersion)
}

/** 版本比较：按数字段比较，取前 4 段，非数字段忽略 */
fun versionNewer(latest: String, installed: String): Boolean {
    fun norm(s: String): List<Int> = s.split('.', '-', '_', ' ')
        .mapNotNull { seg -> Regex("^\\d+").find(seg)?.value?.toIntOrNull() }
        .take(4)
    val a = norm(latest)
    val b = norm(installed)
    if (a.isEmpty() || b.isEmpty()) return latest.trim() != installed.trim() && latest.isNotBlank()
    for (i in 0 until maxOf(a.size, b.size)) {
        val x = a.getOrElse(i) { 0 }
        val y = b.getOrElse(i) { 0 }
        if (x > y) return true
        if (x < y) return false
    }
    return false
}
