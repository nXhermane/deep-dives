// @ts-nocheck
import { defineConfig } from '@lynx-js/rspeedy';
import { pluginQRCode } from '@lynx-js/qrcode-rsbuild-plugin';
import { pluginReactLynx } from '@lynx-js/react-rsbuild-plugin';
import type { AppConfig } from 'sparkling-app-cli';
import { fileURLToPath } from 'node:url';

const devServerHost = process.env.LYNX_DEV_SERVER_HOST || '10.0.2.2';
const devServerPort = Number(process.env.LYNX_DEV_SERVER_PORT || 3000);
const websocketTransport = fileURLToPath(
  new URL('./src/dev/WebSocketTransport.ts', import.meta.url)
);

const lynxConfig = defineConfig({
  source: {
    define: {
      __LYNX_DEV_SERVER_HOST__: JSON.stringify(devServerHost),
    },
    entry: {
      main: './src/pages/main/index.tsx',
      second: './src/pages/second/index.tsx',
    },
  },
  output: {
    assetPrefix: 'asset:///',
    filename: {
      bundle: '[name].lynx.bundle',
    },
  },
  dev: {
    client: {
      websocketTransport,
    },
    hmr: true,
    liveReload: true,
    assetPrefix: `http://${devServerHost}:${devServerPort}/`,
  },
  server: {
    host: '0.0.0.0',
    port: devServerPort,
    strictPort: true,
  },
  plugins: [
    pluginQRCode({
      schema(url: string): string {
        // We use `?fullscreen=true` to open the page in LynxExplorer in full screen mode
        return `${url}?fullscreen=true`;
      },
    }),
    pluginReactLynx(),
  ],
});

const config: AppConfig = {
  lynxConfig,
  appName: 'todo-app',
  platform: {
    android: {
      packageName: 'com.example.sparkling.go',
    },
    ios: {
      bundleIdentifier: 'com.example.sparkling.go',
    },
  },
  paths: {
    androidAssets: 'android/app/src/main/assets',
    iosAssets: 'ios/SparklingGo/SparklingGo/Resources/Assets',
  },
  appIcon: './resource/app_icon.png',
  router: {
    main: {
      path: './lynxPages/main',
    },
    second: {
      path: './lynxPages/second',
    },
  },
  plugin: [
    [
      'splash-screen',
      {
        backgroundColor: '#232323',
        image: './resource/app_icon.png',
        dark: {
          image: './resource/app_icon.png',
          backgroundColor: '#000000',
        },
        imageWidth: 200,
      },
    ],
  ],
};

export default config;
