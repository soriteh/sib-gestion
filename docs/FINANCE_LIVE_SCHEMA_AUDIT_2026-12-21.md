# Audit Supabase complémentaire — finance et sécurité

**Date : 21 décembre 2026**  
**Projet :** `sib-gestion` — `czixjpeceofdtaqoqtva`  
**Nature :** lecture seule. Ce document décrit l'état observé ; il ne constitue ni une migration ni une autorisation de modification.

## 1. État des tables financières

| Table | Lignes observées |
|---|---:|
| `sib_documents` | 0 |
| `sib_document_lines` | 0 |
| `sib_payments` | 0 |
| `sib_financial_accounts` | 0 |

Aucun trigger utilisateur n'est attaché à ces quatre tables. En particulier, aucune protection par trigger ne rend actuellement les paiements immuables et aucune relation de contre-passation n'a été observée dans le schéma audité.

Les tables possèdent des index primaires, des index d'organisation/date et des index de clés étrangères. Les index signalés comme inutilisés par les advisors ne doivent pas être supprimés sur cette seule base : les tables relationnelles financières sont encore vides et leur usage futur n'a donc pas été mesuré.

## 2. RLS et privilèges des paiements

Les politiques actives relevées sur `sib_payments` sont :

- lecture : administrateur, direction, comptable et caissier ;
- insertion : administrateur, direction, comptable et caissier ;
- modification : administrateur, direction et comptable ;
- aucune politique DELETE dédiée n'a été relevée.

La politique MFA commune impose le niveau AAL2 aux utilisateurs disposant d'un facteur MFA vérifié.

Le rôle PostgreSQL `authenticated` possède des privilèges SQL DML sur les tables relationnelles, mais les opérations restent soumises aux politiques RLS. L'absence de politique DELETE sur les paiements empêche leur suppression par ce chemin RLS. Cette observation doit être couverte par des tests de rôles avant toute activation du nouveau chemin financier.

## 3. Fonctions SECURITY DEFINER exposées dans public

Les advisors Supabase signalent une fonction accessible à `anon` et cinq fonctions accessibles à `authenticated` :

- `get_sib_public_branding()` : fonction publique de lecture de marque. Le corps observé ne retourne que le logo, le favicon, le nom et le nom de l'application pour l'organisation SIB ; les données image sont limitées par format et taille. Son exposition anonyme semble cohérente avec l'affichage public de la marque, mais doit rester explicitement documentée.
- `sib_attendance_confirm(uuid)` : vérifie que le pointage appartient à `auth.uid()` avant confirmation.
- `sib_bootstrap_first_admin(uuid,text)` : impose une session authentifiée, verrouille l'organisation et refuse l'opération si une adhésion existe déjà.
- `sib_internal_create_conversation(uuid,text,uuid[],text)` : vérifie l'appartenance active de l'appelant et de chaque participant.
- `sib_save_app_state(uuid,jsonb,integer)` : exige un rôle administrateur actif et utilise un contrôle de version optimiste.

Ces fonctions ne sont pas des procédures financières. Leur caractère SECURITY DEFINER et leurs droits EXECUTE doivent néanmoins être réévalués au fil de la réconciliation des migrations. Aucun privilège ni fonction n'a été modifié pendant cet audit.

## 4. Advisors Supabase observés

### Sécurité

- 1 avertissement concernant une fonction SECURITY DEFINER accessible anonymement : `get_sib_public_branding()`.
- 5 avertissements concernant des fonctions SECURITY DEFINER accessibles aux utilisateurs authentifiés (dont la fonction publique ci-dessus).
- Protection contre les mots de passe compromis désactivée.
- Nombre de méthodes MFA activées jugé insuffisant par l'advisor.

Les avertissements SECURITY DEFINER sont des points de revue, pas la preuve d'une vulnérabilité exploitable. Les contrôles présents dans le corps des fonctions doivent être complétés par des tests d'accès négatifs avec des utilisateurs et rôles distincts.

### Performance

- 40 avertissements `auth_rls_initplan` : certaines politiques RLS réévaluent des fonctions auth par ligne. Le correctif habituel consiste à encapsuler les appels concernés dans un `SELECT`, mais une modification globale n'est pas autorisée sans comparaison des politiques sources et tests de non-régression.
- 35 index signalés comme inutilisés. Ne pas les supprimer automatiquement : certains objets sont encore vides ou peu sollicités et la fenêtre de statistiques peut être insuffisante.

## 5. Décisions et blocages

1. Conserver `sib_app_state` comme source canonique tant que la parité relationnelle n'est pas démontrée.
2. Ne pas créer de trigger, de colonne de contre-passation, de politique RLS ou de compte financier en production à ce stade.
3. Ne pas modifier les privilèges EXECUTE des fonctions SECURITY DEFINER sans reconstituer les migrations historiques et tester les parcours concernés.
4. Préparer des tests négatifs RLS par rôle, des tests d'immutabilité des paiements validés et des tests de contre-passation dans un PostgreSQL éphémère.
5. Ne pas supprimer les index signalés comme inutilisés sans mesure après mise en service et analyse des plans de requêtes.
6. Ne pas exécuter `supabase db push` ni `supabase db reset` tant que les 17 sources de migrations manquantes et les 8 divergences d'horodatage ne sont pas réconciliées.

## 6. Périmètre réellement exécuté

- Requêtes de catalogue PostgreSQL en lecture seule.
- Lecture des politiques RLS, index, privilèges, triggers et définitions des fonctions concernées.
- Consultation des advisors de sécurité et de performance.
- Aucune écriture SQL, aucun changement d'authentification, de rôle, de privilège ou de politique.
- Aucun backfill, aucune modification de données métier, aucun déploiement.


## 7. Contrôle complémentaire des politiques RLS — 21 décembre 2026

### Sémantique de la policy MFA

La policy `mfa_aal2_for_enrolled_users` est présente sur 32 tables publiques contrôlées. Le catalogue `pg_policies` indique explicitement `permissive = RESTRICTIVE` pour ces policies, et non `PERMISSIVE`. Elles sont donc combinées avec les policies permissives de portée métier et ne constituent pas, à elles seules, une autorisation alternative qui contournerait les contrôles de rôle ou d'organisation. Le risque de contournement par OR, évoqué lors du premier examen des expressions, n'est donc pas confirmé par la configuration live.

### Politique WhatsApp et portée organisationnelle

La policy `sib_whatsapp_contacts_manage` et la policy `sib_whatsapp_logs_read` contiennent une condition sur l'organisation `6070dc4b-5c5e-402c-911b-735cb754d241`. Le contrôle de cohérence en lecture seule a confirmé que :

- cette organisation existe ;
- elle est actuellement la seule organisation présente dans `public.organizations` ;
- elle possède trois memberships actifs ;
- les tables `sib_whatsapp_contacts` et `sib_whatsapp_message_log` ne contiennent actuellement aucune ligne.

Conclusion : la condition fixe ne bloque pas l'organisation actuellement configurée et aucune donnée WhatsApp existante n'est affectée. Elle reste toutefois un **risque de portabilité multi-organisation** : si une autre organisation est ajoutée, ces policies ne lui donneront pas accès à ses propres données. Avant toute ouverture multi-tenant, remplacer cette condition fixe par une vérification de membership liée à l'organisation de la ligne, avec tests négatifs entre deux organisations et vérification des rôles autorisés. Aucun changement de policy n'a été effectué.

### Contrôles associés

Les policies d'accès aux présences utilisent les memberships actifs et les rôles autorisés ; la policy de lecture des check-ins limite l'accès à l'utilisateur concerné ou à un administrateur interne. Les demandes de formation restent publiquement insérables via une policy dédiée, tandis que la lecture, la modification et la suppression sont réservées à l'administration du site. Les cours publiés sont lisibles publiquement et leur gestion reste réservée à l'administration.

Ces constats décrivent les expressions live observées ; ils ne remplacent pas les tests d'autorisation exécutés avec des sessions réelles de chaque rôle.


## 7. Inventaire complémentaire de sécurité du schéma public — lecture seule

Un contrôle additionnel du catalogue PostgreSQL a été effectué après l'audit financier :

- Aucune table ou table partitionnée du schéma `public` observée n'est dépourvue de RLS.
- Aucune vue du schéma `public` n'a été retournée par l'inventaire.
- Aucune policy du schéma `public` ne référence `user_metadata` dans ses expressions `USING` ou `WITH CHECK`.
- Plusieurs fonctions `SECURITY DEFINER` existent dans `public`. La fonction `get_sib_public_branding()` est exécutable par `anon` et `authenticated`, ce qui demeure le point d'exposition public déjà identifié. Les autres fonctions relevées n'accordent pas EXECUTE à `anon`; certaines sont exécutables par `authenticated` et doivent continuer à être évaluées individuellement selon leur corps, leurs contrôles d'identité et leur surface d'appel.
- Les tables `sib_whatsapp_contacts` et `sib_whatsapp_message_log` ont RLS activée. Leurs policies métier contiennent toutefois un UUID d'organisation codé en dur et vérifient l'appartenance dans `organization_memberships`. Ce comportement limite actuellement les données à une seule organisation ; il ne constitue pas un modèle multi-organisation générique. La policy de gestion des contacts autorise les rôles Administrateur, Direction et RH ; la lecture des journaux autorise aussi Comptable.

### Limites et décision

Cet inventaire est un relevé du catalogue, pas un test d'accès exécuté sous des identités de chaque rôle. L'absence de tables sans RLS ne prouve pas que chaque policy est correcte. Il faut encore tester les chemins SELECT/INSERT/UPDATE/DELETE sous des comptes isolés, confirmer l'organisation de chaque membership et examiner individuellement les fonctions SECURITY DEFINER.

Aucune policy, fonction, ACL, table ou donnée n'a été modifiée pendant ce contrôle.


## 8. Double définition des policies WhatsApp dans la migration versionnée

La relecture complète de `supabase/migrations/20261106215425_optimize_rls_policy_initplans.sql` a permis de corriger l'interprétation précédente.

- Le fichier contient une première définition de `sib_whatsapp_contacts_manage` et `sib_whatsapp_logs_read`, avec des rôles normalisés (minuscules et alias de Super Administrateur).
- Plus bas, dans le bloc transactionnel `BEGIN ... COMMIT`, il supprime puis recrée les deux mêmes policies avec les libellés exacts `Administrateur`, `Direction`, `RH` et, pour les journaux, `Comptable`.
- En SQL, la seconde séquence `DROP POLICY` / `CREATE POLICY` remplace la première. L'état final produit par le fichier est donc celui des libellés exacts, ce qui correspond à la définition live observée dans le catalogue Supabase.

**Conclusion corrigée :** il n'y a pas, sur ce point, de divergence démontrée entre la définition finale de cette migration et la policy live. L'écart apparent provenait de la lecture isolée de la première définition sans prendre en compte sa redéfinition ultérieure.

### Défaut de qualité du fichier source

La migration conserve deux définitions concurrentes des mêmes policies. Cette duplication est trompeuse et fragile : une lecture partielle peut laisser croire que les alias normalisés sont actifs alors qu'ils sont remplacés plus bas. Le test de régression doit donc contrôler le nombre de définitions et la dernière définition effective, pas seulement rechercher la présence des noms de policies ou d'alias dans le fichier.

### Impact et précautions

- La restriction sur l'organisation fixe `6070dc4b-5c5e-402c-911b-735cb754d241` reste présente.
- Les trois memberships actifs observés pour l'organisation SIB ne sont pas affectés par cette correction d'analyse.
- Les tables WhatsApp étaient vides lors de l'audit précédent.
- Les libellés de rôles réellement attendus par l'application doivent être confirmés avant de proposer une migration corrective.

**Décision :** ne pas rejouer la migration et ne pas modifier les policies live. La duplication doit être corrigée dans le code source lors d'une intervention dédiée, après confirmation du contrat de rôles et ajout de tests positifs/négatifs isolés. Aucune modification de base n'est autorisée par ce constat.

## 9. Relecture des advisors Supabase — contrôle du 21 décembre 2026

Le contrôle actuel des issues Supabase retourne toujours :

- 1 avertissement sur `get_sib_public_branding()`, accessible à `anon` en `SECURITY DEFINER`. L'accès public semble cohérent avec le chargement de la marque sur l'écran de connexion ; il doit être conservé uniquement si cette fonction ne retourne que des éléments de marque publics.
- 5 avertissements de fonctions `SECURITY DEFINER` accessibles à `authenticated` (dont la fonction de branding). Elles ont déjà été examinées individuellement dans les sections précédentes ; aucune n'a été modifiée.
- 1 avertissement indiquant que la protection contre les mots de passe compromis est désactivée.
- 1 avertissement sur le nombre de méthodes MFA activées.
- 40 avertissements `auth_rls_initplan` sur les policies MFA restrictives.

### Vérification de la policy MFA

Le fichier versionné `20261129002000_require_aal2_for_enrolled_mfa_users.sql` construit les deux expressions d'accès avec des sous-requêtes scalaires `(select private.sib_has_verified_mfa_factor())` et `(select auth.jwt() ->> 'aal')`. Les expressions live inspectées présentent également cette forme. L'advisor continue néanmoins à signaler 40 policies MFA.

La cause de cette alerte persistante n'est pas démontrée. Elle peut être un signal de linter, une dépendance indirecte dans la fonction helper ou un écart non visible dans la définition simplifiée. Il faut examiner les plans de requêtes représentatifs et le comportement du linter avant de modifier les 40 policies. Aucun remplacement global n'est autorisé sur la seule base du nombre d'alertes.

### Mesures d'authentification

La protection contre les mots de passe compromis et les méthodes MFA supplémentaires doivent être examinées dans les paramètres Auth du projet. Leur activation peut modifier les parcours d'inscription, de connexion ou de récupération ; elles ne sont donc pas activées automatiquement dans le cadre de cet audit.

Les liens de remédiation Supabase sont disponibles dans le tableau de bord des issues :
- [SECURITY DEFINER accessible anonymement](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable)
- [SECURITY DEFINER accessible aux utilisateurs authentifiés](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)
- [Optimisation des policies RLS](https://supabase.com/docs/guides/database/database-linter?lint=0003_auth_rls_initplan)
- [Protection contre les mots de passe compromis](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection)
- [Méthodes MFA](https://supabase.com/docs/guides/auth/auth-mfa)

Aucun paramètre Auth, privilège, policy ou fonction n'a été modifié pendant ce contrôle.


## 10. Revue ciblée des cinq fonctions SECURITY DEFINER — définitions live

Les définitions complètes, ACL, propriétaires et paramètres `proconfig` ont été relus dans le catalogue PostgreSQL en lecture seule. Les cinq fonctions ont un `search_path` vide et appartiennent à `postgres`.

| Fonction | Contrôle constaté | Point d'attention |
|---|---|---|
| `get_sib_public_branding()` | Retourne uniquement logo, favicon, nom et nom d'application ; limite le format et la taille des images, tronque les libellés. | Fonction publique intentionnelle à confirmer fonctionnellement ; la donnée est limitée à une organisation codée en dur. |
| `sib_attendance_confirm(uuid)` | Exige `auth.uid()` égal au `user_id` du pointage ciblé ; verrouille la ligne avant confirmation ; journalise l'action. | L'accès repose sur la propriété du pointage, sans contrôle explicite d'appartenance active à l'organisation dans la fonction. Vérifier le cycle de vie des memberships et l'accès via les policies de lecture/écriture. |
| `sib_bootstrap_first_admin(uuid,text)` | Exige une session, l'UUID de l'organisation SIB, verrouille l'organisation et refuse si un membership existe déjà. | Fonction sensible mais garde-fou de premier administrateur présent. Tester concurrence et première initialisation dans une base isolée. |
| `sib_internal_create_conversation(...)` | Exige une session et un membership actif de l'auteur ; vérifie que tous les participants sont membres actifs de la même organisation ; valide type et titre. | La fonction n'impose pas de rôle particulier pour créer une conversation ; vérifier que cela correspond au modèle métier. |
| `sib_save_app_state(...)` | Exige une session, un membership actif avec rôle administrateur normalisé, un objet JSON sous 5 Mo et une version attendue pour les mises à jour. | La fonction protège l'écriture centrale par rôle et version optimiste. Tester les conflits multi-appareils et les rôles réels. |

### ACL observées

- `get_sib_public_branding()` : EXECUTE accordé à `anon`, `authenticated` et `service_role`.
- Les quatre autres fonctions : EXECUTE accordé à `authenticated` et `service_role`, pas à `anon`.
- Toutes les cinq sont `SECURITY DEFINER` avec `search_path = ''`.

### Conclusion de revue

Aucun défaut d'accès direct non authentifié n'a été observé sur les quatre fonctions opérationnelles ; la fonction de branding constitue une surface publique limitée et doit rester strictement non sensible. Les contrôles d'identité et d'appartenance présents sont positifs, mais ne remplacent pas les tests d'autorisation exécutés avec de véritables JWT de test et des memberships synthétiques dans un environnement isolé.

**Aucune fonction, ACL, policy ou donnée n'a été modifiée.** Les tests de concurrence, de révocation de membership et de séparation inter-organisation restent à réaliser hors production.


## 11. Cohérence inter-organisation des clés étrangères financières — contrôle catalogue

Une revue ciblée des contraintes FK live a mis en évidence un manque de cohérence tenant au niveau du schéma relationnel.

Les relations actuellement observées sont des FK simples sur les identifiants :
- `sib_documents.client_id -> sib_clients.id` ;
- `sib_document_lines.document_id -> sib_documents.id` ;
- `sib_payments.document_id -> sib_documents.id` ;
- `sib_payments.client_id -> sib_clients.id` ;
- `sib_payments.financial_account_id -> sib_financial_accounts.id`.

Les trois tables enfants portent également `organization_id`, mais les FK ci-dessus ne l'incluent pas. Les index composites uniques parentaux `(organization_id, id)` nécessaires à des FK composites ne sont pas présents dans l'inventaire live.

**Risque de cohérence :** une contrainte FK simple garantit que l'objet parent existe, mais ne garantit pas qu'il appartient à la même organisation que la ligne enfant. Une insertion incohérente entre organisations pourrait donc satisfaire la FK actuelle si elle n'est pas bloquée par une autre règle applicative ou RLS. L'audit n'a pas tenté d'insérer de telles lignes en production.

### Proposition de correction à tester hors production

Préparer une proposition additive, hors de `supabase/migrations/`, qui :
1. ajoute des index uniques `(organization_id, id)` sur les tables parentes concernées ;
2. ajoute des FK composites `(organization_id, client_id)`, `(organization_id, document_id)` et `(organization_id, financial_account_id)` vers les mêmes organisations ;
3. vérifie les références nullables selon la sémantique PostgreSQL standard ;
4. teste les références croisées négatives avec deux organisations synthétiques dans PostgreSQL éphémère.

Les relations à couvrir sont documents→clients, lignes→documents, paiements→documents, paiements→clients et paiements→comptes financiers. La relation services des lignes doit être évaluée séparément après confirmation du modèle d'organisation de `sib_services`.

### Décision de sécurité

Ce constat ne prouve pas qu'une fuite de données a eu lieu : les tables financières relationnelles étaient vides lors de l'audit et aucune tentative inter-organisation n'a été faite en production. Il révèle toutefois une faiblesse de défense en profondeur du schéma qui doit être corrigée avant l'activation des écritures financières relationnelles.

Aucune FK, contrainte, policy, fonction ou donnée de production n'a été modifiée.
