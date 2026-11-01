<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;

class OrderFactory extends Factory
{
    protected $model = \App\Models\Order::class;

    public function definition(): array
    {
        $subtotal = $this->faker->numberBetween(10000, 80000);
        $tax = round($subtotal * 0.16);
        $total = $subtotal + $tax;

        return [
            'order_number' => 'CMD-' . str_pad($this->faker->unique()->numberBetween(1, 999), 3, '0', STR_PAD_LEFT),
            'status' => $this->faker->randomElement(['pending', 'preparing', 'ready', 'served', 'completed', 'cancelled']),
            'type' => $this->faker->randomElement(['dine_in', 'takeaway', 'delivery']),
            'guest_count' => $this->faker->numberBetween(1, 6),
            'customer_name' => $this->faker->optional()->name(),
            'customer_phone' => $this->faker->optional()->phoneNumber(),
            'subtotal' => $subtotal,
            'tax_amount' => $tax,
            'discount_amount' => 0,
            'total_amount' => $total,
            'notes' => $this->faker->optional()->sentence(),
            'completed_at' => $this->faker->optional()->dateTimeThisMonth(),
        ];
    }
}
