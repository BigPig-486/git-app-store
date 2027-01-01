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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.DarkMode
import androidx.compose.material.icons.filled.Logout
import androidx.compose.material.icons.filled.Search
import androidx.compose.material.icons.filled.Settings
import androidx.compose.material.icons.filled.SystemUpdate
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.gitappstore.nativeapp.data.Api
import com.gitappstore.nativeapp.data.AppItem
import com.gitappstore.nativeapp.data.Store
import com.gitappstore.nativeapp.ui.AppRow
import com.gitappstore.nativeapp.ui.EmptyState
import com.gitappstore.nativeapp.ui.RoundedFull
import com.gitappstore.nativeapp.ui.RoundedXL
import com.gitappstore.nativeapp.ui.SectionHeader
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
            if (loading) items(4) { com.gitappstore.nativeapp.ui.Dim(height = 84) }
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
fun MineScreen(onOpen: (AppItem) -> Unit, onSettings: () -> Unit) {
    var showAuth by remember { mutableStateOf(false) }
    var updating by remember { mutableStateOf(false) }
    var updateMsg by remember { mutableStateOf("") }

    if (showAuth) AuthDialog(onDismiss = { showAuth = false })

    Column(Modifier.fillMaxSize().padding(horizontal = 14.dp)) {
        Spacer(Modifier.height(14.dp))
        Surface(shape = RoundedFull, color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f), modifier = Modifier.fillMaxWidth()) {
            Row(Modifier.padding(18.dp), verticalAlignment = Alignment.CenterVertically) {
                Box(
                    Modifier.size(58.dp).background(MaterialTheme.colorScheme.primary, RoundedCornerShape(50)),
                    contentAlignment = Alignment.Center,
                ) {
                    Text(
                        (Store.email ?: "?").take(1).uppercase(),
                        color = MaterialTheme.colorScheme.onPrimary, fontWeight = FontWeight.Bold, fontSize = 22.sp,
                    )
                }
                Spacer(Modifier.width(14.dp))
                Column(Modifier.weight(1f)) {
                    Text(if (Store.loggedIn) (Store.email ?: "") else "未登录", style = MaterialTheme.typography.titleMedium)
                    Text(
                        if (Store.loggedIn) "已登录 · 可发表评分评论" else "登录后可评分评论、同步收藏",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
                if (!Store.loggedIn) {
                    Button(onClick = { showAuth = true }, shape = RoundedCornerShape(50)) { Text("登录") }
                } else {
                    IconButton(onClick = { Store.signOut() }) { Icon(Icons.Filled.Logout, "退出") }
                }
            }
        }
        Spacer(Modifier.height(12.dp))
        Surface(shape = RoundedXL, color = MaterialTheme.colorScheme.surfaceContainerLow, modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(6.dp)) {
                MineRow("检查应用更新", "检测已装版本并比对最新 Release", Icons.Filled.SystemUpdate) {
                    updating = true
                    updateMsg = ""
                }
                MineRow("设置", "主题、账号与关于", Icons.Filled.Settings) { onSettings() }
            }
        }
        if (updateMsg.isNotBlank()) {
            Spacer(Modifier.height(8.dp))
            Text(updateMsg, style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Spacer(Modifier.height(20.dp))
        Text("Git App-Store · 原生安卓版", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
private fun MineRow(title: String, sub: String, icon: androidx.compose.ui.graphics.vector.ImageVector, onClick: () -> Unit) {
    Row(
        Modifier.fillMaxWidth().clickable { onClick() }.padding(horizontal = 12.dp, vertical = 13.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, null, tint = MaterialTheme.colorScheme.primary)
        Spacer(Modifier.width(12.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleMedium)
            Text(sub, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
        }
        Text("›", fontSize = 20.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
    }
}

@Composable
fun SettingsScreen(onBack: () -> Unit) {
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
                Text("关于", style = MaterialTheme.typography.titleMedium)
                Spacer(Modifier.height(4.dp))
                Text("Git App-Store 1.2.0 · 原生安卓（Kotlin + Jetpack Compose）", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
                Text("开源协议 Apache-2.0", style = MaterialTheme.typography.bodyMedium, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
    }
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
    val scope = androidx.compose.runtime.rememberCoroutineScope()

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
                                        .onSuccess { countdown = 60; msg = "验证码已发送，请查收邮件（标题 Your verification code）" }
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
                        }.onSuccess { onDismiss() }.onFailure { msg = it.message ?: "操作失败" }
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
