<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

/** Paramètres du restaurant : une ligne JSON `settings.main` fusionnée avec les valeurs par défaut. */
class Settings
{
    // ponytail: un seul restaurant ; l'identifiant sert au QR (`?r=`), ajouter une colonne restaurant_id le jour du multi-restaurant
    public const RESTAURANT_ID = 'chakula-main';

    public const DEFAULTS = [
        'restaurantId' => self::RESTAURANT_ID,
        'restaurantName' => 'Chakula',
        'logoUrl' => null,
        'currency' => '$',
        'currencyCode' => 'USD',
        'vatRate' => 0.18,
        'paymentMethods' => ['mobile_money' => true, 'card' => true, 'cash' => true, 'other' => true],
        'address' => 'Avenue du Commerce, Kinshasa',
        'phone' => '+243 990 000 000',
        'email' => 'contact@chakula.app',
        'hours' => 'Tous les jours, 11h – 23h',
        'rules' => [
            'lateMinutes' => 20,
            'allowCancelBeforePreparation' => true,
            'waiterCanCancel' => false,
            'waiterCanServeWithoutQr' => true,
            'allowTableChangeUntilServed' => true,
        ],
        'notifications' => ['waiter' => true, 'kitchen' => true, 'client' => true, 'kitchenSound' => true],
    ];

    private static ?array $cache = null;

    public static function cinetpayConfigured(): bool
    {
        return (bool) (config('services.cinetpay.apikey') && config('services.cinetpay.site_id'));
    }

    public static function get(): array
    {
        if (self::$cache !== null) {
            return self::$cache;
        }
        $row = DB::table('settings')->where('key', 'main')->value('value');
        $s = $row ? json_decode($row, true) : [];
        $d = self::DEFAULTS;

        return self::$cache = [
            ...$d,
            ...$s,
            'restaurantId' => self::RESTAURANT_ID,
            'paymentMethods' => [...$d['paymentMethods'], ...($s['paymentMethods'] ?? [])],
            'rules' => [...$d['rules'], ...($s['rules'] ?? [])],
            'notifications' => [...$d['notifications'], ...($s['notifications'] ?? [])],
            'cinetpayConfigured' => self::cinetpayConfigured(),
            'demoPayments' => ! self::cinetpayConfigured(),
        ];
    }

    /** Enregistre les réglages complets (déjà validés) et renvoie la version fusionnée. */
    public static function save(array $s): array
    {
        unset($s['cinetpayConfigured'], $s['demoPayments'], $s['restaurantId']);
        DB::table('settings')->updateOrInsert(['key' => 'main'], ['value' => json_encode($s)]);
        self::$cache = null;

        return self::get();
    }

    public static function public(?array $s = null): array
    {
        $s ??= self::get();

        return array_intersect_key($s, array_flip([
            'restaurantId', 'restaurantName', 'logoUrl', 'currency', 'currencyCode', 'vatRate', 'paymentMethods', 'demoPayments',
        ]));
    }

    /** Tests et seed : oublie le cache de la requête en cours. */
    public static function flush(): void
    {
        self::$cache = null;
    }
}
