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

    public function test_additions_table_changes_issues_and_cancellation_keep_stock_consistent(): void
    {
        DB::table('dining_tables')->insert([
            ['number' => 1, 'qr_token' => 'tok1'],
            ['number' => 2, 'qr_token' => 'tok2'],
        ]);
        $cat = DB::table('categories')->insertGetId(['name' => 'Plats']);
        $item = DB::table('items')->insertGetId(['category_id' => $cat, 'name' => 'Poulet', 'description' => '', 'price' => 1000, 'stock' => 10]);
        $body = ['items' => [['itemId' => $item, 'quantity' => 2]], 'tableNumber' => 1, 'payment' => ['method' => 'cash', 'amountReceived' => 100]];
        $this->as('waiter')->postJson('/orders/assisted', $body)->assertBadRequest();
        $this->assertDatabaseCount('orders', 0);
        $this->assertDatabaseCount('stock_movements', 0);
        $body['payment']['amountReceived'] = 3000;
        $order = $this->as('waiter')->postJson('/orders/assisted', $body)->assertCreated()->json();
        $path = '/orders/'.$order['id'];
        $this->as('waiter')->getJson('/orders?source=assisted&tableNumber=1&method=cash')->assertJsonPath('0.id', $order['id']);
        $this->as('waiter')->postJson($path.'/table', ['tableNumber' => 2])->assertOk()->assertJsonPath('code', $order['code']);
        $this->as('kitchen')->getJson('/notifications')->assertOk()->assertJsonPath('0.type', 'table_changed');
        $this->as('kitchen')->postJson('/kitchen/orders/'.$order['id'].'/items/'.$order['items'][0]['id'].'/issue', ['message' => 'Accompagnement indisponible'])->assertOk()->assertJsonPath('items.0.issue', 'Accompagnement indisponible');
        $this->as('kitchen')->postJson('/kitchen/orders/'.$order['id'].'/start')->assertOk();
        $this->as('kitchen')->postJson('/kitchen/orders/'.$order['id'].'/ready')->assertOk();
        $this->as('waiter')->postJson($path.'/items', ['items' => [['itemId' => $item, 'quantity' => 1]], 'payment' => ['method' => 'cash', 'amountReceived' => 1200]])
            ->assertOk()->assertJsonPath('status', 'preparing')->assertJsonPath('readyAt', null)->assertJsonPath('total', 3540);
        $this->assertSame(7, (int) DB::table('items')->where('id', $item)->value('stock'));
        $this->assertSame(3540, (int) DB::table('invoices')->where('order_id', $order['id'])->value('total'));
        $this->as('admin')->postJson($path.'/cancel', ['reason' => 'Client parti'])->assertOk()->assertJsonPath('status', 'cancelled');
        $this->assertSame(10, (int) DB::table('items')->where('id', $item)->value('stock'));
        $this->as('admin')->postJson($path.'/cancel', ['reason' => 'Doublon'])->assertConflict();
        $this->assertSame(10, (int) DB::table('items')->where('id', $item)->value('stock'));
        $this->as('waiter')->postJson('/orders/scan', ['payload' => 'chakulaflow://order/'.$order['code'].'?r=chakula-main'])->assertJsonPath('result', 'cancelled');
        $this->as('kitchen')->getJson('/kitchen/orders/'.$order['id'])->assertNotFound();
    }

    public function test_invalid_filters_return_client_errors_and_clients_cannot_access_staff_routes(): void
    {
        foreach (['date=2026-02-30', 'date[]=2026-01-01', 'tableNumber=0', 'waiterId[]=1', 'method=inconnu', 'status=inconnu', 'source=inconnue'] as $query) {
            $this->as('waiter')->getJson('/orders?'.$query)->assertBadRequest();
        }
        $this->as('waiter')->getJson('/notifications?since[]=invalid')->assertBadRequest();
        $this->as('waiter')->getJson('/notifications?since=invalid')->assertBadRequest();
        $this->as('client')->getJson('/orders')->assertForbidden();
        $this->as('client')->getJson('/kitchen/orders')->assertForbidden();
        $this->as('waiter')->getJson('/kitchen/orders')->assertForbidden();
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
