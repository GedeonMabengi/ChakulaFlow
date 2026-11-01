<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\OrderItem;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Inertia\Inertia;

class ReportController extends Controller
{
    public function index(Request $request)
    {
        $restaurantId = auth()->user()->restaurant_id;
        $range = $request->get('range', 'today');

        $dates = match ($range) {
            'today' => [Carbon::today(), Carbon::today()->endOfDay()],
            'yesterday' => [Carbon::yesterday()->startOfDay(), Carbon::yesterday()->endOfDay()],
            'week' => [Carbon::now()->startOfWeek(), Carbon::now()->endOfWeek()],
            'month' => [Carbon::now()->startOfMonth(), Carbon::now()->endOfMonth()],
            default => [Carbon::parse($request->get('from')), Carbon::parse($request->get('to'))],
        };

        $orders = Order::where('restaurant_id', $restaurantId)
            ->whereBetween('created_at', $dates)
            ->with(['items', 'table', 'payments'])
            ->latest()
            ->get();

        $topDishes = OrderItem::selectRaw('dish_name_snapshot, SUM(quantity) as qty, SUM(total_price) as revenue')
            ->whereHas('order', fn($q) => $q->where('restaurant_id', $restaurantId)->whereBetween('created_at', $dates))
            ->groupBy('dish_name_snapshot')
            ->orderByDesc('qty')
            ->limit(10)
            ->get();

        $paymentMethods = $orders->flatMap->payments->groupBy('method')->map->count();

        return Inertia::render('Admin/Reports', [
            'range' => $range,
            'orders' => $orders,
            'summary' => [
                'total_sales' => $orders->where('status', 'completed')->sum('total_amount'),
                'total_orders' => $orders->count(),
                'avg_order' => $orders->where('status', 'completed')->avg('total_amount') ?? 0,
            ],
            'topDishes' => $topDishes,
            'paymentMethods' => $paymentMethods,
        ]);
    }
}
