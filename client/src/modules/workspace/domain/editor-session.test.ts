import { describe, expect, it, vi } from 'vitest';
import type { EditableSnippet } from '../../snippets/api/snippets-api';
import { applySaved, emptySession, isSessionDirty, openSession, reconcileSession, resolveSession } from './editor-session';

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

const edited = (overrides: Partial<EditableSnippet> = {}) => {
  const session = openSession(snippet(overrides));
  return { ...session, draft: { ...session.draft, html: 'mine' } };
};

const later = '2026-07-09T11:00:00.000Z';
const latest = '2026-07-09T12:00:00.000Z';
const noDraft = () => null;

describe('dirty state', () => {
  it('compares the draft with its base or with the empty editor', () => {
    expect(isSessionDirty(emptySession)).toBe(false);
    expect(isSessionDirty({ ...emptySession, draft: { ...emptySession.draft, html: 'x' } })).toBe(true);
    expect(isSessionDirty(openSession(snippet()))).toBe(false);
    expect(isSessionDirty(edited())).toBe(true);
  });
});

describe('reconcileSession', () => {
  it('opens the snippet when none or another one was open', () => {
    expect(reconcileSession(emptySession, snippet())).toEqual(openSession(snippet()));
    expect(reconcileSession(edited(), snippet({ id: 'b', updatedAt: later }))).toEqual(openSession(snippet({ id: 'b', updatedAt: later })));
  });

  it('adopts newer server versions when nothing is unsaved', () => {
    const session = reconcileSession(openSession(snippet()), snippet({ html: 'theirs', updatedAt: later }));

    expect(session.draft.html).toBe('theirs');
    expect(isSessionDirty(session)).toBe(false);
  });

  it('adopts a newer server version that equals the edits', () => {
    const remote = snippet({ html: 'mine', updatedAt: later });
    expect(reconcileSession(edited(), remote)).toEqual(openSession(remote));
  });

  it('keeps unsaved edits and reports a conflict', () => {
    const session = reconcileSession(edited(), snippet({ html: 'theirs', updatedAt: later }));

    expect(session.draft.html).toBe('mine');
    expect(session.base?.html).toBe('one');
    expect(session.conflict?.html).toBe('theirs');
  });

  it('follows a conflict only to newer versions', () => {
    const conflict = reconcileSession(edited(), snippet({ html: 'theirs', updatedAt: later }));

    expect(reconcileSession(conflict, snippet({ html: 'theirs', updatedAt: later }))).toBe(conflict);
    expect(reconcileSession(conflict, snippet({ html: 'again', updatedAt: latest })).conflict?.html).toBe('again');
  });

  it.each([
    ['takes over a toggled favorite', false, false, true, true],
    ['keeps my own favorite', false, true, false, true],
    ['keeps removing my favorite', true, false, true, false],
  ])('%s without a conflict', (_name, before, mine, theirs, expected) => {
    const session = edited({ favorite: before });
    const result = reconcileSession({ ...session, draft: { ...session.draft, favorite: mine } }, snippet({ favorite: theirs, updatedAt: later }));

    expect(result.conflict).toBeNull();
    expect(result.base?.updatedAt).toBe(later);
    expect(result.draft).toMatchObject({ html: 'mine', favorite: expected });
  });

  it('notices replaced content with an unchanged timestamp by its ETag', () => {
    const session = { ...edited(), base: snippet({ etag: '"one"' }) };

    expect(reconcileSession(session, snippet({ html: 'theirs', etag: '"two"' })).conflict?.html).toBe('theirs');
    expect(reconcileSession(session, snippet({ html: 'theirs', etag: '"one"' }))).toBe(session);
    expect(reconcileSession(session, snippet({ html: 'theirs', etag: '"two"', updatedAt: '2026-07-09T09:00:00.000Z' }))).toBe(session);
  });

  it('takes over a new ETag of the same content', () => {
    const session = { ...edited(), base: snippet({ etag: '"old format"' }) };
    const result = reconcileSession(session, snippet({ etag: '"new format"' }));

    expect(result.conflict).toBeNull();
    expect(result.base?.etag).toBe('"new format"');
    expect(result.draft.html).toBe('mine');
  });

  it.each(['2026-07-09T09:00:00.000Z', '2026-07-09T10:00:00.000Z'])('ignores a response from %s', (updatedAt) => {
    const session = edited();
    expect(reconcileSession(session, snippet({ html: 'old', updatedAt }))).toBe(session);
  });
});

describe('applySaved', () => {
  it('shows the saved version', () => {
    const session = edited();
    expect(applySaved(session, snippet({ html: 'mine', updatedAt: later }), session.draft)).toEqual(openSession(snippet({ html: 'mine', updatedAt: later })));
  });

  it('keeps text typed while a save was running', () => {
    const session = edited();
    const submitted = session.draft;
    const typed = { ...session, conflict: snippet(), draft: { ...submitted, html: 'mine plus more' } };
    const result = applySaved(typed, snippet({ html: 'mine', updatedAt: later }), submitted);

    expect(result.draft.html).toBe('mine plus more');
    expect(result.base?.updatedAt).toBe(later);
    expect(result.conflict).toBeNull();
    expect(isSessionDirty(result)).toBe(true);
  });

  it('ignores the result for a snippet that is no longer open', () => {
    const session = edited();
    expect(applySaved(session, snippet({ id: 'b' }), session.draft)).toBe(session);
  });

  it('shows what the server stored if it is something else', () => {
    const session = edited();
    expect(applySaved(session, snippet({ html: 'cleaned', updatedAt: later }), session.draft).draft.html).toBe('cleaned');
  });

  it.each([
    ['title', 'Title ', 'Title'],
    ['sourceUrl', ' https://example.com ', 'https://example.com'],
    ['tags', ['zebra', ' An', 'an', ''], ['an', 'zebra']],
  ])('keeps the %s as typed when the server only tidies it', (field, typed, stored) => {
    const session = edited();
    const draft = { ...session.draft, [field]: typed };
    const result = applySaved({ ...session, draft }, snippet({ html: 'mine', [field]: stored, updatedAt: later }), draft);

    expect(result.draft).toBe(draft);
    expect(isSessionDirty(result)).toBe(false);
  });

  it('marks a snippet that was saved for the first time', () => {
    const typed = { ...emptySession.draft, html: 'one two' };
    const saved = snippet({ ...emptySession.draft, html: 'one' });

    expect(applySaved({ ...emptySession, draft: typed }, saved, { ...typed, html: 'one' }))
      .toEqual({ base: saved, draft: typed, conflict: null, isCreated: true });
    expect(applySaved(edited(), snippet(), typed)).not.toHaveProperty('isCreated');
  });
});

describe('resolveSession', () => {
  it('keeps a new, never saved snippet', () => {
    const session = { ...emptySession, draft: { ...emptySession.draft, html: 'new' } };
    expect(resolveSession(session, '', undefined, noDraft)).toBe(session);
  });

  it('empties the editor when nothing is selected', () => {
    expect(resolveSession(edited(), '', undefined, noDraft)).toBe(emptySession);
  });

  it('keeps a snippet that was just created until the address names it', () => {
    const session = { ...edited(), isCreated: true };
    expect(resolveSession(session, '', undefined, noDraft)).toBe(session);

    const opened = resolveSession(session, 'a', undefined, noDraft);
    expect(opened).toEqual(edited());
    expect(opened).not.toHaveProperty('isCreated');
    expect(resolveSession(opened, 'a', snippet(), noDraft)).toBe(opened);
    expect(resolveSession(session, 'b', undefined, noDraft)).toBe(session);
  });

  it('waits for the selected snippet', () => {
    const session = edited();
    expect(resolveSession(session, 'b', undefined, noDraft)).toBe(session);
    expect(resolveSession(session, 'b', snippet(), noDraft)).toBe(session);
  });

  it('opens the selected snippet', () => {
    const loadDraft = vi.fn(noDraft);
    expect(resolveSession(edited(), 'b', snippet({ id: 'b' }), loadDraft)).toEqual(openSession(snippet({ id: 'b' })));
    expect(loadDraft).toHaveBeenCalledWith('b');
  });

  it('does not read drafts for the open snippet', () => {
    const loadDraft = vi.fn(noDraft);
    const session = edited();
    expect(resolveSession(session, 'a', snippet(), loadDraft)).toBe(session);
    expect(loadDraft).not.toHaveBeenCalled();
  });

  it('restores a stored draft when the snippet is opened again', () => {
    const stored = { base: snippet(), draft: edited().draft };
    const session = resolveSession(openSession(snippet({ id: 'b' })), 'a', snippet(), () => stored);

    expect(session.draft.html).toBe('mine');
    expect(session.conflict).toBeNull();
  });

  it('detects a conflict with a stored draft', () => {
    const stored = { base: snippet(), draft: edited().draft };
    expect(resolveSession(emptySession, 'a', snippet({ html: 'theirs', updatedAt: later }), () => stored).conflict?.html).toBe('theirs');
  });
});
