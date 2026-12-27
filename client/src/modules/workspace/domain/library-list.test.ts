import { describe, expect, it } from 'vitest';
import type { Snippet } from '@codesnippets/shared';
import { placeInList } from './library-list';

const snippet = (id: string, day: number, overrides: { title?: string; favorite?: boolean; archived?: boolean } = {}): Snippet => ({
  id, title: id, description: '', sourceUrl: '', html: '', css: '', javascript: '', tags: [], category: '', favorite: false, archived: false,
  createdAt: '2026-07-01T10:00:00.000Z', updatedAt: `2026-07-0${day}T10:00:00.000Z`, ...overrides,
});
const list = (...data: Snippet[]) => ({ data, total: data.length, page: 1, pageSize: 100 });
const ids = (result: { data: Snippet[] }) => result.data.map(({ id }) => id).join();

describe('placeInList', () => {
  const loaded = list(snippet('a', 5), snippet('b', 3));

  it('moves a changed snippet to its place and keeps the total', () => {
    const result = placeInList(loaded, snippet('b', 6, { title: 'new' }), 'all');
    expect(ids(result)).toBe('b,a');
    expect(result).toMatchObject({ total: 2, page: 1, pageSize: 100 });
    expect(result.data[0]?.title).toBe('new');
  });

  it.each([[6, 'c,a,b'], [5, 'c,a,b'], [4, 'a,c,b'], [1, 'a,b,c']])('adds a new snippet of day %i as %s', (day, expected) => {
    const result = placeInList(loaded, snippet('c', day), 'all');
    expect(ids(result)).toBe(expected);
    expect(result.total).toBe(3);
  });

  it.each([
    ['all', { archived: true }, 'b'],
    ['all', { favorite: true }, 'a,b'],
    ['favorites', { favorite: false }, 'b'],
    ['favorites', { favorite: true }, 'a,b'],
    ['favorites', { favorite: true, archived: true }, 'b'],
    ['archived', { archived: false }, 'b'],
    ['archived', { archived: true }, 'a,b'],
  ] as const)('keeps only what belongs to the view %s: %j', (view, change, expected) => {
    const result = placeInList(loaded, snippet('a', 6, change), view);
    expect(ids(result)).toBe(expected);
    expect(result.total).toBe(expected.split(',').length);
  });
});
