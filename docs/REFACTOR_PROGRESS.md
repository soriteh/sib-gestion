# SIB Gestion — suivi de la refactorisation

## Périmètre et garanties

Travail réalisé sur la branche `refactor/modular-architecture`. La branche `main`, le déploiement Vercel de production et la base Supabase ne sont pas modifiés par cette phase.

La refactorisation doit préserver les fonctionnalités, les règles métier, les données, les identifiants Supabase, l'authentification, les sessions, les permissions, les interfaces et les formats d'impression. Aucun ancien code ne doit être supprimé avant validation de son remplacement.

## Services autonomes déjà présents

Les fichiers ci-dessous sont présents dans `services/` et leurs scripts sont référencés dans `index.html` :

| Domaine | Services |
|---|---|
| Formatage et dates | `amount-with-currency`, `date-labels`, `format-date-fr`, `format-datetime-fr`, `format-money-gnf`, `format-month-fr`, `iso-today` |
| Conversion et calculs | `number-to-words`, `line-total`, `order-lines` |
| Références clients | `client-reference` — génération pure de la prochaine référence, appelée par le code historique |
| Tableaux | `table-number-column` — détection d'une première colonne de numérotation, avec adaptateur historique |
| Sécurité et échappement | `html-escape`, `image-safety` |
| Données et synchronisation | `bytes-to-hex`, `cloud-conflicts`, `cloud-errors`, `create-id` |
| Libellés et interface | `attendance-day-label`, `hourly-theme`, `normalize-name`, `notification-kind` |

Les services conservent des points d'entrée compatibles avec les modules historiques. Leur présence et leur chargement dans la page principale ont été vérifiés dans le dépôt.

## Contrôles et limites

- Des scripts de test dédiés existent pour les services extraits, notamment les montants, dates, calculs de lignes, commandes, sécurité des images, normalisation des libellés génération de références clients et détection de colonne de numérotation.
- La génération de références clients est isolée dans `services/client-reference.js`; la lecture de l'état `S.c` et la migration des références existantes restent dans le code historique.
- La détection de la colonne de numérotation est isolée dans `services/table-number-column.js`; le rendu et la pagination des tableaux restent inchangés dans le code historique.
- Les workflows GitHub de validation et de sécurité doivent être vérifiés sur chaque nouveau commit.
- La caractérisation statique des impressions couvre les fonctions attendues, les formats A5 portrait et A4 paysage, la disposition de deux reçus A5, le logo et le filigrane.
- Cette caractérisation statique ne prouve pas le rendu réel dans un navigateur ni la conformité du PDF imprimé.
- Une campagne fonctionnelle complète reste nécessaire : authentification, rôles et permissions, CRUD, calculs métier, notifications, responsive, impression et intégration Supabase.

## Prochaine phase

1. Cartographier les fonctions encore intégrées à `index.html` et aux modules métier.
2. Classer chaque candidate selon ses dépendances au DOM, à Supabase, à l'état global et aux règles métier.
3. Extraire uniquement les fonctions réellement autonomes, une à la fois, avec tests de caractérisation avant/après.
4. Vérifier les workflows GitHub après chaque changement et documenter tout échec.
5. Ne pas déplacer les générateurs de documents, les calculs métier ou les traitements liés au DOM sans preuve suffisante de non-régression.

## Règles de livraison

- Ne pas fusionner vers `main` ni déployer en production sans validation explicite.
- Ne pas modifier ni réinitialiser Supabase dans le cadre de cette refactorisation.
- En cas d'échec d'un test, suspendre l'extraction concernée et corriger avant de continuer.
