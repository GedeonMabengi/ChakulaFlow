<?php

namespace App\Http\Controllers\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\License;
use App\Models\Restaurant;
use Illuminate\Http\Request;
use Inertia\Inertia;

class LicenseController extends Controller
{
    public function index(Request $request)
    {
        $licenses = License::with('restaurant')->latest()->get();
        $restaurants = Restaurant::doesntHave('license')->get();

        return Inertia::render('SuperAdmin/Licenses', [
            'licenses' => $licenses,
            'restaurantsWithoutLicense' => $restaurants,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'restaurant_id' => 'required|exists:restaurants,id',
            'type' => 'required|in:trial,license,saas',
            'max_tables' => 'integer|min:0',
            'max_users' => 'integer|min:0',
            'expires_at' => 'nullable|date',
        ]);

        $validated['status'] = 'active';
        License::create($validated);

        return back()->with('success', 'Licence créée');
    }

    public function update(Request $request, License $license)
    {
        $validated = $request->validate([
            'type' => 'required|in:trial,license,saas',
            'status' => 'required|in:active,expired,suspended,cancelled',
            'max_tables' => 'integer|min:0',
            'max_users' => 'integer|min:0',
            'expires_at' => 'nullable|date',
        ]);

        $license->update($validated);
        return back()->with('success', 'Licence mise à jour');
    }
}
