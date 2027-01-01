package com.gitappstore.nativeapp.ui

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.gitappstore.nativeapp.data.Store

private val Light = lightColorScheme(
    primary = Color(0xFF7A5900),
    onPrimary = Color(0xFFFFFFFF),
    primaryContainer = Color(0xFFFFDF9E),
    onPrimaryContainer = Color(0xFF261A00),
    secondary = Color(0xFF6B5E3F),
    onSecondary = Color(0xFFFFFFFF),
    secondaryContainer = Color(0xFFF3E3BC),
    onSecondaryContainer = Color(0xFF231B04),
    tertiary = Color(0xFF4C6444),
    tertiaryContainer = Color(0xFFCDEBC0),
    onTertiaryContainer = Color(0xFF0A2006),
    background = Color(0xFFFFFBF5),
    onBackground = Color(0xFF1E1B13),
    surface = Color(0xFFFFFBF5),
    onSurface = Color(0xFF1E1B13),
    surfaceVariant = Color(0xFFEDE1CF),
    onSurfaceVariant = Color(0xFF4E4639),
    surfaceContainerLowest = Color(0xFFFFFFFF),
    surfaceContainerLow = Color(0xFFFFF4E2),
    surfaceContainer = Color(0xFFF9EDD9),
    surfaceContainerHigh = Color(0xFFF3E7D3),
    surfaceContainerHighest = Color(0xFFEDE1CD),
    outline = Color(0xFF7F7667),
    outlineVariant = Color(0xFFD1C5B4),
    error = Color(0xFFBA1A1A),
)

private val Dark = darkColorScheme(
    primary = Color(0xFFFFDF9E),
    onPrimary = Color(0xFF412D00),
    primaryContainer = Color(0xFF5D4200),
    onPrimaryContainer = Color(0xFFFFDF9E),
    secondary = Color(0xFFD6C7A1),
    onSecondary = Color(0xFF3A2F16),
    secondaryContainer = Color(0xFF52462B),
    onSecondaryContainer = Color(0xFFF3E3BC),
    tertiary = Color(0xFFB2CFA6),
    tertiaryContainer = Color(0xFF354A2E),
    onTertiaryContainer = Color(0xFFCDEBC0),
    background = Color(0xFF15130C),
    onBackground = Color(0xFFE8E2D5),
    surface = Color(0xFF15130C),
    onSurface = Color(0xFFE8E2D5),
    surfaceVariant = Color(0xFF4E4639),
    onSurfaceVariant = Color(0xFFD1C5B4),
    surfaceContainerLowest = Color(0xFF0F0E07),
    surfaceContainerLow = Color(0xFF1E1B13),
    surfaceContainer = Color(0xFF221F17),
    surfaceContainerHigh = Color(0xFF2D2A21),
    surfaceContainerHighest = Color(0xFF38342B),
    outline = Color(0xFF9B9080),
    outlineVariant = Color(0xFF4E4639),
    error = Color(0xFFFFB4AB),
)

val RoundedFull = RoundedCornerShape(28.dp)
val RoundedXL = RoundedCornerShape(22.dp)
val RoundedL = RoundedCornerShape(16.dp)

private val AppShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(18.dp),
    large = RoundedCornerShape(26.dp),
    extraLarge = RoundedCornerShape(34.dp),
)

/** 所有字号都按 Store.fontScale 缩放，行高同步缩放，避免文字错位/溢出。 */
private fun typography(scale: Float): Typography {
    fun s(v: Float) = (v * scale).sp
    fun l(v: Float) = (v * scale * 1.45f).sp
    return Typography(
        displaySmall = TextStyle(fontSize = s(30f), lineHeight = l(30f), fontWeight = FontWeight.Bold, letterSpacing = (-0.5).sp),
        displayMedium = TextStyle(fontSize = s(34f), lineHeight = l(34f), fontWeight = FontWeight.Bold),
        headlineMedium = TextStyle(fontSize = s(23f), lineHeight = l(23f), fontWeight = FontWeight.Bold, letterSpacing = (-0.2).sp),
        headlineSmall = TextStyle(fontSize = s(20f), lineHeight = l(20f), fontWeight = FontWeight.SemiBold),
        titleLarge = TextStyle(fontSize = s(17f), lineHeight = l(17f), fontWeight = FontWeight.SemiBold),
        titleMedium = TextStyle(fontSize = s(15f), lineHeight = l(15f), fontWeight = FontWeight.SemiBold),
        titleSmall = TextStyle(fontSize = s(13f), lineHeight = l(13f), fontWeight = FontWeight.SemiBold),
        bodyLarge = TextStyle(fontSize = s(14f), lineHeight = l(14f)),
        bodyMedium = TextStyle(fontSize = s(12.8f), lineHeight = l(12.8f)),
        bodySmall = TextStyle(fontSize = s(11.5f), lineHeight = l(11.5f)),
        labelLarge = TextStyle(fontSize = s(13f), lineHeight = l(13f), fontWeight = FontWeight.SemiBold),
        labelMedium = TextStyle(fontSize = s(11.5f), lineHeight = l(11.5f), fontWeight = FontWeight.Medium),
        labelSmall = TextStyle(fontSize = s(10.5f), lineHeight = l(10.5f), fontWeight = FontWeight.Medium),
    )
}

/**
 * 主题：固定自身字号缩放，忽略系统字体放大，保证三端排版一致且不出现文字挤压。
 * 需要的用户可以在「设置 → 字号」里选择更大字号。
 */
@Composable
fun GitTheme(dark: Boolean = Store.dark, content: @Composable () -> Unit) {
    val base = LocalDensity.current
    CompositionLocalProvider(
        LocalDensity provides Density(density = base.density, fontScale = 1f),
    ) {
        MaterialTheme(
            colorScheme = if (dark) Dark else Light,
            shapes = AppShapes,
            typography = typography(Store.fontScale.coerceIn(0.85f, 1.35f)),
            content = content,
        )
    }
}
