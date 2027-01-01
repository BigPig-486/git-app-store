package com.gitappstore.nativeapp.ui.screens

import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AddPhotoAlternate
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.outlined.StarOutline
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.gitappstore.nativeapp.App
import com.gitappstore.nativeapp.data.Api
import com.gitappstore.nativeapp.data.AppItem
import com.gitappstore.nativeapp.ui.RoundedFull
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

@Composable
fun ReviewDialog(app: AppItem, onDismiss: () -> Unit, onPosted: () -> Unit) {
    var rating by remember { mutableStateOf(5) }
    var content by remember { mutableStateOf("") }
    var media by remember { mutableStateOf<List<String>>(emptyList()) }
    var busy by remember { mutableStateOf(false) }
    var msg by remember { mutableStateOf("") }
    val scope = rememberCoroutineScope()
    val ctx = LocalContext.current

    val picker = rememberLauncherForActivityResult(ActivityResultContracts.GetMultipleContents()) { uris: List<Uri> ->
        if (uris.isEmpty()) return@rememberLauncherForActivityResult
        busy = true
        scope.launch {
            val uploaded = mutableListOf<String>()
            for (u in uris.take(4)) {
                val url = runCatching {
                    val resolver = App.ctx.contentResolver
                    val mime = resolver.getType(u) ?: "application/octet-stream"
                    val bytes = withContext(Dispatchers.IO) { resolver.openInputStream(u)?.use { it.readBytes() } ?: ByteArray(0) }
                    if (bytes.isEmpty()) "" else Api.uploadMedia(bytes, "upload", mime)
                }.getOrNull()
                if (!url.isNullOrBlank()) uploaded.add(url)
            }
            media = media + uploaded
            if (uploaded.isEmpty()) msg = "附件上传失败"
            busy = false
        }
    }

    AlertDialog(
        onDismissRequest = onDismiss,
        shape = RoundedFull,
        title = { Text("给 ${app.name} 评分") },
        text = {
            Column {
                Row {
                    (1..5).forEach { i ->
                        Icon(
                            if (i <= rating) Icons.Filled.Star else Icons.Outlined.StarOutline,
                            contentDescription = null,
                            tint = if (i <= rating) Color(0xFFE7A400) else MaterialTheme.colorScheme.outlineVariant,
                            modifier = Modifier.size(30.dp).clickable { rating = i },
                        )
                    }
                }
                Spacer(Modifier.height(10.dp))
                OutlinedTextField(
                    value = content, onValueChange = { content = it },
                    label = { Text("说点什么…") }, minLines = 3,
                    modifier = Modifier.fillMaxWidth(),
                )
                Spacer(Modifier.height(10.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    TextButton(enabled = !busy, onClick = { picker.launch("image/*") }) {
                        Icon(Icons.Filled.AddPhotoAlternate, null, modifier = Modifier.size(18.dp))
                        Spacer(Modifier.width(6.dp))
                        Text("添加图片")
                    }
                    TextButton(enabled = !busy, onClick = { picker.launch("video/*") }) { Text("添加视频") }
                    if (media.isNotEmpty()) Text("已选 ${media.size} 个", style = MaterialTheme.typography.labelMedium)
                }
                if (busy) Text("上传中…", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.primary)
                if (msg.isNotBlank()) Text(msg, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.error)
            }
        },
        confirmButton = {
            Button(
                enabled = !busy,
                shape = RoundedCornerShape(50),
                onClick = {
                    busy = true
                    scope.launch {
                        runCatching { Api.postReview(app.id, rating, content, media) }
                            .onSuccess { onPosted() }
                            .onFailure { msg = it.message ?: "提交失败" }
                        busy = false
                    }
                },
            ) { Text("发布") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("取消") } },
    )
    // 引用以避免未使用告警
    ctx.packageName.length
    Arrangement.Center
}
