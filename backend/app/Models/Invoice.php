<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Invoice extends Model
{
    use HasFactory;

    protected $fillable = [
        'order_id',
        'invoice_number',
        'pdf_path',
        'amount',
        'tax_amount',
        'sent_via',
        'sent_to',
        'sent_at',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'tax_amount' => 'decimal:2',
        'sent_at' => 'datetime',
    ];

    protected static function boot(): void
    {
        parent::boot();

        static::creating(function ($invoice) {
            if (empty($invoice->invoice_number)) {
                $invoice->invoice_number = 'FAC-' . now()->format('Ymd') . '-' . str_pad((static::max('id') ?? 0) + 1, 4, '0', STR_PAD_LEFT);
            }
        });
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }

    public function markAsSent(string $via, string $to): void
    {
        $this->update([
            'sent_via' => $via,
            'sent_to' => $to,
            'sent_at' => now(),
        ]);
    }
}
