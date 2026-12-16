<?php

namespace App\Services;

class AdminSettings
{
    public static function update(array $b): array
    {
        $s = Settings::get();
        foreach (['restaurantName' => 80, 'currency' => 8, 'address' => 200, 'phone' => 40, 'email' => 120, 'hours' => 200, 'logoUrl' => 500] as $key => $max) {
            if (array_key_exists($key, $b)) {
                $required = in_array($key, ['restaurantName', 'currency']) ? 'Ce champ est obligatoire.' : null;
                $s[$key] = OrderEngine::text($b[$key], $max, $required) ?? ($key === 'logoUrl' ? null : '');
            }
        }
        if (array_key_exists('currencyCode', $b)) {
            if (! is_string($b['currencyCode']) || ! preg_match('/^[A-Z]{3}$/', $b['currencyCode'])) {
                abort(400, 'Code devise invalide (ex. USD, CDF, XOF).');
            }
            $s['currencyCode'] = $b['currencyCode'];
        }
        if (array_key_exists('vatRate', $b)) {
            if ((! is_int($b['vatRate']) && ! is_float($b['vatRate'])) || ! is_finite((float) $b['vatRate']) || $b['vatRate'] < 0 || $b['vatRate'] > 1) {
                abort(400, 'Taux de TVA invalide (entre 0 et 1).');
            }
            $s['vatRate'] = $b['vatRate'];
        }
        foreach (['paymentMethods', 'rules', 'notifications'] as $group) {
            if (! array_key_exists($group, $b)) {
                continue;
            }
            if (! is_array($b[$group]) || ($b[$group] !== [] && array_is_list($b[$group]))) {
                abort(400, 'Groupe de paramètres invalide.');
            }
            foreach ($b[$group] as $key => $value) {
                if (! array_key_exists($key, $s[$group])) {
                    continue;
                }
                $s[$group][$key] = $key === 'lateMinutes' ? AdminInput::integer($value, 1, 240) : AdminInput::boolean($value);
            }
        }

        return Settings::save($s);
    }
}
