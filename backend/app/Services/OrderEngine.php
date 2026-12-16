<?php

namespace App\Services;

use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Moteur unique : commandes client (CinetPay / démo) et assistées (espèces) passent toutes ici.
 * Les erreurs métier sont des `abort(status, message)` -> `{ error }` (voir bootstrap/app.php).
 * Chaque méthode publique est atomique ; les appels imbriqués rejoignent la transaction en cours.
 */
class OrderEngine
{
    private const NOT_SERVABLE = [
        'pending_payment' => "Cette commande n'est pas payée.",
        'received' => "Cette commande n'est pas encore prête.",
        'preparing' => "Cette commande n'est pas encore prête.",
        'served' => 'Cette commande a déjà été servie.',
        'cancelled' => 'Cette commande a été annulée.',
    ];

    private const QR_RE = '~^chakulaflow://(table|order)/([A-Za-z0-9_-]+)(?:\?r=([^&]+))?$~';

    // ── Utilitaires ────────────────────────────────────────

    /** Chaîne trimée ; `$required` = message d'erreur si absente. */
    public static function text(mixed $v, int $max = 200, ?string $required = null): ?string
    {
        if ($v !== null && ! is_string($v)) {
            abort(400, 'Texte invalide.');
        }
        $s = trim($v ?? '');
        if ($s === '') {
            return $required ? abort(400, $required) : null;
        }
        if (mb_strlen($s) > $max) {
            abort(400, "Texte trop long ({$max} caractères maximum).");
        }

        return $s;
    }

    public static function totals(int $subtotal, float $vatRate): array
    {
        $vat = (int) round($subtotal * $vatRate);

        return ['subtotal' => $subtotal, 'vat' => $vat, 'discount' => 0, 'total' => $subtotal + $vat];
    }

    public static function notify(string $type, string $message, ?int $orderId, array $audiences): void
    {
        $enabled = Settings::get()['notifications'];
        $aud = array_values(array_filter($audiences, fn ($a) => $a === 'admin' || ($enabled[$a] ?? true) !== false));
        DB::table('app_notifications')->insert([
            'type' => $type, 'message' => $message, 'order_id' => $orderId,
            'audience' => implode(',', $aud ?: ['admin']), 'created_at' => now(),
        ]);
    }

    public static function moveStock(int $itemId, int $delta, string $type, ?string $reason = null, ?User $actor = null, ?int $orderId = null): void
    {
        DB::table('items')->where('id', $itemId)->increment('stock', $delta);
        DB::table('stock_movements')->insert([
            'item_id' => $itemId, 'delta' => $delta, 'type' => $type, 'reason' => $reason,
            'user_name' => $actor?->name, 'order_id' => $orderId, 'created_at' => now(),
        ]);
    }

    private static function event(int $orderId, string $type, string $label, ?User $actor): void
    {
        DB::table('order_events')->insert([
            'order_id' => $orderId, 'type' => $type, 'label' => $label, 'user_name' => $actor?->name, 'at' => now(),
        ]);
    }

    /** Valide le panier et fige les prix. 409 si indisponible / stock insuffisant. */
    private static function priceLines(mixed $lines): array
    {
        if (! is_array($lines) || ! $lines) {
            abort(400, 'Ajoutez au moins un article.');
        }
        if (count($lines) > 50) {
            abort(400, 'Trop de lignes dans la commande.');
        }
        $qty = [];
        foreach ($lines as $l) {
            $id = $l['itemId'] ?? null;
            $q = $l['quantity'] ?? null;
            if (! is_int($id) || $id < 1) {
                abort(400, 'Article invalide.');
            }
            if (! is_int($q) || $q < 1 || $q > 99) {
                abort(400, 'Quantité invalide (entre 1 et 99).');
            }
            $qty[$id] = ($qty[$id] ?? 0) + $q;
        }
        $out = [];
        foreach ($qty as $itemId => $quantity) {
            $it = DB::table('items')->where('id', $itemId)->where('deleted', false)->lockForUpdate()->first()
                ?? abort(409, "Un article de la commande n'existe plus.");
            if (! $it->available) {
                abort(409, "{$it->name} n'est pas disponible pour le moment.");
            }
            if ($it->stock < $quantity) {
                abort(409, $it->stock > 0 ? "Plus assez de {$it->name} en stock (reste {$it->stock})." : "{$it->name} est en rupture de stock.");
            }
            $unit = (int) ($it->promo_price ?? $it->price);
            $out[] = ['item' => $it, 'quantity' => $quantity, 'unitPrice' => $unit, 'total' => $unit * $quantity];
        }

        return $out;
    }

    private static function insertLines(int $orderId, array $lines): array
    {
        return array_map(fn ($l) => DB::table('order_items')->insertGetId([
            'order_id' => $orderId, 'item_id' => $l['item']->id, 'name' => $l['item']->name,
            'unit_price' => $l['unitPrice'], 'quantity' => $l['quantity'], 'total' => $l['total'],
        ]), $lines);
    }

    private static function takeStock(object $o, array $orderItemIds, ?User $actor): void
    {
        foreach (DB::table('order_items')->whereIn('id', $orderItemIds)->get() as $oi) {
            self::moveStock($oi->item_id, -$oi->quantity, 'order', null, $actor, $o->id);
            // Seul cas où le stock peut devenir négatif : le paiement réel est déjà encaissé.
            if (DB::table('items')->where('id', $oi->item_id)->value('stock') < 0) {
                self::notify('item_issue', "Commande #{$o->number} : stock insuffisant pour {$oi->name}, à vérifier.", $o->id, ['admin']);
            }
        }
    }

    private static function activeTable(mixed $n): void
    {
        if (! is_int($n) || $n < 1) {
            abort(400, 'Numéro de table invalide.');
        }
        if (! DB::table('dining_tables')->where('number', $n)->where('active', true)->exists()) {
            abort(400, 'Table inconnue.');
        }
    }

    private static function insertPayment(int $orderId, string $method, string $provider, string $status, int $amount, array $cash = []): int
    {
        return DB::table('payments')->insertGetId([
            'order_id' => $orderId, 'method' => $method, 'provider' => $provider, 'status' => $status, 'amount' => $amount,
            'reference' => 'TX'.strtoupper(Str::random(24)),
            'currency' => Settings::get()['currencyCode'],
            'amount_received' => $cash['amountReceived'] ?? null, 'change_due' => $cash['change'] ?? null,
            'created_at' => now(),
        ]);
    }

    private static function cashIn(int $due, mixed $received): array
    {
        if ($received === null) {
            return [];
        }
        if (! is_int($received) || $received < 0) {
            abort(400, 'Montant reçu invalide.');
        }
        if ($received < $due) {
            abort(400, 'Montant reçu insuffisant.');
        }

        return ['amountReceived' => $received, 'change' => $received - $due];
    }

    private static function staffMethod(mixed $payment): string
    {
        $method = is_array($payment) ? ($payment['method'] ?? null) : null;
        if ($method !== 'cash' && $method !== 'other') {
            abort(400, 'Moyen de paiement invalide.');
        }
        if (! Settings::get()['paymentMethods'][$method]) {
            abort(400, "Ce moyen de paiement n'est pas proposé.");
        }

        return $method;
    }

    private static function provider(string $method): string
    {
        return $method === 'cash' ? 'cash' : 'manual';
    }

    // ── Commandes ──────────────────────────────────────────

    /**
     * Crée la commande en `pending_payment`. Retourne son id.
     * `$b` = { items, tableNumber, note?, customerName?, customerPhone? }.
     */
    public static function createOrder(array $b, string $source = 'client', ?User $customer = null, ?User $waiter = null): int
    {
        return DB::transaction(function () use ($b, $source, $customer, $waiter) {
            self::activeTable($b['tableNumber'] ?? null);
            $lines = self::priceLines($b['items'] ?? null);
            $vatRate = (float) Settings::get()['vatRate'];
            $t = self::totals(array_sum(array_column($lines, 'total')), $vatRate);
            // ponytail: MAX+1 sous transaction ; deux créations simultanées -> l'index unique en rejette une (500), passer à un compteur verrouillé si ça arrive
            $number = (DB::table('orders')->max('number') ?? 1000) + 1;
            $id = DB::table('orders')->insertGetId([
                'number' => $number,
                'code' => Str::random(24),
                'source' => $source,
                'status' => 'pending_payment',
                'table_number' => $b['tableNumber'],
                'customer_id' => $customer?->id,
                'customer_name' => $b['customerName'] ?? $customer?->name,
                'customer_phone' => $b['customerPhone'] ?? $customer?->phone,
                'waiter_id' => $waiter?->id,
                'note' => self::text($b['note'] ?? null, 300),
                'subtotal' => $t['subtotal'],
                'vat_rate' => $vatRate,
                'vat' => $t['vat'],
                'discount' => $t['discount'],
                'total' => $t['total'],
                'created_at' => now(),
            ]);
            self::insertLines($id, $lines);
            self::event($id, 'created', 'Commande créée', $waiter ?? $customer);

            return $id;
        });
    }

    /** Paiement confirmé (prestataire, mode démo ou caisse) : commande active, stock, facture, cuisine. Idempotent. */
    public static function confirmPayment(int $paymentId, ?User $actor = null, string $notifType = 'new_order'): int
    {
        return DB::transaction(function () use ($paymentId, $actor, $notifType) {
            $initial = DB::table('payments')->find($paymentId) ?? abort(404, 'Paiement introuvable.');
            // Même ordre de verrouillage que startOnlinePayment/cancelOrder : commande, puis paiement.
            $o = DB::table('orders')->where('id', $initial->order_id)->lockForUpdate()->first()
                ?? abort(404, 'Commande introuvable.');
            $p = DB::table('payments')->lockForUpdate()->find($paymentId) ?? abort(404, 'Paiement introuvable.');
            if (in_array($p->status, ['success', 'refunded'], true)) {
                return $p->order_id; // webhook + polling
            }
            DB::table('payments')->where('id', $p->id)->update(['status' => 'success']);
            if ($o->status !== 'pending_payment') {
                // ponytail: double paiement / commande annulée entre-temps -> alerte admin, remboursement manuel
                self::notify('item_issue', "Commande #{$o->number} : paiement {$p->reference} reçu alors que la commande n'attendait plus de paiement.", $o->id, ['admin']);

                return $o->id;
            }
            $t = now();
            DB::table('orders')->where('id', $o->id)->update(['status' => 'received', 'paid_at' => $t]);
            self::takeStock($o, DB::table('order_items')->where('order_id', $o->id)->pluck('id')->all(), $actor);
            DB::table('invoices')->insert(['number' => "FAC-{$t->year}-{$o->number}", 'order_id' => $o->id, 'total' => $o->total, 'created_at' => $t]);
            self::event($o->id, 'paid', 'Paiement confirmé', $actor);
            self::notify(
                $notifType,
                ($notifType === 'new_assisted' ? 'Nouvelle commande assistée' : 'Nouvelle commande')." #{$o->number} — Table {$o->table_number}",
                $o->id,
                ['kitchen', 'admin'],
            );

            return $o->id;
        });
    }

    /** Paiement échoué ou abandonné ; la commande reste `pending_payment` et peut relancer un paiement. */
    public static function failPayment(int $paymentId, string $status = 'failed'): int
    {
        return DB::transaction(function () use ($paymentId, $status) {
            $p = DB::table('payments')->lockForUpdate()->find($paymentId) ?? abort(404, 'Paiement introuvable.');
            if ($p->status !== 'pending') {
                abort(409, "Ce paiement n'est plus en attente.");
            }
            DB::table('payments')->where('id', $p->id)->update(['status' => $status]);
            self::event($p->order_id, 'payment_failed', $status === 'failed' ? 'Paiement échoué' : 'Paiement annulé', null);

            return $p->order_id;
        });
    }

    /** Ouvre un paiement en ligne pour une commande en attente. Retourne l'id du paiement. */
    public static function startOnlinePayment(string $code, mixed $method): int
    {
        return DB::transaction(function () use ($code, $method) {
            if ($method !== 'mobile_money' && $method !== 'card') {
                abort(400, 'Moyen de paiement invalide.');
            }
            if (! Settings::get()['paymentMethods'][$method]) {
                abort(400, "Ce moyen de paiement n'est pas proposé.");
            }
            $o = DB::table('orders')->where('code', $code)->lockForUpdate()->first() ?? abort(404, 'Commande introuvable.');
            if ($o->status === 'cancelled') {
                abort(409, 'Cette commande a été annulée.');
            }
            if ($o->status !== 'pending_payment') {
                abort(409, 'Cette commande est déjà payée.');
            }
            DB::table('payments')->where('order_id', $o->id)->where('status', 'pending')->update(['status' => 'cancelled']);

            return self::insertPayment($o->id, $method, 'cinetpay', 'pending', $o->total);
        });
    }

    /** Commande assistée : créée ET payée en une transaction. `$b` = createOrder + payment { method, amountReceived? }. */
    public static function createAssistedOrder(array $b, User $waiter): int
    {
        return DB::transaction(function () use ($b, $waiter) {
            $method = self::staffMethod($b['payment'] ?? null);
            $id = self::createOrder($b, 'assisted', null, $waiter);
            $o = Views::orderRow($id);
            $cash = self::cashIn($o->total, $b['payment']['amountReceived'] ?? null);
            $pid = self::insertPayment($id, $method, self::provider($method), 'pending', $o->total, $cash);
            self::confirmPayment($pid, $waiter, 'new_assisted');

            return $id;
        });
    }

    /** Ajout d'articles à une commande payée ; le supplément est encaissé immédiatement. */
    public static function addItems(int $orderId, array $b, User $actor): int
    {
        return DB::transaction(function () use ($orderId, $b, $actor) {
            $o = DB::table('orders')->where('id', $orderId)->lockForUpdate()->first()
                ?? abort(404, 'Commande introuvable.');
            if (! $o->paid_at || ! in_array($o->status, ['received', 'preparing', 'ready'], true)) {
                abort(409, "On ne peut plus ajouter d'articles à cette commande.");
            }
            $method = self::staffMethod($b['payment'] ?? null);
            $lines = self::priceLines($b['items'] ?? null);
            $t = self::totals($o->subtotal + array_sum(array_column($lines, 'total')), (float) $o->vat_rate);
            $extra = $t['total'] - $o->total;
            $cash = self::cashIn($extra, $b['payment']['amountReceived'] ?? null);
            $ids = self::insertLines($o->id, $lines);
            // Une commande prête qui reçoit un ajout repart en cuisine.
            DB::table('orders')->where('id', $o->id)->update([
                'subtotal' => $t['subtotal'], 'vat' => $t['vat'], 'total' => $t['total'],
                ...($o->status === 'ready' ? ['status' => 'preparing', 'ready_at' => null] : []),
            ]);
            self::insertPayment($o->id, $method, self::provider($method), 'success', $extra, $cash);
            self::takeStock($o, $ids, $actor);
            DB::table('invoices')->where('order_id', $o->id)->update(['total' => $t['total']]);
            $label = implode(', ', array_map(fn ($l) => "+{$l['quantity']} × {$l['item']->name}", $lines));
            self::event($o->id, 'items_added', $label, $actor);
            self::notify('new_order', "Commande #{$o->number} : ajout {$label} — Table {$o->table_number}", $o->id, ['kitchen', 'admin']);

            return $o->id;
        });
    }

    public static function startOrder(int $orderId, User $actor): int
    {
        return DB::transaction(function () use ($orderId, $actor) {
            $o = DB::table('orders')->where('id', $orderId)->lockForUpdate()->first()
                ?? abort(404, 'Commande introuvable.');
            if ($o->status === 'preparing') {
                abort(409, 'La préparation a déjà commencé.');
            }
            if ($o->status !== 'received') {
                abort(409, 'Cette commande ne peut pas passer en préparation.');
            }
            DB::table('orders')->where('id', $o->id)->update(['status' => 'preparing', 'started_at' => now()]);
            self::event($o->id, 'started', 'Préparation commencée', $actor);

            return $o->id;
        });
    }

    public static function readyOrder(int $orderId, User $actor): int
    {
        return DB::transaction(function () use ($orderId, $actor) {
            $o = DB::table('orders')->where('id', $orderId)->lockForUpdate()->first()
                ?? abort(404, 'Commande introuvable.');
            if ($o->status === 'ready') {
                abort(409, 'Cette commande est déjà prête.');
            }
            if ($o->status === 'received') {
                abort(409, "Commencez d'abord la préparation.");
            }
            if ($o->status !== 'preparing') {
                abort(409, 'Cette commande ne peut pas passer en « prête ».');
            }
            DB::table('orders')->where('id', $o->id)->update(['status' => 'ready', 'ready_at' => now()]);
            self::event($o->id, 'ready', 'Commande prête', $actor);
            self::notify('order_ready', "Commande #{$o->number} prête — Table {$o->table_number}", $o->id, ['waiter']);

            return $o->id;
        });
    }

    public static function serveOrder(int $orderId, User $actor): int
    {
        return DB::transaction(function () use ($orderId, $actor) {
            $o = DB::table('orders')->where('id', $orderId)->lockForUpdate()->first()
                ?? abort(404, 'Commande introuvable.');
            if ($o->status !== 'ready' || ! $o->paid_at) {
                abort(409, self::NOT_SERVABLE[$o->status] ?? "Cette commande n'est pas payée.");
            }
            DB::table('orders')->where('id', $o->id)->update(['status' => 'served', 'served_at' => now(), 'waiter_id' => $o->waiter_id ?? $actor->id]);
            self::event($o->id, 'served', 'Commande servie', $actor);

            return $o->id;
        });
    }

    /** Annulation : remet le stock si payée, marque le paiement réussi comme remboursé. */
    public static function cancelOrder(int $orderId, mixed $reason, ?User $actor): int
    {
        return DB::transaction(function () use ($orderId, $reason, $actor) {
            $why = self::text($reason, 200, "Indiquez la raison de l'annulation.");
            $o = DB::table('orders')->where('id', $orderId)->lockForUpdate()->first()
                ?? abort(404, 'Commande introuvable.');
            if ($o->status === 'served') {
                abort(409, 'Une commande servie ne peut pas être annulée.');
            }
            if ($o->status === 'cancelled') {
                abort(409, 'Cette commande est déjà annulée.');
            }
            DB::table('orders')->where('id', $o->id)->update(['status' => 'cancelled', 'cancelled_at' => now()]);
            if ($o->paid_at) {
                foreach (DB::table('order_items')->where('order_id', $o->id)->get() as $oi) {
                    self::moveStock($oi->item_id, $oi->quantity, 'cancel', $why, $actor, $o->id);
                }
            }
            // ponytail: CinetPay -> on marque `refunded`, le remboursement réel se fait dans le back-office CinetPay
            DB::table('payments')->where('order_id', $o->id)->where('status', 'success')->update(['status' => 'refunded']);
            DB::table('payments')->where('order_id', $o->id)->where('status', 'pending')->update(['status' => 'cancelled']);
            self::event($o->id, 'cancelled', "Commande annulée : {$why}", $actor);

            return $o->id;
        });
    }

    public static function changeTable(int $orderId, mixed $tableNumber, ?User $actor): int
    {
        return DB::transaction(function () use ($orderId, $tableNumber, $actor) {
            $o = DB::table('orders')->where('id', $orderId)->lockForUpdate()->first()
                ?? abort(404, 'Commande introuvable.');
            if (in_array($o->status, ['served', 'cancelled'], true)) {
                abort(409, 'Impossible de changer de table : la commande est servie ou annulée.');
            }
            if (! Settings::get()['rules']['allowTableChangeUntilServed'] && in_array($o->status, ['preparing', 'ready'], true)) {
                abort(409, "Le changement de table n'est plus possible pour cette commande.");
            }
            self::activeTable($tableNumber);
            if ($tableNumber === (int) $o->table_number) {
                return $o->id;
            }
            DB::table('orders')->where('id', $o->id)->update(['table_number' => $tableNumber]);
            $label = "Table {$o->table_number} → Table {$tableNumber}";
            self::event($o->id, 'table_changed', $label, $actor);
            if ($o->paid_at) {
                $aud = in_array($o->status, ['received', 'preparing'], true) ? ['waiter', 'kitchen'] : ['waiter'];
                self::notify('table_changed', "Commande #{$o->number} déplacée — {$label}", $o->id, $aud);
            }

            return $o->id;
        });
    }

    public static function reportIssue(int $orderId, int $orderItemId, mixed $message, User $actor): int
    {
        return DB::transaction(function () use ($orderId, $orderItemId, $message, $actor) {
            $msg = self::text($message, 200, 'Décrivez le problème.');
            $o = DB::table('orders')->where('id', $orderId)->lockForUpdate()->first()
                ?? abort(404, 'Commande introuvable.');
            if (! in_array($o->status, ['received', 'preparing', 'ready'], true)) {
                abort(409, "Cette commande n'est plus en cuisine.");
            }
            $oi = DB::table('order_items')->where('id', $orderItemId)->where('order_id', $o->id)->first()
                ?? abort(404, 'Article introuvable dans cette commande.');
            DB::table('order_items')->where('id', $oi->id)->update(['issue' => $msg]);
            self::event($o->id, 'item_issue', "Problème : {$oi->name} — {$msg}", $actor);
            self::notify('item_issue', "Commande #{$o->number} : problème avec le {$oi->name}.", $o->id, ['waiter', 'admin']);

            return $o->id;
        });
    }

    // ── Scan & notifications ───────────────────────────────

    /** Résultat du scan d'un QR de commande par le serveur : { result, order }. */
    public static function scanOrder(mixed $payload, ?string $role = null): array
    {
        if (! is_string($payload) || ! preg_match(self::QR_RE, trim($payload), $m) || $m[1] !== 'order') {
            return ['result' => 'invalid', 'order' => null];
        }
        $r = isset($m[3]) ? rawurldecode($m[3]) : null;
        if ($r !== null && $r !== Settings::RESTAURANT_ID) {
            return ['result' => 'other_restaurant', 'order' => null];
        }
        $o = DB::table('orders')->where('code', $m[2])->first();
        if (! $o) {
            return ['result' => 'invalid', 'order' => null];
        }
        $result = ['pending_payment' => 'unpaid', 'cancelled' => 'cancelled', 'served' => 'served', 'received' => 'not_ready', 'preparing' => 'not_ready', 'ready' => 'ok'][$o->status];

        return ['result' => $result, 'order' => Views::order($o, $role)];
    }

    /** Notifications du rôle (l'admin voit tout). Crée au passage les alertes « commande en retard ». */
    public static function notifications(string $role, ?string $since = null): array
    {
        $late = now()->subMinutes(Settings::get()['rules']['lateMinutes']);
        DB::transaction(function () use ($late) {
            $rows = DB::table('orders as o')->where('status', 'ready')->where('ready_at', '<', $late)
                ->whereNotExists(fn ($q) => $q->from('app_notifications as n')->whereColumn('n.order_id', 'o.id')->where('n.type', 'order_late'))
                ->get(['id', 'number', 'ready_at']);
            foreach ($rows as $o) {
                $min = (int) round(now()->diffInMinutes(Views::iso($o->ready_at), true));
                self::notify('order_late', "⚠ Commande #{$o->number} attend depuis {$min} minutes", $o->id, ['waiter']);
            }
        });

        try {
            $since = $since ? CarbonImmutable::parse($since)->utc() : null;
        } catch (\Throwable) {
            abort(400, 'Paramètre « since » invalide.');
        }

        return DB::table('app_notifications')
            // Liste séparée par des virgules, sans fonction SQL propre à un moteur.
            ->when($role !== 'admin', fn ($q) => $q->where(fn ($w) => $w->where('audience', $role)
                ->orWhere('audience', 'like', "{$role},%")->orWhere('audience', 'like', "%,{$role}")->orWhere('audience', 'like', "%,{$role},%")))
            ->when($since, fn ($q) => $q->where('created_at', '>', $since))
            ->orderByDesc('created_at')->orderByDesc('id')->limit(50)->get()
            ->map(fn ($n) => [
                'id' => (int) $n->id, 'type' => $n->type, 'message' => $n->message,
                'orderId' => $n->order_id === null ? null : (int) $n->order_id, 'createdAt' => Views::iso($n->created_at),
            ])->all();
    }
}
