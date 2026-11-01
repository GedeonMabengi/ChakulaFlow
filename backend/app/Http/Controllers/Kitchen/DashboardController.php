<?php

namespace App\Http\Controllers\Kitchen;

use App\Http\Controllers\Controller;
use App\Models\Order;
use Illuminate\Http\Request;
use Inertia\Inertia;

class DashboardController extends Controller
{
    public function index(Request $request)
    {
        $restaurantId = auth()->user()->restaurant_id;

        $activeOrders = Order::where('restaurant_id', $restaurantId)
            ->whereNotIn('status', ['completed', 'cancelled'])
            ->with(['items.dish', 'table'])
            ->orderBy('created_at', 'asc')
            ->get();

        return Inertia::render('Kitchen/Dashboard', [
            'orders' => $activeOrders,
        ]);
    }

    public function history(Request $request)
    {
        $restaurantId = auth()->user()->restaurant_id;

        $orders = Order::where('restaurant_id', $restaurantId)
            ->with(['items', 'table'])
            ->latest()
            ->paginate(50);

        return Inertia::render('Kitchen/History', [
            'orders' => $orders,
        ]);
    }

    public function updateItem(Request $request, \App\Models\OrderItem $orderItem)
    {
        $validated = $request->validate(['status' => 'required|in:pending,preparing,ready,served']);

        if ($validated['status'] === 'preparing') {
            $orderItem->markAsPreparing();
        } elseif ($validated['status'] === 'ready') {
            $orderItem->markAsReady();
        } elseif ($validated['status'] === 'served') {
            $orderItem->markAsServed();
        } else {
            $orderItem->update(['status' => $validated['status']]);
        }

        // Update parent order status if all items ready
        $order = $orderItem->order;
        if ($order->items()->whereNotIn('status', ['ready', 'served'])->count() === 0) {
            $order->update(['status' => 'ready']);
        } elseif ($order->items()->where('status', 'preparing')->count() > 0) {
            $order->update(['status' => 'preparing']);
        }

        return back();
    }
}
