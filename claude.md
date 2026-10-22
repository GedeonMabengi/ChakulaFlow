# ChakulaFlow

## Sources de vérité
- `plan.md` — plan validé (routes, stack, contrat). Ne pas le réécrire.
- `description_interface.txt` — spec fonctionnelle. Lire une fois.
- `mobile/src/lib/api.ts` — contrat d'API.
- `mobile/src/lib/types.ts` — types partagés.
- `mobile/src/theme.ts` + `mobile/src/ui.tsx` — design system.

## Interdictions
- Ne JAMAIS lancer : `npm install`, `npx expo*`, `expo start`, `tsc`, `npm run build`, `npm test`, `jest`, `eslint`.
- Le code est compilé dans le cloud (EAS Build). Écris, ne compile pas, ne teste pas.

## Communication
- Réponses courtes. Pas de résumé de ce que tu viens de faire sauf demande.
- Pas de gros blocs de code dans la réponse sauf demande explicite.
- Question uniquement si ambiguïté bloquante.

## Conventions
- Montants : centimes (int). Dates : ISO 8601 UTC. Temps réel : polling 5s.
- Un seul moteur commande côté serveur (client/serveur, CinetPay/cash → même pipeline).

## Multi-agent
- Utilise des `Task` parallèles pour les lots indépendants (un sous-agent par rôle UI).

## Phase actuelle : local-only (pas de backend)
- Aucune requête réseau, aucun fetch. Le dossier `server/` est ignoré.
- Data layer : `mobile/src/lib/store/` (Zustand + persist AsyncStorage).
- Hooks exposent useMenu, useOrders, useOrder(code), useTable(id)… signatures identiques à `api.ts` (compat future backend).
- Réactivité Zustand, pas de polling.
- Un seul store partagé entre les 4 rôles : une commande créée côté client DOIT apparaître en cuisine et côté serveur.
- QR : génération locale (react-native-qrcode-svg), scan local (expo-camera).
- Auth locale : mêmes comptes démo que plan.md. Le "paiement" est simulé localement.
- Bouton debug "Reset seed" accessible depuis les 4 dashboards.