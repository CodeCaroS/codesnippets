import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { PaginatedResponse, Snippet } from '@codesnippets/shared';
import { ApiError } from '../../snippets/api/api-error';
import {
  archiveSnippet,
  createSnippet,
  deleteSnippet,
  duplicateSnippet,
  favoriteSnippet,
  getSnippet,
  updateSnippet,
  type EditableSnippet,
} from '../../snippets/api/snippets-api';
import type { EditorState } from '../domain/workspace-editor';

type SaveRequest = { base: EditableSnippet | null; draft: EditorState };

type MutationCallbacks = {
  onSaved: (snippet: EditableSnippet, submitted: EditorState) => void;
  onConflict: (latest: EditableSnippet) => void;
  onOpen: (snippetId: string) => void;
  onDeleted: (snippetId: string) => void;
  onCreated: () => void;
  onInfo: (text: string) => void;
  onError: (text: string) => void;
};

export const useWorkspaceSnippetMutations = ({
  onSaved,
  onConflict,
  onOpen,
  onDeleted,
  onCreated,
  onInfo,
  onError,
}: MutationCallbacks) => {
  const queryClient = useQueryClient();
  const invalidateLibrary = () => Promise.all([
    queryClient.invalidateQueries({ queryKey: ['snippets'] }),
    queryClient.invalidateQueries({ queryKey: ['categories'] }),
    queryClient.invalidateQueries({ queryKey: ['tags'] }),
  ]);
  const remember = (snippet: EditableSnippet) => {
    queryClient.setQueryData(['snippet', snippet.id], snippet);
    return invalidateLibrary();
  };
  const reportError = (error: Error) => onError(error.message);

  const saveMutation = useMutation({
    mutationFn: ({ base, draft }: SaveRequest) => {
      const payload = { ...draft, sourceUrl: draft.sourceUrl.trim() };
      return base ? updateSnippet(base.id, payload, base.etag) : createSnippet(payload);
    },
    onSuccess: async (snippet, { base, draft }) => {
      onSaved(snippet, draft);
      if (!base) onOpen(snippet.id);
      onInfo('Code playground saved successfully.');
      await remember(snippet);
    },
    onError: async (error, { base }) => {
      if (!base || !(error instanceof ApiError) || error.status !== 412) {
        onError(`Not saved: ${error.message}`);
        return;
      }
      try {
        const latest = await getSnippet(base.id);
        queryClient.setQueryData(['snippet', base.id], latest);
        onConflict(latest);
      } catch (loadError) {
        reportError(loadError as Error);
      }
    },
  });
  const createMutation = useMutation({
    mutationFn: createSnippet,
    onSuccess: async (snippet) => {
      onOpen(snippet.id);
      onCreated();
      onInfo(`Successfully initialized snippet "${snippet.title}".`);
      await remember(snippet);
    },
    onError: reportError,
  });
  const favoriteMutation = useMutation({ mutationFn: favoriteSnippet, onSuccess: remember, onError: reportError });
  const archiveMutation = useMutation({ mutationFn: archiveSnippet, onSuccess: remember, onError: reportError });
  const duplicateMutation = useMutation({
    mutationFn: duplicateSnippet,
    onSuccess: async (snippet) => {
      onOpen(snippet.id);
      onInfo(`Duplicated code as "${snippet.title}".`);
      await remember(snippet);
    },
    onError: reportError,
  });
  const deleteMutation = useMutation({
    mutationFn: deleteSnippet,
    onSuccess: async (_result, snippetId) => {
      // Drop it from cached lists first, so the workspace never reopens the deleted snippet.
      queryClient.setQueriesData<PaginatedResponse<Snippet>>({ queryKey: ['snippets'] }, (list) => list && {
        ...list,
        data: list.data.filter((snippet) => snippet.id !== snippetId),
        total: list.total - 1,
      });
      onDeleted(snippetId);
      onInfo('Snippet permanently deleted.');
      queryClient.removeQueries({ queryKey: ['snippet', snippetId] });
      await invalidateLibrary();
    },
    onError: reportError,
  });

  return { saveMutation, createMutation, favoriteMutation, archiveMutation, duplicateMutation, deleteMutation };
};
