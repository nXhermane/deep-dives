# Démarrer le HMR Android par USB

Ce guide est le parcours recommandé pour tester Todo sur un téléphone Android connecté en USB. Il utilise `adb reverse` : le téléphone rejoint Rspeedy via le câble, sans dépendre du réseau local ni exposer le port de développement sur le Wi-Fi.

Pour comprendre l’implémentation, consulter aussi [la résolution complète](android-hmr-resolution.md), [les concepts Lynx/HMR](lynx-hmr-concepts.md) et [la référence ADB](android-adb-commands.md).

## Prérequis

- Android SDK/Platform Tools installés; le téléphone est connecté en USB et a autorisé le débogage USB de cet ordinateur.
- Les dépendances du projet sont installées avec `pnpm install --frozen-lockfile`.
- Le port Rspeedy par défaut est `3000`.
- Le build debug a été installé au moins une fois. Si le host ou le port change, le build doit être réinstallé avec les mêmes variables que Rspeedy.

Vérifier que `adb` voit le téléphone :

```bash
adb devices -l
```

Une ligne avec l’état `device` confirme la connexion autorisée. Si elle indique `unauthorized`, déverrouiller le téléphone et accepter l’invite de débogage USB; cette autorisation ne peut pas être contournée par les commandes ADB.

## Démarrage quotidien

Ouvrir deux terminaux à la racine du dépôt. Dans le premier, créer le tunnel USB et démarrer Rspeedy; laisser ce terminal ouvert :

```bash
adb reverse tcp:3000 tcp:3000
LYNX_DEV_SERVER_HOST=127.0.0.1 LYNX_DEV_SERVER_PORT=3000 pnpm dev
```

Dans le second terminal, installer/lancer le build debug avec le même host et le même port :

```bash
LYNX_DEV_SERVER_HOST=127.0.0.1 LYNX_DEV_SERVER_PORT=3000 pnpm run:android
```

`pnpm run:android` reconstruit et installe le host natif si nécessaire. Pour les sessions suivantes, quand le build est déjà installé, on peut simplement ouvrir l’application depuis Android ou avec :

```bash
adb shell am start -n com.example.sparkling.go/com.example.sparkling.go.SplashActivity
```

Après l’ouverture de Todo, modifier une page dans `src/pages/`. Rspeedy compile l’update et Lynx l’applique sans relancer l’application ni reconstruire l’APK. Le tunnel et `pnpm dev` doivent rester actifs.

## Première configuration ou changement de port

Le host et le port sont incorporés au build debug. Si l’APK a été construit avec une autre adresse (par exemple `10.0.2.2` pour un émulateur), le réinstaller avec la configuration USB. Le serveur doit être démarré avant d’ouvrir l’application pour que le chargement initial réussisse.

Pour utiliser un autre port, par exemple `3333`, utiliser la même valeur à chaque endroit :

```bash
adb reverse tcp:3333 tcp:3333
LYNX_DEV_SERVER_HOST=127.0.0.1 LYNX_DEV_SERVER_PORT=3333 pnpm dev
```

Dans un second terminal :

```bash
LYNX_DEV_SERVER_HOST=127.0.0.1 LYNX_DEV_SERVER_PORT=3333 pnpm run:android
```

Le port doit aussi correspondre au port réellement écouté par Rspeedy. Le changement de port exige une nouvelle installation du build debug.

## Vérifier et dépanner

Confirmer que le tunnel est actif :

```bash
adb reverse --list
```

Confirmer que Rspeedy sert le bundle depuis l’ordinateur :

```bash
curl --fail --silent --show-error --max-time 5 --output /dev/null --write-out 'HTTP %{http_code}\n' http://127.0.0.1:3000/main.lynx.bundle
```

Si le démarrage échoue, consulter les erreurs natives :

```bash
adb logcat -s BuiltinTemplateProvider:E SparklingHmrResourceFetcher:E
```

Une erreur réseau, une réponse HTTP invalide ou un bundle vide en debug est signalé; l’application ne remplace pas l’erreur par un ancien asset embarqué. Réparer le tunnel avec `adb reverse tcp:3000 tcp:3000`. Pour retirer seulement ce tunnel :

```bash
adb reverse --remove tcp:3000
```

Le build release utilise les bundles embarqués et ne nécessite pas Rspeedy. Le HMR ne recharge pas le code Kotlin/Java.