<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('restaurants', function (Blueprint $table) {
            $table->id();
            $table->foreignId('owner_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('address')->nullable();
            $table->string('city')->nullable();
            $table->string('country')->default('RDC');
            $table->string('phone')->nullable();
            $table->string('email')->nullable();
            $table->string('logo_path')->nullable();
            $table->string('favicon_path')->nullable();
            $table->string('tax_number')->nullable();
            $table->decimal('tax_rate', 5, 2)->default(16.00);
            $table->string('currency', 3)->default('CDF');
            $table->string('primary_color')->default('#F59E0B');
            $table->string('secondary_color')->default('#39FF14');
            $table->json('opening_hours')->nullable();
            $table->string('wifi_name')->nullable();
            $table->string('wifi_password')->nullable();
            $table->boolean('is_active')->default(true);
            $table->json('settings')->nullable();
            $table->enum('license_type', ['trial', 'license', 'saas'])->default('trial');
            $table->string('license_key')->nullable()->unique();
            $table->timestamp('license_expires_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index('slug');
            $table->index('license_key');
            $table->index('is_active');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('restaurants');
    }
};
