<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dish_id')->nullable()->constrained()->nullOnDelete();
            $table->string('dish_name_snapshot')->comment('Nom du plat au moment de la commande');
            $table->unsignedSmallInteger('quantity')->default(1);
            $table->decimal('unit_price', 12, 2);
            $table->decimal('total_price', 12, 2);
            $table->text('notes')->nullable()->comment('Ex: Sans piment');
            $table->enum('status', ['pending', 'preparing', 'ready', 'served'])->default('pending');
            $table->timestamp('started_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->unsignedSmallInteger('preparation_time_estimated')->default(15)->comment('En minutes');
            $table->unsignedSmallInteger('preparation_time_actual')->nullable()->comment('En minutes');
            $table->timestamps();

            $table->index(['order_id', 'status']);
            $table->index('dish_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_items');
    }
};
