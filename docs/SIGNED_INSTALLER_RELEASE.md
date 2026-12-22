# Publication des installateurs signés SIB Gestion

Le workflow `.github/workflows/release-installers.yml` produit un installateur Windows signé et un APK Android signé. Il est séparé de la compilation de test qui produit actuellement un EXE non signé et un APK debug.

## Secrets GitHub requis

Dans **Settings → Secrets and variables → Actions → New repository secret**, ajouter :

### Windows
- `WINDOWS_CERTIFICATE_BASE64` : certificat de signature de code Authenticode au format PFX/PKCS#12, encodé en Base64.
- `WINDOWS_CERTIFICATE_PASSWORD` : mot de passe du PFX.

### Android
- `ANDROID_KEYSTORE_BASE64` : keystore Android JKS ou PKCS12 encodé en Base64.
- `ANDROID_KEYSTORE_PASSWORD` : mot de passe du keystore.
- `ANDROID_KEY_ALIAS` : alias de la clé de signature.
- `ANDROID_KEY_PASSWORD` : mot de passe de la clé.

Ne jamais committer les fichiers PFX/JKS, leurs mots de passe ou leurs valeurs Base64. Conserver une copie de sauvegarde du keystore Android dans un coffre sécurisé : perdre cette clé peut empêcher la mise à jour de l'application publiée sous le même identifiant.

## Lancement

- Pour un test de publication : lancer manuellement **Signed SIB Gestion release** après avoir configuré les six secrets.
- Pour publier une version GitHub : créer et pousser un tag `release-vX.Y.Z`. Le workflow compile les deux paquets signés puis les attache à la Release GitHub.

## Vérification avant diffusion

- Windows : vérifier la signature Authenticode de l'EXE avec `Get-AuthenticodeSignature`. La signature doit être valide et l'éditeur doit correspondre au certificat de SORITECH.
- Android : vérifier la signature avec `apksigner verify --verbose --print-certs app-release.apk` et conserver l'empreinte du certificat.
- Installer les deux paquets sur des appareils propres et vérifier connexion, navigation, impression et accès par rôle.
- Le workflow ne publie pas de Release à partir d'un lancement manuel ; il publie uniquement lorsqu'il est déclenché par un tag `release-v*`.

## Limites

Le dépôt ne contient pas les certificats privés. Le workflow échoue volontairement si les secrets requis ne sont pas configurés. Aucun certificat de test ou secret fictif n'est généré. La signature prouve l'origine/intégrité du paquet, elle ne certifie pas la conformité fonctionnelle de l'ERP.
