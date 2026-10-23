<<<<<<< HEAD
# ChakulaFlow
=======
# ChakulaFlow — phase 1 (mobile, hors ligne)

Commande au restaurant : client, serveur, cuisine, admin. Phase 1 : **aucun réseau**. Toutes les données vivent sur le téléphone (Zustand + AsyncStorage), partagées par les 4 rôles.

## Lancer

```
cd mobile && npm install && npx expo start
```

Scanne le QR avec **Expo Go**. Si Expo Go annonce un SDK incompatible : `npx expo install expo@latest --fix`, puis relance.

## Comptes de démo

| Rôle | Identifiant | Mot de passe |
|---|---|---|
| Admin | admin@chakula.app | admin123 |
| Serveur | serveur@chakula.app | serveur123 |
| Cuisine | cuisine@chakula.app | cuisine123 |
| Client | jean@exemple.com | client123 |

Le client peut commander sans compte. Le personnel se connecte via **Espace personnel**, en bas du menu. L'écran de connexion propose aussi les comptes de démo en un tap.

## Tester le parcours complet sur un seul téléphone

1. **Client** (menu, sans compte) : choisis les quantités, puis **Ajouter**, puis la barre « N articles · Commander ».
2. **Préciser ma table** : un numéro, ou scan d'un QR de table (Admin › Tables › une table › QR).
3. **Payer**, puis **Simuler un paiement réussi** (le paiement est simulé en phase 1). Ouvre ensuite la commande : QR de commande, suivi et facture PDF.
4. **Espace personnel**, connexion **Cuisine** : la commande est dans « Nouvelles ». Appuie sur **Commencer**, puis sur **Commande prête**.
5. Déconnexion, puis connexion **Serveur** : la commande est dans « Commandes prêtes ». Ensuite **Scanner** : vise le QR de commande (depuis un 2ᵉ appareil ou une capture) ou saisis le numéro, puis **Marquer comme servie**.
6. Retour au menu client, bandeau « Commande en cours » : le suivi affiche **Servie**.
7. **Admin** : chiffre d'affaires, stock décrémenté (Stocks › Mouvements), facture et paiement.

Variante sans smartphone : connecté en **Serveur**, ouvre **Nouvelle commande**, paie en espèces avec le montant reçu (la monnaie est calculée). La commande part en cuisine et le stock baisse de la même façon.

Dans Expo Go, scanne les QR (table ou commande) **depuis l'app**. L'appareil photo du téléphone n'ouvre pas le lien `chakulaflow://` : il faut un build de développement pour ça.

**Réinitialiser les données de démo** : lien en bas des 4 tableaux de bord (menu client, serveur, cuisine, admin).

## Structure

- `mobile/src/lib/data.ts` : seul point d'entrée des données pour les écrans (`api.*` et hooks `use*`). Ses signatures sont identiques à `api.ts` (le contrat HTTP de la phase 2).
- `mobile/src/lib/store/` : le store et le moteur unique commandes / paiements / stock.
- `mobile/src/lib/mock/seed.ts` : les données de démo.
- `server/` : backend de la phase 2, ignoré pour l'instant.
>>>>>>> 0be2251 (chore(mobile): câblage final phase locale)
