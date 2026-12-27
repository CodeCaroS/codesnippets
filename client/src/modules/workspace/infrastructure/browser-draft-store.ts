import { isSnippet } from '@codesnippets/shared';
import { loadFromStorage, removeFromStorage, saveToStorage } from '../../../shared/infrastructure/browser-storage';
import type { StoredDraft } from '../domain/editor-session';
import { emptyEditorState } from '../domain/workspace-editor';

const draftKey = (id: string): string => `codesnippets:draft:${id}`;

const parseDraft = (value: unknown): StoredDraft | null => {
  const { base, draft: candidate } = Object(value) as Record<string, unknown>;
  if (!isSnippet(base)) return null;
  const draft = Object(candidate) as Record<string, unknown>;
  const matches = Object.entries(emptyEditorState).every(([key, example]) => Array.isArray(example)
    ? Array.isArray(draft[key]) && draft[key].every((item) => typeof item === 'string')
    : typeof draft[key] === typeof example);
  return matches ? { base, draft: candidate as StoredDraft['draft'] } : null;
};

export const loadDraft = (id: string): StoredDraft | null => loadFromStorage(draftKey(id), parseDraft, null);

export const saveDraft = (id: string, draft: StoredDraft): boolean => saveToStorage(draftKey(id), draft);

export const removeDraft = (id: string): void => removeFromStorage(draftKey(id));
