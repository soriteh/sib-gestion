# Réconciliation de l'historique Supabase — SIB Gestion

Dernier contrôle en lecture seule : 21 décembre 2026.
Projet Supabase : `czixjpeceofdtaqoqtva` (`sib-gestion`).

## État de l'historique des migrations

- Supabase enregistre **51 migrations**.
- Le dossier `supabase/migrations` de la branche `main` contient **34 fichiers SQL**.
- **25 versions enregistrées dans Supabase n'ont pas de fichier portant exactement la même version** dans le dépôt.
- **8 fichiers locaux portent le même nom fonctionnel qu'une migration distante, mais avec un horodatage différent**. Il ne faut ni les appliquer à nouveau ni conclure qu'ils sont absents sans comparer leur contenu.

### Versions distantes sans fichier source portant exactement la même version

```text
20261023044528_initialize_sib_gestion_core
20261023045320_fix_membership_rls_recursion
20261023045759_create_sib_business_module_tables
20261024014403_attendance_checkin_0830
20261024023947_sib_whatsapp_rls_policy_fix
20261024032842_create_public_formation_inquiries
20261024033859_sib_formation_admin_portal
20261025012147_fix_user_profile_missing_columns
20261025150303_reconcile_core_collections_verify
20261028014348_add_super_administrator_role
20261028014439_allow_super_administrator_in_rls
20261029100636_allow_super_administrateur_shared_state
20261031003248_sib_user_retention_alerts
20261031235118_enable_app_state_realtime
20261102012427_publish_safe_branding_for_login
20261126165345_notification_dismissal
20261129000333_lock_first_admin_bootstrap
20261129001451_require_aal2_for_enrolled_mfa_users
20261129003704_require_aal2_in_service_role_edge_actions
20261129003804_require_aal2_for_privileged_edge_actions
20261129003845_validate_and_rate_limit_public_formation_inquiries
20261129003916_serialize_formation_inquiry_rate_limits
20261129005017_lock_sib_audit_log_to_trigger_writes
20261129005836_audit_central_app_state_changes
20261129005904_enforce_audit_log_immutability
```

Les 25 chemins exacts listés ci-dessus ne retournent aucun commit dans l'historique de la branche par défaut. L'examen de branches historiques (notamment `refactor/modular-architecture`, `security/public-formation-inquiry-rate-limit`, `security/edge-functions-mfa-aal2` et `security/app-state-audit-trigger`) a toutefois retrouvé 8 fichiers ayant le même nom fonctionnel mais un horodatage différent ; ils sont listés dans le tableau ci-dessous. Leur contenu est disponible dans le dépôt, mais il ne peut pas être déclaré identique au contenu exécuté dans Supabase sans preuve supplémentaire.

Les **17 sources suivantes n'ont pas été retrouvées dans les branches historiques examinées** :

```text
20261023044528_initialize_sib_gestion_core
20261023045320_fix_membership_rls_recursion
20261023045759_create_sib_business_module_tables
20261024014403_attendance_checkin_0830
20261024023947_sib_whatsapp_rls_policy_fix
20261024032842_create_public_formation_inquiries
20261024033859_sib_formation_admin_portal
20261025012147_fix_user_profile_missing_columns
20261025150303_reconcile_core_collections_verify
20261028014348_add_super_administrator_role
20261028014439_allow_super_administrator_in_rls
20261029100636_allow_super_administrateur_shared_state
20261031003248_sib_user_retention_alerts
20261031235118_enable_app_state_realtime
20261102012427_publish_safe_branding_for_login
20261129003704_require_aal2_in_service_role_edge_actions
20261129003916_serialize_formation_inquiry_rate_limits
```

Pour ces 17 versions, rechercher encore les PR/artefacts et sauvegardes d'origine. Une source fonctionnelle a depuis été retrouvée dans la PR #35 : `supabase/migrations/20261129004000_validate_and_rate_limit_public_formation_inquiries.sql`. Elle regroupe la validation et la limitation par contact, correspondant fonctionnellement aux versions distantes `20261129003845` et `20261129003916`, mais ses horodatages et son découpage ne prouvent pas une identité octet pour octet avec les deux migrations exécutées. Un dump du schéma courant ne restitue pas le texte ni l'ordre exact des migrations historiques. Ne pas fabriquer des sources présentées comme originales.

### Fichiers locaux dont l'horodatage diffère de la version distante portant le même nom

| Fichier local | Version enregistrée dans Supabase |
|---|---|
| `20261126170000_notification_dismissal.sql` | `20261126165345` |
| `20261129001000_lock_first_admin_bootstrap.sql` | `20261129000333` |
| `20261129002000_require_aal2_for_enrolled_mfa_users.sql` | `20261129001451` |
| `20261129003000_require_aal2_for_privileged_edge_actions.sql` | `20261129003804` |
| `20261129004000_validate_and_rate_limit_public_formation_inquiries.sql` | `20261129003845` |
| `20261129005000_lock_sib_audit_log_to_trigger_writes.sql` | `20261129005017` |
| `20261129006000_audit_central_app_state_changes.sql` | `20261129005836` |
| `20261129006100_enforce_audit_log_immutability.sql` | `20261129005904` |

Les 25 versions distantes ci-dessus doivent être réconciliées avec les commits Git, les scripts historiques et le schéma PostgreSQL réel. Les 8 différences d'horodatage doivent faire l'objet d'une comparaison de contenu avant toute correction de nom.

## État du schéma PostgreSQL observé

- **40 tables** dans le schéma `public`, toutes avec RLS activé.
- La table centrale `sib_app_state` contient une ligne et **36 propriétés JSON**.
- Les collections JSON métier sont encore utilisées : clients (3), services (14), journal (75), stock (5), devis (1), bons de livraison (2), employés (1), commandes fournisseurs (1), réceptions fournisseurs (1) et factures fournisseurs (1), entre autres.
- Les tables relationnelles `sib_clients` et `sib_services` contiennent respectivement 3 et 14 lignes.
- Les tables relationnelles de documents/lignes, paiements, dépenses, articles et mouvements de stock, formations, projets, employés, présences et paie ne contiennent actuellement aucune ligne.

**Conclusion :** la base relationnelle existe et ses politiques sont actives, mais les modules ne sont pas tous migrés. Le client actuel ne synchronise automatiquement que Clients et Services ; les autres collections restent dans `sib_app_state`. Ne pas présenter les tables relationnelles vides comme une intégration métier achevée.

## Contrôles de sécurité observés

Les contrôles Supabase du 21 décembre signalent :
- une fonction `SECURITY DEFINER` publique exécutable par `anon` et `authenticated` : `get_sib_public_branding()`. Son code renvoie un ensemble limité de champs de marque ; son exposition semble intentionnelle, mais les privilèges et les champs retournés doivent rester contrôlés ;
- quatre autres fonctions `SECURITY DEFINER` exécutables par `authenticated` : confirmation de présence, initialisation du premier administrateur, création de conversation et sauvegarde de l'état central. Les contrôles d'identité, d'appartenance ou de rôle doivent être conservés et testés ;
- un avertissement de performance sur les politiques MFA/RLS (40 tables affectées) ;
- la protection contre les mots de passe compromis désactivée ;
- un nombre insuffisant de méthodes MFA activées.

Aucune modification des privilèges ou paramètres Auth n'a été effectuée pendant cet audit. Les avertissements ne doivent pas être supprimés sans vérifier l'intention fonctionnelle et les chemins d'accès.

## Exception en ligne uniquement à corriger

Le fichier `formation/index.html` contient un formulaire de préinscription qui enregistre actuellement les demandes dans `localStorage` sous `sib-formation-requests`. La demande n'est donc pas transmise à Supabase et reste limitée au navigateur utilisé. Le texte de la page l'indique explicitement.

La table `sib_formation_inquiries`, son déclencheur de validation/limitation et une policy RLS `INSERT` pour `anon` existent. Le contrôle initial basé uniquement sur `has_table_privilege(..., 'INSERT')` était incomplet : la PR #35 accorde un privilège `INSERT` au niveau des colonnes `full_name`, `phone`, `email`, `level`, `course` et `message`, sans autoriser `id`, `status` ni `created_at`. Le contrôle corrigé avec `has_column_privilege` confirme ces six colonnes autorisées et les trois autres refusées. L'accès SQL public minimal est donc déjà configuré ; aucune fonction Edge dédiée n'est nécessaire pour ce modèle. En revanche, `formation/index.html` n'utilise toujours pas cet accès : le formulaire enregistre encore localement et ne soumet pas les données à Supabase. Le travail restant est le raccordement client, la gestion d'erreurs et la confirmation après réponse serveur, puis la suppression/remplacement du panneau d'administration local.

Le stockage local utilisé par le client principal pour la politique d'expiration de session et le stockage technique de Supabase Auth est distinct du stockage de données métier. Le service worker principal est testé comme réservé aux notifications push, sans cache de pages ni de données métier.

## Migration WhatsApp Attendance optionnelle

Le fichier `supabase/optional-migrations/20261022000000_whatsapp_attendance.sql` reste hors du dossier des migrations obligatoires. Les tables WhatsApp Attendance correspondantes ne sont pas présentes et la fonction Edge liée n'est pas déployée selon le contrôle antérieur. Ne pas appliquer cette migration sans vérifier les secrets, la configuration et le flux métier.

## Procédure de réconciliation — sans risque pour la production

1. Exporter le schéma de production en lecture seule, sans données métier.
2. Récupérer les contenus historiques depuis Git et les commits associés ; ne pas reconstruire une migration à partir de son seul nom.
3. Comparer chaque version, nom et contenu avec `supabase migration list` et les objets PostgreSQL.
4. Reconstituer les fichiers historiques manquants dans une branche dédiée, en préservant l'ordre et les versions réelles.
5. Tester une reconstruction complète sur un projet Supabase isolé.
6. Vérifier les politiques RLS, les fonctions, les contraintes, les données et les totaux métier avant toute proposition d'intégration.
7. Ne jamais réinitialiser la base de production, créer de migrations no-op, réappliquer une migration déjà exécutée ou supprimer des données pour masquer une divergence.

## Protection des données

Cet audit a utilisé des lectures de métadonnées, de schéma, de politiques et des agrégats de collections. Aucune donnée métier n'a été modifiée, aucune migration n'a été appliquée et aucun déploiement n'a été déclenché.
