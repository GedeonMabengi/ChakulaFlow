<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\RestaurantTable;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;

class TableController extends Controller
{
    public function index(Request $request)
    {
        $restaurantId = auth()->user()->restaurant_id;
        $tables = RestaurantTable::where('restaurant_id', $restaurantId)
            ->withCount('orders')
            ->get();

        return Inertia::render('Admin/Tables', [
            'tables' => $tables,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'number' => 'required|string|max:50',
            'capacity' => 'integer|min:1',
            'location' => 'nullable|string|max:255',
        ]);

        $validated['restaurant_id'] = auth()->user()->restaurant_id;
        $validated['qr_code_token'] = Str::random(32);

        RestaurantTable::create($validated);
        return back()->with('success', 'Table ajoutée');
    }

    public function update(Request $request, RestaurantTable $table)
    {
        $validated = $request->validate([
            'number' => 'required|string|max:50',
            'capacity' => 'integer|min:1',
            'location' => 'nullable|string|max:255',
            'is_active' => 'boolean',
        ]);

        $table->update($validated);
        return back()->with('success', 'Table mise à jour');
    }

    public function regenerateQr(RestaurantTable $table)
    {
        $table->update(['qr_code_token' => Str::random(32)]);
        return back()->with('success', 'QR code régénéré');
    }

    public function destroy(RestaurantTable $table)
    {
        $table->delete();
        return back()->with('success', 'Table supprimée');
    }

    public function downloadQr(RestaurantTable $table)
    {
        $url = route('client.menu', ['token' => $table->qr_code_token]);

        $renderer = new ImageRenderer(
            new RendererStyle(400, 2),
            new SvgImageBackEnd()
        );
        $writer = new Writer($renderer);
        $svg = $writer->writeString($url);

        return response($svg)
            ->header('Content-Type', 'image/svg+xml')
            ->header('Content-Disposition', 'attachment; filename="table-' . $table->number . '-qr.svg"');
    }

    public function downloadAllQr(Request $request)
    {
        $restaurantId = auth()->user()->restaurant_id;
        $tables = RestaurantTable::where('restaurant_id', $restaurantId)
            ->where('is_active', true)
            ->get();

        $qrData = $tables->map(function ($table) {
            $url = route('client.menu', ['token' => $table->qr_code_token]);
            $renderer = new ImageRenderer(
                new RendererStyle(300, 2),
                new SvgImageBackEnd()
            );
            $writer = new Writer($renderer);
            $svg = $writer->writeString($url);
            // Extract just the SVG content without XML declaration
            $svg = preg_replace('/<\?xml[^?]*\?>/', '', $svg);

            return [
                'number' => $table->number,
                'svg' => $svg,
                'url' => $url,
            ];
        });

        $pdf = Pdf::loadView('pdf.qr-codes', [
            'tables' => $qrData,
            'restaurant' => auth()->user()->restaurant->name,
        ])->setPaper('a4');

        return $pdf->download('qr-codes-tables.pdf');
    }
}
