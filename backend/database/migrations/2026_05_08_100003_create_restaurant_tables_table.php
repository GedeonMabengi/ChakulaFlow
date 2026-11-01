<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('restaurant_tables', function (Blueprint $table) {
            $table->id();
            $table->foreignId('restaurant_id')->constrained()->cascadeOnDelete();
            $table->string('number');
            $table->string('qr_code_token')->unique();
            $table->string('qr_code_image_path')->nullable();
            $table->unsignedTinyInteger('capacity')->default(4);
            $table->boolean('is_active')->default(true);
            $table->string('location')->nullable()->comment('Terrasse, Salle principale, etc.');
            $table->timestamps();

            $table->unique(['restaurant_id', 'number']);
            $table->index('qr_code_token');
            $table->index('is_active');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('restaurant_tables');
    }
};
