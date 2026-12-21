# Connexion multi-appareils — SIB Gestion

## Objectif fonctionnel

La configuration Supabase est centralisée dans `supabase-config.js`. Chaque utilisateur se connecte avec son propre compte Supabase Auth depuis son navigateur ou son appareil. Les données métier sont centralisées dans PostgreSQL/Supabase et ne doivent pas être conservées dans le navigateur.

## Règles de persistance — mode en ligne uniquement

1. Supabase est la source de vérité pour toutes les données métier.
2. Aucun cache métier, file d'attente hors ligne, brouillon local ou synchronisation différée ne doit être utilisé.
3. En cas de perte réseau, les lectures/écritures métier échouent explicitement. L'interface doit signaler que l'opération n'a pas été enregistrée et permettre une nouvelle tentative après reconnexion.
4. Le stockage local éventuellement requis par Supabase Auth ne sert qu'à restaurer la session technique. Il ne doit jamais contenir les collections métier, les paiements, les soldes, les factures, les présences ou les données RH.
5. Le service worker ne doit pas mettre en cache l'application, les pages HTML, les réponses API ou les données privées. Son usage est limité aux notifications push si celles-ci sont activées.
6. L'expiration de session est de 30 minutes d'inactivité et de 12 heures maximum. La session technique doit être renouvelée/révoquée conformément à la politique Auth, sans prolonger la durée maximale applicative.
7. Les autorisations sont imposées par les politiques RLS et les fonctions serveur. Masquer un bouton dans l'interface ne constitue jamais une règle de sécurité.

## Réconciliation préalable du schéma

Le dépôt contient des migrations dont l'historique n'est pas entièrement reconstitué. Le document `supabase/MIGRATION_RECONCILIATION.md` signale 15 migrations historiques appliquées sur le projet Supabase dont le fichier source manque dans le dépôt au contrôle du 6 novembre 2026.

Avant toute nouvelle migration ou reconstruction :
- exporter le schéma de production en lecture seule ;
- comparer `supabase migration list`, les migrations versionnées et les objets PostgreSQL réels ;
- reconstituer les sources historiques manquantes à partir de l'historique et du schéma réel ;
- tester une reconstruction sur un projet Supabase isolé ;
- ne jamais réinitialiser la base de production, fabriquer de migrations no-op ou supprimer des données pour faire disparaître une divergence.

## Migration progressive des modules

Les tables relationnelles existantes couvrent une partie des clients/services et des structures de base. Le README précise que plusieurs modules continuent d'utiliser l'état JSON central `sib_app_state` et ne disposent pas encore d'un miroir relationnel complet.

Ordre recommandé :
1. Clients et services.
2. Devis/factures et lignes, avec numérotation unique et validation transactionnelle.
3. Encaissements, remboursements/contre-écritures et comptes Caisse, Banque, Mobile Money.
4. Dépenses, fournisseurs, achats, réceptions et dettes fournisseurs.
5. Stock, mouvements et inventaires.
6. Formations, projets et contrats.
7. Présences, congés, paie et données RH sensibles.

Pour chaque module :
- définir les tables, contraintes, clés étrangères, index et politiques RLS ;
- vérifier que l'organisation de chaque enregistrement correspond à celle de l'utilisateur actif ;
- appliquer les contrôles de rôle côté serveur ;
- utiliser des transactions/RPC pour les opérations composées et financières ;
- journaliser les validations et contre-écritures sans permettre la modification silencieuse de l'historique ;
- migrer les données existantes avec prévisualisation, détection des doublons, rapprochement des totaux et validation de l'administrateur ;
- ne pas présenter un module comme relationnel ou synchronisé avant validation de ses lectures et écritures réelles.

## Tests de validation multi-appareils

1. Se connecter avec deux comptes autorisés sur deux appareils.
2. Créer une donnée depuis l'appareil A et vérifier sa lecture depuis B après rechargement.
3. Vérifier les mises à jour concurrentes et le refus d'écrasement silencieux.
4. Vérifier les droits par rôle et l'isolation entre organisations.
5. Couper le réseau : aucune écriture métier ne doit être confirmée ni stockée localement.
6. Rétablir le réseau et vérifier que seule une nouvelle soumission explicite peut enregistrer l'opération.
7. Tester expiration, révocation, MFA, déconnexion et reconnexion.
8. Vérifier sauvegarde, restauration et rapprochement des totaux avant toute mise en production.

## Critères de mise en service

La synchronisation multi-appareils n'est validée que lorsque les modules concernés utilisent effectivement Supabase comme source de vérité, que les politiques RLS ont été testées avec plusieurs rôles et que les totaux métier sont rapprochés. La présence de la configuration Supabase ou d'une table dans le schéma ne suffit pas à prouver l'intégration d'un module.
