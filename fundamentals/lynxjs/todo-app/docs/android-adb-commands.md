# Commandes ADB pour piloter et diagnostiquer Todo

Cette référence rassemble les commandes de téléphone utilisées pour le test HMR et les commandes utiles pour les prochaines sessions. Les exemples ciblent uniquement un téléphone Android de développement connecté et autorisé par USB. ADB ne contourne ni l’autorisation de débogage ni l’écran de verrouillage.

## Connexion et choix du téléphone

### Lister les appareils

```bash
adb devices -l
```

- `devices` affiche les appareils ADB connectés.
- `-l` ajoute les détails (modèle, transport, identifiant).
- L’état doit être `device`. `unauthorized` signifie qu’il faut accepter l’invite de débogage sur l’écran.

Si plusieurs téléphones sont connectés, ajouter `-s SERIAL` avant `shell` ou toute autre sous-commande :

```bash
adb -s SERIAL shell am start -n com.example.sparkling.go/com.example.sparkling.go.SplashActivity
```

`SERIAL` est la valeur affichée par `adb devices -l`; `-s` évite d’envoyer la commande au mauvais appareil.

## Tunnel USB vers Rspeedy

### Créer la redirection

```bash
adb reverse tcp:3000 tcp:3000
```

`reverse` redirige un port du téléphone vers l’ordinateur par USB. Le premier `tcp:3000` est le port local Android; le second `tcp:3000` est le port côté ordinateur. Ainsi, l’appareil peut joindre Rspeedy par `127.0.0.1:3000` sans passer par le LAN.

### Vérifier les redirections

```bash
adb reverse --list
```

`--list` affiche les tunnels actifs. Le résultat attendu comprend `tcp:3000 tcp:3000`.

### Retirer une redirection précise

```bash
adb reverse --remove tcp:3000
```

`--remove` supprime uniquement la redirection du port appareil `3000`. Recréer le tunnel avec la commande `adb reverse tcp:3000 tcp:3000`.

### Démarrer le serveur et construire l’application

Dans un terminal à la racine du projet :

```bash
LYNX_DEV_SERVER_HOST=127.0.0.1 LYNX_DEV_SERVER_PORT=3000 pnpm dev
```

Dans un deuxième terminal :

```bash
LYNX_DEV_SERVER_HOST=127.0.0.1 LYNX_DEV_SERVER_PORT=3000 pnpm run:android
```

Les affectations avant la commande définissent les variables pour ce processus seulement. Les deux commandes doivent employer le même host/port; les variables fournies à `pnpm run:android` sont intégrées au build.

Pour installer depuis Gradle dans le sous-dossier `android` :

```bash
LYNX_DEV_SERVER_HOST=127.0.0.1 LYNX_DEV_SERVER_PORT=3000 ./gradlew :app:installDebug
```

`installDebug` compile et installe le variant debug sur le téléphone connecté. Cette commande a été utilisée pour installer l’APK final avec la configuration USB.

## Ouvrir ou inspecter le processus Android

### Lancer l’activité Todo

```bash
adb shell am start -n com.example.sparkling.go/com.example.sparkling.go.SplashActivity
```

- `shell` exécute une commande Android sur le téléphone.
- `am start` demande au gestionnaire Android de démarrer une activité.
- `-n` désigne le composant complet `package/classe`.
- Cette commande ouvre l’application sans toucher l’écran.

Une autre façon de demander le lancement via le package (utile si le nom de l’activité change) est :

```bash
adb shell monkey -p com.example.sparkling.go 1
```

`monkey` génère des événements Android; `-p` limite le package cible et `1` est le nombre d’événements. Préférer `am start -n` quand on connaît l’activité, car c’est plus déterministe. Cette variante est une commande de référence; le test final a utilisé `am start`.

### Arrêter l’application avant une relance

```bash
adb shell am force-stop com.example.sparkling.go
```

`force-stop` termine le processus de l’application sans effacer ses données. Cette commande est utile pour vérifier un chargement initial après avoir coupé Rspeedy; elle ne simule pas HMR et n’a pas été nécessaire pour constater la mise à jour à chaud.

### Vérifier si le processus existe

```bash
adb shell pidof com.example.sparkling.go
```

`pidof` affiche le PID du processus s’il tourne. Une sortie vide/non-zéro indique qu’il n’est pas actuellement actif; cela ne donne pas la cause d’un éventuel arrêt.

## Logs Android

### Capturer les erreurs pertinentes puis quitter

```bash
adb logcat -d -t 1000 -s BuiltinTemplateProvider:E SparklingHmrResourceFetcher:E LynxResourceLoader:I LynxRuntime:E
```

- `logcat` lit le journal Android.
- `-d` vide les entrées demandées vers la sortie puis termine; sans `-d`, le suivi reste actif.
- `-t 1000` limite la sortie aux 1000 dernières entrées.
- `-s` filtre par tags et priorités. `E` = erreurs, `I` = informations.
- `BuiltinTemplateProvider` couvre le bundle initial; `SparklingHmrResourceFetcher` couvre les ressources HMR; `LynxResourceLoader` et `LynxRuntime` aident à diagnostiquer le runtime.

Pour suivre en direct les erreurs réseau :

```bash
adb logcat -s BuiltinTemplateProvider:E SparklingHmrResourceFetcher:E
```

Arrêter le suivi avec `Ctrl+C` dans le terminal. Cette commande ne modifie pas l’application.

## Captures d’écran

### Enregistrer une capture PNG sur l’ordinateur

```bash
adb exec-out screencap -p > todo-android.png
```

- `exec-out` exécute la commande côté appareil et transfère directement les octets vers l’ordinateur.
- `screencap` capture l’écran Android; `-p` encode le résultat en PNG.
- `>` écrit le flux dans le fichier local `todo-android.png`; choisir le chemin de destination voulu.

La capture utilisée pour vérifier l’update HMR a été prise ainsi, puis ouverte pour confirmer que le texte changé apparaissait sur l’écran.

## Contrôles d’écran utiles (non nécessaires au test HMR)

Ces commandes simulent des actions tactiles après que l’appareil a été connecté et autorisé. Elles n’ont pas été nécessaires pour valider le HMR; ne les envoyer qu’à un appareil de test maîtrisé.

```bash
adb shell input tap 360 900
adb shell input swipe 360 1000 360 300 500
adb shell input keyevent KEYCODE_BACK
adb shell input text 'hello%sworld'
```

- `input tap X Y` tape à la position écran `(X, Y)` en pixels.
- `input swipe X1 Y1 X2 Y2 DURATION_MS` glisse entre deux positions; `500` représente 500 ms.
- `input keyevent KEYCODE_BACK` envoie la touche Retour Android.
- `input text` écrit une chaîne; `%s` représente un espace dans cet outil.
- Les coordonnées dépendent de la résolution/orientation du téléphone. Ces actions ne déverrouillent pas un appareil protégé.

## Commandes de vérification réseau

Pour confirmer que Rspeedy sert le bundle depuis l’ordinateur :

```bash
curl --fail --silent --show-error --max-time 5 --output /dev/null --write-out 'HTTP %{http_code}\n' http://127.0.0.1:3000/main.lynx.bundle
```

`--fail` renvoie un statut d’échec pour une réponse HTTP 4xx/5xx; `--silent --show-error` supprime la barre de progression mais garde les erreurs, `--max-time 5` limite l’attente, `--output /dev/null` jette le bundle binaire et `--write-out` affiche seulement le statut HTTP. Cette vérification teste le serveur côté ordinateur; `adb reverse --list` confirme séparément le tunnel USB.

Pour plus de contexte sur l’ordre de démarrage et le HMR, voir [android-hmr-usb.md](android-hmr-usb.md) et [android-hmr-resolution.md](android-hmr-resolution.md).