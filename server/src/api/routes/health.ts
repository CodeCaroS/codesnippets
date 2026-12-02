import { Router } from 'express';
import type { HealthResponse } from '@codesnippets/shared';
import { API_VERSION } from '../middleware/request-context.js';

export const createHealthRouter = ({
  version,
  isDatabaseConnected,
}: {
  version: string;
  isDatabaseConnected: () => boolean;
}): Router => {
  const router = Router();

  router.get('/', (_request, response) => {
    const connected = isDatabaseConnected();
    const body: HealthResponse = {
      status: connected ? 'ok' : 'degraded',
      version,
      database: connected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
      apiVersion: API_VERSION,
    };

    response.status(connected ? 200 : 503).json(body);
  });

  return router;
};
