# SIB Gestion — versions Windows et Android

Les deux applications sont des clients natifs qui ouvrent l'instance officielle https://sib-gestion.vercel.app/. Les données métier restent sur Supabase et l'accès nécessite Internet. Aucun mode hors ligne ni stockage métier local n'est ajouté.

## Identité visuelle des installateurs
Les installateurs Windows et Android utilisent l’actif complet `assets/sib-logo-complet.webp`, qui contient le logo officiel SORITECH INNOV BUSINESS et sa signature. La génération conserve le ratio d’origine avec un placement `contain` sur fond blanc : aucune déformation, aucun recadrage, aucune recoloration et aucune redessin. Le même traitement est appliqué aux tailles d’icônes Windows et Android.

## Windows
Le workflow GitHub Actions produit un installateur NSIS x64. L'application utilise une fenêtre Electron sécurisée : Node.js est désactivé dans le contenu web et l'isolation de contexte est activée. Les liens externes HTTPS s'ouvrent dans le navigateur par défaut.

## Android
Le workflow génère un APK de débogage signé automatiquement par la clé de débogage Android du runner. Il peut être installé manuellement pour les essais. Ce n'est pas une signature de publication Google Play ; une clé de signature de production appartenant à SIB devra être créée et conservée hors du dépôt avant une diffusion officielle.

## Génération
Dans GitHub : Actions → Build SIB Gestion installers → Run workflow. Télécharger ensuite les artefacts SIB-Gestion-Windows-x64 et SIB-Gestion-Android-APK.

## Limites à valider sur appareils
Tester la connexion Supabase, les téléchargements et impressions PDF, les notifications push, les liens externes et la reprise après perte réseau. Le wrapper Android utilise une WebView distante ; les fonctions nécessitant des API natives spécifiques devront être adaptées séparément.
