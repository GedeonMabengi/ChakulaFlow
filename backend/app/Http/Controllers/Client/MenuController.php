<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Category;
use App\Models\Dish;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use Illuminate\Http\Request;
use Inertia\Inertia;

class MenuController extends Controller
{
    public function index(Request $request, string $token)
    {
        $table = RestaurantTable::where('qr_code_token', $token)
            ->where('is_active', true)
            ->with('restaurant')
            ->firstOrFail();

        $restaurant = $table->restaurant;

        $categories = Category::where('restaurant_id', $restaurant->id)
            ->where('is_active', true)
            ->ordered()
            ->with(['dishes' => fn($q) => $q->where('is_available', true)->ordered()])
            ->get();

        return Inertia::render('Client/Menu', [
            'restaurant' => $restaurant->only('id', 'name', 'logo_path', 'currency', 'tax_rate'),
            'table' => $table->only('id', 'number', 'qr_code_token'),
            'categories' => $categories,
        ]);
    }

    public function show(Request $request, string $token, Dish $dish)
    {
        $table = RestaurantTable::where('qr_code_token', $token)
            ->where('is_active', true)
            ->firstOrFail();

        return Inertia::render('Client/DishDetail', [
            'table' => $table->only('id', 'number', 'qr_code_token'),
            'dish' => $dish->load('category'),
        ]);
    }
}
