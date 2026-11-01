<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = auth()->user();

        if (!$user) {
            return redirect('/login');
        }

        if (!$user->hasAnyRole($roles)) {
            $route = match (true) {
                $user->hasRole('super_admin') => '/superadmin',
                $user->hasRole('owner') => '/admin',
                $user->hasRole('chef') => '/kitchen',
                $user->hasRole('server') => '/kitchen',
                $user->hasRole('cashier') => '/admin',
                default => '/login',
            };

            return redirect($route)->with('error', 'Vous n\'avez pas accès à cette zone.');
        }

        return $next($request);
    }
}
