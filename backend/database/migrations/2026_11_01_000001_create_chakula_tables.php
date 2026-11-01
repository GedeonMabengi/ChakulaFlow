<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Schéma ChakulaFlow. Montants en centimes (entiers), dates en UTC.
return new class extends Migration
{
    public function up(): void
    {
        // Tokens Sanctum (identique à `php artisan install:api`).
        Schema::create('personal_access_tokens', function (Blueprint $table) {
            $table->id();
            $table->morphs('tokenable');
            $table->text('name');
            $table->string('token', 64)->unique();
            $table->text('abilities')->nullable();
            $table->timestamp('last_used_at')->nullable();
            $table->timestamp('expires_at')->nullable()->index();
            $table->timestamps();
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name', 60)->unique();
            $table->unsignedInteger('position')->default(0);
        });

        Schema::create('items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('category_id')->constrained();
            $table->string('name', 80);
            $table->text('description');
            $table->unsignedInteger('price');
            $table->unsignedInteger('promo_price')->nullable();
            $table->string('image_url')->nullable();
            $table->boolean('available')->default(true);
            $table->integer('stock')->default(0); // peut passer sous 0 si un paiement réel arrive sans stock
            $table->unsignedInteger('alert_threshold')->default(5);
            $table->unsignedSmallInteger('prep_minutes')->nullable();
            $table->unsignedInteger('position')->default(0);
            $table->boolean('deleted')->default(false); // suppression douce si déjà commandé
        });

        Schema::create('favorites', function (Blueprint $table) {
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('item_id')->constrained()->cascadeOnDelete();
            $table->primary(['user_id', 'item_id']);
        });

        Schema::create('dining_tables', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('number')->unique();
            $table->string('qr_token', 64)->unique();
            $table->boolean('active')->default(true);
        });

        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->unsignedInteger('number')->unique();
            $table->string('code', 64)->unique(); // secret du QR de commande
            $table->string('source', 10); // client | assisted
            $table->string('status', 20)->index(); // pending_payment | received | preparing | ready | served | cancelled
            $table->unsignedInteger('table_number');
            $table->foreignId('customer_id')->nullable()->index()->constrained('users')->nullOnDelete();
            $table->string('customer_name', 80)->nullable();
            $table->string('customer_phone', 30)->nullable();
            $table->foreignId('waiter_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('note', 300)->nullable();
            $table->unsignedInteger('subtotal');
            $table->decimal('vat_rate', 5, 4);
            $table->unsignedInteger('vat');
            $table->unsignedInteger('discount')->default(0);
            $table->unsignedInteger('total');
            $table->dateTime('created_at', 3)->index();
            $table->dateTime('paid_at', 3)->nullable();
            $table->dateTime('started_at', 3)->nullable();
            $table->dateTime('ready_at', 3)->nullable();
            $table->dateTime('served_at', 3)->nullable();
            $table->dateTime('cancelled_at', 3)->nullable();
        });

        Schema::create('order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('item_id')->constrained();
            $table->string('name', 80); // figé au moment de la commande
            $table->unsignedInteger('unit_price');
            $table->unsignedInteger('quantity');
            $table->unsignedInteger('total');
            $table->string('issue', 200)->nullable();
        });

        Schema::create('order_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20);
            $table->string('label');
            $table->string('user_name', 80)->nullable();
            $table->dateTime('at', 3);
        });

        Schema::create('payments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->string('method', 15); // mobile_money | card | cash | other
            $table->string('provider', 10); // cinetpay | cash | manual
            $table->string('status', 10)->index(); // pending | success | failed | cancelled | refunded
            $table->unsignedInteger('amount');
            $table->string('reference', 20)->unique();
            $table->unsignedInteger('amount_received')->nullable();
            $table->unsignedInteger('change_due')->nullable();
            $table->dateTime('created_at', 3);
        });

        Schema::create('invoices', function (Blueprint $table) {
            $table->id();
            $table->string('number', 30)->unique(); // FAC-AAAA-N
            $table->foreignId('order_id')->unique()->constrained()->cascadeOnDelete();
            $table->unsignedInteger('total');
            $table->dateTime('created_at', 3);
        });

        Schema::create('stock_movements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('item_id')->index()->constrained();
            $table->integer('delta');
            $table->string('type', 10); // order | cancel | restock | loss | adjust
            $table->string('reason', 200)->nullable();
            $table->string('user_name', 80)->nullable();
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->dateTime('created_at', 3)->index();
        });

        // Pas `notifications` : ce nom est réservé aux notifications Laravel.
        Schema::create('app_notifications', function (Blueprint $table) {
            $table->id();
            $table->string('type', 20);
            $table->string('message');
            $table->foreignId('order_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('audience', 40); // rôles séparés par des virgules
            $table->dateTime('created_at', 3)->index();
        });

        Schema::create('settings', function (Blueprint $table) {
            $table->string('key', 20)->primary();
            $table->json('value');
        });
    }

    public function down(): void
    {
        foreach (['settings', 'app_notifications', 'stock_movements', 'invoices', 'payments', 'order_events', 'order_items', 'orders', 'dining_tables', 'favorites', 'items', 'categories', 'personal_access_tokens'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
