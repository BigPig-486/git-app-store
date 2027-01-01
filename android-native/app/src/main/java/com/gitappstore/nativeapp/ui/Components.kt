package com.gitappstore.nativeapp.ui

import androidx.compose.animation.core.LinearEasing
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Star
import androidx.compose.material.icons.outlined.StarOutline
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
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
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import coil.compose.AsyncImage
import com.gitappstore.nativeapp.data.AppItem
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

private fun superEllipsePath(size: Float, n: Float): Path {
    val p = Path()
    val c = size / 2f
    val r = size / 2f - 2f
    val steps = 180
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

/** Material 3 Expressive 加载指示器：形状在圆 ↔ 超椭圆之间往复，同时整体旋转。 */
@Composable
fun LoadingIndicator(
    modifier: Modifier = Modifier,
    size: Int = 128,
    thickness: Float = 11f,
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
        rotate(spin) {
            val path = superEllipsePath(s, morph)
            drawPath(path, color = color.copy(alpha = 0.25f), style = Stroke(width = thickness))
            drawPath(path, color = color, style = Stroke(width = thickness))
        }
    }
}

/** 波浪进度环（下载/加载时用）。 */
@Composable
fun WavyProgressRing(progress: Float, modifier: Modifier = Modifier, size: Int = 132, thickness: Float = 10f) {
    val tr = rememberInfiniteTransition(label = "wr")
    val phase by tr.animateFloat(
        0f, (Math.PI * 2).toFloat(),
        animationSpec = infiniteRepeatable(tween(1400, easing = LinearEasing)), label = "phase",
    )
    val color = MaterialTheme.colorScheme.primary
    Canvas(modifier = modifier.size(size.dp)) {
        val s = this.size.minDimension
        val r = s / 2f - thickness
        val c = Offset(s / 2f, s / 2f)
        drawCircle(color = color.copy(alpha = 0.18f), radius = r, center = c, style = Stroke(thickness))
        val steps = 240
        val sweep = (progress.coerceIn(0f, 1f)) * 360f
        val path = Path()
        for (i in 0..steps) {
            val a = ((i.toFloat() / steps) * sweep - 90f) * (Math.PI / 180).toFloat()
            val amp = thickness * 0.45f
            val wave = amp * sin(a * 7f + phase)
            val rr = r + wave
            val x = c.x + rr * cos(a)
            val y = c.y + rr * sin(a)
            if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
        }
        drawPath(path, color = color, style = Stroke(width = thickness * 0.85f))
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
        Text(text, color = color, fontSize = 10.sp, fontWeight = FontWeight.Black, letterSpacing = 1.sp)
    }
}

@Composable
fun Stars(rating: Float, count: Int = 0, small: Boolean = false) {
    val size = if (small) 12.dp else 15.dp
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
                fontSize = if (small) 10.5.sp else 12.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
fun SectionHeader(title: String, action: String? = null, onAction: (() -> Unit)? = null) {
    Row(
        Modifier.fillMaxWidth().padding(start = 4.dp, end = 4.dp, top = 18.dp, bottom = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(title, style = MaterialTheme.typography.titleLarge)
        Spacer(Modifier.weight(1f))
        if (action != null && onAction != null) {
            Text(
                action, style = MaterialTheme.typography.labelLarge,
                color = MaterialTheme.colorScheme.primary,
                modifier = Modifier.clickable { onAction() },
            )
        }
    }
}

@Composable
fun AppIcon(app: AppItem, size: Int = 56) {
    Surface(
        shape = RoundedCornerShape((size * 0.28f).dp),
        color = MaterialTheme.colorScheme.surfaceContainerHighest,
        modifier = Modifier.size(size.dp),
    ) {
        if (app.icon.isNotBlank()) {
            AsyncImage(
                model = app.icon,
                contentDescription = app.name,
                contentScale = ContentScale.Crop,
                modifier = Modifier.fillMaxSize(),
            )
        } else {
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Text(app.name.take(1), style = MaterialTheme.typography.titleLarge, color = MaterialTheme.colorScheme.primary)
            }
        }
    }
}

@Composable
fun AppRow(app: AppItem, onClick: () -> Unit) {
    Surface(
        shape = RoundedXL,
        color = MaterialTheme.colorScheme.surfaceContainerLow,
        modifier = Modifier.fillMaxWidth().padding(vertical = 5.dp).clickable { onClick() },
    ) {
        Row(Modifier.padding(12.dp), verticalAlignment = Alignment.CenterVertically) {
            AppIcon(app, 56)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(app.name, style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                    if (app.openSource) {
                        Spacer(Modifier.width(6.dp))
                        SealBadge()
                    }
                }
                Text(app.developer, style = MaterialTheme.typography.labelMedium, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
                Spacer(Modifier.height(4.dp))
                Text(
                    app.description.ifBlank { "—" },
                    style = MaterialTheme.typography.bodyMedium,
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                    maxLines = 2, overflow = TextOverflow.Ellipsis,
                )
                Spacer(Modifier.height(6.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(
                        if (app.type == "store") "商店应用" else if (app.type == "custom") "自制应用" else "GitHub 开源",
                        fontSize = 10.5.sp, color = MaterialTheme.colorScheme.primary,
                    )
                    Spacer(Modifier.width(8.dp))
                    Stars(app.rating.avg, app.rating.count, small = true)
                }
            }
            Spacer(Modifier.width(8.dp))
            Text(
                if (app.version.isBlank()) "查看" else app.version,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
    }
}

@Composable
fun EmptyState(text: String) {
    Box(Modifier.fillMaxWidth().padding(vertical = 48.dp), contentAlignment = Alignment.Center) {
        Text(text, color = MaterialTheme.colorScheme.onSurfaceVariant, style = MaterialTheme.typography.bodyMedium)
    }
}

@Composable
fun FeatureCard(app: AppItem, onClick: () -> Unit, modifier: Modifier = Modifier) {
    Surface(
        shape = RoundedFull,
        color = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.65f),
        modifier = modifier.width(232.dp).clickable { onClick() },
    ) {
        Column(Modifier.padding(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                AppIcon(app, 44)
                Spacer(Modifier.width(10.dp))
                Column(Modifier.weight(1f)) {
                    Text(app.name, style = MaterialTheme.typography.titleMedium, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text(app.developer, fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
                }
            }
            Spacer(Modifier.height(10.dp))
            Text(
                app.description.ifBlank { "—" }, style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 2, overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
fun ChipRow(items: List<String>, selected: String, onSelect: (String) -> Unit) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = 6.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        items.take(5).forEach { c ->
            val on = c == selected
            Surface(
                shape = RoundedCornerShape(50),
                color = if (on) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceContainerHigh,
                modifier = Modifier.clickable { onSelect(c) },
            ) {
                Text(
                    c,
                    Modifier.padding(horizontal = 14.dp, vertical = 7.dp),
                    style = MaterialTheme.typography.labelMedium,
                    color = if (on) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurfaceVariant,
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

private val unusedMin = min(1f, 1f)
