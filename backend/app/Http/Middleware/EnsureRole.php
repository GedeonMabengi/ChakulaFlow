<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** `role:waiter,admin` : 401 sans token, 403 si le rôle ne correspond pas ou si le compte est désactivé. */
class EnsureRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user() ?? abort(401, 'Connectez-vous pour continuer.');
        if (! $user->active) {
            abort(403, 'Ce compte est désactivé.');
        }
        if ($roles && ! in_array($user->role, $roles, true)) {
            abort(403, "Vous n'avez pas accès à cette action.");
        }

        return $next($request);
    }
}
