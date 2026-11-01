<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CustomerAccount extends Model
{
    use HasFactory;

    protected $fillable = [
        'name',
        'phone',
        'email',
        'password',
        'loyalty_points',
        'is_verified',
        'phone_verified_at',
        'last_order_at',
    ];

    protected $hidden = [
        'password',
    ];

    protected $casts = [
        'loyalty_points' => 'integer',
        'is_verified' => 'boolean',
        'phone_verified_at' => 'datetime',
        'last_order_at' => 'datetime',
        'password' => 'hashed',
    ];

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    public function loyaltyTransactions(): HasMany
    {
        return $this->hasMany(LoyaltyTransaction::class);
    }

    public function addPoints(int $points, ?Order $order = null, string $description = null): LoyaltyTransaction
    {
        $this->increment('loyalty_points', $points);

        return $this->loyaltyTransactions()->create([
            'order_id' => $order?->id,
            'points' => $points,
            'type' => 'earned',
            'description' => $description ?? 'Points gagnés sur commande',
        ]);
    }
}
