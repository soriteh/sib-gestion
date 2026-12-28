# Audit technique et performance — SIB Gestion
Date : 28 décembre 2026
Dépôt : `soriteh/sib-gestion`
Environnement Supabase : projet `sib-gestion`, PostgreSQL 17.11
Hébergement : Vercel

## 1. Architecture observée

- Application web monopage HTML/CSS/JavaScript, et non une application React/TypeScript/Vite.
- `index.html` contient environ 521 Ko de source (521 073 caractères au relevé initial) et concentre le shell ainsi qu'une grande partie de la logique applicative.
- Modules externes : client Supabase, assistant IA, documents administratifs, bons de commande/livraison, achats/fournisseurs, contrats et badges.
- `package.json` décrit principalement les installateurs Electron/Capacitor ; il ne définit pas de chaîne de build frontend React/TypeScript ni de script ESLint.
- Les données métier centrales sont stockées dans `public.sib_app_state` (JSONB versionné). Le miroir relationnel actuellement implémenté dans `supabase-client.js` ne synchronise que clients et services, selon le README.

## 2. Constat de performance

### Frontend
- La taille du fichier HTML monolithique est le principal point structurel à traiter à moyen terme.
- Plusieurs modules non essentiels au rendu du shell étaient chargés comme scripts synchrones en fin de document.
- Le projet Supabase n'avait pas de préconnexion explicite DNS/TLS depuis le document principal.
- Le chargement de la police utilise déjà `display=swap`; le client IA était déjà en `defer`.

### Supabase
- Projet actif et sain au relevé ; PostgreSQL 17.11.
- 40 tables du schéma public recensées ; RLS activé sur les 40.
- `sib_app_state` : environ 792 Ko de taille totale de relation, une ligne métier centrale au relevé.
- L'advisor Performance signale 40 avertissements `auth_rls_initplan`. Inspection des politiques `mfa_aal2_for_enrolled_users` : les appels `auth.uid()`, `auth.jwt()` et le helper MFA sont déjà enveloppés dans des sous-requêtes `SELECT`. Aucune réécriture de ces politiques n'a été appliquée sur la seule base de l'avertissement.
- 33 index sont signalés inutilisés. Ils n'ont pas été supprimés : les modules relationnels correspondants sont peu peuplés ou pas encore en usage, et l'absence d'usage observé ne justifie pas une suppression.
- Les avertissements de sécurité identifiés concernent une fonction publique `SECURITY DEFINER` de branding, plusieurs fonctions privilégiées, la protection contre les mots de passe compromis désactivée et un nombre insuffisant de méthodes MFA. Aucun privilège, paramètre Auth ou politique RLS n'a été modifié automatiquement ; une revue métier et de sécurité dédiée est requise.

### Statistiques PostgreSQL observées

L'extension `pg_stat_statements` est active. Les compteurs disponibles couvrent la période du 22 octobre 2026 au 28 décembre 2026 (date du dernier reset relevée), et sont cumulatifs sur cette période :

| Requête applicative normalisée | Appels | Moyenne | Maximum |
|---|---:|---:|---:|
| RPC `sib_save_app_state` | 461 | 346,78 ms | 7 282,19 ms |
| Lecture `sib_app_state` | 1 153 | 53,23 ms | 1 277,25 ms |
| RPC `get_sib_public_branding` (forme la plus fréquente) | 1 387 | 91,18 ms | 2 844,06 ms |
| RPC `get_sib_public_branding` (autre forme observée) | 197 | 125,99 ms | 2 966,60 ms |
| Realtime `realtime.list_changes` | 465 537 | 14,41 ms | 11 123,32 ms |

Ces moyennes sont des mesures serveur cumulées, pas des mesures de latence ressentie par un utilisateur. Les maxima peuvent correspondre à des pointes isolées. Le RPC de sauvegarde et la lecture de l'état central méritent une campagne ciblée de profiling avant toute refonte du stockage. La file de sauvegarde actuelle coalesce déjà les snapshots successifs ; elle n'a pas été modifiée afin de ne pas fragiliser les écritures financières.

## 3. Modifications sûres appliquées dans cette branche

- Ajout d'un `preconnect` et d'un `dns-prefetch` vers l'hôte Supabase réellement configuré pour réduire le coût de résolution DNS et d'établissement TLS.
- Ajout de `defer` aux modules secondaires documents, bons, achats, contrats et badges. Le client Supabase, sa configuration et le client d'authentification restent synchrones et dans leur ordre d'origine.
- L'assistant IA conserve son attribut `defer` existant.
- Ajout de `scripts/test-frontend-performance.mjs` et d'une étape CI pour vérifier l'ordre des scripts Supabase, le chargement différé des modules, le préconnect et les métadonnées viewport/font.
- Aucun changement de données, schéma, migration, index, RLS, authentification, secret, compte utilisateur ou permission.

## 4. Vérifications

- Les six modules JavaScript externes ont passé une analyse de syntaxe par compilation V8 lors de l'audit.
- Sur GitHub Actions, le workflow `SIB Gestion validation` a terminé avec succès ; les étapes syntaxe/HTML, tests Supabase, badges, sessions, conflits, autorisations et le nouveau test de chargement différé sont passés.
- Le déploiement Vercel de prévisualisation associé à la branche a atteint `READY`.
- Le workflow de régression de sécurité était encore en cours au dernier relevé ; son résultat final doit être contrôlé avant fusion et mise en production.
- Les parcours de connexion, sauvegarde, autorisations et navigation n'ont pas été exécutés dans un navigateur connecté à un compte utilisateur réel dans le cadre de cet audit.

## 5. Mesures et limites

Aucune valeur Lighthouse, LCP, INP, CLS, TTFB ou latence API avant/après n'a été mesurée. Les gains de préconnexion et de chargement différé sont des optimisations de chemin critique attendues, pas des gains chiffrés démontrés. Une campagne navigateur avec données de test et mesures réseau est nécessaire pour quantifier les résultats.

## 6. Plan de suite

1. Mesurer les Core Web Vitals sur la prévisualisation et la production, avec plusieurs profils réseau et appareils.
2. Séparer progressivement le HTML monolithique en modules chargés à la demande, avec tests de navigation et de dépendances.
3. Étudier le découpage de `sib_app_state` en domaines relationnels transactionnels, uniquement par migrations additives et après plan de rapprochement/sauvegarde.
4. Examiner les avertissements Security Definer et Auth avec les responsabilités d'administration Supabase.
5. Conserver les index existants jusqu'à obtention d'une fenêtre d'observation représentative des requêtes métier.
6. Ajouter des tests de bout en bout authentifiés sans utiliser ni exposer de comptes réels ou secrets.

## 7. État de livraison

Cette branche contient une optimisation frontend à faible risque et ses tests. Elle ne constitue pas à elle seule une refonte complète de l'architecture ni une certification de mise en service comptable. La fusion et le déploiement de production ne doivent intervenir qu'après succès de tous les contrôles CI.
