<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\CinetPay;
use App\Services\OrderEngine;
use App\Services\Settings;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Factory;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CinetPayFlowTest extends TestCase
{
    use RefreshDatabase;

    private int $itemId;

    protected function setUp(): void
    {
        parent::setUp();
        config([
            'app.url' => 'https://restaurant.test',
            'services.cinetpay.apikey' => 'test-api-key',
            'services.cinetpay.site_id' => '123456',
            'services.cinetpay.secret_key' => 'test-secret',
        ]);
        Http::preventStrayRequests();
        DB::table('dining_tables')->insert(['number' => 1, 'qr_token' => 'table1']);
        $category = DB::table('categories')->insertGetId(['name' => 'Plats']);
        $this->itemId = DB::table('items')->insertGetId(['category_id' => $category, 'name' => 'Poulet', 'description' => '', 'price' => 1000, 'stock' => 20]);
    }

    private function order(): array
    {
        return $this->postJson('/orders', ['items' => [['itemId' => $this->itemId, 'quantity' => 2]], 'tableNumber' => 1])->assertCreated()->json();
    }

    private function fakeProvider(array $verification = [], int $checkHttpStatus = 200): void
    {
        $this->resetHttp();
        Http::fake([
            CinetPay::API => Http::response(['code' => '201', 'data' => ['payment_url' => 'https://checkout.cinetpay.com/payment/test']], 200),
            CinetPay::API.'/check' => Http::response($verification ?: ['code' => '00', 'data' => ['status' => 'ACCEPTED', 'amount' => '23.60', 'currency' => 'USD']], $checkHttpStatus),
        ]);
    }

    private function resetHttp(): void
    {
        // Http::fake ajoute des callbacks ; remplacer la factory pour changer de réponse dans un test.
        Http::swap(new Factory);
        Http::preventStrayRequests();
    }

    private function pay(array $order, string $method = 'mobile_money'): object
    {
        $id = $this->postJson('/orders/by-code/'.$order['code'].'/pay', ['method' => $method])
            ->assertCreated()->assertJsonPath('checkoutUrl', 'https://checkout.cinetpay.com/payment/test')->json('paymentId');

        return DB::table('payments')->find($id);
    }

    private function notify(string $reference, array $extra = [], ?string $token = null)
    {
        $payload = ['cpm_site_id' => '123456', 'cpm_trans_id' => $reference, ...$extra];
        $token ??= hash_hmac('sha256', implode('', $payload), 'test-secret');

        return $this->call('POST', '/payments/cinetpay/notify', [], [], [], [
            'CONTENT_TYPE' => 'application/x-www-form-urlencoded',
            'HTTP_ACCEPT' => 'application/json',
            'HTTP_X_TOKEN' => $token,
        ], http_build_query($payload));
    }

    public function test_checkout_sends_exact_amount_currency_channels_and_public_callback_urls(): void
    {
        $this->fakeProvider();
        $order = $this->order();
        $payment = $this->pay($order, 'card');
        Http::assertSent(fn (Request $r) => $r->url() === CinetPay::API
            && $r['apikey'] === 'test-api-key' && $r['site_id'] === '123456'
            && $r['amount'] === '23.60' && $r['currency'] === 'USD'
            && $r['transaction_id'] === $payment->reference && $r['channels'] === 'CREDIT_CARD'
            && $r['notify_url'] === 'https://restaurant.test/payments/cinetpay/notify'
            && $r['return_url'] === 'https://restaurant.test/payments/cinetpay/return');
        $this->assertSame('USD', $payment->currency);
        $this->assertSame('pending', $payment->status);
        $this->assertDatabaseCount('invoices', 0);
        $this->assertSame(20, (int) DB::table('items')->value('stock'));
        $this->postJson('/payments/'.$payment->id.'/simulate', ['outcome' => 'success'])->assertForbidden();
    }

    public function test_signed_notification_verifies_server_side_and_replays_have_no_side_effect(): void
    {
        $this->fakeProvider();
        $order = $this->order();
        $payment = $this->pay($order);
        // Espaces et valeur vide signés : les middlewares Laravel ne doivent pas changer les octets décodés.
        $this->notify($payment->reference, ['signature' => '  valeur signée  ', 'empty' => ''])->assertOk();
        $this->notify($payment->reference)->assertOk();
        Http::assertSentCount(2); // initialisation + une seule vérification
        Http::assertSent(fn (Request $r) => $r->url() === CinetPay::API.'/check' && $r['transaction_id'] === $payment->reference);
        $this->assertDatabaseHas('orders', ['id' => $order['id'], 'status' => 'received']);
        $this->assertDatabaseCount('invoices', 1);
        $this->assertDatabaseCount('stock_movements', 1);
        $this->assertSame(18, (int) DB::table('items')->value('stock'));
        DB::table('payments')->where('id', $payment->id)->update(['status' => 'refunded']);
        $this->notify($payment->reference)->assertOk();
        $this->assertDatabaseHas('payments', ['id' => $payment->id, 'status' => 'refunded']);
        Http::assertSentCount(2);
    }

    public function test_unsigned_tampered_wrong_site_and_malformed_notifications_are_rejected(): void
    {
        $this->fakeProvider();
        $payment = $this->pay($this->order());
        $this->notify($payment->reference, token: '')->assertForbidden();
        $this->notify($payment->reference, token: str_repeat('0', 64))->assertForbidden();
        $this->notify($payment->reference, ['cpm_site_id' => '654321'])->assertForbidden();
        $this->postJson('/payments/cinetpay/notify', ['cpm_trans_id' => $payment->reference])->assertStatus(415);
        $this->call('POST', '/payments/cinetpay/notify', [], [], [], ['CONTENT_TYPE' => 'application/x-www-form-urlencoded'], 'cpm_trans_id[]=x')->assertBadRequest();
        Http::assertSentCount(1);
        $this->assertDatabaseCount('invoices', 0);
    }

    public function test_order_polling_can_confirm_a_payment_when_the_webhook_has_not_arrived(): void
    {
        $this->fakeProvider();
        $order = $this->order();
        $payment = $this->pay($order);
        // La vérification doit conserver la devise de la tentative malgré un changement de paramètres.
        Settings::save([...Settings::get(), 'currencyCode' => 'CDF']);
        $this->getJson('/orders/by-code/'.$order['code'])->assertOk()->assertJsonPath('status', 'received');
        $this->getJson('/orders/by-code/'.$order['code'])->assertOk()->assertJsonPath('payment.status', 'success');
        $this->assertDatabaseHas('payments', ['id' => $payment->id, 'currency' => 'USD']);
        Http::assertSentCount(2);
        $this->assertDatabaseCount('invoices', 1);
    }

    public function test_wrong_amount_currency_or_reference_never_activates_the_order(): void
    {
        foreach ([['amount' => '24.00'], ['amount' => '23.59'], ['amount' => '23.599'], ['currency' => 'CDF'], ['transaction_id' => 'OTHER']] as $mismatch) {
            $this->fakeProvider(['code' => '00', 'data' => [...['status' => 'ACCEPTED', 'amount' => '23.60', 'currency' => 'USD'], ...$mismatch]]);
            $order = $this->order();
            $payment = $this->pay($order);
            $response = $this->notify($payment->reference);
            $response->assertStatus(isset($mismatch['transaction_id']) ? 503 : 200);
            $this->assertDatabaseHas('orders', ['id' => $order['id'], 'status' => 'pending_payment']);
        }
        $this->assertDatabaseCount('invoices', 0);
        $this->assertDatabaseCount('stock_movements', 0);
    }

    public function test_refused_cancelled_and_pending_provider_states_do_not_consume_stock(): void
    {
        foreach (['REFUSED' => 'failed', 'CANCELED' => 'failed', 'CANCELLED' => 'failed', 'PENDING' => 'pending', 'WAITING_FOR_CUSTOMER' => 'pending'] as $provider => $expected) {
            $this->fakeProvider(['code' => $provider === 'REFUSED' ? '600' : '00', 'data' => ['status' => $provider]]);
            $order = $this->order();
            $payment = $this->pay($order);
            $this->notify($payment->reference, ['status' => 'ACCEPTED'])->assertOk();
            $this->assertDatabaseHas('payments', ['id' => $payment->id, 'status' => $expected]);
            $this->assertDatabaseHas('orders', ['id' => $order['id'], 'status' => 'pending_payment']);
        }
        $this->assertDatabaseCount('stock_movements', 0);
        $this->assertDatabaseCount('invoices', 0);
    }

    public function test_provider_outage_keeps_payment_pending_and_webhook_retry_is_possible(): void
    {
        $this->fakeProvider();
        $order = $this->order();
        $payment = $this->pay($order);
        $this->resetHttp();
        Http::fake([CinetPay::API.'/check' => Http::failedConnection()]);
        $this->getJson('/orders/by-code/'.$order['code'])->assertOk()->assertJsonPath('status', 'pending_payment');
        $this->notify($payment->reference)->assertStatus(503);
        $this->assertDatabaseHas('payments', ['id' => $payment->id, 'status' => 'pending']);
        $this->fakeProvider();
        $this->notify($payment->reference)->assertOk();
        $this->assertDatabaseCount('invoices', 1);
    }

    public function test_checkout_failures_mark_attempt_failed_and_allow_retry(): void
    {
        $order = $this->order();
        foreach ([Http::response(['code' => '609'], 200), Http::response('<html>Erreur</html>', 502), Http::failedConnection(), Http::response(['code' => '201', 'data' => ['payment_url' => 'javascript:alert(1)']], 200)] as $failure) {
            $this->resetHttp();
            Http::fake([CinetPay::API => $failure]);
            $this->postJson('/orders/by-code/'.$order['code'].'/pay', ['method' => 'mobile_money'])->assertStatus(502);
            $this->assertSame('failed', DB::table('payments')->orderByDesc('id')->value('status'));
        }
        $this->assertDatabaseCount('invoices', 0);
        $this->fakeProvider();
        $this->pay($order);
    }

    public function test_late_acceptance_after_order_cancellation_alerts_admin_without_reactivating_order(): void
    {
        $this->fakeProvider();
        $order = $this->order();
        $payment = $this->pay($order);
        $admin = User::create(['name' => 'Admin', 'email' => 'admin@test.test', 'role' => 'admin', 'password' => 'secret123']);
        OrderEngine::cancelOrder($order['id'], 'Client parti', $admin);
        $this->notify($payment->reference)->assertOk();
        $this->notify($payment->reference)->assertOk();
        $this->assertDatabaseHas('orders', ['id' => $order['id'], 'status' => 'cancelled']);
        $this->assertDatabaseHas('payments', ['id' => $payment->id, 'status' => 'success']);
        $this->assertDatabaseHas('app_notifications', ['type' => 'item_issue', 'order_id' => $order['id'], 'audience' => 'admin']);
        $this->assertDatabaseCount('stock_movements', 0);
        $this->assertDatabaseCount('invoices', 0);
    }

    public function test_two_accepted_attempts_activate_the_order_only_once(): void
    {
        $this->fakeProvider();
        $order = $this->order();
        $first = $this->pay($order);
        $second = $this->pay($order);
        $this->notify($first->reference)->assertOk();
        $this->notify($second->reference)->assertOk();
        $this->assertDatabaseCount('stock_movements', 1);
        $this->assertDatabaseCount('invoices', 1);
        $this->assertDatabaseHas('app_notifications', ['type' => 'item_issue', 'order_id' => $order['id']]);
    }

    public function test_configuration_and_amount_validation_happen_before_creating_an_attempt(): void
    {
        $order = $this->order();
        config(['services.cinetpay.secret_key' => null]);
        $this->postJson('/orders/by-code/'.$order['code'].'/pay', ['method' => 'card'])->assertStatus(503);
        config(['services.cinetpay.secret_key' => 'test-secret', 'app.url' => 'http://localhost:8000']);
        $this->postJson('/orders/by-code/'.$order['code'].'/pay', ['method' => 'card'])->assertStatus(503);
        config(['app.url' => 'https://restaurant.test']);
        Settings::save([...Settings::get(), 'currencyCode' => 'CDF']);
        // 23,60 CDF ne doit pas être arrondi silencieusement à 24.
        $this->postJson('/orders/by-code/'.$order['code'].'/pay', ['method' => 'card'])->assertBadRequest();
        Http::assertNothingSent();
        $this->assertDatabaseCount('payments', 0);
    }

    public function test_browser_return_and_notification_probe_never_confirm_payment(): void
    {
        $this->fakeProvider();
        $order = $this->order();
        $payment = $this->pay($order);
        $this->get('/payments/cinetpay/return?status=ACCEPTED')->assertOk()->assertSee('statut vérifié');
        $this->post('/payments/cinetpay/return', ['status' => 'ACCEPTED'])->assertOk();
        $this->get('/payments/cinetpay/notify?cpm_trans_id='.$payment->reference)->assertOk();
        $this->assertDatabaseHas('payments', ['id' => $payment->id, 'status' => 'pending']);
        Http::assertSentCount(1);
    }

    public function test_http_errors_and_malformed_verification_responses_do_not_confirm_payment(): void
    {
        $this->fakeProvider();
        $order = $this->order();
        $payment = $this->pay($order);
        foreach ([Http::response(['code' => '00', 'data' => ['status' => 'ACCEPTED', 'amount' => '23.60', 'currency' => 'USD']], 500), Http::response('not-json', 200), Http::response(['code' => '609', 'data' => ['status' => 'ACCEPTED']], 200)] as $response) {
            $this->resetHttp();
            Http::fake([CinetPay::API.'/check' => $response]);
            $this->notify($payment->reference)->assertStatus(503);
            $this->assertDatabaseHas('payments', ['id' => $payment->id, 'status' => 'pending']);
        }
        $this->assertDatabaseCount('invoices', 0);
        $this->assertDatabaseCount('stock_movements', 0);
    }
}
