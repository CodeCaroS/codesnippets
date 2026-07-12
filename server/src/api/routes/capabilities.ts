import { Router } from 'express';
import type { CodeSnippetsCapabilities } from '@codesnippets/shared';
import { API_VERSION } from '../middleware/request-context.js';

export const createCapabilitiesRouter = (): Router => {
  const router = Router();
  router.get('/', (_request, response) => {
    response.json({
      apiVersion: API_VERSION,
      features: {
        create: true,
        update: true,
        delete: true,
        duplicate: true,
        archive: true,
        favorite: true,
        search: true,
        preview: true,
        import: true,
        export: true,
        sharing: false,
        revisions: false,
        multiFile: false,
        aiMetadata: true,
      },
      previewRuntimes: ['html', 'css', 'javascript'],
      maxSnippetSize: 1_000_000,
      maxPreviewSize: 1_000_000,
    } satisfies CodeSnippetsCapabilities);
  });
  return router;
};
