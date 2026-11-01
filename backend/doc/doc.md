# CHAKULA FLOW - DOCUMENTATION COMPLETE

## Table des matieres
1. [Vue d'ensemble](#vue-densemble)
2. [Architecture technique](#architecture-technique)
3. [Installation et configuration](#installation-et-configuration)
4. [Donnees de test - Identifiants](#donnees-de-test---identifiants)
5. [Utilisation de l'application](#utilisation-de-lapplication)
6. [Roles et permissions](#roles-et-permissions)
7. [Flux de travail principaux](#flux-de-travail-principaux)
8. [API et Webhooks](#api-et-webhooks)
9. [Fonctionnalites manquantes ou incompletes](#fonctionnalites-manquantes-ou-incompletes)
10. [Erreurs et bugs connus](#erreurs-et-bugs-connus)
11. [Troubleshooting](#troubleshooting)

---

## Vue d'ensemble

**Chakula Flow** est une plateforme SaaS de commande digitale pour restaurants, concue specialement pour le marche africain. Elle permet aux clients de commander directement depuis leur table en scannant un QR code, eliminant ainsi le besoin d'attendre un serveur.

### Fonctionnalites principales (cibles vs actuelles)

| Fonctionnalite | Statut | Notes |
|----------------|--------|-------|
| Commande via QR Code | BON | Fonctionnelle, mais mode dine_in uniquement |
| Notifications temps reel | PARTIEL | SSE fonctionnel mais absence de son/bip |
| Paiement mobile | PARTIEL | UI de paiement presente mais traitement backend incomplet |
| Facture digitale PDF | PARTIEL | UI presente mais generation PDF non connectee |
| Programme de fidelite | NON | Modele de donnees present mais pas implante dans le frontend |
| Livraison/A emporter | NON | Modele de donnees OK mais pas de flow specifique |
| Compte client (fidelite) | PARTIEL | Modele present mais non utilise dans le parcours |

### Marche cible
- Restaurants africains (Kinshasa et region)
- Modeles : Licence unique (1200$) ou Abonnement SaaS (89$/mois)

---

## Architecture technique

### Stack technique
- **Backend** : Laravel 11 (PHP 8.2+)
- **Frontend** : React + TypeScript + Inertia.js + Tailwind CSS
- **Base de donnees** : SQLite (dev) / MySQL/PostgreSQL (prod)
- **Authentication** : Laravel Fortify (2FA supporte)
- **Autorisation** : Spatie Laravel Permission
- **QR Codes** : BaconQrCode
- **PDF** : Laravel DomPDF
- **Temps reel** : Server-Sent Events (SSE)
- **Mobile** : Application Android native (Jetpack Compose)

### Structure du projet

```
ChakulaFlow/
├── app/
│   ├── Http/
│   │   └── Controllers/        # Controleurs Laravel
│   │       ├── Client/          # Interface client (menu, commande)
│   │       ├── Admin/           # Interface administrateur
│   │       ├── Kitchen/         # Interface cuisine
│   │       ├── Cashier/         # Interface caisse
│   │       ├── SuperAdmin/      # Interface super admin
│   │       └── Api/             # SSE Controller
│   └── Models/                  # Modeles Eloquent
│       ├── User.php             # Utilisateurs (staff + clients)
│       ├── Restaurant.php       # Restaurants
│       ├── RestaurantTable.php  # Tables + QR codes
│       ├── Category.php         # Categories de menu
│       ├── Dish.php             # Plats
│       ├── Order.php            # Commandes
│       ├── OrderItem.php        # Items d'une commande
│       ├── Payment.php          # Paiements
│       ├── Invoice.php          # Factures
│       ├── CustomerAccount.php  # Comptes clients fidelite
│       ├── LoyaltyTransaction.php # Transactions fidelite
│       └── License.php          # Licences SaaS
├── resources/
│   ├── js/pages/                # Pages React/Inertia
│   └── views/                   # Templates Blade (PDF, app)
├── routes/
│   └── web.php                  # Toutes les routes web
├── database/
│   ├── migrations/                # Migrations
│   └── seeders/                 # Seeders (donnees de test)
└── doc/
    └── doc.md                   # Ce fichier
```

---

## Installation et configuration

### Pre-requis
- PHP 8.2+
- Composer
- Node.js 18+
- SQLite ou MySQL/PostgreSQL

### Etapes d'installation

```bash
# 1. Cloner le projet
git clone <repository-url>
cd ChakulaFlow

# 2. Installer les dependances PHP
composer install

# 3. Installer les dependances JS
npm install

# 4. Copier le fichier .env
cp .env.example .env

# 5. Generer la cle d'application
php artisan key:generate

# 6. Creer la base de donnees et executer les migrations
touch database/database.sqlite  # Pour SQLite
php artisan migrate

# 7. Peupler la base de donnees avec les donnees de test
php artisan db:seed --class=DatabaseSeeder

# 8. Compiler les assets
npm run build

# 9. Lancer le serveur de developpement
php artisan serve
```

### Configuration .env essentielle

```env
APP_NAME="Chakula Flow"
APP_ENV=local
APP_URL=http://localhost:8000

DB_CONNECTION=sqlite
# ou
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=chakulaflow
DB_USERNAME=root
DB_PASSWORD=******* Pour les notifications SMS (optionnel)
SMS_API_KEY=votre_cle_api
```

---

## Donnees de test - Identifiants

Apres avoir execute `php artisan db:seed --class=DatabaseSeeder`, les utilisateurs suivants sont disponibles :

### Utilisateurs de test

| Role | Nom | Email | Mot de passe | Restaurant |
|------|-----|-------|--------------|------------|
| **Proprietaire** | Admin GMK | admin@chakulaflow.test | `password` | Le Coin Gourmand |
| **Chef** | Chef Jean | chef@chakulaflow.test | `password` | Le Coin Gourmand |
| **Serveur** | Serveur Paul | serveur@chakulaflow.test | `password` | Le Coin Gourmand |
| **Caissier** | Caisse Marie | cashier@chakulaflow.test | `password` | Le Coin Gourmand |

### Donnees du restaurant de test
- **Nom** : Le Coin Gourmand
- **Slug** : le-coin-gourmand
- **Tables** : 8 tables avec QR codes actifs
- **Tel** : +243****9999

### Categories et plats (seeder)
Le seeder cree automatiquement :
- **4 Categories** : Entrees, Plats, Boissons, Desserts
- **12 Plats** : 3 par categorie avec prix et temps de preparation
- **25 Commandes** : Avec statuts varies (pending, preparing, ready, served, completed)

### Comment se connecter

1. Acceder a l'application : `http://localhost:8000`
2. Cliquer sur "Espace restaurateur" ou aller directement a `/login`
3. Se connecter avec l'un des identifiants ci-dessus

---

## Utilisation de l'application

### 1. Page d'accueil (Public)
**URL** : `/`

Page de presentation du produit avec :
- Description des fonctionnalites
- Tarifs (Licence vs SaaS)
- Acces a la demo
- CTA vers le dashboard admin

### 2. Interface Client (QR / PWA)
**URL** : `/menu/{token}`

Acces sans authentification. Le client scanne le QR code sur sa table :

| Fonctionnalite | Route | Statut |
|----------------|-------|--------|
| Menu | `/menu/{token}` | BON |
| Detail plat | `/menu/{token}/dish/{dish}` | BON |
| Panier | `/menu/{token}/cart` | BON |
| Commande | `POST /menu/{token}/order` | BON |
| Suivi commande | `/order/{orderNumber}` | BON |
| Paiement | `/order/{orderNumber}/payment` | PARTIEL (UI OK, backend incomplet) |
| Facture | `/order/{orderNumber}/invoice` | PARTIEL (UI OK, backend incomplet) |

**Demo preconfiguree** : `/demo` (redirect vers `/menu/WJJC04VvUUf8JU5xkmoUnn9NxbWsUGAA`)

### 3. Interface Cuisine
**URL** : `/kitchen`
**Roles** : chef, serveur, proprietaire, super_admin

| Fonctionnalite | Route | Statut |
|----------------|-------|--------|
| Dashboard commandes | `/kitchen` | BON |
| Historique | `/kitchen/history` | BON |
| Change statut item | `PUT /kitchen/items/{orderItem}` | BON |
| Notifications sonores | N/A | MANQUANT |
| Mode hors ligne | N/A | MANQUANT |

### 4. Interface Administrateur
**URL** : `/admin`
**Roles** : proprietaire, caissier, super_admin

| Fonctionnalite | Route | Statut |
|----------------|-------|--------|
| Dashboard (stats) | `/admin` | BON |
| CRUD Menu | `/admin/menu` | BON |
| CRUD Tables | `/admin/tables` | BON |
| Gestion QR codes | `/admin/tables/{table}/qr` | BON |
| CRUD Personnel | `/admin/staff` | BON |
| Rapports | `/admin/reports` | BON |
| Parametres | `/admin/settings` | BON |
| Programme fidelite | N/A | MANQUANT |
| Happy hour/Offres | N/A | MANQUANT |

### 5. Interface Caisse
**URL** : `/cashier`
**Roles** : caissier, proprietaire, super_admin

| Fonctionnalite | Route | Statut |
|----------------|-------|--------|
| Dashboard caisse | `/cashier` | BON |
| Traiter paiement | `/cashier/orders/{order}/pay` | BON |
| Methodes de paiement | cash, mobile_money, card, bank_transfer | BON |

### 6. Interface Super Admin
**URL** : `/superadmin`
**Role** : super_admin uniquement

| Fonctionnalite | Route | Statut |
|----------------|-------|--------|
| Gestion licences | `/superadmin/licenses` | BON |
| Creation licence | `POST /superadmin/licenses` | BON |
| Modification licence | `PUT /superadmin/licenses/{license}` | BON |

---

## Roles et permissions

### Systeme de roles (Spatie Permission)

5 roles avec differentes permissions :

| Role | Permissions |
|------|-------------|
| **super_admin** | Toutes les permissions |
| **owner** | manage_menu, manage_tables, manage_staff, view_kitchen, manage_kitchen, view_reports, manage_settings, view_orders, manage_orders |
| **chef** | view_kitchen, manage_kitchen, view_orders |
| **server** | view_kitchen, view_orders |
| **cashier** | view_orders, manage_orders, view_reports |

### Descriptions des permissions
- **manage_menu** : Gestion des categories et plats
- **manage_tables** : Gestion des tables et QR codes
- **manage_staff** : Gestion du personnel
- **view_kitchen** : Vue du dashboard cuisine
- **manage_kitchen** : Modifier le statut des items
- **view_reports** : Consulter les rapports
- **manage_settings** : Modifier les parametres du restaurant
- **view_orders** : Voir les commandes
- **manage_orders** : Gestion des commandes (paiement, statut)
- **manage_licenses** : Gestion des licences (super admin)

---

## Flux de travail principaux

### 1. Commande client (scan QR) - OPERATIONNEL
```
Scan QR → Menu → Choix plat → Panier → Commande → Tracking SSE → Paiement (limite) → Facture (limite)
```

### 2. Gestion cuisine - OPERATIONNEL
```
Nouvelle commande → Dashboard chef → "En preparation" → Timer → "Pret" → Notification client → "Servi"
```

### 3. Paiement caisse - OPERATIONNEL
```
Commande prete → Caisse → Paiement complet ou partiel → Facture auto
```

### 4. Statuts des commandes
1. **pending** - En attente
2. **preparing** - En preparation
3. **ready** - Pret
4. **served** - Servi
5. **completed** - Paye / Termine
6. **cancelled** - Annule

---

## API et Webhooks

### Server-Sent Events (SSE) - OPERATIONNELS
- **STREAM commande** : `GET /api/orders/{orderNumber}/stream`
- **STREAM cuisine** : `GET /api/kitchen/stream` (auth requise)

### Endpoints API REST - PARTIELLEMENT PRESENTS
La plupart des fonctionnalites sont geree via Inertia.js (SSR). Les endpoints API JSON dedies sont absents sauf SSE.

---

## Fonctionnalites manquantes ou incompletes

### CRITIQUES (bloquantes pour le lancement)

1. **Generation et envoi de facture PDF**
   - Status : UI de facturation presente, mais generation PDF non connectee au click "Telecharger PDF"
   - Fichier concerne : `resources/views/pdf/` (templates existent mais non utilise en production)
   - Action requise : Connecter le bouton "Telecharger PDF" / InvoiceController

2. **Processing des paiements mobile money**
   - Status : UI avec selecteurs M-Pesa/Airtel/Orange presente mais sans traitement backend
   - Fichier concerne : `resources/js/pages/Client/Payment.tsx`, `app/Http/Controllers/Client/OrderController.php`
   - Action requise : Implementer le webhook ou API de confirmation de paiement

3. **Notifications sonores cuisine**
   - Status : SSE pour mises a jour visuelles, mais aucun son/bip pour alerte nouvelle commande
   - Fichier concerne : `resources/js/pages/Kitchen/Dashboard.tsx`
   - Action requise : Ajout d'Audio() API pour nouvelles commandes

### IMPORTANT (Phase 2)

4. **Programme de fidelite**
   - Status : Modeles `CustomerAccount` et `LoyaltyTransaction` existent mais non integres au parcours
   - Fichier concerne : Modeles + frontend client non concerne
   - Action requise : Formulaire d'inscription/connexion client, barre de progression fidelite, offres

5. **Modes livraison et a emporter**
   - Status : Champ `type` dans Order (dine_in, takeaway, delivery), mais UI identique pour tous
   - Fichier concerne : `resources/js/pages/Client/Cart.tsx` (type fixe a `dine_in`)
   - Action requise : Ajouter selection mode dans le panier, champ adresse pour delivery

6. **Rapport automatique par email**
   - Status : Bouton "Export PDF" dans les rapports, mais pas de mailing automatique
   - Fichier concerne : `app/Http/Controllers/Admin/ReportController.php`
   - Action requise : Queue Mail pour rapports hebdomadaires/mensuels

### AMELIORATIONS RECOMMANDEES

7. **Synchronisation hors ligne pour la cuisine**
   - Cache Service Worker pour affichage hors ligne des commandes

8. **Droit anti-faim / Happy hour**
   - Systeme de promotion horodate non implante

9. **Application mobile Android**
   - Projet Android existe mais peut ne pas etre complet

---

## Erreurs et bugs connus

| # | Probleme | Fichier concerne | Gravite |
|---|----------|-----------------|---------|
| 1 | `OrderController::payment()` ne persiste pas le statut de paiement | `OrderController.php` | Moyenne |
| 2 | `Invoice` genere mais liens non fonctionnels | `Invoice.tsx` | Moyenne |
| 3 | Le cochtype `type: 'dine_in'` en dur dans le panier | `Cart.tsx` ligne 24 | Faible |
| 4 | Le systeme de notification SMS est mentionne mais non visible | `routes/web.php` | Moyenne |
| 5 | Pas de validation de `total_amount` dans le controller de commande | `OrderController.php` | FAIBLE |
| 6 | `database/seeders/DatabaseSeeder.php` peut echouer si les factories ne generent pas des donnees coherents | `DatabaseSeeder.php` | Faible |

---

## Troubleshooting

### Problemes courants et solutions

#### 1. Error 403 - Forbidden
**Cause** : Role insuffisant pour acceder a la page
**Solution** : Se connecter avec un compte proprietaire ou utiliser les identifiants de test.

#### 2. QR Code non genere
```bash
php artisan db:seed --class=DatabaseSeeder
# ou
php artisan tinker
> App\Models\RestaurantTable::find(1)->update(['qr_code_token' => Str::random(32)]);
```

#### 3. Assets non compiles
```bash
npm run build
```

#### 4. Erreur 404 sur /kitchen, /admin
**Solution** : Verifier les middleware 'auth', 'verified', et le role de l'utilisateur.

#### 5. Problemes de permission sur storage
```bash
chmod -R 775 storage bootstrap/cache
```

#### 6. Reset complet de la database
```bash
php artisan migrate:fresh --seed
```

---

## Informations complementaires

### Contact et support
- **Developpeur** : GMK_dev
- **Conception** : Kinshasa, RDC
- **Version** : 1.0
- **Tel** : `+243****9999` (demo)

### Liens utiles
- Landing page : `/`
- Demo client : `/demo`
- Login : `/login`
- Dashboard admin : `/admin`
- Dashboard cuisine : `/kitchen`
- Caisse : `/cashier`
- Super admin : `/superadmin`

### Commandes utiles pour le dev
```bash
# Rebuild complet
npm run build && php artisan migrate:fresh --seed

# Serveur dev avec hotreload
php artisan serve & npm run dev

# Tinker pour debug
php artisan tinker
```

---

*Documentation generee et mise a jour le 16 juin 2026*
