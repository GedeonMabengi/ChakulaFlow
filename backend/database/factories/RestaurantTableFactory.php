<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

class RestaurantTableFactory extends Factory
{
    protected $model = \App\Models\RestaurantTable::class;

    public function definition(): array
    {
        return [
            'number' => (string) $this->faker->unique()->numberBetween(1, 50),
            'qr_code_token' => Str::random(32),
            'capacity' => $this->faker->numberBetween(2, 8),
            'is_active' => true,
            'location' => $this->faker->randomElement(['Terrasse', 'Salle principale', 'VIP', 'Balcon']),
        ];
    }
}
