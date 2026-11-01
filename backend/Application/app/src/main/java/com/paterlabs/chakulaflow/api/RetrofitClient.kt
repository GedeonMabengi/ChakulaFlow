package com.paterlabs.chakulaflow.api

import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory

object RetrofitClient {
    private const val BASE_URL = "https://votre-url-api.com/" // À remplacer par l'URL de ton backend

    val instance: ChakulaApiService by lazy {
        val retrofit = Retrofit.Builder()
            .baseUrl(BASE_URL)
            .addConverterFactory(GsonConverterFactory.create())
            .build()

        retrofit.create(ChakulaApiService::class.java)
    }
}
