# ChakulaFlow API (Next.js + Neon)

Backend serverless prévu pour Vercel. Il utilise PostgreSQL via Neon : le disque local des fonctions Vercel n'est pas persistant.

## Initialisation locale

1. Créer une base PostgreSQL Neon et copier son URL de connexion dans `DATABASE_URL`.
2. Exécuter `sql/schema.sql` dans le SQL Editor de Neon.
3. Créer `.env.local` à partir de `.env.example`.
4. Depuis ce dossier, lancer `npm run seed` pour ajouter le menu et les comptes de démo.
5. Lancer `npm run dev`.

Les routes gardent les chemins du contrat mobile (par exemple `/auth/login`, sans préfixe `/api`). Le mobile est encore en mode local : `mobile/src/lib/data.ts` n'utilise pas `EXPO_PUBLIC_API_URL`. Il faudra le basculer explicitement vers `mobile/src/lib/api.ts` pour connecter l'app à ce backend; le parcours de paiement doit aussi ouvrir `checkoutUrl` en mode CinetPay.

Les images uploadées sont stockées dans Neon et servies par des URLs absolues. La réinitialisation de mot de passe ne fait pas encore d'envoi email/SMS. Un remboursement CinetPay doit encore être effectué dans le tableau de bord du prestataire.

## Vercel

Importer le dépôt, choisir `next/` comme **Root Directory**, puis définir `DATABASE_URL` et `APP_ORIGIN` dans les variables d'environnement. `PUBLIC_URL` doit être l'URL HTTPS publique du déploiement. Ne pas exposer `DATABASE_URL` dans les variables `EXPO_PUBLIC_*`.

Pour autoriser l'app à appeler l'API depuis un autre domaine, `APP_ORIGIN` peut être une origine précise ou `*` pour un prototype. En production, préférer une origine précise.

Le seed n'insère les données que si la table `users` est vide. Comptes de démo : `admin@chakula.app / admin123`, `serveur@chakula.app / serveur123`, `cuisine@chakula.app / cuisine123` et `jean@exemple.com / client123`. Ils ne doivent pas être conservés pour une mise en production.
