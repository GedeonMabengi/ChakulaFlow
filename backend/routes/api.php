<?php

use App\Http\Controllers\AdminController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CinetPayController;
use App\Http\Controllers\ClientController;
use App\Http\Controllers\KitchenController;
use App\Http\Controllers\StaffController;
use App\Services\Settings;
use Illuminate\Support\Facades\Route;

// Contrat : mobile/src/lib/api.ts. Les routes des lots L1, L3, L4 (backend/PLAN-LARAVEL.md) s'ajoutent ici.

Route::pattern('id', '[0-9]+');
Route::pattern('itemId', '[0-9]+');

Route::get('/settings/public', fn () => Settings::public());

Route::get('/payments/cinetpay/notify', [CinetPayController::class, 'ping']);
Route::post('/payments/cinetpay/notify', [CinetPayController::class, 'notify']);
Route::match(['get', 'post'], '/payments/cinetpay/return', [CinetPayController::class, 'back']);

Route::middleware('role:admin')->prefix('admin')->controller(AdminController::class)->group(function () {
    Route::get('/dashboard', 'dashboard');
    Route::get('/items', 'items');
    Route::get('/items/{id}', 'item');
    Route::post('/items', 'createItem');
    Route::patch('/items/{id}', 'updateItem');
    Route::delete('/items/{id}', 'deleteItem');
    Route::post('/uploads', 'upload');
    Route::post('/categories', 'createCategory');
    Route::post('/categories/reorder', 'reorderCategories');
    Route::patch('/categories/{id}', 'updateCategory');
    Route::delete('/categories/{id}', 'deleteCategory');
    Route::post('/stock/{id}/adjust', 'adjustStock');
    Route::get('/stock/movements', 'stockMovements');
    Route::get('/users', 'users');
    Route::post('/users', 'createUser');
    Route::patch('/users/{id}', 'updateUser');
    Route::delete('/users/{id}', 'deleteUser');
    Route::post('/users/{id}/reset-password', 'resetPassword');
    Route::get('/tables', 'tables');
    Route::post('/tables', 'createTable');
    Route::patch('/tables/{id}', 'updateTable');
    Route::delete('/tables/{id}', 'deleteTable');
    Route::post('/tables/{id}/qr', 'tableQr');
    Route::get('/payments', 'payments');
    Route::post('/payments/{id}/refund', 'refundPayment');
    Route::get('/invoices', 'invoices');
    Route::get('/invoices/{id}', 'invoice');
    Route::get('/reports', 'reports');
    Route::get('/settings', 'settings');
    Route::patch('/settings', 'updateSettings');
});

Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
Route::post('/auth/forgot', [AuthController::class, 'forgot'])->middleware('throttle:10,1');
Route::post('/auth/logout', [AuthController::class, 'logout']);
Route::get('/auth/me', [AuthController::class, 'me'])->middleware('role');

Route::controller(ClientController::class)->group(function () {
    Route::get('/categories', 'categories');
    Route::get('/menu', 'menu');
    Route::post('/menu/{id}/favorite', 'favorite')->middleware('role');
    Route::get('/tables', 'tables');
    Route::get('/tables/qr/{token}', 'table');
    Route::post('/orders', 'create');
    Route::get('/orders/by-code/{code}', 'show');
    Route::post('/orders/by-code/{code}/pay', 'pay');
    Route::post('/orders/by-code/{code}/table', 'changeTable');
    Route::get('/orders/by-code/{code}/invoice', 'invoice');
    Route::get('/me/orders', 'myOrders')->middleware('role');
    Route::post('/payments/{id}/simulate', 'simulate');
    Route::post('/payments/{id}/cancel', 'cancelPayment');
});

// ── Serveur | admin ──
Route::middleware('role:waiter,admin')->controller(StaffController::class)->group(function () {
    Route::get('/orders', 'index');
    Route::post('/orders/assisted', 'assisted');
    Route::post('/orders/scan', 'scan');
    Route::get('/orders/{id}', 'show');
    Route::post('/orders/{id}/items', 'addItems');
    Route::post('/orders/{id}/table', 'changeTable');
    Route::post('/orders/{id}/serve', 'serve');
    Route::post('/orders/{id}/cancel', 'cancel');
});

Route::get('/notifications', [StaffController::class, 'notifications'])->middleware('role:waiter,kitchen,admin');

// ── Cuisine | admin ──
Route::middleware('role:kitchen,admin')->prefix('kitchen')->controller(KitchenController::class)->group(function () {
    Route::get('/orders', 'index');
    Route::get('/orders/{id}', 'show');
    Route::post('/orders/{id}/start', 'start');
    Route::post('/orders/{id}/ready', 'ready');
    Route::post('/orders/{id}/items/{itemId}/issue', 'issue');
    Route::get('/stats', 'stats');
});
