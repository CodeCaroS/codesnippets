import { describe, expect, it } from 'vitest';
import { createSnippetSchema, listQuerySchema, updateSnippetSchema } from './schemas.js';

describe('snippet input', () => {
  it('trims title and source URL', () => {
    expect(createSnippetSchema.parse({ title: ' A ', sourceUrl: ' https://example.com ' })).toEqual({ title: 'A', sourceUrl: 'https://example.com' });
    expect(createSnippetSchema.safeParse({ title: '   ' }).success).toBe(false);
  });

  it.each(['', 'http://example.com', 'https://example.com'])('accepts the source URL %j', (sourceUrl) => {
    expect(createSnippetSchema.safeParse({ title: 'A', sourceUrl }).success).toBe(true);
  });

  it.each(['javascript:alert(1)', 'ftp://example.com', 'example', '/path'])('explains why %j is no source URL', (sourceUrl) => {
    const result = createSnippetSchema.safeParse({ title: 'A', sourceUrl });
    expect(result.error?.issues[0]?.message).toBe('Must be an http(s) URL');
  });

  it('accepts a partial update with states', () => {
    expect(updateSnippetSchema.parse({ favorite: true, archived: false })).toEqual({ favorite: true, archived: false });
  });

  it.each(['user', 'agent', 'system'])('accepts the actor type %s', (actorType) => {
    const mutationContext = { actorType, actorId: 'a', sourceApplication: 'personal-os' };
    expect(createSnippetSchema.parse({ title: 'A', mutationContext }).mutationContext).toEqual(mutationContext);
  });

  it.each([{ actorType: 'robot', actorId: 'a' }, { actorType: 'user', actorId: '' }, { actorType: 'user', actorId: 'a', sourceApplication: 'other' }])('rejects the context %j', (mutationContext) => {
    expect(createSnippetSchema.safeParse({ title: 'A', mutationContext }).success).toBe(false);
  });
});

describe('list query', () => {
  it('leaves filters open that were not given', () => {
    expect(listQuerySchema.parse({})).toEqual({ page: 1, pageSize: 50 });
  });

  it('reads flags and one or several tags', () => {
    expect(listQuerySchema.parse({ archived: 'true', favorite: 'false', tag: 'one' })).toMatchObject({ archived: true, favorite: false, tag: ['one'] });
    expect(listQuerySchema.parse({ tag: ['one', 'two'] }).tag).toEqual(['one', 'two']);
  });
});
