import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from './server.js';

describe('API server', () => {
  it('creates, lists, updates, and previews snippets', async () => {
    const app = createApp({ databasePath: ':memory:' });

    const createResponse = await request(app)
      .post('/api/snippets')
      .send({
        title: 'Counter',
        html: '<button id="count">0</button>',
        javascript: 'console.log("ready")',
        tags: ['demo'],
        category: 'examples',
        sourceUrl: 'https://example.com/source',
      });

    expect(createResponse.status).toBe(201);
    expect(createResponse.body.data.title).toBe('Counter');
    expect(createResponse.body.data.sourceUrl).toBe('https://example.com/source');

    const snippetId = createResponse.body.data.id as string;

    const listResponse = await request(app).get('/api/snippets');
    expect(listResponse.status).toBe(200);
    expect(listResponse.body.total).toBe(1);
    expect(listResponse.body.data[0].sourceUrl).toBe('https://example.com/source');

    const favoriteResponse = await request(app).post(`/api/snippets/${snippetId}/favorite`);
    expect(favoriteResponse.status).toBe(200);
    expect(favoriteResponse.body.data.favorite).toBe(true);

    const runResponse = await request(app).post('/api/run').send({
      executionId: '6dce4941-5a76-45a8-a05d-0a0c7c9459c7',
      html: '<div>Hello</div>',
      css: 'body { color: red; }',
      javascript: 'console.log("hi")',
    });
    expect(runResponse.status).toBe(200);
    expect(runResponse.body.document).toContain('codesnippets-preview');
    expect(runResponse.body.document).toContain('executionId: "6dce4941-5a76-45a8-a05d-0a0c7c9459c7"');

    const exportResponse = await request(app).get('/api/export');
    expect(exportResponse.status).toBe(200);
    expect(exportResponse.body.snippets).toHaveLength(1);
    expect(exportResponse.body.snippets[0].sourceUrl).toBe('https://example.com/source');
  });

  it('returns not found errors in the expected format', async () => {
    const app = createApp({ databasePath: ':memory:' });

    const response = await request(app).get('/api/snippets/missing');

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('NOT_FOUND');
    expect(response.body.error.message).toBe('Snippet not found');
    expect(response.headers['x-request-id']).toBeTruthy();
    expect(response.body.error.requestId).toBe(response.headers['x-request-id']);
  });

  it('keeps legacy routes compatible while exposing v1 capabilities', async () => {
    const app = createApp({ databasePath: ':memory:' });

    const legacyHealth = await request(app).get('/api/health');
    const versionedHealth = await request(app).get('/api/v1/health');
    const capabilities = await request(app).get('/api/v1/capabilities');

    expect(legacyHealth.status).toBe(200);
    expect(versionedHealth.status).toBe(200);
    expect(versionedHealth.body.apiVersion).toBe('1');
    expect(capabilities.status).toBe(200);
    expect(capabilities.body.apiVersion).toBe('1');
    expect(capabilities.body.features.preview).toBe(true);
    expect(capabilities.body.features.sharing).toBe(false);
  });

  it('requires a configured bearer token for protected API operations', async () => {
    const token = 'codesnippets-test-token-123456789';
    const app = createApp({ databasePath: ':memory:', apiToken: token });

    const health = await request(app).get('/api/v1/health');
    const unauthorized = await request(app).get('/api/v1/snippets');
    const authorized = await request(app).get('/api/v1/snippets').set('Authorization', `Bearer ${token}`);

    expect(health.status).toBe(200);
    expect(unauthorized.status).toBe(401);
    expect(unauthorized.body.error.code).toBe('UNAUTHORIZED');
    expect(unauthorized.body.error.requestId).toBeTruthy();
    expect(authorized.status).toBe(200);
  });

  it('echoes valid request IDs and rejects stale snippet updates with 412', async () => {
    const app = createApp({ databasePath: ':memory:' });
    const created = await request(app)
      .post('/api/v1/snippets')
      .set('X-Request-ID', 'personal-os-run-123')
      .send({ title: 'Concurrency' });
    const id = created.body.data.id as string;
    const initialEtag = created.headers.etag as string;

    expect(created.headers['x-request-id']).toBe('personal-os-run-123');
    expect(initialEtag).toBeTruthy();

    const updated = await request(app)
      .patch(`/api/v1/snippets/${id}`)
      .set('If-Match', initialEtag)
      .send({ title: 'Updated once' });
    expect(updated.status).toBe(200);
    expect(updated.headers.etag).not.toBe(initialEtag);

    const stale = await request(app)
      .patch(`/api/v1/snippets/${id}`)
      .set('If-Match', initialEtag)
      .send({ title: 'Stale overwrite' });
    expect(stale.status).toBe(412);
    expect(stale.body.error.code).toBe('PRECONDITION_FAILED');

    const current = await request(app).get(`/api/v1/snippets/${id}`);
    expect(current.body.data.title).toBe('Updated once');
  });

  it('paginates list and search responses with a stable total', async () => {
    const app = createApp({ databasePath: ':memory:' });
    for (const title of ['Alpha', 'Beta', 'Gamma']) {
      await request(app).post('/api/v1/snippets').send({ title });
    }

    const list = await request(app).get('/api/v1/snippets?page=2&pageSize=1&sort=title&direction=asc');
    expect(list.status).toBe(200);
    expect(list.body).toMatchObject({ total: 3, page: 2, pageSize: 1 });
    expect(list.body.data.map((snippet: { title: string }) => snippet.title)).toEqual(['Beta']);

    const search = await request(app).post('/api/v1/search').send({ text: 'a', page: 2, pageSize: 1, sort: 'title', direction: 'asc' });
    expect(search.status).toBe(200);
    expect(search.body).toMatchObject({ total: 3, page: 2, pageSize: 1 });
    expect(search.body.data).toHaveLength(1);
  });

  it('replays idempotent creates and rejects key reuse with a different payload', async () => {
    const app = createApp({ databasePath: ':memory:' });
    const first = await request(app).post('/api/v1/snippets').set('Idempotency-Key', 'create-retry-123').send({ title: 'Once' });
    const replay = await request(app).post('/api/v1/snippets').set('Idempotency-Key', 'create-retry-123').send({ title: 'Once' });
    const conflict = await request(app).post('/api/v1/snippets').set('Idempotency-Key', 'create-retry-123').send({ title: 'Different' });
    const list = await request(app).get('/api/v1/snippets');

    expect(replay.status).toBe(201);
    expect(replay.body.data.id).toBe(first.body.data.id);
    expect(replay.headers['idempotency-replayed']).toBe('true');
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('CONFLICT');
    expect(list.body.total).toBe(1);
  });

  it('returns standard rate-limit headers and a typed 429 response', async () => {
    const app = createApp({ databasePath: ':memory:', rateLimit: { max: 1, windowMs: 60_000 } });
    const first = await request(app).get('/api/v1/health');
    const limited = await request(app).get('/api/v1/health');

    expect(first.headers['ratelimit-limit']).toBe('1');
    expect(limited.status).toBe(429);
    expect(limited.headers['retry-after']).toBeTruthy();
    expect(limited.body.error.code).toBe('RATE_LIMITED');
  });

  it('matches the consumed contract across snippet and collection endpoints', async () => {
    const app = createApp({ databasePath: ':memory:' });
    const created = await request(app).post('/api/v1/snippets').send({
      title: 'Contract fixture',
      category: 'contract-tests',
      tags: ['api', 'contract'],
      html: '<main>fixture</main>',
    });
    const id = created.body.data.id as string;

    const get = await request(app).get(`/api/v1/snippets/${id}`);
    expect(get.status).toBe(200);
    expect(get.headers.etag).toBeTruthy();
    expect(get.body.data).toMatchObject({ id, title: 'Contract fixture', tags: ['api', 'contract'] });

    const duplicate = await request(app).post(`/api/v1/snippets/${id}/duplicate`);
    expect(duplicate.status).toBe(201);
    expect(duplicate.body.data.id).not.toBe(id);

    const archived = await request(app).post(`/api/v1/snippets/${id}/archive`);
    expect(archived.status).toBe(200);
    expect(archived.body.data.archived).toBe(true);

    const favorite = await request(app).post(`/api/v1/snippets/${id}/favorite`);
    expect(favorite.status).toBe(200);
    expect(favorite.body.data.favorite).toBe(true);

    const search = await request(app).post('/api/v1/search').send({ text: 'fixture', archived: true });
    expect(search.status).toBe(200);
    expect(search.body.data.some((snippet: { id: string }) => snippet.id === id)).toBe(true);

    const tags = await request(app).get('/api/v1/tags');
    expect(tags.status).toBe(200);
    expect(tags.body.data.map((tag: { name: string }) => tag.name)).toContain('api');

    const categories = await request(app).get('/api/v1/categories');
    expect(categories.status).toBe(200);
    expect(categories.body.data).toContainEqual({ id: 'contract-tests', name: 'contract-tests' });

    const deleted = await request(app).delete(`/api/v1/snippets/${id}`);
    expect(deleted.status).toBe(204);
    expect((await request(app).get(`/api/v1/snippets/${id}`)).status).toBe(404);

    const invalid = await request(app).post('/api/v1/snippets').send({ title: '' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error).toMatchObject({ code: 'VALIDATION_ERROR', message: 'Request validation failed' });
    expect(invalid.body.error.requestId).toBeTruthy();
  });
});
