package com.gitappstore.nativeapp.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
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
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.StarOutline
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.composed
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import coil.compose.SubcomposeAsyncImage
import com.gitappstore.nativeapp.data.AppItem
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin

private fun superEllipsePath(size: Float, n: Float): Path {
    val p = Path()
    val c = size / 2f
    val r = size / 2f - 2f
    val steps = 160
    for (i in 0..steps) {
        val t = (i.toFloat() / steps) * (Math.PI * 2).toFloat()
        val ct = cos(t)
        val st = sin(t)
        val x = c + r * (if (ct < 0) -1f else 1f) * Math.pow(abs(ct).toDouble(), (2.0 / n)).toFloat()
        val y = c + r * (if (st < 0) -1f else 1f) * Math.pow(abs(st).toDouble(), (2.0 / n)).toFloat()
        if (i == 0) p.moveTo(x, y) else p.lineTo(x, y)
    }
    p.close()
    return p
}

/** 形状在圆 ↔ 超椭圆之间往复，同时整体旋转（loadingIndicator）。
 *  规格：size 48 / variant filled（实心形状，没有轨道）/ shape full / motion expressive。 */
@Composable
fun LoadingIndicator(
    modifier: Modifier = Modifier,
    size: Int = 48,
    thickness: Float = 6f,
    color: Color = MaterialTheme.colorScheme.primary,
) {
    val tr = rememberInfiniteTransition(label = "li")
    val morph by tr.animateFloat(
        initialValue = 2f, targetValue = 4.6f,
        animationSpec = infiniteRepeatable(tween(900, easing = LinearEasing), RepeatMode.Reverse), label = "morph",
    )
    val spin by tr.animateFloat(
        initialValue = 0f, targetValue = 360f,
        animationSpec = infiniteRepeatable(tween(2600, easing = LinearEasing)), label = "spin",
    )
    Canvas(modifier = modifier.size(size.dp)) {
        val s = this.size.minDimension
        val d = s * 0.71f                 /* 48 容器里的图形直径 34，与规格的留白一致 */
        val off = (s - d) / 2f
        rotate(spin) {
            translate(off, off) {
                val path = superEllipsePath(d, morph)
                /* 规格是 filled：实心形状，不叠轨道、不描边 */
                drawPath(path, color = color)
            }
        }
    }
}

/** 下载进度环（细环 + 百分比在中心）；progress < 0 时显示不确定进度的旋转弧。
 *  规格：circularProgress / size 48 / trackThickness 6 / variant filled。 */
@Composable
fun ProgressRing(progress: Float, modifier: Modifier = Modifier, size: Int = 48, thickness: Float = 6f) {
    val color = MaterialTheme.colorScheme.primary
    val indeterminate = progress < 0f
    val tr = rememberInfiniteTransition(label = "pr")
    val spin by tr.animateFloat(
        0f, 360f,
        animationSpec = infiniteRepeatable(tween(900, easing = LinearEasing)),
        label = "spin",
    )
    Box(modifier.size(size.dp), contentAlignment = Alignment.Center) {
        Canvas(Modifier.fillMaxSize()) {
            val s = this.size.minDimension
            /* 轨道半径按「外径减半个线宽」算：(48-6)/2 = 21，跟规格对得上 */
            val r = s / 2f - thickness / 2f
            val c = Offset(s / 2f, s / 2f)
            drawCircle(color = color.copy(alpha = 0.18f), radius = r, center = c, style = Stroke(thickness))
            if (indeterminate) {
                rotate(spin) {
                    drawArc(
                        color = color, startAngle = -90f, sweepAngle = 100f, useCenter = false,
                        topLeft = Offset(c.x - r, c.y - r), size = Size(r * 2, r * 2),
                        style = Stroke(thickness, cap = androidx.compose.ui.graphics.StrokeCap.Round),
                    )
                }
            } else {
                drawArc(
                    color = color, startAngle = -90f, sweepAngle = progress.coerceIn(0f, 1f) * 360f, useCenter = false,
                    topLeft = Offset(c.x - r, c.y - r), size = Size(r * 2, r * 2),
                    style = Stroke(thickness, cap = androidx.compose.ui.graphics.StrokeCap.Round),
                )
            }
        }
        if (!indeterminate) {
            Text(
                "${(progress * 100).toInt()}",
                fontSize = 9.sp, fontWeight = FontWeight.Bold, color = color,
            )
        }
    }
}

/** 波浪进度环（下载用）。
 *  规格：circularProgress / size 48 / trackThickness 6 / wavy true / variant filled。
 *  波浪振幅取 1/5 个线宽（别做成弹簧玩具），波长约 46°，相位随 1.1 秒缓缓流动。 */
@Composable
fun WavyProgressRing(progress: Float, modifier: Modifier = Modifier, size: Int = 48, thickness: Float = 6f) {
    val tr = rememberInfiniteTransition(label = "wr")
    val phase by tr.animateFloat(
        0f, (Math.PI * 2).toFloat(),
        animationSpec = infiniteRepeatable(tween(1100, easing = LinearEasing)), label = "phase",
    )
    val color = MaterialTheme.colorScheme.primary
    Canvas(modifier = modifier.size(size.dp)) {
        val s = this.size.minDimension
        val r = s / 2f - thickness / 2f
        val c = Offset(s / 2f, s / 2f)
        drawCircle(color = color.copy(alpha = 0.18f), radius = r, center = c, style = Stroke(thickness))
        val steps = 240
        val sweep = (progress.coerceIn(0f, 1f)) * 360f
        val path = Path()
        for (i in 0..steps) {
            val a = ((i.toFloat() / steps) * sweep - 90f) * (Math.PI / 180).toFloat()
            val amp = thickness * 0.2f
            /* k = 7.8 rad⁻¹ ≈ 46° 一个波 */
            val rr = r + amp * sin(a * 7.8f + phase)
            val x = c.x + rr * cos(a)
            val y = c.y + rr * sin(a)
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        drawPath(path, color = color, style = Stroke(width = thickness, cap = androidx.compose.ui.graphics.StrokeCap.Round))
    }
}

/** 波浪线形进度条。 */
@Composable
fun WavyLinearProgress(progress: Float, modifier: Modifier = Modifier, height: Int = 10) {
    val tr = rememberInfiniteTransition(label = "wl")
    val phase by tr.animateFloat(
        0f, (Math.PI * 2).toFloat(),
        animationSpec = infiniteRepeatable(tween(1200, easing = LinearEasing)), label = "p",
    )
    val color = MaterialTheme.colorScheme.primary
    Canvas(modifier = modifier.fillMaxWidth().height(height.dp)) {
        val w = size.width
        val h = size.height
        val mid = h / 2f
        drawRoundRect(
            color = color.copy(alpha = 0.16f),
            cornerRadius = CornerRadius(mid, mid),
            size = Size(w, h),
        )
        val filled = w * progress.coerceIn(0f, 1f)
        val path = Path()
        var x = 0f
        while (x <= filled) {
            val y = mid + (h * 0.34f) * sin((x / w) * (Math.PI * 2 * 5).toFloat() + phase)
            if (x == 0f) path.moveTo(x, y) else path.lineTo(x, y)
            x += 3f
        }
        drawPath(path, color = color, style = Stroke(width = h * 0.75f))
    }
}

@Composable
fun SealBadge(text: String = "开源", modifier: Modifier = Modifier) {
    val color = Color(0xFFB3261E)
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(6.dp))
            .background(color.copy(alpha = 0.10f))
            .padding(horizontal = 6.dp, vertical = 2.dp),
    ) {
        Text(text, color = color, fontSize = 9.sp, fontWeight = FontWeight.Black, letterSpacing = 0.6.sp, maxLines = 1)
    }
}

@Composable
fun Stars(rating: Float, count: Int = 0, small: Boolean = false) {
    val size = if (small) 11.dp else 14.dp
    Row(verticalAlignment = Alignment.CenterVertically) {
        repeat(5) { i ->
            val filled = rating >= i + 0.5f
            Icon(
                imageVector = if (filled) Icons.Filled.Star else Icons.Outlined.StarOutline,
                contentDescription = null,
                modifier = Modifier.size(size),
                tint = if (filled) Color(0xFFE7A400) else MaterialTheme.colorScheme.outlineVariant,
            )
        }
        if (count > 0) {
            Spacer(Modifier.width(4.dp))
            Text(
                if (rating <= 0f) "暂无评分" else String.format("%.1f", rating) + " · " + count + " 条",
                fontSize = if (small) 10.sp else 11.5.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
            )
        }
    }
}

@Composable
fun SectionHeader(title: String, action: String? = null, onAction: (() -> Unit)? = null) {
    Row(
        Modifier.fillMaxWidth().padding(start = 4.dp, end = 4.dp, top = 16.dp, bottom = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(title, style = MaterialTheme.typography.titleLarge, maxLines = 1)
        Spacer(Modifier.weight(1f))
        if (action != null && onAction != null) {
            Text(
                action, style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.pressable { onAction() },
            )
        }
    }
}

private fun parseColor(hex: String): Color? {
    return try {
        val h = hex.trim().removePrefix("#")
        when (h.length) {
            6 -> Color(0xFF000000 or h.toLong(16))
            8 -> Color(h.toLong(16))
            else -> null
        }
    } catch (e: Exception) { null }
}

/**
 * 统一的图标容器：所有图标都是同一个圆角方块 + 白底 + 等比居中，
 * 没有图标时用品牌色打底 + 首字，保证列表里所有应用图标尺寸、形状、圆角完全一致。
 */
@Composable
fun AppIcon(app: AppItem, size: Int = 56) {
    val radius = (size * 0.24f).dp
    val brand = parseColor(app.color) ?: MaterialTheme.colorScheme.primary
    Surface(
        shape = RoundedCornerShape(radius),
        color = if (app.icon.isBlank()) brand else Color.White,
        modifier = Modifier.size(size.dp),
    ) {
        if (app.icon.isNotBlank()) {
            SubcomposeAsyncImage(
                model = app.icon,
                contentDescription = app.name,
                contentScale = ContentScale.Fit,
                modifier = Modifier.fillMaxSize().padding((size * 0.06f).dp),
                loading = { LetterTile(app, brand, size) },
                error = { LetterTile(app, brand, size) },
            )
        } else {
            LetterTile(app, brand, size)
        }
    }
}

@Composable
private fun LetterTile(app: AppItem, brand: Color, size: Int) {
    Box(Modifier.fillMaxSize().background(brand), contentAlignment = Alignment.Center) {
        Text(
            app.name.take(1),
            fontSize = (size * 0.42f).sp,
            fontWeight = FontWeight.Black,
            color = Color.White,
            maxLines = 1,
        )
    }
}

/**
 * 按压反馈：按下缩到 0.97、松开弹回，并且不带 ripple。
 * 用 indication = null 是为了点按时不出现任何蓝色高亮/水波纹（用户明确不要那种蓝块）。
 */
fun Modifier.pressable(onClick: () -> Unit): Modifier = composed {
    val src = remember { MutableInteractionSource() }
    val pressed by src.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed) 0.97f else 1f,
        animationSpec = spring(dampingRatio = 0.6f, stiffness = 800f),
        label = "press",
    )
    this.graphicsLayer {
        scaleX = scale
        scaleY = scale
    }.clickable(interactionSource = src, indication = null, onClick = onClick)
}

@Composable
fun DownloadChip(app: AppItem, modifier: Modifier = Modifier) {
    val st = Downloader.states[app.id]
    when (st) {
        is DlState.Running -> {
            Box(modifier.pressable { Downloader.cancel(app.id) }, contentAlignment = Alignment.Center) {
                ProgressRing(st.progress)
            }
        }
        is DlState.Installing -> {
            Box(modifier, contentAlignment = Alignment.Center) {
                ProgressRing(if (st.silent) st.progress else -1f)
            }
        }
        is DlState.Installed -> {
            Surface(
                shape = RoundedCornerShape(50),
                color = MaterialTheme.colorScheme.secondaryContainer,
                modifier = modifier.pressable { if (!Downloader.open(st.packageName)) Downloader.startApp(app) },
            ) {
                Row(Modifier.padding(horizontal = 10.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Check, null, tint = MaterialTheme.colorScheme.onSecondaryContainer, modifier = Modifier.size(14.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("打开", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSecondaryContainer, maxLines = 1)
                }
            }
        }
        is DlState.Done -> {
            Surface(
                shape = RoundedCornerShape(50),
                color = MaterialTheme.colorScheme.primary,
                modifier = modifier.pressable { Downloader.install(st.file) },
            ) {
                Row(Modifier.padding(horizontal = 10.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Filled.Check, null, tint = MaterialTheme.colorScheme.onPrimary, modifier = Modifier.size(14.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("安装", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onPrimary, maxLines = 1)
                }
            }
        }
        is DlState.Failed -> {
            Surface(
                shape = RoundedCornerShape(50),
                color = MaterialTheme.colorScheme.errorContainer,
                modifier = modifier.pressable { Downloader.startApp(app) },
            ) {
                Row(Modifier.padding(horizontal = 10.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.Download, null, tint = MaterialTheme.colorScheme.onErrorContainer, modifier = Modifier.size(14.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("重试", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onErrorContainer, maxLines = 1)
                }
            }
        }
        else -> {
            Surface(
                shape = RoundedCornerShape(50),
                color = MaterialTheme.colorScheme.primaryContainer,
                modifier = modifier.pressable { Downloader.startApp(app) },
            ) {
                Row(Modifier.padding(horizontal = 11.dp, vertical = 7.dp), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.Download, null, tint = MaterialTheme.colorScheme.onPrimaryContainer, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(4.dp))
                    Text("下载", style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onPrimaryContainer, maxLines = 1)
                }
            }
        }
    }
}

@Composable
fun AppRow(app: AppItem, showDownload: Boolean = true, onClick: () -> Unit) {
    Surface(
        shape = RoundedXL,
        color = MaterialTheme.colorScheme.surfaceContainerLow,
        modifier = Modifier.fillMaxWidth().padding(vertical = 5.dp).pressable { onClick() },
    ) {
        Row(Modifier.padding(11.dp), verticalAlignment = Alignment.CenterVertically) {
            AppIcon(app, 56)
            Spacer(Modifier.width(11.dp))
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        app.name, style = MaterialTheme.typography.titleMedium,
                        maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false),
                    )
                    if (app.openSource) {
                        Spacer(Modifier.width(6.dp))
                        SealBadge()
                    }
                }
                Text(
                    app.developer, style = MaterialTheme.typography.labelMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.height(3.dp))
                Text(
                    app.description.ifBlank { "—" },
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 2, overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.height(5.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        when (app.type) {
                            "store" -> "商店应用"
                            "custom" -> "自制应用"
                            else -> "GitHub 开源"
                        },
                        fontSize = 10.sp, color = MaterialTheme.colorScheme.primary, maxLines = 1,
                    )
                    if (app.version.isNotBlank()) {
                        Spacer(Modifier.width(6.dp))
                        Text("v" + app.version, fontSize = 10.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
                    }
                    Spacer(Modifier.width(8.dp))
                    Stars(app.rating.avg, app.rating.count, small = true)
                }
            }
            if (showDownload) {
                Spacer(Modifier.width(8.dp))
                DownloadChip(app)
            }
        }
    }
}

@Composable
fun EmptyState(text: String) {
    Box(Modifier.fillMaxWidth().padding(vertical = 44.dp), contentAlignment = Alignment.Center) {
        Text(text, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
fun FeatureCard(app: AppItem, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Surface(
        shape = RoundedFull,
        color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f),
        modifier = modifier.width(226.dp).pressable { onClick() },
    ) {
        Column(Modifier.padding(13.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                AppIcon(app, 44)
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Text(app.name, style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(app.developer, fontSize = 10.5.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
            Spacer(Modifier.height(9.dp))
            Text(
                app.description.ifBlank { "—" }, style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
fun ChipRow(labels: List<String>, selected: String, onSelect: (String) -> Unit) {
    LazyRow(
        Modifier.fillMaxWidth().padding(vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        items(labels) { c ->
            val on = c == selected
            Surface(
                shape = RoundedCornerShape(50),
                color = if (on) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceContainerHigh,
                modifier = Modifier.pressable { onSelect(c) },
            ) {
                Text(
                    c,
                    Modifier.padding(horizontal = 13.dp, vertical = 7.dp),
                    style = MaterialTheme.typography.labelMedium,
                    color = if (on) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 1,
                )
            }
        }
    }
}

@Composable
fun Dim(alpha: Float = 0.55f, height: Int = 40) {
    Box(
        Modifier.fillMaxWidth().height(height.dp).padding(3.dp)
            .background(MaterialTheme.colorScheme.surfaceContainerHigh.copy(alpha = alpha), RoundedL),
    )
}
