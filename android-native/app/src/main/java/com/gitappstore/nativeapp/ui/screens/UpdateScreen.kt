package com.gitappstore.nativeapp.ui.screens

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Refresh
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.gitappstore.nativeapp.data.Api
import com.gitappstore.nativeapp.data.AppItem
import com.gitappstore.nativeapp.data.InstalledApp
import com.gitappstore.nativeapp.data.InstalledApps
import com.gitappstore.nativeapp.data.UpdateRow
import com.gitappstore.nativeapp.data.versionNewer
import com.gitappstore.nativeapp.ui.AppIcon
import com.gitappstore.nativeapp.ui.DownloadChip
import com.gitappstore.nativeapp.ui.EmptyState
import com.gitappstore.nativeapp.ui.RoundedXL
import com.gitappstore.nativeapp.ui.WavyLinearProgress
import com.gitappstore.nativeapp.ui.WavyProgressRing

private data class UpdateState(
    val loading: Boolean = true,
    val step: String = "正在读取本机已装应用…",
    val progress: Float = 0f,
    val rows: List<UpdateRow> = emptyList(),
    val installedCount: Int = 0,
    val checkedCount: Int = 0,
    val error: String = "",
)

/**
 * 检查更新（不再是空壳）：
 * 1. PackageManager 读本机全部已装应用（含微信、抖音等，需要 QUERY_ALL_PACKAGES）
 * 2. 所有已装包名分批送服务端「应用宝版本解析」，覆盖面 1000+ 普通应用
 * 3. 商店目录里的应用同时比对 GitHub / 自制应用的 Release 版本
 * 4. 逐条列出「已装 → 最新」，可直接在列表里下载更新
 */
@Composable
fun UpdateScreen(onBack: () -> Unit) {
    var st by remember { mutableStateOf(UpdateState()) }
    var reload by remember { mutableStateOf(0) }
    val ctx = LocalContext.current

    LaunchedEffect(reload) {
        st = UpdateState(loading = true, step = "正在读取本机已装应用…", progress = 0.05f)
        try {
            val installed: List<InstalledApp> = InstalledApps.all()
            st = st.copy(installedCount = installed.size, step = "正在拉取商店目录…", progress = 0.15f)

            val catalog: List<AppItem> = runCatching { Api.list(tab = "all", page = 1, size = 300).items }.getOrDefault(emptyList())
            val byPkg = catalog.filter { it.packageName.isNotBlank() }.groupBy { it.packageName }

            st = st.copy(step = "正在向应用宝查询已装应用的最新版本…", progress = 0.3f)
            val versions = runCatching {
                Api.storeVersions(installed.map { it.packageName to it.label })
            }.getOrDefault(emptyMap())

            val rows = ArrayList<UpdateRow>()
            for (inst in installed) {
                val hit = byPkg[inst.packageName]?.firstOrNull()
                val latestFromStore = versions[inst.packageName] ?: ""
                val latestFromCatalog = hit?.version ?: ""
                val latest = if (latestFromStore.isNotBlank()) latestFromStore else latestFromCatalog
                if (latest.isBlank()) continue
                val newer = versionNewer(latest, inst.version)
                val newerGh = hit != null && hit.type != "store" && hit.version.isNotBlank() && versionNewer(hit.version, inst.version)
                if (!newer && !newerGh) continue
                val app = hit ?: AppItem(
                    id = "store:" + inst.packageName,
                    name = inst.label,
                    developer = "应用商店应用",
                    description = "本机已安装的普通应用，版本来自应用宝。",
                    category = "应用",
                    version = latest,
                    packageName = inst.packageName,
                    type = "store",
                    storeUrl = "https://sj.qq.com/appdetail/" + inst.packageName,
                    downloadUrl = "/api/store/apk?id=store:" + inst.packageName,
                )
                rows.add(
                    UpdateRow(
                        app = app,
                        installedVersion = inst.version,
                        latestVersion = latest,
                        catalogPackage = inst.packageName,
                        kind = if (app.type == "store") "store" else "github",
                        installable = hit != null,
                    )
                )
            }
            st = UpdateState(
                loading = false, step = "完成", progress = 1f,
                rows = rows.sortedBy { it.app.name },
                installedCount = installed.size,
                checkedCount = installed.size,
            )
        } catch (e: Exception) {
            st = st.copy(loading = false, error = e.message ?: "检测失败")
        }
    }

    Column(Modifier.fillMaxSize()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "返回") }
            Text("检查更新", style = MaterialTheme.typography.titleLarge)
            Spacer(Modifier.weight(1f))
            IconButton(onClick = { reload++ }) { Icon(Icons.Filled.Refresh, "重新检测") }
        }

        if (st.loading) {
            Column(Modifier.fillMaxWidth().padding(24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                WavyProgressRing(st.progress, size = 100, thickness = 9f)
                Spacer(Modifier.height(14.dp))
                Text(st.step, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Spacer(Modifier.height(10.dp))
                WavyLinearProgress(st.progress, Modifier.width(216.dp).height(10.dp))
            }
        }

        LazyColumn(Modifier.fillMaxSize().padding(horizontal = 14.dp)) {
            item {
                Surface(shape = RoundedXL, color = MaterialTheme.colorScheme.surfaceContainerLow, modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(14.dp)) {
                        Text(
                            if (st.installedCount > 0) "已检查 ${st.installedCount} 个已装应用" else "正在检查已装应用…",
                            style = MaterialTheme.typography.titleMedium,
                        )
                        Spacer(Modifier.height(4.dp))
                        Text(
                            "普通应用版本来自应用宝数据源（覆盖微信、抖音等 1000+ 应用）；GitHub 与自制应用比对最新 Release。",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                        Spacer(Modifier.height(10.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedButton(onClick = { reload++ }, shape = RoundedCornerShape(50)) { Text("重新检测") }
                            Button(onClick = { reload++ }, shape = RoundedCornerShape(50)) {
                                Text(if (st.rows.isEmpty()) "已是最新" else "全部更新（${st.rows.size}）")
                            }
                        }
                    }
                }
            }
            if (st.error.isNotBlank()) item { EmptyState("检测失败：${st.error}") }
            else if (!st.loading && st.rows.isEmpty()) item { EmptyState("所有应用都是最新版本 🎉") }
            if (st.rows.isNotEmpty()) {
                item { Spacer(Modifier.height(8.dp)); Text("可更新 ${st.rows.size} 个", style = MaterialTheme.typography.titleMedium, modifier = Modifier.padding(4.dp)) }
            }
            items(st.rows) { row -> UpdateRowItem(row) { pkg -> openStorePage(ctx, pkg) } }
            item { Spacer(Modifier.height(26.dp)) }
        }
    }
}

private fun openStorePage(ctx: android.content.Context, pkg: String) {
    runCatching {
        ctx.startActivity(
            Intent(Intent.ACTION_VIEW, Uri.parse("https://sj.qq.com/appdetail/" + pkg))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
    }
}

@Composable
private fun UpdateRowItem(row: UpdateRow, onOpenStore: (String) -> Unit) {
    Surface(
        shape = RoundedXL,
        color = MaterialTheme.colorScheme.surfaceContainerLow,
        modifier = Modifier.fillMaxWidth().padding(vertical = 5.dp),
    ) {
        Row(Modifier.padding(11.dp), verticalAlignment = Alignment.CenterVertically) {
            AppIcon(row.app, 52)
            Spacer(Modifier.width(11.dp))
            Column(Modifier.weight(1f)) {
                Text(row.app.name, style = MaterialTheme.typography.titleMedium, maxLines = 1)
                Text(
                    "已装 v${row.installedVersion.ifBlank { "?" }} → 最新 v${row.latestVersion.ifBlank { "?" }}",
                    style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.primary,
                    maxLines = 1,
                )
                Text(
                    row.catalogPackage,
                    fontSize = 9.5.sp,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                )
            }
            Spacer(Modifier.width(8.dp))
            if (row.installable) {
                DownloadChip(row.app)
            } else {
                Box(Modifier.clickable { onOpenStore(row.catalogPackage) }) {
                    Text("去更新", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
                }
            }
        }
    }
}

/** 供「我的」页直接触发一次检测时复用 */
fun quickUpdateHint(app: AppItem, installed: String): Boolean = versionNewer(app.version, installed)
