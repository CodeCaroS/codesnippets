const loopbackHosts = new Set(['127.0.0.1', 'localhost', '::1']);
const containerHost = '0.0.0.0';

export const isLoopbackHost = (host: string): boolean => loopbackHosts.has(host);

export const resolveLoopbackHost = (
  host = process.env.HOST ?? '127.0.0.1',
  containerNetworkingEnabled = process.env.ALLOW_NON_LOOPBACK_HOST === 'true',
): string => {
  if (!isLoopbackHost(host) && !(host === containerHost && containerNetworkingEnabled)) {
    throw new Error(`HOST must stay on loopback for this server. Received "${host}".`);
  }

  return host;
};
