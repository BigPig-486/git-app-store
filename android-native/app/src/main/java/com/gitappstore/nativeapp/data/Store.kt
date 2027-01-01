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
    var favorites: Set<String> by mutableStateOf(sp.getStringSet("favs", emptySet()) ?: emptySet())
        private set
    var dark: Boolean by mutableStateOf(sp.getBoolean("dark", false))
        private set

    val loggedIn: Boolean get() = !token.isNullOrBlank()

    fun signIn(tk: String, mail: String, name: String = "") {
        token = tk; email = mail
        if (name.isNotBlank()) nickname = name
        sp.edit().putString("token", tk).putString("email", mail).putString("nickname", nickname).apply()
    }

    fun signOut() {
        token = null; email = null
        sp.edit().remove("token").remove("email").apply()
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
}
