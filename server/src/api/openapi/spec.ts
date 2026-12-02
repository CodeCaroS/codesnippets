import { z } from 'zod';
import {
  backupSchema,
  createSnippetSchema,
  listQuerySchema,
  runSchema,
  searchSchema,
  snippetSchema,
  updateSnippetSchema,
} from '../schemas.js';

type JsonSchema = Record<string, unknown>;

// Generated from the schemas that validate requests, so documentation and behavior cannot drift apart.
const toJsonSchema = (schema: z.ZodType, io: 'input' | 'output' = 'input'): JsonSchema => {
  const { $schema: _dialect, ...jsonSchema } = z.toJSONSchema(schema, { io }) as JsonSchema;
  return jsonSchema;
};

const ref = (name: string): JsonSchema => ({ $ref: `#/components/schemas/${name}` });
const json = (schema: JsonSchema): JsonSchema => ({ 'application/json': { schema } });
const body = (name: string): JsonSchema => ({ required: true, content: json(ref(name)) });
const ok = (description: string, name: string): JsonSchema => ({ description, content: json(ref(name)) });
const problem = (description: string): JsonSchema => ({ description, content: json(ref('Error')) });
const snippetResult = (description: string): JsonSchema => ({
  ...ok(description, 'SnippetResponse'),
  headers: { ETag: { description: 'Version tag for If-Match', schema: { type: 'string' } } },
});

const header = (name: string, description: string, pattern?: string): JsonSchema => ({
  name,
  in: 'header',
  required: false,
  description,
  schema: pattern ? { type: 'string', pattern } : { type: 'string' },
});

const idParameter = { name: 'id', in: 'path', required: true, schema: { type: 'string', minLength: 1 } };

const queryParameters = Object.entries(toJsonSchema(listQuerySchema, 'output').properties as Record<string, JsonSchema>)
  .map(([name, schema]) => ({ name, in: 'query', required: false, schema }));

const publicErrors = { 403: problem('Host or origin not allowed'), 429: problem('Rate limit exceeded, see Retry-After') };
const errors = { 401: problem('Missing or invalid bearer token'), ...publicErrors };
const invalid = { 400: problem('Invalid request'), 413: problem('Request body too large') };
const missing = { 404: problem('Snippet not found') };

const object = (properties: JsonSchema): JsonSchema => ({ type: 'object', properties, required: Object.keys(properties) });
const list = (item: JsonSchema): JsonSchema => ({ type: 'array', items: item });
const text = { type: 'string' };
const integer = { type: 'integer' };
const flag = { type: 'boolean' };

const schemas: Record<string, JsonSchema> = {
  Snippet: toJsonSchema(snippetSchema, 'output'),
  CreateSnippet: toJsonSchema(createSnippetSchema),
  UpdateSnippet: toJsonSchema(updateSnippetSchema),
  SearchRequest: toJsonSchema(searchSchema),
  Backup: toJsonSchema(backupSchema),
  RunRequest: toJsonSchema(runSchema),
  SnippetResponse: object({ data: ref('Snippet') }),
  SnippetPage: object({ data: list(ref('Snippet')), total: integer, page: integer, pageSize: integer }),
  NamedCollection: object({ data: list(object({ id: text, name: text })), total: integer }),
  ImportResult: object({ imported: integer }),
  PreviewDocument: object({ document: text }),
  Health: object({
    status: { enum: ['ok', 'degraded'] },
    version: text,
    database: { enum: ['connected', 'disconnected'] },
    timestamp: { type: 'string', format: 'date-time' },
    apiVersion: text,
  }),
  Capabilities: object({
    apiVersion: text,
    features: { type: 'object', additionalProperties: flag },
    previewRuntimes: list(text),
    maxSnippetSize: integer,
    maxPreviewSize: integer,
  }),
  Error: object({
    error: {
      type: 'object',
      properties: { code: text, message: text, details: { type: 'object' }, requestId: text },
      required: ['code', 'message'],
    },
  }),
};

const operation = (operationId: string, summary: string, responses: JsonSchema, extra: JsonSchema = {}): JsonSchema => ({
  operationId,
  summary,
  ...extra,
  responses: { ...responses, ...errors },
});

const publicOperation = (operationId: string, summary: string, responses: JsonSchema): JsonSchema => ({
  operationId,
  summary,
  security: [],
  responses: { ...responses, ...publicErrors },
});

const snippetAction = (operationId: string, summary: string, status = 200): JsonSchema =>
  operation(operationId, summary, { [status]: snippetResult('Resulting snippet'), ...missing }, { parameters: [idParameter] });

export const openApiSpec = {
  openapi: '3.1.0',
  info: {
    title: 'CodeSnippets API',
    version: '1',
    description: 'Local snippet library. Routes are also served without the version under /api for compatibility. Authentication applies only when the server has a token configured.',
  },
  servers: [{ url: '/api/v1' }],
  security: [{ bearerAuth: [] }, {}],
  paths: {
    '/health': {
      get: publicOperation('getHealth', 'Check server and database', {
        200: ok('Service is healthy', 'Health'),
        503: ok('Database is unavailable', 'Health'),
      }),
    },
    '/capabilities': { get: publicOperation('getCapabilities', 'Discover features and limits', { 200: ok('Capabilities', 'Capabilities') }) },
    '/docs': { get: publicOperation('getDocs', 'Read this document', { 200: { description: 'OpenAPI document', content: json({ type: 'object' }) } }) },
    '/snippets': {
      get: operation('listSnippets', 'List snippets', { 200: ok('One page of snippets', 'SnippetPage'), 400: invalid[400] }, { parameters: queryParameters }),
      post: operation('createSnippet', 'Create a snippet', {
        201: snippetResult('Created, or replayed with Idempotency-Replayed: true'),
        409: problem('Idempotency-Key reused with a different request'),
        ...invalid,
      }, {
        parameters: [header('Idempotency-Key', 'Replays the first result for 24 hours or until restart', '^[A-Za-z0-9._:-]{8,128}$')],
        requestBody: body('CreateSnippet'),
      }),
    },
    '/snippets/{id}': {
      get: snippetAction('getSnippet', 'Read a snippet'),
      patch: operation('updateSnippet', 'Update code or metadata', {
        200: snippetResult('Updated snippet'),
        412: problem('Snippet changed since the supplied ETag'),
        ...invalid,
        ...missing,
      }, { parameters: [idParameter, header('If-Match', 'ETag of the version being edited')], requestBody: body('UpdateSnippet') }),
      delete: operation('deleteSnippet', 'Delete a snippet', { 204: { description: 'Deleted' }, ...missing }, { parameters: [idParameter] }),
    },
    '/snippets/{id}/duplicate': { post: snippetAction('duplicateSnippet', 'Duplicate a snippet', 201) },
    '/snippets/{id}/archive': { post: snippetAction('toggleArchive', 'Toggle archive state') },
    '/snippets/{id}/favorite': { post: snippetAction('toggleFavorite', 'Toggle favorite state') },
    '/search': {
      post: operation('searchSnippets', 'Search snippets', { 200: ok('One page of matches', 'SnippetPage'), ...invalid }, { requestBody: body('SearchRequest') }),
    },
    '/tags': { get: operation('listTags', 'List tags', { 200: ok('All tags', 'NamedCollection') }) },
    '/categories': { get: operation('listCategories', 'List categories', { 200: ok('All categories', 'NamedCollection') }) },
    '/export': { get: operation('exportLibrary', 'Export the library', { 200: ok('Complete backup', 'Backup') }) },
    '/import': {
      post: operation('importLibrary', 'Import a backup atomically, replacing snippets with the same ID', {
        201: ok('Number of imported snippets', 'ImportResult'),
        ...invalid,
      }, { requestBody: body('Backup') }),
    },
    '/run': {
      post: operation('buildPreview', 'Build a sandboxed preview document', { 200: ok('HTML document', 'PreviewDocument'), ...invalid }, { requestBody: body('RunRequest') }),
    },
  },
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer' } }, schemas },
};
