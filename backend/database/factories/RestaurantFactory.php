<?php

namespace Database\Factories;

use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

class RestaurantFactory extends Factory
{
    protected $model = \App\Models\Restaurant::class;

    public function definition(): array
    {
        return [
            'name' => $this->faker->company() . ' Restaurant',
            'slug' => Str::slug($this->faker->unique()->company()),
            'address' => $this->faker->address(),
            'city' => $this->faker->city(),
            'country' => 'RDC',
            'phone' => $this->faker->phoneNumber(),
            'email' => $this->faker->unique()->safeEmail(),
            'tax_rate' => 16.00,
            'currency' => 'CDF',
            'primary_color' => '#EFFF00',
            'secondary_color' => '#39FF14',
            'is_active' => true,
            'license_type' => 'trial',
        ];
    }
}
