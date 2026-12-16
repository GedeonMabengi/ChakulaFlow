# CinetPay — lot L4

L'intégration utilise **Checkout v2**, conformément au contrat Node existant : `https://api-checkout.cinetpay.com/v2/payment` et `/check`. Elle ne cible pas la nouvelle API REST v1 avec `api_key/api_password` décrite dans le [SDK officiel actuel](https://github.com/cinetpay/cinetpay-php-sdk). Vérifier que les identifiants du compte marchand donnent accès à Checkout v2 avant l'activation.

## Configuration

Appliquer la migration avec `php artisan migrate`. Elle ajoute `payments.currency`, sans modifier les tentatives historiques. La référence de transaction conserve son index unique et les nouvelles références utilisent 24 caractères aléatoires après `TX`.

Dans l'environnement du serveur, renseigner :

```dotenv
APP_URL=https://restaurant.example.com
CINETPAY_APIKEY=
CINETPAY_SITE_ID=
CINETPAY_SECRET_KEY=
CINETPAY_CUSTOMER_CITY=Kinshasa
CINETPAY_CUSTOMER_COUNTRY=CD
```

Les valeurs réelles restent côté backend. Après modification de l'environnement, vider ou reconstruire le cache de configuration Laravel (`php artisan config:clear` ou `config:cache`). L'adresse HTTPS publique doit accepter les notifications sans authentification utilisateur ni protection CSRF. Les routes sont dans le groupe API.

`apikey` et `site_id` activent le mode réel et interdisent la simulation. L'initialisation exige aussi `secret_key` et une `APP_URL` HTTPS. Sans ces conditions, elle renvoie 503 avant la création d'une tentative.

## Parcours et contrôles

- `POST /orders/by-code/{code}/pay` renvoie `{ paymentId, checkoutUrl }`. Les canaux sont `MOBILE_MONEY` ou `CREDIT_CARD`. Le mode démo continue de renvoyer `checkoutUrl: null` sans appel externe.
- `POST /payments/cinetpay/notify` accepte un formulaire `application/x-www-form-urlencoded`, avec `x-token`. Le HMAC SHA-256 porte sur la concaténation des valeurs POST dans leur ordre reçu, avant les transformations des middlewares Laravel. Le site marchand est contrôlé. Voir aussi l'[exemple historique du SDK Checkout](https://github.com/cobaf/cinetpay-sdk-php#page-de-notificationhmac).
- Le webhook est uniquement un signal. L'API `/check` doit renvoyer `code: "00"`, `status: "ACCEPTED"`, le montant exact et la devise figée pour confirmer. Une référence différente est rejetée si elle est renvoyée par le prestataire.
- `GET /orders/by-code/{code}` revérifie la dernière tentative en attente si la commande attend son paiement. Une panne laisse la commande consultable et en attente.
- Une panne ou réponse inexploitable au webhook renvoie 503 afin de permettre un nouvel essai. Une signature incorrecte renvoie 403. Les notifications valides déjà traitées sont acquittées sans réappliquer stock ni facture.
- `GET /payments/cinetpay/notify` est une sonde de disponibilité. `GET`/`POST /payments/cinetpay/return` affiche une page de retour sans valider de paiement.

Les montants internes restent en centimes. Par exemple, `2360` devient `"23.60"` USD, sans arrondi vers 24. Pour CDF/XOF/XAF/GNF, les fractions sont refusées avant l'appel ; aucune conversion de devise automatique n'est effectuée. Les minima et restrictions propres au compte/opérateur restent contrôlés par CinetPay.

Chaque tentative conserve sa devise : une modification ultérieure des paramètres ne change pas sa vérification. Les tentatives historiques sans devise ne sont pas vérifiées comme des paiements réels.

## Cas particuliers

Un paiement réellement reçu après annulation de commande est enregistré et signalé à l'administrateur, sans relancer la cuisine. Deux tentatives payées pour la même commande produisent une seule facture et un seul déstockage, avec une alerte pour le paiement supplémentaire. Les remboursements restent manuels chez le prestataire ; un paiement marqué `refunded` n'est jamais réactivé par une notification répétée.

Le contrat mobile ne collecte pas encore d'adresse de facturation complète. Comme dans le backend de référence, les coordonnées manquantes utilisent celles du restaurant et le nom invité utilise `Client`. Valider les exigences de facturation du compte avant d'activer la carte en exploitation ; compléter la collecte client si nécessaire.

## Validation

`CinetPayFlowTest` utilise `Http::fake` et interdit les appels non simulés. Les tests couvrent l'initialisation, le HMAC brut, la vérification du montant/devise/référence, les retours navigateur, les erreurs HTTP/réseau, la relance, les paiements tardifs et la déduplication.

Les tests automatisés ne réalisent aucune transaction réelle. La recette avec le compte marchand et une URL publique reste nécessaire avant encaissement en exploitation. Le raccordement du mobile à Laravel appartient au lot L5.
