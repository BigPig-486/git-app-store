package com.gitappstore.nativeapp.ui.screens

import androidx.compose.foundation.background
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
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.Download
import androidx.compose.material.icons.filled.OpenInBrowser
import androidx.compose.material.icons.filled.Star
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.gitappstore.nativeapp.data.Api
import com.gitappstore.nativeapp.data.AppItem
import com.gitappstore.nativeapp.data.Review
import com.gitappstore.nativeapp.ui.AppIcon
import com.gitappstore.nativeapp.ui.DlState
import com.gitappstore.nativeapp.ui.Downloader
import com.gitappstore.nativeapp.ui.EmptyState
import com.gitappstore.nativeapp.ui.RoundedFull
import com.gitappstore.nativeapp.ui.RoundedL
import com.gitappstore.nativeapp.ui.RoundedXL
import com.gitappstore.nativeapp.ui.SectionHeader
import com.gitappstore.nativeapp.ui.Stars
import com.gitappstore.nativeapp.ui.WavyProgressRing

@Composable
fun DetailScreen(appId: String, onBack: () -> Unit, onOpenSource: (String, String) -> Unit) {
    var app by remember { mutableStateOf<AppItem?>(null) }
    var reviews by remember { mutableStateOf<List<Review>>(emptyList()) }
    var error by remember { mutableStateOf("") }
    var showReview by remember { mutableStateOf(false) }
    var reload by remember { mutableStateOf(0) }

    LaunchedEffect(appId, reload) {
        try {
            app = Api.detail(appId)
            reviews = runCatching { Api.reviews(appId) }.getOrDefault(emptyList())
        } catch (e: Exception) {
            error = e.message ?: "加载失败"
        }
    }

    val a = app
    if (showReview && a != null) {
        ReviewDialog(
            app = a,
            onDismiss = { showReview = false },
            onPosted = { showReview = false; reload++ },
        )
    }

    LazyColumn(Modifier.fillMaxSize()) {
        item {
            Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "返回") }
                Text("应用详情", style = MaterialTheme.typography.titleLarge)
            }
        }
        if (a == null) {
            item { if (error.isNotBlank()) EmptyState(error) else Box(Modifier.fillMaxWidth().height(220.dp), contentAlignment = Alignment.Center) { CircularProgressIndicator() } }
        } else {
            item {
                Column(Modifier.padding(horizontal = 16.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        AppIcon(a, 84)
                        Spacer(Modifier.width(14.dp))
                        Column(Modifier.weight(1f)) {
                            Text(a.name, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
                            Text(a.developer, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            Spacer(Modifier.height(6.dp))
                            Stars(a.rating.avg, a.rating.count)
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        if (a.openSource) BigSeal()
                        Spacer(Modifier.width(8.dp))
                        Text(
                            listOfNotNull(
                                a.version.takeIf { it.isNotBlank() }?.let { "v$it" },
                                a.category.takeIf { it.isNotBlank() },
                                a.license.takeIf { it.isNotBlank() },
                                a.size.takeIf { it > 0 }?.let { fmtSize(it) },
                            ).joinToString(" · "),
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Spacer(Modifier.height(14.dp))
                    DownloadBlock(a)
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        if (a.sourceUrl.isNotBlank()) {
                            OutlinedButton(onClick = { onOpenSource(a.sourceUrl, a.name) }, shape = RoundedCornerShape(50)) {
                                Icon(Icons.Filled.OpenInBrowser, null, modifier = Modifier.size(16.dp))
                                Spacer(Modifier.width(6.dp))
                                Text("查看源码")
                            }
                        }
                    }
                }
            }
            if (a.shots.isNotEmpty()) {
                item { SectionHeader("应用介绍图") }
                item {
                    LazyRow(
                        Modifier.padding(horizontal = 16.dp),
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                    ) {
                        items(a.shots) { s ->
                            Surface(shape = RoundedL, color = MaterialTheme.colorScheme.surfaceContainerHigh) {
                                AsyncImage(
                                    model = s, contentDescription = null, contentScale = ContentScale.Crop,
                                    modifier = Modifier.size(width = 220.dp, height = 132.dp),
                                )
                            }
                        }
                    }
                }
            }
            item {
                Surface(
                    shape = RoundedXL,
                    color = MaterialTheme.colorScheme.surfaceContainerLow,
                    modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 12.dp),
                ) {
                    Column(Modifier.padding(14.dp)) {
                        Text("简介", style = MaterialTheme.typography.titleMedium)
                        Spacer(Modifier.height(6.dp))
                        Text(
                            a.description.ifBlank { "—" } + (if (a.changelog.isNotBlank()) "\n\n更新说明：${a.changelog}" else ""),
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
            }
            if (a.releases.isNotEmpty()) {
                item { SectionHeader("历史版本") }
                items(a.releases) { r ->
                    Surface(
                        shape = RoundedXL,
                        color = MaterialTheme.colorScheme.surfaceContainerLow,
                        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp),
                    ) {
                        Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text(r.name.ifBlank { r.tag }, style = MaterialTheme.typography.titleMedium)
                                Text(
                                    listOf(r.tag, r.publishedAt.take(10), if (r.size > 0) fmtSize(r.size) else "").filter { it.isNotBlank() }.joinToString(" · "),
                                    style = MaterialTheme.typography.labelMedium,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                )
                            }
                            if (r.downloadUrl.isNotBlank()) {
                                Box(Modifier.clickable { Downloader.start(a.id + r.tag, r.downloadUrl, "${a.name}-${r.tag}.apk") }) {
                                    Text("下载", color = MaterialTheme.colorScheme.primary, style = MaterialTheme.typography.labelLarge)
                                }
                            }
                        }
                    }
                }
            }
            item { SectionHeader("评分与评论", action = if (com.gitappstore.nativeapp.data.Store.loggedIn) "写评论" else null) { showReview = true } }
            if (reviews.isEmpty()) item { EmptyState("还没有评论，来说两句") }
            items(reviews) { rv -> ReviewRow(rv) }
            item { Spacer(Modifier.height(30.dp)) }
        }
    }
}

@Composable
private fun DownloadBlock(a: AppItem) {
    val st = Downloader.states[a.id]
    when (st) {
        is DlState.Running -> {
            Row(verticalAlignment = Alignment.CenterVertically) {
                WavyProgressRing(st.progress, size = 74, thickness = 7f)
                Spacer(Modifier.width(12.dp))
                Column {
                    Text("下载中 ${(st.progress * 100).toInt()}%", style = MaterialTheme.typography.titleMedium)
                    Text(
                        if (st.total > 0) "${fmtSize(st.bytes)} / ${fmtSize(st.total)}" else fmtSize(st.bytes),
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }
        is DlState.Done -> {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Button(onClick = { Downloader.install(st.file) }, shape = RoundedCornerShape(50)) { Text("立即安装") }
                OutlinedButton(onClick = { Downloader.start(a.id, a.downloadUrl, a.name + ".apk") }, shape = RoundedCornerShape(50)) { Text("重新下载") }
            }
        }
        is DlState.Failed -> {
            Button(onClick = { Downloader.start(a.id, a.downloadUrl, a.name + ".apk") }, shape = RoundedCornerShape(50)) { Text("重试下载") }
            Spacer(Modifier.height(6.dp))
            Text(st.msg, color = MaterialTheme.colorScheme.error, style = MaterialTheme.typography.labelMedium)
        }
        else -> {
            Button(
                onClick = { Downloader.start(a.id, a.downloadUrl, a.name + ".apk") },
                shape = RoundedCornerShape(50),
                enabled = a.downloadUrl.isNotBlank(),
                colors = ButtonDefaults.buttonColors(containerColor = MaterialTheme.colorScheme.primary),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Icon(Icons.Filled.Download, null, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text(if (a.type == "store") "下载安装包" else if (a.downloadUrl.isBlank()) "暂无可下载文件" else "下载")
            }
        }
    }
}

@Composable
private fun BigSeal() {
    Surface(
        shape = RoundedCornerShape(8.dp),
        color = Color(0xFFB3261E).copy(alpha = 0.08f),
        border = androidx.compose.foundation.BorderStroke(2.dp, Color(0xFFB3261E)),
        modifier = Modifier.rotate(-6f),
    ) {
        Text(
            "开 源", Modifier.padding(horizontal = 10.dp, vertical = 3.dp),
            color = Color(0xFFB3261E), fontWeight = FontWeight.Black, letterSpacing = 2.sp, fontSize = 15.sp,
        )
    }
}

@Composable
private fun ReviewRow(r: Review) {
    Surface(
        shape = RoundedXL,
        color = MaterialTheme.colorScheme.surfaceContainerLow,
        modifier = Modifier.fillMaxWidth().padding(horizontal = 16.dp, vertical = 4.dp),
    ) {
        Column(Modifier.padding(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(r.userName.ifBlank { "匿名用户" }, style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.width(8.dp))
                Stars(r.rating.toFloat(), small = true)
                Spacer(Modifier.weight(1f))
                Text(r.createdAt.take(10), style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
            if (r.content.isNotBlank()) {
                Spacer(Modifier.height(6.dp))
                Text(r.content, style = MaterialTheme.typography.bodyMedium)
            }
            if (r.media.isNotEmpty()) {
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    r.media.take(4).forEach { m ->
                        AsyncImage(
                            model = m, contentDescription = null, contentScale = ContentScale.Crop,
                            modifier = Modifier.size(64.dp).background(MaterialTheme.colorScheme.surfaceContainerHigh, RoundedL),
                        )
                    }
                }
            }
            if (r.status == "pending") {
                Spacer(Modifier.height(6.dp))
                Text("审核中", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
            }
        }
    }
}

fun fmtSize(b: Long): String = when {
    b <= 0 -> ""
    b < 1024 -> "$b B"
    b < 1024 * 1024 -> String.format("%.0f KB", b / 1024f)
    b < 1024L * 1024 * 1024 -> String.format("%.1f MB", b / 1024f / 1024f)
    else -> String.format("%.2f GB", b / 1024f / 1024f / 1024f)
}
