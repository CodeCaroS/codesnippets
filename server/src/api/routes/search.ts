import { Router } from 'express';
import type { SearchSnippetsRequest, SearchSnippetsResponse } from '@codesnippets/shared';
import { SearchSnippetsUseCase } from '../../application/use-cases/search-snippets.js';
import { validateBody } from '../middleware/validation.js';
import { searchSchema } from '../schemas.js';
import { toSnippetDto } from '../serializers/snippet.js';

export const createSearchRouter = (useCase: SearchSnippetsUseCase): Router => {
  const router = Router();

  router.post('/', validateBody(searchSchema), async (request, response) => {
      const input = request.body as SearchSnippetsRequest & { page: number; pageSize: number };
      const { snippets, total } = await useCase.execute(input, {
        limit: input.pageSize,
        offset: (input.page - 1) * input.pageSize,
      });
      response.json({
        data: snippets.map(toSnippetDto),
        total,
        page: input.page,
        pageSize: input.pageSize,
      } satisfies SearchSnippetsResponse);
  });

  return router;
};
