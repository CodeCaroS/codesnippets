import { describe, expect, it } from 'vitest';
import { applySnippetUpdate, normalizeSnippetTags, Snippet, sortSnippetTags } from './snippet.js';

const baseSnippet: Snippet = {
  id: 'snippet-1',
  title: 'Hello',
  description: '',
  sourceUrl: '',
  html: '<h1>Hello</h1>',
  css: '',
  javascript: '',
  tags: ['html'],
  category: 'demo',
  favorite: false,
  archived: false,
  createdAt: new Date('2024-01-01T00:00:00.000Z'),
  updatedAt: new Date('2024-01-01T00:00:00.000Z'),
};

describe('snippet domain helpers', () => {
  it('normalizes snippet tags', () => {
    expect(normalizeSnippetTags([' React ', 'react', 'TypeScript', ''])).toEqual(['react', 'typescript']);
  });

  it('sorts tags', () => {
    expect(normalizeSnippetTags(['c', 'a', 'b'])).toEqual(['a', 'b', 'c']);
  });

  it('sorts tags the same way from every starting order', () => {
    // The two spellings of "é" compare as equal in localeCompare.
    const tags = ['zebra', 'übung', '\u00e9', 'e\u0301', 'apfel'];
    const sorted = sortSnippetTags(tags);
    expect(sorted.indexOf('übung')).toBeLessThan(sorted.indexOf('zebra'));
    expect(sortSnippetTags([...tags].reverse())).toEqual(sorted);
    expect(tags[0]).toBe('zebra');
  });

  it('keeps everything that is not updated', () => {
    const full = { ...baseSnippet, favorite: true, archived: true, sourceUrl: 'https://example.com' };
    expect(applySnippetUpdate(full, {})).toEqual({ ...full, updatedAt: expect.any(Date) });
    expect(applySnippetUpdate(full, { sourceUrl: ' https://other.example ' }).sourceUrl).toBe('https://other.example');
  });

  it('never repeats or reverses a timestamp', () => {
    const future = new Date(Date.now() + 60_000);
    expect(applySnippetUpdate({ ...baseSnippet, updatedAt: future }, {}).updatedAt.getTime()).toBe(future.getTime() + 1);
  });

  it('applies snippet updates immutably', () => {
    const updated = applySnippetUpdate(baseSnippet, { title: 'Updated', tags: ['CSS', 'css'] });

    expect(updated).not.toBe(baseSnippet);
    expect(updated.title).toBe('Updated');
    expect(updated.tags).toEqual(['css']);
    expect(baseSnippet.title).toBe('Hello');
  });

  it('allows setting favorite to false via applySnippetUpdate', () => {
    const favorited = applySnippetUpdate(baseSnippet, { favorite: true });
    expect(favorited.favorite).toBe(true);
    const unfavorited = applySnippetUpdate(favorited, { favorite: false });
    expect(unfavorited.favorite).toBe(false);
  });

  it('allows setting archived to false via applySnippetUpdate', () => {
    const archived = applySnippetUpdate(baseSnippet, { archived: true });
    expect(archived.archived).toBe(true);
    const unarchived = applySnippetUpdate(archived, { archived: false });
    expect(unarchived.archived).toBe(false);
  });

  it('updates source urls via applySnippetUpdate', () => {
    const updated = applySnippetUpdate(baseSnippet, { sourceUrl: 'https://example.com/inspiration' });

    expect(updated.sourceUrl).toBe('https://example.com/inspiration');
    expect(baseSnippet.sourceUrl).toBe('');
  });
});
