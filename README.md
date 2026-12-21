# SIB Gestion

Application de gestion de Soritech Innov Business (SIB) : encaissements, caisse et banque, devis, factures, stock, formations, projets, ressources humaines et paie.

## État opérationnel — à lire avant les données réelles

SIB Gestion est une application web monopage déployée sur GitHub Pages, avec un client Supabase et un état applicatif JSON central versionné. Elle n'est pas encore validée pour une exploitation comptable complète sans supervision.

- La connexion principale utilise Supabase Auth lorsque `SIBCloud.ready` est actif et vérifie l'appartenance à l'organisation SIB.
- L'état métier de l'interface est enregistré dans `sib_app_state` (JSONB) avec contrôle de version. Le client ne doit pas conserver de copie locale des données métier ni de file d'attente hors ligne. Le stockage local utilisé par le client est limité aux éléments techniques de session/authentification ; il ne constitue pas une sauvegarde métier.
- Le miroir relationnel automatique actuellement implémenté dans `supabase-client.js` ne couvre que les clients et services. Les devis/factures, paiements, dépenses, stock, projets, formations et RH nécessitent encore une intégration relationnelle complète et des rapprochements avant d'utiliser leurs tables comme source de rapports.
- Contrôle Supabase du 21 décembre 2026 : 40 tables publiques avec RLS activé, une ligne dans `sib_app_state` et 36 propriétés JSON. Les tables relationnelles Clients et Services contiennent respectivement 3 et 14 lignes. Les tables relationnelles Documents, Paiements, Dépenses, Stock, Formations, Projets et RH/Paie consultées sont vides ; plusieurs collections correspondantes existent encore dans l'état JSON central. Voir `supabase/MIGRATION_RECONCILIATION.md` pour le détail de l'audit.
- Une migration de sécurité additive protège les profils personnels, limite la gestion des employés et des présences aux rôles autorisés et rend le journal d'audit non modifiable/supprimable par les clients. La migration a été appliquée puis vérifiée sur Supabase.
- Une sauvegarde JSON manuelle est disponible dans l'interface. Elle contient des données sensibles : stocker le fichier de façon sécurisée et tester une restauration avant toute migration importante.
- Ne pas utiliser les rapports issus des tables relationnelles comme source comptable tant que la synchronisation des modules et le rapprochement ne sont pas validés.

## Connexion centrale et multi-appareils

**Règle de persistance :** les données métier résident dans Supabase. Le stockage local éventuel de la session Supabase et de la politique d'expiration (30 minutes d'inactivité, 12 heures maximum) est un mécanisme d'authentification, pas un mode hors ligne ni un cache de données métier. Une action métier sans réponse serveur confirmée doit rester en échec visible : aucun message de succès, aucune mise en file locale et aucune reprise automatique en arrière-plan.

- `supabase-config.js` centralise l'URL, la clé publique Supabase et l'UUID de l'organisation SIB. La clé publique est destinée au navigateur ; ne jamais y mettre une clé `service_role`, un mot de passe ou un jeton privé.
- `supabase-client.js` gère la session Supabase persistante, la connexion, la déconnexion, la vérification de l'appartenance active et la lecture/écriture versionnée de l'état central.
- `supabase-test.html` sert au diagnostic de connexion et d'appartenance ; il ne valide pas les parcours métier.
- L'application principale fonctionne en ligne uniquement : les pages et ressources sont servies par le réseau, le service worker est réservé aux notifications push et ne met pas les pages en cache. Les écritures métier sont envoyées à Supabase ; en cas d'échec réseau, l'utilisateur doit être averti et la modification ne doit pas être présentée comme enregistrée. Les conflits de version doivent être bloqués plutôt qu'écrasés silencieusement. La révocation d'accès et les scénarios multi-appareils doivent encore être testés en navigateur.
- **Exception encore ouverte :** `formation/index.html` stocke les demandes de préinscription dans `localStorage` (`sib-formation-requests`) et ne les transmet pas au serveur. Cette page publique n'est donc pas encore conforme à la règle en ligne uniquement. La table `sib_formation_inquiries` dispose d'une policy RLS d'insertion `anon` et d'un déclencheur de validation/anti-abus. Le privilège `INSERT` est accordé au niveau des seules colonnes `full_name`, `phone`, `email`, `level`, `course` et `message` (pas sur `id`, `status` ni `created_at`) ; ce contrôle par colonne n'était pas visible avec `has_table_privilege` seul et a été confirmé avec `has_column_privilege`. L'accès SQL minimal existe donc déjà, mais le formulaire n'est pas raccordé : il continue d'enregistrer localement. Le travail restant est de soumettre la demande à Supabase, de n'afficher le succès qu'après confirmation serveur et de remplacer le panneau d'administration local par une interface authentifiée.
- Les contrôles GitHub Actions de syntaxe, gestion de connexion, persistance en ligne, conflits de synchronisation, autorisation de l'état partagé, compatibilité du schéma et politiques de données sensibles passent sur le commit de validation correspondant. Ces tests automatisés ne remplacent pas les essais de bout en bout dans un vrai navigateur.

## Scripts et migrations Supabase

- `supabase/00_audit_schema.sql` : audit du schéma en lecture seule.
- `supabase/01_core_schema.sql` : tables de base préfixées `sib_`.
- `supabase/04_shared_app_state.sql` et `supabase/06_secure_shared_app_state.sql` : état central et lecture limitée aux administrateurs.
- `supabase/07_align_relational_sync.sql` : compatibilité de synchronisation Clients/Services.
- `supabase/08_user_profiles.sql` et `supabase/09_fix_avatar_data_url.sql` : stockage des profils utilisateur et correctif de colonne photo.
- `supabase/migrations/20261026011936_role_scoped_sensitive_data_policies.sql` : règles RLS renforcées pour profils, RH, présences et journal d'audit. Migration appliquée sur le projet Supabase connecté.

La présence d'un script dans GitHub ne signifie pas à elle seule qu'il a été exécuté dans Supabase. Pour cette dernière migration, l'exécution et les politiques actives ont été vérifiées sur le projet cible. Ne jamais exposer de clé `service_role`, mot de passe ou jeton dans le frontend.

L'historique de migrations présente une divergence : au contrôle du 21 décembre 2026, Supabase enregistre 51 versions et le dépôt contient 34 fichiers de migration. 25 versions distantes n'ont pas de fichier portant exactement leur version. L'examen des branches historiques a retrouvé 8 fichiers de même nom fonctionnel avec un horodatage différent ; 17 versions distantes n'ont pas leur source exacte dans les branches examinées. La logique de validation/limitation des préinscriptions est toutefois retrouvée dans la PR #35 sous un horodatage et un regroupement différents. Aucune migration ne doit être rejouée ni l'historique corrigé par des migrations fictives. Voir `supabase/MIGRATION_RECONCILIATION.md` et réconcilier sur un projet isolé avant toute opération de production.

## Priorités restantes avant mise en service

1. Migrer progressivement les modules vers des tables relationnelles et des opérations transactionnelles.
2. Corriger le formulaire public de préinscription pour qu'il enregistre les demandes sur le serveur et non dans le navigateur.
3. Implémenter le chargement des données et l'interface selon les rôles ; ne pas ouvrir l'état JSON partagé à tous les membres.
4. Vérifier les totaux comptables, les paiements partiels, les transferts caisse/banque, les annulations et la numérotation des pièces.
5. Tester la création, modification, rechargement, déconnexion/reconnexion et synchronisation depuis un deuxième appareil.
6. Tester le refus des écritures sans réseau, les conflits, la restauration de sauvegarde, la révocation de session et l'impression A5/thermique.
7. Confirmer les configurations SMTP, Web Push et WhatsApp Business avant d'utiliser ces canaux en production.

Ne déclarer l'application « opérationnelle » qu'après validation des parcours critiques, des droits par rôle et des totaux financiers dans un environnement de test.

## Mettre à jour le site

Le site GitHub Pages se met à jour après publication des changements sur la branche utilisée par Pages. Tester les changements sur une branche dédiée avant de les intégrer à `main`.

## Invitations par e-mail des nouveaux utilisateurs

La fonction Supabase `sib-invite-user` est déployée sur le projet SIB avec la vérification JWT activée. Elle vérifie que l'appelant possède une appartenance active avec le rôle Administrateur, puis utilise Supabase Auth pour envoyer une invitation et rattacher le compte à `organization_memberships`. Le frontend appelle cette fonction via `SIBCloud.inviteUser`; aucun secret `service_role` n'est exposé au navigateur.

La configuration SMTP et les tests d'envoi réel restent à confirmer dans Supabase avant usage opérationnel.

## Module Achats & Fournisseurs

Le module `achats-fournisseurs.js` complète l'ancien écran fournisseurs/achats : répertoire fournisseurs, commandes fournisseurs avec lignes d'articles, réceptions partielles ou complètes, mise à jour du stock, factures fournisseurs, échéances, dettes, règlements partiels et intégration des paiements au journal de trésorerie. Les nouvelles données (`purchaseOrders`, `purchaseReceipts`, `supplierInvoices`, `supplierPayments`) sont conservées dans l'état central JSON `sib_app_state` via `save()` ; elles ne constituent pas encore un miroir relationnel dédié. L'historique des achats de l'ancien module (`S.ac`) et les fournisseurs existants (`S.fo`) sont conservés. Les parcours doivent encore être testés dans un navigateur connecté avant exploitation réelle.

## Module Gestion des contrats

Le module `gestion-contrats.js` permet d'enregistrer et de suivre les contrats clients, fournisseurs, employés, partenaires et prestataires. Il comprend les références automatiques `CTR-AAAA-NNNNN`, les dates de signature et de validité, le montant, les statuts, le préavis, le renouvellement automatique, les modalités de paiement, les clauses et observations, un lien vers le document signé, la recherche, les indicateurs d'échéance et l'impression PDF A4.

Les contrats sont conservés dans la propriété `contracts` de l'état applicatif central `sib_app_state`. Aucune table relationnelle dédiée n'a été créée : le module suit donc le mécanisme de sauvegarde central existant et devra être migré vers un stockage relationnel lors de la consolidation des modules métier. Le parcours doit encore être testé dans un navigateur connecté, avec plusieurs rôles et plusieurs appareils, avant exploitation réelle.
