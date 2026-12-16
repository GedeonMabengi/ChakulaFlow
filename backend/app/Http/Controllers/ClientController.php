<?php

namespace App\Http\Controllers;

use App\Services\CinetPay;
use App\Services\OrderEngine;
use App\Services\Settings;
use App\Services\Views;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ClientController extends Controller
{
    public function categories()
    {
        return DB::table('categories')->orderBy('position')->orderBy('id')->get(['id', 'name', 'position']);
    }

    public function menu(Request $request): array
    {
        $user = $request->user();
        $favorites = $user ? DB::table('favorites')->where('user_id', $user->id)->pluck('item_id')->all() : [];
        $items = DB::table('items as i')->join('categories as c', 'c.id', '=', 'i.category_id')
            ->where('i.deleted', false)->orderBy('c.position')->orderBy('i.position')->orderBy('i.id')->get(['i.*']);

        return ['categories' => $this->categories(), 'items' => $items->map(fn ($i) => Views::item($i, $user ? in_array($i->id, $favorites) : null))->all()];
    }

    public function favorite(Request $request, int $id): array
    {
        if (! DB::table('items')->where('id', $id)->where('deleted', false)->exists()) {
            abort(404, 'Article introuvable.');
        }

        return DB::transaction(function () use ($request, $id) {
            $request->user()->newQuery()->whereKey($request->user()->id)->lockForUpdate()->first();
            $query = DB::table('favorites')->where('user_id', $request->user()->id)->where('item_id', $id);
            if ($query->exists()) {
                $query->delete();

                return ['favorite' => false];
            }
            DB::table('favorites')->insert(['user_id' => $request->user()->id, 'item_id' => $id]);

            return ['favorite' => true];
        });
    }

    public function tables(): array
    {
        return Views::tables(true);
    }

    public function table(string $token): array
    {
        return collect($this->tables())->firstWhere('qrToken', $token) ?? abort(404, 'Table inconnue.');
    }

    private function byCode(string $code): object
    {
        if (! preg_match('/^[A-Za-z0-9_-]{10,64}$/', $code)) {
            abort(404, 'Commande introuvable.');
        }

        return DB::table('orders')->where('code', $code)->first() ?? abort(404, 'Commande introuvable.');
    }

    public function create(Request $request)
    {
        $user = $request->user();
        $id = OrderEngine::createOrder($request->only(['items', 'tableNumber', 'note']), customer: $user?->role === 'client' ? $user : null);

        return response()->json(Views::order($id), 201);
    }

    public function show(Request $request, string $code, CinetPay $cinetpay): array
    {
        $order = $this->byCode($code);
        if ($order->status === 'pending_payment' && Settings::cinetpayConfigured()) {
            $payment = DB::table('payments')->where('order_id', $order->id)->where('provider', 'cinetpay')->where('status', 'pending')->orderByDesc('id')->first();
            if ($payment) {
                $cinetpay->verify($payment->id);
            }
        }

        return Views::order($order->id, $request->user()?->role);
    }

    public function pay(Request $request, string $code, CinetPay $cinetpay)
    {
        $order = $this->byCode($code);
        if (Settings::cinetpayConfigured()) {
            $cinetpay->ensureConfigured();
            $cinetpay->amount($order->total, Settings::get()['currencyCode']);
        }
        $id = OrderEngine::startOnlinePayment($order->code, $request->input('method'));
        $checkoutUrl = Settings::cinetpayConfigured() ? $cinetpay->checkout($id) : null;

        return response()->json(['paymentId' => $id, 'checkoutUrl' => $checkoutUrl], 201);
    }

    public function changeTable(Request $request, string $code): array
    {
        $order = $this->byCode($code);
        $user = $request->user();
        OrderEngine::changeTable($order->id, $request->input('tableNumber'), $user?->role === 'client' ? $user : null);

        return Views::order($order->id, $user?->role);
    }

    public function invoice(string $code): array
    {
        $order = $this->byCode($code);
        $invoice = Views::invoiceQuery()->where('i.order_id', $order->id)->first() ?? abort(404, 'La facture est disponible après le paiement.');

        return Views::invoiceDoc($invoice);
    }

    public function myOrders(Request $request): array
    {
        return Views::orders(DB::table('orders')->where('customer_id', $request->user()->id)->orderByDesc('created_at')->orderByDesc('id')->limit(100)->get());
    }

    private function onlinePayment(int $id): object
    {
        $payment = DB::table('payments')->find($id) ?? abort(404, 'Paiement introuvable.');
        if ($payment->provider !== 'cinetpay') {
            abort(409, "Ce paiement n'est pas un paiement en ligne.");
        }

        return $payment;
    }

    public function simulate(Request $request, int $id): array
    {
        if (Settings::cinetpayConfigured()) {
            abort(403, 'Simulation désactivée : CinetPay est configuré.');
        }
        $outcome = $request->input('outcome');
        if (! in_array($outcome, ['success', 'failed'], true)) {
            abort(400, 'Résultat de simulation invalide.');
        }

        return DB::transaction(function () use ($id, $outcome) {
            DB::table('payments')->where('id', $id)->lockForUpdate()->first();
            $payment = $this->onlinePayment($id);
            if ($payment->status !== 'pending') {
                abort(409, "Ce paiement n'est plus en attente.");
            }
            if ($outcome === 'success') {
                OrderEngine::confirmPayment($id);
            } else {
                OrderEngine::failPayment($id);
            }

            return Views::order($payment->order_id);
        });
    }

    public function cancelPayment(int $id): array
    {
        $payment = $this->onlinePayment($id);
        OrderEngine::failPayment($id, 'cancelled');

        return Views::order($payment->order_id);
    }
}
