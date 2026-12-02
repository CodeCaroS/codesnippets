import express, { Router } from 'express';
import type { ImportExportData } from '@codesnippets/shared';
import { ExportSnippetsUseCase } from '../../application/use-cases/export-snippets.js';
import { ImportSnippetsUseCase } from '../../application/use-cases/import-snippets.js';
import { validateBody } from '../middleware/validation.js';
import { backupSchema } from '../schemas.js';

export const createImportExportRouter = (
  importUseCase: ImportSnippetsUseCase,
  exportUseCase: ExportSnippetsUseCase,
): Router => {
  const router = Router();

  router.post('/import', express.json({ limit: '50mb' }), validateBody(backupSchema), async (request, response) => {
      const result = await importUseCase.execute(request.body as ImportExportData);
      response.status(201).json(result);
  });

  router.get('/export', async (_request, response) => {
      const payload = await exportUseCase.execute();
      response.json(payload);
  });

  return router;
};
