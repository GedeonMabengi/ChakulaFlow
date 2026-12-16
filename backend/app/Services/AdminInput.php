<?php

namespace App\Services;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;

/** Validation partagée des mutations et filtres administrateur. */
class AdminInput
{
    public static function integer(mixed $v, int $min = 0, int $max = 1000000000): int
    {
        if (! is_int($v) || $v < $min || $v > $max) {
            abort(400, 'Nombre entier invalide.');
        }

        return $v;
    }

    public static function boolean(mixed $v): bool
    {
        return is_bool($v) ? $v : abort(400, 'Valeur booléenne invalide.');
    }

    public static function choice(mixed $v, array $choices): string
    {
        return in_array($v, $choices, true) ? $v : abort(400, 'Valeur invalide.');
    }

    public static function queryId(mixed $v): int
    {
        if (! is_string($v) || ! ctype_digit($v) || (int) $v < 1 || (float) $v > PHP_INT_MAX) {
            abort(400, 'Identifiant invalide.');
        }

        return (int) $v;
    }

    public static function queryBool(mixed $v): bool
    {
        return match ($v) {
            'true' => true,
            'false' => false,
            default => abort(400, 'Filtre booléen invalide.'),
        };
    }

    public static function dates(Builder $query, array $filters, string $column): Builder
    {
        $dates = [];
        foreach (['from', 'to'] as $key) {
            if (! isset($filters[$key])) {
                continue;
            }
            $value = $filters[$key];
            if (! is_string($value) || ! preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
                abort(400, 'Date invalide (format AAAA-MM-JJ).');
            }
            try {
                $day = CarbonImmutable::createFromFormat('!Y-m-d', $value, 'UTC');
            } catch (\Throwable) {
                abort(400, 'Date invalide (format AAAA-MM-JJ).');
            }
            if (! $day || $day->format('Y-m-d') !== $value) {
                abort(400, 'Date invalide (format AAAA-MM-JJ).');
            }
            $dates[$key] = $day;
            $query->where($column, $key === 'from' ? '>=' : '<', $key === 'from' ? $day : $day->addDay());
        }
        if (isset($dates['from'], $dates['to']) && $dates['from']->gt($dates['to'])) {
            abort(400, 'La date de début doit précéder la date de fin.');
        }

        return $query;
    }
}
