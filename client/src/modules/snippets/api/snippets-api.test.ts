import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { exportSnippets, getSnippets } from './snippets-api';

const response = (body: unknown, init?: ResponseInit) =>
  new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });

describe('snippets api validation', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('rejects malformed snippet list responses', async () => {
    vi.mocked(fetch).mockResolvedValue(response({ data: [{ id: 'broken' }], total: 1, page: 1, pageSize: 25 }) as never);

    await expect(getSnippets()).rejects.toThrow('unexpected shape');
  });

  it('loads every page of the library', async () => {
    const snippet = (id: string) => ({
      id, title: id, description: '', sourceUrl: '', html: '', css: '', javascript: '', tags: [], category: '',
      favorite: false, archived: false, createdAt: '2026-07-09T10:00:00.000Z', updatedAt: '2026-07-09T10:00:00.000Z',
    });
    vi.mocked(fetch)
      .mockResolvedValueOnce(response({ data: [snippet('a')], total: 2, page: 1, pageSize: 100 }) as never)
      .mockResolvedValueOnce(response({ data: [snippet('b')], total: 2, page: 2, pageSize: 100 }) as never);

    const result = await getSnippets({ archived: false });

    expect(result.data.map(({ id }) => id)).toEqual(['a', 'b']);
    expect(vi.mocked(fetch).mock.calls[1]?.[0]).toContain('page=2');
  });

  it('rejects malformed export payloads', async () => {
    vi.mocked(fetch).mockResolvedValue(response({ snippets: [], exportedAt: 'not-a-date', version: '0.1.0' }) as never);

    await expect(exportSnippets()).rejects.toThrow('unexpected shape');
  });
});
