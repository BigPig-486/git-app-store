package com.gitappstore.nativeapp

import android.app.Application
import android.content.Context
import okhttp3.OkHttpClient
import java.util.concurrent.TimeUnit

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        instance = this
        // 越早安装越好：任何线程/任何时刻的崩溃都会落盘并拉起崩溃页
        runCatching { CrashLog.install(this) }
    }

    companion object {
        lateinit var instance: App
        val http: OkHttpClient by lazy {
            OkHttpClient.Builder()
                .connectTimeout(15, TimeUnit.SECONDS)
                .readTimeout(30, TimeUnit.SECONDS)
                .followRedirects(true)
                .build()
        }
        val ctx: Context get() = instance.applicationContext
    }
}
