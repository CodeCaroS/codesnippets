import { Router } from 'express';
import { TagRepository } from '../../domain/tag-repository.js';

export const createTagsRouter = (repository: TagRepository): Router => {
  const router = Router();

  router.get('/', async (_request, response) => {
      const tags = await repository.listAll();
      response.json({ data: tags, total: tags.length });
  });

  return router;
};
