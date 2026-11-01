<?php

namespace App\Services;

use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/** Formes JSON du contrat `mobile/src/lib/types.ts` (camelCase, centimes, ISO UTC). */
class Views
{
    public static function iso(mixed $v): ?string
    {
        return $v === null ? null : CarbonImmutable::parse($v, 'UTC')->utc()->format('Y-m-d\TH:i:s.v\Z');
    }

    public static function user(object $u): array
    {
        return [
            'id' => (int) $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'phone' => $u->phone,
            'role' => $u->role,
            'active' => (bool) $u->active,
            'createdAt' => self::iso($u->created_at),
        ];
    }

    public static function item(object $it, ?bool $favorite = null): array
    {
        return [
            'id' => (int) $it->id,
            'categoryId' => (int) $it->category_id,
            'name' => $it->name,
            'description' => $it->description,
            'price' => (int) $it->price,
            'promoPrice' => $it->promo_price === null ? null : (int) $it->promo_price,
            'imageUrl' => $it->image_url,
            'available' => (bool) $it->available,
            'stock' => (int) $it->stock,
            'alertThreshold' => (int) $it->alert_threshold,
            'prepMinutes' => $it->prep_minutes === null ? null : (int) $it->prep_minutes,
            'position' => (int) $it->position,
            ...($favorite === null ? [] : ['favorite' => $favorite]),
        ];
    }

    /** Un serveur ne voit jamais la référence de transaction. */
    public static function paymentSummary(object $p, ?string $role = null): array
    {
        return [
            'id' => (int) $p->id,
            'method' => $p->method,
            'provider' => $p->provider,
            'status' => $p->status,
            'amount' => (int) $p->amount,
            'reference' => $role === 'waiter' ? null : $p->reference,
        ];
    }

    /** `$p` doit porter `order_number` (jointure orders). */
    public static function payment(object $p): array
    {
        return [
            ...self::paymentSummary($p),
            'orderId' => (int) $p->order_id,
            'orderNumber' => (int) $p->order_number,
            'amountReceived' => $p->amount_received === null ? null : (int) $p->amount_received,
            'change' => $p->change_due === null ? null : (int) $p->change_due,
            'createdAt' => self::iso($p->created_at),
        ];
    }

    /** `$i` doit porter `order_number`. */
    public static function invoice(object $i): array
    {
        return [
            'id' => (int) $i->id,
            'number' => $i->number,
            'orderId' => (int) $i->order_id,
            'orderNumber' => (int) $i->order_number,
            'total' => (int) $i->total,
            'createdAt' => self::iso($i->created_at),
        ];
    }

    public static function invoiceQuery()
    {
        return DB::table('invoices as i')->join('orders as o', 'o.id', '=', 'i.order_id')->select('i.*', 'o.number as order_number');
    }

    public static function invoiceDoc(object $invoice): array
    {
        $s = Settings::get();

        return [
            'invoice' => self::invoice($invoice),
            'order' => self::order($invoice->order_id),
            'restaurant' => [...Settings::public($s), 'address' => $s['address'], 'phone' => $s['phone'], 'email' => $s['email']],
        ];
    }

    public static function orderRow(int $id): object
    {
        return DB::table('orders')->find($id) ?? abort(404, 'Commande introuvable.');
    }

    public static function order(int|object $o, ?string $role = null): array
    {
        return self::orders([is_object($o) ? $o : self::orderRow($o)], $role)[0];
    }

    /** Vues complètes d'une liste de commandes, en 4 requêtes groupées quel que soit le nombre de commandes. */
    public static function orders(iterable $rows, ?string $role = null): array
    {
        $rows = collect($rows);
        if ($rows->isEmpty()) {
            return [];
        }
        $ids = $rows->pluck('id');
        $items = DB::table('order_items as oi')->leftJoin('items as i', 'i.id', '=', 'oi.item_id')
            ->whereIn('oi.order_id', $ids)->orderBy('oi.id')->get(['oi.*', 'i.image_url'])->groupBy('order_id');
        $payments = DB::table('payments')->whereIn('order_id', $ids)->orderByDesc('id')->get()->groupBy('order_id');
        $events = DB::table('order_events')->whereIn('order_id', $ids)->orderBy('at')->orderBy('id')->get()->groupBy('order_id');
        $waiters = DB::table('users')->whereIn('id', $rows->pluck('waiter_id')->filter()->unique())->pluck('name', 'id');

        return $rows->map(function (object $o) use ($items, $payments, $events, $waiters, $role) {
            /** @var Collection $ps */
            $ps = $payments->get($o->id, collect());
            // Le dernier paiement réussi, sinon le plus récent.
            $p = $ps->firstWhere('status', 'success') ?? $ps->first();

            return [
                'id' => (int) $o->id,
                'number' => (int) $o->number,
                'code' => $o->code,
                'source' => $o->source,
                'status' => $o->status,
                'tableNumber' => (int) $o->table_number,
                'customerId' => $o->customer_id === null ? null : (int) $o->customer_id,
                'customerName' => $o->customer_name,
                'customerPhone' => $o->customer_phone,
                'waiterId' => $o->waiter_id === null ? null : (int) $o->waiter_id,
                'waiterName' => $o->waiter_id ? ($waiters[$o->waiter_id] ?? null) : null,
                'note' => $o->note,
                'items' => $items->get($o->id, collect())->map(fn ($i) => [
                    'id' => (int) $i->id,
                    'itemId' => (int) $i->item_id,
                    'name' => $i->name,
                    'imageUrl' => $i->image_url,
                    'unitPrice' => (int) $i->unit_price,
                    'quantity' => (int) $i->quantity,
                    'total' => (int) $i->total,
                    'issue' => $i->issue,
                ])->values()->all(),
                'subtotal' => (int) $o->subtotal,
                'vatRate' => (float) $o->vat_rate,
                'vat' => (int) $o->vat,
                'discount' => (int) $o->discount,
                'total' => (int) $o->total,
                'payment' => $p ? self::paymentSummary($p, $role) : null,
                'events' => $events->get($o->id, collect())->map(fn ($e) => [
                    'id' => (int) $e->id,
                    'type' => $e->type,
                    'label' => $e->label,
                    'at' => self::iso($e->at),
                    'userName' => $e->user_name,
                ])->values()->all(),
                'createdAt' => self::iso($o->created_at),
                'paidAt' => self::iso($o->paid_at),
                'startedAt' => self::iso($o->started_at),
                'readyAt' => self::iso($o->ready_at),
                'servedAt' => self::iso($o->served_at),
                'cancelledAt' => self::iso($o->cancelled_at),
            ];
        })->all();
    }

    /** Vue cuisine : ni client, ni prix, ni paiement. */
    public static function kitchenOrders(iterable $rows): array
    {
        $rows = collect($rows);
        $items = DB::table('order_items')->whereIn('order_id', $rows->pluck('id'))->orderBy('id')
            ->get(['id', 'order_id', 'name', 'quantity', 'issue'])->groupBy('order_id');

        return $rows->map(fn (object $o) => [
            'id' => (int) $o->id,
            'number' => (int) $o->number,
            'status' => $o->status,
            'tableNumber' => (int) $o->table_number,
            'source' => $o->source,
            'note' => $o->note,
            'items' => $items->get($o->id, collect())->map(fn ($i) => [
                'id' => (int) $i->id, 'name' => $i->name, 'quantity' => (int) $i->quantity, 'issue' => $i->issue,
            ])->values()->all(),
            'paidAt' => self::iso($o->paid_at),
            'startedAt' => self::iso($o->started_at),
            'readyAt' => self::iso($o->ready_at),
        ])->all();
    }

    /** Tables + état calculé (free < occupied < ordering < ready). Une table n'identifie jamais un client. */
    public static function tables(bool $onlyActive): array
    {
        $recent = now()->subMinutes(45);
        $rows = DB::table('orders')
            ->whereIn('status', ['received', 'preparing', 'ready'])
            ->orWhere(fn ($q) => $q->where('status', 'pending_payment')->where('created_at', '>', $recent))
            ->orWhere(fn ($q) => $q->where('status', 'served')->where('served_at', '>', $recent))
            ->get(['table_number', 'status']);
        $rank = ['free' => 0, 'occupied' => 1, 'ordering' => 2, 'ready' => 3];
        $stateOf = ['pending_payment' => 'occupied', 'served' => 'occupied', 'received' => 'ordering', 'preparing' => 'ordering', 'ready' => 'ready'];
        $state = [];
        foreach ($rows as $r) {
            $s = $stateOf[$r->status];
            if ($rank[$s] > $rank[$state[$r->table_number] ?? 'free']) {
                $state[$r->table_number] = $s;
            }
        }

        return DB::table('dining_tables')->when($onlyActive, fn ($q) => $q->where('active', true))->orderBy('number')->get()
            ->map(fn ($t) => [
                'id' => (int) $t->id,
                'number' => (int) $t->number,
                'qrToken' => $t->qr_token,
                'active' => (bool) $t->active,
                'state' => $state[$t->number] ?? 'free',
            ])->all();
    }
}
