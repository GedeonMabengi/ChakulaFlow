<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class AdminAccounts
{
    private const ROLES = ['client', 'waiter', 'kitchen', 'admin'];

    public static function users(array $filters): array
    {
        $query = User::query();
        if (isset($filters['role'])) {
            $query->where('role', AdminInput::choice($filters['role'], self::ROLES));
        }
        if ($s = OrderEngine::text($filters['q'] ?? null, 80)) {
            $query->where(fn ($q) => $q->where('name', 'like', "%{$s}%")->orWhere('email', 'like', "%{$s}%")->orWhere('phone', 'like', "%{$s}%"));
        }

        return $query->orderBy('name')->orderBy('id')->get()->map(fn ($u) => Views::user($u))->all();
    }

    private static function contact(array $b, ?int $id): array
    {
        $fields = [];
        foreach (['email', 'phone'] as $key) {
            if (! array_key_exists($key, $b)) {
                continue;
            }
            $value = OrderEngine::text($b[$key], $key === 'email' ? 120 : 30);
            $value = $value ? ($key === 'email' ? mb_strtolower($value) : preg_replace('/[\s.()-]/', '', $value)) : null;
            if ($value && ($key === 'email' ? ! filter_var($value, FILTER_VALIDATE_EMAIL) : ! preg_match('/^\+?\d{6,15}$/', $value))) {
                abort(400, $key === 'email' ? 'Email invalide.' : 'Numéro de téléphone invalide.');
            }
            if ($value && User::where($key, $value)->when($id, fn ($q) => $q->where('id', '!=', $id))->exists()) {
                abort(409, 'Cet email ou numéro est déjà utilisé.');
            }
            $fields[$key] = $value;
        }

        return $fields;
    }

    public static function saveUser(array $b, User $actor, ?int $id = null): array
    {
        return DB::transaction(function () use ($b, $actor, $id) {
            $user = $id === null ? new User : (User::whereKey($id)->lockForUpdate()->first() ?? abort(404, 'Utilisateur introuvable.'));
            $fields = self::contact($b, $id);
            if ($id === null || array_key_exists('name', $b)) {
                $fields['name'] = OrderEngine::text($b['name'] ?? null, 80, 'Le nom est obligatoire.');
            }
            if ($id === null || array_key_exists('role', $b)) {
                $fields['role'] = AdminInput::choice($b['role'] ?? null, self::ROLES);
                if ($id === $actor->id && $fields['role'] !== 'admin') {
                    abort(409, 'Vous ne pouvez pas retirer votre propre rôle administrateur.');
                }
            }
            if (array_key_exists('active', $b)) {
                $fields['active'] = AdminInput::boolean($b['active']);
                if ($id === $actor->id && ! $fields['active']) {
                    abort(409, 'Vous ne pouvez pas désactiver votre propre compte.');
                }
            }
            if ($id === null) {
                $password = $b['password'] ?? null;
                if (! is_string($password) || mb_strlen($password) < 6 || mb_strlen($password) > 200) {
                    abort(400, 'Le mot de passe doit contenir entre 6 et 200 caractères.');
                }
                $fields['password'] = $password;
                $fields['active'] ??= true;
            }
            $previousRole = $user->role;
            $user->fill($fields);
            if (! $user->email && ! $user->phone) {
                abort(400, 'Indiquez un email ou un numéro de téléphone.');
            }
            $user->save();
            if (! $user->active || ($id !== null && $previousRole !== $user->role)) {
                $user->tokens()->delete();
            }

            return Views::user($user->fresh());
        });
    }

    public static function deleteUser(int $id, User $actor): void
    {
        if ($id === $actor->id) {
            abort(409, 'Vous ne pouvez pas supprimer votre propre compte.');
        }
        DB::transaction(function () use ($id) {
            $user = User::whereKey($id)->lockForUpdate()->first() ?? abort(404, 'Utilisateur introuvable.');
            if (DB::table('orders')->where('customer_id', $id)->orWhere('waiter_id', $id)->exists()) {
                abort(409, 'Cet utilisateur a un historique de commandes : désactivez-le plutôt.');
            }
            $user->tokens()->delete();
            $user->delete();
        });
    }

    public static function resetPassword(int $id): array
    {
        return DB::transaction(function () use ($id) {
            $user = User::whereKey($id)->lockForUpdate()->first() ?? abort(404, 'Utilisateur introuvable.');
            $password = Str::random(16);
            $user->update(['password' => $password]);
            $user->tokens()->delete();

            return ['temporaryPassword' => $password];
        });
    }

    private static function table(int $id): object
    {
        return DB::table('dining_tables')->where('id', $id)->lockForUpdate()->first() ?? abort(404, 'Table introuvable.');
    }

    private static function tableView(int $id): array
    {
        return collect(Views::tables(false))->firstWhere('id', $id) ?? abort(404, 'Table introuvable.');
    }

    private static function ensureUnused(int $number): void
    {
        if (DB::table('orders')->where('table_number', $number)->whereIn('status', ['pending_payment', 'received', 'preparing', 'ready'])->exists()) {
            abort(409, 'Des commandes en cours utilisent cette table.');
        }
    }

    public static function saveTable(array $b, ?int $id = null): array
    {
        return DB::transaction(function () use ($b, $id) {
            $table = $id !== null ? self::table($id) : null;
            $fields = [];
            if ($id === null || array_key_exists('number', $b)) {
                $number = AdminInput::integer($b['number'] ?? null, 1, 9999);
                if (DB::table('dining_tables')->where('number', $number)->when($id, fn ($q) => $q->where('id', '!=', $id))->exists()) {
                    abort(409, 'Ce numéro de table existe déjà.');
                }
                $fields['number'] = $number;
            }
            if (array_key_exists('active', $b)) {
                $fields['active'] = AdminInput::boolean($b['active']);
            }
            if ($table && ((isset($fields['number']) && $fields['number'] !== (int) $table->number) || ($fields['active'] ?? true) === false)) {
                self::ensureUnused($table->number);
            }
            if ($id === null) {
                $id = DB::table('dining_tables')->insertGetId([...$fields, 'qr_token' => Str::random(32)]);
            } elseif ($fields) {
                DB::table('dining_tables')->where('id', $id)->update($fields);
            }

            return self::tableView($id);
        });
    }

    public static function deleteTable(int $id): void
    {
        DB::transaction(function () use ($id) {
            self::ensureUnused(self::table($id)->number);
            DB::table('dining_tables')->where('id', $id)->delete();
        });
    }

    public static function tableQr(int $id): array
    {
        return DB::transaction(function () use ($id) {
            self::table($id);
            DB::table('dining_tables')->where('id', $id)->update(['qr_token' => Str::random(32)]);

            return self::tableView($id);
        });
    }
}
