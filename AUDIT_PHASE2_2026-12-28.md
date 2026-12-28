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
- Les modules fonctionnels déjà séparés restent à leur emplacement.

Les scripts ont été convertis en ressources externes classiques à leur position d'origine, sans `defer` ajouté aux scripts legacy. Les identifiants `id` de balises script ont été conservés. Les dépendances Supabase et le bootstrap d'invitation conservent leur ordre. Les 34 blocs CSS sont concaténés dans le même ordre pour préserver la cascade.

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

Sur le commit `9696ec9b54beb4d816f1304ac7f7810ff4899f55), les workflows GitHub suivants ont terminé avec succès :
- Validation JavaScript/HTML et tests applicatifs.
- Régressions sécurité statiques.
- Analyse des secrets.

Les tests Playwright ont été exécutés sur un serveur HTTP local du commit de la branche, avec les vrais navigateurs Chromium desktop, mobile et tablette. La première exécution a réussi pour Chromium sur les quatre dimensions, mais Firefox a échoué à son lancement à cause du propriétaire du répertoire HOME du conteneur ; le workflow a été corrigé avec HOME=/root et une nouvelle exécution est en cours. Le smoke test remplit les champs de connexion avec des données fictives et ne soumet pas le formulaire ; il ne teste donc pas les sessions réelles ni les écritures métier.

## 7. Mesures navigateur — exécution locale Chromium

Mesures collectées par Playwright sur le serveur local de la branche (donc sans latence Internet/Vercel), avec la page de connexion et ses ressources. Pour les deux profils mobiles, le test a appliqué une limitation CPU 4×, 150 ms de latence, 1,6 Mbit/s descendant et 384 kbit/s montant.

| Profil | TTFB local | FCP | LCP | CLS | Durée max des événements observés | DOMContentLoaded | Load |
|---|---:|---:|---:|---:|---:|---:|---:|
| Chromium desktop 1365×900 | 4,1 ms | 364 ms | 364 ms | 0,0405 | 672 ms | 297 ms | 305 ms |
| Chromium mobile 390×844 (réseau/CPU limités) | 1,1 ms | 2 652 ms | 4 268 ms | 0,0414 | 280 ms | 4 315 ms | 4 366 ms |
| Chromium mobile 360×844 (réseau/CPU limités) | 1,4 ms | 2 664 ms | 4 520 ms | 0,0413 | 288 ms | 4 252 ms | 4 336 ms |
| Chromium tablette 768×1024 | 1,6 ms | 292 ms | 292 ms | 0,0410 | 488 ms | 246 ms | 255 ms |

La durée maximale observée sur les événements est un indicateur d'interaction mesuré dans ce smoke test, pas une valeur INP officielle. Ces chiffres ne sont pas des mesures de production : TTFB reflète le serveur local, et les résultats dépendent de la machine GitHub Actions et des profils de simulation. Le test n'effectue pas de connexion authentifiée ni de sauvegarde réelle.

## 8. Déploiement et limites

- La production n'a pas été modifiée par cette PR.
- Une prévisualisation Vercel `READY` existe pour le commit `57624b0a26d4dd79b7610b39db360f462f2b0ae0`, qui contient les mêmes fichiers applicatifs que la tête actuelle ; les commits suivants ont porté sur les tests et le workflow.
- Le quota de déploiements API Vercel gratuit (plus de 100 déploiements/jour) a empêché la création manuelle d'une prévisualisation sur le SHA de tête le plus récent.
- Le navigateur local fourni dans l'environnement d'audit ne peut pas accéder aux URL externes (`ERR_BLOCKED_BY_ADMINISTRATOR`). Les tests navigateur sont donc déportés vers GitHub Actions.
- Aucun score Lighthouse, LCP, INP, CLS, FCP ou TTFB utilisateur ne doit être annoncé avant la collecte du workflow navigateur.
- Les tests ne couvrent pas encore la connexion authentifiée, les rôles réels, les écritures métier, l'impression ni les parcours de tous les modules.

## 9. Décision de mise en production

Ne pas fusionner ni déployer cette phase en production tant que le workflow navigateur dédié n'a pas terminé avec succès et que la prévisualisation correspondante n'a pas été vérifiée. La branche stable `main` reste intacte et constitue le retour arrière.
