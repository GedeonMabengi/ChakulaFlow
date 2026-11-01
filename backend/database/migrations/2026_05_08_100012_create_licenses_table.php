<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('licenses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('restaurant_id')->nullable()->unique()->constrained()->nullOnDelete();
            $table->string('license_key')->unique();
            $table->enum('type', ['trial', 'license', 'saas'])->default('trial');
            $table->enum('status', ['active', 'expired', 'suspended', 'cancelled'])->default('active');
            $table->unsignedSmallInteger('max_tables')->default(0)->comment('0 = illimité');
            $table->unsignedSmallInteger('max_users')->default(0)->comment('0 = illimité');
            $table->json('features')->nullable();
            $table->timestamp('activated_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('last_checked_at')->nullable();
            $table->timestamps();

            $table->index('license_key');
            $table->index('status');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('licenses');
    }
};
