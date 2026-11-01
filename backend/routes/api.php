<?php

use App\Services\Settings;
use Illuminate\Support\Facades\Route;

// Contrat : mobile/src/lib/api.ts. Les routes des lots L1 à L4 (backend/PLAN-LARAVEL.md) s'ajoutent ici.

Route::get('/settings/public', fn () => Settings::public());
