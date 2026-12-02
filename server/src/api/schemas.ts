import { z } from 'zod';
import type { SearchSnippetsRequest, UpdateSnippetRequest } from '@codesnippets/shared';

const isHttpUrl = (value: string): boolean => {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

/** Empty, or an http(s) URL. Rejects javascript:, data: and other schemes a client could render as a link. */
const sourceUrlSchema = z.string().trim().max(2_048)
  .refine((value) => value === '' || isHttpUrl(value), 'Must be an http(s) URL');

const titleSchema = z.string().trim().min(1).max(500);
const descriptionSchema = z.string().max(20_000);
const categorySchema = z.string().max(200);
const tagsSchema = z.array(z.string().max(100)).max(100);

const mutationContextSchema = z.object({
  actorType: z.enum(['user', 'agent', 'system']),
  actorId: z.string().min(1),
  actorName: z.string().optional(),
  sourceApplication: z.enum(['codesnippets', 'personal-os']).optional(),
  agentRunId: z.string().optional(),
  threadId: z.string().optional(),
  reason: z.string().optional(),
});

export const createSnippetSchema = z.object({
  title: titleSchema,
  description: descriptionSchema.optional(),
  sourceUrl: sourceUrlSchema.optional(),
  html: z.string().optional(),
  css: z.string().optional(),
  javascript: z.string().optional(),
  tags: tagsSchema.optional(),
  category: categorySchema.optional(),
  mutationContext: mutationContextSchema.optional(),
});

export const updateSnippetSchema = createSnippetSchema.partial().extend({
  favorite: z.boolean().optional(),
  archived: z.boolean().optional(),
}) satisfies z.ZodType<UpdateSnippetRequest>;

export const listQuerySchema = z.object({
  archived: z.preprocess((value) => value === undefined ? undefined : value === 'true', z.boolean().optional()),
  favorite: z.preprocess((value) => value === undefined ? undefined : value === 'true', z.boolean().optional()),
  category: z.string().optional(),
  tag: z.preprocess((value) => Array.isArray(value) ? value : value ? [value] : undefined, z.array(z.string()).optional()),
  sort: z.enum(['updatedAt', 'createdAt', 'title']).optional(),
  direction: z.enum(['asc', 'desc']).optional(),
  page: z.coerce.number().int().positive().max(1_000_000).default(1),
  pageSize: z.coerce.number().int().positive().max(100).default(50),
});

export const searchSchema = z.object({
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

export const runSchema = z.object({
  executionId: z.uuid(),
  html: z.string().default(''),
  css: z.string().default(''),
  javascript: z.string().default(''),
});

export const snippetSchema = z.object({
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

export const backupSchema = z.object({
  snippets: z.array(snippetSchema),
  exportedAt: z.iso.datetime(),
  version: z.string().min(1),
});
