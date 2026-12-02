import { Router } from 'express';
import { BuildPreviewDocumentUseCase } from '../../application/use-cases/build-preview-document.js';
import { validateBody } from '../middleware/validation.js';
import { runSchema } from '../schemas.js';

export const createRunnerRouter = (useCase: BuildPreviewDocumentUseCase): Router => {
  const router = Router();

  router.post('/', validateBody(runSchema), async (request, response) => {
    response.json(await useCase.execute(request.body));
  });

  return router;
};
