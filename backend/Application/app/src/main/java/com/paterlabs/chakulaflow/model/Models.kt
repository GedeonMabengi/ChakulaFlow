package com.paterlabs.chakulaflow.model

data class Category(
    val id: Int,
    val name: String,
    val dishes: List<Dish>
)

data class Dish(
    val id: Int,
    val name: String,
    val description: String,
    val price: Double,
    val preparationTime: Int,
    val imagePath: String?
)

data class Restaurant(
    val id: Int,
    val name: String,
    val currency: String
)

data class Table(
    val id: Int,
    val number: String,
    val qrCodeToken: String
)
