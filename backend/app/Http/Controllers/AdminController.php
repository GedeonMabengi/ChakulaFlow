<?php

namespace App\Http\Controllers;

use App\Services\AdminAccounts;
use App\Services\AdminAnalytics;
use App\Services\AdminCatalog;
use App\Services\AdminSettings;
use App\Services\Settings;
use App\Services\Views;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/** Adaptation HTTP du contrat mobile ; les règles métier restent dans les services. */
class AdminController extends Controller
{
    public function dashboard()
    {
        return AdminAnalytics::dashboard();
    }

    public function items(Request $r)
    {
        return AdminCatalog::items($r->query());
    }

    public function item(int $id)
    {
        return Views::item(AdminCatalog::item($id));
    }

    public function createItem(Request $r)
    {
        return response()->json(AdminCatalog::saveItem($r->all(), $r->user()), 201);
    }

    public function updateItem(Request $r, int $id)
    {
        return AdminCatalog::saveItem($r->all(), $r->user(), $id);
    }

    public function deleteItem(int $id)
    {
        AdminCatalog::deleteItem($id);

        return response()->noContent();
    }

    public function upload(Request $r)
    {
        $extensions = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp'];
        $mime = $r->input('mime');
        if (! is_string($mime) || ! isset($extensions[$mime])) {
            abort(400, 'Format non pris en charge (JPEG, PNG ou WebP).');
        }
        $data = $r->input('data');
        if (! is_string($data)) {
            abort(400, 'Image manquante.');
        }
        if (strlen($data) > 4 * (int) ceil(5 * 1024 * 1024 / 3)) {
            abort(413, 'Image trop lourde (5 Mo maximum).');
        }
        $bytes = base64_decode($data, true);
        if ($bytes === false || $bytes === '') {
            abort(400, 'Image invalide.');
        }
        if (strlen($bytes) > 5 * 1024 * 1024) {
            abort(413, 'Image trop lourde (5 Mo maximum).');
        }
        $info = @getimagesizefromstring($bytes);
        if (! $info || $info['mime'] !== $mime) {
            abort(400, 'Image invalide.');
        }
        $path = 'uploads/'.Str::random(32).'.'.$extensions[$mime];
        Storage::disk('public')->put($path, $bytes) || abort(500, "L'image n'a pas pu être enregistrée.");

        return response()->json(['url' => Storage::disk('public')->url($path)], 201);
    }

    public function createCategory(Request $r)
    {
        return response()->json(AdminCatalog::saveCategory($r->all()), 201);
    }

    public function updateCategory(Request $r, int $id)
    {
        return AdminCatalog::saveCategory($r->all(), $id);
    }

    public function deleteCategory(int $id)
    {
        AdminCatalog::deleteCategory($id);

        return response()->noContent();
    }

    public function reorderCategories(Request $r)
    {
        return AdminCatalog::reorder($r->input('ids'));
    }

    public function adjustStock(Request $r, int $id)
    {
        return AdminCatalog::adjust($id, $r->all(), $r->user());
    }

    public function stockMovements(Request $r)
    {
        return AdminCatalog::movements($r->query());
    }

    public function users(Request $r)
    {
        return AdminAccounts::users($r->query());
    }

    public function createUser(Request $r)
    {
        return response()->json(AdminAccounts::saveUser($r->all(), $r->user()), 201);
    }

    public function updateUser(Request $r, int $id)
    {
        return AdminAccounts::saveUser($r->all(), $r->user(), $id);
    }

    public function deleteUser(Request $r, int $id)
    {
        AdminAccounts::deleteUser($id, $r->user());

        return response()->noContent();
    }

    public function resetPassword(int $id)
    {
        return AdminAccounts::resetPassword($id);
    }

    public function tables()
    {
        return Views::tables(false);
    }

    public function createTable(Request $r)
    {
        return response()->json(AdminAccounts::saveTable($r->all()), 201);
    }

    public function updateTable(Request $r, int $id)
    {
        return AdminAccounts::saveTable($r->all(), $id);
    }

    public function deleteTable(int $id)
    {
        AdminAccounts::deleteTable($id);

        return response()->noContent();
    }

    public function tableQr(int $id)
    {
        return AdminAccounts::tableQr($id);
    }

    public function payments(Request $r)
    {
        return AdminAnalytics::payments($r->query());
    }

    public function refundPayment(int $id)
    {
        return AdminAnalytics::refund($id);
    }

    public function invoices(Request $r)
    {
        return AdminAnalytics::invoices($r->query());
    }

    public function invoice(int $id)
    {
        return Views::invoiceDoc(Views::invoiceQuery()->where('i.id', $id)->first() ?? abort(404, 'Facture introuvable.'));
    }

    public function reports(Request $r)
    {
        return AdminAnalytics::reports($r->query('period', 'week'));
    }

    public function settings()
    {
        return Settings::get();
    }

    public function updateSettings(Request $r)
    {
        return AdminSettings::update($r->all());
    }
}
