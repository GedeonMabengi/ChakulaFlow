<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Role;
use Spatie\Permission\Models\Permission;

class RoleSeeder extends Seeder
{
    public function run(): void
    {
        // Reset cached roles and permissions
        app()[\Spatie\Permission\PermissionRegistrar::class]->forgetCachedPermissions();

        // Create permissions
        $permissions = [
            'manage_menu',
            'manage_tables',
            'manage_staff',
            'view_kitchen',
            'manage_kitchen',
            'view_reports',
            'manage_settings',
            'view_orders',
            'manage_orders',
            'manage_licenses',
        ];

        foreach ($permissions as $permission) {
            Permission::firstOrCreate(['name' => $permission, 'guard_name' => 'web']);
        }

        // Create roles and assign permissions
        $superAdmin = Role::firstOrCreate(['name' => 'super_admin', 'guard_name' => 'web']);
        $superAdmin->syncPermissions(Permission::all());

        $owner = Role::firstOrCreate(['name' => 'owner', 'guard_name' => 'web']);
        $owner->syncPermissions([
            'manage_menu',
            'manage_tables',
            'manage_staff',
            'view_kitchen',
            'manage_kitchen',
            'view_reports',
            'manage_settings',
            'view_orders',
            'manage_orders',
        ]);

        $chef = Role::firstOrCreate(['name' => 'chef', 'guard_name' => 'web']);
        $chef->syncPermissions([
            'view_kitchen',
            'manage_kitchen',
            'view_orders',
        ]);

        $server = Role::firstOrCreate(['name' => 'server', 'guard_name' => 'web']);
        $server->syncPermissions([
            'view_kitchen',
            'view_orders',
        ]);

        $cashier = Role::firstOrCreate(['name' => 'cashier', 'guard_name' => 'web']);
        $cashier->syncPermissions([
            'view_orders',
            'manage_orders',
            'view_reports',
        ]);

        $this->command->info('✅ Rôles et permissions créés');
    }
}
