# Backend Laravel — plan (branche `feat/backend-laravel`)

Objectif : API JSON consommée par l'app Expo, au **même contrat** que `mobile/src/lib/api.ts`.
Référence de logique à porter : `server/src/index.js` (routes publiques, serveur, cuisine) et `server/src/admin.js` (admin).
`server/` sera supprimé après L4.

## Décisions validées
- API seule : pages Inertia, Fortify, spatie/permission, licences, super admin et fidélité supprimés.
- Un seul restaurant : `Settings::RESTAURANT_ID` = `chakula-main` (utilisé par le QR `?r=`).
- Rôles : `client | waiter | kitchen | admin` (le caissier devient `admin`).
- Montants en centimes (int), dates UTC, sortie ISO via `Views::iso()`.
- Temps réel : polling 5 s côté mobile (pas de SSE).

## Conventions (L0, déjà en place)
- Chemins sans préfixe `/api` (`bootstrap/app.php`, `apiPrefix: ''`).
- Erreur = `abort(status, 'message FR')` → `{ "error": "..." }`. `ValidationException` → 400 + premier message.
- Auth : Sanctum Bearer. `Auth::shouldUse('sanctum')` → `$request->user()` marche partout (auth optionnelle sur `POST /orders`).
  Login / register renvoient `{ token: $user->createToken('app')->plainTextToken, user: Views::user($user) }`.
- Rôles : middleware `role:waiter,admin` (401 sans token, 403 sinon).
- Données : query builder dans `app/Services/` ; seul modèle Eloquent : `User`.
  - `OrderEngine` : toutes les mutations de commande (createOrder, startOnlinePayment, confirmPayment, failPayment,
    createAssistedOrder, addItems, start/ready/serve/cancel, changeTable, reportIssue, scanOrder, notifications, moveStock).
  - `Views` : formes JSON (`order(s)`, `kitchenOrders`, `tables`, `item`, `user`, `payment`, `invoice`, `invoiceDoc`).
  - `Settings` : `get()`, `save()`, `public()`.
- Les contrôleurs restent minces : lire la requête → appeler `OrderEngine` → renvoyer `Views::...`.
  Un serveur reçoit `Views::order($o, 'waiter')` (référence de paiement masquée).

## Lots
| Lot | Contenu | Référence |
|---|---|---|
| **L0** ✅ | Nettoyage, schéma, `User`, `Settings`, `Views`, `OrderEngine`, seed, gestion d'erreurs | `server/src/engine.js`, `seed.js` |
| **L1** | `auth/*`, `settings/public`, `menu`, `menu/{id}/favorite`, `tables`, `tables/qr/{token}`, `POST orders`, `orders/by-code/{code}` (+ `/pay`, `/table`, `/invoice`), `payments/{id}/simulate` (403 si CinetPay configuré), `payments/{id}/cancel`, `me/orders` + **1 test Feature du flux complet** | `index.js` l.35-182 |
| **L2** ✅ | Serveur : `orders` (liste/filtres), `orders/{id}`, `orders/assisted`, `orders/{id}/items`, `/table`, `/serve`, `/cancel` (règle `waiterCanCancel`), `orders/scan`, `notifications?since=`. Cuisine : `kitchen/orders`, `kitchen/orders/{id}` (+ `/start`, `/ready`, `/items/{oi}/issue`), `kitchen/stats` | `index.js` l.199-335 |
| **L3** | `admin/*` : dashboard, items (CRUD, suppression douce), uploads, categories (+ reorder), stock adjust/movements, users (+ reset-password, pas d'auto-désactivation), tables (+ qr), payments (+ refund), invoices, reports, settings | `admin.js` |
| **L4** | CinetPay : init checkout dans `orders/by-code/{code}/pay`, webhook (vérif. HMAC `x-token`), revérification sur `GET orders/by-code` si paiement en attente | `cinetpay.js`, `index.js` l.183-198 |
| **L5** | Mobile : `data.ts` passe sur `api.ts` (HTTP) si `EXPO_PUBLIC_API_URL` est défini, sinon reste local ; hooks en polling 5 s | `mobile/src/lib/data.ts` |

## Commandes (à lancer par toi, dans `backend/`)
```
composer remove inertiajs/inertia-laravel laravel/fortify laravel/wayfinder spatie/laravel-permission bacon/bacon-qr-code barryvdh/laravel-dompdf
composer require laravel/sanctum
copy .env.example .env
php artisan key:generate
composer setup        # crée database.sqlite + migrate:fresh --seed
composer dev          # http://<ip-du-pc>:8000
php artisan test
```
Comptes démo : `admin@chakula.app / admin123`, `serveur@chakula.app / serveur123`, `cuisine@chakula.app / cuisine123`, `jean@exemple.com / client123`.

## Hors périmètre
- `Application/` (ancienne app Android Kotlin) : non utilisée, à supprimer si tu confirmes.
