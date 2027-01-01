package com.gitappstore.nativeapp

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.spring
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.StarOutline
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Scaffold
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.gitappstore.nativeapp.data.AppItem
import com.gitappstore.nativeapp.data.Store
import com.gitappstore.nativeapp.ui.GitTheme
import com.gitappstore.nativeapp.ui.LoadingIndicator
import com.gitappstore.nativeapp.ui.RoundedXL
import com.gitappstore.nativeapp.ui.WavyLinearProgress
import com.gitappstore.nativeapp.ui.screens.BrowserScreen
import com.gitappstore.nativeapp.ui.screens.DetailScreen
import com.gitappstore.nativeapp.ui.screens.HomeScreen
import com.gitappstore.nativeapp.ui.screens.MineScreen
import com.gitappstore.nativeapp.ui.screens.SearchScreen
import com.gitappstore.nativeapp.ui.screens.SettingsScreen
import kotlinx.coroutines.delay

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        runCatching { CrashLog.install(this) }
        try {
            setContent {
                GitTheme { AppRoot() }
            }
        } catch (t: Throwable) {
            // 首帧组合就炸：不吞异常，落到崩溃页，用户能看到真实原因
            CrashLog.report(this, t, "MainActivity.setContent")
        }
    }
}

sealed interface Route {
    data object Root : Route
    data class Detail(val id: String) : Route
    data class Browser(val url: String, val title: String) : Route
    data object Settings : Route
    data object Updates : Route
}

// 页面层级：数字越大越深，用来判断这次是「进入」还是「返回」，动画方向才不会反
private fun Route.depth(): Int = when (this) {
    is Route.Root -> 0
    is Route.Detail -> 1
    is Route.Settings -> 1
    is Route.Updates -> 1
    is Route.Browser -> 2
}

// Material 3 Expressive 的空间弹簧：会略微过冲，不做匀速
private val spatialSpring = spring<IntOffset>(dampingRatio = 0.8f, stiffness = 380f)

@Composable
fun AppRoot() {
    var booted by remember { mutableStateOf(false) }
    var progress by remember { mutableStateOf(0f) }
    var route by remember { mutableStateOf<Route>(Route.Root) }
    var tab by remember { mutableStateOf(0) }

    LaunchedEffect(Unit) {
        var p = 0f
        while (p < 100f) { delay(38); p += (3.5f + (0..30).random() / 10f); if (p > 100f) p = 100f; progress = p }
        delay(180)
        booted = true
    }

    Box(Modifier.fillMaxSize().background(MaterialTheme.colorScheme.background)) {
        if (!booted) {
            SplashScreen(progress)
        } else {
            AnimatedContent(
                targetState = route,
                transitionSpec = {
                    val forward = targetState.depth() >= initialState.depth() || initialState is Route.Root
                    if (forward) {
                        (slideInHorizontally(spatialSpring) { it / 6 } + fadeIn(tween(220))) togetherWith
                            (slideOutHorizontally(spatialSpring) { -it / 12 } + fadeOut(tween(160)))
                    } else {
                        (slideInHorizontally(tween(260, easing = FastOutSlowInEasing)) { -it / 16 } + fadeIn(tween(200))) togetherWith
                            (slideOutHorizontally(spatialSpring) { it / 6 } + fadeOut(tween(180)))
                    }
                },
                label = "route",
            ) { r ->
                when (r) {
                    is Route.Root -> Scaffold(
                        containerColor = MaterialTheme.colorScheme.background,
                        bottomBar = {
                            NavigationBar(containerColor = MaterialTheme.colorScheme.surfaceContainer, tonalElevation = 0.dp) {
                                val items = listOf(
                                    Triple("首页", Icons.Filled.Home, Icons.Outlined.Home),
                                    Triple("搜索", Icons.Filled.Search, Icons.Outlined.Search),
                                    Triple("收藏", Icons.Filled.Star, Icons.Outlined.StarOutline),
                                    Triple("我的", Icons.Filled.Person, Icons.Outlined.Person),
                                )
                                items.forEachIndexed { i, it ->
                                    NavigationBarItem(
                                        selected = tab == i,
                                        onClick = { tab = i },
                                        icon = { Icon(if (tab == i) it.second else it.third, contentDescription = it.first) },
                                        label = { Text(it.first, fontSize = 11.sp) },
                                        colors = NavigationBarItemDefaults.colors(
                                            selectedIconColor = MaterialTheme.colorScheme.onPrimaryContainer,
                                            selectedTextColor = MaterialTheme.colorScheme.primary,
                                            indicatorColor = MaterialTheme.colorScheme.primaryContainer,
                                        ),
                                    )
                                }
                            }
                        },
                    ) { pad ->
                        Box(Modifier.padding(pad)) {
                            AnimatedContent(
                                targetState = tab,
                                transitionSpec = {
                                    val dir = if (targetState > initialState) 1 else -1
                                    (slideInHorizontally(spatialSpring) { it * dir } + fadeIn(tween(200))) togetherWith
                                        (slideOutHorizontally(spatialSpring) { -it * dir } + fadeOut(tween(160)))
                                },
                                label = "tab",
                            ) { t ->
                                when (t) {
                                    0 -> HomeScreen(
                                        onOpen = { app -> route = Route.Detail(app.id) },
                                        onSearch = { tab = 1 },
                                    )
                                    1 -> SearchScreen(onOpen = { app -> route = Route.Detail(app.id) })
                                    2 -> com.gitappstore.nativeapp.ui.screens.FavoritesScreen(onOpen = { app -> route = Route.Detail(app.id) })
                                    else -> MineScreen(
                                        onOpen = { app -> route = Route.Detail(app.id) },
                                        onSettings = { route = Route.Settings },
                                        onOpenUpdates = { route = Route.Updates },
                                    )
                                }
                            }
                        }
                    }
                    is Route.Detail -> DetailScreen(
                        appId = r.id,
                        onBack = { route = Route.Root },
                        onOpenSource = { url, title -> route = Route.Browser(url, title) },
                    )
                    is Route.Browser -> BrowserScreen(url = r.url, title = r.title, onBack = { route = Route.Root })
                    is Route.Settings -> SettingsScreen(onBack = { route = Route.Root })
                    is Route.Updates -> com.gitappstore.nativeapp.ui.screens.UpdateScreen(onBack = { route = Route.Root })
                }
            }
        }
    }
}

@Composable
private fun SplashScreen(progress: Float) {
    Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally) {
            Box(
                Modifier.size(96.dp).clip(RoundedXL)
                    .background(Brush.linearGradient(listOf(Color(0xFFFFD98E), Color(0xFFF2B950)))),
                contentAlignment = Alignment.Center,
            ) {
                Text("G", fontSize = 52.sp, fontWeight = FontWeight.Black, color = Color(0xFF5A3F00))
            }
            Spacer(Modifier.height(18.dp))
            Text("Git App-Store", style = MaterialTheme.typography.displaySmall, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(6.dp))
            Text(
                "GitHub 开源应用 · 手机商店 · 自制应用",
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
            Spacer(Modifier.height(36.dp))
            WavyLinearProgress(progress / 100f, Modifier.width(232.dp).height(12.dp))
            Spacer(Modifier.height(14.dp))
            Text("${progress.toInt()}%", style = MaterialTheme.typography.labelLarge, color = MaterialTheme.colorScheme.primary)
        }
    }
}
