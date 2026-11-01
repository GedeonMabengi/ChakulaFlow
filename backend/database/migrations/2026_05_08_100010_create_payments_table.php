<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->decimal('amount', 12, 2);
            $table->enum('method', ['mobile_money', 'cash', 'card', 'other'])->default('cash');
            $table->enum('provider', ['mpesa', 'airtel', 'orange'])->nullable();
            $table->string('transaction_reference')->nullable();
            $table->enum('status', ['pending', 'processing', 'completed', 'failed', 'refunded'])->default('pending');
            $table->string('phone_number')->nullable();
            $table->string('ussd_code')->nullable();
            $table->string('receipt_url')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->json('metadata')->nullable()->comment('Réponse brute API mobile money');
            $table->timestamps();

            $table->index('order_id');
            $table->index('transaction_reference');
            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payments');
    }
};
