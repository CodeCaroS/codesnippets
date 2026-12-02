import { describe, expect, it, vi } from 'vitest';
import type { Snippet } from '../../domain/snippet.js';
import { InMemorySnippetRepository } from '../../test/in-memory-snippet-repository.js';
import { ArchiveSnippetUseCase } from './archive-snippet.js';
import { CreateSnippetUseCase } from './create-snippet.js';
import { DeleteSnippetUseCase } from './delete-snippet.js';
import { DuplicateSnippetUseCase } from './duplicate-snippet.js';
import { ExportSnippetsUseCase } from './export-snippets.js';
import { FavoriteSnippetUseCase } from './favorite-snippet.js';
import { GetSnippetUseCase } from './get-snippet.js';
import { UpdateSnippetUseCase } from './update-snippet.js';

const notFound = expect.objectContaining({ code: 'NOT_FOUND', message: 'Snippet not found', details: { id: 'missing' } });

describe('use cases', () => {
  it.each([
    ['archive', (repository: InMemorySnippetRepository) => new ArchiveSnippetUseCase(repository).execute('missing')],
    ['favorite', (repository: InMemorySnippetRepository) => new FavoriteSnippetUseCase(repository).execute('missing')],
    ['delete', (repository: InMemorySnippetRepository) => new DeleteSnippetUseCase(repository).execute('missing')],
    ['duplicate', (repository: InMemorySnippetRepository) => new DuplicateSnippetUseCase(repository).execute('missing')],
    ['get', (repository: InMemorySnippetRepository) => new GetSnippetUseCase(repository).execute('missing')],
    ['update', (repository: InMemorySnippetRepository) => new UpdateSnippetUseCase(repository).execute('missing', {})],
  ])('%s names the missing snippet', async (_name, run) => {
    await expect(run(new InMemorySnippetRepository())).rejects.toEqual(notFound);
  });

  it('creates complete snippets from a title', async () => {
    const snippet = await new CreateSnippetUseCase(new InMemorySnippetRepository()).execute({ title: ' A ', sourceUrl: ' https://example.com ' });
    expect(snippet).toEqual({
      id: expect.any(String), title: 'A', description: '', sourceUrl: 'https://example.com', html: '', css: '', javascript: '', tags: [], category: '',
      favorite: false, archived: false, createdAt: expect.any(Date), updatedAt: snippet.createdAt,
    });
    expect((await new CreateSnippetUseCase(new InMemorySnippetRepository()).execute({ title: 'B' })).sourceUrl).toBe('');
  });

  it('reports the current version of a stale update', async () => {
    const repository = new InMemorySnippetRepository();
    const snippet = await new CreateSnippetUseCase(repository).execute({ title: 'A' });

    await expect(new UpdateSnippetUseCase(repository).execute(snippet.id, { title: 'B' }, 'outdated')).rejects.toEqual(expect.objectContaining({
      code: 'PRECONDITION_FAILED',
      message: 'Snippet changed since it was loaded',
      details: { id: snippet.id, currentUpdatedAt: snippet.updatedAt.toISOString() },
    }));
    expect((await repository.findById(snippet.id))?.title).toBe('A');
  });

  it.each([
    ['A', 'A (Copy)'],
    ['A (Copy)', 'A (Copy)'],
    ['A (Copy 12)', 'A (Copy)'],
    ['A (Copy) B', 'A (Copy) B (Copy)'],
    ['  A  ', '  A (Copy)'],
  ])('names the copy of %j %j', async (title, copy) => {
    const repository = new InMemorySnippetRepository();
    const snippet: Snippet = { ...(await new CreateSnippetUseCase(repository).execute({ title: 'x' })), title };
    await repository.save(snippet);
    expect((await new DuplicateSnippetUseCase(repository).execute(snippet.id)).title).toBe(copy);
  });

  it('exports the newest snippets first', async () => {
    const repository = new InMemorySnippetRepository();
    const findAll = vi.spyOn(repository, 'findAll');
    expect(await new ExportSnippetsUseCase(repository).execute()).toEqual({ version: '0.1.0', exportedAt: expect.any(String), snippets: [] });
    expect(findAll).toHaveBeenCalledWith({ sort: 'updatedAt', direction: 'desc' });
  });
});
