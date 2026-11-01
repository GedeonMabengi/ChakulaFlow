package com.paterlabs.chakulaflow.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

val YellowChakula = Color(0xFFEFFF00)
val PinkChakula = Color(0xFFFF006E)
val BlackChakula = Color(0xFF0B0C0F)

private val LightColorScheme = lightColorScheme(
    primary = YellowChakula,
    secondary = PinkChakula,
    background = Color.White,
    surface = Color.White,
    onPrimary = BlackChakula,
    onSecondary = Color.White,
    onBackground = BlackChakula,
    onSurface = BlackChakula,
)

@Composable
fun ChakulaFlowTheme(
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = LightColorScheme,
        content = content
    )
}
