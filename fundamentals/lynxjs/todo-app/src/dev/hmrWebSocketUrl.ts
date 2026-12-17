const wildcardHostPattern = /^(wss?:\/\/)(?:0\.0\.0\.0|\[::\]|::)(?=[:/])/;

export function resolveHmrWebSocketUrl(url: string, host: string): string {
  const normalizedHost = host.trim().replace(/^\[|\]$/g, '');
  if (!normalizedHost) return url;

  const formattedHost = normalizedHost.includes(':') ? `[${normalizedHost}]` : normalizedHost;

  return url.replace(wildcardHostPattern, (_, protocol: string) => `${protocol}${formattedHost}`);
}
