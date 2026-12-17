import { describe, expect, it } from 'vitest';
import { resolveHmrWebSocketUrl } from './hmrWebSocketUrl.js';

describe('resolveHmrWebSocketUrl', () => {
  it('replaces the wildcard host with the configured Android host', () => {
    expect(resolveHmrWebSocketUrl('ws://0.0.0.0:3000/rsbuild-hmr', '10.0.2.2')).toBe(
      'ws://10.0.2.2:3000/rsbuild-hmr'
    );
  });

  it('preserves a non-default development server port', () => {
    expect(resolveHmrWebSocketUrl('ws://0.0.0.0:4312/rsbuild-hmr', '192.168.1.20')).toBe(
      'ws://192.168.1.20:4312/rsbuild-hmr'
    );
  });

  it('keeps already reachable hosts unchanged', () => {
    expect(resolveHmrWebSocketUrl('ws://192.168.1.20:3000/rsbuild-hmr', '10.0.2.2')).toBe(
      'ws://192.168.1.20:3000/rsbuild-hmr'
    );
  });

  it('brackets an IPv6 host when replacing an IPv4 wildcard', () => {
    expect(resolveHmrWebSocketUrl('ws://0.0.0.0:3000/rsbuild-hmr', '2001:db8::1')).toBe(
      'ws://[2001:db8::1]:3000/rsbuild-hmr'
    );
  });
});
