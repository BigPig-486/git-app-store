package com.gitappstore.nativeapp.data

import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.os.Build
import com.gitappstore.nativeapp.App

/** 读取本机已安装应用（需要 QUERY_ALL_PACKAGES 权限才能看全 1000+ 应用）。 */
object InstalledApps {
    fun all(onlyLauncher: Boolean = true): List<InstalledApp> {
        val pm = App.ctx.packageManager
        val self = App.ctx.packageName
        val list = ArrayList<InstalledApp>()
        val pkgs: List<PackageInfo> = try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.getInstalledPackages(PackageManager.PackageInfoFlags.of(PackageManager.GET_PERMISSIONS.toLong()))
            } else {
                @Suppress("DEPRECATION")
                pm.getInstalledPackages(PackageManager.GET_PERMISSIONS)
            }
        } catch (e: Throwable) {
            emptyList()
        }
        for (p in pkgs) {
            val pkg = p.packageName
            if (pkg == self) continue
            val appInfo = p.applicationInfo ?: continue
            val hasLauncher = pm.getLaunchIntentForPackage(pkg) != null
            if (onlyLauncher && !hasLauncher) continue
            val label = runCatching { pm.getApplicationLabel(appInfo).toString() }.getOrDefault(pkg)
            val ver = when {
                p.versionName != null -> p.versionName
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.P -> p.longVersionCode.toString()
                else -> @Suppress("DEPRECATION") p.versionCode.toString()
            }
            list.add(
                InstalledApp(
                    packageName = pkg,
                    label = label,
                    version = ver ?: "",
                    isSystem = (appInfo.flags and android.content.pm.ApplicationInfo.FLAG_SYSTEM) != 0,
                )
            )
        }
        return list.sortedBy { it.label }
    }

    fun versionOf(pkg: String): String = try {
        val pm = App.ctx.packageManager
        val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.getPackageInfo(pkg, PackageManager.PackageInfoFlags.of(0))
        } else {
            @Suppress("DEPRECATION") pm.getPackageInfo(pkg, 0)
        }
        info.versionName ?: ""
    } catch (e: Throwable) {
        ""
    }

    fun isInstalled(pkg: String): Boolean = versionOf(pkg).isNotBlank()

    fun openInStore(pkg: String) {
        runCatching {
            val i = Intent(Intent.ACTION_VIEW, android.net.Uri.parse("market://details?id=$pkg"))
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            App.ctx.startActivity(i)
        }
    }
}
