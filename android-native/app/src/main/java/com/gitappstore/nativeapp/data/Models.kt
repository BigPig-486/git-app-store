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
    val shots: List<String> = emptyList(),
    val releases: List<Release> = emptyList(),
    val stars: Int = 0,
    val license: String = "",
    val sourceUrl: String = "",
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
