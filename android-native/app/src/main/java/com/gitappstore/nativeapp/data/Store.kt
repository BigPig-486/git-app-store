package com.gitappstore.nativeapp.data

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import com.gitappstore.nativeapp.App

object Store {
    private val sp: android.content.SharedPreferences by lazy {
        App.ctx.getSharedPreferences("git_app_store", Context.MODE_PRIVATE)
    }

    var token: String? by mutableStateOf(sp.getString("token", null))
        private set
    var email: String? by mutableStateOf(sp.getString("email", null))
        private set
    var nickname: String by mutableStateOf(sp.getString("nickname", "") ?: "")
        private set
    var bio: String by mutableStateOf(sp.getString("bio", "") ?: "")
        private set
    var avatar: String by mutableStateOf(sp.getString("avatar", "") ?: "")
        private set
    var favorites: Set<String> by mutableStateOf(sp.getStringSet("favs", emptySet()) ?: emptySet())
        private set
    var dark: Boolean by mutableStateOf(sp.getBoolean("dark", false))
        private set

    /** 字号缩放：0.9 小 / 1.0 标准 / 1.12 大 / 1.25 特大 */
    var fontScale: Float by mutableStateOf(sp.getFloat("fontScale", 1f))
        private set

    /** 年龄验证通过（成人内容），本机记忆 */
    var ageVerified: Boolean by mutableStateOf(sp.getBoolean("ageVerified", false))
        private set

    /** Shizuku 静默安装开关 + 用户手动勾选允许静默安装的包名 */
    var shizukuEnabled: Boolean by mutableStateOf(sp.getBoolean("shizukuEnabled", false))
        private set
    var shizukuAllowed: Set<String> by mutableStateOf(sp.getStringSet("shizukuAllowed", emptySet()) ?: emptySet())
        private set

    val loggedIn: Boolean get() = !token.isNullOrBlank()
    val displayName: String get() = nickname.ifBlank { email?.substringBefore('@') ?: "用户" }

    fun signIn(tk: String, mail: String, name: String = "", bioIn: String = "", avatarIn: String = "") {
        token = tk; email = mail
        if (name.isNotBlank()) nickname = name
        if (bioIn.isNotBlank()) bio = bioIn
        if (avatarIn.isNotBlank()) avatar = avatarIn
        sp.edit().putString("token", tk).putString("email", mail)
            .putString("nickname", nickname).putString("bio", bio).putString("avatar", avatar).apply()
    }

    fun signOut() {
        token = null; email = null; nickname = ""; bio = ""; avatar = ""
        sp.edit().remove("token").remove("email").remove("nickname").remove("bio").remove("avatar").apply()
    }

    fun setProfile(name: String, bioIn: String, avatarIn: String) {
        if (name.isNotBlank()) nickname = name
        bio = bioIn
        avatar = avatarIn
        sp.edit().putString("nickname", nickname).putString("bio", bio).putString("avatar", avatar).apply()
    }

    fun applyAvatar(url: String) {
        avatar = url
        sp.edit().putString("avatar", url).apply()
    }

    fun toggleFav(id: String) {
        val next = favorites.toMutableSet()
        if (!next.add(id)) next.remove(id)
        favorites = next
        sp.edit().putStringSet("favs", next).apply()
    }

    fun isFav(id: String) = favorites.contains(id)

    fun applyDark(v: Boolean) {
        dark = v
        sp.edit().putBoolean("dark", v).apply()
    }

    fun applyFontScale(v: Float) {
        fontScale = v
        sp.edit().putFloat("fontScale", v).apply()
    }

    fun markAgeVerified() {
        ageVerified = true
        sp.edit().putBoolean("ageVerified", true).apply()
    }

    fun applyShizuku(on: Boolean) {
        shizukuEnabled = on
        sp.edit().putBoolean("shizukuEnabled", on).apply()
    }

    fun allowShizuku(pkg: String, allow: Boolean) {
        val next = shizukuAllowed.toMutableSet()
        if (allow) next.add(pkg) else next.remove(pkg)
        shizukuAllowed = next
        sp.edit().putStringSet("shizukuAllowed", next).apply()
    }

    fun isShizukuAllowed(pkg: String) = shizukuAllowed.contains(pkg)
}
