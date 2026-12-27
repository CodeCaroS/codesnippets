import type { EditableSnippet } from '../../snippets/api/snippets-api';
import { emptyEditorState, toEditorState, type EditorState } from './workspace-editor';

/** What the user edits (`draft`), the server version it is based on, and a newer server version that collides with it. */
export type EditorSession = {
  base: EditableSnippet | null;
  draft: EditorState;
  conflict: EditableSnippet | null;
};

export type StoredDraft = { base: EditableSnippet; draft: EditorState };

export const emptySession: EditorSession = { base: null, draft: emptyEditorState, conflict: null };

const isSame = (left: EditorState, right: EditorState): boolean => JSON.stringify(left) === JSON.stringify(right);

const ignoringFavorite = (state: EditorState): EditorState => ({ ...state, favorite: false });

export const openSession = (snippet: EditableSnippet): EditorSession => ({
  base: snippet,
  draft: toEditorState(snippet),
  conflict: null,
});

export const isSessionDirty = ({ base, draft }: EditorSession): boolean =>
  !isSame(draft, base ? toEditorState(base) : emptyEditorState);

/** Takes in a server version without ever dropping unsaved edits. */
export const reconcileSession = (session: EditorSession, remote: EditableSnippet): EditorSession => {
  const { base, draft, conflict } = session;
  if (!base || base.id !== remote.id) return openSession(remote);

  const known = conflict ?? base;
  // An import can change the content and keep the timestamp; then only the ETag differs.
  if (remote.updatedAt < known.updatedAt) return session;
  if (remote.updatedAt === known.updatedAt && remote.etag === known.etag) return session;

  const baseState = toEditorState(base);
  const remoteState = toEditorState(remote);
  if (isSame(draft, baseState) || isSame(draft, remoteState)) return openSession(remote);

  // Toggling favorite or archive from the library bumps the version but leaves the edited content alone.
  if (isSame(ignoringFavorite(baseState), ignoringFavorite(remoteState))) {
    const favorite = draft.favorite === baseState.favorite ? remoteState.favorite : draft.favorite;
    return { base: remote, draft: { ...draft, favorite }, conflict: null };
  }

  return { ...session, conflict: remote };
};

/** Applies a successful save, keeping anything typed while the request was running. */
export const applySaved = (session: EditorSession, saved: EditableSnippet, submitted: EditorState): EditorSession => {
  if (session.base && session.base.id !== saved.id) return session;
  return isSame(session.draft, submitted) ? openSession(saved) : { base: saved, draft: session.draft, conflict: null };
};

/** Session for the current selection; returns the same object when nothing changed. */
export const resolveSession = (
  session: EditorSession,
  selectedId: string,
  remote: EditableSnippet | undefined,
  loadDraft: (id: string) => StoredDraft | null,
): EditorSession => {
  if (!selectedId) return session.base ? emptySession : session;
  if (!remote || remote.id !== selectedId) return session;
  if (session.base?.id === selectedId) return reconcileSession(session, remote);

  const stored = loadDraft(selectedId);
  return stored ? reconcileSession({ ...stored, conflict: null }, remote) : openSession(remote);
};
