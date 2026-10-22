# ChakulaFlow — Plan

Spec fonctionnelle : `description_interface.txt` (source de vérité).

## Stack
- `mobile/` — Expo (React Native) + expo-router + TypeScript. Tourne sur iOS, Android et Web.
- `server/` — Node 24 + Express + `node:sqlite` (aucune dépendance native).

## Contrat
- `mobile/src/lib/types.ts` — modèles partagés.
- `mobile/src/lib/api.ts` — chaque endpoint (méthode + chemin) que le backend implémente.
- Montants : **entiers en centimes**. Dates : ISO 8601 UTC.
- QR : `chakulaflow://table/<token>` et `chakulaflow://order/<code>?r=<restaurantId>` (`src/lib/qr.ts`).
- Temps réel : polling 5 s (`useQuery({ interval })`).

## Principe central
Toute commande (client / serveur, CinetPay / espèces) passe par **le même moteur** côté serveur :
création → paiement confirmé → stock décrémenté → cuisine → prête → servie.

## Design
Minimaliste, éditorial : fond crème, encre presque noire, accent terracotta, titres en serif (Fraunces),
texte en Inter, icônes Feather au trait, bordures fines, beaucoup d'air. Tout passe par `src/theme.ts` et `src/ui.tsx`.

## Routes (28 écrans)
| Rôle | Routes |
|---|---|
| Client | `/` menu · `/login` · `/register` · `/checkout` · `/pay/[code]` · `/orders` · `/order/[code]` |
| Serveur | `/staff/login` · `/waiter` · `/waiter/new` · `/waiter/order/[id]` · `/waiter/scan` |
| Cuisine | `/kitchen` · `/kitchen/[id]` |
| Admin | `/admin` · `/admin/orders` · `/admin/orders/[id]` · `/admin/items` · `/admin/items/[id]` (`new`) · `/admin/categories` · `/admin/stock` · `/admin/stock/movements` · `/admin/users` · `/admin/tables` · `/admin/payments` · `/admin/invoices` · `/admin/reports` · `/admin/settings` |

## Lancer (plus tard)
```
cd server && npm install && npm run dev      # http://localhost:4000
cd mobile && npm install && npx expo install --fix && npx expo start
```
Comptes de démo : admin@chakula.app / admin123 · serveur@chakula.app / serveur123 · cuisine@chakula.app / cuisine123
