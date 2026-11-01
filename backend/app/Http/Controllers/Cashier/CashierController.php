<?php

namespace App\Http\Controllers\Cashier;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\Payment;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class CashierController extends Controller
{
    public function index(Request $request)
    {
        $restaurantId = auth()->user()->restaurant_id;

        $orders = Order::with(['table', 'items.dish', 'payments'])
            ->forRestaurant($restaurantId)
            ->whereIn('status', ['ready', 'served'])
            ->orderBy('updated_at', 'desc')
            ->get()
            ->map(function ($order) {
                $order->paid_amount = (float) $order->payments()->completed()->sum('amount');
                $order->remaining = max(0, $order->total_amount - $order->paid_amount);
                $order->is_fully_paid = $order->remaining <= 0.01;
                return $order;
            })
            ->filter(fn ($o) => !$o->is_fully_paid)
            ->values();

        $todayTotal = Payment::whereHas('order', function ($q) use ($restaurantId) {
            $q->forRestaurant($restaurantId);
        })->completed()->whereDate('created_at', today())->sum('amount');

        return Inertia::render('Cashier/Dashboard', [
            'orders' => $orders,
            'todayTotal' => (float) $todayTotal,
            'pendingCount' => $orders->count(),
        ]);
    }

    public function show(Order $order)
    {
        $this->authorizeAccess($order);

        $order->load(['table', 'items.dish', 'payments']);
        $paidAmount = (float) $order->payments()->completed()->sum('amount');
        $remaining = max(0, $order->total_amount - $paidAmount);

        return Inertia::render('Cashier/Pay', [
            'order' => $order,
            'paidAmount' => $paidAmount,
            'remaining' => $remaining,
        ]);
    }

    public function pay(Request $request, Order $order)
    {
        $this->authorizeAccess($order);

        $validated = $request->validate([
            'amount' => 'required|numeric|min:0.01',
            'method' => 'required|in:cash,mobile_money,card,bank_transfer',
            'reference' => 'nullable|string|max:255',
        ]);

        $paidAmount = $order->payments()->completed()->sum('amount');
        $remaining = max(0, $order->total_amount - $paidAmount);

        if ($validated['amount'] > $remaining + 0.01) {
            return back()->with('error', 'Le montant dépasse le reste dû.');
        }

        DB::transaction(function () use ($order, $validated) {
            Payment::create([
                'order_id' => $order->id,
                'amount' => $validated['amount'],
                'method' => $validated['method'],
                'status' => 'completed',
                'reference' => $validated['reference'],
                'paid_at' => now(),
            ]);

            $newPaid = $order->payments()->completed()->sum('amount');
            if ($newPaid >= $order->total_amount - 0.01) {
                $order->update(['status' => 'completed', 'completed_at' => now()]);
            }
        });

        return redirect()->route('cashier.index')->with('success', 'Paiement enregistré !');
    }

    private function authorizeAccess(Order $order): void
    {
        if ($order->restaurant_id !== auth()->user()->restaurant_id) {
            abort(403);
        }
    }
}
