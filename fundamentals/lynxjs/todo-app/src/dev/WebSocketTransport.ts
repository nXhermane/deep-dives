import WebSocket from '@lynx-js/websocket';
import { resolveHmrWebSocketUrl } from './hmrWebSocketUrl.js';

declare const __LYNX_DEV_SERVER_HOST__: string;

export default class DevServerWebSocket extends WebSocket {
  constructor(url: string, protocols?: string | string[]) {
    super(resolveHmrWebSocketUrl(url, __LYNX_DEV_SERVER_HOST__), protocols);
  }
}
