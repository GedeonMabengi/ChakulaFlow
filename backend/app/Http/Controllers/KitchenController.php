<?php

namespace App\Http\Controllers;

use App\Services\OrderEngine as E;
use App\Services\Views;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Cuisine et admin. Vue cuisine : ni client, ni prix, ni paiement. */
class KitchenController extends Controller
{
    private function view(int $id): array
    {
        return Views::kitchenOrders([Views::orderRow($id)])[0];
    }

    /** Commandes payées à préparer + les prêtes depuis moins de 30 min, de la plus ancienne à la plus récente. */
    public function index()
    {
        $rows = DB::table('orders')->whereNotNull('paid_at')
            ->where(fn ($q) => $q->whereIn('status', ['received', 'preparing'])
                ->orWhere(fn ($w) => $w->where('status', 'ready')->where('ready_at', '>', now()->subMinutes(30))))
            ->orderBy('paid_at')->orderBy('id')->get();

        return Views::kitchenOrders($rows);
    }

    public function show(int $id)
    {
        $o = Views::orderRow($id);
        if (! $o->paid_at || ! in_array($o->status, ['received', 'preparing', 'ready'], true)) {
            abort(404, "Cette commande n'est plus en cuisine.");
        }

        return Views::kitchenOrders([$o])[0];
    }

    public function start(Request $r, int $id)
    {
        return $this->view(E::startOrder($id, $r->user()));
    }

    public function ready(Request $r, int $id)
    {
        return $this->view(E::readyOrder($id, $r->user()));
    }

    public function issue(Request $r, int $id, int $itemId)
    {
        return $this->view(E::reportIssue($id, $itemId, $r->input('message'), $r->user()));
    }

    /** Temps moyen de préparation du jour (minutes, 1 décimale), null si aucune commande prête. */
    public function stats()
    {
        $rows = DB::table('orders')->where('ready_at', '>=', now()->startOfDay())->whereNotNull('started_at')->get(['started_at', 'ready_at']);
        $mins = $rows->map(fn ($o) => CarbonImmutable::parse($o->started_at)->diffInSeconds($o->ready_at, true) / 60);

        return ['avgPrepMinutes' => $mins->isEmpty() ? null : round($mins->avg(), 1)];
    }
}
