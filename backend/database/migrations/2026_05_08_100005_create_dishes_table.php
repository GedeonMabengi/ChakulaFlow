<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dishes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('restaurant_id')->constrained()->cascadeOnDelete();
            $table->foreignId('category_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->text('description')->nullable();
            $table->decimal('price', 12, 2);
            $table->decimal('cost_price', 12, 2)->nullable()->comment('Pour calcul de marge');
            $table->unsignedSmallInteger('preparation_time')->default(15)->comment('En minutes');
            $table->string('image_path')->nullable();
            $table->boolean('is_available')->default(true);
            $table->unsignedSmallInteger('sort_order')->default(0);
            $table->json('allergens')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['restaurant_id', 'category_id']);
            $table->index(['restaurant_id', 'is_available']);
            $table->index('sort_order');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dishes');
    }
};
