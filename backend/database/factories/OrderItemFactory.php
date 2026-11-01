<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class OrderItemFactory extends Factory
{
    protected $model = \App\Models\OrderItem::class;

    public function definition(): array
    {
        $qty = $this->faker->numberBetween(1, 4);
        $price = $this->faker->numberBetween(2000, 20000);

        return [
            'dish_name_snapshot' => $this->faker->randomElement(['Poulet Braisé', 'Capitaine Grillé', 'Saka Saka', 'Coca 33cl', 'Beignets', 'Chikwanga']),
            'quantity' => $qty,
            'unit_price' => $price,
            'total_price' => $qty * $price,
            'notes' => $this->faker->optional(0.3)->randomElement(['Sans piment', 'Bien cuit', 'Extra sauce']),
            'status' => $this->faker->randomElement(['pending', 'preparing', 'ready', 'served']),
            'preparation_time_estimated' => $this->faker->numberBetween(5, 30),
            'preparation_time_actual' => $this->faker->optional()->numberBetween(5, 35),
        ];
    }
}
