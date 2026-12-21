# SIB Gestion

Application de gestion de Soritech Innov Business (SIB) : encaissements, caisse et banque, devis, factures, stock, formations, projets, ressources humaines et paie.

## État opérationnel — à lire avant les données réelles

SIB Gestion est une application web monopage déployée sur GitHub Pages, avec un client Supabase et un état applicatif JSON central versionné. Elle n'est pas encore validée pour une exploitation comptable complète sans supervision.

- La connexion principale utilise Supabase Auth lorsque `SIBCloud.ready` est actif et vérifie l'appartenance à l'organisation SIB.
- L'état métier de l'interface est enregistré dans `sib_app_state` (JSONB) avec contrôle de version. Le navigateur conserve aussi un cache local et une file d'attente hors ligne ; cette copie locale n'est pas une sauvegarde serveur.
- Le miroir relationnel automatique actuellement implémenté dans `supabase-client.js` ne couvre que les clients et services. Les devis/factures, paiements, dépenses, stock, projets, formations et RH nécessitent encore une intégration relationnelle complète et des rapprochements avant d'utiliser leurs tables comme source de rapports.
- Contrôle Supabase du 26 octobre 2026 : état central version 106, 14 services, 46 entrées de journal et 0 client dans le JSON central. Les tables relationnelles consultées contiennent 14 services, 0 client, 0 document, 0 paiement, 0 dépense et 0 employé. Les données relationnelles vides ne prouvent pas que chaque module métier est intégré.
- Une migration de sécurité additive protège maintenant les profils personnels, limite la gestion des employés et des présences aux rôles autorisés et rend le journal d'audit non modifiable/supprimable par les clients. La migration a été appliquée puis vérifiée sur Supabase.
- Une sauvegarde JSON manuelle est disponible dans l'interface. Elle contient des données sensibles : stocker le fichier de façon sécurisée et tester une restauration avant toute migration importante.
- Ne pas utiliser les rapports issus des tables relationnelles comme source comptable tant que la synchronisation des modules et le rapprochement ne sont pas validés.

## Connexion centrale et multi-appareils

- `supabase-config.js` centralise l'URL, la clé publique Supabase et l'UUID de l'organisation SIB. La clé publique est destinée au navigateur ; ne jamais y mettre une clé `service_role`, un mot de passe ou un jeton privé.
- `supabase-client.js` gère la session Supabase persistante, la connexion, la déconnexion, la vérification de l'appartenance active et la lecture/écriture versionnée de l'état central.
- `supabase-test.html` sert au diagnostic de connexion et d'appartenance ; il ne valide pas les parcours métier.
- Le mode hors ligne conserve des changements sur l'appareil et tente une synchronisation après reconnexion. Les conflits sont bloqués plutôt qu'écrasés silencieusement. La révocation d'accès, les droits hors ligne et les scénarios multi-appareils doivent encore être testés en navigateur.
- Les contrôles GitHub Actions de syntaxe, gestion de connexion, cache hors ligne, conflits de synchronisation, autorisation de l'état partagé, compatibilité du schéma et politiques de données sensibles passent sur le commit `4148fbf5ac10a8667a12511be895bff95bd4fef3`. Ces tests automatisés ne remplacent pas les essais de bout en bout dans un vrai navigateur.

## Scripts et migrations Supabase

- `supabase/00_audit_schema.sql` : audit du schéma en lecture seule.
- `supabase/01_core_schema.sql` : tables de base préfixées `sib_`.
- `supabase/04_shared_app_state.sql` et `supabase/06_secure_shared_app_state.sql` : état central et lecture limitée aux administrateurs.
- `supabase/07_align_relational_sync.sql` : compatibilité de synchronisation Clients/Services.
- `supabase/08_user_profiles.sql` et `supabase/09_fix_avatar_data_url.sql` : stockage des profils utilisateur et correctif de colonne photo.
- `supabase/migrations/20261026011936_role_scoped_sensitive_data_policies.sql` : règles RLS renforcées pour profils, RH, présences et journal d'audit. Migration appliquée sur le projet Supabase connecté.

La présence d'un script dans GitHub ne signifie pas à elle seule qu'il a été exécuté dans Supabase. Pour cette dernière migration, l'exécution et les politiques actives ont été vérifiées sur le projet cible. Ne jamais exposer de clé `service_role`, mot de passe ou jeton dans le frontend.

## Priorités restantes avant mise en service

1. Migrer progressivement les modules vers des tables relationnelles et des opérations transactionnelles.
2. Implémenter le chargement des données et l'interface selon les rôles ; ne pas ouvrir l'état JSON partagé à tous les membres.
3. Vérifier les totaux comptables, les paiements partiels, les transferts caisse/banque, les annulations et la numérotation des pièces.
4. Tester la création, modification, rechargement, déconnexion/reconnexion et synchronisation depuis un deuxième appareil.
5. Tester hors ligne, conflit, restauration de sauvegarde, révocation de session et impression A5/thermique.
6. Confirmer les configurations SMTP, Web Push et WhatsApp Business avant d'utiliser ces canaux en production.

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


## Calculs de dates RH

Le service `services/hr-date-calculations.js` isole le calcul des jours ouvrés (avec samedi optionnel) et le calcul des mois complets entre deux dates. Le module RH conserve ses adaptateurs historiques afin de préserver les appels existants et les règles métier. Les tests dédiés sont exécutés par GitHub Actions ; cette extraction ne modifie ni les données RH ni les paramètres de paie.


## Formatage compact des indicateurs

Le service `services/compact-number.js` centralise le formatage compact des valeurs numériques du tableau de bord (unités « k » et « M »), avec prise en charge des valeurs négatives et des entrées non numériques. L’adaptateur historique `ab` conserve les appels du tableau de bord. Les règles d’affichage existantes sont couvertes par un test dédié exécuté dans GitHub Actions.


## Calcul du bulletin de paie

Le service `services/payroll-calculation.js` isole le calcul arithmétique du brut, des cotisations salariales et patronales, des retenues, du net à payer et du coût employeur. Les taux et paramètres RH restent fournis par la configuration existante ; le service ne modifie ni les bulletins enregistrés ni les règles configurées. Un test dédié vérifie les calculs et les cas limites.


## Calcul du solde des congés annuels

Le service `services/leave-balance.js` centralise le calcul des jours acquis, des jours de congé annuel approuvés et du solde restant. Il conserve la règle existante d'acquisition mensuelle configurée dans les paramètres RH, le calcul en dixièmes de jour et l'exclusion des demandes en attente, refusées ou des congés d'un autre type. Les adaptateurs historiques de l'écran RH sont conservés ; aucune donnée ni règle de validation des demandes n'est modifiée. Les cas de calcul sont couverts par un test automatisé.


## Retenue de paie liée aux absences

Le service `services/absence-deduction.js` isole le comptage des absences du salarié sur la période du bulletin et le calcul de la retenue proportionnelle au salaire de base et au nombre de jours ouvrés de référence. Les bornes de période restent inclusives et le calcul conserve l'arrondi historique. Le service ne modifie pas les pointages ; la génération du bulletin l'appelle via un adaptateur. Les cas de période, d'employé et de données absentes sont testés dans `scripts/test-absence-deduction.mjs`.

## Remboursements des avances sur salaire

Le service `services/advance-repayments.js` calcule les retenues mensuelles dues au titre des avances actives d'un employé. Il conserve le plafond du montant restant à rembourser, exclut les avances suspendues ou déjà soldées et ne modifie aucune donnée. La génération des bulletins utilise ce calcul via un adaptateur global ; les remboursements restent enregistrés dans le bulletin comme auparavant. Le comportement est couvert par `scripts/test-advance-repayments.mjs` et exécuté en CI.

## Détection des chevauchements de congés

Le service `services/leave-overlap.js` isole la recherche d'une demande de congé qui chevauche une nouvelle période pour le même employé. Seules les demandes « En attente » ou « Approuvé » sont considérées, conformément au comportement historique ; les demandes refusées ou annulées ne bloquent pas une nouvelle demande. La validation des dates et le calcul des jours ouvrés restent dans le module RH.


## Récapitulatif mensuel des présences

Le service `services/attendance-monthly-summary.js` isole le comptage des statuts de pointage par employé sur une période et le calcul des jours ouvrés de congés approuvés qui chevauchent le mois. Il conserve les bornes mensuelles inclusives, les statuts de présence existants et la fonction RH de calcul des jours ouvrés. Les adaptateurs de l'écran Présences restent en place.


### Congés RH — présence d'un employé en congé
- Service pur : `services/employee-approved-leave.js`.
- Fonction : `sibIsEmployeeOnApprovedLeave(requests, employeeId, date)`.
- Seules les demandes au statut `Approuvé` couvrant la date sont considérées.
- Le module RH conserve son adaptateur historique `inLv`.
- Test automatisé : `scripts/test-employee-approved-leave.mjs`.


### Validation des demandes de congé
- Service pur : `services/leave-request-validation.js`.
- Fonction : `sibValidateLeaveRequest(input)`.
- Vérifie les dates, les chevauchements actifs, les jours ouvrés et le solde annuel disponible.
- Le rendu et les messages restent gérés par l'interface RH via l'adaptateur historique `updCg`.
- Test automatisé : `scripts/test-leave-request-validation.mjs`.

## Résolution des noms d'employés

Le service `services/employee-name.js` centralise la résolution du nom affiché à partir des identifiants d'un employé (identifiant métier, identifiant d'authentification ou identifiants utilisateur) puis, à défaut, du compte utilisateur associé. Il conserve l'ordre de priorité des champs `nom`, `name`, `full_name` et `email`, ainsi que le libellé de repli historique. Le module de fiche de présence utilise ce service via un adaptateur ; aucune donnée ni règle d'accès n'est modifiée. Les cas de correspondance et de repli sont couverts par `scripts/test-employee-name.mjs`.

## Validation des données employés

Le service `services/employee-validation.js` isole les contrôles synchrones du formulaire employé : champs obligatoires, salaire selon les droits existants, format d'adresse e-mail et de téléphone, cohérence des dates de contrat et détection des doublons d'adresse e-mail ou de numéro CNSS. Le contrôle d'autorisation de création/modification reste dans l'écran RH et les règles de durée des CDD restent dans le flux historique de confirmation. L'adaptateur transmet la liste des employés et l'identifiant du dossier modifié afin qu'un employé puisse conserver ses propres coordonnées. Les cas valides, invalides et de modification sont couverts par `scripts/test-employee-validation.mjs`.
