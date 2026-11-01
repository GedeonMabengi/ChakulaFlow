<?php

namespace Database\Seeders;

use App\Models\Category;
use App\Models\Dish;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Restaurant;
use App\Models\RestaurantTable;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $this->call(RoleSeeder::class);

        // Admin/Owner
        $owner = User::factory()->create([
            'name' => 'Admin GMK',
            'email' => 'admin@chakulaflow.test',
            'phone' => '+243999999999',
            'password' => Hash::make('password'),
            'role' => 'owner',
        ]);

        // Restaurant
        $restaurant = Restaurant::factory()->create([
            'owner_id' => $owner->id,
            'name' => 'Le Coin Gourmand',
            'slug' => 'le-coin-gourmand',
        ]);

        $owner->update(['restaurant_id' => $restaurant->id]);
        $owner->assignRole('owner');

        // Staff
        $chef = User::factory()->create([
            'name' => 'Chef Jean',
            'email' => 'chef@chakulaflow.test',
            'phone' => '+243999999998',
            'password' => Hash::make('password'),
            'role' => 'chef',
            'restaurant_id' => $restaurant->id,
        ]);
        $chef->assignRole('chef');

        $server = User::factory()->create([
            'name' => 'Serveur Paul',
            'email' => 'serveur@chakulaflow.test',
            'phone' => '+243999999997',
            'password' => Hash::make('password'),
            'role' => 'server',
            'restaurant_id' => $restaurant->id,
        ]);
        $server->assignRole('server');

        $cashier = User::factory()->create([
            'name' => 'Caisse Marie',
            'email' => 'cashier@chakulaflow.test',
            'phone' => '+243999999996',
            'password' => Hash::make('password'),
            'role' => 'cashier',
            'restaurant_id' => $restaurant->id,
        ]);
        $cashier->assignRole('cashier');

        // Tables
        $tables = RestaurantTable::factory()->count(8)->create([
            'restaurant_id' => $restaurant->id,
        ]);

        // Categories + Dishes
        $categories = ['Entrées', 'Plats', 'Boissons', 'Desserts'];
        foreach ($categories as $idx => $catName) {
            $category = Category::factory()->create([
                'restaurant_id' => $restaurant->id,
                'name' => $catName,
                'sort_order' => $idx,
            ]);

            Dish::factory()->count(3)->create([
                'restaurant_id' => $restaurant->id,
                'category_id' => $category->id,
            ]);
        }

        // Orders with items
        $dishes = Dish::where('restaurant_id', $restaurant->id)->get();

        Order::factory()->count(25)->create([
            'restaurant_id' => $restaurant->id,
            'restaurant_table_id' => $tables->random()->id,
        ])->each(function ($order) use ($dishes) {
            $items = $dishes->random(rand(1, 4));
            foreach ($items as $dish) {
                OrderItem::factory()->create([
                    'order_id' => $order->id,
                    'dish_id' => $dish->id,
                    'dish_name_snapshot' => $dish->name,
                    'unit_price' => $dish->price,
                    'total_price' => $dish->price,
                    'preparation_time_estimated' => $dish->preparation_time,
                ]);
            }
            $order->recalculateTotals();
        });

        $this->command->info('✅ Seedé avec succès !');
        $this->command->info('Login: admin@chakulaflow.test / password');
        $this->command->info('Login: cashier@chakulaflow.test / password');
    }
}
