import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  archiveSnippet,
  buildPreview,
  createSnippet,
  deleteSnippet,
  duplicateSnippet,
  exportSnippets,
  favoriteSnippet,
  getCategories,
  getHealth,
  getSnippet,
  getSnippets,
  getTags,
  importSnippets,
  updateSnippet,
} from './snippets-api';

const response = (body: unknown, init?: ResponseInit) =>
  new Response(JSON.stringify(body), { headers: { 'Content-Type': 'application/json', ETag: '"tag"' }, ...init });

const snippet = (id: string) => ({
  id, title: id, description: '', sourceUrl: '', html: '', css: '', javascript: '', tags: [], category: '',
  favorite: false, archived: false, createdAt: '2026-07-09T10:00:00.000Z', updatedAt: '2026-07-09T10:00:00.000Z',
});

const page = (ids: string[], total: number, number = 1) => response({ data: ids.map(snippet), total, page: number, pageSize: 100 });
const backup = { snippets: [snippet('a')], exportedAt: '2026-07-09T10:00:00.000Z', version: '0.1.0' };
const health = { status: 'ok', version: '0.1.0', database: 'connected', timestamp: '2026-07-09T10:00:00.000Z' };
const named = { data: [{ id: 'ui', name: 'ui' }], total: 1 };
const preview = { executionId: 'x', html: 'h', css: 'c', javascript: 'j' };

const answer = (value: Response) => vi.mocked(fetch).mockResolvedValueOnce(value as never);
const lastCall = () => {
  const [url, init] = vi.mocked(fetch).mock.calls.at(-1) ?? [];
  return { url, method: init?.method ?? 'GET', body: init?.body, headers: init?.headers, signal: init?.signal };
};

describe('snippets api', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    ['getSnippet', () => getSnippet('a b'), 'GET', '/api/v1/snippets/a%20b', undefined],
    ['createSnippet', () => createSnippet({ title: 'New' }), 'POST', '/api/v1/snippets', { title: 'New' }],
    ['updateSnippet', () => updateSnippet('a/b', { title: 'New' }), 'PATCH', '/api/v1/snippets/a%2Fb', { title: 'New' }],
    ['duplicateSnippet', () => duplicateSnippet('a'), 'POST', '/api/v1/snippets/a/duplicate', undefined],
    ['archiveSnippet', () => archiveSnippet('a'), 'POST', '/api/v1/snippets/a/archive', undefined],
    ['favoriteSnippet', () => favoriteSnippet('a'), 'POST', '/api/v1/snippets/a/favorite', undefined],
  ] as const)('%s sends its request and returns the snippet with its version tag', async (_name, call, method, url, body) => {
    answer(response({ data: snippet('a') }));

    expect(await call()).toEqual({ ...snippet('a'), etag: '"tag"' });
    expect(lastCall()).toMatchObject({ url, method, body: body && JSON.stringify(body) });
    expect(lastCall().headers).toMatchObject({ 'Content-Type': 'application/json' });
    expect(lastCall().headers).not.toHaveProperty('If-Match');
  });

  it.each([
    ['getHealth', () => getHealth(), 'GET', '/api/v1/health', undefined, health],
    ['getTags', () => getTags(), 'GET', '/api/v1/tags', undefined, named],
    ['getCategories', () => getCategories(), 'GET', '/api/v1/categories', undefined, named],
    ['exportSnippets', () => exportSnippets(), 'GET', '/api/v1/export', undefined, backup],
    ['importSnippets', () => importSnippets(backup), 'POST', '/api/v1/import', backup, { imported: 1 }],
    ['buildPreview', () => buildPreview(preview), 'POST', '/api/v1/run', preview, { document: '<p>' }],
  ] as const)('%s sends its request and returns the validated answer', async (_name, call, method, url, body, result) => {
    answer(response(result));

    expect(await call()).toEqual(result);
    expect(lastCall()).toMatchObject({ url, method, body: body && JSON.stringify(body) });
  });

  it.each([
    ['getSnippet', () => getSnippet('a')],
    ['getSnippets', () => getSnippets()],
    ['getHealth', () => getHealth()],
    ['getTags', () => getTags()],
    ['getCategories', () => getCategories()],
    ['exportSnippets', () => exportSnippets()],
    ['importSnippets', () => importSnippets(backup)],
    ['buildPreview', () => buildPreview(preview)],
  ] as const)('%s rejects an unexpected answer', async (_name, call) => {
    for (const body of [{}, null, 'text', { imported: '1', data: [{ id: 'broken' }], document: 1 }]) {
      answer(response(body));
      await expect(call()).rejects.toThrow('had an unexpected shape');
    }
  });

  it('deletes without expecting a body', async () => {
    answer(new Response(null, { status: 204 }));

    expect(await deleteSnippet('a b')).toBeUndefined();
    expect(lastCall()).toMatchObject({ url: '/api/v1/snippets/a%20b', method: 'DELETE' });
  });

  it('passes the abort signal of a preview', async () => {
    const { signal } = new AbortController();
    answer(response({ document: '' }));
    await buildPreview(preview, signal);

    expect(lastCall().signal).toBe(signal);
  });

  it('leaves the version tag open when the server sends none', async () => {
    answer(response({ data: snippet('a') }, { headers: {} }));

    expect((await getSnippet('a')).etag).toBeUndefined();
  });

  it('sends the version tag and exposes the status of a rejected update', async () => {
    answer(response({ error: { code: 'PRECONDITION_FAILED', message: 'Snippet changed' } }, { status: 412 }));

    await expect(updateSnippet('a', { title: 'New' }, '"tag"')).rejects.toMatchObject({ name: 'ApiError', status: 412, message: 'Snippet changed' });
    expect(lastCall().headers).toMatchObject({ 'If-Match': '"tag"' });
  });

  it.each(['', 'null', '{}', '{"error":{}}'])('describes an error without a usable message: %j', async (body) => {
    answer(new Response(body, { status: 503, statusText: 'Unavailable' }));

    await expect(getHealth()).rejects.toThrow('API request failed: 503 Unavailable');
  });

  it('reports an answer that is not JSON', async () => {
    answer(new Response('<html>'));

    await expect(getHealth()).rejects.toThrow('API response for /health was not valid JSON');
  });

  it('sends exactly the given filters', async () => {
    answer(page([], 0));
    await getSnippets({ archived: false, favorite: true, category: 'UI', tag: 'one', sort: 'title', direction: 'asc' });
    expect(lastCall().url).toBe('/api/v1/snippets?archived=false&favorite=true&category=UI&tag=one&sort=title&direction=asc&page=1&pageSize=100');

    answer(page([], 0));
    await getSnippets();
    expect(lastCall().url).toBe('/api/v1/snippets?page=1&pageSize=100');
  });

  it('loads every page of the library', async () => {
    answer(page(['a'], 3));
    answer(page(['b'], 3, 2));
    answer(page(['c'], 3, 3));

    const result = await getSnippets({ archived: false });

    expect(result).toMatchObject({ total: 3, page: 1 });
    expect(result.data.map(({ id }) => id)).toEqual(['a', 'b', 'c']);
    expect(vi.mocked(fetch).mock.calls.map(([url]) => new URL(String(url), 'http://x').searchParams.get('page'))).toEqual(['1', '2', '3']);
  });

  it('stops when the library shrinks while it is loaded', async () => {
    answer(page(['a'], 2));
    answer(page([], 1, 2));

    expect((await getSnippets()).data).toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
