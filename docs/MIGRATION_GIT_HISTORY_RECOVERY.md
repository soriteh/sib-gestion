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


## Complément de recherche — sources supplémentaires identifiées

Une seconde lecture des commits du chemin `supabase/migrations` a permis d'identifier d'autres fichiers historiques et leurs commits d'ajout ou de modification. Ils sont classés comme **sources Git retrouvées**, sans les assimiler aux 17 migrations manquantes du journal Supabase.

| Source Git | Commit | Contenu vérifié dans le patch | Qualification actuelle |
|---|---|---|---|
| `20261024000000_sib_whatsapp_foundation.sql` | `a71676eb4685` | Tables `sib_whatsapp_contacts` et `sib_whatsapp_message_log`, contraintes de téléphone/statut, RLS et policies. | Source retrouvée ; rapprochement avec la migration appliquée `20261024023947_sib_whatsapp_rls_policy_fix` non établi. |
| `20261024000000_internal_communication.sql` | `63172135e827` puis corrections `7fb2e3b06052` et `b8497aa53042`, compléments `999ea9c8f5c4` | Conversations, membres, messages, annonces, notifications, audit ; corrections des policies et délimiteurs SQL ; triggers de notification/audit. | Source et chaîne de modifications retrouvées ; aucun rapprochement prouvé avec les migrations manquantes de la liste de production. |
| `20261025060000_restrict_shared_state_writes_to_admins.sql` | `829e4fa5c283` | Remplacement de `sib_save_app_state` avec contrôle d'appartenance admin actif et contrôle de version optimiste. | Source retrouvée ; ne pas assimiler à `20261029100636_allow_super_administrateur_shared_state` sans comparaison du SQL et de l'objet live. |
| `20261025030000_reconcile_core_collections.sql` | `1245252c53d7` | Synchronisation non destructive des collections clients/services depuis `sib_app_state`. | Source retrouvée ; correspondance exacte avec `20261025150303_reconcile_core_collections_verify` non démontrée. |
| `20261025050000_admin_only_core_relational_tables.sql` | `776bd86b1d62` | Policies admin-only temporaires sur tables relationnelles métier. | Source retrouvée ; aucune équivalence présumée avec une migration appliquée différente. |

### Éléments à ne pas confondre

- Le fichier WhatsApp de fondation et une migration ultérieure de correction RLS peuvent appartenir à la même évolution fonctionnelle, mais ils ne sont pas interchangeables.
- La migration de communication interne a été amendée plusieurs fois ; seule la version consolidée de son historique peut servir de référence documentaire.
- La fonction `sib_save_app_state` a connu plusieurs évolutions de sécurité. Le patch de restriction admin retrouvé ne suffit pas à prouver qu'il correspond à la migration appliquée en octobre 29.
- La source de réconciliation clients/services porte un timestamp et un suffixe différents de la migration appliquée. Elle reste classée « rapprochement non établi ».

Aucun des fichiers ci-dessus n'a été réintroduit dans `supabase/migrations/` ni exécuté. La suite consiste à examiner les commits historiques non rattachés au chemin actuel, puis à confronter les définitions finales aux objets live déjà inventoriés en lecture seule.


## Chaîne de commits de sécurité et de finance retrouvée

L'historique du dossier contient aussi des migrations additionnelles qui expliquent plusieurs évolutions du schéma et des contrôles d'accès. Elles sont recensées ici pour éviter de les confondre avec les entrées manquantes du journal de production.

| Fichier retrouvé | Commit | Objet |
|---|---|---|
| `20261025000000_harden_security_definer_function_grants.sql` | `2f1b407f43b976c78dd0115cdf7b4c619a659bdb` | Révocation des exécutions par `PUBLIC/anon` et attribution explicite à `authenticated/service_role` pour plusieurs RPC SECURITY DEFINER. |
| `20261025013000_push_notification_subscriptions.sql` | `a91fe00f889859b38271af091e556e19451ad6c5` | Table des abonnements push et policy de lecture propre à l'utilisateur. |
| `20261025020000_tighten_push_subscription_rls.sql` | `f42d78a646af3cb040b5b4995700cc7213e918e5` | Renforcement des policies UPDATE des abonnements push avec appartenance active. |
| `20261025040000_secure_shared_app_state_admin_read.sql` | `7b27e3fbbd92f7425e7c467b6069ee354a90f778` | Lecture de `sib_app_state` réservée aux administrateurs actifs. |
| `20261026010000_role_scoped_sensitive_data_policies.sql` | `cc2ca60173842d9bc1af4c2776611a77d034766a` | Policies de moindre privilège pour profils, RH et audit. |
| `20261026020000_role_scoped_module_access.sql` | `a341a78b2d548ffac169f1cbd203cc27399ec8de` | Fonction `sib_has_active_role` en SECURITY INVOKER et policies par rôle pour modules métier. |
| `20261026030000_financial_write_integrity.sql` | `42e2510b86703508136ab52b1dda2032233356cf` | Intégrité des écritures financières et limitation des suppressions/modifications destructrices. |

### Qualification par rapport au journal Supabase

Ces fichiers sont des sources Git concrètes. Les noms et dates indiquent une séquence cohérente de sécurisation, mais ils ne sont pas automatiquement des correspondances avec les 17 migrations sans source exacte. En particulier, la source de sécurité de `sib_app_state` du 25 octobre ne doit pas être assimilée à la migration de rôle Super Administrateur enregistrée le 29 octobre. Les objets live et les patches complets doivent encore être rapprochés avant toute restauration.

Les fichiers de communication interne ont également une suite de correctifs datés du 26 octobre : création atomique des conversations, correction de visibilité RLS, correction d'insertion des membres et activation de Realtime. Ils constituent des modifications successives de `20261024000000_internal_communication.sql`, et non des sources autonomes à rejouer isolément.

Aucune de ces sources n'a été copiée dans le répertoire des migrations actives ou exécutée sur Supabase.


## Recherche croisée des branches historiques

L'examen des arbres Git de plusieurs branches de sécurité a permis de retrouver des versions supplémentaires du répertoire de migrations. Certaines sont des versions horodatées différemment de celles de la branche courante. Elles apportent des candidats concrets pour le rapprochement, sans autoriser à les rejouer.

| Source candidate | Branche où elle est présente | Migration appliquée potentiellement liée | Conclusion |
|---|---|---|---|
| `20261024011845_internal_communication.sql` | `security/least-privilege-20261127` et branches sécurité dérivées | Plusieurs correctifs de communication interne d'octobre | Schéma de base retrouvé, mais pas une des migrations manquantes identifiée à ce stade. Les correctifs du 26 octobre doivent être appliqués à l'analyse comme chaîne d'évolution, pas rejoués isolément. |
| `20261024023937_sib_whatsapp_foundation.sql` | Branches sécurité | `20261024023947_sib_whatsapp_rls_policy_fix` | Candidat WhatsApp voisin de dix secondes ; la fondation ne prouve pas l'identité avec la migration de correction RLS appliquée. |
| `20261025141311_reconcile_core_collections.sql` | Branches sécurité | `20261025150303_reconcile_core_collections_verify` | Même objectif général de miroir clients/services depuis `sib_app_state`, mais horodatage et suffixe différents ; équivalence non établie. |
| `20261129002000_require_aal2_for_enrolled_mfa_users.sql` | `security/edge-functions-mfa-aal2` et branches dérivées | `20261129001451_require_aal2_for_enrolled_mfa_users` | Correspondance sémantique forte et fichier complet retrouvé ; comparer le SQL exact à l'objet/policy live avant de qualifier « identique ». |
| `20261129003000_require_aal2_for_privileged_edge_actions.sql` | `security/edge-functions-mfa-aal2` et branches dérivées | `20261129003804_require_aal2_for_privileged_edge_actions` | Correspondance sémantique forte ; fichier complet retrouvé, identité exacte non encore démontrée. |
| `20261129004000_validate_and_rate_limit_public_formation_inquiries.sql` | `security/public-formation-inquiry-rate-limit` et branches dérivées | `20261129003916_serialize_formation_inquiry_rate_limits` | Même domaine de limitation des demandes publiques, mais le patch retrouvé valide également les champs et ajoute un trigger ; ne pas confondre sans comparaison du contenu live. |

### Autres fichiers découverts dans les arbres de branches

Les branches `audit/private-security-definer-helpers` et `security/least-privilege-20261127` contiennent aussi des migrations de correctifs pour la messagerie interne, la performance RLS, le déplacement des helpers SECURITY DEFINER vers le schéma privé, le refus d'accès client au site-admin, les privilèges Data API et les search_path. Certaines sont déjà des migrations courantes ou des changements ultérieurs ; leur présence est utile pour reconstituer la chronologie, pas pour conclure qu'elles sont absentes de la production.

### Sources toujours non retrouvées dans les arbres examinés

Aucune source suffisamment probante n'a été identifiée pour les migrations appliquées relatives au check-in de présence à 08:30, au portail d'administration des formations, à la correction des colonnes de profil, à la création initiale des demandes publiques de formation, à l'ajout du rôle Super Administrateur, aux policies associées, aux alertes de rétention, au Realtime de `sib_app_state` et à la publication du branding public de connexion. Elles restent donc classées « non retrouvées » dans le périmètre Git examiné.

Cette recherche est limitée aux branches et arbres Git examinés à cette date. Une source peut exister dans un commit inaccessible par le chemin courant ou avoir été appliquée depuis SQL Editor sans être versionnée.

## Vérification ciblée des arbres Git et des commits — complément

Contrôle complémentaire effectué après la vérification des workflows sur le commit 0931d008e286df3d4c29e4f31dbb9ffc4c92fefe.

### Arbres de commits examinés

- L'arbre du commit 338b48fb8bd0d6fed6d9d363b34f66f45c032ae3 (28 octobre 2026, message « Add Super Administrator role to SIB Gestion UI ») ne contient pas de fichier supabase/migrations/. Le patch porte sur index.html et ajoute notamment le rôle à l'interface et aux permissions applicatives. Ce commit n'est donc pas la source SQL de 20261028014348_add_super_administrator_role ni des migrations RLS associées.
- L'arbre du commit eb4eeacc9e18d3786205052b8e97137c16c1327f (PR #35, demandes publiques de formation) contient 20261129004000_validate_and_rate_limit_public_formation_inquiries.sql, ainsi que 20261129002000_require_aal2_for_enrolled_mfa_users.sql et 20261129003000_require_aal2_for_privileged_edge_actions.sql. Cela confirme la présence des candidats dans cette chaîne Git, mais pas leur identité avec les versions enregistrées en production sous d'autres timestamps.

### Inspection du SQL de limitation des demandes publiques

Le fichier 20261129004000_validate_and_rate_limit_public_formation_inquiries.sql retrouvé dans security/public-formation-inquiry-rate-limit :
- normalise et valide les champs nom, téléphone, email, formation, niveau et message ;
- force le statut initial et la date de création côté serveur ;
- prend des verrous transactionnels consultatifs par téléphone et email ;
- limite les demandes répétées sur une fenêtre de dix minutes ;
- installe un trigger BEFORE INSERT et limite les colonnes insérables par anon.

La migration de production 20261129003916_serialize_formation_inquiry_rate_limits a un nom plus étroit. Le contenu retrouvé est donc un candidat plus large, pas une preuve d'équivalence. Il faut comparer la fonction et le trigger réellement présents en base avant de classer ce rapprochement.

Le fichier 20261129003000_require_aal2_for_privileged_edge_actions.sql retrouvé définit public.sib_mfa_aal2_guard() en SECURITY INVOKER, avec refus pour les utilisateurs ayant un facteur MFA vérifié mais un JWT sans aal2. Son rapprochement avec 20261129003804_require_aal2_for_privileged_edge_actions reste sémantique ; l'identité du patch appliqué n'est pas démontrée.

### Conclusion mise à jour

- La piste « rôle Super Administrateur » a permis de retrouver un commit d'interface, mais pas la migration SQL appliquée ni la source des policies RLS correspondantes.
- La piste « demandes publiques de formation » a permis de retrouver une version SQL concrète, mais son périmètre dépasse le libellé de la migration enregistrée ; elle reste candidate.
- Les fichiers AAL2 sont retrouvés dans une chaîne Git pertinente, sans preuve d'identité avec les timestamps appliqués.
- Aucun fichier n'a été restauré dans supabase/migrations/ et aucun SQL n'a été exécuté.

## Confrontation des candidats AAL2 et formation avec le schéma live — lecture seule

Une comparaison ciblée a été effectuée sur le projet Supabase de production (catalogue PostgreSQL uniquement). Elle permet de renforcer le rapprochement des deux candidats précédents, sans établir à elle seule quel fichier exact a été exécuté à chaque timestamp.

### Garde MFA AAL2

- La fonction public.sib_mfa_aal2_guard() existe en production.
- Sa définition live correspond au SQL retrouvé dans 20261129003000_require_aal2_for_privileged_edge_actions.sql : SECURITY INVOKER, STABLE, search_path vide, et contrôle du claim JWT aal2 lorsqu'un facteur MFA vérifié existe.
- ACL live : EXECUTE accordé à authenticated ; refus pour anon. La fonction n'est pas SECURITY DEFINER.
- La migration enregistrée est 20261129003804_require_aal2_for_privileged_edge_actions. Le fichier 20261129003000 est donc qualifié « contenu de fonction concordant avec l'état live », mais l'identité historique du fichier appliqué n'est pas prouvée.

### Validation et limitation des demandes de formation

- La fonction private.sib_validate_formation_inquiry() existe en production et sa définition correspond au fichier retrouvé 20261129004000_validate_and_rate_limit_public_formation_inquiries.sql : normalisation et validation des champs, statut/date contrôlés par le serveur, verrous consultatifs par téléphone/email, limite de trois demandes sur dix minutes.
- Le trigger live trg_sib_validate_formation_inquiry est bien BEFORE INSERT sur public.sib_formation_inquiries et appelle cette fonction privée.
- ACL live de la fonction privée : seul postgres possède EXECUTE ; anon, authenticated et service_role n'ont pas EXECUTE direct. L'exécution intervient par le trigger.
- L'historique contient deux entrées successives : 20261129003845_validate_and_rate_limit_public_formation_inquiries et 20261129003916_serialize_formation_inquiry_rate_limits. Le fichier candidat 20261129004000 regroupe la validation et la sérialisation dans une seule définition. Il correspond à l'état live observé, mais ne permet pas de séparer avec certitude le contenu de chacune des deux migrations appliquées.

### Qualification actualisée

| Entrée appliquée | Résultat de la confrontation | Statut documentaire |
|---|---|---|
| 20261129003804_require_aal2_for_privileged_edge_actions | Définition live de sib_mfa_aal2_guard concordante avec le candidat 20261129003000. | Contenu fonctionnel confirmé ; fichier/timestamp exact non prouvé. |
| 20261129003845_validate_and_rate_limit_public_formation_inquiries | La fonction et le trigger live existent et concordent avec la version consolidée retrouvée. | État final confirmé ; contenu propre à cette migration non isolé. |
| 20261129003916_serialize_formation_inquiry_rate_limits | Verrous consultatifs et limitation par contact présents dans la fonction live. | Comportement final confirmé ; patch isolé non prouvé. |

Ces résultats réduisent l'incertitude fonctionnelle, mais ne justifient pas de renommer les fichiers, de fabriquer des migrations historiques ou de rejouer du SQL. Aucune modification de schéma, ACL, policy, donnée ou migration n'a été effectuée pendant cette vérification.

## Inventaire complémentaire des branches `main` et `audit/fix-all-anomalies`

Les arbres Git complets de plusieurs branches ont été inspectés (notamment main, refactor/modular-architecture, audit/fix-all-anomalies, security/least-privilege-20261127, security/edge-functions-mfa-aal2 et security/app-state-audit-trigger). Cette recherche a permis de retrouver des fichiers SQL supplémentaires. Leur présence dans Git ne prouve pas qu'ils ont été appliqués en production.

### Sources historiques supplémentaires retrouvées

| Fichier SQL retrouvé | SHA du blob Git sur main | Portée observée |
|---|---|---|
| 20261024011845_internal_communication.sql | c1eee7dccf9e8dc1821394db843ef20268411d6f | Conversations, membres, messages, annonces, notifications et audit interne. |
| 20261024023937_sib_whatsapp_foundation.sql | 96167293e3c958e37cdf3028c03a76e670bc8309 | Contacts WhatsApp, journal de messages, RLS et politiques. |
| 20261025141311_reconcile_core_collections.sql | 763602bf21e016a607412bc06c6fcf5ff1ceb6e7 | Miroirs relationnels clients/services alimentés depuis sib_app_state. |
| 20261025145018_secure_shared_app_state_admin_read.sql | 8e19db76f3de301b739410b623f568b3bee08947 | Lecture de sib_app_state limitée aux administrateurs actifs. |
| 20261025150319_admin_only_core_relational_tables.sql | 822012a4d824586a2d0bde80cdfc907573953539 | Politiques provisoires admin-only sur tables métier relationnelles. |
| 20261025150916_restrict_shared_state_writes_to_admins.sql | be0b1be818bb119ae3146e1f58d0b4e357bdc89b | RPC sib_save_app_state, contrôle administrateur et version optimiste. |
| 20261025150958_fix_internal_message_membership_policy.sql | f940bcbfaf1e104b04827e4baf48671405540858 | Correction de la policy d'insertion des messages internes. |
| 20261026011936_role_scoped_sensitive_data_policies.sql | ada7bd92ccb0394375479c38d33ce23985e48ddc | Policies profils, employés, RH et audit par rôle. |
| 20261026081355_role_scoped_module_access.sql | 0196e248546ac8db632cf57f52dc18d204191b1c | Helper sib_has_active_role et policies d'accès par module. |
| 20261026100512_fix_internal_communication_rls_recursion.sql | 27e16bdd8663fefd6f78264b8dec3a45dc94ef41 | Helpers et policies de communication interne pour supprimer les récursions RLS. |
| 20261026224703_enable_internal_notifications_realtime.sql | bcab68ad04ea51b8420f7fc4dcf30a552abc44b5 | Publication Realtime des notifications internes. |
| 20261106215425_optimize_rls_policy_initplans.sql | 5396572a4b12910b42ee74b11f4c05e31498434e | Optimisation de policies RLS et reconnaissance du rôle Super Administrateur. |
| 20261106220051_move_security_definer_helpers_private.sql | 720b735870f5948d2633f22b447bc8511ec07fd8 | Déplacement de helpers privilégiés vers le schéma private et wrappers invoker. |
| 20261106220719_deny_site_admin_client_access.sql | 1d6cac7d37479dfe472e25d24b3ab63d506eda74 | Refus explicite d'accès client à sib_site_admins. |

### Candidats à ne pas confondre avec les migrations appliquées

- Le fichier 20261024023937_sib_whatsapp_foundation.sql est proche chronologiquement de la migration appliquée 20261024023947_sib_whatsapp_rls_policy_fix, mais son nom et son contenu décrivent une fondation de tables et de politiques. La proximité de dix secondes n'est pas une preuve d'identité ; comparer les définitions live des deux tables et policies avant toute conclusion.
- 20261025141311_reconcile_core_collections.sql reste un candidat fonctionnel pour 20261025150303_reconcile_core_collections_verify ; son contenu réconcilie effectivement les miroirs clients/services, mais son nom, son horodatage et son périmètre ne sont pas identiques.
- 20261025145018_secure_shared_app_state_admin_read.sql, 20261025150319_admin_only_core_relational_tables.sql et 20261025150916_restrict_shared_state_writes_to_admins.sql décrivent des durcissements successifs cohérents, mais aucun ne prouve à lui seul la source exacte des migrations appliquées 20261025150303 et des versions manquantes autour de cette période.
- 20261026100512_fix_internal_communication_rls_recursion.sql corrige les policies de communication interne ; il ne doit pas être assimilé à 20261023045320_fix_membership_rls_recursion, qui concerne les memberships et peut avoir un périmètre différent.
- 20261026224703_enable_internal_notifications_realtime.sql active le Realtime des notifications internes ; ce n'est pas une preuve pour 20261031235118_enable_app_state_realtime, qui porte sur une autre table.
- 20261106215425_optimize_rls_policy_initplans.sql, 20261106220051_move_security_definer_helpers_private.sql et 20261106220719_deny_site_admin_client_access.sql sont des sources de sécurité retrouvées, mais leurs noms et timestamps ne correspondent pas aux migrations appliquées 20261102012427_publish_safe_branding_for_login ou 20261129003704_require_aal2_in_service_role_edge_actions.

### Pistes fondatrices toujours non résolues

Les recherches par nom exact et les arbres des branches examinées n'ont pas encore révélé de source démontrée pour : 20261023044528_initialize_sib_gestion_core, 20261023045320_fix_membership_rls_recursion, 20261023045759_create_sib_business_module_tables, 20261024014403_attendance_checkin_0830, 20261024032803_create_public_formation_inquiries, 20261024033859_sib_formation_admin_portal, 20261025012147_fix_user_profile_missing_columns, 20261028014348_add_super_administrator_role, 20261028014439_allow_super_administrator_in_rls, 20261029100636_allow_super_administrateur_shared_state, 20261031003248_sib_user_retention_alerts, 20261031235118_enable_app_state_realtime, 20261102012427_publish_safe_branding_for_login et 20261129003704_require_aal2_in_service_role_edge_actions.

Pour ces entrées, l'absence de fichier dans les arbres actuellement inspectés ne prouve pas qu'aucune source n'a jamais existé : le fichier peut avoir été supprimé, renommé, squashé ou avoir été appliqué depuis le SQL Editor. La prochaine étape fiable est une comparaison ciblée du catalogue live (tables, colonnes, contraintes, policies, triggers, fonctions, publications) avec les candidats, puis une recherche par commits/branches et non une restauration spéculative.

**Aucune migration n'a été ajoutée à supabase/migrations/, aucun SQL n'a été exécuté et aucune donnée ni policy de production n'a été modifiée.**

## Inventaire étendu des migrations retrouvées dans les branches

Les arbres `main`, `refactor/modular-architecture`, `feature/relational-documents-payments`, `security/*` et `audit/fix-all-anomalies` ont été comparés par commit SHA. Plusieurs migrations historiques précédemment repérées existent sous des timestamps alternatifs. Les fichiers ci-dessous ont été récupérés depuis `main` ; les versions de la branche `audit/fix-all-anomalies` ont les mêmes blob SHA pour les fichiers listés, ce qui établit l'identité du contenu entre ces deux branches, pas son application en production.

| Source Git retrouvée | Blob SHA | Objet ou changement concerné | État live observé / qualification |
|---|---|---|---|
| 20261024011845_internal_communication.sql | c1eee7dccf9e8dc1821394db843ef20268411d6f | Conversations, membres, messages et communication interne. | Les trois tables principales existent en production ; la migration appliquée source exacte reste à retrouver. |
| 20261024023937_sib_whatsapp_foundation.sql | 96167293e3c958e37cdf3028c03a76e670bc8309 | Contacts et journal de messages WhatsApp. | Les deux tables existent en production ; timestamp appliqué distinct de la source candidate. |
| 20261024113838_harden_security_definer_function_grants.sql | 8b89aa8da5c81c5098efc36b9ad5ea18fa36aef7 | Révocation des EXECUTE PUBLIC/anon et grants ciblés. | Candidat de sécurité ; vérifier les ACL fonction par fonction avant rapprochement. |
| 20261025013352_push_notification_subscriptions.sql | ed13e9b19e868298970711155d513ab555036233 | Table et policies d'abonnements push. | `sib_push_subscriptions` existe en production ; migration appliquée exacte non identifiée. |
| 20261025013727_tighten_push_subscription_rls.sql | d90592cb0367f1dacc5673dc1233e7fbdca93447 | Restriction de l'UPDATE aux abonnements de membres actifs. | Table live présente ; policies exactes à comparer au catalogue live. |
| 20261025141311_reconcile_core_collections.sql | 763602bf21e016a607412bc06c6fcf5ff1ceb6e7 | Réconciliation des miroirs relationnels clients/services depuis sib_app_state. | Source de données canonique confirmée dans les audits précédents ; correspondance avec l'entrée appliquée `20261025150303` non prouvée. |
| 20261025145018_secure_shared_app_state_admin_read.sql | 8e19db76f3de301b739410b623f568b3bee08947 | Lecture de sib_app_state limitée aux administrateurs actifs. | La policy live doit être rapprochée de la version appliquée ; candidat de même domaine. |
| 20261025150319_admin_only_core_relational_tables.sql | 822012a4d824586a2d0bde80cdfc907573953539 | Policies temporaires admin-only sur tables métier relationnelles. | À confronter aux policies actuelles ; potentiellement remplacé par le contrôle par rôle. |
| 20261025150916_restrict_shared_state_writes_to_admins.sql | be0b1be818bb119ae3146e1f58d0b4e357bdc89b | Durcissement de sib_save_app_state. | La fonction existe live ; sa définition doit être comparée avant toute conclusion de correspondance. |
| 20261025150958_fix_internal_message_membership_policy.sql | f940bcbfaf1e104b04827e4baf48671405540858 | Correction de la policy d'envoi des messages internes. | Tables de messagerie présentes ; policy exacte à comparer au catalogue live. |
| 20261026011936_role_scoped_sensitive_data_policies.sql | ada7bd92ccb0394375479c38d33ce23985e48ddc | Policies profils, RH et audit par moindre privilège. | `sib_user_profiles`, `sib_attendance`, `sib_audit_log` existent ; policies exactes non encore attribuées à un patch. |
| 20261026081355_role_scoped_module_access.sql | 0196e248546ac8db632cf57f52dc18d204191b1c | Fonction sib_has_active_role et policies d'accès par module. | Candidat à rapprocher des policies financières et métier live. |
| 20261026081613_financial_write_integrity.sql | ab727d07eb6a699fb5da4718256a656ae39112f9 | Restrictions de suppression/modification des documents et paiements. | Les policies financières live sont décrites dans l'audit ; identité du patch appliqué non prouvée. |

### Piste WhatsApp de présence

Le fichier `20261022000000_whatsapp_attendance.sql` (blob `20d636ec6ba7c1361390cd94050001b1005977a3`) crée `public.whatsapp_attendance_employees`. Cette table n'apparaît pas dans le catalogue live consulté. Ce fichier ne peut donc pas être assimilé à la migration appliquée `20261024014403_attendance_checkin_0830` sur la seule proximité fonctionnelle : la piste reste non concordante et peut correspondre à une ancienne proposition jamais appliquée ou à un schéma abandonné.

### Fichiers toujours sans source SQL historique identifiée

Les migrations initiales suivantes demeurent sans source SQL récupérée dans les arbres examinés : `20261023044528_initialize_sib_gestion_core`, `20261023045320_fix_membership_rls_recursion`, `20261023045759_create_sib_business_module_tables`, `20261024014403_attendance_checkin_0830`, `20261024032803_create_public_formation_inquiries`, `20261024033859_sib_formation_admin_portal`, `20261025012147_fix_user_profile_missing_columns`, `20261028014348_add_super_administrator_role`, `20261028014439_allow_super_administrator_in_rls`, `20261029100636_allow_super_administrateur_shared_state`, `20261031003248_sib_user_retention_alerts`, `20261031235118_enable_app_state_realtime`, `20261102012427_publish_safe_branding_for_login` et `20261129003704_require_aal2_in_service_role_edge_actions`.

### Décision de conservation

Les migrations retrouvées sont conservées comme sources candidates et preuves Git documentaires. Aucun fichier n'est copié dans `supabase/migrations/`, aucun timestamp n'est réécrit, aucune migration n'est rejouée. La présence d'une table ou d'une policy live ne suffit pas à démontrer quel patch historique l'a créée ; les différences de séquencement, les corrections intermédiaires et les migrations ultérieures doivent être prises en compte.

## Contrôle croisé complet du journal Supabase et des effets live — 21 décembre 2026

Le journal complet supabase_migrations.schema_migrations a été relu en lecture seule (51 entrées). Cette lecture corrige plusieurs rapprochements et confirme des fichiers dont le timestamp Git est exactement celui de la migration appliquée.

### Sources Git retrouvées avec timestamp exact

Les fichiers suivants existent dans l'arbre Git de main avec le même timestamp et le même nom de migration que l'historique Supabase :

- 20261024011845_internal_communication.sql
- 20261024023937_sib_whatsapp_foundation.sql
- 20261024113838_harden_security_definer_function_grants.sql
- 20261025013352_push_notification_subscriptions.sql et 20261025013727_tighten_push_subscription_rls.sql
- 20261025141311_reconcile_core_collections.sql, 20261025145018_secure_shared_app_state_admin_read.sql, 20261025150319_admin_only_core_relational_tables.sql, 20261025150916_restrict_shared_state_writes_to_admins.sql et 20261025150958_fix_internal_message_membership_policy.sql
- 20261026011936_role_scoped_sensitive_data_policies.sql, 20261026081355_role_scoped_module_access.sql, 20261026081613_financial_write_integrity.sql, 20261026081655_index_uncovered_foreign_keys.sql, 20261026100512_fix_internal_communication_rls_recursion.sql, 20261026101328_internal_conversation_creation_rpc.sql, 20261026101413_fix_internal_conversation_returning.sql, 20261026101437_fix_internal_member_insert_rls.sql et 20261026224703_enable_internal_notifications_realtime.sql
- 20261106215425_optimize_rls_policy_initplans.sql, 20261106220051_move_security_definer_helpers_private.sql et 20261106220719_deny_site_admin_client_access.sql
- 20261110092631_scope_monthly_payroll_to_sib_organization.sql
- 20261128143156_least_privilege_data_api_grants.sql, 20261128143207_harden_remaining_definer_search_paths.sql et 20261128143730_split_public_course_rls_policy.sql
- 20261129001000_lock_first_admin_bootstrap.sql, 20261129002000_require_aal2_for_enrolled_mfa_users.sql, 20261129003000_require_aal2_for_privileged_edge_actions.sql, 20261129004000_validate_and_rate_limit_public_formation_inquiries.sql, 20261129005000_lock_sib_audit_log_to_trigger_writes.sql, 20261129006000_audit_central_app_state_changes.sql et 20261129006100_enforce_audit_log_immutability.sql.

Pour ces entrées, la source Git est retrouvée au bon timestamp. Cela ne dispense pas d'un contrôle de contenu avant toute reconstruction du dépôt complet, mais il ne faut plus les classer parmi les fichiers introuvables.

### Journal Supabase : corrections de timestamp et de nom

- La migration publique de demandes de formation est enregistrée en production sous 20261024032842_create_public_formation_inquiries (et non 20261024032803 comme indiqué dans une note de travail antérieure). Le fichier exact correspondant n'a pas été retrouvé dans les arbres et chemins examinés.
- Les migrations WhatsApp sont deux entrées distinctes : 20261024023937_sib_whatsapp_foundation et 20261024023947_sib_whatsapp_rls_policy_fix. Le fichier Git de la fondation existe ; le patch séparé de correction RLS à +10 secondes n'a pas été retrouvé.
- Le rapprochement historique complet confirme les 51 versions appliquées et permet de corriger l'inventaire antérieur ; les versions ne doivent pas être reconstituées à partir de seuls noms proches.

### Effets live confirmés en lecture seule

- WhatsApp : les tables sib_whatsapp_contacts et sib_whatsapp_message_log existent. Les policies live de gestion/lecture reprennent les rôles et le périmètre organisationnel présents dans la migration de fondation 20261024023937. Des policies MFA AAL2 additionnelles s'appliquent aussi. Le patch distinct 20261024023947 reste à isoler.
- Pointage : sib_attendance_checkins existe avec organization_id, user_id, attendance_date, scheduled_at, deadline_at, confirmed_at et status. La lecture est limitée à l'utilisateur ou à l'administrateur interne ; une policy MFA AAL2 s'ajoute. La fonction sib_attendance_confirm() est SECURITY DEFINER et écrit un événement d'audit. Aucun trigger utilisateur n'est attaché à cette table. Le fichier source 20261024014403_attendance_checkin_0830 n'a pas été retrouvé.
- Profils : sib_user_profiles comporte les colonnes first_name, last_name et avatar_data_url en plus des champs de base. Les policies live limitent SELECT/INSERT/UPDATE au profil propre de l'utilisateur et à une membership active ; MFA AAL2 s'applique. Cela confirme l'état fonctionnel attendu après fix_user_profile_missing_columns, mais ne révèle pas le patch SQL historique.
- Realtime : la publication supabase_realtime contient bien sib_app_state et sib_internal_notifications. L'effet de 20261031235118_enable_app_state_realtime est donc confirmé, même si son fichier source reste introuvable. Le fichier 20261026224703_enable_internal_notifications_realtime, lui, est retrouvé avec son timestamp exact.
- Branding public : get_sib_public_branding() existe, est SECURITY DEFINER et limite les logos aux formats image acceptés et aux tailles définies, avec valeurs par défaut pour le nom et le nom d'application. Le fichier historique 20261102012427_publish_safe_branding_for_login n'a pas été retrouvé.

### Sources toujours absentes après recherche par chemin Git

Une requête GitHub ciblant les chemins exacts (commits par chemin) n'a retourné aucun commit pour les fichiers suivants :

- 20261023044528_initialize_sib_gestion_core.sql
- 20261023045320_fix_membership_rls_recursion.sql
- 20261023045759_create_sib_business_module_tables.sql
- 20261024014403_attendance_checkin_0830.sql
- 20261024023947_sib_whatsapp_rls_policy_fix.sql
- 20261024032842_create_public_formation_inquiries.sql
- 20261024033859_sib_formation_admin_portal.sql
- 20261025012147_fix_user_profile_missing_columns.sql
- 20261028014348_add_super_administrator_role.sql
- 20261028014439_allow_super_administrator_in_rls.sql
- 20261029100636_allow_super_administrateur_shared_state.sql
- 20261031003248_sib_user_retention_alerts.sql
- 20261031235118_enable_app_state_realtime.sql
- 20261102012427_publish_safe_branding_for_login.sql
- 20261129003704_require_aal2_in_service_role_edge_actions.sql

Ce résultat porte sur les chemins exacts dans l'historique Git consulté, pas sur l'existence d'un patch SQL dans une autre forme. Les recherches par nom et branches ont également été infructueuses pour ces fichiers.

### Réserve spécifique : alertes de rétention

La migration 20261031003248_sib_user_retention_alerts est toujours présente dans l'historique Supabase, mais la recherche information_schema ciblée n'a pas trouvé de table nommée sib_user_retention_alerts. Cela ne suffit pas à conclure à une anomalie : la migration peut créer un autre nom de table, une fonction, une policy ou un autre objet. Il faut rechercher tous les objets dont le nom contient retention et inspecter le SQL historique disponible avant toute conclusion.

**Aucune commande de modification SQL n'a été exécutée. Ces vérifications sont strictement en lecture seule.**

## Rectificatif — statut exact des 13 fichiers retrouvés

Ce rectificatif prévaut sur la section « Inventaire étendu des migrations retrouvées dans les branches » ci-dessus, dont la formulation « timestamps alternatifs » était trop large.

La relecture directe du journal `supabase_migrations.schema_migrations` confirme que les 13 fichiers ci-dessous ont exactement le même timestamp et le même nom que des migrations enregistrées en production. Ils ne sont pas des candidats à timestamp alternatif et ne font pas partie des sources absentes :

- `20261024011845_internal_communication.sql` — appliquée sous `20261024011845_internal_communication` ;
- `20261024023937_sib_whatsapp_foundation.sql` — appliquée sous `20261024023937_sib_whatsapp_foundation` ;
- `20261024113838_harden_security_definer_function_grants.sql` — appliquée sous le même identifiant ;
- `20261025013352_push_notification_subscriptions.sql` et `20261025013727_tighten_push_subscription_rls.sql` — toutes deux appliquées sous les mêmes identifiants ;
- `20261025141311_reconcile_core_collections.sql`, `20261025145018_secure_shared_app_state_admin_read.sql`, `20261025150319_admin_only_core_relational_tables.sql`, `20261025150916_restrict_shared_state_writes_to_admins.sql` et `20261025150958_fix_internal_message_membership_policy.sql` — toutes appliquées sous les mêmes identifiants ;
- `20261026011936_role_scoped_sensitive_data_policies.sql`, `20261026081355_role_scoped_module_access.sql` et `20261026081613_financial_write_integrity.sql` — toutes appliquées sous les mêmes identifiants.

Les blobs de ces 13 fichiers sont identiques entre `main` et `audit/fix-all-anomalies`. Cette identité Git entre branches et l'égalité timestamp/nom du journal Supabase confirment la provenance versionnée attendue. Cela ne constitue pas une vérification octet pour octet du corps SQL stocké par Supabase (le journal ne conserve pas ce corps), mais ces fichiers sont bien les sources versionnées portant les versions appliquées.

Le rapprochement `20261025141311_reconcile_core_collections` ne doit pas être confondu avec l'entrée distincte `20261025150303_reconcile_core_collections_verify`, qui reste sans fichier source exact.

Le décompte corrigé reste : 51 versions appliquées ; 34 fichiers SQL dans le dépôt ; 17 versions appliquées sans fichier portant leur version exacte (15 historiques plus `20261129003704` et `20261129003916`) ; 8 fichiers ayant un nom sémantique correspondant à une version appliquée, mais un timestamp différent. Les 13 fichiers énumérés ci-dessus sont déjà des sources exactes et ne doivent pas être comptés comme manquants.

Correction du libellé de la migration publique de formation : la version enregistrée est `20261024032842_create_public_formation_inquiries` ; la graphie `20261024032803` dans une note antérieure était erronée.


## Récupération de la chaîne Git de la garde MFA Edge — précision

Le commit Git `165cbf0af97b4943001f37859c2e6982549d11d4` (PR #34, « Sécuriser les fonctions Edge avec MFA AAL2 », 29 novembre 2026) a été retrouvé par recherche du message de commit et inspecté directement.

Il ajoute explicitement le fichier `supabase/migrations/20261129003000_require_aal2_for_privileged_edge_actions.sql` (blob `2c7e48cc2a4c8cf423a69781487f078d568ffa99`) et ajoute les appels RPC `sib_mfa_aal2_guard` dans les fonctions Edge `sib-ai-agent`, `sib-email-send`, `sib-invite-user` et `sib-whatsapp-send`. Cela confirme la source Git du candidat 20261129003000 et l'origine du contrôle MFA pour ces actions privilégiées.

Le commit confirme donc que la migration 20261129003000 a bien été créée dans Git, mais ne change pas le fait que le journal Supabase enregistre la fonction guard sous 20261129003804_require_aal2_for_privileged_edge_actions. La fonction live est concordante avec le contenu du fichier. Le patch exact de 20261129003704_require_aal2_in_service_role_edge_actions demeure distinct et non retrouvé ; il ne faut pas fusionner les deux entrées ni supposer qu'elles sont redondantes.

Les quatre contrôles d'exécution MFA Edge du commit PR #34 sont :
- `sib-ai-agent` : appel RPC avant les opérations privilégiées utilisant service_role ;
- `sib-email-send` : appel RPC après validation de l'utilisateur et du rôle ;
- `sib-invite-user` : appel RPC avant les opérations d'administration utilisateur ;
- `sib-whatsapp-send` : appel RPC après authentification de l'utilisateur.

Cette preuve Git améliore la traçabilité mais ne justifie pas de rejouer la migration. Aucun SQL n'a été exécuté.

## Correspondance de contenu et commit Super Administrateur / performance RLS

Le commit `d65d4bf3fa50b0b9ec79810557eed2a7aaec78a9` (« Fix SIB Gestion synchronization, email and RLS issues ») contient une migration de performance RLS nommée `20261106010000_optimize_rls_policy_initplans.sql` dont le blob Git est `5396572a4b12910b42ee74b11f4c05e31498434e`. Le fichier présent dans main sous le timestamp `20261106215425_optimize_rls_policy_initplans.sql` a le même SHA de blob. C'est donc une identité de contenu démontrée malgré deux noms/timestamps historiques dans Git. Le journal Supabase applique `20261106215425_optimize_rls_policy_initplans` : la source au timestamp de production est retrouvée et le doublon de nom dans le commit antérieur est documenté.

Le commit `d65d4bf` inclut également un test ciblant la migration de performance RLS, ainsi que des changements d'interface/synchronisation et de fonction Edge email. Il ne constitue pas la source des migrations fondatrices encore absentes.

Pour `20261129003704_require_aal2_in_service_role_edge_actions`, le catalogue live expose actuellement `private.sib_has_verified_mfa_factor()` et `public.sib_mfa_aal2_guard()`. Le garde public est SECURITY INVOKER et délègue au helper privé SECURITY DEFINER, tandis que les Edge Functions concernées appellent ce garde avant les opérations privilégiées. Cela confirme l'architecture MFA en place, mais ne permet pas d'isoler une deuxième migration appliquée au timestamp 03704. Cette entrée reste classée « effet/objet live partiellement confirmé, source exacte non retrouvée ».

Les fonctions MFA/AAL2 visibles dans le catalogue sont précisément `private.sib_has_verified_mfa_factor()` et `public.sib_mfa_aal2_guard()` ; aucune autre fonction dont le nom contient mfa ou aal2 n'a été trouvée dans les schémas public/private.

## Récupération de preuves SQL indirectes pour des migrations toujours absentes

### Profil utilisateur — versionnement hors du répertoire migrations

Le commit `56fca757245c2c992084a5b65e3597c28bd306fe` modifie `supabase/09_fix_avatar_data_url.sql` (blob `2288ee20901c1cba721e594713023683c28b7c1d`). Le patch ajoute `first_name`, `last_name` et `avatar_data_url` à `sib_user_profiles`, complète les noms à partir de `full_name`, puis pose une contrainte de taille sur l'avatar. Le commit antérieur `d559826d2307648d33a315bd0bbb71d977804856` ajoute une première version de ce correctif avec `avatar_data_url` seulement.

Le schéma live confirme la présence des trois colonnes et des policies self-service sur `sib_user_profiles`. Ces fichiers sont des preuves SQL utiles pour la migration appliquée `20261025012147_fix_user_profile_missing_columns`, mais ils sont des scripts racine `supabase/09_*.sql`, pas le fichier source versionné sous le timestamp de la migration. Le patch exact de migration reste donc classé « source indirecte retrouvée, identité historique non prouvée ». Ne pas déplacer ce script dans `supabase/migrations/` ni le rejouer.

### MFA des fonctions Edge — preuve de création du candidat

Le commit `165cbf0af97b4943001f37859c2e6982549d11d4`, issu de la PR #34 fusionnée, introduit directement `public.sib_mfa_aal2_guard()` et les appels depuis les fonctions Edge `sib-ai-agent`, `sib-email-send`, `sib-invite-user` et `sib-whatsapp-send`. Le fichier `20261129003000_require_aal2_for_privileged_edge_actions.sql` est donc bien le patch SQL Git d'origine de cette garde. La base enregistre toutefois la fonction sous la version `20261129003804_require_aal2_for_privileged_edge_actions`; la fonction live est concordante, mais les deux timestamps ne doivent pas être fusionnés.

La migration `20261129003704_require_aal2_in_service_role_edge_actions` est une entrée distincte du journal Supabase. La recherche des commits et arbres examinés n'a pas permis d'en retrouver le fichier propre. Le commit PR #34 ne constitue pas sa source : il couvre la migration 03000 et les appels RPC côté Edge.

### Contrôle du statut de la PR de travail

Après ces ajouts documentaires, la PR #53 reste ouverte et en brouillon. Sur le commit `8a6a91427144e0a96149c5ca55b08e036878a8be`, la sécurité statique a réussi ; la validation JavaScript/HTML, l'intégration PostgreSQL et le scan de secrets étaient encore en cours au dernier contrôle. Supabase Preview est ignorée et aucun déploiement de production n'a été effectué.

## Analyse des scripts SQL racine comme sources indirectes

Les scripts `supabase/00_*.sql` à `supabase/09_*.sql` ont été examinés comme pistes de récupération, sans les confondre avec des migrations versionnées.

- `supabase/01_core_schema.sql` (blob `e31b94a77a82d47ef393c4f501e1dec9028cade3`) est une fondation additive qui crée notamment `sib_organizations` et `sib_memberships`. Ces deux tables ne sont pas présentes dans le schéma public live consulté, alors que `sib_clients`, `sib_services`, `sib_documents`, `sib_document_lines`, `sib_payments`, `sib_expenses` et `sib_financial_accounts` le sont. Le fichier n'est donc pas une reproduction complète du schéma initial appliqué et ne peut pas être attribué tel quel à `20261023044528_initialize_sib_gestion_core`.
- `supabase/04_shared_app_state.sql` (blob `d6661b9ac028268acc18e52e7a5c528553a6d60a`) crée `sib_app_state` et ses premières policies ; la table existe live, mais les policies et la fonction de sauvegarde ont évolué dans des migrations ultérieures. Ce script est une source de conception/étape initiale, pas une preuve suffisante du SQL exact de la migration initiale.
- `supabase/05_fix_admin_membership.sql` et `supabase/06_first_admin_setup.sql` sont des scripts opérationnels d'accès/bootstrap ; ils ne constituent pas les sources des migrations initiales de création de schéma.
- `supabase/06_secure_shared_app_state.sql` et `supabase/07_align_relational_sync.sql` sont des étapes de sécurisation et d'alignement. Le second documente le pont entre `organizations` / `organization_memberships` et les tables relationnelles, mais n'établit pas la source du premier schéma.
- `supabase/08_user_profiles.sql` définit le schéma de base de `sib_user_profiles`; `supabase/09_fix_avatar_data_url.sql` contient des corrections successives de colonnes. Ensemble, ils expliquent une partie du schéma live, mais ne remplacent pas le fichier historique `20261025012147_fix_user_profile_missing_columns.sql`.

Les scripts racine restent utiles pour comprendre les étapes historiques et préparer une future reconstitution contrôlée. Ils ne doivent pas être copiés automatiquement dans `supabase/migrations/` ni exécutés en production.

## Vérification ciblée de la migration d'alertes de rétention

Une recherche catalogue en lecture seule a été exécutée sur les schémas `public` et `private`, en ciblant les noms de tables, fonctions et policies contenant `retention`. Aucun objet correspondant n'a été retourné.

Cette absence de nom explicite ne prouve pas que la migration `20261031003248_sib_user_retention_alerts` n'a aucun effet : elle peut avoir utilisé un nom générique ou modifié un objet existant. Toutefois, elle empêche de confirmer son effet par simple recherche nominale. Le SQL source exact et l'inventaire des objets modifiés restent à retrouver à partir du journal Git historique ou des journaux d'exécution disponibles. Ne pas exécuter de correction ou de suppression sur cette seule base.

