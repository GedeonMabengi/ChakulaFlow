package com.paterlabs.chakulaflow.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.paterlabs.chakulaflow.api.Order
import com.paterlabs.chakulaflow.api.OrderItem

@Composable
fun KitchenDashboardScreen(orders: List<Order>, onStatusUpdate: (Int, String) -> Unit) {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0B0C0F)) // Fond noir Chakula
            .padding(16.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "CUISINE",
                color = Color(0xFFEFFF00),
                fontSize = 32.sp,
                fontWeight = FontWeight.Black
            )
            Surface(
                color = Color(0xFFEFFF00),
                shape = RoundedCornerShape(12.dp)
            ) {
                Text(
                    text = "${orders.size} COMMANDES",
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                    fontWeight = FontWeight.Bold,
                    color = Color.Black
                )
            }
        }

        Spacer(modifier = Modifier.height(24.dp))

        LazyColumn(verticalArrangement = Arrangement.spacedBy(16.dp)) {
            items(orders) { order ->
                OrderCard(order, onStatusUpdate)
            }
        }
    }
}

@Composable
fun OrderCard(order: Order, onStatusUpdate: (Int, String) -> Unit) {
    Card(
        colors = CardDefaults.cardColors(containerColor = Color(0xFF181A20)),
        border = borderStroke(),
        shape = RoundedCornerShape(24.dp)
    ) {
        Column(modifier = Modifier.padding(20.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Text(
                    text = order.order_number,
                    color = Color(0xFFEFFF00),
                    fontSize = 24.sp,
                    fontWeight = FontWeight.Black
                )
                Text(
                    text = "TABLE ${order.table_number}",
                    color = Color.White,
                    fontWeight = FontWeight.Bold
                )
            }

            Spacer(modifier = Modifier.height(16.dp))

            order.items.forEach { item ->
                ItemRow(item, onStatusUpdate)
                Spacer(modifier = Modifier.height(8.dp))
            }
        }
    }
}

@Composable
fun ItemRow(item: OrderItem, onStatusUpdate: (Int, String) -> Unit) {
    Surface(
        color = Color(0xFF0B0C0F),
        shape = RoundedCornerShape(16.dp),
        modifier = Modifier.fillMaxWidth().border(1.dp, Color(0xFF333333), RoundedCornerShape(16.dp))
    ) {
        Row(
            modifier = Modifier.padding(12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "${item.quantity}x ${item.dish_name}",
                    color = Color.White,
                    fontWeight = FontWeight.Bold,
                    fontSize = 18.sp
                )
                if (item.notes != null) {
                    Text(text = "📝 ${item.notes}", color = Color(0xFFEFFF00), fontSize = 14.sp)
                }
            }

            // BOUTONS GÉANTS POUR LE CUISINIER
            when (item.status) {
                "pending" -> Button(
                    onClick = { onStatusUpdate(item.id, "preparing") },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFEFFF00)),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text("PRÉPARER", color = Color.Black, fontWeight = FontWeight.Black)
                }
                "preparing" -> Button(
                    onClick = { onStatusUpdate(item.id, "ready") },
                    colors = ButtonDefaults.buttonColors(containerColor = Color(0xFF39FF14)),
                    shape = RoundedCornerShape(12.dp)
                ) {
                    Text("PRÊT !", color = Color.Black, fontWeight = FontWeight.Black)
                }
                else -> Text("OK ✅", color = Color.Gray, fontWeight = FontWeight.Bold)
            }
        }
    }
}

@Composable
fun borderStroke() = androidx.compose.foundation.BorderStroke(3.dp, Color(0xFF2A2D36))
