# SIB Gestion — baseline de refactorisation

## Portée autorisée

Branche de travail : `refactor/modular-architecture`  
Branche de référence : `main`  
Commit de référence : `3dbc9b245db729eebe55fdbe98b2bc7df43844da`

Cette phase prépare la refactorisation sans changer le comportement de l'application. Aucun module applicatif n'est extrait dans ce commit.

## Invariants non négociables

- Ne supprimer aucune fonctionnalité ni aucun fichier existant.
- Ne modifier aucune règle métier, permission, relation, identifiant ou format de document.
- Ne pas modifier le schéma, les données, les politiques RLS ou la configuration Supabase.
- Conserver les points d'entrée globaux actuellement utilisés (`S`, `P`, `GR`, `IC`, `toast()`) pendant les extractions.
- Préserver l'authentification, les sessions, la synchronisation cloud, les notifications push et le service worker.
- Préserver les impressions, logos, cachets, filigranes et formats A4/A5.
- Ne pas fusionner vers `main` et ne pas déployer en production sans validation explicite.

## Baseline des contrôles existants

Le workflow `.github/workflows/validate.yml` exécute actuellement, dans cet ordre :

1. `node scripts/check-inline-js.mjs`
2. `node scripts/test-supabase-client.mjs`
3. `node scripts/test-service-worker.mjs`
4. `node scripts/test-sync-conflict.mjs`
5. `node scripts/test-shared-state-security.mjs`
6. `node scripts/test-relational-sync-schema.mjs`
7. `node scripts/test-role-data-security.mjs`
8. `node scripts/test-multi-user-access.mjs`
9. `node scripts/test-role-scoped-module-access.mjs`
10. `node scripts/test-rls-performance.mjs`
11. `node scripts/test-email-edge-function.mjs`
12. `node scripts/test-private-security-definer-helpers.mjs`
13. `node scripts/test-ai-agent-prompt.mjs`
14. `node scripts/test-site-admin-access.mjs`

Le workflow `.github/workflows/security-regression.yml` exécute également tous les fichiers `scripts/test-*-security.mjs` et un scan Gitleaks.

### État observé avant toute extraction

Sur le commit de référence, le run GitHub Actions « SIB Gestion validation » n° 905 (run ID `50553810728`) est en échec. Le contrôle de syntaxe JavaScript/HTML est réussi, mais `scripts/test-supabase-client.mjs` échoue ; les étapes suivantes ont été ignorées par le workflow. Le run « SIB security regression tests » n° 126 (run ID `50553810705`) est également en échec.

**Conclusion : la baseline n'est pas verte.** La cause de l'échec doit être diagnostiquée et corrigée séparément, sans modifier les règles métier ni Supabase. Aucune extraction ne doit commencer tant que les tests de référence ne sont pas tous verts sur cette branche.

## Matrice de non-régression à compléter

Avant la première extraction, établir et conserver les résultats de :

- Authentification : connexion, déconnexion, restauration de session, expiration et rôles.
- Données : CRUD clients/fournisseurs/services, synchronisation, conflits, isolation multi-utilisateur et permissions.
- Métier : calculs, devis, factures, achats, stocks, finances, RH et présences.
- Documents : devis/factures/bons de commande/bons de livraison, logo, cachet, filigrane, formats A4/A5.
- Notifications : abonnement push et clic notification.
- Interface : navigation, responsive, mode sombre.
- PWA : enregistrement du service worker et comportement en ligne uniquement.

Les tests nécessitant un compte réel ou un environnement Supabase ne doivent pas être simulés comme réussis : leur exécution doit être documentée séparément.

## Règle d'entrée en extraction

L'extraction du premier module ne sera autorisée qu'après :
1. diagnostic de l'échec préexistant ;
2. baseline complète verte (ou exceptions explicitement documentées et acceptées) ;
3. identification du module et de ses dépendances ;
4. tests de caractérisation couvrant son comportement actuel.

L'extraction devra être progressive, garder une couche de compatibilité pour les interfaces globales, et être validée par les mêmes tests avant toute étape suivante.

## Première extraction contrôlée — utilitaire de conversion en lettres

La baseline initiale a été débloquée sur cette branche :
- le test Supabase avait un harnais incomplet (objet `document` absent) ; le test utilise maintenant un stub DOM minimal ;
- le test MFA attendait une ancienne signature sans paramètre ; ses assertions reflètent désormais `ensureMfaIfRequired(session)` et les appels avec `data.session` ;
- le test du filigrane attendait l'ancienne source de logo ; il vérifie désormais l'usage de l'asset applicatif de confiance et l'échappement de la valeur.

Les workflows de validation et de sécurité ont ensuite été exécutés sur la branche : validation fonctionnelle/statique réussie et suite sécurité réussie, y compris le scan de secrets.

Premier module extrait après cette validation : `services/number-to-words.js`.
- L'algorithme existant a été déplacé sans modification fonctionnelle.
- L'API globale `montantEnLettres(value)` est conservée via `window.montantEnLettres`.
- Le fichier est chargé avant le script historique qui l'utilise.
- Le nouvel essai unitaire couvre zéro, unités, dizaines, centaines, milliers et valeur négative.
- Aucun module métier, aucune donnée Supabase et aucune règle de calcul n'ont été modifiés.

Cette extraction est une première étape isolée ; elle ne vaut pas validation de l'ensemble de la refactorisation. Les mêmes workflows doivent réussir sur le commit qui contient cette extraction avant toute extraction suivante.
