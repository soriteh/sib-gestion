# Rapport technique — Phase 2 SIB Gestion
Date : 28 décembre 2026
Dépôt : `soriteh/sib-gestion`
Branche : `refactor/phase-2-modularization`
PR : https://github.com/soriteh/sib-gestion/pull/94

## 1. Architecture initiale

SIB Gestion est une application monopage HTML/CSS/JavaScript classique. Le dépôt n'utilise pas React, TypeScript ou un bundler frontend pour le client web. La configuration et l'authentification Supabase sont gérées par `supabase-config.js` et `supabase-client.js`; l'état métier central est un JSONB versionné dans `public.sib_app_state`.

Le fichier `index.html` contenait 521 255 caractères au relevé initial, dont 34 blocs CSS statiques et 11 scripts inline non vides. Le plus grand script inline représentait 293 107 caractères et portait le bootstrap et une grande partie des fonctions métier. Les modules documents, achats, contrats, badges et communication étaient déjà séparés.

## 2. Architecture après extraction

- `index.html` : point d'entrée et structure DOM, 16 146 caractères.
- `styles/app.css` : 34 blocs CSS extraits dans leur ordre d'origine, environ 167 686 caractères.
- `scripts/legacy-inline/inline-01.js` à `inline-11.js` : 11 scripts classiques extraits, environ 338 629 caractères cumulés.
- `supabase-client.js) reste le client partagé, l'authentification et les services de données.
- Les modules fonctionnels déjà séparés restent à leur emplacement. Le script principal `scripts/legacy-inline/inline-06.js` reste toutefois un bloc d'environ 293 107 caractères contenant plus d'une centaine de fonctions et des dépendances globales croisées. Cette phase allège le point d'entrée et externalise les blocs, mais ne prétend pas avoir achevé l'extraction de chaque domaine métier en modules indépendants. Une séparation dashboard/clients/finance/RH nécessite une analyse AST des dépendances et des tests fonctionnels supplémentaires avant déplacement.

Les scripts ont été convertis en ressources externes classiques à leur position d'origine, sans `defer` ajouté aux scripts legacy. Les identifiants `id` de balises script ont été conservés. Les dépendances Supabase et le bootstrap d'invitation conservent leur ordre. Les 34 blocs CSS sont concaténés dans le même ordre pour préserver la cascade. Le service worker et les six modules fonctionnels optionnels restent différés ; les 14 scripts du bootstrap et du code legacy restent synchrones.

### Taille source

| Élément | Avant | Après |
|---|---:|---:|
| Document HTML | 521 255 caractères | 16 146 caractères |
| Réduction HTML | — | −505 109 caractères (−96,9 %) |
| CSS extrait | inline | 167 686 caractères |
| JavaScript extrait | inline | 338 629 caractères |

La réduction de 96,9 % concerne uniquement le document HTML. Les ressources CSS et JavaScript restent nécessaires et leur total source brut est comparable à la taille initiale. Aucun gain de volume réseau total ni de Core Web Vitals n'est revendiqué sans mesures navigateur.

## 3. Optimisation des sauvegardes Supabase

Le comportement canonique reste inchangé : chaque sauvegarde métier confirmée appelle le RPC `sib_save_app_state` avec contrôle de version optimiste. Aucun état n'est enregistré de manière optimiste côté interface, aucune donnée n'est supprimée et aucun changement de schéma n'a été réalisé.

Optimisation additive dans `supabase-client.js` :
- Empreinte du profil utilisateur : l'upsert de `sib_user_profiles` est ignoré tant que le profil n'a pas changé durant la session de page.
- Empreinte des collections clients/services : la synchronisation relationnelle n'est exécutée que lorsque `state.c` ou `state.sv` a changé depuis la dernière synchronisation réussie.
- Les empreintes sont réinitialisées lors de `SIGNED_IN` et `SIGNED_OUT`.
- La synchronisation relationnelle reste best-effort après succès du JSONB ; ses erreurs sont journalisées et ne remplacent pas le résultat du RPC canonique.

Pour une sauvegarde où le profil et les collections clients/services sont inchangés, le code évite jusqu'à cinq appels API secondaires : upsert profil, `auth.getUser()`, lecture des codes de service existants, upsert clients et upsert services. Il s'agit d'un maximum déduit du chemin de code, non d'une mesure de trafic post-déploiement. Le RPC JSONB continue de s'exécuter à chaque modification.

## 4. Mesures Supabase de référence

Mesures PostgreSQL cumulées disponibles avant déploiement de cette phase :

| Requête | Appels | Moyenne serveur | Maximum |
|---|---:|---:|---:|
| RPC `sib_save_app_state` | 461 | 346,78 ms | 7 282,19 ms |
| Lecture `sib_app_state` | 1 153 | 53,23 ms | 1 277,25 ms |
| Upsert clients | 418 | 57,31 ms | 961,99 ms |
| Upsert services | 492 | 46,18 ms | 1 475,56 ms |
| Lecture des codes de service | 493 | 41,35 ms | 1 399,90 ms |

Ces valeurs sont des statistiques serveur cumulées et non des mesures du temps perçu par un utilisateur. Les valeurs après déploiement ne sont pas encore disponibles.

Une requête de lecture ciblée sur `sib_app_state` a été mesurée avec `EXPLAIN ANALYZE` : scan par clé primaire, 1 ligne, 2 blocs mémoire partagée déjà en cache, 0 bloc lu sur disque, 0,096 ms de temps d'exécution SQL. Cela confirme que le point de lecture ciblé est déjà indexé efficacement ; la latence RPC globale doit être profilée séparément.

État de la base au relevé : `sib_app_state` 1 ligne / 792 Ko, `sib_clients` 3 lignes / 96 Ko, `sib_services` 14 lignes / 104 Ko. 40 tables publiques sur 40 ont RLS activé. Le trigger d'audit `trg_sib_app_state_audit` est conservé. Aucune migration, modification d'index ou modification de politique RLS n'a été exécutée.

## 5. Fichiers créés ou modifiés

### Créés
- `styles/app.css`
- `scripts/legacy-inline/inline-01.js` à `inline-11.js`
- `scripts/test-phase2-extraction.mjs`
- `scripts/test-supabase-save-deduplication.mjs`
- `scripts/browser-smoke.mjs`
- `.github/workflows/browser-smoke.yml`

### Modifiés
- `index.html`
- `supabase-client.js`
- `scripts/check-inline-js.mjs`
- `.github/workflows/validate.yml`
- Les tests de non-régression qui lisaient directement l'ancien contenu inline de `index.html`, afin qu'ils examinent désormais les scripts extraits.

## 6. Tests automatisés

Sur le commit final de la branche `a6a4504fadd9d107b877e99f41f5adfa51536d2c`, les workflows GitHub suivants ont terminé avec succès :
- Validation JavaScript/HTML et tests applicatifs.
- Régressions sécurité statiques.
- Analyse des secrets.

Les tests Playwright ont été exécutés avec succès sur un serveur HTTP local de la branche : Chromium desktop, Chromium mobile, Chromium tablette et Firefox desktop. Le workflow utilise HOME=/root pour le conteneur Firefox. Les cinq profils ont passé les contrôles de chargement des ressources, de formulaire de connexion, d'absence d'erreurs JavaScript/console et, pour les profils mobiles, d'absence de débordement horizontal. Le smoke test remplit les champs avec des données fictives sans soumettre le formulaire ; il ne teste donc pas les sessions réelles ni les écritures métier.

## 7. Mesures navigateur — exécution locale (code final de la branche)

Mesures Playwright sur le serveur HTTP local de la branche, avec Chromium desktop, Chromium mobile, Chromium tablette et Firefox desktop. Les profils mobiles ont été testés en mode tactile avec CPU limité à 4×, 150 ms de latence, 1,6 Mbit/s descendant et 384 kbit/s montant.

| Navigateur / profil | TTFB local | FCP | LCP | CLS | Durée max des événements observés | DOMContentLoaded | Load |
|---|---:|---:|---:|---:|---:|---:|---:|
| Chromium desktop 1365×900 | 5,1 ms | 488 ms | 488 ms | 0,0403 | 952 ms | 392 ms | 416 ms |
| Chromium mobile 390×844 | 4,0 ms | 2 836 ms | 4 844 ms | 0,0414 | 344 ms | 4 492 ms | 4 530 ms |
| Chromium mobile 360×844 | 5,1 ms | 2 660 ms | 4 604 ms | 0,0413 | 224 ms | 4 310 ms | 4 359 ms |
| Chromium tablette 768×1024 | 0,9 ms | 428 ms | 428 ms | 0,0400 | 512 ms | 361 ms | 380 ms |
| Firefox desktop 1365×900 | 2,0 ms | 461 ms | 725 ms | 0,0000 | 224 ms | 517 ms | 607 ms |

Les cinq profils ont chargé toutes les ressources first-party attendues (21 ressources). Aucun statut HTTP en erreur pour ces ressources, aucune exception JavaScript non interceptée, aucune erreur console et aucun débordement horizontal sur les deux tailles mobiles.

La durée maximale des événements est une mesure de durée d'événements d'interaction observés dans ce smoke test, pas une valeur INP officielle. Les TTFB sont ceux du serveur local et ne représentent pas la latence de production. Les résultats ne constituent pas un audit Lighthouse complet ni un test sur appareil mobile physique. Le test remplit les champs de connexion avec des données fictives et ne soumet pas le formulaire : il ne valide donc pas l'authentification réelle, les permissions en session ni les écritures métier.

## 8. Déploiement et limites

- La production n'a pas été modifiée par cette PR.
- Une prévisualisation Vercel `READY` existe pour le commit `57624b0a26d4dd79b7610b39db360f462f2b0ae0`, qui contient les mêmes fichiers applicatifs que la tête actuelle ; les commits suivants ont porté sur les tests et le workflow.
- Le quota de déploiements API Vercel gratuit (plus de 100 déploiements/jour) a empêché la création manuelle d'une prévisualisation sur le SHA de tête le plus récent.
- Le navigateur local fourni dans l'environnement d'audit ne peut pas accéder aux URL externes (`ERR_BLOCKED_BY_ADMINISTRATOR`). Les tests Playwright locaux sont donc exécutés dans GitHub Actions. Un essai distinct sur l'URL de prévisualisation Vercel a été redirigé vers `Login – Vercel` / SSO ; sans session Vercel ou mécanisme de bypass fourni, le navigateur ne peut pas atteindre l'application de préproduction. Aucune protection de déploiement n'a été désactivée.
- Aucun score Lighthouse ni aucune valeur de Core Web Vitals de production n'a été mesuré. Les valeurs locales du tableau précédent ne doivent pas être interprétées comme des métriques utilisateur ou de production.
- Les tests ne couvrent pas encore la connexion authentifiée, les rôles réels, les écritures métier, l'impression ni les parcours de tous les modules.

## 9. Décision de mise en production

Les validations automatiques et les tests navigateurs locaux sont réussis, et le déploiement de prévisualisation est `READY`. Toutefois, le test navigateur direct de cette prévisualisation reste bloqué par la protection SSO Vercel. Ne pas fusionner ni déployer cette phase en production avant qu'un accès de test autorisé à la prévisualisation permette de valider son rendu réel. La branche stable `main` reste intacte et constitue le retour arrière.
