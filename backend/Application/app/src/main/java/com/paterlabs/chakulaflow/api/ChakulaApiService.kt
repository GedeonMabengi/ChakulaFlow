package com.paterlabs.chakulaflow.api

import com.paterlabs.chakulaflow.model.*
import retrofit2.Response
import retrofit2.http.*

interface ChakulaApiService {
    
    // Auth & Kitchen
    @GET("api/kitchen/orders")
    suspend fun getKitchenOrders(): Response<List<Order>>

    @PUT("api/kitchen/items/{itemId}/status")
    suspend fun updateItemStatus(
        @Path("itemId") itemId: Int,
        @Body status: StatusUpdateRequest
    ): Response<Unit>

    // Admin/Owner
    @GET("api/admin/stats/today")
    suspend fun getTodayStats(): Response<TodayStats>

    @POST("api/admin/dishes/{dishId}/toggle-availability")
    suspend fun toggleDishAvailability(
        @Path("dishId") dishId: Int
    ): Response<Unit>
}

data class StatusUpdateRequest(val status: String)

data class TodayStats(
    val totalSales: Double,
    val orderCount: Int,
    val topDishName: String
)

data class Order(
    val id: Int,
    val order_number: String,
    val table_number: String,
    val status: String,
    val items: List<OrderItem>,
    val created_at: String
)

data class OrderItem(
    val id: Int,
    val dish_name: String,
    val quantity: Int,
    val status: String,
    val notes: String?,
    val estimated_time: Int
)
