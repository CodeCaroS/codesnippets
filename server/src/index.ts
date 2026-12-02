import { createApp } from './api/server.js';
import { loadConfig } from './config/config.js';
import { isLoopbackHost } from './config/host-policy.js';
import { createDatabase } from './infrastructure/database/database.js';

const config = loadConfig();
const database = createDatabase(config.databasePath);
const app = createApp({
  database,
  version: config.version,
  apiToken: config.apiToken,
  allowedHosts: config.allowedHosts,
  allowedOrigins: config.allowedOrigins,
});

if (!isLoopbackHost(config.host) && !config.apiToken) {
  console.warn('Listening beyond loopback without CODESNIPPETS_API_TOKEN: every peer on this network can read and change snippets.');
}

const server = app.listen(config.port, config.host, (error?: Error) => {
  if (error) throw error;
  console.log(`CodeSnippets server listening on http://${config.host}:${config.port}`);
});

const shutdown = (): void => {
  const forceExit = setTimeout(() => process.exit(1), 5_000);
  forceExit.unref();
  server.close(() => {
    database.close();
    process.exit(0);
  });
  server.closeIdleConnections();
};

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
