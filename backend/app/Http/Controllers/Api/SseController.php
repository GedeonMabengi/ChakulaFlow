<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\OrderItem;
use Illuminate\Http\Request;
use Illuminate\Http\StreamedResponse;

class SseController extends Controller
{
    public function orderStream(Request $request, string $orderNumber)
    {
        $order = Order::where('order_number', $orderNumber)->firstOrFail();

        return new StreamedResponse(function () use ($order) {
            header('Content-Type: text/event-stream');
            header('Cache-Control: no-cache');
            header('Connection: keep-alive');
            header('X-Accel-Buffering: no');

            $lastCheck = now();
            $attempts = 0;
            $maxAttempts = 180; // ~3 minutes

            while ($attempts < $maxAttempts) {
                $order->refresh();
                $items = $order->items()->get();

                $data = [
                    'order' => [
                        'id' => $order->id,
                        'status' => $order->status,
                        'updated_at' => $order->updated_at->toIso8601String(),
                    ],
                    'items' => $items->map(fn($i) => [
                        'id' => $i->id,
                        'status' => $i->status,
                        'started_at' => $i->started_at,
                        'completed_at' => $i->completed_at,
                        'preparation_time_actual' => $i->preparation_time_actual,
                    ]),
                ];

                echo "event: order-update\n";
                echo "data: " . json_encode($data) . "\n\n";
                ob_flush();
                flush();

                sleep(3);
                $attempts++;
            }
        }, 200, [
            'Content-Type' => 'text/event-stream',
            'Cache-Control' => 'no-cache',
            'Connection' => 'keep-alive',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    public function kitchenStream(Request $request)
    {
        $restaurantId = auth()->user()?->restaurant_id;
        if (!$restaurantId) {
            abort(403);
        }

        return new StreamedResponse(function () use ($restaurantId) {
            header('Content-Type: text/event-stream');
            header('Cache-Control: no-cache');
            header('Connection: keep-alive');
            header('X-Accel-Buffering: no');

            $attempts = 0;
            $maxAttempts = 600; // ~10 minutes

            while ($attempts < $maxAttempts) {
                $orders = Order::where('restaurant_id', $restaurantId)
                    ->whereNotIn('status', ['completed', 'cancelled'])
                    ->with(['items.dish', 'table'])
                    ->orderBy('created_at', 'asc')
                    ->get();

                $data = [
                    'count' => $orders->count(),
                    'orders' => $orders,
                    'timestamp' => now()->toIso8601String(),
                ];

                echo "event: kitchen-update\n";
                echo "data: " . json_encode($data) . "\n\n";
                ob_flush();
                flush();

                sleep(3);
                $attempts++;
            }
        }, 200, [
            'Content-Type' => 'text/event-stream',
            'Cache-Control' => 'no-cache',
            'Connection' => 'keep-alive',
            'X-Accel-Buffering' => 'no',
        ]);
    }
}
