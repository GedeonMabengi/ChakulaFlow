<?php

namespace Database\Seeders;

use App\Models\User;
use App\Services\OrderEngine as E;
use App\Services\Settings;
use App\Services\Views;
use Carbon\CarbonImmutable;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/** Données de démo (mêmes comptes et menu que mobile/src/lib/mock/seed.ts). Les commandes passent par le vrai moteur, horloge figée à chaque étape. */
class DatabaseSeeder extends Seeder
{
    private const USERS = [
        ['Admin', 'admin@chakula.app', null, 'admin', 'admin123'],
        ['Paul Kabeya', 'serveur@chakula.app', '0990000001', 'waiter', 'serveur123'],
        ['Marie M.', 'cuisine@chakula.app', null, 'kitchen', 'cuisine123'],
        ['Jean Dupont', 'jean@exemple.com', null, 'client', 'client123'],
    ];

    private const CATEGORIES = ['Entrées', 'Plats', 'Accompagnements', 'Boissons', 'Desserts'];

    // [catégorie, nom, description, prix (centimes), promo, stock, minutes de préparation]
    private const ITEMS = [
        ['Entrées', 'Salade fraîcheur', 'Crudités du marché, avocat et vinaigrette au citron vert.', 600, null, 25, 8],
        ['Entrées', 'Samoussas', 'Trois chaussons croustillants au bœuf épicé.', 500, null, 4, 10],
        ['Entrées', 'Brochettes de bœuf', 'Bœuf mariné, grillé au feu de bois, sauce pimentée.', 900, null, 40, 15],
        ['Plats', 'Poulet braisé', 'Poulet fermier mariné puis braisé lentement, servi avec sa sauce.', 1000, null, 60, 20],
        ['Plats', 'Poisson braisé', 'Tilapia entier grillé, oignons et tomates fraîches.', 1500, null, 12, 25],
        ['Plats', 'Liboké de poisson', 'Poisson cuit en feuille de bananier, épices douces.', 1400, null, 8, 30],
        ['Plats', 'Pondu', "Feuilles de manioc mijotées à l'huile de palme.", 800, null, 30, 15],
        ['Plats', 'Pizza Margherita', 'Tomate, mozzarella fondante et basilic frais.', 1200, null, 35, 18],
        ['Accompagnements', 'Frites', 'Pommes de terre fraîches, double cuisson.', 400, null, 80, 8],
        ['Accompagnements', 'Bananes plantain', 'Plantains mûrs dorés à la poêle.', 400, null, 45, 10],
        ['Accompagnements', 'Chikwangue', 'Pain de manioc traditionnel, cuit à la vapeur.', 300, null, 0, null],
        ['Boissons', 'Jus', 'Jus de fruits pressés du jour.', 200, null, 90, 3],
        ['Boissons', 'Bière', 'Bière blonde locale bien fraîche, 65 cl.', 300, null, 60, null],
        ['Boissons', 'Eau minérale', 'Bouteille de 50 cl.', 100, null, 100, null],
        ['Desserts', 'Gâteau au chocolat', 'Fondant au chocolat noir, cœur coulant.', 500, null, 3, 5],
        ['Desserts', 'Salade de fruits', 'Mangue, ananas et papaye de saison.', 400, 350, 18, 5],
    ];

    // Articles utilisés par l'historique (les stocks faibles / ruptures restent intacts).
    private const POOL = ['Poulet braisé', 'Frites', 'Jus', 'Pizza Margherita', 'Bière', 'Brochettes de bœuf', 'Bananes plantain', 'Eau minérale', 'Pondu', 'Salade fraîcheur'];

    private int $r = 7;

    /** Pseudo-aléatoire déterministe : même jeu de données à chaque seed. */
    private function rnd(int $n): int
    {
        $this->r = ($this->r * 1103515245 + 12345) % 2147483648;

        return $this->r % $n;
    }

    private function at(CarbonImmutable $t): void
    {
        Date::setTestNow($t);
    }

    public function run(): void
    {
        $now = CarbonImmutable::now();
        $today = $now->startOfDay();
        Settings::flush();

        try {
            DB::transaction(fn () => $this->seed($now, $today));
        } finally {
            Date::setTestNow();
        }
    }

    private function seed(CarbonImmutable $now, CarbonImmutable $today): void
    {
        $this->at($today->subDays(8));
        foreach (self::USERS as [$name, $email, $phone, $role, $pw]) {
            User::create(['name' => $name, 'email' => $email, 'phone' => $phone, 'role' => $role, 'password' => $pw]);
        }
        $user = fn (string $role) => User::where('role', $role)->first();
        [$admin, $waiter, $cook, $jean] = array_map($user, ['admin', 'waiter', 'kitchen', 'client']);

        for ($n = 1; $n <= 20; $n++) {
            DB::table('dining_tables')->insert(['number' => $n, 'qr_token' => Str::random(16)]);
        }
        foreach (self::CATEGORIES as $i => $c) {
            DB::table('categories')->insert(['name' => $c, 'position' => $i]);
        }
        foreach (self::ITEMS as $i => [$cat, $name, $description, $price, $promo, $stock, $prep]) {
            $id = DB::table('items')->insertGetId([
                'category_id' => DB::table('categories')->where('name', $cat)->value('id'),
                'name' => $name, 'description' => $description, 'price' => $price, 'promo_price' => $promo,
                'stock' => 0, 'alert_threshold' => 5, 'prep_minutes' => $prep, 'position' => $i,
            ]);
            if ($stock) {
                E::moveStock($id, $stock, 'restock', 'Stock initial', $admin);
            }
        }

        $itemId = fn (string $name) => DB::table('items')->where('name', $name)->value('id');
        $lines = function () use ($itemId) {
            $names = [];
            for ($k = 1 + $this->rnd(3); $k > 0; $k--) {
                $names[self::POOL[$this->rnd(count(self::POOL))]] = true;
            }

            return array_map(fn ($n) => ['itemId' => $itemId($n), 'quantity' => 1 + $this->rnd(3)], array_keys($names));
        };
        // Paiement client une minute après la création ; l'assistée est payée sur-le-champ.
        $place = function (CarbonImmutable $t, array $items, int $table, bool $assisted = false, ?User $customer = null) use ($waiter) {
            $this->at($t);
            if ($assisted) {
                return E::createAssistedOrder(['items' => $items, 'tableNumber' => $table, 'payment' => ['method' => 'cash']], $waiter);
            }
            $id = E::createOrder(['items' => $items, 'tableNumber' => $table], 'client', $customer);
            $this->at($t->addMinute());
            E::confirmPayment(E::startOnlinePayment(Views::orderRow($id)->code, $this->rnd(4) ? 'mobile_money' : 'card'));

            return $id;
        };
        $flow = function (int $id, array $steps) use ($cook, $waiter) {
            foreach ($steps as $step => $t) {
                $this->at($t);
                match ($step) {
                    'start' => E::startOrder($id, $cook),
                    'ready' => E::readyOrder($id, $cook),
                    'serve' => E::serveOrder($id, $waiter),
                };
            }
        };

        // ── 7 derniers jours ──
        for ($d = 7; $d >= 1; $d--) {
            $day = $today->subDays($d);
            $count = 4 + $this->rnd(4);
            for ($k = 0; $k < $count; $k++) {
                $base = $day->addMinutes(($k % 2 ? 19 : 12) * 60 + $this->rnd(150));
                $id = $place($base, $lines(), 1 + $this->rnd(20), $k % 3 === 0, $k % 4 === 1 ? $jean : null);
                $prep = 8 + $this->rnd(18);
                $serveDelay = $d === 3 && $k === 0 ? 27 : 2 + $this->rnd(10);
                if ($d === 4 && $k === 1) {
                    $this->at($base->addMinutes(6));
                    E::cancelOrder($id, 'Client parti avant la préparation', $admin);
                } else {
                    $flow($id, [
                        'start' => $base->addMinutes(3),
                        'ready' => $base->addMinutes(3 + $prep),
                        'serve' => $base->addMinutes(3 + $prep + $serveDelay),
                    ]);
                }
                DB::table('app_notifications')->where('order_id', $id)->delete();
            }
        }
        $this->at($today->subDays(4)->addHours(10));
        E::moveStock($itemId('Poulet braisé'), 20, 'restock', 'Livraison du fournisseur', $admin);
        $this->at($today->subDays(2)->addHours(10));
        E::moveStock($itemId('Bière'), -2, 'loss', 'Bouteilles cassées', $admin);

        // ── Aujourd'hui : servie, prête, en préparation, reçue ──
        $ago = fn (int $min) => $now->subMinutes($min)->max($today);

        $lunch = $place($ago(180), [['itemId' => $itemId('Pondu'), 'quantity' => 1], ['itemId' => $itemId('Bière'), 'quantity' => 1]], 3, false, $jean);
        $flow($lunch, ['start' => $ago(176), 'ready' => $ago(160), 'serve' => $ago(155)]);
        DB::table('app_notifications')->where('order_id', $lunch)->delete();

        $ready = $place($ago(32), [
            ['itemId' => $itemId('Poulet braisé'), 'quantity' => 2],
            ['itemId' => $itemId('Frites'), 'quantity' => 1],
            ['itemId' => $itemId('Jus'), 'quantity' => 2],
        ], 10, false, $jean);
        $flow($ready, ['start' => $ago(28), 'ready' => $ago(6)]);

        $preparing = $place($ago(14), [['itemId' => $itemId('Pizza Margherita'), 'quantity' => 1], ['itemId' => $itemId('Bière'), 'quantity' => 2]], 4, true);
        $flow($preparing, ['start' => $ago(9)]);

        $place($ago(3), [['itemId' => $itemId('Brochettes de bœuf'), 'quantity' => 2], ['itemId' => $itemId('Bananes plantain'), 'quantity' => 1]], 15);
    }
}
