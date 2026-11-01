<?php

use App\Http\Controllers\KitchenController;
use App\Http\Controllers\StaffController;
use App\Services\Settings;
use Illuminate\Support\Facades\Route;

// Contrat : mobile/src/lib/api.ts. Les routes des lots L1, L3, L4 (backend/PLAN-LARAVEL.md) s'ajoutent ici.

Route::pattern('id', '[0-9]+');
Route::pattern('itemId', '[0-9]+');

Route::get('/settings/public', fn () => Settings::public());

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
