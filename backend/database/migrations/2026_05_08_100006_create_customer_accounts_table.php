<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('customer_accounts', function (Blueprint $table) {
            $table->id();
            $table->string('name')->nullable();
            $table->string('phone')->unique();
            $table->string('email')->nullable();
            $table->string('password')->nullable();
            $table->integer('loyalty_points')->default(0);
            $table->boolean('is_verified')->default(false);
            $table->timestamp('phone_verified_at')->nullable();
            $table->timestamp('last_order_at')->nullable();
            $table->timestamps();

            $table->index('phone');
            $table->index('loyalty_points');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('customer_accounts');
    }
};
