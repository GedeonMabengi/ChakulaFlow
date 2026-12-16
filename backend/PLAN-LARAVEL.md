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
| **L1** ✅ | `auth/*`, `settings/public`, `menu`, `menu/{id}/favorite`, `tables`, `tables/qr/{token}`, `POST orders`, `orders/by-code/{code}` (+ `/pay`, `/table`, `/invoice`), `payments/{id}/simulate` (403 si CinetPay configuré), `payments/{id}/cancel`, `me/orders` + **1 test Feature du flux complet** | `index.js` l.35-182 |
| **L2** ✅ | Serveur : `orders` (liste/filtres), `orders/{id}`, `orders/assisted`, `orders/{id}/items`, `/table`, `/serve`, `/cancel` (règle `waiterCanCancel`), `orders/scan`, `notifications?since=`. Cuisine : `kitchen/orders`, `kitchen/orders/{id}` (+ `/start`, `/ready`, `/items/{oi}/issue`), `kitchen/stats` | `index.js` l.199-335 |
| **L3** ✅ | `admin/*` : dashboard, items (CRUD, suppression douce), uploads, categories (+ reorder), stock adjust/movements, users (+ reset-password, pas d'auto-désactivation), tables (+ qr), payments (+ refund), invoices, reports, settings | `admin.js` |
| **L4** ✅ | CinetPay : init checkout dans `orders/by-code/{code}/pay`, webhook (vérif. HMAC `x-token`), revérification sur `GET orders/by-code` si paiement en attente | `cinetpay.js`, `index.js` l.183-198 |
| **L5** | Mobile : `data.ts` passe sur `api.ts` (HTTP) si `EXPO_PUBLIC_API_URL` est défini, sinon reste local ; hooks en polling 5 s | `mobile/src/lib/data.ts` |

## État du lot L4

Checkout v2 ajouté dans `CinetPay` et `CinetPayController` : initialisation, notifications POST signées (`x-token` / HMAC SHA-256), sonde GET et retour navigateur sans mutation. Le détail de commande revérifie les tentatives en attente auprès de `/check`.
Confirmation seulement après contrôle du code, du statut, du montant exact et de la devise. Montants sans arrondi, devise figée par tentative (`2026_11_17_000001_add_payment_currency`), timeouts HTTP, panne de vérification sans mutation, 503 au webhook pour permettre la reprise.
Confirmation verrouillée dans le même ordre que les autres mutations ; les notifications répétées, paiements supplémentaires ou reçus après annulation ne doublent ni stock ni facture. Les paiements déjà remboursés restent remboursés.
Configuration et limites : [doc/CINETPAY.md](doc/CINETPAY.md). L'intégration reste celle du contrat Checkout v2 prévu ; les comptes de la nouvelle API REST v1 nécessitent une autre configuration/intégration. Les champs de facturation carte restent ceux du backend de référence, à compléter selon les exigences du compte marchand.
Validation : `composer test` réussi, Pint et **23 tests / 380 assertions** sur L1–L4, dont 13 tests CinetPay avec HTTP simulé et appels externes interdits. Aucune transaction réelle effectuée. Appliquer la migration et configurer le compte/URL HTTPS pour la recette prestataire ; le mobile reste à raccorder dans L5.

## État du lot L3

Les routes `/admin/*` sont ajoutées, protégées par `role:admin`, avec les services `AdminCatalog`, `AdminAccounts`, `AdminAnalytics`, `AdminSettings` et leur validation commune `AdminInput`.
Le contrat couvre dashboard, articles et promotions, uploads base64 JPEG/PNG/WebP (5 Mo), catégories et ordre, stock et mouvements, utilisateurs et révocation des tokens, tables et renouvellement des QR, paiements, factures, rapports et paramètres.
Les articles utilisés sont archivés ; une catégorie contenant des articles archivés est conservée pour respecter les clés étrangères et l'historique.
Le remboursement est un enregistrement comptable, comme dans `server/src/admin.js` : le versement réel doit être effectué dans le back-office du prestataire. Les chiffres de vente suivent la référence Node (totaux des commandes payées hors annulations).
Les dates de filtrage et les jours des rapports utilisent UTC, conformément aux conventions de l'API ; `month` représente les 30 derniers jours, `week` les 7 derniers.
Les images utilisent le disque public Laravel : configurer `APP_URL`, puis lancer `php artisan storage:link` pour exposer les fichiers.
Tests : `tests/Feature/AdminFlowTest.php` (catalogue/stock, utilisateurs, tables, ventes/factures/paiements, paramètres/uploads/droits). Validation : `composer test` réussi, Pint et 10 tests / 211 assertions sur L1–L3. Les dépendances ont été installées avec un bundle local des certificats publics Windows, sans désactiver TLS. La référence PHPUnit au dossier `tests/Unit` absent a été retirée.

## Vérification du lot L2

Les routes serveur/cuisine étaient déjà présentes. Revue complémentaire : verrouillage des commandes lors des mutations (ajouts, préparation, service, annulation, déplacement, incidents), validation stricte des filtres date/identifiants/moyen de paiement et du type de `since`.
`StaffKitchenFlowTest` couvre aussi le rollback d'un encaissement insuffisant, les ajouts après préparation, le changement de table, les incidents cuisine, l'annulation et la restitution unique du stock, ainsi que les filtres invalides et les droits d'accès.
Validation après L3 : `composer test` passe (Pint et 10 tests / 211 assertions pour L1, L2 et L3).
Limite existante : `waiterCanServeWithoutQr` est appliqué côté application ; une preuve de scan côté backend demanderait une évolution du contrat scan/service.

## État du lot L1

Routes et contrôleurs client/auth ajoutés, avec `tests/Feature/ClientFlowTest.php` (compte client, favoris, commande invitée/connectée, facture, changement de table, paiement simulé, échec et annulation).
Validation après L3 : `composer test` passe (Pint et 10 tests / 211 assertions pour L1, L2 et L3).
`auth/forgot` conserve la réponse de compatibilité `{ ok: true }` sans envoi email/SMS.
Depuis L4, `/pay` ouvre le checkout si les identifiants et APP_URL sont configurés ; la simulation reste interdite en mode réel.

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
