# SIB Gestion — suivi de la refactorisation

## Périmètre et garanties

Travail réalisé sur la branche `refactor/modular-architecture`. La branche `main`, le déploiement Vercel de production et la base Supabase ne sont pas modifiés par cette phase.

La refactorisation doit préserver les fonctionnalités, les règles métier, les données, les identifiants Supabase, l'authentification, les sessions, les permissions, les interfaces et les formats d'impression. Aucun ancien code ne doit être supprimé avant validation de son remplacement.

## État des extractions

| Élément | État | Compatibilité conservée |
|---|---|---|
| Conversion des montants en lettres | Extrait vers `services/number-to-words.js` | API globale `window.montantEnLettres` |
| Validation des URL d'images | Extrait vers `services/image-safety.js` | API globale `window.safeImageSrc` |
| Générateurs de documents et impressions | Non extraits | Conservés dans leur contexte historique, fortement liés au DOM et aux modules métier |

## Contrôles automatisés

- Les tests de conversion des montants et de sécurité des images sont intégrés à la validation.
- Les tests de sécurité qui vérifient les emplacements des fonctions extraites ont été adaptés.
- Le test `scripts/test-print-layout-characterization.mjs` vérifie statiquement la présence des fonctions d'impression, des formats A5 portrait et A4 paysage, de la disposition A4 en deux reçus A5, du logo et du filigrane.
- Les workflows GitHub « validation générale » et « tests de sécurité » ont réussi sur le commit `404727885b4e4320a18e055c8644a07d571fd400`.

## Limites connues

Le test de caractérisation des impressions est statique. Il ne prouve pas à lui seul le rendu visuel réel dans un navigateur ni la conformité d'un PDF imprimé. Une vérification navigateur/PDF reste nécessaire avant toute modification des générateurs d'impression.

Les tests automatisés actuels ne remplacent pas une campagne complète de tests fonctionnels de tous les modules (authentification, CRUD, permissions, calculs métier, notifications, affichage responsive et impressions).

## Prochaine étape

Poursuivre l'inventaire et l'extraction uniquement de fonctions réellement autonomes, après vérification de leurs dépendances et ajout de tests de caractérisation. Ne pas déplacer les calculs métier, les traitements liés au DOM ou les générateurs d'impression sans preuve suffisante de non-régression.

## Règles de livraison

- Ne pas fusionner vers `main` ni déployer en production sans validation explicite.
- Ne pas modifier ni réinitialiser Supabase dans le cadre de cette refactorisation.
- En cas d'échec d'un test, suspendre l'extraction concernée et corriger avant de continuer.
