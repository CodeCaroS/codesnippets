import { beforeEach, describe, expect, it } from 'vitest';
import { emptyEditorState } from '../domain/workspace-editor';
import { loadDraft, removeDraft, saveDraft } from './browser-draft-store';

const base = {
  id: 'a', title: 'A', description: '', sourceUrl: '', html: '', css: '', javascript: '', tags: [], category: '',
  favorite: false, archived: false, createdAt: '2026-07-09T10:00:00.000Z', updatedAt: '2026-07-09T10:00:00.000Z',
};
const draft = { ...emptyEditorState, html: 'mine', tags: ['one'] };
const store = (value: unknown) => window.localStorage.setItem('codesnippets:draft:a', JSON.stringify(value));

describe('browser draft store', () => {
  beforeEach(() => window.localStorage.clear());

  it('keeps one draft per snippet until it is removed', () => {
    saveDraft('a', { base, draft });
    expect(loadDraft('a')).toEqual({ base, draft });
    expect(loadDraft('b')).toBeNull();
    removeDraft('a');
    expect(loadDraft('a')).toBeNull();
  });

  it('accepts a draft without tags', () => {
    store({ base, draft: { ...draft, tags: [] } });
    expect(loadDraft('a')?.draft.tags).toEqual([]);
  });

  it.each([
    ['nothing', null],
    ['text', 'text'],
    ['no base', { draft }],
    ['an invalid base', { base: { ...base, title: 1 }, draft }],
    ['no draft', { base }],
    ['an empty draft', { base, draft: {} }],
    ['an empty draft object', { base, draft: null }],
    ['a text as draft', { base, draft: 'text' }],
    ['a wrong text', { base, draft: { ...draft, html: 1 } }],
    ['a wrong flag', { base, draft: { ...draft, favorite: 'yes' } }],
    ['tags that are no list', { base, draft: { ...draft, tags: 'one' } }],
    ['a list with a wrong tag', { base, draft: { ...draft, tags: ['one', 2] } }],
  ])('ignores %s', (_name, value) => {
    store(value);
    expect(loadDraft('a')).toBeNull();
  });
});
