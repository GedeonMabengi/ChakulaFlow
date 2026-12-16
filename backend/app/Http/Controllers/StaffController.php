<?php

namespace App\Http\Controllers;

use App\Services\OrderEngine as E;
use App\Services\Settings;
use App\Services\Views;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Serveur et admin : commandes, commande assistée, scan, service, notifications. */
class StaffController extends Controller
{
    private const STATUSES = ['pending_payment', 'received', 'preparing', 'ready', 'served', 'cancelled'];

    /** Le serveur ne voit jamais la référence de paiement. */
    private function view(Request $r, int|object $order): array
    {
        return Views::order($order, $r->user()->role === 'waiter' ? 'waiter' : null);
    }

    public function index(Request $r)
    {
        $q = DB::table('orders as o');
        $status = $r->query('status');
        if ($status) {
            in_array($status, self::STATUSES, true) || abort(400, 'Statut invalide.');
            $q->where('o.status', $status);
        }
        $paid = $r->query('paid');
        if ($paid === 'true') {
            $q->whereNotNull('o.paid_at');
        }
        if ($paid === 'false') {
            $q->whereNull('o.paid_at');
        }
        // Les commandes non payées n'existent pas pour le personnel, sauf demande explicite.
        if ($status !== 'pending_payment' && $paid !== 'false') {
            $q->where('o.status', '!=', 'pending_payment');
        }
        if ($s = E::text($r->query('q'), 80)) {
            if (preg_match('/^table\s*(\d+)$/i', $s, $m)) {
                $q->where('o.table_number', (int) $m[1]);
            } elseif (preg_match('/^#?\s*(\d+)$/', $s, $m)) {
                $q->where(fn ($w) => $w->where('o.number', (int) $m[1])->orWhere('o.table_number', (int) $m[1]));
            } else {
                $q->where(fn ($w) => $w->where('o.customer_name', 'like', "%{$s}%")->orWhere('o.customer_phone', 'like', "%{$s}%"));
            }
        }
        if (($date = $r->query('date')) !== null) {
            if (! is_string($date) || ! preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
                abort(400, 'Date invalide (format AAAA-MM-JJ).');
            }
            try {
                $d = CarbonImmutable::createFromFormat('!Y-m-d', $date);
            } catch (\Throwable) {
                abort(400, 'Date invalide (format AAAA-MM-JJ).');
            }
            if (! $d || $d->format('Y-m-d') !== $date) {
                abort(400, 'Date invalide (format AAAA-MM-JJ).');
            }
            $q->where('o.created_at', '>=', $d)->where('o.created_at', '<', $d->addDay());
        }
        foreach (['tableNumber' => 'o.table_number', 'waiterId' => 'o.waiter_id'] as $param => $col) {
            if (($v = $r->query($param)) !== null) {
                is_string($v) && ctype_digit($v) && $v > 0 || abort(400, 'Identifiant invalide.');
                $q->where($col, (int) $v);
            }
        }
        if ($method = $r->query('method')) {
            in_array($method, ['cash', 'other', 'mobile_money', 'card'], true) || abort(400, 'Moyen de paiement invalide.');
            $q->whereExists(fn ($e) => $e->from('payments as py')->whereColumn('py.order_id', 'o.id')
                ->where('py.method', (string) $method)->whereIn('py.status', ['success', 'refunded']));
        }
        if ($source = $r->query('source')) {
            in_array($source, ['client', 'assisted'], true) || abort(400, 'Origine invalide.');
            $q->where('o.source', $source);
        }
        $rows = $q->orderByDesc('o.created_at')->orderByDesc('o.id')->limit(200)->get(['o.*']);

        return Views::orders($rows, $r->user()->role === 'waiter' ? 'waiter' : null);
    }

    public function show(Request $r, int $id)
    {
        return $this->view($r, $id);
    }

    public function assisted(Request $r)
    {
        $phone = E::text($r->input('customerPhone'), 30);
        $id = E::createAssistedOrder([
            'items' => $r->input('items'),
            'tableNumber' => $r->input('tableNumber'),
            'note' => $r->input('note'),
            'customerName' => E::text($r->input('customerName'), 80),
            'customerPhone' => $phone ? preg_replace('/[\s.()-]/', '', $phone) : null,
            'payment' => $r->input('payment'),
        ], $r->user());

        return response()->json($this->view($r, $id), 201);
    }

    public function scan(Request $r)
    {
        $payload = $r->input('payload');
        if (! is_string($payload) || strlen($payload) > 500) {
            abort(400, 'Contenu du QR invalide.');
        }

        return E::scanOrder($payload, $r->user()->role === 'waiter' ? 'waiter' : null);
    }

    public function addItems(Request $r, int $id)
    {
        return $this->view($r, E::addItems($id, ['items' => $r->input('items'), 'payment' => $r->input('payment')], $r->user()));
    }

    public function changeTable(Request $r, int $id)
    {
        return $this->view($r, E::changeTable($id, $r->input('tableNumber'), $r->user()));
    }

    // ponytail: waiterCanServeWithoutQr n'est pas vérifiable ici (scan et service sont deux appels) ; appliqué côté app
    public function serve(Request $r, int $id)
    {
        return $this->view($r, E::serveOrder($id, $r->user()));
    }

    public function cancel(Request $r, int $id)
    {
        if ($r->user()->role === 'waiter' && ! Settings::get()['rules']['waiterCanCancel']) {
            abort(403, "Vous n'êtes pas autorisé à annuler une commande. Demandez à un administrateur.");
        }

        return $this->view($r, E::cancelOrder($id, $r->input('reason'), $r->user()));
    }

    public function notifications(Request $r)
    {
        $since = $r->query('since');
        if ($since !== null && ! is_string($since)) {
            abort(400, 'Paramètre « since » invalide.');
        }

        return E::notifications($r->user()->role, $since);
    }
}
