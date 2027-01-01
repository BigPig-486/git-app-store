package com.gitappstore.nativeapp.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.BugReport
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.Edit
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material.icons.filled.TextFields
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.gitappstore.nativeapp.CrashLog
import com.gitappstore.nativeapp.data.Api
import com.gitappstore.nativeapp.data.AppItem
import com.gitappstore.nativeapp.data.InstalledApp
import com.gitappstore.nativeapp.data.InstalledApps
import com.gitappstore.nativeapp.data.Store
import com.gitappstore.nativeapp.ui.AppRow
import com.gitappstore.nativeapp.ui.Dim
import com.gitappstore.nativeapp.ui.EmptyState
import com.gitappstore.nativeapp.ui.RoundedFull
import com.gitappstore.nativeapp.ui.RoundedXL
import com.gitappstore.nativeapp.ui.SectionHeader
import com.gitappstore.nativeapp.ui.ShizukuHelper
import com.gitappstore.nativeapp.ui.pressable
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

@Composable
fun SearchScreen(onOpen: (AppItem) -> Unit) {
    var q by remember { mutableStateOf("") }
    var list by remember { mutableStateOf<List<AppItem>>(emptyList()) }
    var loading by remember { mutableStateOf(false) }
    var searched by remember { mutableStateOf(false) }

    LaunchedEffect(q) {
        if (q.isBlank()) { list = emptyList(); searched = false; return@LaunchedEffect }
        delay(320)
        loading = true
        list = runCatching { Api.list(tab = "popular", q = q, size = 30).items }.getOrDefault(emptyList())
        loading = false
        searched = true
    }

    Column(Modifier.fillMaxSize().padding(horizontal = 14.dp)) {
        Spacer(Modifier.height(12.dp))
        OutlinedTextField(
            value = q, onValueChange = { q = it },
            placeholder = { Text("搜索应用、开发者、包名…") },
            leadingIcon = { Icon(Icons.Filled.Search, null) },
            shape = RoundedCornerShape(50),
            singleLine = true,
            modifier = Modifier.fillMaxWidth(),
        )
        Spacer(Modifier.height(10.dp))
        LazyColumn {
            if (loading) items(4) { Dim(height = 96) }
            else if (searched && list.isEmpty()) item { EmptyState("没有找到相关应用") }
            else if (!searched) item { EmptyState("输入关键词开始搜索") }
            items(list) { app -> AppRow(app) { onOpen(app) } }
        }
    }
}

@Composable
fun FavoritesScreen(onOpen: (AppItem) -> Unit) {
    var items by remember { mutableStateOf<List<AppItem>>(emptyList()) }
    val favs = Store.favorites
    LaunchedEffect(favs) {
        items = favs.mapNotNull { id -> runCatching { Api.detail(id) }.getOrNull() }
    }
    LazyColumn(Modifier.fillMaxSize().padding(horizontal = 14.dp)) {
        item { Spacer(Modifier.height(12.dp)); SectionHeader("我的收藏") }
        if (items.isEmpty()) item { EmptyState("还没有收藏，去详情页点收藏") }
        items(items) { app -> AppRow(app) { onOpen(app) } }
    }
}

@Composable
fun MineScreen(
    onOpen: (AppItem) -> Unit,
    onSettings: () -> Unit,
    onOpenUpdates: () -> Unit,
) {
    var showAuth by remember { mutableStateOf(false) }
    var showEdit by remember { mutableStateOf(false) }
    val scope = rememberCoroutineScope()
    var msg by remember { mutableStateOf("") }

    // 登录后同步服务端资料（昵称 / 简介 / 头像）
    LaunchedEffect(Store.token) {
        if (Store.loggedIn) {
            runCatching { Api.me() }.onSuccess { o ->
                val u = o.optJSONObject("user") ?: o
                Store.setProfile(u.optString("name"), u.optString("bio"), Api.abs(u.optString("avatar")))
            }
        }
    }

    if (showAuth) AuthDialog(onDismiss = { showAuth = false })
    if (showEdit) EditProfileDialog(onDismiss = { showEdit = false }, onSaved = { msg = "资料已更新" })

    Column(Modifier.fillMaxSize().padding(horizontal = 14.dp)) {
        Spacer(Modifier.height(14.dp))
        Surface(shape = RoundedFull, color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.5f), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(18.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    AvatarCircle(size = 62)
                    Spacer(Modifier.width(14.dp))
                    Column(Modifier.weight(1f)) {
                        Text(
                            if (Store.loggedIn) Store.displayName else "未登录",
                            style = MaterialTheme.typography.titleLarge, maxLines = 1, overflow = TextOverflow.Ellipsis,
                        )
                        Text(
                            Store.bio.ifBlank {
                                if (Store.loggedIn) (Store.email ?: "") else "登录后可评分评论、同步收藏与头像"
                            },
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                            maxLines = 2, overflow = TextOverflow.Ellipsis,
                        )
                    }
                    if (!Store.loggedIn) {
                        Button(onClick = { showAuth = true }, shape = RoundedCornerShape(50)) { Text("登录") }
                    } else {
                        IconButton(onClick = { showEdit = true }) { Icon(Icons.Filled.Edit, "编辑资料") }
                    }
                }
                if (Store.loggedIn) {
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(18.dp)) {
                        MiniStat(Store.favorites.size.toString(), "收藏")
                        MiniStat("—", "评论")
                        MiniStat(if (Store.shizukuEnabled) "开" else "关", "静默安装")
                    }
                    Spacer(Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { showEdit = true }, shape = RoundedCornerShape(50)) { Text("编辑资料") }
                        OutlinedButton(
                            onClick = {
                                scope.launch {
                                    runCatching {
                                        Api.updateProfile(avatar = "")
                                        Store.applyAvatar("")
                                    }
                                }
                            },
                            shape = RoundedCornerShape(50),
                        ) { Text("清除头像") }
                        IconButton(onClick = { Store.signOut() }) { Icon(Icons.Filled.Logout, "退出") }
                    }
                }
            }
        }
        if (msg.isNotBlank()) {
            Spacer(Modifier.height(8.dp))
            Text(msg, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
        }
        Spacer(Modifier.height(12.dp))
        Surface(shape = RoundedXL, color = MaterialTheme.colorScheme.surfaceContainerLow, modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(6.dp)) {
                MineRow("检查应用更新", "比对已装应用（含微信、抖音）与最新版本", Icons.Filled.SystemUpdate) { onOpenUpdates() }
                HorizontalDivider(Modifier.padding(horizontal = 12.dp), color = MaterialTheme.colorScheme.outlineVariant.copy(alpha = 0.5f))
                MineRow("设置", "主题、字号、Shizuku 静默安装与关于", Icons.Filled.Settings) { onSettings() }
            }
        }
        Spacer(Modifier.height(14.dp))
        Surface(shape = RoundedXL, color = MaterialTheme.colorScheme.surfaceContainerLow, modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(14.dp)) {
                Text("我的评论", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(4.dp))
                Text(
                    "已登录后发表的评论会显示在这里，可在应用详情页查看审核状态。",
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }
        Spacer(Modifier.height(18.dp))
        Text("Git App-Store · 原生安卓版 1.3.0", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun MiniStat(value: String, label: String) {
    Column {
        Text(value, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
        Text(label, fontSize = 10.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

/** 头像：有图就显示图，没图用昵称首字。 */
@Composable
fun AvatarCircle(size: Int = 56) {
    Box(
        Modifier.size(size.dp).clip(RoundedCornerShape((size * 0.5f).dp)).background(MaterialTheme.colorScheme.primary),
        contentAlignment = Alignment.Center,
    ) {
        if (Store.avatar.isNotBlank()) {
            AsyncImage(
                model = Store.avatar, contentDescription = "头像", contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
            )
        } else {
            Text(
                Store.displayName.take(1).uppercase(),
                color = MaterialTheme.colorScheme.onPrimary, fontWeight = FontWeight.Bold, fontSize = (size * 0.38f).sp,
            )
        }
    }
}

/** 编辑资料：昵称 + 简介 + 头像上传（相册选图 → 上传服务端 → 三端同步）。 */
@Composable
fun EditProfileDialog(onDismiss: () -> Unit, onSaved: () -> Unit) {
    var name by remember { mutableStateOf(Store.nickname) }
    var bio by remember { mutableStateOf(Store.bio) }
    var busy by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val ctx = LocalContext.current

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetContent()) { uri: Uri? ->
        if (uri == null) return@rememberLauncherForActivityResult
        busy = true
        scope.launch {
            runCatching {
                val bytes = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() }
                    ?: throw IllegalStateException("读取图片失败")
                val mime = ctx.contentResolver.getType(uri) ?: "image/png"
                val ext = when {
                    mime.contains("jpeg") -> "jpg"
                    mime.contains("webp") -> "webp"
                    else -> "png"
                }
                val url = Api.uploadMedia(bytes, "avatar.$ext", mime)
                Api.updateProfile(avatar = url)
                Store.applyAvatar(Api.abs(url))
            }.onSuccess { msg = "头像已上传" }.onFailure { msg = it.message ?: "上传失败" }
            busy = false
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("编辑资料") },
        text = {
            Column {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    AvatarCircle(56)
                    Spacer(Modifier.width(12.dp))
                    OutlinedButton(onClick = { picker.launch("image/*") }, shape = RoundedCornerShape(50), enabled = !busy) {
                        Text("上传头像")
                    }
                }
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = name, onValueChange = { name = it.take(24) },
                    label = { Text("昵称") }, singleLine = true, modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = bio, onValueChange = { bio = it.take(200) },
                    label = { Text("个人简介") }, modifier = Modifier.fillMaxWidth(), maxLines = 3,
                )
                if (msg.isNotBlank()) {
                    Spacer(Modifier.height(8.dp))
                    Text(msg, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                }
            }
        },
        confirmButton = {
            Button(
                enabled = !busy,
                onClick = {
                    busy = true
                    scope.launch {
                        runCatching { Api.updateProfile(name = name.trim(), bio = bio.trim()) }
                            .onSuccess {
                                Store.setProfile(name.trim(), bio.trim(), Store.avatar)
                                onSaved(); onDismiss()
                            }
                            .onFailure { msg = it.message ?: "保存失败" }
                        busy = false
                    }
                },
                shape = RoundedCornerShape(50),
            ) { Text("保存") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("取消") } },
        shape = RoundedFull,
    )
}

@Composable
private fun MineRow(title: String, sub: String, icon: androidx.compose.ui.graphics.vector.ImageVector, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().pressable { onClick() }.padding(horizontal = 12.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, null, tint = MaterialTheme.colorScheme.primary)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleMedium, maxLines = 1)
            Text(sub, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2)
        }
        Text("›", fontSize = 18.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
fun SettingsScreen(onBack: () -> Unit) {
    var showShizukuPicker by remember { mutableStateOf(false) }
    var shizukuRefresh by remember { mutableStateOf(0) }
    val ctx = LocalContext.current
    val installed = remember(shizukuRefresh) { if (ShizukuHelper.shizukuInstalled()) ShizukuHelper.versionName() else "" }

    Column(Modifier.fillMaxSize().padding(horizontal = 14.dp)) {
        Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton(onClick = onBack) { Icon(Icons.AutoMirrored.Filled.ArrowBack, "返回") }
            Text("设置", style = MaterialTheme.typography.titleLarge)
        }

        Surface(shape = RoundedXL, color = MaterialTheme.colorScheme.surfaceContainerLow, modifier = Modifier.fillMaxWidth()) {
            Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Filled.DarkMode, null, tint = MaterialTheme.colorScheme.primary)
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text("深色主题", style = MaterialTheme.typography.titleMedium)
                    Text("跟随 Material 3 Expressive 色板", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                Switch(checked = Store.dark, onCheckedChange = { Store.applyDark(it) })
            }
        }

        Spacer(Modifier.height(10.dp))
        Surface(shape = RoundedXL, color = MaterialTheme.colorScheme.surfaceContainerLow, modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.TextFields, null, tint = MaterialTheme.colorScheme.primary)
                    Spacer(Modifier.width(12.dp))
                    Text("字号", style = MaterialTheme.typography.titleMedium)
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(0.9f to "小", 1f to "标准", 1.12f to "大", 1.25f to "特大").forEach { (v, label) ->
                        val on = kotlin.math.abs(Store.fontScale - v) < 0.01f
                        Surface(
                            shape = RoundedCornerShape(50),
                            color = if (on) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceContainerHigh,
                            modifier = Modifier.pressable { Store.applyFontScale(v) },
                        ) {
                            Text(
                                label, Modifier.padding(horizontal = 14.dp, vertical = 7.dp),
                                style = MaterialTheme.typography.labelMedium,
                                color = if (on) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                            )
                        }
                    }
                }
                Spacer(Modifier.height(6.dp))
                Text(
                    "应用内独立字号，不受系统字体放大影响，避免文字挤压错位。",
                    style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }

        Spacer(Modifier.height(10.dp))
        Surface(shape = RoundedXL, color = MaterialTheme.colorScheme.surfaceContainerLow, modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(14.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text("Shizuku 静默安装", style = MaterialTheme.typography.titleMedium)
                        Text(
                            ShizukuHelper.statusText(),
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                    Switch(
                        checked = Store.shizukuEnabled,
                        onCheckedChange = { on ->
                            Store.applyShizuku(on)
                            if (on) ShizukuHelper.enableProvider() else ShizukuHelper.disableProvider()
                            shizukuRefresh++
                        },
                    )
                }
                Spacer(Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    if (!ShizukuHelper.shizukuInstalled()) {
                        OutlinedButton(
                            onClick = {
                                runCatching {
                                    ctx.startActivity(
                                        android.content.Intent(
                                            android.content.Intent.ACTION_VIEW,
                                            Uri.parse("https://shizuku.rikka.app/download/"),
                                        )
                                    )
                                }
                            },
                            shape = RoundedCornerShape(50),
                        ) { Text("下载 Shizuku") }
                    } else if (ShizukuHelper.needsRestart()) {
                        OutlinedButton(onClick = { ShizukuHelper.restartApp() }, shape = RoundedCornerShape(50)) {
                            Text("重启应用生效")
                        }
                    } else if (ShizukuHelper.available() && !ShizukuHelper.granted()) {
                        OutlinedButton(
                            onClick = {
                                ShizukuHelper.requestPermission()
                                shizukuRefresh++
                            },
                            shape = RoundedCornerShape(50),
                        ) { Text("授权") }
                    } else if (ShizukuHelper.ready()) {
                        OutlinedButton(onClick = { shizukuRefresh++ }, shape = RoundedCornerShape(50)) {
                            Text("已就绪")
                        }
                    }
                }
                Spacer(Modifier.height(6.dp))
                Text(
                    "打开开关后重启一次应用，再在 Shizuku 里允许本应用：之后在首页列表或详情页点下载，会直接静默装好，全程不弹系统安装界面，安装进度就在那个进度环上。",
                    style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
            }
        }

        Spacer(Modifier.height(10.dp))
        Surface(shape = RoundedXL, color = MaterialTheme.colorScheme.surfaceContainerLow, modifier = Modifier.fillMaxWidth()) {
            Row(
                Modifier.fillMaxWidth()
                    .clickable {
                        runCatching {
                            ctx.startActivity(
                                android.content.Intent(ctx, com.gitappstore.nativeapp.CrashReportActivity::class.java)
                            )
                        }
                    }
                    .padding(14.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Icon(Icons.Filled.BugReport, null, tint = MaterialTheme.colorScheme.primary)
                Spacer(Modifier.width(12.dp))
                Column(Modifier.weight(1f)) {
                    Text("崩溃日志", style = MaterialTheme.typography.titleMedium)
                    Text(
                        if (CrashLog.hasLog(ctx)) "上次启动有崩溃记录，点开可以复制发给我" else "暂无崩溃记录",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
        }

        Spacer(Modifier.height(10.dp))
        Surface(shape = RoundedXL, color = MaterialTheme.colorScheme.surfaceContainerLow, modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(14.dp)) {
                Text("关于", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(4.dp))
                Text("Git App-Store 1.4.0 · 原生安卓（Kotlin + Jetpack Compose）", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text("开源协议 Apache-2.0", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }

    if (showShizukuPicker) {
        ShizukuAppPicker(onDismiss = { showShizukuPicker = false })
    }
}

/** 手动勾选允许静默安装的应用（用户明确要求“需要 shizuku 手动勾选应用”）。 */
@Composable
private fun ShizukuAppPicker(onDismiss: () -> Unit) {
    var apps by remember { mutableStateOf<List<InstalledApp>>(emptyList()) }
    var q by remember { mutableStateOf("") }
    LaunchedEffect(Unit) { apps = InstalledApps.all() }

    val filtered = apps.filter { q.isBlank() || it.label.contains(q, true) || it.packageName.contains(q, true) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("允许静默安装的应用") },
        text = {
            Column {
                OutlinedTextField(
                    value = q, onValueChange = { q = it }, label = { Text("搜索应用") },
                    singleLine = true, modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(8.dp))
                LazyColumn(Modifier.height(340.dp)) {
                    items(filtered.take(200)) { app ->
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Checkbox(
                                checked = Store.isShizukuAllowed(app.packageName),
                                onCheckedChange = { Store.allowShizuku(app.packageName, it) },
                            )
                            Column(Modifier.weight(1f)) {
                                Text(app.label, style = MaterialTheme.typography.bodyMedium, maxLines = 1)
                                Text(app.packageName, fontSize = 10.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
                            }
                        }
                    }
                }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("完成") } },
        shape = RoundedFull,
    )
}

@Composable
fun AuthDialog(onDismiss: () -> Unit) {
    var mode by remember { mutableStateOf("login") }
    var email by remember { mutableStateOf("") }
    var pwd by remember { mutableStateOf("") }
    var code by remember { mutableStateOf("") }
    var countdown by remember { mutableStateOf(0) }
    var busy by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()

    LaunchedEffect(countdown) {
        if (countdown > 0) { delay(1000); countdown -= 1 }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (mode == "login") "邮箱登录" else "邮箱注册") },
        text = {
            Column {
                OutlinedTextField(
                    value = email, onValueChange = { email = it },
                    label = { Text("邮箱") }, singleLine = true,
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                    modifier = Modifier.fillMaxWidth(),
                )
                if (mode != "login") {
                    Spacer(Modifier.height(8.dp))
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(
                            value = code, onValueChange = { code = it }, label = { Text("验证码") },
                            singleLine = true, modifier = Modifier.weight(1f),
                        )
                        Spacer(Modifier.width(8.dp))
                        TextButton(
                            enabled = countdown == 0 && email.contains("@"),
                            onClick = {
                                busy = true
                                scope.launch {
                                    runCatching { Api.sendCode(email, if (mode == "register") "register" else "reset") }
                                        .onSuccess { countdown = 60; msg = "验证码已发送，请查收邮件" }
                                        .onFailure { msg = it.message ?: "发送失败" }
                                    busy = false
                                }
                            },
                        ) { Text(if (countdown > 0) "${countdown}s" else "发送") }
                    }
                }
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = pwd, onValueChange = { pwd = it }, label = { Text("密码") },
                    singleLine = true, visualTransformation = PasswordVisualTransformation(),
                    keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password),
                    modifier = Modifier.fillMaxWidth(),
                )
                if (msg.isNotBlank()) {
                    Spacer(Modifier.height(8.dp))
                    Text(msg, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                }
            }
        },
        confirmButton = {
            Button(
                enabled = !busy,
                onClick = {
                    busy = true
                    scope.launch {
                        runCatching {
                            if (mode == "login") {
                                val o = Api.login(email, pwd)
                                Store.signIn(o.optString("token"), o.optString("email", email), o.optString("name"))
                            } else {
                                val o = Api.register(email, code, pwd)
                                Store.signIn(o.optString("token"), o.optString("email", email), o.optString("name"))
                            }
                        }.onSuccess {
                            onDismiss()
                        }.onFailure { msg = it.message ?: "操作失败" }
                        busy = false
                    }
                },
                shape = RoundedCornerShape(50),
            ) { Text(if (mode == "login") "登录" else "注册") }
        },
        dismissButton = {
            TextButton(onClick = { mode = if (mode == "login") "register" else "login" }) {
                Text(if (mode == "login") "没有账号？注册" else "已有账号？登录")
            }
        },
        shape = RoundedFull,
    )
}
