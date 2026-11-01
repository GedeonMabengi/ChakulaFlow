<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class OrderItem extends Model
{
    use HasFactory;

    protected $fillable = [
        'order_id',
        'dish_id',
        'dish_name_snapshot',
        'quantity',
        'unit_price',
        'total_price',
        'notes',
        'status',
        'started_at',
        'completed_at',
        'preparation_time_estimated',
        'preparation_time_actual',
    ];

    protected $casts = [
        'quantity' => 'integer',
        'unit_price' => 'decimal:2',
        'total_price' => 'decimal:2',
        'started_at' => 'datetime',
        'completed_at' => 'datetime',
        'preparation_time_estimated' => 'integer',
        'preparation_time_actual' => 'integer',
    ];

    protected static function boot(): void
    {
        parent::boot();

        static::creating(function ($item) {
            if (empty($item->total_price)) {
                $item->total_price = $item->quantity * $item->unit_price;
            }
        });
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function dish(): BelongsTo
    {
        return $this->belongsTo(Dish::class);
    }

    public function markAsPreparing(): void
    {
        $this->update([
            'status' => 'preparing',
            'started_at' => now(),
        ]);
    }

    public function markAsReady(): void
    {
        $now = now();
        $actual = $this->started_at ? $this->started_at->diffInMinutes($now) : null;

        $this->update([
            'status' => 'ready',
            'completed_at' => $now,
            'preparation_time_actual' => $actual,
        ]);
    }

    public function markAsServed(): void
    {
        $this->update(['status' => 'served']);
    }
}
