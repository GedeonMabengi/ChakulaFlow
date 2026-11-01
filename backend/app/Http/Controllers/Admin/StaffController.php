<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;

class StaffController extends Controller
{
    public function index(Request $request)
    {
        $restaurantId = auth()->user()->restaurant_id;
        $staff = User::where('restaurant_id', $restaurantId)
            ->where('id', '!=', auth()->id())
            ->get();

        return Inertia::render('Admin/Staff', [
            'staff' => $staff,
        ]);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'phone' => 'required|string|max:50|unique:users',
            'email' => 'nullable|email|unique:users',
            'role' => 'required|in:chef,server,cashier',
            'password' => 'required|string|min:6',
        ]);

        $validated['restaurant_id'] = auth()->user()->restaurant_id;
        $validated['password'] = Hash::make($validated['password']);
        $validated['is_active'] = true;

        User::create($validated);
        return back()->with('success', 'Employé ajouté');
    }

    public function update(Request $request, User $user)
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'phone' => 'required|string|max:50|unique:users,phone,' . $user->id,
            'email' => 'nullable|email|unique:users,email,' . $user->id,
            'role' => 'required|in:chef,server,cashier',
            'is_active' => 'boolean',
        ]);

        $user->update($validated);
        return back()->with('success', 'Employé mis à jour');
    }

    public function resetPassword(User $user)
    {
        $temp = substr(str_shuffle('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'), 0, 8);
        $user->update(['password' => Hash::make($temp)]);
        return back()->with('success', 'Mot de passe réinitialisé: ' . $temp);
    }

    public function destroy(User $user)
    {
        $user->update(['is_active' => false]);
        return back()->with('success', 'Accès révoqué');
    }
}
