<?php

namespace App\Http\Controllers\Client;

use App\Http\Controllers\Controller;
use App\Models\Dish;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\RestaurantTable;
use Illuminate\Http\Request;
use Inertia\Inertia;

class OrderController extends Controller
{
    public function cart(Request $request, string $token)
    {
        $table = RestaurantTable::where('qr_code_token', $token)
            ->where('is_active', true)
            ->firstOrFail();

        return Inertia::render('Client/Cart', [
            'table' => $table->only('id', 'number', 'qr_code_token'),
        ]);
    }

    public function store(Request $request, string $token)
    {
        $table = RestaurantTable::where('qr_code_token', $token)
            ->where('is_active', true)
            ->firstOrFail();

        $validated = $request->validate([
            'items' => 'required|array|min:1',
            'items.*.dish_id' => 'required|exists:dishes,id',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.notes' => 'nullable|string|max:255',
            'type' => 'required|in:dine_in,takeaway,delivery',
            'notes' => 'nullable|string|max:500',
        ]);

        $order = Order::create([
            'restaurant_id' => $table->restaurant_id,
            'restaurant_table_id' => $table->id,
            'type' => $validated['type'],
            'status' => 'pending',
            'notes' => $validated['notes'] ?? null,
        ]);

        foreach ($validated['items'] as $item) {
            $dish = Dish::findOrFail($item['dish_id']);
            OrderItem::create([
                'order_id' => $order->id,
                'dish_id' => $dish->id,
                'dish_name_snapshot' => $dish->name,
                'quantity' => $item['quantity'],
                'unit_price' => $dish->price,
                'total_price' => $dish->price * $item['quantity'],
                'notes' => $item['notes'] ?? null,
                'preparation_time_estimated' => $dish->preparation_time,
            ]);
        }

        $order->recalculateTotals();

        return redirect()->route('client.order.track', ['order' => $order->order_number]);
    }

    public function track(Request $request, string $orderNumber)
    {
        $order = Order::where('order_number', $orderNumber)
            ->with(['items.dish', 'table', 'restaurant'])
            ->firstOrFail();

        return Inertia::render('Client/OrderTrack', [
            'order' => $order,
        ]);
    }

    public function payment(Request $request, string $orderNumber)
    {
        $order = Order::where('order_number', $orderNumber)
            ->with(['items', 'restaurant'])
            ->firstOrFail();

        return Inertia::render('Client/Payment', [
            'order' => $order,
        ]);
    }

    public function processPayment(Request $request, string $orderNumber)
    {
        $order = Order::where('order_number', $orderNumber)->firstOrFail();

        $validated = $request->validate([
            'method' => 'required|string',
            'provider' => 'required|string',
            'phone' => 'nullable|string',
        ]);

        // Simulating Mobile Money API Call
        \App\Models\Payment::create([
            'order_id' => $order->id,
            'amount' => $order->total_amount,
            'method' => $validated['provider'],
            'status' => 'completed', // In real life, this would be 'pending' until callback
            'paid_at' => now(),
        ]);

        if ($order->isPaid()) {
            $order->update(['status' => 'completed', 'completed_at' => now()]);
        }

        return redirect()->route('client.order.invoice', ['orderNumber' => $order->order_number]);
    }

    public function invoice(Request $request, string $orderNumber)
    {
        $order = Order::where('order_number', $orderNumber)
            ->with(['items', 'restaurant', 'invoice', 'payments'])
            ->firstOrFail();

        return Inertia::render('Client/Invoice', [
            'order' => $order,
        ]);
    }
}
