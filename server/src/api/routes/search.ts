import { Router } from 'express';
import { z } from 'zod';
import type { SearchSnippetsRequest, SearchSnippetsResponse } from '@codesnippets/shared';
import { SearchSnippetsUseCase } from '../../application/use-cases/search-snippets.js';
import { validateBody } from '../middleware/validation.js';
import { tagsSchema } from '../schemas.js';
import { toSnippetDto } from '../serializers/snippet.js';

const schema = z.object({
  text: z.string().max(500).optional(),
  tags: tagsSchema.optional(),
  category: z.string().optional(),
  favorite: z.boolean().optional(),
  archived: z.boolean().optional(),
  sort: z.enum(['updatedAt', 'createdAt', 'title']).optional(),
  direction: z.enum(['asc', 'desc']).optional(),
  page: z.number().int().positive().max(1_000_000).default(1),
  pageSize: z.number().int().positive().max(100).default(50),
}) satisfies z.ZodType<SearchSnippetsRequest>;

export const createSearchRouter = (useCase: SearchSnippetsUseCase): Router => {
  const router = Router();

  router.post('/', validateBody(schema), async (request, response) => {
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
