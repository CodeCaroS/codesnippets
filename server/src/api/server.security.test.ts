import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createDatabase } from '../infrastructure/database/database.js';
import { createApp } from './server.js';

const createTestApp = (options: Parameters<typeof createApp>[0] = {}) => createApp({ databasePath: ':memory:', ...options });

const backupSnippet = (overrides: Record<string, unknown> = {}) => ({
  id: 'backup-1',
  title: 'Backup',
  description: '',
  sourceUrl: '',
  html: '',
  css: '',
  javascript: '',
  tags: ['backup'],
  category: '',
  favorite: false,
  archived: false,
  createdAt: '2026-07-09T10:00:00.000Z',
  updatedAt: '2026-07-09T10:00:00.000Z',
  ...overrides,
});

const backup = (snippets: unknown[]) => ({ version: '0.1.0', exportedAt: '2026-07-09T10:00:00.000Z', snippets });

describe('request guard', () => {
  it('rejects unknown Host headers (DNS rebinding)', async () => {
    const response = await request(createTestApp()).get('/api/v1/export').set('Host', 'attacker.example:3001');

    expect(response.status).toBe(403);
    expect(response.body.error).toMatchObject({ code: 'FORBIDDEN' });
    expect(response.body.error.requestId).toBeTruthy();
  });

  it('accepts configured service host names', async () => {
    const app = createTestApp({ allowedHosts: ['codesnippets-server'] });
    const response = await request(app).get('/api/v1/health').set('Host', 'codesnippets-server:3001');

    expect(response.status).toBe(200);
  });

  it.each(['https://attacker.example', 'http://localhost:9999', 'null'])('rejects state changes from origin %s', async (origin) => {
    const app = createTestApp();
    const created = await request(app).post('/api/v1/snippets').send({ title: 'Target' });
    const path = `/api/v1/snippets/${created.body.data.id}`;
    const response = await request(app).post(`${path}/archive`).set('Origin', origin);

    expect(response.status).toBe(403);
    expect((await request(app).get(path)).body.data.archived).toBe(false);
  });

  it('accepts the local client origin and same-origin requests', async () => {
    const app = createTestApp();
    const client = await request(app).get('/api/v1/snippets').set('Origin', 'http://localhost:5173').set('Sec-Fetch-Site', 'cross-site');
    const proxied = await request(app).get('/api/v1/snippets').set('Host', 'localhost:8080').set('Origin', 'http://localhost:8080');

    expect(client.status).toBe(200);
    expect(client.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(proxied.status).toBe(200);
  });

  it('rejects cross-site browser requests without an Origin header', async () => {
    const response = await request(createTestApp()).get('/api/v1/export').set('Sec-Fetch-Site', 'cross-site');

    expect(response.status).toBe(403);
  });
});

describe('health', () => {
  it('reports 503 when the database is unavailable', async () => {
    const database = createDatabase(':memory:');
    const app = createApp({ database });
    database.close();
    const response = await request(app).get('/api/v1/health');

    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({ status: 'degraded', database: 'disconnected' });
  });
});

describe('input boundaries', () => {
  it('returns typed client errors for malformed and oversized bodies', async () => {
    const app = createTestApp();
    const malformed = await request(app).post('/api/v1/snippets').set('Content-Type', 'application/json').send('{"title":');
    const oversized = await request(app).post('/api/v1/snippets').send({ title: 'Big', html: 'x'.repeat(1_100_000) });

    expect(malformed.status).toBe(400);
    expect(malformed.body.error.code).toBe('BAD_REQUEST');
    expect(oversized.status).toBe(413);
    expect(oversized.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('authenticates before parsing the request body', async () => {
    const app = createTestApp({ apiToken: 'codesnippets-test-token-123456789' });
    const response = await request(app).post('/api/v1/import').set('Content-Type', 'application/json').send('{"broken":');

    expect(response.status).toBe(401);
  });

  it('rejects script URLs on create and import', async () => {
    const app = createTestApp();
    const create = await request(app).post('/api/v1/snippets').send({ title: 'Link', sourceUrl: 'javascript:alert(1)' });
    const imported = await request(app).post('/api/v1/import').send(backup([backupSnippet({ sourceUrl: 'javascript:alert(1)' })]));

    expect(create.status).toBe(400);
    expect(imported.status).toBe(400);
  });

  it('returns JSON for unknown routes and rejects extreme pages', async () => {
    const app = createTestApp();
    const unknown = await request(app).get('/api/v1/unknown');
    const page = await request(app).get('/api/v1/snippets?page=9007199254740991');

    expect(unknown.status).toBe(404);
    expect(unknown.body.error.code).toBe('NOT_FOUND');
    expect(page.status).toBe(400);
  });

  it('treats LIKE wildcards as literal search text', async () => {
    const app = createTestApp();
    await request(app).post('/api/v1/snippets').send({ title: '100% width' });
    await request(app).post('/api/v1/snippets').send({ title: 'Other' });

    const response = await request(app).post('/api/v1/search').send({ text: '%' });
    expect(response.body.data.map((snippet: { title: string }) => snippet.title)).toEqual(['100% width']);
  });
});

describe('backup import', () => {
  it('restores backups larger than the general body limit', async () => {
    const app = createTestApp();
    const response = await request(app).post('/api/v1/import').send(backup([
      backupSnippet({ id: 'a', html: 'x'.repeat(900_000) }),
      backupSnippet({ id: 'b', html: 'x'.repeat(900_000) }),
    ]));

    expect(response.status).toBe(201);
    expect(response.body.imported).toBe(2);
  });

  it('keeps tags attached to their own snippets in lists', async () => {
    const app = createTestApp();
    await request(app).post('/api/v1/import').send(backup([
      backupSnippet({ id: 'a', tags: ['one', 'two'] }),
      backupSnippet({ id: 'b', tags: ['two'] }),
      backupSnippet({ id: 'c', tags: [] }),
    ]));

    const response = await request(app).get('/api/v1/snippets');
    expect(response.body.data.map((snippet: { id: string; tags: string[] }) => [snippet.id, snippet.tags])).toEqual([
      ['a', ['one', 'two']],
      ['b', ['two']],
      ['c', []],
    ]);
  });
});
