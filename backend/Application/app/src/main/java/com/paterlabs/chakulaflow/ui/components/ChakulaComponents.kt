package com.paterlabs.chakulaflow.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

@Composable
fun ChakulaCard(
    modifier: Modifier = Modifier,
    backgroundColor: Color = Color.White,
    content: @Composable ColumnScope.() -> Unit
) {
    Box(modifier = modifier.padding(bottom = 8.dp, end = 8.dp)) {
        // Shadow effect (The "Neo-Brutalism" look)
        Box(
            modifier = Modifier
                .matchParentSize()
                .offset(x = 8.dp, y = 8.dp)
                .background(Color(0xFF0B0C0F), RoundedCornerShape(24.dp))
        )
        // Main Card
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .background(backgroundColor, RoundedCornerShape(24.dp))
                .border(3.dp, Color(0xFF0B0C0F), RoundedCornerShape(24.dp))
                .padding(20.dp),
            content = content
        )
    }
}

@Composable
fun ChakulaBadge(
    text: String,
    backgroundColor: Color = Color(0xFF39FF14)
) {
    Box(
        modifier = Modifier
            .background(backgroundColor, RoundedCornerShape(50))
            .border(2.dp, Color(0xFF0B0C0F), RoundedCornerShape(50))
            .padding(horizontal = 12.dp, vertical = 4.dp)
    ) {
        Text(
            text = text,
            fontSize = 12.sp,
            fontWeight = FontWeight.Black,
            color = Color(0xFF0B0C0F)
        )
    }
}
