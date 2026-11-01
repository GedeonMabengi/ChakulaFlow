<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class CategoryFactory extends Factory
{
    protected $model = \App\Models\Category::class;

    public function definition(): array
    {
        return [
            'name' => $this->faker->randomElement(['Entrées', 'Plats', 'Boissons', 'Desserts', 'Spécialités']),
            'description' => $this->faker->sentence(),
            'sort_order' => $this->faker->numberBetween(0, 10),
            'icon' => $this->faker->randomElement(['🍽️', '🍗', '🥤', '🍰', '🔥']),
            'is_active' => true,
        ];
    }
}
