# Rechargement de l’interface Lynx sur Android

Le build debug charge le bundle depuis Rspeedy et applique les modifications Lynx à chaud. Pour un téléphone physique, le parcours recommandé est `adb reverse` par USB : il évite le réseau local et ne demande pas d’ouvrir le port Rspeedy sur le Wi-Fi. Voir le [guide de démarrage USB](../docs/android-hmr-usb.md), la [résolution complète](../docs/android-hmr-resolution.md), les [concepts](../docs/lynx-hmr-concepts.md) et les [commandes ADB](../docs/android-adb-commands.md).

Si le serveur est indisponible ou renvoie un bundle invalide, le chargement debug échoue explicitement au lieu d’afficher silencieusement un ancien asset. Les builds release continuent d’utiliser les bundles intégrés à l’APK. Le trafic HTTP en clair n’est autorisé que pour debug.

## Téléphone physique via USB (recommandé)

Connectez et autorisez le téléphone avec le débogage USB actif. Dans un premier terminal, depuis la racine du projet, redirigez le port du téléphone vers l’ordinateur et démarrez Rspeedy :

```bash
adb reverse tcp:3000 tcp:3000
LYNX_DEV_SERVER_HOST=127.0.0.1 LYNX_DEV_SERVER_PORT=3000 pnpm dev
```

Laissez le serveur tourner. Dans un second terminal, avec les mêmes variables, construisez/installez le build debug et lancez l’application :

```bash
LYNX_DEV_SERVER_HOST=127.0.0.1 LYNX_DEV_SERVER_PORT=3000 pnpm run:android
```

`adb reverse` fait correspondre `127.0.0.1:3000` sur le téléphone au port `3000` de l’ordinateur. Pour les sessions suivantes, gardez le tunnel et `pnpm dev` actifs, puis ouvrez l’application; les modifications de `src/pages` s’appliquent sans reconstruire l’APK. Le changement de l’adresse ou du port nécessite de reconstruire/réinstaller le build debug.

## Émulateur Android

L’émulateur Android accède à l’ordinateur par `10.0.2.2`; démarrez le serveur et le build avec la même configuration :

```bash
LYNX_DEV_SERVER_HOST=10.0.2.2 LYNX_DEV_SERVER_PORT=3000 pnpm dev
```

Dans un autre terminal :

```bash
LYNX_DEV_SERVER_HOST=10.0.2.2 LYNX_DEV_SERVER_PORT=3000 pnpm run:android
```

## Téléphone physique via Wi-Fi (alternative)

Connectez le téléphone et l’ordinateur au même réseau, puis remplacez l’adresse ci-dessous par l’adresse IP locale de l’ordinateur dans les deux terminaux :

```bash
LYNX_DEV_SERVER_HOST=192.168.1.20 LYNX_DEV_SERVER_PORT=3000 pnpm dev
```

```bash
LYNX_DEV_SERVER_HOST=192.168.1.20 LYNX_DEV_SERVER_PORT=3000 pnpm run:android
```

Autorisez le port `3000` dans le pare-feu si nécessaire. Contrairement à la méthode USB, cette méthode dépend du réseau local.

## Diagnostic

Vérifiez que le tunnel existe avec `adb reverse --list`, que `pnpm dev` est actif et que l’URL/port utilisés au build correspondent à ceux du serveur. L’URL HTTP du bundle et l’hôte du WebSocket HMR sont tous deux dérivés de `LYNX_DEV_SERVER_HOST` et `LYNX_DEV_SERVER_PORT`.

```bash
curl --fail --silent --show-error --max-time 5 --output /dev/null --write-out 'HTTP %{http_code}\n' http://127.0.0.1:3000/main.lynx.bundle
adb logcat -s BuiltinTemplateProvider:E SparklingHmrResourceFetcher:E
```

Les erreurs HTTP, les connexions refusées et les bundles vides sont journalisés et ne déclenchent pas de fallback vers un ancien asset. Si le tunnel est bloqué, rétablissez-le avec `adb reverse tcp:3000 tcp:3000`; `adb reverse --remove tcp:3000` retire uniquement cette redirection.

Le HMR concerne le code Lynx. Une modification native Kotlin/Java nécessite toujours un nouveau build et une réinstallation.