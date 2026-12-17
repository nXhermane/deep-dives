# Résolution du hot reload Lynx Android

Ce document décrit le défaut initial, les choix d’implémentation et une procédure reproductible pour configurer Todo depuis un dépôt préparé jusqu’à une modification HMR visible sur un téléphone Android. Le parcours réseau recommandé est le tunnel USB décrit dans [android-hmr-usb.md](android-hmr-usb.md).

## Résultat attendu

- Une modification d’une page Lynx s’affiche sans redémarrage de l’application et sans reconstruire l’APK.
- En debug, une panne Rspeedy est visible et ne peut pas ressembler à un HMR réussi sur un vieux bundle.
- Un téléphone USB utilise `127.0.0.1` avec `adb reverse`; un appareil Wi-Fi peut recevoir une adresse LAN configurable.
- Release continue de charger les bundles embarqués.

## Symptôme et cause

Le provider Sparkling de Todo télécharge le bundle initial en debug. Avant la correction, une panne HTTP était transformée en `null`, puis le provider ouvrait l’asset embarqué. L’application pouvait donc démarrer avec une page ancienne et masquer l’indisponibilité du serveur.

Le HMR a deux transports distincts :

1. Une requête HTTP charge le bundle initial depuis Rspeedy.
2. Le WebSocket signale les modifications et échange les informations de hot update.
3. Lynx doit encore télécharger les ressources de hot update, par exemple les fichiers JSON/JavaScript générés par Rspeedy.

Résoudre seulement l’adresse du WebSocket ne suffit donc pas. Les vues Sparkling n’exposaient pas directement de `LynxGenericResourceFetcher`; l’extension Lynx `ILynxTrailServiceExtension` sert à le configurer sur le builder Sparkling en debug.

## Modèle d’intégration

```mermaid
graph LR
  A[Application Android debug] --> B[LynxServiceCenter]
  B --> C[LynxDevToolService]
  B --> D[ILynxTrailServiceExtension]
  D --> E[LynxViewBuilder Sparkling]
  E --> F[BuiltinTemplateProvider]
  F --> G[Bundle initial Rspeedy]
  E --> H[Generic resource fetcher]
  H --> I[Ressources hot update Rspeedy]
  C --> J[HMR WebSocket]
  J --> K[Updates de pages]
```

Le service DevTool et l’extension sont enregistrés avant l’initialisation des vues. HybridKit reste responsable de l’initialisation de `LynxEnv` et lui transmet le provider de template Sparkling configuré.

## Procédure depuis un dépôt préparé

### 1. Installer les dépendances

À la racine du projet :

```bash
pnpm install --frozen-lockfile
```

S’assurer que les Platform Tools Android et le téléphone sont disponibles :

```bash
adb devices -l
```

Le téléphone doit afficher l’état `device`. Autoriser le débogage USB sur l’écran du téléphone si Android le demande.

### 2. Préparer le build Android

Le build Android génère `.sparkling/lynx.config.ts`. Si ce fichier n’existe pas encore, lancer une première compilation debug depuis `android/` avec les paramètres USB :

```bash
cd android
LYNX_DEV_SERVER_HOST=127.0.0.1 LYNX_DEV_SERVER_PORT=3000 ./gradlew :app:assembleDebug
cd ..
```

Cette étape assemble sans ouvrir l’application. Le même host et le même port devront être réutilisés pour le serveur et l’installation.

### 3. Créer le tunnel et lancer Rspeedy

Dans un terminal à la racine du dépôt :

```bash
adb reverse tcp:3000 tcp:3000
LYNX_DEV_SERVER_HOST=127.0.0.1 LYNX_DEV_SERVER_PORT=3000 pnpm dev
```

Laisser `pnpm dev` fonctionner. Le même host et le même port doivent être utilisés lors de la construction native.

### 4. Construire, installer et ouvrir le build debug

Dans un second terminal :

```bash
LYNX_DEV_SERVER_HOST=127.0.0.1 LYNX_DEV_SERVER_PORT=3000 pnpm run:android
```

Les variables sont nécessaires au moment du build : `BuildConfig.LYNX_DEV_SERVER_URL` est compilé dans l’application. Si le build a déjà été installé avec ces mêmes valeurs, il suffit d’ouvrir l’application :

```bash
adb shell am start -n com.example.sparkling.go/com.example.sparkling.go.SplashActivity
```

### 5. Vérifier le HMR

Modifier une valeur de texte dans `src/pages/main/` ou `src/pages/second/`. Rspeedy doit rebâtir la page; l’écran ouvert doit refléter la modification sans nouvelle commande de lancement. L’actualisation porte sur le code Lynx, pas sur Kotlin/Java.

Vérifications réseau utiles :

```bash
adb reverse --list
curl --fail --silent --show-error --max-time 5 --output /dev/null --write-out 'HTTP %{http_code}\n' http://127.0.0.1:3000/main.lynx.bundle
```

### 6. Vérifier le chemin d’erreur

Enlever momentanément le tunnel ou arrêter Rspeedy, puis ouvrir l’application. Le chargement initial debug doit échouer clairement; il ne doit pas afficher silencieusement le bundle intégré. Consulter :

```bash
adb logcat -s BuiltinTemplateProvider:E SparklingHmrResourceFetcher:E
```

Rétablir le tunnel et le serveur avant de rouvrir l’application.

## Décisions importantes

- **DevTool limité au debug :** `lynx-devtool` et `lynx-service-devtool` sont dans `debugImplementation`; service et extension ne sont enregistrés que lorsque `BuildConfig.DEBUG` est vrai.
- **Pas de seconde initialisation `LynxEnv` :** appeler manuellement `LynxEnv.init(this, null, null, null)` avant HybridKit peut initialiser Lynx sans le provider configuré. Laisser HybridKit fournir son `BuiltinTemplateProvider` et appliquer ses options de debug.
- **Échec explicite :** un host impossible à résoudre, une panne réseau, un statut HTTP non réussi ou un bundle vide fait échouer le callback du provider. Release suit séparément le chemin des assets.
- **Fetch de hot update limité à l’origine configurée :** l’extension résout les ressources par rapport à `LYNX_DEV_SERVER_URL` et refuse un autre schéma, hôte ou port; elle ne devient pas un proxy HTTP ouvert.
- **USB au lieu du LAN :** `adb reverse` rend le port Rspeedy de l’ordinateur accessible par `127.0.0.1` sur le téléphone. Cela évite les adresses variables du Wi-Fi et les règles de pare-feu LAN.

## Tests et preuves de validation

Commandes du dépôt :

```bash
pnpm test
cd android && ./gradlew :app:testDebugUnitTest :app:assembleDebug :app:assembleRelease
```

Les tests ciblés couvrent la résolution d’URL, le retour d’un bundle de développement valide, le serveur indisponible, le bundle vide/HTTP non réussi, la séparation debug/release et le refus d’une origine HMR différente. La validation appareil consiste à ouvrir Todo, modifier une page et constater la mise à jour sans redémarrer l’application.

Pour vérifier l’APK release et ses assets, lister le contenu de l’APK release produit et confirmer la présence des bundles embarqués; release ne dépend pas du tunnel USB.

Pendant cette implémentation, `pnpm test`, `:app:testDebugUnitTest`, `:app:assembleDebug` et `:app:assembleRelease` ont réussi. L’APK debug installé avec `127.0.0.1:3000` a affiché une modification de texte à chaud sans relancement; avec le tunnel coupé, Logcat a signalé la connexion refusée au lieu de charger un ancien bundle. L’APK release contient toujours `main.lynx.bundle` et `second.lynx.bundle`. Gradle a affiché des avertissements non bloquants sur la cible JVM Kapt/Java et une surcharge Lynx dépréciée.

## Dépannage

| Symptôme | Vérification | Action |
|---|---|---|
| Écran vide ou chargement en échec | `adb logcat -s BuiltinTemplateProvider:E` | Vérifier que Rspeedy répond et que le host/port sont identiques au build. |
| Bundle initial inaccessible | `curl --fail --silent --show-error --max-time 5 --output /dev/null --write-out 'HTTP %{http_code}\n' http://127.0.0.1:3000/main.lynx.bundle` | Démarrer `pnpm dev`, vérifier `.sparkling/lynx.config.ts` et `adb reverse`. |
| La page charge, mais une hot update échoue | `adb logcat -s SparklingHmrResourceFetcher:E` | Vérifier le WebSocket, les ressources hot update et l’origine configurée. |
| Le téléphone utilise le mauvais host | Vérifier les variables utilisées pour `pnpm run:android` | Reconstruire/réinstaller avec `127.0.0.1` (USB) ou l’adresse LAN choisie. |
| Le build release cherche Rspeedy | Vérifier le variant utilisé | Installer la variante release; elle utilise les assets intégrés. |

## Limites

Le support vise Android debug. Le hot reload de code natif, le portage iOS et le remplacement de HybridKit/Sparkling ne font pas partie de cette solution.