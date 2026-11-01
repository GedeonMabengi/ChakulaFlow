<div align="center">

<!-- Logo ASCII -->
<pre style="font-family: monospace; line-height: 1.2;">
┌─────────────────────────────────────────┐
│                                         │
│    🍲  CHAKULA FLOW                     │
│                                         │
│    Commande. Cuisine. Cashless.         │
│                                         │
└─────────────────────────────────────────┘
</pre>

**Application de commande digitale pour restaurants africains**

[![Stack](https://img.shields.io/badge/Stack-Laravel%20%7C%20React%20%7C%20Flutter-0B0C0F?style=for-the-badge&labelColor=EFFF00&color=0B0C0F)](https://github.com/)
[![Version](https://img.shields.io/badge/Version-1.0.0--MVP-EFFF00?style=for-the-badge&labelColor=0B0C0F&color=EFFF00)](https://github.com/)
[![RDC](https://img.shields.io/badge/Built%20in-Kinshasa%2C%20RDC-FF006E?style=for-the-badge&labelColor=0B0C0F&color=FF006E)](https://github.com/)

</div>

---

## 🎯 Qu'est-ce que Chakula Flow ?

**Chakula Flow** transforme chaque table de restaurant en borne de commande intelligente. Le client scanne un QR code, consulte le menu, commande, paie et est notifié quand son plat est prêt — tout depuis son téléphone. Le cuisinier reçoit les commandes en temps réel sur un écran dédié. Le propriétaire gère son menu et ses ventes depuis un dashboard.

> *"Commander au restaurant ne devrait pas être plus compliqué qu'envoyer un message WhatsApp."*

---

## 🏗️ Architecture

Le projet est conçu en **single-tenant** pour le MVP (achat définitif), avec une structure de base de données **tenant-ready** pour faciliter la migration vers le multi-tenant (SaaS) en Phase 3.

```
┌─────────────────────────────────────────────────────────────┐
│                      CHAKULA FLOW                          │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐     │
│  │   CLIENT     │  │  CUISINIER   │  │ PROPRIÉTAIRE │     │
│  │  (PWA Web)   │  │  (Tablette)  │  │  (Desktop)   │     │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘     │
│         │                 │                 │               │
│         └─────────────────┼─────────────────┘               │
│                           │                                 │
│              ┌────────────┴────────────┐                    │
│              │      API REST           │                    │
│              │    Laravel 11 + Sanctum   │                    │
│              └────────────┬────────────┘                    │
│                           │                                 │
│              ┌────────────┴────────────┐                    │
│              │      MySQL 8 / MariaDB    │                    │
│              │   (tenant-ready tables)   │                    │
│              └───────────────────────────┘                    │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

---

## 🧩 Modules & Fonctionnalités

### MVP (V1.0) — En cours de développement

| Module | Statut | Description |
|--------|--------|-------------|
| **Menu Digital QR** | 🟡 En cours | Scan QR → menu web responsive, catégories, plats temps réel |
| **Panier & Commande** | 🟡 En cours | Ajout/retrait, notes cuisine, envoi direct en cuisine |
| **Dashboard Cuisinier** | 🟡 En cours | Vue temps réel des commandes, timer, marquage "Prêt" |
| **Notification Client** | ⚪ À faire | Push / rafraîchissement web, compte à rebours |
| **Paiement & Facture** | ⚪ À faire | Mobile Money (MPesa, Airtel, Orange), facture PDF |
| **Admin Restaurant** | ⚪ À faire | CRUD menu, tables, employés, rapports de ventes |

### Phase 2 — Livraison & Fidélité
- [ ] Commande à emporter / livraison
- [ ] Compte client avec historique
- [ ] Système de bonus & points de fidélité
- [ ] Réservation de table
- [ ] Évaluation & avis clients

### Phase 3 — SaaS Multi-tenant
- [ ] Architecture multi-tenant
- [ ] Abonnement mensuel en ligne
- [ ] Gestion de chaînes / franchises
- [ ] API publique pour intégrations tierces

---

## 🛠️ Stack Technique

| Couche | Technologie | Raison |
|--------|-------------|--------|
| **Backend** | Laravel 11 + PHP 8.3 | Expertise PATER LABS, Sanctum natif, queues |
| **Base de données** | MySQL 8 (MariaDB fallback) | Léger, compatible MacBook 2014 |
| **API** | REST JSON + Laravel Sanctum | Auth stateless, compatible Flutter & web |
| **Temps réel** | Laravel Reverb (ou Pusher) | Notifications cuisine → client |
| **Web Dashboard** | React + Inertia.js | Stack habituel, SPA-like sans API complexe |
| **Mobile Client** | Flutter (PWA fallback) | Une codebase iOS/Android |
| **PDF** | `barryvdh/laravel-dompdf` | Factures digitales côté serveur |
| **QR Code** | `simple-qrcode` (PHP) | Génération SVG/PNG par table |
| **Paiement** | API Mobile Money locale | MPesa, Airtel Money, Orange Money |

---

## 📁 Structure du Projet

```
chakula-flow/
├── backend/                    # Laravel 11 API
│   ├── app/
│   │   ├── Http/
│   │   │   ├── Controllers/
│   │   │   │   ├── Api/        # Contrôleurs API (Client, Cuisinier, Admin)
│   │   │   │   └── Dashboard/  # Inertia.js controllers
│   │   │   └── Middleware/
│   │   │       └── TenantResolver.php   # Prparé pour Phase 3
│   │   ├── Models/
│   │   │   ├── Restaurant.php
│   │   │   ├── User.php
│   │   │   ├── Table.php
│   │   │   ├── Category.php
│   │   │   ├── Menu.php
│   │   │   ├── Order.php
│   │   │   ├── OrderItem.php
│   │   │   ├── Invoice.php
│   │   │   └── Payment.php
│   │   └── Services/
│   │       ├── OrderService.php
│   │       ├── PaymentService.php
│   │       └── NotificationService.php
│   ├── database/
│   │   └── migrations/         # Toutes les tables avec `restaurant_id`
│   ├── resources/
│   │   └── js/                 # React + Inertia (Dashboard Admin & Cuisinier)
│   └── routes/
│       ├── api.php             # Routes API publiques (client scan QR)
│       └── web.php             # Routes dashboard (auth requise)
│
├── mobile/                     # Flutter
│   ├── lib/
│   │   ├── main.dart
│   │   ├── screens/
│   │   ├── models/
│   │   ├── services/
│   │   └── widgets/
│   └── assets/
│       └── images/
│
├── design/                     # Identité visuelle
│   ├── logo/
│   │   ├── chakula-logo-horizontal.svg
│   │   ├── chakula-logo-horizontal.png
│   │   └── chakula-favicon.svg
│   ├── styleguide/
│   │   ├── chakula-styleguide.html
│   │   └── chakula-styleguide.pdf
│   └── brand-book/
│       └── chakula-brand-book.pdf
│
├── docs/                       # Documentation
│   ├── cahier-des-charges.pdf
│   ├── maquettes.html
│   └── wireframes/
│
└── README.md                   # Ce fichier
```

---

## 🚀 Installation Rapide

### Prérequis
- PHP 8.3+
- Composer
- Node.js 18+
- MySQL 8+ ou MariaDB
- Flutter SDK (pour le mobile)

### 1. Cloner le repo
```bash
git clone https://github.com/[TON-USER]/chakula-flow.git
cd chakula-flow
```

### 2. Backend (Laravel)
```bash
cd backend
cp .env.example .env
composer install
php artisan key:generate
php artisan migrate --seed
php artisan serve
```

### 3. Dashboard Web (React + Inertia)
```bash
npm install
npm run dev
```

### 4. Mobile (Flutter)
```bash
cd ../mobile
flutter pub get
flutter run
```

---

## 🎨 Identité Visuelle

Chakula Flow utilise une charte graphique **neo-brutalism** avec des couleurs néon vives et des bordures épaisses noires.

| Token | Hex | Usage |
|-------|-----|-------|
| **Primary** | `#EFFF00` | CTA, badges, highlights |
| **Secondary** | `#39FF14` | Succès, plat prêt, validation |
| **Accent** | `#FF006E` | Urgence, prix, alertes |
| **Info** | `#00F0FF` | Liens, infos secondaires |
| **Dark** | `#0B0C0F` | Texte, bordures, fonds sombres |
| **Light** | `#FAFAFA` | Fond global |

> Voir le [Styleguide complet](./design/styleguide/chakula-styleguide.pdf) et le [Brand Book](./design/brand-book/chakula-brand-book.pdf).

---

## 🌍 Contraintes & Spécificités RDC

Ce projet est **conçu pour l'Afrique** :

- 📶 **Mode hors ligne** obligatoire pour le dashboard cuisine
- 📱 **Android 7+** et **iOS 12+** supportés (vieux téléphones)
- 💾 **Images WebP max 150KB** avec fallback texte
- 💳 **Paiement Mobile Money** (MPesa, Airtel, Orange) avec fallback cash
- 🔋 **Pas d'animations GPU gourmandes** (CSS uniquement)
- 👆 **Touch target 48×48px minimum** (doigts, pas stylet)

---

## 📋 Cahier des Charges

Le périmètre fonctionnel complet est défini dans le [Cahier des Charges](./docs/cahier-des-charges.pdf).

**Règle d'or :** Si une fonctionnalité n'est pas dans le CDC, elle est reportée à Phase 2 ou 3.

---

## 🗺️ Roadmap

```
Mai 2026    → MVP V1.0 (Menu QR, Commande, Cuisine, Paiement, Admin)
Juin 2026   → Déploiement chez 3 restaurants testeurs
Juillet 2026→ Corrections & optimisation (feedback terrain)
Août 2026   → Phase 2 : Livraison, Fidélité, Compte client
Oct 2026    → Phase 3 : Multi-tenant SaaS
```

---

## 👤 Auteur

<div align="center">

**PATER LABS** — Kinshasa, RDC 🇨🇩

Développé par [Ton Nom] — Full-stack Developer & Entrepreneur

📱 WhatsApp Business | 🌐 [chakulaflow.cd](https://chakulaflow.cd) | 📧 contact@chakulaflow.cd

</div>

---

## 📄 Licence

```
© 2026 PATER LABS. Tous droits réservés.

Ce logiciel est propriétaire. Toute reproduction, distribution ou modification
sans autorisation écrite est strictement interdite.

Licence disponible en deux modalités :
  1. Licence unique (achat définitif) — 1 200 USD
  2. Abonnement SaaS (cloud) — 89 USD/mois

Pour toute demande de licence : contact@chakulaflow.cd
```

---

<div align="center">

**🍲 Chakula Flow — Commande. Cuisine. Cashless.**

</div>
