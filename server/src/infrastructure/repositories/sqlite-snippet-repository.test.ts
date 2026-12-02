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

  it('gives consecutive updates distinct timestamps', async () => {
    const repository = new SQLiteSnippetRepository(createDatabase(':memory:'));
    await repository.save(snippet('a'));
    const first = await repository.update('a', { title: 'one' });
    const second = await repository.update('a', { title: 'two' });

    if (first.status !== 'updated' || second.status !== 'updated') throw new Error('Expected both updates to apply');
    expect(second.snippet.updatedAt.getTime()).toBeGreaterThan(first.snippet.updatedAt.getTime());
  });
});
