<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\OrderEngine;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class AdminFlowTest extends TestCase
{
    use RefreshDatabase;

    private function asAdmin(): User
    {
        $this->app['auth']->forgetGuards();
        $user = User::firstOrCreate(['email' => 'admin@test.test'], ['name' => 'Admin', 'role' => 'admin', 'password' => 'secret123']);
        $this->withToken($user->createToken('test')->plainTextToken);

        return $user;
    }

    private function createDish(int $stock = 10): array
    {
        $category = $this->postJson('/admin/categories', ['name' => 'Plats'])->assertCreated()->json('id');

        return $this->postJson('/admin/items', ['name' => 'Poulet', 'categoryId' => $category, 'price' => 1000, 'stock' => $stock])->assertCreated()->json();
    }

    public function test_catalog_stock_history_and_archiving(): void
    {
        $this->asAdmin();
        $item = $this->createDish();
        $other = $this->postJson('/admin/categories', ['name' => 'Boissons'])->assertCreated()->json('id');
        $this->postJson('/admin/categories/reorder', ['ids' => [$other, $item['categoryId']]])->assertOk()->assertJsonPath('0.id', $other);
        $this->postJson('/admin/categories/reorder', ['ids' => [$other, $other]])->assertBadRequest();
        $this->patchJson('/admin/items/'.$item['id'], ['stock' => 12, 'promoPrice' => 800])->assertOk()->assertJsonPath('stock', 12);
        $this->postJson('/admin/stock/'.$item['id'].'/adjust', ['delta' => -3, 'type' => 'loss', 'reason' => 'Casse'])->assertOk()->assertJsonPath('stock', 9);
        $this->postJson('/admin/stock/'.$item['id'].'/adjust', ['delta' => -20, 'type' => 'loss'])->assertConflict();
        $this->postJson('/admin/stock/'.$item['id'].'/adjust', ['delta' => -1, 'type' => 'restock'])->assertBadRequest();
        $this->getJson('/admin/stock/movements?itemId='.$item['id'])->assertOk()->assertJsonCount(3)->assertJsonPath('0.reason', 'Casse');
        $this->getJson('/admin/stock/movements?from=2026-02-30')->assertBadRequest();
        $this->getJson('/admin/items?available=true')->assertJsonCount(1);
        $this->deleteJson('/admin/categories/'.$item['categoryId'])->assertConflict();
        $this->deleteJson('/admin/items/'.$item['id'])->assertNoContent();
        $this->assertDatabaseHas('items', ['id' => $item['id'], 'deleted' => true]);
        $this->getJson('/admin/items/'.$item['id'])->assertNotFound();
        $this->getJson('/menu')->assertJsonCount(0, 'items');
        $this->deleteJson('/admin/categories/'.$item['categoryId'])->assertConflict();
        $this->assertDatabaseCount('stock_movements', 3);
    }

    public function test_user_permissions_password_reset_and_token_revocation(): void
    {
        $admin = $this->asAdmin();
        $this->patchJson('/admin/users/'.$admin->id, ['active' => false])->assertConflict();
        $this->patchJson('/admin/users/'.$admin->id, ['role' => 'client'])->assertConflict();
        $this->deleteJson('/admin/users/'.$admin->id)->assertConflict();
        $user = $this->postJson('/admin/users', ['name' => 'Serveur', 'email' => ' SERVEUR@test.test ', 'phone' => '+243 123 456 789', 'role' => 'waiter', 'password' => 'secret123'])->assertCreated()->assertJsonPath('email', 'serveur@test.test')->json();
        $model = User::findOrFail($user['id']);
        $token = $model->createToken('old')->plainTextToken;
        $password = $this->postJson('/admin/users/'.$model->id.'/reset-password')->assertOk()->json('temporaryPassword');
        $this->assertTrue(Hash::check($password, $model->fresh()->password));
        $this->assertSame(0, $model->tokens()->count());
        $model->createToken('after-reset');
        $this->patchJson('/admin/users/'.$model->id, ['active' => false])->assertOk();
        $this->assertSame(0, $model->tokens()->count());
        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/admin/dashboard')->assertUnauthorized();
        $this->asAdmin();
        $this->getJson('/admin/users?role=waiter')->assertJsonCount(1);
        $this->deleteJson('/admin/users/'.$model->id)->assertNoContent();
    }

    public function test_tables_cannot_be_removed_or_renumbered_while_in_use(): void
    {
        $admin = $this->asAdmin();
        $table = $this->postJson('/admin/tables', ['number' => 1])->assertCreated()->json();
        $new = $this->postJson('/admin/tables/'.$table['id'].'/qr')->assertOk()->json('qrToken');
        $this->assertNotSame($table['qrToken'], $new);
        $this->getJson('/tables/qr/'.$table['qrToken'])->assertNotFound();
        $item = $this->createDish();
        $orderId = OrderEngine::createOrder(['items' => [['itemId' => $item['id'], 'quantity' => 1]], 'tableNumber' => 1]);
        $this->deleteJson('/admin/tables/'.$table['id'])->assertConflict();
        $this->patchJson('/admin/tables/'.$table['id'], ['number' => 2])->assertConflict();
        $this->patchJson('/admin/tables/'.$table['id'], ['active' => false])->assertConflict();
        OrderEngine::cancelOrder($orderId, 'Test', $admin);
        $this->patchJson('/admin/tables/'.$table['id'], ['active' => false])->assertOk();
        $this->getJson('/tables')->assertJsonCount(0);
        $this->getJson('/admin/tables')->assertJsonCount(1);
        $this->deleteJson('/admin/tables/'.$table['id'])->assertNoContent();
    }

    public function test_dashboard_reports_payments_and_invoices_match_sales(): void
    {
        $admin = $this->asAdmin();
        $this->postJson('/admin/tables', ['number' => 1])->assertCreated();
        $item = $this->createDish();
        $id = OrderEngine::createAssistedOrder(['items' => [['itemId' => $item['id'], 'quantity' => 2]], 'tableNumber' => 1, 'payment' => ['method' => 'cash', 'amountReceived' => 3000]], $admin);
        OrderEngine::startOrder($id, $admin);
        $this->travel(10)->minutes();
        OrderEngine::readyOrder($id, $admin);
        $this->travel(5)->minutes();
        OrderEngine::serveOrder($id, $admin);
        $this->getJson('/admin/dashboard')->assertOk()->assertJsonPath('revenueToday', 2360)->assertJsonPath('counts.served', 1)->assertJsonPath('topItems.0.quantity', 2);
        $this->getJson('/admin/reports?period=week')->assertOk()->assertJsonCount(7, 'sales')->assertJsonPath('revenue', 2360)->assertJsonPath('orders', 1)->assertJsonPath('avgBasket', 2360)->assertJsonPath('avgPrepMinutes', 10)->assertJsonPath('avgServeMinutes', 5)->assertJsonPath('stock.consumption.0.quantity', 2);
        $invoice = $this->getJson('/admin/invoices')->assertOk()->assertJsonPath('0.total', 2360)->json('0.id');
        $this->getJson('/admin/invoices/'.$invoice)->assertOk()->assertJsonPath('order.id', $id);
        $payment = $this->getJson('/admin/payments?status=success&method=cash')->assertOk()->json('0.id');
        $this->postJson('/admin/payments/'.$payment.'/refund')->assertOk()->assertJsonPath('status', 'refunded');
        $this->postJson('/admin/payments/'.$payment.'/refund')->assertConflict();
        $this->getJson('/admin/reports?period=invalid')->assertBadRequest();
        $this->getJson('/admin/invoices?from=2026-11-02&to=2026-11-01')->assertBadRequest();
    }

    public function test_settings_upload_and_admin_access(): void
    {
        $this->getJson('/admin/settings')->assertUnauthorized();
        $user = User::create(['name' => 'Cuisine', 'email' => 'kitchen@test.test', 'role' => 'kitchen', 'password' => 'secret123']);
        $this->app['auth']->forgetGuards();
        $this->withToken($user->createToken('t')->plainTextToken)->getJson('/admin/dashboard')->assertForbidden();
        $this->asAdmin();
        $this->patchJson('/admin/settings', ['restaurantName' => 'Chez Jean', 'vatRate' => 0.16, 'rules' => ['lateMinutes' => 15], 'restaurantId' => 'other'])->assertOk()->assertJsonPath('restaurantId', 'chakula-main')->assertJsonPath('rules.lateMinutes', 15)->assertJsonPath('rules.waiterCanCancel', false);
        $this->getJson('/settings/public')->assertJsonPath('restaurantName', 'Chez Jean')->assertJsonMissingPath('rules');
        $this->patchJson('/admin/settings', ['vatRate' => 2])->assertBadRequest();
        $this->patchJson('/admin/settings', ['paymentMethods' => ['cash' => 'true']])->assertBadRequest();
        Storage::fake('public');
        $png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2ioAAAAASUVORK5CYII=';
        $this->postJson('/admin/uploads', ['mime' => 'image/png', 'data' => $png])->assertCreated()->assertJsonStructure(['url']);
        $this->assertCount(1, Storage::disk('public')->allFiles('uploads'));
        $this->postJson('/admin/uploads', ['mime' => 'image/jpeg', 'data' => $png])->assertBadRequest();
        $this->postJson('/admin/uploads', ['mime' => 'image/png', 'data' => 'invalid'])->assertBadRequest();
    }
}
