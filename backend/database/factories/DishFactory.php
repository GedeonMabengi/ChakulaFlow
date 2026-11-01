<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class DishFactory extends Factory
{
    protected $model = \App\Models\Dish::class;

    public function definition(): array
    {
        $dishes = [
            ['name' => 'Poulet Braisé', 'desc' => 'Mariné aux épices locales, servi avec frites et alloco', 'price' => 15000, 'time' => 20],
            ['name' => 'Capitaine Grillé', 'desc' => 'Poisson frais grillé, sauce tomate pimentée', 'price' => 18000, 'time' => 25],
            ['name' => 'Chikwanga', 'desc' => 'Pain de manioc traditionnel enveloppé dans des feuilles', 'price' => 3000, 'time' => 10],
            ['name' => 'Saka Saka', 'desc' => 'Feuilles de manioc pilées avec huile de palme', 'price' => 5000, 'time' => 15],
            ['name' => 'Coca 33cl', 'desc' => 'Boisson gazeuse fraîche', 'price' => 2000, 'time' => 2],
            ['name' => 'Jus de Bissap', 'desc' => 'Jus naturel d\'hibiscus', 'price' => 2500, 'time' => 3],
            ['name' => 'Beignets', 'desc' => 'Beignets sucrés maison', 'price' => 1500, 'time' => 8],
            ['name' => 'Mikate', 'desc' => 'Petits beignets de farine de manioc', 'price' => 1000, 'time' => 5],
        ];

        $dish = $this->faker->randomElement($dishes);

        return [
            'name' => $dish['name'],
            'description' => $dish['desc'],
            'price' => $dish['price'],
            'cost_price' => $dish['price'] * 0.4,
            'preparation_time' => $dish['time'],
            'is_available' => true,
            'sort_order' => $this->faker->numberBetween(0, 20),
            'allergens' => null,
        ];
    }
}
