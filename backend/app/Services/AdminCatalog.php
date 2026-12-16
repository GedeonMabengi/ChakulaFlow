<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;

class AdminCatalog
{
    public static function item(int $id, bool $lock = false): object
    {
        return DB::table('items')->where('id', $id)->where('deleted', false)->when($lock, fn ($q) => $q->lockForUpdate())->first()
            ?? abort(404, 'Article introuvable.');
    }

    public static function items(array $filters): array
    {
        $query = DB::table('items')->where('deleted', false);
        if ($s = OrderEngine::text($filters['q'] ?? null, 80)) {
            $query->where('name', 'like', "%{$s}%");
        }
        if (isset($filters['categoryId'])) {
            $query->where('category_id', AdminInput::queryId($filters['categoryId']));
        }
        if (isset($filters['available'])) {
            $query->where('available', AdminInput::queryBool($filters['available']));
        }
        if (isset($filters['lowStock']) && AdminInput::queryBool($filters['lowStock'])) {
            $query->whereColumn('stock', '<=', 'alert_threshold');
        }

        return $query->orderBy('category_id')->orderBy('position')->orderBy('id')->get()->map(fn ($i) => Views::item($i))->all();
    }

    private static function fields(array $b, bool $partial): array
    {
        $f = [];
        if (! $partial || array_key_exists('name', $b)) {
            $f['name'] = OrderEngine::text($b['name'] ?? null, 80, "Le nom de l'article est obligatoire.");
        }
        if (! $partial || array_key_exists('categoryId', $b)) {
            $id = AdminInput::integer($b['categoryId'] ?? null, 1);
            DB::table('categories')->where('id', $id)->exists() || abort(400, 'Catégorie inconnue.');
            $f['category_id'] = $id;
        }
        if (! $partial || array_key_exists('price', $b)) {
            $f['price'] = AdminInput::integer($b['price'] ?? null);
        }
        foreach (['description' => ['description', 500], 'imageUrl' => ['image_url', 500]] as $key => [$column, $max]) {
            if (array_key_exists($key, $b)) {
                $f[$column] = OrderEngine::text($b[$key], $max) ?? ($key === 'description' ? '' : null);
            }
        }
        foreach (['stock' => ['stock', -1000000, 1000000000], 'alertThreshold' => ['alert_threshold', 0, 1000000000], 'position' => ['position', 0, 1000000000], 'prepMinutes' => ['prep_minutes', 0, 600], 'promoPrice' => ['promo_price', 0, 1000000000]] as $key => [$column, $min, $max]) {
            if (array_key_exists($key, $b)) {
                $f[$column] = $b[$key] === null && in_array($key, ['prepMinutes', 'promoPrice']) ? null : AdminInput::integer($b[$key], $min, $max);
            }
        }
        if (array_key_exists('available', $b)) {
            $f['available'] = AdminInput::boolean($b['available']);
        }

        return $f;
    }

    public static function saveItem(array $b, User $actor, ?int $id = null): array
    {
        $fields = self::fields($b, $id !== null);

        return DB::transaction(function () use ($fields, $actor, $id) {
            $stock = $fields['stock'] ?? null;
            unset($fields['stock']);
            if ($id === null) {
                $fields['position'] ??= (DB::table('items')->where('category_id', $fields['category_id'])->max('position') ?? -1) + 1;
                $id = DB::table('items')->insertGetId([...$fields, 'description' => $fields['description'] ?? '', 'stock' => 0]);
                if ($stock) {
                    OrderEngine::moveStock($id, $stock, 'restock', 'Stock initial', $actor);
                }
            } else {
                $item = self::item($id, true);
                if ($fields) {
                    DB::table('items')->where('id', $id)->update($fields);
                }
                if ($stock !== null && $stock !== (int) $item->stock) {
                    OrderEngine::moveStock($id, $stock - $item->stock, 'adjustment', 'Modification de la fiche article', $actor);
                }
            }

            return Views::item(self::item($id));
        });
    }

    public static function deleteItem(int $id): void
    {
        DB::transaction(function () use ($id) {
            self::item($id, true);
            $used = DB::table('order_items')->where('item_id', $id)->exists() || DB::table('stock_movements')->where('item_id', $id)->exists();
            if ($used) {
                DB::table('items')->where('id', $id)->update(['deleted' => true, 'available' => false]);
            } else {
                DB::table('items')->where('id', $id)->delete();
            }
            DB::table('favorites')->where('item_id', $id)->delete();
        });
    }

    public static function category(int $id): object
    {
        return DB::table('categories')->find($id) ?? abort(404, 'Catégorie introuvable.');
    }

    public static function saveCategory(array $b, ?int $id = null): object
    {
        if ($id !== null) {
            self::category($id);
        }
        $name = OrderEngine::text($b['name'] ?? null, 60, 'Le nom de la catégorie est obligatoire.');
        if (DB::table('categories')->where('name', $name)->when($id, fn ($q) => $q->where('id', '!=', $id))->exists()) {
            abort(409, 'Cette catégorie existe déjà.');
        }
        if ($id === null) {
            $id = DB::table('categories')->insertGetId(['name' => $name, 'position' => (DB::table('categories')->max('position') ?? -1) + 1]);
        } else {
            DB::table('categories')->where('id', $id)->update(['name' => $name]);
        }

        return self::category($id);
    }

    public static function deleteCategory(int $id): void
    {
        self::category($id);
        // Même un article archivé conserve sa catégorie et son historique.
        if (DB::table('items')->where('category_id', $id)->exists()) {
            abort(409, 'Cette catégorie contient des articles, y compris archivés.');
        }
        DB::table('categories')->where('id', $id)->delete();
    }

    public static function reorder(mixed $ids): array
    {
        if (! is_array($ids) || ! array_is_list($ids)) {
            abort(400, 'Liste de catégories invalide.');
        }
        foreach ($ids as $id) {
            AdminInput::integer($id, 1);
        }
        if (count(array_unique($ids)) !== count($ids)) {
            abort(400, 'Liste de catégories invalide.');
        }

        return DB::transaction(function () use ($ids) {
            $all = DB::table('categories')->lockForUpdate()->pluck('id')->all();
            if (count($all) !== count($ids) || array_diff($all, $ids)) {
                abort(400, 'Indiquez toutes les catégories une seule fois.');
            }
            foreach ($ids as $position => $id) {
                DB::table('categories')->where('id', $id)->update(['position' => $position]);
            }

            return DB::table('categories')->orderBy('position')->orderBy('id')->get()->all();
        });
    }

    public static function adjust(int $id, array $b, User $actor): array
    {
        $delta = AdminInput::integer($b['delta'] ?? null, -100000, 100000);
        $type = AdminInput::choice($b['type'] ?? null, ['restock', 'adjustment', 'loss']);
        if ($delta === 0 || ($type === 'restock' && $delta < 0) || ($type === 'loss' && $delta > 0)) {
            abort(400, 'Quantité incompatible avec le type de mouvement.');
        }
        $reason = OrderEngine::text($b['reason'] ?? null, 200);

        return DB::transaction(function () use ($id, $delta, $type, $reason, $actor) {
            $item = self::item($id, true);
            if ($delta < 0 && $item->stock + $delta < 0) {
                abort(409, 'Stock insuffisant.');
            }
            OrderEngine::moveStock($id, $delta, $type, $reason, $actor);

            return Views::item(self::item($id));
        });
    }

    public static function movements(array $filters): array
    {
        $query = AdminInput::dates(DB::table('stock_movements as m')->join('items as i', 'i.id', '=', 'm.item_id')->leftJoin('orders as o', 'o.id', '=', 'm.order_id'), $filters, 'm.created_at');
        if (isset($filters['itemId'])) {
            $query->where('m.item_id', AdminInput::queryId($filters['itemId']));
        }
        if (isset($filters['type'])) {
            $query->where('m.type', AdminInput::choice($filters['type'], ['restock', 'adjustment', 'loss', 'order', 'cancel']));
        }

        return $query->orderByDesc('m.created_at')->orderByDesc('m.id')->limit(500)->get(['m.*', 'i.name as item_name', 'o.number as order_number'])->map(fn ($m) => [
            'id' => (int) $m->id, 'itemId' => (int) $m->item_id, 'itemName' => $m->item_name,
            'delta' => (int) $m->delta, 'type' => $m->type, 'reason' => $m->reason, 'userName' => $m->user_name,
            'orderNumber' => $m->order_number === null ? null : (int) $m->order_number, 'createdAt' => Views::iso($m->created_at),
        ])->all();
    }
}
