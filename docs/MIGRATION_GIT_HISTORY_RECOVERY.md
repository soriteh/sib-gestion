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
