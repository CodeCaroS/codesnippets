import { describe, expect, it } from 'vitest';
import type { Snippet } from '../../domain/snippet.js';
import { createDatabase } from '../database/database.js';
import { SQLiteSnippetRepository } from './sqlite-snippet-repository.js';

const snippet = (id: string, overrides: Partial<Snippet> = {}): Snippet => ({
  id,
  title: id,
  description: '',
  sourceUrl: '',
  html: '',
  css: '',
  javascript: '',
  tags: [],
  category: '',
  favorite: false,
  archived: false,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

describe('SQLiteSnippetRepository', () => {
  it('saves all snippets or none', async () => {
    const repository = new SQLiteSnippetRepository(createDatabase(':memory:'));
    const invalid = snippet('b', { title: null as unknown as string });

    await expect(repository.saveMany([snippet('a'), invalid])).rejects.toThrow('NOT NULL');
    expect(await repository.findAll()).toEqual([]);
  });

  it('reports missing and changed snippets without writing', async () => {
    const repository = new SQLiteSnippetRepository(createDatabase(':memory:'));
    expect(await repository.update('missing', { title: 'x' })).toEqual({ status: 'not-found' });
    await repository.save(snippet('a', { tags: ['one'] }));
    expect(await repository.update('a', { title: 'x' }, 'outdated')).toMatchObject({ status: 'conflict', snippet: { id: 'a', title: 'a', tags: ['one'] } });
    expect((await repository.findById('a'))?.title).toBe('a');
    expect(await repository.findById('missing')).toBeNull();
  });

  it('ignores blanks around filters and blank filters', async () => {
    const repository = new SQLiteSnippetRepository(createDatabase(':memory:'));
    await repository.save(snippet('a', { category: 'UI' }));
    await repository.save(snippet('b'));
    const ids = async (query: Parameters<typeof repository.findAll>[0]) => (await repository.findAll({ ...query, sort: 'title', direction: 'asc' })).map(({ id }) => id);
    expect(await ids({ category: ' UI ' })).toEqual(['a']);
    expect(await ids({ text: ' a ' })).toEqual(['a']);
    expect(await ids({ category: '  ', text: '  ', tags: [] })).toEqual(['a', 'b']);
    expect(await ids({ text: '\\' })).toEqual([]);
  });

  it('removes unused tags after every kind of change', async () => {
    const database = createDatabase(':memory:');
    const repository = new SQLiteSnippetRepository(database);
    const tags = () => (database.prepare('SELECT name FROM tags ORDER BY name').all() as Array<{ name: string }>).map(({ name }) => name);
    await repository.save(snippet('a', { tags: ['one'] }));
    await repository.save(snippet('a', { tags: ['two'] }));
    expect(tags()).toEqual(['two']);
    await repository.update('a', { tags: ['three'] });
    expect(tags()).toEqual(['three']);
    await repository.delete('a');
    expect(tags()).toEqual([]);
  });

  it('gives consecutive updates distinct timestamps', async () => {
    const repository = new SQLiteSnippetRepository(createDatabase(':memory:'));
    await repository.save(snippet('a'));
    const first = await repository.update('a', { title: 'one' });
    const second = await repository.update('a', { title: 'two' });

    if (first.status !== 'updated' || second.status !== 'updated') throw new Error('Expected both updates to apply');
    expect(second.snippet.updatedAt.getTime()).toBeGreaterThan(first.snippet.updatedAt.getTime());
  });
});
