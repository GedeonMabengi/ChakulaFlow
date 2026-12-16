<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class ClientFlowTest extends TestCase
{
    use RefreshDatabase;

    public function test_client_flow_from_registration_to_payment_and_invoice(): void
    {
        DB::table('dining_tables')->insert([
            ['number' => 1, 'qr_token' => 'table1'],
            ['number' => 2, 'qr_token' => 'table2'],
        ]);
        $category = DB::table('categories')->insertGetId(['name' => 'Plats']);
        $item = DB::table('items')->insertGetId(['category_id' => $category, 'name' => 'Poulet', 'description' => '', 'price' => 1000, 'stock' => 10]);
        $this->getJson('/menu')->assertOk()->assertJsonPath('items.0.id', $item);
        $this->getJson('/tables/qr/table1')->assertOk()->assertJsonPath('number', 1);
        $this->getJson('/auth/me')->assertUnauthorized();
        $this->postJson('/menu/'.$item.'/favorite')->assertUnauthorized();

        $account = ['name' => 'Jean', 'email' => ' JEAN@exemple.com ', 'phone' => '+243 123 456 789', 'password' => 'secret123', 'role' => 'admin'];
        $auth = $this->postJson('/auth/register', $account)->assertCreated()->assertJsonPath('user.role', 'client')->assertJsonPath('user.email', 'jean@exemple.com')->json();
        $this->app['auth']->forgetGuards();
        $this->withToken($auth['token']);
        $this->getJson('/auth/me')->assertOk()->assertJsonPath('name', 'Jean');
        $this->postJson('/menu/'.$item.'/favorite')->assertOk()->assertJsonPath('favorite', true);
        $this->getJson('/menu')->assertJsonPath('items.0.favorite', true);
        $order = $this->postJson('/orders', ['items' => [['itemId' => $item, 'quantity' => 2]], 'tableNumber' => 1])->assertCreated()->assertJsonPath('status', 'pending_payment')->assertJsonPath('total', 2360)->assertJsonPath('customerId', $auth['user']['id'])->json();
        $path = '/orders/by-code/'.$order['code'];
        $this->getJson($path.'/invoice')->assertNotFound();
        $this->getJson('/me/orders')->assertOk()->assertJsonPath('0.id', $order['id']);
        $this->assertSame(10, (int) DB::table('items')->where('id', $item)->value('stock'));

        $payment = $this->postJson($path.'/pay', ['method' => 'mobile_money'])->assertCreated()->assertJsonPath('checkoutUrl', null)->json('paymentId');
        $this->postJson('/payments/'.$payment.'/simulate', ['outcome' => 'success'])->assertOk()->assertJsonPath('status', 'received');
        $this->postJson('/payments/'.$payment.'/simulate', ['outcome' => 'success'])->assertConflict();
        $this->assertSame(8, (int) DB::table('items')->where('id', $item)->value('stock'));
        $this->assertSame(1, DB::table('invoices')->where('order_id', $order['id'])->count());
        $this->getJson($path.'/invoice')->assertOk()->assertJsonPath('order.total', 2360);
        $this->postJson($path.'/table', ['tableNumber' => 2])->assertOk()->assertJsonPath('tableNumber', 2)->assertJsonPath('code', $order['code']);

        $this->postJson('/auth/logout')->assertNoContent();
        $this->app['auth']->forgetGuards();
        $this->getJson('/auth/me')->assertUnauthorized();
        $this->postJson('/auth/login', ['identifier' => '+243 (123) 456-789', 'password' => 'secret123'])->assertOk()->assertJsonPath('user.id', $auth['user']['id']);
    }

    public function test_guest_can_retry_failed_and_cancelled_payments_and_simulation_is_disabled_with_provider(): void
    {
        DB::table('dining_tables')->insert(['number' => 1, 'qr_token' => 'table1']);
        $category = DB::table('categories')->insertGetId(['name' => 'Plats']);
        $item = DB::table('items')->insertGetId(['category_id' => $category, 'name' => 'Poulet', 'description' => '', 'price' => 1000, 'stock' => 10]);
        $order = $this->postJson('/orders', ['items' => [['itemId' => $item, 'quantity' => 1]], 'tableNumber' => 1])->assertCreated()->assertJsonPath('customerId', null)->json();
        $path = '/orders/by-code/'.$order['code'];
        $payment = $this->postJson($path.'/pay', ['method' => 'card'])->assertCreated()->json('paymentId');
        $this->postJson('/payments/'.$payment.'/simulate', ['outcome' => 'invalid'])->assertBadRequest();
        $this->postJson('/payments/'.$payment.'/simulate', ['outcome' => 'failed'])->assertOk()->assertJsonPath('payment.status', 'failed');
        $payment = $this->postJson($path.'/pay', ['method' => 'card'])->assertCreated()->json('paymentId');
        $this->postJson('/payments/'.$payment.'/cancel')->assertOk()->assertJsonPath('payment.status', 'cancelled');
        $this->postJson('/payments/'.$payment.'/cancel')->assertConflict();
        $this->assertDatabaseCount('invoices', 0);
        $this->assertSame(10, (int) DB::table('items')->where('id', $item)->value('stock'));
        config(['services.cinetpay.apikey' => 'test', 'services.cinetpay.site_id' => 'test']);
        $this->postJson('/payments/'.$payment.'/simulate', ['outcome' => 'success'])->assertForbidden();
        $this->postJson($path.'/pay', ['method' => 'card'])->assertStatus(503);
        $this->getJson('/orders/by-code/inconnu')->assertNotFound();
        $this->getJson('/tables/qr/inconnue')->assertNotFound();
    }
}
