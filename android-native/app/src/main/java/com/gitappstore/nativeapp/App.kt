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

        /** 下载专用：安装包动辄几百 MB，读超时给足，否则网络抖一下就断在半路。 */
        val dlHttp: OkHttpClient by lazy {
            http.newBuilder()
                .connectTimeout(20, TimeUnit.SECONDS)
                .readTimeout(90, TimeUnit.SECONDS)
                .followRedirects(true)
                .followSslRedirects(true)
                .retryOnConnectionFailure(true)
                .build()
        }
        val ctx: Context get() = instance.applicationContext
    }
}
