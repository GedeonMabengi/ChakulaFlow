<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RoleRedirect
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = auth()->user();

        // Ne rien faire si l'utilisateur n'est pas connecté (routes publiques doivent passer)
        if (!$user) {
            return $next($request);
        }

        // Ne rediriger que pour / et /dashboard
        if (!$request->is('/') && !$request->is('dashboard')) {
            return $next($request);
        }

        $route = match (true) {
            $user->hasRole('super_admin') => '/superadmin',
            $user->hasRole('owner') => '/admin',
            $user->hasRole('chef') => '/kitchen',
            $user->hasRole('server') => '/kitchen',
            $user->hasRole('cashier') => '/cashier',
            default => '/admin',
        };

        return redirect($route);
    }
}
