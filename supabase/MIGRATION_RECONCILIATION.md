# Réconciliation de l'historique Supabase — SIB Gestion

État vérifié le 6 novembre 2026 sur le projet Supabase `czixjpeceofdtaqoqtva`.

## État constaté

- 37 migrations sont enregistrées dans l'historique Supabase.
- Les fichiers des migrations déjà présentes dans le dépôt ont été renommés pour reprendre exactement leur version enregistrée dans Supabase.
- Les noms de fichiers dupliqués ou dont l'horodatage ne correspondait pas à l'historique ont ainsi été corrigés.
- 15 migrations appliquées n'ont toujours pas leur fichier source historique dans le dépôt. Leur contenu exact ne peut pas être reconstitué à partir du seul nom de migration.
- Le script racine `supabase/00_*.sql` à `supabase/09_*.sql` contient des scripts de diagnostic, de préparation et de correction, mais ne constitue pas une copie fiable de chacune des migrations historiques.

## Migrations appliquées dont le fichier source manque

- `20261023044528_initialize_sib_gestion_core`
- `20261023045320_fix_membership_rls_recursion`
- `20261023045759_create_sib_business_module_tables`
- `20261024014403_attendance_checkin_0830`
- `20261024023947_sib_whatsapp_rls_policy_fix`
- `20261024032842_create_public_formation_inquiries`
- `20261024033859_sib_formation_admin_portal`
- `20261025012147_fix_user_profile_missing_columns`
- `20261025150303_reconcile_core_collections_verify`
- `20261028014348_add_super_administrator_role`
- `20261028014439_allow_super_administrator_in_rls`
- `20261029100636_allow_super_administrateur_shared_state`
- `20261031003248_sib_user_retention_alerts`
- `20261031235118_enable_app_state_realtime`
- `20261102012427_publish_safe_branding_for_login`

## Migration WhatsApp Attendance non appliquée

Le fichier `supabase/optional-migrations/20261022000000_whatsapp_attendance.sql` est volontairement placé hors de `supabase/migrations` :

- les tables `whatsapp_attendance_employees`, `whatsapp_attendance_sessions` et `whatsapp_attendance_events` n'existent pas dans la base de production ;
- la fonction Edge `whatsapp-attendance` est présente dans le dépôt mais n'est pas déployée ;
- elle dépend de secrets WhatsApp et d'un secret cron qui n'ont pas pu être vérifiés avec les outils disponibles.

Cette migration ne doit donc pas être appliquée automatiquement avant validation de la configuration, des secrets et du flux métier.

## Procédure de remise à niveau

1. Faire un dump du schéma courant de production avec Supabase CLI, sans données métier.
2. Comparer ce dump aux fichiers versionnés et aux migrations enregistrées.
3. Reconstituer les migrations historiques manquantes à partir des objets réels et des scripts existants, en conservant leurs versions d'origine.
4. Tester une reconstruction complète sur un projet Supabase de test.
5. Vérifier que `supabase migration list` ne présente plus de divergence.
6. Ne jamais réinitialiser la base de production et ne jamais créer de migrations fictives/no-op pour masquer les sources manquantes.

## Protection des données

Aucune table métier ni aucune donnée de production n'a été supprimée ou réinitialisée pendant cette réconciliation.

## Mise à jour de l'audit — 21 décembre 2026

Un nouveau relevé en lecture seule de `supabase_migrations.schema_migrations` et du répertoire `supabase/migrations/` a été effectué sur le projet de production.

- **51 migrations appliquées** dans Supabase, de `20261023044528` à `20261129005904`.
- **34 fichiers SQL** présents dans `supabase/migrations/`.
- **17 migrations appliquées sans fichier source portant leur version exacte**.
- Parmi ces 17, **8 ont un fichier de contenu au nom sémantique correspondant mais avec un horodatage différent**. Ce décalage ne permet pas de garantir que le fichier actuel est octet pour octet le SQL appliqué.
- **2 migrations récentes n'ont pas de fichier correspondant**, même par nom sémantique.

### Fichiers présents avec horodatage différent de la version appliquée

| Version enregistrée dans Supabase | Fichier actuellement versionné |
|---|---|
| `20261126165345_notification_dismissal` | `20261126170000_notification_dismissal.sql` |
| `20261129000333_lock_first_admin_bootstrap` | `20261129001000_lock_first_admin_bootstrap.sql` |
| `20261129001451_require_aal2_for_enrolled_mfa_users` | `20261129002000_require_aal2_for_enrolled_mfa_users.sql` |
| `20261129003804_require_aal2_for_privileged_edge_actions` | `20261129003000_require_aal2_for_privileged_edge_actions.sql` |
| `20261129003845_validate_and_rate_limit_public_formation_inquiries` | `20261129004000_validate_and_rate_limit_public_formation_inquiries.sql` |
| `20261129005017_lock_sib_audit_log_to_trigger_writes` | `20261129005000_lock_sib_audit_log_to_trigger_writes.sql` |
| `20261129005836_audit_central_app_state_changes` | `20261129006000_audit_central_app_state_changes.sql` |
| `20261129005904_enforce_audit_log_immutability` | `20261129006100_enforce_audit_log_immutability.sql` |

### Migrations appliquées sans source exacte ni fichier sémantique correspondant

Les 15 migrations listées dans la section précédente restent sans source. Deux autres migrations appliquées sont également absentes du dépôt :

- `20261129003704_require_aal2_in_service_role_edge_actions`
- `20261129003916_serialize_formation_inquiry_rate_limits`

### Conséquence opérationnelle

La mention historique « 15 migrations manquantes » correspond à l'état du 6 novembre 2026. Au 21 décembre 2026, l'écart est de **17 sources absentes**, plus **8 fichiers dont l'horodatage ne correspond pas à la version enregistrée**.

Ne pas lancer `supabase db push`, `db reset`, ni une reconstruction de production à partir du dépôt tant que ces écarts ne sont pas réconciliés. Ne pas renommer automatiquement les 8 fichiers : il faut d'abord comparer leur contenu aux définitions réelles des fonctions, policies, triggers, tables et publications installés sur le projet. Les migrations absentes doivent être reconstituées depuis les objets existants et les sauvegardes disponibles, sans fabriquer de migrations no-op.

## Rectificatif de l'inventaire Git — contrôle du 21 décembre 2026

Une inspection des arbres Git `main` et `audit/fix-all-anomalies`, suivie d'une lecture directe des versions enregistrées, confirme que les 13 migrations ci-dessous ont bien leur fichier source exact dans le dépôt (même timestamp et même nom). Elles ne sont donc pas à compter parmi les 17 sources absentes :

- `20261024011845_internal_communication.sql`
- `20261024023937_sib_whatsapp_foundation.sql`
- `20261024113838_harden_security_definer_function_grants.sql`
- `20261025013352_push_notification_subscriptions.sql`
- `20261025013727_tighten_push_subscription_rls.sql`
- `20261025141311_reconcile_core_collections.sql`
- `20261025145018_secure_shared_app_state_admin_read.sql`
- `20261025150319_admin_only_core_relational_tables.sql`
- `20261025150916_restrict_shared_state_writes_to_admins.sql`
- `20261025150958_fix_internal_message_membership_policy.sql`
- `20261026011936_role_scoped_sensitive_data_policies.sql`
- `20261026081355_role_scoped_module_access.sql`
- `20261026081613_financial_write_integrity.sql`

Les mêmes blobs sont présents dans `main` et `audit/fix-all-anomalies`. La présence de ces sources exactes ne résout pas les 17 entrées distinctes qui restent sans fichier portant leur version exacte, ni les 8 versions pour lesquelles seul un fichier de nom sémantique similaire avec timestamp différent est présent.

Le nom exact de la migration des demandes publiques est `20261024032842_create_public_formation_inquiries` (pas `20261024032803`). Le fichier source correspondant reste manquant.

Ne pas assimiler `20261025141311_reconcile_core_collections` à `20261025150303_reconcile_core_collections_verify` : il s'agit de deux entrées d'historique distinctes, et seule la première possède ici un fichier exact.
