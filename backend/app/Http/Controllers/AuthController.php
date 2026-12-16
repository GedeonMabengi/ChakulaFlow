<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\OrderEngine;
use App\Services\Views;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    private function phone(?string $value): ?string
    {
        return $value ? preg_replace('/[\s.()-]/', '', $value) : null;
    }

    public function login(Request $request)
    {
        $identifier = OrderEngine::text($request->input('identifier'), 120, 'Indiquez votre email ou téléphone.');
        $email = str_contains($identifier, '@');
        $user = User::where($email ? 'email' : 'phone', $email ? mb_strtolower($identifier) : $this->phone($identifier))->first();
        $password = $request->input('password');
        if (! is_string($password) || ! $user || ! Hash::check($password, $user->password)) {
            abort(401, 'Identifiant ou mot de passe incorrect.');
        }
        if (! $user->active) {
            abort(403, 'Ce compte est désactivé.');
        }

        return $this->session($user);
    }

    public function register(Request $request)
    {
        $name = OrderEngine::text($request->input('name'), 80, 'Indiquez votre nom.');
        $email = OrderEngine::text($request->input('email'), 120);
        $email = $email ? mb_strtolower($email) : null;
        $phone = $this->phone(OrderEngine::text($request->input('phone'), 30));
        if (! $email && ! $phone) {
            abort(400, 'Indiquez un email ou un numéro de téléphone.');
        }
        if ($email && ! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            abort(400, 'Email invalide.');
        }
        if ($phone && ! preg_match('/^\+?\d{6,15}$/', $phone)) {
            abort(400, 'Numéro de téléphone invalide.');
        }
        $password = $request->input('password');
        if (! is_string($password) || mb_strlen($password) < 6 || mb_strlen($password) > 200) {
            abort(400, 'Le mot de passe doit contenir entre 6 et 200 caractères.');
        }
        if ($email && User::where('email', $email)->exists()) {
            abort(409, 'Un compte existe déjà avec cet email.');
        }
        if ($phone && User::where('phone', $phone)->exists()) {
            abort(409, 'Un compte existe déjà avec ce numéro.');
        }
        $user = User::create(['name' => $name, 'email' => $email, 'phone' => $phone, 'password' => $password, 'role' => 'client', 'active' => true]);

        return response()->json($this->session($user), 201);
    }

    private function session(User $user): array
    {
        return ['token' => $user->createToken('app')->plainTextToken, 'user' => Views::user($user)];
    }

    public function me(Request $request): array
    {
        return Views::user($request->user());
    }

    public function logout(Request $request)
    {
        $request->user()?->currentAccessToken()?->delete();

        return response()->noContent();
    }

    public function forgot(): array
    {
        // Compatibilité avec la phase locale : l'envoi email/SMS sera raccordé séparément.
        return ['ok' => true];
    }
}
