import { describe, expect, it } from 'vitest';
import type { EditableSnippet } from '../../snippets/api/snippets-api';
import { applySaved, isSessionDirty, openSession, reconcileSession, resolveSession } from './editor-session';

const snippet = (overrides: Partial<EditableSnippet> = {}): EditableSnippet => ({
  id: 'a',
  title: 'Title',
  description: '',
  sourceUrl: '',
  html: 'one',
  css: '',
  javascript: '',
  tags: [],
  category: '',
  favorite: false,
  archived: false,
  createdAt: '2026-07-09T10:00:00.000Z',
  updatedAt: '2026-07-09T10:00:00.000Z',
  ...overrides,
});

const edited = () => {
  const session = openSession(snippet());
  return { ...session, draft: { ...session.draft, html: 'mine' } };
};

const later = '2026-07-09T11:00:00.000Z';

describe('editor session', () => {
  it('adopts newer server versions when nothing is unsaved', () => {
    const session = reconcileSession(openSession(snippet()), snippet({ html: 'theirs', updatedAt: later }));

    expect(session.draft.html).toBe('theirs');
    expect(isSessionDirty(session)).toBe(false);
  });

  it('keeps unsaved edits and reports a conflict', () => {
    const session = reconcileSession(edited(), snippet({ html: 'theirs', updatedAt: later }));

    expect(session.draft.html).toBe('mine');
    expect(session.conflict?.html).toBe('theirs');
  });

  it('rebases unsaved edits onto a favorite toggle without a conflict', () => {
    const session = reconcileSession(edited(), snippet({ favorite: true, updatedAt: later }));

    expect(session.conflict).toBeNull();
    expect(session.base?.updatedAt).toBe(later);
    expect(session.draft).toMatchObject({ html: 'mine', favorite: true });
  });

  it('ignores responses older than the edited version', () => {
    const session = edited();
    expect(reconcileSession(session, snippet({ updatedAt: '2026-07-09T09:00:00.000Z' }))).toBe(session);
  });

  it('keeps text typed while a save was running', () => {
    const session = edited();
    const submitted = session.draft;
    const typed = { ...session, draft: { ...submitted, html: 'mine plus more' } };
    const result = applySaved(typed, snippet({ html: 'mine', updatedAt: later }), submitted);

    expect(result.draft.html).toBe('mine plus more');
    expect(result.base?.updatedAt).toBe(later);
    expect(isSessionDirty(result)).toBe(true);
  });

  it('restores a stored draft when the snippet is opened again', () => {
    const stored = { base: snippet(), draft: edited().draft };
    const session = resolveSession(openSession(snippet({ id: 'b' })), 'a', snippet(), () => stored);

    expect(session.draft.html).toBe('mine');
  });
});
