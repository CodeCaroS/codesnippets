import { createHash } from 'node:crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import type { PaginatedResponse, Snippet as SnippetDto, SnippetResponse, UpdateSnippetRequest } from '@codesnippets/shared';
import { CreateSnippetUseCase } from '../../application/use-cases/create-snippet.js';
import { UpdateSnippetUseCase } from '../../application/use-cases/update-snippet.js';
import { DeleteSnippetUseCase } from '../../application/use-cases/delete-snippet.js';
import { DuplicateSnippetUseCase } from '../../application/use-cases/duplicate-snippet.js';
import { ArchiveSnippetUseCase } from '../../application/use-cases/archive-snippet.js';
import { FavoriteSnippetUseCase } from '../../application/use-cases/favorite-snippet.js';
import { GetSnippetUseCase } from '../../application/use-cases/get-snippet.js';
import { ListSnippetsUseCase } from '../../application/use-cases/list-snippets.js';
import { validate } from '../middleware/validation.js';
import { asyncHandler } from '../middleware/async-handler.js';
import { toSnippetDto } from '../serializers/snippet.js';
import { createSnippetEtag } from '../etag.js';
import { ConflictError, PreconditionFailedError, ValidationError } from '../../application/errors.js';
import type { Snippet } from '../../domain/snippet.js';

const paramsSchema = z.object({
  id: z.string().min(1),
});

const mutationContextSchema = z.object({
  actorType: z.enum(['user', 'agent', 'system']),
  actorId: z.string().min(1),
  actorName: z.string().optional(),
  sourceApplication: z.enum(['codesnippets', 'personal-os']).optional(),
  agentRunId: z.string().optional(),
  threadId: z.string().optional(),
  reason: z.string().optional(),
});

const createSnippetSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  sourceUrl: z.string().trim().url().or(z.literal('')).optional(),
  html: z.string().optional(),
  css: z.string().optional(),
  javascript: z.string().optional(),
  tags: z.array(z.string()).optional(),
  category: z.string().optional(),
  mutationContext: mutationContextSchema.optional(),
});

const updateSnippetSchema = createSnippetSchema.partial().extend({
  favorite: z.boolean().optional(),
  archived: z.boolean().optional(),
}) satisfies z.ZodType<UpdateSnippetRequest>;

const querySchema = z.object({
  archived: z.preprocess((value) => value === undefined ? undefined : value === 'true', z.boolean().optional()),
  favorite: z.preprocess((value) => value === undefined ? undefined : value === 'true', z.boolean().optional()),
  category: z.string().optional(),
  tag: z.preprocess((value) => Array.isArray(value) ? value : value ? [value] : undefined, z.array(z.string()).optional()),
  sort: z.enum(['updatedAt', 'createdAt', 'title']).optional(),
  direction: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().positive().default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(50),
});

type IdempotencyEntry = { fingerprint: string; result: Promise<Snippet> };

export const createSnippetsRouter = (dependencies: {
  createSnippet: CreateSnippetUseCase;
  updateSnippet: UpdateSnippetUseCase;
  deleteSnippet: DeleteSnippetUseCase;
  duplicateSnippet: DuplicateSnippetUseCase;
  archiveSnippet: ArchiveSnippetUseCase;
  favoriteSnippet: FavoriteSnippetUseCase;
  getSnippet: GetSnippetUseCase;
  listSnippets: ListSnippetsUseCase;
  idempotencyStore?: Map<string, IdempotencyEntry>;
}): Router => {
  const router = Router();
  const getParamId = (value: string | string[]): string => (Array.isArray(value) ? value[0] ?? '' : value);
  const sendSnippet = (response: Response, snippet: Snippet, status = 200) => {
    response.setHeader('ETag', createSnippetEtag(snippet));
    response.status(status).json({ data: toSnippetDto(snippet) } satisfies SnippetResponse);
  };

  router.get('/', validate(querySchema, 'query'), asyncHandler(async (request, response) => {
      const query = querySchema.parse(request.query);
      const snippets = await dependencies.listSnippets.execute({
        archived: query.archived,
        favorite: query.favorite,
        category: query.category,
        tags: query.tag,
        sort: query.sort,
        direction: query.direction,
      });

      const payload: PaginatedResponse<SnippetDto> = {
        data: snippets.slice((query.page - 1) * query.pageSize, query.page * query.pageSize).map(toSnippetDto),
        total: snippets.length,
        page: query.page,
        pageSize: query.pageSize,
      };

      response.json(payload);
  }));

  router.get('/:id', validate(paramsSchema, 'params'), asyncHandler(async (request, response) => {
      const snippet = await dependencies.getSnippet.execute(getParamId(request.params.id));
      sendSnippet(response, snippet);
  }));

  router.post('/', validate(createSnippetSchema), asyncHandler(async (request, response) => {
      const input = request.body as z.infer<typeof createSnippetSchema>;
      const key = request.header('idempotency-key')?.trim();
      if (key && !/^[A-Za-z0-9._:-]{8,128}$/.test(key)) {
        throw new ValidationError('Invalid Idempotency-Key');
      }
      const fingerprint = createHash('sha256').update(JSON.stringify(input)).digest('hex');
      const existing = key ? dependencies.idempotencyStore?.get(key) : undefined;
      if (existing && existing.fingerprint !== fingerprint) {
        throw new ConflictError('Idempotency-Key was already used with a different request');
      }
      const result = existing?.result ?? dependencies.createSnippet.execute(input);
      if (key && !existing) dependencies.idempotencyStore?.set(key, { fingerprint, result });
      const snippet = await result.catch((error) => {
        if (key) dependencies.idempotencyStore?.delete(key);
        throw error;
      });
      if (existing) response.setHeader('Idempotency-Replayed', 'true');
      sendSnippet(response, snippet, 201);
  }));

  router.patch('/:id', validate(paramsSchema, 'params'), validate(updateSnippetSchema), asyncHandler(async (request, response) => {
      const id = getParamId(request.params.id);
      const current = await dependencies.getSnippet.execute(id);
      const suppliedEtag = request.header('if-match');
      if (suppliedEtag && suppliedEtag !== createSnippetEtag(current)) {
        throw new PreconditionFailedError('Snippet changed since it was loaded', {
          id,
          currentUpdatedAt: current.updatedAt.toISOString(),
        });
      }
      const snippet = await dependencies.updateSnippet.execute(
        id,
        request.body as z.infer<typeof updateSnippetSchema>,
        suppliedEtag ? current.updatedAt.toISOString() : undefined,
      );
      sendSnippet(response, snippet);
  }));

  router.delete('/:id', validate(paramsSchema, 'params'), asyncHandler(async (request, response) => {
      await dependencies.deleteSnippet.execute(getParamId(request.params.id));
      response.status(204).send();
  }));

  router.post('/:id/duplicate', validate(paramsSchema, 'params'), asyncHandler(async (request, response) => {
      const snippet = await dependencies.duplicateSnippet.execute(getParamId(request.params.id));
      sendSnippet(response, snippet, 201);
  }));

  router.post('/:id/archive', validate(paramsSchema, 'params'), asyncHandler(async (request, response) => {
      const snippet = await dependencies.archiveSnippet.execute(getParamId(request.params.id));
      sendSnippet(response, snippet);
  }));

  router.post('/:id/favorite', validate(paramsSchema, 'params'), asyncHandler(async (request, response) => {
      const snippet = await dependencies.favoriteSnippet.execute(getParamId(request.params.id));
      sendSnippet(response, snippet);
  }));

  return router;
};
