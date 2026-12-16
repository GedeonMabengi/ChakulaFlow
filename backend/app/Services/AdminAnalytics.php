<?php

namespace App\Services;

use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;

class AdminAnalytics
{
    private static function topItems(CarbonImmutable $from): array
    {
        return DB::table('order_items as oi')->join('orders as o', 'o.id', '=', 'oi.order_id')
            ->where('o.paid_at', '>=', $from)->where('o.status', '!=', 'cancelled')
            ->groupBy('oi.item_id')->selectRaw('oi.item_id, MAX(oi.name) as name, SUM(oi.quantity) as quantity, SUM(oi.total) as revenue')
            ->orderByDesc('quantity')->orderByDesc('revenue')->orderBy('oi.item_id')->get()->map(fn ($i) => [
                'itemId' => (int) $i->item_id, 'name' => $i->name, 'quantity' => (int) $i->quantity, 'revenue' => (int) $i->revenue,
            ])->all();
    }

    private static function avgMinutes(iterable $rows, string $start, string $end): ?float
    {
        $minutes = collect($rows)->filter(fn ($o) => $o->$start !== null && $o->$end !== null)
            ->map(fn ($o) => CarbonImmutable::parse($o->$start, 'UTC')->diffInSeconds(CarbonImmutable::parse($o->$end, 'UTC'), true) / 60);

        return $minutes->isEmpty() ? null : round($minutes->avg(), 1);
    }

    public static function dashboard(): array
    {
        $today = CarbonImmutable::now('UTC')->startOfDay();
        $counts = array_fill_keys(['pending_payment', 'received', 'preparing', 'ready', 'served', 'cancelled'], 0);
        foreach (DB::table('orders')->where('created_at', '>=', $today)->selectRaw('status, COUNT(*) as n')->groupBy('status')->get() as $r) {
            $counts[$r->status] = (int) $r->n;
        }
        $items = DB::table('items')->where('deleted', false)->orderBy('name')->get();
        $revenue = fn ($from) => (int) DB::table('orders')->where('paid_at', '>=', $from)->where('status', '!=', 'cancelled')->sum('total');

        return [
            'revenueToday' => $revenue($today), 'revenueWeek' => $revenue($today->subDays(6)),
            'ordersToday' => DB::table('orders')->where('created_at', '>=', $today)->whereNotNull('paid_at')->count(),
            'counts' => $counts,
            'lowStock' => $items->filter(fn ($i) => $i->stock > 0 && $i->stock <= $i->alert_threshold)->map(fn ($i) => Views::item($i))->values()->all(),
            'outOfStock' => $items->filter(fn ($i) => $i->stock <= 0)->map(fn ($i) => Views::item($i))->values()->all(),
            'avgPrepMinutes' => self::avgMinutes(DB::table('orders')->where('ready_at', '>=', $today)->get(), 'started_at', 'ready_at'),
            'topItems' => array_slice(self::topItems($today), 0, 5),
        ];
    }

    public static function payments(array $filters): array
    {
        $query = AdminInput::dates(DB::table('payments as p')->join('orders as o', 'o.id', '=', 'p.order_id'), $filters, 'p.created_at');
        if (isset($filters['status'])) {
            $query->where('p.status', AdminInput::choice($filters['status'], ['pending', 'success', 'failed', 'cancelled', 'refunded']));
        }
        if (isset($filters['method'])) {
            $query->where('p.method', AdminInput::choice($filters['method'], ['cash', 'other', 'mobile_money', 'card']));
        }
        if ($s = OrderEngine::text($filters['q'] ?? null, 80)) {
            $s = ltrim($s, '#');
            $query->where(function ($q) use ($s) {
                $q->where('p.reference', 'like', "%{$s}%");
                if (ctype_digit($s)) {
                    $q->orWhere('o.number', (int) $s);
                }
            });
        }

        return $query->orderByDesc('p.created_at')->orderByDesc('p.id')->limit(500)->get(['p.*', 'o.number as order_number'])->map(fn ($p) => Views::payment($p))->all();
    }

    /** Enregistrement comptable uniquement ; aucun appel de remboursement au prestataire. */
    public static function refund(int $id): array
    {
        return DB::transaction(function () use ($id) {
            $payment = DB::table('payments')->where('id', $id)->lockForUpdate()->first() ?? abort(404, 'Paiement introuvable.');
            if ($payment->status !== 'success') {
                abort(409, 'Seul un paiement réussi peut être remboursé.');
            }
            DB::table('payments')->where('id', $id)->update(['status' => 'refunded']);
            $payment->status = 'refunded';
            $payment->order_number = Views::orderRow($payment->order_id)->number;

            return Views::payment($payment);
        });
    }

    public static function invoices(array $filters): array
    {
        $query = AdminInput::dates(Views::invoiceQuery(), $filters, 'i.created_at');
        if ($s = OrderEngine::text($filters['q'] ?? null, 80)) {
            $s = ltrim($s, '#');
            $query->where(function ($q) use ($s) {
                $q->where('i.number', 'like', "%{$s}%")->orWhere('o.customer_name', 'like', "%{$s}%");
                if (ctype_digit($s)) {
                    $q->orWhere('o.number', (int) $s);
                }
            });
        }

        return $query->orderByDesc('i.created_at')->orderByDesc('i.id')->limit(500)->get()->map(fn ($i) => Views::invoice($i))->all();
    }

    public static function reports(mixed $period): array
    {
        $period = AdminInput::choice($period, ['day', 'week', 'month']);
        $days = ['day' => 1, 'week' => 7, 'month' => 30][$period];
        $from = CarbonImmutable::now('UTC')->startOfDay()->subDays($days - 1);
        $paid = DB::table('orders')->where('paid_at', '>=', $from)->where('status', '!=', 'cancelled')->get();
        $byDay = [];
        for ($i = 0; $i < $days; $i++) {
            $date = $from->addDays($i)->format('Y-m-d');
            $byDay[$date] = ['date' => $date, 'revenue' => 0, 'orders' => 0];
        }
        foreach ($paid as $o) {
            $date = CarbonImmutable::parse($o->paid_at, 'UTC')->format('Y-m-d');
            if (isset($byDay[$date])) {
                $byDay[$date]['revenue'] += (int) $o->total;
                $byDay[$date]['orders']++;
            }
        }
        $sold = collect(self::topItems($from))->keyBy('itemId');
        $allItems = DB::table('items as i')->leftJoin('categories as c', 'c.id', '=', 'i.category_id')->where('i.deleted', false)->get(['i.id', 'i.name', 'c.name as category']);
        $perItem = $allItems->map(fn ($i) => $sold->get($i->id, ['itemId' => (int) $i->id, 'name' => $i->name, 'quantity' => 0, 'revenue' => 0]));
        $categories = [];
        foreach ($allItems as $i) {
            if (! $sold->has($i->id)) {
                continue;
            }
            $name = $i->category ?? 'Sans catégorie';
            $categories[$name] ??= ['name' => $name, 'quantity' => 0, 'revenue' => 0];
            $categories[$name]['quantity'] += $sold[$i->id]['quantity'];
            $categories[$name]['revenue'] += $sold[$i->id]['revenue'];
        }
        $moves = fn ($types) => DB::table('stock_movements as m')->join('items as i', 'i.id', '=', 'm.item_id')
            ->where('m.created_at', '>=', $from)->whereIn('m.type', $types)->groupBy('m.item_id', 'i.name')
            ->selectRaw('i.name, -SUM(m.delta) as quantity')->havingRaw('-SUM(m.delta) > 0')->orderByDesc('quantity')->get()
            ->map(fn ($m) => ['name' => $m->name, 'quantity' => (int) $m->quantity])->all();
        $consumption = $moves(['order', 'cancel']);
        $served = DB::table('orders')->where('served_at', '>=', $from)->get();
        $prepared = DB::table('orders')->where('ready_at', '>=', $from)->get();
        $revenue = (int) $paid->sum('total');

        return [
            'period' => $period, 'sales' => array_values($byDay), 'revenue' => $revenue, 'orders' => $paid->count(),
            'avgBasket' => $paid->isEmpty() ? 0 : (int) round($revenue / $paid->count()),
            'topItems' => $perItem->filter(fn ($i) => $i['quantity'] > 0)->sortBy([['quantity', 'desc'], ['revenue', 'desc']])->take(5)->values()->all(),
            'flopItems' => $perItem->sortBy([['quantity', 'asc'], ['revenue', 'asc']])->take(5)->values()->all(),
            'topCategories' => collect($categories)->sortByDesc('revenue')->values()->all(),
            'avgPrepMinutes' => self::avgMinutes($prepared, 'started_at', 'ready_at'),
            'avgServeMinutes' => self::avgMinutes($served, 'ready_at', 'served_at'),
            'cancelled' => DB::table('orders')->where('cancelled_at', '>=', $from)->count(),
            'late' => $served->filter(fn ($o) => $o->ready_at && CarbonImmutable::parse($o->ready_at, 'UTC')->diffInSeconds(CarbonImmutable::parse($o->served_at, 'UTC'), true) > Settings::get()['rules']['lateMinutes'] * 60)->count(),
            'stock' => ['consumption' => $consumption, 'losses' => $moves(['loss']), 'outOfStock' => DB::table('items')->where('deleted', false)->where('stock', '<=', 0)->count(), 'highRotation' => array_slice($consumption, 0, 5)],
        ];
    }
}
