package com.gitappstore.nativeapp.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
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

private val AppTypography = Typography(
    displaySmall = TextStyle(fontSize = 34.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.5).sp),
    headlineMedium = TextStyle(fontSize = 26.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.3).sp),
    headlineSmall = TextStyle(fontSize = 22.sp, fontWeight = FontWeight.SemiBold),
    titleLarge = TextStyle(fontSize = 19.sp, fontWeight = FontWeight.SemiBold),
    titleMedium = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.SemiBold),
    bodyLarge = TextStyle(fontSize = 15.sp, lineHeight = 22.sp),
    bodyMedium = TextStyle(fontSize = 13.5.sp, lineHeight = 19.sp),
    labelLarge = TextStyle(fontSize = 14.sp, fontWeight = FontWeight.SemiBold),
    labelMedium = TextStyle(fontSize = 12.sp, fontWeight = FontWeight.Medium),
)

@Composable
fun GitTheme(dark: Boolean = Store.dark || isSystemInDarkTheme(), content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = if (dark) Dark else Light,
        shapes = AppShapes,
        typography = AppTypography,
        content = content,
    )
}
