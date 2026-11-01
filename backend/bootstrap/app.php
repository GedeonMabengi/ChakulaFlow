<?php

use App\Http\Middleware\EnsureRole;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        // API JSON seule, sans préfixe : les chemins sont ceux de mobile/src/lib/api.ts.
        api: __DIR__.'/../routes/api.php',
        apiPrefix: '',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->alias(['role' => EnsureRole::class]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        // Contrat : toute erreur = statut HTTP + `{ error: "message FR" }`.
        $exceptions->shouldRenderJsonWhen(fn () => true);
        $exceptions->render(function (Throwable $e) {
            [$status, $message] = match (true) {
                $e instanceof ValidationException => [400, $e->validator->errors()->first()],
                $e instanceof AuthenticationException => [401, 'Connectez-vous pour continuer.'],
                $e instanceof ModelNotFoundException => [404, 'Introuvable.'],
                $e instanceof HttpExceptionInterface => [$e->getStatusCode(), $e->getMessage() ?: 'Une erreur est survenue.'],
                default => [null, null],
            };

            return $status ? response()->json(['error' => $message], $status) : null;
        });
    })->create();
