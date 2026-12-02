import express, { Router } from 'express';
import { z } from 'zod';
import type { ImportExportData } from '@codesnippets/shared';
import { ExportSnippetsUseCase } from '../../application/use-cases/export-snippets.js';
import { ImportSnippetsUseCase } from '../../application/use-cases/import-snippets.js';
import { validateBody } from '../middleware/validation.js';
import { sourceUrlSchema } from '../schemas.js';

const snippetSchema = z.object({
  id: z.string().min(1).max(128),
  title: z.string().min(1),
  description: z.string(),
  sourceUrl: sourceUrlSchema.default(''),
  html: z.string(),
  css: z.string(),
  javascript: z.string(),
  tags: z.array(z.string()),
  category: z.string(),
  favorite: z.boolean(),
  archived: z.boolean(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});

const schema = z.object({
  snippets: z.array(snippetSchema),
  exportedAt: z.iso.datetime(),
  version: z.string().min(1),
});

export const createImportExportRouter = (
  importUseCase: ImportSnippetsUseCase,
  exportUseCase: ExportSnippetsUseCase,
): Router => {
  const router = Router();

  router.post('/import', express.json({ limit: '50mb' }), validateBody(schema), async (request, response) => {
      const result = await importUseCase.execute(request.body as ImportExportData);
      response.status(201).json(result);
  });

  router.get('/export', async (_request, response) => {
      const payload = await exportUseCase.execute();
      response.json(payload);
  });

  return router;
};
