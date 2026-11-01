<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('phone')->nullable()->after('email');
            $table->enum('role', ['super_admin', 'owner', 'chef', 'server', 'cashier'])->default('server')->after('phone');
            $table->foreignId('restaurant_id')->nullable()->after('role')->constrained()->nullOnDelete();
            $table->boolean('is_active')->default(true)->after('restaurant_id');
            $table->timestamp('last_login_at')->nullable()->after('is_active');

            $table->index('restaurant_id');
            $table->index('role');
            $table->index('phone');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['restaurant_id']);
            $table->dropIndex(['role']);
            $table->dropIndex(['phone']);
            $table->dropForeign(['restaurant_id']);
            $table->dropColumn(['phone', 'role', 'restaurant_id', 'is_active', 'last_login_at']);
        });
    }
};
