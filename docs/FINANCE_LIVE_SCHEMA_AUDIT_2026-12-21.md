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
