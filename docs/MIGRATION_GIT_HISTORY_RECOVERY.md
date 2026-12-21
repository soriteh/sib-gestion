# Recherche des migrations historiques dans Git — 21 décembre 2026

**Projet :** `soriteh/sib-gestion`  
**Branche examinée :** `feature/relational-finance-contract` et historique GitHub du chemin `supabase/migrations`  
**Périmètre :** consultation GitHub uniquement ; aucune écriture Supabase.

## Résultat

La comparaison du journal des commits avec les fichiers présents montre que plusieurs sources SQL anciennes peuvent être retrouvées dans l'historique Git, même lorsqu'elles ne figurent plus dans le dossier actuel. Cela ne prouve pas qu'elles sont identiques aux migrations enregistrées dans la base : leurs versions, dates et contenus doivent être comparés à l'état réel avant toute restauration.

| Source retrouvée dans Git | Commit d'origine | Observation |
|---|---|---|
| `20261022000000_whatsapp_attendance.sql` | `1a9ea171ffc3e9bd79e8fe1543f7c0cb93b53b0d` | Tables dédiées au suivi de présence WhatsApp. Source retrouvée dans l'historique. |
| `20261024000000_internal_communication.sql` | `63172135e827b07505117862ab6d0474440c6552` | Schéma de communication interne ; source retrouvée dans l'historique. |
| `20261025030000_reconcile_core_collections.sql` | `1245252c53d770e2605476f2051d5f0f99079719` | Réconciliation des miroirs clients/services depuis l'état canonique. Le nom est proche de la migration appliquée `20261025150303_reconcile_core_collections_verify`, mais l'équivalence n'est pas établie. |
| `20261025050000_admin_only_core_relational_tables.sql` | `776bd86b1d621af03f10bdfd49d766584760789a` | Durcissement RLS temporaire des tables métier. Source retrouvée dans l'historique. |
| `20261110092631_scope_monthly_payroll_to_sib_organization.sql` | `f1394a20d417c577e3ef769dc7d10b45ea3bce36` | Filtrage de la génération mensuelle de paie sur l'organisation SIB. |
| `20261126170000_notification_dismissal.sql` | `fc65d607933232ef4ed857dbe2307ae49d6d84b4` | Ajout de `dismissed_at` et index associé. L'historique de migration en base indique `20261126165345_notification_dismissal` : divergence de timestamp déjà recensée. |

## Ce que cette recherche permet de conclure

- L'historique Git est une source de récupération partielle pour les migrations disparues du répertoire courant.
- Les noms similaires ne suffisent pas à prouver l'identité du SQL exécuté en production.
- Une migration d'origine peut avoir été modifiée ensuite, remplacée, découpée ou exécutée manuellement.
- Les commits retrouvés doivent être confrontés aux définitions PostgreSQL actuelles (tables, colonnes, contraintes, index, fonctions, policies et triggers), ainsi qu'aux commits ultérieurs qui les modifient.

## Procédure de récupération sûre

1. Extraire les patches complets des commits sources et suivre leur historique jusqu'au dernier état avant/après application.
2. Comparer chaque SQL retrouvé à la version réellement appliquée et aux objets PostgreSQL observés.
3. Marquer chaque entrée : `identique`, `équivalente avec différences`, `source partielle` ou `non retrouvée`.
4. Restaurer les fichiers historiques uniquement dans un dossier d'archive documentaire, jamais directement comme migrations actives.
5. Maintenir le blocage de `supabase db push` et `supabase db reset` tant que les 17 sources manquantes et les 8 divergences de timestamp ne sont pas toutes qualifiées.

## Limites et sécurité

Cette étape n'a pas modifié le dépôt Supabase de production, les données, les politiques RLS, les rôles ou les privilèges. Aucun fichier n'a été réintroduit dans `supabase/migrations/`. Aucune migration n'a été rejouée.
