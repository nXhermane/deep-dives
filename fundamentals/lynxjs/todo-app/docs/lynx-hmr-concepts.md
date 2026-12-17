# Concepts du hot reload Lynx sur Android

Ce document présente les composants et les échanges nécessaires pour comprendre pourquoi un serveur HMR doit fournir plus qu’un bundle initial.

## Lynx et les pages Todo

Lynx est le runtime d’interface utilisé pour rendre les pages de Todo. Les écrans sous `src/pages/` sont compilés en bundles que le runtime natif charge et affiche. Le code de page (Lynx/TypeScript) et le code hôte (Android Kotlin/Java) suivent des cycles différents : HMR met à jour le premier, mais pas le second.

## Rspeedy

Rspeedy est le serveur de développement et le bundler. Il compile le code, sert le bundle initial par HTTP et maintient un endpoint WebSocket pour signaler les changements. Dans ce projet, `pnpm dev` lance le serveur et `.sparkling/lynx.config.ts` configure la cible Lynx.

Deux variables déterminent l’adresse de développement :

- `LYNX_DEV_SERVER_HOST` : adresse atteignable depuis l’appareil Android.
- `LYNX_DEV_SERVER_PORT` : port HTTP/WebSocket de Rspeedy, `3000` par défaut.

Elles doivent être cohérentes entre le serveur et le build Android. Le Gradle Android intègre l’URL du bundle dans `BuildConfig`.

## Sparkling et HybridKit

Sparkling fournit le host Android Todo : les routes, les vues Lynx, les composants natifs et les providers. HybridKit initialise ce host. La solution garde cette architecture; elle ne remplace pas les vues Sparkling par un `LynxViewBuilder` autonome.

Le `BuiltinTemplateProvider` reste responsable du premier chargement. En debug, il demande le bundle HTTP et remonte une erreur si le serveur échoue; il ne masque plus cette erreur en lisant un asset ancien. En release, le provider lit les assets intégrés.

## DevTool et `LynxEnv`

Le DevTool Lynx fournit les capacités natives utilisées par le développement, notamment la connexion HMR. Son service est enregistré dans `LynxServiceCenter` uniquement en debug avant la création des vues.

`LynxEnv` porte la configuration du runtime Lynx. HybridKit doit l’initialiser avec le provider et la configuration Sparkling déjà sélectionnés. Une initialisation manuelle plus tôt avec des valeurs `null` peut bloquer le provider réel; il ne faut donc pas créer un second environnement avant HybridKit.

Les modules DevTool sont ajoutés au classpath `debugImplementation` afin de ne pas rendre leur activation nécessaire aux builds release.

## Les trois parties du HMR

```mermaid
sequenceDiagram
  participant App as Application Android
  participant P as BuiltinTemplateProvider
  participant R as Rspeedy HTTP
  participant W as Rspeedy WebSocket
  participant F as GenericResourceFetcher
  App->>P: demande le bundle initial
  P->>R: GET du bundle Lynx
  R-->>P: bundle initial
  W-->>App: notification d'update
  App->>F: demande le manifeste/chunk hot update
  F->>R: GET depuis l'origine Rspeedy autorisée
  R-->>F: ressource hot update
  F-->>App: données au runtime Lynx
```

### 1. Bundle initial HTTP

Le provider télécharge le bundle de la page. S’il reçoit une erreur HTTP, une panne de connexion ou une réponse vide, l’échec est signalé à Sparkling. C’est différent du comportement d’un asset statique intégré.

### 2. WebSocket HMR

Rspeedy annonce qu’une page a changé. Le transport personnalisé remplace un host générique comme `0.0.0.0` par `LYNX_DEV_SERVER_HOST`, en conservant le port et le chemin WebSocket. Un WebSocket connecté ne prouve pas à lui seul que le changement sera appliqué.

### 3. Ressources hot update

Le runtime Lynx demande ensuite les fichiers JSON ou JavaScript générés pour l’update. Le `LynxGenericResourceFetcher` ajouté via `ILynxTrailServiceExtension.parseLynxViewBuilder()` traite ces requêtes pour les vues Sparkling. Il n’accepte que la même origine configurée (schéma, host et port); les erreurs réseau et HTTP sont renvoyées au runtime et journalisées.

Cette séparation explique un symptôme fréquent : le bundle initial s’affiche et le WebSocket se connecte, mais les modifications ne s’appliquent pas si le fetcher des ressources HMR manque.

## Réseau Android : émulateur, USB et Wi-Fi

Les adresses se comprennent du point de vue du téléphone, pas de l’ordinateur :

| Configuration | Host dans le build | Chemin réseau |
|---|---|---|
| Émulateur Android | `10.0.2.2` | Adresse spéciale de l’émulateur vers l’ordinateur hôte. |
| Téléphone branché en USB | `127.0.0.1` | `adb reverse tcp:3000 tcp:3000` relie le loopback du téléphone au port de l’ordinateur. |
| Téléphone sur le même Wi-Fi | IP LAN de l’ordinateur | Connexion via le réseau local; pare-feu et isolation Wi-Fi peuvent la bloquer. |

Pour le téléphone physique, USB est le chemin recommandé : pas besoin d’une IP LAN fixe ni d’exposer le port Rspeedy au réseau.

## Debug, release et erreurs

- **Debug :** DevTool, fetcher HMR et trafic HTTP de développement activés; le serveur est obligatoire pour le chargement initial.
- **Release :** les pages embarquées sont chargées depuis les assets; HMR n’est pas utilisé.
- **Code natif :** Kotlin/Java nécessite un nouveau build et une réinstallation même si HMR Lynx fonctionne.
- **Logs :** `BuiltinTemplateProvider` signale l’échec du bundle initial; `SparklingHmrResourceFetcher` signale l’échec des ressources hot update.

Voir [la procédure USB](android-hmr-usb.md) et [les commandes ADB](android-adb-commands.md) pour les manipulations pratiques.