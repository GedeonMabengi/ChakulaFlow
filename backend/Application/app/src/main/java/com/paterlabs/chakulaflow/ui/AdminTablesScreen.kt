package com.paterlabs.chakulaflow.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.paterlabs.chakulaflow.ui.components.ChakulaBadge
import com.paterlabs.chakulaflow.ui.components.ChakulaCard

data class TableStats(
    val id: Int,
    val number: String,
    val capacity: Int,
    val ordersCount: Int,
    val isActive: Boolean
)

@Composable
fun AdminTablesScreen(tables: List<TableStats>) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.White)
            .padding(16.dp)
    ) {
        Text(
            text = "Tables & QR",
            fontSize = 32.sp,
            fontWeight = FontWeight.Black,
            color = Color(0xFF0B0C0F),
            modifier = Modifier.padding(bottom = 24.dp)
        )

        LazyVerticalGrid(
            columns = GridCells.Fixed(2),
            horizontalArrangement = Arrangement.spacedBy(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
            modifier = Modifier.fillMaxSize()
        ) {
            items(tables) { table ->
                ChakulaCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(
                            text = "T${table.number}",
                            fontSize = 20.sp,
                            fontWeight = FontWeight.Black
                        )
                        ChakulaBadge(
                            text = if (table.isActive) "Active" else "Off",
                            backgroundColor = if (table.isActive) Color(0xFF39FF14) else Color(0xFFE5E5E5)
                        )
                    }
                    
                    Spacer(modifier = Modifier.height(8.dp))
                    
                    Text(
                        text = "${table.capacity} places",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF888888)
                    )
                    
                    Text(
                        text = "${table.ordersCount} cmds",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF888888)
                    )
                }
            }
        }
    }
}
