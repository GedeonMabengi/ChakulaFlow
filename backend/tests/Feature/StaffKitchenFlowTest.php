<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

/** Flux L2 : commande assistée (espèces) -> cuisine -> prête -> scan serveur -> servie, + droits par rôle. */
class StaffKitchenFlowTest extends TestCase
{
    use RefreshDatabase;

    private function as(string $role)
    {
        // Le guard garde l'utilisateur d'une requête à l'autre dans un même test.
        $this->app['auth']->forgetGuards();
        $u = User::firstOrCreate(['email' => "{$role}@t.test"], ['name' => ucfirst($role), 'role' => $role, 'password' => 'secret123']);

        return $this->withToken($u->createToken('t')->plainTextToken);
    }

    public function test_assisted_order_goes_through_kitchen_and_is_served(): void
    {
        DB::table('dining_tables')->insert(['number' => 1, 'qr_token' => 'tok1']);
        $cat = DB::table('categories')->insertGetId(['name' => 'Plats']);
        $item = DB::table('items')->insertGetId(['category_id' => $cat, 'name' => 'Poulet', 'description' => '', 'price' => 1000, 'stock' => 10]);

        $waiter = fn () => $this->as('waiter');
        $kitchen = fn () => $this->as('kitchen');
        $waiter()->getJson('/orders')->assertOk();

        $this->app['auth']->forgetGuards();
        $this->withToken('')->getJson('/orders')->assertStatus(401);

        $o = $waiter()->postJson('/orders/assisted', [
            'items' => [['itemId' => $item, 'quantity' => 2]],
            'tableNumber' => 1,
            'payment' => ['method' => 'cash', 'amountReceived' => 3000],
        ])->assertCreated()
            ->assertJsonPath('status', 'received')
            ->assertJsonPath('total', 2360) // 2000 + TVA 18 %
            ->assertJsonPath('payment.reference', null) // masquée pour le serveur
            ->json();
        $this->assertSame(8, (int) DB::table('items')->where('id', $item)->value('stock'));
        $this->assertSame(1, DB::table('invoices')->where('order_id', $o['id'])->count());

        $qr = "chakulaflow://order/{$o['code']}?r=chakula-main";
        $waiter()->postJson('/orders/scan', ['payload' => $qr])->assertJsonPath('result', 'not_ready');

        $k = $kitchen()->getJson('/kitchen/orders')->assertOk()->json();
        $this->assertSame($o['id'], $k[0]['id']);
        $this->assertArrayNotHasKey('total', $k[0]);
        $kitchen()->postJson("/kitchen/orders/{$o['id']}/ready")->assertStatus(409);
        $kitchen()->postJson("/kitchen/orders/{$o['id']}/start")->assertJsonPath('status', 'preparing');
        $kitchen()->postJson("/kitchen/orders/{$o['id']}/ready")->assertJsonPath('status', 'ready');
        $kitchen()->getJson('/orders')->assertStatus(403);

        $types = collect($waiter()->getJson('/notifications')->assertOk()->json())->pluck('type');
        $this->assertContains('order_ready', $types);

        $waiter()->postJson('/orders/scan', ['payload' => $qr])->assertJsonPath('result', 'ok');
        $waiter()->postJson('/orders/scan', ['payload' => 'chakulaflow://order/x?r=autre'])->assertJsonPath('result', 'other_restaurant');
        $waiter()->postJson("/orders/{$o['id']}/cancel", ['reason' => 'test'])->assertStatus(403);
        $waiter()->postJson("/orders/{$o['id']}/serve")->assertOk()->assertJsonPath('status', 'served');
        $waiter()->postJson("/orders/{$o['id']}/serve")->assertStatus(409)->assertJsonPath('error', 'Cette commande a déjà été servie.');
    }
}
