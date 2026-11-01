<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Dish;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\RestaurantTable;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $restaurantId = auth()->user()->restaurant_id;
        $today = Carbon::today();

        $todaySales = Order::where('restaurant_id', $restaurantId)
            ->whereDate('created_at', $today)
            ->where('status', 'completed')
            ->sum('total_amount');

        $todayOrders = Order::where('restaurant_id', $restaurantId)
            ->whereDate('created_at', $today)
            ->count();

        $topDish = OrderItem::selectRaw('dish_name_snapshot, SUM(quantity) as total_qty')
            ->whereHas('order', fn($q) => $q->where('restaurant_id', $restaurantId)->whereDate('created_at', $today))
            ->groupBy('dish_name_snapshot')
            ->orderByDesc('total_qty')
            ->first();

        $avgPrepTime = OrderItem::whereHas('order', fn($q) => $q->where('restaurant_id', $restaurantId))
            ->whereNotNull('preparation_time_actual')
            ->avg('preparation_time_actual');

        $recentOrders = Order::where('restaurant_id', $restaurantId)
            ->with('table')
            ->latest()
            ->limit(5)
            ->get();

        $weeklySales = collect(range(6, 0))->map(function ($days) use ($restaurantId) {
            $date = Carbon::today()->subDays($days);
            return [
                'date' => $date->format('d/m'),
                'amount' => Order::where('restaurant_id', $restaurantId)
                    ->whereDate('created_at', $date)
                    ->where('status', 'completed')
                    ->sum('total_amount'),
            ];
        });

        return Inertia::render('Admin/Dashboard', [
            'stats' => [
                'today_sales' => $todaySales,
                'today_orders' => $todayOrders,
                'top_dish' => $topDish?->dish_name_snapshot ?? '-',
                'avg_prep_time' => round($avgPrepTime ?? 0, 1),
            ],
            'recentOrders' => $recentOrders,
            'weeklySales' => $weeklySales,
        ]);
    }
}
