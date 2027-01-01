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
import androidx.compose.material.icons.filled.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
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
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.gitappstore.nativeapp.data.Api
import com.gitappstore.nativeapp.data.AppItem
import com.gitappstore.nativeapp.data.Meta
import com.gitappstore.nativeapp.ui.AppRow
import com.gitappstore.nativeapp.ui.ChipRow
import com.gitappstore.nativeapp.ui.Dim
import com.gitappstore.nativeapp.ui.EmptyState
import com.gitappstore.nativeapp.ui.FeatureCard
import com.gitappstore.nativeapp.ui.RoundedFull
import com.gitappstore.nativeapp.ui.SectionHeader
import com.gitappstore.nativeapp.ui.pressable

private data class HomeData(
    val loading: Boolean = true,
    val featured: List<AppItem> = emptyList(),
    val list: List<AppItem> = emptyList(),
    val meta: Meta = Meta(),
    val error: String = "",
    val total: Int = 0,
)

@Composable
fun HomeScreen(onOpen: (AppItem) -> Unit, onSearch: () -> Unit) {
    var tab by remember { mutableStateOf("featured") }
    var category by remember { mutableStateOf("全部") }
    var data by remember { mutableStateOf(HomeData()) }

    LaunchedEffect(tab, category) {
        data = data.copy(loading = true, error = "")
        try {
            val featured = Api.list(tab = "featured", size = 12)
            val main = Api.list(tab = tab, category = category, size = 30)
            val meta = runCatching { Api.meta() }.getOrDefault(data.meta)
            data = HomeData(false, featured.items, main.items, meta, "", main.total)
        } catch (e: Exception) {
            data = data.copy(loading = false, error = e.message ?: "加载失败")
        }
    }

    LazyColumn(Modifier.fillMaxSize().padding(horizontal = 14.dp)) {
        item {
            Spacer(Modifier.height(10.dp))
            Box(
                Modifier.fillMaxWidth().clip(RoundedFull)
                    .background(
                        Brush.linearGradient(
                            listOf(
                                MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.85f),
                                MaterialTheme.colorScheme.surfaceContainerLow,
                            )
                        )
                    ).padding(18.dp),
            ) {
                Column {
                    Text("发现好用又开源的 App", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
                    Spacer(Modifier.height(6.dp))
                    Text(
                        "GitHub 开源应用、手机商店应用、自制应用，一个商店全都有。",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                    Spacer(Modifier.height(13.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        StatCol(homeTotal(data).takeIf { it > 0 }?.toString() ?: "—", "在架应用")
                        if (data.meta.users > 0) { Spacer(Modifier.width(22.dp)); StatCol(data.meta.users.toString(), "注册用户") }
                        if (data.meta.reviews > 0) { Spacer(Modifier.width(22.dp)); StatCol(data.meta.reviews.toString(), "评分评论") }
                    }
                    Spacer(Modifier.height(15.dp))
                    Surface(shape = RoundedCornerShape(50), color = MaterialTheme.colorScheme.surfaceContainerHigh) {
                        Row(
                            Modifier.pressable { onSearch() }.padding(horizontal = 16.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(Icons.Filled.Search, null, modifier = Modifier.size(17.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                            Spacer(Modifier.width(7.dp))
                            Text("搜索应用、开发者、包名…", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }
            }
        }

        item {
            Row(Modifier.fillMaxWidth().padding(top = 13.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf(
                    "featured" to "推荐", "popular" to "热门", "new" to "最新",
                    "store" to "商店", "custom" to "自制", "updated" to "更新",
                ).forEach { (key, label) ->
                    val on = tab == key
                    Surface(
                        shape = RoundedCornerShape(50),
                        color = if (on) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceContainer,
                        modifier = Modifier.pressable { tab = key },
                    ) {
                        Text(
                            label, Modifier.padding(horizontal = 12.dp, vertical = 7.dp),
                            style = MaterialTheme.typography.labelMedium,
                            color = if (on) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 1,
                        )
                    }
                }
            }
        }

        if (data.loading) {
            items(6) { Dim(height = 96) }
        } else if (data.error.isNotBlank()) {
            item { EmptyState("加载失败：${data.error}") }
        } else {
            if (tab == "featured" && data.featured.isNotEmpty()) {
                item { SectionHeader("精选推荐") }
                item {
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        items(data.featured) { app -> FeatureCard(app, onClick = { onOpen(app) }) }
                    }
                    Spacer(Modifier.height(6.dp))
                }
            }
            item {
                ChipRow(
                    listOf("全部", "社交", "影音", "购物", "工具", "办公", "生活", "出行", "阅读", "社区", "资讯", "健康"),
                    category,
                ) { category = it }
            }
            if (data.list.isEmpty()) item { EmptyState("暂无应用") }
            items(data.list) { app -> AppRow(app) { onOpen(app) } }
        }
        item { Spacer(Modifier.height(24.dp)) }
    }
}

@Composable
private fun StatCol(value: String, label: String) {
    Column {
        Text(value, style = MaterialTheme.typography.headlineSmall, fontWeight = FontWeight.Bold)
        Text(label, fontSize = 10.5.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** 在架应用数：优先用服务端 /api/meta 的 apps，旧服务端没这个字段时用列表 total 兜底。 */
private fun homeTotal(data: HomeData): Int {
    if (data.meta.apps > 0) return data.meta.apps
    if (data.total > 0) return data.total
    return data.list.size
}
