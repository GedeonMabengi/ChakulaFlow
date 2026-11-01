<?php

use App\Http\Controllers\Client\MenuController as ClientMenuController;
use App\Http\Controllers\Client\OrderController as ClientOrderController;
use App\Http\Controllers\Kitchen\DashboardController as KitchenDashboardController;
use App\Http\Controllers\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Admin\MenuController as AdminMenuController;
use App\Http\Controllers\Admin\ReportController;
use App\Http\Controllers\Admin\SettingController;
use App\Http\Controllers\Admin\StaffController;
use App\Http\Controllers\Admin\TableController;
use App\Http\Controllers\Api\SseController;
use App\Http\Controllers\SuperAdmin\LicenseController;
use App\Http\Controllers\Cashier\CashierController;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Features;

/* ========== PUBLIC / LANDING ========== */
Route::inertia('/', 'welcome', [
    'canRegister' => Features::enabled(Features::registration()),
])->name('landing');

/* ========== DEMO REDIRECT ========== */
Route::redirect('/demo', '/menu/WJJC04VvUUf8JU5xkmoUnn9NxbWsUGAA')->name('demo');

/* ========== CLIENT (QR / PWA) ========== */
Route::prefix('menu/{token}')->group(function () {
    Route::get('/', [ClientMenuController::class, 'index'])->name('client.menu');
    Route::get('/dish/{dish}', [ClientMenuController::class, 'show'])->name('client.dish');
    Route::get('/cart', [ClientOrderController::class, 'cart'])->name('client.cart');
    Route::post('/order', [ClientOrderController::class, 'store'])->name('client.order.store');
});

Route::get('/order/{orderNumber}', [ClientOrderController::class, 'track'])->name('client.order.track');
Route::get('/order/{orderNumber}/payment', [ClientOrderController::class, 'payment'])->name('client.order.payment');
Route::post('/order/{orderNumber}/payment', [ClientOrderController::class, 'processPayment'])->name('client.order.payment.process');
Route::get('/order/{orderNumber}/invoice', [ClientOrderController::class, 'invoice'])->name('client.order.invoice');

/* ========== AUTH REDIRECT ========== */
Route::middleware(['auth', 'verified'])->get('/dashboard', function () {
    return redirect('/');
})->name('dashboard');

/* ========== KITCHEN ========== */
Route::middleware(['auth', 'verified', 'role:chef,server,owner,super_admin'])
    ->prefix('kitchen')
    ->name('kitchen.')
    ->group(function () {
        Route::get('/', [KitchenDashboardController::class, 'index'])->name('dashboard');
        Route::get('/history', [KitchenDashboardController::class, 'history'])->name('history');
        Route::put('/items/{orderItem}', [KitchenDashboardController::class, 'updateItem'])->name('items.update');
    });

/* ========== ADMIN / OWNER ========== */
Route::middleware(['auth', 'verified', 'role:owner,cashier,super_admin'])
    ->prefix('admin')
    ->name('admin.')
    ->group(function () {
        Route::get('/', [AdminDashboardController::class, 'index'])->name('dashboard');

        /* Menu CRUD */
        Route::get('/menu', [AdminMenuController::class, 'index'])->name('menu');
        Route::post('/categories', [AdminMenuController::class, 'storeCategory'])->name('categories.store');
        Route::put('/categories/{category}', [AdminMenuController::class, 'updateCategory'])->name('categories.update');
        Route::delete('/categories/{category}', [AdminMenuController::class, 'destroyCategory'])->name('categories.destroy');
        Route::post('/dishes', [AdminMenuController::class, 'storeDish'])->name('dishes.store');
        Route::put('/dishes/{dish}', [AdminMenuController::class, 'updateDish'])->name('dishes.update');
        Route::delete('/dishes/{dish}', [AdminMenuController::class, 'destroyDish'])->name('dishes.destroy');

        /* Tables */
        Route::get('/tables', [TableController::class, 'index'])->name('tables');
        Route::post('/tables', [TableController::class, 'store'])->name('tables.store');
        Route::get('/tables/download-all-qr', [TableController::class, 'downloadAllQr'])->name('tables.download-all-qr');
        Route::put('/tables/{table}', [TableController::class, 'update'])->name('tables.update');
        Route::post('/tables/{table}/qr', [TableController::class, 'regenerateQr'])->name('tables.qr');
        Route::get('/tables/{table}/download-qr', [TableController::class, 'downloadQr'])->name('tables.download-qr');
        Route::delete('/tables/{table}', [TableController::class, 'destroy'])->name('tables.destroy');

        /* Staff */
        Route::get('/staff', [StaffController::class, 'index'])->name('staff');
        Route::post('/staff', [StaffController::class, 'store'])->name('staff.store');
        Route::put('/staff/{user}', [StaffController::class, 'update'])->name('staff.update');
        Route::post('/staff/{user}/reset', [StaffController::class, 'resetPassword'])->name('staff.reset');
        Route::delete('/staff/{user}', [StaffController::class, 'destroy'])->name('staff.destroy');

        /* Reports */
        Route::get('/reports', [ReportController::class, 'index'])->name('reports');

        /* Settings */
        Route::get('/settings', [SettingController::class, 'index'])->name('settings');
        Route::put('/settings', [SettingController::class, 'update'])->name('settings.update');
    });

/* ========== CASHIER ========== */
Route::middleware(['auth', 'verified', 'role:cashier,owner,super_admin'])
    ->prefix('cashier')
    ->name('cashier.')
    ->group(function () {
        Route::get('/', [CashierController::class, 'index'])->name('index');
        Route::get('/orders/{order}', [CashierController::class, 'show'])->name('show');
        Route::post('/orders/{order}/pay', [CashierController::class, 'pay'])->name('pay');
    });

/* ========== SSE / REALTIME ========== */
Route::get('/api/orders/{orderNumber}/stream', [SseController::class, 'orderStream'])->name('api.order.stream');
Route::middleware(['auth'])->get('/api/kitchen/stream', [SseController::class, 'kitchenStream'])->name('api.kitchen.stream');

/* ========== SUPER ADMIN ========== */
Route::middleware(['auth', 'verified', 'role:super_admin'])
    ->prefix('superadmin')
    ->name('superadmin.')
    ->group(function () {
        Route::get('/licenses', [LicenseController::class, 'index'])->name('licenses');
        Route::post('/licenses', [LicenseController::class, 'store'])->name('licenses.store');
        Route::put('/licenses/{license}', [LicenseController::class, 'update'])->name('licenses.update');
    });

require __DIR__.'/settings.php';
